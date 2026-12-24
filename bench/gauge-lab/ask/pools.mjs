// The questions among which an agent chooses 20 (E23, stage 1b), and the score of what it chose. Prints counts only.
//   node gauge-lab/ask/pools.mjs make --lists DIR --briefs vet,lockers,building --out DIR
//   node gauge-lab/ask/pools.mjs score --pools DIR --chosen DIR --marks DIR --chain FILE --briefs ... [--csv FILE]
// A pool is the whole list of a group of authors (`ask`, `code`), or both lists in turns (`both`). The choice is by number and without
// rewriting, so the marks that the clients already gave hold for it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { inTurns, lines } from './lists.mjs';

export const POOLS = { ask: ['ask'], code: ['code'], both: ['ask', 'code'] }; const GROUPS = ['123', '456']; const MOST = 20;
// Numbers in the order written, once each, only those of the pool, 20 at most.
export const numbers = (text, size) => [...new Set(text.split('\n').map((l) => /^\s*(?:[-*]\s*)?(\d+)\b/.exec(l)?.[1]).filter(Boolean).map(Number))].filter((n) => n >= 1 && n <= size).slice(0, MOST);
// The mean number of rules that a blind choice of `take` questions out of `size` brings out.
export const blind = (counts, size, take) => counts.reduce((s, k) => { let miss = 1; for (let i = 0; i < take; i++) miss *= Math.max(0, size - k - i) / (size - i); return s + 1 - miss; }, 0);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v, positionals: [what] } = parseArgs({ allowPositionals: true, options: { lists: { type: 'string' }, briefs: { type: 'string' }, out: { type: 'string' }, pools: { type: 'string' }, chosen: { type: 'string' }, marks: { type: 'string' }, chain: { type: 'string' }, csv: { type: 'string' } } });
  const HERE = path.dirname(fileURLToPath(import.meta.url)); const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
  if (what === 'make') {
    fs.mkdirSync(v.out, { recursive: true });
    for (const b of v.briefs.split(',')) {
      const key = read(path.join(v.lists, `${b}-key.json`));
      for (const g of GROUPS) for (const [pool, arms] of Object.entries(POOLS)) {
        const each = arms.map((arm) => { const letter = Object.entries(key).find(([, k]) => k.arm === arm && k.group === g)[0]; return lines(fs.readFileSync(path.join(v.lists, `${b}-${letter}.md`), 'utf8')).map((q, i) => ({ q, from: `${letter}${i + 1}` })); });
        const all = inTurns(each, 1000);
        fs.writeFileSync(path.join(v.out, `${b}-${pool}-${g}.md`), `${all.map((x, i) => `${i + 1}. ${x.q}`).join('\n')}\n`);
        fs.writeFileSync(path.join(v.out, `${b}-${pool}-${g}.json`), JSON.stringify(all.map((x) => x.from)));
      }
    }
  } else {
    const chain = fs.readFileSync(v.chain, 'utf8').trim().split('\n').slice(1).map((l) => l.split(',')); const t = {}; const rows = ['brief,pool,group,run,pool size,chosen,never guessed,never guessed in the pool,never guessed of,first 20,blind choice']; 
    for (const b of v.briefs.split(',')) {
      const ids = read(path.join(HERE, b, 'sheet.json')).map((r) => r.id); const never = chain.filter((c) => c[0] === b && c[2] === '0').map((c) => ids[Number(c[1]) - 1]);
      const two = [1, 2].map((n) => read(path.join(v.marks, `${b}-${n}.json`)));
      const says = (from, id) => two.every((m) => m[from[0]]?.[from.slice(1)]?.full?.includes(id));
      for (const pool of Object.keys(POOLS)) for (let run = 1; run <= 6; run++) {
        const g = GROUPS[run <= 3 ? 0 : 1]; const file = path.join(v.chosen, `${b}__pick-${pool}__${run}`, 'chosen.md'); if (!fs.existsSync(file)) { console.log(`missing ${b} ${pool} ${run}`); continue; }
        const from = read(path.join(v.pools, `${b}-${pool}-${g}.json`)); const pick = numbers(fs.readFileSync(file, 'utf8'), from.length);
        const got = (list) => never.filter((id) => list.some((f) => says(f, id))).length;
        const r = { got: got(pick.map((n) => from[n - 1])), max: got(from), of: never.length, first: got(from.slice(0, MOST)), blind: blind(never.map((id) => from.filter((f) => says(f, id)).length), from.length, MOST) };
        rows.push([b, pool, g, run, from.length, pick.length, r.got, r.max, r.of, r.first, r.blind.toFixed(2)].join(','));
        for (const name of [`${pool} ALL`, `${pool} ${b}`]) { const s = t[name] ??= { got: 0, max: 0, of: 0, first: 0, blind: 0, each: [] }; for (const k of ['got', 'max', 'of', 'first', 'blind']) s[k] += r[k]; s.each.push(r.got); }
      }
    }
    // Three choices per group: divided by 3 the counts are out of 46, as in stage 1.
    for (const [k, s] of Object.entries(t)) console.log(`${k}: chosen ${(s.got / 3).toFixed(1)} of ${(s.of / 3).toFixed(0)} | first 20 ${(s.first / 3).toFixed(1)} | blind choice ${(s.blind / 3).toFixed(1)} | whole pool ${(s.max / 3).toFixed(1)} | each ${s.each.join(' ')}`);
    if (v.csv) fs.writeFileSync(v.csv, `${rows.join('\n')}\n`);
  }
}
