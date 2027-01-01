// Who may see or do what, said in one place and asked in every address. How to use it: README.md
import { stay, type Client } from '../turns/turns.ts';

type Db = Pick<Client, 'query'>;
/**
 * Who may do one thing to one kind of row. `as`: by what they are in the business today ("manager", "cashier"). `tied`: by how they are tied to what the row is of ("holder", "guest"),
 * and `by` is the field of the row that says what it is of. `notBy`: a field of the row with a person who may not, whatever else they are: whoever asked for something does not approve it.
 */
export type Rule = { as?: string[]; tied?: string[]; by?: string; notBy?: string };
export type Rules = Record<string, Rule>;
type On = { owner?: string; on?: string };

// One table for what a person is (of = '') and for what ties them to a thing (of = that thing). Each has a first day and may have a last one: after it, it gives nothing, everywhere at once.
export const TABLES = `
CREATE TABLE IF NOT EXISTS may_ties (
  id bigserial PRIMARY KEY, owner text NOT NULL DEFAULT '', person text NOT NULL CHECK (person <> ''), kind text NOT NULL CHECK (kind <> ''), of text NOT NULL DEFAULT '', since date NOT NULL DEFAULT CURRENT_DATE, until date,
  by text NOT NULL CHECK (by <> ''), cause text NOT NULL DEFAULT '', ended_by text, at timestamptz NOT NULL DEFAULT now(), CHECK (until IS NULL OR until >= since));
CREATE INDEX IF NOT EXISTS may_ties_person ON may_ties (owner, person); CREATE INDEX IF NOT EXISTS may_ties_of ON may_ties (owner, of, kind);
CREATE TABLE IF NOT EXISTS may_refused (id bigserial PRIMARY KEY, owner text NOT NULL DEFAULT '', person text NOT NULL, action text NOT NULL, of text, at timestamptz NOT NULL DEFAULT now());`;

const LIVE = 'since <= coalesce($2::date, CURRENT_DATE) AND (until IS NULL OR until >= coalesce($2::date, CURRENT_DATE))';
const rule = (rules: Rules, action: string): Rule => {
  const r = rules[action];
  if (!r) throw new Error(`no rule says who may "${action}": write it in the rules, and nobody may until it is there`);
  if (r.tied?.length && !r.by) throw new Error(`the rule of "${action}" ties people to a thing and does not say which field of the row names it: by`);
  return r;
};

/** A person is something in the business, or is tied to a thing, from a day and perhaps until another. A tie that is still open is not made twice. `until` is the last day that it counts. */
export async function tie(db: Db, t: { owner?: string; person: string; kind: string; of?: string | number; since?: string; until?: string | null; by: string; cause?: string }): Promise<{ id: string; made: boolean }> {
  if (!t.by?.trim()) throw new Error('a tie says who made it: by');
  const of = String(t.of ?? ''), was = (await db.query(`SELECT id FROM may_ties WHERE owner = $1 AND person = $3 AND kind = $4 AND of = $5 AND ${LIVE}`, [t.owner ?? '', t.since ?? null, t.person, t.kind, of])).rows[0];
  if (was && !t.until) return { id: String(was.id), made: false };
  return { id: String((await db.query('INSERT INTO may_ties (owner, person, kind, of, since, until, by, cause) VALUES ($1, $2, $3, $4, coalesce($5::date, CURRENT_DATE), $6, $7, $8) RETURNING id', [t.owner ?? '', t.person, t.kind, of, t.since ?? null, t.until ?? null, t.by.trim(), t.cause ?? ''])).rows[0].id), made: true };
}
/** A tie ends: `last` is the last day that it counts (today if it is not said). From the next day it gives nothing in any address, list or message. */
export async function untie(db: Db, u: { id: string | number; last?: string; by: string }): Promise<void> {
  if (!u.by?.trim()) throw new Error('whoever ends a tie is written: by');
  await db.query('UPDATE may_ties SET until = greatest(since, coalesce($2::date, CURRENT_DATE)), ended_by = $3 WHERE id = $1 AND (until IS NULL OR until > coalesce($2::date, CURRENT_DATE))', [String(u.id), u.last ?? null, u.by.trim()]);
}
/** What a person is and what they are tied to, today or on the day of `on`. */
export async function ties(db: Db, person: string, o: On = {}): Promise<{ id: string; kind: string; of: string; since: string; until: string | null }[]> {
  return (await db.query(`SELECT id::text, kind, of, since::text, until::text FROM may_ties WHERE owner = $1 AND person = $3 AND ${LIVE} ORDER BY id`, [o.owner ?? '', o.on ?? null, person])).rows;
}

