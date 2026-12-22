import { mayReadReport } from './access';
import { pool } from './db';
import { today } from './expiry';
import { HttpError, authenticate, json, route } from './http';

// How things stand now, for the cards that were paid. One statement, so that all the totals belong to the same instant.
// The balances come from the cards and the spends from the ledger: when they do not add up, something is wrong and it is logged.
export const getReport = route(async (req) => {
  if (!mayReadReport(await authenticate(req))) throw new HttpError(403, 'FORBIDDEN');
  const { rows: [totals] } = await pool.query(`
    SELECT
      SUM(amount_minor) AS sold_minor,
      SUM(bonus_minor) AS bonus_minor,
      (SELECT SUM(CASE kind WHEN 'spend' THEN amount_minor ELSE -amount_minor END)
         FROM wallet_transactions WHERE kind IN ('spend', 'give_back')) AS spent_minor,
      SUM(balance_minor) FILTER (WHERE expires_on >= $1) AS outstanding_minor,
      SUM(balance_minor) FILTER (WHERE expires_on < $1) AS expired_minor
    FROM wallet_cards WHERE status = 'active'`, [today()]);
  // SUM gives NUMERIC, which arrives as text, and null when there are no rows.
  const report = Object.fromEntries(Object.entries(totals).map(([name, value]) => [name, Number(value ?? 0)]));
  if (report.sold_minor + report.bonus_minor !== report.spent_minor + report.outstanding_minor + report.expired_minor) {
    console.error('the balances of the cards do not match the ledger', report);
  }
  return json(report);
});
