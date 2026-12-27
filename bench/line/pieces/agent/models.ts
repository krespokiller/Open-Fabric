// The place where a model is plugged in. The harness knows only `Model`: whoever is behind can change without touching the rest.
import { spawn } from 'node:child_process';

export type Call = { id: string; name: string; input: any };
export type Part = { role: 'person'; text: string } | { role: 'agent'; text: string; calls?: Call[]; raw?: unknown } | { role: 'results'; results: { id: string; name: string; text: string }[] };
export type Spent = { calls: number; in: number; out: number; costUsd: number };
export type Reply = { text: string; calls: Call[]; raw?: unknown; stopped?: string; spent: Spent };
export type Model = (q: { system: string; parts: Part[]; tools: { name: string; about: string; input: Record<string, unknown> }[] }) => Promise<Reply>;

/** The API of Claude, with `ANTHROPIC_API_KEY` in the environment and the package @anthropic-ai/sdk. */
export function claudeApi({ model = process.env.AGENT_MODEL || 'claude-haiku-5-5', maxTokens = 8000 } = {}): Model {
  let client: any;
  return async ({ system, parts, tools }) => {
    client ??= new (await import('@anthropic-ai/sdk' as string)).default();
    const r = await client.messages.create({
      model, max_tokens: maxTokens, system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      ...(tools.length ? { tools: tools.map((t) => ({ name: t.name, description: t.about, input_schema: t.input })) } : {}),
      messages: parts.map((p) => p.role === 'person' ? { role: 'user', content: p.text }
        : p.role === 'agent' ? { role: 'assistant', content: p.raw ?? p.text }
        : { role: 'user', content: p.results.map((x) => ({ type: 'tool_result', tool_use_id: x.id, content: x.text })) }),
    });
    const spent = { calls: 1, in: r.usage.input_tokens + (r.usage.cache_read_input_tokens ?? 0) + (r.usage.cache_creation_input_tokens ?? 0), out: r.usage.output_tokens, costUsd: 0 };
    return { text: r.content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('').trim(), raw: r.content, spent,
      calls: r.stop_reason === 'tool_use' ? r.content.filter((b: any) => b.type === 'tool_use').map((b: any) => ({ id: b.id, name: b.name, input: b.input })) : [],
      stopped: ['end_turn', 'tool_use', 'stop_sequence'].includes(r.stop_reason) ? undefined : r.stop_reason };
  };
}

/** Claude Code of whoever works on this machine: to try it without a key. It is slower, and not for serving clients. */
export function claudeCode({ model = process.env.AGENT_MODEL || 'haiku', cwd = process.cwd() } = {}): Model {
  return ({ system, parts, tools }) => new Promise((done, fail) => {
    const how = tools.length ? `\n\n# Tools\n${tools.map((t) => `- ${t.name}: ${t.about}\n  input: ${JSON.stringify(t.input)}`).join('\n')}\n\nTo use one, or several, answer only with a JSON object: {"calls":[{"name":"...","input":{...}}]}. You get what they return and then go on. Otherwise answer only with the message.` : '';
    const text = parts.map((p) => p.role === 'person' ? `THEM: ${p.text}` : p.role === 'agent' ? `YOU: ${p.calls?.length ? JSON.stringify({ calls: p.calls.map(({ name, input }) => ({ name, input })) }) : p.text}` : `TOOLS: ${p.results.map((x) => `${x.name} -> ${x.text}`).join('\n')}`).join('\n\n');
    const c = spawn('claude', ['-p', '--output-format', 'json', '--model', model, '--tools', '', '--system-prompt', system + how], { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = ''; c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (err += d)); c.on('error', fail);
    c.on('close', () => {
      let r: any; try { r = JSON.parse(out); } catch { return fail(new Error(`no answer from claude: ${err.slice(-200) || out.slice(-200)}`)); }
      const answer = String(r.result ?? '').trim(), u = r.usage ?? {}, calls: Call[] = asked(answer).map((x, i) => ({ id: `c${parts.length}-${i}`, name: x.name, input: x.input ?? {} }));
      done({ text: calls.length ? '' : answer.replace(/^YOU:\s*/, ''), calls, stopped: r.is_error ? 'error' : undefined, spent: { calls: 1, in: (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), out: u.output_tokens ?? 0, costUsd: r.total_cost_usd ?? 0 } });
    });
    c.stdin.end(`${text}\n\nWrite what YOU say or do now.`);
  });
}

/** The calls inside an answer in text: one object, several one after another, in a block of code or after some words. */
export function asked(answer: string): { name: string; input: any }[] {
  const out: { name: string; input: any }[] = [];
  for (let i = answer.indexOf('{'); i >= 0; i = answer.indexOf('{', i + 1)) {
    let deep = 0, inside = false, end = -1;
    for (let j = i; j < answer.length; j++) { const c = answer[j]; if (inside) { if (c === '\\') j++; else if (c === '"') inside = false; } else if (c === '"') inside = true; else if (c === '{') deep++; else if (c === '}' && !--deep) { end = j; break; } }
    if (end < 0) continue;
    try { const o = JSON.parse(answer.slice(i, end + 1)); if (Array.isArray(o.calls)) out.push(...o.calls); else if (typeof o.name === 'string' && 'input' in o) out.push(o); else continue; i = end; } catch { /* braces that are not a call */ }
  }
  return out;
}

/** Answers written beforehand, for the checks: the same ones every time and without cost. */
export function script(...answers: (string | { calls: { name: string; input: any }[] })[]): Model & { asked: Parameters<Model>[0][] } {
  const asked: Parameters<Model>[0][] = [];
  return Object.assign((async (q) => { asked.push(structuredClone(q)); const a = answers.shift(); if (a === undefined) throw new Error('the script has no more answers'); const calls = typeof a === 'string' ? [] : a.calls.map((c, i) => ({ id: `s${asked.length}-${i}`, ...c })); return { text: typeof a === 'string' ? a : '', calls, spent: { calls: 1, in: 0, out: 0, costUsd: 0 } }; }) as Model, { asked });
}
