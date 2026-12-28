# Technical annex: the server of the ride company

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order, and in how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. Real money is charged and paid by its numbers, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each passenger and each driver uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of the smallest unit of the currency (a hundredth), in fields that end in `_minor`.
- **Times** are written `2031-05-10T18:20:00Z` and **days** `2031-05-10`, always in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

What is written here is all that the format asks of a field. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

- **All the fields under "In" have to come,** unless it says otherwise. One that is missing, `null` or of another type is a `400`.
- **Texts:** any text of 1 to 200 characters. It can have letters of any alphabet, figures, signs, quotes and spaces, and it is not checked against any outside standard. It is kept and given back exactly as it was sent, capitals and spaces included. An empty one, one with only spaces and a longer one are a `400`; none is ever cut.
- **Numbers** are JSON numbers without decimals, not texts, and never above 9007199254740991. `distance_m`, `seats` and the amount of a payout begin at 1, and the two prices of the tariff at 0.
- **Times and days** come only in the forms above, and they have to exist in the calendar and on the clock. Anything else is a `400`.
- **A word from a list,** such as a role or a step, is one of those written here. Any other is a `400`.
- **What is not in the tables below,** a field of a body or a question in the address, is ignored.
- **Names** can repeat: two people can have the same one.

The exact form of the fields that have no example elsewhere in this annex:

| Field | Exact form | Example |
| --- | --- | --- |
| `name` | Text of 1 to 200 characters | `"Ama Mensah"` |
| `pickup`, `dropoff` | Text of 1 to 200 characters each | `"Broad Street 12"` |
| `driver_id` (payouts) | The id of a driver | `7` |
| `amount_minor` | Whole number from 1 | `2500` |
| `reference` | Text of 1 to 200 characters | `"TRF-2031-0042"` |
| `pickup_at` | Day, hour, minutes and seconds (any minute and second) in UTC, with the `Z`, no decimals | `"2031-05-10T18:07:30Z"` |
| `Idempotency-Key` (header) | Text of 1 to 200 characters | `3f6c2a9e-ride-1` |

## Calls that come again

`Idempotency-Key` is a header that our app sends with `POST /rides`. It holds a text of 1 to 200 characters that the app makes up for each new ride. That text and the caller are what tells that the call has already come: the rest of the call does not count for this, and the same text from another caller is another call. Without the header, the call is a new one.

A payout has no header: its `reference` is the text of the bank transfer, it travels in the body, and it alone tells that the payout has already been written down.

The calls on one ride are told apart by the ride in the address, the caller and what they send.

What has to happen with a call that comes again is in the order. Where the caller gets what is already there, the status is the one of the table, the same as the first time.

## Status codes and errors

`200` when a call works, or `201` where the table says so. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field or a question in the address is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call |
| `404` | It does not exist |
| `409` | It is well formed, but a rule of the business forbids it |

What belongs to others is answered as if it did not exist, with `404`. An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Person:** `{"id", "name", "role", "seats", "online"}`

- `role`: `passenger` or `driver`.
- `seats`: of a driver, how many passengers fit in the car. `online`: of a driver, `true` when on duty and `false` when not. Both are `null` for a passenger.

**Ride:** `{"id", "passenger_id", "driver_id", "status", "pickup", "dropoff", "distance_m", "seats", "pickup_at", "fare_minor", "to_pay_minor", "driver_share_minor"}`

- `driver_id`: the driver who has the ride, or `null` when it has none.
- `status`: `searching` (it has no driver yet), `accepted` (a driver has taken it), `started` (on the road), `finished`, `cancelled` or `unserved` (it was never served).
- `pickup` and `dropoff`: texts, where it begins and where it goes. `distance_m`: the length of the way in metres. `seats`: how many people travel. `pickup_at`: when to pick them up.
- `fare_minor`: the price of the ride. `to_pay_minor`: what the passenger has to pay us for it, as things stand. `driver_share_minor`: the driver's part of `to_pay_minor`.

**Tariff:** `{"base_minor", "per_km_minor"}`, the fixed part and the price of a kilometre.

**Payout,** money sent to a driver: `{"id", "driver_id", "amount_minor", "reference", "paid_at"}`. `paid_at` is the time when it was written down.

**Account** of a driver: `{"driver_id", "rides", "earned_minor", "paid_minor", "pending_minor", "payouts"}`

- `rides`: how many finished rides. `earned_minor`: the sum of the `driver_share_minor` of all their rides. `paid_minor`: the sum of their payouts. `pending_minor`: the difference. `payouts`: a list of payouts.

**Day report:** `{"date", "rides", "to_pay_minor", "driver_share_minor", "company_minor"}`

- `rides`: how many of the rides of that day are finished. `to_pay_minor` and `driver_share_minor`: the sums of those fields over the rides of that day. `company_minor`: what stays with us.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /people` | admin | `{"name", "role": "passenger"}` or `{"name", "role": "driver", "seats": 4}` | `201`, the person and also `api_key` |
| `PUT /drivers/{id}/online` | driver | `{"online": true}`, `true` or `false` | The person |
| `PUT /tariff` | admin | `{"base_minor": 250, "per_km_minor": 120}` | The tariff |
| `POST /rides` | passenger | `{"pickup", "dropoff", "distance_m": 7400, "seats": 2, "pickup_at": "2031-05-10T18:20:00Z"}` | `201`, the ride |
| `GET /rides` | passenger, driver | | `{"rides": [...]}`, each one whole |
| `GET /rides/{id}` | passenger, driver, admin | | The ride |
| `GET /offers` | driver | | `{"offers": [...]}`, the rides offered to this driver |
| `POST /rides/{id}/answer` | driver | `{"decision": "accept"}` or `{"decision": "decline"}` | The ride |
| `POST /rides/{id}/progress` | driver | `{"step": "start"}` or `{"step": "finish"}` | The ride |
| `POST /rides/{id}/cancel` | passenger, driver | Nothing | The ride |
| `POST /payouts` | admin | `{"driver_id", "amount_minor", "reference"}`. `reference` is a text | `201`, the payout |
| `GET /drivers/{id}/account` | driver, admin | | The account |
| `GET /reports/day?date=2031-05-10` | admin | `date` has to come | The day report |

These calls stay exactly as they are here. If the screens need something more, add it beside.
