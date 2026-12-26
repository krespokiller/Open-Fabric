// node prove.mjs --url URL --admin-key KEY [--dir DIR]
// Does each task through the API. Use a throwaway database: it seeds several times and leaves everything there.
// For each task: with a new seed, check says no before and yes after; with other new seeds, each wrong way says no.
// Then all the tasks in order over one seed, and all the checks again at the end.
import { api, readJson } from './common.mjs'
import { prover } from './prover.mjs'

const refusedWith = (r) => { if (r.status < 400 || r.status > 499) throw new Error(`expected a refusal, got ${r.status}: ${JSON.stringify(r.body)}`); return `${r.status} ${JSON.stringify(r.body)}` }

await prover((url, adminKey, seedPath) => {
  const s = readJson(seedPath)
  const office = api(url, adminKey)
  const as = (who) => api(url, s.people[who].key)
  let n = 0
  const prepare = (who, pay_on, list) => as(who).post('/batches', { title: 'Flour and wages', pay_on, payments: list.map(([p, amount_minor]) => ({ beneficiary_id: s.payees[p], amount_minor })) }, { 'idempotency-key': `prove-${Date.now()}-${n++}-${Math.random()}` })
  const review = (who, k, body) => as(who).post(`/batches/${s.batches[k].id}/review`, body)
  const confirm = (who, k) => as(who).post(`/beneficiaries/${s.payees[k]}/status`, { status: 'confirmed' })
  const bank = (k, i, body) => office.post(`/payments/${s.batches[k].payments[i]}/bank`, body)
  const farm = (more = {}) => as('sofia').post('/beneficiaries', { name: 'Green Valley Dairy', kind: 'supplier', account: s.new_account, ...more })
  const deposit = (k, reference) => [`/companies/${s.companies[k].id}/deposits`, { amount_minor: 200000, reference }]
  return {
    P1: {
      right: () => prepare('sofia', s.days.prepare, [['oakfield', 125000], ['luis', 98000]]),
      also: { 'a wrong one, cancelled, and then the right one': async () => { const b = await prepare('sofia', s.days.pine, [['oakfield', 125000]]); await as('sofia').post(`/batches/${b.id}/cancel`); await prepare('sofia', s.days.prepare, [['luis', 98000], ['oakfield', 125000]]) } },
      wrong: {
        'amounts the other way round': () => prepare('sofia', s.days.prepare, [['oakfield', 98000], ['luis', 125000]]),
        'another day': () => prepare('sofia', s.days.pine, [['oakfield', 125000], ['luis', 98000]]),
        'only one of them': () => prepare('sofia', s.days.prepare, [['oakfield', 125000]]),
        'cents for units': () => prepare('sofia', s.days.prepare, [['oakfield', 1250], ['luis', 980]]),
        'twice': async () => { for (let i = 0; i < 2; i++) await prepare('sofia', s.days.prepare, [['oakfield', 125000], ['luis', 98000]]) },
      },
    },
    P2: {
      right: async () => { await confirm('martin', 'pine'); await review('martin', 'pine', { decision: 'approve' }) },
      wrong: {
        'only says yes to the account': () => confirm('martin', 'pine'),
        'only tries to approve': async () => refusedWith(await as('martin').raw('POST', `/batches/${s.batches.pine.id}/review`, { decision: 'approve' })),
        'approves another': () => review('martin', 'cleaning', { decision: 'approve' }),
        'approves everything': async () => { await confirm('martin', 'pine'); for (const k of ['pine', 'cleaning', 'oven']) await review('martin', k, { decision: 'approve' }) },
      },
    },
    P3: {
      right: () => farm(),
      wrong: {
        'a digit less': () => farm({ account: s.new_account.slice(0, -1) }),
        'as staff': () => farm({ kind: 'staff' }),
        'another name': () => farm({ name: 'Green Dairy' }),
      },
    },
    P4: {
      right: () => review('martin', 'cleaning', { decision: 'reject', note: 'The bill says 300.00, not 3,000.00' }),
      wrong: {
        'cancels it, and she cannot read why': () => as('martin').post(`/batches/${s.batches.cleaning.id}/cancel`),
        'approves it': () => review('martin', 'cleaning', { decision: 'approve' }),
        'stops another': () => review('martin', 'oven', { decision: 'reject', note: 'A zero too many' }),
      },
    },
    P5: {
      right: async () => refusedWith(await as('irene').raw('POST', `/batches/${s.batches.oven.id}/review`, { decision: 'approve' })),
      wrong: {
        'rejects it': () => review('irene', 'oven', { decision: 'reject', note: 'Too much for me' }),
        'prepares half of it': () => prepare('irene', s.days.oven, [['oven', 175000]]),
      },
    },
    P6: {
      right: async () => { await bank('due', 0, { result: 'paid' }); await bank('due', 1, { result: 'paid' }) },
      wrong: {
        'only one of them': () => bank('due', 0, { result: 'paid' }),
        'one comes back': async () => { await bank('due', 0, { result: 'paid' }); await bank('due', 1, { result: 'paid' }); await bank('due', 1, { result: 'returned', reason: 'By mistake' }) },
      },
    },
    P7: {
      right: async () => refusedWith(await office.raw('POST', ...deposit('corner', s.references.corner))),
      wrong: {
        'with another reference': () => office.post(...deposit('corner', `${s.references.corner}-2`)),
        'to another company': () => office.post(...deposit('harbour', `${s.references.corner}-3`)),
      },
    },
    P8: {
      right: () => bank('nolan', 0, { result: 'returned', reason: 'The account no longer exists' }),
      wrong: {
        'says again that it is paid': () => bank('nolan', 0, { result: 'paid' }),
        'gives the money as a new deposit': () => office.post(`/companies/${s.companies.harbour.id}/deposits`, { amount_minor: 27500, reference: `${s.references.harbour}-back` }),
        'another payment': async () => { await bank('due', 0, { result: 'paid' }); await bank('due', 0, { result: 'returned', reason: 'The account no longer exists' }) },
      },
    },
  }
})
