// The socket for whoever moves the money. The application speaks one language of its own, and each provider is a translation that is filled in as data
// and not as code: what its amount is called, what its word for "paid" is, how it signs. See README.md.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export type State = 'waiting' | 'received' | 'refused' | 'returned';
/** What the application understands, whoever the provider is. The money comes in the two ways, as text, and there is no plain `amount` on purpose: an application that kept pesos read the cents, and each payment counted a hundred times.
 *  `inUnits`: '70000' is 70,000 pesos. `inCents`: '7000000' is the same, in the smallest unit of that currency. Use the one that your tables keep. */
export type Notice = { id: string; state: State; inUnits: string; inCents: string; currency: string; reference: string; at: string | null };

export type Signature =
  | { kind: 'secret'; header: string }
  /** The header may bring several signatures with commas between them (they are changing the secret): one that is right is enough. `time` is the header that
   *  brings the moment, or `timePrefix` how it begins when it comes in the same header as the signature. */
  | { kind: 'hmac'; header: string; encoding?: 'hex' | 'base64'; prefix?: string; over?: string; time?: string; timePrefix?: string; minutes?: number }
  /** `fields` are the ones that they sign, in order. If each notice brings its own list, `listAt` is where it is, `under` what its paths hang from, and `fields` what goes after it. */
  | { kind: 'fields'; fields: string[]; at: string; listAt?: string; under?: string };
export type Provider = {
  name: string;
  /** The name that the secret has: `NAME` signs their notices and `NAME_API` asks for charges. The secret itself is never written here: it is kept with `save`, or it is in the environment if the whole installation is of one business. */
  secret: string;
  signature: Signature;
  /** Which notices are payments, and real ones: `{ type: ['charge.paid'], livemode: ['true'] }`. The rest are theirs too, and nothing is done with them. */
  only?: Record<string, string[]>;
  /** Where each thing is in what they send: `data.transaction.id`, or `items.0.id`. */
  where: { id: string; state: string; amount: string; reference: string; currency?: string; at?: string };
  /** Their words, and what each one means here. A word that is not in the list is not guessed. */
  words: Record<string, State>;
  /** `whole`: 80000 is 80,000 pesos. `smallest`: 8000000 is 80,000 pesos and no cents. */
  amountIn: 'whole' | 'smallest';
  currency?: string;
  /** How a charge is asked for, if this provider needs it. `{{amount}}`, `{{reference}}`, `{{currency}}`, `{{once}}` and `{{key}}` are filled in. */
  ask?: { url: string; headers?: Record<string, string>; body: unknown; gives: Record<string, string> };
};
export type Reading = { notice: Notice } | { problems: string[] };

const DECIMALS: Record<string, number> = { CLP: 0, PYG: 0, JPY: 0, KRW: 0, VND: 0, KWD: 3, BHD: 3 };
const STATES: State[] = ['waiting', 'received', 'refused', 'returned'];
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

export function look(body: unknown, where: string): unknown {
  return where.split('.').reduce<unknown>((o, k) => (o !== null && typeof o === 'object' && own(o, k) ? (o as Record<string, unknown>)[k] : undefined), body);
}
const text = (x: unknown) => (typeof x === 'string' ? x.trim() : (typeof x === 'number' && Number.isFinite(x)) || typeof x === 'boolean' ? String(x) : '');

/** Money without a single decimal of the machine: it goes from text to text. `null` if it cannot be read without guessing. */
export function smallest(x: unknown, amountIn: Provider['amountIn'], currency: string): string | null {
  if (typeof x === 'number' && Math.abs(x) > Number.MAX_SAFE_INTEGER) return null;
  const m = text(x).match(/^(\d{1,15})(?:\.(\d+))?$/), places = DECIMALS[currency] ?? 2;
  if (!m) return null;
  const cents = (m[2] ?? '').replace(/0+$/, '');
  if (amountIn === 'smallest') return cents ? null : BigInt(m[1]).toString();
  return cents.length > places ? null : BigInt(m[1] + cents.padEnd(places, '0')).toString();
}
export function whole(amount: string, currency: string): string {
  const places = DECIMALS[currency] ?? 2, t = amount.padStart(places + 1, '0');
  return places ? `${t.slice(0, -places)}.${t.slice(-places)}` : t;
}

