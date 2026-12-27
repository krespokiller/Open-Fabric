// An agent that talks with people for a business, by chat or by voice. One call for each message that arrives: turn().
// It keeps nothing: the application saves the messages and `state`, and gives them back in the next turn. How to use it: README.md
import type { Model, Part, Spent } from './models.ts';

export type Said = { from: 'person' | 'us' | 'staff'; text: string; at: Date };
export type State = { [k: string]: unknown; pending?: Pending | null; withStaff?: string | null; /** what has been done in this conversation: the messages alone do not say it */ done?: Done[] };
export type Done = { tool: string; input: string; text: string };
export type Pending = { tool: string; terms: string; told: boolean };

export type Fact = { title: string; text: string; /** given only while this is true; until then the agent has `instead`, if there is one */ open?: (s: State) => boolean; instead?: string };
export type Tool<C = any> = {
  name: string; about: string; input: Record<string, unknown>;
  /** offered only while this is true */
  open?: (s: State) => boolean;
  /** it can be done many times with the same input, as a link or a query. Otherwise the second time does nothing */
  again?: boolean;
  /** What binds somebody (an agreement, an order, a cancellation). It gives the exact terms, worked out by the server, or `{ no: reason }`. `run` happens only when they have asked for exactly that, or accepted it. */
  terms?: (input: any, c: C) => Promise<string | { no: string }>;
  /** What it returns is what the agent reads. `state` changes what is open from here on. */
  run: (input: any, c: C) => Promise<{ tell: unknown; state?: Partial<State> }>;
};
export type Ask<C> = {
  model: Model; context: C; who: string; voice?: string; aim: string; facts: Fact[]; tools: Tool<C>[]; history: Said[]; state: State;
  now?: Date; timeZone: string; locale?: string; days?: number; steps?: number;
  /** what to look at in a reply before it goes out, besides figures and repetitions: it returns what is wrong, or nothing */
  look?: (reply: string, s: State) => string | undefined;
};
export type Turn = { say: string; state: State; did: { tool: string; input: any; result: unknown }[]; sentBack: string[]; staff: string | null; spent: Spent };

