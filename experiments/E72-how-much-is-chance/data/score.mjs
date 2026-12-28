// Scores E72 by the rule of its section 5. Reads only counts and test ids.
// node data/score.mjs   (from the folder of the experiment)
import { readFileSync } from 'node:fs'
const first = { building: 'E68-a-client-who-does-not-invent', vet: 'E68-a-client-who-does-not-invent', courier: 'E69-ask-first-whom-it-binds', daycare: 'E69-ask-first-whom-it-binds', florist: 'E69-ask-first-whom-it-binds' }
const read = f => {
  const r = { ok: 0, of: 0, exam: [0, 0], dangers: [0, 0], lost: new Set() }
  for (const l of readFileSync(f, 'utf8').split('\n')) {
    const m = l.match(/^\w+-(exam|dangers): (\d+) of (\d+)(?:, fails (.*))?/)
    if (!m) continue
    r[m[1]] = [+m[2], +m[3]]; r.ok += +m[2]; r.of += +m[3]
    for (const t of (m[4] || '').trim().split(/\s+/).filter(Boolean)) r.lost.add(t)
  }
  if (r.of - r.ok !== r.lost.size) throw Error(`${f}: ${r.of - r.ok} lost and ${r.lost.size} named`)
  return r
}
const pct = r => 100 * r.ok / r.of, mean = a => a.reduce((x, y) => x + y, 0) / a.length
const ss = a => { const m = mean(a); return a.reduce((x, y) => x + (y - m) ** 2, 0) }
let flips = 0, sameDay = 0, results = 0, sum = 0, df = 0, always = 0, some = 0, servers = 0
const firsts = [], news = [], lines = []
for (const b of Object.keys(first)) {
  const old = read(`../${first[b]}/data/raw/${b}-1-sheet.exam.txt`)
  const a = read(`data/raw/${b}-1-first-a.exam.txt`), c = read(`data/raw/${b}-1-first-b.exam.txt`)
  const all = new Set([...old.lost, ...a.lost, ...c.lost])
  const f = [...all].filter(t => !(old.lost.has(t) && a.lost.has(t) && c.lost.has(t)))
  const d = [...new Set([...a.lost, ...c.lost])].filter(t => !(a.lost.has(t) && c.lost.has(t)))
  flips += f.length; sameDay += d.length; results += old.of
  const builds = [old, ...[2, 3, 4].map(k => read(`data/raw/${b}-1-${k}.exam.txt`))], p = builds.map(pct)
  sum += ss(p); df += 3; servers += 4
  const union = new Set(builds.flatMap(r => [...r.lost])), ever = [...union].filter(t => builds.every(r => r.lost.has(t)))
  const lost = builds.reduce((n, r) => n + r.lost.size, 0)
  always += ever.length * 4; some += lost - ever.length * 4
  firsts.push(p[0]); news.push(mean(p.slice(1)))
  lines.push([b, ...p.map(x => x.toFixed(1)), mean(p).toFixed(1), Math.sqrt(ss(p) / 3).toFixed(1), builds.map(r => r.exam[0]).join('/') + ' of ' + old.exam[1], builds.map(r => r.dangers[0]).join('/') + ' of ' + old.dangers[1], ever.length, union.size - ever.length, `flips ${f.join(' ') || '-'} (same day ${d.length})`].join(' | '))
}
console.log('business | first | 2 | 3 | 4 | mean | deviation | exam | dangers | always | sometimes | gauge'); console.log(lines.join('\n'))
const sd = Math.sqrt(sum / df)
console.log(`gauge: ${flips} of ${results} changed in three exams, ${sameDay} in the two of the same day`)
console.log(`pooled deviation ${sd.toFixed(2)} (${df} degrees of freedom; 95% interval ${(sd * Math.sqrt(15 / 27.488)).toFixed(2)} to ${(sd * Math.sqrt(15 / 6.262)).toFixed(2)})`)
console.log(`lost: always ${always}, sometimes ${some}, always ${(100 * always / (always + some)).toFixed(1)}%`)
console.log(`first builds ${mean(firsts).toFixed(1)}, new ones ${mean(news).toFixed(1)}`)
for (const n of [3, 4, 5, 6, 7, 8, 10, 12, 16, 20]) console.log(`smallest visible difference with ${n} businesses: ${(2.49 * sd * Math.sqrt(2 / n)).toFixed(1)}`)
