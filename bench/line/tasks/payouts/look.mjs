// What the service says, read by the back office, about the companies of the seed.
import { same } from './common.mjs'

export async function look(office, seed) {
  const mine = (x) => Object.values(seed.companies).some((c) => same(c.id, x.company_id))
  const months = [...new Set([seed.made_at.slice(0, 7), new Date().toISOString().slice(0, 7)])].sort()
  const deposits = {}
  for (const [k, c] of Object.entries(seed.companies)) {
    deposits[k] = []
    for (const m of months) {
      const s = await office.get(`/companies/${c.id}/statement?month=${m}`)
      deposits[k].push(...s.movements.filter((x) => x.kind === 'deposit').map((x) => x.amount_minor))
    }
  }
  return {
    batches: (await office.get('/batches')).batches.filter(mine),
    payees: (await office.get('/beneficiaries')).beneficiaries.filter(mine),
    deposits,
  }
}
