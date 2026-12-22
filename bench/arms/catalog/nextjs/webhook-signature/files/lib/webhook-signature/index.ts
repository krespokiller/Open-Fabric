import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { PoolClient } from 'pg';
import { pool } from '@/lib/db';

// Change these to what the sender documents.
const TIMESTAMP_HEADER = 'x-webhook-timestamp'; // Unix time in seconds
const SIGNATURE_HEADER = 'x-webhook-signature'; // hex, with or without "sha256="
const TOLERANCE_SECONDS = 300;

export class WebhookError extends Error {
  constructor(readonly status: 400 | 401, message: string) {
    super(message);
  }
  toResponse(): Response {
    return Response.json({ error: this.message }, { status: this.status });
  }
}

const SCHEMA = `
  SELECT pg_advisory_xact_lock(727401);
  CREATE TABLE IF NOT EXISTS processed_webhooks (
    source text NOT NULL,
    event_id text NOT NULL,
    fingerprint text NOT NULL,
    payload text NOT NULL,
    ignored text,
    processed_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (source, event_id, fingerprint)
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

/** HMAC-SHA256 of `<timestamp>.<raw body>` in hex. Also useful to sign requests in tests. */
export function sign(secret: string, timestamp: string | number, rawBody: string | Uint8Array): string {
  return createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest('hex');
}

/** Throws a 401 error unless the signature is valid and recent. The body must be the bytes received. */
export function verify(
  secret: string,
  headers: Headers,
  rawBody: Uint8Array,
  nowSeconds = Date.now() / 1000,
): void {
  if (!secret) throw new Error('The webhook secret is not configured');
  const timestamp = headers.get(TIMESTAMP_HEADER) ?? '';
  const signature = /^(?:sha256=)?([0-9a-f]{64})$/i.exec(headers.get(SIGNATURE_HEADER) ?? '')?.[1];
  if (!/^\d{1,12}$/.test(timestamp) || !signature) {
    throw new WebhookError(401, 'Missing or malformed signature');
  }
  const expected = Buffer.from(sign(secret, timestamp, rawBody), 'hex');
  if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) {
    throw new WebhookError(401, 'Invalid signature');
  }
  if (Math.abs(nowSeconds - Number(timestamp)) > TOLERANCE_SECONDS) {
    throw new WebhookError(401, 'Timestamp outside the accepted window');
  }
}

/** What an effect returns when the event changed nothing: the reason, saved in the column `ignored`. */
export type Ignored = string | void;

// The order of the properties of an object does not make another event.
const canonical = (payload: unknown) =>
  JSON.stringify(payload ?? null, (_name, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value,
  );

/**
 * Runs the effect once per event, in one transaction with the record of the event.
 * An event is its id and its payload: senders reuse an id, for example for a failure and then a success.
 * If the effect throws, the event is not recorded and a new delivery runs it again.
 * A simultaneous repeat waits for the first one. Returns false when the event had been processed.
 */
export async function processOnce(
  source: string,
  eventId: string,
  payload: unknown,
  effect: (client: PoolClient) => Promise<Ignored>,
): Promise<boolean> {
  const text = canonical(payload);
  const event = [source, eventId, createHash('sha256').update(text).digest('hex')];
  await ready();
  const client = await pool.connect();
  let broken = false;
  try {
    await client.query('BEGIN');
    const claim = await client.query(
      `INSERT INTO processed_webhooks (source, event_id, fingerprint, payload) VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING`,
      [...event, text],
    );
    const ignored = claim.rowCount === 1 ? await effect(client) : undefined;
    if (ignored) {
      await client.query(
        'UPDATE processed_webhooks SET ignored = $4 WHERE source = $1 AND event_id = $2 AND fingerprint = $3',
        [...event, ignored.replaceAll('\0', '')], // PostgreSQL does not accept the NUL character
      );
    }
    // PostgreSQL answers ROLLBACK to a COMMIT when the effect hid a failed query.
    const { command } = await client.query('COMMIT');
    if (command !== 'COMMIT') throw new Error('The webhook transaction was rolled back');
    return claim.rowCount === 1;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => { broken = true; });
    throw error;
  } finally {
    client.release(broken);
  }
}

/** The whole route: verify, parse, process once. Answers 200 to a repeat so that the sender stops. */
export async function receiveWebhook<Event extends { id: string }>(
  request: Request,
  options: { source: string; secret: string | undefined },
  effect: (event: Event, client: PoolClient) => Promise<Ignored>,
): Promise<Response> {
  try {
    const rawBody = new Uint8Array(await request.arrayBuffer());
    verify(options.secret ?? '', request.headers, rawBody);
    const event = parse(rawBody) as Event;
    const processed = await processOnce(options.source, event.id, event, (client) => effect(event, client));
    return Response.json({ received: true, duplicate: !processed });
  } catch (error) {
    if (error instanceof WebhookError) return error.toResponse();
    throw error; // 500: the sender delivers it again
  }
}

function parse(rawBody: Uint8Array): { id: string } {
  let event: { id?: unknown } | null;
  try {
    event = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(rawBody));
  } catch {
    throw new WebhookError(400, 'The body is not valid JSON');
  }
  const id = event?.id;
  if (typeof id !== 'string' || !id || id.length > 255 || id.includes('\0')) {
    throw new WebhookError(400, 'The event needs an id of 1 to 255 characters');
  }
  return event as { id: string };
}
