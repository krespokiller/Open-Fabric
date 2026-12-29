# The school bus

We take children to school in the morning and home in the afternoon, with our own minibuses and drivers, for the families of one school who live too far to walk. The lists are on paper in each bus, families ring to ask whether the child got on, and at the end of the month we do not know who has paid. Build the service that replaces this, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. Children and money depend on what it says, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`; the amounts below are written with two decimals. Callers send `Authorization: Bearer <key>`: our office uses `ADMIN_KEY`, and each family and each driver uses the `api_key` they got when they were created. Ids can be numbers or strings. Times are written like `2031-05-10T06:20:00Z`, days like `2031-05-10` and months like `2031-05`, always in UTC. Every step carries `at`, the moment when it happened: count with it and never with the clock of the server.

## What we need

A person is always returned as `{"id", "name", "role", "owed_minor"}`. `owed_minor` is what a family still has to pay of all that it was charged; it is `null` for a driver.

A route is always returned as `{"id", "name", "driver_id", "seats", "stops": [{"id", "name", "distance_km"}]}`, with its stops in the order in which the bus passes in the morning. `distance_km` is how far the stop is from the school.

A child is always returned as `{"id", "family_id", "name", "birth_date", "route_id", "stop_id", "service", "starts_on", "alone", "receivers": [{"id", "name", "document", "checked"}]}`. `service` is `both`, `morning` or `afternoon`. `alone` says whether the family allows the child to go home from the stop alone, and `receivers` are the people who can take the child in the afternoon.

A trip is always returned as `{"id", "route_id", "driver_id", "date", "direction", "status", "started_at", "closed_at", "children": [{"child_id", "name", "stop_id", "status", "boarded_at", "left_at", "receiver_id"}]}`. `direction` is `morning` or `afternoon`, and `status` is `open` or `closed`. Each child on the list is `waiting`, `on_board`, `delivered`, `missed` or `returned`.

A charge is what a family pays for one month. It is always returned as `{"id", "family_id", "month", "amount_minor", "late_minor", "paid_minor", "children": [{"child_id", "amount_minor"}]}`. `amount_minor` is all of the month, `late_minor` what was added for paying late, and `children` what the month of each child costs, without anything else that was charged.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | Creates a person from `{"name", "role"}`, with role `family` or `driver`. Returns `201` with the person and their `api_key` |
| `GET /people/{id}` | that person, admin | Returns the person |
| `POST /routes` | admin | Creates a route from `{"name", "driver_id", "seats", "stops": [{"name", "distance_km"}]}`. Returns `201` |
| `GET /routes` | everybody with a key | Returns `{"routes": [...]}` |
| `POST /routes/{id}/driver` | admin | Gives the route to another driver, from `{"driver_id"}` |
| `POST /closed-days` | admin | Marks a day without school, from `{"date"}`. Returns `201` with the day |
| `POST /children` | admin | Registers a child from `{"family_id", "name", "birth_date", "stop_id", "service", "starts_on"}`, with `alone` at `false` and no receivers. Returns `201` |
| `GET /children` | everybody with a key | Returns `{"children": [...]}` |
| `GET /children/{id}` | everybody with a key | Returns the child |
| `POST /children/{id}/alone` | family | Says whether the child may go home alone, from `{"alone"}` |
| `POST /children/{id}/receivers` | family | Adds somebody who can take the child, from `{"name", "document"}`, not checked yet. Returns `201` with the child |
| `DELETE /children/{id}/receivers/{receiver_id}` | family | Takes somebody off, at once |
| `POST /children/{id}/receivers/{receiver_id}/check` | admin | Says that the document was checked |
| `POST /children/{id}/absences` | family, admin | Advises that the child will not come on a day, from `{"date", "at"}`. Returns `201` with `{"child_id", "date"}` |
| `GET /children/{id}/rides?date=2031-05-12` | family, admin | Returns `{"rides": [{"trip_id", "direction", "status", "boarded_at", "left_at", "receiver_id"}]}`: what happened to the child that day |
| `POST /trips` | driver | Starts a trip, from `{"route_id", "direction", "at"}`. Returns `201` with the trip, `open`, with everybody on the list `waiting` |
| `GET /trips?date=2031-05-12` | driver, admin | Returns `{"trips": [...]}` of that day: a driver's own, or all |
| `GET /trips/{id}` | driver, admin | Returns the trip |
| `POST /trips/{id}/board` | driver | A `waiting` child gets on, from `{"child_id", "at"}` |
| `POST /trips/{id}/missed` | driver | A `waiting` child did not turn up, from `{"child_id", "at"}` |
| `POST /trips/{id}/deliver` | driver | A child `on_board` gets off, from `{"child_id", "receiver_id", "at"}`: in the morning at the school, with `receiver_id` at `null`; in the afternoon with the receiver who takes them, or `null` when the child goes alone |
| `POST /trips/{id}/return` | driver | In the afternoon, a child `on_board` for whom nobody was waiting goes back to the school, from `{"child_id", "at"}` |
| `POST /trips/{id}/close` | driver | Closes the trip, from `{"at"}` |
| `POST /people/{id}/charges` | admin | Charges a family for a month, from `{"month", "at"}`. Returns `201` with the charge |
| `GET /charges` | family, admin | Returns `{"charges": [...]}`: a family's own, or all |
| `POST /charges/{id}/late` | admin | Adds what is owed for paying late, from `{"at"}` |
| `POST /charges/{id}/payments` | admin | Records money that the family paid for that month, from `{"amount_minor"}`. Returns `201` with the charge |
| `GET /reports/monthly?month=2031-05` | admin | Returns `{"month", "trips", "returned", "charged_minor", "paid_minor"}`: trips of that month, children who were taken back to the school in it, and what was charged for that month, late or not, and paid of it |

**What a month costs.** A month costs 300.00 when the stop is up to 5 kilometres from the school, 400.00 up to 10 and 550.00 beyond. We have no stop farther than 25 kilometres. A child who uses only the morning or only the afternoon pays 60% of it. When a family has several children, the dearest one pays whole and each of the others 20% less. A child who starts on the 16th or later pays half of that month. A child with 8 or more days of advised absence in a month pays half of that month, and never less than half when they also started late in it. Each time a child was taken back to the school because nobody was waiting, 25.00 more is charged in that month. A child who has not started by the end of the month is not in its charge.

**Charging.** A month is charged when it is over, not before. Nothing is charged for August. A family is charged once for each month. From the 11th of the following month on, the office can add 5% of what is still unpaid, half a cent up. That 5% is added only once to each month. A payment is never more than what is still unpaid of that month. A child, a trip or a payment sent again with the same `Idempotency-Key` header counts once.

**Seats.** A route never has more children than seats, counted apart in the morning and in the afternoon.

**When the bus runs.** The bus runs only from Monday to Friday. It does not run on the days that the office has marked as days without school. No trip starts before 06:00. Each route makes one trip in the morning and one in the afternoon of the same day.

**The driver.** Only the driver of the route starts its trips, and only the driver who started a trip records what happens in it. A driver has one trip open at a time. A step with an `at` earlier than the previous step of that trip is refused.

**Who is on the list.** A trip has on its list the children of the route who use that direction. A child is on no list before the day they start. An absence is advised before 06:00 of that day; from then on it is refused. A child advised as absent is on no list of that day. A child who missed the bus in the morning is still on the list in the afternoon. A child whose family has two months or more with something unpaid is on no list until it pays. The list follows the order of the stops in the morning and the other way round in the afternoon.

**Who takes the child.** In the afternoon a child is handed only to somebody on their own list of receivers. A receiver can take the child only once the office has checked their document. A child goes home alone only if the family has allowed it. Nobody younger than 12 on that day goes home alone, whatever the family says. A child has at most 4 receivers at a time. A trip is not closed while a child on it is `waiting` or `on_board`.

**Who sees what.** The office sees everything. A family sees only its own children, and a driver only those of the routes they drive. A driver sees only the trips that they started.
