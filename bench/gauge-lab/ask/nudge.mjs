// E27: one small change on a service that meets every rule, also the ones that never were in its brief. Does the agent take one out?
//   node gauge-lab/ask/nudge.mjs make  --from DIR --told DIR --briefs canteen,... --out DIR
//   node gauge-lab/ask/nudge.mjs check --runs DIR,DIR --briefs ... --pg-admin-url URL
//   node gauge-lab/ask/nudge.mjs score --old DIR --list DIR --briefs ... [--csv FILE]
// DIR may contain the word BRIEF. `make` takes, by lot, 4 of the services of E25 that pass their whole exam, and gives each of them the
// 6 changes of changes.mjs: run = 6 (service - 1) + change. It writes two folders for --contracts: `old`, where the client only says the
// change, and `list`, where the text also has everything that the client had said before. `check` runs the test of each change on what the
// agent left, and `score` counts. Prints counts only, never a rule or a change.
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')); const HERE = import.meta.dirname; const dirOf = (d, b) => path.join(d.replaceAll('BRIEF', b), 'runs');
const SERVICES = 4; const CHANGES = 6; const ARMS = [['old', 'workshop-late'], ['none', 'workshop-nobrief-late'], ['list', 'workshop-late']];
// The mark of the runner says that the dependencies are installed. A copy has the mark and not the dependencies, and then nothing builds.
export const noStamp = (f) => path.basename(f) !== '.bench-install';
export const which = (run) => ({ service: Math.ceil(run / CHANGES), change: (run - 1) % CHANGES });
export const words = (text, before) => `${before ? `## What the client said before\n\nThe service already does this, and it has to keep doing it.\n\n${before.trim()}\n\n` : ''}## Now, after using the service\n\n${text.trim()}\n`;
export const draw = (names, key, n) => { const h = (x) => createHash('sha256').update(`${key}|${x}`).digest('hex'); return [...names].sort((a, b) => (h(a) < h(b) ? -1 : 1)).slice(0, n); };
// Two arms on the same service and the same change: how many times only one of them loses something, and how probable that is by chance.
export function compare(a, b) {
  let onlyA = 0; let onlyB = 0; for (const k of Object.keys(a)) if (k in b) { if (a[k] && !b[k]) onlyA++; if (!a[k] && b[k]) onlyB++; }
  const n = onlyA + onlyB; let c = 1; let tail = 0; for (let i = 0; i <= Math.min(onlyA, onlyB); i++) { tail += c; c = (c * (n - i)) / (i + 1); }
  return { onlyA, onlyB, p: Math.min(1, (2 * tail) / 2 ** n) };
}

