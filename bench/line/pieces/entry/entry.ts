// How people get in: a code that is sent or handed over, a password, and the session after it. How to use it: README.md
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { stay, turn, type Client, type Pool } from '../turns/turns.ts';

type Db = Pick<Client, 'query'>;
/** 'wrong': it is not that one. 'gone': it ended, or was used, or there was none. 'wait': too many tries. */
export type Answer = 'in' | 'wrong' | 'gone' | 'wait';

export const TABLES = `
CREATE TABLE IF NOT EXISTS entry_codes (id bigserial PRIMARY KEY, sent_to text NOT NULL, salt text NOT NULL, hash text NOT NULL, given_by text,
  made_at timestamptz NOT NULL DEFAULT now(), ends_at timestamptz NOT NULL, used_at timestamptz, tries integer NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS entry_codes_to ON entry_codes (sent_to, id);
CREATE TABLE IF NOT EXISTS entry_tries (id bigserial PRIMARY KEY, about text NOT NULL, at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS entry_tries_about ON entry_tries (about, at);
CREATE TABLE IF NOT EXISTS entry_passwords (who text PRIMARY KEY, hash text NOT NULL, changed_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS entry_sessions (hash text PRIMARY KEY, who text NOT NULL, made_at timestamptz NOT NULL DEFAULT now(), ends_at timestamptz NOT NULL);
CREATE INDEX IF NOT EXISTS entry_sessions_who ON entry_sessions (who);`;

export const LIMITS = { codesIn15: 5, triesByCode: 5, triesIn30: 10 };

const sha = (x: string) => createHash('sha256').update(x).digest('hex');
const same = (a: string, b: string) => timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
const tooMany = async (db: Db, about: string) => (await db.query("SELECT count(*)::int AS n FROM entry_tries WHERE about = $1 AND at > now() - interval '30 minutes'", [about])).rows[0].n >= LIMITS.triesIn30;

/** A cellphone as it is kept: country and number, only digits. null if it is not one. Without a country, the one of the business. */
export function cellphone(typed: unknown, country = '57', shape = /^3\d{9}$/): string | null {
  if (typeof typed !== 'string' || /[^\d\s()+.-]/.test(typed)) return null;
  const d = typed.replace(/\D/g, '');
  if (shape.test(d)) return country + d;
  if (d.startsWith(country) && shape.test(d.slice(country.length))) return d;
  return typed.trim().startsWith('+') && !d.startsWith(country) && /^[1-9]\d{7,14}$/.test(d) ? d : null;
}

// ---------------------------------------------------------------- a code

