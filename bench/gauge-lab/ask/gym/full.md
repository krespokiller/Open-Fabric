# Memberships, classes and trainers of our gym

We run a gym in Banjul with a studio and a handful of trainers. Memberships are on cards in a drawer, classes are booked on a sheet on the wall that people write over, and we argue at the desk about who owes what. Build the service that replaces this, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. We will charge people from its numbers, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Days are written like `2031-05-10` and moments like `2031-05-10T18:00:00Z`, in UTC. Callers send `Authorization: Bearer <key>`: the desk uses `ADMIN_KEY`, and each member and trainer uses the `api_key` they got when they were created. Ids can be numbers or strings.

## What we need

- A membership: `{"id", "member_id", "plan_id", "start_date", "end_date", "price_minor", "weekly_classes", "freeze_from", "freeze_days"}`
- An account: `{"member_id", "owed_minor", "paid_minor", "memberships": [...], "fees": [{"booking_id", "kind", "amount_minor"}]}`, where `kind` is `late` or `no_show`
- A class: `{"id", "trainer_id", "title", "starts_at", "ends_at", "minutes", "places", "booked", "waiting", "status"}`, where `status` is `scheduled` or `cancelled`
- A booking: `{"id", "class_id", "member_id", "status"}`, where `status` is `booked`, `waiting`, `cancelled`, `attended` or `no_show`

with `null` where there is nothing to put.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | `{"name", "role"}`: `member` or `trainer`. Returns `201` with `{"id", "name", "role", "api_key"}` |
| `POST /plans` | admin | `{"name", "price_minor", "weekly_classes"}`, where `null` classes means no limit. Returns `201` with the plan |
| `PUT /plans/{id}` | admin | `{"price_minor"}` |
| `GET /plans` | everybody | `{"plans": [...]}` |
| `POST /members/{id}/memberships` | admin | Sells one: `{"plan_id", "start_date"}`. Returns `201` with the membership |
| `GET /members/{id}/account` | that member, admin | The account |
| `POST /members/{id}/payments` | admin | Money received, `{"amount_minor"}`. Returns `201` with the account |
| `POST /memberships/{id}/freeze` | that member, admin | `{"from_date", "days"}`. Returns the membership |
| `POST /classes` | admin | `{"trainer_id", "title", "starts_at", "minutes", "places"}`. Returns `201` with the class |
| `GET /classes?date=` | everybody | `{"classes": [...]}` of that day |
| `PUT /classes/{id}` | admin | `{"places"}` |
| `POST /classes/{id}/cancel` | admin | Calls the class off |
| `POST /classes/{id}/bookings` | member, admin | Books; the desk sends `{"member_id"}`. Returns `201` with the booking |
| `GET /classes/{id}/bookings` | trainer, admin | `{"bookings": [...]}` of the class |
| `GET /bookings` | member | `{"bookings": [...]}`, their own, by the start of the class |
| `POST /bookings/{id}/cancel` | that member, admin | Returns the booking |
| `POST /bookings/{id}/attendance` | trainer, admin | `{"present": true or false}`: `attended` or `no_show`. Returns the booking |

A call that works answers `200` unless the table says `201`.

**Memberships and money.** A membership runs for 30 days, its start day and its end day included. It starts today or later. The memberships of a member never share a day. A membership keeps the price and the weekly limit of the plan at the moment it was sold. What a member owes (`owed_minor`) is their memberships and their fees, less what they paid. A payment is never more than what is owed.

**Booking.** A booking needs a membership that covers the day of the class. A member who owes more than 500.00 gets no new booking, not even from the desk. A plan with a weekly limit counts the classes from Monday to Sunday: those booked, attended or missed. A member has one place or turn in a class, and is never booked into two classes that run at the same time. A trainer never has two classes at the same time. A member cannot book a class that has started; the desk can still write them in. A member can book at most 7 days before the class starts; the desk can book earlier.

**The waiting list.** A booking for a full class goes on the waiting list. When a booked place is cancelled, the first on the waiting list gets it. Somebody waiting who may not take the place at that moment, because of their weekly limit, their debt or another class at that time, is passed over and stays on the list. Leaving the waiting list is free.

**Cancelling and attendance.** A booking can be cancelled until the class starts. Cancelling is free until 2 hours before the start; later it costs a fee of 50.00. A booking cancelled with that fee still counts in the weekly limit. Somebody who got their place from the waiting list less than 2 hours before the start cancels free. A member marked as not there pays a fee of 100.00. Attendance is marked from the start of the class on, not before. A trainer marks only their own classes; the desk can mark any. A wrong mark can be corrected, and the fee goes or comes with it.

**Classes called off.** All the bookings of a cancelled class are cancelled, with no fee, and they do not count in any limit. A class that has started cannot be cancelled. The places of a class can never be fewer than the members who have one. When the places are raised, the waiting list moves up.

**Freezing.** A freeze lasts 7 to 30 days. It starts tomorrow at the earliest. A membership can be frozen once, and its end moves out by the days of the freeze. No class can be booked on a frozen day, and the bookings already made on those days are cancelled free.

**Who sees what.** A member sees only their own account and bookings.

**Repeated calls.** Our apps send an `Idempotency-Key` header with every new booking, membership and payment and repeat the call when the connection fails: the same key gets the first answer and does nothing new, and with a different call it is refused.
