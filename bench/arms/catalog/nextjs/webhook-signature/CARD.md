Receives webhooks signed with HMAC-SHA256 of `<timestamp>.<raw body>`. It refuses a wrong signature or a timestamp more than 5 minutes away (401), and processes each event once: the event is saved (table `processed_webhooks`) in the same transaction as its effect.

```ts
import { receiveWebhook } from '@/lib/webhook-signature';

type PaymentEvent = { id: string; type: string; orderId: string };

export async function POST(request: Request) {
  return receiveWebhook<PaymentEvent>(
    request,
    { source: 'payments', secret: process.env.PAYMENTS_WEBHOOK_SECRET },
    async (event, client) => {
      if (event.type !== 'payment.succeeded') return `not handled: ${event.type}`;
      const { rowCount } = await client.query(
        "UPDATE orders SET status = 'paid' WHERE id = $1 AND status = 'pending'", [event.orderId]);
      if (rowCount === 0) return 'no pending order'; // money without an order: saved for a person to look at
    },
  );
}
```

- When an event changes nothing, return the reason: it is saved in the column `ignored`, next to the `payload`, and the sender gets 200. Review those rows.
- If the effect throws, the answer is 500, nothing is saved, and the next delivery runs it. Throw only for what a new delivery can solve.
- A repeat (same id and content) gets 200 with `duplicate: true` and no effect. The same id with other content is another event and runs, so that a success after a failure is not lost. Make the effect depend on the current state, as above.
- If the sender changes a field in each delivery, such as an attempt number, use `verify` and `processOnce`, and pass the payload without that field: otherwise each delivery runs.
- The names of the headers, the unit of the timestamp and the tolerance are constants at the top of the file: set them to what the sender documents.
- Only the `id` of the event is validated. Check the other fields in the effect. In it, use only its `client`, never `pool`.
- `verify`, `processOnce` and `sign` can also be used apart when the id comes in a header.

It does not include: the order of events (they can arrive out of order), a limit of body size, or two secrets at once during a rotation.
