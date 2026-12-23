# Accounts, repairs and votes for the buildings we manage

We are a small office that manages buildings of flats for their owners. Today we do it with a spreadsheet, the phone and paper. Build the service that replaces them, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. We will ask for money from its numbers, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our office uses `ADMIN_KEY`, and each owner and each tenant uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Times are written like `2031-05-10T18:20:00Z`, days like `2031-05-10` and months like `2031-05`, always in UTC.

## What we need

A flat is always returned as `{"id", "building_id", "name", "share", "owner_id", "tenant_id"}`.

The account of a flat is always returned as `{"flat_id", "owed_minor", "credit_minor", "fees": [{"month", "amount_minor", "paid_minor"}]}`.

A payment is always returned as `{"id", "flat_id", "status", "amount_minor", "date"}`.

A repair is always returned as `{"id", "flat_id", "person_id", "place", "text", "status", "note", "cost_minor", "created_at"}`.

A vote is always returned as `{"id", "building_id", "question", "status", "closes_at", "yes", "no", "result"}`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | Creates a person from `{"name", "role"}`, where the role is `owner` or `tenant`. Returns `201` with `{"id", "name", "role", "api_key"}` |
| `POST /buildings` | admin | Creates a building with all its flats, from `{"name", "flats": [{"name": "2B", "share": 125, "owner_id", "tenant_id"}]}`. Returns `201` with `{"id", "name", "flats": [...]}` |
| `PUT /flats/{id}` | admin | Changes who owns or rents the flat, from `{"owner_id", "tenant_id"}`. Returns the flat |
| `POST /buildings/{id}/budgets` | admin | Enters the budget of a year from `{"year": 2031, "total_minor": 1200000}`. Returns `201` with `{"id", "building_id", "year", "total_minor"}` |
| `GET /flats/{id}/account` | the owner of the flat, admin | Returns the account, as it stands now |
| `POST /flats/{id}/payments` | admin | Records a payment from `{"amount_minor": 12500, "date": "2031-05-03"}`. Returns `201` with the payment, with status `recorded` |
| `POST /payments/{id}/cancel` | admin | Cancels a payment that the bank took back. Returns it, with status `cancelled` |
| `POST /repairs` | the owner or the tenant of the flat | Asks for a repair from `{"flat_id", "place": "flat", "text": "The kitchen tap leaks"}`. Returns `201` with the repair, with status `asked` |
| `GET /repairs` | owner, tenant, admin | Returns `{"repairs": [...]}` |
| `POST /repairs/{id}/status` | admin, the person who asked for it | Changes the status, as explained below. Returns the repair |
| `POST /buildings/{id}/votes` | admin | Opens a vote from `{"question", "closes_at"}`. Returns `201` with the vote, with status `open` |
| `POST /votes/{id}/ballots` | the owners of the building | Votes, from `{"choice": "yes"}` or `{"choice": "no"}`. Returns `{"vote_id", "choice"}` |
| `GET /votes/{id}` | the owners of the building, admin | Returns the vote |

**Buildings and flats.** Every flat has one owner, who can own several, and `tenant_id` is `null` when nobody rents it. `share` is the part of the building that belongs to the flat, in thousandths. The shares of the flats of a building add up to exactly 1000. Nobody is the tenant of two flats at the same time. The owner of a flat cannot change while the flat owes money. The owner of a flat cannot change while a vote is open in its building. When a tenant leaves a flat, the repairs they asked for there that are still `asked` become `cancelled`.

**Budget and fees.** Each flat pays its share of the budget in monthly fees, one for each month of the year. For example, with a total of 1200000, a flat with a share of 125 pays 12500 a month. The part of a flat for the whole year is rounded to the nearest cent, with half a cent up. The twelve fees of a year are equal, in whole cents, and the cents left over are added to December. A fee is due from day 1 of its month. A budget that we enter late still charges its twelve months, also those that have passed. A second budget for the same building and year is refused. `fees` in the account holds all the fees of the flat, due or not. Those `fees` go from the oldest month to the newest.

**Payments.** `owed_minor` is what is missing to cover the fees that are due, and `credit_minor` is the money received that no fee has used. The payments of a flat always cover its oldest fees first. Money that is left when nothing is owed waits as credit, and covers each later fee by itself as soon as that fee is due. The `date` of a payment can be in the past, but never in the future. Our bank program sends each payment with an `Idempotency-Key` header, sometimes twice: a repeated key records nothing and gets the first answer again, or is refused if the data is different. A payment can be cancelled until 60 days after its `date`, the last day included. After a payment is cancelled, the account is as if that money had never arrived. Cancelling a payment that is already `cancelled` changes nothing and returns it as it is.

**Repairs.** `place` is `flat` for something inside the flat, or `shared` for the stairs, the roof and the other common parts. The office moves a repair from `asked` to `accepted` or `rejected`, for example with `{"status": "accepted"}`, and from `accepted` to `done` with `{"status": "done", "cost_minor": 8000}`. The person who asked for it, and only that person, can send `{"status": "cancelled"}`. A repair can only be cancelled while it is still `asked`. The office can add a `note` to its changes, and the repair shows the last one, or `null`. We never reject a repair without a `note` that says why. `cost_minor` is `null` until the repair is `done`. The cost of a repair inside a flat becomes one more fee of that flat, for the month in which we mark it `done` and after the monthly one, while a `shared` repair charges nobody. Only owners can ask for a `shared` repair, a tenant cannot. One person can have at most 3 repairs in `asked`, and the next one is refused. A flat with three or more due fees not fully paid cannot ask for repairs inside it.

The office sees all the repairs, and everybody sees the ones they asked for. A `shared` repair is also seen by every owner and tenant of its building. The current owner of a flat also sees the repairs inside it that other people asked for. The list starts with the newest request.

**Votes.** `closes_at` is in the future when we open the vote. A vote lasts at most 30 days, that limit included. Its status is `closed` from `closes_at` on, by itself. The ballot of an owner weighs the sum of the `share` of all their flats in the building. An owner can vote again while the vote is `open`, and the new choice replaces the old one. An owner with any flat in the building that owes money at that moment cannot vote. `yes` and `no` are the totals of each side. While the vote is `open`, only the office sees `yes` and `no`, and owners get `null` in both. `result` is `null` until the vote is `closed`, and then it is `passed` if `yes` won or `failed` if `no` won. A tie is `failed`. The result is also `failed` when fewer than half of the people who own a flat in the building have voted.
