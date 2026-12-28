# Orders, the workshop and the rounds of our flower shop

We run a flower shop in Freetown with a workshop at the back and a few drivers. Orders are on slips of paper and in the phone, we run out of flowers we had promised, and nobody knows which driver has which bouquet. Build the service that replaces this, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. We will charge people from its numbers, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Days are written like `2031-05-10`, in UTC. Callers send `Authorization: Bearer <key>`: the shop uses `ADMIN_KEY`, and each customer, florist and driver uses the `api_key` they got when they were created. Ids can be numbers or strings.

## What we need

An order is always `{"id", "customer_id", "status", "delivery_date", "zone_id", "address", "recipient", "message", "items": [{"bouquet_id", "quantity", "unit_minor"}], "goods_minor", "delivery_minor", "total_minor", "to_pay_minor", "paid_minor", "florist_id", "driver_id", "reason"}`, with `null` where there is nothing to put. `status` is `placed`, `preparing`, `ready`, `out`, `delivered`, `failed` or `cancelled`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | Creates a person from `{"name", "role"}`: `customer`, `florist` or `driver`. Returns `201` with `{"id", "name", "role", "api_key"}` |
| `POST /flowers` | admin | A kind of flower from `{"name", "stock"}`. Returns `201` with `{"id", "name", "stock"}` |
| `GET /flowers` | admin, florist | `{"flowers": [...]}` |
| `POST /flowers/{id}/deliveries` | admin | Stems that arrive, `{"stems"}`. Returns `201` with the flower |
| `POST /flowers/{id}/waste` | admin, florist | Stems thrown away, `{"stems"}`. Returns the flower |
| `POST /bouquets` | admin | `{"name", "price_minor", "stems": [{"flower_id", "count"}]}`. Returns `201` with `{"id", "name", "price_minor", "on_sale": true, "stems"}` |
| `PUT /bouquets/{id}` | admin | `{"price_minor", "on_sale"}`. Returns the bouquet |
| `GET /bouquets` | everybody | `{"bouquets": [...]}` |
| `POST /zones` | admin | A delivery zone, `{"name", "fee_minor"}`. Returns `201` with `{"id", "name", "fee_minor"}` |
| `PUT /zones/{id}` | admin | `{"fee_minor"}`. Returns the zone |
| `GET /zones` | everybody | `{"zones": [...]}` |
| `POST /orders` | customer, admin | `{"items": [{"bouquet_id", "quantity"}], "delivery_date", "zone_id", "address", "recipient", "message"}`, and `customer_id` from the shop. `zone_id` `null` means it is collected at the shop. Returns `201` with the order |
| `GET /orders`, `GET /orders/{id}` | everybody | `{"orders": [...]}`, or one order |
| `POST /orders/{id}/start` | florist | Starts making it: `preparing` |
| `POST /orders/{id}/ready` | florist | `ready` |
| `POST /orders/{id}/out` | driver | Takes it out: `out` |
| `POST /orders/{id}/delivered` | driver, admin | `delivered` |
| `POST /orders/{id}/failed` | driver | `{"reason"}`: `failed` |
| `POST /orders/{id}/reschedule` | admin | `{"delivery_date"}`: `ready` again |
| `POST /orders/{id}/cancel` | customer, admin | `cancelled` |
| `POST /orders/{id}/payments` | admin | Money received, `{"amount_minor"}`. Returns `201` with the order |
| `POST /orders/{id}/refunds` | admin | Money given back, `{"amount_minor"}`. Returns `201` with the order |
| `GET /worksheet?date=` | admin, florist | `{"date", "flowers": [{"flower_id", "name", "stems"}]}` |

The calls on an order answer with the order. A call that works answers `200` unless the table says `201`.

**Ordering.** A bouquet is made of stems of one or more flowers. A customer orders for themselves; the shop takes orders by phone for a customer. A customer orders for tomorrow at the earliest, while the shop can also take an order for today. No order is taken for a day that has passed. A customer orders at most 30 days ahead, the thirtieth included; the shop has no such limit. A bouquet that is not on sale cannot be ordered.

**Money.** `goods_minor` is the bouquets, `delivery_minor` the delivery, `total_minor` both. An order collected at the shop has no delivery fee. An order keeps the prices of the bouquets and the fee of the zone of the moment it was placed; later changes do not touch it. `to_pay_minor` is what the customer has to pay as things stand: the total, or for a cancelled order what the cancellation costs. The shop can never record a payment of more than what is still to pay. The shop can never give back more than what was paid above what is to pay.

**Flowers.** The stems of an order are set aside when it is placed, and if any flower is short the whole order is refused and nothing changes. Nobody can throw away more stems than are in stock and not set aside.

**The workshop.** Only the florist who started an order can mark it ready.

**The rounds.** A driver takes out an order that is `ready` and has a zone. Only the driver who took an order out can mark it delivered or failed. A driver has at most 5 orders `out` at once. A driver cannot mark an order failed without saying why. An order that is collected is marked delivered by the shop when it is ready.

**When a delivery fails.** The shop gives it a new day, today or later, and it is `ready` again.

**Cancelling.** A customer can cancel only while the order is `placed`. The shop can cancel an order while it is `placed`, `preparing` or `ready`, not once it is out.

**Who sees what.** The shop sees everything, florists see the orders. A customer sees only their own orders. A driver sees the orders without money: all the amounts are `null`.

**Repeated calls.** Our apps send an `Idempotency-Key` header with every new order, delivery of stems, payment and refund and repeat the call when the connection fails: the same key gets the first answer and does nothing new, and with a different call it is refused. The list of orders goes from the earliest delivery day to the latest, and those of one day in the order they were placed.
