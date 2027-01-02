// The money of a business: what is owed, what came in and where each cent of it is. Written once, so that no application writes it again. How to use it: README.md
import type { Client } from '../turns/turns.ts';

type Db = Pick<Client, 'query'>;
/** Who owes and to whom. Both are texts of yours ("client 17", "the shop", "partner 5"), fixed when the entry is written: nothing crosses from one pair to another. */
export type Pair = { owner?: string; debtor: string; creditor: string };
export type Who = { by: string; cause: string };
export type Debt = { id: string; debtor: string; creditor: string; kind: string; of: string; cents: bigint; paid: bigint; owed: bigint; currency: string; due: string | null; onTopOf: string | null; gone: boolean; at: string };
/** One payment, as the ledger has it today: who paid and how, and where each part of it is. `left` is what has not gone back. `from` is the payment that it was before somebody said whose it was. */
export type Payment = { money: string; debtor: string; creditor: string; payer: string; means: string; cents: bigint; currency: string; evidence: string; by: string; cause: string; at: string; on: { debt: string; kind: string; of: string; cents: bigint }[]; favour: bigint; held: bigint; aside: bigint; back: bigint; left: bigint; from: string | null };
export type Spread = { money: string; again: boolean; applied: { debt: string; cents: bigint }[]; favour: bigint; aside: bigint };

// Nothing written here is changed or deleted, and nothing is written except by the functions below: the database itself refuses.
const guard = (t: string) => `
DROP TRIGGER IF EXISTS ${t}_only_ledger ON ${t};
CREATE TRIGGER ${t}_only_ledger BEFORE INSERT OR UPDATE OR DELETE ON ${t} FOR EACH ROW EXECUTE FUNCTION ledger_only();`;
export const TABLES = `
CREATE TABLE IF NOT EXISTS ledger_debts (
  id bigserial PRIMARY KEY, owner text NOT NULL DEFAULT '', debtor text NOT NULL CHECK (debtor <> ''), creditor text NOT NULL CHECK (creditor <> ''), kind text NOT NULL CHECK (kind <> ''), of text NOT NULL,
  cents bigint NOT NULL CHECK (cents > 0), currency text NOT NULL, due date, on_top_of bigint REFERENCES ledger_debts (id), by text NOT NULL CHECK (by <> ''), cause text NOT NULL CHECK (cause <> ''), at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS ledger_gone (debt bigint PRIMARY KEY REFERENCES ledger_debts (id), by text NOT NULL CHECK (by <> ''), cause text NOT NULL CHECK (cause <> ''), at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS ledger_money (
  id bigserial PRIMARY KEY, owner text NOT NULL DEFAULT '', debtor text NOT NULL, creditor text NOT NULL CHECK (creditor <> ''), cents bigint NOT NULL CHECK (cents > 0), currency text NOT NULL,
  evidence text NOT NULL CHECK (evidence <> ''), payer text NOT NULL DEFAULT '', means text NOT NULL DEFAULT '', came_from bigint REFERENCES ledger_money (id), by text NOT NULL CHECK (by <> ''), cause text NOT NULL CHECK (cause <> ''), at timestamptz NOT NULL DEFAULT now(), UNIQUE (owner, evidence));
CREATE TABLE IF NOT EXISTS ledger_moves (
  id bigserial PRIMARY KEY, money bigint NOT NULL REFERENCES ledger_money (id), place text NOT NULL CHECK (place IN ('debt', 'favour', 'held', 'back', 'aside', 'moved')), debt bigint REFERENCES ledger_debts (id), CHECK ((place = 'debt') = (debt IS NOT NULL)),
  cents bigint NOT NULL CHECK (cents <> 0), evidence text, by text NOT NULL CHECK (by <> ''), cause text NOT NULL CHECK (cause <> ''), at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX IF NOT EXISTS ledger_back_once ON ledger_moves (money, evidence) WHERE evidence IS NOT NULL;
CREATE INDEX IF NOT EXISTS ledger_moves_debt ON ledger_moves (debt); CREATE INDEX IF NOT EXISTS ledger_moves_money ON ledger_moves (money);
CREATE OR REPLACE FUNCTION ledger_only() RETURNS trigger AS $$ BEGIN
  IF TG_OP <> 'INSERT' THEN RAISE EXCEPTION 'the ledger is not changed or deleted: what was wrong is put right with a new entry (ledger/README.md)'; END IF;
  IF coalesce(current_setting('ledger.hand', true), '') <> 'in' THEN RAISE EXCEPTION 'the ledger is written only by the functions of ledger/ledger.ts (owe, take, back, place, use, gone, amend)'; END IF;
  RETURN NEW; END $$ LANGUAGE plpgsql;
${['ledger_debts', 'ledger_gone', 'ledger_money', 'ledger_moves'].map(guard).join('')}`;

