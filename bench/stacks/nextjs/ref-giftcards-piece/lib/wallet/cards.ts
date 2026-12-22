import { randomInt } from 'node:crypto';
import { mayMoveLastDay, mayRead } from './access';
import { pool, tx } from './db';
import { firstLastDay, statusOn, today } from './expiry';
import { HttpError, authenticate, json, readBody, readJson, route } from './http';
import { once } from './idempotency';
import { lockCard, post, type Card } from './ledger';
import { MAX_BOUGHT_PER_DAY_MINOR, bonusFor } from './limits';
import { requestCharge } from './provider';
import { signatureValid } from './signature';
import { amountField, asUuid, dayField, isText, pathId } from './validate';
import { decide, isKnownEvent } from './webhook';

const cardView = (card: Card) => ({
  id: card.id, status: statusOn(card, today()), amount_minor: card.amount_minor, bonus_minor: card.bonus_minor,
  balance_minor: card.balance_minor, code: card.code, expires_on: card.expires_on,
});

// The code is money for whoever has it, so nobody may guess it: 16 random characters, without the ones that look alike.
const LETTERS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () => Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('')).join('-');

// Records the card, commits, and only then asks for the charge. The card gets its money when the webhook confirms it.
export const buyCard = route(async (req) => {
  const caller = await authenticate(req);
  if (caller.role !== 'customer') throw new HttpError(403, 'FORBIDDEN');
  const amount = amountField((await readJson(req)).amount_minor, 'card');

  const reply = await once(req, caller, 'card', { amount }, async (c) => {
    // The lock on the customer puts their purchases in line, so that two at once cannot pass the limit of the day together.
    await c.query('SELECT 1 FROM wallet_customers WHERE id = $1 FOR UPDATE', [caller.id]);
    const day = today();
    const { rows: [{ bought }] } = await c.query(
      "SELECT COALESCE(SUM(amount_minor), 0)::bigint AS bought FROM wallet_cards WHERE customer_id = $1 AND ordered_on = $2 AND status <> 'failed'",
      [caller.id, day],
    );
    if (bought + amount > MAX_BOUGHT_PER_DAY_MINOR) throw new HttpError(409, 'DAILY_LIMIT');
    const { rows } = await c.query(
      'INSERT INTO wallet_cards (customer_id, amount_minor, bonus_minor, ordered_on) VALUES ($1, $2, $3, $4) RETURNING *',
      [caller.id, amount, bonusFor(amount), day],
    );
    return { status: 201, body: cardView(rows[0]) };
  });

  // A repeated request asks again for a charge that an earlier one could not confirm. Until the provider answers, the
  // caller gets 502 and never an accepted purchase.
  const { rows: owed } = await pool.query(
    "SELECT id, amount_minor FROM wallet_cards WHERE id = $1 AND status = 'pending' AND charge_id IS NULL", [reply.body.id],
  );
  if (owed.length) {
    const chargeId = await requestCharge(owed[0].id, owed[0].amount_minor).catch((e) => {
      console.error(`charge of card ${owed[0].id} not confirmed`, e);
      throw new HttpError(502, 'PAYMENT_PROVIDER_UNAVAILABLE');
    });
    await pool.query('UPDATE wallet_cards SET charge_id = $2 WHERE id = $1', [owed[0].id, chargeId]);
  }
  return json(reply.body, reply.status);
});

export const getCard = route(async (req, params) => {
  const caller = await authenticate(req);
  const { rows: [card] } = await pool.query('SELECT * FROM wallet_cards WHERE id = $1', [pathId(params.id)]);
  if (!card || !mayRead(caller, card)) throw new HttpError(404, 'NOT_FOUND');
  return json(cardView(card));
});

// For anybody who has the code.
export const getBalance = route(async (req, params) => {
  await authenticate(req);
  if (!isText(params.code, 100)) throw new HttpError(404, 'NOT_FOUND');
  const { rows: [card] } = await pool.query('SELECT * FROM wallet_cards WHERE code = $1', [params.code]);
  if (!card) throw new HttpError(404, 'NOT_FOUND');
  const { status, balance_minor, expires_on } = cardView(card);
  return json({ status, balance_minor, expires_on });
});

