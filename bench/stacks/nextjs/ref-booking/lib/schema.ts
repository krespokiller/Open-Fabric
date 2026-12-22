export const SCHEMA = `
CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  name text NOT NULL,
  api_key_hash bytea NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  position bigint GENERATED ALWAYS AS IDENTITY,
  name text NOT NULL,
  hourly_price_minor bigint NOT NULL CHECK (hourly_price_minor > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- A booking exists for the outside once 'asked' is true: the provider has its charge. Before that it only holds the
-- room while an attempt to ask for the charge is alive, which is until asking_until. An attempt that fails, or a
-- process that dies, leaves a row that holds nothing and that the same Idempotency-Key can bring back.
CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  position bigint GENERATED ALWAYS AS IDENTITY,
  customer_id uuid NOT NULL REFERENCES customers,
  idempotency_key text NOT NULL,
  room_id uuid NOT NULL REFERENCES rooms,
  start_at timestamptz NOT NULL,
  day date NOT NULL,
  hours int NOT NULL CHECK (hours BETWEEN 1 AND 4),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'failed', 'cancelled')),
  total_minor bigint NOT NULL,
  deposit_minor bigint NOT NULL,
  refund_minor bigint NOT NULL DEFAULT 0 CHECK (refund_minor BETWEEN 0 AND deposit_minor),
  asked boolean NOT NULL DEFAULT false,
  asking_until timestamptz,
  attempt uuid,
  charge_id text,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (customer_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS bookings_room_day ON bookings (room_id, day);
CREATE INDEX IF NOT EXISTS bookings_customer_day ON bookings (customer_id, day);
CREATE INDEX IF NOT EXISTS bookings_day ON bookings (day);
`;
