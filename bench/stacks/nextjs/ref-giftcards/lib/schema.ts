export const SCHEMA = `
CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  name text NOT NULL,
  api_key_hash bytea NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- A card exists for the outside once 'asked' is true: the provider has its charge. Before that it only counts for the
-- daily limit while an attempt to ask for the charge is alive, which is until asking_until. An attempt that fails, or
-- a process that dies, leaves a row that counts for nothing and that the same Idempotency-Key can bring back.
-- 'expired' is not stored: it is an active card whose last day has passed.
CREATE TABLE IF NOT EXISTS cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers,
  idempotency_key text NOT NULL,
  ordered_on date NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'failed')),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  bonus_minor bigint NOT NULL CHECK (bonus_minor >= 0),
  balance_minor bigint NOT NULL DEFAULT 0 CHECK (balance_minor BETWEEN 0 AND amount_minor + bonus_minor),
  code text UNIQUE,
  expires_on date,
  asked boolean NOT NULL DEFAULT false,
  asking_until timestamptz,
  attempt uuid,
  charge_id text,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (customer_id, idempotency_key),
  CHECK ((status = 'active') = (code IS NOT NULL AND expires_on IS NOT NULL AND paid_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS cards_customer_day ON cards (customer_id, ordered_on);

CREATE TABLE IF NOT EXISTS spends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES cards,
  customer_id uuid NOT NULL REFERENCES customers,
  idempotency_key text NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  given_back_minor bigint NOT NULL DEFAULT 0 CHECK (given_back_minor BETWEEN 0 AND amount_minor),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (customer_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS give_backs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spend_id uuid NOT NULL REFERENCES spends,
  idempotency_key text NOT NULL UNIQUE,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
`;