const big = (x: unknown) => BigInt(String(x ?? 0));
/** Writes with the hand of the ledger in, and takes it out again: whatever else is written in the same turn goes without it. */
async function write<T>(db: Db, work: () => Promise<T>): Promise<T> {
  const hand = async () => (await db.query("SELECT coalesce(current_setting('ledger.hand', true), '') AS h")).rows[0].h === 'in';
  if (await hand()) return work();
  await db.query("SELECT set_config('ledger.hand', 'in', true)");
  if (!(await hand())) throw new Error('the ledger is written inside a turn (turns/turns.ts: `turn(pool, async (db) => ...)`): this was called with something that is not in one');
  try { return await work(); } finally { await db.query("SELECT set_config('ledger.hand', '', true)").catch(() => undefined); }
}
const signed = (w: Who) => { if (!w?.by?.trim() || !w?.cause?.trim()) throw new Error('every entry of the ledger says who made it and why: by and cause'); return [w.by.trim(), w.cause.trim()]; };
const whole = (cents: bigint | string | number) => { const c = big(cents); if (c <= 0n) throw new Error('an amount of the ledger is more than zero, in the smallest unit of its currency'); return c; };

/**
 * What a person typed as an amount, in the smallest unit of the currency, or null when it is not an amount: then refuse it, never guess.
 * "280.000", "$ 280.000" and "280000" are the same in Spanish; "280,50" has cents. In English the two signs change places. `Number()` on what a person typed is a fault: "280.000" becomes 280.
 */
export function typed(text: unknown, decimals: number, lang = 'es'): string | null {
  const t = String(text ?? '').replace(/[\s$\u00a0]|COP|USD|EUR|MXN/gi, ''), [T, D] = lang.startsWith('en') ? [',', '.'] : ['.', ','], q = (s: string) => `\\${s}`;
  const m = new RegExp(`^(\\d{1,3}(?:${q(T)}\\d{3})+|\\d+)(?:${q(D)}(\\d{1,${Math.max(decimals, 1)}}))?$`).exec(t);
  if (!m || (m[2] && !decimals)) return null;
  const minor = BigInt(m[1].replaceAll(T, '') + (m[2] ?? '').padEnd(decimals, '0'));
  return minor > 0n ? minor.toString() : null;
}

/** A part of an amount, with whole numbers and rounded to the nearest unit (a half goes up): `share(350000n, 2n * 30n, 100n * 30n)` is 2 percent of a month for 30 days. Never with fractions of the machine: summed day by day they lose a peso. */
export const share = (cents: bigint, times: bigint, of: bigint): bigint => { if (of <= 0n || times < 0n || cents < 0n) throw new Error('share: what is divided and by what are not negative, and the divisor is more than zero'); return (cents * times * 2n + of) / (of * 2n); };

const DEBT = `SELECT d.id, d.debtor, d.creditor, d.kind, d.of, d.cents, d.currency, d.due::text AS due, d.on_top_of, d.at, (g.debt IS NOT NULL) AS gone, coalesce((SELECT sum(m.cents) FROM ledger_moves m WHERE m.debt = d.id), 0) AS paid
  FROM ledger_debts d LEFT JOIN ledger_gone g ON g.debt = d.id`;
const debt = (r: any): Debt => { const cents = big(r.cents), paid = big(r.paid); return { id: String(r.id), debtor: r.debtor, creditor: r.creditor, kind: r.kind, of: r.of, cents, paid, owed: r.gone ? 0n : cents - paid, currency: r.currency, due: r.due, onTopOf: r.on_top_of == null ? null : String(r.on_top_of), gone: r.gone, at: new Date(r.at).toISOString() }; };

/** The debts of a pair, or of everybody who owes to a creditor, or of one debtor to everybody, or of one thing (`of`). `open`: only what is still owed. The oldest due date first: it is the order in which money is spent unless you say another. */
export async function debts(db: Db, of: Partial<Pair> & { open?: boolean; kind?: string; of?: string | number }): Promise<Debt[]> {
  const { rows } = await db.query(`${DEBT} WHERE d.owner = $1 AND ($2::text IS NULL OR d.debtor = $2) AND ($3::text IS NULL OR d.creditor = $3) AND ($4::text IS NULL OR d.kind = $4) AND ($5::text IS NULL OR d.of = $5) ORDER BY d.due NULLS LAST, d.id`, [of.owner ?? '', of.debtor ?? null, of.creditor ?? null, of.kind ?? null, of.of == null ? null : String(of.of)]);
  return rows.map(debt).filter((d) => !of.open || d.owed > 0n);
}
export async function one(db: Db, id: string | number | bigint): Promise<Debt | null> { const { rows } = await db.query(`${DEBT} WHERE d.id = $1`, [String(id)]); return rows[0] ? debt(rows[0]) : null; }
/** Whether what was bought with a debt is paid. What a payment releases (a booking that is firm, a service that opens) asks this, and keeps no mark of its own that somebody could set by hand. */
export async function settled(db: Db, id: string | number | bigint): Promise<boolean> { const d = await one(db, id); return !!d && !d.gone && d.owed === 0n; }

const inPlace = async (db: Db, p: Pair, place: 'favour' | 'held') => (await db.query('SELECT m.money, y.currency, sum(m.cents) AS cents FROM ledger_moves m JOIN ledger_money y ON y.id = m.money WHERE m.place = $4 AND y.owner = $1 AND y.debtor = $2 AND y.creditor = $3 GROUP BY m.money, y.currency HAVING sum(m.cents) > 0 ORDER BY m.money', [p.owner ?? '', p.debtor, p.creditor, place])).rows.map((r) => ({ money: String(r.money), currency: r.currency as string, cents: big(r.cents) }));
const move = (db: Db, money: string, place: string, debtId: string | null, cents: bigint, w: string[], evidence: string | null = null) => db.query('INSERT INTO ledger_moves (money, place, debt, cents, evidence, by, cause) VALUES ($1, $2, $3, $4, $5, $6, $7)', [money, place, debtId, cents.toString(), evidence, w[0], w[1]]);
const ownerOf = async (db: Db, debtId: string) => (await db.query('SELECT owner FROM ledger_debts WHERE id = $1', [debtId])).rows[0].owner as string;

