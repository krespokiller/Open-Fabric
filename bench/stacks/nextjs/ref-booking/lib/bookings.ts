import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Caller } from './auth';
import { pool, transaction, type Db } from './db';
import { conflict, invalid, notFound, type Fields } from './http';
import { ASKING_SECONDS, providerDown, requestCharge, wrongAmount, type ChargeEvent } from './payments';
import { HELD, heldInRoom } from './rooms';
import { FIRST_HOUR, LAST_HOUR, MAX_HOURS, fits, price, refund, type Slot } from './rules';
import { asId, day, formatTime, integer, time } from './validate';

// Lock order everywhere: customer, room, booking. Whatever makes a booking hold a room takes the first two locks;
// whatever only frees it takes just the third.

type Row = {
  id: string; customer_id: string; room_id: string; start_at: Date; day: string; hours: number;
  status: 'pending' | 'confirmed' | 'failed' | 'cancelled';
  total_minor: number; deposit_minor: number; refund_minor: number;
  asked: boolean; paid_at: Date | null; held: boolean; now: Date;
};
const COLUMNS = `*, ${HELD} AS held, clock_timestamp() AS now`;

const present = (row: Row) => ({
  id: row.id,
  room_id: row.room_id,
  start: formatTime(row.start_at),
  hours: row.hours,
  status: row.status,
  total_minor: row.total_minor,
  deposit_minor: row.deposit_minor,
  refund_minor: row.refund_minor,
});

const slotOf = (row: { start_at: Date; hours: number }): Slot => ({ hour: row.start_at.getUTCHours(), hours: row.hours });

async function lock(db: Db, table: 'customers' | 'rooms', id: string) {
  // NO KEY: the foreign keys of other people's bookings do not have to wait.
  return (await db.query(`SELECT * FROM ${table} WHERE id = $1 FOR NO KEY UPDATE`, [id])).rows[0];
}

// Why these hours cannot be held now, or null. The caller has locked the customer and the room.
async function obstacle(db: Db, wanted: { customer_id: string; room_id: string; start_at: Date; hours: number }) {
  const date = wanted.start_at.toISOString().slice(0, 10);
  const { rows } = await db.query(
    `SELECT clock_timestamp() AS now, coalesce(sum(hours), 0)::int AS hours FROM bookings WHERE customer_id = $1 AND day = $2 AND ${HELD}`,
    [wanted.customer_id, date],
  );
  if (wanted.start_at <= rows[0].now) return invalid('start must be in the future');
  if (!fits(slotOf(wanted), await heldInRoom(db, wanted.room_id, date))) {
    return conflict('ROOM_TAKEN', 'The room is not free at that time');
  }
  if (rows[0].hours + wanted.hours > MAX_HOURS) {
    return conflict('DAILY_LIMIT', `A customer can have at most ${MAX_HOURS} hours booked on the same day`);
  }
  return null;
}

function readRequest(fields: Fields) {
  const { room_id } = fields;
  if (typeof room_id !== 'string' && typeof room_id !== 'number') throw invalid('room_id must be the id of a room');
  const start = time(fields.start, 'start');
  const hours = integer(fields, 'hours', 1, MAX_HOURS);
  if (start.getTime() % 3_600_000 !== 0) throw invalid('start must be on the hour');
  if (start.getUTCHours() < FIRST_HOUR || start.getUTCHours() + hours > LAST_HOUR) {
    throw invalid('We open from 09:00 to 23:00');
  }
  return { room_id: asId(room_id), start_at: start, hours };
}

export async function createBooking(customerId: string, key: string, fields: Fields) {
  const request = readRequest(fields);
  const attempt = randomUUID();

  // First hold the room, then ask for the charge with no transaction open, then record that it was asked.
  const { row, next } = await transaction(async (db) => {
    await lock(db, 'customers', customerId);
    const found = await db.query(
      `SELECT ${COLUMNS} FROM bookings WHERE customer_id = $1 AND idempotency_key = $2`,
      [customerId, key],
    );
    const earlier: Row | undefined = found.rows[0];
    if (earlier) {
      const same =
        earlier.room_id === request.room_id &&
        earlier.start_at.getTime() === request.start_at.getTime() &&
        earlier.hours === request.hours;
      if (!same) throw conflict('KEY_REUSED', 'This Idempotency-Key was used for a different booking');
      if (earlier.asked) return { row: earlier, next: 'answer' as const };
      if (earlier.held) return { row: earlier, next: 'wait' as const };
    }

    const room = request.room_id && (await lock(db, 'rooms', request.room_id));
    if (!room) throw notFound('Room');
    const problem = await obstacle(db, { customer_id: customerId, room_id: room.id, start_at: request.start_at, hours: request.hours });
    if (problem) throw problem;

    const { total, deposit } = price(slotOf(request), room.hourly_price_minor);
    const saved = await db.query(
      `INSERT INTO bookings (customer_id, idempotency_key, room_id, start_at, day, hours, total_minor, deposit_minor, attempt, asking_until)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, clock_timestamp() + make_interval(secs => $10))
       ON CONFLICT (customer_id, idempotency_key) DO UPDATE SET attempt = excluded.attempt, asking_until = excluded.asking_until
       RETURNING ${COLUMNS}`,
      [customerId, key, room.id, request.start_at.toISOString(), request.start_at.toISOString().slice(0, 10), request.hours,
        total, deposit, attempt, ASKING_SECONDS],
    );
    return { row: saved.rows[0] as Row, next: 'ask' as const };
  });

  if (next === 'answer') return present(row);
  if (next === 'wait') return present(await waitForAnswer(row.id));

  const chargeId = await requestCharge(row.id, row.deposit_minor);
  const asked = chargeId === null ? await release(row.id, attempt) : await recordCharge(row, attempt, chargeId);
  if (!asked) throw providerDown();
  return present(asked);
}

