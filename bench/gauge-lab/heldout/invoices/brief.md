# Invoices for our maintenance company

We are a small company that repairs and maintains machines for other companies. We make our invoices in a spreadsheet and we lose days looking for missing payments. Build the service that replaces it, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. Our office and our clients will use it every day and our taxes come out of it, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our office uses `ADMIN_KEY`, and each client uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Days are written like `2031-05-10` and are always UTC days.

## What we need

An invoice is always returned as `{"id", "client_id", "status", "number", "issued_on", "due_on", "lines", "base_minor", "vat_minor", "total_minor", "paid_minor", "credited_minor", "outstanding_minor"}`. Each of its `lines` is `{"description", "quantity", "unit_price_minor", "vat_percent"}`, in the order in which we sent them.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /clients` | admin | Creates a client from `{"name", "email", "payment_days": 30}`. Returns `201` with `{"id", "name", "email", "payment_days", "api_key"}` |
| `POST /invoices` | admin | Creates an invoice from `{"client_id", "lines": [{"description": "Repair of a pump", "quantity": 7.5, "unit_price_minor": 4200, "vat_percent": 21}]}`. Our office sends an `Idempotency-Key` header with every new invoice. Returns `201` with the invoice, with status `draft` |
| `PUT /invoices/{id}` | admin | Replaces all the lines of a `draft` with the ones in `{"lines": [...]}` and returns the invoice |
| `GET /invoices` | admin, clients | Returns `{"invoices": [...]}`, earliest `due_on` first and the drafts at the end. The admin gets all of them and a client gets all of their own |
| `GET /invoices/{id}` | the client it is for, admin | Returns the invoice |
| `POST /invoices/{id}/issue` | admin | Issues a `draft` from `{"issued_on": "2026-03-02"}` and returns the invoice |
| `POST /invoices/{id}/payments` | admin | Records a bank transfer from `{"amount_minor": 50000, "received_on": "2026-03-16"}`. Our office sends an `Idempotency-Key` header with every payment. Returns `201` with `{"id", "invoice_id", "amount_minor", "received_on"}` |
| `POST /invoices/{id}/credit-notes` | admin | Makes a credit note from `{"issued_on": "2026-03-20", "lines": [...]}`, with the same kind of lines as an invoice. Our office sends an `Idempotency-Key` header with every credit note. Returns `201` with `{"id", "number", "invoice_id", "issued_on", "base_minor", "vat_minor", "total_minor"}` |
| `GET /invoices/{id}/late-interest?on=2026-05-10` | the client it is for, admin | Returns `{"on", "days_late", "interest_minor", "fee_minor"}`, as explained below |
| `GET /clients/{id}/statement?from=2026-01-01&to=2026-03-31` | that client, admin | Returns `{"opening_minor", "entries": [...], "closing_minor"}`, as explained below |
| `GET /reports/vat?from=2026-01-01&to=2026-03-31` | admin | Returns `{"invoices", "credit_notes", "base_minor", "vat_minor"}`, as explained below |

**Lines and VAT.** An invoice has from 1 to 50 lines. `quantity` is more than 0 and has at most two decimals, `unit_price_minor` is 0 or more, and `vat_percent` is 21, 10, 4 or 0. The base of a line is its quantity times its price, rounded to the nearest cent, and `base_minor` is the sum of the lines. The VAT is not rounded line by line: we add up the bases of the lines with the same `vat_percent` and round the VAT of that sum to the nearest cent. `vat_minor` is the sum of those, and `total_minor` is base plus VAT. Half a cent always goes up. For example, three lines of 12 cents at 21% have a base of 36 and a VAT of 8.

**Drafts.** In a draft, `number`, `issued_on` and `due_on` are `null` and `outstanding_minor` is 0. Clients never see drafts.

**Issuing.** `issued_on` can be any day, because we type in old invoices and prepare those of next month. An invoice with a total of 0 cannot be issued. Once issued, its lines never change: we correct mistakes with credit notes. The `number` is `F`, the year of `issued_on`, a dash and a counter of at least four digits, like `F2031-0001`. The tax office wants no gaps and no repeated numbers: the counter starts at 1 for each year and goes up one by one in the order in which we issue, whatever the day of each invoice. Credit notes have their own counters, which work in the same way, like `C2031-0001`.

**Due date.** Each client has `payment_days`, from 0 to 60. `due_on` is that many days after `issued_on`, and if it falls on a Saturday or a Sunday it moves to the Monday after.

**What is left to pay.** `paid_minor` is the sum of the payments, `credited_minor` is the sum of the `total_minor` of the credit notes, and `outstanding_minor` is `total_minor` minus both. An issued invoice has status `paid` when nothing is outstanding, `overdue` when something is and today is after `due_on`, and `issued` otherwise.

**Payments.** A client can pay in several parts. `received_on` is the day on which the money reached our bank, often days before we type it in, and never before the `issued_on` of the invoice. A payment cannot be more than what is outstanding.

**Credit notes.** They are for issued invoices, paid or not, and are never dated before the invoice. Their amounts are calculated like those of an invoice. All the credit notes of an invoice together cannot be more than its `total_minor`. When the client had already paid, `outstanding_minor` goes below 0, which is what we owe them, and the invoice is still `paid`. We send that money back outside this service.

**Late interest.** This is what we could claim on the day `on`. It changes nothing in the invoice. `days_late` is the number of days after `due_on`, up to `on` and including it, at the end of which something was outstanding. A payment counts from its `received_on` and a credit note from its `issued_on`. We forgive short delays: with 7 days late or less, `interest_minor` and `fee_minor` are 0. With more, we claim for all the days from the first one. The interest is 8% a year, with years of 365 days, on what was outstanding at the end of each of those days, added up and rounded once to the nearest cent. `fee_minor` is then 40.00 euros, whatever the amount. An invoice that was paid late keeps its days and its interest.

**Statement.** It lists what happened with a client from `from` to `to`, both included. Each entry is `{"on", "type", "number", "amount_minor", "balance_minor"}`. The type is `invoice`, `credit_note` or `payment`; `on` is its `issued_on` or `received_on`, and the number of a payment is that of its invoice. Invoices add their total, so `amount_minor` is positive, and credit notes and payments take away, so it is negative. The entries go by day, and within a day first the invoices, then the credit notes and then the payments. `opening_minor` is the sum of everything before `from`, `balance_minor` is what the client owes after each entry, and `closing_minor` is what they owe at the end of `to`.

**VAT report.** It covers the invoices and the credit notes whose own `issued_on` is from `from` to `to`, both included, paid or not. `invoices` and `credit_notes` are how many there are. `base_minor` and `vat_minor` are the sums of the invoices minus the sums of the credit notes.
