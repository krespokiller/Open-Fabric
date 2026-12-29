# Our repair workshop

We repair phones and small appliances. Things come in at the counter, a technician looks at them and says what it will cost, the customer says yes or no, and we repair. Today all of it is on paper tags that fall off. Build the service that replaces them, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. People pay what it says, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our counter uses `ADMIN_KEY`, and each customer and each technician uses the `api_key` they got when they were created. Ids can be numbers or strings. Days are written like `2031-05-10` and months like `2031-05`. The power goes often and things are written down late, so every step carries `on`, the day when it happened: count with it and never with the clock of the server.

## What we need

A person is always returned as `{"id", "name", "role", "phone"}` and a part as `{"id", "name", "price_minor", "stock"}`.

A repair is always returned as `{"id", "customer_id", "technician_id", "kind", "item", "problem", "urgent", "wet", "unlock_code", "status", "outcome", "minutes", "parts", "quoted_minor", "checkup_minor", "labour_minor", "parts_minor", "total_minor", "paid_minor", "received_on", "quoted_on", "ready_on", "delivered_on", "guarantee_until", "guarantee_of"}`. `parts` is a list of `{"part_id", "quantity", "unit_minor"}`. `total_minor` is `checkup_minor` plus `labour_minor` plus `parts_minor`, without storage; the four are 0 until the first quote, and from then on the total is what the quote says, also before the customer answers. `quoted_minor` is the total of the last quote. `ready_on` is the day from which the thing can be collected: when it was finished, given up, or the customer said no. `outcome` is `repaired`, `declined` or `given_up` from that day on.

The bill of a repair on a day is `{"repair_id", "on", "total_minor", "storage_minor", "due_minor", "paid_minor", "left_minor"}`: `due_minor` is the total and the storage up to that day, `paid_minor` what was paid less what was given back, and `left_minor` the difference, negative when we have to give money back.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | Creates a person from `{"name", "role", "phone"}`, with `role` `customer` or `technician`. Returns `201` with the person and their `api_key` |
| `GET /people/{id}` | that person, admin | Returns the person |
| `GET /people/{id}/earnings?month=2031-05` | that technician, admin | Returns `{"technician_id", "month", "repairs", "earned_minor"}` |
| `POST /parts` | admin | Creates a part from `{"name", "price_minor", "stock"}`. Returns `201` with the part |
| `PUT /parts/{id}` | admin | Changes the price, from `{"price_minor"}` |
| `POST /parts/{id}/arrivals` | admin | Adds `{"count"}` units to the stock. Returns `201` with the part |
| `GET /parts` | technician, admin | Returns `{"parts": [...]}` |
| `POST /repairs` | admin | Takes a thing in, from `{"customer_id", "kind", "item", "problem", "urgent", "wet", "unlock_code", "on"}`, with `kind` `phone` or `appliance`. `unlock_code` can be `null`. Returns `201` with the repair, `received` |
| `GET /repairs?status=ready` | customer, technician, admin | Returns `{"repairs": [...]}`, in one status or all |
| `GET /repairs/{id}` | customer, technician, admin | Returns the repair |
| `GET /repairs/{id}/bill?on=2031-05-10` | customer, admin | Returns the bill on that day |
| `POST /repairs/{id}/assign` | admin | Gives the repair to a technician, from `{"technician_id", "on"}` |
| `POST /repairs/{id}/quote` | technician | Says what it will take, from `{"minutes", "parts": [{"part_id", "quantity"}], "on"}`. It is `quoted` |
| `POST /repairs/{id}/accept` | customer, admin | The customer says yes to a `quoted` repair, from `{"on"}`. It is `accepted` |
| `POST /repairs/{id}/decline` | customer, admin | The customer says no to a `quoted` repair, from `{"on"}`. It is `declined` |
| `POST /repairs/{id}/start` | technician | Starts an `accepted` repair, from `{"on"}`. It is `repairing` |
| `POST /repairs/{id}/finish` | technician | Finishes a `repairing` one, from `{"minutes", "on"}`, the minutes it really took. It is `ready` |
| `POST /repairs/{id}/give-up` | technician | It cannot be repaired, from `{"on"}`. It is `given_up` |
| `POST /repairs/{id}/payments` | admin | Records money from `{"kind", "amount_minor", "on"}`: `payment` (the customer pays) or `refund` (we give back). Returns `201` with the bill on that day |
| `POST /repairs/{id}/deliver` | admin | Hands the thing back, from `{"on"}`. It is `delivered` |
| `POST /repairs/{id}/abandon` | admin | We keep a thing that nobody collected, from `{"on"}`. It is `abandoned` |
| `POST /repairs/{id}/claim` | customer, admin | The thing fails again under guarantee, from `{"problem", "unlock_code", "on"}`. Returns `201` with a new repair of the same thing, whose `guarantee_of` is the first |
| `GET /reports/monthly?month=2031-05` | admin | Returns `{"month", "received", "repaired", "declined", "given_up", "labour_minor", "parts_minor", "checkups_minor", "storage_minor"}`, as explained below |

