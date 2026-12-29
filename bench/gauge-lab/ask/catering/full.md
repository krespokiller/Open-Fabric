# Food for events

We cook for weddings, naming days, funerals and office lunches, and we take the food, the cooks and the waiters to wherever the event is. Quotes go out on loose sheets, the number of guests changes five times, and nobody knows for sure who has paid the deposit. Build the service that replaces the sheets, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. We will charge people from its numbers, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`; the amounts below are written with two decimals. Callers send `Authorization: Bearer <key>`: our office uses `ADMIN_KEY`, and each customer, cook and waiter uses the `api_key` they got when they were created. Ids can be numbers or strings. Days are written like `2031-05-10`, hours like `18:30` and months like `2031-05`. "Today" is the current day in UTC.

## What we need

A person is always returned as `{"id", "name", "role", "owed_minor"}`. `owed_minor` is what a worker, that is a cook or a waiter, has earned and we have not paid yet; it is `null` for a customer.

A menu is always returned as `{"id", "name", "price_minor", "on_offer"}`. The price is for one guest.

An event is always returned as `{"id", "customer_id", "status", "event_date", "starts_at", "place", "distance_km", "menu_id", "guests", "children", "food_minor", "travel_minor", "total_minor", "deposit_minor", "to_pay_minor", "paid_minor", "staff"}`. `guests` is everybody, `children` how many of them are children, and `staff` the list of ids of the workers who are in it. Its status is `quoted`, `confirmed`, `served` or `cancelled`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | Creates a person from `{"name", "role"}`, with role `customer`, `cook` or `waiter`. Returns `201` with the person and their `api_key` |
| `GET /people/{id}` | that person, admin | Returns the person |
| `POST /people/{id}/wages` | admin | Records that we paid a worker, from `{"amount_minor"}`. Returns `201` with the person |
| `POST /menus` | admin | Creates a menu from `{"name", "price_minor"}`, on offer. Returns `201` |
| `PUT /menus/{id}` | admin | Changes it, from `{"price_minor", "on_offer"}` |
| `GET /menus` | everybody with a key | Returns `{"menus": [...]}` |
| `POST /events` | customer, admin | Asks for an event, from `{"customer_id", "menu_id", "event_date", "starts_at", "place", "distance_km", "guests", "children"}`. `customer_id` is for the office only: a customer asks for themselves. Returns `201` with the event, `quoted`, with its price |
| `GET /events` | everybody with a key | Returns `{"events": [...]}`, the earliest day first |
| `GET /events/{id}` | everybody with a key | Returns the event |
| `POST /events/{id}/guests` | customer, admin | Changes how many come, from `{"guests", "children"}`. The price is worked out again |
| `POST /events/{id}/payments` | admin | Records money that the customer paid, from `{"amount_minor"}`. Returns `201` with the event |
| `POST /events/{id}/refunds` | admin | Records money that we gave back, from `{"amount_minor"}`. Returns `201` with the event |
| `POST /events/{id}/cancel` | customer, admin | Cancels a `quoted` or `confirmed` event. It is `cancelled` |
| `POST /events/{id}/staff` | admin | Puts a worker in the event, from `{"person_id"}` |
| `DELETE /events/{id}/staff/{person_id}` | admin | Takes a worker out of an event that has not been served |
| `POST /events/{id}/serve` | cook, admin | Marks a `confirmed` event as `served` |
| `GET /kitchen?date=2031-05-10` | cook, admin | Returns `{"date", "menus": [{"menu_id", "name", "adults", "children"}]}`: how many plates of each menu that day needs |
| `GET /reports/monthly?month=2031-05` | admin | Returns `{"month", "events", "guests", "billed_minor"}` for the events of that month, by the day of the event |

**Asking.** A customer asks for a day at least 10 days ahead, while the office can also take an event for a nearer day, today included. No event is taken for a day that has passed. `starts_at` is there for people to know: only the day counts, and nothing is refused because of the hour. We cook for no fewer than 20 guests. A menu that is not on offer cannot be asked for. A customer can have at most 3 events in `quoted` at once; the office can add more for them. A customer who still owes money for a cancelled event cannot ask for another, although the office can do it for them.

**The price.** `food_minor` is the menu for all the guests, `travel_minor` the journey, `total_minor` both. A child pays half the price of the menu, half a cent up. From 100 guests on, children included, the food costs 10% less, and anything that is added for the day is worked out on what is left. On a Saturday or a Sunday the food costs 15% more. The food is rounded at the end to a whole cent, half a cent up. The first 10 kilometres of the journey are free and each one after them costs 4.00. An event keeps the price of the menu of the moment it was asked for, also when the number of guests changes later.

**Money.** The deposit, `deposit_minor`, is 30% of the total, rounded to the nearest cent and half a cent up, and the event is `confirmed` when what was paid reaches it. A confirmed event stays confirmed when the number of guests changes. `paid_minor` is what was paid less what was given back. `to_pay_minor` is what the customer has to pay in all as things stand: the total, or for a cancelled event what the cancellation costs. The office can never record a payment of more than what is still to pay. The office can never give back more than what was paid above what is to pay. An event, a payment, a refund or a wage sent again with the same `Idempotency-Key` header counts once.

**When the number changes.** The customer can change the guests while there are 7 days or more to go; after that only the office can. With fewer than 7 days to go the number of guests cannot go down. On the day before the event and on the day itself nobody changes it.

**Cancelling.** A customer who cancels a confirmed event 30 days ahead or more pays nothing. From 29 to 8 days ahead, the cancellation costs the deposit. With 7 days or fewer to go, it costs half of the total. An event that is still `quoted` is cancelled for nothing, however near it is. When the office cancels, it costs the customer nothing.

**Workers.** Only a `confirmed` event gets workers. A worker is in at most one event on the same day. When an event is cancelled its workers are taken out of it and are free again that day. An event needs one waiter for each 25 guests and one cook for each 60, or part of them, and it is not served without them. It is not served either until all of it is paid. An event is marked served on its day or later, never before. Only a cook who is in the event, or the office, can mark it served. For each event served a cook earns 200.00 and a waiter 120.00. A worker is never paid more than what we owe them.

**Who sees what.** The office sees everything. A customer sees only their own events. Workers see only the events they are in. Workers see no money of an event: all its amounts are `null`.

**The kitchen and the month.** The kitchen sheet of a day counts only the events that are `confirmed`. In the report, `events` and `guests` count the confirmed and the served, and `billed_minor` is their totals plus what the cancelled ones cost; those still `quoted` are left out.
