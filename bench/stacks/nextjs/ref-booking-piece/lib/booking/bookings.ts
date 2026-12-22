// Endpoints: create, read, list and cancel a booking.
// Lock order in every transaction: idempotency key or event, then room, then customer, then booking. Keep it and there are no deadlocks.
import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { refundOnCancel } from './cancellation';
import { LAPSED, pool, tx } from './db';
import { HttpError, handle, json, readJson, requireCaller, requireCustomer } from './http';
import { fromLocal, toLocal } from './opening';
import { depositMinor, totalMinor } from './pricing';
import { requestCharge } from './provider';
import { HOLD_MINUTES, MAX_HOURS_PER_DAY, MAX_MINUTES, MIN_MINUTES, blockedUntil, slotProblem } from './slots';
import { instant, integer, isUuid } from './validate';

// state is the status that people see.
const SELECT_BOOKING = `SELECT *, CASE WHEN ${LAPSED} THEN 'failed' ELSE status END AS state FROM bookings`;

const view = (b: any) => ({
  id: b.id, room_id: b.room_id, start: b.starts_at.toISOString().replace('.000Z', 'Z'), hours: b.hours, status: b.state,
  total_minor: b.total_minor, deposit_minor: b.deposit_minor, refund_minor: b.refund_minor,
});

async function load(id: string, db: { query: PoolClient['query'] } = pool): Promise<any> {
  return (await db.query(`${SELECT_BOOKING} WHERE id = $1`, [id])).rows[0];
}

// Locks the room and then the booking. A booking never changes room, so reading it first is safe.
export async function lockBooking(c: PoolClient, id: string): Promise<any | null> {
  await c.query('SELECT 1 FROM booking_rooms WHERE id = (SELECT room_id FROM bookings WHERE id = $1) FOR NO KEY UPDATE', [id]);
  return (await c.query(`${SELECT_BOOKING} WHERE id = $1 FOR UPDATE`, [id])).rows[0] ?? null;
}

type Input = { roomId: number; startsAt: Date; hours: number };

// Everything the client can choose. The idempotency check compares this object, so add new fields here.
const parseInput = (b: Record<string, unknown>): Input => ({
  roomId: integer(b.room_id, 'room_id', 1, Number.MAX_SAFE_INTEGER),
  startsAt: instant(b.start, 'start'),
  hours: integer(b.hours, 'hours', MIN_MINUTES / 60, MAX_MINUTES / 60),
});

async function reserve(c: PoolClient, id: string, customerId: number, input: Input) {
  const { rows } = await c.query('SELECT * FROM booking_rooms WHERE id = $1 FOR NO KEY UPDATE', [input.roomId]);
  if (!rows.length) throw new HttpError(404, 'ROOM_NOT_FOUND');
  const endsAt = new Date(input.startsAt.getTime() + input.hours * 3_600_000);
  const problem = slotProblem(input.startsAt, endsAt, new Date());
  if (problem) throw new HttpError(422, problem);

  // One booking at a time per customer, so that two at once in different rooms cannot pass the limit of hours together.
  await c.query('SELECT 1 FROM booking_customers WHERE id = $1 FOR NO KEY UPDATE', [customerId]);

  const local = toLocal(input.startsAt);
  const total = totalMinor(rows[0].hourly_price_minor, local.minutes / 60, input.hours);
  const range = [input.roomId, input.startsAt, blockedUntil(endsAt)];
  const dayOfCustomer = 'customer_id = $1 AND starts_at >= $2 AND starts_at < $3';
  const sameDay = [customerId, fromLocal(local.date, 0), fromLocal(local.date, 24 * 60)];
  // Holds past their time give the room and the hours back here, when somebody needs them. No background job is needed.
  await c.query(
    `UPDATE bookings SET status = 'failed' WHERE id IN (
       SELECT id FROM bookings WHERE ${LAPSED} AND ((room_id = $4 AND blocked && tstzrange($5, $6)) OR (${dayOfCustomer}))
       ORDER BY id FOR UPDATE)`,
    [...sameDay, ...range],
  );
  const { rows: [{ booked }] } = await c.query(
    `SELECT COALESCE(SUM(hours), 0)::bigint AS booked FROM bookings WHERE ${dayOfCustomer} AND status IN ('pending', 'confirmed')`,
    sameDay,
  );
  if (booked + input.hours > MAX_HOURS_PER_DAY) throw new HttpError(409, 'DAILY_LIMIT');
  // When the room is taken, the constraint refuses this insert and handle() answers 409 ROOM_TAKEN.
  await c.query(
    `INSERT INTO bookings (id, customer_id, room_id, starts_at, hours, blocked, status, total_minor, deposit_minor, hold_expires_at)
     VALUES ($4, $5, $1, $2, $6, tstzrange($2, $3), 'pending', $7, $8, now() + make_interval(mins => $9))`,
    [...range, id, customerId, input.hours, total, depositMinor(total), HOLD_MINUTES],
  );
}

