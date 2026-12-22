import { Pool, types, type PoolClient } from 'pg';
import { SCHEMA } from './schema';

// Amounts are capped on the way in, so sums and counts fit in a JavaScript number. Days stay as text.
types.setTypeParser(types.builtins.INT8, Number);
types.setTypeParser(types.builtins.DATE, (day) => day);

// Next.js can load this module more than once in a process: the pool lives in globalThis so that there is only one.
const shared = globalThis as unknown as { dbPool?: Pool; dbReady?: Promise<void> };

function createPool() {
  const created = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    connectionTimeoutMillis: 10_000,
    statement_timeout: 10_000,
    idle_in_transaction_session_timeout: 15_000,
    options: '-c timezone=UTC',
  });
  // Without a listener, an idle connection that breaks would stop the process.
  created.on('error', (err) => console.error('Idle database connection lost:', err.message));
  return created;
}

export const pool = (shared.dbPool ??= createPool());

export type Db = Pick<PoolClient, 'query'>;

// Resolves when the tables exist. A failed attempt is forgotten, so the next request tries again.
export function ready(): Promise<void> {
  return (shared.dbReady ??= createTables().catch((err) => {
    shared.dbReady = undefined;
    throw err;
  }));
}

function createTables() {
  return transaction(async (db) => {
    // Two instances that start together must not create the tables at the same time.
    await db.query('SELECT pg_advisory_xact_lock(726354)');
    await db.query(SCHEMA);
  });
}

// Serialization failure, deadlock, and a unique key that another transaction took first: running again solves them.
const RETRY = new Set(['40001', '40P01', '23505']);

// Runs `work` in one transaction. `work` must use only the connection it gets: asking the pool for a second one while
// holding the first can block every request.
export async function transaction<T>(work: (db: Db) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const client = await pool.connect();
    let broken: Error | undefined;
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch((e: Error) => { broken = e; });
      if (attempt >= 3 || !RETRY.has((err as { code?: string }).code ?? '')) throw err;
    } finally {
      client.release(broken);
    }
  }
}
