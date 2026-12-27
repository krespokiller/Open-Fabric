// What a call has to bring from a day on, without breaking whoever was already calling. How to use it: README.md
/** It runs one sentence on your database: `(text, values) => pool.query(text, values)`. */
export type Query = (text: string, values?: unknown[]) => Promise<{ rows: any[] }>;
export type Rule = {
  /** What was not asked for and now is. `datum`: something that the call does not bring. `step`: something that has to be done first, in another call. There is no other kind: who may do it, how much, until when and in what state is refused to everybody, without a door. */
  kind: 'datum' | 'step';
  /** The day that it began to be asked for, 2026-12-27: whoever says that they know the server of that day or of a later one has to bring it. */
  since: string;
  /** What is missing, for whoever reads the notice: 'the signature of the buyer'. */
  missing: string;
};
export type Rules = Record<string, Rule>;
/** What to do with a call to which it is missing. `refuse`: answer as always when a datum is wrong. `pass`: go on, and it is noted. */
export type Answer = 'refuse' | 'pass';

/** The header with which a program says the day of the server that it knows. The screens send the day of the last change. */
export const HEADER = 'api-version';

export const TABLES = `
CREATE TABLE IF NOT EXISTS door_closed (rule text PRIMARY KEY, closed_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS door_notices (rule text NOT NULL, caller text NOT NULL, times int NOT NULL DEFAULT 1, first_at timestamptz NOT NULL DEFAULT now(), last_at timestamptz NOT NULL DEFAULT now(), last_about text, PRIMARY KEY (rule, caller));`;

const day = /^\d{4}-\d{2}-\d{2}$/;
const of = (rules: Rules, name: string) => { const rule = rules[name]; if (!rule) throw new Error(`there is no rule ${name}`); return rule; };

/** Call it only when what the rule asks for is missing. `caller` is who calls (the name or the id of the key, never the key), `about` what it was about. */
export async function door(query: Query, rules: Rules, name: string, call: { headers: Headers; caller: string; about?: string }): Promise<Answer> {
  const rule = of(rules, name), knows = call.headers.get(HEADER)?.trim() ?? '';
  if (day.test(knows) && knows >= rule.since) return 'refuse';
  if ((await query('SELECT 1 AS closed FROM door_closed WHERE rule = $1', [name])).rows.length) return 'refuse';
  await query('INSERT INTO door_notices (rule, caller, last_about) VALUES ($1, $2, $3) ON CONFLICT (rule, caller) DO UPDATE SET times = door_notices.times + 1, last_at = now(), last_about = excluded.last_about', [name, call.caller, call.about ?? null]);
  return 'pass';
}

export type Notice = { rule: string; missing: string; since: string; closedAt: Date | null; callers: { caller: string; times: number; lastAt: Date; lastAbout: string | null }[] };
/** For whoever is in charge: every rule, whether it is closed, and who still goes through without what it asks for. */
export async function notices(query: Query, rules: Rules): Promise<Notice[]> {
  const closed = (await query('SELECT rule, closed_at FROM door_closed')).rows, seen = (await query('SELECT rule, caller, times, last_at, last_about FROM door_notices ORDER BY last_at DESC')).rows;
  return Object.entries(rules).map(([rule, r]) => ({ rule, missing: r.missing, since: r.since, closedAt: closed.find((c) => c.rule === rule)?.closed_at ?? null, callers: seen.filter((s) => s.rule === rule).map((s) => ({ caller: s.caller, times: s.times, lastAt: s.last_at, lastAbout: s.last_about })) }));
}
/** From now on it is refused to all. `open: true` opens it again. */
export async function close(query: Query, rules: Rules, name: string, { open = false } = {}) {
  of(rules, name);
  await query(open ? 'DELETE FROM door_closed WHERE rule = $1' : 'INSERT INTO door_closed (rule) VALUES ($1) ON CONFLICT (rule) DO NOTHING', [name]);
}

/** The two addresses of whoever is in charge, ready: `export const { GET, POST } = panel(query, RULES, isOffice)` in `app/door/route.ts`. POST takes `{ "rule": "...", "open": false }`. `may` answers null if they may, or the answer of your application for whoever may not. */
export function panel(query: Query, rules: Rules, may: (req: Request) => Promise<Response | null>) {
  return {
    GET: async (req: Request) => (await may(req)) ?? Response.json({ rules: await notices(query, rules) }),
    POST: async (req: Request) => {
      const no = await may(req); if (no) return no;
      const b = await req.json().catch(() => null);
      if (!b || typeof b.rule !== 'string' || !Object.hasOwn(rules, b.rule) || (b.open !== undefined && typeof b.open !== 'boolean')) return Response.json({ error: 'rule' }, { status: 422 });
      await close(query, rules, b.rule, { open: b.open === true });
      return Response.json({ rules: await notices(query, rules) });
    },
  };
}
