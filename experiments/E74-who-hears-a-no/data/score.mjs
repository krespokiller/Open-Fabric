// Scores E74. Every pair was examined on the same day. `each` lets through what nobody thought of; `keep` leaves it as it is (only the two servers that had lost tests were done again).
import { existsSync, readFileSync } from 'node:fs'
const read = f => { const r = { ok: 0, of: 0, text: [], lost: new Set() }; for (const l of readFileSync(f, 'utf8').split('\n')) { const m = l.match(/^\w+-(exam|dangers): (\d+) of (\d+)(?:, fails (.*))?/); if (m) { r.ok += +m[2]; r.of += +m[3]; r.text.push(`${m[2]}/${m[3]}`); for (const t of (m[4] ?? '').split(/\s+/).filter(Boolean)) r.lost.add(t) } } return { ...r, pct: 100 * r.ok / r.of } }
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, out = { before: [], each: [], keep: [] }
for (const b of ['vet', 'building', 'courier', 'daycare', 'florist']) {
  const p = `data/raw/${b}-1`, a = read(`${p}-today-before.exam.txt`), e = read(`${p}-each.exam.txt`), k = existsSync(`${p}-keep.exam.txt`) ? read(`${p}-keep.exam.txt`) : null
  out.before.push(a.pct); out.each.push(e.pct); out.keep.push((k ?? e).pct)
  const diff = r => `won ${[...a.lost].filter(t => !r.lost.has(t)).length}, lost ${[...r.lost].filter(t => !a.lost.has(t)).length}`
  console.log(`${b}: before ${a.text.join(' ')} ${a.pct.toFixed(1)} | each ${e.text.join(' ')} ${e.pct.toFixed(1)} (${diff(e)})${k ? ` | keep ${k.text.join(' ')} ${k.pct.toFixed(1)} (${diff(k)})` : ''}`)
}
console.log(Object.entries(out).map(([k, v]) => `${k} ${mean(v).toFixed(1)}`).join(', '))
