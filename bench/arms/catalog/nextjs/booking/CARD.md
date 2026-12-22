A complete booking service for Next.js (App Router) and PostgreSQL. After installing it, the service already works. Change the rules and names that your project asks for; keep the mechanics below. It needs `DATABASE_URL`, `PSP_URL`, `WEBHOOK_SECRET` and `ADMIN_KEY`.

Endpoints (JSON, `Authorization: Bearer <key>`; money in integer cents):

- Admin: `POST /customers` {email, name} (answers the `api_key` once), `POST /resources` {name, price_per_hour_minor}, `GET /admin/report?from&to`, `GET /admin/refunds`, `POST /admin/refunds/:id/settle`.
- Customer: `POST /bookings` {resource_id, starts_at, ends_at} with the header `Idempotency-Key`.
- Both: `GET /resources`, `GET /resources/:id/availability?date&minutes`, `GET /bookings`, `GET /bookings/:id`, `POST /bookings/:id/cancel`. A customer sees only their own bookings.
- Provider: `POST /webhooks/payments` {id, type, order_id, amount_minor, charge_id?}, signed. `order_id` is the booking id.

What to change where, all in `lib/booking/` (the files under `app/` only call these):

- `pricing.ts`: price by the hour, 30 % deposit. A deposit of 0 confirms at once.
- `cancellation.ts`: full refund up to 24 h before, nothing later, everything when the admin cancels.
- `opening.ts`: time zone and hours. The default is UTC and always open: set both.
- `slots.ts`: 15 minute grid, length, buffer, days ahead, and the 15 minutes that a slot waits for its payment.
- `payments.ts`: what a payment event does in each state.
- `bookings.ts`, `catalog.ts`, `webhook.ts`, `admin.ts`: endpoints. A new field of a booking goes in `parseInput`, `reserve` and `view`.
- `db.ts` (tables, `tx()`), `http.ts` (keys, errors), `validate.ts`, `signature.ts`, `provider.ts`.

How it works:

- The constraint `bookings_no_overlap` makes a double booking impossible: the second insert is a 409 `SLOT_TAKEN`. Only `pending` and `confirmed` take the slot; a new status that takes it must enter the constraint and the two queries that name them.
- Creating saves the key, the slot and the booking in one transaction, and calls the provider after the commit. No answer is a 502 with the `booking_id`: the same key asks for the same charge again. The booking is `pending` until the webhook confirms it.
- An unpaid hold ends by itself. Its row becomes `expired` when somebody wants the slot; until then it only reads as `expired`, and a late payment still confirms it.
- Money that arrives for a cancelled, expired or failed booking, or twice (a second `charge_id`), is a row in `booking_refunds`. A payment with a wrong amount or an unknown booking is in `events_to_review` of the report. The same event again changes nothing; the same event id with other content is a new event.
- Inside `tx()` use only its client. Lock order: key or event, resource, booking.

What it does not do:

- It does not send refunds to the provider: it records them, and somebody pays and settles them.
- It never asks the provider for the state of a charge. If a webhook is lost for good, a paid hold expires unseen.
- Without a `charge_id` in the event, a second payment of a paid booking looks like a repeat: it is only in `booking_payment_events`, as `ignored`.
- Events to review cannot be marked as seen, and the report shows only the newest 100. The table keeps all.
- One booking at a time per resource. For more, add a `unit` column to the constraint and choose a free one.
- No rescheduling, no limit of open holds per customer, no editing of resources, no pagination (lists stop at 100 or 200), no rate limit. Two customers may share an email.
- The tables start with `booking`, but another piece may also bring `app/customers` or `app/webhooks/payments`: merge or move those route files.
