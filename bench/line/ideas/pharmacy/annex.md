# Technical annex: the server of the pharmacy

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. Medicines are sold and people are charged by what it says, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each customer, pharmacist, assistant and driver uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents, in fields that end in `_minor`.
- **Days** are written `2031-05-10`, in UTC. "Today" is the current day in UTC by the clock of the server. No call says at what moment it happens: it happens when it comes.
- **Every object always has all its fields.** One that does not apply, is not known yet, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

This is every field that a call takes, in a body or in the address. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

| Field | In | Exact form | Example |
| --- | --- | --- | --- |
| `name` | people, products | Text of 1 to 200 characters. Names can repeat | `"Aminata Koroma"` |
| `role` | people | `"customer"`, `"pharmacist"`, `"assistant"` or `"driver"` | `"driver"` |
| `insured` | people | `true` or `false`. It has to come for a customer. For the others it is left out or ignored | `true` |
| `price_minor` | products | Whole number of cents from 1 to 1000000000 | `45000` |
| `needs_prescription` | `POST /products` | `true` or `false` | `false` |
| `on_sale` | `PUT /products/{id}` | `true` or `false` | `true` |
| `boxes` | batches | Whole number from 1 to 10000000 | `120` |
| `expires_on` | batches | A day, without hour. Any day | `"2031-05-10"` |
| `doctor` | prescriptions | Text of 1 to 200 characters | `"Dr. Musu Tarpeh"` |
| `issued_on` | prescriptions | A day, without hour | `"2031-05-10"` |
| `items` | prescriptions, orders | A list of 1 to 50 objects `{"product_id", "boxes"}`, each product once. The same product twice is a `400` | `[{"product_id": 3, "boxes": 1}]` |
| `product_id` | each item | The id of a product | `3` |
| `boxes` | each item | Whole number from 1: up to 1000 in a prescription, up to 100000 in an order | `2` |
| `reason` | reject | Text of 1 to 500 characters | `"No signature"` |
| `prescription_id` | orders | The id of a prescription, or `null` or left out when there is none. One for the whole order | `8` |
| `kind` | orders | `"pickup"` (the customer comes for it) or `"home"` (it is taken home) | `"home"` |
| `address` | orders | Text of 1 to 500 characters for `home`. For `pickup`, `null` or left out | `"14 Broad Street"` |
| `delivery_date` | orders | A day, without hour, for `home`. For `pickup`, `null` or left out | `"2031-05-10"` |
| `amount_minor` | payments | Whole number of cents from 1 to 1000000000000 | `25000` |
| `date` | `GET /reports/daily?date=` | A day, without hour. It has to come | `2031-05-10` |

- **A field that is missing, `null` or of another type** is a `400`, except where the table says that it can be.
- **Texts** can have letters of any alphabet, figures, signs, quotes and spaces. They are kept and given back as they were sent. An empty one, one with only spaces and a longer one are a `400`; none is ever cut.
- **Numbers** are JSON numbers without decimals, not texts.
- **Days** come only in the form above and have to exist in the calendar. Anything else is a `400`, also in the address. As a format, any day is taken, past, today or to come (years 1900 to 9999); where the business refuses one, it is a `409`.
- **What is not in the table,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our apps send with `POST /orders`, `POST /orders/{id}/payments` and `POST /products/{id}/batches`. It holds a text of 1 to 200 characters that the app makes up for each new one. What tells that a call has already come is that text together with: the caller, for an order; the order in the address, for a payment; the product in the address, for a batch. The rest of the call does not count for this. The same text from another customer, or for another order or product, is another call. What has to happen with a call that comes again is in the order; where it is answered with what the first one made, the status is `200` or `201`. A refused call is not remembered: sent again with the same text, it is looked at anew. Without the header, the call is a new one. On other calls the header means nothing.

## Status codes and errors

A call that works answers the status of its row in the table of calls. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call |
| `404` | It does not exist, or it is of somebody else and the caller may not see it |
| `409` | It is well formed, but a rule of the business forbids it, or the thing is not in the state for it |

