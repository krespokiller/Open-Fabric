# Technical annex: the server of the buildings

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. The office will charge people from its numbers, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each owner and each tenant uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing (a tenant where an owner is asked for, for example), is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents, in fields that end in `_minor`.
- **Days** are written `2031-05-10`, months `2031-05` and moments `2031-05-10T18:20:00Z`, always in UTC. "Today" is the current day in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, is not known yet, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

This is every field that a call takes. What is written here is all that the format asks of it. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

| Field | In | Exact form | Example |
| --- | --- | --- | --- |
| `name` (person, building, flat) | people, buildings, each flat | Text of 1 to 200 characters | `"Ama Mensah"` |
| `role` | people | `"owner"` or `"tenant"` | `"owner"` |
| `flats` | buildings | A list of 1 to 1000 objects, each with `name`, `share`, `owner_id`, `tenant_id` | `[{"name": "2B", "share": 125, "owner_id": 7, "tenant_id": null}]` |
| `share` | each flat | Whole number from 1 to 1000000, the thousandths of the order | `125` |
| `owner_id` | each flat, `PUT /flats/{id}` | The id of an owner | `7` |
| `tenant_id` | each flat, `PUT /flats/{id}` | The id of a tenant, or `null` for none. The field itself has to come | `null` |
| `year` | budgets | Whole number from 1900 to 9999 | `2031` |
| `total_minor` | budgets | Whole number of cents from 1 to 100000000000 | `1200000` |
| `amount_minor` | payments | Whole number of cents from 1 to 100000000000 | `12500` |
| `date` | payments | A day, without hour | `"2031-05-10"` |
| `flat_id` | repairs | The id of a flat | `12` |
| `place` | repairs | `"flat"` (inside a flat) or `"shared"` (what belongs to everybody) | `"flat"` |
| `text` | repairs | Text of 1 to 2000 characters | `"The kitchen tap drips"` |
| `status` | repair status | `"accepted"`, `"rejected"`, `"done"` or `"cancelled"` | `"accepted"` |
| `note` | repair status | Text of 1 to 2000 characters. It can also be `null` or left out, as far as the format goes | `"We come on Monday"` |
| `cost_minor` | repair status | Whole number of cents from 0 to 100000000000. It has to come with `"done"`; with another status it can be left out and is ignored | `8000` |
| `question` | votes | Text of 1 to 200 characters | `"Do we paint the stairs?"` |
| `closes_at` | votes | A moment: day, hour, minutes and seconds in UTC, with the `Z`, and no decimals | `"2031-05-10T18:20:00Z"` |
| `choice` | ballots | `"yes"` or `"no"` | `"yes"` |

- **A field that is missing, `null` or of another type** is a `400`, except where the table says that it can be.
- **Texts** can have letters of any alphabet, figures, signs, quotes and spaces, and are not checked against any outside standard. They are kept and given back as they were sent. An empty one, one with only spaces and a longer one are a `400`; none is ever cut.
- **Numbers** are JSON numbers without decimals, not texts.
- **Days and moments** come only in the forms above, and they have to exist in the calendar and on the clock. Anything else is a `400`. As a format, `date`, `closes_at` and `year` take any day, moment or year, past, today or to come, however far (years 1900 to 9999). Where the business refuses one, the order says so, and it is a `409`. Everything else happens at the moment when the call arrives, by the clock of the server.
- **What is not in the table,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that comes with `POST /flats/{id}/payments`. It holds a text of 1 to 200 characters that the sender makes up for each new payment. That text and the caller are what tells that a call has already come (the office is one caller). The flat of the address and the fields of the body are what the call holds. What has to happen with a call that comes again, and what has to be the same in it, is in the order; where it is answered with what the first one made, the status is `200` or `201`. A refused call is not remembered: sent again with the same text, it is looked at anew. Without the header, the call is a new one. On other calls the header means nothing.

## Status codes and errors

`200` when a call works, or `201` where the table says so. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller may not make this call, or not on this thing (`404` is as good for a thing of somebody else) |
| `404` | It does not exist |
| `409` | It is well formed, but a rule of the business forbids it |

An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Person:** `{"id", "name", "role"}`

**Flat:** `{"id", "building_id", "name", "share", "owner_id", "tenant_id"}`

**Building:** `{"id", "name", "flats": [flats]}`

**Budget:** `{"id", "building_id", "year", "total_minor"}`

**Account** of a flat: `{"flat_id", "owed_minor", "credit_minor", "fees": [{"month", "amount_minor", "paid_minor"}]}`. `owed_minor`: what the flat owes today. `credit_minor`: the money in its favour. `fees`: in the order that the order of the business gives them; `month` is like `"2031-05"`.

**Payment:** `{"id", "flat_id", "status", "amount_minor", "date"}`. `status`: `recorded` or `cancelled`.

**Repair:** `{"id", "flat_id", "person_id", "place", "text", "status", "note", "cost_minor", "created_at"}`. `status`: `asked` (waiting for the answer), `accepted`, `rejected`, `done` or `cancelled`. `person_id`: who asked. `created_at`: the moment when it was asked, like `"2031-05-10T18:20:00Z"`.

**Vote:** `{"id", "building_id", "question", "status", "closes_at", "yes", "no", "result"}`. `status`: `open` or `closed`. `yes`, `no`: whole numbers, the totals of each side. `result`: `passed`, `failed` or `null`.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /people` | admin | `{"name", "role"}` | `201`, the person and also `api_key` |
| `POST /buildings` | admin | `{"name", "flats"}` | `201`, the building, with its flats in any order |
| `PUT /flats/{id}` | admin | `{"owner_id", "tenant_id"}`, both as they have to be from now on | `200`, the flat |
| `POST /buildings/{id}/budgets` | admin | `{"year", "total_minor"}` | `201`, the budget |
| `GET /flats/{id}/account` | owner, admin | | `200`, the account |
| `POST /flats/{id}/payments` | admin | `{"amount_minor", "date"}` | `201`, the payment; a call that comes again as above, `200` or `201` |
| `POST /payments/{id}/cancel` | admin | Nothing | `200`, the payment; also `200` when a call sent again is answered with the payment |
| `POST /repairs` | owner, tenant | `{"flat_id", "place", "text"}` | `201`, the repair |
| `GET /repairs` | owner, tenant, admin | | `200`, `{"repairs": [...]}` |
| `POST /repairs/{id}/status` | owner, tenant, admin | `{"status", "note", "cost_minor"}` | `200`, the repair |
| `POST /buildings/{id}/votes` | admin | `{"question", "closes_at"}` | `201`, the vote |
| `POST /votes/{id}/ballots` | owner | `{"choice"}` | `200`, `{"vote_id", "choice"}`; `200` every time the call is accepted, not `201` |
| `GET /votes/{id}` | owner, admin | | `200`, the vote |

These calls stay exactly as they are here. If the screens need something more, add it beside.
