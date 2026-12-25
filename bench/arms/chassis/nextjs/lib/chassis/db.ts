import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';
import { types, type Pool, type PoolClient, type QueryConfig, type QueryResult } from 'pg';
import { fail, type Constraints } from './fail';

export type Param = string | number | bigint | boolean | Date | Buffer | null | readonly Param[];

/** A piece of SQL with its values apart. A value never becomes part of the text. */
export class Sql {
  parts: readonly string[];
  values: readonly (Param | Sql)[];
  constructor(parts: readonly string[], values: readonly (Param | Sql)[]) {
    this.parts = parts;
    this.values = values;
  }
}

/** A piece to put inside a query: db.rows`select * from t where true ${city ? sql`and city = ${city}` : sql``}`. */
export const sql = (parts: TemplateStringsArray, ...values: (Param | Sql)[]): Sql => new Sql(parts, values);

function render(query: Sql, params: Param[]): string {
  return query.parts.reduce((text, part, i) => {
    const value = query.values[i - 1];
    return text + (value instanceof Sql ? render(value, params) : `$${params.push(value)}`) + part;
  });
}

type Query<R> = (parts: TemplateStringsArray, ...values: (Param | Sql)[]) => Promise<R>;

export interface Db {
  /** All the rows. */
  rows<T = Record<string, unknown>>(...query: Parameters<Query<T>>): Promise<T[]>;
  /** The first row, or undefined. */
  first<T = Record<string, unknown>>(...query: Parameters<Query<T>>): Promise<T | undefined>;
  /** The first row; when there is none the request ends with a 404. */
  oneOr404<T = Record<string, unknown>>(...query: Parameters<Query<T>>): Promise<T>;
  /** How many rows it touched. */
  run: Query<number>;
  /** node-postgres itself, for what is not here. */
  client: { query(text: string | QueryConfig, values?: unknown[]): Promise<QueryResult> };
}

const toNumber = (text: string): number => {
  const n = Number(text);
  if (Number.isInteger(n) && !Number.isSafeInteger(n)) throw new Error(`${text} does not fit in a JavaScript number: select it as ::text`);
  return n;
};
const listOf = (one: (text: string) => unknown) => (text: string) =>
  (types.getTypeParser(1009 as any)(text) as (string | null)[]).map((item) => (item === null ? null : one(item)));
const same = (text: string) => text;
// bigint and numeric come as numbers (sum() and count() give those), a date as its text, a time as f.time() gives it.
const PARSERS: Record<number, (text: string) => unknown> = {
  20: toNumber, 1700: toNumber, 1082: same, 1083: (text) => text.replace(/^(\d\d:\d\d):00$/, '$1'),
  1016: listOf(toNumber), 1231: listOf(toNumber), 1182: listOf(same),
};
const parsers = { getTypeParser: ((oid: number, format?: 'text') => PARSERS[oid] ?? types.getTypeParser(oid, format)) as typeof types.getTypeParser };

/** The `db` of transactions. `once` works only with these. */
export const inTransaction = new WeakSet<Db>();

/** Gives the `db`, and a function that closes it for ever and says how many queries were still running. */
export function makeDb(client: Pick<PoolClient, 'query'>, onError: (error: unknown) => void = () => {}): [Db, () => number] {
  let [over, running] = [false, 0];
  const query = (config: string | QueryConfig, values?: unknown[]): Promise<QueryResult> => {
    if (over) return Promise.reject(new Error('this db is no longer usable: its request is over. In afterCommit use app.transaction; with Promise.all or forEach, one branch had already failed or nobody waited: use a for loop'));
    running++;
    const result = client.query({ types: parsers, ...(typeof config === 'string' ? { text: config, values } : config) } as QueryConfig);
    result.then(() => { running--; }, (error) => { running--; onError(error); });
    return result;
  };
  const send = (parts: readonly string[], values: readonly (Param | Sql)[]) => {
    const params: Param[] = [];
    return query(render(new Sql(parts, values), params), params);
  };
  const db: Db = {
    rows: async <T>(parts: TemplateStringsArray, ...values: (Param | Sql)[]) => (await send(parts, values)).rows as T[],
    first: async <T>(parts: TemplateStringsArray, ...values: (Param | Sql)[]) => (await send(parts, values)).rows[0] as T | undefined,
    oneOr404: async <T>(parts: TemplateStringsArray, ...values: (Param | Sql)[]) =>
      ((await send(parts, values)).rows[0] as T | undefined) ?? fail(404, 'not_found', 'Not found.'),
    run: async (parts, ...values) => (await send(parts, values)).rowCount ?? 0,
    client: { query },
  };
  return [db, () => { over = true; return running; }];
}