/** What a debtor has in favour is spent on what they owe to the same creditor in the same currency, the oldest first or in the order of `to`. It is called by everything here that can leave the two together; you do not have to remember it. From `held`, only on the debts of `to` and no more than `most`. */
async function spend(db: Db, p: Pair, w: string[], to?: (string | number)[], from: 'favour' | 'held' = 'favour', most?: bigint): Promise<{ debt: string; cents: bigint }[]> {
  const open = (await debts(db, { ...p, open: true })), named = (to ?? []).map(String).map((id) => open.find((d) => d.id === id)).filter((d): d is Debt => !!d);
  const order = from === 'held' ? named : [...named, ...open.filter((d) => !named.includes(d))];
  const applied: { debt: string; cents: bigint }[] = []; let room = most;
  for (const f of await inPlace(db, p, from)) {
    let left = f.cents;
    for (const d of order) {
      if (left === 0n || room === 0n) break; if (d.currency !== f.currency) continue;
      let use = left < d.owed ? left : d.owed; if (room !== undefined && use > room) use = room; if (use === 0n) continue;
      await move(db, f.money, from, null, -use, w); await move(db, f.money, 'debt', d.id, use, w); d.owed -= use; left -= use; if (room !== undefined) room -= use;
      const was = applied.find((a) => a.debt === d.id); if (was) was.cents += use; else applied.push({ debt: d.id, cents: use });
    }
  }
  return applied;
}

type Owed = Pair & Who & { kind: string; of: string | number; cents: bigint | string | number; currency: string; due?: string | null; onTopOf?: string | number | null; at?: string };
async function born(db: Db, d: Owed, w: string[], cents: bigint): Promise<string> {
  return String((await db.query('INSERT INTO ledger_debts (owner, debtor, creditor, kind, of, cents, currency, due, on_top_of, by, cause, at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, coalesce($12::timestamptz, now())) RETURNING id', [d.owner ?? '', d.debtor, d.creditor, d.kind, String(d.of), cents.toString(), d.currency, d.due ?? null, d.onTopOf == null ? null : String(d.onTopOf), ...w, d.at ?? null])).rows[0].id);
}

/**
 * Something is owed. `kind` and `of` say what it is and of what ("plan" of "2027-01", "rent" of "rental 88"): the same pair with the same kind and of is the same debt, and asking twice makes one, also when the first is already paid.
 * What is owed a second time for the same thing has another `of` ("rental 88, week 2"). If it was there with another amount it throws: a debt is changed with `amend`, which leaves written who did it. What the debtor had in favour is spent on it at once.
 * `at` is when it happened, for what is brought from before (the sample data, the books of last year); without it, now.
 */
export async function owe(db: Db, d: Owed): Promise<{ id: string; made: boolean }> {
  const w = signed(d), cents = whole(d.cents), owner = d.owner ?? '';
  const was = (await db.query('SELECT d.id, d.cents FROM ledger_debts d WHERE d.owner = $1 AND d.debtor = $2 AND d.creditor = $3 AND d.kind = $4 AND d.of = $5 AND NOT EXISTS (SELECT 1 FROM ledger_gone g WHERE g.debt = d.id)', [owner, d.debtor, d.creditor, d.kind, String(d.of)])).rows[0];
  if (was) { if (big(was.cents) !== cents) throw new Error(`that debt is already there with another amount (${was.cents}): use amend, or another \`of\` if it is owed a second time`); return { id: String(was.id), made: false }; }
  return write(db, async () => {
    const id = await born(db, d, w, cents);
    await spend(db, d, [w[0], `in favour, spent on ${d.kind} ${d.of}`]);
    return { id, made: true };
  });
}

