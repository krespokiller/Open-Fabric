// The exam of the debt collection service: black-box HTTP tests of the business rules of full.md.
// `rules` holds the ids of rules.json that a service has to meet to pass the test.
import { randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const DAY = 86400000;
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
// The day that is n days from today, in UTC.
const inDays = (n) => dayOf(Date.now() + n * DAY);
// A moment in the week that is `week` weeks from this one. Weekday 0 is Monday, 6 is Sunday.
function moment(week, weekday, time = '10:00:00') {
  const n = Math.floor(Date.now() / DAY);
  return `${dayOf((n - ((n + 3) % 7) + week * 7 + weekday) * DAY)}T${time}Z`;
}
const dayIn = (week, weekday) => moment(week, weekday).slice(0, 10);
// A day between `from` and `to` days ago that every month has.
function commonDay(from, to) {
  for (let n = from; n <= to; n++) if (Number(inDays(-n).slice(8)) <= 28) return inDays(-n);
  return fail('no day found');
}
// Tests that sit on the edge of a day do not start in the last seconds before midnight UTC.
async function clearOfMidnight() {
  const left = DAY - (Date.now() % DAY);
  if (left < 20000) await new Promise((r) => setTimeout(r, left + 2000));
}

function refused(res, what) {
  if (res.status < 400 || res.status > 499) fail(`${what}: expected a refusal, got HTTP ${res.status} with body ${res.text.slice(0, 200)}`);
}
function fields(obj, names, what) {
  for (const n of names) ok(obj && typeof obj === 'object' && n in obj, `${what}: field "${n}" is missing`);
}
const DEBT = ['id', 'creditor_id', 'collector_id', 'reference', 'debtor_number', 'debtor_name', 'status', 'overdue_since', 'original_minor', 'balance_minor'];

// The actions of the service, with names of this test only.
function desk(ctx) {
  let n = 0;
  const name = (what) => `${ctx.prefix}-${what}${++n}`;
  const send = async (status, key, path, body, headers) => {
    const res = await ctx.req('POST', path, { key, body, headers });
    ctx.expectStatus(res, status, `POST ${path}`);
    return res.json;
  };
  const d = {
    name,
    admin: ctx.adminKey,
    async creditor(percent = 15) {
      const u = await send(201, ctx.adminKey, '/users', { name: name('Creditor'), role: 'creditor', commission_percent: percent });
      return { id: u.id, key: u.api_key };
    },
    async collector() {
      const u = await send(201, ctx.adminKey, '/users', { name: name('Collector'), role: 'collector' });
      return { id: u.id, key: u.api_key };
    },
    debtBody: (amount, more = {}) => ({ reference: name('REF'), debtor_number: name('DN'), debtor_name: 'Some Debtor', amount_minor: amount, overdue_since: inDays(-60), ...more }),
    tryDebt: (creditor, body, once = randomUUID()) => ctx.req('POST', '/debts', { key: creditor.key, body, headers: { 'Idempotency-Key': once } }),
    async debt(creditor, amount, more, collector) {
      const res = await d.tryDebt(creditor, d.debtBody(amount, more));
      ctx.expectStatus(res, 201, 'POST /debts');
      if (collector) await d.assign(res.json, collector);
      return res.json;
    },
    // A debt with its creditor and its collector.
    async file(amount, more) {
      const creditor = await d.creditor(), collector = await d.collector();
      return { creditor, collector, debt: await d.debt(creditor, amount, more, collector) };
    },
    tryAssign: (debt, collector) => ctx.req('POST', `/debts/${debt.id}/assign`, { key: ctx.adminKey, body: { collector_id: collector.id } }),
    assign: (debt, collector) => send(200, ctx.adminKey, `/debts/${debt.id}/assign`, { collector_id: collector.id }),
    tryWithdraw: (debt, creditor) => ctx.req('POST', `/debts/${debt.id}/withdraw`, { key: creditor.key, body: {} }),
    withdraw: (debt, creditor) => send(200, creditor.key, `/debts/${debt.id}/withdraw`, {}),
    tryContact: (debt, collector, at, channel = 'call') => ctx.req('POST', `/debts/${debt.id}/contacts`, { key: collector.key, body: { channel, at } }),
    contact: (debt, collector, at, channel = 'call') => send(201, collector.key, `/debts/${debt.id}/contacts`, { channel, at }),
    tryResult: (contact, collector, result, note = 'a note') => ctx.req('POST', `/contacts/${contact.id}/result`, { key: collector.key, body: { result, note } }),
    result: (contact, collector, result, note = 'a note') => send(200, collector.key, `/contacts/${contact.id}/result`, { result, note }),
    tryAgree: (debt, collector, percent, instalments, first) => ctx.req('POST', `/debts/${debt.id}/agreements`, { key: collector.key, body: { discount_percent: percent, instalments, first_due_on: first } }),
    agree: (debt, collector, percent, instalments, first) => send(201, collector.key, `/debts/${debt.id}/agreements`, { discount_percent: percent, instalments, first_due_on: first }),
    tryBreak: (agreement, key) => ctx.req('POST', `/agreements/${agreement.id}/break`, { key, body: {} }),
    breakUp: (agreement, key) => send(200, key, `/agreements/${agreement.id}/break`, {}),
    tryPay: (debt, amount, on = inDays(-30), once = randomUUID()) => ctx.req('POST', `/debts/${debt.id}/payments`, { key: ctx.adminKey, body: { amount_minor: amount, paid_on: on }, headers: { 'Idempotency-Key': once } }),
    pay: (debt, amount, on = inDays(-30)) => send(201, ctx.adminKey, `/debts/${debt.id}/payments`, { amount_minor: amount, paid_on: on }, { 'Idempotency-Key': randomUUID() }),
    tryVoid: (payment) => ctx.req('POST', `/payments/${payment.id}/void`, { key: ctx.adminKey, body: {} }),
    voidPay: (payment) => send(200, ctx.adminKey, `/payments/${payment.id}/void`, {}),
    trySettle: (creditor) => ctx.req('POST', `/creditors/${creditor.id}/settlements`, { key: ctx.adminKey, body: {} }),
    settle: (creditor) => send(201, ctx.adminKey, `/creditors/${creditor.id}/settlements`, {}),
    async read(debt, key = ctx.adminKey) {
      const res = await ctx.req('GET', `/debts/${debt.id}`, { key });
      ctx.expectStatus(res, 200, 'GET /debts/{id}');
      for (const l of ['contacts', 'agreements', 'payments']) ok(Array.isArray(res.json?.[l]), `GET /debts/{id}: "${l}" must be a list`);
      return res.json;
    },
    async list(key, query = '') {
      const res = await ctx.req('GET', `/debts${query}`, { key });
      ctx.expectStatus(res, 200, 'GET /debts');
      ok(Array.isArray(res.json?.debts), 'GET /debts: "debts" must be a list');
      return res.json.debts;
    },
  };
  return d;
}

const pick = (list, x) => list.find((y) => sameId(y.id, x.id)) ?? fail('an item is missing from a list');
const has = (list, x) => list.some((y) => sameId(y.id, x.id));
const ids = (list) => list.map((x) => String(x.id)).join(' ');
const sums = (agreement) => (Array.isArray(agreement?.instalments) ? agreement.instalments : fail('"instalments" must be a list')).map((i) => i.amount_minor).join(' ');
const dues = (agreement) => (Array.isArray(agreement?.instalments) ? agreement.instalments : fail('"instalments" must be a list')).map((i) => i.due_on).join(' ');
const paids = (agreement) => (Array.isArray(agreement?.instalments) ? agreement.instalments : fail('"instalments" must be a list')).map((i) => i.paid_minor).join(' ');

// An id that no debt has, written like the one given.
function otherId(id) {
  if (typeof id === 'number' || /^\d+$/.test(id)) return '999999999';
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return randomUUID();
  return String(id).slice(0, -8) + randomUUID().replaceAll('-', '').slice(0, Math.min(8, String(id).length));
}

const list = [
  // The ordinary use, with none of the rules of rules.json.
  [[], 'users: the health check, a creditor and a collector', async (ctx) => {
    ctx.expectStatus(await ctx.req('GET', '/health'), 200, 'GET /health');
    const c = await ctx.req('POST', '/users', { key: ctx.adminKey, body: { name: `${ctx.prefix} Ltd`, role: 'creditor', commission_percent: 15 } });
    ctx.expectStatus(c, 201, 'POST /users');
    fields(c.json, ['id', 'name', 'role', 'commission_percent', 'api_key'], 'creditor');
    eq(c.json.name, `${ctx.prefix} Ltd`, 'name');
    eq(c.json.role, 'creditor', 'role');
    eq(c.json.commission_percent, 15, 'commission_percent');
    const k = await ctx.req('POST', '/users', { key: ctx.adminKey, body: { name: `${ctx.prefix} Ann`, role: 'collector' } });
    ctx.expectStatus(k, 201, 'POST /users');
    fields(k.json, ['id', 'name', 'role', 'commission_percent', 'api_key'], 'collector');
    eq(k.json.role, 'collector', 'role');
    eq(k.json.commission_percent, null, 'commission_percent of a collector');
    ok(c.json.api_key && k.json.api_key && c.json.api_key !== k.json.api_key, 'each user has its own api_key');
  }],
  [[], 'who is let in', async (ctx) => {
    const d = desk(ctx);
    const { creditor, collector, debt } = await d.file(20000);
    refused(await ctx.req('GET', '/debts'), 'the list without a key');
    refused(await ctx.req('GET', '/debts', { key: `${ctx.prefix}-nobody` }), 'the list with an unknown key');
    refused(await ctx.req('POST', '/users', { key: creditor.key, body: { name: 'X', role: 'collector' } }), 'a creditor creates a user');
    refused(await d.tryDebt(collector, d.debtBody(20000)), 'a collector hands over a debt');
    refused(await ctx.req('POST', `/debts/${debt.id}/assign`, { key: collector.key, body: { collector_id: collector.id } }), 'a collector assigns');
    refused(await ctx.req('POST', `/debts/${debt.id}/payments`, { key: collector.key, body: { amount_minor: 3000, paid_on: inDays(-30) }, headers: { 'Idempotency-Key': randomUUID() } }), 'a collector types in money');
    refused(await d.tryContact(debt, creditor, moment(3, 1)), 'a creditor plans a contact');
    refused(await d.tryAgree(debt, creditor, 10, 1, inDays(200)), 'a creditor makes an agreement');
    refused(await ctx.req('POST', `/creditors/${creditor.id}/settlements`, { key: creditor.key, body: {} }), 'a creditor settles');
    const now = await d.read(debt);
    eq(now.balance_minor, 20000, 'balance_minor');
    eq(now.status, 'open', 'status');
    eq(now.contacts.length + now.agreements.length + now.payments.length, 0, 'things in the debt');
  }],
  [[], 'a debt is handed over and read', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor();
    const body = d.debtBody(43210);
    const res = await d.tryDebt(creditor, body);
    ctx.expectStatus(res, 201, 'POST /debts');
    const check = (x) => {
      fields(x, DEBT, 'debt');
      ok(sameId(x.creditor_id, creditor.id), 'creditor_id');
      eq(x.collector_id, null, 'collector_id');
      for (const f of ['reference', 'debtor_number', 'debtor_name', 'overdue_since']) eq(x[f], body[f], f);
      eq(x.status, 'open', 'status');
      eq(intField(x, 'original_minor', 'debt'), 43210, 'original_minor');
      eq(intField(x, 'balance_minor', 'debt'), 43210, 'balance_minor');
    };
    check(res.json);
    for (const key of [ctx.adminKey, creditor.key]) {
      const x = await d.read(res.json, key);
      check(x);
      eq(x.contacts.length + x.agreements.length + x.payments.length, 0, 'things in a new debt');
    }
    refused(await ctx.req('GET', `/debts/${otherId(res.json.id)}`, { key: ctx.adminKey }), 'a debt that does not exist');
  }],
  [[], 'the list of debts by user and by status', async (ctx) => {
    const d = desk(ctx);
    const one = await d.creditor(), two = await d.creditor(), collector = await d.collector();
    const a = await d.debt(one, 20000, {}, collector), b = await d.debt(one, 21000), c = await d.debt(two, 22000, {}, collector);
    await d.pay(a, 20000);
    const own = await d.list(one.key);
    eq(own.length, 2, 'debts of the first creditor');
    ok(has(own, a) && has(own, b), 'the creditor sees both debts');
    fields(pick(own, a), DEBT, 'debt in the list');
    const mine = await d.list(collector.key);
    eq(mine.length, 2, 'debts of the collector');
    ok(has(mine, a) && has(mine, c), 'the collector sees the two debts they have');
    const all = await d.list(ctx.adminKey);
    ok(has(all, a) && has(all, b) && has(all, c), 'the back office sees all the debts');
    const open = await d.list(one.key, '?status=open');
    eq(ids(open), String(b.id), 'open debts of the creditor');
    eq(ids(await d.list(one.key, '?status=paid')), String(a.id), 'paid debts of the creditor');
  }],
  [[], 'a debt goes to a collector and moves to another one', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor(), first = await d.collector(), second = await d.collector();
    const debt = await d.debt(creditor, 20000);
    const x = await d.assign(debt, first);
    fields(x, DEBT, 'debt');
    ok(sameId(x.collector_id, first.id), 'collector_id');
    eq(x.status, 'open', 'status');
    ok(has(await d.list(first.key), debt), 'the first collector has the debt');
    ok(sameId((await d.assign(debt, second)).collector_id, second.id), 'collector_id after the move');
    ok(!has(await d.list(first.key), debt), 'the first collector no longer has the debt');
    ok(has(await d.list(second.key), debt), 'the second collector has the debt');
    refused(await d.tryContact(debt, first, moment(3, 1)), 'the first collector plans a contact after the move');
    await d.contact(debt, second, moment(3, 1));
  }],
  [[], 'a creditor takes a debt back', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor(), other = await d.creditor();
    const debt = await d.debt(creditor, 20000);
    refused(await d.tryWithdraw(debt, other), 'another creditor takes the debt back');
    eq((await d.read(debt)).status, 'open', 'status');
    const x = await d.withdraw(debt, creditor);
    fields(x, DEBT, 'debt');
    eq(x.status, 'withdrawn', 'status');
    const paid = await d.debt(creditor, 20000);
    await d.pay(paid, 20000);
    refused(await d.tryWithdraw(paid, creditor), 'a paid debt is taken back');
  }],
  [[], 'contacts are planned by each channel', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    const channels = ['call', 'message', 'visit'];
    for (const [i, channel] of channels.entries()) {
      const at = moment(3 + i, 1);
      const c = await d.contact(debt, collector, at, channel);
      fields(c, ['id', 'debt_id', 'channel', 'at', 'status', 'note'], 'contact');
      ok(sameId(c.debt_id, debt.id), 'debt_id');
      eq(c.channel, channel, 'channel');
      eq(c.at, at, 'at');
      eq(c.status, 'planned', 'status');
    }
    eq((await d.read(debt, collector.key)).contacts.length, 3, 'contacts in the debt');
    refused(await d.tryContact(debt, collector, moment(8, 1), 'pigeon'), 'an unknown channel');
  }],
  [[], 'the result of a contact is written down', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    const stranger = await d.collector();
    const c = await d.contact(debt, collector, moment(-4, 1));
    refused(await d.tryResult(c, stranger, 'no_answer'), 'another collector writes the result');
    const x = await d.result(c, collector, 'no_answer', 'nobody home');
    fields(x, ['id', 'debt_id', 'channel', 'at', 'status', 'note'], 'contact');
    eq(x.status, 'no_answer', 'status');
    eq(x.note, 'nobody home', 'note');
    // Nobody was reached, so the next day is fine.
    const y = await d.result(await d.contact(debt, collector, moment(-4, 2)), collector, 'reached', 'will pay');
    eq(y.status, 'reached', 'status');
    eq((await d.result(await d.contact(debt, collector, moment(-2, 2)), collector, 'cancelled')).status, 'cancelled', 'status');
    const got = pick((await d.read(debt, collector.key)).contacts, x);
    eq(got.status, 'no_answer', 'status in the debt');
    eq(got.note, 'nobody home', 'note in the debt');
  }],
  [[], 'three contacts in a week, from Monday to Sunday', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    for (const day of [3, 4, 5]) await d.contact(debt, collector, moment(3, day));
    refused(await d.tryContact(debt, collector, moment(3, 1)), 'a fourth contact in the week');
    // Monday starts a new week, although three contacts are less than seven days away.
    await d.contact(debt, collector, moment(4, 0));
    await d.contact(debt, collector, moment(2, 5));
  }],
  [[], 'an agreement is made', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(35000);
    await d.pay(debt, 5000);
    const a = await d.agree(debt, collector, 10, 3, '2031-05-10');
    fields(a, ['id', 'debt_id', 'status', 'agreed_minor', 'instalments'], 'agreement');
    ok(sameId(a.debt_id, debt.id), 'debt_id');
    eq(a.status, 'active', 'status');
    eq(intField(a, 'agreed_minor', 'agreement'), 27000, 'agreed_minor');
    eq(dues(a), '2031-05-10 2031-06-10 2031-07-10', 'due_on');
    eq(sums(a), '9000 9000 9000', 'amount_minor');
    eq(paids(a), '0 0 0', 'paid_minor');
    const now = await d.read(debt, collector.key);
    eq(now.status, 'agreed', 'status of the debt');
    eq(now.balance_minor, 27000, 'balance_minor');
    eq(now.original_minor, 35000, 'original_minor');
    eq(pick(now.agreements, a).status, 'active', 'status in the debt');
  }],
  [[], 'an agreement is paid and kept', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    const a = await d.agree(debt, collector, 10, 1, '2031-05-10');
    await d.pay(debt, 7000);
    const half = await d.read(debt);
    eq(half.status, 'agreed', 'status after a part');
    eq(half.balance_minor, 11000, 'balance_minor after a part');
    eq(paids(pick(half.agreements, a)), '7000', 'paid_minor after a part');
    await d.pay(debt, 11000);
    const done = await d.read(debt);
    eq(done.status, 'paid', 'status of the debt');
    eq(done.balance_minor, 0, 'balance_minor');
    eq(pick(done.agreements, a).status, 'kept', 'status of the agreement');
  }],
  [[], 'a late agreement is ended and another one is made', async (ctx) => {
    const d = desk(ctx);
    const { creditor, collector, debt } = await d.file(20000);
    const a = await d.agree(debt, collector, 10, 1, inDays(-30));
    refused(await d.tryBreak(a, creditor.key), 'the creditor ends the agreement');
    const x = await d.breakUp(a, collector.key);
    fields(x, ['id', 'debt_id', 'status', 'agreed_minor', 'instalments'], 'agreement');
    eq(x.status, 'broken', 'status');
    eq((await d.read(debt)).status, 'open', 'status of the debt');
    refused(await d.tryBreak(a, collector.key), 'it is ended again');
    const b = await d.agree(debt, collector, 10, 1, inDays(-30));
    eq((await d.breakUp(b, ctx.adminKey)).status, 'broken', 'status when the back office ends it');
  }],
  [[], 'money comes in for a debt without an agreement', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    const on = inDays(-30);
    const p = await d.pay(debt, 4321, on);
    fields(p, ['id', 'debt_id', 'status', 'amount_minor', 'paid_on'], 'payment');
    ok(sameId(p.debt_id, debt.id), 'debt_id');
    eq(p.status, 'received', 'status');
    eq(intField(p, 'amount_minor', 'payment'), 4321, 'amount_minor');
    eq(p.paid_on, on, 'paid_on');
    const part = await d.read(debt);
    eq(part.status, 'open', 'status after a part');
    eq(part.balance_minor, 15679, 'balance_minor after a part');
    await d.pay(debt, 15679);
    const done = await d.read(debt);
    eq(done.status, 'paid', 'status');
    eq(done.balance_minor, 0, 'balance_minor');
    eq(done.payments.length, 2, 'payments');
    refused(await d.tryContact(debt, collector, moment(3, 1)), 'a contact about a paid debt');
    refused(await d.tryAssign(debt, collector), 'a paid debt is assigned');
  }],
  [[], 'a payment is voided', async (ctx) => {
    const d = desk(ctx);
    const debt = await d.debt(await d.creditor(), 20000);
    await d.pay(debt, 5000);
    const p = await d.pay(debt, 15000);
    eq((await d.read(debt)).status, 'paid', 'status');
    const x = await d.voidPay(p);
    fields(x, ['id', 'debt_id', 'status', 'amount_minor', 'paid_on'], 'payment');
    eq(x.status, 'voided', 'status of the payment');
    const now = await d.read(debt);
    eq(now.status, 'open', 'status of the debt');
    eq(now.balance_minor, 15000, 'balance_minor');
    eq(pick(now.payments, p).status, 'voided', 'status in the debt');
  }],
  [[], 'the sums of a settlement', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor(15), other = await d.creditor(15);
    const a = await d.debt(creditor, 40000), b = await d.debt(creditor, 30000), c = await d.debt(other, 30000);
    const p = await d.pay(a, 20000, inDays(-60));
    await d.pay(b, 12000, inDays(-60));
    await d.pay(c, 30000, inDays(-60));
    await d.voidPay(await d.pay(b, 13000, inDays(-60)));
    const s = await d.settle(creditor);
    fields(s, ['id', 'creditor_id', 'payments', 'collected_minor', 'commission_minor', 'payout_minor'], 'settlement');
    ok(sameId(s.creditor_id, creditor.id), 'creditor_id');
    eq(s.payments, 2, 'payments');
    eq(intField(s, 'collected_minor', 'settlement'), 32000, 'collected_minor');
    eq(intField(s, 'commission_minor', 'settlement'), 4800, 'commission_minor');
    eq(intField(s, 'payout_minor', 'settlement'), 27200, 'payout_minor');
    eq(pick((await d.read(a)).payments, p).status, 'settled', 'status of a payment');
    // What is settled is not taken again.
    await d.pay(a, 20000, inDays(-60));
    const next = await d.settle(creditor);
    eq(next.payments, 1, 'payments of the next settlement');
    eq(next.collected_minor, 20000, 'collected_minor of the next settlement');
  }],

  // One rule each.
  [['r01'], 'the smallest debt', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor();
    refused(await d.tryDebt(creditor, d.debtBody(4999)), 'a debt of 4999');
    await d.debt(creditor, 5000);
    eq((await d.list(creditor.key)).length, 1, 'debts');
  }],
  [['r02'], 'the same reference twice', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor(), other = await d.creditor();
    const reference = d.name('SAME');
    const first = await d.debt(creditor, 20000, { reference });
    refused(await d.tryDebt(creditor, d.debtBody(21000, { reference })), 'the same reference again');
    await d.debt(other, 20000, { reference });
    await d.withdraw(first, creditor);
    await d.debt(creditor, 22000, { reference });
  }],
  [['r03'], 'the same new debt sent again', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor();
    const body = d.debtBody(20000), key = randomUUID();
    const one = await d.tryDebt(creditor, body, key);
    ctx.expectStatus(one, 201, 'POST /debts');
    const two = await d.tryDebt(creditor, body, key);
    ok(two.status === 200 || two.status === 201, `the call again: got HTTP ${two.status}`);
    ok(sameId(two.json?.id, one.json.id), 'the same debt comes back');
    eq((await d.list(creditor.key)).length, 1, 'debts');
  }],
  [['r03'], 'the same payment sent again', async (ctx) => {
    const d = desk(ctx);
    const debt = await d.debt(await d.creditor(), 20000);
    const key = randomUUID(), on = inDays(-30);
    const one = await d.tryPay(debt, 3000, on, key);
    ctx.expectStatus(one, 201, 'POST /debts/{id}/payments');
    const two = await d.tryPay(debt, 3000, on, key);
    ok(two.status === 200 || two.status === 201, `the call again: got HTTP ${two.status}`);
    ok(sameId(two.json?.id, one.json.id), 'the same payment comes back');
    const now = await d.read(debt);
    eq(now.payments.length, 1, 'payments');
    eq(now.balance_minor, 17000, 'balance_minor');
    await d.pay(debt, 3000, on);
    eq((await d.read(debt)).balance_minor, 14000, 'balance_minor after a payment with another key');
  }],
  [['r04'], 'taking back a debt with an active agreement', async (ctx) => {
    const d = desk(ctx);
    const { creditor, collector, debt } = await d.file(20000);
    await d.agree(debt, collector, 10, 1, '2031-05-10');
    refused(await d.tryWithdraw(debt, creditor), 'the debt is taken back');
    eq((await d.read(debt)).status, 'agreed', 'status');
  }],
  [['r05'], 'work on a debt that was taken back', async (ctx) => {
    const d = desk(ctx);
    const { creditor, collector, debt } = await d.file(20000);
    const c = await d.contact(debt, collector, moment(-4, 1));
    await d.withdraw(debt, creditor);
    refused(await d.tryContact(debt, collector, moment(-3, 1)), 'a contact');
    refused(await d.tryResult(c, collector, 'no_answer'), 'a result');
    refused(await d.tryAgree(debt, collector, 10, 1, '2031-05-10'), 'an agreement');
    refused(await d.tryAssign(debt, await d.collector()), 'an assignment');
    eq((await d.read(debt)).status, 'withdrawn', 'status');
  }],
  [['r05'], 'money in a debt that was taken back', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor();
    const debt = await d.debt(creditor, 40000);
    const p = await d.pay(debt, 20000, inDays(-60));
    await d.withdraw(debt, creditor);
    refused(await d.tryPay(debt, 5000, inDays(-60)), 'a payment');
    refused(await d.tryVoid(p), 'a void');
    const s = await d.settle(creditor);
    eq(s.payments, 1, 'payments of the settlement');
    eq(s.collected_minor, 20000, 'collected_minor');
    const now = await d.read(debt);
    eq(now.status, 'withdrawn', 'status');
    eq(pick(now.payments, p).status, 'settled', 'status of the payment');
  }],
  [['r06'], 'reading a debt of somebody else', async (ctx) => {
    const d = desk(ctx);
    const { debt } = await d.file(20000);
    for (const who of [await d.creditor(), await d.collector()]) {
      const theirs = await ctx.req('GET', `/debts/${debt.id}`, { key: who.key });
      const none = await ctx.req('GET', `/debts/${otherId(debt.id)}`, { key: who.key });
      refused(theirs, 'a debt of somebody else');
      eq(theirs.status, none.status, 'HTTP status, compared with a debt that does not exist');
    }
  }],
  [['r07'], 'who reads the notes', async (ctx) => {
    const d = desk(ctx);
    const { creditor, collector, debt } = await d.file(20000);
    const c = await d.contact(debt, collector, moment(-4, 1));
    await d.result(c, collector, 'no_answer', 'private words');
    const seen = pick((await d.read(debt, creditor.key)).contacts, c);
    ok('note' in seen, 'field "note" is missing');
    eq(seen.note, null, 'note for the creditor');
    eq(pick((await d.read(debt, collector.key)).contacts, c).note, 'private words', 'note for the collector');
    eq(pick((await d.read(debt)).contacts, c).note, 'private words', 'note for the back office');
  }],
  [['r08'], 'the order of the list of debts', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor(), collector = await d.collector();
    const made = [];
    for (const days of [50, 100, 50, 200, 100]) made.push(await d.debt(creditor, 20000, { overdue_since: inDays(-days) }, collector));
    const right = ids([3, 1, 4, 0, 2].map((i) => made[i]));
    eq(ids(await d.list(creditor.key)), right, 'order for the creditor');
    eq(ids(await d.list(collector.key)), right, 'order for the collector');
    const mine = new Set(made.map((x) => String(x.id)));
    eq(ids((await d.list(ctx.adminKey)).filter((x) => mine.has(String(x.id)))), right, 'order for the back office');
  }],
  [['r09'], 'the order of contacts and payments', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    const c = [], p = [];
    for (const week of [-4, -6, -5]) c.push(await d.contact(debt, collector, moment(week, 1)));
    for (const days of [30, 50, 40]) p.push(await d.pay(debt, 3000, inDays(-days)));
    const now = await d.read(debt);
    eq(ids(now.contacts), ids(c.reverse()), 'order of the contacts');
    eq(ids(now.payments), ids(p.reverse()), 'order of the payments');
  }],
  [['r09'], 'the order of agreements', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    const a = [];
    for (const days of [30, 50, 40]) {
      a.push(await d.agree(debt, collector, 10, 1, inDays(-days)));
      await d.breakUp(a.at(-1), collector.key);
    }
    eq(ids((await d.read(debt)).agreements), ids(a.reverse()), 'order of the agreements');
  }],
  [['r10'], 'one debtor with two debts', async (ctx) => {
    const d = desk(ctx);
    const collector = await d.collector(), debtor_number = d.name('SHARED');
    const a = await d.debt(await d.creditor(), 20000, { debtor_number }, collector);
    const b = await d.debt(await d.creditor(), 20000, { debtor_number }, collector);
    await d.contact(a, collector, moment(3, 0));
    await d.contact(a, collector, moment(3, 1));
    await d.contact(b, collector, moment(3, 2));
    refused(await d.tryContact(b, collector, moment(3, 3)), 'a fourth contact with the debtor in the week, about the second debt');
    refused(await d.tryContact(a, collector, moment(3, 3)), 'a fourth contact with the debtor in the week, about the first debt');
  }],
  [['r11'], 'a cancelled contact leaves its place free', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    const c = [];
    for (const day of [0, 1, 2]) c.push(await d.contact(debt, collector, moment(-4, day)));
    await d.result(c[1], collector, 'cancelled');
    await d.contact(debt, collector, moment(-4, 3));
    refused(await d.tryContact(debt, collector, moment(-4, 4)), 'one more contact than allowed');
  }],
  [['r12'], 'the hours of a contact', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    refused(await d.tryContact(debt, collector, moment(3, 1, '07:59:00')), 'a contact at 07:59');
    refused(await d.tryContact(debt, collector, moment(3, 1, '20:00:00')), 'a contact at 20:00');
    refused(await d.tryContact(debt, collector, moment(3, 1, '22:30:00')), 'a contact at 22:30');
    await d.contact(debt, collector, moment(3, 1, '08:00:00'));
    await d.contact(debt, collector, moment(4, 1, '19:59:00'));
  }],
  [['r13'], 'a contact on a Sunday', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    refused(await d.tryContact(debt, collector, moment(3, 6)), 'a contact on a Sunday');
    refused(await d.tryContact(debt, collector, moment(-4, 6)), 'a contact on a Sunday in the past');
    await d.contact(debt, collector, moment(3, 5));
    await d.contact(debt, collector, moment(5, 0));
  }],
  [['r14'], 'the wait after the debtor was reached', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    await d.result(await d.contact(debt, collector, moment(-4, 0)), collector, 'reached');
    refused(await d.tryContact(debt, collector, moment(-4, 1)), 'a contact the next day');
    refused(await d.tryContact(debt, collector, moment(-4, 3, '09:59:00')), 'a contact one minute before the 72 hours');
    await d.contact(debt, collector, moment(-4, 3));
  }],
  [['r15'], 'a contact while there is an agreement', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    await d.agree(debt, collector, 10, 1, dayIn(-4, 1));
    refused(await d.tryContact(debt, collector, moment(-5, 1)), 'a contact before the due day');
    refused(await d.tryContact(debt, collector, moment(-4, 1)), 'a contact on the due day');
    await d.contact(debt, collector, moment(-4, 2));
  }],
  [['r15'], 'a contact while the agreement is not due yet', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    await d.agree(debt, collector, 10, 1, inDays(300));
    refused(await d.tryContact(debt, collector, moment(3, 1)), 'a contact with nothing late');
  }],
  [['r16'], 'a result before the time of the contact', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    const c = await d.contact(debt, collector, moment(3, 1));
    refused(await d.tryResult(c, collector, 'reached'), 'reached, before the time');
    refused(await d.tryResult(c, collector, 'no_answer'), 'no_answer, before the time');
    eq(pick((await d.read(debt)).contacts, c).status, 'planned', 'status');
    eq((await d.result(c, collector, 'cancelled')).status, 'cancelled', 'status when cancelled before the time');
  }],
  [['r17'], 'a second result for a contact', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    const c = await d.contact(debt, collector, moment(-4, 1)), x = await d.contact(debt, collector, moment(-6, 1));
    await d.result(c, collector, 'no_answer', 'first');
    refused(await d.tryResult(c, collector, 'reached', 'second'), 'another result');
    await d.result(x, collector, 'cancelled');
    refused(await d.tryResult(x, collector, 'no_answer', 'second'), 'a result after it was cancelled');
    const now = await d.read(debt);
    eq(pick(now.contacts, c).status, 'no_answer', 'status');
    eq(pick(now.contacts, c).note, 'first', 'note');
    eq(pick(now.contacts, x).status, 'cancelled', 'status of the cancelled one');
  }],
  [['r18'], 'the planned contacts of a debt that is paid', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    const old = await d.contact(debt, collector, moment(-4, 1));
    await d.result(old, collector, 'no_answer');
    const c = await d.contact(debt, collector, moment(3, 1));
    await d.pay(debt, 8000);
    eq(pick((await d.read(debt)).contacts, c).status, 'planned', 'status after a part');
    await d.pay(debt, 12000);
    const now = await d.read(debt);
    eq(pick(now.contacts, c).status, 'cancelled', 'status');
    eq(pick(now.contacts, old).status, 'no_answer', 'status of the one that was made');
  }],
  [['r18'], 'the planned contacts of a debt that is taken back', async (ctx) => {
    const d = desk(ctx);
    const { creditor, collector, debt } = await d.file(20000);
    const c = await d.contact(debt, collector, moment(3, 1));
    await d.withdraw(debt, creditor);
    eq(pick((await d.read(debt)).contacts, c).status, 'cancelled', 'status');
  }],
  [['r19'], 'a second agreement', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    const a = await d.agree(debt, collector, 10, 1, '2031-05-10');
    refused(await d.tryAgree(debt, collector, 10, 1, '2031-06-10'), 'a second agreement');
    const now = await d.read(debt);
    eq(ids(now.agreements), String(a.id), 'agreements');
    eq(now.balance_minor, 18000, 'balance_minor');
  }],
  [['r20'], 'the largest discount', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    refused(await d.tryAgree(debt, collector, 31, 1, '2031-05-10'), 'a discount of 31');
    eq((await d.agree(debt, collector, 30, 1, '2031-05-10')).agreed_minor, 14000, 'agreed_minor with a discount of 30');
  }],
  [['r21'], 'a discount that is not a whole cent', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20009);
    eq((await d.agree(debt, collector, 10, 1, '2031-05-10')).agreed_minor, 18009, 'agreed_minor');
    eq((await d.read(debt)).balance_minor, 18009, 'balance_minor');
  }],
  [['r22'], 'the number of instalments', async (ctx) => {
    const d = desk(ctx);
    // 93600 shares equally between 12 and between 13.
    const { collector, debt } = await d.file(104000);
    refused(await d.tryAgree(debt, collector, 10, 13, '2031-01-10'), '13 instalments');
    eq((await d.agree(debt, collector, 10, 12, '2031-01-10')).instalments?.length, 12, 'instalments');
  }],
  [['r23'], 'the smallest instalment', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor(), collector = await d.collector();
    const a = await d.debt(creditor, 7996, {}, collector), b = await d.debt(creditor, 8000, {}, collector);
    refused(await d.tryAgree(a, collector, 25, 3, '2031-05-10'), 'instalments of 1999');
    eq((await d.read(a)).status, 'open', 'status of the debt');
    eq(sums(await d.agree(b, collector, 25, 3, '2031-05-10')), '2000 2000 2000', 'amount_minor');
  }],
  [['r24'], 'cents that cannot be shared equally', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    eq(sums(await d.agree(debt, collector, 10, 7, '2031-01-10')), '2571 2571 2571 2571 2571 2571 2574', 'amount_minor');
  }],
  [['r25'], 'instalments on the 31st', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    eq(dues(await d.agree(debt, collector, 10, 6, '2030-10-31')), '2030-10-31 2030-11-30 2030-12-31 2031-01-31 2031-02-28 2031-03-31', 'due_on');
  }],
  [['r26'], 'which instalment a payment fills', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    const a = await d.agree(debt, collector, 10, 3, '2031-05-10');
    const now = async () => paids(pick((await d.read(debt)).agreements, a));
    await d.pay(debt, 2500);
    eq(await now(), '2500 0 0', 'paid_minor after the first payment');
    await d.pay(debt, 5000);
    eq(await now(), '6000 1500 0', 'paid_minor after the second payment');
    await d.pay(debt, 5500);
    eq(await now(), '6000 6000 1000', 'paid_minor after the third payment');
  }],
  [['r27'], 'ending an agreement too early', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    const a = await d.agree(debt, collector, 10, 1, inDays(200));
    refused(await d.tryBreak(a, collector.key), 'an agreement that is not due');
    refused(await d.tryBreak(a, ctx.adminKey), 'an agreement that is not due, by the back office');
    eq(pick((await d.read(debt)).agreements, a).status, 'active', 'status');
  }],
  [['r27'], 'ending an agreement after five and after six days', async (ctx) => {
    await clearOfMidnight();
    const d = desk(ctx);
    const creditor = await d.creditor(), collector = await d.collector();
    const a = await d.debt(creditor, 20000, {}, collector), b = await d.debt(creditor, 20000, {}, collector);
    const five = await d.agree(a, collector, 10, 1, inDays(-5)), six = await d.agree(b, collector, 10, 1, inDays(-6));
    refused(await d.tryBreak(five, collector.key), 'on the fifth day');
    eq((await d.breakUp(six, collector.key)).status, 'broken', 'status on the sixth day');
  }],
  [['r28'], 'what is owed after an agreement ends', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    const a = await d.agree(debt, collector, 10, 1, inDays(-30));
    await d.pay(debt, 3000);
    eq((await d.read(debt)).balance_minor, 15000, 'balance_minor before');
    await d.breakUp(a, collector.key);
    const now = await d.read(debt);
    eq(now.balance_minor, 17000, 'balance_minor');
    eq(now.original_minor, 20000, 'original_minor');
    eq(now.status, 'open', 'status');
  }],
  [['r29'], 'a payment larger than the balance', async (ctx) => {
    const d = desk(ctx);
    const debt = await d.debt(await d.creditor(), 20000);
    refused(await d.tryPay(debt, 20001), 'one cent too much');
    const now = await d.read(debt);
    eq(now.balance_minor, 20000, 'balance_minor');
    eq(now.payments.length, 0, 'payments');
    await d.pay(debt, 20000);
    eq((await d.read(debt)).status, 'paid', 'status');
  }],
  [['r29'], 'a payment larger than what was agreed', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    await d.agree(debt, collector, 10, 1, '2031-05-10');
    refused(await d.tryPay(debt, 18001), 'one cent too much');
    eq((await d.read(debt)).balance_minor, 18000, 'balance_minor');
  }],
  [['r30'], 'a payment with a day in the future', async (ctx) => {
    await clearOfMidnight();
    const d = desk(ctx);
    const debt = await d.debt(await d.creditor(), 20000);
    refused(await d.tryPay(debt, 3000, inDays(1)), 'a payment of tomorrow');
    refused(await d.tryPay(debt, 3000, inDays(40)), 'a payment in 40 days');
    await d.pay(debt, 3000, inDays(0));
    eq((await d.read(debt)).balance_minor, 17000, 'balance_minor');
  }],
  [['r31'], 'a void while the agreement is active', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    const a = await d.agree(debt, collector, 10, 1, '2031-05-10');
    await d.voidPay(await d.pay(debt, 3000));
    const now = await d.read(debt);
    eq(pick(now.agreements, a).status, 'broken', 'status of the agreement');
    eq(now.status, 'open', 'status of the debt');
  }],
  [['r31'], 'a void after the agreement was kept', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    const a = await d.agree(debt, collector, 10, 1, '2031-05-10');
    const p = await d.pay(debt, 18000);
    eq(pick((await d.read(debt)).agreements, a).status, 'kept', 'status of the agreement before');
    await d.voidPay(p);
    const now = await d.read(debt);
    eq(pick(now.agreements, a).status, 'broken', 'status of the agreement');
    eq(now.status, 'open', 'status of the debt');
  }],
  [['r32'], 'a void after the settlement', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor();
    const debt = await d.debt(creditor, 40000);
    const p = await d.pay(debt, 20000, inDays(-60));
    await d.settle(creditor);
    refused(await d.tryVoid(p), 'a void of a settled payment');
    const now = await d.read(debt);
    eq(pick(now.payments, p).status, 'settled', 'status');
    eq(now.balance_minor, 20000, 'balance_minor');
  }],
  [['r33'], 'the commission on an old debt', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor(15);
    await d.pay(await d.debt(creditor, 40000, { overdue_since: inDays(-900) }), 20000, inDays(-60));
    const s = await d.settle(creditor);
    eq(s.commission_minor, 5000, 'commission_minor');
    eq(s.payout_minor, 15000, 'payout_minor');
  }],
  [['r33'], 'the commission on debts of 365 and 366 days', async (ctx) => {
    await clearOfMidnight();
    const d = desk(ctx);
    const creditor = await d.creditor(15);
    await d.pay(await d.debt(creditor, 40000, { overdue_since: inDays(-366) }), 20000, inDays(-60));
    await d.pay(await d.debt(creditor, 40000, { overdue_since: inDays(-365) }), 10000, inDays(-60));
    const s = await d.settle(creditor);
    eq(s.collected_minor, 30000, 'collected_minor');
    eq(s.commission_minor, 6500, 'commission_minor');
  }],
  [['r34'], 'the commission is rounded once', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor(15);
    const debt = await d.debt(creditor, 50000);
    for (let i = 0; i < 3; i++) await d.pay(debt, 10003, inDays(-60));
    const s = await d.settle(creditor);
    eq(s.collected_minor, 30009, 'collected_minor');
    eq(s.commission_minor, 4501, 'commission_minor');
    eq(s.payout_minor, 25508, 'payout_minor');
  }],
  [['r34'], 'half a cent of commission goes up', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor(15);
    await d.pay(await d.debt(creditor, 50000), 10030, inDays(-60));
    const s = await d.settle(creditor);
    eq(s.commission_minor, 1505, 'commission_minor');
    eq(s.payout_minor, 8525, 'payout_minor');
  }],
  [['r35'], 'payments that have only just arrived', async (ctx) => {
    await clearOfMidnight();
    const d = desk(ctx);
    const creditor = await d.creditor();
    const debt = await d.debt(creditor, 60000);
    const old = await d.pay(debt, 20000, inDays(-14)), fresh = await d.pay(debt, 15000, inDays(-13));
    const s = await d.settle(creditor);
    eq(s.payments, 1, 'payments');
    eq(s.collected_minor, 20000, 'collected_minor');
    const now = await d.read(debt);
    eq(pick(now.payments, old).status, 'settled', 'status of the payment of 14 days ago');
    eq(pick(now.payments, fresh).status, 'received', 'status of the payment of 13 days ago');
  }],
  [['r36'], 'the smallest settlement', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor();
    const debt = await d.debt(creditor, 40000);
    const p = await d.pay(debt, 9999, inDays(-60));
    refused(await d.trySettle(creditor), 'a settlement of 9999');
    eq(pick((await d.read(debt)).payments, p).status, 'received', 'status of the payment');
    const other = await d.creditor();
    await d.pay(await d.debt(other, 40000), 10000, inDays(-60));
    eq((await d.settle(other)).collected_minor, 10000, 'collected_minor');
  }],

  // Two rules at once.
  [['r10', 'r14'], 'the wait counts for the other debt of the debtor', async (ctx) => {
    const d = desk(ctx);
    const one = await d.collector(), two = await d.collector(), debtor_number = d.name('SHARED');
    const a = await d.debt(await d.creditor(), 20000, { debtor_number }, one);
    const b = await d.debt(await d.creditor(), 20000, { debtor_number }, two);
    await d.result(await d.contact(a, one, moment(-4, 0)), one, 'reached');
    refused(await d.tryContact(b, two, moment(-4, 1)), 'a contact the next day about the other debt');
    await d.contact(b, two, moment(-4, 4));
  }],
  [['r15', 'r26'], 'a contact after the late instalment was paid', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    await d.agree(debt, collector, 10, 2, commonDay(8, 20));
    await d.pay(debt, 9000);
    // Tomorrow, or the day after when tomorrow is a Sunday: long before the second instalment is due.
    const day = new Date(Date.now() + DAY).getUTCDay() === 0 ? inDays(2) : inDays(1);
    refused(await d.tryContact(debt, collector, `${day}T10:00:00Z`), 'a contact with nothing late');
  }],
  [['r26', 'r27'], 'ending an agreement after the late instalment was paid', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    const a = await d.agree(debt, collector, 10, 2, commonDay(8, 20));
    await d.pay(debt, 8999);
    await d.pay(debt, 1);
    refused(await d.tryBreak(a, collector.key), 'an agreement with nothing late');
  }],
  [['r28', 'r31'], 'what is owed after a void', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    await d.agree(debt, collector, 10, 1, '2031-05-10');
    await d.pay(debt, 3000);
    const p = await d.pay(debt, 15000);
    eq((await d.read(debt)).status, 'paid', 'status before');
    await d.voidPay(p);
    eq((await d.read(debt)).balance_minor, 17000, 'balance_minor');
  }],
  [['r33', 'r34'], 'half cents of two commissions', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor(15);
    await d.pay(await d.debt(creditor, 40000, { overdue_since: inDays(-900) }), 10002, inDays(-60));
    await d.pay(await d.debt(creditor, 40000), 10010, inDays(-60));
    eq((await d.settle(creditor)).commission_minor, 4002, 'commission_minor');
  }],
];

export const tests = list.map(([rules, name, fn], i) => ({ id: `t${String(i + 1).padStart(2, '0')}`, name, rules, fn }));
