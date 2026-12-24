# Orders and stock for our neighbourhood food bank

We help about three hundred households from one hall. Today they queue in the street and all get the same bag. We want them to choose their food beforehand and collect it at a fixed time. Build the service behind this, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. Families will depend on it, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each volunteer and each household uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Times are written like `2031-05-10T18:20:00Z`, days like `2031-05-10` and months like `2031-05`, always in UTC.

## What we need

These are always returned with these fields:

- A volunteer: `{"id", "name", "role"}`
- A household: `{"id", "name", "role", "members", "valid_until", "note", "points_left"}`
- A product: `{"id", "name", "points", "value_minor", "available"}`
- A batch: `{"id", "product_id", "quantity", "best_before"}`
- A session: `{"id", "starts_at", "ends_at", "places", "places_left"}`
- An order: `{"id", "household_id", "session_id", "status", "items", "points", "value_minor", "contribution_minor"}`. Its `items` look like `[{"product_id", "quantity"}]` and its `status` is `booked`, `collected`, `cancelled` or `missed`

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | Creates a volunteer from `{"name", "role": "volunteer"}`, or a household from `{"name", "role": "household", "members": 4, "valid_until": "2031-12-31", "note": "Ground floor"}`. Returns `201` with the new one and their `api_key` |
| `GET /households/{id}` | that household, volunteer, admin | Returns the household, without the key |
| `PUT /households/{id}` | admin | Changes a household, from `{"members", "valid_until", "note"}`, and returns it |
| `POST /products` | admin | Creates a product from `{"name", "points": 3, "value_minor": 250}`. Returns `201` with the product |
| `GET /products` | household, volunteer, admin | Returns `{"products": [...]}` |
| `POST /batches` | volunteer | Adds food that has arrived, from `{"product_id", "quantity": 40, "best_before": "2031-06-20"}`. Returns `201` with the batch |
| `POST /sessions` | admin | Creates a session from `{"starts_at", "ends_at", "places": 25}`. Returns `201` with the session |
| `GET /sessions` | household, volunteer, admin | Returns `{"sessions": [...]}` with all of them, also the past ones |
| `POST /orders` | household | Books an order from `{"session_id", "items"}`. Returns `201` with the order, with status `booked` |
| `GET /orders` | household, volunteer | Returns `{"orders": [...]}`. A household gets its own. A volunteer asks for those of one session, with `?session_id=` |
| `POST /orders/{id}/cancel` | that household, volunteer | Cancels a `booked` order and returns it, with status `cancelled` |
| `POST /orders/{id}/collect` | volunteer | Records that the food has been handed over. Returns the order, with status `collected` |
| `GET /reports/monthly?month=2031-05` | admin | Returns `{"month", "households", "orders", "missed", "value_minor", "contribution_minor"}`, as explained below |

**Households.** The social services send us each household for a limited time, and `valid_until` is the day on which that time ends. A household can only order for sessions up to its `valid_until`, that day included. Changing a household never touches the orders it has already booked. The back office writes in `note` what helps us to serve them. It is only for our team, so a household always gets its own `note` as `null`.

**Points.** Food costs points. Each calendar month a household has 40 points, plus 10 for each of its members, so a household of 4 has 80. Points that are not used by the end of the month are lost. When the number of members changes, the points change from the next month on. `points_left` is what the household can still spend this month. It never shows less than 0.

**Food.** Food arrives in batches, and each batch has its own `best_before`. We refuse a batch whose `best_before` is less than 3 days after today. `available` is the number of units of the product that are still good today and not set aside for an order. The `best_before` day itself still counts as good. Products are listed by name, from A to Z.

**Sessions.** A session is a few hours in which the hall is open. It starts in the future and ends on the day it starts. Two sessions never overlap, but one can start at the moment another ends. Each order takes one of the places of its session. Sessions are listed with the earliest first.

**Ordering.** The `points` and the `value_minor` of an order are the sums of those of its products, unit by unit. Booking an order spends its points and sets its food aside, from batches that will still be good on the day of the session. Food with the earliest `best_before` is set aside first. An order cannot cost more points than the household has left. An order belongs to the month in which its session starts, for the points and for the report.

An order has at least one unit of something. A session opens for orders 14 days before it starts. The last moment to order is 24 hours before the session starts. When a session is full we refuse the order, because we keep no waiting list. If there is not enough of one product, we refuse the whole order and never book a part of it. A household has at most one `booked` order at a time. An order has at most 5 units of the same product. If the same product comes in two lines of an order, we add them up into one line.

Our app sends an `Idempotency-Key` header with every new order and batch: when the same person sends a key again, nothing new is created and they get the first answer. Orders are listed as they were booked, the oldest first. The list that a volunteer gets leaves out the `cancelled` orders.

**Contribution.** Households help us with a small contribution, which they pay in cash when they collect. It is 10% of the value of the food, so an order worth 2000 pays 200. It is rounded down to a multiple of 10 cents, because we do not keep small coins. No order pays more than 500 cents. A household that has 6 or more members when it books pays nothing.

**Cancelling.** Plans change, so the household can cancel, or a volunteer for it. A cancelled order frees its food and its place at once. The points come back if the order is cancelled at least 12 hours before its session starts, and are lost after that, whoever cancels. No order can be cancelled once its session has started. Cancelling twice is not an error: the second call returns the order and changes nothing.

**Collecting.** A volunteer hands the food over, takes the money and records it. We hand nothing over before the session starts. Only a `booked` order can be collected, so a second tap on the same order is refused. An order that nobody comes for ends up `missed`. This status arrives by itself one hour after the end of the session, and until then the order can still be collected. The food of a `missed` order goes back on the shelves, but its points are not given back. A household with 2 `missed` orders from sessions of the last 60 days cannot order.

**Report.** `orders`, `value_minor` and `contribution_minor` are the number and the sums of the `collected` orders of that month, and `missed` is the number of `missed` ones. `households` is how many households collected something. A household that came several times in the month counts once.
