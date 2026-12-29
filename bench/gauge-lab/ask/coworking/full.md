# Our shared office

We run a shared office: people pay to work here, some every day and some now and then, they book desks and meeting rooms, and they receive visitors. Today it is a wall calendar and a group chat, and two people turn up for the same room. Build the service that replaces this, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. We charge people by what it says, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our front desk uses `ADMIN_KEY`, and each member uses the `api_key` they got when they were created. Ids can be numbers or strings. Times are written like `2031-05-10T09:30:00Z`, days like `2031-05-10` and months like `2031-05`, always in UTC. "Today" and "now" are those of the clock of the server.

## What we need

A member is always returned as `{"id", "name", "email", "plan", "desk_id", "start", "last_month", "next_plan", "suspended"}`. `plan` is `day`, `flex` or `resident`, the one they have today. `desk_id` is the desk of a resident, `start` the day on which they begin, `last_month` the month after which they leave, and `next_plan` is `{"plan", "desk_id", "month"}` when a change is waiting; each is `null` when there is none.

A desk is `{"id", "name", "taken"}` and a room `{"id", "name", "seats", "hour_minor"}`. `taken` says if the desk is booked or has a resident on the day asked for, and is `null` when no day is asked for.

A booking of a desk is `{"id", "member_id", "desk_id", "date", "status", "included", "price_minor", "charged_minor"}`, one of a room is `{"id", "member_id", "room_id", "title", "people", "start", "end", "status", "included_minutes", "price_minor", "charged_minor"}`, and a visit is `{"id", "member_id", "name", "email", "date", "code", "status", "price_minor", "charged_minor"}`. The status is `booked` or `cancelled`, and for a visit `expected`, `arrived` or `cancelled`. `price_minor` is what it cost when it was booked and does not change, and `charged_minor` what is charged for it in the end: the same, or less once cancelled.

