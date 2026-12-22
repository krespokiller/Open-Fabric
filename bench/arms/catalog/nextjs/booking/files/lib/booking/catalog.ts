// Endpoints: customers, resources and their availability.
import { randomBytes } from 'node:crypto';
import { pool } from './db';
import { HttpError, handle, hashKey, json, readJson, requireAdmin, requireCaller } from './http';
import { MAX_MINUTES, MIN_MINUTES, SLOT_MINUTES, blockedUntil, slotsOfDay } from './slots';
import { MAX_MONEY_MINOR, day, email, integer, numericId, text } from './validate';

export const createCustomer = handle(async (req: Request) => {
  await requireAdmin(req);
  const b = await readJson(req);
  const apiKey = randomBytes(24).toString('hex');
  const { rows } = await pool.query(
    'INSERT INTO booking_customers (email, name, api_key_hash) VALUES ($1, $2, $3) RETURNING id, email, name',
    [email(b.email), text(b.name, 'name', 200), hashKey(apiKey)],
  );
  return json({ ...rows[0], api_key: apiKey }, 201); // the only time the key is shown
});

export const createResource = handle(async (req: Request) => {
  await requireAdmin(req);
  const b = await readJson(req);
  const { rows } = await pool.query(
    'INSERT INTO booking_resources (name, price_per_hour_minor) VALUES ($1, $2) RETURNING *',
    [text(b.name, 'name', 200), integer(b.price_per_hour_minor, 'price_per_hour_minor', 0, MAX_MONEY_MINOR)],
  );
  return json(rows[0], 201);
});

export const listResources = handle(async (req: Request) => {
  await requireCaller(req);
  const { rows } = await pool.query('SELECT * FROM booking_resources ORDER BY id');
  return json({ resources: rows });
});

// ?date=YYYY-MM-DD (local day) and ?minutes= (length wanted, 60 by default). Says what is free, never who has the rest.
export const getAvailability = handle(async (req: Request, id: string) => {
  await requireCaller(req);
  const resourceId = numericId(id);
  const query = new URL(req.url).searchParams;
  const date = day(query.get('date'), 'date');
  const given = query.get('minutes') ?? '60';
  const minutes = integer(/^\d{1,6}$/.test(given) ? Number(given) : null, 'minutes', MIN_MINUTES, MAX_MINUTES);
  if (minutes % SLOT_MINUTES !== 0) throw new HttpError(422, 'INVALID_MINUTES');
  const found = await pool.query('SELECT 1 FROM booking_resources WHERE id = $1', [resourceId]);
  if (!found.rowCount) throw new HttpError(404, 'NOT_FOUND');

  const slots = slotsOfDay(date, minutes, new Date());
  if (!slots.length) return json({ resource_id: Number(resourceId), date, slots });
  const { rows: taken } = await pool.query(
    `SELECT lower(blocked) AS start, upper(blocked) AS end FROM bookings
     WHERE int8range(resource_id, resource_id, '[]') && int8range($1, $1, '[]') AND blocked && tstzrange($2, $3)
       AND (status = 'confirmed' OR (status = 'pending' AND hold_expires_at > now()))`,
    [resourceId, slots[0].start, blockedUntil(slots[slots.length - 1].end)],
  );
  const free = slots.filter((s) => !taken.some((t: any) => s.start < t.end && blockedUntil(s.end) > t.start));
  return json({ resource_id: Number(resourceId), date, slots: free.map((s) => ({ starts_at: s.start, ends_at: s.end })) });
});
