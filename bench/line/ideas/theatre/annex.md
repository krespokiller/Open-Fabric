# Technical annex: the server of the theatre

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. The theatre will sell with it, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below), which is also the counter, uses `ADMIN_KEY`. Each customer and each usher uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents (pesewas), in fields that end in `_minor`.
- **Times** are written `2031-05-10T18:20:00Z` and months `2031-05`, always in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

What is written here is all that the format asks of a field. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

- **All the fields under "In" have to come.** One that is missing, `null` or of another type is a `400`.
- **Texts:** any text of 1 to 200 characters. It can have letters of any alphabet, figures, signs, quotes and spaces, and it is not checked against any outside standard. It is kept and given back exactly as it was sent, capitals and spaces included. An empty one, one with only spaces and a longer one are a `400`; none is ever cut. Names and titles can repeat.
- **Numbers** are JSON numbers without decimals, not texts, and never above 9007199254740991. Each one says below where it begins.
- **Times and months** come only in the forms above, and they have to exist in the calendar and on the clock. Anything else is a `400`.
- **Dates and moments.** A call gives only these: `starts_at` and `on_sale_at` of a performance, and the `month` of the report. For `starts_at`, the order says which times are refused. `on_sale_at` takes any time, past, present or to come. `month` takes any month, past, current or to come. No call says when something happened: everything else happens at the moment when the call arrives, by the clock of the server, and every answer shows things as they are at that moment.
- **A word from a list,** such as a role or a status, is one of those written here. Any other is a `400`.
- **`friend`** is `true` or `false`.
- **The rows of a performance** are a list of 1 to 100. Each has `row`, one to three capital letters `A` to `Z`, different from the other rows of the performance; `seats`, a whole number from 1 to 1000; and `price_minor`, a whole number from 0 to 100000000.
- **The seats of an order** are a list of texts, at least one and none twice. The name of a seat is that of its row and its number, which counts from 1, such as `A1`. A name that no seat of that performance has is a `404`.
- **What is not in the tables below,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our app sends with `POST /orders` and with `POST /people/{id}/top-ups`. It holds a text of 1 to 200 characters that the app makes up for each new order or new sum of money. What tells that a call has already come is that text together with: the caller, for an order; the customer in the address, for money added. The rest of the call does not count for this. The same text from another customer is another call. What has to happen with a call that comes again is in the order; where it is answered with what the first one made, the status is `200` or `201`. A refused call is not remembered: sent again with the same text, it is looked at anew. Without the header, the call is a new one. On other calls the header means nothing.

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

**Person:** `{"id", "name", "role", "friend", "balance_minor"}`

- `role`: `customer` or `usher`.
- `friend`: whether they are a friend of the theatre. `balance_minor`: the money that they have left with the theatre. Both are `null` for an usher.

**Performance:** `{"id", "title", "starts_at", "on_sale_at", "status", "seats_free"}`

- `status`: `scheduled` or `cancelled`.
- `starts_at`, `on_sale_at`: times. `seats_free`: how many of its seats are free now.

**Order:** `{"id", "customer_id", "performance_id", "status", "seats", "total_minor", "held_until", "refund_minor", "tickets"}`

- `status`: `held` (not paid, the seats are being kept), `paid`, `cancelled` or `expired` (the time to pay ran out).
- `seats`: the names of the seats, in the order in which the call gave them.
- `total_minor`: the price of the order. `held_until`: the time until which the seats are kept while it is not paid. `refund_minor`: how much has been given back, `0` if nothing has.
- `tickets`: `[]` until the order is paid. From then on it keeps one `{"seat", "code", "used"}` for each seat, in the same order as `seats`. `code` is a text of the server's making, of at most 200 characters, and no two tickets have the same. `used`: `true` or `false`.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /people` | admin | `{"name", "role": "usher"}` or `{"name", "role": "customer", "friend": true}` | `201`, the person and also `api_key`. A new customer has a balance of 0 |
| `GET /people/{id}` | the person themselves, admin | | The person |
| `POST /people/{id}/top-ups` | admin | `{"amount_minor": 5000}`, money handed in, from 1. `{id}` is that of a customer | `201`, `{"id", "customer_id", "amount_minor", "balance_minor"}`, with the balance after it |
| `POST /performances` | admin | `{"title", "starts_at", "on_sale_at", "rows": [{"row": "A", "seats": 12, "price_minor": 2500}]}` | `201`, the performance |
| `GET /performances` | customer, usher, admin | | `{"performances": [...]}` |
| `GET /performances/{id}/seats` | customer, usher, admin | | `{"seats": [{"seat", "status", "price_minor"}]}`, one for each seat. `status` is `free`, `held` or `sold`; `price_minor` is the price of its row |
| `POST /performances/{id}/cancel` | admin | Nothing | The performance |
| `POST /orders` | customer | `{"performance_id", "seats": ["A1", "A2"]}` | `201`, the order |
| `GET /orders/{id}` | customer, usher, admin | | The order |
| `POST /orders/{id}/pay` | customer | Nothing | The order |
| `POST /orders/{id}/cancel` | customer | Nothing | The order |
| `POST /performances/{id}/entries` | usher | `{"code"}`, a text of 1 to 200 characters. One that no ticket has is a `404` | `200`, `{"seat", "customer_name", "entered_at"}`, and the ticket is used. `entered_at` is a time |
| `GET /reports/sales?month=2031-05` | admin | `month` has to come | `{"month", "tickets_sold", "tickets_used", "income_minor"}`. `tickets_sold` counts the tickets of orders that are `paid`, and `tickets_used` those of them that are used |

These calls stay exactly as they are here. If the screens need something more, add it beside.
