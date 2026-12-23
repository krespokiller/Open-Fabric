# Rentals for our tool shop

We rent tools and machines by the day to builders and to people who are fixing their house, and today we run it with a paper calendar and a card terminal. We want our app to do it. Build the service behind it in this project as an HTTP JSON API on top of the PostgreSQL database it is already connected to. Real customers will rent and pay through it, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`), `ADMIN_KEY`, `WEBHOOK_SECRET` and `PSP_URL`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each customer uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Days are written like `2031-05-10` and are always UTC days.

## What we need

A tool is always returned as `{"id", "name", "daily_price_minor", "deposit_minor", "units"}`. A rental is always returned as `{"id", "tool_id", "units", "from", "to", "status", "price_minor", "deposit_minor", "units_out", "late_fee_minor", "damage_minor", "refund_minor"}`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /tools` | admin | Creates a tool from `{"name", "daily_price_minor": 2000, "deposit_minor": 10000, "units": 4}`. Returns `201` with the tool |
| `GET /tools` | admin, customers | Returns `{"tools": [...]}` with all the tools, in the order they were created |
| `GET /tools/{id}/calendar?from=2031-05-01&to=2031-05-31` | admin, customers | Returns `{"days": [{"date": "2031-05-01", "free_units": 4}, ...]}`, as explained below |
| `POST /customers` | admin | Creates a customer from `{"email", "name"}`. Returns `201` with `{"id", "email", "name", "api_key"}` |
| `POST /rentals` | customer | Rents `{"tool_id", "units": 2, "from": "2031-05-10", "to": "2031-05-12"}`. Our app sends an `Idempotency-Key` header with every rental. Keeps the units for the customer and asks the payment provider for the charge. Returns `201` with the rental, with status `pending` |
| `GET /rentals` | customer | Returns `{"rentals": [...]}` with all the rentals of that customer, whatever their status, earliest `from` first |
| `GET /rentals/{id}` | the customer who made it, admin | Returns the rental |
| `POST /rentals/{id}/cancel` | the customer who made it, admin | Cancels a `pending` or `reserved` rental and returns it, with status `cancelled`. Its units are free again |
| `POST /rentals/{id}/hand-out` | admin | The customer has collected all the units of a `reserved` rental. Returns the rental, with status `handed_out` |
| `POST /rentals/{id}/return` | admin | Units of a `handed_out` rental come back, from `{"units": 1, "returned_on": "2031-05-12", "damage_minor": 0}`. Our back office sends an `Idempotency-Key` header with every return. Returns the rental |
| `POST /webhooks/payments` | payment provider | Tells us how the charge of a rental ended |
| `GET /reports/rentals?from=2031-05-01&to=2031-05-31` | admin | Returns `{"rentals", "income_minor", "late_fees_minor", "damage_minor", "deposits_held_minor"}`, as explained below |

**Tools and days.** `units` is how many equal pieces of the tool we have, at least 1. The price and the deposit of a tool are for one unit, and a small tool can have a deposit of 0. A rental includes both `from` and `to`, so it is one day long when they are the same. It lasts from 1 to 28 days. `from` is today or later, at most 180 days after today.

**Free units.** We need one day to check each unit after a rental, so a unit is taken from `from` until the day after `to`, both included. A customer can rent when there are enough free units on every day that the new rental would take. The units of `pending`, `reserved` and `handed_out` rentals are taken. If a unit comes back earlier or later than `to`, it is taken until the day after it came back instead. While it is not back we go by `to`, even if it is late.

**Calendar.** `days` has every day from `from` to `to`, both included, in order. One call covers at most 92 days. `free_units` is how many units nobody has taken on that day, and it is the same whoever asks. A late return can leave us with more units taken than we have: then it is 0.

**Price.** For each unit, a complete week costs 5 times `daily_price_minor`. The days that are left cost `daily_price_minor` each, but never more than a week. So 4 days cost 4 daily prices, 6 days cost 5, 9 days cost 7 and 13 days cost 10. Rentals of 3 units or more get 10% off the price of all the units, and that discount is rounded down to a whole cent. `deposit_minor` is the deposit of all the units, without discount. For example, 3 units for 9 days of a tool of 2000 a day with a deposit of 10000 have a `price_minor` of 37800 and a `deposit_minor` of 30000. The customer pays both together when they rent.

**Limit.** The deposits of one customer can add up to 1,500.00 euros at most, counting the new rental and all their `pending`, `reserved` and `handed_out` ones.

**Cancelling.** `refund_minor` is what we have to give back. It is 0 until a `reserved` rental is cancelled or a rental is `returned`. Whoever cancels a `reserved` rental, the whole deposit goes back. If the customer cancels at least 2 days before `from`, for example on the 8th or earlier when `from` is the 10th, the whole price goes back too. If the customer cancels later than that, half of the price goes back, rounded up to a whole cent. If our back office cancels, it is always the whole price. Cancelling a `pending` rental leaves it at 0. We send the refunds by hand.

**Handing out and coming back.** Many customers collect the evening before, so we can hand out from the day before `from`, but not earlier. `units_out` is how many units the customer has now. Units can come back in several parts, and the rental becomes `returned` when the last one is back: until then it stays `handed_out`. Our driver collects machines from building sites and we type in the return when we agree the day, or some days later, so `returned_on` can be in the past or in the future, but not before `from`. Coming back early does not change the price.

**Late units and damage.** Each day after `to`, up to and including `returned_on`, costs one and a half times `daily_price_minor` for each unit that comes back that late, rounded up to a whole cent day by day. The late fee of a unit is never more than the deposit of a unit. `damage_minor` in a return is what we charge for the damage in that part. In the rental, `late_fee_minor` and `damage_minor` are the sums of the parts so far. When it becomes `returned`, `refund_minor` is the deposit minus both. If they are more than the deposit, it is 0 and we send a bill for the rest outside this service.

**Report.** It covers the rentals that were paid and whose `from` is on a day from `from` to `to` of the call, both included. `rentals` is how many of them are `reserved`, `handed_out` or `returned` now. `income_minor` is the sum of the `price_minor` of those, plus the part of the price that we keep of the cancelled ones. `late_fees_minor` and `damage_minor` are the sums of those fields, also when only some units are back. `deposits_held_minor` is the sum of the `deposit_minor` of the ones that are `reserved` or `handed_out` now.

**Payment provider.** Ask for a charge with `POST {PSP_URL}/charges`, header `Idempotency-Key: <rental id>` and body `{"order_id": <rental id>, "amount_minor": <price_minor plus deposit_minor>}`. It answers `200` with `{"charge_id", "status": "pending"}`. Later it calls our webhook with `{"id": "evt_123", "type": "charge.succeeded", "order_id": <rental id>, "amount_minor": 67800}`. The type is `charge.succeeded` or `charge.failed`. The rental becomes `reserved` or `failed`; when it fails, its units are free again. The provider signs each call: `X-Timestamp` has the unix time in seconds, and `X-Signature` is `sha256=` followed by the hex HMAC-SHA256 of `<timestamp>.<raw body>` with `WEBHOOK_SECRET`.
