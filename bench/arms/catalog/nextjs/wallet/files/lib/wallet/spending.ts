import { mayOperate, mayReverse } from './access';
import { requireAccount } from './accounts';
import { feeToRefund, spendFee, transferFee } from './fees';
import { HttpError, authenticate, json, readJson, route } from './http';
import { once } from './idempotency';
import { lockAccounts, post } from './ledger';
import { mayReceive } from './limits';
import { amountToReverse } from './reversal';
import { amountField, idField, optionalText, pathId } from './validate';

// A rule that needs the past (a daily limit, for example) goes after lockAccounts and reads with `c`: while the account is
// locked no other operation can change what it reads.
export const spend = route(async (req, params) => {
  const caller = await authenticate(req);
  const accountId = pathId(params.id);
  const body = await readJson(req);
  const amount = amountField(body.amount_minor, 'spend');
  const description = optionalText(body.description, 500, 'INVALID_DESCRIPTION');

  const reply = await once(req, caller, 'spend', { accountId, amount, description }, async (c) => {
    requireAccount(caller, (await lockAccounts(c, [accountId])).get(accountId), mayOperate);
    const fee = spendFee(amount);
    const done = await post(c, { kind: 'spend', account: accountId, amount, fee, description }, [
      { side: 'debit', account: accountId, amount: amount + fee },
      { side: 'credit', system: 'sales', amount },
      { side: 'credit', system: 'fees', amount: fee },
    ]);
    return {
      status: 201,
      body: {
        id: done.id, account_id: accountId, amount_minor: amount, fee_minor: fee, description,
        balance_minor: done.balances.get(accountId), created_at: done.created_at,
      },
    };
  });
  return json(reply.body, reply.status);
});

// Gives back a spend, whole or in part ({ amount_minor }), once.
export const reverseSpend = route(async (req, params) => {
  const caller = await authenticate(req);
  if (!mayReverse(caller)) throw new HttpError(403, 'FORBIDDEN');
  const spendId = pathId(params.id);
  const body = await readJson(req);
  const requested = body.amount_minor == null ? null : amountField(body.amount_minor, 'spend');
  const description = optionalText(body.description, 500, 'INVALID_DESCRIPTION');

  const reply = await once(req, caller, 'reversal', { spendId, requested, description }, async (c) => {
    const { rows: [spent] } = await c.query("SELECT * FROM wallet_transactions WHERE id = $1 AND kind = 'spend' FOR UPDATE", [spendId]);
    if (!spent) throw new HttpError(404, 'NOT_FOUND');
    const earlier = await c.query('SELECT 1 FROM wallet_transactions WHERE reversal_of = $1', [spendId]);
    if (earlier.rowCount) throw new HttpError(409, 'ALREADY_REVERSED');
    const amount = amountToReverse(spent.amount_minor, requested);
    if (amount === null) throw new HttpError(422, 'AMOUNT_ABOVE_SPEND');
    const fee = feeToRefund(spent, amount);
    await lockAccounts(c, [spent.account_id]);
    const done = await post(c, { kind: 'reversal', account: spent.account_id, amount, fee, description, reversalOf: spendId }, [
      { side: 'debit', system: 'sales', amount },
      { side: 'debit', system: 'fees', amount: fee },
      { side: 'credit', account: spent.account_id, amount: amount + fee },
    ]);
    return {
      status: 201,
      body: {
        id: done.id, spend_id: spendId, account_id: spent.account_id, amount_minor: amount, fee_minor: fee, description,
        balance_minor: done.balances.get(spent.account_id), created_at: done.created_at,
      },
    };
  });
  return json(reply.body, reply.status);
});

// From an account of the caller to any account. The maximum of the receiver is checked after post(), which refuses a sender
// without funds, so that nobody finds out the balance of another by asking for transfers they cannot pay.
export const transfer = route(async (req) => {
  const caller = await authenticate(req);
  const body = await readJson(req);
  const from = idField(body.from_account_id, 'INVALID_ACCOUNT');
  const to = idField(body.to_account_id, 'INVALID_ACCOUNT');
  if (from === to) throw new HttpError(422, 'SAME_ACCOUNT');
  const amount = amountField(body.amount_minor, 'transfer');
  const description = optionalText(body.description, 500, 'INVALID_DESCRIPTION');

  const reply = await once(req, caller, 'transfer', { from, to, amount, description }, async (c) => {
    const accounts = await lockAccounts(c, [from, to]);
    requireAccount(caller, accounts.get(from), mayOperate);
    const receiver = accounts.get(to);
    if (!receiver) throw new HttpError(404, 'RECEIVER_NOT_FOUND');
    const fee = transferFee(amount);
    const done = await post(c, { kind: 'transfer', account: from, amount, fee, description }, [
      { side: 'debit', account: from, amount: amount + fee },
      { side: 'credit', account: to, amount },
      { side: 'credit', system: 'fees', amount: fee },
    ]);
    if (!mayReceive(receiver.balance_minor, amount)) throw new HttpError(409, 'RECEIVER_CANNOT_RECEIVE'); // rolls back
    return {
      status: 201,
      body: {
        id: done.id, from_account_id: from, to_account_id: to, amount_minor: amount, fee_minor: fee, description,
        balance_minor: done.balances.get(from), created_at: done.created_at,
      },
    };
  });
  return json(reply.body, reply.status);
});
