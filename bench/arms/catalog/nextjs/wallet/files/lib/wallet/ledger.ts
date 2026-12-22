import type { PoolClient } from 'pg';
import { HttpError } from './http';

export type Account = { id: string; customer_id: string; name: string; balance_minor: number; created_at: Date };
export type SystemAccount = 'psp_receivable' | 'sales' | 'fees';

// A customer balance is money we owe: a credit raises it and a debit lowers it.
export type Entry = { side: 'debit' | 'credit'; amount: number } & ({ account: string } | { system: SystemAccount });

type Movement = {
  kind: 'topup' | 'spend' | 'reversal' | 'transfer';
  account: string;
  amount: number;
  fee?: number;
  description?: string | null;
  topupId?: string;
  reversalOf?: string;
};

// Locks accounts always in the order of their id, so two transfers in opposite directions wait in line and never in a circle.
// Call it once per transaction, with every account the operation touches, after locking the top-up or the spend if there is one.
export async function lockAccounts(c: PoolClient, ids: string[]): Promise<Map<string, Account>> {
  const { rows } = await c.query('SELECT * FROM wallet_accounts WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE', [ids]);
  return new Map(rows.map((a: Account) => [a.id, a]));
}

// The only place that moves money: writes the transaction and its entries and updates the balances.
// The accounts must be locked already. Entries of amount 0 (no fee) are left out.
export async function post(c: PoolClient, m: Movement, allEntries: Entry[]) {
  const entries = allEntries.filter((e) => e.amount !== 0);
  const net = entries.reduce((sum, e) => sum + (e.side === 'credit' ? e.amount : -e.amount), 0);
  if (net !== 0) throw new Error(`unbalanced ${m.kind}: ${JSON.stringify(entries)}`);

  const { rows: [transaction] } = await c.query(
    `INSERT INTO wallet_transactions (kind, account_id, amount_minor, fee_minor, description, topup_id, reversal_of)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, created_at`,
    [m.kind, m.account, m.amount, m.fee ?? 0, m.description ?? null, m.topupId ?? null, m.reversalOf ?? null],
  );
  const balances = new Map<string, number>();
  for (const e of entries) {
    const account = 'account' in e ? e.account : null;
    if (account) {
      const { rows } = await c.query(
        `UPDATE wallet_accounts SET balance_minor = balance_minor + $2::bigint
         WHERE id = $1 AND balance_minor + $2::bigint >= 0 RETURNING balance_minor`,
        [account, e.side === 'credit' ? e.amount : -e.amount],
      );
      if (!rows.length) throw new HttpError(409, 'INSUFFICIENT_FUNDS');
      balances.set(account, rows[0].balance_minor);
    }
    await c.query(
      `INSERT INTO wallet_entries (transaction_id, account_id, system_account, side, amount_minor, balance_after_minor)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [transaction.id, account, 'system' in e ? e.system : null, e.side, e.amount, account ? balances.get(account) : null],
    );
  }
  return { id: transaction.id as string, created_at: transaction.created_at as Date, balances };
}
