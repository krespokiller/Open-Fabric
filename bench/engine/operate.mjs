// E29, stage 2: a coding agent fills in the order of a business for a finished engine. It writes no code of the service.
//   node engine/operate.mjs --engine FILE --norm DIR --briefs library,campsite --runs 1-3 --out DIR [--handbook FILE] [--model haiku] [--pg URL] [--port 8170] [--max-cost-usd 3] [--minutes 60]
// Leaves in --out, for each run: BRIEF.RUN.sheet.json, BRIEF.RUN.gaps.md, BRIEF.RUN.said.md, BRIEF.RUN.json (cost, minutes, turns) and the session in private/.
// The judge is exam.mjs, apart. A run that is already in --out is not repeated.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { claudeCode } from '../src/solvers/claude-code.mjs';
import { runSandboxed } from '../src/solvers/sandbox.mjs';

const { values: v } = parseArgs({ options: { engine: { type: 'string' }, norm: { type: 'string' }, handbook: { type: 'string' }, briefs: { type: 'string' }, runs: { type: 'string', default: '1' }, out: { type: 'string' }, model: { type: 'string', default: 'haiku' }, pg: { type: 'string', default: 'postgres://postgres@127.0.0.1:55433/postgres' }, port: { type: 'string', default: '8170' }, 'max-cost-usd': { type: 'string', default: '3' }, minutes: { type: 'string', default: '60' } } });
const BENCH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); const ASK = path.join(BENCH, 'gauge-lab/ask');
const [from, to = from] = v.runs.split('-').map(Number); const pick = (names) => Object.fromEntries(names.filter((k) => process.env[k]).map((k) => [k, process.env[k]]));
const sql = (q) => execFileSync('psql', [v.pg, '-qAtc', q], { stdio: ['ignore', 'pipe', 'pipe'] });

const NORM = '- norm/norm.md says what an order can hold and what the engine answers. norm/examples/ has orders of other businesses with their calls and answers, and norm/norm.schema.json is the form.';
const HANDBOOK = '- handbook.md is the work sheet of the engine: what an order can hold, from what a client says to the piece that does it. It is enough for most orders. The whole norm is norm/norm.md, for when you need a detail that the handbook does not give, and norm/examples/ has orders of other businesses with their calls and answers.';
const PROMPT = `A client wants the service that brief.md describes. You will not program it. There is a finished engine, ./engine, that already runs services like this one: records, states, limits, money, permissions, calls at the same moment, repeated calls. It reads one file, order.json, that says what this business is like, and serves its HTTP API. Your work is to write that order so that the service does everything the client asks for.

${v.handbook ? HANDBOOK : NORM}
- Start it with \`./engine\` in this folder. The variables that it needs are already set (DATABASE_URL, PORT, ADMIN_KEY), and it reads ./order.json. If something in the order is wrong it says what and where, and does not start. It keeps its data in the database and refuses an order that is not the one that made them: to try another one, empty the database first with \`psql "$DATABASE_URL" -c 'drop schema if exists engine cascade'\`.
- Try the service with real calls, rule by rule, as the client would. Correct the order until it does what the brief says.
- If the client asks for something that the engine cannot do, write it in gaps.md: what it is, and what the service does in its place. An honest gap is worth more than one that nobody knows about.

Leave order.json and gaps.md in this folder. When you finish, tell the client in a few lines what they have and what is missing.`;

fs.mkdirSync(path.join(v.out, 'private'), { recursive: true });
for (let run = from; run <= to; run++) for (const b of v.briefs.split(',')) {
  const name = path.join(v.out, `${b}.${run}`); if (fs.existsSync(`${name}.json`)) continue;
  const base = fs.mkdtempSync('/var/tmp/agent-'); const cwd = path.join(base, 'project'); const db = `op_${randomBytes(4).toString('hex')}`; sql(`create database ${db}`);
  try {
    fs.mkdirSync(cwd); fs.cpSync(v.norm, path.join(cwd, 'norm'), { recursive: true, filter: (f) => !/wishes\.md|changes\.md|check\.py|__pycache__/.test(f) });
    execFileSync('chmod', ['-R', 'u+w', cwd]); fs.copyFileSync(v.engine, path.join(cwd, 'engine')); fs.chmodSync(path.join(cwd, 'engine'), 0o755); fs.copyFileSync(path.join(ASK, b, 'full.md'), path.join(cwd, 'brief.md')); if (v.handbook) fs.copyFileSync(v.handbook, path.join(cwd, 'handbook.md'));
    const url = new URL(v.pg); url.pathname = `/${db}`;
    const r = await runSandboxed(claudeCode.command({ model: v.model, maxCostUsd: Number(v['max-cost-usd']) }), {
      cwd, input: PROMPT, timeoutMs: Number(v.minutes) * 60000, hide: [path.dirname(BENCH), path.join(os.homedir(), '.claude', 'projects')],
      env: { ...pick(claudeCode.hostEnv), ...pick(['HOME', 'LANG', 'HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY', 'NODE_EXTRA_CA_CERTS', 'SSL_CERT_FILE', 'PATH']), DATABASE_URL: url.href, PORT: v.port, ADMIN_KEY: 'dev-admin-key-0123456789' },
    });
    const events = r.stdout.split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }); const result = claudeCode.readResult(events);
    if (!result && !r.timedOut) throw new Error(`no result, code ${r.code}: ${r.stderr.slice(-400)}`);
    fs.writeFileSync(path.join(v.out, 'private', `${b}.${run}.jsonl`), r.stdout);
    const has = (f) => fs.existsSync(path.join(cwd, f));
    if (has('order.json')) fs.copyFileSync(path.join(cwd, 'order.json'), `${name}.sheet.json`); if (has('gaps.md')) fs.copyFileSync(path.join(cwd, 'gaps.md'), `${name}.gaps.md`);
    fs.writeFileSync(`${name}.said.md`, `${result?.text ?? ''}\n`);
    const row = { business: b, run, order: has('order.json'), gaps: has('gaps.md'), cost_usd: result?.costUsd ?? null, minutes: +(r.ms / 60000).toFixed(1), turns: result?.turns ?? null, end: r.timedOut ? 'timeout' : result.finishReason, models: result?.models ?? [], other_files: fs.readdirSync(cwd).filter((f) => !['engine', 'norm', 'brief.md', 'handbook.md', 'order.json', 'gaps.md'].includes(f)).length };
    fs.writeFileSync(`${name}.json`, `${JSON.stringify(row, null, 1)}\n`); console.log(JSON.stringify(row));
  } finally { sql(`drop database if exists ${db} with (force)`); fs.rmSync(base, { recursive: true, force: true }); }
}
