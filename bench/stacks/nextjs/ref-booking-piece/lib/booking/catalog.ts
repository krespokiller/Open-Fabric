// Endpoints: customers, rooms and their availability.
import { randomBytes } from 'node:crypto';
import { LAPSED, pool } from './db';
import { HttpError, handle, hashKey, json, readJson, requireAdmin, requireCaller } from './http';
import { toLocal } from './opening';
import { MIN_MINUTES, blockedUntil, slotsOfDay } from './slots';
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

export const createRoom = handle(async (req: Request) => {
  await requireAdmin(req);
  const b = await readJson(req);
  const { rows } = await pool.query(
    'INSERT INTO booking_rooms (name, hourly_price_minor) VALUES ($1, $2) RETURNING *',
    [text(b.name, 'name', 200), integer(b.hourly_price_minor, 'hourly_price_minor', 1, MAX_MONEY_MINOR)],
  );
  return json(rows[0], 201);
});

export const listRooms = handle(async (req: Request) => {
  await requireCaller(req);
  const { rows } = await pool.query('SELECT id, name, hourly_price_minor FROM booking_rooms ORDER BY id');
  return json({ rooms: rows });
});

// ?date=YYYY-MM-DD. The hours at which the shortest booking can still start. The limit of hours of a customer does not count here.
export const getAvailability = handle(async (req: Request, id: string) => {
  await requireCaller(req);
  const roomId = numericId(id);
  const date = day(new URL(req.url).searchParams.get('date'), 'date');
  const found = await pool.query('SELECT 1 FROM booking_rooms WHERE id = $1', [roomId]);
  if (!found.rowCount) throw new HttpError(404, 'NOT_FOUND');

  const slots = slotsOfDay(date, MIN_MINUTES, new Date());
  if (!slots.length) return json({ date, free_hours: [] });
  const { rows: taken } = await pool.query(
    `SELECT lower(blocked) AS start, upper(blocked) AS end FROM bookings
     WHERE int8range(room_id, room_id, '[]') && int8range($1, $1, '[]') AND blocked && tstzrange($2, $3)
       AND status IN ('pending', 'confirmed') AND NOT ${LAPSED}`,
    [roomId, slots[0].start, blockedUntil(slots[slots.length - 1].end)],
  );
  const free = slots.filter((s) => !taken.some((t: any) => s.start < t.end && blockedUntil(s.end) > t.start));
  return json({ date, free_hours: free.map((s) => `${String(toLocal(s.start).minutes / 60).padStart(2, '0')}:00`) });
});
