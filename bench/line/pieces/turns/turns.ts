// Everything that writes in the database, one at a time. How to use it: README.md
import { AsyncLocalStorage } from 'node:async_hooks';

/** What `pg` gives: a pool that lends connections. */
export type Client = { query: (text: string, values?: any[]) => Promise<{ rows: any[]; rowCount: number | null }>; release: (broken?: boolean) => void };
export type Pool = { connect: () => Promise<Client> };

type Turn = { db: Client; stays: ((db: Client) => Promise<unknown>)[] };
const mine = new AsyncLocalStorage<Turn>(); // the turn that is under way, for whoever asks for another inside it
let last: Promise<unknown> = Promise.resolve(); // in this process they queue here, so that those who wait hold no connection
const NUMBER = 7205301; // the same for every process that uses this database

const refused = (x: unknown) => x instanceof Response && x.status >= 400;

/**
 * Runs `work` alone: while it runs nobody else writes, so what it reads is still so when it writes.
 * If it throws, or answers a Response of 400 or more, nothing of what it wrote stays, except what was given to `stay`.
 */
export async function turn<T>(pool: Pool, work: (db: Client) => Promise<T>): Promise<T> {
  const inside = mine.getStore();
  if (inside) return work(inside.db);
  const before = last; let done!: () => void;
  last = new Promise<void>((go) => { done = go; });
  await before;
  try {
    const db = await pool.connect(); let broken = false;
    try {
      await db.query('BEGIN');
      await db.query('SELECT pg_advisory_xact_lock($1)', [NUMBER]);
      await db.query('SAVEPOINT before_work');
      const here: Turn = { db, stays: [] }, out = await mine.run(here, () => work(db)), no = refused(out);
      if (no && !here.stays.length) { await db.query('ROLLBACK'); return out; }
      if (no) await db.query('ROLLBACK TO SAVEPOINT before_work');
      for (const s of here.stays) await s(db); // in the same turn: nobody gets in between what was refused and its count
      await db.query('COMMIT');
      return out;
    } catch (e) {
      await db.query('ROLLBACK').catch(() => { broken = true; });
      throw e;
    } finally { db.release(broken); }
  } finally { done(); }
}

/** What has to be written although the answer is a refusal: a wrong code that counts, somebody who tried to enter where they may not. It is written at the end of the turn that is under way, whatever is answered. */
export function stay(write: (db: Client) => Promise<unknown>): void {
  const inside = mine.getStore();
  if (!inside) throw new Error('stay() goes inside a turn');
  inside.stays.push(write);
}

const ready = new WeakMap<Pool, Promise<void>>();
/** The tables, once for each process and never two processes at the same time. Call it before anything else, in every address: after the first time it costs nothing. */
export function tables(pool: Pool, sql: string): Promise<void> {
  let p = ready.get(pool);
  if (!p) { p = turn(pool, async (db) => { await db.query(sql); }); ready.set(pool, p); p.catch(() => ready.delete(pool)); }
  return p;
}
