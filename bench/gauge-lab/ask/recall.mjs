// How many omitted rules each way of asking recovers, and how many of those a builder never guesses (E23). Prints counts only.
//   node gauge-lab/ask/recall.mjs --lists DIR --marks DIR --chain FILE --briefs vet,lockers,building [--old-lists DIR --old-marks DIR] [--csv FILE]
// --chain is the chain.csv of chain.mjs: it says how often each rule was met without help. A rule counts when both clients say `full`;
// "either" counts it when one of them does. --old-* are the marks of E06, to see if arm `ask` is marked the same as then.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const found = (marks, most) => new Set(Object.entries(marks || {}).filter(([n]) => Number(n) <= most).flatMap(([, x]) => x.full || []));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { lists: { type: 'string' }, marks: { type: 'string' }, chain: { type: 'string' }, briefs: { type: 'string' }, 'old-lists': { type: 'string' }, 'old-marks': { type: 'string' }, csv: { type: 'string' } } });
  const HERE = path.dirname(fileURLToPath(import.meta.url)); const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
  const chain = fs.readFileSync(v.chain, 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
  const rows = ['brief,arm,group,most,questions,never guessed both,never guessed either,never guessed of,guessed both,guessed either,guessed of']; const t = {}; let cells = 0; let same = 0; let oldCells = 0; let oldSame = 0;
  for (const b of v.briefs.split(',')) {
    const ids = read(path.join(HERE, b, 'sheet.json')).map((r) => r.id); const never = new Set(chain.filter((c) => c[0] === b && c[2] === '0').map((c) => ids[Number(c[1]) - 1]));
    const key = read(path.join(v.lists, `${b}-key.json`)); const two = [1, 2].map((n) => read(path.join(v.marks, `${b}-${n}.json`)));
    for (const [letter, k] of Object.entries(key)) for (const most of [20, 40, 60]) {
      const [p, q] = two.map((m) => found(m[letter], most)); const c = { nb: 0, ne: 0, gb: 0, ge: 0 };
      for (const id of ids) { const g = never.has(id) ? 'n' : 'g'; if (p.has(id) && q.has(id)) c[`${g}b`]++; if (p.has(id) || q.has(id)) c[`${g}e`]++; if (most === 60) { cells++; if (p.has(id) === q.has(id)) same++; } }
      rows.push([b, k.arm, k.group, most, Math.min(most, k.asked), c.nb, c.ne, never.size, c.gb, c.ge, ids.length - never.size].join(','));
      for (const name of [`${k.arm} ${most} ALL`, `${k.arm} ${most} ${b}`]) { const s = t[name] ??= { nb: 0, ne: 0, n: 0, gb: 0, ge: 0, g: 0, by: [] }; s.nb += c.nb; s.ne += c.ne; s.n += never.size; s.gb += c.gb; s.ge += c.ge; s.g += ids.length - never.size; s.by.push(c.nb); }
    }
    if (v['old-lists']) {
      const oldKey = read(path.join(v['old-lists'], `${b}-key.json`)); const old = [1, 2].map((n) => read(path.join(v['old-marks'], `${b}-${n}.json`)));
      for (const [letter, k] of Object.entries(key)) if (k.arm === 'ask') {
        const was = Object.entries(oldKey).find(([, o]) => o.arm === 'ask' && String(o.group) === String(k.group))[0];
        const now = two.map((m) => found(m[letter], 20)); const then = old.map((m) => found(m[was], 20));
        for (const id of ids) { oldCells++; if (now.every((s) => s.has(id)) === then.every((s) => s.has(id))) oldSame++; }
      }
    }
  }
  console.log(`the two clients agree on ${same} of ${cells}`); if (oldCells) console.log(`arm ask, now and in E06: the same in ${oldSame} of ${oldCells}`);
  for (const [k, s] of Object.entries(t).sort()) console.log(`${k}: never guessed ${s.nb}/${s.n} (either ${s.ne}) | guessed ${s.gb}/${s.g} (either ${s.ge}) | by group ${s.by.join(' ')}`);
  if (v.csv) fs.writeFileSync(v.csv, `${rows.join('\n')}\n`);
}
