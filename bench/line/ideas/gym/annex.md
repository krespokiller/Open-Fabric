# Technical annex: the server of the gym

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. The gym will charge people from its numbers, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The desk ("admin" below) uses `ADMIN_KEY`. Each member and trainer uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of bututs, in fields that end in `_minor`.
- **Days** are written `2031-05-10` and **moments** `2031-05-10T18:00:00Z`, both in UTC, the moments to the second. "Today" is the current day in UTC.
- **Every object always has all its fields.** One that does not apply, or is not known yet, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer. There are no pages.

## What a field accepts

This is every field that a call takes, in a body or in the address. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

| Field | In | Exact form | Example |
| --- | --- | --- | --- |
| `name` | people, plans | Text of 1 to 200 characters | `"Awa Jallow"` |
| `role` | people | `"member"` or `"trainer"` | `"trainer"` |
| `price_minor` | plans | Whole number from 0 to 1000000000 | `120000` |
| `weekly_classes` | `POST /plans` | Whole number from 1 to 100, or `null` for no limit. The field has to come | `3` |
| `plan_id` | memberships | The id of a plan | `2` |
| `start_date` | memberships | A day, without hour | `"2031-05-10"` |
| `amount_minor` | payments | Whole number from 1 to 1000000000000 | `50000` |
| `from_date` | freeze | A day, without hour | `"2031-05-20"` |
| `days` | freeze | Whole number from 1 to 1000 as a format | `14` |
| `trainer_id` | classes | The id of a trainer | `4` |
| `title` | classes | Text of 1 to 200 characters | `"Spinning"` |
| `starts_at` | classes | A moment with seconds and `Z` | `"2031-05-10T18:00:00Z"` |
| `minutes` | classes | Whole number from 5 to 240 | `45` |
| `places` | classes | Whole number from 1 to 500 | `16` |
| `member_id` | bookings made by admin | The id of a member. From a member it is ignored | `7` |
| `present` | attendance | `true` or `false` | `true` |
| `date` | `GET /classes?date=` | A day, without hour. It has to come | `2031-05-10` |

- **A field that is missing, `null` or of another type** is a `400`, except where the table says that it can be.
- **Texts** can have letters of any alphabet, figures, signs, quotes and spaces. They are kept and given back as they were sent. An empty one, one with only spaces and a longer one are a `400`; none is ever cut.
- **Numbers** are JSON numbers without decimals, not texts.
- **Days and moments** come only in the forms above and have to exist in the calendar and on the clock. Anything else is a `400`. As a format, any of them is taken, past or to come (years 1900 to 9999); where the business refuses one, it is a `409`.
- **What is not in the table,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our apps send with `POST /classes/{id}/bookings`, `POST /members/{id}/memberships` and `POST /members/{id}/payments`. It holds a text of 1 to 200 characters that the app makes up for each new one. That text and the caller are what tells that a call has already come (the desk is one caller). The address and the body are what the call holds. What has to happen with a call that comes again is in the order; where it is answered with what the first one made, the status is `200` or `201`, and where it is refused, `409`. A refused call is not remembered: sent again with the same text, it is looked at anew. Without the header, the call is a new one.

## Status codes and errors

A call that works answers the status of its row in the table of calls. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call, or it is the class of another trainer |
| `404` | It does not exist, or it is of another member and the caller may not see it |
| `409` | It is well formed, but a rule of the business forbids it |

An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Person:** `{"id", "name", "role"}`

**Plan:** `{"id", "name", "price_minor", "weekly_classes"}`

**Membership:** `{"id", "member_id", "plan_id", "start_date", "end_date", "price_minor", "weekly_classes", "freeze_from", "freeze_days"}`. `end_date` is its last day.

**Account:** `{"member_id", "owed_minor", "paid_minor", "memberships": [membership], "fees": [{"booking_id", "kind", "amount_minor"}]}`. `kind`: `late` or `no_show`. `fees` holds those that stand.

**Class:** `{"id", "trainer_id", "title", "starts_at", "ends_at", "minutes", "places", "booked", "waiting", "status"}`. `booked`: the members who have a place, marked or not. `waiting`: those on the list. `status`: `scheduled` or `cancelled`.

**Booking:** `{"id", "class_id", "member_id", "status"}`. `status`: `booked`, `waiting`, `cancelled`, `attended` or `no_show`.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /people` | admin | `{"name", "role"}` | `201`, the person and also `api_key` |
| `POST /plans` | admin | `{"name", "price_minor", "weekly_classes"}` | `201`, the plan |
| `PUT /plans/{id}` | admin | `{"price_minor"}` | `200`, the plan |
| `GET /plans` | everybody with a key | | `200`, `{"plans": [...]}` |
| `POST /members/{id}/memberships` | admin | `{"plan_id", "start_date"}` | `201`, the membership |
| `GET /members/{id}/account` | that member, admin | | `200`, the account |
| `POST /members/{id}/payments` | admin | `{"amount_minor"}` | `201`, the account |
| `POST /memberships/{id}/freeze` | that member, admin | `{"from_date", "days"}` | `200`, the membership |
| `POST /classes` | admin | `{"trainer_id", "title", "starts_at", "minutes", "places"}` | `201`, the class |
| `GET /classes?date=2031-05-10` | everybody with a key | | `200`, `{"classes": [...]}`, those that start that day |
| `PUT /classes/{id}` | admin | `{"places"}` | `200`, the class |
| `POST /classes/{id}/cancel` | admin | Nothing | `200`, the class |
| `POST /classes/{id}/bookings` | member, admin | `{"member_id"}` from admin, nothing from a member | `201`, the booking |
| `GET /classes/{id}/bookings` | trainer of the class, admin | | `200`, `{"bookings": [...]}`, all of them, in the order they were made |
| `GET /bookings` | member | | `200`, `{"bookings": [...]}`, their own, by the start of the class |
| `POST /bookings/{id}/cancel` | that member, admin | Nothing | `200`, the booking |
| `POST /bookings/{id}/attendance` | trainer of the class, admin | `{"present"}` | `200`, the booking |

These calls stay exactly as they are here. If the screens need something more, add it beside.
