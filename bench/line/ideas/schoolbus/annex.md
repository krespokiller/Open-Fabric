# Technical annex: the server of the school bus

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. Children and money depend on what it says, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each family and each driver uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body. So is a receiver in the address of a child who is not theirs.
- **Money** is a whole number of cents, in fields that end in `_minor`.
- **Times** are written `2031-05-12T06:30:00Z`, with seconds and without fractions, **days** `2031-05-12` and **months** `2031-05`, always in UTC. Answers use exactly the same forms.
- **The clock.** `at` is the moment when something happened. Nothing is ever compared with the clock of the server: what is asked of a moment is asked of `at`, and the same calls give the same answers on any day.
- **Every object always has all its fields.** One that does not apply, or that is not known yet, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages. Where nothing is said about their order, any will do.

## What a field accepts

This is every field that a call takes, in a body or in the address. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

| Field | In | Exact form | Example |
| --- | --- | --- | --- |
| `name` | people, routes, stops, children, receivers | Text of 1 to 200 characters. Names can repeat | `"Awa Jobe"` |
| `role` | people | `"family"` or `"driver"` | `"driver"` |
| `driver_id` | routes, `/driver` | The id of a driver | `4` |
| `seats` | routes | Whole number from 1 to 1000 | `14` |
| `stops` | routes | A list of 1 to 50 objects `{"name", "distance_km"}` | `[{"name": "Market", "distance_km": 4}]` |
| `distance_km` | each stop | Whole number of kilometres from 0 to 1000 | `4` |
| `date` | closed days, absences, `GET /trips?date=`, `GET .../rides?date=` | A day, without hour. It has to come | `"2031-05-12"` |
| `family_id` | children | The id of a family | `7` |
| `birth_date` | children | A day, without hour | `"2022-06-15"` |
| `stop_id` | children | The id of a stop. The route of the child is the one of the stop | `12` |
| `service` | children | `"both"`, `"morning"` or `"afternoon"` | `"both"` |
| `starts_on` | children | A day, without hour | `"2031-05-12"` |
| `alone` | `/alone` | `true` or `false` | `true` |
| `document` | receivers | Text of 1 to 200 characters, not checked against any outside standard | `"ID 4471-K"` |
| `route_id` | trips | The id of a route | `3` |
| `direction` | trips | `"morning"` or `"afternoon"` | `"morning"` |
| `child_id` | steps of a trip | The id of a child on that trip. One who is not on it is a `404` | `21` |
| `receiver_id` | `/deliver` | The id of a receiver, or `null` for nobody. The field has to come. In a trip of the morning it is `null` | `31` |
| `month` | charges, `GET /reports/monthly?month=` | A month. It has to come | `"2031-05"` |
| `amount_minor` | payments | Whole number of cents from 1 to 1000000000000 | `25000` |
| `at` | every call that has it below | A time, with date, hour, minutes and seconds, and `Z` | `"2031-05-12T06:30:00Z"` |

- **A field that is missing, `null` or of another type** is a `400`, except `receiver_id`, which can be `null`. An id that is missing, or `null` where it cannot be, can be a `400` or a `404`.
- **Texts** can have letters of any alphabet, figures, signs, quotes and spaces. They are kept and given back exactly as they were sent. An empty one, one with only spaces and a longer one are a `400`; none is ever cut.
- **Numbers** are JSON numbers without decimals, not texts.
- **Times, days and months** come only in the forms above, and they have to exist in the calendar and on the clock. Anything else is a `400`, also in the address. As a format any of them is taken, past or to come (years 1900 to 9999); where the business refuses one, it is a `409`.
- **What is not in the table,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our apps send with `POST /children`, `POST /trips` and `POST /charges/{id}/payments`. It holds a text of 1 to 200 characters that the app makes up for each new one. What tells that a call has already come is that text together with: the caller, for children and trips; the charge in the address, for payments. The rest of the call does not count for this. The same text from another driver, or for another charge, is another call. What has to happen with a call that comes again is in the order; where it is answered with what the first one made, the status is `200` or `201`, and the object can come as it was then or as it is now. A refused call is not remembered: sent again with the same text, it is looked at anew. Without the header, the call is a new one. On other calls the header means nothing.

## Status codes and errors

A call that works answers with the status of its row in the table of calls. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call, or it is about another person's details |
| `404` | It does not exist, or it is a child, a route or a trip that is not for this caller |
| `409` | It is well formed, but a rule of the business forbids it, or things are not in a status for it |

An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Person:** `{"id", "name", "role", "owed_minor"}`. `owed_minor`: what a family still has to pay of all its charges; `null` for a driver.

