import { types, type PoolClient } from 'pg';
import { pool } from '@/lib/db';

// BIGINT columns and sums arrive as JS numbers. The limits in validate.ts keep money far below 2^53.
types.setTypeParser(20, (v) => Number.parseInt(v, 10));
// Without a listener, an idle connection that the server closes would stop the whole process.
pool.on('error', (e) => console.error('idle database connection lost', e));

// The statements travel as one query, so they run in one transaction and the lock ends with it.
// To change a table that already exists somewhere, append ALTER TABLE ... ADD COLUMN IF NOT EXISTS.
const SCHEMA = `
  SELECT pg_advisory_xact_lock(hashtext('booking.schema'));
  CREATE TABLE IF NOT EXISTS booking_customers (
    id BIGSERIAL PRIMARY KEY,
    email TEXT NOT NULL,
    name TEXT NOT NULL,
    api_key_hash TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS booking_resources (
    id BIGSERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    price_per_hour_minor BIGINT NOT NULL CHECK (price_per_hour_minor >= 0)
  );
  CREATE TABLE IF NOT EXISTS bookings (
    id UUID PRIMARY KEY,
    resource_id BIGINT NOT NULL REFERENCES booking_resources(id),
    customer_id BIGINT NOT NULL REFERENCES booking_customers(id),
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL CHECK (ends_at > starts_at),
    blocked TSTZRANGE NOT NULL, -- the time taken from the resource: the booking plus its buffer
    status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'cancelled', 'expired', 'payment_failed')),
    price_minor BIGINT NOT NULL CHECK (price_minor >= 0),
    deposit_minor BIGINT NOT NULL CHECK (deposit_minor >= 0),
    hold_expires_at TIMESTAMPTZ NOT NULL,
    charge_id TEXT,
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- No double booking, whatever the code does. The one-number range stands for "same resource" without an extension.
    CONSTRAINT bookings_no_overlap EXCLUDE USING gist (int8range(resource_id, resource_id, '[]') WITH &&, blocked WITH &&)
      WHERE (status IN ('pending', 'confirmed'))
  );
  CREATE INDEX IF NOT EXISTS bookings_by_customer ON bookings (customer_id, created_at);
  CREATE INDEX IF NOT EXISTS bookings_by_start ON bookings (starts_at);
  CREATE TABLE IF NOT EXISTS booking_keys (
    customer_id BIGINT NOT NULL REFERENCES booking_customers(id),
    key TEXT NOT NULL,
    request TEXT NOT NULL,
    booking_id UUID NOT NULL REFERENCES bookings(id) DEFERRABLE INITIALLY DEFERRED,
    PRIMARY KEY (customer_id, key)
  );
  CREATE TABLE IF NOT EXISTS booking_payment_events (
    id TEXT NOT NULL,
    content_hash TEXT NOT NULL, -- an id that comes back with other content is another event, never a repeat to forget
    type TEXT NOT NULL,
    booking_ref TEXT NOT NULL, -- as received: it may name no booking
    charge_id TEXT,
    amount_minor BIGINT,
    outcome TEXT,
    received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id, content_hash)
  );
  -- Money that must go back to a customer. A row is a debt until settled_at is set. One per charge.
  CREATE TABLE IF NOT EXISTS booking_refunds (
    id BIGSERIAL PRIMARY KEY,
    booking_id UUID NOT NULL REFERENCES bookings(id),
    charge_id TEXT NOT NULL DEFAULT '',
    amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
    reason TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    settled_at TIMESTAMPTZ,
    UNIQUE (booking_id, charge_id)
  );
`;

let schemaReady: Promise<void> | null = null;

// Creates the tables on first use. handle() in http.ts awaits it before every endpoint.
export function ready(): Promise<void> {
  return (schemaReady ??= pool.query(SCHEMA).then(() => undefined).catch((e) => {
    schemaReady = null; // the next request tries again
    throw e;
  }));
}

// Runs fn in one transaction. Inside fn use only the client it receives: asking the pool for a second connection while
// holding one stops the service when all of them are taken. For the same reason, never call the provider inside.
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  let broken = false;
  try {
    await client.query("BEGIN; SET LOCAL lock_timeout = '8s'");
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => { broken = true; });
    throw e;
  } finally {
    client.release(broken);
  }
}

export { pool };
