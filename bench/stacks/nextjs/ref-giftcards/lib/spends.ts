import type { Caller } from './auth';
import { TODAY, lockCustomer, normalizeCode } from './cards';
import { pool, transaction } from './db';
import { conflict, notFound, type Fields } from './http';
import { asId, integer, text } from './validate';

const EXTRA_DAYS = 30;

const COLUMNS = 'id, amount_minor, given_back_minor';

export async function spend(customerId: string, key: string, fields: Fields) {
  const code = normalizeCode(text(fields, 'code', 100));
  const amount = integer(fields, 'amount_minor', 1, Number.MAX_SAFE_INTEGER);
  return transaction(async (db) => {
    await lockCustomer(db, customerId);
    const earlier = (
      await db.query(
        `SELECT s.id, s.amount_minor, s.given_back_minor, c.code FROM spends s JOIN cards c ON c.id = s.card_id
         WHERE s.customer_id = $1 AND s.idempotency_key = $2`,
        [customerId, key],
      )
    ).rows[0];
    if (earlier) {
      const { code: usedCode, ...sameSpend } = earlier;
      if (usedCode !== code || sameSpend.amount_minor !== amount) {
        throw conflict('KEY_REUSED', 'This Idempotency-Key was used for a different spend');
      }
      return sameSpend;
    }

    const card = (await db.query('SELECT id FROM cards WHERE code = $1 FOR UPDATE', [code])).rows[0];
    if (!card) throw notFound('Card');
    const { balance_minor, expired } = (
      await db.query(`SELECT balance_minor, expires_on < ${TODAY} AS expired FROM cards WHERE id = $1`, [card.id])
    ).rows[0];
    if (expired) throw conflict('EXPIRED', 'The last day of the card has passed');
    if (amount > balance_minor) throw conflict('NOT_ENOUGH_BALANCE', 'The card does not have that much money');
    await db.query('UPDATE cards SET balance_minor = balance_minor - $2 WHERE id = $1', [card.id, amount]);
    const { rows } = await db.query(
      `INSERT INTO spends (card_id, customer_id, idempotency_key, amount_minor) VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
      [card.id, customerId, key, amount],
    );
    return rows[0];
  });
}

// Somebody else's spend answers the same as one that does not exist.
export async function getSpend(caller: Caller, id: string) {
  const uuid = asId(id);
  const row = uuid && (await pool.query(`SELECT ${COLUMNS}, customer_id FROM spends WHERE id = $1`, [uuid])).rows[0];
  if (!row || (caller.role === 'customer' && row.customer_id !== caller.id)) throw notFound('Spend');
  const { customer_id: _, ...shown } = row;
  return shown;
}

export async function giveBack(id: string, key: string, fields: Fields) {
  const amount = integer(fields, 'amount_minor', 1, Number.MAX_SAFE_INTEGER);
  const uuid = asId(id);
  if (!uuid) throw notFound('Spend');
  return transaction(async (db) => {
    const cardId = (await db.query('SELECT card_id FROM spends WHERE id = $1', [uuid])).rows[0]?.card_id;
    if (!cardId) throw notFound('Spend');
    await db.query('SELECT 1 FROM cards WHERE id = $1 FOR UPDATE', [cardId]);
    const current = (await db.query(`SELECT ${COLUMNS} FROM spends WHERE id = $1`, [uuid])).rows[0];

    const earlier = (await db.query('SELECT spend_id, amount_minor FROM give_backs WHERE idempotency_key = $1', [key])).rows[0];
    if (earlier) {
      if (earlier.spend_id !== uuid || earlier.amount_minor !== amount) {
        throw conflict('KEY_REUSED', 'This Idempotency-Key was used for a different give-back');
      }
      return current;
    }
    if (current.given_back_minor + amount > current.amount_minor) {
      throw conflict('TOO_MUCH', 'More money than what is left of the spend');
    }
    // The same key on another card at this moment breaks the unique key: the transaction runs again and finds it.
    await db.query('INSERT INTO give_backs (spend_id, idempotency_key, amount_minor) VALUES ($1, $2, $3)', [uuid, key, amount]);
    await db.query(
      `UPDATE cards SET balance_minor = balance_minor + $2, expires_on = greatest(expires_on, ${TODAY} + ${EXTRA_DAYS}) WHERE id = $1`,
      [cardId, amount],
    );
    const { rows } = await db.query(
      `UPDATE spends SET given_back_minor = given_back_minor + $2 WHERE id = $1 RETURNING ${COLUMNS}`,
      [uuid, amount],
    );
    return rows[0];
  });
}