const LIMITS = { TimeZone: 'UTC', lock_timeout: '5s', statement_timeout: '10s', idle_in_transaction_session_timeout: '15s' };
const setLimits = Object.entries(LIMITS).map(([name, value]) => `SET LOCAL ${name} = '${value}'`).join('; ');

/** What a pool lacks to be left alone: it survives connections that drop, and no wait is without end, also outside a transaction. */
export function preparePool(pool: Pool): void {
  pool.on('error', (error) => console.error('an idle connection to the database dropped:', error.message));
  pool.options.connectionTimeoutMillis ||= 10_000;
  pool.options.query_timeout ||= 20 * 1000; // for a network that swallows what is sent
  pool.options.options ||= Object.entries(LIMITS).map(([name, value]) => `-c ${name}=${value}`).join(' ');
}

/** Lends a connection, undoes what was left open when `work` fails, and does not wait for `work` when the connection dies. */
async function withClient<T>(pool: Pool, work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  let dead = false;
  let onError = (_: Error) => {};
  const death = new Promise<never>((_, reject) => { onError = (error) => { dead = true; reject(error); }; });
  client.on('error', onError); // without a listener, a connection that drops ends the process
  try {
    return await Promise.race([work(client), death]);
  } catch (error) {
    dead ||= Object(error).message === 'Query read timeout';
    if (!dead) await client.query('ROLLBACK').catch(() => { dead = true; });
    throw error;
  } finally {
    if (!dead) client.off('error', onError);
    client.release(dead);
  }
}

export type Isolation = 'serializable' | 'repeatable read' | 'read committed';

/** Who loses a race waits for its turn here: in this process, and without holding a connection. */
export class Turns {
  private last = Promise.resolve();
  private door: Promise<void> | undefined;
  /** For those who are not in the queue: waits while somebody has closed the door. */
  async pass(): Promise<void> {
    while (this.door) await this.door;
  }
  /** Waits for the turn. Gives how to close the door, to run alone, and how to leave. */
  async take(): Promise<{ close: () => void; leave: () => void }> {
    const before = this.last;
    let leave = () => {};
    const mine = new Promise<void>((resolve) => { leave = resolve; });
    this.last = mine;
    await before;
    return { close: () => { this.door = mine; }, leave: () => { this.door = undefined; leave(); } };
  }
}

// How many times in all. A clash goes away by itself; a duplicate only if it was a race.
const TRIES: Record<string, number> = { '40001': 20, '40P01': 20, '23505': 2, '23P01': 2, '25006': 2 };
const inside = new AsyncLocalStorage<{ open: boolean }>();

/**
 * Everything that `work` writes is kept, or nothing is. When another request got in the way, `work` runs again from the
 * start, so it must do nothing outside the database. 'read only' becomes 'serializable' by itself if `work` writes.
 */
