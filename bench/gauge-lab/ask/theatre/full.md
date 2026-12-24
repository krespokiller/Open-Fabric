# Seat sales for our small theatre

We are a theatre with one stage, and we sell our own seats. Today we use a paper plan and a notebook. Build the service that replaces them, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. We will sell with it, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each customer and each usher uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Times are written like `2031-05-10T18:20:00Z` and months like `2031-05`, always in UTC.

## What we need

A person is always returned as `{"id", "name", "role", "friend", "balance_minor"}`. For an usher the last two are `null`.

A performance is always returned as `{"id", "title", "starts_at", "on_sale_at", "status", "seats_free"}`. Its status is `scheduled` or `cancelled`.

An order is always returned as `{"id", "customer_id", "performance_id", "status", "seats", "total_minor", "held_until", "refund_minor", "tickets"}`. `seats` is a list like `["A1", "A2"]`, in the order asked for. `tickets` is empty until the order is paid; from then on it has one `{"seat", "code", "used"}` for each seat, in the same order, and every `code` is different. `refund_minor` is what we gave back, or `0`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | Creates an usher from `{"name", "role": "usher"}`, or a customer from `{"name", "role": "customer", "friend": true}`, with balance 0. Returns `201` with the person and their `api_key` |
| `GET /people/{id}` | that person, admin | Returns the person, without the key |
| `POST /people/{id}/top-ups` | admin | Adds money to the balance of a customer, from `{"amount_minor": 5000}`. Returns `201` with `{"id", "customer_id", "amount_minor", "balance_minor"}`, with the balance after it |
| `POST /performances` | admin | Creates a performance from `{"title", "starts_at", "on_sale_at", "rows": [{"row": "A", "seats": 12, "price_minor": 2500}]}`. The seats of that row are `A1` to `A12`. No row name is repeated. Returns `201` with the performance |
| `GET /performances` | anyone with a key | Returns `{"performances": [...]}` |
| `GET /performances/{id}/seats` | anyone with a key | Returns `{"seats": [{"seat", "status", "price_minor"}]}` with every seat, `free`, `held` or `sold`, and its full price |
| `POST /performances/{id}/cancel` | admin | Cancels the performance and all its `held` and `paid` orders, and returns the performance. Nothing more is sold for it |
| `POST /orders` | customer | Holds seats from `{"performance_id", "seats": ["A1", "A2"]}`, at least one and none repeated. Returns `201` with the order, with status `held` |
| `GET /orders/{id}` | the customer, any usher, admin | Returns the order |
| `POST /orders/{id}/pay` | the customer | Pays a `held` order from the balance of the customer. Returns it, with status `paid` |
| `POST /orders/{id}/cancel` | the customer | Cancels a `held` or `paid` order and returns it, with status `cancelled` |
| `POST /performances/{id}/entries` | usher | Lets somebody in, from `{"code"}`. Marks the ticket as used and returns `{"seat", "customer_name", "entered_at"}` |
| `GET /reports/sales?month=2031-05` | admin | Returns `{"month", "tickets_sold", "tickets_used", "income_minor"}`, as explained below |

**Performances.** The back office enters each performance. A new performance has to start in the future. Two performances never start less than 3 hours apart, not counting the cancelled ones. A performance that has already started cannot be cancelled. The list of performances goes from the earliest `starts_at` to the latest. The list of performances has only those that have not started yet. Cancelled performances stay in the list of performances. The seat plan goes row by row, in the order in which we gave the rows, and by seat number inside each row.

**Ordering seats.** Customers can order from `on_sale_at`. Friends of the theatre can already order 48 hours before `on_sale_at`. Once the performance has started, nobody can order seats or pay for a `held` order. An order gets all its seats or none: if any of them is not free, the whole order is refused. A customer can have at most 8 seats of the same performance, adding up all their `held` and `paid` orders. A customer has at most one `held` order at a time, whatever the performance. An order cannot leave a free seat alone, with no other free seat right beside it in its row, unless that seat was already alone before. `held_until` is 10 minutes after the order is made. An order still unpaid at `held_until` becomes `expired`: its seats are free again and it can no longer be paid or cancelled. Our app sends an `Idempotency-Key` header with every new order, and a second call from the same customer with the same key returns the order already made.

**Prices.** `total_minor` is the sum of the prices of the seats, and it is fixed when the order is made. Friends pay 10% less for each seat. The reduced price of each seat is rounded to the nearest cent, with half a cent up, before adding up the order. An order of more than 4 seats pays the full price for all of them, friends too.

**Balance.** Customers bring cash and we put it on their balance. Each top-up is at least 500 cents. A top-up cannot take the balance over 100000 cents, although money we give back can. The counter sends an `Idempotency-Key` header with every top-up, and a second call for the same customer with the same key returns the first top-up and adds nothing. If the balance does not cover the whole total, the payment is refused and the order stays `held` as it was. Paying an order that is already `paid` returns it as it is and charges nothing more.

**Cancelling.** What we give back for a `paid` order goes to the balance of the customer. A customer who cancels a `paid` order gets the whole total back if there are 72 hours or more left until the start, and half of it, rounded down to a whole cent, if there are less. A customer cannot cancel a `paid` order when less than 24 hours are left until the start. The seats of a cancelled order go back on sale at once. When we cancel a performance, each of its `paid` orders gets its whole total back. Cancelling an order or a performance that is already `cancelled` returns it as it is and gives back nothing more.

**Who sees what.** The table says who makes each call. Ushers do not see money: in the orders they look up, `total_minor` and `refund_minor` are `null`. For an order of somebody else, a customer gets the same answer as for an order that does not exist.

**At the door.** Ushers read the code of each ticket. No ticket is accepted earlier than 45 minutes before the start. From 20 minutes after the start, no ticket is accepted. Each ticket lets somebody in only once, also when two ushers read it at the same moment: the second reading is refused. A ticket is refused at any performance that is not its own. The tickets of a cancelled order are refused at the door.

**Report.** `tickets_sold` counts the tickets of the `paid` orders, and `tickets_used` how many of those have been used. Tickets and money count in the month in which the performance starts, not in the month of the payment. `income_minor` is what customers paid minus what we gave back. Performances that have not started yet count in the report too.