**Looking at it and quoting.** Looking at a phone costs 5000 and at an appliance 8000, but it is charged only when the customer says no to the quote. An hour of work costs 30000 on a phone and 20000 on an appliance. Work is charged by the half hour, and each started half hour counts whole. An urgent repair costs 50% more for the work, not for the parts. A customer who has already had 3 things repaired and handed back when we quote pays 10% less for the work. Repairs under guarantee do not count for those 3. A part is charged at its price when it was quoted, even if the price changes later. Until the customer answers, the technician can quote again, and the last quote is the one that counts. What does not come out in whole cents is rounded down.

**The answer.** The customer answers, or the counter when they answer by phone. A quote is good for 15 days: on the fifteenth day after it the customer can still say yes, and later they cannot. They can say no at any time. Nothing is paid before the customer says yes or no.

**At the bench.** A technician has at most 5 repairs at a time that are `received`, `quoted`, `accepted` or `repairing`. Until a repair is started, the counter can give it to another technician. Only the technician who has the repair can quote it, start it, finish it or give it up. A repair of 100000 or more is not started until at least half of it is paid. Starting a repair takes its parts from the stock, and it cannot start while a part is missing. A technician can give up at any moment before finishing. When a repair is given up, the customer pays nothing and any parts taken go back to the stock. A step, payments included, with an `on` earlier than the previous step of that repair is refused.

**The final price.** It is worked out as the quote was, with the minutes it really took. It is never more than 10% above the quote: what goes over is taken off the work.

**Paying and collecting.** Nobody can pay more than what is left to pay on that day. We never give back more than what we have to. A thing that is `ready`, `declined` or `given_up` is handed back only when nothing is left to pay and nothing is left to give back. From the thirty-first day after it can be collected, each day costs 500 of storage. Storage is never more than 20000. A thing that was given up and one repaired under guarantee pay no storage. When a thing has waited 120 days, the counter can keep it as abandoned.

**Guarantee.** What we repaired has a guarantee until the 90th day after it is handed back for a phone, and until the 180th for an appliance, that day included. What came in wet has no guarantee. A repair under guarantee costs nothing, neither work nor parts. It needs no yes: once quoted it can be started. It goes straight to the technician who did the first repair, even if they already have 5. It gives no guarantee of its own: the one of the first repair goes on until its day. A repair can have only one repair under guarantee open at a time, that is, not yet handed back or abandoned. It comes in neither urgent nor wet.

**Who sees what.** A customer gets only their own repairs and a technician only those in their name, also once they are over; the counter gets all. Only the technician who has the repair sees the unlock code; the customer and the counter get `null`. Once the thing is handed back or abandoned, the unlock code is erased and it is `null` for everybody. Lists start with the urgent ones, and within each group with the one received first.

**Twice.** A payment or a refund sent twice with the same `Idempotency-Key` header counts once. A thing taken in twice with the same `Idempotency-Key` header is one repair, and the first one is returned. The same goes for parts that arrive and for claims.

**What a technician earns.** A technician earns 30% of the work charged on each repair, in the month in which it is handed back. `repairs` is how many repaired things were handed back, without those under guarantee.

**Report.** For one month: `received` is how many things came in, and the rest is about the things handed back in that month: how many had been `repaired`, `declined` and `given_up`, and what was charged for work, parts, looking and storage. Repairs under guarantee are left out of the report.
