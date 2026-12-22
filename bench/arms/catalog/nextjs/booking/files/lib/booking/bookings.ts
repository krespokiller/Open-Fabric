// Endpoints: create, read, list and cancel a booking.
// Lock order in every transaction: idempotency key or event, then resource, then booking. Keep it and there are no deadlocks.
import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { refundOnCancel } from './cancellation';
import { pool, tx } from './db';
import { HttpError, handle, json, readJson, requireCaller, requireCustomer } from './http';
import { depositMinor, priceMinor } from './pricing';
import { requestCharge } from './provider';
import { HOLD_MINUTES, blockedUntil, slotProblem } from './slots';
import { instant, integer, isUuid } from './validate';

// state is the status that people see: a hold past its time is over, although its row changes only when the slot is taken.
const SELECT_BOOKING = `
  SELECT b.*, CASE WHEN b.status = 'pending' AND b.hold_expires_at <= now() THEN 'expired' ELSE b.status END AS state,
    (SELECT COALESCE(SUM(r.amount_minor), 0)::bigint FROM booking_refunds r WHERE r.booking_id = b.id) AS refund_minor
  FROM bookings b`;

const view = (b: any) => ({
  id: b.id, resource_id: b.resource_id, customer_id: b.customer_id, starts_at: b.starts_at, ends_at: b.ends_at, status: b.state,
  price_minor: b.price_minor, deposit_minor: b.deposit_minor, deposit_paid: b.paid_at !== null, refund_minor: b.refund_minor,
  hold_expires_at: b.state === 'pending' ? b.hold_expires_at : null, created_at: b.created_at,
});

async function load(id: string, db: { query: PoolClient['query'] } = pool): Promise<any> {
  return (await db.query(`${SELECT_BOOKING} WHERE b.id = $1`, [id])).rows[0];
}

// Locks the resource and then the booking. A booking never changes resource, so reading it first is safe.
export async function lockBooking(c: PoolClient, id: string): Promise<any | null> {
  await c.query('SELECT 1 FROM booking_resources WHERE id = (SELECT resource_id FROM bookings WHERE id = $1) FOR NO KEY UPDATE', [id]);
  return (await c.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [id])).rows[0] ?? null;
}

// Writes down money to return. The unique key makes it once per charge.
export async function oweRefund(c: PoolClient, bookingId: string, chargeId: string | null, amountMinor: number, reason: string) {
  if (amountMinor <= 0) return;
  await c.query(
    'INSERT INTO booking_refunds (booking_id, charge_id, amount_minor, reason) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING',
    [bookingId, chargeId ?? '', amountMinor, reason],
  );
}

type Input = { resourceId: number; startsAt: Date; endsAt: Date };

// Everything the client can choose. The idempotency check compares this object, so add new fields here.
const parseInput = (b: Record<string, unknown>): Input => ({
  resourceId: integer(b.resource_id, 'resource_id', 1, Number.MAX_SAFE_INTEGER),
  startsAt: instant(b.starts_at, 'starts_at'),
  endsAt: instant(b.ends_at, 'ends_at'),
});

async function reserve(c: PoolClient, id: string, customerId: number, input: Input) {
  const { rows } = await c.query('SELECT * FROM booking_resources WHERE id = $1 FOR NO KEY UPDATE', [input.resourceId]);
  if (!rows.length) throw new HttpError(404, 'RESOURCE_NOT_FOUND');
  const problem = slotProblem(input.startsAt, input.endsAt, new Date());
  if (problem) throw new HttpError(422, problem);

  const price = priceMinor(rows[0].price_per_hour_minor, (input.endsAt.getTime() - input.startsAt.getTime()) / 60_000);
  const deposit = depositMinor(price);
  const range = [input.resourceId, input.startsAt, blockedUntil(input.endsAt)];
  // Holds that nobody paid in time give the slot back here, when somebody wants it. No background job is needed.
  await c.query(
    `UPDATE bookings SET status = 'expired'
     WHERE resource_id = $1 AND status = 'pending' AND hold_expires_at <= now() AND blocked && tstzrange($2, $3)`,
    range,
  );
  // When the slot is taken, the constraint refuses this insert and handle() answers 409 SLOT_TAKEN.
  await c.query(
    `INSERT INTO bookings (id, customer_id, resource_id, starts_at, ends_at, blocked, status, price_minor, deposit_minor, hold_expires_at)
     VALUES ($4, $5, $1, $2, $6, tstzrange($2, $3), $7, $8, $9, now() + make_interval(mins => $10))`,
    [...range, id, customerId, input.endsAt, deposit > 0 ? 'pending' : 'confirmed', price, deposit, HOLD_MINUTES],
  );
}

