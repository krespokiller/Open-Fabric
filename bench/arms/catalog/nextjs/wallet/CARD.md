A stored-balance service for Next.js (App Router) and PostgreSQL: customers with api keys, accounts with a balance, top-ups through a payment provider, spends, reversals, transfers, history and an admin report. It works as installed. It is generic: rename routes, fields and error codes to what your project asks for.

Endpoints (`Authorization: Bearer <api key or ADMIN_KEY>`; amounts are integer cents in `amount_minor`; errors are `{ "error": "CODE" }`):

- Admin: `POST /wallet/customers` {email, name} (the api key is shown once), `POST /wallet/spends/:id/reversal` {amount_minor?, description?} (*), `GET /wallet/admin/report`.
- Customer: `POST|GET /wallet/accounts`, `POST /wallet/accounts/:id/topups` {amount_minor} (*), `POST /wallet/accounts/:id/spends` {amount_minor, description?} (*), `POST /wallet/transfers` {from_account_id, to_account_id, amount_minor, description?} (*).
- Both: `GET /wallet/accounts/:id`, `GET /wallet/accounts/:id/history?limit=&before=`, `GET /wallet/topups/:id`.
- Provider: `POST /wallet/webhooks/payments` {id, type, order_id, amount_minor}, signed. `order_id` is the id of the top-up.
- (*) needs an `Idempotency-Key` header. Variables: `DATABASE_URL`, `PSP_URL`, `WEBHOOK_SECRET`, `ADMIN_KEY`.

What to change where (all in `lib/wallet/`; the files under `app/wallet/` only name a handler, so moving a route is moving its file):

- Rules, one small pure file each: `limits.ts` (amounts, maximum balance), `fees.ts` (0 by default), `access.ts` (who may do what), `reversal.ts` (how much), `webhook.ts` (what an event does), `signature.ts`.
- Handlers: `accounts.ts` (customers, accounts, history), `topups.ts` (top-up and webhook), `spending.ts` (spend, reversal, transfer), `report.ts`.
- `db.ts` has the tables (`wallet_*`), created on first use. `CREATE TABLE IF NOT EXISTS` does not alter an existing table: add an `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` if yours already has data.
- `validate.ts` checks fields, `http.ts` has authentication and errors, `provider.ts` calls the provider (5 s timeout).

How it works, and what to keep when you change it:

- `post()` in `ledger.ts` is the only code that moves money. It writes balanced debit and credit entries, which the database refuses to update or delete, and updates the balance. A new kind of movement is a new call to `post()`; add its `kind`, and its system account if any, to the types there.
- Order inside a transaction: `once()` claims the key, then lock the top-up or the spend, then `lockAccounts()` with all the accounts, then check the rules, then `post()`. A rule that needs the past (a daily limit) reads after `lockAccounts()`.
- Inside `tx()` and `once()` use only the client `c`, never `pool`, and never call the provider.
- `once()` takes the validated input: add there every new field that changes the operation. A refused operation does not keep its key. A replay gives the first answer, so a replayed top-up says `pending`: read its present state with GET.
- A top-up is saved, then charged after the commit. With no usable answer it returns 502 and the same key asks again for the same charge. Only the webhook credits it.
- The first final event of a top-up wins. An opposite one later changes nothing, is logged and counted in `events_in_conflict`. A success with a wrong amount gets 422 and credits nothing; the same event with the right amount is accepted later. The report lists both in `events_to_review` (newest 100; all are in `wallet_webhook_events`): a success there means that the customer may have paid without being credited. An event is a repetition only when its id, type and top-up are the same.
- Money already charged, and reversals, are credited even above the maximum balance.

What it does not do: more than one currency, refunds to the card, cash-out, holds (authorize then capture), expiry of balance, several partial reversals of a spend, closing or freezing accounts, key rotation, unique emails, rate limits. No job retries unconfirmed charges or deletes old idempotency keys. The report reads the whole ledger: add dates or daily totals when it grows.
