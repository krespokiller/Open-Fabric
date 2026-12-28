# Technical annex: the server of the nursery

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. Children are handed over and parents are charged on what it says, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each parent and each of the staff uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about for getting in. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" takes no body.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents (pesewas), in fields that end in `_minor`.
- **Days** are written `2031-05-10`, months `2031-05` and moments `2031-05-10T08:20:00Z`, with seconds and without fractions, always in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, that is not known yet, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

What is written here is all that the format asks of a field. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

- **All the fields under "In" have to come.** One that is missing or of another type is a `400`. `null` is only accepted where this annex says so.
- **Texts** (`name`): any text of 1 to 200 characters. It can have letters of any alphabet, figures, signs, quotes and spaces, and it is not checked against any outside standard. It is kept and given back exactly as it was sent. An empty one, one with only spaces and a longer one are a `400`; none is ever cut. Names can repeat.
- **Numbers** are JSON numbers without decimals, not texts. `min_months` is from 0 to 120, `max_months` from `min_months` to 120, `places` from 1 to 1000, `day_minor` from 0 to 1000000, `amount_minor` from 1 to 100000000.
- **Days, months and moments** come only in the forms above, and they have to exist in the calendar and on the clock. Anything else is a `400`, also in the address.
- **Dates and moments.** Each call brings its own: `born` (date of birth), `start` (first day) and `on` (the day on which the thing is done: of the enrolment, of the booking, of the notice, of the bill), `day`, `last_day`, `month` and `at` (the moment when it happened or was told). Each takes any that exists, past or to come by the clock of the server, however far: nothing is ever compared with the server's clock, so the same calls give the same answers on any day. Which ones are refused for reasons of the business is in the order.
- **`days`** of a child is a list of one or more of `"mon"`, `"tue"`, `"wed"`, `"thu"`, `"fri"`, none twice.
- **`pin`** is a text of exactly four digits, which can begin with zeros. A `pin` of this form that is not the right one is a `409`.
- **A word from a list,** such as a role, is one of those written here. Any other is a `400`.
- **What is not in the tables below,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our apps send with `POST /people/{id}/payments`. It holds a text of 1 to 200 characters that the app makes up for each new payment. What tells that a payment has already come is that text together with the person in the address. The rest of the call does not count for this. The same text for another person is another payment. A payment that comes again is answered with status `200` or `201`; what it does is in the order. A refused call is not remembered. Without the header, the call is a new one. On other calls the header means nothing.

## Status codes and errors

A call that works answers with the status of its row. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call |
| `404` | It does not exist, or it is not for this caller |
| `409` | It is well formed, but a rule of the business forbids it |

An error is `{"error": "a sentence that a person can read"}`.

## Objects

- **Person:** `{"id", "name", "role", "owed_minor"}`. `role`: `parent` or `staff`. `owed_minor`: what a parent owes; `null` for staff.
- **Room:** `{"id", "name", "min_months", "max_months", "places", "day_minor"}`
- **Child:** `{"id", "name", "born", "parent_id", "room_id", "days", "start", "last_day", "collectors"}`. `last_day` is `null` while no notice is given. `collectors`: those on the list now, without the parent, each a collector.
- **Collector:** `{"id", "name", "pin"}`
- **Visit:** `{"child_id", "arrived_at", "left_at"}`
- **Bill:** `{"id", "parent_id", "month", "lines", "total_minor"}`, with `lines` of `{"child_id", "days_minor", "late_minor", "registration_minor", "total_minor"}`: the price of the days, the fees for late collection, the registration and their sum.

## Calls

| Call | Who | In | Status | Out |
| --- | --- | --- | --- | --- |
| `POST /people` | admin | `{"name", "role": "parent"}` or `{"name", "role": "staff"}` | `201` | The person and also `api_key` |
| `GET /people/{id}` | that person, admin | | `200` | The person |
| `POST /rooms` | admin | `{"name", "min_months", "max_months", "places", "day_minor"}` | `201` | The room |
| `POST /children` | admin | `{"name", "born", "parent_id", "room_id", "days", "start", "on"}` | `201` | The child |
| `GET /children` | parent, staff, admin | | `200` | `{"children": [...]}` |
| `GET /children/{id}` | parent, staff, admin | | `200` | The child |
| `POST /closed` | admin | `{"day"}`, a day on which the nursery is closed | `200` | `{"day"}` |
| `POST /children/{id}/collectors` | parent | `{"name", "pin"}` | `201` | The collector |
| `POST /collectors/{id}/remove` | parent | | `200` | The collector |
| `POST /children/{id}/absences` | parent | `{"day", "at"}`: the day the child will not come, and when it is told | `201` | `{"child_id", "day"}` |
| `POST /children/{id}/extras` | parent | `{"day", "on"}`: the extra day, and the day of the booking | `201` | `{"child_id", "day"}` |
| `POST /children/{id}/arrive` | staff | `{"at"}` | `201` | The visit |
| `POST /children/{id}/leave` | staff | `{"at", "collector_id", "pin", "sick"}`. `collector_id` and `pin` are `null` when the parent collects. `sick` is `true` when the child goes home sick | `200` | The visit |
| `POST /children/{id}/notice` | parent | `{"on", "last_day"}` | `200` | The child |
| `GET /rooms/{id}/day?day=2031-05-10` | staff, admin | `day` has to come | `200` | `{"day", "children": [{"child_id", "name", "arrived_at", "left_at"}]}` |
| `POST /people/{id}/bills` | admin | `{"month", "on"}`, for a parent | `201`; when that month was already billed, `200` or `201` | The bill |
| `GET /people/{id}/bills` | that parent, admin | | `200` | `{"bills": [...]}` |
| `POST /people/{id}/payments` | admin | `{"amount_minor"}`, paid by a parent | `201` | The person |

These calls stay exactly as they are here. If the screens need something more, add it beside.
