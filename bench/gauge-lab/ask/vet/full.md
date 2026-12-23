# Appointments and bills for our veterinary clinic

We are a neighbourhood clinic with four vets and about nine hundred families. Today the appointments are in a paper diary, the vaccines on cards that people lose, and the bills are typed by hand. Build the service that replaces all that, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. We will treat animals and charge people from what it says, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our front desk uses `ADMIN_KEY`, and each owner and each vet uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Times are written like `2031-05-10T18:30:00Z` and days like `2031-05-10`, always in UTC. Our apps send an `Idempotency-Key` header with every new appointment, delivery and payment, and repeat the call when the connection fails: the same key gets the first answer and does nothing new, but with a different body it is refused.

## What we need

These are always returned with the same fields, `null` where there is nothing to put:

- Person: `{"id", "name", "role", "visit_minor"}`. `visit_minor` is the fee of a vet for a visit.
- Pet: `{"id", "owner_id", "name", "species", "vaccines"}`. `vaccines` has one `{"medicine_id", "given_on", "due_on"}` for every dose given, newest first.
- Medicine: `{"id", "name", "price_minor", "stock", "repeat_days"}`. Only a vaccine has `repeat_days`, the days until the next dose.
- Appointment: `{"id", "pet_id", "vet_id", "status", "start", "end", "vaccine_id", "note", "bill_id"}`.
- Bill: `{"id", "owner_id", "appointment_id", "status", "visit_minor", "lines", "net_minor", "vat_minor", "total_minor", "paid_minor"}`, with lines like `{"medicine_id", "quantity", "unit_minor"}`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | Creates an owner from `{"name", "role": "owner"}`, or a vet from `{"name", "role": "vet", "visit_minor": 4000}`. Returns `201` with the person and their `api_key` |
| `POST /pets` | owner | Registers a pet of theirs from `{"name", "species": "dog"}`. Returns `201` with the pet |
| `GET /pets/{id}` | owner, any vet, admin | Returns the pet |
| `POST /medicines` | admin | Creates a medicine from `{"name", "price_minor": 1250, "stock": 40, "repeat_days": 365}`. Returns `201` with the medicine |
| `POST /medicines/{id}/deliveries` | admin | Adds units and sets the price, from `{"units": 20, "price_minor": 1300}`. Returns `201` with the medicine |
| `GET /medicines` | owner, vet, admin | Returns `{"medicines": [...]}`, by name |
| `POST /appointments` | owner, vet | Makes an appointment from `{"pet_id", "vet_id", "start", "vaccine_id"}`. Returns `201` with it, with status `booked` |
| `GET /appointments?day=2031-05-10` | owner, vet, admin | Returns `{"appointments": [...]}` with those that start on that day |
| `POST /appointments/{id}/cancel` | owner, vet | Returns it, with status `cancelled` |
| `POST /appointments/{id}/finish` | vet | From `{"result": "done", "note": "Ear infection", "medicines": [{"medicine_id", "quantity": 2}]}`, or `{"result": "missed"}` when nobody came. Returns the appointment, with that status |
| `GET /vaccines/due?until=2031-06-30` | vet, admin | Returns `{"vaccines": [{"pet_id", "pet_name", "owner_id", "medicine_id", "due_on"}]}` |
| `GET /bills` | owner, admin | Returns `{"bills": [...]}` |
| `POST /bills/{id}/payments` | admin | Notes down money received at the desk, from `{"amount_minor": 5000}`. Returns `201` with the bill |

**Who sees what.** The front desk sees everything. An owner only reaches their own pets, the appointments of those pets and their own bills. A vet sees, cancels and finishes only the appointments in their own diary. The `note` is for the clinic, so an owner always gets `null` there.

**Making appointments.** Owners book for their pets with the vet they choose. A vet also writes in emergencies, with themselves as the vet, at any time of any day and often after they have happened.

- Every appointment lasts 30 minutes.
- An owner's appointment starts on the hour or at half past.
- Owners book from Monday to Friday, and the whole appointment fits between 09:00 and 18:00.
- Owners book at least 2 hours before the `start`.
- An owner cannot book more than 90 days ahead.
- The appointments of one vet never overlap, even when two people book at the same moment: the first one gets it. One can start when another ends, and cancelled ones do not count.
- A pet cannot be in two appointments at once, even with different vets, unless one is cancelled.
- An owner with 3 `booked` appointments, counting all their pets, cannot book another.
- An owner who owes us more than 20000 in total cannot book, but a vet can still write in an emergency for them.

**Vaccines.** An appointment can include one vaccine, in `vaccine_id`. It is given when the appointment is `done`, and `given_on` is the day of the `start`. `due_on` is `given_on` plus `repeat_days`. The first dose of each vaccine that a pet gets needs a booster, so its `due_on` is 28 days after `given_on` instead. An appointment for a vaccine is at most 14 days before the `due_on` of the pet's latest dose of it. A pet has at most one `booked` appointment for the same vaccine.

**Stock.** The units in `medicines` leave the stock when the appointment is finished. That list never has vaccines, or the same medicine twice. A vaccine leaves the stock when the appointment is made, and goes back if it ends `cancelled` or `missed`. When there are not enough units for everything in a call, the whole call is refused and nothing changes.

**Cancelling and finishing.** A vet finishes an appointment to write down how it went. An appointment can be cancelled until its `start`, but not from that moment on. No appointment is finished before its `start`. A `done`, `missed` or `cancelled` appointment can be neither finished nor cancelled.

**Bills.** A `done` appointment creates a bill for the owner of the pet, with the fee of the vet and one line for each medicine used, the vaccine included. `net_minor` is the visit plus the lines, `vat_minor` is 21% of that, and `total_minor` is the sum of both. For example, a visit of 4000 with two units at 1250 gives 6500 + 1365 = 7865.

- An owner who cancels less than 24 hours before the `start` gets a bill for half the fee of the vet, without lines.
- A `missed` appointment is billed at the whole fee of the vet, without lines.
- A `done` visit has a fee of 0 when it starts at most 10 days after the start of another `done` visit of the same pet, with any vet, that did have a fee.
- Each amount of a bill is rounded to the nearest cent, with half a cent up, before the next one is worked out from it.
- Medicines are charged at their price when the appointment is finished, not when it was made, and later prices never change a bill.

**Payments.** A bill is `open` until all of it is paid, and then it is `paid`. People can pay in parts. A payment of more than what is left is refused, because we keep no credit. A bill with a total of 0 is `paid` from the start.

**Lists.** No list has pages. Appointments go from the earliest `start` to the latest, and those that start together in the order they were made. Cancelled appointments stay in the list of their day. Bills go from the newest to the oldest.

**Vaccines due.** We use this list to call the owners. It has the doses with a `due_on` on the day `until` or before, also those that are already late. Only the latest dose of each vaccine of each pet counts. The earliest `due_on` goes first, and those of the same day go by the name of the pet.
