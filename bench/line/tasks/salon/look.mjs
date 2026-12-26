// What the service says, read by the back office: every visit and every wait from the day before the seed to the last day that can be booked.
import { at, same } from './common.mjs'

export async function look(office, seed) {
  const first = new Date(at(seed.days.yesterday, '00:00')).getTime()
  const last = Math.max(new Date(at(seed.last_day, '00:00')).getTime(), Date.now() + 61 * 86400e3)
  const dates = []
  for (let t = first; t <= last; t += 86400e3) dates.push(new Date(t).toISOString().slice(0, 10))
  const visits = []
  const waits = []
  for (let i = 0; i < dates.length; i += 8) {
    for (const a of await Promise.all(dates.slice(i, i + 8).map((d) => office.get(`/agenda?date=${d}`)))) {
      visits.push(...a.appointments)
      waits.push(...a.waiting)
    }
  }
  const plain = (v) => ({ id: String(v.id), professional_id: String(v.professional_id), service_id: String(v.service_id), status: v.status, start: new Date(v.start).toISOString(), deposit_minor: v.deposit_minor, refunded_minor: v.refunded_minor })
  return {
    visits,
    waits,
    // One person: their credit, their visits as a client and their waits.
    of: async (who) => {
      const id = seed.people[who].id
      return {
        credit_minor: (await office.get(`/people/${id}`)).credit_minor,
        visits: visits.filter((v) => same(v.client_id, id)).map(plain).sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true })),
        waits: waits.filter((w) => same(w.client_id, id)).map((w) => ({ id: String(w.id), professional_id: String(w.professional_id), service_id: String(w.service_id), date: w.date })),
      }
    },
  }
}
