import type { PoolClient } from 'pg';
import { pool } from '@/lib/db';

const TIMEOUT_MS = 10_000;
const LEASE_SECONDS = 60; // must be well above the timeout: after it, another process may send the message again
const MAX_ATTEMPTS = 10; // over about 9 minutes; each one more doubles the time
const BATCH = 5; // sent in parallel; each one needs a connection of the pool when it ends
const POLL_MS = 1000;

export type OutboxMessage = {
  id: string; kind: string; ref: string | null; url: string; method: string; body: string; attempts: number;
};
export type Outcome = { ok: boolean; retry: boolean; httpStatus?: number; responseBody?: string; error?: string };

/** ADAPT. Headers added when sending, such as Authorization. Secrets go here, never in the table. */
function secretHeaders(_message: OutboxMessage): Record<string, string> {
  return {};
}

/**
 * ADAPT. Runs when a message ends, in the transaction that records it: save here what the service
 * answered, or undo what depended on the call. If it throws, the call is repeated later.
 */
async function onSettled(_client: PoolClient, _message: OutboxMessage, _status: 'sent' | 'dead', _outcome: Outcome) {}

const SCHEMA = `
  SELECT pg_advisory_xact_lock(727401);
  CREATE TABLE IF NOT EXISTS outbox_messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), kind text NOT NULL, ref text,
    url text NOT NULL, method text NOT NULL, body text NOT NULL,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'dead')),
    attempts int NOT NULL DEFAULT 0,
    next_attempt_at timestamptz NOT NULL DEFAULT now(),
    http_status int, response_body text, last_error text,
    created_at timestamptz NOT NULL DEFAULT now(), settled_at timestamptz
  );
  CREATE INDEX IF NOT EXISTS outbox_messages_due ON outbox_messages (next_attempt_at) WHERE status = 'pending';`;

let created = false;
let creating: Promise<void> | undefined;

/** Creates the table on first use. Inside a transaction, pass its client. */
export async function ready(client?: PoolClient): Promise<void> {
  if (created) return;
  if (client) {
    // Not remembered: the caller may still roll back.
    const { rows } = await client.query("SELECT to_regclass('outbox_messages') AS found");
    if (!rows[0].found) await client.query(SCHEMA);
    return;
  }
  creating ??= pool.query(SCHEMA).then(() => { created = true; }, (error) => { creating = undefined; throw error; });
  return creating;
}

/** Records a call in the caller's transaction: it is sent only if that transaction commits. */
export async function enqueue(
  client: PoolClient,
  message: { kind: string; ref?: string; url: string; method?: 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body: unknown },
): Promise<string> {
  const url = new URL(message.url);
  if (!/^https?:$/.test(url.protocol)) throw new TypeError('The outbox only sends to http and https');
  await ready(client);
  const { rows } = await client.query<{ id: string }>(
    'INSERT INTO outbox_messages (kind, ref, url, method, body) VALUES ($1, $2, $3, $4, $5) RETURNING id',
    [message.kind, message.ref ?? null, url.href, message.method ?? 'POST', JSON.stringify(message.body ?? null)],
  );
  startOutbox();
  return rows[0].id;
}

/** Starts the delivery loop of this process, once. enqueue() calls it. */
export function startOutbox(): void {
  const state = globalThis as { outboxStarted?: boolean }; // one per process, not one per bundle
  if (state.outboxStarted) return;
  state.outboxStarted = true;
  const tick = async () => {
    try {
      while ((await deliverDue()) === BATCH);
    } catch (error) {
      console.error('outbox: delivery failed', error);
    }
    setTimeout(tick, POLL_MS).unref();
  };
  void tick();
}

/** Sends one batch of due messages and returns how many it took. Safe to call from several processes. */
export async function deliverDue(): Promise<number> {
  await ready();
  // Taking a message moves its next attempt ahead (the lease): no transaction stays open during the call.
  const { rows } = await pool.query<OutboxMessage>(
    `UPDATE outbox_messages SET attempts = attempts + 1, next_attempt_at = now() + make_interval(secs => $2)
     WHERE id IN (
       SELECT id FROM outbox_messages WHERE status = 'pending' AND next_attempt_at <= now()
       ORDER BY next_attempt_at LIMIT $1 FOR UPDATE SKIP LOCKED) RETURNING id, kind, ref, url, method, body, attempts`,
    [BATCH, LEASE_SECONDS]);
  await Promise.all(rows.map(async (message) => {
    const outcome = await send(message);
    try {
      await settle(message, outcome, true);
    } catch (error) {
      console.error(`outbox: could not record message ${message.id}`, error);
      await settle(message, { ...outcome, ok: false, retry: true, error: `onSettled: ${error}` }, false);
    }
  }));
  return rows.length;
}

async function send(message: OutboxMessage): Promise<Outcome> {
  try {
    const response = await fetch(message.url, {
      method: message.method,
      // The same key in every attempt lets the service discard repeats.
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': message.id, ...secretHeaders(message) },
      body: message.body,
      redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const responseBody = (await response.text()).slice(0, 10_000).replaceAll('\0', '');
    const { ok, status: httpStatus } = response;
    // Other 3xx and 4xx would not change. A 409 to a repeat can mean that the earlier attempt is still running.
    const retry = httpStatus >= 500 || [408, 425, 429].includes(httpStatus) || (httpStatus === 409 && message.attempts > 1);
    return { ok, retry, httpStatus, responseBody, error: ok ? undefined : `HTTP ${httpStatus}` };
  } catch (error) {
    return { ok: false, retry: true, error: String(error) };
  }
}

async function settle(message: OutboxMessage, outcome: Outcome, runHook: boolean): Promise<void> {
  const status = outcome.ok ? 'sent' : outcome.retry && message.attempts < MAX_ATTEMPTS ? 'pending' : 'dead';
  // 1, 2, 4, 8... seconds, plus up to 20% so that failed messages do not come back all at once.
  const delay = 2 ** (message.attempts - 1) * (1 + Math.random() * 0.2);
  const client = await pool.connect();
  let broken = false;
  try {
    await client.query('BEGIN');
    // No row: the lease expired and another process has the message.
    const { rowCount } = await client.query(
      `UPDATE outbox_messages SET status = $3, http_status = $4, response_body = $5, last_error = $6,
         next_attempt_at = now() + make_interval(secs => $7), settled_at = CASE WHEN $3 <> 'pending' THEN now() END
       WHERE id = $1 AND attempts = $2 AND status = 'pending'`,
      [message.id, message.attempts, status, outcome.httpStatus, outcome.responseBody, outcome.error, delay]);
    if (rowCount && status !== 'pending' && runHook) await onSettled(client, message, status, outcome);
    // PostgreSQL answers ROLLBACK to a COMMIT when the hook hid a failed query.
    if ((await client.query('COMMIT')).command !== 'COMMIT') throw new Error('The transaction was rolled back');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => { broken = true; });
    throw error;
  } finally {
    client.release(broken);
  }
}
