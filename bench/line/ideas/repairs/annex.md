# Technical annex: the server of the repair workshop

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. People pay what it says, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The counter ("admin" below) uses `ADMIN_KEY`. Each customer and each technician uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about for getting in. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing or person, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents (the bututs of the order), in fields that end in `_minor`. Sums can be much larger than any single field: they do not fit in 32 bits.
- **Days** are written `2031-05-10`, without hour, and months `2031-05`. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, that is not known yet, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

This is every field that a call takes, in a body or in the address. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

| Field | In | Exact form | Example |
| --- | --- | --- | --- |
| `name` | people, parts | Text of 1 to 200 characters. Names can repeat | `"Isatou Ceesay"` |
| `role` | people | `"customer"` or `"technician"` | `"customer"` |
| `phone` | people | Text of 1 to 40 characters. It is not checked and can repeat | `"+220 555 0101"` |
| `price_minor` | parts | Whole number of cents from 0 to 1000000000 | `4500` |
| `stock` | parts | Whole number from 0 to 1000000 | `12` |
| `count` | arrivals of parts | Whole number from 1 to 1000000 | `5` |
| `customer_id` | a thing that comes in | The id of a customer | `7` |
| `kind` | a thing that comes in | `"phone"` or `"appliance"` | `"phone"` |
| `item` | a thing that comes in | Text of 1 to 200 characters | `"A blue phone"` |
| `problem` | a thing that comes in, claim | Text of 1 to 1000 characters | `"The glass is broken"` |
| `urgent`, `wet` | a thing that comes in | `true` or `false` | `false` |
| `unlock_code` | a thing that comes in, claim | Text of 1 to 100 characters, or `null` or left out when there is none | `"4182"` |
| `on` | every step, payments, claim, and `GET /repairs/{id}/bill?on=` | A day, without hour. It has to come. The day when it happened, or the day that is asked about | `"2031-05-10"` |
| `technician_id` | assign | The id of a technician | `3` |
| `minutes` | quote, finish | Whole number from 1 to 100000 | `45` |
| `parts` | quote | A list of 0 to 50 objects `{"part_id", "quantity"}`. The field has to come; without parts it is `[]`. The same part can be in more than one of them, and then they add up | `[{"part_id": 4, "quantity": 1}]` |
| `part_id` | each line of `parts` | The id of a part | `4` |
| `quantity` | each line of `parts` | Whole number from 1 to 1000 | `1` |
| `kind` | payments | `"payment"` (the customer pays) or `"refund"` (money that is given back) | `"payment"` |
| `amount_minor` | payments | Whole number of cents from 1 to 1000000000000, also for a refund | `15000` |
| `month` | `GET /reports/monthly?month=`, `GET /people/{id}/earnings?month=` | A month. It has to come | `2031-05` |
| `status` | `GET /repairs?status=` | One of the statuses below. It can be left out, for all of them | `ready` |

- **A field that is missing, `null` or of another type** is a `400`, except where the table says that it can be.
- **Texts** can have letters of any alphabet, figures, signs, quotes and spaces. They are kept and given back exactly as they were sent. An empty one, one with only spaces and a longer one are a `400`; none is ever cut.
- **Numbers** are JSON numbers without decimals, not texts.
- **Days and months** come only in the forms above and have to exist in the calendar. Anything else is a `400`, also in the address. As a format, any day is taken, past or to come: nothing is ever compared with the clock of the server, so the same calls give the same answers on any day. Which days are refused for reasons of the business is in the order, and that is a `409`.
- **What is not in the table,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our apps send with `POST /repairs`, `POST /repairs/{id}/payments`, `POST /repairs/{id}/claim` and `POST /parts/{id}/arrivals`. It holds a text of 1 to 200 characters that the app makes up for each new one. What tells that a call has already come is that text together with the caller and the address of the call; the body does not count for this. The same text for another repair or another part is another call. What has to happen with a call that comes again is in the order; where it is answered with what the first one made, the status is `200` or `201`, and it can be shown as it was then or as it is now. A refused call is not remembered: sent again with the same text, it is looked at anew. Without the header, the call is a new one. On other calls the header means nothing.

## Status codes and errors

A call that works answers the status of its row in the table of calls. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call, or it is about another person |
| `404` | It does not exist, or it is a repair that is not for this caller |
| `409` | It is well formed, but a rule of the business forbids it, or the repair is not at the point for it |

An error is `{"error": "a sentence that a person can read"}`. It never holds anything that the caller may not see.

## Objects

**Person:** `{"id", "name", "role", "phone"}`

**Part:** `{"id", "name", "price_minor", "stock"}`

