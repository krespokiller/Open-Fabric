# Orders and prepaid balance for our laundry

We are a laundry and dry cleaner with one shop. Today we use paper tickets and a notebook with the money that customers leave with us in advance, and both get lost. Build the service that replaces them, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. It handles real money, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each customer and each member of staff uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Days are written like `2031-05-10` and months like `2031-05`, always in UTC.

## What we need

A customer is always returned as `{"id", "name", "phone", "balance_minor"}`.

A service is always returned as `{"code", "name", "price_minor", "offered"}`.

An order is always returned as `{"id", "customer_id", "status", "express", "drop_off", "ready_by", "lines", "pieces", "total_minor", "charged_minor", "staff_id"}`. Each line is `{"code", "quantity", "price_minor"}`, with the price of one piece, and `pieces` adds up the quantities. `status` is `booked`, `received`, `ready`, `collected` or `cancelled`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /staff` | admin | Creates a member of staff from `{"name"}`. Returns `201` with `{"id", "name", "api_key"}` |
| `POST /customers` | staff | Creates a customer from `{"name", "phone"}`, with a balance of 0. Returns `201` with the customer and their `api_key` |
| `GET /customers/{id}` | that customer, staff, admin | Returns the customer, without the key |
| `POST /customers/{id}/top-ups` | staff, admin | Adds the customer's cash to the balance, from `{"amount_minor": 5000}`. Returns `201` with the customer |
| `PUT /services/{code}` | admin | Creates a service, or changes it, from `{"name", "price_minor": 350, "offered": true}`. Returns it |
| `GET /services` | customer, staff, admin | Returns `{"services": [...]}` |
| `POST /orders` | customer | Books an order from `{"drop_off": "2031-05-10", "express": false, "lines": [{"code": "shirt", "quantity": 2}]}`. Returns `201` with the order, with status `booked` |
| `GET /orders?drop_off=2031-05-10` | customer, staff | Returns `{"orders": [...]}` with the orders for that day. A customer gets their own, staff get those of everybody |
| `GET /orders/{id}` | its customer, staff, admin | Returns the order |
| `POST /orders/{id}/receive` | staff | Records what the customer really brings, from `{"day", "lines"}`. Returns the order, with status `received` |
| `POST /orders/{id}/progress` | staff | From `{"status": "ready", "day"}` or `{"status": "collected", "day"}`. Returns the order, with that status |
| `POST /orders/{id}/cancel` | its customer, staff | Cancels the order and returns it, with status `cancelled` |
| `GET /reports/sales?month=2031-05` | admin | Returns `{"month", "orders", "pieces", "revenue_minor"}`, as explained below |

**Customers.** The counter creates each customer on their first visit. Two customers cannot have the same phone, and spaces in it make no difference. A customer who asks for something of another one gets a `404`, as if it did not exist.

**Services.** The price list is ours and changes a few times a year. Customers see only the services with `offered` true, while staff and admin see them all. Nobody can add to an order a service with `offered` false, but the orders that already have it go on as normal. Each line keeps the price that its service had when the order was booked, and a service added at the counter takes the price of that moment.

**Balance.** Customers pay for everything from their balance, and what we give back returns to it. A top-up is at least 1000. Only the back office can record a top-up of more than 20000. A top-up of 10000 or more adds 10% extra as a gift. A top-up that would leave a balance over 50000 is refused whole, and only top-ups have this limit. The balance never goes below 0, except for a customer who already has a `collected` order, who can go down to -2000: any call that would take it lower is refused and changes nothing. Our apps send an `Idempotency-Key` header with every top-up and every new order, and the same key from the same caller does nothing the second time and gets the first answer again.

**Booking.** We open from Monday to Saturday, so no `drop_off` and no `day` of any step is a Sunday. The `drop_off` is today at the earliest and 30 days from today at the latest. An order has at most 40 pieces, both when it is booked and when it is received. We take at most 100 pieces for each `drop_off` day, adding up the orders that are not cancelled: a booking that does not fit is refused, but extra pieces at the counter are always welcome. Only 5 orders for each `drop_off` day can be express, cancelled ones aside. If a service comes in two lines of the same call, we join them into one. `ready_by` counts from `drop_off`, and from the real day once we receive the order: it is the third day we are open after it, or the very next one for an express order.

**Price.** `total_minor` is the price of all the pieces, plus 40% if the order is express. It is taken from the balance when the order is booked. `charged_minor` is what the order has taken from the balance until now, minus what it has given back. For example, an express order with two shirts at 350 and a coat at 1200 costs 1900 + 760 = 2660. An order of 10 pieces or more gets 10% off the price of its pieces, before any other percentage. The smallest total is 1500: an order that comes out lower costs 1500 anyway. Each percentage is rounded on its own to the nearest cent, with half a cent up.

**At the counter.** Staff type the `day` of each step themselves, so take it as they give it, even if it is not today. When we receive an order, its lines become the ones that staff send, the total is worked out again and the difference is charged or given back. `staff_id` is the member of staff who recorded the last step, and `null` before the first one. An order can be received from its `drop_off` day until 7 days later, both included. The steps go in order, from `booked` to `received`, `ready` and `collected`, and none is skipped, undone or recorded twice. The `day` of a step is never earlier than the day of the step before. The member of staff who marks an order as `ready` cannot be the one who received it. If an order is `ready` later than its `ready_by`, we give back 20% of its total at that moment. We keep clean clothes for free for 30 days after the day they are `ready`, and each day more costs 100, charged at collection. More than 90 days after an order was `ready` the clothes go to charity and it can no longer be collected. Every fifth `collected` order of a customer adds 500 to their balance once the collection is done.

**Cancelling.** Plans change, so a customer can cancel in the app or ask us to do it. Once we have received an order, nobody can cancel it. A customer who cancels before the `drop_off` day gets everything back, and 50% from that day on, but when staff cancel it is always everything.

**Looking up orders.** Staff keep the list of the day open on a screen at the counter. Express orders come first in the list and then the rest, each group in the order of booking. The list leaves out the cancelled orders. In what a customer receives, `staff_id` is always `null`.

**Report.** `orders` is how many orders the report counts, `pieces` adds up their pieces and `revenue_minor` adds up their `charged_minor`. It covers the `collected` orders, each in the month of the day on which it was collected.
