# Technical annex: the server of the payouts

This is how other programs talk to the server. It fixes addresses, names and formats, and nothing else. What the business allows, forbids, charges and shows is in what the owner said, and where the two seem to touch, the owner decides.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. It holds other people's money, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each person of a company uses the `api_key` that is returned when they are created, and only then. It is the personal code that the owner talks about.
- **Bodies** are JSON objects, in and out.
- **Ids** can be numbers or strings, as you prefer. They never change.
- **Money** is a whole number of cents, in fields that end in `_minor`.
- **Times** are written `2031-05-10T18:20:00Z`, days `2031-05-10` and months `2031-05`, always in UTC. Answers use the same forms.
- **Every object always has all its fields.** One that does not apply is `null`; it is never left out.
- **Texts** come back plain, with no signs or words added to them.
- **`Idempotency-Key`** is a header that our app sends with `POST /batches`. It holds a text that the app makes up for each new batch. The same text from the same person means that the app is sending the same batch again.

## Status codes and errors

`200` when a call works, or `201` where the table says so. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call |
| `404` | It does not exist |
| `409` | It is well formed, but a rule of the business forbids it |

An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Company:** `{"id", "name", "balance_minor", "held_minor", "daily_limit_minor"}`

- `balance_minor`: all the money of the company. `held_minor`: the part of it that is set aside.
- `daily_limit_minor`: its limit for a day.

**Person:** `{"id", "company_id", "name", "role", "approval_limit_minor"}`

- `role`: `clerk` or `approver`.
- `approval_limit_minor`: the limit of an approver. `null` for a clerk.

**Beneficiary,** somebody who gets paid: `{"id", "company_id", "name", "kind", "account", "status"}`

- `kind`: `supplier` or `staff`.
- `account`: a text.
- `status`: `new`, `confirmed` or `blocked`.

**Batch:** `{"id", "company_id", "title", "status", "pay_on", "total_minor", "fee_minor", "created_by", "reviewed_by", "note", "payments"}`

- `status`: `waiting`, `approved`, `rejected`, `cancelled` or `finished`.
- `pay_on`: a day.
- `total_minor`, `fee_minor`: the sum of the amounts, and the fee.
- `created_by`, `reviewed_by`: the ids of the person who prepared it and of the one who approved or rejected it. The second is `null` until then.
- `note`: a text, or `null`.
- `payments`: list of payments, in the order in which they were sent.

**Payment:** `{"id", "batch_id", "beneficiary_id", "amount_minor", "fee_minor", "status", "reason"}`

- `status`: `pending`, `paid` or `returned`.
- `fee_minor`: its fee, 0 if there is none.
- `reason`: a text when it is `returned`, `null` otherwise.

**Statement:** `{"company", "month", "opening_minor", "closing_minor", "movements"}`

- `company`: the company, as an object.
- `opening_minor`, `closing_minor`: the balance at the start and at the end.
- `movements`: list of `{"id", "kind", "amount_minor", "payment_id", "at"}`. `kind` is `deposit`, `payment`, `fee` or `return`. `amount_minor` is negative when money goes out. `payment_id` is `null` in a deposit. `at` is a time.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /companies` | admin | `{"name", "daily_limit_minor": 5000000}` | `201`, the company |
| `POST /companies/{id}/people` | admin | `{"name", "role": "clerk"}`, or `{"name", "role": "approver", "approval_limit_minor": 1000000}` | `201`, the person and also `api_key` |
| `POST /companies/{id}/deposits` | admin | `{"amount_minor", "reference"}`. `reference` is a text | `201`, the company |
| `GET /companies/{id}/statement?month=2031-05` | approver, admin | | The statement |
| `POST /beneficiaries` | clerk, approver | `{"name", "kind", "account"}` | `201`, the beneficiary, with status `new` |
| `GET /beneficiaries` | clerk, approver, admin | | `{"beneficiaries": [...]}` |
| `POST /beneficiaries/{id}/status` | approver | `{"status": "confirmed"}` or `{"status": "blocked"}` | The beneficiary |
| `POST /batches` | clerk, approver | `{"title", "pay_on": "2031-05-12", "payments": [{"beneficiary_id", "amount_minor"}]}` | `201`, the batch, with status `waiting` |
| `GET /batches?status=waiting` | clerk, approver, admin | `status` can be left out, and then it is any | `{"batches": [...]}`, each one whole |
| `GET /batches/{id}` | clerk, approver, admin | | The batch |
| `POST /batches/{id}/review` | approver | `{"decision": "approve"}` or `{"decision": "reject", "note": "..."}` | The batch |
| `POST /batches/{id}/cancel` | clerk, approver | Nothing, or `{}` | The batch |
| `POST /payments/{id}/bank` | admin | `{"result": "paid"}` or `{"result": "returned", "reason": "..."}` | The payment |

These calls stay exactly as they are here. If the screens need something more, add it beside.