// Another request with the same key is asking for the charge: its result is ours too.
async function waitForAnswer(id: string): Promise<Row> {
  for (;;) {
    await sleep(100);
    const { rows } = await pool.query(`SELECT ${COLUMNS} FROM bookings WHERE id = $1`, [id]);
    if (rows[0].asked) return rows[0];
    if (!rows[0].held) throw providerDown();
  }
}

// Both return the booking when it counts as asked. The provider's event can arrive before its answer, or without it.
async function release(id: string, attempt: string): Promise<Row | undefined> {
  await pool.query('UPDATE bookings SET asking_until = NULL WHERE id = $1 AND attempt = $2 AND NOT asked', [id, attempt]);
  return (await pool.query(`SELECT ${COLUMNS} FROM bookings WHERE id = $1 AND asked`, [id])).rows[0];
}

async function recordCharge(row: Row, attempt: string, chargeId: string): Promise<Row | undefined> {
  return transaction(async (db) => {
    await lock(db, 'customers', row.customer_id);
    await lock(db, 'rooms', row.room_id);
    // If our time to ask ran out, the room may be somebody else's by now: then the event decides.
    const { rows } = await db.query(
      `UPDATE bookings SET asked = true, charge_id = $3, asking_until = NULL
       WHERE id = $1 AND (asked OR (attempt = $2 AND asking_until > clock_timestamp())) RETURNING ${COLUMNS}`,
      [row.id, attempt, chargeId],
    );
    return rows[0];
  });
}

export async function listBookings(customerId: string) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNS} FROM bookings WHERE customer_id = $1 AND asked ORDER BY start_at, position`,
    [customerId],
  );
  return rows.map(present);
}

// Somebody else's booking answers the same as one that does not exist.
async function find(db: Db, caller: Caller, id: string, forUpdate = ''): Promise<Row> {
  const uuid = asId(id);
  const row = uuid && (await db.query(`SELECT ${COLUMNS} FROM bookings WHERE id = $1 AND asked ${forUpdate}`, [uuid])).rows[0];
  if (!row || (caller.role === 'customer' && row.customer_id !== caller.id)) throw notFound('Booking');
  return row;
}

export const getBooking = async (caller: Caller, id: string) => present(await find(pool, caller, id));

export async function cancelBooking(caller: Caller, id: string) {
  return transaction(async (db) => {
    const row = await find(db, caller, id, 'FOR UPDATE');
    const { now } = (await db.query('SELECT clock_timestamp() AS now')).rows[0];
    if (row.status !== 'pending' && row.status !== 'confirmed') {
      throw conflict('NOT_CANCELLABLE', `A ${row.status} booking cannot be cancelled`);
    }
    if (row.start_at <= now) throw conflict('ALREADY_STARTED', 'The booking has already started');
    const back = row.status === 'confirmed' ? refund(row.deposit_minor, row.start_at, now, caller.role === 'admin') : 0;
    const { rows } = await db.query(
      `UPDATE bookings SET status = 'cancelled', refund_minor = $2 WHERE id = $1 RETURNING ${COLUMNS}`,
      [row.id, back],
    );
    return present(rows[0]);
  });
}

// Applies what the provider says about a charge. Repeating an event changes nothing, whatever its id, and the first
// final answer stays. Money that arrives for a booking that cannot be used any more is recorded as paid and to give back.
export async function applyEvent(event: ChargeEvent) {
  const id = asId(event.orderId);
  if (!id) throw notFound('Booking');
  await transaction(async (db) => {
    const owner = (await db.query('SELECT customer_id, room_id FROM bookings WHERE id = $1', [id])).rows[0];
    if (!owner) throw notFound('Booking');
    await lock(db, 'customers', owner.customer_id);
    await lock(db, 'rooms', owner.room_id);
    const row: Row = (await db.query(`SELECT ${COLUMNS} FROM bookings WHERE id = $1 FOR UPDATE`, [id])).rows[0];
    if (event.amountMinor !== row.deposit_minor) throw wrongAmount(event, row.deposit_minor);

    if (event.type === 'charge.failed') {
      if (row.status === 'pending') {
        await db.query(`UPDATE bookings SET status = 'failed', asked = true, asking_until = NULL WHERE id = $1`, [id]);
      }
      return;
    }
    if (row.paid_at) return;
    // We told the customer that this one did not go through, but it was charged: it is theirs only if it still fits.
    const usable = row.status === 'pending' && (row.held || (await obstacle(db, row)) === null);
    const status = usable ? 'confirmed' : row.status === 'pending' ? 'cancelled' : row.status;
    await db.query(
      `UPDATE bookings SET status = $2, refund_minor = $3, paid_at = clock_timestamp(), asked = true, asking_until = NULL WHERE id = $1`,
      [id, status, usable ? 0 : row.deposit_minor],
    );
  });
}

export async function report(from: string | null, to: string | null) {
  const range = [day(from, 'from'), day(to, 'to')];
  if (range[0] > range[1]) throw invalid('from cannot be after to');
  const { rows } = await pool.query(
    `SELECT count(*) FILTER (WHERE status = 'confirmed') AS confirmed_bookings,
            coalesce(sum(hours) FILTER (WHERE status = 'confirmed'), 0)::bigint AS booked_hours,
            coalesce(sum(total_minor - deposit_minor) FILTER (WHERE status = 'confirmed'), 0)::bigint AS due_at_desk_minor,
            coalesce(sum(deposit_minor - refund_minor) FILTER (WHERE paid_at IS NOT NULL), 0)::bigint AS deposits_kept_minor
     FROM bookings WHERE day BETWEEN $1 AND $2`,
    range,
  );
  return rows[0];
}
