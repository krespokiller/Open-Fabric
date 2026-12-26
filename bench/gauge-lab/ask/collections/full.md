# Debt collection for our agency

Other companies, our creditors, hand us their unpaid invoices, and our collectors get the money back for a commission. Today it all lives in spreadsheets. Build the service that replaces them, in this project, as an HTTP JSON API on top of its PostgreSQL database. We will pay our creditors from its numbers, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each creditor and each collector uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Times are written like `2031-05-10T18:20:00Z` and days like `2031-05-10`, always in UTC.

## What we need

Everything is always returned with the same fields:

- A user: `{"id", "name", "role", "commission_percent"}`. For a collector the last one is `null`.
- A debt: `{"id", "creditor_id", "collector_id", "reference", "debtor_number", "debtor_name", "status", "overdue_since", "original_minor", "balance_minor"}`.
- A contact: `{"id", "debt_id", "channel", "at", "status", "note"}`.
- An agreement: `{"id", "debt_id", "status", "agreed_minor", "instalments": [{"due_on", "amount_minor", "paid_minor"}]}`.
- A payment: `{"id", "debt_id", "status", "amount_minor", "paid_on"}`.
- A settlement: `{"id", "creditor_id", "payments", "collected_minor", "commission_minor", "payout_minor"}`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /users` | admin | Creates a creditor from `{"name", "role": "creditor", "commission_percent": 15}`, or a collector from `{"name", "role": "collector"}`. Returns `201` with the user and their `api_key` |
| `POST /debts` | creditor | Hands over a debt from `{"reference", "debtor_number", "debtor_name", "amount_minor", "overdue_since"}`. Sent with an `Idempotency-Key` header. Returns `201` with the debt |
| `GET /debts?status=open` | creditor, collector, admin | Returns `{"debts": [...]}`, of any status if none is given. A creditor gets the ones they handed over, a collector the ones they have now, admin all |
| `GET /debts/{id}` | its creditor, its collector, admin | Returns the debt with three more fields, the lists `contacts`, `agreements` and `payments` |
| `POST /debts/{id}/assign` | admin | Gives an unpaid debt to a collector, or moves it to another one, from `{"collector_id"}`. Returns the debt |
| `POST /debts/{id}/withdraw` | its creditor | Takes an unpaid debt back. Returns it, with status `withdrawn` |
| `POST /debts/{id}/contacts` | its collector | Plans a contact about an unpaid debt from `{"channel": "call", "at"}`; the channel can also be `message` or `visit`. Returns `201` with the contact, with status `planned` |
| `POST /contacts/{id}/result` | the collector of the debt | Writes down how it went, from `{"result", "note"}`. The result is `reached`, `no_answer` or `cancelled`, and becomes the status. Returns the contact |
| `POST /debts/{id}/agreements` | its collector | Makes an agreement about an unpaid debt from `{"discount_percent": 10, "instalments": 3, "first_due_on"}`. Returns `201` with the agreement, with status `active` |
| `POST /agreements/{id}/break` | the collector of the debt, admin | Ends an `active` agreement. Returns it, with status `broken` |
| `POST /debts/{id}/payments` | admin | Types in money from the debtor, from `{"amount_minor", "paid_on"}`. Sent with an `Idempotency-Key` header. Returns `201` with the payment, with status `received` |
| `POST /payments/{id}/void` | admin | Voids a payment that the bank took back, so the debtor owes that money again. Returns it, with status `voided` |
| `POST /creditors/{id}/settlements` | admin | Settles with a creditor, as explained below. Returns `201` with the settlement |

**Debts.** `debtor_number` identifies the debtor, and `balance_minor` is what they still have to pay. A debt is `open` while we work on it, `agreed` while it has an active agreement, `paid` when nothing is left to pay and `withdrawn` when the creditor takes it back. We do not take debts under 5000 cents, but exactly 5000 is fine. A creditor cannot hand over the same `reference` twice, unless the earlier debt is withdrawn. When a call arrives again with the same key, it gets the answer of the first time and creates nothing. A debt cannot be withdrawn while it has an active agreement. Once a debt is withdrawn, nothing in it can change any more, except that we still settle the payments already received. When a creditor or a collector asks for a debt that is not theirs, we answer as if it did not exist. Creditors always get `null` in the `note` of a contact. The list of debts starts with the oldest `overdue_since`, and on a tie with the one handed over first. The lists inside a debt start with the last one typed in.

**Contacts.** A contact that is not allowed is refused when it is planned. `at` can be in the past, because collectors also type in older contacts. We allow at most 3 contacts in a week, from Monday to Sunday. For all our limits, the contacts about every debt of the same debtor count together, even when the creditors are different. A `cancelled` contact does not count. Contacts are made from 08:00 to 20:00, and exactly 20:00 is already too late. Nobody is contacted on a Sunday. After a contact in which we `reached` the debtor, the next one is at least 72 hours later. While a debt has an active agreement, we only contact about it on days after the `due_on` of an instalment that is not paid in full. The results `reached` and `no_answer` can only be written once the time in `at` has passed. A result is final and cannot be written again. When a debt is paid or withdrawn, the contacts still planned for it become `cancelled`.

**Agreements.** An agreement takes the discount off the balance, and `agreed_minor` is what is left. That is split into equal instalments, one a month from `first_due_on`, which can be in the past because we also type in older agreements. When all of `agreed_minor` is paid, the agreement becomes `kept` and the debt is paid. A debt cannot get a new agreement while it has an active one. The discount is at most 30%. The amount of the discount is rounded down to a whole cent. There are at most 12 instalments. No instalment can be under 2000 cents, and an agreement that would have one is refused. The cents that cannot be shared equally go in the last instalment. In a month that does not have that day, the instalment is due on the last day of the month, and the next ones go back to the usual day. Payments fill the oldest instalment first, and what remains goes to the next one. We can break an agreement only when more than 5 days have passed since the `due_on` of an instalment that is still not paid in full. When an agreement is broken, the debtor loses the discount and owes that part again.

**Payments.** Debtors can pay any part of what they owe, with or without an agreement. We refuse a payment that is larger than the balance. `paid_on` cannot be later than today. When we void a payment, an agreement of that debt that is `active` or `kept` becomes `broken`. A payment that is already in a settlement cannot be voided.

**Settlements.** A settlement takes the `received` payments of that creditor's debts, and they become `settled`. `payments` is how many they are, `collected_minor` is their sum, `commission_minor` is our `commission_percent` of it, and `payout_minor` is the rest. If a debt had been overdue for more than 365 days when we got it, our commission on its payments is 10 points higher. The commission is rounded once, on the whole settlement, to the nearest cent, with half a cent up. Payments with a `paid_on` less than 14 days before today are left for a later settlement. We do not make a settlement that would collect less than 10000 cents.