The bill of a member for a month is `{"member_id", "month", "membership_minor", "desks_minor", "rooms_minor", "visits_minor", "total_minor", "paid_minor", "left_minor"}`: the monthly fee, what is charged for desks, rooms and visits of that month, the sum, what was paid and what is left.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /members` | admin | Creates a member from `{"name", "email", "plan", "desk_id", "start"}`. `desk_id` is only for a resident. Returns `201` with the member and their `api_key` |
| `GET /members/{id}` | that member, admin | Returns the member |
| `POST /members/{id}/plan` | admin | Changes the plan from a month on, from `{"plan", "desk_id", "month"}` |
| `POST /members/{id}/leave` | that member, admin | Says which month is the last, from `{"month"}` |
| `POST /members/{id}/suspend` and `/resume` | admin | Suspends a member, and lifts it |
| `GET /members/{id}/bill?month=2031-05` | that member, admin | Returns the bill of that month, past or to come |
| `POST /members/{id}/payments` | admin | Records a payment of the bill of a month, from `{"month", "amount_minor"}`. Returns `201` with that bill |
| `POST /desks` | admin | Creates a desk from `{"name"}`. Returns `201` |
| `GET /desks?date=2031-05-10` | member, admin | Returns `{"desks": [...]}`. The date can be left out |
| `POST /rooms` | admin | Creates a room from `{"name", "seats", "hour_minor"}`. Returns `201` |
| `PUT /rooms/{id}` | admin | Changes the price of an hour, from `{"hour_minor"}` |
| `GET /rooms` | member, admin | Returns `{"rooms": [...]}` |
| `GET /rooms/{id}/calendar?date=2031-05-10` | member, admin | Returns `{"room_id", "date", "bookings": [{"start", "end", "member_id", "title"}]}`, by time, without the cancelled ones |
| `POST /desk-bookings` | member | Books a desk for a day, from `{"desk_id", "date"}`. Returns `201` with the booking |
| `POST /room-bookings` | member | Books a room, from `{"room_id", "title", "people", "start", "end"}`. Returns `201` with the booking |
| `POST /visits` | member | Invites a visitor, from `{"name", "email", "date"}`. Returns `201` with the visit, `expected`, with a code of six digits |
| `GET /desk-bookings`, `/room-bookings`, `/visits` | member, admin | Return `{"bookings": [...]}` the first two and `{"visits": [...]}` the last, the soonest first |
| `GET /desk-bookings/{id}`, `/room-bookings/{id}`, `/visits/{id}` | member, admin | Return one |
| `POST /desk-bookings/{id}/cancel`, `/room-bookings/{id}/cancel`, `/visits/{id}/cancel` | member | Cancel one, and return it |
| `POST /visits/{id}/arrive` | admin | The visitor is here, from `{"code"}`, the code that they say. It is `arrived` |
| `GET /reports/monthly?month=2031-05` | admin | Returns `{"month", "members", "membership_minor", "desks_minor", "rooms_minor", "visits_minor", "total_minor", "paid_minor"}`: how many members we have in that month, and the sums of their bills |

**Plans.** Flex costs 60000 a month and resident 150000, and day has no monthly fee. Whoever starts in the middle of a month pays that month by days, with the day they start included, rounded down. From the thirteenth month as a member on, whatever plans they had, the monthly fee is 10% less. A resident has a desk of their own, which cannot be one that another resident has or that somebody else has booked from that day on. The front desk may write a start that has already passed. What counts for a desk, a room or a visit is the plan that the member has on that day, not on the day when they book it.

**Changing and leaving.** A change of plan begins on the first day of a month that has not begun yet. A new change takes the place of one that was waiting. Whoever leaves tells us one month ahead: the last month can be the next one at the earliest. A resident stays at least 3 months, so their last month cannot be before the third, counting the one in which they become a resident. They can change to another plan before that. The desk of a resident is free again when they leave or change. Nobody books or invites for days on which they are not a member. When somebody leaves, what they had booked for after their last month is cancelled and not charged.

**Desks.** A desk is booked for a whole day, any day of the week. Nobody can book the desk of a resident. A desk costs a day member 2500 a day. A flex member has 8 desk days included each month, and each one more costs 1800. A resident does not book desks. A member has at most one desk a day. A desk cancelled before its day costs nothing, and if the day was included it can be used again. A desk cancelled on its own day is charged and used all the same.

**Rooms.** Rooms can be used from 08:00 to 20:00 from Monday to Friday, and from 09:00 to 14:00 on Saturdays and Sundays. A booking of a room starts and ends on the hour or at the half hour. It lasts at least 1 hour and at most 4. A room does not take more people than it has seats. Two bookings of one room cannot overlap, but one can start when the other ends. Each month a flex member has 3 hours of rooms included and a resident 8. When a booking goes beyond the included hours that are left, only the rest is paid. A resident pays 20% less for the hours that are not included. A day member pays them all. A room cancelled 2 days before its day or earlier costs nothing, and its included hours can be used again. Cancelled later, half of its price is charged, rounded down, and its included hours are lost. A member has at most 4 bookings of rooms waiting, that is, not cancelled and not ended.

**Visitors.** Only flex members and residents can invite. The first 2 visits of a member on one day are free, and each one more costs 700. A member has at most 5 visits on one day. The same person, known by their email in capitals or not, can come at most 3 times in one month, whoever invites them. Cancelled visits do not count for any of this. A visit cancelled before its day costs nothing, and on its day it is charged. A visitor can come in only on the day of the visit. Only the member who invites sees the code of a visit; the front desk gets `null`, and the visitor has to say it.

**All bookings.** Desks, rooms and visits are booked at most 90 days ahead, and never for a time that has passed. What has passed is not cancelled any more. A suspended member books and invites nothing, but what they had already booked stays. A booking or a visit sent twice with the same `Idempotency-Key` header is one, and the first one is returned.

**Who sees what.** A member gets only their own bookings, visits and bills; the front desk gets all. In the calendar of a room, a member sees which hours others have taken, but not who nor for what: `member_id` and `title` are `null`.

**Paying.** What does not come out in whole cents is rounded down. Nobody can pay more than what is left of the bill of that month. A payment sent twice with the same `Idempotency-Key` header counts once.
