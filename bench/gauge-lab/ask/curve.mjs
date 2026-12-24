// E24, stage 1b: how many rules that a builder never guesses the client reaches with the first 20, 40 and 60 lines. Prints counts only.
//   node gauge-lab/ask/curve.mjs --key FILE --marks DIR --sifted DIR --chain FILE,FILE --briefs vet,... [--csv FILE]
// The pool `mixed` has the lines of `long` and `silent` in turns, so its numbers are taken back to those lists.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { blind } from './pools.mjs';
import { inTurns } from './lists.mjs';

const { values: v } = parseArgs({ options: Object.fromEntries(['key', 'marks', 'sifted', 'chain', 'briefs', 'csv'].map((k) => [k, { type: 'string' }])) });
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')); const key = read(v.key); const TAKE = [20, 40, 60]; const rows = [];
const chain = v.chain.split(',').flatMap((f) => fs.readFileSync(f, 'utf8').trim().split('\n').slice(1).map((l) => l.split(',')));
for (const b of v.briefs.split(',')) {
  const sheet = read(path.join(import.meta.dirname, b, 'sheet.json')).map((r) => r.id); const never = chain.filter((r) => r[0] === b && r[2] === '0').map((r) => sheet[r[1] - 1]); const marks = read(path.join(v.marks, `${b}.json`));
  for (const [g, run] of [['123', 1], ['456', 4]]) {
    const lines = (arm) => { const l = Object.keys(key[b]).find((x) => key[b][x].arm === arm && key[b][x].group === g); return Array.from({ length: key[b][l].lines }, (_, i) => marks[l]?.[i + 1]?.full || []); };
    for (const [name, pool] of [['long', lines('long')], ['mixed', inTurns([lines('long'), lines('silent')], 1000)]]) {
      const got = [...new Set(fs.readFileSync(path.join(v.sifted, `${b}__sift-${name}__${run}`, 'chosen.md'), 'utf8').split('\n').map((l) => /^\s*(?:[-*]\s*)?(\d+)\b/.exec(l)?.[1]).filter(Boolean).map(Number))].filter((n) => n >= 1 && n <= pool.length).slice(0, 60);
      const reach = (ns) => { const s = new Set(ns.flatMap((n) => pool[n - 1])); return never.filter((id) => s.has(id)).length; };
      const counts = never.map((id) => pool.filter((l) => l.includes(id)).length);
      rows.push([name, b, g, pool.length, got.length, never.length, ...TAKE.map((n) => reach(got.slice(0, n))), reach(pool.map((_, i) => i + 1)), ...TAKE.map((n) => blind(counts, pool.length, n))]);
    }
  }
}
const HEAD = ['pool', 'brief', 'group', 'lines', 'chosen', 'of', ...TAKE.map((n) => `first ${n}`), 'whole pool', ...TAKE.map((n) => `blind ${n}`)];
const show = (name, list) => console.log(`${name}: ${HEAD.slice(3).map((h, i) => `${h} ${+list.reduce((s, r) => s + r[i + 3], 0).toFixed(1)}`).join(' | ')}`);
for (const p of ['long', 'mixed']) { for (const b of v.briefs.split(',')) show(`${p} ${b}`, rows.filter((r) => r[0] === p && r[1] === b)); show(`${p} ALL`, rows.filter((r) => r[0] === p)); }
if (v.csv) fs.writeFileSync(v.csv, `${HEAD.join(',')}\n${rows.map((r) => r.map((x) => (typeof x === 'number' ? +x.toFixed(2) : x)).join(',')).join('\n')}\n`);
