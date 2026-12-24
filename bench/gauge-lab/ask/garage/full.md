# Jobs and estimates for our car repair workshop

We are a neighbourhood workshop with seven mechanics and a small back office. Today we use a whiteboard and the phone. Build the service that replaces them, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. We will charge people from its numbers, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each customer and each mechanic uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Times are written like `2031-05-10T18:20:00Z` and days like `2031-05-10`, always in UTC.

## What we need

A person is always returned as `{"id", "name", "role", "hourly_minor"}`. For a customer, `hourly_minor` is `null`.

A car is always returned as `{"id", "customer_id", "plate", "model"}`.

A part is always returned as `{"id", "name", "price_minor", "stock"}`.

A job is always returned as `{"id", "car_id", "customer_id", "mechanic_id", "day", "problem", "status", "estimate", "work", "finished_on", "handed_back_on", "charged_minor"}`. `estimate` is `{"labour_minutes", "parts", "price_minor", "valid_until"}` and `work` is `{"labour_minutes", "parts", "price_minor"}`. `parts` is a list of `{"part_id", "quantity"}`, with each part at most once, and it can be empty. What is not known yet is `null`. `charged_minor` is what the customer has to pay for the job, and starts at 0.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | Creates a customer from `{"name", "role": "customer"}` or a mechanic from `{"name", "role": "mechanic", "hourly_minor": 4000}`. Returns `201` with the person and their `api_key` |
| `POST /cars` | customer | Registers a car of theirs from `{"plate", "model"}`. Returns `201` with the car |
| `POST /parts` | admin | Creates a part from `{"name", "price_minor": 1250, "stock": 8}`. Returns `201` with the part |
| `POST /parts/{id}/deliveries` | admin | Adds stock from `{"quantity": 5, "price_minor": 1400}`, and sets the new price. Returns the part |
| `GET /parts` | mechanic, admin | Returns `{"parts": [...]}` with all the parts, in any order |
| `POST /jobs` | customer, admin | Books a car in from `{"car_id", "day", "problem"}`. Returns `201` with the job, with status `booked` |
| `GET /jobs` | customer, mechanic, admin | Returns `{"jobs": [...]}`. With `?status=booked`, only those with that status |
| `GET /jobs/{id}` | customer, mechanic, admin | Returns the job |
| `POST /jobs/{id}/estimate` | mechanic | Sends the estimate from `{"labour_minutes": 90, "parts": [...], "valid_until"}`. Returns the job, with status `estimated` |
| `POST /jobs/{id}/answer` | the customer of the job | Answers the estimate of an `estimated` job, from `{"decision": "approve", "price_minor"}` or `{"decision": "reject", "price_minor"}`. Returns the job, with status `approved` or `rejected` |
| `POST /jobs/{id}/finish` | mechanic | Finishes an `approved` job, from the real `{"labour_minutes", "parts", "finished_on"}`. Returns the job, with status `finished` |
| `POST /jobs/{id}/hand-back` | admin | Hands the car of a `finished` job back, from `{"day", "paid_minor"}`. Returns the job, with status `handed_back` |
| `POST /jobs/{id}/cancel` | customer, admin | Cancels a job and returns it, with status `cancelled` |

**Cars and parts.** Customers register their cars, and we look after the parts. We keep plates in capital letters and without spaces, however they are typed. The same plate cannot be registered twice, not even by another customer.

**Booking.** The `day` of a job is the day the car comes in. The back office also writes down jobs afterwards, for a `day` that has already passed. A customer books from tomorrow on, and at most 60 days ahead. We do not take cars in on Sundays. We take in at most 6 cars on the same day, whoever books them, and only a `cancelled` job frees its place. Customers can only book jobs for their own cars. A car cannot get a new job until its previous one is `rejected`, `cancelled` or `handed_back`. Our app sends an `Idempotency-Key` header with every booking, and a caller who repeats one gets the first job back, not another.

**Looking at jobs.** The back office sees every job. A customer sees only the jobs of their own cars. A mechanic sees all the `booked` jobs, and of the others only those where they are the mechanic. The list goes by `day`, earliest first, and within a day in the order of booking.

**Estimates.** `mechanic_id` is the mechanic who looks at the car, known once there is an estimate. Once a mechanic has sent an estimate, no other mechanic can estimate or finish that job. A mechanic has at most 5 jobs `estimated` or `approved` at the same time. No estimate is sent before the `day` of the job. Labour is never less than 30 minutes, in an estimate or in the finished work. `valid_until` has to be in the future, and at most 14 days away. The mechanic can send a new estimate while the job is `estimated` or `approved`: it replaces the old one, and the customer has to answer again.

**The answer.** The customer answers the estimate as a whole. From the exact moment of `valid_until` it is too late to answer. The `price_minor` they send is the price they saw, and if it is not the price of the estimate, the answer is refused. If they send the same decision again, they get the job as it is and nothing changes. A customer who rejects is charged 3000 for our time.

**Stock.** The parts of the estimate leave the stock when the customer approves it. The stock never goes below zero: a call that needs more of a part than there is gets refused, and changes nothing. If a job stops being `approved` before the work is finished, all its parts go back to the stock. When the work is finished, the parts that were not used go back to the stock, and any extra ones leave it.

**Prices.** The price of an estimate, and of the finished work, is the labour at the `hourly_minor` of the mechanic plus the parts at their `price_minor`. Labour is charged by the quarter of an hour, and a quarter that has started counts whole. A customer who already has 3 or more jobs `handed_back` when the estimate is sent gets 10% off the labour, in that estimate and in the finished work. We add 21% of tax on top of labour and parts. A price is rounded only once, at the end, to the nearest cent, with half a cent up. The finished work uses the part prices of the approved estimate, even if they have changed since, and a part that was not in it costs its price on finishing.

**Finishing and handing back.** When a job is finished, the price of the work becomes its `charged_minor`. That price can be at most 10% above the approved one, or the job cannot be finished. `finished_on` cannot be before the `day` of the job or in the future. The `day` of the hand-back is returned in `handed_back_on`. A car is never handed back before `finished_on` or on a future day. A finished car stays free for 3 days after `finished_on`, and each later day, including that of the hand-back, adds 1000 to `charged_minor` when we hand it back. The car only leaves if `paid_minor` is exactly the `charged_minor` of the job handed back.

**Cancelling.** Only a `booked`, `estimated` or `approved` job can be cancelled. A customer can cancel only while the job is `booked`, and after that only the back office can. A customer who cancels on the `day` of the job or later is charged 2000, and any other cancellation is free.