export const createBooking = handle(async (req: Request) => {
  const customerId = await requireCustomer(req);
  const key = req.headers.get('idempotency-key') ?? '';
  if (!key || key.length > 200) throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED');
  const input = parseInput(await readJson(req));
  const request = JSON.stringify(input);

  // The key, the slot and the booking are saved together or not at all. A refused request does not use up its key.
  const id = await tx(async (c) => {
    const newId = randomUUID();
    const claimed = await c.query(
      'INSERT INTO booking_keys (customer_id, key, request, booking_id) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING',
      [customerId, key, request, newId],
    ); // a simultaneous repeat waits here until the first one ends
    if (claimed.rowCount) {
      await reserve(c, newId, customerId, input);
      return newId;
    }
    const { rows } = await c.query('SELECT request, booking_id FROM booking_keys WHERE customer_id = $1 AND key = $2', [customerId, key]);
    if (rows[0].request !== request) throw new HttpError(422, 'IDEMPOTENCY_KEY_REUSED');
    // The customer is back for a booking that was never charged. If nobody took the slot, hold it again.
    await c.query(
      `UPDATE bookings SET hold_expires_at = now() + make_interval(mins => $2)
       WHERE id = $1 AND status = 'pending' AND charge_id IS NULL AND hold_expires_at <= now() AND starts_at > now()`,
      [rows[0].booking_id, HOLD_MINUTES],
    );
    return rows[0].booking_id as string;
  });

  // The provider is called with no transaction open and no connection taken.
  let b = await load(id);
  if (b.state === 'pending' && !b.charge_id) {
    const charge = await requestCharge(id, b.deposit_minor);
    if (charge.result === 'charged') {
      await pool.query('UPDATE bookings SET charge_id = COALESCE(charge_id, $2) WHERE id = $1', [id, charge.chargeId]);
    } else if (charge.result === 'declined') {
      await pool.query("UPDATE bookings SET status = 'payment_failed' WHERE id = $1 AND status = 'pending' AND charge_id IS NULL", [id]);
    }
    b = await load(id);
    // Not accepted yet: the same key asks again, and the hold ends by itself if the customer does not come back.
    if (b.state === 'pending' && !b.charge_id) return json({ error: 'PAYMENT_PROVIDER_UNAVAILABLE', booking_id: id }, 502);
  }
  if (b.charge_id || b.paid_at || b.deposit_minor === 0) return json(view(b), 201); // a repeat gets the booking as it is now
  if (b.state === 'payment_failed') return json({ error: 'PAYMENT_DECLINED', booking_id: id }, 402);
  return json({ error: 'BOOKING_CLOSED', booking_id: id }, 409); // cancelled or lost before it was charged
});

export const getBooking = handle(async (req: Request, id: string) => {
  const caller = await requireCaller(req);
  const b = isUuid(id) ? await load(id) : null;
  // Another customer's booking looks the same as one that does not exist.
  if (!b || (caller.role === 'customer' && b.customer_id !== caller.id)) throw new HttpError(404, 'NOT_FOUND');
  return json(view(b));
});

// The newest 100: the customer's own, or everyone's for the admin.
export const listBookings = handle(async (req: Request) => {
  const caller = await requireCaller(req);
  const { rows } = await pool.query(
    `${SELECT_BOOKING} WHERE $1::bigint IS NULL OR b.customer_id = $1 ORDER BY b.created_at DESC, b.id LIMIT 100`,
    [caller.role === 'customer' ? caller.id : null],
  );
  return json({ bookings: rows.map(view) });
});

export const cancelBooking = handle(async (req: Request, id: string) => {
  const caller = await requireCaller(req);
  if (!isUuid(id)) throw new HttpError(404, 'NOT_FOUND');
  const b = await tx(async (c) => {
    const locked = await lockBooking(c, id);
    if (!locked || (caller.role === 'customer' && locked.customer_id !== caller.id)) throw new HttpError(404, 'NOT_FOUND');
    if (locked.status === 'pending' || locked.status === 'confirmed') {
      const paidMinor = locked.paid_at ? locked.deposit_minor : 0;
      const refund = refundOnCancel({ paidMinor, startsAt: locked.starts_at, by: caller.role }, new Date());
      if (refund === null) throw new HttpError(409, 'TOO_LATE_TO_CANCEL');
      await c.query("UPDATE bookings SET status = 'cancelled' WHERE id = $1", [id]);
      if (refund > 0) await oweRefund(c, id, locked.charge_id, refund, 'cancelled');
    } else if (locked.status !== 'cancelled') {
      throw new HttpError(409, 'NOT_CANCELLABLE'); // expired or failed: there is nothing to cancel
    }
    return load(id, c); // cancelling twice answers the same
  });
  return json(view(b));
});
