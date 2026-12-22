import type { Caller } from './auth';
import { accountOf, lockCourier } from './couriers';
import { pool, transaction, type Db } from './db';
import { conflict, invalid, notFound, type Fields } from './http';
import { CASH_LIMIT, MAX_CASH, MAX_DISTANCE, MAX_IN_HAND, fee, type Result } from './rules';
import { asId, day, formatTime, integer, text, time } from './validate';

// The clock of a phone can be a little ahead of ours.
const CLOCK_SKEW_MS = 5 * 60 * 1000;

type Row = {
  id: string; status: string; address: string; distance_m: number; cash_minor: number; deliver_by: Date;
  courier_id: string | null; finished_at: Date | null; fee_minor: number | null;
};

const present = (row: Row) => ({
  id: row.id,
  status: row.status,
  address: row.address,
  distance_m: row.distance_m,
  cash_minor: row.cash_minor,
  deliver_by: formatTime(row.deliver_by),
  courier_id: row.courier_id,
  finished_at: row.finished_at && formatTime(row.finished_at),
  fee_minor: row.fee_minor,
});

export async function createDelivery(key: string, fields: Fields) {
  const address = text(fields, 'address', 500);
  const distance = integer(fields, 'distance_m', 0, MAX_DISTANCE);
  const cash = integer(fields, 'cash_minor', 0, MAX_CASH);
  const deliverBy = time(fields.deliver_by, 'deliver_by');

  const inserted = await pool.query(
    `INSERT INTO deliveries (idempotency_key, address, distance_m, cash_minor, deliver_by) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (idempotency_key) DO NOTHING RETURNING *`,
    [key, address, distance, cash, deliverBy.toISOString()],
  );
  if (inserted.rows[0]) return present(inserted.rows[0]);

  const earlier: Row = (await pool.query('SELECT * FROM deliveries WHERE idempotency_key = $1', [key])).rows[0];
  const same =
    earlier.address === address &&
    earlier.distance_m === distance &&
    earlier.cash_minor === cash &&
    earlier.deliver_by.getTime() === deliverBy.getTime();
  if (!same) throw conflict('KEY_REUSED', 'This Idempotency-Key was used for a different delivery');
  return present(earlier);
}

export async function listOpen() {
  const { rows } = await pool.query(`SELECT * FROM deliveries WHERE status = 'open' ORDER BY deliver_by, position`);
  return rows.map(present);
}

// A courier sees the open deliveries and their own. The rest answer the same as one that does not exist.
const visible = (caller: Caller, row: Row) => caller.role === 'admin' || row.status === 'open' || row.courier_id === caller.id;

export async function getDelivery(caller: Caller, id: string) {
  const uuid = asId(id);
  const row: Row | undefined = uuid ? (await pool.query('SELECT * FROM deliveries WHERE id = $1', [uuid])).rows[0] : undefined;
  if (!row || !visible(caller, row)) throw notFound('Delivery');
  return present(row);
}

async function lockDelivery(db: Db, id: string): Promise<Row> {
  const uuid = asId(id);
  const row = uuid && (await db.query('SELECT * FROM deliveries WHERE id = $1 FOR UPDATE', [uuid])).rows[0];
  if (!row) throw notFound('Delivery');
  return row;
}

export async function take(courierId: string, id: string) {
  return transaction(async (db) => {
    await lockCourier(db, courierId);
    const row = await lockDelivery(db, id);
    if (row.status !== 'open') throw conflict('NOT_OPEN', 'The delivery is not open any more');
    const account = await accountOf(db, courierId);
    if (account.in_hand >= MAX_IN_HAND) throw conflict('TOO_MANY_IN_HAND', `You already have ${MAX_IN_HAND} deliveries in hand`);
    if (account.cash_held_minor >= CASH_LIMIT) throw conflict('TOO_MUCH_CASH', 'You hold too much cash: settle first');
    const { rows } = await db.query(`UPDATE deliveries SET status = 'taken', courier_id = $2 WHERE id = $1 RETURNING *`, [row.id, courierId]);
    return present(rows[0]);
  });
}

// Locks a delivery that the courier wants to move on, and checks that it is theirs and in the right status.
async function lockOwn(db: Db, courierId: string, id: string, status: string) {
  await lockCourier(db, courierId);
  const row = await lockDelivery(db, id);
  if (!visible({ role: 'courier', id: courierId }, row)) throw notFound('Delivery');
  if (row.status !== status) throw conflict('WRONG_STATUS', `The delivery is ${row.status}, not ${status}`);
  return row;
}

export async function pickUp(courierId: string, id: string) {
  return transaction(async (db) => {
    const row = await lockOwn(db, courierId, id, 'taken');
    const { rows } = await db.query(`UPDATE deliveries SET status = 'picked_up' WHERE id = $1 RETURNING *`, [row.id]);
    return present(rows[0]);
  });
}

export async function finish(courierId: string, id: string, fields: Fields) {
  const { result } = fields;
  if (result !== 'delivered' && result !== 'failed') throw invalid('result must be delivered or failed');
  const at = time(fields.at, 'at');
  if (at.getTime() > Date.now() + CLOCK_SKEW_MS) throw invalid('at cannot be in the future');
  return transaction(async (db) => {
    const row = await lockOwn(db, courierId, id, 'picked_up');
    const { rows } = await db.query(
      'UPDATE deliveries SET status = $2, finished_at = $3, fee_minor = $4 WHERE id = $1 RETURNING *',
      [row.id, result, at.toISOString(), fee(result satisfies Result, row.distance_m, at > row.deliver_by)],
    );
    return present(rows[0]);
  });
}

export async function cancel(id: string) {
  return transaction(async (db) => {
    const row = await lockDelivery(db, id);
    if (row.status !== 'open' && row.status !== 'taken') {
      throw conflict('NOT_CANCELLABLE', `A ${row.status} delivery cannot be cancelled`);
    }
    const { rows } = await db.query(`UPDATE deliveries SET status = 'cancelled' WHERE id = $1 RETURNING *`, [row.id]);
    return present(rows[0]);
  });
}

export async function report(dateText: string | null) {
  const date = day(dateText, 'date');
  const { rows } = await pool.query(
    `SELECT count(*) FILTER (WHERE status = 'delivered') AS delivered,
            count(*) FILTER (WHERE status = 'delivered' AND finished_at > deliver_by) AS late,
            count(*) FILTER (WHERE status = 'failed') AS failed,
            coalesce(sum(cash_minor) FILTER (WHERE status = 'delivered'), 0)::bigint AS cash_minor,
            coalesce(sum(fee_minor), 0)::bigint AS fees_minor
     FROM deliveries
     WHERE finished_at >= $1::date::timestamp AT TIME ZONE 'UTC' AND finished_at < ($1::date + 1)::timestamp AT TIME ZONE 'UTC'`,
    [date],
  );
  return { date, ...rows[0] };
}
