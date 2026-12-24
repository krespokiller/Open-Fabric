// Where each omitted rule of E06 was won or lost: guessed without help, asked, built. Prints counts only, never a rule.
//   node gauge-lab/ask/chain.mjs --lists DIR --marks DIR --results DIR --briefs vet,lockers,building [--arm workshop-chosen --asked chosen] [--csv FILE]
// --arm is the arm that has answers, and --asked the name of its lists in the key. With one client BRIEF-2.json may be missing.
// DIR of --results may contain the word BRIEF. Runs 1 and 2 of that arm have the answers of group 123, and 3 and 4 those of 456.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { met } from './met.mjs';

const { values: v } = parseArgs({ options: { lists: { type: 'string' }, marks: { type: 'string' }, results: { type: 'string' }, briefs: { type: 'string' }, arm: { type: 'string', default: 'workshop-answers' }, asked: { type: 'string', default: 'ask' }, csv: { type: 'string' } } });
const HERE = path.dirname(fileURLToPath(import.meta.url)); const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const cells = []; const rules = [];
for (const b of v.briefs.split(',')) {
  const { tests } = await import(`./${b}/judge.mjs`); const gone = read(path.join(HERE, b, 'sheet.json')).map((r) => r.id);
  const key = read(path.join(v.lists, `${b}-key.json`)); const marks = [1, 2].map((n) => path.join(v.marks, `${b}-${n}.json`)).filter((f) => fs.existsSync(f)).map(read);
  const asked = {};
  for (const [letter, k] of Object.entries(key)) if (k.arm === v.asked) asked[String(k.group)] = marks.map((m) => new Set(Object.values(m[letter] || {}).flatMap((x) => x.full || [])));
  const dir = path.join(v.results.replace('BRIEF', b), 'runs'); const runs = { workshop: [], [v.arm]: [] };
  for (const run of fs.readdirSync(dir).sort()) {
    const m = read(path.join(dir, run, 'metrics.json')); if (!runs[m.arm]) continue;
    runs[m.arm].push({ run: m.run, failed: new Set(m.hidden?.length ? m.hidden.filter((t) => !t.pass).map((t) => t.id) : tests.map((t) => t.id)) });
  }
  const has = (r, id) => met(tests, r.failed, [id]).yes === 1;
  gone.forEach((id, i) => {
    if (!met(tests, new Set(), [id]).of) return; // no test of its own: nobody can say if it was met
    const alone = runs.workshop.filter((r) => has(r, id)).length; let any = 0;
    for (const r of runs[v.arm]) {
      const [one, two = one] = asked[r.run <= 2 ? '123' : '456'].map((s) => s.has(id)); const q = one && two ? 'asked' : one || two ? 'clients differ' : 'not asked';
      if (q !== 'not asked') any = 1; cells.push({ b, q, alone, ok: has(r, id) });
    }
    rules.push([b, i + 1, alone, any, runs[v.arm].filter((r) => has(r, id)).length]);
  });
}
const guess = (n) => (n === 4 ? 'always met without help' : n === 0 ? 'never met without help' : 'sometimes met without help');
const show = (list, by) => { const t = {}; for (const c of list) { const s = t[by(c)] ??= [0, 0]; s[1]++; if (c.ok) s[0]++; } for (const [k, [a, n]] of Object.entries(t).sort()) console.log(`  ${k}: met ${a}/${n}`); };
console.log(`${v.arm}, one cell per service and omitted rule`); show(cells, (c) => c.q); show(cells, (c) => `${c.q}, ${guess(c.alone)}`);
const kinds = {}; for (const [, , alone, any] of rules) { const k = `${guess(alone)}, ${any ? 'asked by a group' : 'asked by nobody'}`; kinds[k] = (kinds[k] || 0) + 1; }
console.log('rules', rules.length, kinds);
if (v.csv) fs.writeFileSync(v.csv, `brief,rule,workshop met of 4,asked by a group,${v.arm} met of 4\n${rules.map((r) => r.join(',')).join('\n')}\n`);
