# Technical annex: the server of the shared office

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. People are charged by what it says, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The front desk ("admin" below) uses `ADMIN_KEY`. Each member uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about for getting in. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents (the pesewas of the order), in fields that end in `_minor`. Sums can be much larger than any single field: they do not fit in 32 bits.
- **Times** are written `2031-05-10T09:30:00Z`, with seconds and without fractions, days `2031-05-10` and months `2031-05`, always in UTC. Answers use exactly the same forms.
- **Today and now** are those of the clock of the server, in UTC.
- **Every object always has all its fields.** One that does not apply, that is not known yet, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are, with the cancelled ones too, except where it says otherwise. There are no pages.

## What a field accepts

This is every field that a call takes, in a body or in the address. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

| Field | In | Exact form | Example |
| --- | --- | --- | --- |
| `name` | members, desks, rooms, visits | Text of 1 to 200 characters. Names can repeat | `"Kojo Asante"` |
| `email` | members, visits | Text of 3 to 200 characters: something, one `@` and something, without spaces. Nothing else is checked. It is given back as it was sent, and emails can repeat | `"kojo@example.org"` |
| `plan` | members, change of plan | `"day"`, `"flex"` or `"resident"` | `"flex"` |
| `desk_id` | members, change of plan | With `resident`, the id of a desk, and it has to come. With another plan, `null` or left out; a desk there is a `400` | `12` |
| `start` | members | A day, without hour. Any day, past or to come | `"2031-05-10"` |
| `month` | change of plan, leave, payments, `?month=` | A month. It has to come | `"2031-05"` |
| `amount_minor` | payments | Whole number of cents from 1 to 1000000000000 | `60000` |
| `seats` | rooms | Whole number from 1 to 10000 | `6` |
| `hour_minor` | rooms | Whole number of cents from 0 to 1000000000 | `4000` |
| `desk_id` | bookings of desks | The id of a desk | `12` |
| `date` | bookings of desks, visits, `GET /rooms/{id}/calendar?date=` | A day, without hour. It has to come | `"2031-05-10"` |
| `date` | `GET /desks?date=` | A day, without hour. It can be left out | `2031-05-10` |
| `room_id` | bookings of rooms | The id of a room | `3` |
| `title` | bookings of rooms | Text of 1 to 200 characters: what it is for | `"Plans for the year"` |
| `people` | bookings of rooms | Whole number from 1 to 10000 | `4` |
| `start`, `end` | bookings of rooms | A time, with hour, minutes and seconds | `"2031-05-10T09:30:00Z"` |
| `code` | arrive | Text of exactly six digits, which can begin with zeros. One with this form that is not the right one is a `409` | `"048213"` |

- **A field that is missing, `null` or of another type** is a `400`, except where the table says that it can be.
- **Texts** can have letters of any alphabet, figures, signs, quotes and spaces. They are kept and given back exactly as they were sent. An empty one, one with only spaces and a longer one are a `400`; none is ever cut.
- **Numbers** are JSON numbers without decimals, not texts.
- **Times, days and months** come only in the forms above and have to exist in the calendar and on the clock. Anything else is a `400`, also in the address. As a format, any is taken, past or to come (years 1900 to 9999), and any minute; where the business refuses one, it is a `409`. An `end` that is not after `start` is refused too, with `400` or `409`.
- **What is not in the table,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our apps send with `POST /desk-bookings`, `POST /room-bookings`, `POST /visits` and `POST /members/{id}/payments`. It holds a text of 1 to 200 characters that the app makes up for each new one. What tells that a call has already come is that text together with the caller and the address of the call; the body does not count for this. The same text from another member, or for the payments of another member, is another call. What has to happen with a call that comes again is in the order; where it is answered with what the first one made, the status is `200` or `201`, and it can be shown as it was then or as it is now. A refused call is not remembered: sent again with the same text, it is looked at anew. Without the header, the call is a new one. On other calls the header means nothing.

## Status codes and errors

A call that works answers the status of its row in the table of calls. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call, or it is about another member |
| `404` | It does not exist, or it is a booking or a visit that is not for this caller |
| `409` | It is well formed, but a rule of the business forbids it, or it is not at the point for it |

An error is `{"error": "a sentence that a person can read"}`. It never holds anything that the caller may not see.

## Objects

**Member:** `{"id", "name", "email", "plan", "desk_id", "start", "last_month", "next_plan", "suspended"}`. `plan` and `desk_id`: those of today; before `start`, those with which they begin. `last_month`: the month after which they are no longer a member, or `null`. `next_plan`: `{"plan", "desk_id", "month"}`, the change that is waiting and the month in which it begins, or `null`. `suspended`: `true` or `false`.

