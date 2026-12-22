# Deliveries for our courier company

We deliver parcels in our city for local shops, and today we run it with a chat group and a notebook. Build the service that replaces them, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. Our back office and our couriers will work with it every day and it keeps the accounts of real cash, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each courier uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Times are written like `2031-05-10T18:20:00Z` and days like `2031-05-10`, always in UTC.

## What we need

A delivery is always returned as `{"id", "status", "address", "distance_m", "cash_minor", "deliver_by", "courier_id", "finished_at", "fee_minor"}`. `courier_id` is `null` until a courier takes it. `finished_at` and `fee_minor` are `null` until it is finished.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /couriers` | admin | Creates a courier from `{"name", "phone"}`. Returns `201` with `{"id", "name", "phone", "api_key"}` |
| `POST /deliveries` | admin | Creates a delivery from `{"address", "distance_m": 4200, "cash_minor": 2500, "deliver_by": "2031-05-10T18:30:00Z"}`. Our back office sends an `Idempotency-Key` header with every new delivery. Returns `201` with the delivery, with status `open` |
| `GET /deliveries/open` | admin, couriers | Returns `{"deliveries": [...]}` with all the deliveries with status `open`, earliest `deliver_by` first |
| `GET /deliveries/{id}` | courier, admin | Returns the delivery |
| `POST /deliveries/{id}/take` | courier | The courier takes an `open` delivery. Returns it, with status `taken` |
| `POST /deliveries/{id}/pick-up` | courier | The courier has collected the parcel of a `taken` delivery from the shop. Returns the delivery, with status `picked_up` |
| `POST /deliveries/{id}/finish` | courier | Ends a `picked_up` delivery from `{"result": "delivered", "at": "2031-05-10T18:20:00Z"}`. The result is `delivered` or `failed`, and it becomes the status. Returns the delivery, with `at` as its `finished_at` |
| `POST /deliveries/{id}/cancel` | admin | Cancels an `open` or `taken` delivery and returns it, with status `cancelled` |
| `GET /couriers/{id}/account` | courier, admin | Returns `{"in_hand", "cash_held_minor", "fees_due_minor"}`, as explained below |
| `POST /couriers/{id}/settlements` | admin | Settles with a courier from `{"counted_minor": 12500}`. Our back office sends an `Idempotency-Key` header with every settlement. Returns `201` with `{"id", "deliveries", "expected_minor", "counted_minor", "difference_minor", "fees_minor"}` |
| `GET /reports/day?date=2031-05-10` | admin | Returns `{"date", "delivered", "late", "failed", "cash_minor", "fees_minor"}`, as explained below |

**Times.** On busy days we type in deliveries after the shop has phoned them in, so `deliver_by` can already be in the past. Couriers often tap take, pick up and finish together at the end of their round, so `at` can be hours or days before those taps. `at` is when the parcel was really delivered or the attempt really failed, and it is the time that counts for lateness and for the report.

**Cash on delivery.** `cash_minor` is what the person at the door has to pay, and it is 0 when there is nothing to collect. Couriers always collect the whole amount. If the person does not pay it all, the courier keeps the parcel, collects nothing and finishes with `failed`. So a `delivered` delivery means that the courier now holds its `cash_minor`.

**Fees.** `fee_minor` is what we pay the courier for a delivery. A `delivered` one pays 4.00 euros, which covers the first 3,000 metres of `distance_m`. Each further 1,000 metres, complete or just started, adds 0.60 euros: 3000 metres pay 400, 3001 pay 460, 4000 pay 460 and 4001 pay 520. If the delivery is late, which means that `at` is after `deliver_by`, the courier gets half of that fee. A `failed` one pays 2.00 euros, whatever the distance and the time.

**Limits.** A courier can have at most 3 deliveries in hand, which are the ones they have with status `taken` or `picked_up`. A courier who holds 300.00 euros or more in cash cannot take another delivery until we settle with them. They can still pick up and finish the ones they have.

**Account and settling.** At the end of a shift the courier brings the cash to our office, and we count it and pay the fees. A settlement covers all the `delivered` and `failed` deliveries of that courier that no earlier settlement covers, and we only make one when there is at least one of them. `deliveries` is how many it covers, `expected_minor` is the sum of the `cash_minor` of the `delivered` ones, `fees_minor` is the sum of all their fees, and `difference_minor` is `counted_minor` minus `expected_minor`. Sometimes the count does not match. We settle all the same, and talk to the courier about the difference outside this service. In the account, `in_hand` is the number of deliveries in hand, `cash_held_minor` is the `expected_minor` that a settlement would have now, and `fees_due_minor` is the `fees_minor` it would have now. After a settlement, both start again from 0.

**Report.** It covers the deliveries whose `finished_at` is on that day, settled or not. `delivered` and `failed` are how many ended in each way, and `late` is how many of the `delivered` ones were late. `cash_minor` is the sum of the `cash_minor` of the `delivered` ones, and `fees_minor` is the sum of the fees of the `delivered` and `failed` ones.
