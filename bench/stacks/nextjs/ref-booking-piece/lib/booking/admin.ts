// Endpoint for the admin: the report.
import { pool } from './db';
import { HttpError, handle, json, requireAdmin } from './http';
import { fromLocal } from './opening';
import { day } from './validate';

// ?from= and ?to= are days, both included. They select bookings by their start.
export const getReport = handle(async (req: Request) => {
  await requireAdmin(req);
  const query = new URL(req.url).searchParams;
  const [from, to] = [day(query.get('from'), 'from'), day(query.get('to'), 'to')];
  if (from > to) throw new HttpError(422, 'INVALID_PERIOD');
  const { rows } = await pool.query(
    `SELECT COUNT(*) FILTER (WHERE status = 'confirmed') AS confirmed_bookings,
       COALESCE(SUM(hours) FILTER (WHERE status = 'confirmed'), 0)::bigint AS booked_hours,
       COALESCE(SUM(total_minor - deposit_minor) FILTER (WHERE status = 'confirmed'), 0)::bigint AS due_at_desk_minor,
       COALESCE(SUM(deposit_minor - refund_minor) FILTER (WHERE paid_at IS NOT NULL), 0)::bigint AS deposits_kept_minor
     FROM bookings WHERE starts_at >= $1 AND starts_at < $2`,
    [fromLocal(from, 0), fromLocal(to, 24 * 60)],
  );
  return json(rows[0]);
});