/** What they sent, in the language of the application. If something is missing or is not understood, it says what, for whoever is filling in the translation. */
export function translate(p: Provider, body: unknown): Reading {
  const problems: string[] = [], get = (k: keyof Provider['where']) => (p.where[k] ? text(look(body, p.where[k] as string)) : '');
  const need = (k: 'id' | 'state' | 'amount' | 'reference') => { const t = get(k); if (!t) problems.push(`${k}: there is nothing in "${p.where[k]}"`); return t; };
  const id = need('id'), word = need('state'), raw = need('amount'), reference = need('reference');
  const currency = (get('currency') || p.currency || '').toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) problems.push('currency: it does not come, and none is set');
  const state = own(p.words, word) ? p.words[word] : undefined;
  if (word && !state) problems.push(`state: nobody has said what "${word.slice(0, 40)}" means`);
  const amount = raw && /^[A-Z]{3}$/.test(currency) ? smallest(look(body, p.where.amount), p.amountIn, currency) : null;
  if (raw && currency && amount === null) problems.push(`amount: "${raw.slice(0, 40)}" cannot be read as money`);
  const when = get('at'), stamp = /^\d{10}$/.test(when) ? Number(when) * 1000 : /^\d{13}$/.test(when) ? Number(when) : Date.parse(when);
  if (problems.length) return { problems };
  return { notice: { id, state: state as State, inUnits: whole(amount as string, currency).replace(/\.0+$/, ''), inCents: amount as string, currency, reference, at: when && Number.isFinite(stamp) ? new Date(stamp).toISOString() : null } };
}

const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length > 0 && x.length === y.length && timingSafeEqual(x, y); };
/** Whether it comes from them. It is made on the text as it arrived, before anything is read. Without a secret in the environment, nothing gets in. */
export function signed(p: Provider, raw: string, headers: Headers, env: Record<string, string | undefined> = process.env, now = Date.now()): boolean {
  const secret = env[p.secret], s = p.signature;
  if (!secret) return false;
  if (s.kind === 'secret') return same(headers.get(s.header) ?? '', secret);
  if (s.kind === 'hmac') {
    const parts = (headers.get(s.header) ?? '').split(',').map((x) => x.trim()), mark = s.timePrefix;
    const time = s.time ? headers.get(s.time) ?? '' : mark ? parts.find((x) => x.startsWith(mark))?.slice(mark.length) ?? '' : '';
    if (s.time || mark) {
      const ms = /^\d{10}$/.test(time) ? Number(time) * 1000 : /^\d{13}$/.test(time) ? Number(time) : Date.parse(time);
      if (!(Math.abs(now - ms) <= (s.minutes ?? 5) * 60000)) return false;
    }
    const over = (s.over ?? '{body}').replace(/\{(body|time)\}/g, (_, k) => (k === 'body' ? raw : time));
    const mine = createHmac('sha256', secret).update(over).digest(s.encoding ?? 'hex'), prefix = s.prefix ?? '';
    return parts.some((x) => x.startsWith(prefix) && same(x.slice(prefix.length), mine));
  }
  let body: unknown; try { body = JSON.parse(raw); } catch { return false; }
  let fields = s.fields;
  if (s.listAt) {
    const list = look(body, s.listAt);
    if (!Array.isArray(list) || !list.every((x) => typeof x === 'string')) return false;
    const theirs = list.map((x) => (s.under ? `${s.under}.${x}` : x));
    // The list comes from outside: it does not count if it leaves out what matters or says something twice.
    if (new Set(theirs).size !== theirs.length || [p.where.id, p.where.state, p.where.amount].some((x) => !theirs.includes(x))) return false;
    fields = [...theirs, ...s.fields];
  }
  const values = fields.map((f) => text(look(body, f)));
  if (!fields.length || values.some((x) => !x)) return false;
  return same(text(look(body, s.at)).toLowerCase(), createHash('sha256').update(values.join('') + secret).digest('hex'));
}

