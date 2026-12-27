// What is required from a day on, without breaking whoever was already calling. How to use it: README.md
/** It runs one sentence on your database: `(text, values) => pool.query(text, values)`. */
export type Query = (text: string, values?: unknown[]) => Promise<{ rows: any[] }>;
export type Rule = {
  /** the day that it began to be asked for, 2026-12-27: whoever says that they know the server of that day or of a later one, has to meet it */
  since: string;
  /** what is missing, for whoever reads the notice: 'the signature of the buyer' */
  missing: string;
};
/** What to do with a call to which something is missing. `refuse`: answer as always when a datum is wrong. `pass`: go on, and it is noted. */
export type Answer = 'refuse' | 'pass';

/** The header with which a program says the day of the server that it knows. The screens send the day of the last change. */
export const HEADER = 'api-version';

export const TABLES = `
CREATE TABLE IF NOT EXISTS door_rules (name text PRIMARY KEY, since date NOT NULL, missing text NOT NULL, closed_at timestamptz);
CREATE TABLE IF NOT EXISTS door_notices (rule text NOT NULL, caller text NOT NULL, times int NOT NULL DEFAULT 1, first_at timestamptz NOT NULL DEFAULT now(), last_at timestamptz NOT NULL DEFAULT now(), last_about text, PRIMARY KEY (rule, caller));`;

const day = /^\d{4}-\d{2}-\d{2}$/;

/** Call it only when what the rule asks for is missing. `caller` is who calls (the name or the id of the key, never the key), `about` what it was about. */
export async function door(query: Query, rules: Record<string, Rule>, name: string, call: { headers: Headers; caller: string; about?: string }): Promise<Answer> {
  const rule = rules[name]; if (!rule) throw new Error(`there is no rule ${name}`);
  const knows = call.headers.get(HEADER)?.trim() ?? '';
  if (day.test(knows) && knows >= rule.since) return 'refuse';
  const { rows } = await query('INSERT INTO door_rules (name, since, missing) VALUES ($1, $2, $3) ON CONFLICT (name) DO UPDATE SET missing = excluded.missing RETURNING closed_at', [name, rule.since, rule.missing]);
  if (rows[0].closed_at) return 'refuse';
  await query('INSERT INTO door_notices (rule, caller, last_about) VALUES ($1, $2, $3) ON CONFLICT (rule, caller) DO UPDATE SET times = door_notices.times + 1, last_at = now(), last_about = excluded.last_about', [name, call.caller, call.about ?? null]);
  return 'pass';
}

/** For the screen of the owner: what is still let through, who does it and since when. */
export async function notices(query: Query) {
  return (await query('SELECT r.name, r.missing, r.since::text AS since, r.closed_at, n.caller, n.times, n.last_at, n.last_about FROM door_rules r LEFT JOIN door_notices n ON n.rule = r.name ORDER BY r.since DESC, r.name, n.last_at DESC')).rows as
    { name: string; missing: string; since: string; closed_at: Date | null; caller: string | null; times: number | null; last_at: Date | null; last_about: string | null }[];
}
/** The owner closes the door: from now on it is refused to all. It is opened again with `open: true`. */
export async function close(query: Query, name: string, { open = false } = {}) { await query('UPDATE door_rules SET closed_at = CASE WHEN $2 THEN NULL ELSE coalesce(closed_at, now()) END WHERE name = $1', [name, open]); }
