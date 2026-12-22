import type { PoolClient } from 'pg';
import { HttpError } from './http';

export type Card = {
  id: string; customer_id: string; status: 'pending' | 'active' | 'failed'; amount_minor: number; bonus_minor: number;
  balance_minor: number; code: string | null; expires_on: string | null;
};
export type SystemAccount = 'psp_receivable' | 'promotions' | 'sales';

// The balance of a card is money we owe: a credit raises it and a debit lowers it.
export type Entry = { side: 'debit' | 'credit'; amount: number } & ({ card: string } | { system: SystemAccount });

type Movement = {
  kind: 'sale' | 'spend' | 'give_back';
  card: string;
  amount: number;
  customer?: string;
  giveBackOf?: string;
};

// Locks one card, by its id or by its code. An operation touches one card only, and locks it after its spend if there is one.
export async function lockCard(c: PoolClient, by: 'id' | 'code', value: string): Promise<Card | undefined> {
  return (await c.query(`SELECT * FROM wallet_cards WHERE ${by} = $1 FOR UPDATE`, [value])).rows[0];
}

// The only place that moves money: writes the transaction and its entries and updates the balance.
// The card must be locked already. Entries of amount 0 (no bonus) are left out.
export async function post(c: PoolClient, m: Movement, allEntries: Entry[]) {
  const entries = allEntries.filter((e) => e.amount !== 0);
  const net = entries.reduce((sum, e) => sum + (e.side === 'credit' ? e.amount : -e.amount), 0);
  if (net !== 0) throw new Error(`unbalanced ${m.kind}: ${JSON.stringify(entries)}`);

  const { rows: [transaction] } = await c.query(
    `INSERT INTO wallet_transactions (kind, card_id, amount_minor, customer_id, sale_of, give_back_of)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [m.kind, m.card, m.amount, m.customer ?? null, m.kind === 'sale' ? m.card : null, m.giveBackOf ?? null],
  );
  for (const e of entries) {
    const card = 'card' in e ? e.card : null;
    let balance: number | null = null;
    if (card) {
      const { rows } = await c.query(
        `UPDATE wallet_cards SET balance_minor = balance_minor + $2::bigint
         WHERE id = $1 AND balance_minor + $2::bigint >= 0 RETURNING balance_minor`,
        [card, e.side === 'credit' ? e.amount : -e.amount],
      );
      if (!rows.length) throw new HttpError(409, 'INSUFFICIENT_FUNDS');
      balance = rows[0].balance_minor;
    }
    await c.query(
      `INSERT INTO wallet_entries (transaction_id, card_id, system_account, side, amount_minor, balance_after_minor)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [transaction.id, card, 'system' in e ? e.system : null, e.side, e.amount, balance],
    );
  }
  return { id: transaction.id as string };
}
