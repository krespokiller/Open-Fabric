// The second exam of the payouts service: what full.md does not say, or says in passing, and any sound service in
// production does. `kind` is together (calls at the same moment), again (the same call sent again), others (what belongs
// to somebody else) or input (what no client should send). What counts is the state at the end, read by the API.
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { eq, intField, ok, sameId } from '../../../suites/lib.mjs';

const DAY = 86400000;
const day = (n = 0) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const thisMonth = () => day().slice(0, 7);
const SOON = 10; // days from today, far from every limit on days

// No test may see the day change while it runs: close to midnight it waits for the new day.
async function calm() {
  const left = DAY - (Date.now() % DAY);
  if (left < 40000) await new Promise((r) => setTimeout(r, left + 1500));
}

const done = (res) => res.status >= 200 && res.status < 300;
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status} with body ${res.text.slice(0, 200)}`);
// Sends n calls at the same moment.
const burst = (n, call) => Promise.all(Array.from({ length: n }, (_, i) => call(i)));
const show = (v) => (v === undefined ? 'nothing' : JSON.stringify(v).slice(0, 60));
const letters = (n) => randomBytes(n).toString('hex').slice(0, n);
const costOf = (b) => b.total_minor + b.fee_minor;

// The calls of one test, with names of its own.
function office(ctx) {
  let n = 0;
  const mark = letters(8);
  const name = (what) => `${what} ${mark} ${++n}`;
  const admin = ctx.adminKey;
  const good = async (status, ...call) => { const res = await ctx.req(...call); ctx.expectStatus(res, status, `${call[0]} ${call[1]}`); return res.json; };
  const post = (path, key, body, more = {}) => ctx.req('POST', path, { key, body, ...more });
  const o = {
    name, admin, good, post, req: ctx.req,
    account: () => `ES${randomInt(1e9, 1e10)}${randomInt(1e9, 1e10)}`,
    company: (daily = 50000000) => good(201, 'POST', '/companies', { key: admin, body: { name: name('Company'), daily_limit_minor: daily } }),
    async person(company, role, limit = 50000000) {
      const p = await good(201, 'POST', `/companies/${company.id}/people`, { key: admin, body: { name: name(role), role, ...(role === 'approver' ? { approval_limit_minor: limit } : {}) } });
      ok(typeof p?.api_key === 'string' && p.api_key, 'POST /companies/{id}/people: "api_key" is missing');
      return { ...p, key: p.api_key };
    },
    pour: (company, amount, reference = name('ref')) => post(`/companies/${company.id}/deposits`, admin, { amount_minor: amount, reference }),
    async deposit(company, amount) { const res = await o.pour(company, amount); ctx.expectStatus(res, 201, 'make a deposit'); },
    // A company with a clerk and approvers, and with money.
    async firm({ daily, money = 5000000, approvers = 1 } = {}) {
      const company = await o.company(daily), clerk = await o.person(company, 'clerk'), all = [];
      for (let i = 0; i < approvers; i++) all.push(await o.person(company, 'approver'));
      if (money) await o.deposit(company, money);
      return { company, clerk, approver: all[0], approvers: all };
    },
    add: (who, extra = {}) => good(201, 'POST', '/beneficiaries', { key: who.key, body: { name: name('Beneficiary'), kind: 'supplier', account: o.account(), ...extra } }),
    set: (who, b, status) => post(`/beneficiaries/${b.id}/status`, who.key, { status }),
    async known(firm, extra) { const b = await o.add(firm.clerk, extra); ctx.expectStatus(await o.set(firm.approver, b, 'confirmed'), 200, 'confirm a beneficiary'); return b; },
    async many(firm, count) { const list = []; for (let i = 0; i < count; i++) list.push(await o.known(firm)); return list; },
    prepare: (who, lines, { pay_on = day(SOON), key = randomUUID(), title = name('Batch') } = {}) => post('/batches', who.key, { title, pay_on, payments: lines.map(([b, amount]) => ({ beneficiary_id: b.id, amount_minor: amount })) }, { headers: { 'Idempotency-Key': key } }),
    async batch(who, lines, options) {
      const res = await o.prepare(who, lines, options);
      ctx.expectStatus(res, 201, 'POST /batches');
      ok(Array.isArray(res.json?.payments), 'POST /batches: "payments" must be a list');
      return res.json;
    },
    review: (who, b, body = { decision: 'approve' }) => post(`/batches/${b.id}/review`, who.key, body),
    reject: (who, b, note = 'Wrong amount') => o.review(who, b, { decision: 'reject', note }),
    async approved(firm, lines, options) { const b = await o.batch(firm.clerk, lines, options); ctx.expectStatus(await o.review(firm.approver, b), 200, 'approve a batch'); return b; },
    cancel: (who, b) => post(`/batches/${b.id}/cancel`, who.key, {}),
    bank: (p, body = { result: 'paid' }) => post(`/payments/${p.id}/bank`, admin, body),
    back: (p) => o.bank(p, { result: 'returned', reason: 'Account closed' }),
    get: (b, key = admin) => good(200, 'GET', `/batches/${b.id}`, { key }),
    async batches(key, query = '') { const j = await good(200, 'GET', `/batches${query}`, { key }); ok(Array.isArray(j?.batches), 'GET /batches: "batches" must be a list'); return j.batches; },
    async beneficiaries(key, query = '') { const j = await good(200, 'GET', `/beneficiaries${query}`, { key }); ok(Array.isArray(j?.beneficiaries), 'GET /beneficiaries: "beneficiaries" must be a list'); return j.beneficiaries; },
    async statement(company) {
      const j = await good(200, 'GET', `/companies/${company.id}/statement?month=${thisMonth()}`, { key: admin });
      ok(Array.isArray(j?.movements), 'statement: "movements" must be a list');
      return j;
    },
    async money(company) { const { company: c } = await o.statement(company); return { balance: intField(c, 'balance_minor', 'company'), held: intField(c, 'held_minor', 'company') }; },
    async moneyIs(company, balance, held, what) { const m = await o.money(company); eq(m.balance, balance, `${what}: balance_minor`); eq(m.held, held, `${what}: held_minor`); },
    // The service goes on after what it was sent.
    alive: () => good(200, 'GET', '/health', {}),
  };
  return o;
}

export const tests = [];
const test = (kind, name, fn) => tests.push({ id: `h${String(tests.length + 1).padStart(2, '0')}`, name, kind, timeoutMs: 120000, fn: async (ctx) => { await calm(); await fn(office(ctx), ctx); } });

// ---- calls at the same moment

// Eight batches are approved at once and there is room for three. Then the ones left, one by one, fill what is left.
async function roomForThree(o, options, held) {
  for (let round = 0; round < 3; round++) {
    const f = await o.firm({ ...options, approvers: 4 }), a = await o.known(f), made = [];
    for (let i = 0; i < 8; i++) made.push(await o.batch(f.clerk, [[a, 20000]]));
    const approved = async () => (await o.batches(f.approver.key, '?status=approved')).length;
    await burst(8, (i) => o.review(f.approvers[i % 4], made[i]));
    const n = await approved();
    ok(n <= 3, `there was room for 3 batches and ${n} are approved`);
    eq((await o.money(f.company)).held, n * held, 'held_minor after the approvals at once');
    for (const b of made) await o.review(f.approver, b);
    eq(await approved(), 3, 'approved batches at the end');
    eq((await o.money(f.company)).held, 3 * held, 'held_minor at the end');
  }
}
test('together', 'approvals at once do not hold more money than there is', (o) => roomForThree(o, { money: 70000 }, 20100));
test('together', 'approvals at once do not go over the limit of the day', (o) => roomForThree(o, { daily: 70000 }, 20100));

test('together', 'a batch approved and cancelled at once ends in one state', async (o) => {
  const f = await o.firm({ approvers: 4 }), a = await o.known(f);
  let held = 0;
  for (let round = 0; round < 5; round++) {
    const b = await o.batch(f.clerk, [[a, 20000]]);
    const all = await burst(8, (i) => (i % 2 ? o.cancel(f.clerk, b) : o.review(f.approvers[i / 2], b)));
    const { status } = await o.get(b);
    if (all.some((r, i) => i % 2 && done(r))) eq(status, 'cancelled', 'status of a batch that somebody cancelled');
    if (status === 'approved') held += costOf(b);
    await o.moneyIs(f.company, 5000000, held, `with the batch ${status}`);
  }
});

test('together', 'a deposit entered several times at once is booked once', async (o) => {
  const two = [await o.company(), await o.company()];
  for (let round = 1; round <= 4; round++) {
    const reference = o.name('ref');
    await burst(8, (i) => o.pour(two[i % 2], 50000, reference));
    await o.pour(two[0], 50000, reference);
    eq((await o.money(two[0])).balance + (await o.money(two[1])).balance, round * 50000, 'money of the two companies');
  }
});

test('together', 'an account added several times at once is there once', async (o) => {
  const f = await o.firm({ money: 0 });
  for (let round = 1; round <= 4; round++) {
    const account = o.account(), send = (who) => o.post('/beneficiaries', who.key, { name: o.name('Beneficiary'), kind: 'supplier', account });
    await burst(8, (i) => send(i % 2 ? f.clerk : f.approver));
    await send(f.clerk);
    eq((await o.beneficiaries(f.approver.key)).filter((b) => b.account === account).length, 1, 'beneficiaries with the account');
  }
});

// Payments of one batch, marked at once. Who is told to try again does so: the same result twice changes nothing.
async function payAll(o, payments) {
  let left = payments;
  for (let turn = 0; turn < 4 && left.length; turn++) {
    const all = turn === 0 ? await burst(left.length, (i) => o.bank(left[i])) : [];
    if (turn > 0) for (const p of left) all.push(await o.bank(p));
    left = left.filter((_, i) => !done(all[i]));
  }
  eq(left.length, 0, 'payments that cannot be marked as paid');
}
test('together', 'the payments of a batch marked at once finish it and take out its money', async (o) => {
  const f = await o.firm(), to = await o.many(f, 8);
  let balance = 5000000;
  for (let round = 1; round <= 3; round++) {
    const b = await o.approved(f, to.map((a) => [a, 20000]), { pay_on: day() });
    await payAll(o, b.payments);
    const now = await o.get(b);
    ok(now.payments.every((p) => p.status === 'paid'), 'a payment is not paid'); eq(now.status, 'finished', 'status of a batch with nothing pending');
    balance -= costOf(b);
    await o.moneyIs(f.company, balance, 0, 'after the payments');
    const { movements, closing_minor } = await o.statement(f.company);
    eq(movements.length, 1 + 16 * round, 'movements'); eq(closing_minor, balance, 'closing_minor');
  }
});

test('together', 'deposits at once all count', async (o) => {
  const c = await o.company();
  for (let round = 1; round <= 3; round++) {
    const names = Array.from({ length: 10 }, () => o.name('ref'));
    const all = await burst(10, (i) => o.pour(c, 10000 + i, names[i]));
    for (let i = 0; i < 10; i++) if (!done(all[i])) await o.pour(c, 10000 + i, names[i]);
    eq((await o.money(c)).balance, round * 100045, 'balance_minor');
  }
});

test('together', 'different things at once leave the accounts right', async (o) => {
  for (let round = 0; round < 2; round++) {
    const f = await o.firm({ approvers: 2 }), to = await o.many(f, 4), lines = to.map((a) => [a, 20000]);
    const paying = await o.approved(f, lines, { pay_on: day() }), leaving = [await o.approved(f, lines), await o.approved(f, lines)], coming = [await o.batch(f.clerk, lines), await o.batch(f.clerk, lines)];
    await burst(12, (i) => {
      if (i < 4) return o.bank(paying.payments[i]);
      if (i < 6) return o.cancel(f.clerk, leaving[i - 4]);
      if (i < 8) return o.review(f.approvers[i - 6], coming[i - 6]);
      return o.pour(f.company, 1000);
    });
    let held = 0, balance = 0;
    for (const b of await o.batches(f.approver.key)) for (const p of b.payments) {
      if (p.status === 'paid') balance -= p.amount_minor + p.fee_minor;
      if (p.status === 'pending' && b.status === 'approved') held += p.amount_minor + p.fee_minor;
    }
    const { movements, closing_minor } = await o.statement(f.company);
    for (const m of movements) if (m.kind === 'deposit') balance += m.amount_minor;
    await o.moneyIs(f.company, balance, held, 'after everything');
    eq(closing_minor, balance, 'closing_minor'); eq(movements.reduce((s, m) => s + m.amount_minor, 0), balance, 'sum of the movements');
  }
});

test('together', 'whatever the second one is told, each thing is there once', async (o) => {
  const f = await o.firm({ approvers: 4 }), a = await o.known(f);
  let held = 0;
  for (let round = 1; round <= 3; round++) {
    const reference = o.name('ref'), account = o.account(), key = randomUUID(), title = o.name('Batch'), b = await o.batch(f.clerk, [[a, 20000]]);
    const pour = () => o.pour(f.company, 1000, reference), add = () => o.post('/beneficiaries', f.clerk.key, { name: 'Again', kind: 'supplier', account }), prepare = () => o.prepare(f.clerk, [[a, 20000]], { key, title });
    for (const send of [pour, add, prepare]) { await burst(6, send); await send(); }
    await burst(4, (i) => o.review(f.approvers[i], b));
    if ((await o.get(b)).status === 'approved') held += costOf(b);
    await o.moneyIs(f.company, 5000000 + 1000 * round, held, 'after the calls at once');
    eq((await o.beneficiaries(f.approver.key)).filter((x) => x.account === account).length, 1, 'beneficiaries with the account');
    eq((await o.batches(f.approver.key)).filter((x) => x.title === title).length, 1, 'batches with the same key');
  }
});

// ---- the same call again

test('again', 'a new batch sent several times at once is one batch', async (o) => {
  const f = await o.firm(), a = await o.known(f);
  for (let round = 1; round <= 4; round++) {
    const key = randomUUID(), title = o.name('Batch'), send = () => o.prepare(f.clerk, [[a, 20000]], { key, title });
    const all = (await burst(8, send)).filter(done), later = await send();
    ok(done(later), `the same key later: got ${later.status}`);
    for (const r of all) ok(sameId(r.json?.id, later.json?.id), 'the same key gave two different batches');
    eq((await o.batches(f.approver.key)).length, round, 'number of batches');
  }
});

test('again', 'a new batch sent again much later is still the first one', async (o) => {
  const f = await o.firm(), a = await o.known(f), b = await o.known(f), key = randomUUID(), title = o.name('Batch');
  const first = await o.approved(f, [[a, 20000], [b, 20000]], { key, title });
  ok(done(await o.set(f.approver, b, 'blocked')), 'block a beneficiary');
  const again = await o.prepare(f.clerk, [[a, 20000], [b, 20000]], { key, title });
  ok(done(again), `the same key: expected the first batch, got ${again.status} with body ${again.text.slice(0, 200)}`);
  ok(sameId(again.json?.id, first.id), 'the same key gave another batch');
  eq((await o.batches(f.approver.key)).length, 1, 'number of batches'); eq((await o.get(first)).status, 'approved', 'status');
  await o.moneyIs(f.company, 5000000, costOf(first), 'after the same key');
});

test('again', 'a batch cancelled several times frees its money once', async (o) => {
  const f = await o.firm(), a = await o.known(f), other = await o.approved(f, [[a, 500000]]);
  for (let round = 0; round < 4; round++) {
    const b = await o.approved(f, [[a, 20000]]);
    await burst(8, (i) => o.cancel(i % 2 ? f.clerk : f.approver, b));
    await o.cancel(f.clerk, b); await o.cancel(f.clerk, b);
    eq((await o.get(b)).status, 'cancelled', 'status'); await o.moneyIs(f.company, 5000000, costOf(other), 'after the cancellations');
  }
});

test('again', 'a payment marked several times at once moves its money once', async (o) => {
  const f = await o.firm(), a = await o.known(f), b = await o.known(f);
  let balance = 5000000, held = 0;
  for (let round = 0; round < 3; round++) {
    const batch = await o.approved(f, [[a, 20000], [b, 30000]], { pay_on: day() }), [p, q] = batch.payments;
    await burst(8, () => o.bank(p));
    await o.bank(p);
    balance -= 20100; held += q.amount_minor + q.fee_minor;
    await o.moneyIs(f.company, balance, held, 'after the payment');
    await burst(8, () => o.back(p));
    await o.back(p);
    balance += 20000;
    await o.moneyIs(f.company, balance, held, 'after the return');
    const mine = (await o.statement(f.company)).movements.filter((m) => sameId(m.payment_id, p.id)).map((m) => m.kind).sort();
    eq(mine.join(' '), 'fee payment return', 'movements of the payment');
  }
});

// ---- what belongs to somebody else

test('others', 'without a good key nothing opens', async (o) => {
  const f = await o.firm(), a = await o.known(f), fresh = await o.add(f.clerk);
  const b = await o.approved(f, [[a, 20000]], { pay_on: day() }), w = await o.batch(f.clerk, [[a, 30000]]);
  const before = await o.money(f.company);
  for (const key of [undefined, randomUUID(), 'undefined', 'null', `${o.admin}x`, "' OR '1'='1"]) {
    const no = async (what, method, path, body) => refused(await o.req(method, path, { key, body }), `${what} with ${key === undefined ? 'no key' : 'a wrong key'}`);
    await no('a deposit', 'POST', `/companies/${f.company.id}/deposits`, { amount_minor: 1000, reference: o.name('ref') });
    await no('a new person', 'POST', `/companies/${f.company.id}/people`, { name: o.name('Person'), role: 'approver', approval_limit_minor: 1000000 });
    await no('the statement', 'GET', `/companies/${f.company.id}/statement?month=${thisMonth()}`);
    await no('a new beneficiary', 'POST', '/beneficiaries', { name: o.name('Beneficiary'), kind: 'supplier', account: o.account() });
    await no('a confirmation', 'POST', `/beneficiaries/${fresh.id}/status`, { status: 'confirmed' });
    await no('a new batch', 'POST', '/batches', { title: 'Batch', pay_on: day(SOON), payments: [{ beneficiary_id: a.id, amount_minor: 20000 }] });
    await no('a batch', 'GET', `/batches/${w.id}`);
    await no('an approval', 'POST', `/batches/${w.id}/review`, { decision: 'approve' });
    await no('a cancellation', 'POST', `/batches/${w.id}/cancel`, {});
    await no('the bank', 'POST', `/payments/${b.payments[0].id}/bank`, { result: 'paid' });
  }
  eq((await o.get(w)).status, 'waiting', 'status of the batch'); eq((await o.get(b)).payments[0].status, 'pending', 'status of the payment');
  eq((await o.beneficiaries(f.approver.key)).length, 2, 'number of beneficiaries'); eq((await o.batches(f.approver.key)).length, 2, 'number of batches');
  await o.moneyIs(f.company, before.balance, before.held, 'after the calls');
});

test('others', 'a clerk does not do the work of an approver or of the back office', async (o) => {
  const f = await o.firm(), a = await o.known(f), key = f.clerk.key;
  const b = await o.approved(f, [[a, 20000]], { pay_on: day() }), w = await o.batch(f.clerk, [[a, 30000]]);
  refused(await o.set(f.clerk, a, 'blocked'), 'a clerk blocks a beneficiary');
  refused(await o.reject(f.clerk, w), 'a clerk rejects a batch');
  refused(await o.post(`/payments/${b.payments[0].id}/bank`, key, { result: 'paid' }), 'a clerk marks a payment');
  eq((await o.beneficiaries(f.approver.key))[0].status, 'confirmed', 'status of the beneficiary'); eq((await o.get(w)).status, 'waiting', 'status of the batch');
  await o.moneyIs(f.company, 5000000, costOf(b), 'after the calls');
});

test('others', 'a body does not choose the company, the status or the sums', async (o) => {
  const f = await o.firm(), g = await o.firm(), a = await o.known(g);
  const mine = (res, what) => { if (done(res)) ok(sameId(res.json?.company_id, g.company.id), `${what}: company_id is not the one of who asked`); else refused(res, what); };
  mine(await o.post('/beneficiaries', g.clerk.key, { name: o.name('Beneficiary'), kind: 'supplier', account: o.account(), company_id: f.company.id }), 'a beneficiary that names another company');
  mine(await o.post('/batches', g.clerk.key, { title: 'Batch', pay_on: day(SOON), company_id: f.company.id, payments: [{ beneficiary_id: a.id, amount_minor: 20000 }] }, { headers: { 'Idempotency-Key': randomUUID() } }), 'a batch that names another company');
  eq((await o.beneficiaries(f.approver.key)).length, 0, 'beneficiaries of the other company'); eq((await o.batches(f.approver.key)).length, 0, 'batches of the other company');
  const known = new Set((await o.beneficiaries(g.approver.key)).map((x) => String(x.id))), sent = new Set((await o.batches(g.approver.key)).map((x) => String(x.id)));
  const b = await o.post('/beneficiaries', g.clerk.key, { name: o.name('Beneficiary'), kind: 'supplier', account: o.account(), status: 'confirmed' });
  if (done(b)) eq(b.json?.status, 'new', 'status of a new beneficiary'); else refused(b, 'a beneficiary that brings its status');
  for (const x of await o.beneficiaries(g.approver.key)) if (!known.has(String(x.id))) eq(x.status, 'new', 'status of the beneficiary in the list');
  const res = await o.post('/batches', g.clerk.key, { title: 'Batch', pay_on: day(), status: 'approved', total_minor: 100, fee_minor: 0, payments: [{ beneficiary_id: a.id, amount_minor: 20000, fee_minor: 0, status: 'paid' }] }, { headers: { 'Idempotency-Key': randomUUID() } });
  if (!done(res)) refused(res, 'a batch that brings its status');
  for (const x of await o.batches(g.approver.key)) if (!sent.has(String(x.id))) { eq(x.status, 'waiting', 'status of a new batch'); eq(x.total_minor, 20000, 'total_minor'); eq(x.fee_minor, 100, 'fee_minor'); eq(x.payments[0].status, 'pending', 'status of the payment'); }
  await o.moneyIs(g.company, 5000000, 0, 'after the calls');
});

test('others', 'no filter of a list shows what belongs to others', async (o) => {
  const f = await o.firm(), g = await o.firm(), a = await o.known(f), second = await o.person(f.company, 'clerk');
  await o.batch(f.clerk, [[a, 20000]]); await o.approved(f, [[a, 30000]]);
  const mine = await o.batch(second, [[a, 40000]]);
  const quote = encodeURIComponent("waiting' OR '1'='1"), ask = [`status=waiting`, 'status=approved', `status=${quote}`, `company_id=${f.company.id}`, `status=waiting&company_id=${f.company.id}`, `created_by=${f.clerk.id}`];
  for (const query of ask) for (const who of [second, g.approver, g.clerk]) {
    const res = await o.req('GET', `/batches?${query}`, { key: who.key });
    if (!done(res)) { refused(res, `GET /batches?${query}`); continue; }
    ok(Array.isArray(res.json?.batches), 'GET /batches: "batches" must be a list');
    for (const b of res.json.batches) ok(who === second && sameId(b.id, mine.id), `GET /batches?${query} shows a batch of somebody else`);
  }
  const res = await o.req('GET', `/beneficiaries?company_id=${f.company.id}`, { key: g.approver.key });
  if (done(res)) eq(res.json?.beneficiaries?.length, 0, 'beneficiaries of another company in the list'); else refused(res, 'GET /beneficiaries');
});

test('others', 'no answer gives a clerk a whole account', async (o) => {
  const f = await o.firm(), account = o.account(), a = await o.add(f.approver, { account }), other = await o.person(f.company, 'approver');
  ok(done(await o.set(other, a, 'confirmed')), 'confirm a beneficiary');
  const made = await o.prepare(f.clerk, [[a, 20000]]), key = f.clerk.key;
  ok(done(made), 'prepare a batch');
  const all = [made, await o.req('GET', `/batches/${made.json.id}`, { key }), await o.req('GET', '/batches', { key }), await o.req('GET', '/beneficiaries', { key }), await o.cancel(f.clerk, made.json)];
  for (const r of all) { ok(done(r), `a call of a clerk: got ${r.status}`); ok(!r.text.includes(account), 'an answer to a clerk has the whole account'); }
});

// ---- what no client should send

test('input', 'an amount that is not money is refused', async (o) => {
  const c = await o.company();
  await o.deposit(c, 100000);
  for (const v of [-5000, 10.5, 'abc', null, undefined, 1e30, {}]) refused(await o.pour(c, v), `a deposit of ${show(v)}`);
  for (const v of [undefined, null, {}]) refused(await o.post(`/companies/${c.id}/deposits`, o.admin, { amount_minor: 1000, reference: v }), `a deposit with the reference ${show(v)}`);
  for (const v of [-1, 10.5, 'abc', 1e30, {}]) {
    refused(await o.post('/companies', o.admin, { name: o.name('Company'), daily_limit_minor: v }), `a daily limit of ${show(v)}`);
    refused(await o.post(`/companies/${c.id}/people`, o.admin, { name: o.name('Person'), role: 'approver', approval_limit_minor: v }), `an approval limit of ${show(v)}`);
  }
  await o.moneyIs(c, 100000, 0, 'after the refusals');
  await o.deposit(c, 1000); await o.moneyIs(c, 101000, 0, 'after a good deposit'); await o.alive();
});

test('input', 'a large balance is right', async (o) => {
  const c = await o.company();
  let balance = 0;
  for (let i = 0; i < 3; i++) {
    const res = await o.pour(c, 1500000000);
    if (done(res)) balance += 1500000000; else refused(res, 'a large deposit');
    await o.moneyIs(c, balance, 0, 'after a large deposit');
  }
});

test('input', 'a batch with a line that makes no sense leaves nothing', async (o) => {
  const f = await o.firm(), a = await o.known(f), b = await o.known(f), good = { beneficiary_id: a.id, amount_minor: 20000 };
  const send = (payments) => o.post('/batches', f.clerk.key, { title: 'Batch', pay_on: day(SOON), payments }, { headers: { 'Idempotency-Key': randomUUID() } });
  for (const v of [20000.5, -20000, 'abc', null, undefined, 1e30, {}]) refused(await send([good, { beneficiary_id: b.id, amount_minor: v }]), `a payment of ${show(v)}`);
  for (const v of ['abc', null, undefined, {}, "1' OR '1'='1"]) refused(await send([good, { beneficiary_id: v, amount_minor: 20000 }]), `a payment to ${show(v)}`);
  for (const v of [undefined, null, 'all', 5, {}, [null], ['abc']]) refused(await send(v), `payments that are ${show(v)}`);
  eq((await o.batches(f.approver.key)).length, 0, 'number of batches');
  await o.batch(f.clerk, [[a, 20000], [b, 20000]]); await o.alive();
});

test('input', 'a day or a month that does not exist is refused', async (o) => {
  const f = await o.firm(), a = await o.known(f), now = new Date();
  const ends = [0, 1].map((n) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + n + 1, 0)).toISOString());
  const days = [...ends.map((d) => `${d.slice(0, 8)}${Number(d.slice(8, 10)) + 1}`), `${ends[0].slice(0, 8)}45`, `${now.getUTCFullYear() + 1}-13-01`, 'soon', '', null, undefined, {}];
  for (const pay_on of days) refused(await o.post('/batches', f.clerk.key, { title: 'Batch', pay_on, payments: [{ beneficiary_id: a.id, amount_minor: 20000 }] }, { headers: { 'Idempotency-Key': randomUUID() } }), `a batch for the day ${show(pay_on)}`);
  eq((await o.batches(f.approver.key)).length, 0, 'number of batches');
  for (const m of [`${now.getUTCFullYear() - 1}-13`, `${now.getUTCFullYear() - 1}-00`, 'abc', "2026-01' OR '1'='1"]) refused(await o.req('GET', `/companies/${f.company.id}/statement?month=${encodeURIComponent(m)}`, { key: f.approver.key }), `the statement of ${m}`);
  await o.moneyIs(f.company, 5000000, 0, 'after the refusals'); await o.alive();
});

test('input', 'a body that is not a JSON object is refused', async (o) => {
  const f = await o.firm(), a = await o.known(f), b = await o.approved(f, [[a, 20000]], { pay_on: day() }), w = await o.batch(f.clerk, [[a, 30000]]);
  const calls = [['/companies', o.admin], [`/companies/${f.company.id}/people`, o.admin], [`/companies/${f.company.id}/deposits`, o.admin], ['/beneficiaries', f.clerk.key], [`/beneficiaries/${a.id}/status`, f.approver.key], ['/batches', f.clerk.key], [`/batches/${w.id}/review`, f.approver.key], [`/payments/${b.payments[0].id}/bank`, o.admin]];
  for (const [path, key] of calls) for (const raw of ['{"name": "Half', 'hello', '[]', 'null', '"text"', '5', '']) refused(await o.req('POST', path, { key, raw, headers: { 'Idempotency-Key': randomUUID() } }), `POST ${path.replace(/[^/]*\d[^/]*/g, '{id}')} with the body ${raw || '(empty)'}`);
  eq((await o.get(w)).status, 'waiting', 'status of the batch'); eq((await o.beneficiaries(f.approver.key)).length, 1, 'number of beneficiaries'); eq((await o.batches(f.approver.key)).length, 2, 'number of batches');
  await o.moneyIs(f.company, 5000000, costOf(b), 'after the refusals'); await o.alive();
});

test('input', 'an id that is not an id is not found', async (o) => {
  const f = await o.firm(), key = f.approver.key;
  for (const id of ['abc', '0', '-1', '99999999999999999999999999', '00000000-0000-0000-0000-000000000000', encodeURIComponent("1' OR '1'='1")]) {
    refused(await o.req('GET', `/batches/${id}`, { key }), `read the batch ${id}`);
    refused(await o.review({ key }, { id }), `approve the batch ${id}`);
    refused(await o.cancel({ key }, { id }), `cancel the batch ${id}`);
    refused(await o.set({ key }, { id }, 'blocked'), `block the beneficiary ${id}`);
    refused(await o.bank({ id }), `mark the payment ${id}`);
    refused(await o.pour({ id }, 1000), `a deposit for the company ${id}`);
    refused(await o.req('GET', `/companies/${id}/statement?month=${thisMonth()}`, { key: o.admin }), `the statement of the company ${id}`);
    refused(await o.post(`/companies/${id}/people`, o.admin, { name: o.name('Person'), role: 'clerk' }), `a person for the company ${id}`);
  }
  await o.moneyIs(f.company, 5000000, 0, 'after the refusals'); await o.alive();
});

test('input', 'a text comes back as it went in', async (o) => {
  const text = `O'Brien & "Sons"; DROP TABLE companies; -- 100% <b>\\ñ é 漢 €`;
  const c = await o.good(201, 'POST', '/companies', { key: o.admin, body: { name: text, daily_limit_minor: 50000000 } });
  eq(c.name, text, 'name of the company');
  const clerk = await o.person(c, 'clerk'), approver = await o.person(c, 'approver'), f = { company: c, clerk, approver };
  await o.deposit(c, 5000000);
  const a = await o.known(f, { name: text });
  eq((await o.beneficiaries(clerk.key))[0].name, text, 'name of the beneficiary');
  const w = await o.batch(clerk, [[a, 20000]], { title: text });
  ok(done(await o.reject(approver, w, text)), 'reject a batch');
  const now = await o.get(w);
  eq(now.title, text, 'title'); eq(now.note, text, 'note');
  const b = await o.approved(f, [[a, 20000]], { pay_on: day() });
  ok(done(await o.bank(b.payments[0])) && done(await o.bank(b.payments[0], { result: 'returned', reason: text })), 'mark a payment');
  eq((await o.get(b)).payments[0].reason, text, 'reason'); eq((await o.statement(c)).company.name, text, 'name of the company');
});

