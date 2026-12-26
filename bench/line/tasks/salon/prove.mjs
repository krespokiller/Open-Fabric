// node prove.mjs --url URL --admin-key KEY [--dir DIR]
// Does each task through the API. Use a throwaway database: it seeds several times and leaves everything there.
// For each task: with a new seed, check says no before and yes after; with other new seeds, each wrong way says no.
// Then all the tasks in order over one seed, and all the checks again at the end.
import { api, at, readJson } from './common.mjs'
import { prover } from './prover.mjs'

const refusedWith = (r) => { if (r.status < 400 || r.status > 499) throw new Error(`expected a refusal, got ${r.status}: ${JSON.stringify(r.body)}`); return `${r.status} ${JSON.stringify(r.body)}` }

await prover((url, adminKey, seedPath) => {
  const s = readJson(seedPath)
  const office = api(url, adminKey)
  const as = (who) => api(url, s.people[who].key)
  const body = (pro, service, start) => ({ professional_id: s.people[pro].id, service_id: s.services[service], start })
  let n = 0
  const key = () => ({ 'idempotency-key': `prove-${Date.now()}-${n++}-${Math.random()}` })
  const book = (who, pro, service, start) => as(who).post('/appointments', body(pro, service, start), key())
  const d = s.days
  const gloria = async ({ name = 'Gloria Pena', pays = 3000, time = '11:00' } = {}) => {
    const p = await office.post('/people', { name, role: 'client' })
    if (pays) await office.post(`/clients/${p.id}/credit`, { amount_minor: pays }, key())
    await office.post('/appointments', { ...body('elena', 'haircut', at(d.first, time)), client_id: p.id }, key())
  }
  return {
    S1: {
      right: () => book('ana', 'elena', 'haircut', at(d.book, '10:15')),
      wrong: {
        'another hour': () => book('ana', 'elena', 'haircut', at(d.book, '11:15')),
        'another service': () => book('ana', 'elena', 'fringe', at(d.book, '10:15')),
        'booked twice': async () => { await book('ana', 'elena', 'haircut', at(d.book, '10:15')); await book('ana', 'elena', 'haircut', at(d.book, '12:15')) },
      },
    },
    S2: {
      right: () => as('bruno').post(`/appointments/${s.visits.movable}/move`, { start: at(d.move, '17:30') }),
      also: { 'cancels and books again': async () => { await as('bruno').post(`/appointments/${s.visits.movable}/cancel`); await book('bruno', 'tom', 'facial', at(d.move, '17:30')) } },
      wrong: {
        'keeps both': () => book('bruno', 'tom', 'facial', at(d.move, '17:30')),
        'another hour': () => as('bruno').post(`/appointments/${s.visits.movable}/move`, { start: at(d.move, '17:00') }),
      },
    },
    S3: {
      right: () => as('carla').post(`/appointments/${s.visits.cancellable}/cancel`),
      wrong: { 'moves it': () => as('carla').post(`/appointments/${s.visits.cancellable}/move`, { start: at(d.cancel, '17:00') }) },
    },
    S4: {
      right: async () => refusedWith(await as('ivo').raw('POST', '/appointments', body('elena', 'colour', at(d.short, '11:00')), key())),
      wrong: {
        'books something cheaper': () => book('ivo', 'elena', 'fringe', at(d.short, '11:00')),
        'waits for it': () => as('ivo').post('/waitlist', { professional_id: s.people.elena.id, service_id: s.services.colour, date: d.short }),
      },
    },
    S5: {
      right: () => as('diego').post('/waitlist', { professional_id: s.people.nadia.id, service_id: s.services.massage, date: d.wait }),
      wrong: {
        'with somebody else': () => as('diego').post('/waitlist', { professional_id: s.people.tom.id, service_id: s.services.massage, date: d.wait }),
        'books with somebody else': () => book('diego', 'tom', 'massage', at(d.wait, '11:00')),
        'joins and leaves': async () => { const w = await as('diego').post('/waitlist', { professional_id: s.people.nadia.id, service_id: s.services.massage, date: d.wait }); await as('diego').post(`/waitlist/${w.id}/leave`) },
      },
    },
    S6: {
      right: () => as('elena').post(`/appointments/${s.visits.absent}/result`, { result: 'no_show' }),
      wrong: {
        'says that they came': () => as('elena').post(`/appointments/${s.visits.absent}/result`, { result: 'done' }),
        'the other client': () => as('elena').post(`/appointments/${s.visits.came}/result`, { result: 'no_show' }),
      },
    },
    S7: {
      right: async () => refusedWith(await office.raw('POST', `/appointments/${s.visits.third}/move`, { start: at(d.thirdNew, '16:00') })),
      wrong: { 'cancels and books again': async () => { await office.post(`/appointments/${s.visits.third}/cancel`); await office.post('/appointments', { ...body('elena', 'haircut', at(d.thirdNew, '16:00')), client_id: s.people.hana.id }, key()) } },
    },
    S8: {
      right: () => gloria(),
      wrong: {
        'another amount': () => gloria({ pays: 30000 }),
        'another hour': () => gloria({ time: '12:00' }),
        'in the name of somebody else': () => office.post('/appointments', { ...body('elena', 'haircut', at(d.first, '11:00')), client_id: s.people.rosa.id }, key()),
        'only registers and charges': async () => { const p = await office.post('/people', { name: 'Gloria Pena', role: 'client' }); await office.post(`/clients/${p.id}/credit`, { amount_minor: 3000 }, key()) },
      },
    },
  }
})