const plain = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** Figures of three digits or more, without separators: "$ 1.250.000" and "1250000" are the same one. "250 mil" is 250000. */
export function figures(t: string): string[] {
  const out: string[] = [];
  for (const m of t.matchAll(/\d+(?:[.,\u00a0 ]\d{3})+(?!\d)|\d+/g)) {
    const n = m[0].replace(/\D/g, ''), after = t.slice(m.index! + m[0].length, m.index! + m[0].length + 9);
    if (/^\s*(mil\b|k\b)/i.test(after)) out.push(String(Number(n) * 1000)); else if (n.length >= 3) out.push(String(Number(n)));
  }
  return out;
}
export function calendar(now: Date, timeZone: string, locale: string, days: number) {
  const f = new Intl.DateTimeFormat(locale, { timeZone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const iso = new Intl.DateTimeFormat('en-CA', { timeZone });
  return Array.from({ length: days + 1 }, (_, i) => { const d = new Date(now.getTime() + i * 864e5); return `${iso.format(d)} ${f.format(d)}${i === 0 ? ' (today)' : i === 1 ? ' (tomorrow)' : ''}`; }).join('\n');
}

const STAFF: Tool = { name: 'pass_to_staff', about: 'Gives the conversation to a person of the business, who goes on with it from here. For what you cannot solve, or when they ask for a person.', input: { type: 'object', properties: { why: { type: 'string' } }, required: ['why'] }, run: async (i) => ({ tell: 'A person of the business has it now. Tell them so.', state: { withStaff: i.why } }) };

export async function turn<C>(a: Ask<C>): Promise<Turn> {
  const now = a.now ?? new Date(), locale = a.locale ?? 'es-CO', state: State = { ...a.state }, did: Turn['did'] = [], sentBack: string[] = [], spent: Spent = { calls: 0, in: 0, out: 0, costUsd: 0 };
  if (state.withStaff) return { say: '', state, did, sentBack, staff: state.withStaff, spent };
  const all: Tool<C>[] = [...a.tools, STAFF], open = () => all.filter((t) => !t.open || t.open(state));
  const facts = () => a.facts.map((f) => (!f.open || f.open(state) ? `## ${f.title}\n${f.text}` : f.instead ? `## ${f.title}\n${f.instead}` : '')).filter(Boolean).join('\n\n');
  const system = [a.who, a.voice && `# How you talk\n${a.voice}`, `# What you are after\n${a.aim}`, `# What you know\n${facts()}`, `# Days\n${calendar(now, a.timeZone, locale, a.days ?? 40)}`,
    'You write one message of a chat: what you say, and nothing else. As soon as you know what they want and it can be done, call its tool: it does it if they have already asked for exactly that or accepted it, and otherwise it gives you the terms to tell them.', state.pending?.told && `You have told them these terms and wait for their answer: "${state.pending.terms}". If they accept, call ${state.pending.tool} again with the same.`, state.done?.length && `# Already done in this conversation\n${state.done.map((x) => `- ${x.tool}: ${x.text}`).join('\n')}`].filter(Boolean).join('\n\n');
  // Everything that has been said, as one text for each side. What a tool gave in an earlier turn is not repeated: the facts are read again each time.
  const parts: Part[] = [];
  for (const m of a.history) { const role = m.from === 'person' ? 'person' : 'agent', text = m.from === 'staff' ? `(a person of the business wrote this) ${m.text}` : m.text, last = parts.at(-1); if (last?.role === role) last.text += `\n${text}`; else parts.push({ role, text } as Part); }
  if (parts[0]?.role !== 'person') parts.unshift({ role: 'person', text: '(You write first. They have not said anything yet.)' });
  if (parts.at(-1)!.role !== 'person') parts.push({ role: 'person', text: '(They have not answered. You write again.)' });
  const known: string[] = [system, ...a.history.map((m) => m.text)];
  const ours = new Set(a.history.filter((m) => m.from === 'us').flatMap((m) => sentences(m.text)));

  const act = async (name: string, input: any): Promise<unknown> => {
    const tool = open().find((t) => t.name === name);
    if (!tool) return { no: 'that is not possible now' };
    const same = JSON.stringify(input), before = !tool.again && state.done?.find((x) => x.tool === name && x.input === same);
    if (before) return { alreadyDone: before.text };
    let bound = '';
    if (tool.terms) {
      const terms = await tool.terms(input, a.context);
      if (typeof terms !== 'string') return terms;
      const talk = a.history.slice(-12).map((m) => `${m.from === 'person' ? 'THEY' : 'BUSINESS'}: ${m.text}`).join('\n\n');
      const sure = await a.model({ system: ACCEPTS, parts: [{ role: 'person', text: `The conversation:\n\n${talk}\n\n---\n\nWhat would be done in their name:\n${terms}` }], tools: [] }); add(spent, sure.spent);
      if (!/^\W*YES\b/i.test(sure.text)) { state.pending = { tool: name, terms, told: false }; return { notDoneYet: sure.text.replace(/^\W*NO\W*/i, '').slice(0, 300), terms, next: 'Tell them. Where you write {{terms}} in your message, those words go exactly as they are. Ask if they agree.' }; }
      state.pending = null; bound = terms;
    }
    const r = await tool.run(input, a.context); Object.assign(state, r.state); did.push({ tool: name, input, result: r.tell });
    if (!failed(r.tell)) state.done = [...(state.done ?? []), { tool: name, input: same, text: bound || same }];
    return r.state && a.facts.some((f) => f.open) ? { result: r.tell, whatYouKnowNow: facts() } : r.tell;
  };

  for (let n = 0; n < (a.steps ?? 8); n++) {
    const r = await a.model({ system, parts, tools: open().map(({ name, about, input }) => ({ name, about, input })) }); add(spent, r.spent);
    if (r.stopped) break; // the model declined or was cut: a person goes on
    parts.push({ role: 'agent', text: r.text, calls: r.calls, raw: r.raw });
    if (r.calls.length) {
      const results: { id: string; name: string; text: string }[] = [];
      for (const c of r.calls) { let x: unknown; try { x = await act(c.name, c.input); } catch (e) { x = { no: `it failed: ${(e as Error).message}` }; } const text = typeof x === 'string' ? x : JSON.stringify(x); known.push(text); results.push({ id: c.id, name: c.name, text }); }
      parts.push({ role: 'results', results }); continue;
    }
    const p = state.pending?.told === false ? state.pending : null, say = p ? r.text.replace(/\{\{\s*terms\s*\}\}/g, p.terms) : r.text, wrong = [
      !say.trim() && 'there is no message',
      /\{\{/.test(say) && 'there is something between {{ }} that is not terms, or there are no terms',
      p && !say.includes(p.terms) && 'you asked for terms and your message does not have {{terms}}: they have to read them',
      ...[figures(say).filter((x) => !known.some((k) => figures(k).includes(x)))].filter((x) => x.length).map((x) => `these figures are nowhere in what you know: ${[...new Set(x)].join(', ')}`),
      ...sentences(p ? say.replace(p.terms, ' ') : say).filter((s) => ours.has(s)).slice(0, 1).map((s) => `you have already said this, word for word: "${s}"`),
      a.look?.(say, state),
    ].filter(Boolean) as string[];
    if (!wrong.length) { if (p) state.pending = { ...p, told: true }; return { say: say.trim(), state, did, sentBack, staff: state.withStaff ?? null, spent }; }
    sentBack.push(...wrong); parts.push({ role: 'person', text: `(This has not been sent, and it is not from them. ${wrong.join('. ')}. Write the message again.)` });
  }
  return { say: '', state: { ...state, withStaff: 'the agent did not find an answer' }, did, sentBack, staff: 'the agent did not find an answer', spent };
}
const ACCEPTS = 'You look after the person in this conversation before something is done in their name. Say YES if in their own messages they have asked for that or accepted it, whoever named it first and with whatever words: "half and half" is asking for the two halves. Look only at what is written there, and at nothing around it. Otherwise say NO and in one line what is missing: a cost in it that they have not been told, a change that they asked for afterwards, a condition, a "let me think about it". What the business says is not their yes.';
const failed = (x: unknown) => Boolean(x && typeof x === 'object' && 'no' in x);
const sentences = (t: string) => t.split(/(?<=[.!?\n])\s+/).map(plain).filter((s) => s.split(' ').length > 6);
const add = (a: Spent, b: Spent) => { a.calls += b.calls; a.in += b.in; a.out += b.out; a.costUsd += b.costUsd; };
