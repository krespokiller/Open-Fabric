// Counts the marks of the clients of E06. Prints counts only: no rule and no question.
//   node gauge-lab/ask/count.mjs --lists DIR --marks DIR --briefs vet,lockers,building [--csv FILE]
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const { values: v } = parseArgs({ options: { lists: { type: 'string' }, marks: { type: 'string' }, briefs: { type: 'string' }, rules: { type: 'string', default: '12' }, csv: { type: 'string' } } });
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')); const rows = ['brief,arm,group,client,asked,rules,full,near only,questions with a rule'];
const total = {};
for (const b of v.briefs.split(',')) {
  const key = read(path.join(v.lists, `${b}-key.json`)); const both = [1, 2].map((n) => read(path.join(v.marks, `${b}-${n}.json`)));
  let same = 0; let cells = 0; const seen = both.map(() => ({}));
  for (const [letter, k] of Object.entries(key)) {
    both.forEach((m, n) => {
      const marks = Object.values(m[letter] || {}); const full = new Set(marks.flatMap((x) => x.full || [])); const near = new Set(marks.flatMap((x) => x.near || []).filter((r) => !full.has(r)));
      seen[n][letter] = full; rows.push([b, k.arm, k.group, n + 1, k.asked, v.rules, full.size, near.size, marks.filter((x) => x.full?.length).length].join(','));
      (total[`${k.arm} client ${n + 1}`] ??= { full: 0, of: 0, by: {} }).full += full.size; total[`${k.arm} client ${n + 1}`].of += Number(v.rules); (total[`${k.arm} client ${n + 1}`].by[b] ??= []).push(full.size);
    });
    const ids = new Set([...seen[0][letter], ...seen[1][letter]]); cells += Number(v.rules); same += Number(v.rules) - [...ids].filter((r) => seen[0][letter].has(r) !== seen[1][letter].has(r)).length;
  }
  console.log(`${b}: the two clients agree on ${same} of ${cells}`);
}
for (const [k, t] of Object.entries(total)) console.log(k, `${t.full}/${t.of}`, `${(100 * t.full / t.of).toFixed(0)}%`, JSON.stringify(t.by));
if (v.csv) fs.writeFileSync(v.csv, `${rows.join('\n')}\n`);
