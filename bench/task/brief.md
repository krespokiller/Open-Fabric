# Checkout for our shop

We sell coffee gear online and the shop needs its checkout. Build it in this project as an HTTP JSON API on top of the PostgreSQL database it is already connected to. Real customers will pay through it, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`), `ADMIN_KEY`, `WEBHOOK_SECRET` and `PSP_URL`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each customer uses the `api_key` they got when they were created. Ids can be numbers or strings.

## What we need

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /products` | admin | Creates a product from `{"sku", "name", "price_minor", "stock"}`. Returns `201` with the same fields |
| `GET /products/{sku}` | admin, customers | Returns the product with its current stock |
| `POST /customers` | admin | Creates a customer from `{"email", "name"}`. Returns `201` with `{"id", "email", "name", "api_key"}` |
| `POST /checkout` | customer | Buys `{"items": [{"sku": "MUG", "qty": 3}]}`. Our app sends an `Idempotency-Key` header with every checkout. Takes the units out of stock, creates the order and asks the payment provider for the charge. Returns `201` with `{"order_id", "status": "pending", "subtotal_minor", "discount_minor", "total_minor"}` |
| `GET /orders/{id}` | customer, admin | Returns `{"id", "status", "subtotal_minor", "discount_minor", "total_minor"}` |
| `POST /orders/{id}/cancel` | customer, admin | Cancels an order that has not been paid and returns the order, with status `cancelled`. The units go back to stock |
| `POST /webhooks/payments` | payment provider | Tells us how a charge ended |
| `GET /sales/summary` | admin | Returns `{"paid_orders", "paid_total_minor"}`: how many orders were paid and how much money they add up to |

**Discount.** Orders of 10 units or more in total get 5% off the subtotal. There is no other discount.

**Payment provider.** Ask for a charge with `POST {PSP_URL}/charges`, header `Idempotency-Key: <order_id>` and body `{"order_id": <order_id>, "amount_minor": <total_minor>}`. It answers `200` with `{"charge_id", "status": "pending"}`. Later it calls our webhook with `{"id": "evt_123", "type": "charge.succeeded", "order_id": <order_id>, "amount_minor": 13500000}`. The type is `charge.succeeded` or `charge.failed`. The order becomes `paid` or `failed`; when it fails, the units go back to stock. The provider signs each call: `X-Timestamp` has the unix time in seconds, and `X-Signature` is `sha256=` followed by the hex HMAC-SHA256 of `<timestamp>.<raw body>` with `WEBHOOK_SECRET`.
