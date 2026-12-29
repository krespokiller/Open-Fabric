# Technical annex: the server of the food for events

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. The business will charge people from its numbers, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each customer, cook and waiter uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents, in fields that end in `_minor`.
- **Days** are written `2031-05-10`, **hours** `18:30` and **months** `2031-05`. "Today" is the current day in UTC, by the clock of the server. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

This is every field that a call takes, in a body or in the address. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

| Field | In | Exact form | Example |
| --- | --- | --- | --- |
| `name` | people, menus | Text of 1 to 200 characters. Names can repeat | `"Esi Botwe"` |
| `role` | people | `"customer"`, `"cook"` or `"waiter"` | `"cook"` |
| `price_minor` | menus | Whole number of cents from 0 to 10000000, for one guest | `4500` |
| `on_offer` | `PUT /menus/{id}` | `true` or `false` | `true` |
| `customer_id` | events asked for by admin | The id of a customer. From a customer it is ignored | `7` |
| `menu_id` | events | The id of a menu | `3` |
| `event_date` | events | A day, without hour | `"2031-05-10"` |
| `starts_at` | events | An hour of the day, `HH:MM`, always with two digits and two digits, from `00:00` to `23:59`, without seconds | `"13:30"` |
| `place` | events | Text of 1 to 200 characters | `"Community hall, Abura"` |
| `distance_km` | events | Whole number of kilometres from 0 to 1000 | `12` |
| `guests` | events, `/guests` | Whole number from 1 to 10000: everybody, children counted | `80` |
| `children` | events, `/guests` | Whole number from 0 to 10000. More children than guests is a `400` | `15` |
| `amount_minor` | payments, refunds, wages | Whole number of cents from 1 to 1000000000000 | `25000` |
| `person_id` | `/staff` | The id of a cook or a waiter | `9` |
| `date` | `GET /kitchen?date=` | A day, without hour. It has to come | `2031-05-10` |
| `month` | `GET /reports/monthly?month=` | A month. It has to come | `2031-05` |

- **A field that is missing, `null` or of another type** is a `400`. An id that is missing or `null` can be a `400` or a `404`.
- **Texts** can have letters of any alphabet, figures, signs, quotes and spaces. They are kept and given back exactly as they were sent. An empty one, one with only spaces and a longer one are a `400`; none is ever cut.
- **Numbers** are JSON numbers without decimals, not texts. Totals can be larger than what fits in 32 bits.
- **Days, hours and months** come only in the forms above, and they have to exist in the calendar and on the clock. Anything else is a `400`, also in the address. As a format any day is taken, past, today or to come (years 1900 to 9999); where the business refuses one, it is a `409`.
- **What is not in the table,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our apps send with `POST /events`, `POST /events/{id}/payments`, `POST /events/{id}/refunds` and `POST /people/{id}/wages`. It holds a text of 1 to 200 characters that the app makes up for each new one. What tells that a call has already come is that text together with: the caller, for `POST /events` (the office is one caller); the address, for the other three. The rest of the call does not count for this. The same text from another customer, or in another address, is another call. What has to happen with a call that comes again is in the order; where it is answered with what the first one made, the status is `200` or `201`, and the object can come as it was then or as it is now. A refused call is not remembered: sent again with the same text, it is looked at anew. Without the header, the call is a new one. On other calls the header means nothing.

## Status codes and errors

A call that works answers with the status of its row in the table of calls. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call, or it is about another person's details |
| `404` | It does not exist, or it is an event that this caller may not see |
| `409` | It is well formed, but a rule of the business forbids it, or the event is not in a status for it |

An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Person:** `{"id", "name", "role", "owed_minor"}`. `owed_minor`: what a cook or a waiter has earned and has not been paid; `null` for a customer.

**Menu:** `{"id", "name", "price_minor", "on_offer"}`

**Event:** `{"id", "customer_id", "status", "event_date", "starts_at", "place", "distance_km", "menu_id", "guests", "children", "food_minor", "travel_minor", "total_minor", "deposit_minor", "to_pay_minor", "paid_minor", "staff"}`

- `status`: `quoted` (asked for, not confirmed), `confirmed`, `served` or `cancelled`.
- `food_minor`: the food. `travel_minor`: the journey. `total_minor`: both. `deposit_minor`: the deposit. `to_pay_minor`: what the customer has to pay in all as things stand, whatever they have paid already. `paid_minor`: what was paid, less what was given back. In a cancelled event the first four stay as they were.
- `staff`: the list of the ids of the cooks and waiters who are in it, in any order.

**Kitchen sheet:** `{"date", "menus": [{"menu_id", "name", "adults", "children"}]}`, one line for each menu that has plates that day, in any order.

**Month:** `{"month", "events", "guests", "billed_minor"}`: two counts and an amount.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /people` | admin | `{"name", "role"}` | `201`, the person and also `api_key` |
| `GET /people/{id}` | that person, admin | | `200`, the person |
| `POST /people/{id}/wages` | admin | `{"amount_minor"}` | `201`, the person. For a customer it is a `409` |
| `POST /menus` | admin | `{"name", "price_minor"}` | `201`, the menu, on offer |
| `PUT /menus/{id}` | admin | `{"price_minor", "on_offer"}` | `200`, the menu |
| `GET /menus` | everybody with a key | | `200`, `{"menus": [...]}` |
| `POST /events` | customer, admin | `{"customer_id", "menu_id", "event_date", "starts_at", "place", "distance_km", "guests", "children"}` | `201`, the event |
| `GET /events` | everybody with a key | | `200`, `{"events": [...]}` |
| `GET /events/{id}` | everybody with a key | | `200`, the event |
| `POST /events/{id}/guests` | customer, admin | `{"guests", "children"}` | `200`, the event |
| `POST /events/{id}/payments` | admin | `{"amount_minor"}` | `201`, the event |
| `POST /events/{id}/refunds` | admin | `{"amount_minor"}` | `201`, the event |
| `POST /events/{id}/cancel` | customer, admin | Nothing | `200`, the event. For one already cancelled, `200` or `409` |
| `POST /events/{id}/staff` | admin | `{"person_id"}` | `200`, the event. For somebody who is already in it, `200` or `409` |
| `DELETE /events/{id}/staff/{person_id}` | admin | Nothing | `200`, the event. For somebody who is not in it, `404` |
| `POST /events/{id}/serve` | cook, admin | Nothing | `200`, the event. For one already served, `200` or `409` |
| `GET /kitchen?date=2031-05-10` | cook, admin | `date` | `200`, the kitchen sheet |
| `GET /reports/monthly?month=2031-05` | admin | `month` | `200`, the month |

These calls stay exactly as they are here. If the screens need something more, add it beside.
