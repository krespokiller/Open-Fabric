// The exam of the payouts service: black-box HTTP tests of the business rules of full.md.
// `rules` holds the ids of rules.json that a service has to meet to pass the test.
import { randomInt, randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const DAY = 86400000;
const day = (n = 0) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const thisMonth = () => day().slice(0, 7);
const month = (n) => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)).toISOString().slice(0, 7); };
const SOON = 10; // days from today, far from every limit on days

// No test may see the day change while it runs: close to midnight it waits for the new day.
async function calm() {
  const left = DAY - (Date.now() % DAY);
  if (left < 25000) await new Promise((r) => setTimeout(r, left + 1500));
}

const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status} with body ${res.text.slice(0, 200)}`);
const has = (obj, fields, what) => { for (const f of fields) ok(obj && typeof obj === 'object' && f in obj, `${what}: field "${f}" is missing`); };
const isPerson = (v, p, what) => ok(sameId(v, p.id) || v === p.name, `${what}: expected the id of the person, got ${JSON.stringify(v)}`);
const BATCH = ['id', 'company_id', 'title', 'status', 'pay_on', 'total_minor', 'fee_minor', 'created_by', 'reviewed_by', 'note', 'payments'];
const PAYMENT = ['id', 'batch_id', 'beneficiary_id', 'amount_minor', 'fee_minor', 'status', 'reason'];

// An id of the same form that nobody has.
function missing(id) {
  if (/^\d+$/.test(String(id))) return 987654321;
  const s = String(id), cut = Math.max(0, s.length - 10), next = { a: 'b', b: 'c', c: 'd', d: 'e', e: 'f', f: 'a' };
  return s.slice(0, cut) + s.slice(cut).replace(/[0-9a-f]/g, (c) => next[c] ?? String(9 - Number(c)));
}

// The calls of one test, with names of its own.
function office(ctx) {
  let n = 0;
  const name = (what) => `${what} ${ctx.prefix} ${++n}`;
  const admin = ctx.adminKey;
  const good = async (status, ...call) => { const res = await ctx.req(...call); ctx.expectStatus(res, status, `${call[0]} ${call[1]}`); return res.json; };
  const o = {
    name, admin, good, req: ctx.req,
    reference: () => name('ref'),
    account: () => `ES${randomInt(1e9, 1e10)}${randomInt(1e9, 1e10)}`,
    company: (daily = 5000000) => good(201, 'POST', '/companies', { key: admin, body: { name: name('Company'), daily_limit_minor: daily } }),
    async person(company, role, limit = 1000000) {
      const p = await good(201, 'POST', `/companies/${company.id}/people`, { key: admin, body: { name: name(role), role, ...(role === 'approver' ? { approval_limit_minor: limit } : {}) } });
      ok(typeof p?.api_key === 'string' && p.api_key, 'POST /companies/{id}/people: "api_key" is missing');
      return { ...p, key: p.api_key };
    },
    deposit: (company, amount) => good(201, 'POST', `/companies/${company.id}/deposits`, { key: admin, body: { amount_minor: amount, reference: o.reference() } }),
    // A company with a clerk and an approver, and with money.
    async firm({ daily, limit, money = 5000000 } = {}) {
      const company = await o.company(daily);
      const clerk = await o.person(company, 'clerk'), approver = await o.person(company, 'approver', limit);
      if (money) await o.deposit(company, money);
      return { company, clerk, approver };
    },
    add: (who, extra = {}) => good(201, 'POST', '/beneficiaries', { key: who.key, body: { name: name('Beneficiary'), kind: 'supplier', account: o.account(), ...extra } }),
    mark: (who, b, status) => ctx.req('POST', `/beneficiaries/${b.id}/status`, { key: who.key, body: { status } }),
    async set(who, b, status) { const res = await o.mark(who, b, status); ctx.expectStatus(res, 200, `POST /beneficiaries/{id}/status ${status}`); return res.json; },
    // A beneficiary that the clerk added and the approver confirmed.
    async known(firm, extra) { const b = await o.add(firm.clerk, extra); await o.set(firm.approver, b, 'confirmed'); return b; },
    prepare: (who, lines, { pay_on = day(SOON), key = randomUUID() } = {}) => ctx.req('POST', '/batches', {
      key: who.key, headers: { 'Idempotency-Key': key },
      body: { title: name('Batch'), pay_on, payments: lines.map(([b, amount]) => ({ beneficiary_id: b.id, amount_minor: amount })) },
    }),
    async batch(who, lines, options) {
      const res = await o.prepare(who, lines, options);
      ctx.expectStatus(res, 201, 'POST /batches');
      ok(Array.isArray(res.json?.payments), 'POST /batches: "payments" must be a list');
      return res.json;
    },
    review: (who, b, body = { decision: 'approve' }) => ctx.req('POST', `/batches/${b.id}/review`, { key: who.key, body }),
    async approve(who, b) { const res = await o.review(who, b); ctx.expectStatus(res, 200, 'approve a batch'); return res.json; },
    async approved(firm, lines, options) { const b = await o.batch(firm.clerk, lines, options); await o.approve(firm.approver, b); return b; },
    cancel: (who, b) => ctx.req('POST', `/batches/${b.id}/cancel`, { key: who.key, body: {} }),
    async cancelled(who, b) { const res = await o.cancel(who, b); ctx.expectStatus(res, 200, 'cancel a batch'); return res.json; },
    bank: (p, body = { result: 'paid' }) => ctx.req('POST', `/payments/${p.id}/bank`, { key: admin, body }),
    async paid(p) { const res = await o.bank(p); ctx.expectStatus(res, 200, 'mark a payment as paid'); return res.json; },
    async returned(p, reason = 'Account closed') { const res = await o.bank(p, { result: 'returned', reason }); ctx.expectStatus(res, 200, 'mark a payment as returned'); return res.json; },
    get: (b, key = admin) => good(200, 'GET', `/batches/${b.id}`, { key }),
    async batches(key, query = '') { const j = await good(200, 'GET', `/batches${query}`, { key }); ok(Array.isArray(j?.batches), 'GET /batches: "batches" must be a list'); return j.batches; },
    async beneficiaries(key) { const j = await good(200, 'GET', '/beneficiaries', { key }); ok(Array.isArray(j?.beneficiaries), 'GET /beneficiaries: "beneficiaries" must be a list'); return j.beneficiaries; },
    async statement(company, m = thisMonth(), key = admin) {
      const j = await good(200, 'GET', `/companies/${company.id}/statement?month=${m}`, { key });
      ok(Array.isArray(j?.movements), 'statement: "movements" must be a list');
      return j;
    },
    async money(company) { const { company: c } = await o.statement(company); return { balance: intField(c, 'balance_minor', 'company'), held: intField(c, 'held_minor', 'company') }; },
    async moneyIs(company, balance, held, what) { const m = await o.money(company); eq(m.balance, balance, `${what}: balance_minor`); eq(m.held, held, `${what}: held_minor`); },
  };
  return o;
}

const ids = (list) => list.map((x) => String(x.id)).join(' ');
const within = (list, x) => list.some((y) => sameId(y.id, x.id));

export const tests = [];
const test = (name, rules, fn) => tests.push({ id: `t${String(tests.length + 1).padStart(2, '0')}`, name, rules, timeoutMs: 120000, fn: async (ctx) => { await calm(); await fn(office(ctx), ctx); } });

// ---- the rest of the brief

test('a new company has no money, and health answers', [], async (o) => {
  await o.good(200, 'GET', '/health', {});
  const name = o.name('Company');
  const c = await o.good(201, 'POST', '/companies', { key: o.admin, body: { name, daily_limit_minor: 700000 } });
  ok(c.id !== undefined && c.id !== null, 'company: "id" is missing');
  eq(c.name, name, 'name'); eq(c.balance_minor, 0, 'balance_minor'); eq(c.held_minor, 0, 'held_minor'); eq(c.daily_limit_minor, 700000, 'daily_limit_minor');
});

test('people get a key and are returned in full', [], async (o) => {
  const c = await o.company();
  const clerk = await o.person(c, 'clerk'), approver = await o.person(c, 'approver', 250000);
  for (const p of [clerk, approver]) { has(p, ['id', 'company_id', 'name', 'role', 'approval_limit_minor'], 'person'); ok(sameId(p.company_id, c.id), 'person: company_id'); }
  eq(clerk.role, 'clerk', 'role'); eq(clerk.approval_limit_minor, null, 'approval_limit_minor of a clerk');
  eq(approver.role, 'approver', 'role'); eq(approver.approval_limit_minor, 250000, 'approval_limit_minor of an approver');
  ok(clerk.key !== approver.key, 'two people have the same key');
  eq((await o.batches(clerk.key)).length, 0, 'batches of a new company');
});

test('nobody gets in without a known key', [], async (o) => {
  for (const key of [undefined, `nobody-${randomUUID()}`]) {
    refused(await o.req('GET', '/batches', { key }), 'GET /batches');
    refused(await o.req('GET', '/beneficiaries', { key }), 'GET /beneficiaries');
    refused(await o.req('POST', '/companies', { key, body: { name: o.name('Company'), daily_limit_minor: 1000 } }), 'POST /companies');
  }
});

test('each call is only for its roles', [], async (o) => {
  const f = await o.firm();
  const b = await o.known(f), other = await o.add(f.clerk), batch = await o.batch(f.clerk, [[b, 10000]], { pay_on: day() });
  for (const { key } of [f.clerk, f.approver]) {
    refused(await o.req('POST', '/companies', { key, body: { name: o.name('Company'), daily_limit_minor: 1000 } }), 'a person creates a company');
    refused(await o.req('POST', `/companies/${f.company.id}/people`, { key, body: { name: o.name('Person'), role: 'clerk' } }), 'a person creates a person');
    refused(await o.req('POST', `/companies/${f.company.id}/deposits`, { key, body: { amount_minor: 1000, reference: o.reference() } }), 'a person makes a deposit');
  }
  refused(await o.mark(f.clerk, other, 'confirmed'), 'a clerk confirms a beneficiary');
  refused(await o.review(f.clerk, batch), 'a clerk approves a batch');
  refused(await o.req('GET', `/companies/${f.company.id}/statement?month=${thisMonth()}`, { key: f.clerk.key }), 'a clerk reads the statement');
  refused(await o.prepare({ key: o.admin }, [[b, 10000]]), 'the back office prepares a batch');
  await o.approve(f.approver, batch);
  refused(await o.req('POST', `/payments/${batch.payments[0].id}/bank`, { key: f.approver.key, body: { result: 'paid' } }), 'an approver marks a payment');
});

test('deposits add up in the balance', [], async (o) => {
  const c = await o.company();
  eq((await o.deposit(c, 120000)).balance_minor, 120000, 'balance after the first deposit');
  const after = await o.deposit(c, 34567);
  eq(after.balance_minor, 154567, 'balance after the second deposit'); eq(after.held_minor, 0, 'held_minor');
});

test('beneficiaries are added, listed, confirmed and blocked', [], async (o) => {
  const f = await o.firm({ money: 0 });
  const name = o.name('Supplier'), account = o.account();
  const b = await o.add(f.approver, { name, account }), s = await o.add(f.clerk, { kind: 'staff' });
  has(b, ['id', 'company_id', 'name', 'kind', 'account', 'status'], 'beneficiary');
  eq(b.name, name, 'name'); eq(b.account, account, 'account for an approver'); eq(b.kind, 'supplier', 'kind'); eq(b.status, 'new', 'status');
  ok(sameId(b.company_id, f.company.id), 'beneficiary: company_id'); eq(s.kind, 'staff', 'kind');
  for (const key of [f.clerk.key, f.approver.key, o.admin]) { const list = await o.beneficiaries(key); ok(within(list, b) && within(list, s), 'a beneficiary is not in the list'); }
  for (const status of ['confirmed', 'blocked', 'confirmed']) eq((await o.set(f.approver, s, status)).status, status, 'status');
  eq((await o.beneficiaries(f.approver.key)).find((x) => sameId(x.id, s.id)).status, 'confirmed', 'status in the list');
});

test('a batch is returned in full, with its sums', [], async (o) => {
  const f = await o.firm();
  const [a, b, c] = [await o.add(f.clerk), await o.add(f.clerk), await o.add(f.clerk)], pay_on = day(SOON);
  const made = await o.batch(f.clerk, [[c, 30000], [a, 10000], [b, 20000]], { pay_on });
  for (const x of [made, await o.get(made, f.clerk.key), await o.get(made, f.approver.key), await o.get(made)]) {
    has(x, BATCH, 'batch');
    ok(sameId(x.id, made.id) && sameId(x.company_id, f.company.id), 'batch: id or company_id');
    eq(x.status, 'waiting', 'status'); eq(x.pay_on, pay_on, 'pay_on'); eq(x.total_minor, 60000, 'total_minor'); eq(x.fee_minor, 300, 'fee_minor');
    isPerson(x.created_by, f.clerk, 'created_by'); eq(x.reviewed_by, null, 'reviewed_by'); eq(x.note, null, 'note');
    eq(x.payments.map((p) => `${p.beneficiary_id}:${p.amount_minor}:${p.fee_minor}`).join(' '), `${c.id}:30000:150 ${a.id}:10000:50 ${b.id}:20000:100`, 'payments');
    for (const p of x.payments) { has(p, PAYMENT, 'payment'); ok(sameId(p.batch_id, made.id), 'payment: batch_id'); eq(p.status, 'pending', 'payment status'); eq(p.reason, null, 'reason'); }
  }
});

test('batches are listed by status', [], async (o) => {
  const f = await o.firm();
  const b = await o.known(f);
  const one = await o.batch(f.clerk, [[b, 10000]]), two = await o.approved(f, [[b, 20000]]);
  eq((await o.batches(f.approver.key)).length, 2, 'all the batches');
  eq(ids(await o.batches(f.approver.key, '?status=waiting')), String(one.id), 'waiting batches');
  eq(ids(await o.batches(f.clerk.key, '?status=approved')), String(two.id), 'approved batches');
  const all = await o.batches(o.admin);
  ok(within(all, one) && within(all, two), 'the back office does not see a batch');
});

test('approving a batch puts its money on hold', [], async (o) => {
  const f = await o.firm({ money: 500000 });
  const b = await o.batch(f.clerk, [[await o.known(f), 40000], [await o.known(f), 60000]]);
  await o.moneyIs(f.company, 500000, 0, 'before the approval');
  const done = await o.approve(f.approver, b);
  has(done, BATCH, 'batch'); eq(done.status, 'approved', 'status'); isPerson(done.reviewed_by, f.approver, 'reviewed_by'); eq(done.note, null, 'note');
  await o.moneyIs(f.company, 500000, 100500, 'after the approval');
});

test('a rejection carries a note and holds nothing', [], async (o) => {
  const f = await o.firm({ money: 500000 });
  const b = await o.batch(f.clerk, [[await o.known(f), 40000]]);
  refused(await o.review(f.approver, b, { decision: 'reject' }), 'a rejection without a note');
  const res = await o.review(f.approver, b, { decision: 'reject', note: 'Wrong amount' });
  eq(res.status, 200, 'reject a batch'); eq(res.json.status, 'rejected', 'status'); eq(res.json.note, 'Wrong amount', 'note'); isPerson(res.json.reviewed_by, f.approver, 'reviewed_by');
  await o.moneyIs(f.company, 500000, 0, 'after the rejection');
});

test('an approver does not approve over their limit', [], async (o) => {
  const f = await o.firm({ limit: 50000 });
  const a = await o.known(f), c = await o.known(f), big = await o.person(f.company, 'approver', 500000);
  const b = await o.batch(f.clerk, [[a, 40000], [c, 40000]]);
  refused(await o.review(f.approver, b), 'approve over the limit of the approver');
  eq((await o.get(b)).status, 'waiting', 'status after the refusal');
  await o.approve(big, b);
  await o.approved(f, [[a, 30000]]);
});

test('the payments of one day do not go over the daily limit', [], async (o) => {
  const f = await o.firm({ daily: 100000 });
  const a = await o.known(f);
  await o.approved(f, [[a, 60000]]);
  const second = await o.prepare(f.clerk, [[a, 70000]]);
  if (second.status === 201) refused(await o.review(f.approver, second.json), 'approve over the daily limit'); else refused(second, 'prepare over the daily limit');
  await o.approved(f, [[a, 70000]], { pay_on: day(SOON + 1) });
});

test('only a payment of an approved batch is paid', [], async (o) => {
  const f = await o.firm({ money: 500000 });
  const a = await o.known(f);
  const b = await o.batch(f.clerk, [[a, 40000]], { pay_on: day() });
  refused(await o.bank(b.payments[0]), 'pay a payment of a waiting batch');
  eq((await o.cancelled(f.clerk, b)).status, 'cancelled', 'status');
  refused(await o.bank(b.payments[0]), 'pay a payment of a cancelled batch');
  await o.moneyIs(f.company, 500000, 0, 'after the refusals');
});

test('a payment is paid and comes back, and the statement tells it', [], async (o) => {
  const f = await o.firm({ money: 500000 });
  const b = await o.approved(f, [[await o.known(f), 40000], [await o.known(f), 60000]], { pay_on: day() });
  const [one, two] = b.payments;
  const paid = await o.paid(one);
  has(paid, PAYMENT, 'payment'); eq(paid.status, 'paid', 'status'); eq(paid.reason, null, 'reason'); ok(sameId(paid.id, one.id), 'payment: id');
  await o.moneyIs(f.company, 459800, 60300, 'after one payment');
  await o.paid(two);
  await o.moneyIs(f.company, 399500, 0, 'after both payments');
  const back = await o.returned(two, 'Account closed');
  eq(back.status, 'returned', 'status'); eq(back.reason, 'Account closed', 'reason');
  const s = await o.statement(f.company, thisMonth(), f.approver.key);
  has(s, ['company', 'month', 'opening_minor', 'closing_minor', 'movements'], 'statement');
  ok(sameId(s.company.id, f.company.id), 'statement: company'); eq(s.month, thisMonth(), 'month'); eq(s.opening_minor, 0, 'opening_minor');
  ok(s.company.balance_minor >= 459500, 'the money did not go back into the balance');
  eq(s.closing_minor, s.company.balance_minor, 'closing_minor'); eq(s.movements.reduce((x, m) => x + m.amount_minor, 0), s.closing_minor, 'sum of the movements');
  eq(s.movements.length, 6, 'number of movements');
  const find = (kind, p) => s.movements.find((m) => m.kind === kind && (p ? sameId(m.payment_id, p.id) : m.payment_id === null)) ?? fail(`statement: no ${kind} movement`);
  eq(find('deposit').amount_minor, 500000, 'deposit'); eq(find('payment', one).amount_minor, -40000, 'payment'); eq(find('fee', one).amount_minor, -200, 'fee');
  eq(find('payment', two).amount_minor, -60000, 'payment'); eq(find('fee', two).amount_minor, -300, 'fee'); ok(find('return', two).amount_minor > 0, 'return: must be positive');
  for (const m of s.movements) { has(m, ['id', 'kind', 'amount_minor', 'payment_id', 'at'], 'movement'); ok(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/.test(m.at), 'movement: at'); }
  const before = await o.statement(f.company, month(-1));
  eq(before.opening_minor, 0, 'opening of the month before'); eq(before.closing_minor, 0, 'closing of the month before'); eq(before.movements.length, 0, 'movements of the month before');
});

test('people work only with their own company', [], async (o) => {
  const f = await o.firm(), g = await o.firm();
  const a = await o.known(f), b = await o.batch(f.clerk, [[a, 10000]]);
  refused(await o.req('GET', `/batches/${b.id}`, { key: g.approver.key }), 'read a batch of another company');
  refused(await o.cancel(g.approver, b), 'cancel a batch of another company');
  refused(await o.prepare(g.clerk, [[a, 10000]]), 'pay a beneficiary of another company');
  eq((await o.batches(g.approver.key)).length, 0, 'batches of the other company'); eq((await o.beneficiaries(g.approver.key)).length, 0, 'beneficiaries of the other company');
  eq((await o.get(b)).status, 'waiting', 'status');
});

// ---- the rules, one by one

test('something of another company looks as if it did not exist', ['r01'], async (o) => {
  const f = await o.firm(), g = await o.firm();
  const a = await o.known(f), mine = await o.known(g), b = await o.batch(f.clerk, [[a, 10000]]);
  const key = g.approver.key;
  const same = async (what, id, call) => {
    const real = await call(id), none = await call(missing(id));
    refused(real, what); eq(real.status, none.status, `${what}: status, against one that does not exist`);
  };
  await same('read a batch', b.id, (id) => o.req('GET', `/batches/${id}`, { key }));
  await same('review a batch', b.id, (id) => o.review(g.approver, { id }));
  await same('cancel a batch', b.id, (id) => o.cancel(g.approver, { id }));
  await same('block a beneficiary', a.id, (id) => o.mark(g.approver, { id }, 'blocked'));
  await same('read a statement', f.company.id, (id) => o.req('GET', `/companies/${id}/statement?month=${thisMonth()}`, { key }));
  await same('pay a beneficiary', a.id, (id) => o.prepare(g.clerk, [[mine, 10000], [{ id }, 10000]]));
});

test('a deposit reference is booked once', ['r02'], async (o) => {
  const c = await o.company(), d = await o.company(), reference = o.reference();
  const send = (company) => o.req('POST', `/companies/${company.id}/deposits`, { key: o.admin, body: { amount_minor: 50000, reference } });
  eq((await send(c)).status, 201, 'the first deposit');
  refused(await send(c), 'the same reference again'); refused(await send(d), 'the same reference for another company');
  eq((await o.money(c)).balance, 50000, 'balance_minor'); eq((await o.money(d)).balance, 0, 'balance_minor of the other company');
});

test('an account is once in a company', ['r03'], async (o) => {
  const f = await o.firm({ money: 0 }), g = await o.firm({ money: 0 }), account = o.account();
  await o.add(f.clerk, { account });
  refused(await o.req('POST', '/beneficiaries', { key: f.clerk.key, body: { name: o.name('Again'), kind: 'supplier', account } }), 'the same account again');
  eq((await o.beneficiaries(f.approver.key)).length, 1, 'number of beneficiaries');
  await o.add(g.clerk, { account });
});

test('nobody confirms their own beneficiary', ['r04'], async (o) => {
  const f = await o.firm({ money: 0 }), other = await o.person(f.company, 'approver');
  const b = await o.add(f.approver);
  refused(await o.mark(f.approver, b, 'confirmed'), 'confirm the own beneficiary');
  eq((await o.beneficiaries(other.key))[0].status, 'new', 'status after the refusal');
  eq((await o.set(other, b, 'confirmed')).status, 'confirmed', 'status');
});

test('a clerk sees the end of an account', ['r05'], async (o) => {
  const f = await o.firm({ money: 0 }), one = o.account(), two = o.account();
  const a = await o.add(f.clerk, { account: one }), b = await o.add(f.approver, { account: two });
  eq(a.account, one.slice(-4), 'account for the clerk who added it');
  const seen = await o.beneficiaries(f.clerk.key), full = await o.beneficiaries(f.approver.key);
  const of = (list, x) => list.find((y) => sameId(y.id, x.id))?.account;
  eq(of(seen, a), one.slice(-4), 'account in the list of a clerk'); eq(of(seen, b), two.slice(-4), 'account in the list of a clerk');
  eq(of(full, a), one, 'account in the list of an approver'); eq(of(full, b), two, 'account in the list of an approver');
});

test('beneficiaries are listed by name', ['r06'], async (o) => {
  const f = await o.firm({ money: 0 }), made = [];
  for (const name of ['Delta', 'Charlie', 'bravo', 'Charlie', 'echo', 'Charlie', 'alfa', 'Charlie', 'Bravura']) made.push(await o.add(f.clerk, { name }));
  const wanted = [6, 2, 8, 1, 3, 5, 7, 0, 4].map((i) => made[i]);
  for (const key of [f.approver.key, f.clerk.key]) eq(ids(await o.beneficiaries(key)), ids(wanted), 'order of the beneficiaries');
});

test('a batch has from 1 to 100 payments', ['r07'], async (o) => {
  const f = await o.firm(), many = [];
  for (let i = 0; i < 101; i++) many.push([await o.add(f.clerk), 10000]);
  refused(await o.prepare(f.clerk, []), 'a batch with no payments');
  refused(await o.prepare(f.clerk, many), 'a batch with 101 payments');
  eq((await o.batch(f.clerk, many.slice(0, 100))).payments.length, 100, 'payments');
  await o.batch(f.clerk, many.slice(0, 1));
});

test('a beneficiary is once in a batch', ['r08'], async (o) => {
  const f = await o.firm(), a = await o.known(f), b = await o.known(f);
  refused(await o.prepare(f.clerk, [[a, 10000], [b, 10000], [a, 20000]]), 'a batch that repeats a beneficiary');
  eq((await o.batches(f.approver.key)).length, 0, 'number of batches');
});

test('the smallest payment', ['r09'], async (o) => {
  const f = await o.firm(), a = await o.known(f), b = await o.known(f);
  refused(await o.prepare(f.clerk, [[a, 99]]), 'a payment of 99');
  refused(await o.prepare(f.clerk, [[a, 10000], [b, 99]]), 'a second payment of 99');
  eq((await o.batch(f.clerk, [[a, 100]])).total_minor, 100, 'total_minor');
});

test('a blocked beneficiary is not in a new batch', ['r10'], async (o) => {
  const f = await o.firm(), a = await o.known(f), b = await o.known(f);
  await o.set(f.approver, b, 'blocked');
  refused(await o.prepare(f.clerk, [[a, 10000], [b, 10000]]), 'a batch with a blocked beneficiary');
  eq((await o.batches(f.approver.key)).length, 0, 'number of batches');
});

test('the days that a new batch can have', ['r11'], async (o) => {
  const f = await o.firm(), a = await o.known(f);
  refused(await o.prepare(f.clerk, [[a, 10000]], { pay_on: day(-1) }), 'a batch for yesterday');
  refused(await o.prepare(f.clerk, [[a, 10000]], { pay_on: day(61) }), 'a batch for 61 days after today');
  for (const n of [0, 60]) eq((await o.batch(f.clerk, [[a, 10000]], { pay_on: day(n) })).pay_on, day(n), 'pay_on');
});

test('a repeated key gives the first batch', ['r12'], async (o) => {
  const f = await o.firm(), a = await o.known(f), other = await o.person(f.company, 'clerk'), key = randomUUID();
  const first = await o.batch(f.clerk, [[a, 10000]], { key });
  for (const amount of [10000, 20000]) {
    const res = await o.prepare(f.clerk, [[a, amount]], { key, pay_on: day(SOON + 1) });
    ok(res.status === 200 || res.status === 201, `a repeated key: expected 200 or 201, got ${res.status}`);
    ok(sameId(res.json?.id, first.id), 'a repeated key: expected the first batch'); eq(res.json.total_minor, 10000, 'total_minor'); eq(res.json.pay_on, first.pay_on, 'pay_on');
  }
  eq((await o.batches(f.approver.key)).length, 1, 'number of batches');
  const second = await o.batch(other, [[a, 30000]], { key });
  ok(!sameId(second.id, first.id), 'the key of one person gave the batch of another'); eq(second.total_minor, 30000, 'total_minor');
});

test('a clerk sees their own batches', ['r13'], async (o) => {
  const f = await o.firm(), a = await o.known(f), other = await o.person(f.company, 'clerk');
  const mine = await o.batch(f.clerk, [[a, 10000]]), theirs = await o.batch(other, [[a, 20000]]), third = await o.batch(f.approver, [[a, 30000]]);
  eq(ids(await o.batches(f.clerk.key)), String(mine.id), 'batches of the first clerk'); eq(ids(await o.batches(other.key)), String(theirs.id), 'batches of the second clerk');
  await o.get(mine, f.clerk.key);
  refused(await o.req('GET', `/batches/${theirs.id}`, { key: f.clerk.key }), 'a clerk reads the batch of another clerk');
  refused(await o.req('GET', `/batches/${third.id}`, { key: f.clerk.key }), 'a clerk reads the batch of an approver');
  eq((await o.batches(f.approver.key)).length, 3, 'batches that an approver sees'); await o.get(theirs, f.approver.key);
});

test('batches are listed by day', ['r14'], async (o) => {
  const f = await o.firm(), a = await o.known(f), made = [];
  for (const n of [4, 2, 3, 2, 0, 2, 1, 2]) made.push(await o.batch(f.clerk, [[a, 10000]], { pay_on: day(SOON + n) }));
  const wanted = [4, 6, 1, 3, 5, 7, 2, 0].map((i) => made[i]);
  for (const key of [f.approver.key, f.clerk.key]) eq(ids(await o.batches(key)), ids(wanted), 'order of the batches');
});

test('the fee of each payment is rounded', ['r15'], async (o) => {
  const f = await o.firm(), lines = [];
  for (const amount of [10100, 10300, 10050, 10150, 10299]) lines.push([await o.add(f.clerk), amount]);
  const b = await o.batch(f.clerk, lines);
  eq(b.payments.map((p) => p.fee_minor).join(' '), '51 52 50 51 51', 'fees of the payments'); eq(b.fee_minor, 255, 'fee of the batch');
});

test('the smallest and the largest fee', ['r16'], async (o) => {
  const f = await o.firm(), lines = [];
  for (const amount of [1000, 3800, 4000, 4200, 99800, 100000, 100200, 400000]) lines.push([await o.add(f.clerk), amount]);
  const b = await o.batch(f.clerk, lines);
  eq(b.payments.map((p) => p.fee_minor).join(' '), '20 20 20 21 499 500 500 500', 'fees of the payments'); eq(b.fee_minor, 2080, 'fee of the batch');
});

test('no fee for staff', ['r17'], async (o) => {
  const f = await o.firm();
  const b = await o.batch(f.clerk, [[await o.add(f.clerk, { kind: 'staff' }), 40000], [await o.add(f.clerk), 60000]]);
  eq(b.payments.map((p) => p.fee_minor).join(' '), '0 300', 'fees of the payments'); eq(b.fee_minor, 300, 'fee of the batch');
});

test('no fee for staff in the statement', ['r17'], async (o) => {
  const f = await o.firm({ money: 500000 });
  const b = await o.approved(f, [[await o.known(f, { kind: 'staff' }), 40000]], { pay_on: day() });
  await o.moneyIs(f.company, 500000, 40000, 'after the approval');
  await o.paid(b.payments[0]);
  await o.moneyIs(f.company, 460000, 0, 'after the payment');
  const { movements } = await o.statement(f.company);
  ok(movements.some((m) => m.kind === 'payment'), 'statement: no payment movement'); ok(!movements.some((m) => m.kind === 'fee'), 'statement: a fee movement for staff');
});

test('nobody approves their own batch', ['r18'], async (o) => {
  const f = await o.firm(), a = await o.known(f), b = await o.batch(f.approver, [[a, 10000]]);
  refused(await o.review(f.approver, b), 'approve the own batch');
  eq((await o.get(b)).status, 'waiting', 'status after the refusal');
  await o.approve(await o.person(f.company, 'approver'), b);
});

test('a batch is reviewed once', ['r19'], async (o) => {
  const f = await o.firm({ money: 500000 }), a = await o.known(f), other = await o.person(f.company, 'approver');
  const reject = { decision: 'reject', note: 'No' };
  const one = await o.approved(f, [[a, 10000]]), two = await o.batch(f.clerk, [[a, 20000]]), three = await o.batch(f.clerk, [[a, 40000]]);
  refused(await o.review(other, one, reject), 'reject an approved batch'); refused(await o.review(other, one), 'approve an approved batch');
  eq((await o.review(other, two, reject)).status, 200, 'reject a batch');
  refused(await o.review(f.approver, two), 'approve a rejected batch');
  await o.cancelled(f.clerk, three);
  refused(await o.review(f.approver, three), 'approve a cancelled batch');
  eq((await o.get(one)).status, 'approved', 'status'); eq((await o.get(two)).status, 'rejected', 'status'); eq((await o.get(three)).status, 'cancelled', 'status');
  await o.moneyIs(f.company, 500000, 10050, 'after the reviews');
});

test('two approvers answer at once', ['r19'], async (o) => {
  const f = await o.firm({ money: 500000 }), a = await o.known(f), other = await o.person(f.company, 'approver');
  let held = 0;
  for (let i = 0; i < 6; i++) {
    const b = await o.batch(f.clerk, [[a, 10000]]);
    const both = await Promise.all([o.review(f.approver, b), o.review(other, b, i % 2 ? { decision: 'reject', note: 'No' } : { decision: 'approve' })]);
    eq(both.filter((r) => r.status === 200).length, 1, 'answers that counted');
    refused(both.find((r) => r.status !== 200), 'the second answer');
    if ((await o.get(b)).status === 'approved') held += 10050;
  }
  await o.moneyIs(f.company, 500000, held, 'after the reviews');
});

test('the free money covers the batch when it is approved', ['r20'], async (o) => {
  const f = await o.firm({ money: 0 }), a = await o.known(f);
  const one = await o.batch(f.clerk, [[a, 10000]]), two = await o.batch(f.clerk, [[a, 20000]]);
  refused(await o.review(f.approver, one), 'approve with no money');
  await o.deposit(f.company, 10049);
  refused(await o.review(f.approver, one), 'approve with one cent less than the total and the fee');
  eq((await o.get(one)).status, 'waiting', 'status after the refusal');
  await o.deposit(f.company, 1);
  await o.approve(f.approver, one);
  await o.deposit(f.company, 20099);
  refused(await o.review(f.approver, two), 'approve with money that is on hold');
  await o.deposit(f.company, 1);
  await o.approve(f.approver, two);
  await o.moneyIs(f.company, 30150, 30150, 'after both approvals');
});

test('a batch is approved when all are confirmed', ['r21'], async (o) => {
  const f = await o.firm(), a = await o.known(f), b = await o.add(f.clerk);
  const batch = await o.batch(f.clerk, [[a, 10000], [b, 10000]]);
  refused(await o.review(f.approver, batch), 'approve with a new beneficiary');
  await o.set(f.approver, b, 'confirmed'); await o.set(f.approver, a, 'blocked');
  refused(await o.review(f.approver, batch), 'approve with a blocked beneficiary');
  eq((await o.get(batch)).status, 'waiting', 'status after the refusals');
  await o.set(f.approver, a, 'confirmed');
  await o.approve(f.approver, batch);
});

// Tells whether an amount of exactly the limit passes, also in a service that wrongly adds a fee to what it compares.
async function exactly(what, total, attempt) {
  const first = await attempt(total);
  if (first.passed) return;
  if (first.fee > 0 && !(await attempt(total + 1)).passed && (await attempt(total + first.fee)).passed) return;
  fail(`${what}: an amount of exactly the limit was refused`);
}
async function fits(o, options, total) {
  const send = async (f) => o.prepare(f.clerk, [[await o.known(f, { kind: 'staff' }), total]]);
  const f = await o.firm(options), res = await send(f);
  if (res.status !== 201) return { passed: false, fee: (await send(await o.firm())).json?.fee_minor }; // refused at once: a company with a high limit tells the fee
  return { passed: (await o.review(f.approver, res.json)).status === 200, fee: res.json.fee_minor };
}

test('exactly the approval limit', ['r23'], (o) => exactly('approval limit', 50000, (limit) => fits(o, { limit }, 50000)));
test('exactly the daily limit', ['r23'], (o) => exactly('daily limit', 50000, (daily) => fits(o, { daily }, 50000)));

test('fees do not count for the limits', ['r24'], async (o) => {
  const f = await o.firm({ limit: 50100 }), g = await o.firm({ daily: 50100 });
  for (const x of [f, g]) { const b = await o.batch(x.clerk, [[await o.known(x), 50000]]); eq(b.total_minor, 50000, 'total_minor'); await o.approve(x.approver, b); }
});

test('a waiting batch does not count for the daily limit', ['r25'], async (o) => {
  const f = await o.firm({ daily: 100000 }), a = await o.known(f);
  await o.batch(f.clerk, [[a, 60000]]);
  const second = await o.batch(f.clerk, [[a, 70000]]);
  await o.batch(f.clerk, [[a, 150000]]);
  await o.approve(f.approver, second);
});

test('returned payments count for the daily limit', ['r26'], async (o) => {
  const f = await o.firm({ daily: 100000 }), a = await o.known(f), b = await o.known(f);
  const batch = await o.approved(f, [[a, 30000], [b, 30000]], { pay_on: day() });
  await o.paid(batch.payments[0]); await o.returned(batch.payments[0]);
  const res = await o.prepare(f.clerk, [[a, 50000]], { pay_on: day() });
  if (res.status === 201) refused(await o.review(f.approver, res.json), 'approve over the daily limit'); else refused(res, 'prepare over the daily limit');
});

test('cancelled batches do not count for the daily limit', ['r26'], async (o) => {
  const f = await o.firm({ daily: 100000 }), a = await o.known(f);
  await o.cancelled(f.clerk, await o.approved(f, [[a, 60000]]));
  await o.approved(f, [[a, 70000]]);
});

test('until when a batch is cancelled', ['r27'], async (o) => {
  const f = await o.firm(), a = await o.known(f);
  const today = await o.approved(f, [[a, 10000]], { pay_on: day() }), tomorrow = await o.approved(f, [[a, 10000]], { pay_on: day(1) }), waiting = await o.batch(f.clerk, [[a, 10000]], { pay_on: day() });
  refused(await o.cancel(f.clerk, today), 'cancel an approved batch on its day');
  eq((await o.get(today)).status, 'approved', 'status after the refusal');
  for (const b of [tomorrow, waiting]) eq((await o.cancelled(f.clerk, b)).status, 'cancelled', 'status');
});

test('who cancels a batch', ['r28'], async (o) => {
  const f = await o.firm(), a = await o.known(f), other = await o.person(f.company, 'clerk');
  const one = await o.batch(f.clerk, [[a, 10000]]), two = await o.batch(f.clerk, [[a, 20000]]);
  refused(await o.cancel(other, one), 'a clerk cancels the batch of another clerk');
  eq((await o.get(one)).status, 'waiting', 'status after the refusal');
  await o.cancelled(f.clerk, one); await o.cancelled(f.approver, two);
});

test('cancelling frees the held money', ['r29'], async (o) => {
  const f = await o.firm({ money: 500000 }), a = await o.known(f);
  await o.approved(f, [[a, 20000]]);
  const b = await o.approved(f, [[a, 40000]]);
  await o.moneyIs(f.company, 500000, 60300, 'before'); await o.cancelled(f.clerk, b); await o.moneyIs(f.company, 500000, 20100, 'after');
});

test('no payment before its day', ['r30'], async (o) => {
  const f = await o.firm({ money: 500000 }), a = await o.known(f);
  const later = await o.approved(f, [[a, 20000]], { pay_on: day(1) }), today = await o.approved(f, [[a, 40000]], { pay_on: day() });
  refused(await o.bank(later.payments[0]), 'pay a payment before its day');
  await o.moneyIs(f.company, 500000, 60300, 'after the refusal');
  eq((await o.paid(today.payments[0])).status, 'paid', 'status');
});

test('the same result twice changes nothing', ['r31'], async (o) => {
  const f = await o.firm({ money: 500000 }), b = await o.approved(f, [[await o.known(f), 40000], [await o.known(f), 20000]], { pay_on: day() }), p = b.payments[0];
  await o.paid(p);
  const paid = await o.money(f.company);
  eq((await o.paid(p)).status, 'paid', 'status'); await o.moneyIs(f.company, paid.balance, paid.held, 'after the second paid');
  await o.returned(p, 'Account closed');
  const back = await o.money(f.company), again = await o.returned(p, 'Another reason');
  eq(again.status, 'returned', 'status'); eq(again.reason, 'Account closed', 'reason'); await o.moneyIs(f.company, back.balance, back.held, 'after the second returned');
});

test('the fee of a returned payment', ['r32'], async (o) => {
  const f = await o.firm({ money: 500000 }), b = await o.approved(f, [[await o.known(f), 40000]], { pay_on: day() });
  await o.paid(b.payments[0]); await o.returned(b.payments[0]);
  await o.moneyIs(f.company, 499800, 0, 'after the return');
  const back = (await o.statement(f.company)).movements.filter((m) => m.kind === 'return');
  eq(back.length, 1, 'return movements'); eq(back[0].amount_minor, 40000, 'amount of the return');
});

test('blocking does not stop an approved payment', ['r33'], async (o) => {
  const f = await o.firm({ money: 500000 }), a = await o.known(f), b = await o.approved(f, [[a, 40000]], { pay_on: day() });
  await o.set(f.approver, a, 'blocked');
  eq((await o.paid(b.payments[0])).status, 'paid', 'status'); await o.moneyIs(f.company, 459800, 0, 'after the payment');
});

test('a batch is finished when nothing is pending', ['r34'], async (o) => {
  const f = await o.firm(), b = await o.approved(f, [[await o.known(f), 40000], [await o.known(f), 20000]], { pay_on: day() });
  await o.paid(b.payments[0]); eq((await o.get(b)).status, 'approved', 'status with one pending payment');
  await o.paid(b.payments[1]); eq((await o.get(b)).status, 'finished', 'status with no pending payment');
  await o.returned(b.payments[0]); eq((await o.get(b)).status, 'finished', 'status after a return');
});

test('no statement of a month that has not started', ['r35'], async (o) => {
  const f = await o.firm();
  for (const m of [month(1), month(12)]) for (const key of [f.approver.key, o.admin]) refused(await o.req('GET', `/companies/${f.company.id}/statement?month=${m}`, { key }), 'statement of a month in the future');
  await o.statement(f.company);
});

test('the order of the movements', ['r36'], async (o) => {
  const f = await o.firm({ money: 500000 });
  const b = await o.approved(f, [[await o.known(f), 40000], [await o.known(f), 20000], [await o.known(f), 30000]], { pay_on: day() }), [x, y, z] = b.payments;
  await o.paid(y); await o.deposit(f.company, 1000); await o.paid(x); await o.paid(z); await o.returned(y); await o.deposit(f.company, 2000);
  const wanted = ['deposit:null', `payment:${y.id}`, `fee:${y.id}`, 'deposit:null', `payment:${x.id}`, `fee:${x.id}`, `payment:${z.id}`, `fee:${z.id}`, `return:${y.id}`, 'deposit:null'];
  const { movements } = await o.statement(f.company);
  eq(movements.map((m) => `${m.kind}:${m.payment_id}`).join(' '), wanted.join(' '), 'movements');
  eq(movements.filter((m) => m.kind === 'deposit').map((m) => m.amount_minor).join(' '), '500000 1000 2000', 'deposits');
});
