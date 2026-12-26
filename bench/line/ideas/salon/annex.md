# Technical annex: the server of the salons

This is how other programs talk to the server. It fixes addresses, names and formats, and nothing else. What the business allows, forbids, charges and shows is in what the owner said, and where the two seem to touch, the owner decides.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. It has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each professional and each client uses the `api_key` that is returned when they are created, and only then. It is the personal code that the owner talks about.
- **Bodies** are JSON objects, in and out.
- **Ids** can be numbers or strings, as you prefer. They never change.
- **Money** is a whole number of cents, in fields that end in `_minor`.
- **Times** are written `2031-05-10T18:15:00Z`, days `2031-05-10`, months `2031-05` and hours of the day `18:00`, always in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, or that the caller may not see, is `null`; it is never left out.
- **Names** come back as they were sent.
- **`Idempotency-Key`** is a header that our app sends with `POST /appointments` and `POST /clients/{id}/credit`. It holds a text that the app makes up for each request. The same text from the same caller means that the app is sending the same request again.

## Status codes and errors

`200` when a call works, or `201` where the table says so. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed |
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
| `POST /branches` | admin | `{"name", "rooms": 4}` | `201`, the same with its `id` |
| `POST /services` | admin | `{"name", "minutes": 45, "price_minor": 4000}`. `minutes` is any whole number above 0 | `201`, the same with its `id` |
| `POST /people` | admin | `{"name", "role": "client"}`, or `{"name", "role": "professional", "service_ids": [...], "hours": [...]}` | `201`, the person and also `api_key` |
| `GET /people/{id}` | client, professional, admin | | The person |
| `POST /clients/{id}/credit` | admin | `{"amount_minor"}`, money just paid | `201`, the person |
| `POST /appointments` | client, admin | `{"professional_id", "service_id", "start"}`, and also `client_id` when it is admin | `201`, the appointment |
| `GET /agenda?date=2031-05-10` | client, professional, admin | | `{"appointments": [...], "waiting": [...]}`: the appointments that start on that day, and the entries for that day whose status is `waiting` |
| `POST /appointments/{id}/move` | client, admin | `{"start"}` | The appointment |
| `POST /appointments/{id}/cancel` | client, professional, admin | Nothing, or `{}` | The appointment |
| `POST /appointments/{id}/result` | professional, admin | `{"result": "done"}` or `{"result": "no_show"}` | The appointment |
| `POST /waitlist` | client | `{"professional_id", "service_id", "date"}` | `201`, the entry |
| `POST /waitlist/{id}/leave` | client | Nothing, or `{}` | The entry |
| `GET /reports/branch?branch_id=1&month=2031-05` | admin | | `{"branch_id", "month", "done", "no_shows", "income_minor", "professionals": [{"professional_id", "done", "commission_minor"}]}`. `done` and `no_shows` are counts |

These calls stay exactly as they are here. If the screens need something more, add it beside.