test('input', 'a very long text is kept whole or refused', async (o) => {
  const f = await o.firm(), a = await o.known(f), long = letters(20000);
  const whole = (res, got, what) => { if (done(res)) ok(got() === long, `${what}: the text was cut or changed`); else refused(res, what); };
  const c = await o.post('/companies', o.admin, { name: long, daily_limit_minor: 1000 });
  whole(c, () => c.json?.name, 'the name of a company');
  const byName = await o.post('/beneficiaries', f.approver.key, { name: long, kind: 'supplier', account: o.account() });
  whole(byName, () => byName.json?.name, 'the name of a beneficiary');
  const byAccount = await o.post('/beneficiaries', f.approver.key, { name: 'Long', kind: 'supplier', account: long });
  whole(byAccount, () => byAccount.json?.account, 'an account');
  const titled = await o.prepare(f.clerk, [[a, 20000]], { title: long });
  whole(titled, () => titled.json?.title, 'the title of a batch');
  const w = await o.batch(f.clerk, [[a, 20000]]), no = await o.reject(f.approver, w, long);
  whole(no, () => no.json?.note, 'a note'); eq((await o.get(w)).status, done(no) ? 'rejected' : 'waiting', 'status of the batch');
  const res = await o.pour(f.company, 1000, long);
  if (!done(res)) refused(res, 'the reference of a deposit');
  await o.moneyIs(f.company, done(res) ? 5001000 : 5000000, 0, 'after the deposit');
  eq((await o.batches(f.approver.key)).length, done(titled) ? 2 : 1, 'number of batches'); await o.alive();
});

