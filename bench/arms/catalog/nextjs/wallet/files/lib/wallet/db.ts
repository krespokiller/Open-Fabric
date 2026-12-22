import { types, type PoolClient } from 'pg';
import { pool } from '@/lib/db';

// BIGINT columns arrive as JS numbers. Every amount and balance is kept below 2^53 by the limits and by the table checks.
types.setTypeParser(20, (v) => Number(v));

// Without a listener, an idle connection that the database closes would stop the whole process.
if (pool.listenerCount('error') === 0) pool.on('error', (e) => console.error('idle database connection lost', e));

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS wallet_customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    name TEXT NOT NULL,
    api_key_hash TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  -- balance_minor is a copy of what the ledger says, updated by post() in the transaction that writes the entries.
  CREATE TABLE IF NOT EXISTS wallet_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES wallet_customers(id),
    name TEXT NOT NULL,
    balance_minor BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (customer_id, id),
    CONSTRAINT wallet_balance_range CHECK (balance_minor BETWEEN 0 AND 9007199254740991)
  );
  CREATE TABLE IF NOT EXISTS wallet_topups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id UUID NOT NULL REFERENCES wallet_accounts(id),
    amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'succeeded', 'failed')),
    charge_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  -- One row per money movement. The two UNIQUE columns make a second credit or a second reversal impossible.
  CREATE TABLE IF NOT EXISTS wallet_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kind TEXT NOT NULL,
    account_id UUID NOT NULL REFERENCES wallet_accounts(id),
    amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
    fee_minor BIGINT NOT NULL DEFAULT 0 CHECK (fee_minor >= 0),
    description TEXT,
    topup_id UUID UNIQUE REFERENCES wallet_topups(id),
    reversal_of UUID UNIQUE REFERENCES wallet_transactions(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
  );
  -- Each entry is on a customer account or on a system account ('psp_receivable', 'sales', 'fees').
  CREATE TABLE IF NOT EXISTS wallet_entries (
    id BIGSERIAL PRIMARY KEY,
    transaction_id UUID NOT NULL REFERENCES wallet_transactions(id),
    account_id UUID REFERENCES wallet_accounts(id),
    system_account TEXT,
    side TEXT NOT NULL CHECK (side IN ('debit', 'credit')),
    amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
    balance_after_minor BIGINT,
    UNIQUE (account_id, id),
    CHECK ((account_id IS NULL) <> (system_account IS NULL))
  );
  CREATE TABLE IF NOT EXISTS wallet_idempotency_keys (
    scope TEXT NOT NULL,
    key TEXT NOT NULL,
    fingerprint TEXT NOT NULL,
    status INTEGER,
    body TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (scope, key)
  );
  -- The key has more than the id of the event: the same id with another type or another top-up is not a repetition.
  CREATE TABLE IF NOT EXISTS wallet_webhook_events (
    id TEXT NOT NULL,
    type TEXT NOT NULL,
    topup_id UUID NOT NULL REFERENCES wallet_topups(id),
    outcome TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id, topup_id, type)
  );
  CREATE OR REPLACE FUNCTION wallet_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION '% is append-only', TG_TABLE_NAME; END $$;
  DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'wallet_entries_append_only' AND tgrelid = 'wallet_entries'::regclass) THEN
      CREATE TRIGGER wallet_transactions_append_only BEFORE UPDATE OR DELETE ON wallet_transactions
        FOR EACH ROW EXECUTE FUNCTION wallet_append_only();
      CREATE TRIGGER wallet_entries_append_only BEFORE UPDATE OR DELETE ON wallet_entries
        FOR EACH ROW EXECUTE FUNCTION wallet_append_only();
    END IF;
  END $$;
`;

let schemaReady: Promise<void> | null = null;

// Creates the tables on first use. The advisory lock makes several processes that start together take turns.
export function ready(): Promise<void> {
  schemaReady ??= tx(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(hashtext('wallet_schema'))");
    await c.query(SCHEMA);
  }).catch((e) => {
    schemaReady = null;
    throw e;
  });
  return schemaReady;
}

// Runs `fn` in one transaction. Inside it use only the client it receives: asking the pool for a second connection while
// holding this one stops the whole service when many requests do it at once.
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  let broken: Error | undefined;
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK').catch((rollbackError) => { broken = rollbackError; });
    throw e;
  } finally {
    client.release(broken);
  }
}

export { pool };
