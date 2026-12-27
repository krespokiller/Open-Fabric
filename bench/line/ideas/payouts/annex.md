# Technical annex: the server of the payouts

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. It holds other people's money, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each person of a company uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents, in fields that end in `_minor`.
- **Times** are written `2031-05-10T18:20:00Z`, days `2031-05-10` and months `2031-05`, always in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.
- **Texts** come back plain, with no signs or words added to them. What each one sees of them is in the order.

## What a field accepts

What is written here is all that the format asks of a field. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

- **All the fields under "In" have to come,** unless it says that one can be left out. One that is missing, `null` or of another type is a `400`.
- **Texts:** any text of 1 to 200 characters, or of 1 to 1000 in `note` and `reason`. It can have letters of any alphabet, figures, signs, quotes and spaces, and it is not checked against any outside standard. It is kept and given back exactly as it was sent, capitals and spaces included. An empty one, one with only spaces and a longer one are a `400`; none is ever cut. Names and titles can repeat: two people, two companies, two batches or two of those who get paid can have the same one.
- **Numbers** are JSON numbers without decimals, not texts, and never above 9007199254740991. Amounts of money that comes in or is paid begin at 1, and limits at 0.
- **Days and the like** come only in the forms above, and they have to exist in the calendar and on the clock. Anything else is a `400`.
- **A word from a list,** such as a role or a status, is one of those written here. Any other is a `400`.
- **What is not in the tables below,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our app sends with `POST /batches`. It holds a text of 1 to 200 characters that the app makes up for each new batch. That text and the caller are what tells that a call has already come: the rest of the call does not count for this, and the same text from another caller is another call. What has to happen with a call that comes again is in the order. Without the header, the call is a new one. On other calls the header means nothing. A deposit has no header: its `reference` is what the bank calls that transfer, and it travels in the body.

## Status codes and errors

`200` when a call works, or `201` where the table says so. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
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
- `account`: any text of 1 to 200 characters, as it was written. It is not checked against the rules of any bank or country, nor put in order.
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
| `GET /companies/{id}/statement?month=2031-05` | approver, admin | `month` has to come | The statement |
| `POST /beneficiaries` | clerk, approver | `{"name", "kind", "account"}` | `201`, the beneficiary, with status `new` |
| `GET /beneficiaries` | clerk, approver, admin | | `{"beneficiaries": [...]}` |
| `POST /beneficiaries/{id}/status` | approver | `{"status": "confirmed"}` or `{"status": "blocked"}` | The beneficiary |
| `POST /batches` | clerk, approver | `{"title", "pay_on": "2031-05-12", "payments": [{"beneficiary_id", "amount_minor"}]}` | `201`, the batch, with status `waiting` |
| `GET /batches?status=waiting` | clerk, approver, admin | `status` is one of the five. It can be left out, and then it is any | `{"batches": [...]}`, each one whole |
| `GET /batches/{id}` | clerk, approver, admin | | The batch |
| `POST /batches/{id}/review` | approver | `{"decision": "approve"}` or `{"decision": "reject", "note": "..."}`. A `note` that comes with `approve` is ignored | The batch |
| `POST /batches/{id}/cancel` | clerk, approver | Nothing | The batch |
| `POST /payments/{id}/bank` | admin | `{"result": "paid"}` or `{"result": "returned", "reason": "..."}`. A `reason` that comes with `paid` is ignored | The payment |

These calls stay exactly as they are here. If the screens need something more, add it beside.
