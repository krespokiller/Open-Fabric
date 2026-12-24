# Bookings and bills for our family campsite

We run a campsite with about sixty pitches for tents and caravans, and a few cabins. Today we use a paper book and write the bills by hand. Build the service that replaces the book, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. Guests will pay what it says, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each guest and each receptionist uses the `api_key` they got when they were created. The back office can make every call that reception can. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Days are written like `2031-05-10`, and "today" is the current day, always in UTC.

## What we need

A person is always returned as `{"id", "name", "role"}`.

A pitch is always returned as `{"id", "name", "kind", "max_people", "night_minor"}`. The `kind` is `tent`, `caravan` or `cabin`.

A stay is always returned as `{"id", "guest_id", "pitch_id", "status", "from", "to", "nights", "adults", "children", "extras"}`. The `status` is `booked`, `arrived`, `left` or `cancelled`.

A bill is always returned as `{"stay_id", "pitch_minor", "people_minor", "extras_minor", "total_minor", "paid_minor", "due_minor"}`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | reception | Creates a person from `{"name", "role"}`, where the role is `guest` or `reception`. Returns `201` with the person and their `api_key` |
| `POST /pitches` | admin | Creates a pitch from `{"name", "kind": "tent", "max_people": 6, "night_minor": 2400}`. Returns `201` with the pitch |
| `GET /pitches/free?from=2031-05-10&to=2031-05-14&people=4` | guest, reception | Returns `{"pitches": [...]}` with the pitches that are free on all those nights and big enough for those people |
| `POST /stays` | guest, reception | Books a stay from `{"pitch_id", "from", "to", "adults": 2, "children": 1, "extras": ["dog"]}`. Reception adds the `guest_id`; a guest always books for themselves. Our app sends an `Idempotency-Key` header with every new stay. Returns `201` with the stay, with status `booked` |
| `GET /stays` | guest | Returns `{"stays": [...]}` with their stays |
| `GET /stays/{id}` | the guest of the stay, reception | Returns the stay |
| `PUT /stays/{id}` | the guest of the stay, reception | Changes a `booked` or `arrived` stay, from `{"from", "to", "adults", "children", "extras"}`, and returns it. The pitch never changes |
| `POST /stays/{id}/cancel` | the guest of the stay, reception | Cancels a `booked` stay and returns it, with status `cancelled` |
| `POST /stays/{id}/arrive` | reception | Records the arrival for a `booked` stay and returns it, with status `arrived` |
| `POST /stays/{id}/leave` | reception | Records the departure for an `arrived` stay and returns it, with status `left` |
| `GET /stays/{id}/bill` | the guest of the stay, reception | Returns the bill as it stands now |
| `POST /stays/{id}/payments` | reception | Writes down money paid or given back at the desk, from `{"type": "payment", "amount_minor": 5000}` or the same with `"refund"`, whatever the status of the stay. Our app sends an `Idempotency-Key` header too. Returns `201` with the bill |
| `GET /days/{day}` | reception | Returns `{"day", "arrivals", "departures", "sleeping"}` |

**People and pitches.** Guests do not sign up: reception creates them. Only the back office can create a receptionist. When a guest makes any call about a stay of somebody else, the answer is `404`, as if it did not exist.

**Booking.** A stay goes from the day `from` to the day `to`, with at least one night, and the last night is the one before `to`. Two stays, unless cancelled, never share a night on the same pitch. A stay can start on the day another one ends on the same pitch. A guest books from today on, while reception can also type in a stay that started up to 3 days ago and has not ended yet. The day `from` is at most 365 days after today. A stay lasts at most 28 nights. A stay with any night in July or August lasts at least 3 nights. The people of a stay fit in the `max_people` of its pitch. Children count for `max_people` just like adults. Every stay has at least one adult. A guest has at most 3 stays with status `booked` at the same time, also when reception makes the booking. If a call comes again with the same `Idempotency-Key` and the same content, it gets the first answer again and nothing is written twice; with other content it is refused.

**Extras.** The `extras` of a stay are a list, maybe empty, of `electricity`, `second_tent` and `dog`, each at most once. A second tent is only possible on a pitch of kind `tent`. On any night there are at most 4 stays with a dog in the whole campsite, without counting cancelled stays or guests who have left.

**Changes.** A changed stay has to respect the same rules as a new one, but it can always keep the `from` it had. A guest can change their stay up to and including the third day before `from`, and later only reception can do it. Once the guest has arrived, `from` stays as it is, and nights, adults, children and extras can be added but not taken away.

**Arriving and leaving.** Reception makes these calls when the guest is at the desk. An arrival can only be recorded from the day `from` until the day before `to`. A guest can only arrive when they have paid at least 30% of `total_minor`. Nobody can arrive on a pitch while another stay there still has status `arrived`. A guest can only leave when `due_minor` is exactly `0`. If a guest leaves before `to`, the pitch can be booked again from that same day. A cancel, arrive or leave call on a stay that already has the status it gives changes nothing and returns the stay.

**The bill.** It is worked out from the stay as it is now, as if it had been like that since the first night. `pitch_minor` is the `night_minor` of the pitch for each night. `people_minor` is 600 a night for each adult. A child pays 300 a night in `people_minor`. `extras_minor` is, for each night, 500 for electricity, 700 for a second tent and 300 for a dog. In a cabin the electricity is included, so that extra costs nothing. The pitch costs 30% more on the nights that start in July or August. From 7 nights on, there is a 10% discount on `pitch_minor` and on nothing else. The guest pays all the nights from `from` to `to`, also if they arrive late or leave early. Each amount is rounded only once, at the end, to the nearest cent, with half a cent up. `total_minor` is the sum of the three. For example, 2 adults with electricity for the 2 nights from `2031-05-10` to `2031-05-12`, on a tent pitch of 2400, pay 4800 + 2400 + 1000 = 8200.

**Payments.** `paid_minor` is the payments minus the refunds, and `due_minor` is `total_minor` minus `paid_minor`, negative when we owe money to the guest. A payment is never more than `due_minor`. A refund is never more than what we owe the guest at that moment. Cancelling is free up to and including the seventh day before `from`; after that the bill is the `night_minor` of the pitch, once, in `pitch_minor`, and nothing else, whoever cancels.

**Lists.** On the page of a day, `arrivals` has the stays whose `from` is that day, `departures` those whose `to` is that day, and `sleeping` is the number of adults and children in the `booked` and `arrived` stays that include that night. In `arrivals` we only want stays still `booked`, and in `departures` only those still `arrived`. Both lists of the day go by the `name` of the pitch, alphabetically. Free pitches come cheapest `night_minor` first, and by `name` at the same price. A guest sees their stays with the latest `from` first. Cancelled stays do not appear in the list of a guest.
