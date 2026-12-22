import { createApiKey, type Caller } from './auth';
import { pool, transaction, type Db } from './db';
import { conflict, notFound, type Fields } from './http';
import { MAX_CASH } from './rules';
import { asId, integer, text } from './validate';

export async function createCourier(fields: Fields) {
  const { apiKey, hash } = createApiKey();
  const { rows } = await pool.query(
    'INSERT INTO couriers (name, phone, api_key_hash) VALUES ($1, $2, $3) RETURNING id, name, phone',
    [text(fields, 'name', 200), text(fields, 'phone', 50), hash],
  );
  return { ...rows[0], api_key: apiKey };
}

// What a courier has: deliveries in hand, and the cash and fees of the finished ones that no settlement covers.
export async function accountOf(db: Db, courierId: string) {
  const { rows } = await db.query(
    `SELECT count(*) FILTER (WHERE status IN ('taken', 'picked_up')) AS in_hand,
            coalesce(sum(cash_minor) FILTER (WHERE status = 'delivered'), 0)::bigint AS cash_held_minor,
            coalesce(sum(fee_minor), 0)::bigint AS fees_due_minor
     FROM deliveries WHERE courier_id = $1 AND settlement_id IS NULL`,
    [courierId],
  );
  return rows[0] as { in_hand: number; cash_held_minor: number; fees_due_minor: number };
}

// Another courier's account answers the same as one that does not exist.
export async function getAccount(caller: Caller, id: string) {
  const uuid = asId(id);
  const exists =
    uuid &&
    (caller.role === 'admin' || caller.id === uuid) &&
    (await pool.query('SELECT 1 FROM couriers WHERE id = $1', [uuid])).rowCount;
  if (!exists) throw notFound('Courier');
  return accountOf(pool, uuid);
}

// Everything that changes the deliveries in hand or the money of a courier locks the courier first, then the delivery.
export async function lockCourier(db: Db, id: string) {
  // NO KEY: the foreign keys of the deliveries do not have to wait.
  if (!(await db.query('SELECT 1 FROM couriers WHERE id = $1 FOR NO KEY UPDATE', [id])).rowCount) throw notFound('Courier');
}

const SETTLEMENT = `id, deliveries, expected_minor, counted_minor, counted_minor - expected_minor AS difference_minor, fees_minor`;

export async function settle(courierId: string, key: string, fields: Fields) {
  const counted = integer(fields, 'counted_minor', 0, MAX_CASH);
  const uuid = asId(courierId);
  if (!uuid) throw notFound('Courier');
  return transaction(async (db) => {
    await lockCourier(db, uuid);
    const earlier = (await db.query(`SELECT ${SETTLEMENT}, courier_id FROM settlements WHERE idempotency_key = $1`, [key])).rows[0];
    if (earlier) {
      const { courier_id, ...settlement } = earlier;
      if (courier_id !== uuid || settlement.counted_minor !== counted) {
        throw conflict('KEY_REUSED', 'This Idempotency-Key was used for a different settlement');
      }
      return settlement;
    }

    const { rows } = await db.query(
      `SELECT count(*) AS deliveries, coalesce(sum(cash_minor) FILTER (WHERE status = 'delivered'), 0)::bigint AS expected,
              coalesce(sum(fee_minor), 0)::bigint AS fees
       FROM deliveries WHERE courier_id = $1 AND settlement_id IS NULL AND status IN ('delivered', 'failed')`,
      [uuid],
    );
    if (rows[0].deliveries === 0) throw conflict('NOTHING_TO_SETTLE', 'The courier has no finished deliveries to settle');
    // The same key for another courier at this moment breaks the unique key: the transaction runs again and finds it.
    const settlement = (
      await db.query(
        `INSERT INTO settlements (courier_id, idempotency_key, deliveries, expected_minor, counted_minor, fees_minor)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${SETTLEMENT}`,
        [uuid, key, rows[0].deliveries, rows[0].expected, counted, rows[0].fees],
      )
    ).rows[0];
    // The courier is locked, so these are the same deliveries that we have just added up.
    await db.query(
      `UPDATE deliveries SET settlement_id = $2 WHERE courier_id = $1 AND settlement_id IS NULL AND status IN ('delivered', 'failed')`,
      [uuid, settlement.id],
    );
    return settlement;
  });
}
