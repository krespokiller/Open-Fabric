# Parcel delivery in our city

We deliver parcels for the shops of one city, with our own riders on motorbikes. Shops ring us, riders write on their hands, and at night the cash never matches. Build the service that replaces this, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. Money moves on what it says, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our office uses `ADMIN_KEY`, and each shop and each rider uses the `api_key` they got when they were created. Ids can be numbers or strings. Times are written like `2031-05-10T18:20:00Z` and months like `2031-05`, always in UTC. Every step carries `at`, the moment when it happened: count with it and never with the clock of the server.

## What we need

A person is always returned as `{"id", "name", "role", "balance_minor", "cash_minor"}`. The balance of a shop is its money with us, negative when it owes us. The balance of a rider is what they have earned and we have not paid yet, and `cash_minor` is the cash of ours that they hold; it is `null` for a shop.

A parcel is always returned as `{"id", "shop_id", "rider_id", "zone", "weight_g", "cod_minor", "value_minor", "recipient", "address", "status", "code", "fee_minor", "attempts", "blocked", "requested_at", "closed_at"}`. `cod_minor` is the cash to collect from the recipient, `value_minor` what the shop declares the goods are worth, and `closed_at` when it was delivered, handed back, cancelled or lost.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | Creates a person from `{"name", "role": "shop"}` or `{"name", "role": "rider"}`, with balance and cash at 0. Returns `201` with the person and their `api_key` |
| `GET /people/{id}` | that person, admin | Returns the person |
| `POST /people/{id}/money` | admin | Records money from `{"kind", "amount_minor"}`: `topup` (a shop pays in) and `payout` (we pay a shop) move the balance of a shop; `handover` (a rider hands in cash) lowers `cash_minor`, and `wage` (we pay a rider) lowers their balance. Returns `201` with the person |
| `POST /parcels` | shop | Requests a delivery, from `{"zone", "weight_g", "cod_minor", "value_minor", "recipient", "address", "at"}`. The fee is taken from the balance of the shop. Returns `201` with the parcel, `requested`, with a code of six digits for the recipient |
| `GET /parcels?status=collected` | shop, rider, admin | Returns `{"parcels": [...]}`, in one status or all |
| `GET /parcels/{id}` | shop, rider, admin | Returns the parcel |
| `POST /parcels/{id}/assign` | admin | Gives a parcel to a rider, from `{"rider_id", "at"}`. It is `assigned` |
| `POST /parcels/{id}/collect` | rider | The rider takes an `assigned` parcel from the shop, from `{"at"}`. It is `collected` |
| `POST /parcels/{id}/deliver` | rider | Delivers a `collected` parcel, from `{"code", "at"}`, the code that the recipient gives. It is `delivered`, and the rider now holds the cash to collect |
| `POST /parcels/{id}/fail` | rider | Records a failed attempt on a `collected` parcel, from `{"at"}` |
| `POST /parcels/{id}/return` | rider | Hands a `returning` parcel back to the shop, from `{"at"}`. It is `returned` |
| `POST /parcels/{id}/cancel` | shop | Cancels, from `{"at"}`. It is `cancelled` |
| `POST /parcels/{id}/unblock` | admin | Unblocks a parcel, from `{"at"}` |
| `POST /parcels/{id}/lost` | admin | Marks a parcel as lost, from `{"at"}`. It is `lost` |
| `GET /reports/monthly?month=2031-05` | admin | Returns `{"month", "parcels", "delivered", "returned", "fees_minor", "cod_minor"}`, as explained below |

**Fees.** Delivery costs 200 in zone 1, 300 in zone 2 and 450 in zone 3. Above 5000 grams, each started kilo costs 30 more. We carry nothing heavier than 20000 grams. A shop can owe us up to 5000, and a request that would take it further is refused. From the eleventh parcel a shop requests on the same day on, cancelled ones included, each costs 10% less. `fee_minor` is what the shop was charged when requesting.

**Riders.** A rider has at most 6 parcels at a time that are `assigned`, `collected` or `returning`. A rider who holds 100000 or more of our cash gets no new parcels. The cash to collect on one parcel is at most 100000. Until the parcel is collected, the office can give it to another rider. Only the rider who has the parcel can collect it, deliver it, record a failed attempt or hand it back. Riders collect, deliver, fail and hand back only from 07:00 until 20:00. A step with an `at` earlier than the previous step of that parcel is refused.

**Cancelling.** A shop that cancels before there is a rider gets the whole fee back. Once a rider is assigned, a cancellation keeps 100 of the fee. A parcel that has been collected can no longer be cancelled.

**At the door.** `code` is `null` once the parcel is delivered, returned, cancelled or lost. Only the shop sees the code; riders and the office get `null`. After 3 wrong codes, the parcel cannot be delivered until the office unblocks it. After the second failed attempt the parcel is `returning`: it goes back to the shop. After a failed attempt the rider cannot deliver it or fail it again until the next day. `attempts` counts the failed attempts.

**Money.** When a parcel is delivered, the rider earns 60% of its fee. For a return the rider earns what the shop is charged for it. When a parcel is handed back, the shop is charged half its fee again, rounded down. The cash collected goes to the shop's balance at the delivery, less a fee of 2%. The 2% is rounded down to a whole cent. A rider cannot hand in more cash than they hold. A payout can never take a shop's balance below zero. A rider cannot be paid more than they are owed. A money entry sent twice with the same `Idempotency-Key` header counts once. A request repeated by the same shop with the same `Idempotency-Key` header returns the first parcel and charges nothing more.

**Lost parcels.** When the office marks a collected or returning parcel as lost, the shop gets back the fee and the declared value. For the declared value we pay at most 50000. The rider earns nothing for it.

**Who sees what.** A shop gets only its own parcels and a rider only those assigned to them; the office gets all. Riders do not see `fee_minor` or `value_minor`: they get `null`. Lists start with the parcel requested last.

**Report.** For one month: `parcels`, `delivered` and `returned` are numbers of parcels, `fees_minor` is what the shops have paid us for those parcels, after what was given back and what was charged for returns, and `cod_minor` is the cash collected on the delivered ones. Cancelled parcels are left out of the report. A parcel counts in the month in which it was requested, for all the figures.
