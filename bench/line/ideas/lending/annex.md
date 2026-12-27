# Technical annex: the server of the purchases in instalments

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. Real money moves by its numbers, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each shop and each shopper uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents, in fields that end in `_minor`.
- **Days** are written `2031-05-10` and months `2031-05`, always in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

What is written here is all that the format asks of a field. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

- **All the fields under "In" have to come,** unless it says that one can be left out. One that is missing, `null` or of another type is a `400`.
- **Texts:** any text of 1 to 200 characters. It can have letters of any alphabet, figures, signs, quotes and spaces, and it is not checked against any outside standard. It is kept and given back exactly as it was sent, capitals and spaces included. An empty one, one with only spaces and a longer one are a `400`; none is ever cut. Names can repeat: two shops or two shoppers can have the same one.
- **Numbers** are JSON numbers without decimals, not texts, and never above 9007199254740991. Amounts of a sale, a payment or a refund begin at 1, and limits at 0.
- **Days and the like** come only in the forms above, and they have to exist in the calendar and on the clock. Anything else is a `400`.
- **A word from a list,** such as a role or a status, is one of those written here. Any other is a `400`.
- **What is not in the tables below,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our app sends with `POST /plans`. It holds a text of 1 to 200 characters that the app makes up for each new sale. That text and the caller are what tells that a call has already come: the rest of the call does not count for this, and the same text from another caller is another call. What has to happen with a call that comes again is in the order. Without the header, the call is a new one. On other calls the header means nothing. A payment has no header: its `reference` is what the bank calls that transfer, and it travels in the body. A refund has nothing of the kind: two calls are two refunds.

## Status codes and errors

`200` when a call works, or `201` where the table says so. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call |
| `404` | It does not exist |
| `409` | It is well formed, but a rule of the business forbids it |

What belongs to others is answered as if it did not exist, with `404`. An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Shop:** `{"id", "name", "commission_percent"}`

**Shopper:** `{"id", "name", "limit_minor", "available_minor", "blocked"}`

- `limit_minor`: the limit. `available_minor`: what they can still spend.
- `blocked`: `true` or `false`. A new shopper has `false`.

**Plan,** a purchase paid in instalments: `{"id", "shop_id", "shopper_id", "status", "bought_on", "amount_minor", "refunded_minor", "fees_minor", "left_minor", "to_return_minor", "instalments"}`

- `status`: `open` (something is left to pay), `paid` (nothing is left) or `cancelled`. Everybody who gets a plan sees it.
- `bought_on`: the day of the purchase. `amount_minor`: its price.
- `refunded_minor`: the sum of the refunds that the shop has sent with `POST /plans/{id}/refunds`, and nothing else.
- `fees_minor`: the sum of its late fees, also of those already paid.
- `left_minor`: all that is left to pay, late fees included.
- `to_return_minor`: what we have to give back to the shopper.
- `instalments`: list, in order, of `{"number", "due_on", "amount_minor", "paid_minor", "status"}`. `number` counts from 1. `due_on` is a day. `amount_minor` is what the instalment is now, and `paid_minor` how much of it is covered. `status` is `due`, `late` or `paid`.

**Payment:** `{"id", "plan_id", "amount_minor", "received_on", "reference", "status"}`

- `received_on`: the day when the money arrived.
- `status`: `received`, or `bounced` when the bank took it back.

**Statement:** `{"shop_id", "month", "sales_minor", "refunds_minor", "commission_minor", "to_pay_minor"}`

- `refunds_minor` and `commission_minor` say what is taken off: 500 means that 500 is taken off.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /shops` | admin | `{"name", "commission_percent": 3}`. `commission_percent` is a whole number from 0 to 100 | `201`, the shop and also `api_key` |
| `POST /shoppers` | admin | `{"name", "limit_minor": 100000}` | `201`, the shopper and also `api_key` |
| `GET /shoppers/{id}` | shopper, admin | | The shopper |
| `PUT /shoppers/{id}` | admin | `{"limit_minor", "blocked"}`. Either one can be left out, and then it stays as it was. One at least has to come | The shopper |
| `POST /plans` | shop | `{"shopper_id", "amount_minor": 30000, "bought_on": "2031-05-10", "instalments": 3}`. `instalments` is a whole number | `201`, the plan |
| `GET /plans` | shop, shopper, admin | | `{"plans": [...]}`, each one whole |
| `GET /plans/{id}` | shop, shopper, admin | | The plan |
| `POST /plans/{id}/postpone` | shopper | Nothing | The plan |
| `POST /plans/{id}/refunds` | shop | `{"amount_minor": 5000}` | `201`, the plan |
| `POST /plans/{id}/cancel` | shopper, shop | Nothing | The plan |
| `POST /payments` | admin | `{"plan_id", "amount_minor", "received_on", "reference"}`. `reference` is a text | `201`, the payment |
| `POST /payments/{id}/bounce` | admin | Nothing | The payment |
| `GET /shops/{id}/statement?month=2031-05` | shop, admin | `month` has to come | The statement |

These calls stay exactly as they are here. If the screens need something more, add it beside.
