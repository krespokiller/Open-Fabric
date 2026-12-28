# Our nursery

We run a nursery for small children. Places are on a whiteboard, arrivals in an exercise book, and the bills are worked out at night with a calculator. Build the service that replaces this, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. Children are handed over and parents are charged on what it says, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our office uses `ADMIN_KEY`, and each of the staff and each parent uses the `api_key` they got when they were created. Ids can be numbers or strings. Days are written like `2031-05-10`, months like `2031-05` and moments like `2031-05-10T08:20:00Z`, always in UTC. Calls carry their own day or moment: count with it and never with the clock of the server.

## What we need

A person is always returned as `{"id", "name", "role", "owed_minor"}`. For staff `owed_minor` is `null`. A room is returned as `{"id", "name", "min_months", "max_months", "places", "day_minor"}`. A child is returned as `{"id", "name", "born", "parent_id", "room_id", "days", "start", "last_day", "collectors"}`, where `collectors` are the people, other than the parent, who may collect: `{"id", "name", "pin"}`. A bill is returned as `{"id", "parent_id", "month", "lines", "total_minor"}`, with one line `{"child_id", "days_minor", "late_minor", "registration_minor", "total_minor"}` for each child that has anything to pay.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | Creates a person from `{"name", "role": "parent"}` or `{"name", "role": "staff"}`. Returns `201` with the person and their `api_key` |
| `GET /people/{id}` | that person, admin | Returns the person |
| `POST /rooms` | admin | Creates a room from `{"name", "min_months", "max_months", "places", "day_minor"}`, the price of a day. Returns `201` |
| `POST /children` | admin | Enrols a child from `{"name", "born", "parent_id", "room_id", "days", "start", "on"}`; `on` is the day of the enrolment and `days` the weekdays, like `["mon", "thu"]`. Returns `201` |
| `GET /children` | parent, staff, admin | Returns `{"children": [...]}` |
| `GET /children/{id}` | parent, staff, admin | Returns the child |
| `POST /closed` | admin | Says that the nursery is closed on `{"day"}` |
| `POST /children/{id}/collectors` | parent | Adds somebody from `{"name", "pin"}`. Returns `201` |
| `POST /collectors/{id}/remove` | parent | Takes somebody off the list |
| `POST /children/{id}/absences` | parent | Says that the child will not come, from `{"day", "at"}`, `at` being when it is told. Returns `201` |
| `POST /children/{id}/extras` | parent | Books an extra day from `{"day", "on"}`. Returns `201` |
| `POST /children/{id}/arrive` | staff | Takes a child in, from `{"at"}`. Returns `201` |
| `POST /children/{id}/leave` | staff | Hands a child over, from `{"at", "collector_id", "pin", "sick"}`; both of the first are `null` for the parent, and `sick` says that the child goes home sick |
| `POST /children/{id}/notice` | parent | Gives notice from `{"on", "last_day"}` |
| `GET /rooms/{id}/day?day=2031-05-10` | staff, admin | The list of a day: `{"day", "children": [{"child_id", "name", "arrived_at", "left_at"}]}`, those expected and not told absent |
| `POST /people/{id}/bills` | admin | Bills a parent for a month, from `{"month", "on"}`. Returns `201` with the bill |
| `GET /people/{id}/bills` | that parent, admin | Returns `{"bills": [...]}` |
| `POST /people/{id}/payments` | admin | Takes a payment from a parent, from `{"amount_minor"}`. Returns `201` with the person |

**Rooms.** A child goes only into a room whose ages hold the age of the child, in completed months, on the start day. We take no child who is under 3 months old on the start day. On no weekday can a room have more children enrolled than it has places. A child comes at least 2 days a week. A start day earlier than the day of the enrolment is refused. A parent who owes 100000 or more can neither enrol a child nor book an extra day.

**The day.** Nobody is taken in on a weekend or on a closed day. Children arrive from 07:00 until 18:00. Only a child who is expected that day, by the days of the enrolment or by an extra day, can arrive. A child arrives once a day. A child sent home sick cannot arrive on the following calendar day.

**Collecting.** A child is handed only to the parent or to somebody on the list of that child. Only the parent puts people on the list of a child or takes them off. Somebody on the list has to give their four figure number, and a wrong one is refused. Who was taken off the list can no longer collect. Only the parent sees the four figure numbers; staff and office get `null`.

**Absences and extra days.** A day told absent in time leaves the place free for an extra day of another child. An extra day is only given if the room has a place on that day.

**Leaving.** The last day of a child is at least 30 days after the day on which the notice is given. After the last day the child is not charged and the place is free for others.

**Bills.** A bill adds to what the parent owes, and a payment lowers it. A booked day is charged whether the child comes or not. An extra day is charged like any other day. Closed days are not charged. A day told absent before 07:00 of that day is charged at half. Half a cent is rounded down. Every child of a parent but the one enrolled first pays 10% less for each day. After 18:00 each started quarter of an hour costs 500. Late fees go on the bill of their month. The first bill of each child carries a registration fee of 5000. A month can be billed only after its last day. A month is billed once for a parent: asking again gives the same bill and adds nothing to what they owe. A payment can never be more than the parent owes. A payment sent twice with the same `Idempotency-Key` header counts once.

**Who sees what.** A parent sees only their own children and bills; staff do not see money, neither what is owed nor what a day costs. The list of a day is in alphabetical order of name, ignoring capitals.
