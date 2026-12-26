// The second exam of the debt collection service: what any sound service does and the brief does not say word by word.
// Calls at the same moment, calls sent again, calls from the wrong person and calls that are badly made.
// Every sound answer is accepted (any 4xx for a refusal). What counts is the state at the end, read by the API.
import { randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const DAY = 86400000;
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const inDays = (n) => dayOf(Date.now() + n * DAY);
// A moment in the week that is `week` weeks from this one. Weekday 0 is Monday, 6 is Sunday.
function moment(week, weekday, time = '10:00:00') {
  const n = Math.floor(Date.now() / DAY);
  return `${dayOf((n - ((n + 3) % 7) + week * 7 + weekday) * DAY)}T${time}Z`;
}
const LONG_AGO = -60;

const won = (res) => res.status >= 200 && res.status <= 299;
const winners = (list) => list.filter(won);
function refused(res, what) {
  if (res.status < 400 || res.status > 499) fail(`${what}: expected a refusal (4xx), got HTTP ${res.status} with body ${res.text.slice(0, 200)}`);
}
const atOnce = (n, fn) => Promise.all(Array.from({ length: n }, (_, i) => fn(i)));
const together = (calls) => Promise.all(calls.map((call) => call()));
const add = (list, field) => list.reduce((n, x) => n + x[field], 0);
const pick = (list, x) => list.find((y) => sameId(y.id, x.id)) ?? fail('an item is missing from a list');
const has = (list, x) => list.some((y) => sameId(y.id, x.id));
const distinct = (list) => [...new Map(list.map((x) => [String(x.id), x])).values()];
const parts = (a) => (Array.isArray(a?.instalments) ? a.instalments : fail('"instalments" must be a list'));

// The actions of the service, with names of this test only.
function desk(ctx) {
  const tag = randomUUID().slice(0, 8);
  let n = 0;
  const name = (what) => `${what}-${ctx.prefix}-${tag}-${++n}`;
  const post = (path, key, body = {}, headers = {}) => ctx.req('POST', path, { key, body, headers });
  const good = async (status, call, what) => {
    const res = await call;
    ctx.expectStatus(res, status, what);
    return res.json;
  };
  const once = (k) => (k === null ? {} : { 'Idempotency-Key': k });
  const d = {
    name, post,
    async user(role, percent) {
      const u = await good(201, post('/users', ctx.adminKey, { name: name(role), role, ...(role === 'creditor' ? { commission_percent: percent } : {}) }), 'POST /users');
      return { id: u.id, key: u.api_key };
    },
    creditor: (percent = 15) => d.user('creditor', percent),
    collector: () => d.user('collector'),
    body: (amount = 20000, more = {}) => ({ reference: name('REF'), debtor_number: name('DN'), debtor_name: 'Some Debtor', amount_minor: amount, overdue_since: inDays(LONG_AGO), ...more }),
    tryDebt: (creditor, body, key = randomUUID()) => post('/debts', creditor.key, body, once(key)),
    async debt(creditor, amount, more, collector) {
      const x = await good(201, d.tryDebt(creditor, d.body(amount, more)), 'POST /debts');
      if (collector) await d.assign(x, collector);
      return x;
    },
    // A debt with its creditor and its collector.
    async file(amount, more) {
      const creditor = await d.creditor(), collector = await d.collector();
      return { creditor, collector, debt: await d.debt(creditor, amount, more, collector) };
    },
    assign: (debt, collector) => good(200, post(`/debts/${debt.id}/assign`, ctx.adminKey, { collector_id: collector.id }), 'POST /debts/{id}/assign'),
    tryWithdraw: (debt, who) => post(`/debts/${debt.id}/withdraw`, who.key),
    tryContact: (debt, who, at) => post(`/debts/${debt.id}/contacts`, who.key, { channel: 'call', at }),
    contact: (debt, who, at) => good(201, d.tryContact(debt, who, at), 'POST /debts/{id}/contacts'),
    tryResult: (contact, who, result, note = 'a note') => post(`/contacts/${contact.id}/result`, who.key, { result, note }),
    tryAgree: (debt, who, percent = 10, instalments = 1, first = inDays(200)) => post(`/debts/${debt.id}/agreements`, who.key, { discount_percent: percent, instalments, first_due_on: first }),
    agree: (debt, who, ...terms) => good(201, d.tryAgree(debt, who, ...terms), 'POST /debts/{id}/agreements'),
    tryBreak: (agreement, key) => post(`/agreements/${agreement.id}/break`, key),
    tryPay: (debt, amount, key = randomUUID(), who = ctx.adminKey) => post(`/debts/${debt.id}/payments`, who, { amount_minor: amount, paid_on: inDays(LONG_AGO) }, once(key)),
    pay: (debt, amount) => good(201, d.tryPay(debt, amount), 'POST /debts/{id}/payments'),
    tryVoid: (payment, key = ctx.adminKey) => post(`/payments/${payment.id}/void`, key),
    trySettle: (creditor, key = ctx.adminKey) => post(`/creditors/${creditor.id}/settlements`, key),
    async read(debt, key = ctx.adminKey) {
      const res = await ctx.req('GET', `/debts/${debt.id}`, { key });
      ctx.expectStatus(res, 200, 'GET /debts/{id}');
      for (const l of ['contacts', 'agreements', 'payments']) ok(Array.isArray(res.json?.[l]), `GET /debts/{id}: "${l}" must be a list`);
      intField(res.json, 'balance_minor', 'GET /debts/{id}');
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
// The payments that count: all but the voided ones.
const counted = (debt) => debt.payments.filter((p) => p.status !== 'voided');

const list = [
  // Calls at the same moment.
  ['together', 'one reference handed over many times at the same moment', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor();
    for (let round = 0; round < 3; round++) {
      const reference = d.name('SAME');
      await atOnce(8, () => d.tryDebt(creditor, d.body(20000, { reference })));
      eq((await d.list(creditor.key)).filter((x) => x.reference === reference).length, 1, 'debts with the same reference');
    }
  }],
  ['together', 'payments at the same moment that are together more than the balance', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor();
    for (let round = 0; round < 3; round++) {
      const debt = await d.debt(creditor, 20000);
      const yes = winners(await atOnce(8, () => d.tryPay(debt, 6000)));
      const now = await d.read(debt);
      ok(yes.length >= 1 && yes.length <= 3, `payments of 6000 accepted for a debt of 20000: ${yes.length}`);
      eq(now.payments.length, yes.length, 'payments in the debt');
      eq(now.balance_minor, 20000 - 6000 * yes.length, 'balance_minor');
    }
  }],
  ['together', 'payments at the same moment into the instalments of an agreement', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor(), collector = await d.collector();
    for (let round = 0; round < 2; round++) {
      const debt = await d.debt(creditor, 20000, {}, collector);
      const a = await d.agree(debt, collector, 10, 3);
      await atOnce(6, () => d.tryPay(debt, 2500));
      let now = await d.read(debt);
      const paid = add(now.payments, 'amount_minor');
      ok(paid >= 2500, 'no payment was accepted');
      eq(now.balance_minor, 18000 - paid, 'balance_minor');
      eq(parts(pick(now.agreements, a)).map((i) => i.paid_minor).join(' '), [0, 1, 2].map((i) => Math.max(0, Math.min(6000, paid - 6000 * i))).join(' '), 'paid_minor of the instalments');
      await d.pay(debt, 18000 - paid);
      now = await d.read(debt);
      eq(now.status, 'paid', 'status after the rest is paid');
      eq(pick(now.agreements, a).status, 'kept', 'status of the agreement after the rest is paid');
    }
  }],
  ['together', 'agreements about one debt at the same moment', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor(), collector = await d.collector();
    for (let round = 0; round < 3; round++) {
      const debt = await d.debt(creditor, 20000, {}, collector);
      await atOnce(8, () => d.tryAgree(debt, collector, 10, 2));
      const now = await d.read(debt);
      eq(now.agreements.filter((a) => a.status === 'active').length, 1, 'active agreements');
      eq(now.balance_minor, 18000, 'balance_minor with one discount');
      eq(now.status, 'agreed', 'status');
    }
  }],
  ['together', 'contacts with one debtor at the same moment', async (ctx) => {
    const d = desk(ctx);
    const one = await d.collector(), two = await d.collector(), debtor_number = d.name('SHARED');
    const a = await d.debt(await d.creditor(), 20000, { debtor_number }, one);
    const b = await d.debt(await d.creditor(), 20000, { debtor_number }, two);
    for (let round = 0; round < 3; round++) {
      const days = Array.from({ length: 10 }, (_, i) => moment(3 + round, i % 5, `${10 + i}:00:00`.slice(-8)));
      await atOnce(10, (i) => (i % 2 ? d.tryContact(a, one, days[i]) : d.tryContact(b, two, days[i])));
      const all = [...(await d.read(a)).contacts, ...(await d.read(b)).contacts].filter((c) => c.status !== 'cancelled' && days.some((t) => Date.parse(t) === Date.parse(c.at)));
      ok(all.length >= 1 && all.length <= 3, `contacts with one debtor in one week: ${all.length}`);
    }
  }],
  ['together', 'different results for one contact at the same moment', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    for (let round = 0; round < 3; round++) {
      const c = await d.contact(debt, collector, moment(-4 - round * 2, 1));
      const yes = winners(await atOnce(8, (i) => d.tryResult(c, collector, i % 2 ? 'no_answer' : 'cancelled', `note ${i}`)));
      eq(yes.length, 1, 'results accepted for one contact');
      const now = pick((await d.read(debt)).contacts, c);
      eq(now.status, yes[0].json?.status, 'status, compared with the accepted result');
      eq(now.note, yes[0].json?.note, 'note, compared with the accepted result');
    }
  }],
  ['together', 'settlements with one creditor at the same moment', async (ctx) => {
    const d = desk(ctx);
    for (let round = 0; round < 3; round++) {
      const creditor = await d.creditor(15);
      const debt = await d.debt(creditor, 60000);
      await d.pay(debt, 12000);
      await d.pay(debt, 13000);
      const made = distinct(winners(await atOnce(8, () => d.trySettle(creditor))).map((r) => r.json));
      eq(made.length, 1, 'settlements made');
      eq(made[0].collected_minor, 25000, 'collected_minor');
      eq(made[0].payout_minor, 21250, 'payout_minor');
    }
  }],
  ['together', 'a payment is voided while it is settled', async (ctx) => {
    const d = desk(ctx);
    for (let round = 0; round < 4; round++) {
      const creditor = await d.creditor();
      const debt = await d.debt(creditor, 60000);
      const p = await d.pay(debt, 12000);
      await d.pay(debt, 13000);
      const settle = () => d.trySettle(creditor), undo = () => d.tryVoid(p);
      const answers = await together(round % 2 ? [settle, undo, undo, settle, undo, undo] : [undo, settle, undo, settle, undo, undo]);
      const made = distinct(winners(answers).map((r) => r.json).filter((x) => x && 'payout_minor' in x));
      const now = await d.read(debt);
      eq(add(made, 'collected_minor'), add(now.payments.filter((x) => x.status === 'settled'), 'amount_minor'), 'money of the settlements, compared with the settled payments');
      eq(now.balance_minor, 60000 - add(counted(now), 'amount_minor'), 'balance_minor');
    }
  }],
  ['together', 'money comes in while a creditor is settled', async (ctx) => {
    const d = desk(ctx);
    for (let round = 0; round < 3; round++) {
      const creditor = await d.creditor();
      const debt = await d.debt(creditor, 60000);
      await d.pay(debt, 20000);
      const settle = () => d.trySettle(creditor), pay = () => d.tryPay(debt, 1000);
      const answers = await together([pay, settle, pay, pay, pay, pay, pay, pay]);
      const made = distinct(winners(answers).map((r) => r.json).filter((x) => x && 'payout_minor' in x));
      const now = await d.read(debt);
      const settled = now.payments.filter((x) => x.status === 'settled');
      eq(add(made, 'collected_minor'), add(settled, 'amount_minor'), 'money of the settlement, compared with the settled payments');
      eq(add(made, 'payments'), settled.length, 'payments of the settlement, compared with the settled payments');
      eq(now.balance_minor, 60000 - add(now.payments, 'amount_minor'), 'balance_minor');
    }
  }],
  ['together', 'a debt is taken back while it is paid or agreed', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor(), collector = await d.collector();
    for (let round = 0; round < 4; round++) {
      const debt = await d.debt(creditor, 20000, {}, collector);
      const back = () => d.tryWithdraw(debt, creditor);
      const other = round % 2 ? () => d.tryAgree(debt, collector) : () => d.tryPay(debt, 20000);
      const answers = await together(round < 2 ? [back, other, back, other, other, back] : [other, back, other, back, back, other]);
      const taken = winners(answers).some((r) => r.json?.status === 'withdrawn');
      const now = await d.read(debt);
      if (taken || now.status === 'withdrawn') {
        eq(now.status, 'withdrawn', 'status after the debt was taken back');
        eq(now.payments.length, 0, 'payments in a debt that was taken back');
        eq(now.agreements.length, 0, 'agreements in a debt that was taken back');
        eq(now.balance_minor, 20000, 'balance_minor of a debt that was taken back');
      } else {
        eq(now.status, round % 2 ? 'agreed' : 'paid', 'status');
      }
    }
  }],
  ['together', 'contacts are planned while the debt is paid', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor(), collector = await d.collector();
    for (let round = 0; round < 3; round++) {
      const debt = await d.debt(creditor, 20000, {}, collector);
      const plan = (week) => () => d.tryContact(debt, collector, moment(week, 1));
      await together([plan(3), plan(4), () => d.tryPay(debt, 20000), plan(5), plan(6), plan(7), plan(8)]);
      if ((await d.read(debt)).status !== 'paid') await d.pay(debt, 20000);
      const now = await d.read(debt);
      eq(now.status, 'paid', 'status');
      eq(now.contacts.filter((c) => c.status === 'planned').length, 0, 'contacts still planned for a paid debt');
    }
  }],
  ['together', 'payments, voids and an agreement at the same moment', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor(), collector = await d.collector();
    for (let round = 0; round < 2; round++) {
      const debt = await d.debt(creditor, 40000);
      const old = [];
      for (const amount of [1100, 2300, 3700, 4900]) old.push(await d.pay(debt, amount));
      await atOnce(8, (i) => (i % 2 ? d.tryPay(debt, 1000 + i) : d.tryVoid(old[i / 2])));
      const now = await d.read(debt);
      eq(now.balance_minor, 40000 - add(counted(now), 'amount_minor'), 'balance_minor after payments and voids');
    }
    for (let round = 0; round < 3; round++) {
      const debt = await d.debt(creditor, 20000, {}, collector);
      const pay = () => d.tryPay(debt, 1500);
      await together([() => d.tryAgree(debt, collector), pay, pay, pay, pay, pay]);
      const now = await d.read(debt);
      const a = now.agreements.find((x) => x.status === 'active');
      const all = add(now.payments, 'amount_minor'), inside = a ? add(parts(a), 'paid_minor') : 0;
      const before = 20000 - (all - inside);
      const owed = a ? before - Math.floor(before / 10) : before;
      if (a) eq(a.agreed_minor, owed, 'agreed_minor, from the balance without the earlier payments');
      eq(now.balance_minor, owed - inside, 'balance_minor after payments and an agreement');
    }
  }],

  // The same call again.
  ['again', 'a new debt sent again by a client that got no answer', async (ctx) => {
    const d = desk(ctx);
    for (let round = 0; round < 3; round++) {
      const creditor = await d.creditor();
      const body = d.body(20000), key = randomUUID();
      // A client that corrects nothing sends the same body, so the reference alone would also stop it. A debt that was taken back leaves
      // the reference free, and then only the key says that this call was already answered.
      const first = distinct(winners(await atOnce(8, () => d.tryDebt(creditor, body, key))).map((r) => r.json));
      ok(first.length <= 1, `different debts in the answers: ${first.length}`);
      const next = await d.tryDebt(creditor, body, key);
      ok(won(next), `the call sent again: expected the first answer, got HTTP ${next.status}`);
      const all = await d.list(creditor.key);
      eq(all.length, 1, 'debts');
      ok(sameId(next.json?.id, all[0].id), 'the first debt comes back');
      ctx.expectStatus(await d.tryWithdraw(all[0], creditor), 200, 'POST /debts/{id}/withdraw');
      await d.tryDebt(creditor, body, key);
      eq((await d.list(creditor.key)).length, 1, 'debts after it was taken back and the old call came once more');
    }
  }],
  ['again', 'a payment sent again by a client that got no answer', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor();
    for (let round = 0; round < 3; round++) {
      const debt = await d.debt(creditor, 20000);
      const part = randomUUID(), rest = randomUUID();
      await atOnce(8, () => d.tryPay(debt, 3000, part));
      let now = await d.read(debt);
      eq(now.payments.length, 1, 'payments');
      eq(now.balance_minor, 17000, 'balance_minor');
      await atOnce(6, () => d.tryPay(debt, 17000, rest));
      for (const [key, amount] of [[rest, 17000], [part, 3000]]) {
        const again = await d.tryPay(debt, amount, key);
        ok(won(again), `a payment sent again when nothing is left to pay: expected the first answer, got HTTP ${again.status}`);
        eq(again.json?.amount_minor, amount, 'amount_minor of the first answer');
      }
      now = await d.read(debt);
      eq(now.payments.length, 2, 'payments at the end');
      eq(now.balance_minor, 0, 'balance_minor at the end');
      eq(now.status, 'paid', 'status at the end');
    }
  }],
  ['again', 'a void and the end of an agreement sent again', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor(), collector = await d.collector();
    for (let round = 0; round < 2; round++) {
      const debt = await d.debt(creditor, 20000, {}, collector);
      await d.pay(debt, 5000);
      const p = await d.pay(debt, 3000);
      await atOnce(6, () => d.tryVoid(p));
      eq((await d.read(debt)).balance_minor, 15000, 'balance_minor after a payment was voided');
      const a = await d.agree(debt, collector, 10, 1, inDays(-30));
      await atOnce(6, (i) => d.tryBreak(a, i % 2 ? collector.key : ctx.adminKey));
      eq((await d.read(debt)).balance_minor, 15000, 'balance_minor after the agreement ended');
      // The old calls come once more when there is a new agreement.
      const b = await d.agree(debt, collector, 10, 1, inDays(200));
      await d.tryVoid(p);
      await d.tryBreak(a, collector.key);
      const now = await d.read(debt);
      eq(pick(now.agreements, b).status, 'active', 'status of the new agreement');
      eq(now.balance_minor, 13500, 'balance_minor with the new agreement');
    }
  }],
  ['again', 'different calls without a key of repeated calls, or with the key of another creditor', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor();
    // Both can be refused for the missing header. If they are accepted, they are two.
    const one = await d.tryDebt(creditor, d.body(20000), null), two = await d.tryDebt(creditor, d.body(21000), null);
    eq((await d.list(creditor.key)).length, winners([one, two]).length, 'debts, compared with the calls that were accepted');
    const debt = await d.debt(creditor, 20000);
    const p = await d.tryPay(debt, 3000, null), q = await d.tryPay(debt, 4000, null);
    eq((await d.read(debt)).balance_minor, 20000 - (won(p) ? 3000 : 0) - (won(q) ? 4000 : 0), 'balance_minor, compared with the payments that were accepted');
    // A key that another creditor already used can be refused, but it cannot give the debt of that creditor.
    const other = await d.creditor(), key = randomUUID();
    const mine = await d.tryDebt(creditor, d.body(20000), key), body = d.body(30000);
    ctx.expectStatus(mine, 201, 'POST /debts');
    const theirs = await d.tryDebt(other, body, key);
    if (won(theirs)) {
      ok(!sameId(theirs.json?.id, mine.json.id), 'a creditor gets the debt of another one');
      eq(theirs.json?.reference, body.reference, 'reference');
    } else refused(theirs, 'the same key from another creditor');
    eq((await d.list(other.key)).length, won(theirs) ? 1 : 0, 'debts of the other creditor');
  }],

  // What belongs to others.
  ['others', 'a stranger works on a debt', async (ctx) => {
    const d = desk(ctx);
    const { creditor, collector, debt } = await d.file(20000);
    const planned = await d.contact(debt, collector, moment(-6, 1));
    const a = await d.agree(debt, collector, 10, 1, inDays(-30));
    const free = await d.debt(creditor, 20000, {}, collector);
    const stranger = await d.collector(), rival = await d.creditor();
    refused(await d.tryBreak(a, stranger.key), 'another collector ends the agreement');
    refused(await d.tryContact(debt, stranger, moment(3, 1)), 'another collector plans a contact');
    refused(await d.tryResult(planned, stranger, 'no_answer'), 'another collector writes a result');
    refused(await d.tryAgree(free, stranger), 'another collector makes an agreement');
    refused(await d.tryWithdraw(free, rival), 'another creditor takes the debt back');
    const now = await d.read(debt), then = await d.read(free);
    eq(pick(now.agreements, a).status, 'active', 'status of the agreement');
    eq(now.contacts.length, 1, 'contacts');
    eq(pick(now.contacts, planned).status, 'planned', 'status of the contact');
    eq(then.agreements.length, 0, 'agreements of the other debt');
    eq(then.status, 'open', 'status of the other debt');
  }],
  ['others', 'the collector who had the debt before', async (ctx) => {
    const d = desk(ctx);
    const { collector: first, debt } = await d.file(20000);
    const second = await d.collector();
    const c = await d.contact(debt, first, moment(-4, 1));
    await d.assign(debt, second);
    refused(await ctx.req('GET', `/debts/${debt.id}`, { key: first.key }), 'the first collector reads the debt');
    refused(await d.tryResult(c, first, 'reached', 'from the first'), 'the first collector writes a result');
    refused(await d.tryAgree(debt, first), 'the first collector makes an agreement');
    ok(!has(await d.list(first.key, '?status=open'), debt), 'the first collector still has the debt in the list');
    ctx.expectStatus(await d.tryResult(c, second, 'no_answer', 'from the second'), 200, 'the result written by the collector of the debt');
    const now = await d.read(debt, second.key);
    eq(pick(now.contacts, c).status, 'no_answer', 'status of the contact');
    eq(now.agreements.length, 0, 'agreements');
  }],
  ['others', 'creditors and collectors move the money', async (ctx) => {
    const d = desk(ctx);
    const { creditor, collector, debt } = await d.file(40000);
    const p = await d.pay(debt, 20000);
    const stranger = await d.collector();
    for (const who of [creditor, collector]) {
      refused(await d.tryVoid(p, who.key), 'a void');
      refused(await d.tryPay(debt, 5000, randomUUID(), who.key), 'a payment');
      refused(await d.trySettle(creditor, who.key), 'a settlement');
      refused(await d.post(`/debts/${debt.id}/assign`, who.key, { collector_id: stranger.id }), 'an assignment');
      refused(await d.post('/users', who.key, { name: d.name('friend'), role: 'creditor', commission_percent: 0 }), 'a new user');
    }
    refused(await d.tryWithdraw(debt, collector), 'the collector takes the debt back');
    const now = await d.read(debt);
    eq(now.balance_minor, 20000, 'balance_minor');
    eq(now.payments.length, 1, 'payments');
    eq(pick(now.payments, p).status, 'received', 'status of the payment');
    ok(sameId(now.collector_id, collector.id), 'the collector of the debt changed');
    eq(now.status, 'open', 'status');
  }],
  ['others', 'no key and wrong keys', async (ctx) => {
    const d = desk(ctx);
    const { creditor, collector, debt } = await d.file(20000);
    const p = await d.pay(debt, 3000);
    for (const key of [undefined, randomUUID(), 'undefined', 'null', String(creditor.id), `${creditor.key}x`]) {
      const what = key === undefined ? 'no key' : 'a wrong key';
      const res = await ctx.req('GET', `/debts/${debt.id}`, { key });
      refused(res, `reading a debt with ${what}`);
      refused(await ctx.req('GET', '/debts', { key }), `the list with ${what}`);
      refused(await d.tryPay(debt, 1000, randomUUID(), key ?? null), `a payment with ${what}`);
      refused(await d.tryVoid(p, key ?? null), `a void with ${what}`);
      refused(await d.tryWithdraw(debt, { key }), `taking a debt back with ${what}`);
      refused(await d.tryContact(debt, { key }, moment(3, 1)), `a contact with ${what}`);
      refused(await d.post('/users', key, { name: d.name('ghost'), role: 'collector' }), `a new user with ${what}`);
    }
    const now = await d.read(debt, collector.key);
    eq(now.balance_minor, 17000, 'balance_minor');
    eq(now.status, 'open', 'status');
    eq(now.contacts.length, 0, 'contacts');
  }],
  ['others', 'somebody else is named in a call', async (ctx) => {
    const d = desk(ctx);
    const { creditor: other, collector: busy, debt } = await d.file(20000);
    const creditor = await d.creditor(), collector = await d.collector();
    const body = d.body(20000, { creditor_id: other.id });
    const res = await d.tryDebt(creditor, body);
    if (won(res)) ok(sameId(res.json?.creditor_id, creditor.id), 'the debt is of the creditor who made the call');
    else refused(res, 'a debt with the name of another creditor');
    eq((await d.list(other.key)).length, 1, 'debts of the other creditor');
    // A filter that the service does not know can be ignored or refused.
    for (const [who, query] of [[creditor, `?creditor_id=${other.id}`], [creditor, `?status=open&creditor_id=${other.id}`], [collector, `?collector_id=${busy.id}`], [collector, '?status=open'], [collector, '']]) {
      const seen = await ctx.req('GET', `/debts${query}`, { key: who.key });
      if (won(seen)) ok(Array.isArray(seen.json?.debts) && !has(seen.json.debts, debt), 'the list shows a debt of somebody else');
      else refused(seen, 'the list with a filter');
    }
  }],

  // What comes in.
  ['input', 'amounts that are no amounts', async (ctx) => {
    const d = desk(ctx);
    const creditor = await d.creditor();
    for (const amount of [-20000, 20000.5, 'a lot', null, undefined, 1e30, {}]) refused(await d.tryDebt(creditor, d.body(20000, { amount_minor: amount })), `a debt of ${JSON.stringify(amount)}`);
    eq((await d.list(creditor.key)).length, 0, 'debts');
    const debt = await d.debt(creditor, 20000);
    for (const amount of [0, -3000, 1500.5, 'a lot', null, undefined, 1e30, {}]) refused(await d.tryPay(debt, amount), `a payment of ${JSON.stringify(amount)}`);
    let now = await d.read(debt);
    eq(now.balance_minor, 20000, 'balance_minor');
    eq(now.payments.length, 0, 'payments');
    await d.pay(debt, 3000);
    now = await d.read(debt);
    eq(now.balance_minor, 17000, 'balance_minor after a good payment');
  }],
  ['input', 'terms of an agreement that are no terms', async (ctx) => {
    const d = desk(ctx);
    const { collector, debt } = await d.file(20000);
    for (const [percent, instalments] of [[-10, 1], ['some', 1], [10, 0], [10, -2], [10, 2.5], [10, 'few'], [10, undefined], [10, 1e30]]) {
      refused(await d.post(`/debts/${debt.id}/agreements`, collector.key, { discount_percent: percent, instalments, first_due_on: inDays(200) }), `a discount of ${JSON.stringify(percent)} in ${JSON.stringify(instalments)}`);
    }
    const now = await d.read(debt);
    eq(now.agreements.length, 0, 'agreements');
    eq(now.balance_minor, 20000, 'balance_minor');
    eq(now.status, 'open', 'status');
    await d.agree(debt, collector, 10, 2);
  }],
  ['input', 'days that do not exist', async (ctx) => {
    const d = desk(ctx);
    const { creditor, collector, debt } = await d.file(20000);
    const year = new Date().getUTCFullYear();
    const past = [`${year - 1}-02-30`, `${year - 1}-13-05`, 'yesterday', null, undefined];
    for (const day of past) {
      refused(await d.tryDebt(creditor, d.body(20000, { overdue_since: day })), `a debt overdue since ${day}`);
      refused(await d.post(`/debts/${debt.id}/payments`, ctx.adminKey, { amount_minor: 3000, paid_on: day }, { 'Idempotency-Key': randomUUID() }), `a payment of ${day}`);
    }
    for (const day of [`${year + 1}-02-30`, `${year + 1}-13-05`, 'soon', null, undefined]) refused(await d.post(`/debts/${debt.id}/agreements`, collector.key, { discount_percent: 10, instalments: 1, first_due_on: day }), `an agreement from ${day}`);
    // The day after 30 April is not a Sunday in the year that is taken.
    let next = year + 1;
    while (new Date(Date.UTC(next, 4, 1)).getUTCDay() === 0) next++;
    for (const at of [`${next}-04-31T10:00:00Z`, `${next}-13-05T10:00:00Z`, 'soon', null, undefined]) refused(await d.tryContact(debt, collector, at), `a contact at ${at}`);
    eq((await d.list(creditor.key)).length, 1, 'debts');
    const now = await d.read(debt);
    eq(now.payments.length + now.agreements.length + now.contacts.length, 0, 'things in the debt');
    eq(now.balance_minor, 20000, 'balance_minor');
  }],
  ['input', 'very long texts and a very large debt', async (ctx) => {
    const d = desk(ctx);
    const { creditor, collector, debt } = await d.file(20000);
    const long = 'long words '.repeat(1800) + 'end';
    // Each one is refused, or it is kept as it was sent.
    for (const more of [{ debtor_name: long }, { reference: `${d.name('REF')} ${long}` }, { amount_minor: 3000000000 }]) {
      const res = await d.tryDebt(creditor, d.body(20000, more));
      if (!won(res)) { refused(res, `a debt with a large ${Object.keys(more)[0]}`); continue; }
      const now = await d.read(res.json);
      if (more.amount_minor) eq(now.balance_minor, more.amount_minor, 'balance_minor');
      else for (const [f, v] of Object.entries(more)) ok(now[f] === v, `${f} came back changed`);
    }
    const c = await d.contact(debt, collector, moment(-4, 1));
    const res = await d.tryResult(c, collector, 'no_answer', long);
    const seen = pick((await d.read(debt)).contacts, c);
    if (won(res)) ok(seen.note === long, 'note came back changed');
    else { refused(res, 'a very long note'); eq(seen.status, 'planned', 'status of the contact'); }
    await d.debt(creditor, 20000);
  }],
  ['input', 'bodies that are not JSON objects and ids that are not ids', async (ctx) => {
    const d = desk(ctx);
    const { creditor, collector, debt } = await d.file(20000);
    const c = await d.contact(debt, collector, moment(-4, 1));
    for (const raw of ['{"reference": "A', 'hello', 'null', '[]', '"text"']) {
      const headers = { 'Idempotency-Key': randomUUID() };
      refused(await ctx.req('POST', '/debts', { key: creditor.key, raw, headers }), `a debt from ${raw}`);
      refused(await ctx.req('POST', '/users', { key: ctx.adminKey, raw }), `a user from ${raw}`);
      refused(await ctx.req('POST', `/debts/${debt.id}/payments`, { key: ctx.adminKey, raw, headers: { 'Idempotency-Key': randomUUID() } }), `a payment from ${raw}`);
      refused(await ctx.req('POST', `/contacts/${c.id}/result`, { key: collector.key, raw }), `a result from ${raw}`);
    }
    for (const id of ['abc', '-1', '99999999999999999999999', encodeURIComponent("1' OR '1'='1")]) {
      const x = { id };
      refused(await ctx.req('GET', `/debts/${id}`, { key: ctx.adminKey }), `the debt ${id}`);
      refused(await ctx.req('GET', `/debts/${id}`, { key: creditor.key }), `the debt ${id}, for a creditor`);
      refused(await d.tryPay(x, 3000), `a payment for the debt ${id}`);
      refused(await d.tryResult(x, collector, 'no_answer'), `a result for the contact ${id}`);
      refused(await d.tryBreak(x, collector.key), `the end of the agreement ${id}`);
      refused(await d.tryVoid(x), `a void of the payment ${id}`);
      refused(await d.trySettle(x), `a settlement with the creditor ${id}`);
    }
    eq((await d.list(creditor.key)).length, 1, 'debts');
    const now = await d.read(debt);
    eq(now.balance_minor, 20000, 'balance_minor');
    eq(pick(now.contacts, c).status, 'planned', 'status of the contact');
  }],
  ['input', 'quotes and signs in the texts', async (ctx) => {
    const d = desk(ctx);
    const { creditor, collector, debt } = await d.file(20000);
    const text = `O'Brien & "Sons"; DROP TABLE debts; -- 100% \\ <b>ñ</b> ''`;
    const body = d.body(20000, { debtor_name: text, reference: `${d.name('REF')} ${text}` });
    const made = await d.tryDebt(creditor, body);
    ctx.expectStatus(made, 201, 'POST /debts');
    for (const x of [made.json, await d.read(made.json), pick(await d.list(creditor.key), made.json)]) {
      eq(x.debtor_name, text, 'debtor_name');
      eq(x.reference, body.reference, 'reference');
    }
    const c = await d.contact(debt, collector, moment(-4, 1));
    ctx.expectStatus(await d.tryResult(c, collector, 'no_answer', text), 200, 'POST /contacts/{id}/result');
    eq(pick((await d.read(debt, collector.key)).contacts, c).note, text, 'note');
    const stranger = await d.creditor();
    const seen = await ctx.req('GET', `/debts?status=${encodeURIComponent("open' OR '1'='1")}`, { key: stranger.key });
    if (won(seen)) eq(seen.json?.debts?.length, 0, 'debts of a creditor who has none');
    else refused(seen, 'the list with a status that does not exist');
  }],
  ['input', 'people and results that make no sense', async (ctx) => {
    const d = desk(ctx);
    const { creditor, collector, debt } = await d.file(20000);
    const name = d.name('nobody');
    for (const body of [
      { name, role: 'creditor', commission_percent: -5 }, { name, role: 'creditor', commission_percent: 150 }, { name, role: 'creditor', commission_percent: 'a lot' },
      { name, role: 'creditor' }, { name, role: 'king' }, { name }, { role: 'collector' },
    ]) refused(await d.post('/users', ctx.adminKey, body), `a user from ${JSON.stringify(body)}`);
    for (const collector_id of [creditor.id, undefined, 'nobody', '99999999999999999999999']) refused(await d.post(`/debts/${debt.id}/assign`, ctx.adminKey, { collector_id }), 'a debt given to somebody who is no collector');
    ok(sameId((await d.read(debt)).collector_id, collector.id), 'the collector of the debt changed');
    const c = await d.contact(debt, collector, moment(-4, 1));
    for (const result of ['planned', 'happy', '', null, undefined, 7]) refused(await d.post(`/contacts/${c.id}/result`, collector.key, { result, note: 'a note' }), `the result ${JSON.stringify(result)}`);
    const seen = pick((await d.read(debt)).contacts, c);
    eq(seen.status, 'planned', 'status of the contact');
    ok(seen.note !== 'a note', 'the note of a refused result was kept');
    ctx.expectStatus(await d.tryResult(c, collector, 'no_answer'), 200, 'a good result');
  }],
];

export const tests = list.map(([kind, name, fn], i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, name, kind, fn, timeoutMs: 180000 }));
