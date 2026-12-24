// Where the never guessed rules of stage 2 of E23 were lost: nobody wrote the question, or it was written and not chosen. Prints counts only.
//   node gauge-lab/ask/ceiling.mjs --lists DIR --marks DIR --pool-marks DIR --chosen DIR --chain FILE --briefs canteen,... [--csv FILE]
// --marks are the marks of the client that answered the lists (BRIEF-1.json); --pool-marks those of an agent that marked the whole pools
// (BRIEF.json, {"1": {...}, "2": {...}} for the groups 123 and 456). The control is that both agree on the questions that both marked.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { numbers } from './pools.mjs';

const { values: v } = parseArgs({ options: Object.fromEntries(['lists', 'marks', 'pool-marks', 'chosen', 'chain', 'briefs', 'csv'].map((k) => [k, { type: 'string' }])) });
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')); const HERE = import.meta.dirname; const GROUPS = { 1: '123', 2: '456' };
const chain = fs.readFileSync(v.chain, 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
const rows = []; const agree = { same: 0, 'only the client': 0, 'only the marker': 0 };
for (const b of v.briefs.split(',')) {
  const sheet = read(path.join(HERE, b, 'sheet.json')).map((r) => r.id); const key = read(path.join(v.lists, `${b}-key.json`)); const given = read(path.join(v.marks, `${b}-1.json`)); const pool = read(path.join(v['pool-marks'], `${b}.json`));
  const never = chain.filter((r) => r[0] === b && r[2] === '0').map((r) => sheet[r[1] - 1]);
  for (const [n, g] of Object.entries(GROUPS)) {
    const at = (list) => new Set(list.flatMap((q) => pool[n]?.[q]?.full || [])); const of = (arm) => new Set(Object.values(given[Object.keys(key).find((l) => key[l].arm === arm && key[l].group === g)] || {}).flatMap((x) => x.full || []));
    const picked = numbers(fs.readFileSync(path.join(v.chosen, `${b}__pick-ask__${n === '1' ? 1 : 4}.md`), 'utf8'), 1000);
    const first = Array.from({ length: 20 }, (_, i) => i + 1); const all = new Set(Object.values(pool[n] || {}).flatMap((x) => x.full || []));
    for (const [client, marker] of [[of('ask'), at(first)], [of('chosen'), at(picked)]]) for (const id of sheet) agree[client.has(id) === marker.has(id) ? 'same' : client.has(id) ? 'only the client' : 'only the marker']++;
    const count = (s) => never.filter((id) => s.has(id)).length;
    rows.push([b, g, never.length, count(of('ask')), count(of('chosen')), count(at(first)), count(at(picked)), count(all)]);
  }
}
const head = 'brief,group,never guessed,first 20 (client),chosen (client),first 20 (marker),chosen (marker),whole pool (marker)'; console.log(head); for (const r of rows) console.log(r.join(','));
console.log(['total', '', ...rows[0].slice(2).map((_, i) => rows.reduce((s, r) => s + r[i + 2], 0))].join(',')); console.log('client against marker, by list and rule', agree);
if (v.csv) fs.writeFileSync(v.csv, `${head}\n${rows.map((r) => r.join(',')).join('\n')}\n`);
