// Runs gauges over real services that a coding agent already built, such as those of E18. No model and no cost.
//   node gauge-lab/replay.mjs --runs results/E18-booking/runs --gauge a=<contract.mjs> --gauge hand=arms/gauge/booking.mjs --out x.jsonl --pg-admin-url URL [--match line__]
// Several contracts of one brief go together with commas: a=<contract.mjs>,<contract.mjs>.
// A file whose name starts with "contract" or that lies in contracts/ is a contract; any other is a list of checks. One line per
// service and gauge, and a line that is already in --out is not run again. Each workspace is built from a copy. Port 8080, native.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { startPsp } from '../src/psp.mjs';
import { startApp, SECRETS } from '../src/runner.mjs';
import { loadStack } from '../src/workspace.mjs';
import { makeCtx, runSuite } from '../suites/lib.mjs';
import { loadAll, plan, checksOf, runChecks, connect } from './kit/check.mjs';

const { values: v } = parseArgs({ options: { runs: { type: 'string' }, gauge: { type: 'string', multiple: true }, out: { type: 'string' }, 'pg-admin-url': { type: 'string' }, match: { type: 'string', default: '' }, stack: { type: 'string', default: 'nextjs' } } });
const gauges = [];
for (const g of v.gauge) {
  const [name, file] = [g.slice(0, g.indexOf('=')), g.slice(g.indexOf('=') + 1)];
  if (!/(^|\/)contract|\/contracts\//.test(file)) { const { tests } = await import(pathToFileURL(path.resolve(file)).href); gauges.push({ name, run: (o) => runSuite('replay', tests, (id, signal) => makeCtx({ ...o, prefix: `${o.tag}${id}`, signal })) }); continue; }
  const { k, problems } = await loadAll(file.split(','));
  if (problems.length) throw new Error(`${name}: ${problems.join('; ')}`);
  const p = plan(k);
  gauges.push({ name, run: (o) => runChecks(checksOf(k, p, connect(k, o))) });
}
const done = new Set(fs.existsSync(v.out) ? fs.readFileSync(v.out, 'utf8').split('\n').filter(Boolean).map((l) => { const x = JSON.parse(l); return `${x.run} ${x.gauge}`; }) : []);
const stack = loadStack(v.stack);
const psp = await startPsp();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'replay-'));
const say = (x) => { fs.appendFileSync(v.out, `${JSON.stringify(x)}\n`); console.log(x.run, x.gauge, x.built ? `${x.checks - x.failed.length}/${x.checks}` : 'not built', `${Math.round(x.ms / 1000)} s`); };
try {
  for (const run of fs.readdirSync(v.runs).sort().filter((n) => n.includes(v.match) && fs.existsSync(path.join(v.runs, n, 'metrics.json')))) {
    const todo = gauges.filter((g) => !done.has(`${run} ${g.name}`));
    if (!todo.length) continue;
    const dir = path.join(tmp, run);
    fs.cpSync(path.join(v.runs, run, 'workspace'), path.join(dir, 'workspace'), { recursive: true });
    fs.rmSync(path.join(dir, 'workspace', '.bench-install'), { force: true });
    const app = await startApp(stack, path.join(dir, 'workspace'), { runtime: 'native', workDir: path.join(dir, 'app'), pgAdminUrl: v['pg-admin-url'], localPsp: psp });
    try {
      for (const g of todo) {
        const t = Date.now();
        if (!app.ok) { say({ run, gauge: g.name, built: false, checks: 0, failed: [], ms: 0 }); continue; }
        await app.psp.reset();
        const results = await g.run({ base: app.baseUrl, adminKey: SECRETS.ADMIN_KEY, webhookSecret: SECRETS.WEBHOOK_SECRET, psp: app.psp, tag: randomBytes(3).toString('hex') });
        say({ run, gauge: g.name, built: true, checks: results.length, failed: results.filter((r) => !r.pass).map((r) => ({ id: r.id, name: r.name, error: String(r.error).slice(0, 3000) })), ms: Date.now() - t });
      }
    } finally { if (app.ok) await app.stop(); fs.rmSync(dir, { recursive: true, force: true }); }
  }
} finally { await psp.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
process.exit(0);
