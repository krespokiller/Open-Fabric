export const SCHEMA = `
CREATE TABLE IF NOT EXISTS couriers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text NOT NULL,
  api_key_hash bytea NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  courier_id uuid NOT NULL REFERENCES couriers,
  idempotency_key text NOT NULL UNIQUE,
  deliveries int NOT NULL CHECK (deliveries > 0),
  expected_minor bigint NOT NULL,
  counted_minor bigint NOT NULL,
  fees_minor bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  position bigint GENERATED ALWAYS AS IDENTITY,
  idempotency_key text NOT NULL UNIQUE,
  address text NOT NULL,
  distance_m bigint NOT NULL CHECK (distance_m >= 0),
  cash_minor bigint NOT NULL CHECK (cash_minor >= 0),
  deliver_by timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'taken', 'picked_up', 'delivered', 'failed', 'cancelled')),
  courier_id uuid REFERENCES couriers,
  finished_at timestamptz,
  fee_minor bigint,
  settlement_id uuid REFERENCES settlements,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((status IN ('delivered', 'failed')) = (finished_at IS NOT NULL AND fee_minor IS NOT NULL)),
  CHECK (status IN ('open', 'cancelled') OR courier_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS deliveries_open ON deliveries (deliver_by, position) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS deliveries_unsettled ON deliveries (courier_id) WHERE settlement_id IS NULL;
CREATE INDEX IF NOT EXISTS deliveries_finished ON deliveries (finished_at);
`;
