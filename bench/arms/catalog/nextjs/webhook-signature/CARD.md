Receives webhooks signed with HMAC-SHA256 of `<timestamp>.<raw body>`. It refuses a wrong signature or a timestamp more than 5 minutes away (401), and processes each event id once: the id is recorded (table `processed_webhooks`) in the same transaction as the effect.

```ts
import { receiveWebhook } from '@/lib/webhook-signature';

type PaymentEvent = { id: string; type: string; orderId: string };

export async function POST(request: Request) {
  return receiveWebhook<PaymentEvent>(
    request,
    { source: 'payments', secret: process.env.PAYMENTS_WEBHOOK_SECRET },
    async (event, client) => {
      await client.query("UPDATE orders SET status = 'paid' WHERE id = $1", [event.orderId]);
    },
  );
}
```

- A repeat gets 200 with `duplicate: true` and no effect. If the effect throws, the answer is 500, nothing is saved, and the next delivery runs it.
- The names of the headers, the unit of the timestamp and the tolerance are constants at the top of the file: set them to what the sender documents.
- Only the `id` of the event is validated. Check the other fields in the effect. In it, use only its `client`, never `pool`.
- `verify`, `processOnce` and `sign` can be used apart, for example when the id comes in a header.

It does not include: the order of events (they can arrive out of order), a limit of body size, or two secrets at once during a rotation.
