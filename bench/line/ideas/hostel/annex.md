# Technical annex: the server of the hostel

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. People are let in and charged by what it says, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each receptionist ("reception" below), cleaner and guest uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of pesewas, in fields that end in `_minor`.
- **Days** are written `2031-05-10`, **times** `2031-05-10T18:20:00Z`, with seconds and without fractions, and **months** `2031-05`, always in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, is not known yet, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

This is every field that a call takes, in a body or in the address. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

| Field | In | Exact form | Example |
| --- | --- | --- | --- |
| `name` | people, rooms | Text of 1 to 200 characters. Names can repeat | `"Efua Mensah"` |
| `role` | people | `"guest"`, `"reception"` or `"cleaner"` | `"guest"` |
| `born_on` | people | A day, without hour. It has to come for a guest. For the others it is left out or ignored | `"2004-11-02"` |
| `woman` | people | `true` or `false`. It has to come for a guest. For the others it is left out or ignored | `true` |
| `kind` | rooms | `"dorm"` or `"private"` | `"dorm"` |
| `women_only` | rooms | `true` or `false` | `false` |
| `beds` | rooms | Whole number from 1 to 100 | `8` |
| `price_minor` | rooms | Whole number of pesewas from 1 to 1000000000: the price of a plain night | `12000` |
| `guest_id` | bookings made by reception or admin | The id of a guest. From a guest it is ignored | `7` |
| `room_id` | bookings | The id of a room | `3` |
| `people` | bookings | Whole number from 1 to 1000 | `2` |
| `arrival`, `departure` | bookings, `GET /availability` | A day each, without hour. A departure that is not after the arrival is a `400` | `"2031-05-10"` |
| `amount_minor` | payments | Whole number of pesewas from 1 to 1000000000000 | `25000` |
| `kind` | extras | `"towel"`, `"breakfast"` or `"laundry"` | `"towel"` |
| `count` | extras | Whole number from 1 to 100 | `2` |
| `at` | every call that has it below | A time: the moment when it happened | `"2031-05-10T18:20:00Z"` |
| `status` | `GET /bookings?status=` | One of the statuses of a booking, or left out for all of them | `confirmed` |
| `month` | `GET /reports/monthly?month=` | A month. It has to come | `2031-05` |

- **A field that is missing, `null` or of another type** is a `400`, except where the table says that it can be.
- **Texts** can have letters of any alphabet, figures, signs, quotes and spaces. They are kept and given back as they were sent. An empty one, one with only spaces and a longer one are a `400`; none is ever cut.
- **Numbers** are JSON numbers without decimals, not texts.
- **A word from a list** that is not one of those written here is a `400`.
- **Days, times and months** come only in the forms above and have to exist in the calendar and on the clock. Anything else is a `400`, also in the address. As a format, any day, time and month is taken, past or to come, however far (years 1900 to 9999); where the business refuses one, it is a `409`.
- **The clock of the server is never looked at.** What counts as now in a call is its `at`, and nothing is compared with the server's clock, so the same calls give the same answers on any day.
- **What is not in the table,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our apps send with `POST /bookings`, `POST /bookings/{id}/payments` and `POST /bookings/{id}/extras`. It holds a text of 1 to 200 characters that the app makes up for each new one. What tells that a call has already come is that text together with: the caller, for a booking; the booking in the address, for a payment, and the same for an extra. The rest of the call does not count for this. The same text from another caller, or for another booking, is another call. What has to happen with a call that comes again is in the order; where it is answered with what the first one made, the status is `200` or `201`. A refused call is not remembered: sent again with the same text, it is looked at anew. Without the header, the call is a new one. On other calls the header means nothing.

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

**Person:** `{"id", "name", "role", "born_on", "woman", "no_shows"}`. The last three are `null` for those who are not guests. `no_shows`: how many times they did not come.

**Room:** `{"id", "name", "kind", "women_only", "beds", "price_minor"}`.

**Bed:** `{"number", "status", "booking_id"}`. `number`: from 1 to the beds of the room. `status`: `free` (clean, and nobody has it), `taken` (somebody who has checked in has it) or `dirty`. `booking_id`: whose it is while it is `taken`, and `null` otherwise. A booking that has not checked in takes no bed here.

**Booking:** `{"id", "guest_id", "room_id", "people", "arrival", "departure", "status", "stay_minor", "tax_minor", "extras_minor", "total_minor", "deposit_minor", "paid_minor", "refunded_minor", "beds", "booked_at", "closed_at"}`. `status`: `pending`, `confirmed`, `in_house`, `checked_out`, `cancelled` or `no_show`. It is what the last call left: time alone does not change what is shown. `stay_minor`: all the nights for all the people. `tax_minor`: the tax of the city. `extras_minor`: the extras. `total_minor`: the three together. `deposit_minor`: the deposit. `paid_minor`: all that was paid; it does not go down when money is given back. `refunded_minor`: what was given back. None of the amounts goes down when the booking ends, in whatever way. `beds`: a list with the numbers of their beds since they checked in, `null` before. `booked_at`: the `at` of the booking. `closed_at`: the `at` with which it was checked out, cancelled or marked as a no-show.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /people` | admin, reception | `{"name", "role", "born_on", "woman"}` | `201`, the person and also `api_key` |
| `GET /people/{id}` | that person, reception, admin | | `200`, the person |
| `POST /rooms` | admin | `{"name", "kind", "women_only", "beds", "price_minor"}` | `201`, the room, with all its beds `free` |
| `PUT /rooms/{id}` | admin | `{"price_minor"}` | `200`, the room |
| `GET /rooms` | everybody with a key | | `200`, `{"rooms": [...]}` |
| `GET /availability?arrival=2031-05-10&departure=2031-05-12&at=2031-05-01T10:00:00Z` | everybody with a key | The three have to come | `200`, `{"rooms": [{"room_id", "free"}]}`, all the rooms. `free`: how many people still fit for the whole stay, `0` when nobody does |
| `GET /rooms/{id}/beds` | reception, cleaner, admin | | `200`, `{"beds": [...]}`, all the beds of the room |
| `POST /rooms/{id}/clean` | cleaner, reception, admin | `{"at"}` | `200`, `{"beds": [...]}`, all the beds of the room |
| `POST /bookings` | guest, reception, admin | `{"guest_id", "room_id", "people", "arrival", "departure", "at"}` | `201`, the booking |
| `GET /bookings?status=confirmed` | guest, reception, admin | | `200`, `{"bookings": [...]}` |
| `GET /bookings/{id}` | guest, reception, admin | | `200`, the booking |
| `POST /bookings/{id}/payments` | reception, admin | `{"amount_minor", "at"}` | `201`, the booking |
| `POST /bookings/{id}/check-in` | reception, admin | `{"at"}` | `200`, the booking |
| `POST /bookings/{id}/extras` | reception, admin | `{"kind", "count", "at"}` | `201`, the booking |
| `POST /bookings/{id}/check-out` | reception, admin | `{"at"}` | `200`, the booking |
| `POST /bookings/{id}/cancel` | guest, reception, admin | `{"at"}` | `200`, the booking |
| `POST /bookings/{id}/no-show` | reception, admin | `{"at"}` | `200`, the booking |
| `GET /reports/monthly?month=2031-05` | admin | | `200`, `{"month", "arrivals", "person_nights", "tax_minor"}`: a number of bookings, a number of nights counting each person, and the tax |

These calls stay exactly as they are here. If the screens need something more, add it beside.
