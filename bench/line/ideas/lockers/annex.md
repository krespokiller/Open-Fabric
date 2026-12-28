# Technical annex: the server of the parcel lockers

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. Doors will open because of what it says, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each courier and each neighbour uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about for getting in. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents, in fields that end in `_minor`.
- **Times** are written `2031-05-10T18:20:00Z` and months `2031-05`, always in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, that is not known yet, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

What is written here is all that the format asks of a field. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

- **All the fields under "In" have to come.** One that is missing, `null` or of another type is a `400`.
- **Texts:** any text of 1 to 200 characters. It can have letters of any alphabet, figures, signs, quotes and spaces, and it is not checked against any outside standard. It is kept and given back exactly as it was sent, capitals and spaces included. An empty one, one with only spaces and a longer one are a `400`; none is ever cut. Names can repeat.
- **Numbers** are JSON numbers without decimals, not texts, and never above 9007199254740991 nor below its negative. `amount_minor` is any such number but 0, above or below it; what each of the two means is in the order.
- **Times and months** come only in the forms above, and they have to exist in the calendar and on the clock. Anything else is a `400`, also in the address.
- **Dates and moments.** A call gives only these: `at` of each step of a parcel, and the `month` of the report. `at` is the moment when the step happened, and it takes any time that exists, past or to come by the clock of the server, however far: the server never refuses it, nor changes it, for being far from its own clock. Which moments are refused for reasons of the business is in the order. `month` takes any month, past, current or to come. Every other time in an answer is one that the server works out from those.
- **A word from a list,** such as a role, a size or a status, is one of those written here. Any other is a `400`.
- **`doors`** is a list of 1 to 1000 sizes, one for each door.
- **`code`** is a text of exactly six digits, which can begin with zeros. A code that has this form and is not the right one is a `409`.
- **What is not in the tables below,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our apps send with `POST /parcels` and with `POST /people/{id}/payments`. It holds a text of 1 to 200 characters that the app makes up for each new announcement or new payment. What tells that a call has already come is that text together with: the caller, for an announcement; the person in the address, for a payment. The rest of the call does not count for this. The same text from another courier, or for another person, is another call. What has to happen with a call that comes again is in the order; where it is answered with what the first one made, the status is `200` or `201`. A refused call is not remembered: sent again with the same text, it is looked at anew. Without the header, the call is a new one. On other calls the header means nothing.

## Status codes and errors

`200` when a call works, or `201` where the table says so. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call, or what they ask for is not for them |
| `404` | It does not exist |
| `409` | It is well formed, but a rule of the business forbids it |

An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Person:** `{"id", "name", "role", "balance_minor"}`

- `role`: `courier` or `neighbour`.

**Locker:** `{"id", "name", "doors": [{"number", "size"}]}`

- The doors are numbered from 1, in the order in which the call gave their sizes. `size`: `small`, `medium` or `large`, also for parcels.

**Parcel:** `{"id", "locker_id", "door_number", "courier_id", "neighbour_id", "size", "status", "code", "price_minor", "late_fee_minor", "announced_at", "left_at", "free_until", "closed_at"}`

- `status`: `announced`, `waiting` (left in its door), `picked_up`, `returned` (taken back by the courier) or `cancelled`.
- `code`: the code that opens it, a text of six digits, or `null`.
- `price_minor`: what the courier was charged. `late_fee_minor`: the late fee that has been charged.
- `announced_at`, `left_at`: the `at` of those steps. `free_until`: the time until which keeping it is free. `closed_at`: the `at` at which it was picked up, returned or cancelled.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /people` | admin | `{"name", "role": "courier"}` or `{"name", "role": "neighbour"}` | `201`, the person and also `api_key` |
| `GET /people/{id}` | courier, neighbour, admin | | The person |
| `POST /people/{id}/payments` | admin | `{"amount_minor": 2000}` | `201`, the person |
| `POST /lockers` | admin | `{"name", "doors": ["small", "small", "large"]}` | `201`, the locker |
| `POST /parcels` | courier | `{"locker_id", "neighbour_id", "size", "at"}`. `neighbour_id` is that of a neighbour | `201`, the parcel |
| `GET /parcels?status=waiting` | courier, neighbour, admin | `status` can be left out, for all of them | `{"parcels": [...]}` |
| `GET /parcels/{id}` | courier, neighbour, admin | | The parcel |
| `POST /parcels/{id}/leave` | courier | `{"at"}` | The parcel |
| `POST /parcels/{id}/extend` | neighbour | `{"at"}`. It moves `free_until` later | The parcel |
| `POST /parcels/{id}/pickup` | neighbour | `{"code": "048213", "at"}` | The parcel |
| `POST /parcels/{id}/return` | courier | `{"at"}` | The parcel |
| `POST /parcels/{id}/cancel` | courier | `{"at"}` | The parcel |
| `GET /reports/monthly?month=2031-05` | admin | `month` has to come | `{"month", "parcels", "picked_up", "returned", "prices_minor", "late_fees_minor"}`: three numbers of parcels, and the sums of their `price_minor` and of their `late_fee_minor` |

These calls stay exactly as they are here. If the screens need something more, add it beside.
