# Technical annex: the server of the laundry

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order, and in how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. Real money is charged and paid by its numbers, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each member of staff and each customer uses the `api_key` that is returned when they are created, and only then: no other answer has that field. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of the smallest unit of the currency (a hundredth), in fields that end in `_minor`.
- **Days** are written `2031-05-10` and months `2031-05`, always in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

What is written here is all that the format asks of a field. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

- **All the fields under "In" have to come,** unless it says otherwise. One that is missing, `null` or of another type is a `400`.
- **Texts:** any text of 1 to 200 characters. It can have letters of any alphabet, figures, signs, quotes and spaces, and it is not checked against any outside standard. It is kept and given back exactly as it was sent, capitals and spaces included. An empty one, one with only spaces and a longer one are a `400`; none is ever cut.
- **The code of a service** is a text as above that the office chooses. It travels URL-encoded in the address.
- **Numbers** are JSON numbers without decimals, not texts, and never above 9007199254740991. A quantity and the amount of a top-up begin at 1, and a price at 0.
- **`true` or `false`** are JSON booleans, not texts.
- **Lines** are a list with at least one object `{"code", "quantity"}`. A code that no service has does not exist.
- **Days and months** come only in the forms above, and they have to exist in the calendar. Anything else is a `400`.
- **A word from a list,** such as a status, is one of those written for that call. Any other is a `400`.
- **What is not in the tables below,** a field of a body (also inside a line) or a question in the address, is ignored.
- **Names** can repeat: two people, or two services, can have the same one.

## Calls that come again

`Idempotency-Key` is a header that our app sends with `POST /customers/{id}/top-ups` and with `POST /orders`. It holds a text of 1 to 200 characters that the app makes up for each new top-up or order. That text and the caller are what tells that a call has already come: the rest of the call does not count for this, and the same text from another caller is another call. Without the header, the call is a new one.

The other calls have no header: they are told apart by the address, the caller and what they send.

What has to happen with a call that comes again is in the order. Where the caller gets the answer of the first time, or what is already there, the status is the same as the first time.

## Status codes and errors

`200` when a call works, or `201` where the table says so. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field or a question in the address is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call |
| `404` | It does not exist |
| `409` | It is well formed, but a rule of the business forbids it |

An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Member of staff:** `{"id", "name"}`

**Customer:** `{"id", "name", "phone", "balance_minor"}`. `phone` is a text. `balance_minor` is the money that the customer has with us.

**Service,** one line of the price list: `{"code", "name", "price_minor", "offered"}`. `price_minor` is the price of one piece. `offered` is `true` or `false`.

**Order:** `{"id", "customer_id", "status", "express", "drop_off", "ready_by", "lines", "pieces", "total_minor", "charged_minor", "staff_id"}`

- `status`: `booked`, `received`, `ready`, `collected` or `cancelled`.
- `express`: `true` or `false`. `drop_off`: the day when the customer says that they will bring the clothes. `ready_by`: the day by which the order should be ready.
- `lines`: a list of `{"code", "quantity", "price_minor"}`, with the price of one piece. `pieces`: the sum of the quantities.
- `total_minor`: the price of the order. `charged_minor`: all that the order has taken from the customer's money until now, minus all that it has given back.
- `staff_id`: the member of staff who did the last step at the counter, or `null` when there has been none.

**Month report:** `{"month", "orders", "pieces", "revenue_minor"}`

- `orders`: how many orders the report counts. `pieces`: the sum of their pieces. `revenue_minor`: the sum of their `charged_minor`.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /staff` | admin | `{"name"}` | `201`, the member of staff and also `api_key` |
| `POST /customers` | staff | `{"name", "phone"}` | `201`, the customer and also `api_key` |
| `GET /customers/{id}` | customer, staff, admin | | The customer |
| `POST /customers/{id}/top-ups` | staff, admin | `{"amount_minor": 5000}` | `201`, the customer |
| `PUT /services/{code}` | admin | `{"name", "price_minor": 350, "offered": true}`. It creates the service, or changes it | `200` in both cases, the service |
| `GET /services` | customer, staff, admin | | `{"services": [...]}` |
| `POST /orders` | customer | `{"drop_off": "2031-05-10", "express": false, "lines": [{"code": "shirt", "quantity": 2}]}` | `201`, the order |
| `GET /orders?drop_off=2031-05-10` | customer, staff | `drop_off` has to come | `{"orders": [...]}`, those of that day, each one whole |
| `GET /orders/{id}` | customer, staff, admin | | The order |
| `POST /orders/{id}/receive` | staff | `{"day", "lines"}`: what the customer really brings | The order |
| `POST /orders/{id}/progress` | staff | `{"status": "ready", "day"}` or `{"status": "collected", "day"}` | The order |
| `POST /orders/{id}/cancel` | customer, staff | Nothing | The order |
| `GET /reports/sales?month=2031-05` | admin | `month` has to come | The month report |

These calls stay exactly as they are here. If the screens need something more, add it beside.
