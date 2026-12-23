# Online orders for our takeaway

People order from our restaurant by phone, and on Fridays many cannot get through. We want to take orders online. Build the service for it in this project as an HTTP JSON API on top of the PostgreSQL database it is already connected to. Real customers will order and pay through it, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`), `ADMIN_KEY`, `WEBHOOK_SECRET` and `PSP_URL`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each customer and each cook uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Times are written like `2031-05-10T18:15:00Z` and days like `2031-05-10`, always in UTC.

## What we need

A dish is always returned as `{"id", "name", "price_minor", "portions_left", "options": [{"name", "price_minor"}]}`. An order is always returned as `{"id", "status", "slot", "zone", "address", "items", "code", "dishes_minor", "discount_minor", "delivery_minor", "total_minor", "refund_minor"}`, with its `items` as they were sent.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | Creates a person from `{"name", "role"}`. The role is `customer` or `kitchen`. Returns `201` with `{"id", "name", "role", "api_key"}` |
| `POST /dishes` | admin | Adds a dish to the menu from `{"name", "price_minor": 950, "portions_left": 30, "options": [{"name": "Extra cheese", "price_minor": 150}]}`. Returns `201` with the dish |
| `PATCH /dishes/{id}` | admin | Changes `price_minor`, `portions_left` or both, and returns the dish |
| `GET /dishes` | everyone with a key | Returns `{"dishes": [...]}` with the whole menu, in the order it was added |
| `POST /codes` | admin | Creates a discount code from `{"code": "SPRING", "percent": 10, "min_minor": 2000, "max_uses": 100, "last_day": "2031-05-31"}`. Returns `201` with the same fields |
| `POST /orders` | customer | Orders from `{"slot", "zone", "address", "items": [{"dish_id", "quantity": 2, "options": ["Extra cheese"]}], "code"}`. `code` can be left out. Our app sends an `Idempotency-Key` header with every order. Asks the payment provider for the charge. Returns `201` with the order, with status `pending` |
| `GET /orders` | customer, kitchen | Returns `{"orders": [...]}`, earliest `slot` first. A customer gets all their own orders, whatever the status. The kitchen gets the orders of everybody with status `paid`, `cooking` or `ready` |
| `GET /orders/{id}` | the customer who made it, kitchen, admin | Returns the order |
| `POST /orders/{id}/move` | kitchen | Moves an order forward from `{"status": "cooking"}` and returns it |
| `POST /orders/{id}/cancel` | the customer who made it, admin | Cancels an order and returns it, with status `cancelled` |
| `POST /webhooks/payments` | payment provider | Tells us how the charge of an order ended |
| `GET /reports/day?date=2031-05-10` | admin | Returns `{"date", "orders", "portions", "discount_minor", "delivery_minor", "income_minor"}`, as explained below |

**Slots.** We cook day and night. A slot starts every quarter of an hour (18:00, 18:15 and so on), and `slot` is that time. Customers can order for any slot, today or any later day, that starts 45 minutes or more after they order. Each slot has 5 places. An order takes one place, or two if it has more than 8 portions. It holds them from the moment it is made; `failed` and `cancelled` orders give them back.

**What an order can have.** From 1 to 20 portions, adding up all its items. The same dish can be in several items. Each option chosen adds its price to every portion of that item. `dishes_minor` is the price of all the portions with their options.

**Running out.** An order takes its portions from `portions_left` when it is made, and we never sell more than we have. The portions go back to the menu if the payment fails, or if the order is cancelled before the kitchen starts cooking it. After that, the food is lost. A dish with 0 portions stays on the menu. A new price is for new orders only.

**Zones.** `zone` is one of these four:

| Zone | `delivery_minor` | `dishes_minor` must be at least |
| --- | --- | --- |
| `collection` | 0 | no minimum |
| `centre` | 200 | 1200 |
| `north` | 350 | 2000 |
| `hills` | 500 | 3000 |

The minimum looks at `dishes_minor` before any discount. In `centre` and `north` the delivery is free if `dishes_minor` minus `discount_minor` is 50.00 euros or more. In `hills` it is never free. A delivery needs an `address`. For `collection` it can be left out, and then it is `null`.

**Three a day.** A customer can have at most 3 orders for slots of the same day. `failed` and `cancelled` orders do not count.

**Codes.** `discount_minor` is `percent` of `dishes_minor`, rounded down to a whole cent. There is no discount on the delivery. `percent` goes from 1 to 50. A code works only if `dishes_minor` is at least its `min_minor`. `last_day` is the last day to place an order with it, whatever the day of the slot. We also type in old codes, so it can be in the past. Each customer can use a code once, and all of them together `max_uses` times. A `failed` or `cancelled` order gives its use back. `spring` and `SPRING` are the same code, and we always return it in capitals. If the code of an order does not work, we do not take the order: nobody likes a full price by surprise. Without a code, `code` is `null`.

**Kitchen.** A `paid` order goes to `cooking`, then `ready`, then `done`, one step at a time and never back. The kitchen decides when, even days before.

**Cancelling.** A customer can cancel while the order is `pending` or `paid`. Our back office can also cancel it when it is `cooking` or `ready`. `refund_minor` is what we have to give back. It is 0 until an order that was paid is cancelled. If the customer cancels 2 hours or more before `slot`, it is the whole `total_minor`. Later than that, it is half of it, rounded up to a whole cent. If our back office cancels, it is always the whole. We send the refunds by hand: the service only tells us the amount.

**Report.** It covers the orders that were paid and whose `slot` is on that day. `orders` and `portions` say how many there are, and `discount_minor` and `delivery_minor` are the sums of those fields, all without the cancelled orders. `income_minor` is the sum of `total_minor` minus the sum of `refund_minor`, and it includes the orders that were cancelled after paying.

**Payment provider.** Ask for a charge with `POST {PSP_URL}/charges`, header `Idempotency-Key: <order id>` and body `{"order_id": <order id>, "amount_minor": <total_minor>}`. It answers `200` with `{"charge_id", "status": "pending"}`. Later it calls our webhook with `{"id": "evt_123", "type": "charge.succeeded", "order_id": <order id>, "amount_minor": 2250}`. The type is `charge.succeeded` or `charge.failed`. The order becomes `paid` or `failed`. The provider signs each call: `X-Timestamp` has the unix time in seconds, and `X-Signature` is `sha256=` followed by the hex HMAC-SHA256 of `<timestamp>.<raw body>` with `WEBHOOK_SECRET`.
