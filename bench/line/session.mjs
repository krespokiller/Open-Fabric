// One station of the line that a coding agent works at: a copy of a project, a request, one session, and what it leaves.
//   node session.mjs --project DIR --request FILE --out DIR --pg-admin-url URL [--add NAME=FILE,...] [--modules DIR] [--model haiku] [--max-cost-usd 1] [--timeout-min 40] [--window 100000] [--hide DIR,...]
// The agent runs in the sandbox of the harness: it sees neither this repository nor another session. --add puts files in the project first.
// --modules links the installed dependencies of a folder on the same disk, so that a campaign does not keep a copy of them for each project.
// --hide DIR,...: folders that this session cannot see either, for somebody who tries an application and must not read how it is made (judge.mjs).
// --window is how many tokens the session may hold before it sums itself up and goes on (Claude Code; 100000 is its minimum).
// If the account runs out, it waits until it is renewed and another session goes on from what was left (limitCuts in session.json).
// OUT must be new and outside /tmp, which the sandbox replaces: the agent works in OUT/project, and nothing is deleted at the end.
// It also leaves OUT/session.json (cost, turns, tokens, the largest context, what the audit found), OUT/transcript.jsonl and its database.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import { guessCost } from './cost.mjs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { repoFolders } from '../src/solvers/agent.mjs';
import { claudeCode as cli } from '../src/solvers/claude-code.mjs';
import { runSandboxed } from '../src/solvers/sandbox.mjs';
import { cutByLimit, waitFor } from './limit.mjs';

const { values: v } = parseArgs({ options: {
  project: { type: 'string' }, request: { type: 'string' }, out: { type: 'string' }, 'pg-admin-url': { type: 'string' }, add: { type: 'string', default: '' }, modules: { type: 'string' },
  model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '1' }, 'timeout-min': { type: 'string', default: '40' }, window: { type: 'string' }, hide: { type: 'string', default: '' },
} });
if (!v.project || !v.request || !v.out || !v['pg-admin-url']) { console.error('usage: node session.mjs --project DIR --request FILE --out DIR --pg-admin-url URL'); process.exit(2); }
const out = path.resolve(v.out), project = path.join(out, 'project'), from = path.resolve(v.project);
if (out.startsWith('/tmp/')) { console.error('--out cannot be inside /tmp'); process.exit(2); }
if (fs.existsSync(out)) { console.error(`${out} exists: a session never starts over another`); process.exit(2); }

const skip = /[\\/](node_modules|\.next|\.git)([\\/]|$)/;
fs.mkdirSync(out, { recursive: true });
fs.cpSync(from, project, { recursive: true, filter: (f) => !skip.test(f.slice(from.length)) });
for (const pair of v.add.split(',').filter(Boolean)) { const [name, file] = pair.split('='), to = path.join(project, name); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(file, to); }

// The folder itself, or the one that holds it: given the second, every station with screens installed 640 MB of its own.
if (v.modules) { const held = path.join(path.resolve(v.modules), 'node_modules'), c = spawnSync('cp', ['-al', fs.existsSync(held) ? held : path.resolve(v.modules), path.join(project, 'node_modules')], { encoding: 'utf8' }); if (c.status !== 0) throw new Error(c.stderr); }

const db = `ofline_${randomBytes(4).toString('hex')}`;
const made = spawnSync('psql', [v['pg-admin-url'], '-v', 'ON_ERROR_STOP=1', '-qc', `CREATE DATABASE ${db}`], { encoding: 'utf8' });
if (made.status !== 0) throw new Error(made.stderr);
const url = new URL(v['pg-admin-url']); url.pathname = `/${db}`;