export const createBooking = handle(async (req: Request) => {
  const customerId = await requireCustomer(req);
  const key = req.headers.get('idempotency-key') ?? '';
  if (!key || key.length > 200) throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED');
  const input = parseInput(await readJson(req));
  const request = JSON.stringify(input);

  // The key, the room and the booking are saved together or not at all. A refused request does not use up its key.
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
    // The customer is back for a booking that was never charged. If nobody needed the room or the hours, hold them again.
    await c.query(
      `UPDATE bookings SET hold_expires_at = now() + make_interval(mins => $2)
       WHERE id = $1 AND ${LAPSED} AND starts_at > now()`,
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
      await pool.query("UPDATE bookings SET status = 'failed' WHERE id = $1 AND status = 'pending' AND charge_id IS NULL", [id]);
    }
    b = await load(id);
    // Not accepted yet: the same key asks again, and the hold ends by itself if the customer does not come back.
    if (b.state === 'pending' && !b.charge_id) return json({ error: 'PAYMENT_PROVIDER_UNAVAILABLE', booking_id: id }, 502);
  }
  if (b.charge_id || b.paid_at) return json(view(b), 201); // a repeat gets the booking as it is now
  if (b.state === 'failed') return json({ error: 'PAYMENT_FAILED', booking_id: id }, 402);
  return json({ error: 'BOOKING_CLOSED', booking_id: id }, 409); // cancelled before it was charged
});

export const getBooking = handle(async (req: Request, id: string) => {
  const caller = await requireCaller(req);
  const b = isUuid(id) ? await load(id) : null;
  // Another customer's booking looks the same as one that does not exist.
  if (!b || (caller.role === 'customer' && b.customer_id !== caller.id)) throw new HttpError(404, 'NOT_FOUND');
  return json(view(b));
});

// All the bookings of the customer, whatever their status.
export const listBookings = handle(async (req: Request) => {
  const customerId = await requireCustomer(req);
  const { rows } = await pool.query(`${SELECT_BOOKING} WHERE customer_id = $1 ORDER BY starts_at, created_at, id`, [customerId]);
  return json({ bookings: rows.map(view) });
});

export const cancelBooking = handle(async (req: Request, id: string) => {
  const caller = await requireCaller(req);
  if (!isUuid(id)) throw new HttpError(404, 'NOT_FOUND');
  const b = await tx(async (c) => {
    const locked = await lockBooking(c, id);
    if (!locked || (caller.role === 'customer' && locked.customer_id !== caller.id)) throw new HttpError(404, 'NOT_FOUND');
    if (locked.state === 'pending' || locked.state === 'confirmed') {
      const paidMinor = locked.paid_at ? locked.deposit_minor : 0;
      const refund = refundOnCancel({ paidMinor, startsAt: locked.starts_at, by: caller.role }, new Date());
      if (refund === null) throw new HttpError(409, 'TOO_LATE_TO_CANCEL');
      await c.query("UPDATE bookings SET status = 'cancelled', refund_minor = $2 WHERE id = $1", [id, refund]);
    } else if (locked.state !== 'cancelled') {
      throw new HttpError(409, 'NOT_CANCELLABLE'); // failed: there is nothing to cancel
    }
    return load(id, c); // cancelling twice answers the same
  });
  return json(view(b));
});
