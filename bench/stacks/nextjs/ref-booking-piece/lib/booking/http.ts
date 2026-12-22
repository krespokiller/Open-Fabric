import { createHash, timingSafeEqual } from 'node:crypto';
import { pool, ready } from './db';

export class HttpError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

export const json = (body: unknown, status = 200) => Response.json(body, { status });
export const err = (status: number, code: string) => json({ error: code }, status);

// Errors of PostgreSQL that have a meaning for the caller. Anything else is a 500.
function fromDatabase(code = ''): Response | null {
  if (code === '23P01') return err(409, 'ROOM_TAKEN'); // the constraint bookings_no_overlap
  if (/^(22...|54000)$/.test(code)) return err(422, 'INVALID_DATA'); // a value it cannot store
  if (/^(55P03|40P01|40001)$/.test(code)) return err(503, 'BUSY_TRY_AGAIN'); // lock timeout, deadlock, serialization
  return null;
}

// Wraps every endpoint: tables ready, and errors turned into JSON answers.
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      await ready();
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return err(e.status, e.code);
      const known = fromDatabase((e as { code?: string })?.code);
      if (known) return known;
      console.error(e);
      return err(500, 'INTERNAL');
    }
  };
}

const MAX_BODY_BYTES = 64 * 1024;

// The exact bytes received: the webhook signature covers them.
export async function readRaw(req: Request): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of (req.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size <= MAX_BODY_BYTES) chunks.push(chunk); // the rest is read and dropped, so that the client gets its answer
  }
  if (size > MAX_BODY_BYTES) throw new HttpError(413, 'BODY_TOO_LARGE');
  return Buffer.concat(chunks);
}

export function parseObject(raw: Buffer): Record<string, unknown> {
  let value: unknown;
  try {
    value = JSON.parse(raw.toString('utf8'));
  } catch {
    throw new HttpError(400, 'INVALID_JSON');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(422, 'INVALID_BODY');
  return value as Record<string, unknown>;
}

export const readJson = async (req: Request) => parseObject(await readRaw(req));

// API keys are random, so a plain SHA-256 is enough to store them safely.
export const hashKey = (key: string) => createHash('sha256').update(key).digest('hex');

export type Caller = { role: 'admin' } | { role: 'customer'; id: number };

export async function requireCaller(req: Request): Promise<Caller> {
  const key = /^Bearer\s+(\S+)\s*$/i.exec(req.headers.get('authorization') ?? '')?.[1];
  if (!key) throw new HttpError(401, 'UNAUTHORIZED');
  const hash = hashKey(key);
  const admin = process.env.ADMIN_KEY;
  if (admin && timingSafeEqual(Buffer.from(hash), Buffer.from(hashKey(admin)))) return { role: 'admin' };
  const { rows } = await pool.query('SELECT id FROM booking_customers WHERE api_key_hash = $1', [hash]);
  if (!rows.length) throw new HttpError(401, 'UNAUTHORIZED');
  return { role: 'customer', id: rows[0].id };
}

export async function requireAdmin(req: Request): Promise<void> {
  if ((await requireCaller(req)).role !== 'admin') throw new HttpError(403, 'FORBIDDEN');
}

export async function requireCustomer(req: Request): Promise<number> {
  const caller = await requireCaller(req);
  if (caller.role === 'customer') return caller.id;
  throw new HttpError(403, 'FORBIDDEN');
}
