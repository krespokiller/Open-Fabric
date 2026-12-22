import { types, type PoolClient } from 'pg';
import { pool } from '@/lib/db';

// BIGINT columns arrive as JS numbers. Every amount and balance is kept below 2^53 by the limits and by the table checks.
types.setTypeParser(20, (v) => Number(v));
// DATE columns arrive as they are written, YYYY-MM-DD. A JS Date would depend on the time zone of the server.
types.setTypeParser(1082, (v) => v);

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
  -- 'expired' is not stored: expiry.ts says it from expires_on.
  CREATE TABLE IF NOT EXISTS wallet_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES wallet_customers(id), -- who bought it
    amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
    bonus_minor BIGINT NOT NULL CHECK (bonus_minor >= 0),
    balance_minor BIGINT NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'failed')),
    code TEXT UNIQUE,
    expires_on DATE,
    ordered_on DATE NOT NULL,
    charge_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT wallet_balance_range CHECK (balance_minor BETWEEN 0 AND amount_minor + bonus_minor),
    CHECK ((status = 'active') = (code IS NOT NULL) AND (code IS NULL) = (expires_on IS NULL))
  );
  CREATE INDEX IF NOT EXISTS wallet_cards_by_day ON wallet_cards (customer_id, ordered_on);
  -- One row per money movement. UNIQUE sale_of makes a second credit of a card impossible.
  CREATE TABLE IF NOT EXISTS wallet_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kind TEXT NOT NULL,
    card_id UUID NOT NULL REFERENCES wallet_cards(id),
    customer_id UUID REFERENCES wallet_customers(id), -- who made a spend
    amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
    sale_of UUID UNIQUE REFERENCES wallet_cards(id),
    give_back_of UUID REFERENCES wallet_transactions(id), -- the spend: it can have several
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
  );
  CREATE INDEX IF NOT EXISTS wallet_give_backs ON wallet_transactions (give_back_of) WHERE give_back_of IS NOT NULL;
  -- Each entry is on a card or on a system account ('psp_receivable', 'promotions', 'sales').
  CREATE TABLE IF NOT EXISTS wallet_entries (
    id BIGSERIAL PRIMARY KEY,
    transaction_id UUID NOT NULL REFERENCES wallet_transactions(id),
    card_id UUID REFERENCES wallet_cards(id),
    system_account TEXT,
    side TEXT NOT NULL CHECK (side IN ('debit', 'credit')),
    amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
    balance_after_minor BIGINT,
    UNIQUE (card_id, id),
    CHECK ((card_id IS NULL) <> (system_account IS NULL))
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
  -- The key has more than the id of the event: the same id with another type or another card is not a repetition.
  CREATE TABLE IF NOT EXISTS wallet_webhook_events (
    id TEXT NOT NULL,
    type TEXT NOT NULL,
    card_id UUID NOT NULL REFERENCES wallet_cards(id),
    outcome TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id, card_id, type)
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
