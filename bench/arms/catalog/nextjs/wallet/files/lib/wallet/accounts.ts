import { randomBytes } from 'node:crypto';
import { mayCreateCustomers, mayRead, type Caller } from './access';
import { pool, tx } from './db';
import { HttpError, authenticate, json, readJson, route, sha256 } from './http';
import type { Account } from './ledger';
import { MAX_ACCOUNTS_PER_CUSTOMER } from './limits';
import { idField, optionalText, pathId, textField } from './validate';

const accountView = (a: Account) => ({ id: a.id, name: a.name, balance_minor: a.balance_minor, created_at: a.created_at });

// Checks an account that was read or locked. Missing and not visible give the same answer.
export function requireAccount(caller: Caller, account: Account | undefined, may: (c: Caller, a: Account) => boolean): Account {
  if (!account || !mayRead(caller, account)) throw new HttpError(404, 'NOT_FOUND');
  if (!may(caller, account)) throw new HttpError(403, 'FORBIDDEN');
  return account;
}

export async function findAccount(caller: Caller, id: string, may = mayRead): Promise<Account> {
  const { rows } = await pool.query('SELECT * FROM wallet_accounts WHERE id = $1', [id]);
  return requireAccount(caller, rows[0], may);
}

// The api key is shown only here: the database keeps its hash.
export const createCustomer = route(async (req) => {
  if (!mayCreateCustomers(await authenticate(req))) throw new HttpError(403, 'FORBIDDEN');
  const body = await readJson(req);
  const email = textField(body.email, 254, 'INVALID_EMAIL');
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) throw new HttpError(422, 'INVALID_EMAIL');
  const name = textField(body.name, 200, 'INVALID_NAME');
  const apiKey = randomBytes(24).toString('hex');
  const { rows } = await pool.query(
    'INSERT INTO wallet_customers (email, name, api_key_hash) VALUES ($1, $2, $3) RETURNING id, email, name',
    [email, name, sha256(apiKey)],
  );
  return json({ ...rows[0], api_key: apiKey }, 201);
});

// A customer opens an account for itself. The admin says for whom with customer_id.
export const createAccount = route(async (req) => {
  const caller = await authenticate(req);
  const body = await readJson(req);
  const name = optionalText(body.name, 200, 'INVALID_NAME') ?? 'main';
  const customerId = caller.role === 'admin' ? idField(body.customer_id, 'INVALID_CUSTOMER') : caller.id;
  return tx(async (c) => {
    const customer = await c.query('SELECT 1 FROM wallet_customers WHERE id = $1 FOR UPDATE', [customerId]);
    if (!customer.rowCount) throw new HttpError(422, 'INVALID_CUSTOMER');
    const { rows: [{ n }] } = await c.query('SELECT count(*) AS n FROM wallet_accounts WHERE customer_id = $1', [customerId]);
    if (n >= MAX_ACCOUNTS_PER_CUSTOMER) throw new HttpError(409, 'TOO_MANY_ACCOUNTS');
    const { rows } = await c.query('INSERT INTO wallet_accounts (customer_id, name) VALUES ($1, $2) RETURNING *', [customerId, name]);
    return json(accountView(rows[0]), 201);
  });
});

export const listAccounts = route(async (req) => {
  const caller = await authenticate(req);
  if (caller.role !== 'customer') throw new HttpError(403, 'FORBIDDEN');
  const { rows } = await pool.query('SELECT * FROM wallet_accounts WHERE customer_id = $1 ORDER BY created_at, id', [caller.id]);
  return json({ accounts: rows.map(accountView) });
});

export const getAccount = route(async (req, params) => {
  const caller = await authenticate(req);
  return json(accountView(await findAccount(caller, pathId(params.id))));
});

// What moved the balance, newest first. ?limit= (1 to 200) and ?before= (the next_before of the previous page).
export const getHistory = route(async (req, params) => {
  const caller = await authenticate(req);
  const account = await findAccount(caller, pathId(params.id));
  const query = new URL(req.url).searchParams;
  const limit = Number(query.get('limit') ?? 50);
  const before = Number(query.get('before') ?? Number.MAX_SAFE_INTEGER);
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw new HttpError(422, 'INVALID_LIMIT');
  if (!Number.isSafeInteger(before) || before < 1) throw new HttpError(422, 'INVALID_BEFORE');
  const { rows } = await pool.query(
    `SELECT e.id, e.side, e.amount_minor, e.balance_after_minor, t.id AS transaction_id, t.kind, t.fee_minor, t.description,
            t.reversal_of, t.created_at
     FROM wallet_entries e JOIN wallet_transactions t ON t.id = e.transaction_id
     WHERE e.account_id = $1 AND e.id < $2 ORDER BY e.id DESC LIMIT $3`,
    [account.id, before, limit + 1],
  );
  const page = rows.slice(0, limit);
  return json({
    entries: page.map((e) => ({
      transaction_id: e.transaction_id,
      kind: e.kind,
      amount_minor: e.side === 'credit' ? e.amount_minor : -e.amount_minor, // fee included
      fee_minor: e.side === 'debit' ? e.fee_minor : 0, // who receives a transfer does not see the fee of who sends it
      balance_after_minor: e.balance_after_minor,
      description: e.description,
      reversal_of: e.reversal_of,
      created_at: e.created_at,
    })),
    next_before: rows.length > limit ? page[page.length - 1].id : null,
  });
});