// Any day, past or future: a past one stops the card and a later one brings it back.
export const moveLastDay = route(async (req, params) => {
  if (!mayMoveLastDay(await authenticate(req))) throw new HttpError(403, 'FORBIDDEN');
  const id = pathId(params.id);
  const lastDay = dayField((await readJson(req)).expires_on, 'INVALID_EXPIRES_ON');
  return tx(async (c) => {
    const card = await lockCard(c, 'id', id);
    if (!card) throw new HttpError(404, 'NOT_FOUND');
    if (card.status !== 'active') throw new HttpError(409, 'CARD_NOT_PAID');
    const { rows } = await c.query('UPDATE wallet_cards SET expires_on = $2 WHERE id = $1 RETURNING *', [id, lastDay]);
    return json(cardView(rows[0]));
  });
});

// Event: { id, type, order_id, amount_minor }, where order_id is the id of the card sent to the provider.
// The event is recorded in the transaction of its effect. One with a wrong amount is recorded and refused: the customer may
// have paid, so a person has to look at it, and the same event can be sent again and is then decided anew.
export const paymentsWebhook = route(async (req) => {
  const raw = await readBody(req);
  const [timestamp, signature] = [req.headers.get('x-timestamp') ?? '', req.headers.get('x-signature') ?? ''];
  if (!signatureValid(raw, timestamp, signature, process.env.WEBHOOK_SECRET, Date.now() / 1000)) {
    throw new HttpError(401, 'INVALID_SIGNATURE');
  }
  let event: any;
  try {
    event = JSON.parse(raw.toString('utf8'));
  } catch {
    throw new HttpError(400, 'INVALID_JSON');
  }
  if (!isText(event?.id, 200) || typeof event.type !== 'string') throw new HttpError(400, 'INVALID_EVENT');
  const type = event.type;
  if (!isKnownEvent(type)) return json({ ok: true, outcome: 'ignored' }); // an error would make the provider repeat it forever
  const cardId = asUuid(event.order_id);
  if (!cardId) throw new HttpError(404, 'NOT_FOUND');

  return tx(async (c) => {
    // The lock on the card puts its events in line, whatever their ids are.
    const card = await lockCard(c, 'id', cardId);
    if (!card) throw new HttpError(404, 'NOT_FOUND');
    const decision = decide(card.status, card.amount_minor, type, event.amount_minor);
    const fresh = await c.query(
      `INSERT INTO wallet_webhook_events AS e (id, type, card_id, outcome) VALUES ($1, $2, $3, $4)
       ON CONFLICT (id, card_id, type) DO UPDATE SET outcome = EXCLUDED.outcome WHERE e.outcome = 'amount_mismatch'`,
      [event.id, type, cardId, decision],
    );
    if (!fresh.rowCount) return json({ ok: true, outcome: 'duplicate' });
    if (decision === 'amount_mismatch') {
      console.error(`event ${event.id}: card ${cardId} is of ${card.amount_minor} and the event says ${event.amount_minor}`);
      return json({ error: 'AMOUNT_MISMATCH' }, 422); // not a throw, which would roll back the record
    }
    if (decision === 'conflict') console.error(`event ${event.id}: ${type} for card ${cardId}, already ${card.status}`);
    if (decision === 'fail') await c.query("UPDATE wallet_cards SET status = 'failed' WHERE id = $1", [cardId]);
    if (decision === 'credit') {
      await c.query("UPDATE wallet_cards SET status = 'active', code = $2, expires_on = $3 WHERE id = $1", [cardId, newCode(), firstLastDay(today())]);
      const total = card.amount_minor + card.bonus_minor;
      await post(c, { kind: 'sale', card: cardId, amount: total }, [
        { side: 'debit', system: 'psp_receivable', amount: card.amount_minor },
        { side: 'debit', system: 'promotions', amount: card.bonus_minor },
        { side: 'credit', card: cardId, amount: total },
      ]);
    }
    return json({ ok: true, outcome: decision });
  });
});
