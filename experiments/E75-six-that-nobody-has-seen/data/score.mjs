// Scores E75. law: the server with the law. heard: after the client answered each no and a session corrected. plain: the line as it was, where the money reached.
import { existsSync, readFileSync } from 'node:fs'
const read = f => { if (!existsSync(f)) return null; const r = { ok: 0, of: 0, text: [], lost: new Set() }; for (const l of readFileSync(f, 'utf8').split('\n')) { const m = l.match(/^\w+-(exam|dangers): (\d+) of (\d+)(?:, fails (.*))?/); if (m) { r.ok += +m[2]; r.of += +m[3]; r.text.push(`${m[2]}/${m[3]}`); for (const t of (m[4] ?? '').split(/\s+/).filter(Boolean)) r.lost.add(t) } } return { ...r, pct: 100 * r.ok / r.of } }
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, all = { law: [], heard: [] }, pairs = []
for (const b of ['pharmacy', 'hostel', 'repairs', 'coworking', 'catering', 'schoolbus']) {
  const [l, h, p] = ['law', 'heard', 'plain'].map(a => read(new URL(`raw/${b}-${a}.exam.txt`, import.meta.url)))
  if (l) all.law.push(l.pct); if (h) all.heard.push(h.pct); if (h && p) pairs.push(h.pct - p.pct)
  console.log(`${b}: ` + [['law', l], ['heard', h], ['plain', p]].filter(x => x[1]).map(([n, r]) => `${n} ${r.text.join(' ')} ${r.pct.toFixed(1)}`).join(' | ') + (l && h ? ` | won ${[...l.lost].filter(t => !h.lost.has(t)).length}, lost ${[...h.lost].filter(t => !l.lost.has(t)).length}` : ''))
}
console.log(`law ${mean(all.law).toFixed(1)}, heard ${mean(all.heard).toFixed(1)}, lowest ${Math.min(...all.heard).toFixed(1)}; pairs ${pairs.length}${pairs.length ? `, heard over plain ${mean(pairs).toFixed(1)}` : ''}`)
