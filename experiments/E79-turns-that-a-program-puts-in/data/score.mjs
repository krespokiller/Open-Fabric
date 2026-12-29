// What each server wins and loses with the turns. Counts and ids of tests only. node score.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'raw'), TUNING = new Set(['catering', 'schoolbus', 'coworking', 'pharmacy'].map((b) => `e77w-${b}-asked`));
const read = (f) => {
  const text = fs.readFileSync(path.join(dir, f), 'utf8'), out = { fails: new Set(), pass: 0, of: 0, seconds: Number(text.match(/seconds (\d+)/)?.[1] ?? 0) };
  for (const m of text.matchAll(/^(\S+): (\d+) of (\d+)(?:, fails (.*))?$/gm)) { out.pass += Number(m[2]); out.of += Number(m[3]); for (const id of (m[4] ?? '').split(' ').filter(Boolean)) out.fails.add(id); }
  return out;
};
const names = fs.readdirSync(dir).filter((f) => f.endsWith('-as-it-is.exam.txt')).map((f) => f.slice(0, -'-as-it-is.exam.txt'.length)).filter((n) => fs.existsSync(path.join(dir, `${n}-turns.exam.txt`)));
const sums = { apart: [], tuning: [] };
for (const n of names) {
  const a = read(`${n}-as-it-is.exam.txt`), b = read(`${n}-turns.exam.txt`), won = [...a.fails].filter((x) => !b.fails.has(x)), lost = [...b.fails].filter((x) => !a.fails.has(x));
  const r = { n, a: 100 * a.pass / a.of, b: 100 * b.pass / b.of, won, lost, sa: a.seconds, sb: b.seconds }; sums[TUNING.has(n) ? 'tuning' : 'apart'].push(r);
  console.log(`${n}: ${r.a.toFixed(1)} -> ${r.b.toFixed(1)} | won ${won.length} ${won.join(' ')} | lost ${lost.length} ${lost.join(' ')} | ${a.seconds} s, ${b.seconds} s`);
}
const mean = (l, k) => l.reduce((x, r) => x + r[k], 0) / l.length;
for (const [k, l] of Object.entries(sums)) if (l.length) console.log(`${k} (${l.length}): ${mean(l, 'a').toFixed(1)} -> ${mean(l, 'b').toFixed(1)} | won ${l.reduce((x, r) => x + r.won.length, 0)}, lost ${l.reduce((x, r) => x + r.lost.length, 0)} | servers that win ${l.filter((r) => r.won.length).length} | seconds ${l.reduce((x, r) => x + r.sa, 0)} -> ${l.reduce((x, r) => x + r.sb, 0)}`);