/** Whether this notice is one of those that this translation is for. */
export const ours = (p: Provider, body: unknown): boolean => Object.entries(p.only ?? {}).every(([where, are]) => are.includes(text(look(body, where))));

/** What is wrong in a translation before it is used. An empty list is a good one. */
export function check(p: Provider): string[] {
  const bad: string[] = [];
  if (!/^[a-z][a-z0-9-]{1,30}$/.test(p.name)) bad.push('name: small letters, figures and hyphens');
  if (!/^[A-Z][A-Z0-9_]{2,60}$/.test(p.secret)) bad.push('secret: the NAME of a variable of the environment, and not the secret');
  for (const k of ['id', 'state', 'amount', 'reference'] as const) if (!p.where?.[k]) bad.push(`where.${k}: it is missing`);
  if (!Object.values(p.words ?? {}).includes('received')) bad.push('words: none of them means "received"');
  for (const [w, m] of Object.entries(p.words ?? {})) if (!STATES.includes(m)) bad.push(`words: "${w}" has to mean one of ${STATES.join(', ')}`);
  if (p.amountIn !== 'whole' && p.amountIn !== 'smallest') bad.push('amountIn: whole or smallest');
  for (const [k, v] of Object.entries(p.only ?? {})) if (!Array.isArray(v) || !v.length || !v.every((x) => typeof x === 'string')) bad.push(`only: "${k}" needs a list of words`);
  if (!['secret', 'hmac', 'fields'].includes(p.signature?.kind) || !((p.signature as { header?: string }).header || (p.signature as { at?: string }).at)) bad.push('signature: it has to say how they sign and where the signature comes, or no notice can be believed');
  if (p.signature?.kind === 'fields' && !Array.isArray(p.signature.fields)) bad.push('signature: the list of fields that they sign is missing');
  else if (p.signature?.kind === 'fields' && !p.signature.listAt) for (const f of [p.where?.id, p.where?.state, p.where?.amount]) if (!p.signature.fields.includes(f)) bad.push(`signature: "${f}" is not covered by it, and anybody could change it`);
  if (p.ask) { try { if (new URL(p.ask.url).protocol !== 'https:' || p.ask.url.includes('{{')) throw 0; } catch { bad.push('ask.url: a fixed address that begins with https'); } }
  return bad;
}

type Query = (sql: string, values?: unknown[]) => Promise<{ rows: any[] }>;
type Pool = { connect(): Promise<{ query: Query; release(destroy?: boolean): void }> };
export const TABLES = `
CREATE TABLE IF NOT EXISTS provider_translations (owner text NOT NULL DEFAULT '', name text NOT NULL, translation jsonb NOT NULL, keys text, active boolean NOT NULL DEFAULT false, changed_at timestamptz NOT NULL DEFAULT now(), changed_by text, PRIMARY KEY (owner, name));
CREATE TABLE IF NOT EXISTS provider_notices (
  n bigserial PRIMARY KEY, owner text NOT NULL DEFAULT '', provider text NOT NULL, notice_id text, state text, notice jsonb, raw text NOT NULL, fingerprint text NOT NULL, problems jsonb,
  outcome text NOT NULL CHECK (outcome IN ('done', 'unread', 'clash')), came_at timestamptz NOT NULL DEFAULT now(), read_at timestamptz);
CREATE UNIQUE INDEX IF NOT EXISTS provider_notices_once ON provider_notices (owner, provider, notice_id, state) WHERE outcome = 'done';
CREATE UNIQUE INDEX IF NOT EXISTS provider_notices_waiting ON provider_notices (owner, provider, fingerprint) WHERE outcome <> 'done';`;

