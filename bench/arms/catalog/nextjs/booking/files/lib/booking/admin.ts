// Endpoints for the admin: the report and the money to return.
import { pool } from './db';
import { HttpError, handle, json, requireAdmin } from './http';
import { fromLocal } from './opening';
import { day, numericId } from './validate';

// ?from= and ?to= are local days, both included and both optional. They select bookings by their start.
export const getReport = handle(async (req: Request) => {
  await requireAdmin(req);
  const query = new URL(req.url).searchParams;
  const limit = (name: string, minutes: number) => {
    if (!query.has(name)) return null;
    const date = day(query.get(name), name);
    return fromLocal(date, minutes) ?? fromLocal(date, minutes + 60); // a clock change can skip midnight
  };
  const period = [limit('from', 0), limit('to', 24 * 60)];
  const inPeriod = '($1::timestamptz IS NULL OR b.starts_at >= $1) AND ($2::timestamptz IS NULL OR b.starts_at < $2)';

  const { rows: [all, ...resources] } = await pool.query(
    `SELECT r.id AS resource_id, r.name,
       COUNT(*) FILTER (WHERE b.status = 'confirmed') AS confirmed,
       COUNT(*) FILTER (WHERE b.status = 'pending' AND b.hold_expires_at > now()) AS pending,
       COUNT(*) FILTER (WHERE b.status = 'cancelled') AS cancelled,
       COUNT(*) FILTER (WHERE b.status = 'expired' OR (b.status = 'pending' AND b.hold_expires_at <= now())) AS expired,
       COUNT(*) FILTER (WHERE b.status = 'payment_failed') AS payment_failed,
       COALESCE(SUM(b.price_minor) FILTER (WHERE b.status = 'confirmed'), 0)::bigint AS confirmed_price_minor,
       COALESCE(SUM(b.deposit_minor) FILTER (WHERE b.paid_at IS NOT NULL), 0)::bigint AS deposits_paid_minor
     FROM booking_resources r LEFT JOIN bookings b ON b.resource_id = r.id AND ${inPeriod}
     GROUP BY GROUPING SETS ((), (r.id, r.name)) ORDER BY r.id NULLS FIRST`, // the first row is the total
    period,
  );
  const { rows: refunds } = await pool.query(
    `SELECT COALESCE(SUM(f.amount_minor) FILTER (WHERE f.settled_at IS NULL), 0)::bigint AS refunds_due_minor,
       COALESCE(SUM(f.amount_minor) FILTER (WHERE f.settled_at IS NOT NULL), 0)::bigint AS refunds_settled_minor
     FROM booking_refunds f JOIN bookings b ON b.id = f.booking_id WHERE ${inPeriod}`,
    period,
  );
  // Payments that matched no booking or no amount, whatever the period: somebody has to look at them.
  const { rows: events } = await pool.query(
    `SELECT id, type, booking_ref, charge_id, amount_minor, outcome, received_at FROM booking_payment_events
     WHERE outcome IN ('unknown_booking', 'amount_mismatch') ORDER BY received_at DESC LIMIT 100`,
  );
  const { resource_id, name, ...totals } = all;
  return json({ ...totals, ...refunds[0], resources, events_to_review: events });
});

// What is still owed, oldest first. This piece does not send the money back: do it at the provider, then settle it here.
export const listRefundsDue = handle(async (req: Request) => {
  await requireAdmin(req);
  const { rows } = await pool.query('SELECT * FROM booking_refunds WHERE settled_at IS NULL ORDER BY id LIMIT 200');
  return json({ refunds: rows });
});

export const settleRefund = handle(async (req: Request, id: string) => {
  await requireAdmin(req);
  const { rows } = await pool.query(
    'UPDATE booking_refunds SET settled_at = COALESCE(settled_at, now()) WHERE id = $1 RETURNING *',
    [numericId(id)],
  );
  if (!rows.length) throw new HttpError(404, 'NOT_FOUND');
  return json(rows[0]);
});
