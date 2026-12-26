// node seed.mjs --url URL --admin-key KEY --out seed.json
// Leaves the salons with their branches, services, people and the visits that already exist. Only through the HTTP API.
// Everything it needs it creates, so it can run again on the same service, but a real try starts from an empty one.
import { writeFileSync } from 'node:fs'
import { args, api, at, dayAt, sayDay, weekday, money } from './common.mjs'
import { look } from './look.mjs'

const o = args()
const office = api(o.url, o['admin-key'])
const now = new Date()
const day = (n) => dayAt(now, n)

const riverside = await office.post('/branches', { name: 'Riverside', rooms: 4 })
const market = await office.post('/branches', { name: 'Market Street', rooms: 3 })

const service = (name, minutes, price_minor) => office.post('/services', { name, minutes, price_minor })
const services = {
  haircut: await service('Haircut', 45, 4000),
  fringe: await service('Fringe trim', 15, 1500),
  colour: await service('Full colour', 120, 9500),
  facial: await service('Facial', 60, 6500),
  massage: await service('Massage', 50, 5500),
}

const everyDay = (branch, from, to) => [1, 2, 3, 4, 5, 6, 7].map((w) => ({ weekday: w, branch_id: branch.id, from, to }))
const days = { yesterday: day(-1), book: day(3), move: day(4), wait: day(5), first: day(6), cancel: day(7), third: day(8), thirdNew: day(9), short: day(10) }

const pro = (name, list, hours) => office.post('/people', { name, role: 'professional', service_ids: list.map((s) => s.id), hours })
const people = {
  elena: await pro('Elena Marsh', [services.haircut, services.fringe, services.colour], everyDay(riverside, '09:00', '19:00')),
  tom: await pro('Tom Reyes', [services.facial, services.massage], everyDay(market, '10:00', '20:00')),
  nadia: await pro('Nadia Bloom', [services.massage], [{ weekday: weekday(days.wait), branch_id: market.id, from: '10:00', to: '12:00' }]),
}

const client = async (id, name, credit) => {
  people[id] = await office.post('/people', { name, role: 'client' })
  if (credit) await office.post(`/clients/${people[id].id}/credit`, { amount_minor: credit }, { 'idempotency-key': `seed-${people[id].id}-${now.getTime()}` })
}
await client('ana', 'Ana Duarte', 5000)
await client('bruno', 'Bruno Keller', 6000)
await client('carla', 'Carla Nunes', 4000)
await client('diego', 'Diego Salas', 5000)
await client('ivo', 'Ivo Petrov', 500)
await client('hana', 'Hana Lindqvist', 6000)
await client('rosa', 'Rosa Whitman', 9000)
await client('peter', 'Peter Osei', 9000)

const visit = (c, p, s, start) => office.post('/appointments', { client_id: people[c].id, professional_id: people[p].id, service_id: services[s].id, start }, { 'idempotency-key': `seed-${c}-${start}-${now.getTime()}` })
const visits = {
  movable: await visit('bruno', 'tom', 'facial', at(days.move, '12:00')),
  cancellable: await visit('carla', 'elena', 'haircut', at(days.cancel, '15:00')),
  fullA: await visit('rosa', 'nadia', 'massage', at(days.wait, '10:00')),
  fullB: await visit('peter', 'nadia', 'massage', at(days.wait, '11:00')),
  came: await visit('rosa', 'elena', 'haircut', at(days.yesterday, '11:00')),
  absent: await visit('peter', 'elena', 'haircut', at(days.yesterday, '16:00')),
  busy: await visit('rosa', 'elena', 'haircut', at(days.book, '09:00')),
  third: await visit('hana', 'elena', 'haircut', at(days.third, '10:00')),
}
await office.post(`/appointments/${visits.came.id}/result`, { result: 'done' })
await office.post(`/appointments/${visits.third.id}/move`, { start: at(days.third, '12:00') })
await office.post(`/appointments/${visits.third.id}/move`, { start: at(days.third, '16:00') })

const slim = (group) => Object.fromEntries(Object.entries(group).map(([k, v]) => [k, v.id]))
const seed = {
  made_at: now.toISOString(),
  today: day(0),
  last_day: day(61),
  days,
  branches: { riverside: riverside.id, market: market.id },
  services: slim(services),
  people: Object.fromEntries(Object.entries(people).map(([k, p]) => [k, { id: p.id, name: p.name, key: p.api_key }])),
  visits: slim(visits),
  fill: {
    ...Object.fromEntries(Object.entries(days).map(([k, d]) => [`day_${k}`, sayDay(d)])),
    ...Object.fromEntries(Object.entries(people).flatMap(([k, p]) => [[`key_${k}`, p.api_key], [`number_${k}`, String(p.id)]])),
    ...Object.fromEntries(Object.entries(services).map(([k, s]) => [`number_${k}`, String(s.id)])),
    number_riverside: String(riverside.id),
    number_market: String(market.id),
    key_office: o['admin-key'],
    first_payment: money(3000),
  },
}
// How each person stands before anybody does anything.
seed.before = {}
const seen = await look(office, seed)
for (const k of Object.keys(people)) seed.before[k] = await seen.of(k)

writeFileSync(o.out, JSON.stringify(seed, null, 2))
console.log(`seeded: ${Object.keys(people).length} people, ${Object.keys(visits).length} visits -> ${o.out}`)
