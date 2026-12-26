// What the two files of tests of the library share: a database of their own, a small service, and a way to call it.
import assert from 'node:assert/strict';
import { after, before, beforeEach } from 'node:test';
import { Pool } from 'pg';
import { bearer, createApp, hashToken, type Step } from '@/lib/chassis';

const ADMIN = process.env.PG_ADMIN_URL!;
export const NAME = `chs_unit_${process.pid}`;
export const admin = new Pool({ connectionString: ADMIN, max: 2 });
export const url = (name: string) => ADMIN.replace(/\/[^/]*$/, `/${name}`);
export const pool = new Pool({ connectionString: url(NAME), max: 10 });

export const schema: Step[] = [
  `create extension if not exists btree_gist;
   create table people (id integer primary key, token_hash text unique, admin boolean not null default false);
   create table things (id serial primary key, owner integer references people, name text constraint things_name_once unique,
     qty integer constraint qty_not_negative check (qty >= 0), big bigint, dec numeric(10,2), day date, at timestamptz default now());
   create table slots (span tstzrange, exclude using gist (span with &&));
   insert into people values (1, '${hashToken('one')}', true), (2, '${hashToken('two')}', false);`,
];
export const app = createApp({
  pool,
  schema,
  authenticate: async (request, db) => {
    const token = bearer(request);
    return token ? (await db.first<{ id: number; admin: boolean }>`select id, admin from people where token_hash = ${hashToken(token)}`) ?? null : null;
  },
  constraints: { things_name_once: [409, 'name_taken', 'That name is taken.'] },
});

export type Handler = (request: Request, context?: { params: Promise<any> }) => Promise<Response>;
export async function call(route: Handler, { method = 'POST', body, token = 'one', headers = {}, search = '', params = {}, path = '/x' }: {
  method?: string; body?: unknown; token?: string | null; headers?: Record<string, string>; search?: string; params?: object; path?: string;
} = {}) {
  const response = await route(new Request(`http://test${path}${search}`, {
    method,
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  }), { params: Promise.resolve(params) });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null, headers: response.headers };
}
export const ok = (data: unknown = { ok: true }) => Response.json(data);
/** The table of the kept answers: the tests of the second version also run against the first. */
export const answers = async () => (await pool.query("select coalesce(to_regclass('chassis_sealed'), to_regclass('chassis_answers'))::text as t")).rows[0].t as string;
export const count = async () => Number((await pool.query('select count(*) from things')).rows[0].count);

// The log is part of what is tested, and must not fill the screen.
/** What went to the log during a test. */
export const log = { text: '' };
const realError = console.error;
before(async () => {
  console.error = (...parts: unknown[]) => { log.text += `${parts.join(' ')}\n`; };
  await admin.query(`create database ${NAME}`);
  assert.equal((await call(app.route({ public: true, handler: () => ok() }))).status, 200);
});
beforeEach(async () => {
  log.text = '';
  await pool.query('truncate things, slots');
  await pool.query(`delete from ${(await answers())}`);
});
after(async () => {
  await pool.end();
  await admin.query(`drop database ${NAME} with (force)`);
  await admin.end();
  console.error = realError;
});
