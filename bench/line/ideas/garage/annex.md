# Technical annex: the server of the workshop

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. The workshop will charge people from its numbers, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each customer and each mechanic uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents (pesewas), in fields that end in `_minor`.
- **Days** are written `2031-05-10` and times `2031-05-10T18:20:00Z`, always in UTC. "Today" is the current day in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, is not known yet, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

What is written here is all that the format asks of a field. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

- **All the fields under "In" have to come.** One that is missing, `null` or of another type is a `400`.
- **Texts** (names, plates, models, problems): any text of 1 to 200 characters. It can have letters of any alphabet, figures, signs, quotes and spaces, and it is not checked against any outside standard. It is kept and given back as it was sent, unless the order says how the business writes it down. An empty one, one with only spaces and a longer one are a `400`; none is ever cut.
- **Numbers** are JSON numbers without decimals, not texts, and never above 9007199254740991. `hourly_minor` and `price_minor` of a part are from 0 to 100000000, `stock` from 0 to 1000000, `quantity` from 1 to 1000000, `labour_minutes` from 0 to 100000, and `price_minor` of an answer and `paid_minor` from 0.
- **Days and times** come only in the forms above, and they have to exist in the calendar and on the clock. Anything else is a `400`.
- **Dates and moments.** A call gives only these: `day` of a new job, `valid_until` of an estimate, `finished_on` of the work and `day` of the hand-back. As a format, all of them take any day or moment, past, today or to come, however far (years 1900 to 9999). Where the business refuses one, the order says so, and it is a `409`. Everything else happens at the moment when the call arrives, by the clock of the server.
- **A word from a list,** such as a role, a status or a decision, is one of those written here. Any other is a `400`.
- **`parts`** is a list, maybe empty, of `{"part_id", "quantity"}`, with each part at most once (twice is a `400`). In answers its order does not matter.
- **What is not in the tables below,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our app sends with `POST /jobs`. It holds a text of 1 to 200 characters that the app makes up for each new booking. That text and the caller are what tells that a call has already come (the office is one caller), and the same text from another caller is another call. The rest of the call does not count for this. What has to happen with a call that comes again is in the order; where it is answered with what the first one made, the status is `200` or `201`. A refused call is not remembered: sent again with the same text, it is looked at anew. Without the header, the call is a new one. On other calls the header means nothing.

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

**Person:** `{"id", "name", "role", "hourly_minor"}`. `role`: `customer` or `mechanic`. `hourly_minor` is `null` for a customer.

**Car:** `{"id", "customer_id", "plate", "model"}`

**Part:** `{"id", "name", "price_minor", "stock"}`

**Job:** `{"id", "car_id", "customer_id", "mechanic_id", "day", "problem", "status", "estimate", "work", "finished_on", "handed_back_on", "charged_minor"}`

- `status`: `booked`, `estimated` (waiting for the answer), `approved`, `rejected`, `finished`, `handed_back` or `cancelled`.
- `mechanic_id`: the mechanic who looks at the car. `estimate`: `{"labour_minutes", "parts", "price_minor", "valid_until"}`. `work`: `{"labour_minutes", "parts", "price_minor"}`. `labour_minutes` are the minutes as they were sent. `parts` as above.
- `day`: when the car comes in. `finished_on`, `handed_back_on`: days.
- `charged_minor`: what the customer has to pay for the job, `0` while there is nothing.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /people` | admin | `{"name", "role": "customer"}` or `{"name", "role": "mechanic", "hourly_minor": 4000}` | `201`, the person and also `api_key` |
| `POST /cars` | customer | `{"plate", "model"}` | `201`, the car |
| `POST /parts` | admin | `{"name", "price_minor": 1250, "stock": 8}` | `201`, the part |
| `POST /parts/{id}/deliveries` | admin | `{"quantity": 5, "price_minor": 1400}`, the pieces that came and the price of the part from now on | The part |
| `GET /parts` | mechanic, admin | | `{"parts": [...]}` |
| `POST /jobs` | customer, admin | `{"car_id", "day", "problem"}` | `201`, the job |
| `GET /jobs` | customer, mechanic, admin | Can have `?status=` with one status, to get only those | `{"jobs": [...]}` |
| `GET /jobs/{id}` | customer, mechanic, admin | | The job |
| `POST /jobs/{id}/estimate` | mechanic | `{"labour_minutes": 90, "parts": [...], "valid_until"}` | The job |
| `POST /jobs/{id}/answer` | customer | `{"decision": "approve", "price_minor"}` or `{"decision": "reject", "price_minor"}`, with the price that was on the screen | The job |
| `POST /jobs/{id}/finish` | mechanic | `{"labour_minutes", "parts", "finished_on"}`, the real ones | The job |
| `POST /jobs/{id}/hand-back` | admin | `{"day", "paid_minor"}` | The job |
| `POST /jobs/{id}/cancel` | customer, admin | Nothing | The job |

These calls stay exactly as they are here. If the screens need something more, add it beside.