**Route:** `{"id", "name", "driver_id", "seats", "stops": [{"id", "name", "distance_km"}]}`. The stops come in the order in which they were sent, which is the one in which the bus passes in the morning.

**Child:** `{"id", "family_id", "name", "birth_date", "route_id", "stop_id", "service", "starts_on", "alone", "receivers": [{"id", "name", "document", "checked"}]}`. `alone`: `true` or `false`, what the family has said. `receivers`: the people who are on the list of the child now. `checked`: `true` or `false`.

**Trip:** `{"id", "route_id", "driver_id", "date", "direction", "status", "started_at", "closed_at", "children": [{"child_id", "name", "stop_id", "status", "boarded_at", "left_at", "receiver_id"}]}`

- `driver_id`: who started it. `date`: the day of the `at` with which it started. `status`: `open` or `closed`. `started_at` and `closed_at`: the `at` of those calls.
- `status` of a child: `waiting`, `on_board`, `delivered` (got off at the school, or was handed over or went alone), `missed` (did not turn up) or `returned` (taken back to the school). `boarded_at`: the `at` of `/board`. `left_at`: the `at` of `/deliver` or `/return`. `receiver_id`: who took the child; it stays when that person is taken off the list later.

**Ride:** `{"trip_id", "direction", "status", "boarded_at", "left_at", "receiver_id"}`: one child on one trip, with the same words.

**Charge:** `{"id", "family_id", "month", "amount_minor", "late_minor", "paid_minor", "children": [{"child_id", "amount_minor"}]}`. `amount_minor`: all that was charged for the month, without what was added for paying late. `late_minor`: what was added for that, `0` at first. `paid_minor`: what was paid. `children`: what the month of each child costs, only of those who are charged; anything else that was charged is in the `amount_minor` of the charge and not here.

**Month:** `{"month", "trips", "returned", "charged_minor", "paid_minor"}`: two counts and two amounts.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /people` | admin | `{"name", "role"}` | `201`, the person and also `api_key` |
| `GET /people/{id}` | that person, admin | | `200`, the person |
| `POST /routes` | admin | `{"name", "driver_id", "seats", "stops"}` | `201`, the route |
| `GET /routes` | everybody with a key | | `200`, `{"routes": [...]}` |
| `POST /routes/{id}/driver` | admin | `{"driver_id"}` | `200`, the route |
| `POST /closed-days` | admin | `{"date"}` | `201`, `{"date"}`. For a day already marked, `200` or `201` |
| `POST /children` | admin | `{"family_id", "name", "birth_date", "stop_id", "service", "starts_on"}` | `201`, the child |
| `GET /children` | everybody with a key | | `200`, `{"children": [...]}` |
| `GET /children/{id}` | everybody with a key | | `200`, the child |
| `POST /children/{id}/alone` | family | `{"alone"}` | `200`, the child |
| `POST /children/{id}/receivers` | family | `{"name", "document"}` | `201`, the child |
| `DELETE /children/{id}/receivers/{receiver_id}` | family | Nothing | `200`, the child |
| `POST /children/{id}/receivers/{receiver_id}/check` | admin | Nothing | `200`, the child |
| `POST /children/{id}/absences` | family, admin | `{"date", "at"}` | `201`, `{"child_id", "date"}`. For one that was already there, `200` or `201` |
| `GET /children/{id}/rides?date=2031-05-12` | family, admin | `date` | `200`, `{"rides": [...]}` |
| `POST /trips` | driver | `{"route_id", "direction", "at"}` | `201`, the trip |
| `GET /trips?date=2031-05-12` | driver, admin | `date` | `200`, `{"trips": [...]}` |
| `GET /trips/{id}` | driver, admin | | `200`, the trip |
| `POST /trips/{id}/board` | driver | `{"child_id", "at"}` | `200`, the trip |
| `POST /trips/{id}/missed` | driver | `{"child_id", "at"}` | `200`, the trip |
| `POST /trips/{id}/deliver` | driver | `{"child_id", "receiver_id", "at"}` | `200`, the trip |
| `POST /trips/{id}/return` | driver | `{"child_id", "at"}` | `200`, the trip |
| `POST /trips/{id}/close` | driver | `{"at"}` | `200`, the trip |
| `POST /people/{id}/charges` | admin | `{"month", "at"}` | `201`, the charge |
| `GET /charges` | family, admin | | `200`, `{"charges": [...]}` |
| `POST /charges/{id}/late` | admin | `{"at"}` | `200`, the charge |
| `POST /charges/{id}/payments` | admin | `{"amount_minor"}` | `201`, the charge |
| `GET /reports/monthly?month=2031-05` | admin | `month` | `200`, the month |

These calls stay exactly as they are here. If the screens need something more, add it beside.