type Env = Record<string, string | undefined>;
/** One provider of one business, as it was kept. `owner` is the business: '' if there is only one in the installation. `env` has its secrets and nothing else, for `signed` and `charge`. */
export type Kept = Provider & { owner: string; active: boolean; env: Env };
const MASTER = 'PROVIDER_KEYS_SECRET';
const master = (env: Env) => { const m = env[MASTER] ?? ''; if (m.length < 24) throw new Error(`${MASTER} is not in the environment, or is shorter than 24: without it no key can be kept`); return createHash('sha256').update(m).digest(); };
/** The keys of a provider, closed so that whoever sees the database does not see them, and so that they only open for that business and that provider. */
const close = (keys: object, whose: string, env: Env) => { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', master(env), iv).setAAD(Buffer.from(whose)); const x = Buffer.concat([c.update(JSON.stringify(keys), 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), x]).toString('base64'); };
const open = (kept: string, whose: string, env: Env): Record<string, string> => { const b = Buffer.from(kept, 'base64'), d = createDecipheriv('aes-256-gcm', master(env), b.subarray(0, 12)).setAAD(Buffer.from(whose)).setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')); };
const whose = (owner: string, name: string) => JSON.stringify([owner, name]);

/**
 * Keeps the translation of one business and, if they come, its keys: `signing` is what their notices are signed with and `api` what charges are asked with. A key that does not come stays as it was; `''` takes it away.
 * `owner` comes from the session of whoever is in, and never from what they send. Gives what is wrong; if it is not empty, nothing was kept.
 */
export async function save(query: Query, owner: string, p: Provider, by: string, keys: { signing?: string; api?: string } = {}, env: Env = process.env): Promise<string[]> {
  const bad = check(p); if (bad.length) return bad;
  const { name, secret, signature, only, where, words, amountIn, currency, ask } = p, before = (await query('SELECT keys FROM provider_translations WHERE owner = $1 AND name = $2', [owner, name])).rows[0];
  let kept: string | null = before?.keys ?? null;
  if (keys.signing !== undefined || keys.api !== undefined) kept = close(Object.fromEntries(Object.entries({ ...(kept ? open(kept, whose(owner, name), env) : {}), ...keys }).filter(([, x]) => x)), whose(owner, name), env);
  await query(`INSERT INTO provider_translations (owner, name, translation, keys, changed_by) VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (owner, name) DO UPDATE SET translation = $3, keys = $4, changed_by = $5, changed_at = now()`, [owner, name, JSON.stringify({ name, secret, signature, only, where, words, amountIn, currency, ask }), kept, by]);
  return [];
}
/** Turns one provider of one business on or off. It is not turned on without a key to know their notices by. */
export async function turn(query: Query, owner: string, name: string, on: boolean, by: string, env: Env = process.env): Promise<string[]> {
  const p = await find(query, owner, name, env); if (!p) return ['there is no provider with that name'];
  const bad = on ? [...check(p), ...(p.env[p.secret] ? [] : ['the key that signs their notices is missing'])] : []; if (bad.length) return bad;
  await query('UPDATE provider_translations SET active = $3, changed_by = $4, changed_at = now() WHERE owner = $1 AND name = $2', [owner, name, on, by]); return [];
}
const read = (r: any, env: Env): Kept => {
  const mine = r.keys ? open(r.keys, whose(r.owner, r.name), env) : {}, s = r.translation.secret;
  // The names of the environment are of the installation. With several businesses, the owner of one would write the name of the key of another and have it sent to an address of their own.
  const all = r.owner === '' ? { [s]: env[s], [`${s}_API`]: env[`${s}_API`] } : {};
  return { ...r.translation, name: r.name, owner: r.owner, active: r.active, env: { ...all, ...(mine.signing ? { [s]: mine.signing } : {}), ...(mine.api ? { [`${s}_API`]: mine.api } : {}) } };
};
/** One provider of one business, or null. It is the only way in which the rest of the application should read it. */
export async function find(query: Query, owner: string, name: string, env: Env = process.env): Promise<Kept | null> { const r = (await query('SELECT * FROM provider_translations WHERE owner = $1 AND name = $2', [owner, name])).rows[0]; return r ? read(r, env) : null; }
/** Those of one business, for its screen. Which keys there are is said, and not the keys. */
export async function list(query: Query, owner: string, env: Env = process.env): Promise<(Provider & { active: boolean; has: { signing: boolean; api: boolean }; changedAt: string; changedBy: string | null })[]> {
  return (await query('SELECT * FROM provider_translations WHERE owner = $1 ORDER BY name', [owner])).rows.map((r) => { const { env: k, owner: _, ...p } = read(r, env); return { ...p, has: { signing: Boolean(k[p.secret]), api: Boolean(k[`${p.secret}_API`]) }, changedAt: new Date(r.changed_at).toISOString(), changedBy: r.changed_by }; });
}

/** What a notice means for this business. If it cannot be placed (the reference is of nobody, it is more than what is owed), it gives back why in one sentence, and the notice stays in sight for a person: money that arrived is neither lost nor refused. */
export type Apply = (query: Query, notice: Notice, owner: string) => Promise<string | void>;
export type Outcome = 'done' | 'seen' | 'clash' | 'unread' | 'other';
/**
 * Takes one notice that is already known to be theirs. `apply` does what it means for this business, with the same transaction: either both stay or neither does.
 * `done`: applied now. `seen`: it had come before, nothing is done. `clash`: the same notice with another amount or another reference; a person looks at it.
 * `other`: it is theirs and it is not a payment, or it is a trial one; nothing is kept. `unread`: the translation falls short; or `apply` said why it has no place; it is kept whole and `again` reads it when it has been put right. If `apply` fails it throws and nothing is kept: answer 500 and they will send it again.
 */
export async function receive(pool: Pool, p: Provider & { owner?: string }, raw: string, apply: Apply, from?: number): Promise<{ outcome: Outcome; notice?: Notice; problems?: string[] }> {
  let read: Reading; try { const body = JSON.parse(raw); if (!from && !ours(p, body)) return { outcome: 'other' }; read = translate(p, body); } catch { read = { problems: ['it is not JSON'] }; }
  const owner = p.owner ?? '', print = createHash('sha256').update(raw).digest('hex'), c = await pool.connect(); let broken = false;
  const query: Query = (sql, values) => c.query(sql, values);
  const keep = (outcome: 'unread' | 'clash', notice: Notice | null, problems: string[]) => (from
    ? query('UPDATE provider_notices SET outcome = $2, notice = $3, problems = $4, read_at = now() WHERE n = $1', [from, outcome, notice && JSON.stringify(notice), JSON.stringify(problems)])
    : query('INSERT INTO provider_notices (provider, notice_id, state, notice, raw, fingerprint, problems, outcome, owner) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT DO NOTHING', [p.name, notice?.id ?? null, notice?.state ?? null, notice && JSON.stringify(notice), raw, print, JSON.stringify(problems), outcome, owner]));
  try {
    await query('BEGIN');
    if ('problems' in read) { await keep('unread', null, read.problems); await query('COMMIT'); return { outcome: 'unread', problems: read.problems }; }
    const { notice } = read;
    // Two at the same moment: the second waits here until the first has ended, and then finds it.
    await query('SELECT pg_advisory_xact_lock(hashtextextended($1, 7205302))', [`${whose(owner, p.name)} ${notice.id}`]);
    const before = (await query("SELECT state, notice FROM provider_notices WHERE provider = $1 AND notice_id = $2 AND owner = $3 AND outcome = 'done' ORDER BY n", [p.name, notice.id, owner])).rows;
    const other = before.find((r) => ['inCents', 'currency', 'reference'].some((k) => r.notice[k] !== (notice as any)[k]));
    if (other) { const problems = ['the same notice had come with another amount, currency or reference']; await keep('clash', notice, problems); await query('COMMIT'); return { outcome: 'clash', notice, problems }; }
    if (before.some((r) => r.state === notice.state)) { if (from) await query('DELETE FROM provider_notices WHERE n = $1', [from]); await query('COMMIT'); return { outcome: 'seen', notice }; }
    // "It is on its way" can arrive after "it has arrived". It is noted, and it takes nothing back.
    const late = notice.state === 'waiting' && before.length > 0;
    if (from) await query("UPDATE provider_notices SET outcome = 'done', notice_id = $2, state = $3, notice = $4, problems = NULL, read_at = now() WHERE n = $1", [from, notice.id, notice.state, JSON.stringify(notice)]);
    else await query("INSERT INTO provider_notices (provider, notice_id, state, notice, raw, fingerprint, outcome, owner) VALUES ($1, $2, $3, $4, $5, $6, 'done', $7)", [p.name, notice.id, notice.state, JSON.stringify(notice), raw, print, owner]);
    const no = late ? undefined : await apply(query, notice, owner);
    if (no) { await query('ROLLBACK'); await query('BEGIN'); await keep('unread', notice, [no]); await query('COMMIT'); return { outcome: 'unread', notice, problems: [no] }; }
    await query('COMMIT'); return { outcome: late ? 'seen' : 'done', notice };
  } catch (e) { await query('ROLLBACK').catch(() => { broken = true; }); throw e; } finally { c.release(broken); }
}

/** Reads again what had been left unread, once the translation has been put right. Gives how many are still waiting. */
export async function again(pool: Pool, p: Provider & { owner?: string }, apply: Apply): Promise<{ read: number; left: number }> {
  const c = await pool.connect(); let rows: any[]; try { ({ rows } = await c.query("SELECT n, raw FROM provider_notices WHERE provider = $1 AND owner = $2 AND outcome = 'unread' ORDER BY n", [p.name, p.owner ?? ''])); } finally { c.release(); }
  let left = 0; for (const r of rows) if ((await receive(pool, p, r.raw, apply, Number(r.n))).outcome === 'unread') left++;
  return { read: rows.length - left, left };
}

const fill = (x: unknown, v: Record<string, string>): unknown => (typeof x === 'string'
  ? (/^\{\{number:amount\}\}$/.test(x) ? Number(v.amount) : x.replace(/\{\{(\w+)\}\}/g, (all, k) => (own(v, k) ? v[k] : all)))
  : Array.isArray(x) ? x.map((y) => fill(y, v)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, fill(y, v)])) : x);