**Desk:** `{"id", "name", "taken"}`. `taken`: `true` or `false` for the day that is asked about, whatever takes it, a booking or a resident; `null` when no day is asked about.

**Room:** `{"id", "name", "seats", "hour_minor"}`

**Booking of a desk:** `{"id", "member_id", "desk_id", "date", "status", "included", "price_minor", "charged_minor"}`. `status`: `booked` or `cancelled`. `included`: `true` when it is one of the days that the plan includes.

**Booking of a room:** `{"id", "member_id", "room_id", "title", "people", "start", "end", "status", "included_minutes", "price_minor", "charged_minor"}`. `status`: `booked` or `cancelled`. `included_minutes`: how many of its minutes are of those that the plan includes.

**Visit:** `{"id", "member_id", "name", "email", "date", "code", "status", "price_minor", "charged_minor"}`. `code`: six digits. `status`: `expected`, `arrived` or `cancelled`.

In the three, `price_minor` is what it costs when it is booked, and it never changes, nor do `included` and `included_minutes`. `charged_minor` is what is charged for it as things stand: equal to `price_minor`, or what the order says once it is cancelled.

**Bill:** `{"member_id", "month", "membership_minor", "desks_minor", "rooms_minor", "visits_minor", "total_minor", "paid_minor", "left_minor"}`. `membership_minor`: the monthly fee. The next three: the sum of `charged_minor` of that month. `left_minor`: `total_minor` less `paid_minor`. For a month in which they are not a member everything is `0`.

## Calls

| Call | Who | In | Status | Out |
| --- | --- | --- | --- | --- |
| `POST /members` | admin | `{"name", "email", "plan", "desk_id", "start"}` | `201` | The member and also `api_key` |
| `GET /members/{id}` | that member, admin | | `200` | The member |
| `POST /members/{id}/plan` | admin | `{"plan", "desk_id", "month"}`, the month in which it begins | `200` | The member |
| `POST /members/{id}/leave` | that member, admin | `{"month"}`, the last one | `200` | The member |
| `POST /members/{id}/suspend` | admin | | `200` | The member |
| `POST /members/{id}/resume` | admin | | `200` | The member |
| `GET /members/{id}/bill?month=2031-05` | that member, admin | | `200` | The bill |
| `POST /members/{id}/payments` | admin | `{"month", "amount_minor"}` | `201` | The bill of that month |
| `POST /desks` | admin | `{"name"}` | `201` | The desk |
| `GET /desks?date=2031-05-10` | member, admin | | `200` | `{"desks": [...]}` |
| `POST /rooms` | admin | `{"name", "seats", "hour_minor"}` | `201` | The room |
| `PUT /rooms/{id}` | admin | `{"hour_minor"}` | `200` | The room |
| `GET /rooms` | member, admin | | `200` | `{"rooms": [...]}` |
| `GET /rooms/{id}/calendar?date=2031-05-10` | member, admin | | `200` | `{"room_id", "date", "bookings": [{"start", "end", "member_id", "title"}]}`, by time, without the cancelled ones |
| `POST /desk-bookings` | member | `{"desk_id", "date"}` | `201` | The booking |
| `GET /desk-bookings` | member, admin | | `200` | `{"bookings": [...]}` |
| `GET /desk-bookings/{id}` | member, admin | | `200` | The booking |
| `POST /desk-bookings/{id}/cancel` | member | | `200` | The booking |
| `POST /room-bookings` | member | `{"room_id", "title", "people", "start", "end"}` | `201` | The booking |
| `GET /room-bookings` | member, admin | | `200` | `{"bookings": [...]}` |
| `GET /room-bookings/{id}` | member, admin | | `200` | The booking |
| `POST /room-bookings/{id}/cancel` | member | | `200` | The booking |
| `POST /visits` | member | `{"name", "email", "date"}` | `201` | The visit |
| `GET /visits` | member, admin | | `200` | `{"visits": [...]}` |
| `GET /visits/{id}` | member, admin | | `200` | The visit |
| `POST /visits/{id}/cancel` | member | | `200` | The visit |
| `POST /visits/{id}/arrive` | admin | `{"code"}`, what the visitor says | `200` | The visit |
| `GET /reports/monthly?month=2031-05` | admin | | `200` | `{"month", "members", "membership_minor", "desks_minor", "rooms_minor", "visits_minor", "total_minor", "paid_minor"}`: a number of members and the sums of their bills |

These calls stay exactly as they are here. If the screens need something more, add it beside.
