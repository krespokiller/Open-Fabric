import { createHash } from 'node:crypto';
import type { PoolClient } from 'pg';
import { pool } from '@/lib/db';

export class IdempotencyError extends Error {
  constructor(readonly status: 400 | 422, message: string) {
    super(message);
  }
  toResponse(): Response {
    return Response.json({ error: this.message }, { status: this.status });
  }
}

const SCHEMA = `
  SELECT pg_advisory_xact_lock(727401);
  CREATE TABLE IF NOT EXISTS idempotent_requests (
    caller text NOT NULL,
    key text NOT NULL,
    fingerprint text NOT NULL,
    status int,
    body text,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (caller, key)
  );`;

let created = false;
let creating: Promise<void> | undefined;

/** Creates the table on first use. */
export async function ready(): Promise<void> {
  if (created) return;
  creating ??= pool.query(SCHEMA).then(
    () => { created = true; },
    (error) => { creating = undefined; throw error; },
  );
  return creating;
}

/** The Idempotency-Key header, or a 400 error when it is missing or malformed. */
export function idempotencyKey(request: Request): string {
  const key = request.headers.get('idempotency-key') ?? '';
  if (!/^[\x21-\x7e]{1,255}$/.test(key)) {
    throw new IdempotencyError(400, 'Idempotency-Key header required: 1 to 255 visible ASCII characters');
  }
  return key;
}

// The order of the properties of an object does not change the fingerprint.
function fingerprint(operation: string, body: unknown): string {
  const canonical = JSON.stringify([operation, body ?? null], (_name, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value,
  );
  return createHash('sha256').update(canonical).digest('hex');
}

export type IdempotentRequest = {
  /** Who is calling: two callers can use the same key. Take it from the authentication, never from the body. */
  caller: string;
  key: string;
  /** Method and path with its ids, such as "POST /orders/42/pay". Another operation with the same key is refused. */
  operation: string;
  /** The parsed JSON body. */
  body: unknown;
};

/**
 * Runs the handler once per caller and key, in one transaction with the record of its answer.
 * - The handler returns: its writes are committed, and repeats get the same status and body.
 * - The handler throws: everything is rolled back, the error reaches you, and the key can be used again.
 * - A repeat that arrives while the first one runs waits for it on the primary key.
 */
export async function idempotent(
  request: IdempotentRequest,
  handler: (client: PoolClient) => Promise<{ status: number; body?: unknown }>,
): Promise<Response> {
  const { caller, key } = request;
  const print = fingerprint(request.operation, request.body);
  await ready();
  const client = await pool.connect();
  let broken = false;
  try {
    await client.query('BEGIN');
    const claim = await client.query(
      `INSERT INTO idempotent_requests (caller, key, fingerprint) VALUES ($1, $2, $3)
       ON CONFLICT DO NOTHING`,
      [caller, key, print],
    );
    if (claim.rowCount === 0) {
      const { rows } = await client.query(
        'SELECT fingerprint, status, body FROM idempotent_requests WHERE caller = $1 AND key = $2',
        [caller, key],
      );
      await client.query('COMMIT');
      if (rows[0]?.fingerprint !== print) {
        throw new IdempotencyError(422, 'Idempotency-Key was already used with a different request');
      }
      return answer(rows[0].status, rows[0].body, true);
    }

    const result = await handler(client);
    const body = result.body === undefined ? null : JSON.stringify(result.body);
    const response = answer(result.status, body, false); // before the commit: an invalid status must roll back
    await client.query(
      'UPDATE idempotent_requests SET status = $3, body = $4 WHERE caller = $1 AND key = $2',
      [caller, key, result.status, body],
    );
    await client.query('COMMIT');
    return response;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => { broken = true; });
    throw error;
  } finally {
    client.release(broken);
  }
}

function answer(status: number, body: string | null, replayed: boolean): Response {
  const headers = new Headers();
  if (body !== null) headers.set('Content-Type', 'application/json');
  if (replayed) headers.set('Idempotent-Replayed', 'true');
  return new Response(body, { status, headers });
}

/** Deletes old records. A key older than this runs again if it is repeated. */
export async function forgetOlderThan(days: number): Promise<number> {
  await ready();
  const { rowCount } = await pool.query(
    'DELETE FROM idempotent_requests WHERE created_at < now() - make_interval(days => $1)',
    [days],
  );
  return rowCount ?? 0;
}
