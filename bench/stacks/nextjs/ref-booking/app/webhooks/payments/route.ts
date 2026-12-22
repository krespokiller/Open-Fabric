import { applyEvent } from '@/lib/bookings';
import { json, open, rawBody } from '@/lib/http';
import { readEvent } from '@/lib/payments';

export const POST = open(async (req) => {
  const event = readEvent(req.headers, await rawBody(req));
  if (event) await applyEvent(event);
  return json({ received: true });
});
