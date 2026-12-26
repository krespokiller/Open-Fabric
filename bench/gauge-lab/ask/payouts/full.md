# Payouts for the companies we work with

Small companies leave money with us, and we pay their suppliers and staff from it. Today it all goes by email. Build the service that replaces it, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. It holds other people's money, so it has to be ready for production. The banks stay outside: our back office pays by hand and tells the service what happened.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each person of a company uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Times are written like `2031-05-10T18:20:00Z`, days like `2031-05-10` and months like `2031-05`, always in UTC.

## What we need

A company is always returned as `{"id", "name", "balance_minor", "held_minor", "daily_limit_minor"}`.

A person is always returned as `{"id", "company_id", "name", "role", "approval_limit_minor"}`. For a clerk the last one is `null`.

A beneficiary is always returned as `{"id", "company_id", "name", "kind", "account", "status"}`.

A batch is always returned as `{"id", "company_id", "title", "status", "pay_on", "total_minor", "fee_minor", "created_by", "reviewed_by", "note", "payments"}`, and each of its payments as `{"id", "batch_id", "beneficiary_id", "amount_minor", "fee_minor", "status", "reason"}`, in the order in which they were sent.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /companies` | admin | Creates a company, with no money yet, from `{"name", "daily_limit_minor": 5000000}`. Returns `201` with the company |
| `POST /companies/{id}/people` | admin | Creates a person from `{"name", "role": "clerk"}` or `{"name", "role": "approver", "approval_limit_minor": 1000000}`. Returns `201` with the person and their `api_key` |
| `POST /companies/{id}/deposits` | admin | Adds money to the balance, from `{"amount_minor", "reference"}`. Returns `201` with the company |
| `GET /companies/{id}/statement?month=2031-05` | approver, admin | Returns the statement of that month, explained below |
| `POST /beneficiaries` | clerk, approver | Adds a beneficiary from `{"name", "kind": "supplier", "account"}`. `kind` is `supplier` or `staff`. Returns `201` with it, with status `new` |
| `GET /beneficiaries` | clerk, approver, admin | Returns `{"beneficiaries": [...]}` |
| `POST /beneficiaries/{id}/status` | approver | From `{"status": "confirmed"}` or `{"status": "blocked"}`. Returns the beneficiary |
| `POST /batches` | clerk, approver | Prepares a batch from `{"title", "pay_on": "2031-05-12", "payments": [{"beneficiary_id", "amount_minor"}]}`. Returns `201` with it, with status `waiting` |
| `GET /batches?status=waiting` | clerk, approver, admin | Returns `{"batches": [...]}`, of any status if none is given |
| `GET /batches/{id}` | clerk, approver, admin | Returns the batch |
| `POST /batches/{id}/review` | approver | From `{"decision": "approve"}` or `{"decision": "reject", "note": "Wrong amount"}`. Returns the batch, with status `approved` or `rejected` |
| `POST /batches/{id}/cancel` | clerk, approver | Cancels a `waiting` or `approved` batch and returns it, with status `cancelled` |
| `POST /payments/{id}/bank` | admin | From `{"result": "paid"}` or `{"result": "returned", "reason": "Account closed"}`. Returns the payment |

**Companies.** People work only with their own company, and the back office sees all of them. Whoever asks for something of another company gets the same answer as if it did not exist. `balance_minor` is all the money of a company, and `held_minor` is the part set aside for payments. A deposit with a `reference` that we already booked is refused, whatever the company.

**Beneficiaries.** A beneficiary is `new` until an approver checks the account and confirms it. An approver can also block one, and confirm it again later. A company cannot have two beneficiaries with the same `account`, but two companies can. Nobody confirms a beneficiary that they added themselves. For a clerk, `account` is always just its last 4 characters. Beneficiaries are listed by name from A to Z, ignoring capitals, and equal names in order of creation.

**Batches.** A batch is a list of payments for one day, `pay_on`, and `total_minor` is the sum of their amounts. It has between 1 and 100 payments. No beneficiary appears twice in the same batch. The smallest payment is 100 cents. A new batch cannot include a `blocked` beneficiary. When the batch is created, `pay_on` is between today and 60 days after today, both included. Our app sends an `Idempotency-Key` header with every new batch: if the same person repeats a key, they get the first batch, whatever the body says, and nothing is created. A clerk sees only the batches that they prepared, and an approver sees all those of the company. Batches are listed with the earliest `pay_on` first, and those of the same day in order of creation.

**Fees.** Each payment has a fee of 0.5% of its amount, and the fee of a batch is their sum. The fee of each payment is rounded to the nearest cent, with half a cent up. No fee is less than 20 cents or more than 500 cents. Payments to staff have no fee, and no `fee` line in the statement.

**Review.** Approving a batch puts its `total_minor` and its `fee_minor` on hold. A rejection always carries a `note`, `null` in any batch that is not `rejected`. `reviewed_by` is the approver who approved or rejected, `null` before that. Nobody approves a batch that they prepared, even if the company has no other approver. Only a `waiting` batch can be reviewed, so when two approvers answer at once the second is refused. To approve a batch, and not before, the balance that is not held has to cover its total and its fee. A batch can wait with `new` beneficiaries, but it is approved only when all of them are `confirmed`. A batch cannot be approved after its `pay_on` day.

**Limits.** The `approval_limit_minor` of an approver is for each batch that they approve. The `daily_limit_minor` of a company is for all its payments with the same `pay_on`. Exactly the limit is still allowed, in both. Fees do not count for either limit. A batch counts for the daily limit only once it is approved. Returned payments still count for the daily limit of their day, and those of a cancelled batch do not.

**Cancelling.** A cancelled batch is never paid. An `approved` batch can be cancelled until the day before its `pay_on`, and a `waiting` one at any time. A clerk cancels only the batches that they prepared, and an approver any of the company. Cancelling an approved batch frees all the money held for it, fees included.

**The bank.** A payment is `pending` until the back office marks it as `paid`, once its batch is approved. Then its amount and its fee leave both the balance and the held money. A `paid` payment can come back days later: the back office marks it as `returned`, with a `reason` (`null` in the others), and the money goes into the balance again. A payment cannot be marked as `paid` before the `pay_on` day of its batch. Marking a payment with the result that it already has changes nothing and returns it as it is. We keep the fee of a payment that comes back. Blocking somebody does not stop the payments to them that are already approved. A batch becomes `finished` when it has no `pending` payments left, and stays so if one comes back.

**Statement.** It is `{"company", "month", "opening_minor", "closing_minor", "movements"}`: the company as it is now, its balance at the start and at the end of that month (or now, if it has not ended), and what changed it in between. A month that has not started is refused. A movement is `{"id", "kind", "amount_minor", "payment_id", "at"}`. `kind` is `deposit`, `payment`, `fee` or `return`, `amount_minor` is negative when money goes out, `payment_id` is `null` in a deposit, and `at` is when the back office told us. Movements go from the oldest to the newest, with the fee just after its payment.
