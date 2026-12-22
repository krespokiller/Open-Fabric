import { mayGiveBack, mayRead } from './access';
import { pool } from './db';
import { lastDayAfterGiveBack, statusOn, today } from './expiry';
import { mayGiveBackAmount } from './giveback';
import { HttpError, authenticate, json, readJson, route } from './http';
import { once } from './idempotency';
import { lockCard, post } from './ledger';
import { amountField, pathId, textField } from './validate';

const spendView = (id: string, amountMinor: number, givenBackMinor: number) => ({
  id, amount_minor: amountMinor, given_back_minor: givenBackMinor,
});

const SELECT_SPEND = `
  SELECT t.*, (SELECT COALESCE(SUM(g.amount_minor), 0)::bigint FROM wallet_transactions g WHERE g.give_back_of = t.id) AS given_back_minor
  FROM wallet_transactions t WHERE t.id = $1 AND t.kind = 'spend'`;

// Any customer who has the code can spend the card.
export const spend = route(async (req) => {
  const caller = await authenticate(req);
  if (caller.role !== 'customer') throw new HttpError(403, 'FORBIDDEN');
  const body = await readJson(req);
  const code = textField(body.code, 100, 'INVALID_CODE');
  const amount = amountField(body.amount_minor, 'spend');

  const reply = await once(req, caller, 'spend', { code, amount }, async (c) => {
    const card = await lockCard(c, 'code', code);
    if (!card) throw new HttpError(404, 'CARD_NOT_FOUND');
    if (statusOn(card, today()) !== 'active') throw new HttpError(409, 'CARD_EXPIRED');
    const done = await post(c, { kind: 'spend', card: card.id, amount, customer: caller.id }, [
      { side: 'debit', card: card.id, amount },
      { side: 'credit', system: 'sales', amount },
    ]);
    return { status: 201, body: spendView(done.id, amount, 0) };
  });
  return json(reply.body, reply.status);
});

export const getSpend = route(async (req, params) => {
  const caller = await authenticate(req);
  const { rows: [spent] } = await pool.query(SELECT_SPEND, [pathId(params.id)]);
  if (!spent || !mayRead(caller, spent)) throw new HttpError(404, 'NOT_FOUND');
  return json(spendView(spent.id, spent.amount_minor, spent.given_back_minor));
});

// Puts a part of a spend, or all of it, back on its card, also when the card has expired.
export const giveBack = route(async (req, params) => {
  const caller = await authenticate(req);
  if (!mayGiveBack(caller)) throw new HttpError(403, 'FORBIDDEN');
  const spendId = pathId(params.id);
  const amount = amountField((await readJson(req)).amount_minor, 'giveBack');

  const reply = await once(req, caller, 'give_back', { spendId, amount }, async (c) => {
    // The lock on the spend puts its give-backs in line. The sum is read after it, in another statement, to see the earlier ones.
    const locked = await c.query("SELECT 1 FROM wallet_transactions WHERE id = $1 AND kind = 'spend' FOR UPDATE", [spendId]);
    if (!locked.rowCount) throw new HttpError(404, 'NOT_FOUND');
    const { rows: [spent] } = await c.query(SELECT_SPEND, [spendId]);
    if (!mayGiveBackAmount(spent.amount_minor, spent.given_back_minor, amount)) throw new HttpError(409, 'AMOUNT_ABOVE_SPEND');
    const card = (await lockCard(c, 'id', spent.card_id))!;
    await post(c, { kind: 'give_back', card: card.id, amount, giveBackOf: spendId }, [
      { side: 'debit', system: 'sales', amount },
      { side: 'credit', card: card.id, amount },
    ]);
    await c.query('UPDATE wallet_cards SET expires_on = $2 WHERE id = $1', [card.id, lastDayAfterGiveBack(card.expires_on!, today())]);
    return { status: 200, body: spendView(spendId, spent.amount_minor, spent.given_back_minor + amount) };
  });
  return json(reply.body, reply.status);
});
