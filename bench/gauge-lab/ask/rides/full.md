# Rides for our city company

We are a small ride company in one city, with about sixty drivers. Today passengers phone us, one person calls the drivers one by one, and we work out on paper what we owe them. Build the service that replaces the phone and the paper, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. We will charge passengers and pay drivers from its numbers, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each passenger and each driver uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Times are written like `2031-05-10T18:20:00Z` and days like `2031-05-10`, always in UTC.

## What we need

A person is always returned as `{"id", "name", "role", "seats", "online"}`. For a passenger the last two are `null`.

A ride is always returned as `{"id", "passenger_id", "driver_id", "status", "pickup", "dropoff", "distance_m", "seats", "pickup_at", "fare_minor", "to_pay_minor", "driver_share_minor"}`. `driver_id` is `null` while the ride has no driver.

A payout is always returned as `{"id", "driver_id", "amount_minor", "reference", "paid_at"}`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | Creates a passenger from `{"name", "role": "passenger"}`, or a driver from `{"name", "role": "driver", "seats": 4}`. Returns `201` with the person and their `api_key` |
| `PUT /drivers/{id}/online` | that driver | Goes on or off duty, from `{"online": true}` or `{"online": false}`. Returns the person |
| `PUT /tariff` | admin | Sets our prices, from `{"base_minor": 250, "per_km_minor": 120}`, and returns them |
| `POST /rides` | passenger | Asks for a ride from `{"pickup", "dropoff", "distance_m": 7400, "seats": 2, "pickup_at"}`. Returns `201` with the ride, with status `searching` |
| `GET /rides` | passenger, driver | Returns `{"rides": [...]}` with all the rides of that passenger, or all the rides that have that driver, whatever their status |
| `GET /rides/{id}` | its passenger, its driver, admin | Returns the ride |
| `GET /offers` | driver | Returns `{"offers": [...]}` with the `searching` rides that this driver could accept right now |
| `POST /rides/{id}/answer` | driver | Answers an offer, from `{"decision": "accept"}` or `{"decision": "decline"}`. Returns the ride, with status `accepted` if they accept it |
| `POST /rides/{id}/progress` | its driver | From `{"step": "start"}` for an `accepted` ride or `{"step": "finish"}` for a `started` one. Returns the ride, with status `started` or `finished` |
| `POST /rides/{id}/cancel` | its passenger, its driver | Cancels the ride and returns it |
| `POST /payouts` | admin | Records money sent to a driver, from `{"driver_id", "amount_minor", "reference"}`. Returns `201` with the payout |
| `GET /drivers/{id}/account` | that driver, admin | Returns `{"driver_id", "rides", "earned_minor", "paid_minor", "pending_minor", "payouts": [...]}`, as explained below |
| `GET /reports/day?date=2031-05-10` | admin | Returns `{"date", "rides", "to_pay_minor", "driver_share_minor", "company_minor"}`, as explained below |

**Asking for a ride.** `distance_m` is the length of the route in metres, measured by the passenger's app. `seats` is how many people travel, and `pickup_at` is the time to pick them up. The `pickup_at` is in the future and at most 7 days ahead. We only do rides from 500 metres to 60 kilometres, both included. A passenger can have at most 3 rides that are `searching`, `accepted` or `started` at the same time. The app sends an `Idempotency-Key` header with every new ride: the same key from the same passenger returns the ride that already exists, with `201`, and creates no other. In `GET /rides` the latest `pickup_at` comes first.

**Drivers on duty.** Drivers tell us with `online` when they begin and stop working. A new driver is off duty until they say otherwise. A driver can accept rides only while they are on duty. Going off duty does not touch the rides a driver already has: they do them as usual.

**Offers.** A ride that is `searching` is on offer to all the drivers at once. For a driver, `seats` is how many passengers fit in the car. A driver cannot accept a ride for more people than fit in their car. The offers are sorted by `pickup_at`, the earliest first. A driver who declines a ride cannot accept it later, but it stays on offer for the others. If two drivers accept the same ride at the same moment, only one gets it and the other is refused. A driver cannot accept a ride whose `pickup_at` is less than 45 minutes away from that of another ride they have `accepted` or `started`. Drivers get `null` in `dropoff` until they have accepted the ride. A ride that is `searching` when its `pickup_at` has passed becomes `unserved`, which is final.

**On the road.** The driver tells us when the trip starts and when it finishes. A ride can be started from 10 minutes before its `pickup_at`, not earlier. A driver has only one `started` ride at a time. A driver who repeats an `accept`, a `start` or a `finish` that already worked gets the ride as it is now, and nothing changes.

**Fares.** `fare_minor` is the price of the ride: `base_minor` plus `per_km_minor` for each kilometre, which are 250 and 120 until we set others. For example, 8 kilometres give 250 + 960 = 1210. Part of a kilometre costs its part. When the `pickup_at` is at 22:00 or later, or before 06:00, the fare is 25% higher. A passenger who already has 5 `finished` rides gets 10% off every ride they ask for from then on. Whatever the calculation gives, no fare is lower than 500. Any amount that is not a whole number of cents is rounded once, at the end of its calculation, to the nearest cent, with half a cent up. When we change the prices, the rides already asked for keep the fare they had.

**Cancelling.** Both the passenger and the driver can cancel a ride, which is then `cancelled`. Once a ride has started, nobody can cancel it. A passenger who cancels an `accepted` ride when 15 minutes or less are left to its `pickup_at`, or later, has to pay 40% of the fare, and the driver gets their part of it. When it is the driver who cancels, though, the ride goes back to `searching` without a driver, and any driver except that one can accept it. A driver who has cancelled 3 rides on the same day cannot accept any more until the next day. Cancelling a ride that is already `cancelled` returns it as it is.

**Money.** `to_pay_minor` is what the passenger has to pay us for the ride: 0 when they ask for it, and the fare when it is `finished`. We charge it outside this service. `driver_share_minor` is the part for the driver, 80% of `to_pay_minor`, and we keep the rest. Passengers do not see how much the driver gets: for them `driver_share_minor` is always `null`.

**Paying drivers.** In the account of a driver, `rides` is how many `finished` rides they have, `earned_minor` adds up the `driver_share_minor` of all their rides, `paid_minor` adds up their payouts, and `pending_minor` is the difference. `reference` is the text we put on the bank transfer. We never pay a driver more than they have pending, not even if two payouts arrive at the same moment. The smallest payout is 2000. Each `reference` is one payout: if we send it again, we get the payout that already exists and no other is recorded. In the account, the newest payout comes first.

**Report.** It covers the rides of one day. `rides` is how many of them are `finished`, `to_pay_minor` and `driver_share_minor` are the sums of those fields over all of them, and `company_minor` is what we keep. A ride belongs to the day of its `pickup_at`, even if it was asked for or finished on another day.