export async function transaction<T>(
  { pool, constraints, all, route }: { pool: Pool; constraints: Constraints; all: Turns; route: Turns }, isolation: Isolation | 'read only',
  work: (db: Db) => Promise<T>,
): Promise<T> {
  if (inside.getStore()?.open) throw new Error('app.transaction inside a handler that already has one: use its db, or give the route `transaction: false`');
  const tries = (error: unknown): number => (Object.hasOwn(constraints, `${Object(error).constraint}`) ? 0 : TRIES[Object(error).code] ?? 0);
  const deadline = Date.now() + 15_000;
  const turns: Awaited<ReturnType<Turns['take']>>[] = [];
  try {
    for (let attempt = 1; ; attempt++) {
      if (attempt === 1 && isolation !== 'read only') await route.pass();
      if (attempt === 2) turns.push(await route.take());
      if (attempt === 4) turns[0].close(); // it has lost three times: those who arrive at its route wait
      if (attempt === 10) turns.push(await all.take()); // it loses against other routes: now everybody waits, but for the reads
      if (attempt === 10) turns[1].close();
      if (attempt < 10 && isolation !== 'read only') await all.pass();
      let failed: unknown; // the first query that failed, also if the handler caught the error
      try {
        return await withClient(pool, async (client) => {
          const [db, close] = makeDb(client, (error) => { failed ??= error; });
          const state = { open: true };
          inTransaction.add(db);
          try {
            const level = isolation === 'read only' ? 'REPEATABLE READ READ ONLY' : isolation;
            await client.query(`BEGIN ISOLATION LEVEL ${level}; ${setLimits}`);
            const result = await inside.run(state, () => work(db));
            if (close() > 0 && !failed) throw new Error('the handler ended with queries still running: an `await` is missing (forEach does not wait: use a for loop)');
            const { command } = await client.query('COMMIT');
            // PostgreSQL turns the COMMIT into a rollback when a query had failed and the handler hid it.
            // If it answers an error, that is true; anything else would be a lie.
            if (command !== 'ROLLBACK' || (attempt >= tries(failed) && result instanceof Response && result.status >= 400)) return result;
            throw failed ?? new Error('a query failed and its error was hidden: nothing was saved');
          } finally {
            close();
            state.open = false;
          }
        });
      } catch (error) {
        if (isolation === 'read only' && [error, failed].some((one) => Object(one).code === '25006')) {
          isolation = 'serializable';
          attempt = 0;
        } else if (attempt >= Math.max(tries(error), tries(failed)) || Date.now() > deadline) {
          throw Object(error).code === '25P02' ? failed : error;
        }
      }
    }
  } finally {
    for (const turn of turns) turn.leave();
  }
}

/** A step of the schema: SQL, or a function when the data have to be computed (a password). */
export type Step = string | ((db: Db) => Promise<void>);

const BOOT = "BEGIN; SET LOCAL TimeZone = 'UTC'; SET LOCAL lock_timeout = 0; SET LOCAL statement_timeout = 0; SELECT pg_advisory_xact_lock(727001)";

/** Brings the database to the last step. Each step runs once in the life of a database, whoever starts and however many, and is kept or undone alone. */
export function boot(pool: Pool, schema: readonly Step[]): Promise<void> {
  return withClient(pool, async (client) => {
    await client.query(`${BOOT};
      CREATE TABLE IF NOT EXISTS chassis_steps (step integer PRIMARY KEY, content text, applied_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS chassis_answers (id text PRIMARY KEY, content text NOT NULL, status integer, headers jsonb, body bytea,
        created_at timestamptz NOT NULL DEFAULT now());
      DELETE FROM chassis_answers WHERE created_at < now() - interval '30 days';
      COMMIT`);
    for (const [i, step] of schema.entries()) {
      // Only a digest, without the spaces: a step may hold a secret, and a formatter may move it.
      const content = typeof step === 'string' ? createHash('sha256').update(step.replace(/\s+/g, ' ').trim()).digest('hex') : null;
      await client.query(BOOT);
      const { rows: [done] } = await client.query<{ content: string | null }>('SELECT content FROM chassis_steps WHERE step = $1', [i]);
      if (done && done.content !== content) {
        throw new Error(`schema[${i}] is not the one that this database has. Leave it as it was and add the change as a new step at the end (or, if the data do not matter, drop the database). If its text depends on the environment, make it a function.`);
      }
      if (!done) {
        try {
          const [db, close] = makeDb(client);
          await (typeof step === 'string' ? client.query({ text: step, query_timeout: 2 ** 31 - 1 } as QueryConfig) : step(db));
          if (close() > 0) throw new Error('it ended with queries still running: an `await` is missing');
        } catch (error) {
          throw new Error(`schema[${i}] failed, and nothing of it was kept: ${Object(error).message}`, { cause: error });
        }
        await client.query('INSERT INTO chassis_steps (step, content) VALUES ($1, $2)', [i, content]);
      }
      await client.query('COMMIT');
    }
  });
}
