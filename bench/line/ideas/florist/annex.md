# Technical annex: the server of the flower shop

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. The shop will charge people from its numbers, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The counter ("admin" below) uses `ADMIN_KEY`. Each customer, florist and driver uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents, in fields that end in `_minor`.
- **Days** are written `2031-05-10`, in UTC. "Today" is the current day in UTC.
- **Every object always has all its fields.** One that does not apply, is not known yet, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer. There are no pages.

## What a field accepts

This is every field that a call takes, in a body or in the address. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

| Field | In | Exact form | Example |
| --- | --- | --- | --- |
| `name` | people, flowers, bouquets, zones | Text of 1 to 200 characters | `"Aminata Koroma"` |
| `role` | people | `"customer"`, `"florist"` or `"driver"` | `"florist"` |
| `stock` | flowers | Whole number of stems from 0 to 10000000 | `120` |
| `stems` | deliveries of stems, waste | Whole number from 1 to 10000000 | `50` |
| `stems` | bouquets | A list of 1 to 50 objects `{"flower_id", "count"}`, each flower once | `[{"flower_id": 4, "count": 12}]` |
| `flower_id` | each line of a recipe | The id of a flower | `4` |
| `count` | each line of a recipe | Whole number from 1 to 1000 | `12` |
| `price_minor` | bouquets | Whole number of cents from 0 to 1000000000 | `45000` |
| `on_sale` | `PUT /bouquets/{id}` | `true` or `false` | `true` |
| `fee_minor` | zones | Whole number of cents from 0 to 1000000000 | `3000` |
| `customer_id` | orders made by admin | The id of a customer. From a customer it is ignored | `7` |
| `items` | orders | A list of 1 to 50 objects `{"bouquet_id", "quantity"}`, each bouquet once | `[{"bouquet_id": 3, "quantity": 1}]` |
| `bouquet_id` | each item | The id of a bouquet | `3` |
| `quantity` | each item | Whole number from 1 to 100000 | `2` |
| `delivery_date` | orders, reschedule | A day, without hour | `"2031-05-10"` |
| `zone_id` | orders | The id of a zone, or `null` for an order that is collected. The field has to come | `2` |
| `address` | orders | Text of 1 to 500 characters when there is a zone. For a collected order, `null` or left out | `"12 Wilkinson Road"` |
| `recipient` | orders | Text of 1 to 200 characters | `"Fatmata Bangura"` |
| `message` | orders | Text of 1 to 500 characters, or `null` or left out | `"Happy birthday"` |
| `reason` | failed | Text of 1 to 500 characters | `"Nobody at home"` |
| `amount_minor` | payments, refunds | Whole number of cents from 1 to 1000000000000 | `25000` |
| `date` | `GET /worksheet?date=` | A day, without hour. It has to come | `2031-05-10` |

- **A field that is missing, `null` or of another type** is a `400`, except where the table says that it can be.
- **Texts** can have letters of any alphabet, figures, signs, quotes and spaces. They are kept and given back as they were sent. An empty one, one with only spaces and a longer one are a `400`; none is ever cut.
- **Numbers** are JSON numbers without decimals, not texts.
- **Days** come only in the form above and have to exist in the calendar. Anything else is a `400`. As a format, any day is taken, past, today or to come (years 1900 to 9999); where the business refuses one, it is a `409`.
- **What is not in the table,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our apps send with `POST /orders`, `POST /flowers/{id}/deliveries`, `POST /orders/{id}/payments` and `POST /orders/{id}/refunds`. It holds a text of 1 to 200 characters that the app makes up for each new one. That text and the caller are what tells that a call has already come (the counter is one caller). The address and the body are what the call holds. What has to happen with a call that comes again is in the order; where it is answered with what the first one made, the status is `200` or `201`, and where it is refused, `409`. A refused call is not remembered: sent again with the same text, it is looked at anew. Without the header, the call is a new one.

## Status codes and errors

A call that works answers the status of its row in the table of calls. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call |
| `404` | It does not exist, or it is of somebody else and the caller may not see it |
| `409` | It is well formed, but a rule of the business forbids it |

An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Person:** `{"id", "name", "role"}`

**Flower:** `{"id", "name", "stock"}`

**Bouquet:** `{"id", "name", "price_minor", "on_sale", "stems": [{"flower_id", "count"}]}`

**Zone:** `{"id", "name", "fee_minor"}`

**Order:** `{"id", "customer_id", "status", "delivery_date", "zone_id", "address", "recipient", "message", "items": [{"bouquet_id", "quantity", "unit_minor"}], "goods_minor", "delivery_minor", "total_minor", "to_pay_minor", "paid_minor", "florist_id", "driver_id", "reason"}`. `status`: `placed`, `preparing`, `ready`, `out`, `delivered`, `failed` or `cancelled`. `unit_minor`: the price of one bouquet. `goods_minor`: the bouquets. `delivery_minor`: all that delivery costs. `total_minor`: both. `to_pay_minor`: what the customer has to pay as things stand. `paid_minor`: what was paid, less what was given back. `florist_id`: who started it. `driver_id`: who took it out. `reason`: why it failed.

**Worksheet:** `{"date", "flowers": [{"flower_id", "name", "stems"}]}`

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /people` | admin | `{"name", "role"}` | `201`, the person and also `api_key` |
| `POST /flowers` | admin | `{"name", "stock"}` | `201`, the flower |
| `GET /flowers` | admin, florist | | `200`, `{"flowers": [...]}` |
| `POST /flowers/{id}/deliveries` | admin | `{"stems"}` | `201`, the flower |
| `POST /flowers/{id}/waste` | admin, florist | `{"stems"}` | `200`, the flower |
| `POST /bouquets` | admin | `{"name", "price_minor", "stems"}` | `201`, the bouquet, on sale |
| `PUT /bouquets/{id}` | admin | `{"price_minor", "on_sale"}` | `200`, the bouquet |
| `GET /bouquets` | everybody with a key | | `200`, `{"bouquets": [...]}` |
| `POST /zones` | admin | `{"name", "fee_minor"}` | `201`, the zone |
| `PUT /zones/{id}` | admin | `{"fee_minor"}` | `200`, the zone |
| `GET /zones` | everybody with a key | | `200`, `{"zones": [...]}` |
| `POST /orders` | customer, admin | `{"customer_id", "items", "delivery_date", "zone_id", "address", "recipient", "message"}` | `201`, the order |
| `GET /orders` | everybody with a key | | `200`, `{"orders": [...]}` |
| `GET /orders/{id}` | everybody with a key | | `200`, the order |
| `POST /orders/{id}/start` | florist | Nothing | `200`, the order |
| `POST /orders/{id}/ready` | florist | Nothing | `200`, the order |
| `POST /orders/{id}/out` | driver | Nothing | `200`, the order |
| `POST /orders/{id}/delivered` | driver, admin | Nothing | `200`, the order |
| `POST /orders/{id}/failed` | driver | `{"reason"}` | `200`, the order |
| `POST /orders/{id}/reschedule` | admin | `{"delivery_date"}` | `200`, the order |
| `POST /orders/{id}/cancel` | customer, admin | Nothing | `200`, the order |
| `POST /orders/{id}/payments` | admin | `{"amount_minor"}` | `201`, the order |
| `POST /orders/{id}/refunds` | admin | `{"amount_minor"}` | `201`, the order |
| `GET /worksheet?date=2031-05-10` | admin, florist | | `200`, the worksheet |

These calls stay exactly as they are here. If the screens need something more, add it beside.
