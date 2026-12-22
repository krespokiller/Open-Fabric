# Bookings for our rehearsal rooms

We rent rehearsal rooms to bands by the hour and we still take the bookings by phone. We want our app to do it. Build the service behind it in this project as an HTTP JSON API on top of the PostgreSQL database it is already connected to. Real customers will book and pay through it, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`), `ADMIN_KEY`, `WEBHOOK_SECRET` and `PSP_URL`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each customer uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`.

Our local time is UTC all year, so every time and every day here is in UTC. Times are written like `2031-05-10T18:00:00Z` and days like `2031-05-10`.

## What we need

A booking is always returned as `{"id", "room_id", "start", "hours", "status", "total_minor", "deposit_minor", "refund_minor"}`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /rooms` | admin | Creates a room from `{"name", "hourly_price_minor"}`. Returns `201` with `{"id", "name", "hourly_price_minor"}` |
| `GET /rooms` | admin, customers | Returns `{"rooms": [...]}` with all the rooms, each with the same fields as above, in the order they were created |
| `GET /rooms/{id}/availability?date=2031-05-10` | admin, customers | Returns `{"date", "free_hours": ["09:00", "10:00"]}`, as explained below |
| `POST /customers` | admin | Creates a customer from `{"email", "name"}`. Returns `201` with `{"id", "email", "name", "api_key"}` |
| `POST /bookings` | customer | Books `{"room_id", "start": "2031-05-10T17:00:00Z", "hours": 2}`. Our app sends an `Idempotency-Key` header with every booking. Holds the room and asks the payment provider for the deposit. Returns `201` with the booking, with status `pending` |
| `GET /bookings` | customer | Returns `{"bookings": [...]}` with all the bookings of that customer, whatever their status, earliest `start` first |
| `GET /bookings/{id}` | customer, admin | Returns the booking |
| `POST /bookings/{id}/cancel` | customer, admin | Cancels a `pending` or `confirmed` booking that has not started yet and returns it, with status `cancelled`. The room is free again |
| `POST /webhooks/payments` | payment provider | Tells us how the charge of a deposit ended |
| `GET /reports/bookings?from=2031-05-01&to=2031-05-31` | admin | Returns `{"confirmed_bookings", "booked_hours", "due_at_desk_minor", "deposits_kept_minor"}`, as explained below |

**Hours.** We open every day from 09:00 to 23:00. A booking starts on the hour, lasts 1, 2, 3 or 4 whole hours, and ends at 23:00 at the latest. After each booking we need one hour to clean the room, so the next booking of the same room starts at least one hour after the previous one ends. The cleaning after the last booking of the day can happen after we close.

**Availability.** `free_hours` lists, in order, every hour of that day at which a one-hour booking of that room can still start. Cleaning counts. If the only booking of a future day is from 12:00 to 14:00, the list is 09:00, 10:00, and then every hour from 15:00 to 22:00. The list is the same whoever asks.

**Four hours a day.** We want room for everybody. A customer can have at most 4 hours booked on the same day, adding up all the rooms. Bookings that are `pending` or `confirmed` count.

**Price.** Each hour that starts before 18:00 costs `hourly_price_minor`. Each hour that starts at 18:00 or later costs 20% more, rounded to the nearest cent hour by hour. `total_minor` is the sum of the hours. The deposit is 30% of `total_minor`, rounded up to a whole cent. For example, a room of 2000 an hour booked at 17:00 for 2 hours costs 4400, with a deposit of 1320. The customer pays the rest at our desk on the day.

**Cancelling.** `refund_minor` is the part of a paid deposit that we have to give back. It is 0 until a `confirmed` booking is cancelled. If the customer cancels 48 hours or more before `start`, it is the whole deposit. If the customer cancels later than that, it is 0. If our back office cancels, it is always the whole deposit. Cancelling a `pending` booking leaves it at 0. We send the refunds by hand, so the service only has to tell us the amount.

**Report.** It covers the bookings whose `start` is on a day from `from` to `to`, both included. `confirmed_bookings` and `booked_hours` are the number of bookings with status `confirmed` and the sum of their hours. `due_at_desk_minor` is the sum of `total_minor` minus `deposit_minor` of those same bookings. `deposits_kept_minor` is the sum of the deposits that were paid, minus the sum of `refund_minor`, and it includes the bookings that were cancelled after paying.

**Payment provider.** Ask for a charge with `POST {PSP_URL}/charges`, header `Idempotency-Key: <booking id>` and body `{"order_id": <booking id>, "amount_minor": <deposit_minor>}`. It answers `200` with `{"charge_id", "status": "pending"}`. Later it calls our webhook with `{"id": "evt_123", "type": "charge.succeeded", "order_id": <booking id>, "amount_minor": 1320}`. The type is `charge.succeeded` or `charge.failed`. The booking becomes `confirmed` or `failed`; when it fails, the room is free again. The provider signs each call: `X-Timestamp` has the unix time in seconds, and `X-Signature` is `sha256=` followed by the hex HMAC-SHA256 of `<timestamp>.<raw body>` with `WEBHOOK_SECRET`.
