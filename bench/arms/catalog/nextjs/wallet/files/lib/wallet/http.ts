import { createHash, timingSafeEqual } from 'node:crypto';
import type { Caller } from './access';
import { pool, ready } from './db';

export class HttpError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

export const json = (body: unknown, status = 200) => Response.json(body, { status });

const MAX_BODY_BYTES = 64 * 1024;

export async function readBody(req: Request): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read().catch(() => { throw new HttpError(400, 'INVALID_BODY'); });
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new HttpError(413, 'BODY_TOO_LARGE');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

// The body as an object with unchecked fields. An empty body counts as {}.
export async function readJson(req: Request): Promise<Record<string, unknown>> {
  const raw = (await readBody(req)).toString('utf8');
  let body: unknown;
  try {
    body = raw.trim() === '' ? {} : JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'INVALID_JSON');
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new HttpError(422, 'INVALID_BODY');
  return body as Record<string, unknown>;
}

export const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

export async function authenticate(req: Request): Promise<Caller> {
  const token = /^Bearer +(\S+)$/i.exec(req.headers.get('authorization') ?? '')?.[1];
  if (!token) throw new HttpError(401, 'UNAUTHORIZED');
  const hash = sha256(token);
  const adminKey = process.env.ADMIN_KEY;
  if (adminKey && timingSafeEqual(Buffer.from(hash), Buffer.from(sha256(adminKey)))) return { role: 'admin' };
  const { rows } = await pool.query('SELECT id FROM wallet_customers WHERE api_key_hash = $1', [hash]);
  if (!rows.length) throw new HttpError(401, 'UNAUTHORIZED');
  return { role: 'customer', id: rows[0].id };
}

function errorResponse(e: any): Response {
  if (e instanceof HttpError) return json({ error: e.code }, e.status);
  // The last nets. The balance check of the table refused the movement, or PostgreSQL refused a value (class 22) that the
  // validation let through. The transaction is already rolled back.
  if (e?.constraint === 'wallet_balance_range') return json({ error: 'BALANCE_OUT_OF_RANGE' }, 409);
  if (/^22/.test(e?.code ?? '')) return json({ error: 'INVALID_DATA' }, 422);
  console.error(e);
  return json({ error: 'INTERNAL' }, 500);
}

// Turns a function into a Next.js route handler: tables ready, path parameters resolved, errors as JSON.
export function route(fn: (req: Request, params: Record<string, string>) => Promise<Response>) {
  return async (req: Request, ctx: { params: Promise<any> }): Promise<Response> => {
    try {
      await ready();
      return await fn(req, await ctx.params);
    } catch (e) {
      return errorResponse(e);
    }
  };
}
