// Everything that writes in the database, one at a time. How to use it: README.md
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';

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

/** It goes with the rest of the tables. */
export const ONCE = `CREATE TABLE IF NOT EXISTS turns_done (who text NOT NULL, what text NOT NULL, key text NOT NULL, body text NOT NULL, status integer NOT NULL, kind text, answer text NOT NULL, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (who, what, key));
CREATE INDEX IF NOT EXISTS turns_done_at ON turns_done (at);`;

/**
 * A turn that is done once although it is asked for again: the same person, the same address and the same `idempotency-key` get the answer of the first time.
 * Without that header it is a turn like any other. A refusal is not kept: trying again looks again. body: what came in the call, already read.
 */
export async function once(pool: Pool, call: { req: Request; who: string; body: unknown }, work: (db: Client) => Promise<Response>): Promise<Response> {
  const key = call.req.headers.get('idempotency-key')?.trim();
  if (!key) return turn(pool, work);
  if (key.length > 200) return Response.json({ message: 'idempotency-key: 200 characters at most', code: 'bad_key' }, { status: 400 });
  const what = `${call.req.method} ${new URL(call.req.url).pathname}`, body = createHash('sha256').update(JSON.stringify(call.body) ?? '').digest('hex');
  return turn(pool, async (db) => {
    const { rows: [was] } = await db.query('SELECT body, status, kind, answer FROM turns_done WHERE who = $1 AND what = $2 AND key = $3', [call.who, what, key]);
    if (was && was.body !== body) return Response.json({ message: 'This idempotency-key was already used for something else', code: 'key_used' }, { status: 422 });
    if (was) return new Response(was.status === 204 ? null : was.answer, { status: was.status, headers: { ...(was.kind ? { 'content-type': was.kind } : {}), 'idempotent-replayed': 'true' } });
    const out = await work(db); if (refused(out)) return out;
    await db.query("DELETE FROM turns_done WHERE at < now() - interval '7 days'");
    await db.query('INSERT INTO turns_done (who, what, key, body, status, kind, answer) VALUES ($1, $2, $3, $4, $5, $6, $7)', [call.who, what, key, body, out.status, out.headers.get('content-type'), await out.clone().text()]);
    return out;
  });
}

const ready = new WeakMap<Pool, Promise<void>>();
/** The tables, once for each process and never two processes at the same time. Call it before anything else, in every address: after the first time it costs nothing. */
export function tables(pool: Pool, sql: string): Promise<void> {
  let p = ready.get(pool);
  if (!p) { p = turn(pool, async (db) => { await db.query(sql); }); ready.set(pool, p); p.catch(() => ready.delete(pool)); }
  return p;
}
