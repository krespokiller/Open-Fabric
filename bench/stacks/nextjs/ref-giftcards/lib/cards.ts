import { randomInt, randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Caller } from './auth';
import { pool, transaction, type Db } from './db';
import { conflict, notFound, type Fields } from './http';
import { ASKING_SECONDS, providerDown, requestCharge, wrongAmount, type ChargeEvent } from './payments';
import { asId, day, integer } from './validate';

// Lock order everywhere: customer, card. Every change of a balance or of a last day happens with the card locked.

const MIN_AMOUNT = 1_000;
const MAX_AMOUNT = 50_000;
const DAILY_LIMIT = 100_000;
const BONUS_FROM = 10_000;
const VALID_DAYS = 365;

export const TODAY = `(clock_timestamp() AT TIME ZONE 'UTC')::date`;
const EXPIRED = `(status = 'active' AND expires_on < ${TODAY})`;
// The cards that count for the daily limit: all the ordered ones but the failed, and the ones we are asking a charge for.
const COUNTS = `(status <> 'failed' AND (asked OR asking_until > clock_timestamp()))`;

type Row = {
  id: string; customer_id: string; status: 'pending' | 'active' | 'failed' | 'expired';
  amount_minor: number; bonus_minor: number; balance_minor: number; code: string | null; expires_on: string | null;
  asked: boolean; counts: boolean;
};
const COLUMNS = `id, customer_id, CASE WHEN ${EXPIRED} THEN 'expired' ELSE status END AS status, amount_minor, bonus_minor,
  balance_minor, code, expires_on, asked, ${COUNTS} AS counts`;

const present = ({ id, status, amount_minor, bonus_minor, balance_minor, code, expires_on }: Row) => ({
  id, status, amount_minor, bonus_minor, balance_minor, code, expires_on,
});

export const lockCustomer = (db: Db, id: string) =>
  db.query('SELECT 1 FROM customers WHERE id = $1 FOR NO KEY UPDATE', [id]);

export async function buyCard(customerId: string, key: string, fields: Fields) {
  const amount = integer(fields, 'amount_minor', MIN_AMOUNT, MAX_AMOUNT);
  const bonus = amount >= BONUS_FROM ? Math.floor(amount / 10) : 0;
  const attempt = randomUUID();

  // First take part of the daily limit, then ask for the charge with no transaction open, then record that it was asked.
  const { row, next } = await transaction(async (db) => {
    await lockCustomer(db, customerId);
    const found = await db.query(
      `SELECT ${COLUMNS} FROM cards WHERE customer_id = $1 AND idempotency_key = $2`,
      [customerId, key],
    );
    const earlier: Row | undefined = found.rows[0];
    if (earlier) {
      if (earlier.amount_minor !== amount) throw conflict('KEY_REUSED', 'This Idempotency-Key was used for a different purchase');
      if (earlier.asked) return { row: earlier, next: 'answer' as const };
      if (earlier.counts) return { row: earlier, next: 'wait' as const };
    }

    const { rows } = await db.query(
      `SELECT today, (SELECT coalesce(sum(amount_minor), 0)::bigint FROM cards WHERE customer_id = $1 AND ordered_on = today AND ${COUNTS}) AS ordered
       FROM (SELECT ${TODAY} AS today) AS clock`,
      [customerId],
    );
    if (rows[0].ordered + amount > DAILY_LIMIT) {
      throw conflict('DAILY_LIMIT', 'A customer can buy cards for at most 1,000.00 euros in one day');
    }
    const saved = await db.query(
      `INSERT INTO cards (customer_id, idempotency_key, ordered_on, amount_minor, bonus_minor, attempt, asking_until)
       VALUES ($1, $2, $3, $4, $5, $6, clock_timestamp() + make_interval(secs => $7))
       ON CONFLICT (customer_id, idempotency_key)
       DO UPDATE SET ordered_on = excluded.ordered_on, attempt = excluded.attempt, asking_until = excluded.asking_until
       RETURNING ${COLUMNS}`,
      [customerId, key, rows[0].today, amount, bonus, attempt, ASKING_SECONDS],
    );
    return { row: saved.rows[0] as Row, next: 'ask' as const };
  });

  if (next === 'answer') return present(row);
  if (next === 'wait') return present(await waitForAnswer(row.id));

  const chargeId = await requestCharge(row.id, row.amount_minor);
  const asked = chargeId === null ? await release(row.id, attempt) : await recordCharge(row, attempt, chargeId);
  if (!asked) throw providerDown();
  return present(asked);
}

// Another request with the same key is asking for the charge: its result is ours too.
async function waitForAnswer(id: string): Promise<Row> {
  for (;;) {
    await sleep(100);
    const { rows } = await pool.query(`SELECT ${COLUMNS} FROM cards WHERE id = $1`, [id]);
    if (rows[0].asked) return rows[0];
    if (!rows[0].counts) throw providerDown();
  }
}

