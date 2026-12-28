# Technical annex: the server of the parcel delivery

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. Money moves on what it says, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each shop and each rider uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about for getting in. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents, in fields that end in `_minor`.
- **Times** are written `2031-05-10T18:20:00Z`, with seconds and without fractions, and months `2031-05`, always in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, that is not known yet, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

What is written here is all that the format asks of a field. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

- **All the fields under "In" have to come.** One that is missing, `null` or of another type is a `400`.
- **Texts** (`name`, `recipient`, `address`): any text of 1 to 200 characters. It can have letters of any alphabet, figures, signs, quotes and spaces, and it is not checked against any outside standard. It is kept and given back exactly as it was sent. An empty one, one with only spaces and a longer one are a `400`; none is ever cut. Names can repeat.
- **Numbers** are JSON numbers without decimals, not texts. `zone` is 1, 2 or 3. `weight_g` is from 1, `cod_minor` from 0, both up to 9007199254740991. `value_minor` is from 0 to 100000000. `amount_minor` is from 1 to 100000000.
- **Times and months** come only in the forms above, and they have to exist in the calendar and on the clock. Anything else is a `400`, also in the address.
- **Dates and moments.** A call gives only these: `at` of each request and step, and the `month` of the report. `at` is the moment when it happened, and takes any time that exists, past or to come by the clock of the server, however far: nothing is ever compared with the server's clock, so the same calls give the same answers on any day. Which moments are refused for reasons of the business is in the order. `month` takes any month.
- **A word from a list,** such as a role, a kind or a status, is one of those written here. Any other is a `400`.
- **`code`** is a text of exactly six digits, which can begin with zeros. A code that has this form and is not the right one is a `409`.
- **What is not in the tables below,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our apps send with `POST /parcels` and with `POST /people/{id}/money`. It holds a text of 1 to 200 characters that the app makes up for each new request or movement. What tells that a call has already come is that text together with: the caller, for a parcel; the person in the address, for money. The rest of the call does not count for this. The same text from another shop, or for another person, is another call. What has to happen with a call that comes again is in the order; where it is answered with what the first one made, the status is `200` or `201`. A refused call is not remembered: sent again with the same text, it is looked at anew. Without the header, the call is a new one. On other calls the header means nothing.

## Status codes and errors

A call that works answers with the status of its row. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call |
| `404` | It does not exist, or it is not for this caller |
| `409` | It is well formed, but a rule of the business forbids it |

An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Person:** `{"id", "name", "role", "balance_minor", "cash_minor"}`

- `role`: `shop` or `rider`. `balance_minor` of a shop: its money with the business, below 0 when it owes. Of a rider: what they have earned and have not been paid. `cash_minor`: the cash a rider holds; `null` for a shop.

**Parcel:** `{"id", "shop_id", "rider_id", "zone", "weight_g", "cod_minor", "value_minor", "recipient", "address", "status", "code", "fee_minor", "attempts", "blocked", "requested_at", "closed_at"}`

- `status`: `requested`, `assigned` (given to a rider), `collected`, `delivered`, `returning` (on the way back), `returned` (handed back), `cancelled` or `lost`.
- `cod_minor`: the cash to collect. `value_minor`: the declared worth. `code`: six digits or `null`. `fee_minor`: what the shop was charged when requesting. `attempts`: a number. `blocked`: `true` or `false`. `requested_at`: the `at` of the request. `closed_at`: the `at` at which it was delivered, returned, cancelled or lost.

## Calls

| Call | Who | In | Status | Out |
| --- | --- | --- | --- | --- |
| `POST /people` | admin | `{"name", "role": "shop"}` or `{"name", "role": "rider"}` | `201` | The person and also `api_key`. Balance and cash start at 0 |
| `GET /people/{id}` | shop, rider, admin | | `200` | The person |
| `POST /people/{id}/money` | admin | `{"kind", "amount_minor"}`. `kind`: `topup` (a shop pays in), `payout` (a shop is paid), `handover` (a rider hands in cash), `wage` (a rider is paid). A kind that is not for that person is a `409` | `201` | The person |
| `POST /parcels` | shop | `{"zone", "weight_g", "cod_minor", "value_minor", "recipient", "address", "at"}` | `201` | The parcel |
| `GET /parcels?status=collected` | shop, rider, admin | `status` can be left out, for all of them | `200` | `{"parcels": [...]}` |
| `GET /parcels/{id}` | shop, rider, admin | | `200` | The parcel |
| `POST /parcels/{id}/assign` | admin | `{"rider_id", "at"}` | `200` | The parcel |
| `POST /parcels/{id}/collect` | rider | `{"at"}` | `200` | The parcel |
| `POST /parcels/{id}/deliver` | rider | `{"code", "at"}` | `200` | The parcel |
| `POST /parcels/{id}/fail` | rider | `{"at"}`, a failed attempt | `200` | The parcel |
| `POST /parcels/{id}/return` | rider | `{"at"}`, handed back to the shop | `200` | The parcel |
| `POST /parcels/{id}/cancel` | shop | `{"at"}` | `200` | The parcel |
| `POST /parcels/{id}/unblock` | admin | `{"at"}` | `200` | The parcel |
| `POST /parcels/{id}/lost` | admin | `{"at"}` | `200` | The parcel |
| `GET /reports/monthly?month=2031-05` | admin | `month` has to come | `200` | `{"month", "parcels", "delivered", "returned", "fees_minor", "cod_minor"}`: three numbers of parcels, what the shops paid for them, and the cash collected |

These calls stay exactly as they are here. If the screens need something more, add it beside.
