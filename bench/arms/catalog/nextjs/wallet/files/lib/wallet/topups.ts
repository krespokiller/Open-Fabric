import { mayOperate } from './access';
import { findAccount } from './accounts';
import { pool, tx } from './db';
import { HttpError, authenticate, json, readBody, readJson, route } from './http';
import { once } from './idempotency';
import { lockAccounts, post } from './ledger';
import { mayReceive } from './limits';
import { requestCharge } from './provider';
import { signatureValid } from './signature';
import { amountField, asUuid, isText, pathId } from './validate';
import { decide, isKnownEvent } from './webhook';

const topupView = (t: any) => ({
  id: t.id, account_id: t.account_id, amount_minor: t.amount_minor, status: t.status, created_at: t.created_at,
});

// Records the top-up, commits, and only then asks for the charge. The balance changes when the webhook confirms it.
export const createTopup = route(async (req, params) => {
  const caller = await authenticate(req);
  const accountId = pathId(params.id);
  const amount = amountField((await readJson(req)).amount_minor, 'topup');
  const account = await findAccount(caller, accountId, mayOperate);

  const reply = await once(req, caller, 'topup', { accountId, amount }, async (c) => {
    if (!mayReceive(account.balance_minor, amount)) throw new HttpError(409, 'BALANCE_LIMIT');
    const { rows } = await c.query('INSERT INTO wallet_topups (account_id, amount_minor) VALUES ($1, $2) RETURNING *', [accountId, amount]);
    return { status: 201, body: topupView(rows[0]) };
  });

  // A repeated request asks again for a charge that an earlier one could not confirm. Until the provider answers, the
  // caller gets 502 and never an accepted top-up.
  const { rows: owed } = await pool.query(
    "SELECT id, amount_minor FROM wallet_topups WHERE id = $1 AND status = 'pending' AND charge_id IS NULL", [reply.body.id],
  );
  if (owed.length) {
    const chargeId = await requestCharge(owed[0].id, owed[0].amount_minor).catch((e) => {
      console.error(`charge of top-up ${owed[0].id} not confirmed`, e);
      throw new HttpError(502, 'PAYMENT_PROVIDER_UNAVAILABLE');
    });
    await pool.query('UPDATE wallet_topups SET charge_id = $2 WHERE id = $1', [owed[0].id, chargeId]);
  }
  return json(reply.body, reply.status);
});

export const getTopup = route(async (req, params) => {
  const caller = await authenticate(req);
  const { rows } = await pool.query('SELECT * FROM wallet_topups WHERE id = $1', [pathId(params.id)]);
  if (!rows.length) throw new HttpError(404, 'NOT_FOUND');
  await findAccount(caller, rows[0].account_id);
  return json(topupView(rows[0]));
});

// Event: { id, type, order_id, amount_minor }, where order_id is the id of the top-up sent to the provider.
// The event is recorded in the transaction of its effect. One with a wrong amount is recorded and refused: the customer may
// have paid, so the admin report shows it, and the same event can be sent again and is then decided anew.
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
  const topupId = asUuid(event.order_id);
  if (!topupId) throw new HttpError(404, 'NOT_FOUND');

  return tx(async (c) => {
    // The lock on the top-up puts its events in line, whatever their ids are.
    const { rows: [topup] } = await c.query('SELECT * FROM wallet_topups WHERE id = $1 FOR UPDATE', [topupId]);
    if (!topup) throw new HttpError(404, 'NOT_FOUND');
    const decision = decide(topup.status, topup.amount_minor, type, event.amount_minor);
    const fresh = await c.query(
      `INSERT INTO wallet_webhook_events AS e (id, type, topup_id, outcome) VALUES ($1, $2, $3, $4)
       ON CONFLICT (id, topup_id, type) DO UPDATE SET outcome = EXCLUDED.outcome WHERE e.outcome = 'amount_mismatch'`,
      [event.id, type, topupId, decision],
    );
    if (!fresh.rowCount) return json({ ok: true, outcome: 'duplicate' });
    if (decision === 'amount_mismatch') {
      console.error(`event ${event.id}: top-up ${topupId} is of ${topup.amount_minor} and the event says ${event.amount_minor}`);
      return json({ error: 'AMOUNT_MISMATCH' }, 422); // not a throw, which would roll back the record
    }
    if (decision === 'conflict') console.error(`event ${event.id}: ${type} for top-up ${topupId}, already ${topup.status}`);
    if (decision === 'fail') await c.query("UPDATE wallet_topups SET status = 'failed' WHERE id = $1", [topupId]);
    if (decision === 'credit') {
      await c.query("UPDATE wallet_topups SET status = 'succeeded' WHERE id = $1", [topupId]);
      await lockAccounts(c, [topup.account_id]);
      await post(c, { kind: 'topup', account: topup.account_id, amount: topup.amount_minor, topupId }, [
        { side: 'debit', system: 'psp_receivable', amount: topup.amount_minor },
        { side: 'credit', account: topup.account_id, amount: topup.amount_minor },
      ]);
    }
    return json({ ok: true, outcome: decision });
  });
});