/** The payment and those that it became when somebody said whose it was, the first one first. */
const line = async (db: Db, money: string) => (await db.query('WITH RECURSIVE l AS (SELECT id, debtor, came_from FROM ledger_money WHERE id = $1 UNION ALL SELECT y.id, y.debtor, y.came_from FROM ledger_money y JOIN l ON y.came_from = l.id) SELECT id, debtor FROM l ORDER BY id', [money])).rows.map((r) => ({ money: String(r.id), debtor: r.debtor as string }));
type Came = Pair & Who & { cents: bigint | string | number; currency: string; evidence: string; to?: (string | number)[]; at?: string; payer?: string; means?: string };
async function came(db: Db, m: Came, from: string | null): Promise<Spread> {
  const w = signed(m), cents = whole(m.cents), owner = m.owner ?? '', evidence = String(m.evidence ?? '').trim();
  if (!evidence) throw new Error('money counts only with its evidence: the notice of the bank or the receipt of whoever took it by hand');
  const was = (await db.query('SELECT id, cents, debtor, creditor FROM ledger_money WHERE owner = $1 AND evidence = $2', [owner, evidence])).rows[0];
  if (was) {
    if (big(was.cents) !== cents || was.creditor !== m.creditor) throw new Error('that evidence is already in the ledger with another amount or for another creditor: a person has to look at it');
    const whose = (await line(db, String(was.id))).map((l) => l.debtor).filter(Boolean);
    if (m.debtor && whose.length && !whose.includes(m.debtor)) throw new Error('that evidence is already in the ledger for another debtor: one payment is of one. If it was put on the wrong one, use place');
    return { money: String(was.id), again: true, applied: [], favour: 0n, aside: 0n };
  }
  return write(db, async () => {
    const money = String((await db.query('INSERT INTO ledger_money (owner, debtor, creditor, cents, currency, evidence, payer, means, came_from, by, cause, at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, coalesce($12::timestamptz, now())) RETURNING id', [owner, m.debtor, m.creditor, cents.toString(), m.currency, evidence, String(m.payer ?? '').trim(), String(m.means ?? '').trim(), from, ...w, m.at ?? null])).rows[0].id);
    if (!m.debtor) { await move(db, money, 'aside', null, cents, w); return { money, again: false, applied: [], favour: 0n, aside: cents }; }
    await move(db, money, 'favour', null, cents, w);
    const applied = await spend(db, m, w, m.to);
    return { money, again: false, applied, favour: (await inPlace(db, m, 'favour')).reduce((a, x) => a + x.cents, 0n), aside: 0n };
  });
}

/**
 * Money came in, and `evidence` says how it is known: the notice of the bank ("bank mono 8f3a") or the receipt that a person of the business signs ("hand 000123"). Without evidence there is no money, and the same evidence twice is one payment: `again` says so and nothing is written.
 * It is spent on what that debtor owes to that creditor, in the order of `to` and then the oldest first; what is left stays in favour, and is spent alone on the next debt. With a debtor that is not known (`''`) it is set aside whole, until `place` says whose it is.
 * `payer` is who handed or sent it when that is not the debtor, and `means` how it came ("cash", "transfer", "card"): the ledger keeps both, so that no table of yours has to.
 */
export const take = (db: Db, m: Came): Promise<Spread> => came(db, m, null);

const placed = async (db: Db, money: string) => Object.fromEntries((await db.query('SELECT place, sum(cents) AS cents FROM ledger_moves WHERE money = $1 GROUP BY place', [money])).rows.map((r) => [r.place, big(r.cents)])) as Record<string, bigint>;
const stillOf = (cents: unknown, at: Record<string, bigint>) => big(cents) - (at.back ?? 0n) - (at.moved ?? 0n);
/** Takes `cents` of one payment out of where it is: first what is held, in favour or aside, then the debts that it paid, the last one first. Those debts are owed again. */
async function lift(db: Db, money: string, cents: bigint, w: string[]): Promise<void> {
  const at = await placed(db, money); let left = cents;
  for (const place of ['held', 'favour', 'aside']) { const use = left < (at[place] ?? 0n) ? left : (at[place] ?? 0n); if (use > 0n) { await move(db, money, place, null, -use, w); left -= use; } }
  const paid = (await db.query("SELECT debt, sum(cents) AS cents FROM ledger_moves WHERE money = $1 AND place = 'debt' GROUP BY debt HAVING sum(cents) > 0 ORDER BY max(id) DESC", [money])).rows;
  for (const p of paid) { if (left === 0n) break; const use = left < big(p.cents) ? left : big(p.cents); await move(db, money, 'debt', String(p.debt), -use, w); left -= use; }
  if (left > 0n) throw new Error('more is taken out of a payment than is in it');
}

/** What is still left of a payment: what came in with it, less what went back or became the payment of somebody else. */
export async function left(db: Db, money: string | number): Promise<bigint> {
  const y = (await db.query('SELECT cents FROM ledger_money WHERE id = $1', [String(money)])).rows[0]; if (!y) throw new Error('there is no such payment');
  return stillOf(y.cents, await placed(db, String(money)));
}

/**
 * Money goes back to whoever paid: the bank returned it, or the business gives it back. Never more than came in with that payment and has not gone back yet, whoever asks: it throws.
 * With no `cents` it is all that is left of it. The same `evidence` twice is once. What it had paid is owed again, and what the debtor has in favour from other payments is spent on it.
 * With `only: 'held'` it is what is held of it and no more (the rest of a deposit, after `use`): nothing that it paid is undone.
 * `money` may be the payment as it first came in: if somebody placed it since, what goes back leaves from where it is now, and `money` in the answer says which that was.
 */
