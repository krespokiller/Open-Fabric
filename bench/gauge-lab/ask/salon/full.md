# Appointments for our beauty salons

We have five beauty and wellness salons, and each one keeps its appointments in a paper book. Build the service that replaces the books, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. All the branches will depend on it, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each professional and each client uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Times are written like `2031-05-10T18:15:00Z`, days like `2031-05-10` and months like `2031-05`, always in UTC.

## What we need

A person is always returned as `{"id", "name", "role", "service_ids", "hours", "credit_minor"}`. `credit_minor` is `null` for a professional, `service_ids` and `hours` for a client.

An appointment is always returned as `{"id", "client_id", "professional_id", "service_id", "branch_id", "status", "start", "end", "price_minor", "deposit_minor", "refunded_minor"}`.

An entry in the waiting list is always returned as `{"id", "client_id", "professional_id", "service_id", "date", "status", "appointment_id"}`, where `appointment_id` is `null` unless the status is `booked`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /branches` | admin | Creates a branch from `{"name", "rooms": 4}`. Returns `201` with it and its `id` |
| `POST /services` | admin | Creates a service from `{"name", "minutes": 45, "price_minor": 4000}`. Returns `201` with it and its `id` |
| `POST /people` | admin | Creates a client from `{"name", "role": "client"}`, or a professional from `{"name", "role": "professional", "service_ids": [...], "hours": [{"weekday": 1, "branch_id", "from": "10:00", "to": "18:00"}]}`. Returns `201` with the person and their `api_key` |
| `GET /people/{id}` | that person, admin | Returns the person, without the key |
| `POST /clients/{id}/credit` | admin | Adds `{"amount_minor"}`, just paid at a branch, to the credit of the client. Returns `201` with the person |
| `POST /appointments` | client, admin | Books from `{"professional_id", "service_id", "start"}`, plus `client_id` from the back office. Returns `201` with the appointment, with status `booked` |
| `GET /agenda?date=2031-05-10` | client, professional, admin | Returns `{"appointments": [...], "waiting": [...]}` |
| `POST /appointments/{id}/move` | the client, admin | Moves a `booked` appointment to another `{"start"}`. Returns it |
| `POST /appointments/{id}/cancel` | the client, the professional, admin | Cancels a `booked` appointment. Returns it, with status `cancelled` |
| `POST /appointments/{id}/result` | the professional, admin | Gives a `booked` appointment the status `done` or `no_show`, from `{"result": "done"}`. Returns it |
| `POST /waitlist` | client | Joins the waiting list from `{"professional_id", "service_id", "date"}`, for today or later, whether that day is full or not. Returns `201` with the entry, with status `waiting` |
| `POST /waitlist/{id}/leave` | the client | Returns the `waiting` entry, with status `left` |
| `GET /reports/branch?branch_id=1&month=2031-05` | admin | Returns `{"branch_id", "month", "done", "no_shows", "income_minor", "professionals": [{"professional_id", "done", "commission_minor"}]}` |

**Appointments.** The `hours` of a professional repeat every week, with at most one line for each `weekday` (Monday is 1, Sunday is 7), which also says the branch. The professional has to do the service, and attends one client at a time. The whole appointment has to fit inside the hours of the professional on that day. Appointments start only at minutes 00, 15, 30 or 45. A professional needs 10 minutes free between one appointment and the next. Each appointment takes one room from `start` to `end`, so a branch never has more appointments at once than `rooms`. Two appointments of the same client never overlap. Clients book at least 2 hours before the `start`; the back office can book at any moment, even an appointment that has already started. Nobody can book more than 60 days ahead. A client can have at most 3 `booked` appointments still to come, whoever books them. A client with 3 or more `no_show` appointments in the last 90 days, by their `start`, cannot book or move anything: only the back office can do it for them. Our app sends an `Idempotency-Key` header with every new appointment and every payment of credit: when a call that worked arrives again from the same caller with the same key, we repeat the first answer and do nothing else. A `cancelled` appointment takes no time.

**Credit.** The credit of a client starts at 0. Booking takes the deposit from it, and the rest of the price is paid at the branch, outside this service. The deposit is 30% of the price, rounded to the nearest cent, with half a cent up. Services that cost less than 2000 have no deposit. If the credit does not cover the deposit, the booking is refused, also when the back office makes it. A payment that would take the credit above 50000 is refused whole, but money we give back can take it above that.

**Moving.** The professional and the service stay the same, and the new `start` respects the same rules as a new booking, as if the old one did not exist. The client can move an appointment until 24 hours before its `start`, and the back office until the `start`. An appointment can be moved at most 2 times, whoever moves it. Moving never touches the credit: the deposit already paid stays with the appointment.

**Cancelling.** `refunded_minor` is what has gone back to the credit of the client, 0 at first. If the client cancels 24 hours or more before the `start`, the whole deposit goes back, and if they cancel later nothing does. If the professional or the back office cancels, the whole deposit goes back. Nobody can cancel an appointment once its `start` has passed.

**Results.** The professional says how each appointment ended. `done` can be recorded from the `start` on, and `no_show` only from 15 minutes after it. The deposit of a `no_show` is not given back. A wrong result can be changed for the other one until 48 hours after the `end`, and then it is final. Cancelling what is already `cancelled`, or sending the result it already has, returns the appointment as it is and changes nothing.

**Waiting list.** When an appointment is cancelled or moved, its old `start` goes to one of the clients `waiting` for that professional on that day: we create their appointment at that `start`, as if they had just booked it themselves, and their entry becomes `booked`. The one who joined the list first has preference. If some rule refuses the booking of a client, their entry stays `waiting` and we try with another one. The client who has just cancelled or moved never receives that same time from the list. When it is the professional who cancels, the time is not given to anybody on the list. A client can have at most 2 entries `waiting` for today or later, and the next one is refused. When a client gets an appointment with that professional on that day, any entry of theirs still `waiting` for it becomes `left`.

**Agenda.** It has the appointments that start on that day, and the entries still `waiting` for it, in any order. Clients and professionals get their own, and the back office gets all. The appointments go from the earliest `start` to the latest, and those with the same `start` in the order in which they were booked. Everybody except the professionals also sees `cancelled` appointments there. Professionals never see the money of an appointment: whenever they receive one, its `_minor` fields are `null`. Whoever asks for a person, an appointment or an entry that is not theirs gets a `404`, as if it did not exist.

**Report.** It covers the appointments of that branch that start in that month. `income_minor` adds up the price of the `done` ones, plus `deposit_minor` minus `refunded_minor` of the `no_show` and `cancelled` ones. `professionals` has those with at least one `done`, and `commission_minor` is 40% of the prices of their `done` ones. The commission is rounded only once, on the total of the month, down to the whole cent. The professionals go from the highest commission to the lowest, and with the same commission the one created first goes first.
