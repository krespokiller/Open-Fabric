// Endpoint: payment events from the provider.
import { createHash } from 'node:crypto';
import { lockBooking } from './bookings';
import { tx } from './db';
import { HttpError, err, handle, json, parseObject, readRaw } from './http';
import { decidePayment, type PaymentAction, type PaymentEvent } from './payments';
import { verifySignature } from './signature';
import { integer, isUuid, text } from './validate';

export const paymentsWebhook = handle(async (req: Request) => {
  const raw = await readRaw(req);
  const header = (name: string) => req.headers.get(name) ?? '';
  if (!verifySignature(raw, header('x-timestamp'), header('x-signature'), process.env.WEBHOOK_SECRET, new Date())) {
    throw new HttpError(401, 'INVALID_SIGNATURE');
  }
  const body = parseObject(raw);
  const eventId = text(body.id, 'id', 200);
  const type = text(body.type, 'type', 100);
  if (type !== 'charge.succeeded' && type !== 'charge.failed') return json({ ok: true, outcome: 'ignored' });
  const ref = text(typeof body.order_id === 'number' ? String(body.order_id) : body.order_id, 'order_id', 200);
  const event: PaymentEvent = {
    type,
    amountMinor: type === 'charge.failed' ? null : integer(body.amount_minor, 'amount_minor', 0, Number.MAX_SAFE_INTEGER),
  };
  const contentHash = createHash('sha256').update(JSON.stringify([ref, event])).digest('hex');

  // The event and its effect are saved together, so an event counts once. A simultaneous repeat waits at the insert.
  const outcome = await tx(async (c) => {
    await c.query(
      `INSERT INTO booking_payment_events (id, content_hash, type, booking_ref, amount_minor)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
      [eventId, contentHash, type, ref, event.amountMinor],
    );
    const { rows } = await c.query(
      'SELECT outcome FROM booking_payment_events WHERE id = $1 AND content_hash = $2 FOR UPDATE',
      [eventId, contentHash],
    );
    const before = rows[0].outcome;
    // An event that could not be applied is looked at again when it is repeated.
    if (before && before !== 'amount_mismatch' && before !== 'unknown_booking') return 'duplicate';

    const b = isUuid(ref) ? await lockBooking(c, ref) : null;
    const action: PaymentAction | 'unknown_booking' = b ? decidePayment(b, event) : 'unknown_booking';
    if (action === 'released') await c.query("UPDATE bookings SET status = 'failed' WHERE id = $1", [b.id]);
    if (action === 'confirmed') await c.query("UPDATE bookings SET paid_at = now(), status = 'confirmed' WHERE id = $1", [b.id]);
    if (action === 'refund_due') await c.query('UPDATE bookings SET paid_at = now(), refund_minor = deposit_minor WHERE id = $1', [b.id]);
    await c.query('UPDATE booking_payment_events SET outcome = $3 WHERE id = $1 AND content_hash = $2', [eventId, contentHash, action]);
    return action;
  });

  // Both stay in the table of events. Somebody has to look at them with the provider.
  if (outcome === 'unknown_booking' || outcome === 'amount_mismatch') console.error(`payment event ${eventId} for ${ref}: ${outcome}`);
  if (outcome === 'unknown_booking') return err(404, 'BOOKING_NOT_FOUND');
  if (outcome === 'amount_mismatch') return err(422, 'AMOUNT_MISMATCH');
  return json({ ok: true, outcome });
});
