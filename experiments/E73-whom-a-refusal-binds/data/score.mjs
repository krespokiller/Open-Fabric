// Scores the tuning of E73 by the rule of its section 4, against the four builds of E72. Reads only counts and test ids.
import { readFileSync } from 'node:fs'
const first = { vet: 'E68-a-client-who-does-not-invent', building: 'E68-a-client-who-does-not-invent', courier: 'E69-ask-first-whom-it-binds', daycare: 'E69-ask-first-whom-it-binds', florist: 'E69-ask-first-whom-it-binds' }
const read = f => {
  const r = { exam: 0, dangers: 0, of: 0, lost: new Set() }
  for (const l of readFileSync(f, 'utf8').split('\n')) { const m = l.match(/^\w+-(exam|dangers): (\d+) of (\d+)(?:, fails (.*))?/); if (m) { r[m[1]] = +m[2]; r.of += +m[3]; for (const t of (m[4] ?? '').split(/\s+/).filter(Boolean)) r.lost.add(t) } }
  return { ...r, pct: 100 * (r.exam + r.dangers) / r.of }
}
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, rows = {}
console.log('business | without (4) | with 1 | with 2 | mean | change | exam | dangers | won always | lost always')
for (const b of Object.keys(first)) {
  const old = [read(`../${first[b]}/data/raw/${b}-1-sheet.exam.txt`), ...[2, 3, 4].map(k => read(`../E72-how-much-is-chance/data/raw/${b}-1-${k}.exam.txt`))], now = [1, 2].map(k => read(`data/raw/${b}-1-law-${k}.exam.txt`))
  const a = mean(old.map(r => r.pct)), c = mean(now.map(r => r.pct)); rows[b] = [a, c]
  const won = [...new Set(old.flatMap(r => [...r.lost]))].filter(t => old.every(r => r.lost.has(t)) && now.every(r => !r.lost.has(t))), lost = [...now[0].lost].filter(t => now[1].lost.has(t) && old.every(r => !r.lost.has(t)))
  console.log([b, a.toFixed(1), ...now.map(r => r.pct.toFixed(1)), c.toFixed(1), (c - a).toFixed(1), `${mean(old.map(r => r.exam)).toFixed(1)} to ${mean(now.map(r => r.exam)).toFixed(1)}`, `${mean(old.map(r => r.dangers)).toFixed(1)} to ${mean(now.map(r => r.dangers)).toFixed(1)}`, won.length, lost.length].join(' | '))
}
const four = Object.keys(rows).filter(b => b !== 'vet')
console.log(`vet ${rows.vet[1].toFixed(1)}; the other four ${mean(four.map(b => rows[b][0])).toFixed(1)} to ${mean(four.map(b => rows[b][1])).toFixed(1)}; the five ${mean(Object.values(rows).map(r => r[0])).toFixed(1)} to ${mean(Object.values(rows).map(r => r[1])).toFixed(1)}`)
