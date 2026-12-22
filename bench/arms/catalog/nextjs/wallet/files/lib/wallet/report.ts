import { mayReadReport } from './access';
import { pool } from './db';
import { HttpError, authenticate, json, route } from './http';

// Totals since the beginning, in one statement so that all of them belong to the same instant. It reads the whole ledger.
// `consistent` is false when debits and credits differ or when some balance is not what its entries say.
// `events_to_review` has the newest 100 payment events that a person has to look at with the provider: a customer may have paid
// for a top-up that was not credited.
export const getReport = route(async (req) => {
  if (!mayReadReport(await authenticate(req))) throw new HttpError(403, 'FORBIDDEN');
  const { rows: [{ events_to_review, ...totals }] } = await pool.query(`
    WITH moved AS (
      SELECT account_id, SUM(CASE side WHEN 'credit' THEN amount_minor ELSE -amount_minor END) AS net
      FROM wallet_entries WHERE account_id IS NOT NULL GROUP BY account_id
    ), kinds AS (SELECT kind, SUM(amount_minor) AS total FROM wallet_transactions GROUP BY kind)
    SELECT
      (SELECT count(*) FROM wallet_accounts) AS accounts,
      (SELECT SUM(balance_minor) FROM wallet_accounts) AS balances_minor,
      (SELECT total FROM kinds WHERE kind = 'topup') AS topped_up_minor,
      (SELECT total FROM kinds WHERE kind = 'spend') AS spent_minor,
      (SELECT total FROM kinds WHERE kind = 'reversal') AS reversed_minor,
      (SELECT total FROM kinds WHERE kind = 'transfer') AS transferred_minor,
      (SELECT SUM(CASE side WHEN 'credit' THEN amount_minor ELSE -amount_minor END)
         FROM wallet_entries WHERE system_account = 'fees') AS fees_minor,
      (SELECT SUM(amount_minor) FROM wallet_entries WHERE side = 'debit') AS debits_minor,
      (SELECT SUM(amount_minor) FROM wallet_entries WHERE side = 'credit') AS credits_minor,
      (SELECT count(*) FROM wallet_topups WHERE status = 'pending') AS topups_pending,
      (SELECT count(*) FROM wallet_webhook_events WHERE outcome = 'conflict') AS events_in_conflict,
      (SELECT COALESCE(json_agg(e), '[]') FROM (
         SELECT id, type, topup_id, outcome, created_at FROM wallet_webhook_events
         WHERE outcome IN ('conflict', 'amount_mismatch') ORDER BY created_at DESC LIMIT 100) e) AS events_to_review,
      (SELECT count(*) FROM wallet_accounts a LEFT JOIN moved m ON m.account_id = a.id
         WHERE a.balance_minor <> COALESCE(m.net, 0)) AS accounts_out_of_step`);
  // SUM gives NUMERIC, which arrives as text, and null when there are no rows.
  const report = Object.fromEntries(Object.entries(totals).map(([name, value]) => [name, Number(value ?? 0)]));
  return json({
    ...report,
    consistent: report.debits_minor === report.credits_minor && report.accounts_out_of_step === 0,
    events_to_review,
  });
});
