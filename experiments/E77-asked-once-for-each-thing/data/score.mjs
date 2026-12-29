// Scores E77: each server with the four questions against the one of the same sheet with the law alone (E75, E73, and gym here). `-2` is a second build of the same order.
import { existsSync, readFileSync } from 'node:fs'
const here = f => new URL(f, import.meta.url)
const read = f => { const r = { ok: 0, of: 0, text: [], lost: new Set() }; for (const l of readFileSync(f, 'utf8').split('\n')) { const m = l.match(/^\w+-(exam|dangers): (\d+) of (\d+)(?:, fails (.*))?/); if (m) { r.ok += +m[2]; r.of += +m[3]; r.text.push(`${m[2]}/${m[3]}`); for (const t of (m[4] ?? '').split(/\s+/).filter(Boolean)) r.lost.add(m[1] + t) } } return { ...r, pct: 100 * r.ok / r.of } }
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, e75 = '../../E75-six-that-nobody-has-seen/data/raw/', e73 = '../../E73-whom-a-refusal-binds/data/raw/'
const pairs = [...['courier', 'daycare', 'florist'].map(b => [b, [`${e73}${b}-1-law-1`, `${e73}${b}-1-law-2`]]), ['gym', ['raw/gym-law']], ...['pharmacy', 'hostel', 'repairs', 'coworking', 'catering', 'schoolbus'].map(b => [b, [`${e75}${b}-law`]])]
const rows = pairs.flatMap(([b, before], i) => {
  const law = before.map(f => read(here(`${f}.exam.txt`))), asked = ['', '-2'].map(n => here(`raw/${b}-asked${n}.exam.txt`)).filter(existsSync).map(read); if (!asked.length) return []
  const won = [...law[0].lost].filter(t => law.every(r => r.lost.has(t)) && asked.every(r => !r.lost.has(t))).length, lost = [...asked[0].lost].filter(t => asked.every(r => r.lost.has(t)) && law.every(r => !r.lost.has(t))).length
  const r = { b, apart: i < 4, law: mean(law.map(x => x.pct)), asked: mean(asked.map(x => x.pct)) }
  console.log(`${b}: law ${law.map(x => x.text.join(' ')).join(' and ')}, ${r.law.toFixed(1)} | asked ${asked.map(x => x.text.join(' ')).join(' and ')}, ${r.asked.toFixed(1)} | ${(r.asked - r.law).toFixed(1)} | won ${won}, lost ${lost}`)
  return [r]
})
const say = (name, rs) => rs.length && console.log(`${name} (${rs.length}): law ${mean(rs.map(r => r.law)).toFixed(1)}, asked ${mean(rs.map(r => r.asked)).toFixed(1)}, ${mean(rs.map(r => r.asked - r.law)).toFixed(1)}`)
say('apart', rows.filter(r => r.apart)); say('tuning', rows.filter(r => !r.apart)); say('all', rows)
const d = rows.map(r => r.asked - r.law), m = mean(d), sd = Math.sqrt(d.reduce((a, x) => a + (x - m) ** 2, 0) / (d.length - 1)); console.log(`spread of the differences ${sd.toFixed(1)}, error of the mean ${(sd / Math.sqrt(d.length)).toFixed(1)}`)