An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Person:** `{"id", "name", "role", "insured"}`. `insured` is `null` for those who are not customers.

**Product:** `{"id", "name", "price_minor", "needs_prescription", "on_sale", "available"}`. `available`: how many boxes can be ordered now.

**Batch:** `{"id", "product_id", "boxes", "expires_on"}`. `boxes`: how many are left in it that no order has taken.

**Prescription:** `{"id", "customer_id", "doctor", "issued_on", "items": [{"product_id", "boxes", "used"}], "status", "reason"}`. `status`: `pending`, `approved` or `rejected`. `used`: how many of those boxes are ordered with it. `reason`: why it was rejected.

**Order:** `{"id", "customer_id", "status", "kind", "address", "delivery_date", "prescription_id", "items": [{"product_id", "boxes", "unit_minor"}], "goods_minor", "insurer_minor", "delivery_minor", "to_pay_minor", "paid_minor", "refunded_minor", "driver_id", "attempts"}`. `status`: `placed`, `ready`, `out` (with a driver), `delivered` (handed over, at the counter or at home) or `cancelled`. `unit_minor`: the price of one box. `goods_minor`: all the boxes at that price. `insurer_minor`: what the insurance pays. `delivery_minor`: what taking it home costs. `to_pay_minor`: `goods_minor` less `insurer_minor` plus `delivery_minor`. It does not go down when something is paid, nor when the order is cancelled. `paid_minor`: all that was paid; it does not go down when money is given back. `refunded_minor`: what was given back. `driver_id`: who has it out or delivered it, and `null` while it is in the shop. `attempts`: how many times nobody opened.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /people` | admin | `{"name", "role", "insured"}` | `201`, the person and also `api_key` |
| `POST /products` | admin | `{"name", "price_minor", "needs_prescription"}` | `201`, the product, on sale |
| `PUT /products/{id}` | admin | `{"price_minor", "on_sale"}` | `200`, the product |
| `GET /products` | everybody with a key | | `200`, `{"products": [...]}` |
| `POST /products/{id}/batches` | admin | `{"boxes", "expires_on"}` | `201`, the batch |
| `GET /products/{id}/batches` | admin, pharmacist, assistant | | `200`, `{"batches": [...]}`, in any order |
| `POST /prescriptions` | customer | `{"doctor", "issued_on", "items"}` | `201`, the prescription, `pending` |
| `GET /prescriptions` | customer, pharmacist, assistant, admin | | `200`, `{"prescriptions": [...]}`, in any order |
| `GET /prescriptions/{id}` | customer, pharmacist, assistant, admin | | `200`, the prescription |
| `POST /prescriptions/{id}/approve` | pharmacist | Nothing | `200`, the prescription |
| `POST /prescriptions/{id}/reject` | pharmacist | `{"reason"}` | `200`, the prescription |
| `POST /orders` | customer | `{"items", "prescription_id", "kind", "address", "delivery_date"}` | `201`, the order |
| `GET /orders` | everybody with a key | | `200`, `{"orders": [...]}` |
| `GET /orders/{id}` | everybody with a key | | `200`, the order |
| `POST /orders/{id}/payments` | admin, pharmacist, assistant | `{"amount_minor"}` | `201`, the order |
| `POST /orders/{id}/prepare` | pharmacist, assistant | Nothing. The bag is ready | `200`, the order |
| `POST /orders/{id}/hand-over` | pharmacist, assistant | Nothing. The customer has it | `200`, the order |
| `POST /orders/{id}/out` | driver | Nothing. This driver takes it | `200`, the order |
| `POST /orders/{id}/delivered` | driver | Nothing | `200`, the order |
| `POST /orders/{id}/failed` | driver | Nothing. Nobody opened | `200`, the order |
| `POST /orders/{id}/cancel` | customer, admin | Nothing | `200`, the order |
| `GET /reports/daily?date=2031-05-10` | admin | | `200`, `{"date", "delivered", "paid_minor", "refunded_minor", "insurer_minor"}`: a number of orders, money that came in, money given back, what the insurance owes |

These calls stay exactly as they are here. If the screens need something more, add it beside.
