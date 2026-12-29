// Counts of E76, from what each reader wrote: facts (tests) that the order of `sheet` does not have right, and what each arm brings.
import { existsSync, readFileSync } from 'node:fs'
const read = f => { const [head, ...rows] = readFileSync(new URL(f, import.meta.url), 'utf8').trim().split('\n').map(l => l.split(',').map(x => x.trim().replace(/^"|"$/g, ''))); return rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i]]))) }
const groups = { tuning: ['pharmacy', 'hostel', 'repairs', 'coworking', 'catering', 'schoolbus'], apart: ['courier', 'daycare', 'florist', 'gym'] }
for (const [g, all] of Object.entries(groups)) {
  const sum = {}
  for (const b of all) {
    const rows = read(`${b}.csv`), arms = { every: rows, drafts: rows, ...(existsSync(new URL(`${b}-every2.csv`, import.meta.url)) && { every2: read(`${b}-every2.csv`) }) }, open = rows.filter(r => r.sheet !== 'right')
    const line = [`${b}: ${open.length} open`]; sum.open = (sum.open ?? 0) + open.length
    for (const [a, rs] of Object.entries(arms)) { const c = k => rs.filter(r => r[a] === k).length; for (const k of ['right', 'wrong', 'against']) sum[`${a} ${k}`] = (sum[`${a} ${k}`] ?? 0) + c(k); line.push(`${a} ${c('right')}/${c('wrong')}/${c('against')}`) }
    console.log(line.join(' | '))
  }
  console.log(g, JSON.stringify(sum))
}
