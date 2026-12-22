import { pool, type Db } from './db';
import { notFound, type Fields } from './http';
import { FIRST_HOUR, LAST_HOUR, fits } from './rules';
import { asId, day, integer, text } from './validate';

const FIELDS = 'id, name, hourly_price_minor';

export async function createRoom(fields: Fields) {
  const { rows } = await pool.query(
    `INSERT INTO rooms (name, hourly_price_minor) VALUES ($1, $2) RETURNING ${FIELDS}`,
    [text(fields, 'name', 200), integer(fields, 'hourly_price_minor', 1, 1_000_000_000)],
  );
  return rows[0];
}

export async function listRooms() {
  return (await pool.query(`SELECT ${FIELDS} FROM rooms ORDER BY position`)).rows;
}

// The bookings that occupy a room or count for a customer: confirmed, pending, and the ones we are asking a charge for.
export const HELD = `(status = 'confirmed' OR (status = 'pending' AND (asked OR asking_until > clock_timestamp())))`;

export async function heldInRoom(db: Db, roomId: string, date: string) {
  const { rows } = await db.query(
    `SELECT extract(hour FROM start_at)::int AS hour, hours FROM bookings WHERE room_id = $1 AND day = $2 AND ${HELD}`,
    [roomId, date],
  );
  return rows as { hour: number; hours: number }[];
}

export async function availability(roomId: string, dateText: string | null) {
  const date = day(dateText, 'date');
  const id = asId(roomId);
  const room = id && (await pool.query('SELECT clock_timestamp() AS now FROM rooms WHERE id = $1', [id])).rows[0];
  if (!room) throw notFound('Room');
  const held = await heldInRoom(pool, id, date);
  const free = [];
  for (let hour = FIRST_HOUR; hour < LAST_HOUR; hour++) {
    const label = `${String(hour).padStart(2, '0')}:00`;
    if (new Date(`${date}T${label}:00Z`) > room.now && fits({ hour, hours: 1 }, held)) free.push(label);
  }
  return { date, free_hours: free };
}
