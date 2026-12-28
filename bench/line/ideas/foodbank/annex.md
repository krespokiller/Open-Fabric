# Technical annex: the server of the food bank

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. Families depend on it, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`, exactly. Each volunteer and each household uses the `api_key` that is returned when they are created. It is the personal code that the order talks about. No other answer has that field or shows a key anywhere. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer, also when they come inside a body. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like.
- **Money** is a whole number of cents, in fields that end in `_minor`.
- **Times** are written `2031-05-10T18:20:00Z`, days `2031-05-10` and months `2031-05`, always in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, or that the caller may not see, is `null`; it is never left out. A count or an amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

What is written here is all that the format asks of a field. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

- **All the fields under "In" have to come,** unless it says that one can be left out. One that is missing, `null` or of another type is a `400`.
- **Names:** any text of 1 to 200 characters. It can have letters of any alphabet, figures, signs, quotes, backslashes and spaces, and it is not checked against any outside standard. It is kept and given back exactly as it was sent. An empty one, one with only spaces and a longer one are a `400`; none is ever cut. Names can repeat.
- **The note** of a household is a text of 0 to 1000 characters, kept in the same way. A longer one is a `400`. When a household is created it can be left out, and it can always be `null`.
- **Numbers** are JSON numbers without decimals, not texts, and never above 9007199254740991. `members`, `places` and `quantity` begin at 1, and `points` and `value_minor` at 0. All that range has to be handled without the server failing.
- **Times, days and months** come only in the forms above, and they have to exist in the calendar and on the clock. A time can have any minute. In a pair of `starts_at` and `ends_at`, the start is before the end. Anything else is a `400`.
- **A word from a list,** such as a role or a status, is one of those written here. Any other is a `400`.
- **What is not in the tables below,** a field of a body or a question in the address, is ignored.

The exact form of the fields that have no example elsewhere in this annex:

| Field | Exact form | Example |
| --- | --- | --- |
| `name` | Text of 1 to 200 characters | `"Ama Mensah"` |
| `starts_at`, `ends_at` | Day, hour, minutes and seconds (any minute and second) in UTC, with the `Z`, no decimals | `"2031-05-10T14:00:00Z"`, `"2031-05-10T17:05:30Z"` |
| `product_id` (batches and `items`) | The id of a product | `7` |
| `session_id` (orders, and `?session_id=`) | The id of a session | `12` |
| `items` | A list of objects `{"product_id", "quantity"}` | `[{"product_id": 7, "quantity": 2}]` |
| `quantity` (in `items`) | Whole number from 1 | `2` |
| `Idempotency-Key` (header) | Text of 1 to 200 characters | `3f6c2a9e-order-1` |

## Calls that come again

`Idempotency-Key` is a header that our app sends with `POST /orders` and `POST /batches`. It holds a text of 1 to 200 characters that the app makes up for each new request. That text and the caller are what tells that a call has already come: the rest of the call does not count for this, and the same text from another caller is another call. What has to happen with a call that comes again is in the order. If the order says that it gets what the first one got, that is the same status and the same body, also when the two arrive at the same moment. Without the header, the call is a new one. On other calls the header means nothing.

## Status codes and errors

`200` when a call works, or `201` where the table says so. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field or a question in the address is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call |
| `404` | It does not exist |
| `409` | It is well formed, but a rule of the business forbids it |

What belongs to others is answered as if it did not exist, with `404`. An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Volunteer:** `{"id", "name", "role"}`. `role` is `volunteer`.

**Household:** `{"id", "name", "role", "members", "valid_until", "note", "points_left"}`

- `role` is `household`. `members`: how many people it has.
- `valid_until`: a day, the last one that the social services give it.
- `note`: the note, or `null` if there is none.
- `points_left`: a whole number, the points that it can still spend in the current month.

**Product:** `{"id", "name", "points", "value_minor", "available"}`. `points` and `value_minor` are those of one unit. `available`: units.

**Batch:** `{"id", "product_id", "quantity", "best_before"}`. `best_before` is a day.

**Session:** `{"id", "starts_at", "ends_at", "places", "places_left"}`

**Order:** `{"id", "household_id", "session_id", "status", "items", "points", "value_minor", "contribution_minor"}`

- `items`: list of `{"product_id", "quantity"}`.
- `status`: `booked`, `collected`, `cancelled` or `missed`.
- `points` and `value_minor`: of the whole order. `contribution_minor`: what the household pays for it.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /people` | admin | `{"name", "role": "volunteer"}`, or `{"name", "role": "household", "members": 3, "valid_until": "2031-09-30", "note": "Second door"}` | `201`, the volunteer or the household, and also `api_key` |
| `GET /households/{id}` | household, volunteer, admin | | The household |
| `PUT /households/{id}` | admin | `{"members", "valid_until", "note"}` | The household |
| `POST /products` | admin | `{"name", "points": 4, "value_minor": 300}` | `201`, the product |
| `GET /products` | household, volunteer, admin | | `{"products": [...]}`, all of them |
| `POST /batches` | volunteer | `{"product_id", "quantity": 20, "best_before": "2031-06-20"}`, food that has arrived | `201`, the batch |
| `POST /sessions` | admin | `{"starts_at", "ends_at", "places": 15}` | `201`, the session |
| `GET /sessions` | household, volunteer, admin | | `{"sessions": [...]}`, all of them |
| `POST /orders` | household | `{"session_id", "items": [{"product_id", "quantity"}]}`. `items` is a list of objects, each with both fields | `201`, the order |
| `GET /orders` | household, volunteer | A volunteer says the session with `?session_id=`, which has to come. From a household it is ignored | `{"orders": [...]}`: for a household its own, for a volunteer those of that session |
| `POST /orders/{id}/cancel` | household, volunteer | Nothing | The order |
| `POST /orders/{id}/collect` | volunteer | Nothing | The order |
| `GET /reports/monthly?month=2031-05` | admin | `month` has to come | `{"month", "households", "orders", "missed", "value_minor", "contribution_minor"}`. `households`, `orders` and `missed` are counts |

These calls stay exactly as they are here. If the screens need something more, add it beside.