export async function back(db: Db, b: Who & { money: string | number; cents?: bigint | string | number; evidence: string; only?: 'held' }): Promise<{ back: bigint; again: boolean; money: string }> {
  const w = signed(b), evidence = String(b.evidence ?? '').trim();
  if (!evidence) throw new Error('what goes back has its evidence too: the notice of the bank or the receipt of the return');
  const all = await line(db, String(b.money)); if (!all.length) throw new Error('there is no such payment');
  for (const l of all) if ((await db.query('SELECT 1 FROM ledger_moves WHERE money = $1 AND evidence = $2', [l.money, evidence])).rows[0]) return { back: 0n, again: true, money: l.money };
  let money = all[0].money, still = 0n;
  for (const l of all) { money = l.money; still = await left(db, money); if (still > 0n) break; }
  const held = b.only === 'held' ? (await placed(db, money)).held ?? 0n : null; if (held !== null && held <= 0n) throw new Error('nothing of that payment is held');
  const cents = b.cents == null ? held ?? still : whole(b.cents);
  if (cents > (held ?? still) || cents <= 0n) throw new Error(`of that payment ${held ?? still} is left to go back, and ${cents} was asked`);
  const y = (await db.query('SELECT owner, debtor, creditor FROM ledger_money WHERE id = $1', [money])).rows[0];
  return write(db, async () => {
    await lift(db, money, cents, w); await move(db, money, 'back', null, cents, w, evidence);
    if (y.debtor) await spend(db, { owner: y.owner, debtor: y.debtor, creditor: y.creditor }, [w[0], 'in favour, spent on what is owed again']);
    return { back: cents, again: false, money };
  });
}

/** Money that was set aside, or that was put on the wrong debtor, is of `debtor`: it leaves where it was, whole, and comes in for them with the same evidence behind it, who paid it and how. */
export async function place(db: Db, p: Who & { money: string | number; debtor: string; to?: (string | number)[] }): Promise<Spread> {
  const w = signed(p), money = String(p.money);
  const y = (await db.query('SELECT owner, creditor, currency, evidence, cents, payer, means FROM ledger_money WHERE id = $1', [money])).rows[0]; if (!y) throw new Error('there is no such payment');
  if (!p.debtor) throw new Error('place: say whose the money is');
  const still = await left(db, money); if (still <= 0n) throw new Error('nothing of that payment is left to place');
  return write(db, async () => {
    await lift(db, money, still, w); await move(db, money, 'moved', null, still, w, `placed ${p.debtor}`);
    return came(db, { owner: y.owner, debtor: p.debtor, creditor: y.creditor, cents: still, currency: y.currency, evidence: `${y.evidence} > ${p.debtor}`, payer: y.payer, means: y.means, by: w[0], cause: w[1], to: p.to }, money);
  });
}

/** Takes a debt away and leaves what had been paid on it in `where`, without spending it. */
async function leave(db: Db, d: Debt, w: string[], where: 'favour' | 'held'): Promise<void> {
  for (const r of (await db.query('SELECT money, sum(cents) AS cents FROM ledger_moves WHERE debt = $1 GROUP BY money HAVING sum(cents) > 0 ORDER BY money', [d.id])).rows) { await move(db, String(r.money), 'debt', d.id, -big(r.cents), w); await move(db, String(r.money), where, null, big(r.cents), w); }
  await db.query('INSERT INTO ledger_gone (debt, by, cause) VALUES ($1, $2, $3)', [d.id, ...w]);
}

/**
 * A debt that should not be there is gone: it stays written, with who took it away and why, and it is owed no more. What had been paid on it is in favour of the debtor and is spent on what else they owe.
 * With `keep`, what had been paid on it is **held** instead: it is still the debtor's, it pays nothing by itself, and it waits until somebody says: `use` puts it on the debts that you name, `back` gives it back. It is how a deposit ends: the debt of the deposit is gone with `keep`, what the damage costs is paid with `use`, and the rest goes `back`.
 */
export async function gone(db: Db, g: Who & { debt: string | number; keep?: boolean }): Promise<void> {
  const w = signed(g), d = await one(db, g.debt); if (!d) throw new Error('there is no such debt'); if (d.gone) return;
  await write(db, async () => {
    await leave(db, d, w, g.keep ? 'held' : 'favour');
    if (!g.keep) await spend(db, { owner: await ownerOf(db, d.id), debtor: d.debtor, creditor: d.creditor }, [w[0], 'in favour, after a debt was taken away']);
  });
}

/** What is held for a debtor pays the debts that you name, in that order, and no more than `cents` if you say it. What is not used stays held. */
export async function use(db: Db, u: Pair & Who & { to: (string | number)[]; cents?: bigint | string | number }): Promise<{ applied: { debt: string; cents: bigint }[]; held: bigint }> {
  const w = signed(u); if (!u.to?.length) throw new Error('use: say which debts what is held pays');
  return write(db, async () => {
    const applied = await spend(db, u, w, u.to, 'held', u.cents == null ? undefined : whole(u.cents));
    return { applied, held: (await inPlace(db, u, 'held')).reduce((a, x) => a + x.cents, 0n) };
  });
}

/** A debt with another amount or another day: the old one is gone and a new one takes its place. What had been paid on the old one pays the new one first, and only what is over goes to what else the debtor owes, or stays in favour. */
export async function amend(db: Db, a: Who & { debt: string | number; cents?: bigint | string | number; due?: string | null }): Promise<{ id: string }> {
  const w = signed(a), d = await one(db, a.debt); if (!d || d.gone) throw new Error('there is no such debt');
  const cents = whole(a.cents ?? d.cents), owner = await ownerOf(db, d.id), pair = { owner, debtor: d.debtor, creditor: d.creditor };
  return write(db, async () => {
    await leave(db, d, w, 'favour');
    const id = await born(db, { ...pair, kind: d.kind, of: d.of, cents, currency: d.currency, due: a.due === undefined ? d.due : a.due, onTopOf: d.onTopOf, by: w[0], cause: w[1] }, w, cents);
    await spend(db, pair, [w[0], `what was paid on it, after it was changed`], [id]);
    return { id };
  });
}

