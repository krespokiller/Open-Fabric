// The second measure of E06: which rules each service meets. Prints counts only, never a rule.
//   node gauge-lab/ask/met.mjs --results DIR,DIR --briefs vet,lockers,building [--csv FILE]
// A rule is met when every test that needs that rule and no other passes. A rule without a test of its own is left out.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export function met(tests, failed, ids) {
  let yes = 0; let of = 0;
  for (const id of ids) { const own = tests.filter((t) => t.rules.length === 1 && t.rules[0] === id); if (!own.length) continue; of++; if (own.every((t) => !failed.has(t.id))) yes++; }
  return { yes, of };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { results: { type: 'string' }, briefs: { type: 'string' }, csv: { type: 'string' } } });
  const HERE = path.dirname(fileURLToPath(import.meta.url)); const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
  const rows = ['brief,arm,run,omitted met,omitted tested,kept met,kept tested,plain passed,plain tests,passed,tests,dollars,minutes']; const sum = {};
  for (const b of v.briefs.split(',')) {
    const { tests } = await import(`./${b}/judge.mjs`); const gone = read(path.join(HERE, b, 'sheet.json')).map((r) => r.id); const kept = read(path.join(HERE, b, 'rules.json')).map((r) => r.id).filter((id) => !gone.includes(id));
    for (const dir of v.results.split(',')) {
      const runs = path.join(dir.replace('BRIEF', b), 'runs'); if (!fs.existsSync(runs)) continue;
      for (const run of fs.readdirSync(runs).sort()) {
        const file = path.join(runs, run, 'metrics.json'); if (!fs.existsSync(file)) continue;
        const m = read(file); if (m.params.task !== b) continue;
        // A service that does not start fails everything.
        const failed = new Set(m.hidden?.length ? m.hidden.filter((t) => !t.pass).map((t) => t.id) : tests.map((t) => t.id));
        const o = met(tests, failed, gone); const k = met(tests, failed, kept); const plain = tests.filter((t) => !t.rules.length); const p = plain.filter((t) => !failed.has(t.id)).length;
        rows.push([b, m.arm, m.run, o.yes, o.of, k.yes, k.of, p, plain.length, tests.length - failed.size, tests.length, m.costUsd ?? '', (m.wallMs / 60000).toFixed(1)].join(','));
        for (const key of [`${m.arm} ${b}`, `${m.arm} ALL`]) { const s = sum[key] ??= { n: 0, o: 0, of: 0, k: 0, kf: 0, p: 0, pf: 0, whole: 0 }; s.n++; s.o += o.yes; s.of += o.of; s.k += k.yes; s.kf += k.of; s.p += p; s.pf += plain.length; if (!failed.size) s.whole++; }
      }
    }
  }
  const pc = (a, b) => `${a}/${b} ${b ? Math.round(100 * a / b) : '-'}%`;
  for (const [key, s] of Object.entries(sum).sort()) console.log(`${key}: ${s.n} services | omitted ${pc(s.o, s.of)} | kept ${pc(s.k, s.kf)} | plain ${pc(s.p, s.pf)} | whole exam ${s.whole}`);
  if (v.csv) fs.writeFileSync(v.csv, `${rows.join('\n')}\n`);
}