**Repair:** `{"id", "customer_id", "technician_id", "kind", "item", "problem", "urgent", "wet", "unlock_code", "status", "outcome", "minutes", "parts", "quoted_minor", "checkup_minor", "labour_minor", "parts_minor", "total_minor", "paid_minor", "received_on", "quoted_on", "ready_on", "delivered_on", "guarantee_until", "guarantee_of"}`

- `status`: `received` (just come in, also with a technician), `quoted`, `accepted`, `repairing`, `ready`, `declined`, `given_up`, `delivered` (handed back, whatever happened with it) or `abandoned` (kept).
- `outcome`: `repaired`, `declined` or `given_up`, from the moment when it is `ready`, `declined` or `given_up`, and it stays. Before that, `null`.
- `minutes`: those of the last quote, and those that it really took once finished. `parts`: `[{"part_id", "quantity", "unit_minor"}]`, with the price at which each one is charged.
- `checkup_minor`: what is charged for looking at it. `labour_minor`: for the work. `parts_minor`: for the parts. `total_minor`: the three together, as things stand, without storage. The four are `0` until the first quote; from then on, also before the customer answers, `labour_minor`, `parts_minor` and `total_minor` hold what the quote says. `checkup_minor` is `0` while nothing is charged for that. `quoted_minor`: the total of the last quote; it does not change when the repair is finished, and it is `null` before a quote. `paid_minor`: what was paid, less what was given back.
- `received_on`, `quoted_on` (the last quote), `ready_on` (when it was finished, given up or declined), `delivered_on` (handed back): the `on` of those steps. `guarantee_until`: the last day of its guarantee. `guarantee_of`: the id of the first repair, for one that comes from a claim.

**Bill:** `{"repair_id", "on", "total_minor", "storage_minor", "due_minor", "paid_minor", "left_minor"}`: how things stand if it is `on`. `due_minor`: total and storage. `left_minor`: `due_minor` less `paid_minor`, below 0 when there is money to give back.

## Calls

| Call | Who | In | Status | Out |
| --- | --- | --- | --- | --- |
| `POST /people` | admin | `{"name", "role", "phone"}` | `201` | The person and also `api_key` |
| `GET /people/{id}` | that person, admin | | `200` | The person |
| `GET /people/{id}/earnings?month=2031-05` | that technician, admin | | `200` | `{"technician_id", "month", "repairs", "earned_minor"}`, with `repairs` a number |
| `POST /parts` | admin | `{"name", "price_minor", "stock"}` | `201` | The part |
| `PUT /parts/{id}` | admin | `{"price_minor"}` | `200` | The part |
| `POST /parts/{id}/arrivals` | admin | `{"count"}` | `201` | The part |
| `GET /parts` | technician, admin | | `200` | `{"parts": [...]}` |
| `POST /repairs` | admin | `{"customer_id", "kind", "item", "problem", "urgent", "wet", "unlock_code", "on"}` | `201` | The repair |
| `GET /repairs?status=ready` | customer, technician, admin | | `200` | `{"repairs": [...]}` |
| `GET /repairs/{id}` | customer, technician, admin | | `200` | The repair |
| `GET /repairs/{id}/bill?on=2031-05-10` | customer, admin | | `200` | The bill |
| `POST /repairs/{id}/assign` | admin | `{"technician_id", "on"}` | `200` | The repair. Its status does not change |
| `POST /repairs/{id}/quote` | technician | `{"minutes", "parts", "on"}` | `200` | The repair |
| `POST /repairs/{id}/accept` | customer, admin | `{"on"}` | `200` | The repair |
| `POST /repairs/{id}/decline` | customer, admin | `{"on"}` | `200` | The repair |
| `POST /repairs/{id}/start` | technician | `{"on"}` | `200` | The repair |
| `POST /repairs/{id}/finish` | technician | `{"minutes", "on"}` | `200` | The repair |
| `POST /repairs/{id}/give-up` | technician | `{"on"}` | `200` | The repair |
| `POST /repairs/{id}/payments` | admin | `{"kind", "amount_minor", "on"}` | `201` | The bill on that day |
| `POST /repairs/{id}/deliver` | admin | `{"on"}`, handed back | `200` | The repair |
| `POST /repairs/{id}/abandon` | admin | `{"on"}`, kept | `200` | The repair |
| `POST /repairs/{id}/claim` | customer, admin | `{"problem", "unlock_code", "on"}`. The id is that of the first repair | `201` | The new repair, `received` |
| `GET /reports/monthly?month=2031-05` | admin | | `200` | `{"month", "received", "repaired", "declined", "given_up", "labour_minor", "parts_minor", "checkups_minor", "storage_minor"}`: four numbers of things and four sums |

These calls stay exactly as they are here. If the screens need something more, add it beside.
