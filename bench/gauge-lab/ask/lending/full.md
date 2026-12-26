# Purchases in instalments

We lend to shoppers so that they can pay a purchase in instalments. The shop gets its money from us, and the shopper pays us back month by month. Today everything is in spreadsheets. Build the service that replaces them, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. Real money moves by its numbers, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each shop and each shopper uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Days are written like `2031-05-10` and months like `2031-05`, always in UTC.

## What we need

A shop is returned as `{"id", "name", "commission_percent"}`.

A shopper is always returned as `{"id", "name", "limit_minor", "available_minor", "blocked"}`.

A plan is one purchase paid in instalments, always returned as `{"id", "shop_id", "shopper_id", "status", "bought_on", "amount_minor", "refunded_minor", "fees_minor", "left_minor", "to_return_minor", "instalments"}`. Each instalment, in order, is `{"number", "due_on", "amount_minor", "paid_minor", "status"}`.

A payment is always returned as `{"id", "plan_id", "amount_minor", "received_on", "reference", "status"}`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /shops` | admin | Creates a shop from `{"name", "commission_percent": 3}`, a whole number. Returns `201` with the shop and its `api_key` |
| `POST /shoppers` | admin | Creates a shopper from `{"name", "limit_minor": 100000}`, not blocked. Returns `201` with the shopper and their `api_key` |
| `GET /shoppers/{id}` | that shopper, admin | Returns the shopper, without the key |
| `PUT /shoppers/{id}` | admin | Changes `limit_minor`, `blocked` or both, and returns the shopper |
| `POST /plans` | shop | Sends a sale, from `{"shopper_id", "amount_minor": 30000, "bought_on": "2031-05-10", "instalments": 3}`. Returns `201` with the plan, with status `open` |
| `GET /plans` | shop, shopper, admin | Returns `{"plans": [...]}`, whatever their status: those of the shop, those of the shopper, or all for admin |
| `GET /plans/{id}` | its shop, its shopper, admin | Returns the plan |
| `POST /plans/{id}/postpone` | its shopper | Postpones the instalments of an `open` plan and returns the plan |
| `POST /plans/{id}/refunds` | its shop | Takes a refund off an `open` plan, from `{"amount_minor": 5000}`. Returns `201` with the plan |
| `POST /plans/{id}/cancel` | its shopper, its shop | Cancels an `open` plan and returns it, with status `cancelled` |
| `POST /payments` | admin | Types in a payment from `{"plan_id", "amount_minor", "received_on", "reference"}`. Returns `201` with the payment, with status `received` |
| `POST /payments/{id}/bounce` | admin | Marks a `received` payment that the bank took back, and returns it, with status `bounced` |
| `GET /shops/{id}/statement?month=2031-05` | that shop, admin | Returns `{"shop_id", "month", "sales_minor", "refunds_minor", "commission_minor", "to_pay_minor"}`, as it stands now |

**Sales.** The shopper gives their id to the shop and signs there. A sale goes from 5000 to 200000 cents. A plan has from 2 to 12 instalments. `bought_on` is today or one of the 90 days before, because some shops sell at fairs without a connection. A sale with the same `Idempotency-Key` header as an earlier sale of that shop returns the first plan as it is now and creates nothing. When we refuse a sale because of the shopper, the shop gets the same answer whatever the reason.

**Credit.** `available_minor` is `limit_minor` minus what the shopper still owes us in all their plans, and a sale above it is refused. Late fees do not use up credit. We can set a limit below what the shopper already owes: then `available_minor` is 0 and their plans go on as they were. A shopper with a `late` instalment cannot buy until it is paid. A blocked shopper cannot buy, but everything else goes on as before for them. If two sales for one shopper arrive at the same moment and there is credit for only one, the other is refused.

**Instalments.** The price is split into equal instalments, one each month, on the same day of the month as the purchase. The first instalment is due one month after `bought_on`, and nothing is paid in the shop. The cents left over by the division go on the first instalment. When a month does not have that day, the instalment is due on the last day of the month, and the following ones go back to the usual day. An instalment is `paid` when it is covered in full. Until then it is `due`, and from the day after `due_on` it is `late`.

**Payments.** Shoppers pay us by bank transfer, and the back office types in what arrives, with the `reference` that the bank gives to each transfer. Money covers the instalment with the earliest `due_on` first, then the next one, and so on. Late fees are covered last, when all the instalments of the plan are paid. A payment that would bring a plan more money than its instalments and late fees add up to is refused whole. What counts is `received_on` and not the day on which we type the payment in, so one typed in later can still take away a late fee. `received_on` cannot be before `bought_on` or after today. A second payment with the same `reference` is refused, also when the first one has bounced. When a payment bounces, we count the plan again as if that money had never arrived, late fees included, but refunds and postponements already made stay.

**What is left.** `left_minor` is all that the shopper still has to pay of the plan, late fees included. A plan that is not cancelled is `paid` while it is 0 and `open` while it is more.

**Late fees.** An instalment that is not covered in full in time adds a late fee to `fees_minor`, of 5% of what is missing of it at that moment. Nobody has to call anything for it to appear. We give 5 days of grace: the fee comes when the fifth day after `due_on` ends and the instalment is still not covered. Each instalment brings one late fee at most, however long it stays unpaid. A late fee is rounded down to a whole cent.

**Postponing.** The shopper can move the first unpaid instalment of a plan, and all the ones after it, one month later. This can be done only once in each plan. The shopper has to ask at least 3 days before the `due_on` of the first instalment that moves.

**Refunds.** When the shopper takes part of the purchase back to the shop, the instalments go down by the amount of the refund. `refunded_minor` adds up the refunds, and `amount_minor` stays as the price of the purchase. A refund comes off the last instalment first, then off the one before it, and so on. A refund cannot be more than what is still unpaid of the instalments. The late fees that a plan already has stay the same after a refund.

**Cancelling.** When the whole purchase is undone, the plan is cancelled. Its `instalments` become an empty list, `fees_minor` and `left_minor` become 0, and `amount_minor` and `refunded_minor` do not change. The shopper can cancel up to 14 days after `bought_on`, and the shop at any time. We give back to the shopper everything they had paid on a cancelled plan, late fees included: that amount is in `to_return_minor`, which is 0 in any other plan.

**Statement.** It says what we pay to a shop for a month. `sales_minor` adds up its sales, `refunds_minor` its refunds, and `commission_minor` our commission, the `commission_percent` of each sale. `to_pay_minor` is the sales minus the refunds minus the commission, and it can be negative. A sale counts in the month of `bought_on`, and a refund in the month in which the shop sends it. The commission is rounded sale by sale to the nearest cent, with half a cent up. After a refund we still keep the whole commission of the sale. A cancelled sale stays in `sales_minor`, and in the month of the cancellation its price minus its earlier refunds is added to `refunds_minor` and its whole commission is taken off `commission_minor`.

**Who sees what.** Nobody sees the plans of others. In every answer to a shop, `instalments`, `fees_minor`, `left_minor` and `to_return_minor` are `null`, because how the shopper pays us is not its business. Lists of plans start with the latest `bought_on`, and on the same day with the plan created last.