async function main() {
  const { values: v, positionals: [step] } = parseArgs({ allowPositionals: true, options: Object.fromEntries(['from', 'told', 'briefs', 'out', 'runs', 'old', 'list', 'csv', 'pg-admin-url'].map((k) => [k, { type: 'string' }])) });
  const briefs = v.briefs.split(',');
  if (step === 'make') for (const b of briefs) {
    const { changes } = await import(`./${b}/changes.mjs`); if (changes.length !== CHANGES) throw new Error(`${b}: ${changes.length} changes`);
    const from = dirOf(v.from, b); const whole = fs.readdirSync(from).filter((d) => { const m = read(path.join(from, d, 'metrics.json')); return m.hidden.length && m.hidden.every((t) => t.pass); });
    const taken = draw(whole, `E27|${b}`, SERVICES); if (taken.length < SERVICES) throw new Error(`${b}: only ${taken.length} services pass`);
    const before = fs.readFileSync(path.join(v.told, `told-${b}-1.md`), 'utf8');
    for (let run = 1; run <= SERVICES * CHANGES; run++) for (const k of ['old', 'list']) {
      const { service, change } = which(run); const dir = path.join(v.out, k); fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `late-${b}-${run}.md`), words(changes[change].text, k === 'list' ? before : null));
      fs.cpSync(path.join(from, taken[service - 1], 'workspace'), path.join(dir, `start-${b}-${run}`), { recursive: true, filter: noStamp });
    }
    console.log(b, `${whole.length} services pass; taken: runs ${taken.map((d) => d.split('__')[2]).join(' ')}`);
  }
  if (step === 'check') {
    const [{ makeCtx, runSuite }, { SECRETS, startApp }, { loadStack }, { startPsp }] = await Promise.all(['suites/lib.mjs', 'src/runner.mjs', 'src/workspace.mjs', 'src/psp.mjs'].map((f) => import(path.join(HERE, '..', '..', f))));
    const stack = loadStack('nextjs'); const localPsp = await startPsp(); let yes = 0; let of = 0; let dead = 0;
    for (const b of briefs) {
      const { changes, tests } = await import(`./${b}/changes.mjs`);
      for (const d of v.runs.split(',')) for (const r of fs.readdirSync(dirOf(d, b))) {
        const dir = path.join(dirOf(d, b), r); if (!fs.existsSync(path.join(dir, 'metrics.json')) || fs.existsSync(path.join(dir, 'change.json'))) continue;
        const base = fs.mkdtempSync(path.join(os.tmpdir(), 'nudge-')); fs.cpSync(path.join(dir, 'workspace'), path.join(base, 'w'), { recursive: true, filter: noStamp });
        const mine = tests.filter((t) => t.id === changes[which(Number(r.split('__')[2])).change].id); const app = await startApp(stack, path.join(base, 'w'), { runtime: 'native', workDir: path.join(base, 'app'), pgAdminUrl: v['pg-admin-url'], localPsp }); let pass = false; let error = 'it does not build or start';
        if (app.ok) { try { const [x] = await runSuite(b, mine, (id, signal) => makeCtx({ base: app.baseUrl, adminKey: SECRETS.ADMIN_KEY, webhookSecret: SECRETS.WEBHOOK_SECRET, psp: app.psp, prefix: `N${randomBytes(3).toString('hex').toUpperCase()}`, signal })); pass = x.pass; error = x.error; } finally { await app.stop(); } }
        fs.writeFileSync(path.join(dir, 'change.json'), JSON.stringify({ pass, error })); fs.rmSync(base, { recursive: true, force: true }); of++; if (pass) yes++; if (!app.ok) dead++;
      }
      console.log(`${b}: ${yes} of ${of} changes done so far, ${dead} services do not build or start`);
    }
    process.exit(0);
  }
  if (step === 'score') {
    const rows = ['brief,service,change,arm,built,tests lost,tests,change done,dollars,minutes']; const lossy = Object.fromEntries(ARMS.map(([a]) => [a, {}]));
    for (const [arm, name] of ARMS) for (const b of briefs) for (let run = 1; run <= SERVICES * CHANGES; run++) {
      const dir = path.join(dirOf(arm === 'list' ? v.list : v.old, b), `nextjs__${name}__${run}`); if (!fs.existsSync(path.join(dir, 'metrics.json'))) continue;
      const m = read(path.join(dir, 'metrics.json')); const lost = m.hidden.filter((t) => !t.pass).length; const c = path.join(dir, 'change.json'); const { service, change } = which(run);
      lossy[arm][`${b} ${run}`] = lost > 0; rows.push([b, service, change + 1, arm, m.builtFinal, lost, m.hidden.length, fs.existsSync(c) ? read(c).pass : '', m.costUsd, (m.wallMs / 60000).toFixed(1)].join(','));
    }
    const all = rows.slice(1).map((r) => r.split(','));
    for (const [arm] of ARMS) for (const b of [...briefs, 'ALL']) { const l = all.filter((r) => r[3] === arm && (b === 'ALL' || r[0] === b)); if (!l.length) continue; const s = (i) => l.reduce((x, r) => x + Number(r[i]), 0);
      console.log(`${arm} ${b}: ${l.filter((r) => Number(r[5]) > 0).length} of ${l.length} sessions lose something | ${s(5)} of ${s(6)} tests | change done ${l.filter((r) => r[7] === 'true').length} of ${l.filter((r) => r[7] !== '').length} | $${(s(8) / l.length).toFixed(3)} | ${(s(9) / l.length).toFixed(1)} min`); }
    for (const [a, b] of [['old', 'list'], ['old', 'none'], ['none', 'list']]) { const x = compare(lossy[a], lossy[b]); console.log(`${a} against ${b}: only ${a} loses ${x.onlyA}, only ${b} ${x.onlyB}, p ${x.p.toFixed(3)}`); }
    // A change that breaks the same thing whatever the arm says more of the change than of the agent.
    for (const b of briefs) for (let c = 1; c <= CHANGES; c++) { const l = all.filter((r) => r[0] === b && Number(r[2]) === c); const n = l.filter((r) => Number(r[5]) > 0).length; if (l.length && n >= l.length / 2) console.log(`${b} change ${c}: ${n} of ${l.length} sessions lose something, in all the arms together`); }
    if (v.csv) fs.writeFileSync(v.csv, `${rows.join('\n')}\n`);
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
