import { createHash } from 'node:crypto';
import type { PoolClient } from 'pg';
import { pool } from '@/lib/db';

const SCHEMA = `
  SELECT pg_advisory_xact_lock(727401);
  CREATE TABLE IF NOT EXISTS rate_limit_hits (
    key text PRIMARY KEY,
    hits timestamptz[] NOT NULL,
    allowed boolean NOT NULL,
    expires_at timestamptz NOT NULL
  );
  CREATE INDEX IF NOT EXISTS rate_limit_hits_expired ON rate_limit_hits (expires_at);`;

let created = false;
let creating: Promise<void> | undefined;

/** Creates the table on first use. Inside a transaction, pass its client. */
export async function ready(client?: PoolClient): Promise<void> {
  if (created) return;
  if (client) {
    // Not remembered: the caller may still roll back.
    const { rows } = await client.query("SELECT to_regclass('rate_limit_hits') AS found");
    if (!rows[0].found) await client.query(SCHEMA);
    return;
  }
  creating ??= pool.query(SCHEMA).then(
    () => { created = true; },
    (error) => { creating = undefined; throw error; },
  );
  return creating;
}

export type RateLimit = {
  /** What is limited, such as "login". Each name counts apart. */
  name: string;
  /** Who is limited: a user id, a key id, an address. Only its hash is stored. */
  key: string;
  limit: number;
  windowSeconds: number;
};
export type RateLimitResult = { allowed: boolean; limit: number; remaining: number; retryAfterSeconds: number };

/**
 * Counts one request. There are never more than `limit` allowed requests in any period of
 * `windowSeconds` (sliding window). Refused requests do not count.
 * Call it before opening a transaction: with a client, the key stays locked until the transaction
 * ends, and a rollback also undoes the count.
 */
export async function rateLimit(options: RateLimit, client?: PoolClient): Promise<RateLimitResult> {
  const { name, key, limit, windowSeconds } = options;
  if (!Number.isInteger(limit) || limit < 1 || limit > 1000) {
    throw new RangeError('limit must be an integer from 1 to 1000'); // one timestamp is stored per request
  }
  if (!(windowSeconds > 0 && Number.isFinite(windowSeconds))) throw new RangeError('windowSeconds must be positive');
  await ready(client);

  // One statement: the row lock of the upsert puts simultaneous requests of a key in line.
  const { rows } = await (client ?? pool).query(
    `INSERT INTO rate_limit_hits AS r (key, hits, allowed, expires_at)
     VALUES ($1, ARRAY[clock_timestamp()], true, clock_timestamp() + make_interval(secs => $3))
     ON CONFLICT (key) DO UPDATE SET (hits, allowed, expires_at) = (
       SELECT CASE WHEN cardinality(live) < $2 THEN live || t ELSE live END,
              cardinality(live) < $2,
              t + make_interval(secs => $3)
       FROM (SELECT clock_timestamp() AS t) clock,
         LATERAL (SELECT ARRAY(
           SELECT hit FROM unnest(r.hits) hit WHERE hit > t - make_interval(secs => $3) ORDER BY hit) AS live) l)
     RETURNING allowed, cardinality(hits) AS used,
       extract(epoch FROM hits[greatest(cardinality(hits) - $2 + 1, 1)]
         + make_interval(secs => $3) - clock_timestamp())::float8 AS wait`,
    [createHash('sha256').update(JSON.stringify([name, key])).digest('hex'), limit, windowSeconds],
  );
  // Now and then, delete keys that stopped calling.
  if (!client && Math.random() < 0.01) await deleteExpired();
  const { allowed, used, wait } = rows[0];
  return {
    allowed,
    limit,
    remaining: Math.max(limit - used, 0),
    retryAfterSeconds: allowed ? 0 : Math.max(Math.ceil(wait), 1),
  };
}

export async function deleteExpired(): Promise<number> {
  await ready();
  const { rowCount } = await pool.query(
    `DELETE FROM rate_limit_hits WHERE key IN (
       SELECT key FROM rate_limit_hits WHERE expires_at < now() LIMIT 1000 FOR UPDATE SKIP LOCKED)`,
  );
  return rowCount ?? 0;
}

export function tooManyRequests(result: RateLimitResult): Response {
  return Response.json(
    { error: 'Too many requests' },
    { status: 429, headers: { 'Retry-After': String(result.retryAfterSeconds) } },
  );
}
