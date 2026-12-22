# Gift cards for our bookshop

We have a bookshop with an online store, and every Christmas people ask us for gift cards. Build the service that sells them and spends them, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. Real customers will pay through it, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`), `ADMIN_KEY`, `WEBHOOK_SECRET` and `PSP_URL`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each customer uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Days are written like `2031-05-10` and are always UTC days.

## What we need

A card is always returned as `{"id", "status", "amount_minor", "bonus_minor", "balance_minor", "code", "expires_on"}`. A spend is always returned as `{"id", "amount_minor", "given_back_minor"}`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /customers` | admin | Creates a customer from `{"email", "name"}`. Returns `201` with `{"id", "email", "name", "api_key"}` |
| `POST /gift-cards` | customer | Buys a card from `{"amount_minor": 5000}`. Our app sends an `Idempotency-Key` header with every purchase. Asks the payment provider for the charge. Returns `201` with the card, with status `pending` |
| `GET /gift-cards/{id}` | the customer who bought it, admin | Returns the card |
| `PATCH /gift-cards/{id}` | admin | Changes the last day of a card that has been paid, from `{"expires_on": "2031-05-10"}`, and returns the card |
| `GET /balance/{code}` | admin, customers | Returns `{"status", "balance_minor", "expires_on"}` of the card with that code |
| `POST /spends` | customer | Spends part or all of a card from `{"code", "amount_minor": 1800}`. Our app sends an `Idempotency-Key` header with every spend. Returns `201` with the spend |
| `GET /spends/{id}` | the customer who made it, admin | Returns the spend |
| `POST /spends/{id}/give-back` | admin | Puts money of a spend back on its card, from `{"amount_minor": 500}`, and returns the spend. Our back office sends an `Idempotency-Key` header with every give-back |
| `POST /webhooks/payments` | payment provider | Tells us how the charge of a card ended |
| `GET /reports/money` | admin | Returns `{"sold_minor", "bonus_minor", "spent_minor", "outstanding_minor", "expired_minor"}`, as explained below |

**Buying.** A card is for any amount from 10.00 to 500.00 euros, both included. The same customer can buy cards for at most 1,000.00 euros in one day, adding up `amount_minor`. Cards count on the day they were ordered, unless their payment failed.

**Bonus.** Cards of 100.00 euros or more get a present from us: `bonus_minor` is 10% of `amount_minor`, rounded down to a whole cent. For smaller cards it is 0. The customer pays only `amount_minor`. The card starts with `amount_minor` plus `bonus_minor` to spend.

**Life of a card.** Until it is paid, `balance_minor` is 0, and `code` and `expires_on` are `null`. When the payment succeeds, the card becomes `active` and gets its balance, its `code` and its `expires_on`. The `code` is a text, different for each card. The buyer can keep it or send it to a friend: any customer of ours who has the code can spend the card.

**Last day.** `expires_on` is the last day on which the card can be spent. At first it is 365 days after the day we learned that the payment succeeded. Our back office can move it to any day, past or future, for example to give somebody more time or to stop a lost card. After that day the card shows status `expired`. It keeps showing its balance, but the money cannot be spent. If its last day moves to today or later, it is `active` again.

**Spending.** A purchase in our store can cost more than what the card has. In that case the store charges the rest in another way and asks this service only for the part that the card pays.

**Giving back.** When a customer returns a book, we put the money back on the card it came from. We can do it in several parts, and `given_back_minor` is the sum of the parts so far. The customer needs time to use that money: if `expires_on` is earlier than 30 days after the day of the give-back, it becomes 30 days after the day of the give-back. This also applies to a card that has already expired.

**Report.** It shows how things stand now, for all the cards that have been paid. `sold_minor` is the sum of `amount_minor` and `bonus_minor` is the sum of the bonuses. `spent_minor` is the sum of all the spends minus what was given back. `outstanding_minor` is the sum of the balances of the `active` cards, and `expired_minor` is the sum of the balances of the `expired` cards.

**Payment provider.** Ask for a charge with `POST {PSP_URL}/charges`, header `Idempotency-Key: <card id>` and body `{"order_id": <card id>, "amount_minor": <amount_minor>}`. It answers `200` with `{"charge_id", "status": "pending"}`. Later it calls our webhook with `{"id": "evt_123", "type": "charge.succeeded", "order_id": <card id>, "amount_minor": 5000}`. The type is `charge.succeeded` or `charge.failed`. The card becomes `active` or `failed`. The provider signs each call: `X-Timestamp` has the unix time in seconds, and `X-Signature` is `sha256=` followed by the hex HMAC-SHA256 of `<timestamp>.<raw body>` with `WEBHOOK_SECRET`.
