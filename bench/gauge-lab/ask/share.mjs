// E24, stage 2: the share of all the omitted rules that each list reaches, whether a builder would guess them or not. Prints counts only.
//   node gauge-lab/ask/share.mjs --key FILE --marks DIR --briefs driving,... [--csv FILE]
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const { values: v } = parseArgs({ options: Object.fromEntries(['key', 'marks', 'briefs', 'csv'].map((k) => [k, { type: 'string' }])) });
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')); const key = read(v.key); const TAKE = [20, 40, 60]; const rows = [];
for (const b of v.briefs.split(',')) {
  const sheet = new Set(read(path.join(import.meta.dirname, b, 'sheet.json')).map((r) => r.id)); const marks = read(path.join(v.marks, `${b}.json`));
  for (const [letter, k] of Object.entries(key[b])) {
    const reach = (n) => new Set(Object.entries(marks[letter] || {}).filter(([q]) => Number(q) <= n).flatMap(([, x]) => x.full || []).filter((id) => sheet.has(id))).size;
    rows.push([k.arm, b, k.group, k.lines, sheet.size, ...TAKE.map((n) => (n < k.lines + 20 ? reach(n) : ''))]);
  }
}
rows.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
const show = (name, l) => { const s = (i) => l.reduce((x, r) => x + r[i], 0); console.log(`${name}: ${TAKE.map((n, i) => (l[0][5 + i] === '' ? null : `first ${n} ${s(5 + i)}/${s(4)} ${Math.round(100 * s(5 + i) / s(4))}%`)).filter(Boolean).join(' | ')}`); };
for (const arm of new Set(rows.map((r) => r[0]))) { const l = rows.filter((r) => r[0] === arm); for (const b of v.briefs.split(',')) show(`${arm} ${b}`, l.filter((r) => r[1] === b)); show(`${arm} ALL`, l); }
if (v.csv) fs.writeFileSync(v.csv, `arm,brief,group,lines,omitted rules,${TAKE.map((n) => `first ${n}`).join(',')}\n${rows.map((r) => r.join(',')).join('\n')}\n`);
