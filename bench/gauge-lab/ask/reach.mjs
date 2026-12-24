// E24, stage 1: which rules that a builder never guesses the client reaches with the lines of each arm. Prints counts only.
//   node gauge-lab/ask/reach.mjs --key FILE --marks DIR --picks DIR --chain FILE,FILE --briefs vet,... [--csv FILE]
// --key says whose list each letter is, --marks has BRIEF.json with the marks of the six lists, --picks the choices of 20 (runs 1 and 4).
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { blind, numbers } from './pools.mjs';

const { values: v } = parseArgs({ options: Object.fromEntries(['key', 'marks', 'picks', 'chain', 'briefs', 'csv'].map((k) => [k, { type: 'string' }])) });
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')); const key = read(v.key);
const chain = v.chain.split(',').flatMap((f) => fs.readFileSync(f, 'utf8').trim().split('\n').slice(1).map((l) => l.split(',')));
const COLS = ['of', 'chosen20', 'chosen20 + long20', 'chosen20 + silent20', 'long20', 'silent20', 'long blind20', 'silent blind20', 'long pool', 'silent pool', 'both pools + chosen20']; const rows = [];
for (const b of v.briefs.split(',')) {
  const sheet = read(path.join(import.meta.dirname, b, 'sheet.json')).map((r) => r.id); const never = chain.filter((r) => r[0] === b && r[2] === '0').map((r) => sheet[r[1] - 1]); const marks = read(path.join(v.marks, `${b}.json`));
  for (const [g, run] of [['123', 1], ['456', 4]]) {
    const letter = (arm) => Object.keys(key[b]).find((l) => key[b][l].arm === arm && key[b][l].group === g); const full = (arm, n) => marks[letter(arm)]?.[n]?.full || []; const size = (arm) => key[b][letter(arm)].lines;
    const all = (arm) => Array.from({ length: size(arm) }, (_, i) => i + 1); const pick = (arm) => numbers(fs.readFileSync(path.join(v.picks, `${b}__pick-${arm}__${run}`, 'chosen.md'), 'utf8'), size(arm));
    const reach = (...parts) => { const s = new Set(parts.flatMap(([arm, ns]) => ns.flatMap((n) => full(arm, n)))); return never.filter((id) => s.has(id)).length; };
    const chance = (arm) => blind(never.map((id) => all(arm).filter((n) => full(arm, n).includes(id)).length), size(arm), 20);
    const C = ['chosen', all('chosen')]; const L = ['long', pick('long')]; const Z = ['silent', pick('silent')];
    if (L[1].length !== 20 || Z[1].length !== 20) console.log(`${b} ${g}: ${L[1].length} and ${Z[1].length} lines chosen`);
    rows.push([b, g, never.length, reach(C), reach(C, L), reach(C, Z), reach(L), reach(Z), chance('long'), chance('silent'), reach(['long', all('long')]), reach(['silent', all('silent')]), reach(C, ['long', all('long')], ['silent', all('silent')])]);
  }
}
const sum = (list) => COLS.map((_, i) => +list.reduce((s, r) => s + r[i + 2], 0).toFixed(1)); const show = (name, list) => console.log(`${name}: ${sum(list).map((n, i) => `${COLS[i]} ${n}`).join(' | ')}`);
for (const b of v.briefs.split(',')) show(b, rows.filter((r) => r[0] === b)); show('ALL', rows);
if (v.csv) fs.writeFileSync(v.csv, `brief,group,${COLS.join(',')}\n${rows.map((r) => r.map((x) => (typeof x === 'number' ? +x.toFixed(2) : x)).join(',')).join('\n')}\n`);
