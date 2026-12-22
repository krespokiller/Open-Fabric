A complete checkout service for Next.js (App Router) and PostgreSQL. It was verified against the checkout task as written: every endpoint, stock and idempotency under concurrent requests, webhook signatures and a balanced ledger. It holds no rule beyond that task.

After installing it, the service already works. Do not rewrite it. Change only what your project asks for on top.

Where things are:

- `lib/of/db.ts`: the tables (created at startup by `ready()`) and `tx()`, which runs a function in one transaction.
- `lib/of/handlers.ts`: one function per endpoint. Each file under `app/` only calls one of them.
- `lib/of/http.ts`: authentication, JSON helpers and `HttpError`. Throwing `HttpError` inside `tx()` rolls everything back.
- `lib/of/discount.ts`, `cart.ts`, `signature.ts`, `webhook.ts`, `ledger.ts`: one business rule per file, as a pure function.

How it works:

- Checkout claims the idempotency key, takes the stock and creates the order in one transaction. The payment provider is called after the commit. When it does not answer, checkout returns 502 and the same key asks for the charge again.
- The webhook records the event id in the same transaction as its effect, and locks the order row.