// Both return the card when it counts as asked. The provider's event can arrive before its answer, or without it.
async function release(id: string, attempt: string): Promise<Row | undefined> {
  await pool.query('UPDATE cards SET asking_until = NULL WHERE id = $1 AND attempt = $2 AND NOT asked', [id, attempt]);
  return (await pool.query(`SELECT ${COLUMNS} FROM cards WHERE id = $1 AND asked`, [id])).rows[0];
}

async function recordCharge(row: Row, attempt: string, chargeId: string): Promise<Row | undefined> {
  return transaction(async (db) => {
    await lockCustomer(db, row.customer_id);
    // If our time to ask ran out, the limit may be used by another card by now: then the event decides.
    const { rows } = await db.query(
      `UPDATE cards SET asked = true, charge_id = $3, asking_until = NULL
       WHERE id = $1 AND (asked OR (attempt = $2 AND asking_until > clock_timestamp())) RETURNING ${COLUMNS}`,
      [row.id, attempt, chargeId],
    );
    return rows[0];
  });
}

// Somebody else's card answers the same as one that does not exist.
export async function getCard(caller: Caller, id: string) {
  const uuid = asId(id);
  const row: Row | undefined = uuid
    ? (await pool.query(`SELECT ${COLUMNS} FROM cards WHERE id = $1 AND asked`, [uuid])).rows[0]
    : undefined;
  if (!row || (caller.role === 'customer' && row.customer_id !== caller.id)) throw notFound('Card');
  return present(row);
}

export async function moveLastDay(id: string, fields: Fields) {
  const expiresOn = day(fields.expires_on, 'expires_on');
  const uuid = asId(id);
  if (!uuid) throw notFound('Card');
  return transaction(async (db) => {
    const card = (await db.query('SELECT status FROM cards WHERE id = $1 AND asked FOR UPDATE', [uuid])).rows[0];
    if (!card) throw notFound('Card');
    if (card.status !== 'active') throw conflict('NOT_PAID', 'The card has not been paid');
    const { rows } = await db.query(`UPDATE cards SET expires_on = $2 WHERE id = $1 RETURNING ${COLUMNS}`, [uuid, expiresOn]);
    return present(rows[0]);
  });
}

// Letters and digits that are not confused when somebody copies them by hand. 16 of them cannot be guessed.
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () =>
  Array.from({ length: 16 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('').replace(/(.{4})(?!$)/g, '$1-');

// The code as we store it, or null when it cannot be one of ours.
export function normalizeCode(code: string) {
  const normalized = code.trim().toUpperCase();
  return /^[2-9A-Z]{4}(-[2-9A-Z]{4}){3}$/.test(normalized) ? normalized : null;
}

export async function getBalance(code: string) {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM cards WHERE code = $1`, [normalizeCode(code)]);
  if (!rows[0]) throw notFound('Card');
  const { status, balance_minor, expires_on } = rows[0] as Row;
  return { status, balance_minor, expires_on };
}

// Applies what the provider says about a charge. A paid card stays paid, so a repeated event, or a failure that
// arrives after the success, changes nothing. A success always counts: the customer has paid, so they get their card,
// also when we had told them that the purchase did not go through.
export async function applyEvent(event: ChargeEvent) {
  const id = asId(event.orderId);
  if (!id) throw notFound('Card');
  await transaction(async (db) => {
    const card = (await db.query('SELECT status, amount_minor FROM cards WHERE id = $1 FOR UPDATE', [id])).rows[0];
    if (!card) throw notFound('Card');
    if (event.amountMinor !== card.amount_minor) throw wrongAmount(event, card.amount_minor);
    if (card.status === 'active') return;
    if (event.type === 'charge.failed') {
      await db.query(`UPDATE cards SET status = 'failed', asked = true, asking_until = NULL WHERE id = $1`, [id]);
      return;
    }
    await db.query(
      `UPDATE cards SET status = 'active', balance_minor = amount_minor + bonus_minor, code = $2,
         expires_on = ${TODAY} + ${VALID_DAYS}, paid_at = clock_timestamp(), asked = true, asking_until = NULL
       WHERE id = $1`,
      [id, newCode()],
    );
  });
}

// One statement, so that all the figures are of the same moment:
// sold + bonus = spent + outstanding + expired.
export async function report() {
  const { rows } = await pool.query(
    `SELECT coalesce(sum(amount_minor), 0)::bigint AS sold_minor,
            coalesce(sum(bonus_minor), 0)::bigint AS bonus_minor,
            (SELECT coalesce(sum(amount_minor - given_back_minor), 0)::bigint FROM spends) AS spent_minor,
            coalesce(sum(balance_minor) FILTER (WHERE NOT expired), 0)::bigint AS outstanding_minor,
            coalesce(sum(balance_minor) FILTER (WHERE expired), 0)::bigint AS expired_minor
     FROM (SELECT amount_minor, bonus_minor, balance_minor, ${EXPIRED} AS expired FROM cards WHERE status = 'active') AS paid`,
  );
  return rows[0];
}
