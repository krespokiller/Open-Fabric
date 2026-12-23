# Stock for our wholesale business

We sell cleaning and kitchen goods to shops and restaurants from three warehouses, and we keep the stock in a spreadsheet that is wrong every Friday. Build the service that replaces it, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. Our back office, our sellers and the people in the warehouses will work with it all day, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Quantities are whole units, unless we say cases. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each person of the staff uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Times are written like `2031-05-10T18:20:00Z` and days like `2031-05-10`, always in UTC.

Our warehouses are `north`, `south` and `harbour`, and there are no others. The staff are sellers, who work with all the warehouses, and keepers, who each work in one warehouse.

## What we need

A reservation is always returned as `{"id", "status", "product_id", "warehouse", "seller_id", "quantity", "shipped_quantity", "ship_on", "shipped_at", "total_minor"}`. `seller_id` is `null` when our back office made it. Until it is shipped, `shipped_quantity` is 0 and `shipped_at` is `null`. A move is always returned as `{"id", "status", "product_id", "from", "to", "quantity", "arrived_quantity", "lost_quantity"}`. Until it arrives, the last two are `null`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /products` | admin | Creates a product from `{"name", "case_size": 12, "price_minor": 250, "keep_back": 24}`. Returns `201` with `{"id", "name", "case_size", "price_minor", "keep_back"}` |
| `POST /staff` | admin | Creates a person from `{"name", "role": "keeper", "warehouse": "north"}`. The role is `keeper` or `seller`, and a seller comes without `warehouse`. Returns `201` with `{"id", "name", "role", "warehouse", "api_key"}`, where `warehouse` is `null` for a seller |
| `POST /receipts` | keeper | Goods came in to the warehouse of the keeper, from `{"product_id", "cases": 10, "broken_units": 3, "received_on": "2031-05-10"}`. The keeper's app sends an `Idempotency-Key` header with every receipt. Returns `201` with `{"id", "product_id", "warehouse", "units", "received_on"}` |
| `GET /stock?warehouse=north` | admin, sellers, the keepers of that warehouse | Returns `{"warehouse", "stock": [{"product_id", "on_hand", "reserved", "available", "low"}]}`, as explained below |
| `POST /reservations` | seller, admin | Reserves goods for an order from `{"product_id", "warehouse": "north", "quantity": 30, "ship_on": "2031-05-10"}`. Our app sends an `Idempotency-Key` header with every reservation. Returns `201` with the reservation, with status `reserved` |
| `GET /reservations` | admin, seller, keeper | Returns `{"reservations": [...]}`, whatever their status, earliest `ship_on` first and, for the same day, the oldest reservation first. Our back office gets all of them, a seller gets their own, and a keeper gets the ones of their warehouse |
| `POST /reservations/{id}/ship` | a keeper of its warehouse | The goods of a `reserved` reservation left, from `{"quantity": 28, "at": "2031-05-10T18:20:00Z"}`. Returns it, with status `shipped` and with `at` as its `shipped_at` |
| `POST /reservations/{id}/cancel` | the seller who made it, admin | Cancels a `reserved` reservation and returns it, with status `cancelled` |
| `POST /moves` | admin | Sends goods from one warehouse to another, from `{"product_id", "from": "north", "to": "south", "quantity": 40}`. Our back office sends an `Idempotency-Key` header with every move. Returns `201` with the move, with status `on_the_way` |
| `POST /moves/{id}/arrive` | a keeper of the warehouse in `to` | A move that was `on_the_way` arrived, from `{"quantity": 38}`. Returns it, with status `arrived` |
| `POST /counts` | keeper | Somebody counted a product in the warehouse of the keeper, from `{"product_id", "counted": 95}`. The keeper's app sends an `Idempotency-Key` header with every count. Returns `201` with `{"id", "product_id", "warehouse", "expected", "counted", "difference", "cancelled_reservations": [...]}` |
| `GET /reports/products/{id}?from=2031-05-01&to=2031-05-31` | admin | Returns `{"received_units", "shipped_units", "sales_minor", "lost_units", "found_units"}`, as explained below |

**Stock.** `on_hand` is what is physically in the warehouse, `reserved` is the sum of `quantity` of its reservations with status `reserved`, and `available` is `on_hand` minus `reserved`. The list has all our products, also the ones that this warehouse does not have, in the order they were created. `low` is `true` when `available` is less than the `keep_back` of the product.

**Goods that come in.** Our suppliers send only full cases of `case_size` units. Some units come broken, and we throw those away at the door, so `units` is what the cases hold minus `broken_units`. Keepers sometimes type a receipt in later: `received_on` can be today or any of the 7 days before today.

**Reserving.** Only units that are `available` can be reserved. In each warehouse we keep back some units of each product for emergencies: a reservation of a seller has to leave at least `keep_back` units `available` there. Our back office can use those units too. `ship_on` can be any day from today to 30 days after today, both included.

**Price.** Sellers can reserve any number of units, but full cases are cheaper. The units of the reservation make as many full cases as possible. A full case costs 8% less than its units would cost one by one, and the price of each case is rounded down to a whole cent. The units left over cost `price_minor` each. For example, 30 units of a product of 250 in cases of 12 cost 2 cases of 2760 plus 6 units of 250, so `total_minor` is 7020.

**Limit of a seller.** The reservations of one seller that have status `reserved` can add up to at most 2,000.00 euros of `total_minor`, including the new one. Our back office has no limit.

**Shipping.** Sometimes the keeper finds fewer good units than we promised, so a keeper can ship less than `quantity`, but at least one unit and never more than `quantity`. The customer gets nothing else later and pays only what left: `shipped_quantity` is what left, `total_minor` becomes the price of that number of units, and `quantity` stays as it was. The units that did not leave are still in the warehouse and are no longer reserved. Keepers often type the shipments in when they have time, so `at` can be hours or days before that. `at` is when the van really left, and it is the time that counts for the report.

**Moving.** Only units that are `available` can be moved. The units we keep back can be moved too. From the moment we create the move, its units are no longer in the first warehouse, and they are not in the second one until they arrive. The keeper says how many arrived, from 0 to `quantity`. Those go into the stock of the second warehouse, and the others are lost: `lost_quantity` is how many.

**Counting.** The count is always right and our numbers are wrong, so `on_hand` becomes `counted`, which can be 0. `expected` is the `on_hand` that we had before, and `difference` is `counted` minus `expected`. If there are now fewer units than the ones reserved in that warehouse, we cannot keep all our promises: we cancel whole reservations of that product in that warehouse, the newest first, and stop as soon as the ones that remain fit in `on_hand`. `cancelled_reservations` has the ids of the ones we cancelled, and it is empty when there was no need.

**Report.** It covers one product in all the warehouses, on the days from `from` to `to`, both included. `received_units` is the sum of `units` of the receipts whose `received_on` is one of those days. `shipped_units` and `sales_minor` are the sums of `shipped_quantity` and `total_minor` of the reservations that were shipped on those days. `lost_units` is what was lost in moves that arrived on those days, plus what was missing in the counts made on those days. `found_units` is what the counts made on those days found in excess. A count with units missing and another one with units in excess do not cancel each other out. For the counts and for the arrivals of moves, the day is the day on which the keeper told us.
