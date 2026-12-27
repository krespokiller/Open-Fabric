# Technical annex: the server of the salons

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. It has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each professional and each client uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents, in fields that end in `_minor`.
- **Times** are written `2031-05-10T18:15:00Z`, days `2031-05-10`, months `2031-05` and hours of the day `18:00`, always in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

What is written here is all that the format asks of a field. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

- **All the fields under "In" have to come,** unless it says that one can be left out. One that is missing, `null` or of another type is a `400`.
- **Texts:** any text of 1 to 200 characters. It can have letters of any alphabet, figures, signs, quotes and spaces, and it is not checked against any outside standard. It is kept and given back exactly as it was sent, capitals and spaces included. An empty one, one with only spaces and a longer one are a `400`; none is ever cut. Names can repeat: two people, two services or two salons can have the same one.
- **Numbers** are JSON numbers without decimals, not texts, and never above 9007199254740991. Each one says below where it begins.
- **Days and the like** come only in the forms above, and they have to exist in the calendar and on the clock. Anything else is a `400`.
- **A word from a list,** such as a role or a status, is one of those written here. Any other is a `400`.
- **What is not in the tables below,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our app sends with `POST /appointments` and `POST /clients/{id}/credit`. It holds a text of 1 to 200 characters that the app makes up for each new request. That text and the caller are what tells that a call has already come: the rest of the call does not count for this, and the same text from another caller is another call. What has to happen with a call that comes again is in the order. Without the header, the call is a new one. On other calls the header means nothing.

## Status codes and errors

`200` when a call works, or `201` where the table says so. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call |
| `404` | It does not exist |
| `409` | It is well formed, but a rule of the business forbids it |

An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Person:** `{"id", "name", "role", "service_ids", "hours", "credit_minor"}`

- `role`: `client` or `professional`.
- `service_ids`: list of ids of services. `null` for a client.
- `hours`: list of `{"weekday", "branch_id", "from", "to"}`, the week of the professional. `weekday` is a number, Monday is 1 and Sunday is 7, and there is at most one line for each. `null` for a client.
- `credit_minor`: the credit of the client. `null` for a professional.

**Appointment:** `{"id", "client_id", "professional_id", "service_id", "branch_id", "status", "start", "end", "price_minor", "deposit_minor", "refunded_minor"}`

- `status`: `booked` (it stands), `cancelled`, `done` (the client came) or `no_show` (the client did not come).
- `start`, `end`: times.
- `price_minor`: the price. `deposit_minor`: the deposit, 0 if there is none. `refunded_minor`: how much of the deposit has gone back, 0 if nothing has.

**Entry of the waiting list:** `{"id", "client_id", "professional_id", "service_id", "date", "status", "appointment_id"}`

- `date`: a day.
- `status`: `waiting`, `booked` (it became an appointment) or `left` (it no longer waits, and did not become one).
- `appointment_id`: `null` unless the status is `booked`.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /branches` | admin | `{"name", "rooms": 4}`. `rooms` from 1 | `201`, the same with its `id` |
| `POST /services` | admin | `{"name", "minutes": 45, "price_minor": 4000}`. `minutes` is any whole number from 1, `price_minor` from 0 | `201`, the same with its `id` |
| `POST /people` | admin | `{"name", "role": "client"}`, or `{"name", "role": "professional", "service_ids": [...], "hours": [...]}`. Every service and every salon in them has to exist. `from` and `to` go from `00:00` to `23:59`, and `from` is before `to`. Two lines for one `weekday` are a `400` | `201`, the person and also `api_key` |
| `GET /people/{id}` | client, professional, admin | | The person |
| `POST /clients/{id}/credit` | admin | `{"amount_minor"}`, money just paid, from 1. `{id}` is that of a client | `201`, the person |
| `POST /appointments` | client, admin | `{"professional_id", "service_id", "start"}`, and also `client_id` when it is admin. From a client, `client_id` is ignored | `201`, the appointment |
| `GET /agenda?date=2031-05-10` | client, professional, admin | `date` has to come | `{"appointments": [...], "waiting": [...]}`: the appointments that start on that day, and the entries for that day whose status is `waiting` |
| `POST /appointments/{id}/move` | client, admin | `{"start"}` | The appointment |
| `POST /appointments/{id}/cancel` | client, professional, admin | Nothing | The appointment |
| `POST /appointments/{id}/result` | professional, admin | `{"result": "done"}` or `{"result": "no_show"}` | The appointment |
| `POST /waitlist` | client | `{"professional_id", "service_id", "date"}` | `201`, the entry |
| `POST /waitlist/{id}/leave` | client | Nothing | The entry |
| `GET /reports/branch?branch_id=1&month=2031-05` | admin | Both have to come | `{"branch_id", "month", "done", "no_shows", "income_minor", "professionals": [{"professional_id", "done", "commission_minor"}]}`. `done` and `no_shows` are counts |

These calls stay exactly as they are here. If the screens need something more, add it beside.