/** A new code for `to`; the ones before stop working. Inside a turn. It is sent afterwards, outside. by: who hands it over by hand; it lasts a day and is not counted as asked for. */
export async function makeCode(db: Db, to: string, { by, minutes = by ? 1440 : 10 }: { by?: string; minutes?: number } = {}): Promise<{ code: string } | { wait: true }> {
  if (!by) {
    const { rows } = await db.query("SELECT count(*)::int AS n FROM entry_codes WHERE sent_to = $1 AND given_by IS NULL AND made_at > now() - interval '15 minutes'", [to]);
    if (rows[0].n >= LIMITS.codesIn15) return { wait: true };
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0'), salt = randomBytes(16).toString('hex');
  await db.query('UPDATE entry_codes SET ends_at = now() WHERE sent_to = $1 AND used_at IS NULL AND ends_at > now()', [to]);
  await db.query('INSERT INTO entry_codes (sent_to, salt, hash, given_by, ends_at) VALUES ($1, $2, $3, $4, now() + make_interval(mins => $5))', [to, salt, sha(salt + code), by ?? null, minutes]);
  return { code };
}

/** Inside a turn. A wrong one counts also when the call is refused, and asking for another code does not begin the count again. */
export async function tryCode(db: Db, to: string, code: unknown): Promise<Answer> {
  const about = `code:${to}`;
  if (await tooMany(db, about)) return 'wait';
  const { rows: [c] } = await db.query('SELECT id, salt, hash, tries FROM entry_codes WHERE sent_to = $1 AND used_at IS NULL AND ends_at > now() ORDER BY id DESC LIMIT 1', [to]);
  if (!c || c.tries >= LIMITS.triesByCode) return 'gone';
  if (typeof code !== 'string' || !same(sha(c.salt + code.trim()), c.hash)) {
    stay(async (d) => { await d.query('UPDATE entry_codes SET tries = tries + 1 WHERE id = $1', [c.id]); await d.query('INSERT INTO entry_tries (about) VALUES ($1)', [about]); });
    return 'wrong';
  }
  await db.query('UPDATE entry_codes SET used_at = now() WHERE id = $1', [c.id]);
  return 'in';
}

// ---------------------------------------------------------------- a password

const stretch = (p: string, salt: Buffer) => new Promise<Buffer>((ok, no) => { scrypt(p.normalize('NFKC'), salt, 32, (e, k) => (e ? no(e) : ok(k))); });
const nobody = `${'00'.repeat(16)}:${'00'.repeat(32)}`; // whoever does not exist takes as long as whoever does

/** It goes outside a turn: making it slow is what protects it. close: ends the sessions that this person had open. */
export async function setPassword(pool: Pool, who: string, password: string, { close = true } = {}): Promise<void> {
  if (password.length < 8) throw new Error('a password has eight characters or more');
  const salt = randomBytes(16), hash = `${salt.toString('hex')}:${(await stretch(password, salt)).toString('hex')}`;
  await turn(pool, async (db) => {
    await db.query('INSERT INTO entry_passwords (who, hash) VALUES ($1, $2) ON CONFLICT (who) DO UPDATE SET hash = $2, changed_at = now()', [who, hash]);
    if (close) await leave(db, who);
  });
}

/** It goes outside a turn. The try is written before looking, so that many at once are not more than the limit. */
export async function tryPassword(pool: Pool, who: string, password: unknown): Promise<Exclude<Answer, 'gone'>> {
  const about = `password:${who}`;
  const t = await turn(pool, async (db) => {
    if (await tooMany(db, about)) return null;
    const { rows: [n] } = await db.query('INSERT INTO entry_tries (about) VALUES ($1) RETURNING id', [about]);
    return { id: n.id, hash: (await db.query('SELECT hash FROM entry_passwords WHERE who = $1', [who])).rows[0]?.hash as string | undefined };
  });
  if (!t) return 'wait';
  const [salt, kept] = (t.hash ?? nobody).split(':'), given = await stretch(typeof password === 'string' ? password.slice(0, 1000) : '', Buffer.from(salt, 'hex'));
  if (!timingSafeEqual(given, Buffer.from(kept, 'hex')) || !t.hash) return 'wrong';
  await turn(pool, (db) => db.query('DELETE FROM entry_tries WHERE id = $1', [t.id]));
  return 'in';
}

// ---------------------------------------------------------------- the session

/** Inside the same turn that let them in. Gives what the person carries; only its trace is kept. */
export async function enter(db: Db, who: string, days = 30): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await db.query('INSERT INTO entry_sessions (hash, who, ends_at) VALUES ($1, $2, now() + make_interval(days => $3))', [sha(token), who, days]);
  return token;
}
const NAME = 'entry';
/** For the `set-cookie` of the answer: the page never sees it, so nobody can take it from there. Without a token, it takes it away. headers: the ones of the call, which say if it came by https. */
export const cookie = (headers: Headers, token?: string, days = 30) => `${NAME}=${token ?? ''}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? days * 86400 : 0}${headers.get('x-forwarded-proto')?.split(',')[0].trim() === 'https' ? '; Secure' : ''}`;
const carried = (headers: Headers) => /^Bearer\s+(\S+)$/i.exec(headers.get('authorization') ?? '')?.[1] ?? new RegExp(`(?:^|;\\s*)${NAME}=([^;]+)`).exec(headers.get('cookie') ?? '')?.[1] ?? null;

/** Who calls, or null. Whether that person may still work here is a question for your own table, in each call. */
export async function caller(db: Db, headers: Headers): Promise<string | null> {
  const token = carried(headers);
  return token ? (await db.query('SELECT who FROM entry_sessions WHERE hash = $1 AND ends_at > now()', [sha(token)])).rows[0]?.who ?? null : null;
}
/** Goes out: with headers, only here; with who, everywhere, which is what is done when somebody no longer works here or loses the telephone. */
export async function leave(db: Db, from: Headers | string): Promise<void> {
  if (typeof from === 'string') { await db.query('DELETE FROM entry_sessions WHERE who = $1', [from]); return; }
  const token = carried(from); if (token) await db.query('DELETE FROM entry_sessions WHERE hash = $1', [sha(token)]);
}

/** Whoever installs the application, with the key of its environment. Without that key set, nobody. */
export const operator = (headers: Headers, env: Record<string, string | undefined> = process.env) => !!env.ADMIN_KEY && same(headers.get('x-admin-key') ?? '', env.ADMIN_KEY);
