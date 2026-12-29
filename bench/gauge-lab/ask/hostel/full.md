# Bookings, beds and money of our small hostel

We run a small hostel in Accra: a few dorms and a few private rooms, somebody at the reception day and night, and cleaners in the morning. Bookings are in a notebook and in three phones, we have given the same bed to two people, and nobody knows who has paid. Build the service that replaces this, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. We will let people in and charge them by what it says, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of pesewas, the hundredth of a cedi, in fields that end in `_minor`. Days are written like `2031-05-10`, times like `2031-05-10T18:20:00Z` and months like `2031-05`, always in UTC. The internet goes down at night and the reception writes things down later, so every step carries `at`, the moment when it happened: count with it and never with the clock of the server. Callers send `Authorization: Bearer <key>`: the office uses `ADMIN_KEY`, and each receptionist, cleaner and guest uses the `api_key` they got when they were created. The office can do all that the reception does. Ids can be numbers or strings.

## What we need

A person is always `{"id", "name", "role", "born_on", "woman", "no_shows"}`, where the last three are only for guests and `null` for the others. `no_shows` is how many times they booked and did not come.

A room is always `{"id", "name", "kind", "women_only", "beds", "price_minor"}`. `kind` is `dorm` or `private`, and `beds` is how many it has, numbered from 1.

A booking is always `{"id", "guest_id", "room_id", "people", "arrival", "departure", "status", "stay_minor", "tax_minor", "extras_minor", "total_minor", "deposit_minor", "paid_minor", "refunded_minor", "beds", "booked_at", "closed_at"}`. `status` is `pending`, `confirmed`, `in_house`, `checked_out`, `cancelled` or `no_show`. `total_minor` is the stay, the tax and the extras. `beds` is the numbers of the beds that they got, `null` until they check in. `closed_at` is when they left, cancelled or were marked as a no-show.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin, reception | Creates a person from `{"name", "role", "born_on", "woman"}`; `role` is `guest`, `reception` or `cleaner`, and the reception creates only guests. Returns `201` with the person and their `api_key` |
| `GET /people/{id}` | that person, reception, admin | Returns the person |
| `POST /rooms` | admin | A room from `{"name", "kind", "women_only", "beds", "price_minor"}`, all its beds clean. Returns `201` with it |
| `PUT /rooms/{id}` | admin | Changes `{"price_minor"}`. Returns the room |
| `GET /rooms` | everybody with a key | `{"rooms": [...]}` |
| `GET /availability?arrival=2031-05-10&departure=2031-05-12&at=2031-05-01T10:00:00Z` | everybody with a key | `{"rooms": [{"room_id", "free"}]}`: how many people still fit in each room for all those nights |
| `GET /rooms/{id}/beds` | reception, cleaner, admin | `{"beds": [{"number", "status", "booking_id"}]}`; `status` is `free`, `taken` or `dirty` |
| `POST /rooms/{id}/clean` | cleaner, reception | The `dirty` beds of the room are `free` again, from `{"at"}`. Returns its beds |
| `POST /bookings` | guest, reception | Books, from `{"guest_id", "room_id", "people", "arrival", "departure", "at"}`; `guest_id` is only for the reception, a guest books for themselves. Returns `201` with the booking, `pending` |
| `GET /bookings?status=confirmed`, `GET /bookings/{id}` | guest, reception, admin | `{"bookings": [...]}`, in one status or all, or one booking |
| `POST /bookings/{id}/payments` | reception | Records a payment, from `{"amount_minor", "at"}`. Once the deposit is paid the booking is `confirmed`. Returns `201` with the booking |
| `POST /bookings/{id}/check-in` | reception | A `confirmed` booking gets its beds, from `{"at"}`. It is `in_house` |
| `POST /bookings/{id}/extras` | reception | Adds `{"kind", "count", "at"}` to an `in_house` booking; `kind` is `towel`, `breakfast` or `laundry`. Returns `201` with the booking |
| `POST /bookings/{id}/check-out` | reception | They leave, from `{"at"}`. It is `checked_out` and its beds are `dirty` |
| `POST /bookings/{id}/cancel` | guest, reception | Cancels a `pending` or `confirmed` booking, from `{"at"}`. It is `cancelled` |
| `POST /bookings/{id}/no-show` | reception | A `confirmed` booking whose guest did not come, from `{"at"}`. It is `no_show` |
| `GET /reports/monthly?month=2031-05` | admin | `{"month", "arrivals", "person_nights", "tax_minor"}`: bookings that came, nights by people, and the tax for the city |

**What a night costs.** In a dorm the price is for each person and night. In a private room the price is for the room and night, however many they are. The nights of Friday and Saturday cost 20% more. A stay of 7 nights or more costs 10% less. The 20% of each night and the 10% of the stay are rounded down to a whole pesewa. The city charges a tax of 300 for each person and night. It is only charged for the first 5 nights. A booking keeps the price that the room had when it was made.

**Booking.** A stay has at most 14 nights. The arrival is at most 180 days ahead. It cannot be before the day of `at`. There are never more people in a room than beds, on any night. A private room is for one booking at a time. The bed of somebody who leaves is for whoever arrives that same day. In a dorm nobody books who is under 18 on the day of arrival. In a room for women only women book. Who has been a no-show twice cannot book again. A booking sent twice by the same caller with the same `Idempotency-Key` header is one booking, and the second call returns the first one.

**The deposit.** The deposit is the price of the first night, for all of them and without the tax. A booking whose deposit has not been paid holds its beds for 24 hours, and after that it counts no more. A payment can never be more than what is still to pay. A payment or an extra sent twice with the same `Idempotency-Key` header counts once.

**Arriving and leaving.** Nobody checks in before 14:00 of the day of arrival. They can come later, also at night or another day, as long as it is before the day of departure. To check in, everything has to be paid. A bed that has not been cleaned since the last guest is not given to anybody. A towel costs 1000, a breakfast 2500 and a laundry 4000. Nobody checks out while they owe something. Who leaves early gets nothing back, and from that day on their beds can be booked. A step with an `at` earlier than the previous step of that booking is refused.

**Not coming.** Who cancels at least 2 days before the day of arrival gets everything back. Who cancels later loses the first night, and gets back the rest. From the day after the arrival, somebody who has not come can be marked as a no-show: we keep the first night and give back the rest.

**Who sees what.** Guests see only their own bookings; the reception and the office see all. Cleaners do not see whose bed it is: `booking_id` is `null` for them. The list of bookings starts with the one that arrives first.

**Report.** It counts the bookings that came, in the house or already gone, with all their nights, also when they left early. Each night and its tax count in the month of that night, and the arrival in the month of the arrival.
