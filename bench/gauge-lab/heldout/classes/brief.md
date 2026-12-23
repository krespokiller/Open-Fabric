# Classes and passes for our dance and yoga studio

We have a small studio with dance and yoga classes. Our students buy passes of several classes, and today we write on paper who comes to what. Build the service that replaces the paper, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. Real students will pay and book through it, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`), `ADMIN_KEY`, `WEBHOOK_SECRET` and `PSP_URL`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each student and each teacher uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Times are written like `2031-05-10T18:20:00Z` and days like `2031-05-10`, always in UTC.

## What we need

A class is always returned as `{"id", "title", "teacher_id", "start", "minutes", "places", "free_places", "waiting"}`. A pass is always returned as `{"id", "status", "classes", "classes_left", "price_minor", "expires_on"}`. A booking is always returned as `{"id", "class_id", "student_id", "status", "pass_id", "classes_taken"}`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | Creates a person from `{"name", "email", "role"}`. The role is `student` or `teacher`. Returns `201` with `{"id", "name", "email", "role", "api_key"}` |
| `POST /classes` | admin | Creates a class from `{"title", "teacher_id", "start": "2031-05-10T18:00:00Z", "minutes": 60, "places": 12}`. Returns `201` with the class |
| `GET /classes?date=2031-05-10` | admin, teachers, students | Returns `{"classes": [...]}` with all the classes that start on that day, earliest `start` first |
| `GET /classes/{id}/bookings` | the teacher of the class, admin | Returns `{"bookings": [...]}` with all the bookings of the class except the `cancelled` ones, in the order in which they were made |
| `POST /passes` | student | Buys a pass from `{"classes": 10}`. Our app sends an `Idempotency-Key` header with every purchase. Asks the payment provider for the charge. Returns `201` with the pass, with status `pending` |
| `GET /passes/{id}` | the student who bought it, admin | Returns the pass |
| `POST /bookings` | student | Books a class from `{"class_id"}`. Our app sends an `Idempotency-Key` header with every booking. Returns `201` with the booking, with status `booked` or `waiting` |
| `GET /bookings/{id}` | the student who made it, the teacher of the class, admin | Returns the booking |
| `POST /bookings/{id}/cancel` | the student who made it, admin | Cancels a `booked` or `waiting` booking of a class that has not started yet and returns it, with status `cancelled` |
| `POST /bookings/{id}/attendance` | the teacher of the class | Marks if the student came, from `{"attended": true}` or `{"attended": false}`. The booking becomes `attended` or `missed`. Returns the booking |
| `POST /webhooks/payments` | payment provider | Tells us how the charge of a pass ended |
| `GET /reports/studio?from=2031-05-01&to=2031-05-31` | admin | Returns `{"classes", "attended", "missed", "late_cancelled", "occupancy_percent", "passes_sold_minor"}`, as explained below |

**Classes.** A class lasts from 30 to 120 minutes and has from 1 to 40 places. A teacher cannot give two classes at the same time, but one can start at the moment the other ends. `free_places` is `places` minus the bookings that are `booked`, `attended` or `missed`. `waiting` is how many are `waiting`.

**Buying a pass.** A pass is for 5 to 30 classes, at 14.50 euros each. From 10 classes there is 10% off the whole price, and from 20 it is 15% instead. Then we round the price down to a multiple of 10 cents: 11 classes cost 143.50 euros. A student can hold at most 40 classes, adding up the `classes_left` of their `active` passes that are not past their last day, the `classes` of their `pending` ones, and the new pass.

**Life of a pass.** Until it is paid, `classes_left` is 0 and `expires_on` is `null`. When the payment succeeds, the pass becomes `active` with all its classes. Its last day, `expires_on`, is 60 days after the day we learned of the payment, 120 days from 10 classes, and 240 days from 20. A pass can pay for a class when it is `active`, has a class left, and the class starts on `expires_on` or before. The day of the class counts, not the day on which the student books it.

**Booking.** A student can book until the class starts, with a pass that can pay for it. If there is a free place, the booking is `booked` and takes one class from the pass at once. If several passes can pay, we use the one with the earliest `expires_on`, and between equal days the one bought first. `pass_id` is `null` until a pass has paid. `classes_taken` is how many classes the booking has taken from the pass and not given back. A student can have one booking in each class, and at most 2 in classes that start on the same day. All bookings count for this except the `cancelled` ones, so a student who cancelled can book the same class again.

**Waiting list.** If the class is full, the booking is `waiting`. The student needs a pass that can pay here too, but we take nothing from it yet. At most 5 people can wait for a class. When a place becomes free before the class starts, it goes at once to the person who has waited longest: their booking becomes `booked` and takes a class from a pass, chosen in the same way at that moment. If they no longer have a pass that can pay, their booking becomes `cancelled` and we try the next one.

**Cancelling.** If the student cancels a `booked` booking 12 hours or more before the class starts, the class goes back to the pass it came from. If they cancel later, the class is lost, unless somebody from the waiting list gets the place: then it goes back too. If our back office cancels, it always goes back. `expires_on` does not change. Cancelling a `waiting` booking costs nothing.

**Attendance.** The teacher can mark the people who have a place from 15 minutes before the class starts, and at any time after that. A `missed` class costs one more: we take a second class from the same pass, so `classes_taken` becomes 2. If that pass has no classes left, we take nothing more and it stays at 1. The teacher can correct a mark later, in both directions. When `missed` becomes `attended`, the second class goes back if we had taken it. Sending the same mark again changes nothing.

**Report.** It covers the classes that start on a day from `from` to `to`, both included. `classes` is how many there are, `attended` and `missed` are how many of their bookings have that status, and `late_cancelled` is how many are `cancelled` and lost the class. `occupancy_percent` is the places taken (`booked`, `attended` or `missed`) as a percentage of all their `places`, rounded to the nearest whole number, and 0 when there are no classes. `passes_sold_minor` is the sum of the `price_minor` of the passes for which we learned of the payment on one of those days.

**Payment provider.** Ask for a charge with `POST {PSP_URL}/charges`, header `Idempotency-Key: <pass id>` and body `{"order_id": <pass id>, "amount_minor": <price_minor>}`. It answers `200` with `{"charge_id", "status": "pending"}`. Later it calls our webhook with `{"id": "evt_123", "type": "charge.succeeded", "order_id": <pass id>, "amount_minor": 14350}`. The type is `charge.succeeded` or `charge.failed`. The pass becomes `active` or `failed`. The provider signs each call: `X-Timestamp` has the unix time in seconds, and `X-Signature` is `sha256=` followed by the hex HMAC-SHA256 of `<timestamp>.<raw body>` with `WEBHOOK_SECRET`.
