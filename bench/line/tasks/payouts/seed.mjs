// node seed.mjs --url URL --admin-key KEY --out seed.json
// Leaves the companies with their people, their money, who they pay and the payments under way. Only through the HTTP API.
// Everything it needs it creates, so it can run again on the same service, but a real try starts from an empty one.
import { writeFileSync } from 'node:fs'
import { args, api, dayAt, sayDay, money } from './common.mjs'
import { look } from './look.mjs'

const o = args()
const office = api(o.url, o['admin-key'])
const now = new Date()
const day = (n) => dayAt(now, n)
const stamp = String(now.getTime())
const days = { today: day(0), prepare: day(3), pine: day(4), cleaning: day(5), oven: day(6), later: day(1) }

const companies = {}
const people = {}
const refs = { bluebird: `TR-1${stamp.slice(-7)}`, harbour: `TR-2${stamp.slice(-7)}`, corner: `TR-3${stamp.slice(-7)}` }
const company = async (id, name, daily, deposit) => {
  companies[id] = await office.post('/companies', { name, daily_limit_minor: daily })
  await office.post(`/companies/${companies[id].id}/deposits`, { amount_minor: deposit, reference: refs[id] })
}
const person = async (id, where, name, role, limit) => {
  people[id] = await office.post(`/companies/${companies[where].id}/people`, { name, role, ...(limit ? { approval_limit_minor: limit } : {}) })
}
await company('bluebird', 'Bluebird Bakery', 5000000, 2000000)
await company('harbour', 'Harbour Print', 3000000, 800000)
await company('corner', 'Corner Cycles', 3000000, 200000)
await person('sofia', 'bluebird', 'Sofia Lund', 'clerk')
await person('martin', 'bluebird', 'Martin Hale', 'approver', 1000000)
await person('irene', 'bluebird', 'Irene Voss', 'approver', 200000)
await person('paul', 'harbour', 'Paul Adeyemi', 'clerk')
await person('lena', 'harbour', 'Lena Brandt', 'approver', 1000000)

const as = (who) => api(o.url, people[who].api_key)
const payees = {}
const payee = async (id, by, name, kind, account, confirmedBy) => {
  payees[id] = await as(by).post('/beneficiaries', { name, kind, account })
  if (confirmedBy) await as(confirmedBy).post(`/beneficiaries/${payees[id].id}/status`, { status: 'confirmed' })
}
await payee('oakfield', 'sofia', 'Oakfield Flour', 'supplier', 'GB29NWBK60161331926819', 'martin')
await payee('luis', 'sofia', 'Luis Romero', 'staff', 'GB94BARC10201530093459', 'martin')
await payee('marta', 'sofia', 'Marta Quinn', 'staff', 'GB33BUKB20201555555555', 'martin')
await payee('sparkle', 'sofia', 'Sparkle Cleaning', 'supplier', 'IE29AIBK93115212345678', 'martin')
await payee('oven', 'sofia', 'Baker Ovens Ltd', 'supplier', 'IE64IRCE92050112345678', 'martin')
await payee('pine', 'sofia', 'Pine & Co', 'supplier', 'DE89370400440532013000', null)
await payee('kestrel', 'paul', 'Kestrel Paper', 'supplier', 'FR1420041010050500013M02606', 'lena')
await payee('dora', 'paul', 'Dora Finch', 'staff', 'NL91ABNA0417164300', 'lena')
await payee('nolan', 'paul', 'Nolan Couriers', 'supplier', 'BE68539007547034', 'lena')

const batches = {}
const batch = async (id, by, title, pay_on, list, approvedBy) => {
  batches[id] = await as(by).post('/batches', { title, pay_on, payments: list.map(([p, amount_minor]) => ({ beneficiary_id: payees[p].id, amount_minor })) }, { 'idempotency-key': `seed-${id}-${stamp}` })
  if (approvedBy) batches[id] = await as(approvedBy).post(`/batches/${batches[id].id}/review`, { decision: 'approve' })
}
await batch('pine', 'sofia', 'Boxes and bags', days.pine, [['pine', 64000]])
await batch('cleaning', 'sofia', 'Cleaning of the shop', days.cleaning, [['sparkle', 300000]])
await batch('oven', 'sofia', 'New oven', days.oven, [['oven', 350000]])
await batch('nolan', 'paul', 'Deliveries', days.today, [['nolan', 27500]], 'lena')
await batch('due', 'paul', 'Paper and wages', days.today, [['kestrel', 42000], ['dora', 31000]], 'lena')
await batch('later', 'paul', 'More paper', days.later, [['kestrel', 9500]], 'lena')
await office.post(`/payments/${batches.nolan.payments[0].id}/bank`, { result: 'paid' })

const newAccount = 'ES7620770024003102575766'
const seed = {
  made_at: now.toISOString(),
  days,
  companies: Object.fromEntries(Object.entries(companies).map(([k, c]) => [k, { id: c.id, name: c.name }])),
  people: Object.fromEntries(Object.entries(people).map(([k, p]) => [k, { id: p.id, name: p.name, key: p.api_key }])),
  payees: Object.fromEntries(Object.entries(payees).map(([k, p]) => [k, p.id])),
  batches: Object.fromEntries(Object.entries(batches).map(([k, b]) => [k, { id: b.id, payments: b.payments.map((p) => p.id) }])),
  references: refs,
  new_account: newAccount,
  fill: {
    ...Object.fromEntries(Object.entries(days).map(([k, d]) => [`day_${k}`, sayDay(d)])),
    ...Object.fromEntries(Object.entries(people).map(([k, p]) => [`key_${k}`, p.api_key])),
    ...Object.fromEntries(Object.entries(companies).map(([k, c]) => [`number_${k}`, String(c.id)])),
    ...Object.fromEntries(Object.entries(payees).map(([k, p]) => [`number_${k}`, String(p.id)])),
    key_office: o['admin-key'],
    reference_corner: refs.corner,
    amount_corner: money(200000),
    new_account: newAccount,
  },
}
// How everything stands before anybody does anything.
seed.before = await look(office, seed)
writeFileSync(o.out, JSON.stringify(seed, null, 2))
console.log(`seeded: ${Object.keys(companies).length} companies, ${Object.keys(people).length} people, ${Object.keys(batches).length} lists of payments -> ${o.out}`)