/** Asks the provider for a charge and gives back what the translation says that comes in the answer (a link, a code to read with the telephone, their number). */
export async function charge(p: Provider, c: { inCents: string; currency: string; reference: string; once?: string }, env: Record<string, string | undefined> = process.env, send: typeof fetch = fetch): Promise<Record<string, string>> {
  if (!p.ask) throw new Error(`${p.name} is not asked for charges`);
  // `once` goes the same in each attempt at the same charge, so that they do not make two.
  const values = { ...c, once: c.once ?? c.reference, amount: p.amountIn === 'whole' ? whole(c.inCents, c.currency).replace(/\.0+$/, '') : c.inCents, key: env[`${p.secret}_API`] ?? '' };
  const r = await send(p.ask.url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000), headers: { 'content-type': 'application/json', ...(fill(p.ask.headers ?? {}, values) as Record<string, string>) }, body: JSON.stringify(fill(p.ask.body, values)) });
  if (!r.ok) throw new Error(`${p.name} answered ${r.status}`);
  const body = await r.json(), got = Object.fromEntries(Object.entries(p.ask.gives).map(([k, where]) => [k, text(look(body, where))]));
  const none = Object.keys(got).filter((k) => !got[k]);
  if (none.length) throw new Error(`${p.name} answered without ${none.join(', ')}`);
  return got;
}
