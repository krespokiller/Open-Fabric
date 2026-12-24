// E25: what a client who has used the service asks to change, and the service itself. Prints counts only, never a rule.
//   node gauge-lab/ask/late.mjs make  --results DIR --client DIR --briefs canteen,... --out DIR
//   node gauge-lab/ask/late.mjs score --results DIR --late DIR --told DIR,DIR --briefs ... [--csv FILE]
// DIR of --results, --late and --told may contain the word BRIEF. Runs 1 to 4 start from the services of `workshop-chosen` of E23, with
// the answers that they had, and runs 5 to 8 from the ones of `workshop`, that nobody asked anything.
// The client asks for the rules that the service breaks, those that never were in the brief and those that were, and for the ones that
// no test can tell, in the same words as in `workshop-told`.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { met } from './met.mjs';

const { values: v, positionals: [step] } = parseArgs({ allowPositionals: true, options: Object.fromEntries(['results', 'client', 'briefs', 'out', 'late', 'told', 'csv'].map((k) => [k, { type: 'string' }])) });
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')); const HERE = import.meta.dirname; const dirOf = (d, b) => path.join(d.replace('BRIEF', b), 'runs');
const START = (run) => (run <= 4 ? ['workshop-chosen', run] : ['workshop', run - 4]);
const failedOf = (tests, m) => new Set(m.hidden?.length ? m.hidden.filter((t) => !t.pass).map((t) => t.id) : tests.map((t) => t.id));
const rows = ['brief,arm,start,run,omitted met before,omitted met,omitted tested,kept met,kept tested,plain passed,plain tests,tests passed before,of those lost,tests failed,dollars before,dollars,minutes']; const sum = {};

for (const b of v.briefs.split(',')) {
  const { tests } = await import(`./${b}/judge.mjs`); const rules = read(path.join(HERE, b, 'rules.json')); const gone = read(path.join(HERE, b, 'sheet.json')).map((r) => r.id); const plain = tests.filter((t) => !t.rules.length);
  if (step === 'make') {
    const asked = [];
    for (let run = 1; run <= 8; run++) {
      const [arm, n] = START(run); const from = path.join(dirOf(v.results, b), `nextjs__${arm}__${n}`); const failed = failedOf(tests, read(path.join(from, 'metrics.json')));
      const wrong = rules.filter((r) => { const x = met(tests, failed, [r.id]); return x.of ? !x.yes : gone.includes(r.id); }); asked.push(wrong.length);
      const now = wrong.map((r, i) => `${i + 1}. ${r.question}\nAnswer: ${r.answer}`).join('\n\n');
      const before = run <= 4 ? `## Before the service was built\n\nThe client answered these questions, and the service was built with the answers.\n\n${fs.readFileSync(path.join(v.client, `chosen-${b}-${n}.md`), 'utf8').trim()}\n\n` : '';
      fs.mkdirSync(v.out, { recursive: true }); fs.writeFileSync(path.join(v.out, `late-${b}-${run}.md`), `${before}## Now, after using the service\n\nThe service does not do this, or does something else. Change it.\n\n${now}\n`);
      const to = path.join(v.out, `start-${b}-${run}`); fs.cpSync(path.join(from, 'workspace'), to, { recursive: true, filter: (f) => path.basename(f) !== '.bench-install' });
    }
    for (let run = 1; run <= 4; run++) fs.copyFileSync(path.join(v.client, `told-${b}-1.md`), path.join(v.out, `told-${b}-${run}.md`));
    console.log(b, 'rules asked for in each run:', asked.join(' '));
  } else {
    const add = (name, r) => { for (const k of [`${name} ALL`, `${name} ${b}`]) { const s = sum[k] ??= Array(12).fill(0); r.forEach((x, i) => { s[i] += x; }); } };
    const one = (dir, arm, start, run, before) => {
      const m = read(path.join(dir, 'metrics.json')); const failed = failedOf(tests, m); const o = met(tests, failed, gone); const k = met(tests, failed, rules.map((r) => r.id).filter((id) => !gone.includes(id)));
      const p = plain.filter((t) => !failed.has(t.id)).length; const was = before && failedOf(tests, before); const good = was ? tests.filter((t) => !was.has(t.id)) : []; const lost = good.filter((t) => failed.has(t.id)).length; const o0 = was ? met(tests, was, gone).yes : 0;
      rows.push([b, arm, start, run, o0, o.yes, o.of, k.yes, k.of, p, plain.length, good.length, lost, failed.size, before?.costUsd ?? '', m.costUsd, (m.wallMs / 60000).toFixed(1)].join(','));
      add(start ? `late, from ${start}` : arm, [1, o0, o.yes, o.of, k.yes, k.of, p, plain.length, good.length, lost, failed.size ? 0 : 1, (before?.costUsd ?? 0) + m.costUsd]);
    };
    for (let run = 1; run <= 8; run++) { const d = path.join(dirOf(v.late, b), `nextjs__workshop-late__${run}`); if (!fs.existsSync(path.join(d, 'metrics.json'))) continue; const [arm, n] = START(run); one(d, 'workshop-late', arm, run, read(path.join(dirOf(v.results, b), `nextjs__${arm}__${n}`, 'metrics.json'))); }
    for (const t of v.told.split(',')) { const d = dirOf(t, b); if (fs.existsSync(d)) for (const run of fs.readdirSync(d).filter((x) => x.includes('workshop-told')).sort()) if (fs.existsSync(path.join(d, run, 'metrics.json'))) one(path.join(d, run), 'workshop-told', '', run.split('__')[2], null); }
  }
}
for (const [k, s] of Object.entries(sum).sort()) console.log(`${k}: ${s[0]} services | omitted ${s[1] ? `${s[1]} -> ` : ''}${s[2]}/${s[3]} | kept ${s[4]}/${s[5]} | plain ${s[6]}/${s[7]} | lost ${s[9]} of ${s[8]} tests that passed | whole exam ${s[10]} | $${(s[11] / s[0]).toFixed(3)} per service in all`);
if (v.csv) fs.writeFileSync(v.csv, `${rows.join('\n')}\n`);
