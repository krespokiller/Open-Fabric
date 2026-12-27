// An agent that talks with people for a business, by chat or by voice. One call for each message that arrives: turn().
// It keeps nothing: the application saves the messages and `state`, and gives them back in the next turn. How to use it: README.md
import type { Model, Part, Spent } from './models.ts';

export type Said = { from: 'person' | 'us' | 'staff'; text: string; at: Date };
/** `done` is what the agent has done in this conversation: the messages alone do not say it. While `withStaff` is set the agent is silent. */
export type State = { done?: { tool: string; input: string; text: string }[]; withStaff?: string | null };
export type Tool<C = any> = {
  name: string; about: string; input: Record<string, unknown>;
  /** it may be done many times with the same input, as a query or a link. Otherwise the second time does nothing */
  again?: boolean;
  /** What it returns is what the agent reads. `{ no: reason }` when it cannot be: the reason says what is possible. `done` says in words what was left done. */
  run: (input: any, context: C) => Promise<{ no: string } | { tell: unknown; done?: string }>;
};
export type Ask<C> = {
  model: Model; context: C;
  /** who it is, how it talks, what it is after, what it has to take care of and why, and what it knows: as they would be told to a person who begins today */
  who: string; voice?: string; aim: string; care?: string; knows: string;
  tools: Tool<C>[]; history: Said[]; state: State; timeZone: string; locale?: string; now?: Date; days?: number; steps?: number;
};
export type Turn = { say: string; state: State; did: { tool: string; input: any; result: unknown }[]; staff: string | null; spent: Spent };

/** The days from today, with their names: a model that has to work them out gets them wrong. */
export function calendar(now: Date, timeZone: string, locale: string, days: number) {
  const words = new Intl.DateTimeFormat(locale, { timeZone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), iso = new Intl.DateTimeFormat('en-CA', { timeZone });
  return Array.from({ length: days + 1 }, (_, i) => { const d = new Date(now.getTime() + i * 864e5); return `${iso.format(d)} ${words.format(d)}${i === 0 ? ' (today)' : i === 1 ? ' (tomorrow)' : ''}`; }).join('\n');
}

const STAFF: Tool = { name: 'pass_to_staff', about: 'Gives the conversation to a person of the business, who goes on with it from here. For what you cannot solve, or when they ask for a person.', input: { type: 'object', properties: { why: { type: 'string' } }, required: ['why'] }, run: async (i) => ({ tell: 'A person of the business has it now. Tell them so.', done: String(i.why) }) };

export async function turn<C>(a: Ask<C>): Promise<Turn> {
  const now = a.now ?? new Date(), state: State = { ...a.state }, did: Turn['did'] = [], spent: Spent = { calls: 0, in: 0, out: 0, costUsd: 0 }, tools: Tool<C>[] = [...a.tools, STAFF];
  if (state.withStaff) return { say: '', state, did, staff: state.withStaff, spent };
  const system = [a.who, a.voice && `# How you talk\n${a.voice}`, `# What you are after\n${a.aim}`, a.care && `# What you take care of\n${a.care}`, `# What you know\n${a.knows}`,
    `# Days\n${calendar(now, a.timeZone, a.locale ?? 'es-CO', a.days ?? 40)}`, state.done?.length && `# Already done in this conversation\n${state.done.map((x) => `- ${x.tool}: ${x.text}`).join('\n')}`,
    'You write one message of a chat: what you say, and nothing else.'].filter(Boolean).join('\n\n');
  // Everything that has been said, one text for each side. What was called in earlier turns is not repeated: what it left done is in `system`, and what the agent knows is read again each time.
  const parts: Part[] = [];
  for (const m of a.history) {
    const role = m.from === 'person' ? 'person' : 'agent', text = m.from === 'staff' ? `(a person of the business wrote this) ${m.text}` : m.text, last = parts.at(-1);
    if (last?.role === role) last.text += `\n${text}`; else parts.push({ role, text } as Part);
  }
  if (parts[0]?.role !== 'person') parts.unshift({ role: 'person', text: '(You write first. They have not said anything yet.)' });
  if (parts.at(-1)!.role !== 'person') parts.push({ role: 'person', text: '(They have not answered. You write again.)' });

  const act = async (name: string, input: any): Promise<unknown> => {
    const tool = tools.find((t) => t.name === name); if (!tool) return { no: 'there is no such tool' };
    const same = JSON.stringify(input), before = !tool.again && state.done?.find((x) => x.tool === name && x.input === same);
    if (before) return { alreadyDone: before.text };
    const r = await tool.run(input, a.context); if ('no' in r) return r;
    did.push({ tool: name, input, result: r.tell }); state.done = [...(state.done ?? []), { tool: name, input: same, text: r.done ?? same }];
    if (tool === STAFF) state.withStaff = r.done;
    return r.tell;
  };
  for (let n = 0; n < (a.steps ?? 8); n++) {
    const r = await a.model({ system, parts, tools: tools.map(({ name, about, input }) => ({ name, about, input })) });
    spent.calls += r.spent.calls; spent.in += r.spent.in; spent.out += r.spent.out; spent.costUsd += r.spent.costUsd;
    if (r.stopped) break; // the model declined or was cut: a person goes on
    if (!r.calls.length) { if (r.text.trim()) return { say: r.text.trim(), state, did, staff: state.withStaff ?? null, spent }; break; }
    parts.push({ role: 'agent', text: r.text, calls: r.calls, raw: r.raw });
    const results: { id: string; name: string; text: string }[] = [];
    for (const c of r.calls) {
      let x: unknown; try { x = await act(c.name, c.input); } catch (e) { console.error(`the tool ${c.name} failed`, e); x = { no: 'it failed, and nothing was done' }; }
      results.push({ id: c.id, name: c.name, text: typeof x === 'string' ? x : JSON.stringify(x) });
    }
    parts.push({ role: 'results', results });
  }
  const why = state.withStaff ?? 'the agent did not find an answer';
  return { say: '', state: { ...state, withStaff: why }, did, staff: why, spent };
}