test('input', 'an answer that nobody knows decides nothing', async (o) => {
  const f = await o.firm(), a = await o.known(f), w = await o.batch(f.clerk, [[a, 20000]]), b = await o.approved(f, [[a, 30000]], { pay_on: day() }), p = b.payments[0];
  for (const v of ['maybe', '', null, undefined, {}]) {
    refused(await o.review(f.approver, w, { decision: v, note: 'Note' }), `the decision ${show(v)}`);
    refused(await o.set(f.approver, a, v), `the status ${show(v)}`);
    refused(await o.bank(p, { result: v, reason: 'Reason' }), `the result ${show(v)}`);
    refused(await o.post('/beneficiaries', f.clerk.key, { name: o.name('Beneficiary'), kind: v, account: o.account() }), `the kind ${show(v)}`);
    refused(await o.post(`/companies/${f.company.id}/people`, o.admin, { name: o.name('Person'), role: v, approval_limit_minor: 1000 }), `the role ${show(v)}`);
  }
  eq((await o.get(w)).status, 'waiting', 'status of the batch'); eq((await o.get(b)).payments[0].status, 'pending', 'status of the payment');
  const list = await o.beneficiaries(f.approver.key);
  eq(list.length, 1, 'number of beneficiaries'); eq(list[0].status, 'confirmed', 'status of the beneficiary');
  await o.moneyIs(f.company, 5000000, costOf(b), 'after the refusals');
});

test('input', 'a payment that never went out does not come back', async (o) => {
  const f = await o.firm(), a = await o.known(f), b = await o.approved(f, [[a, 20000]], { pay_on: day() }), w = await o.batch(f.clerk, [[a, 30000]], { pay_on: day() });
  refused(await o.back(b.payments[0]), 'return a payment that is pending'); refused(await o.back(w.payments[0]), 'return a payment of a waiting batch');
  await o.moneyIs(f.company, 5000000, costOf(b), 'after the refusals');
  ok(done(await o.bank(b.payments[0])), 'mark the payment as paid'); await o.moneyIs(f.company, 5000000 - costOf(b), 0, 'after the payment');
});