/** Whether this person may do this to this row. The row is the one that was read from the database in this turn, never what the caller sent: a number in an address proves nothing. */
export async function may(db: Db, rules: Rules, person: string | null | undefined, action: string, row: Record<string, unknown> = {}, o: On = {}): Promise<boolean> {
  const r = rule(rules, action); if (!person) return false;
  if (r.notBy && row[r.notBy] != null && String(row[r.notBy]) === person) return false;
  const mine = await ties(db, person, o);
  if (mine.some((t) => t.of === '' && !!r.as?.includes(t.kind))) return true;
  const of = r.by ? row[r.by] : undefined; if (of == null || of === '') return false;
  return mine.some((t) => t.of === String(of) && !!r.tied?.includes(t.kind));
}
/** The same, as the first line of an address: `const no = await must(...); if (no) return no;`. The refusal is 403, says nothing of what exists, and stays written. */
export async function must(db: Db, rules: Rules, person: string | null | undefined, action: string, row: Record<string, unknown> = {}, o: On = {}): Promise<Response | null> {
  if (await may(db, rules, person, action, row, o)) return null;
  const r = rules[action], of = r?.by && row[r.by] != null ? String(row[r.by]) : null;
  try { stay((d) => d.query('INSERT INTO may_refused (owner, person, action, of) VALUES ($1, $2, $3, $4)', [o.owner ?? '', person ?? '', action, of])); } catch { /* outside a turn it is not written */ }
  return Response.json({ error: person ? 'may_not' : 'who_are_you' }, { status: person ? 403 : 401 });
}

/**
 * Which rows of a kind this person may do this to, for a list: `all` when what they are gives it, and if not, the things that they are tied to. Ask the database only for those:
 * `WHERE ${only(t, 'account', 1)}` with `t.of` as its value. A list that reads everybody's rows and then takes some out is a fault waiting for a filter to be forgotten.
 */
export async function theirs(db: Db, rules: Rules, person: string | null | undefined, action: string, o: On = {}): Promise<{ all: boolean; of: string[] }> {
  const r = rule(rules, action); if (!person) return { all: false, of: [] };
  const mine = await ties(db, person, o);
  return { all: mine.some((t) => t.of === '' && !!r.as?.includes(t.kind)), of: [...new Set(mine.filter((t) => t.of !== '' && !!r.tied?.includes(t.kind)).map((t) => t.of))] };
}
/** The condition for a list, with `t.of` as the value of `$n`: everything for whoever may all of it, and only their things for the rest. */
export const only = (t: { all: boolean }, column: string, n: number) => (t.all ? `(TRUE OR $${n}::text[] IS NULL)` : `${column}::text = ANY($${n}::text[])`);

/** Everybody who may do this to this row today: who is told of it, and who is shown it. A message goes to these and to nobody else, so that a notice never reaches somebody who could not open what it speaks of. */
export async function audience(db: Db, rules: Rules, action: string, row: Record<string, unknown> = {}, o: On = {}): Promise<string[]> {
  const r = rule(rules, action), of = r.by && row[r.by] != null ? String(row[r.by]) : null, not = r.notBy && row[r.notBy] != null ? String(row[r.notBy]) : null;
  const { rows } = await db.query(`SELECT DISTINCT person FROM may_ties WHERE owner = $1 AND ${LIVE} AND ((of = '' AND kind = ANY($3::text[])) OR ($4::text IS NOT NULL AND of = $4 AND kind = ANY($5::text[]))) ORDER BY person`, [o.owner ?? '', o.on ?? null, r.as ?? [], of, r.tied ?? []]);
  return rows.map((x) => String(x.person)).filter((p) => p !== not);
}
