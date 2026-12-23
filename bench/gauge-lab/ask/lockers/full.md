# Parcel lockers for our towns

We have parcel lockers in five small towns. Couriers leave parcels in them, and neighbours pick them up with a code. Today we run it with phone calls and a spreadsheet, and we lose track of doors and money. Build the service that replaces them, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. Doors will open because of what it says, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each courier and each neighbour uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Times are written like `2031-05-10T18:20:00Z` and months like `2031-05`, always in UTC.

## What we need

A person is always returned as `{"id", "name", "role", "balance_minor"}`.

A locker is always returned as `{"id", "name", "doors": [{"number", "size"}]}`. Sizes are `small`, `medium` and `large`, for doors and for parcels.

A parcel is always returned as `{"id", "locker_id", "door_number", "courier_id", "neighbour_id", "size", "status", "code", "price_minor", "late_fee_minor", "announced_at", "left_at", "free_until", "closed_at"}`. `closed_at` is when it was picked up, returned or cancelled. A time that is not known yet is `null`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | Creates a person from `{"name", "role": "courier"}` or `{"name", "role": "neighbour"}`. Returns `201` with the person and their `api_key` |
| `GET /people/{id}` | that person, admin | Returns the person, without the key |
| `POST /people/{id}/payments` | admin | Adds money to the balance of that person, from `{"amount_minor": 2000}`. Returns `201` with the person |
| `POST /lockers` | admin | Creates a locker from `{"name", "doors": ["small", "small", "large"]}`. The doors are numbered from 1, in that order. Returns `201` with the locker |
| `POST /parcels` | courier | Announces a parcel, from `{"locker_id", "neighbour_id", "size", "at"}`. Returns `201` with the parcel, with status `announced` |
| `GET /parcels?status=waiting` | courier, neighbour, admin | Returns `{"parcels": [...]}` with the parcels in that status, or in any status when `status` is not sent |
| `GET /parcels/{id}` | its courier, its neighbour, admin | Returns the parcel |
| `POST /parcels/{id}/leave` | courier | Leaves an `announced` parcel in its door, from `{"at"}`. Returns it, with status `waiting` |
| `POST /parcels/{id}/extend` | its neighbour | Moves the `free_until` of a `waiting` parcel to a later time, at no cost, from `{"at"}`. Returns it |
| `POST /parcels/{id}/pickup` | neighbour | Picks up a `waiting` parcel, from `{"code": "048213", "at"}`. Returns it, with status `picked_up` |
| `POST /parcels/{id}/return` | courier | Takes a `waiting` parcel back, from `{"at"}`. Returns it, with status `returned` |
| `POST /parcels/{id}/cancel` | courier | Cancels an `announced` parcel, from `{"at"}`. Returns it, with status `cancelled` |
| `GET /reports/monthly?month=2031-05` | admin | Returns `{"month", "parcels", "picked_up", "returned", "prices_minor", "late_fees_minor"}`, as explained below |

**Time.** Each step of a parcel (announce, leave, extend, pick up, return, cancel) sends `at`, the moment when it happened. Lockers lose the connection and report later, so always count with `at` and never with the clock of the server. A step with an `at` earlier than the previous step of that parcel is refused. The lockers are closed from 23:00 until 06:00, and nobody can leave, pick up or take back a parcel then.

**Balances.** The balance of a person is the money they have with us, negative when they owe us. A new courier starts with 500 cents of welcome credit, and a new neighbour with nothing. When we hand money back in cash, the office types a negative payment, which can never leave the balance below zero. A payment sent twice with the same `Idempotency-Key` header counts once. A courier can owe us up to 2000 cents, and an announcement that would take them further is refused. Amounts that are not whole cents are rounded to the cent that is better for the customer.

**Announcing.** A parcel gets a free door when it is announced, and keeps it until it is picked up, returned or cancelled. Among free doors of the same size, the lowest number goes first. If no door of its size is free, it gets one of the nearest bigger size that has one. When there is no door for it, the announcement is refused. A neighbour can have at most 5 parcels `announced` or `waiting` at the same time, and one more is refused. We take no new parcels for a neighbour who owes us 1000 cents or more. With a bad signal our app repeats an announcement with the same `Idempotency-Key` header, and that returns the first parcel and charges nothing more.

**Couriers.** Announcing costs the courier 125 cents for a small parcel, 225 for a medium one and 375 for a large one, taken from their balance at that moment. From the tenth parcel a courier announces in a calendar month on, cancelled ones included, each costs 15% less. `price_minor` is what the courier was charged when announcing. A courier can only leave, cancel or take back the parcels they announced themselves. The courier has 24 hours from `announced_at` to leave the parcel, and after that can only cancel it. A cancellation up to one hour after `announced_at` gives back the whole price, and a later one gives back half.

**Picking up.** A parcel gets a random code of six digits when it is left. `code` is `null` when the parcel is not `waiting`. Only the neighbour the parcel is for sees the code, and everybody else gets `null`. Any neighbour who sends the right code can pick the parcel up, and it still goes on the account of the one it was for. After 3 wrong codes in a row, that parcel cannot be picked up for 30 minutes, counted from the third one. When the same pickup arrives twice, the second one returns the parcel as it is and changes nothing. What a neighbour owes us never stops them from picking up a parcel.

**Storage.** Storage is free until `free_until`, and each day late costs the neighbour 100 cents of their balance. `late_fee_minor` is the late fee we have charged. `free_until` is 72 hours after the parcel was left. When `free_until` falls on a Sunday, also after an extension, it moves to the same time on Monday. An extension adds 48 hours to `free_until`. Each parcel can be extended only once. Once `free_until` has passed, it is too late to extend. A part of a day late, counted in periods of 24 hours, is charged as a whole day. The late fee of a parcel never goes over 500 cents. While a parcel is `waiting`, its `late_fee_minor` is 0, however late it already is.

**Returns.** Parcels that nobody picks up go back to the courier. The courier can take a parcel back when at least 7 days have passed since its `free_until`, not before. The neighbour can still pick up the parcel as long as the courier has not taken it. A returned parcel costs the neighbour no late fee. The courier gets no money back for a returned parcel.

**Lists and report.** In the list, couriers and neighbours get only their own parcels, and the back office gets those of everybody. The list starts with the parcel that was announced last. A neighbour does not see a parcel until it has been left, neither in the list nor by its id. In the report, `parcels`, `picked_up` and `returned` are numbers of parcels, and the other two fields are sums of `price_minor` and `late_fee_minor`, as they stand now. A parcel counts in the month of its `announced_at`, also when it is picked up in another one. Cancelled parcels are left out of the report.
