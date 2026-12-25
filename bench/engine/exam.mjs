// Runs an engine with the order of a business and gives it the exam of that business. Prints counts only: never a rule, a test or a value.
//   node engine/exam.mjs --engine /path/to/engine --orders DIR --briefs vet,lockers [--pg URL] [--port 8161] [--times 1] [--csv FILE] [--private FILE]
// Where the business has a second exam (hazards.mjs: what nobody writes in a brief), it runs after the first one, on the same service.
// --private writes the ids and names of what failed, for somebody who is not blind.
import { spawn, execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { makeCtx, runSuite } from '../suites/lib.mjs';
import { met } from '../gauge-lab/ask/met.mjs';

const { values: v } = parseArgs({ options: { engine: { type: 'string' }, orders: { type: 'string' }, briefs: { type: 'string' }, pg: { type: 'string', default: 'postgres://postgres@127.0.0.1:55433/postgres' }, port: { type: 'string', default: '8161' }, times: { type: 'string', default: '1' }, csv: { type: 'string' }, private: { type: 'string' } } });
const ASK = path.join(path.dirname(fileURLToPath(import.meta.url)), '../gauge-lab/ask');
const sql = (q) => execFileSync('psql', [v.pg, '-qAtc', q], { stdio: ['ignore', 'pipe', 'pipe'] });
const keys = { adminKey: `exam-admin-${randomBytes(12).toString('hex')}`, webhookSecret: 'exam-hook-secret' };
const base = `http://127.0.0.1:${v.port}`; const rows = ['business,passed,tests,rules met,rules tested,plain passed,plain tests,hazards passed,hazard tests']; const hidden = {};
for (const b of v.briefs.split(',')) {
  const { tests } = await import(path.join(ASK, b, 'judge.mjs')); const ids = JSON.parse(fs.readFileSync(path.join(ASK, b, 'rules.json'), 'utf8')).map((r) => r.id);
  const db = `exam_${b}_${process.pid}`; sql(`create database ${db}`);
  const url = new URL(v.pg); url.pathname = `/${db}`;
  let said = ''; const app = spawn(v.engine, [], { env: { PATH: process.env.PATH, DATABASE_URL: String(url), PORT: v.port, ORDER_FILE: path.resolve(v.orders, `${b}.sheet.json`), ADMIN_KEY: keys.adminKey }, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const s of [app.stdout, app.stderr]) s.on('data', (d) => { said = (said + d).slice(-20000); });
  let gone = false; const ended = new Promise((r) => app.on('exit', (code) => { gone = true; r(code); }));
  let up = false; for (let i = 0; i < 100 && !up && !gone; i++) { up = await fetch(`${base}/health`).then((r) => r.ok, () => false); if (!up) await new Promise((r) => setTimeout(r, 100)); }
  const second = fs.existsSync(path.join(ASK, b, 'hazards.mjs')) ? (await import(path.join(ASK, b, 'hazards.mjs'))).tests : [];
  const failed = new Map(); const danger = new Map();
  if (up) for (let n = 0; n < Number(v.times); n++) for (const [suite, bad] of [[tests, failed], [second, danger]]) { const tag = randomBytes(3).toString('hex'); for (const r of await runSuite('exam', suite, (id, signal) => makeCtx({ base, ...keys, psp: null, prefix: `${tag}${id}`, signal }), { stopAtFirstFailure: false })) if (!r.pass) bad.set(r.id, r); }
  else for (const [suite, bad] of [[tests, failed], [second, danger]]) for (const t of suite) bad.set(t.id, { id: t.id, error: 'the engine did not start' });
  if (!gone) app.kill('SIGTERM'); const code = await ended; sql(`drop database ${db} with (force)`);
  const m = met(tests, failed, ids); const plain = tests.filter((t) => !t.rules.length); const p = plain.filter((t) => !failed.has(t.id)).length;
  hidden[b] = { started: up, code, failed: [...failed.values()], danger: [...danger.values()], said };
  console.log(`${b}: ${up ? 'started' : `DID NOT START, code ${code}`} | ${tests.length - failed.size}/${tests.length} tests | rules ${m.yes}/${m.of} | plain ${p}/${plain.length}${second.length ? ` | hazards ${second.length - danger.size}/${second.length}` : ''}`);
  rows.push([b, tests.length - failed.size, tests.length, m.yes, m.of, p, plain.length, second.length - danger.size, second.length].join(','));
}
if (v.csv) fs.writeFileSync(v.csv, `${rows.join('\n')}\n`); if (v.private) fs.writeFileSync(v.private, JSON.stringify(hidden, null, 1));