const pass = ['PATH', 'HOME', 'LANG', 'HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY', 'NODE_EXTRA_CA_CERTS', 'SSL_CERT_FILE', 'NODE_PATH', 'PLAYWRIGHT_BROWSERS_PATH', 'WORLD_PORT', ...cli.hostEnv];
const env = { ...Object.fromEntries(pass.filter((k) => process.env[k]).map((k) => [k, process.env[k]])), DATABASE_URL: url.href, ADMIN_KEY: 'dev-admin-key', NEXT_TELEMETRY_DISABLED: '1', ...(v.window ? { CLAUDE_CODE_AUTO_COMPACT_WINDOW: v.window } : {}) };
const asked = fs.readFileSync(v.request, 'utf8'), cap = Number(v['max-cost-usd']), limitMs = Number(v['timeout-min']) * 60000;
const events = [], shifts = []; let run, worked = 0, waited = 0;
// A session that fills its head again and again right after summing up is not a failure of the machine: it ends as `compact_thrashing`, and a fresh one can take over.
const ending = (list) => { try { return cli.readResult(list); } catch (e) { if (!/compact/i.test(e.message)) throw e; return { ...cli.readResult(list.map((x) => (x.type === 'result' ? { ...x, is_error: false } : x))), finishReason: 'compact_thrashing' }; } };
for (;;) {
  const spent = shifts.reduce((a, s) => a + (s?.costUsd || 0), 0);
  run = await runSandboxed(cli.command({ model: v.model, maxCostUsd: Math.max(0.05, cap - spent) }), {
    cwd: project, env, input: shifts.length ? `${fs.readFileSync(new URL('requests/relay.md', import.meta.url), 'utf8')}\n${asked}` : asked, timeoutMs: Math.max(60000, limitMs - worked),
    hide: [...repoFolders(), path.join(os.homedir(), '.claude', 'projects'), path.join(os.homedir(), '.codex', 'sessions'), ...v.hide.split(',').filter(Boolean).map((d) => path.resolve(d))],
  });
  worked += run.ms;
  const mine = run.stdout.split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
  events.push(...mine); fs.writeFileSync(path.join(out, 'transcript.jsonl'), events.map((e) => `${JSON.stringify(e)}\n`).join(''));
  const renewed = cutByLimit(mine), wait = renewed === null ? null : waitFor(renewed);
  if (wait === null) { shifts.push(ending(mine)); break; }
  shifts.push(cli.readResult(mine.map((e) => (e.type === 'result' ? { ...e, is_error: false } : e))));
  console.log(`${path.basename(out)}: the account ran out, waiting ${Math.round(wait / 60000)} min to go on`);
  waited += wait; await new Promise((go) => { setTimeout(go, wait); });
}
const r = shifts.at(-1) && { ...shifts.at(-1), ...Object.fromEntries(['costUsd', 'turns', 'completionTokens'].map((k) => [k, shifts.reduce((a, s) => a + (s?.[k] || 0), 0)])) };
const context = events.map((e) => e.message?.usage).filter(Boolean).map((u) => (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0));
const auditHits = cli.toolInputs(events).filter((t) => /open-?fabric|gauge-lab|bench\/suites|github\.com|githubusercontent/i.test(t)).length;
const done = {
  ended: run.timedOut ? 'timeout' : r ? r.finishReason : `no result, code ${run.code}: ${run.stderr.slice(-300)}`,
  minutes: Math.round(worked / 6000) / 10, waitedForAccount: Math.round(waited / 60000), limitCuts: shifts.length - 1, costUsd: r?.costUsd ?? guessCost(events) ?? cap, ...(r?.costUsd == null ? { costGuessed: true } : {}), turns: r?.turns ?? null, output: r?.completionTokens ?? null,
  models: r?.models, largestContext: Math.max(0, ...context), window: v.window ?? null, summaries: events.filter((e) => e.type === 'system' && e.subtype === 'compact_boundary').length, auditHits, database: db, says: r?.text,
};
fs.writeFileSync(path.join(out, 'session.json'), JSON.stringify(done, null, 2));
console.log(`${path.basename(out)}: ${done.ended}, ${done.minutes} min, $${done.costUsd}, ${done.turns} turns, largest context ${done.largestContext}, audit ${auditHits}`);
