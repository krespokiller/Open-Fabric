# Technical annex: the server of the marketplace

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. The sellers are paid from its numbers, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each seller and each buyer uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents, in fields that end in `_minor`.
- **Times** are written `2031-05-10T18:20:00Z`, in whole seconds and always in UTC. Answers use exactly the same form. A fraction of a second is dropped before a time is kept or compared; of two things in the same second, the one that came first is still the first.
- **Every object always has all its fields.** One that does not apply, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

What is written here is all that the format asks of a field. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

- **All the fields under "In" have to come,** unless it says that one can be left out. One that is missing, `null` or of another type is a `400`.
- **Texts:** any text of 1 to 200 characters, or of 1 to 1000 in `address`, `reason` and `note`. It can have letters of any alphabet, figures, signs, quotes and spaces, and it is not checked against any outside standard. It is kept and given back exactly as it was sent, capitals and spaces included. An empty one, one with only spaces and a longer one are a `400`; none is ever cut. Names of people can repeat. Those of products are a matter of the order.
- **Numbers** are JSON numbers without decimals, not texts, and never above 9007199254740991. A `quantity` and the amount of a claim begin at 1, and `price_minor` and `stock` at 0.
- **Days and the like** come only in the forms above, and they have to exist in the calendar and on the clock. Anything else is a `400`.
- **A word from a list,** such as a role or a status, is one of those written here. Any other is a `400`.
- **What is not in the tables below,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our app sends with `POST /orders`. It holds a text of 1 to 200 characters that the app makes up for each new order. That text and the caller are what tells that a call has already come: the rest of the call does not count for this, and the same text from another caller is another call. What has to happen with a call that comes again is in the order. Without the header, the call is a new one. On other calls the header means nothing. No other call has anything of the kind.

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

**Person:** `{"id", "name", "role"}`

- `role`: `seller` or `buyer`.

**Product:** `{"id", "seller_id", "name", "price_minor", "stock", "on_sale"}`

- `price_minor`: the price of one unit. `stock`: how many units are left to order.
- `on_sale`: `true` or `false`.

**Order:** `{"id", "buyer_id", "seller_id", "status", "lines", "address", "goods_minor", "delivery_minor", "total_minor", "commission_minor", "refunded_minor", "placed_at", "shipped_at", "delivered_at", "claims"}`

- `status`: `placed` (it waits to be sent), `shipped`, `delivered` or `cancelled`.
- `lines`: list of `{"product_id", "quantity"}`.
- `goods_minor`: the price of all the units. `delivery_minor`: the delivery. `total_minor`: the two together.
- `commission_minor`: our commission. `refunded_minor`: all that has gone back to the buyer.
- `placed_at`, `shipped_at`: the moments of those calls. `delivered_at`: the moment that the courier told us. One that has not come yet is `null`.
- `claims`: list of claims, each one whole.

**Claim:** `{"id", "order_id", "status", "amount_minor", "reason", "note", "opened_at"}`

- `status`: `open`, `accepted` or `rejected`.
- `amount_minor`: what the buyer asks for. `reason`: what happened, in the words of the buyer.
- `note`: what was written when it was decided, `null` if nothing was.
- `opened_at`: the moment of the call.

**Balance:** `{"seller_id", "pending_minor", "owed_minor", "paid_minor"}`

- `pending_minor`: the money that waits. `owed_minor`: what we owe today. `paid_minor`: all that we have paid.

**Payout:** `{"id", "seller_id", "amount_minor", "paid_at"}`

- `paid_at`: the moment of the call.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /users` | admin | `{"name", "role": "seller"}` or `{"name", "role": "buyer"}` | `201`, the person and also `api_key` |
| `POST /products` | seller | `{"name", "price_minor": 1500, "stock": 10}` | `201`, the product |
| `PUT /products/{id}` | seller | `{"name", "price_minor", "stock", "on_sale"}`, all four, as they have to be from now on | The product |
| `GET /products` | buyer, seller, admin | | `{"products": [...]}`, of all the sellers |
| `POST /orders` | buyer | `{"address", "lines": [{"product_id", "quantity": 2}]}`, with one line at least | `201`, the order |
| `GET /orders?status=placed` | buyer, seller, admin | `status` is one of the four. It can be left out | `{"orders": [...]}`, each one whole |
| `POST /orders/{id}/ship` | seller | Nothing | The order |
| `POST /orders/{id}/deliver` | admin | `{"delivered_at"}` | The order |
| `POST /orders/{id}/cancel` | buyer, seller | Nothing | The order |
| `POST /orders/{id}/claims` | buyer | `{"amount_minor": 800, "reason"}` | `201`, the claim |
| `POST /claims/{id}/decide` | seller, admin | `{"decision": "accept", "note"}` or `{"decision": "reject", "note"}`. Here a `note` can be missing, `null` or empty, and then there is no note: when one is needed is in the order. One that comes is kept | The claim |
| `GET /sellers/{id}/balance` | seller, admin | | The balance |
| `POST /sellers/{id}/payouts` | admin | Nothing | `201`, the payout |

These calls stay exactly as they are here. If the screens need something more, add it beside.