/** The account of a pair: what is owed, what is in favour, what is held, what was paid, and every entry in order. Every screen and every message that shows this money asks here, so that the same money is the same number everywhere. */
export async function account(db: Db, p: Pair): Promise<{ owed: bigint; favour: bigint; held: bigint; paid: bigint; debts: Debt[]; entries: { at: string; what: string; cents: bigint; debt: string | null; money: string | null; evidence: string | null; by: string; cause: string }[] }> {
  const all = await debts(db, p), owner = p.owner ?? '';
  const ms = (await db.query('SELECT m.id, m.at, m.place, m.debt, m.money, m.cents, coalesce(m.evidence, y.evidence) AS evidence, m.by, m.cause FROM ledger_moves m JOIN ledger_money y ON y.id = m.money WHERE y.owner = $1 AND y.debtor = $2 AND y.creditor = $3 ORDER BY m.id', [owner, p.debtor, p.creditor])).rows;
  const gs = (await db.query('SELECT g.debt, g.at, g.by, g.cause FROM ledger_gone g JOIN ledger_debts d ON d.id = g.debt WHERE d.owner = $1 AND d.debtor = $2 AND d.creditor = $3', [owner, p.debtor, p.creditor])).rows;
  const by = (await db.query('SELECT id, at, by, cause FROM ledger_debts WHERE owner = $1 AND debtor = $2 AND creditor = $3', [owner, p.debtor, p.creditor])).rows;
  const entries = [
    ...by.map((r) => { const d = all.find((x) => x.id === String(r.id))!; return { at: new Date(r.at).toISOString(), what: 'owed', cents: d.cents, debt: d.id, money: null, evidence: null, by: r.by, cause: r.cause }; }),
    ...gs.map((r) => ({ at: new Date(r.at).toISOString(), what: 'gone', cents: all.find((x) => x.id === String(r.debt))!.cents, debt: String(r.debt), money: null, evidence: null, by: r.by, cause: r.cause })),
    ...ms.map((r) => ({ at: new Date(r.at).toISOString(), what: r.place, cents: big(r.cents), debt: r.debt == null ? null : String(r.debt), money: String(r.money), evidence: r.evidence, by: r.by, cause: r.cause })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  const sum = (place: string) => ms.filter((r) => r.place === place).reduce((a, r) => a + big(r.cents), 0n);
  return { owed: all.reduce((a, d) => a + d.owed, 0n), favour: sum('favour'), held: sum('held'), paid: sum('debt'), debts: all, entries };
}

/** What is owed and paid for one thing of yours (a rental, an order, a contract): every debt whose `of` is that thing, whatever its kind, and the same by kind. It is what the screen of that thing shows. */
export async function thing(db: Db, t: Partial<Pair> & { of: string | number }): Promise<{ cents: bigint; paid: bigint; owed: bigint; kinds: Record<string, { cents: bigint; paid: bigint; owed: bigint }>; debts: Debt[] }> {
  const all = (await debts(db, t)).filter((d) => !d.gone), kinds: Record<string, { cents: bigint; paid: bigint; owed: bigint }> = {}, total = { cents: 0n, paid: 0n, owed: 0n };
  for (const d of all) { const k = (kinds[d.kind] ??= { cents: 0n, paid: 0n, owed: 0n }); for (const x of [k, total]) { x.cents += d.cents; x.paid += d.paid; x.owed += d.owed; } }
  return { ...total, kinds, debts: all };
}

/**
 * The payments, each with where it is today. Of a creditor, of a debtor, of whoever took them (`by`), by how they came (`means`), of who paid (`payer`), between two moments, or those that have something on the debts of one thing (`of`) or of one kind.
 * The list of the day at the counter, what one person has to hand over in cash, the payments of a rental: all of them are this, and none is a table of yours.
 */
export async function payments(db: Db, q: Partial<Pair> & { payer?: string; means?: string; by?: string; of?: string | number; kind?: string; from?: string; to?: string; money?: (string | number)[] } = {}): Promise<Payment[]> {
  const ys = (await db.query(`SELECT y.* FROM ledger_money y WHERE y.owner = $1 AND ($2::text IS NULL OR y.debtor = $2) AND ($3::text IS NULL OR y.creditor = $3) AND ($4::text IS NULL OR y.payer = $4) AND ($5::text IS NULL OR y.means = $5) AND ($6::text IS NULL OR y.by = $6)
    AND ($7::timestamptz IS NULL OR y.at >= $7) AND ($8::timestamptz IS NULL OR y.at < $8) AND ($11::bigint[] IS NULL OR y.id = ANY($11))
    AND (($9::text IS NULL AND $10::text IS NULL) OR EXISTS (SELECT 1 FROM ledger_moves m JOIN ledger_debts d ON d.id = m.debt WHERE m.money = y.id AND ($9::text IS NULL OR d.of = $9) AND ($10::text IS NULL OR d.kind = $10) GROUP BY m.debt HAVING sum(m.cents) > 0))
    ORDER BY y.at, y.id`, [q.owner ?? '', q.debtor ?? null, q.creditor ?? null, q.payer ?? null, q.means ?? null, q.by ?? null, q.from ?? null, q.to ?? null, q.of == null ? null : String(q.of), q.kind ?? null, q.money ? q.money.map(String) : null])).rows;
  if (!ys.length) return [];
  const ms = (await db.query('SELECT m.money, m.place, m.debt, d.kind, d.of, sum(m.cents) AS cents FROM ledger_moves m LEFT JOIN ledger_debts d ON d.id = m.debt WHERE m.money = ANY($1::bigint[]) GROUP BY m.money, m.place, m.debt, d.kind, d.of HAVING sum(m.cents) <> 0 ORDER BY m.debt', [ys.map((y) => String(y.id))])).rows;
  return ys.map((y) => {
    const mine = ms.filter((m) => String(m.money) === String(y.id)), at = (place: string) => mine.filter((m) => m.place === place).reduce((a, m) => a + big(m.cents), 0n);
    return { money: String(y.id), debtor: y.debtor, creditor: y.creditor, payer: y.payer, means: y.means, cents: big(y.cents), currency: y.currency, evidence: y.evidence, by: y.by, cause: y.cause, at: new Date(y.at).toISOString(),
      on: mine.filter((m) => m.place === 'debt').map((m) => ({ debt: String(m.debt), kind: m.kind, of: m.of, cents: big(m.cents) })), favour: at('favour'), held: at('held'), aside: at('aside'), back: at('back'), left: big(y.cents) - at('back') - at('moved'), from: y.came_from == null ? null : String(y.came_from) };
  });
}

/** The money that came in and nobody knows yet whose it is: what whoever is in charge has to look at, and `place`. */
export async function aside(db: Db, c: { owner?: string; creditor?: string } = {}): Promise<Payment[]> { return (await payments(db, { ...c, debtor: '' })).filter((p) => p.aside > 0n); }

/** What a creditor has: what came in, what went back, what is left of it, what is in favour of debtors, what is held for them, what is set aside with no debtor, and what is still owed to it. `from` and `to` are moments; without them, everything. With `by` or `means`, only the money that that person took or that came that way (what one person has to hand over in cash today); `owed` is of the whole creditor always. */
export async function collected(db: Db, c: { owner?: string; creditor: string; from?: string; to?: string; by?: string; means?: string }): Promise<{ in: bigint; back: bigint; net: bigint; onDebts: bigint; favour: bigint; held: bigint; aside: bigint; owed: bigint }> {
  const span = [c.owner ?? '', c.creditor, c.from ?? null, c.to ?? null, c.by ?? null, c.means ?? null], who = 'AND ($5::text IS NULL OR y.by = $5) AND ($6::text IS NULL OR y.means = $6)';
  const came = big((await db.query(`SELECT coalesce(sum(y.cents), 0) AS c FROM ledger_money y WHERE y.owner = $1 AND y.creditor = $2 AND ($3::timestamptz IS NULL OR y.at >= $3) AND ($4::timestamptz IS NULL OR y.at < $4) ${who}`, span)).rows[0].c);
  const at = Object.fromEntries((await db.query(`SELECT m.place, coalesce(sum(m.cents), 0) AS c FROM ledger_moves m JOIN ledger_money y ON y.id = m.money WHERE y.owner = $1 AND y.creditor = $2 AND ($3::timestamptz IS NULL OR m.at >= $3) AND ($4::timestamptz IS NULL OR m.at < $4) ${who} GROUP BY m.place`, span)).rows.map((r) => [r.place, big(r.c)])) as Record<string, bigint>;
  const owed = (await debts(db, { owner: c.owner, creditor: c.creditor })).reduce((a, d) => a + d.owed, 0n), out = (at.back ?? 0n) + (at.moved ?? 0n);
  return { in: came - (at.moved ?? 0n), back: at.back ?? 0n, net: came - out, onDebts: at.debt ?? 0n, favour: at.favour ?? 0n, held: at.held ?? 0n, aside: at.aside ?? 0n, owed };
}

/** What a receipt says, from the ledger and from nowhere else: the payment, its evidence, who paid and how, and on what each part of it is today. */
export async function receipt(db: Db, money: string | number): Promise<Payment | null> {
  const y = (await db.query('SELECT owner FROM ledger_money WHERE id = $1', [String(money)])).rows[0]; if (!y) return null;
  return (await payments(db, { owner: y.owner, money: [money] }))[0] ?? null;
}

/** Every row that this gives is something that does not add up. The gate of the line asks it of every application that has a ledger, after its data and its checks. */
export const SOUND = `
SELECT 'payment ' || y.id || ': ' || y.cents || ' came in and ' || coalesce(sum(m.cents), 0) || ' is placed' AS bad FROM ledger_money y LEFT JOIN ledger_moves m ON m.money = y.id GROUP BY y.id, y.cents HAVING coalesce(sum(m.cents), 0) <> y.cents
UNION ALL SELECT 'payment ' || y.id || ': less than nothing in favour, held or aside' FROM ledger_money y JOIN ledger_moves m ON m.money = y.id GROUP BY y.id HAVING coalesce(sum(m.cents) FILTER (WHERE m.place = 'favour'), 0) < 0 OR coalesce(sum(m.cents) FILTER (WHERE m.place = 'aside'), 0) < 0 OR coalesce(sum(m.cents) FILTER (WHERE m.place = 'held'), 0) < 0
UNION ALL SELECT 'payment ' || y.id || ': more went back than came in' FROM ledger_money y JOIN ledger_moves m ON m.money = y.id GROUP BY y.id, y.cents HAVING coalesce(sum(m.cents) FILTER (WHERE m.place IN ('back', 'moved')), 0) > y.cents
UNION ALL SELECT 'debt ' || d.id || ': ' || p.paid || ' paid on ' || d.cents FROM ledger_debts d, LATERAL (SELECT coalesce(sum(cents), 0) AS paid FROM ledger_moves WHERE debt = d.id) p WHERE p.paid < 0 OR p.paid > d.cents
UNION ALL SELECT 'debt ' || d.id || ': it is gone and has ' || p.paid || ' on it' FROM ledger_debts d JOIN ledger_gone g ON g.debt = d.id, LATERAL (SELECT coalesce(sum(cents), 0) AS paid FROM ledger_moves WHERE debt = d.id) p WHERE p.paid <> 0
UNION ALL SELECT 'entry ' || m.id || ': money of one account on the debt of another' FROM ledger_moves m JOIN ledger_money y ON y.id = m.money JOIN ledger_debts d ON d.id = m.debt WHERE d.debtor <> y.debtor OR d.creditor <> y.creditor OR d.owner <> y.owner
UNION ALL SELECT 'payment ' || y.id || ': it has no debtor and something of it is not aside' FROM ledger_money y JOIN ledger_moves m ON m.money = y.id WHERE y.debtor = '' GROUP BY y.id HAVING coalesce(sum(m.cents) FILTER (WHERE m.place IN ('debt', 'favour', 'held')), 0) <> 0
UNION ALL SELECT 'accounts of ' || y.debtor || ' with ' || y.creditor || ': something is owed and there is money in favour' FROM ledger_money y JOIN ledger_moves m ON m.money = y.id AND m.place = 'favour' WHERE y.debtor <> '' GROUP BY y.owner, y.debtor, y.creditor, y.currency
  HAVING sum(m.cents) > 0 AND EXISTS (SELECT 1 FROM ledger_debts d WHERE d.owner = y.owner AND d.debtor = y.debtor AND d.creditor = y.creditor AND d.currency = y.currency AND NOT EXISTS (SELECT 1 FROM ledger_gone g WHERE g.debt = d.id) AND d.cents > (SELECT coalesce(sum(cents), 0) FROM ledger_moves WHERE debt = d.id))`;
/**
 * Whether the ledger adds up. It gives what does not, and an empty list is what `npm run check` wants to see:
 * every cent that came in is on a debt, in favour, held, aside or gone back, and their sum is what came in; no debt has more paid than it is; nothing gone has money on it; nothing in favour, held or aside is negative; nobody owes while they have money in favour.
 */
export async function sound(db: Db): Promise<string[]> { return (await db.query(SOUND)).rows.map((r) => r.bad); }

const seen = (where: string, a: string, what: string) => `
SELECT 'table ' || a.table_name || ': ' || n.n || ' rows repeat ${what} of the ledger with its amount (' || a.column_name || ', ' || b.column_name || ')' AS bad
  FROM information_schema.tables t JOIN information_schema.columns a ON a.table_schema = t.table_schema AND a.table_name = t.table_name JOIN information_schema.columns b ON b.table_schema = t.table_schema AND b.table_name = t.table_name AND b.column_name <> a.column_name,
  LATERAL (SELECT (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM %I x WHERE EXISTS (SELECT 1 FROM ${where})', a.table_name, a.column_name, b.column_name), false, true, '')))[1]::text::bigint AS n) n
  WHERE t.table_schema = 'public' AND t.table_type = 'BASE TABLE' AND t.table_name NOT LIKE 'ledger\_%' AND t.table_name NOT LIKE 'provider\_%' AND ${a} AND b.data_type IN ('smallint', 'integer', 'bigint', 'numeric') AND n.n > 0`;
/**
 * Every row that this gives is a second book: a table that is not the ledger's and repeats a payment or a debt of the ledger with its amount beside it (the evidence of a payment and what it was of; the number of a payment or of a debt, in a column named for it, and what it was of).
 * The gate of the line asks it after the ledger's sums. What to do with each: keep the number and ask the ledger for the amount (`receipt`, `payments`, `one`, `thing`), or keep neither.
 */
export const COPIES = [
  seen('ledger_money y WHERE y.evidence = x.%I::text AND y.cents = x.%I::numeric', "a.data_type IN ('text', 'character varying')", 'a payment'),
  seen('ledger_money y WHERE y.id::text = x.%I::text AND y.cents = x.%I::numeric', "a.data_type IN ('text', 'character varying', 'integer', 'bigint') AND a.column_name ~* '(money|payment|pago|recibo|receipt)'", 'a payment'),
  seen('ledger_debts d WHERE d.id::text = x.%I::text AND d.cents = x.%I::numeric', "a.data_type IN ('text', 'character varying', 'integer', 'bigint') AND a.column_name ~* '(debt|deuda)'", 'a debt'),
].join('\nUNION ALL');
export async function copies(db: Db): Promise<string[]> { return (await db.query(COPIES)).rows.map((r) => r.bad); }
