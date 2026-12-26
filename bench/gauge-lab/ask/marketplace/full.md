# Orders and accounts for our marketplace

We run a small marketplace: about eighty workshops sell what they make to buyers all over the country. Today the orders arrive by email, and one person works out by hand what we owe to each seller. Build the service that replaces all that, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. We will pay the sellers from its numbers, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each seller and each buyer uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Times are written like `2031-05-10T18:20:00Z`, always in UTC.

## What we need

A product is always returned as `{"id", "seller_id", "name", "price_minor", "stock", "on_sale"}`.

An order is always returned as `{"id", "buyer_id", "seller_id", "status", "lines": [{"product_id", "quantity"}], "address", "goods_minor", "delivery_minor", "total_minor", "commission_minor", "refunded_minor", "placed_at", "shipped_at", "delivered_at", "claims": [...]}`. A time that has not come yet is `null`.

A claim is always returned as `{"id", "order_id", "status", "amount_minor", "reason", "note", "opened_at"}`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /users` | admin | Creates a seller or a buyer from `{"name", "role": "seller"}` or `{"name", "role": "buyer"}`. Returns `201` with `{"id", "name", "role", "api_key"}` |
| `POST /products` | seller | Creates a product from `{"name", "price_minor": 1500, "stock": 10}`. Returns `201` with the product |
| `PUT /products/{id}` | its seller | Changes the product, from `{"name", "price_minor", "stock", "on_sale"}`, and returns it |
| `GET /products` | everybody with a key | Returns `{"products": [...]}` with the products of all the sellers |
| `POST /orders` | buyer | Places an order from `{"address", "lines": [{"product_id", "quantity": 2}]}`. Our app sends an `Idempotency-Key` header with every new order. Returns `201` with the order, with status `placed` |
| `GET /orders?status=placed` | buyer, seller, admin | Returns `{"orders": [...]}` with the orders in that status. A buyer gets their own, a seller gets those of their products, we get all |
| `POST /orders/{id}/ship` | its seller | Marks a `placed` order as `shipped` and returns it |
| `POST /orders/{id}/deliver` | admin | Marks a `shipped` order as `delivered`, from `{"delivered_at"}`, and returns it |
| `POST /orders/{id}/cancel` | its buyer, its seller | Cancels a `placed` order and returns it, with status `cancelled` |
| `POST /orders/{id}/claims` | its buyer | Opens a claim on a `delivered` order, from `{"amount_minor": 800, "reason"}`. Returns `201` with the claim, with status `open` |
| `POST /claims/{id}/decide` | the seller of the order, admin | Decides an `open` claim, from `{"decision": "accept", "note"}` or `{"decision": "reject", "note"}`. Returns it, with status `accepted` or `rejected` |
| `GET /sellers/{id}/balance` | that seller, admin | Returns `{"seller_id", "pending_minor", "owed_minor", "paid_minor"}`, as explained below |
| `POST /sellers/{id}/payouts` | admin | Records that we paid the seller. Returns `201` with `{"id", "seller_id", "amount_minor", "paid_at"}` |

**Products.** `stock` is the number of units that can still be ordered. A new product is on sale, and nobody can order it while `on_sale` is `false`. A price goes from 100 to 500000. A seller cannot have two products with the same name, and capitals make no difference. When a seller changes a price, the orders already placed keep the old one.

**The list of products.** It shows the prices and the stock of that moment. The cheapest product comes first, and at the same price the one created earlier. Products with no stock left are not in the list that buyers get. Products that are not on sale appear only for their own seller and for the back office.

**Placing an order.** All the products of an order are from one seller, and the order takes its units from the stock at once. Buyers pay us outside this service, so every order counts as paid. If any product has fewer units left than the buyer asks for, we refuse the whole order. An order can have at most 10 units of each product. An order with the same product in two lines is refused. A buyer can have at most 5 orders waiting to be shipped. If an `Idempotency-Key` comes again from the same buyer, we return the order it created the first time, or refuse the call if its content is different.

**What the buyer pays.** `goods_minor` is the price of all the units, and `total_minor` adds `delivery_minor` to it. Delivery costs 490 for each order. There is no charge for delivery when the goods come to 6000 or more. `refunded_minor` is the money that went back to the buyer, by a cancellation or by accepted claims.

**Shipping and delivery.** `shipped_at` is the moment of the call. The courier tells us later, so we type in `delivered_at`. A `delivered_at` in the future or earlier than `shipped_at` is refused. If we mark as delivered an order that already is, nothing changes and we get it as it was.

**Cancelling.** Only whole orders are cancelled, never one line. The units of a cancelled order go back to the stock of their products. The buyer gets back everything they paid for a cancelled order, delivery included. A buyer can cancel in the first 24 hours after `placed_at`, and again once 5 days have passed without shipping, while the seller can do it at any moment before shipping.

**Looking at orders.** `claims` holds all the claims made on the order. The newest order comes first. A call without `status` brings all the orders except the cancelled ones. In `claims`, the oldest goes first. The seller sees `address` as `null` once the order is `delivered` or `cancelled`. Buyers always see `commission_minor` as `null`. If somebody uses the id of an order or a claim of other people, we answer as if it did not exist.

**Claims.** A buyer who got something broken says how much money they want back, in `amount_minor`. An accepted claim gives back exactly that. A claim can be opened until 10 days after `delivered_at`. An order never has more than one `open` claim at a time. The `open` and `accepted` claims of an order cannot add up to more than its `total_minor`. The seller has 4 days from `opened_at` to decide, and after that only the back office can. Nobody can reject a claim without a `note` that says why. The back office can also accept a claim that was `rejected` before. Accepting a claim does not put any units back in stock.

**Our commission.** We keep 12% of `goods_minor` as our commission, and the seller gets the rest of the goods. The commission is only 9% in an order whose goods come to 30000 or more. The commission of each order is rounded to the nearest cent, with half a cent up. The money for delivery goes whole to the seller.

**What we owe.** An order gives money to its seller only when it is delivered. `pending_minor` is the money of delivered orders that we cannot pay yet, `owed_minor` is what we can pay today, and `paid_minor` is the sum of the payouts. The money of an order is pending until 14 days after `delivered_at`, and owed from then on. The amount of an accepted claim is taken from the money of the seller. While an order has an `open` claim, all its money stays pending. An accepted claim does not change our commission. If we had already paid the order when the claim is accepted, its amount is taken from `owed_minor`, which can go below zero.

**Payouts.** A payout pays all of `owed_minor` in one go, so there has to be something owed. We do not make payouts of less than 2000. Each seller gets at most one payout in a week, and our weeks go from Monday to Sunday.
