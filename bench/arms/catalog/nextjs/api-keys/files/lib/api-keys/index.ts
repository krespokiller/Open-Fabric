import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { PoolClient } from 'pg';
import { pool } from '@/lib/db';

export type Caller = { role: 'admin' } | { role: 'person'; ownerId: string; keyId: string };

export class AuthError extends Error {
  constructor(readonly status: 401 | 403, message: string) {
    super(message);
  }
  toResponse(): Response {
    const headers: HeadersInit = this.status === 401 ? { 'WWW-Authenticate': 'Bearer' } : {};
    return Response.json({ error: this.message }, { status: this.status, headers });
  }
}

const SCHEMA = `
  SELECT pg_advisory_xact_lock(727401);
  CREATE TABLE IF NOT EXISTS person_api_keys (
    id text PRIMARY KEY,
    owner_id text NOT NULL,
    secret_hash bytea NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revoked_at timestamptz
  );
  CREATE INDEX IF NOT EXISTS person_api_keys_owner ON person_api_keys (owner_id);`;

let created = false;
let creating: Promise<void> | undefined;

/** Creates the table on first use. Inside a transaction, pass its client. */
export async function ready(client?: PoolClient): Promise<void> {
  if (created) return;
  if (client) {
    // Not remembered: the caller may still roll back.
    const { rows } = await client.query("SELECT to_regclass('person_api_keys') AS found");
    if (!rows[0].found) await client.query(SCHEMA);
    return;
  }
  creating ??= pool.query(SCHEMA).then(
    () => { created = true; },
    (error) => { creating = undefined; throw error; },
  );
  return creating;
}

const sha256 = (value: string) => createHash('sha256').update(value).digest();

/**
 * Creates a key for a person. The key is returned once and never stored: only the hash is.
 * A plain SHA-256 is enough because the secret is 256 random bits, not a password.
 */
export async function createKey(ownerId: string, client?: PoolClient): Promise<{ id: string; key: string }> {
  if (typeof ownerId !== 'string' || !ownerId || ownerId.length > 200 || ownerId.includes('\0')) {
    throw new TypeError('ownerId must be a string of 1 to 200 characters');
  }
  await ready(client);
  const id = randomBytes(8).toString('hex');
  const secret = randomBytes(32).toString('base64url');
  await (client ?? pool).query(
    'INSERT INTO person_api_keys (id, owner_id, secret_hash) VALUES ($1, $2, $3)',
    [id, ownerId, sha256(secret)],
  );
  return { id, key: `key_${id}_${secret}` };
}

/** Returns false when there is no active key with that id. */
export async function revokeKey(id: string, client?: PoolClient): Promise<boolean> {
  await ready(client);
  const { rowCount } = await (client ?? pool).query(
    'UPDATE person_api_keys SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL',
    [id],
  );
  return rowCount === 1;
}

/** Who is calling, or null when the key is missing, malformed, unknown or revoked. */
export async function authenticate(request: Request, client?: PoolClient): Promise<Caller | null> {
  const token = /^Bearer +(\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!token) return null;

  // Both sides are hashed so that the lengths match and the comparison takes constant time.
  // Without ADMIN_API_KEY nobody is admin.
  const adminKey = process.env.ADMIN_API_KEY;
  if (adminKey && timingSafeEqual(sha256(token), sha256(adminKey))) return { role: 'admin' };

  const parts = /^key_([0-9a-f]{16})_([\w-]{43})$/.exec(token);
  if (!parts) return null;
  await ready(client);
  const { rows } = await (client ?? pool).query<{ owner_id: string; secret_hash: Buffer }>(
    'SELECT owner_id, secret_hash FROM person_api_keys WHERE id = $1 AND revoked_at IS NULL',
    [parts[1]],
  );
  if (!rows[0] || !timingSafeEqual(sha256(parts[2]), rows[0].secret_hash)) return null;
  return { role: 'person', ownerId: rows[0].owner_id, keyId: parts[1] };
}

/** 401 without a valid key, 403 with a valid key of the other kind. */
export async function requireAdmin(request: Request, client?: PoolClient) {
  const caller = await requireCaller(request, client);
  if (caller.role !== 'admin') throw new AuthError(403, 'Admin key required');
  return caller;
}

export async function requirePerson(request: Request, client?: PoolClient) {
  const caller = await requireCaller(request, client);
  if (caller.role !== 'person') throw new AuthError(403, 'Personal key required');
  return caller;
}

export async function requireCaller(request: Request, client?: PoolClient): Promise<Caller> {
  const caller = await authenticate(request, client);
  if (!caller) throw new AuthError(401, 'Missing or invalid API key');
  return caller;
}
