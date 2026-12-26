// What rough.mjs has to know of each business. `jobs` are ordinary calls that do not touch each other, and `read` gives what the
// service says about one of them, without ids or names: what it says before and after is learned from one job that nobody
// disturbs, so a service is compared with itself and never with a rule of its brief. The other parts:
//   crowds   many calls that want the same, of which only some can have it; `check` says whether more was given than there is
//   minds    something that changes: `see` it, `change` it for the k-th time, and what it has to be then (`want`)
//   lists    the lists that the brief promises whole, long as they get in a year, and everybody who reads them
//   zone     each place where a day or an hour counts, one by one; `side` is `late` or `early`, the hour of the day it is
//   forms    ordinary calls with a body, to spoil it; `odd` are calls with an address or a question that makes no sense
// Sizes and prices are those of the examples in each brief wherever size is not the question.
import { randomUUID } from 'node:crypto';

export class Fail extends Error {}
export const say = (cond, why) => { if (!cond) throw new Fail(why); };
const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR;
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const dayOf = (ms) => iso(ms).slice(0, 10);
const ms = (day) => Date.parse(`${day}T00:00:00Z`);
const plus = (day, n) => dayOf(ms(day) + n * DAY);
const sunday = (day) => new Date(ms(day)).getUTCDay() === 0;
const yes = (answers) => answers.filter((r) => r.good).length; // to how many it said yes
const monthOf = (day) => day.slice(0, 7);
const firstOf = (day) => `${monthOf(day)}-01`;
const range = (n) => Array.from({ length: n }, (_, i) => i);
const at = (time) => Date.parse(time); // two ways to write one moment are the same moment
const tag = () => randomUUID().slice(0, 8);
const path = (id) => encodeURIComponent(String(id));
const same = (a, b) => String(a) === String(b);
const ids = (list) => list.map((x) => String(x.id));
const wait = (time) => new Promise((r) => setTimeout(r, time));
const sum = (list) => list.reduce((a, b) => a + b, 0);
// The same day `n` months later, or the last of that month when it has no such day.
const later = (day, n) => { const [y, m, d] = day.split('-').map(Number); return dayOf(Date.UTC(y, m - 1 + n, Math.min(d, new Date(Date.UTC(y, m + n, 0)).getUTCDate()))); };
const near = (time, now) => Math.abs(at(time) - now) < 10 * MIN;
const send = (w, c) => w.must(c.method, c.path, c.key, c.body, c.idem);
const TODAY = 'today is not the day in UTC', DAYS = 'a day comes back changed', TIMES = 'a time comes back changed', AWAY = 'a time is hours away from where it should be', MONTH = 'a month has not what happened in it';
const once = (answers) => new Set(answers.filter((r) => r.good && r.json?.id !== undefined).map((r) => String(r.json.id))).size <= 1; // the same call always gets the same thing

// ------------------------------------------------------------------------------------------------ lending
const lending = {
  fields: 'id name commission_percent limit_minor available_minor blocked shop_id shopper_id status bought_on amount_minor refunded_minor fees_minor left_minor to_return_minor instalments number due_on paid_minor plan_id received_on reference plans month sales_minor refunds_minor commission_minor to_pay_minor',
  types: ['main', 'side', 'undo', 'part'],
  async open(w) { w.desk = await this.shop(w); w.known = await this.shopper(w); },
  shop: (w) => w.must('POST', '/shops', w.admin, { name: `S ${tag()}`, commission_percent: 3 }),
  shopper: (w, limit = 100000) => w.must('POST', '/shoppers', w.admin, { name: `C ${tag()}`, limit_minor: limit }),
  sale: (shop, c, day, amount = 30000, n = 3) => ({ method: 'POST', path: '/plans', key: shop.api_key, body: { shopper_id: c.id, amount_minor: amount, bought_on: day, instalments: n }, idem: randomUUID() }),
  sell: (w, c, day = w.today(), amount = 30000, n = 3, shop = w.desk) => send(w, lending.sale(shop, c, day, amount, n)),
  money: (w, plan, amount, day = w.today(), reference = `T ${tag()}${tag()}`) => ({ method: 'POST', path: '/payments', key: w.admin, body: { plan_id: plan.id, amount_minor: amount, received_on: day, reference } }),
  act: (plan, what, key, body) => ({ method: 'POST', path: `/plans/${path(plan.id)}/${what}`, key, body }),
  plan: (w, c, plan) => w.get(`/plans/${path(plan.id)}`, c.api_key),
  plans: async (w, key) => (await w.get('/plans', key)).plans,
  free: async (w, c) => (await w.get(`/shoppers/${path(c.id)}`, c.api_key)).available_minor,
  async sold(w, day, n = 2) { const c = await this.shopper(w), p = await this.sell(w, c, day, 10000, n); return { c, p, look: () => this.plan(w, c, p) }; },
  // A day to buy so that the first instalment ends on `due`.
  before: (due) => { const day = range(12).map((i) => plus(due, i - 36)).find((d) => later(d, 1) === due); say(day, 'there is no such day'); return day; },
  async jobs(w, n, type) {
    return w.many(range(n), async () => {
      const c = await this.shopper(w), call = this.sale(w.desk, c, w.today());
      const read = async () => { const [list, free] = await Promise.all([this.plans(w, c.api_key), this.free(w, c)]); return { plans: list.map((p) => [p.status, p.amount_minor, p.refunded_minor, p.left_minor, p.to_return_minor, p.instalments?.map((i) => [i.amount_minor, i.paid_minor, i.status])]), free }; };
      if (type === 'main') return { call, read };
      const plan = await send(w, call);
      if (type === 'side') return { call: this.money(w, plan, 10000), read };
      if (type === 'part') return { call: this.act(plan, 'refunds', w.desk.api_key, { amount_minor: 5000 }), read, single: true }; // two of these are two refunds
      await send(w, this.money(w, plan, 12000));
      return { call: this.act(plan, 'cancel', w.desk.api_key), read };
    });
  },
  crowds: {
    async credit(w) {
      const c = await lending.shopper(w, 40000);
      return { calls: range(6).map(() => lending.sale(w.desk, c, w.today())), check: async (answers) => { const got = (await lending.plans(w, c.api_key)).length; say(yes(answers) <= 1 && got <= 1, 'the same money was given to several'); } };
    },
    async key(w) { const c = await lending.shopper(w), one = lending.sale(w.desk, c, w.today()); return { calls: range(6).map(() => one), check: async (answers) => say(once(answers) && (await lending.plans(w, c.api_key)).length <= 1, 'one call that came several times is there several times') }; },
    async reference(w) { const { p, look } = await lending.sold(w, w.today()), one = lending.money(w, p, 3000); return { calls: range(6).map(() => one), check: async (answers) => say(yes(answers) <= 1 && [7000, 10000].includes((await look()).left_minor), 'the same money was counted twice') }; },
    async more(w) { const { p, look } = await lending.sold(w, w.today()); return { calls: range(6).map(() => lending.money(w, p, 7000)), check: async (answers) => say(yes(answers) <= 1 && [3000, 10000].includes((await look()).left_minor), 'more money was taken than there was to pay') }; },
    async refund(w) { const { p, look } = await lending.sold(w, w.today()); return { calls: range(6).map(() => lending.act(p, 'refunds', w.desk.api_key, { amount_minor: 7000 })), check: async (answers) => say(yes(answers) <= 1 && [0, 7000].includes((await look()).refunded_minor), 'more was given back than there was') }; },
    async postpone(w) { const { c, p, look } = await lending.sold(w, w.today()); return { calls: range(6).map(() => lending.act(p, 'postpone', c.api_key)), check: async (answers) => say(yes(answers) <= 1 && [1, 2].map((n) => later(w.today(), n)).includes((await look()).instalments[0].due_on), 'what can be done once was done several times') }; },
  },
  minds: {
    async blocked(w) { const c = await lending.shopper(w); return { see: async () => { const r = await w.call(lending.sale(w.desk, c, w.today(), 5000, 2)); if (r.good) await send(w, lending.act(r.json, 'cancel', c.api_key)); return r.good; }, change: (k) => w.must('PUT', `/shoppers/${path(c.id)}`, w.admin, { blocked: k % 2 === 0 }), want: (k) => k % 2 !== 0 }; },
    async limit(w) { const c = await lending.shopper(w); return { see: async () => (await w.get(`/shoppers/${path(c.id)}`, c.api_key)).limit_minor, change: (k) => w.must('PUT', `/shoppers/${path(c.id)}`, w.admin, { limit_minor: 50000 + 1000 * k }), want: (k) => 50000 + 1000 * k }; },
  },
  looks: (w) => [['/plans', w.desk.api_key], ['/plans', w.admin], [`/shops/${path(w.desk.id)}/statement?month=${monthOf(w.today())}`, w.desk.api_key], [`/shoppers/${path(w.known.id)}`, w.known.api_key]],
  refusals: async (w) => [lending.sale(w.desk, await lending.shopper(w, 1000), w.today()), { method: 'POST', path: '/payments', key: w.admin, body: { plan_id: 'none', amount_minor: -1 } }, { method: 'POST', path: '/shops', key: w.known.api_key, body: {} }],
  async forms(w) { const { c, p } = await this.sold(w, w.today()); return [this.sale(w.desk, c, w.today(), 5000, 2), this.money(w, p, 100), this.act(p, 'refunds', w.desk.api_key, { amount_minor: 100 }), { method: 'POST', path: '/shoppers', key: w.admin, body: { name: 'Ana', limit_minor: 100000 } }, { method: 'PUT', path: `/shoppers/${path(c.id)}`, key: w.admin, body: { limit_minor: 90000, blocked: false } }, { method: 'POST', path: '/shops', key: w.admin, body: { name: 'Sol', commission_percent: 3 } }]; },
  odd: (w) => [...['/plans/nope', '/plans/-1', '/shoppers/nope', `/shops/${path(w.desk.id)}/statement?month=nope`, `/shops/${path(w.desk.id)}/statement?month=2031-13`, `/shops/${path(w.desk.id)}/statement`].map((p) => ({ method: 'GET', path: p, key: w.admin })), { method: 'POST', path: '/payments/nope/bounce', key: w.admin }, { method: 'POST', path: '/plans/nope/cancel', key: w.desk.api_key }],
  newcomers: () => [{ method: 'POST', path: '/shops', body: { name: `S ${tag()}`, commission_percent: 3 } }, { method: 'POST', path: '/shoppers', body: { name: `C ${tag()}`, limit_minor: 100000 } }],
  first: () => range(6).flatMap(() => [
    { call: { method: 'POST', path: '/shops', body: { name: `S ${tag()}`, commission_percent: 3 } }, own: () => '/plans' },
    { call: { method: 'POST', path: '/shoppers', body: { name: `C ${tag()}`, limit_minor: 100000 } }, own: (j) => `/shoppers/${path(j.id)}` }, { call: { method: 'GET', path: '/plans' } }]),
  lists: [async (w) => { const c = await lending.shopper(w, 1000000), read = (key) => async () => ids(await lending.plans(w, key)); return { make: range(130).map(() => () => lending.sell(w, c, w.today(), 5000, 2)), enough: 110, reads: [read(w.desk.api_key), read(c.api_key), read(w.admin)] }; }],
  zone(w) {
    const today = w.today(), sold = (day) => this.sold(w, day), kept = async (x) => (await x.look()).status;
    const first = async (due) => { const x = await sold(this.before(due)); return { ...x, look: x.look, one: async () => (await x.look()).instalments[0] }; };
    const never = async (day, why) => { const c = await this.shopper(w); await w.call(this.sale(w.desk, c, day)); say((await this.plans(w, c.api_key)).length === 0, why); };
    return {
      bought: async () => { for (const day of [today, firstOf(today)]) { const p = await (await sold(day)).look(); say(p.bought_on === day && p.instalments[0].due_on === later(day, 1) && p.instalments[1].due_on === later(day, 2), DAYS); } await never(plus(today, 1), TODAY); },
      ninety: async () => { say((await (await sold(plus(today, -90))).look()).bought_on === plus(today, -90), DAYS); await never(plus(today, -91), TODAY); },
      late: async () => { for (const [due, status] of [[today, 'due'], [plus(today, -1), 'late']]) say((await (await first(due)).one()).status === status, TODAY); },
      fee: async () => { for (const [ago, fee] of [[5, 0], [6, 250]]) say((await (await first(plus(today, -ago))).look()).fees_minor === fee, TODAY); },
      received: async () => { const x = await sold(today); await w.call(this.money(w, x.p, 1000, plus(today, 1))); say((await x.look()).left_minor === 10000, TODAY); say((await send(w, this.money(w, x.p, 1000))).received_on === today && (await x.look()).left_minor === 9000, DAYS); },
      cancel: async () => { for (const [ago, status] of [[14, 'cancelled'], [15, 'open']]) { const x = await sold(plus(today, -ago)); await w.call(this.act(x.p, 'cancel', x.c.api_key)); say(await kept(x) === status, TODAY); } },
      postpone: async () => { for (const [left, moved] of [[3, true], [2, false]]) { const due = plus(today, left), x = await first(due); await w.call(this.act(x.p, 'postpone', x.c.api_key)); say(((await x.one()).due_on !== due) === moved, TODAY); } },
      month: async () => {
        const shop = await this.shop(w), start = firstOf(today), sell = async (day, amount) => this.sell(w, await this.shopper(w), day, amount, 2, shop), month = (day) => w.get(`/shops/${path(shop.id)}/statement?month=${monthOf(day)}`, shop.api_key);
        await sell(plus(start, -1), 20000); await sell(start, 30000); const [a, b] = [await sell(today, 10000), await sell(today, 11000)];
        await send(w, this.act(a, 'refunds', shop.api_key, { amount_minor: 1000 })); await send(w, this.act(b, 'cancel', shop.api_key));
        const [past, now] = [await month(plus(start, -1)), await month(today)];
        say(past.sales_minor === 20000 && past.refunds_minor === 0 && now.sales_minor === 51000 && now.refunds_minor === 12000, MONTH);
      },
    };
  },
  // What `time` asks, with sales of some time ago.
  async peace(w) {
    const today = w.today(), old = await (await this.sold(w, plus(today, -90))).look(), now = await (await this.sold(w, today)).look(); // the old one ended long ago
    say(old.fees_minor === 500 && old.instalments.every((i) => i.status === 'late') && now.instalments[0].due_on === later(today, 1) && now.instalments[0].status === 'due', 'the days do not count');
    for (const [ago, status] of [[14, 'cancelled'], [15, 'open']]) { const x = await this.sold(w, plus(today, -ago)); await w.call(this.act(x.p, 'cancel', x.c.api_key)); say((await x.look()).status === status, 'the days do not count'); }
  },
  async time(w, jump) {
    const today = w.today(), [a, b, c] = [await this.sold(w, today), await this.sold(w, today), await this.sold(w, today)], due = later(today, 1);
    await send(w, this.money(w, c.p, 10000));
    await jump(ms(plus(today, 15)) + 12 * HOUR);
    await w.call(this.act(b.p, 'cancel', b.c.api_key)); say((await b.look()).status === 'open', 'the day changed and the service did not see it');
    const early = await a.look(); say(early.fees_minor === 0 && early.instalments[0].status === 'due', 'something happened before its time');
    await jump(ms(plus(due, 6)) + 12 * HOUR, true);
    await w.until(async () => { const p = await a.look(); return p.fees_minor === 250 && p.left_minor === 10250 && p.instalments[0].status === 'late' && p.instalments[1].status === 'due'; }, 'the time that passed while it was off does not count', 65 * SEC);
    await jump(ms(plus(later(today, 2), 6)) + 12 * HOUR);
    await w.until(async () => { const p = await a.look(); return p.fees_minor === 500 && p.instalments[1].status === 'late'; }, 'nothing happened when its time came', 65 * SEC);
    const done = await c.look(); say(done.status === 'paid' && done.fees_minor === 0 && done.left_minor === 0, 'something that was finished changed by itself');
  },
};

// ------------------------------------------------------------------------------------------------ collections
const collections = {
  fields: 'id name role commission_percent creditor_id collector_id reference debtor_number debtor_name status overdue_since original_minor balance_minor debt_id channel at note agreed_minor instalments due_on amount_minor paid_minor paid_on payments collected_minor commission_minor payout_minor debts contacts agreements',
  types: ['main', 'side', 'undo'],
  async open(w) { w.desk = await this.creditor(w); w.agent = await this.collector(w); w.debt = await this.debt(w, w.desk); await this.assign(w, w.debt); },
  creditor: (w) => w.must('POST', '/users', w.admin, { name: `C ${tag()}`, role: 'creditor', commission_percent: 15 }),
  collector: (w) => w.must('POST', '/users', w.admin, { name: `A ${tag()}`, role: 'collector' }),
  handOver: (w, c, since = plus(w.today(), -60), reference = `R ${tag()}${tag()}`) => ({ method: 'POST', path: '/debts', key: c.api_key, body: { reference, debtor_number: `N ${tag()}${tag()}`, debtor_name: 'Eva Ros', amount_minor: 30000, overdue_since: since }, idem: randomUUID() }),
  debt: (w, c, since) => send(w, collections.handOver(w, c, since)),
  assign: (w, d, who = w.agent) => w.must('POST', `/debts/${path(d.id)}/assign`, w.admin, { collector_id: who.id }),
  money: (w, d, amount, day = w.today()) => ({ method: 'POST', path: `/debts/${path(d.id)}/payments`, key: w.admin, body: { amount_minor: amount, paid_on: day }, idem: randomUUID() }),
  agreement: (w, d, first, n = 3) => ({ method: 'POST', path: `/debts/${path(d.id)}/agreements`, key: w.agent.api_key, body: { discount_percent: 10, instalments: n, first_due_on: first } }),
  end: (w, a) => ({ method: 'POST', path: `/agreements/${path(a.id)}/break`, key: w.agent.api_key }),
  contact: (w, d, time) => ({ method: 'POST', path: `/debts/${path(d.id)}/contacts`, key: w.agent.api_key, body: { channel: 'call', at: time } }),
  result: (w, c, result) => ({ method: 'POST', path: `/contacts/${path(c.id)}/result`, key: w.agent.api_key, body: { result, note: 'Told us' } }),
  settle: (w, c) => ({ method: 'POST', path: `/creditors/${path(c.id)}/settlements`, key: w.admin }),
  read: (w, d) => w.get(`/debts/${path(d.id)}`, w.admin),
  async given(w, since) { const c = await this.creditor(w), d = await this.debt(w, c, since); await this.assign(w, d); return { c, d, look: () => this.read(w, d) }; }, // a debt of a creditor of its own, with a collector
  // The next day of the week with that number (Sunday is 0), not before tomorrow.
  next: (w, n) => range(7).map((i) => plus(w.today(), i + 1)).find((d) => new Date(ms(d)).getUTCDay() === n),
  async jobs(w, n, type) {
    return w.many(range(n), async () => {
      const c = await this.creditor(w);
      if (type === 'main') return { call: this.handOver(w, c), read: async () => (await w.get('/debts', c.api_key)).debts.map((d) => [d.status, d.original_minor, d.balance_minor]) };
      const d = await this.debt(w, c), read = async () => { const x = await w.get(`/debts/${path(d.id)}`, c.api_key); return { status: x.status, left: x.balance_minor, payments: x.payments.map((p) => [p.status, p.amount_minor]), agreements: x.agreements.map((a) => [a.status, a.agreed_minor]) }; };
      if (type === 'side') return { call: this.money(w, d, 10000), read };
      await this.assign(w, d); await send(w, this.agreement(w, d, plus(w.today(), 20)));
      const p = await send(w, this.money(w, d, 9000));
      return { call: { method: 'POST', path: `/payments/${path(p.id)}/void`, key: w.admin }, read };
    });
  },
  crowds: {
    async reference(w) { const c = await collections.creditor(w), reference = `R ${tag()}`; return { calls: range(6).map(() => collections.handOver(w, c, undefined, reference)), check: async (answers) => say(yes(answers) <= 1 && (await w.get('/debts', c.api_key)).debts.length <= 1, 'the same thing is there several times') }; },
    async key(w) { const c = await collections.creditor(w), one = collections.handOver(w, c); return { calls: range(6).map(() => one), check: async (answers) => say(once(answers) && (await w.get('/debts', c.api_key)).debts.length <= 1, 'one call that came several times is there several times') }; },
    async pay(w) { const d = await collections.debt(w, w.desk); return { calls: range(6).map(() => collections.money(w, d, 20000)), check: async (answers) => say(yes(answers) <= 1 && [10000, 30000].includes((await collections.read(w, d)).balance_minor), 'more money was taken than there was to pay') }; },
    async settle(w) { const c = await collections.creditor(w), d = await collections.debt(w, c); await send(w, collections.money(w, d, 20000, plus(w.today(), -20))); return { calls: range(6).map(() => collections.settle(w, c)), check: async (answers) => say(sum(answers.filter((r) => r.good).map((r) => r.json.collected_minor)) <= 20000, 'the same money was given twice') }; },
    async agree(w) { const { d, look } = await collections.given(w); return { calls: range(6).map(() => collections.agreement(w, d, plus(w.today(), 20))), check: async (answers) => { const x = await look(); say(yes(answers) <= 1 && x.agreements.length <= 1 && [27000, 30000].includes(x.balance_minor), 'what can be done once was done several times'); } }; },
    async contacts(w) { const { d, look } = await collections.given(w), monday = collections.next(w, 1); return { calls: range(6).map((i) => collections.contact(w, d, `${plus(monday, i)}T10:00:00Z`)), check: async (answers) => say(yes(answers) <= 3 && (await look()).contacts.length <= 3, 'there are more than there can be') }; },
  },
  minds: {
    async collector(w) { const { d } = await collections.given(w), two = [await collections.collector(w), await collections.collector(w)], can = async (x) => (await w.call({ method: 'GET', path: `/debts/${path(d.id)}`, key: x.api_key })).good; return { see: async () => (await Promise.all(two.map(can))).join(), change: (k) => collections.assign(w, d, two[k % 2]), want: (k) => (k % 2 ? 'false,true' : 'true,false') }; },
    async contact(w) { // two calls of some weeks ago, and what came of each
      const { d, look } = await collections.given(w), day = plus(collections.next(w, 2), -21), two = [await send(w, collections.contact(w, d, `${day}T10:00:00Z`)), await send(w, collections.contact(w, d, `${plus(day, 1)}T10:00:00Z`))];
      return { see: async () => { const { contacts } = await look(); return two.map((c) => contacts.find((x) => same(x.id, c.id))?.status).join(); }, change: (k) => send(w, collections.result(w, two[k], 'no_answer')), want: (k) => (k ? 'no_answer,no_answer' : 'no_answer,planned') };
    },
  },
  looks: (w) => [['/debts', w.desk.api_key], ['/debts?status=open', w.admin], [`/debts/${path(w.debt.id)}`, w.agent.api_key], ['/debts', w.agent.api_key]],
  refusals: async (w) => [{ ...collections.handOver(w, w.desk), body: { reference: 'x', amount_minor: 1 } }, { ...collections.money(w, w.debt, 0) }, { method: 'POST', path: '/users', key: w.desk.api_key, body: {} }],
  async forms(w) { const { d } = await this.given(w), day = plus(this.next(w, 2), -21), c = await send(w, this.contact(w, d, `${day}T10:00:00Z`)); return [this.handOver(w, w.desk), this.money(w, d, 100), this.contact(w, d, `${plus(day, 1)}T10:00:00Z`), this.result(w, c, 'no_answer'), this.agreement(w, d, plus(w.today(), 20)), { method: 'POST', path: '/users', key: w.admin, body: { name: 'Sol', role: 'creditor', commission_percent: 15 } }, { method: 'POST', path: `/debts/${path(d.id)}/assign`, key: w.admin, body: { collector_id: w.agent.id } }]; },
  odd: (w) => [...['/debts/nope', '/debts/-1', '/debts?status=nope'].map((p) => ({ method: 'GET', path: p, key: w.admin })), ...['/payments/nope/void', '/agreements/nope/break', '/creditors/nope/settlements'].map((p) => ({ method: 'POST', path: p, key: w.admin }))],
  newcomers: () => [{ method: 'POST', path: '/users', body: { name: `C ${tag()}`, role: 'creditor', commission_percent: 15 } }, { method: 'POST', path: '/users', body: { name: `A ${tag()}`, role: 'collector' } }],
  first: () => range(6).flatMap(() => [
    { call: { method: 'POST', path: '/users', body: { name: `C ${tag()}`, role: 'creditor', commission_percent: 15 } }, own: () => '/debts' },
    { call: { method: 'POST', path: '/users', body: { name: `A ${tag()}`, role: 'collector' } }, own: () => '/debts' }, { call: { method: 'GET', path: '/debts' } }]),
  lists: [
    // What one creditor hands over in a year, for one collector.
    async (w) => { const [c, a] = [await collections.creditor(w), await collections.collector(w)], read = (key, q = '') => async () => ids((await w.get(`/debts${q}`, key)).debts); return { make: range(130).map((i) => async () => { const d = await collections.debt(w, c, plus(w.today(), -20 - i)); await collections.assign(w, d, a); return d; }), enough: 110, reads: [read(c.api_key), read(a.api_key), read(w.admin), read(c.api_key, '?status=open')] }; },
    // One that is paid little by little, and one with calls of many weeks.
    async (w) => { const d = await collections.debt(w, w.desk); return { make: range(65).map(() => () => send(w, collections.money(w, d, 100))), enough: 55, reads: [async () => ids((await collections.read(w, d)).payments)] }; },
    async (w) => { const { d } = await collections.given(w), monday = collections.next(w, 1); return { make: range(65).map((i) => () => send(w, collections.contact(w, d, `${plus(monday, -7 * (2 + Math.floor(i / 3)) + 2 * (i % 3))}T10:00:00Z`))), enough: 55, reads: [async () => ids((await collections.read(w, d)).contacts)] }; },
  ],
  zone(w) {
    const today = w.today(), day = (n) => this.next(w, n), given = (since) => this.given(w, since);
    const plan = async (x, time, good, why) => { const n = (await x.look()).contacts.length, r = await w.call(this.contact(w, x.d, time)), { contacts } = await x.look(); say(contacts.length === n + (good ? 1 : 0), why); if (good) say(r.good && at(r.json?.at) === at(time) && contacts.some((c) => at(c.at) === at(time)), TIMES); };
    return {
      days: async () => { for (const d of [today, firstOf(today)]) { const x = await given(d); say(x.d.overdue_since === d && (await x.look()).overdue_since === d, DAYS); } },
      paid: async () => { const x = await given(); say((await send(w, this.money(w, x.d, 5000))).paid_on === today && (await x.look()).payments[0].paid_on === today, DAYS); await w.call(this.money(w, x.d, 5000, plus(today, 1))); say((await x.look()).balance_minor === 25000, TODAY); },
      hours: async () => { for (const [d, hour, good] of [[6, '08:00', true], [6, '19:30', true], [1, '08:15', true], [1, '19:45', true], [3, '07:30', false], [3, '20:30', false]]) await plan(await given(), `${day(d)}T${hour}:00Z`, good, 'the hours of the day are not those in UTC'); },
      sunday: async () => { for (const [d, hour, good] of [[6, '19:30', true], [1, '08:15', true], [0, '12:00', false]]) await plan(await given(), `${day(d)}T${hour}:00Z`, good, 'the days of the week are not those in UTC'); },
      week: async () => { const x = await given(), monday = plus(day(1), 7); for (const [n, hour, good] of [[-6, '10:00', true], [-4, '10:00', true], [-2, '19:30', true], [-3, '12:00', false], [0, '08:15', true]]) await plan(x, `${plus(monday, n)}T${hour}:00Z`, good, 'the weeks are not those in UTC'); },
      due: async () => { const x = await given(), d = day(3), a = await send(w, this.agreement(w, x.d, d)); say(a.instalments[0].due_on === d && a.instalments[1].due_on === later(d, 1), DAYS); await plan(x, `${d}T19:30:00Z`, false, 'the days are not those in UTC'); await plan(x, `${plus(d, 1)}T08:15:00Z`, true, 'the days are not those in UTC'); },
      break: async () => { for (const [ago, status] of [[5, 'active'], [6, 'broken']]) { const x = await given(), a = await send(w, this.agreement(w, x.d, plus(today, -ago), 2)); await w.call(this.end(w, a)); say((await x.look()).agreements[0].status === status, TODAY); } },
      settle: async () => { const x = await given(); await send(w, this.money(w, x.d, 12000, plus(today, -14))); await send(w, this.money(w, x.d, 11000, plus(today, -13))); say((await send(w, this.settle(w, x.c))).collected_minor === 12000, TODAY); },
      old: async () => { const cost = []; for (const ago of [365, 366]) { const x = await given(plus(today, -ago)); await send(w, this.money(w, x.d, 20000, plus(today, -20))); cost.push((await send(w, this.settle(w, x.c))).commission_minor); } say(cost.join() === '3000,5000', TODAY); },
    };
  },
  async peace(w) {
    const today = w.today(), [x, y, z] = await w.many(range(3), () => this.given(w)), day = this.next(w, 2);
    for (const c of [await send(w, this.contact(w, x.d, `${day}T10:00:00Z`)), await send(w, this.contact(w, y.d, `${plus(day, -14)}T10:00:00Z`))]) await w.call(this.result(w, c, 'reached'));
    say((await x.look()).contacts[0].status === 'planned' && (await y.look()).contacts[0].status === 'reached', 'the time does not count');
    await w.call(this.end(w, await send(w, this.agreement(w, z.d, today)))); say((await z.look()).agreements[0].status === 'active', 'the day does not count');
    await send(w, this.money(w, y.d, 12000, plus(today, -1))); await w.call(this.settle(w, y.c)); say((await y.look()).payments[0].status === 'received', 'the day does not count');
  },
  async time(w, jump) {
    const today = w.today(), [x, y, z, done] = await w.many(range(4), () => this.given(w)), day = sunday(plus(today, 1)) ? plus(today, 2) : plus(today, 1), time = ms(day) + 10 * HOUR;
    const c = await send(w, this.contact(w, x.d, iso(time))), a = await send(w, this.agreement(w, y.d, plus(today, 2), 2));
    await send(w, this.money(w, z.d, 20000)); await send(w, this.money(w, done.d, 30000));
    await jump(time + 5 * MIN);
    say((await w.call(this.result(w, c, 'reached'))).good, 'the time went by and the service did not see it');
    await w.call(this.end(w, a)); await w.call(this.settle(w, z.c));
    say((await y.look()).agreements[0].status === 'active' && (await z.look()).payments[0].status === 'received', 'something ended before its time');
    await jump(ms(plus(today, 14)) + 12 * HOUR, true);
    const r = await w.call(this.settle(w, z.c)); say(r.good && r.json?.collected_minor === 20000, 'the time that passed while it was off does not count');
    say((await w.call(this.end(w, a))).good && (await y.look()).status === 'open', 'the time that passed while it was off does not count');
    const end = await done.look(); say(end.status === 'paid' && end.balance_minor === 0, 'something that was finished changed by itself');
  },
};

// ------------------------------------------------------------------------------------------------ payouts
const payouts = {
  fields: 'id name balance_minor held_minor daily_limit_minor company_id role approval_limit_minor kind account status title pay_on total_minor fee_minor created_by reviewed_by note payments batch_id beneficiary_id amount_minor reason company month opening_minor closing_minor movements payment_id at beneficiaries batches',
  types: ['main', 'side', 'undo'],
  async open(w) { w.turn = 0; w.day = plus(w.today(), 10); w.co = await this.company(w, 2000000); w.desk = w.co.clerk; },
  person: (w, c, role) => w.must('POST', `/companies/${path(c.id)}/people`, w.admin, { name: `P ${tag()}`, role, ...(role === 'approver' ? { approval_limit_minor: 1000000 } : {}) }),
  bare: (w, daily = 5000000) => w.must('POST', '/companies', w.admin, { name: `K ${tag()}`, daily_limit_minor: daily }),
  deposit: (w, c, amount, reference = `D ${tag()}${tag()}`) => ({ method: 'POST', path: `/companies/${path(c.id)}/deposits`, key: w.admin, body: { amount_minor: amount, reference } }),
  // A company with money, somebody who prepares, somebody who approves and somebody to pay.
  async company(w, money, daily) {
    const c = await this.bare(w, daily), [clerk, boss] = await Promise.all([this.person(w, c, 'clerk'), this.person(w, c, 'approver'), send(w, this.deposit(w, c, money))]);
    return { ...c, clerk, boss, to: await this.supplier(w, clerk, boss) };
  },
  addition: (clerk, account = `ES${tag()}${tag()}`) => ({ method: 'POST', path: '/beneficiaries', key: clerk.api_key, body: { name: `B ${tag()}`, kind: 'supplier', account } }),
  mark: (b, boss, status) => ({ method: 'POST', path: `/beneficiaries/${path(b.id)}/status`, key: boss.api_key, body: { status } }),
  async supplier(w, clerk, boss) { const b = await send(w, this.addition(clerk)); await send(w, this.mark(b, boss, 'confirmed')); return b; },
  batch: (c, day, amount = 100000, clerk = c.clerk, to = c.to) => ({ method: 'POST', path: '/batches', key: clerk.api_key, body: { title: 'Invoices', pay_on: day, payments: [{ beneficiary_id: to.id, amount_minor: amount }] }, idem: randomUUID() }),
  prepare: (w, c, day, amount) => send(w, payouts.batch(c, day, amount)),
  review: (b, boss, body = { decision: 'approve' }) => ({ method: 'POST', path: `/batches/${path(b.id)}/review`, key: boss.api_key, body }),
  async approved(w, c, day) { const b = await this.prepare(w, c, day); return send(w, this.review(b, c.boss)); },
  cancel: (b, boss) => ({ method: 'POST', path: `/batches/${path(b.id)}/cancel`, key: boss.api_key }),
  bank: (w, b) => ({ method: 'POST', path: `/payments/${path(b.payments[0].id)}/bank`, key: w.admin, body: { result: 'paid' } }),
  status: async (w, b) => (await w.get(`/batches/${path(b.id)}`, w.admin)).status,
  batches: async (w, key, q = '') => (await w.get(`/batches${q}`, key)).batches,
  month: (w, c, day = w.today()) => w.get(`/companies/${path(c.id)}/statement?month=${monthOf(day)}`, w.admin),
  async purse(w, c) { const s = await this.month(w, c); return { has: s.company.balance_minor, held: s.company.held_minor, moves: s.movements.map((m) => [m.kind, m.amount_minor]) }; },
  async jobs(w, n, type) {
    return w.many(range(n), async () => {
      if (type === 'main') { const clerk = await this.person(w, w.co, 'clerk'); return { call: this.batch(w.co, plus(w.day, w.turn++ % 40), undefined, clerk), read: async () => (await this.batches(w, clerk.api_key)).filter((b) => same(b.created_by, clerk.id)).map((b) => [b.status, b.total_minor, b.fee_minor, b.payments.length]) }; }
      if (type === 'side') { const c = await this.bare(w); return { call: this.deposit(w, c, 50000), read: () => this.purse(w, c) }; }
      const c = await this.company(w, 300000), b = await this.prepare(w, c, w.day);
      return { call: this.review(b, c.boss), read: async () => { const [status, money] = await Promise.all([this.status(w, b), this.purse(w, c)]); return { status, money }; } };
    });
  },
  // A company for the crowds that do not need one of their own.
  pool: (w) => (w.pool ??= payouts.company(w, 1000000)),
  async rush(w, money, daily, why) { // some batches of one day, and money or limit for one only
    const c = await payouts.company(w, money, daily), all = await w.many(range(6), () => payouts.prepare(w, c, w.day));
    return { calls: all.map((b) => payouts.review(b, c.boss)), check: async (answers) => { const got = (await w.many(all, (b) => payouts.status(w, b))).filter((s) => s === 'approved').length; say(yes(answers) <= 1 && got <= 1 && (await payouts.purse(w, c)).held <= money, why); } };
  },
  crowds: {
    money: (w) => payouts.rush(w, 150000, undefined, 'the same money was given to several'),
    daily: (w) => payouts.rush(w, 900000, 150000, 'there is more in one day than there can be'),
    async review(w) { const c = await payouts.company(w, 900000), two = [c.boss, await payouts.person(w, c, 'approver')], b = await payouts.prepare(w, c, w.day); return { calls: range(6).map((i) => payouts.review(b, two[Math.floor(i / 2) % 2])), check: async (answers) => say(yes(answers) <= 1 && (await payouts.purse(w, c)).held < 200000, 'the same thing was approved several times') }; },
    async reference(w) { const c = await payouts.bare(w), one = payouts.deposit(w, c, 7000); return { calls: range(6).map(() => one), check: async (answers) => { const p = await payouts.purse(w, c); say(yes(answers) <= 1 && p.has <= 7000 && p.moves.length <= 1, 'the same money was counted twice'); } }; },
    async key(w) { const c = await payouts.pool(w), clerk = await payouts.person(w, c, 'clerk'), one = payouts.batch(c, w.day, 1000, clerk); return { calls: range(6).map(() => one), check: async (answers) => say(once(answers) && (await payouts.batches(w, clerk.api_key)).filter((b) => same(b.created_by, clerk.id)).length <= 1, 'one call that came several times is there several times') }; },
    async account(w) { const c = await payouts.pool(w), account = `ES${tag()}${tag()}`; return { calls: range(6).map(() => payouts.addition(c.boss, account)), check: async (answers) => say(yes(answers) <= 1 && (await w.get('/beneficiaries', c.boss.api_key)).beneficiaries.filter((b) => b.account === account).length <= 1, 'the same thing is there several times') }; },
    async bank(w) { const c = await payouts.pool(w), b = await payouts.approved(w, c, w.today()), id = b.payments[0].id, moves = async () => (await payouts.month(w, c)).movements.filter((m) => m.kind === 'payment' && same(m.payment_id, id)).length; return { calls: range(6).map(() => payouts.bank(w, b)), check: async () => say(await moves() <= 1, 'the same money went out several times') }; },
  },
  minds: {
    async beneficiary(w) { const c = await payouts.company(w, 900000); return { see: async () => (await w.call(payouts.batch(c, w.day, 1000))).good, change: (k) => send(w, payouts.mark(c.to, c.boss, k % 2 ? 'confirmed' : 'blocked')), want: (k) => k % 2 !== 0 }; },
    async note(w) { const c = await payouts.company(w, 900000), two = [await payouts.prepare(w, c, w.day), await payouts.prepare(w, c, w.day)]; return { see: async () => (await w.many(two, (b) => w.get(`/batches/${path(b.id)}`, c.clerk.api_key))).map((b) => `${b.status} ${b.note}`).join(), change: (k) => send(w, payouts.review(two[k], c.boss, { decision: 'reject', note: 'Wrong amount' })), want: (k) => (k ? 'rejected Wrong amount,rejected Wrong amount' : 'rejected Wrong amount,waiting null') }; },
  },
  looks: (w) => [['/batches', w.desk.api_key], ['/beneficiaries', w.co.boss.api_key], ['/batches?status=waiting', w.admin], [`/companies/${path(w.co.id)}/statement?month=${monthOf(w.today())}`, w.co.boss.api_key]],
  refusals: async (w) => [{ ...payouts.batch(w.co, w.day), body: { title: 'x', pay_on: w.day, payments: [] } }, { ...payouts.deposit(w, w.co, 0) }, { method: 'POST', path: '/companies', key: w.desk.api_key, body: {} }],
  async forms(w) { const b = await this.prepare(w, w.co, w.day, 1000), c = await this.approved(w, w.co, w.today()); return [this.batch(w.co, w.day, 1000), this.deposit(w, w.co, 100), this.addition(w.desk), this.review(b, w.co.boss, { decision: 'reject', note: 'No' }), { ...this.bank(w, c), body: { result: 'paid', reason: 'x' } }, { method: 'POST', path: '/companies', key: w.admin, body: { name: 'Sol', daily_limit_minor: 5000000 } }, { method: 'POST', path: `/companies/${path(w.co.id)}/people`, key: w.admin, body: { name: 'Ana', role: 'approver', approval_limit_minor: 1000000 } }]; },
  odd: (w) => [...['/batches/nope', '/batches/-1', '/batches?status=nope', '/companies/nope/statement?month=2031-05', `/companies/${path(w.co.id)}/statement?month=nope`, `/companies/${path(w.co.id)}/statement`].map((p) => ({ method: 'GET', path: p, key: w.admin })), { method: 'POST', path: '/batches/nope/cancel', key: w.desk.api_key }, { method: 'POST', path: '/payments/nope/bank', key: w.admin, body: { result: 'paid' } }],
  newcomers: (w) => ['clerk', 'approver'].map((role) => ({ method: 'POST', path: `/companies/${path(w.co.id)}/people`, body: { name: `P ${tag()}`, role, ...(role === 'approver' ? { approval_limit_minor: 1000000 } : {}) } })),
  first: () => range(9).flatMap(() => [
    { call: { method: 'POST', path: '/companies', body: { name: `K ${tag()}`, daily_limit_minor: 5000000 } }, own: (j) => `/companies/${path(j.id)}/statement?month=${monthOf(dayOf(Date.now()))}`, by: 'admin' }, { call: { method: 'GET', path: '/batches' } }]),
  lists: [
    async (w) => { const c = await payouts.company(w, 900000), read = (key, q) => async () => ids(await payouts.batches(w, key, q)); return { make: range(130).map((i) => () => payouts.prepare(w, c, plus(w.day, i % 40), 10000)), enough: 110, reads: [read(c.clerk.api_key), read(c.boss.api_key), read(w.admin), read(c.clerk.api_key, '?status=waiting')] }; },
    async (w) => { const c = await payouts.company(w, 900000), read = (key) => async () => ids((await w.get('/beneficiaries', key)).beneficiaries); return { make: range(130).map(() => () => send(w, payouts.addition(c.clerk))), enough: 110, reads: [read(c.clerk.api_key), read(c.boss.api_key), read(w.admin)] }; },
    // The movements have no name of ours: each has an amount of its own.
    async (w) => { const c = await payouts.bare(w); return { make: range(130).map((i) => async () => { await send(w, payouts.deposit(w, c, 1000 + i)); return { id: 1000 + i }; }), enough: 110, reads: [async () => (await payouts.month(w, c)).movements.map((m) => String(m.amount_minor))] }; },
  ],
  zone(w) {
    const today = w.today(), pool = () => this.pool(w), never = async (day) => { const c = await pool(), clerk = await this.person(w, c, 'clerk'); await w.call(this.batch(c, day, 1000, clerk)); say((await this.batches(w, clerk.api_key)).length === 0, TODAY); };
    return {
      first: async () => { say((await this.prepare(w, await pool(), today)).pay_on === today, DAYS); await never(plus(today, -1)); },
      last: async () => { say((await this.prepare(w, await pool(), plus(today, 60))).pay_on === plus(today, 60), DAYS); await never(plus(today, 61)); },
      approve: async () => { const c = await pool(), b = await this.prepare(w, c, today); await w.call(this.review(b, c.boss)); say(await this.status(w, b) === 'approved', TODAY); },
      cancel: async () => { const c = await pool(); for (const [day, status] of [[today, 'approved'], [plus(today, 1), 'cancelled']]) { const b = await this.approved(w, c, day); await w.call(this.cancel(b, c.boss)); say(await this.status(w, b) === status, TODAY); } },
      bank: async () => { const c = await pool(); for (const [day, status] of [[today, 'paid'], [plus(today, 1), 'pending']]) { const b = await this.approved(w, c, day); await w.call(this.bank(w, b)); say((await w.get(`/batches/${path(b.id)}`, w.admin)).payments[0].status === status, TODAY); } },
      month: async () => { const c = await pool(), ask = async (day) => (await w.call({ method: 'GET', path: `/companies/${path(c.id)}/statement?month=${monthOf(day)}`, key: w.admin })).good; say(await ask(today) && !(await ask(later(firstOf(today), 1))), TODAY); },
      moved: async () => { const c = await this.bare(w); await send(w, this.deposit(w, c, 7000)); const now = await this.month(w, c), past = await this.month(w, c, plus(firstOf(today), -1)); say(now.movements.length === 1 && now.opening_minor === 0 && now.closing_minor === 7000 && past.movements.length === 0 && past.closing_minor === 0, MONTH); say(near(now.movements[0].at, w.now()), AWAY); },
    };
  },
  // What `time` asks and can also be asked today.
  async peace(w) {
    const c = await this.company(w, 900000), [now, soon, off] = [await this.approved(w, c, w.today()), await this.approved(w, c, plus(w.today(), 2)), await this.approved(w, c, plus(w.today(), 2))];
    await w.call(this.cancel(now, c.boss)); await w.call(this.bank(w, soon)); await w.call(this.cancel(off, c.boss));
    say(await this.status(w, now) === 'approved' && await this.status(w, soon) === 'approved' && await this.status(w, off) === 'cancelled', 'the day does not count');
  },
  async time(w, jump) {
    const c = await this.company(w, 900000), [d1, d2] = [plus(w.today(), 2), plus(w.today(), 5)], [b1, b2, b4, b5] = await w.many([d1, d1, d2, d2], (d) => this.approved(w, c, d), 1), b3 = await this.prepare(w, c, d1);
    await jump(ms(d1) + 12 * HOUR);
    say((await w.call(this.bank(w, b1))).good, 'the day came and the service did not see it');
    await w.call(this.cancel(b2, c.boss)); say(await this.status(w, b2) === 'approved', 'the day changed and the service did not see it');
    await w.call(this.bank(w, b4)); say(await this.status(w, b4) === 'approved' && (await w.call(this.cancel(b5, c.boss))).good, 'something ended before its time');
    const was = await this.status(w, b1), cost = 900000 - (await this.purse(w, c)).has;
    await jump(ms(d2) + 12 * HOUR, true);
    say((await w.call(this.bank(w, b4))).good, 'the time that passed while it was off does not count');
    await w.call(this.review(b3, c.boss)); say(await this.status(w, b3) === 'waiting', 'something that was over could still be done');
    say(await this.status(w, b1) === was && 900000 - (await this.purse(w, c)).has === 2 * cost, 'something that was finished changed by itself');
  },
};

// ------------------------------------------------------------------------------------------------ marketplace
const marketplace = {
  fields: 'id seller_id name price_minor stock on_sale buyer_id status lines product_id quantity address goods_minor delivery_minor total_minor commission_minor refunded_minor placed_at shipped_at delivered_at claims order_id amount_minor reason note opened_at products orders pending_minor owed_minor paid_minor paid_at role',
  types: ['main', 'side', 'undo'],
  async open(w) { [w.desk, w.buyer] = await Promise.all([this.user(w, 'seller'), this.user(w, 'buyer')]); w.vase = await this.product(w, w.desk); },
  user: (w, role) => w.must('POST', '/users', w.admin, { name: `U ${tag()}`, role }),
  pair: (w) => Promise.all([marketplace.user(w, 'seller'), marketplace.user(w, 'buyer')]),
  item: (seller, name = `P ${tag()}${tag()}`, stock = 10, price = 1500) => ({ method: 'POST', path: '/products', key: seller.api_key, body: { name, price_minor: price, stock } }),
  product: (w, seller, stock, price) => send(w, marketplace.item(seller, undefined, stock, price)),
  change: (w, seller, p, some) => w.must('PUT', `/products/${path(p.id)}`, seller.api_key, { name: p.name, price_minor: p.price_minor, stock: p.stock, on_sale: true, ...some }),
  order: (c, p, quantity = 2) => ({ method: 'POST', path: '/orders', key: c.api_key, body: { address: 'Sol 1', lines: [{ product_id: p.id, quantity }] }, idem: randomUUID() }),
  buy: (w, c, p, quantity) => send(w, marketplace.order(c, p, quantity)),
  // The cancelled ones are in a list of their own.
  orders: async (w, key) => (await Promise.all([w.get('/orders', key), w.get('/orders?status=cancelled', key)])).flatMap((x) => x.orders),
  async read(w, o) { return (await this.orders(w, w.admin)).find((x) => same(x.id, o.id)) ?? { status: null, claims: [] }; },
  shelf: async (w, p, who) => (await w.get('/products', who.api_key)).products.find((x) => same(x.id, p.id)),
  act: (o, what, key, body) => ({ method: 'POST', path: `/orders/${path(o.id)}/${what}`, key, body }),
  balance: async (w, s) => { const b = await w.get(`/sellers/${path(s.id)}/balance`, s.api_key); return [b.pending_minor, b.owed_minor, b.paid_minor]; },
  payout: (w, s) => ({ method: 'POST', path: `/sellers/${path(s.id)}/payouts`, key: w.admin }),
  // Sales of a seller and a buyer of their own, sent and delivered. The courier's time is a whole second after the last was sent.
  async delivered(w, n, pair) {
    const all = await w.many(range(n), async () => { const [s, c] = pair ?? await this.pair(w), p = await this.product(w, s), o = await this.buy(w, c, p); await send(w, this.act(o, 'ship', s.api_key)); return { s, c, p, o }; });
    const sent = Math.floor(w.now() / SEC) * SEC + SEC; while (w.now() < sent + 100) await wait(50);
    await w.many(all, ({ o }) => send(w, this.act(o, 'deliver', w.admin, { delivered_at: iso(sent) })));
    return all.map((x) => ({ ...x, sent }));
  },
  complain: (x, amount = 500) => ({ method: 'POST', path: `/orders/${path(x.o.id)}/claims`, key: x.c.api_key, body: { amount_minor: amount, reason: 'Broken' } }),
  decide: (claim, key) => ({ method: 'POST', path: `/claims/${path(claim.id)}/decide`, key, body: { decision: 'accept', note: 'Sorry' } }),
  async jobs(w, n, type) {
    const show = (o) => [o.status, o.goods_minor, o.total_minor, o.refunded_minor, o.claims.map((c) => [c.status, c.amount_minor])];
    if (type === 'side') return w.many(n ? await this.delivered(w, n) : [], async (x) => {
      const claim = await send(w, this.complain(x));
      return { call: this.decide(claim, x.s.api_key), read: async () => { const [list, money] = await Promise.all([w.get('/orders', x.c.api_key), this.balance(w, x.s)]); return { orders: list.orders.map(show), money }; } };
    });
    return w.many(range(n), async () => {
      const [c, p] = await Promise.all([this.user(w, 'buyer'), this.product(w, w.desk)]), call = this.order(c, p);
      const read = async () => { const [list, shelf] = await Promise.all([this.orders(w, c.api_key), this.shelf(w, p, w.desk)]); return { orders: list.map(show), stock: shelf?.stock }; };
      if (type === 'main') return { call, read };
      return { call: this.act(await send(w, call), 'cancel', c.api_key), read };
    });
  },
  crowds: {
    async stock(w) {
      const all = w.buyers ??= await w.many(range(6), () => marketplace.user(w, 'buyer')), s = await marketplace.user(w, 'seller'), p = await marketplace.product(w, s, 5);
      return { calls: all.map((c) => marketplace.order(c, p, 3)), check: async (answers) => { const got = (await w.get('/orders', s.api_key)).orders.length; say(yes(answers) <= 1 && got <= 1 && [2, 5].includes((await marketplace.shelf(w, p, s)).stock), 'the last ones went to several'); } };
    },
    async waiting(w) { const [s, c] = await marketplace.pair(w), p = await marketplace.product(w, s, 50); for (const _ of range(4)) await marketplace.buy(w, c, p, 1); return { calls: range(6).map(() => marketplace.order(c, p, 1)), check: async (answers) => say(yes(answers) <= 1 && (await w.get('/orders', c.api_key)).orders.length <= 5, 'there are more than there can be') }; },
    async key(w) { const [s, c] = await marketplace.pair(w), p = await marketplace.product(w, s), one = marketplace.order(c, p); return { calls: range(6).map(() => one), check: async (answers) => say(once(answers) && (await w.get('/orders', c.api_key)).orders.length <= 1 && (await marketplace.shelf(w, p, s)).stock >= 8, 'one call that came several times is there several times') }; },
    async cancel(w) { const [s, c] = await marketplace.pair(w), p = await marketplace.product(w, s), o = await marketplace.buy(w, c, p, 4); return { calls: range(6).map((i) => marketplace.act(o, 'cancel', (i % 3 ? c : s).api_key)), check: async () => say([6, 10].includes((await marketplace.shelf(w, p, s)).stock), 'what came back was counted several times') }; },
    async claim(w) { const [x] = await marketplace.delivered(w, 1); return { calls: range(6).map(() => marketplace.complain(x)), check: async (answers) => say(yes(answers) <= 1 && (await marketplace.read(w, x.o)).claims.length <= 1, 'there are more than there can be') }; },
    async name(w) { const s = await marketplace.user(w, 'seller'); return { calls: range(6).map(() => marketplace.item(s, 'Blue vase')), check: async (answers) => say(yes(answers) <= 1 && (await w.get('/products', s.api_key)).products.filter((p) => same(p.seller_id, s.id)).length <= 1, 'the same thing is there several times') }; },
    // The money can be paid some days later: this one moves the clock, and is the last.
    async payout(w) { const [x] = await marketplace.delivered(w, 1), [money] = await marketplace.balance(w, x.s); await w.jump(w.now() + 15 * DAY); return { calls: range(6).map(() => marketplace.payout(w, x.s)), check: async (answers) => { const [, , paid] = await marketplace.balance(w, x.s); say(yes(answers) <= 1 && paid <= money, 'the same money was given twice'); } }; },
  },
  minds: {
    async price(w) { const [s] = await marketplace.pair(w), p = await marketplace.product(w, s); return { see: async () => { const c = await marketplace.user(w, 'buyer'), shelf = await marketplace.shelf(w, p, c), o = await marketplace.buy(w, c, p, 1); await send(w, marketplace.act(o, 'cancel', c.api_key)); return `${shelf?.price_minor},${o.goods_minor}`; }, change: (k) => marketplace.change(w, s, p, { price_minor: 1600 + 100 * k }), want: (k) => `${1600 + 100 * k},${1600 + 100 * k}` }; },
    async sale(w) { const [s] = await marketplace.pair(w), p = await marketplace.product(w, s); return { see: async () => { const c = await marketplace.user(w, 'buyer'), r = await w.call(marketplace.order(c, p, 1)); if (r.good) await send(w, marketplace.act(r.json, 'cancel', c.api_key)); return r.good; }, change: (k) => marketplace.change(w, s, p, { on_sale: k % 2 !== 0 }), want: (k) => k % 2 !== 0 }; },
  },
  looks: (w) => [['/products', w.buyer.api_key], ['/orders', w.desk.api_key], ['/orders?status=placed', w.admin], [`/sellers/${path(w.desk.id)}/balance`, w.desk.api_key]],
  refusals: async (w) => [marketplace.order(w.buyer, w.vase, 11), { method: 'POST', path: '/products', key: w.desk.api_key, body: { name: 'x', price_minor: 1, stock: -1 } }, { method: 'POST', path: '/users', key: w.buyer.api_key, body: {} }],
  async forms(w) { const [x, y] = await this.delivered(w, 2), claim = await send(w, this.complain(y)), o = await this.buy(w, x.c, x.p, 1); await send(w, this.act(o, 'ship', x.s.api_key)); return [this.order(w.buyer, w.vase, 1), this.item(w.desk), { method: 'PUT', path: `/products/${path(x.p.id)}`, key: x.s.api_key, body: { name: x.p.name, price_minor: 1500, stock: 10, on_sale: true } }, this.complain(x, 100), this.decide(claim, y.s.api_key), this.act(o, 'deliver', w.admin, { delivered_at: iso(w.now()) }), { method: 'POST', path: '/users', key: w.admin, body: { name: 'Ana', role: 'buyer' } }]; },
  odd: (w) => [...['/orders?status=nope', '/sellers/nope/balance', '/sellers/-1/balance'].map((p) => ({ method: 'GET', path: p, key: w.admin })), { method: 'POST', path: '/orders/nope/cancel', key: w.buyer.api_key }, { method: 'POST', path: '/orders/nope/ship', key: w.desk.api_key }, { method: 'POST', path: '/sellers/nope/payouts', key: w.admin }, { ...marketplace.decide({ id: 'nope' }, w.admin) }],
  newcomers: () => ['seller', 'buyer'].map((role) => ({ method: 'POST', path: '/users', body: { name: `U ${tag()}`, role } })),
  first: () => range(6).flatMap(() => [
    { call: { method: 'POST', path: '/users', body: { name: `S ${tag()}`, role: 'seller' } }, own: () => '/products' },
    { call: { method: 'POST', path: '/users', body: { name: `B ${tag()}`, role: 'buyer' } }, own: () => '/orders' }, { call: { method: 'GET', path: '/products' } }]),
  lists: [
    async (w) => { const [s, c] = await marketplace.pair(w), read = (key) => async () => ids((await w.get('/products', key)).products); return { make: range(130).map((i) => () => marketplace.product(w, s, 5, 1000 + i)), enough: 110, reads: [read(c.api_key), read(s.api_key), read(w.admin)] }; },
    // One buyer never has more than some waiting, so each is sent before the next ones.
    async (w) => { const [s, c] = await marketplace.pair(w), p = await marketplace.product(w, s, 300), read = (key, q = '') => async () => ids((await w.get(`/orders${q}`, key)).orders); return { lanes: 4, make: range(130).map(() => async () => { const o = await marketplace.buy(w, c, p, 1); await send(w, marketplace.act(o, 'ship', s.api_key)); return o; }), enough: 110, reads: [read(c.api_key), read(s.api_key), read(w.admin), read(s.api_key, '?status=shipped')] }; },
  ],
  zone(w) {
    return {
      times: async () => {
        const [x] = await this.delivered(w, 1), o = await this.read(w, x.o), claim = await send(w, this.complain(x));
        say(at(o.delivered_at) === x.sent, TIMES); say(near(o.placed_at, w.now()) && near(o.shipped_at, w.now()) && near(claim.opened_at, w.now()) && near((await this.read(w, x.o)).claims[0].opened_at, w.now()), AWAY);
        say((await w.call(this.decide(claim, x.s.api_key))).good && (await w.call(this.act(await this.buy(w, x.c, x.p), 'cancel', x.c.api_key))).good, 'something ended before its time');
      },
      pending: async () => { const [x] = await this.delivered(w, 1), [pending, owed] = await this.balance(w, x.s); say(pending > 0 && owed === 0, 'something ended before its time'); },
      courier: async () => { // cannot come before it is sent, nor later than now
        const [s, c] = await this.pair(w), p = await this.product(w, s), o = await this.buy(w, c, p); await send(w, this.act(o, 'ship', s.api_key));
        for (const hours of [1, -1]) { await w.call(this.act(o, 'deliver', w.admin, { delivered_at: iso(w.now() + hours * HOUR) })); say((await this.read(w, o)).status === 'shipped', 'the time is not the one in UTC'); }
      },
      week: async () => { // one payment on the evening of a Sunday, and another the next morning, that is of another week
        const day = range(7).map((i) => plus(w.today(), 16 + i)).find(sunday), pair = await this.pair(w), last = ms(day);
        await w.jump(last - 14 * DAY + 19 * HOUR); await this.delivered(w, 1, pair);
        await w.jump(last - 14 * DAY + 25 * HOUR); await this.delivered(w, 1, pair);
        await w.jump(last + 20 * HOUR); const r = await send(w, this.payout(w, pair[0])); say(near(r.paid_at, w.now()), AWAY);
        await w.jump(last + 29 * HOUR); say((await w.call(this.payout(w, pair[0]))).good && (await this.balance(w, pair[0]))[1] === 0, 'the weeks are not those in UTC');
      },
    };
  },
  async peace(w) { const [x] = await this.delivered(w, 1), [pending, owed] = await this.balance(w, x.s); say(pending > 0 && owed === 0 && (await w.call(this.act(await this.buy(w, x.c, x.p), 'cancel', x.c.api_key))).good, 'the time does not count'); },
  async time(w, jump) {
    const start = w.now(), [x, y] = await this.delivered(w, 2), c = await this.user(w, 'buyer'), waiting = await this.buy(w, c, x.p), claim = await send(w, this.complain(y)), [money] = await this.balance(w, x.s);
    const status = async (o) => (await this.read(w, o)).status, open = async () => (await this.read(w, y.o)).claims[0].status, cancel = this.act(waiting, 'cancel', c.api_key);
    await jump(start + 2 * DAY);
    await w.call(cancel); say(await status(waiting) === 'placed', 'the time went by and the service did not see it');
    say((await this.balance(w, x.s)).join() === `${money},0,0`, 'something happened before its time');
    await jump(start + 5 * DAY + HOUR, true);
    say((await w.call(cancel)).good && await status(waiting) === 'cancelled', 'the time that passed while it was off does not count');
    await w.call(this.decide(claim, y.s.api_key)); say(await open() === 'open', 'something that was over could still be done');
    say((await w.call(this.decide(claim, w.admin))).good && await open() === 'accepted', 'something ended before its time');
    await jump(start + 10 * DAY + HOUR);
    await w.call(this.complain(x)); say((await this.read(w, x.o)).claims.length === 0, 'something that was over could still be done');
    say((await this.balance(w, x.s)).join() === `${money},0,0`, 'something happened before its time');
    await jump(start + 14 * DAY + HOUR, true);
    await w.until(async () => (await this.balance(w, x.s)).join() === `0,${money},0`, 'the time that passed while it was off does not count', 65 * SEC);
    say((await w.call(this.payout(w, x.s))).good && (await this.balance(w, x.s)).join() === `0,0,${money}`, 'its time came and it could not be done');
    say(await status(x.o) === 'delivered' && await status(waiting) === 'cancelled', 'something that was finished changed by itself');
  },
};

// ------------------------------------------------------------------------------------------------ salon
const QUARTER = 15 * MIN;
const salon = {
  fields: 'id name role service_ids hours weekday branch_id from to credit_minor client_id professional_id service_id status start end price_minor deposit_minor refunded_minor date appointment_id appointments waiting month done no_shows income_minor professionals commission_minor rooms minutes',
  types: ['main', 'side', 'undo'],
  async open(w) {
    [w.branch, w.service] = await Promise.all([this.branch(w), w.must('POST', '/services', w.admin, { name: `S ${tag()}`, minutes: 45, price_minor: 4000 })]);
    w.days = [4, 5, 6].map((n) => plus(w.today(), n)); w.free = [];
  },
  branch: (w, rooms = 4) => w.must('POST', '/branches', w.admin, { name: `B ${tag()}`, rooms }),
  // A professional, in a branch of their own if no other is said, so that rooms are never short.
  async pro(w, { from = '10:00', to = '18:00', days = range(7).map((i) => i + 1), branch } = {}) { const b = branch ?? await this.branch(w); return { branch: b, ...await w.must('POST', '/people', w.admin, { name: `P ${tag()}`, role: 'professional', service_ids: [w.service.id], hours: days.map((weekday) => ({ weekday, branch_id: b.id, from, to })) }) }; },
  top: (w, c, amount) => ({ method: 'POST', path: `/clients/${path(c.id)}/credit`, key: w.admin, body: { amount_minor: amount }, idem: randomUUID() }),
  async client(w, money) { const c = await w.must('POST', '/people', w.admin, { name: `C ${tag()}`, role: 'client' }); if (money) await send(w, this.top(w, c, money)); return c; },
  credit: async (w, c) => (await w.get(`/people/${path(c.id)}`, c.api_key)).credit_minor,
  book: (w, c, p, start) => ({ method: 'POST', path: '/appointments', key: c.api_key, body: { professional_id: p.id, service_id: w.service.id, start: iso(start) }, idem: randomUUID() }),
  take(w, c, p, start, office) { const x = this.book(w, c, p, start); return send(w, office ? { ...x, key: w.admin, body: { ...x.body, client_id: c.id } } : x); },
  agenda: (w, day, key) => w.get(`/agenda?date=${day}`, key),
  list: async (w, day, key) => (await salon.agenda(w, day, key)).appointments,
  join: (w, c, p, date) => ({ method: 'POST', path: '/waitlist', key: c.api_key, body: { professional_id: p.id, service_id: w.service.id, date } }),
  // What happens to one: `what` is cancel, done or no_show.
  act: (a, what, key) => ({ method: 'POST', path: `/appointments/${path(a.id)}/${what === 'cancel' ? 'cancel' : 'result'}`, key, ...(what === 'cancel' ? {} : { body: { result: what } }) }),
  async one(w, a, key = w.admin) { return (await this.list(w, dayOf(at(a.start)), key)).find((x) => same(x.id, a.id)) ?? {}; },
  async slots(w, n) {
    while (w.free.length < n) { const p = await this.pro(w); for (const d of w.days) for (const h of range(4)) w.free.push({ p, day: d, start: ms(d) + (10 + 2 * h) * HOUR }); }
    return w.free.splice(0, n);
  },
  async jobs(w, n, type) {
    if (type === 'side') return w.many(range(n), async () => { const c = await this.client(w, 0); return { call: this.top(w, c, 5000), read: () => this.credit(w, c) }; });
    return w.many(await this.slots(w, n), async ({ p, day, start }) => {
      const c = await this.client(w, 5000), call = this.book(w, c, p, start), read = async () => { const [list, money] = await Promise.all([this.list(w, day, c.api_key), this.credit(w, c)]); return { list: list.map((a) => [a.status, a.price_minor, a.deposit_minor, a.refunded_minor]), money }; };
      if (type === 'main') return { call, read };
      return { call: this.act(await send(w, call), 'cancel', c.api_key), read };
    });
  },
  // Six professionals and six clients for the crowds, and another day for each of these.
  async pool(w, round = 0) { w.six ??= { pros: await w.many(range(6), () => this.pro(w)), turn: 0 }; const n = w.six.turn++; return { pros: w.six.pros, start: ms(plus(w.today(), 7 + (n % 40))) + 12 * HOUR, clients: round ? await w.many(range(round), () => this.client(w, 5000)) : [] }; },
  crowds: {
    async pro(w) { const { pros: [p], start, clients } = await salon.pool(w, 6); return { calls: clients.map((c) => salon.book(w, c, p, start)), check: async (answers) => say(yes(answers) <= 1 && (await salon.list(w, dayOf(start), p.api_key)).length <= 1, 'one place went to several') }; },
    async room(w) { w.small ??= await (async () => { const branch = await salon.branch(w, 1); return w.many(range(5), () => salon.pro(w, { branch })); })(); const { start, clients } = await salon.pool(w, 5), pros = w.small; return { calls: clients.map((c, i) => salon.book(w, c, pros[i], start)), check: async (answers) => say(yes(answers) <= 1 && sum(await w.many(pros, async (p) => (await salon.list(w, dayOf(start), p.api_key)).length)) <= 1, 'one place went to several') }; },
    async client(w) { const { pros, start, clients: [c] } = await salon.pool(w, 1); return { calls: pros.map((p) => salon.book(w, c, p, start)), check: async (answers) => say(yes(answers) <= 1 && (await salon.list(w, dayOf(start), c.api_key)).length <= 1, 'somebody is in two places at once') }; },
    async three(w) { const { pros, start } = await salon.pool(w), c = await salon.client(w, 20000); return { calls: pros.map((p, i) => salon.book(w, c, p, start + (i - 2) * HOUR)), check: async (answers) => say(yes(answers) <= 3 && (await salon.list(w, dayOf(start), c.api_key)).length <= 3, 'there are more than there can be') }; },
    async credit(w) { const { pros, start } = await salon.pool(w), c = await salon.client(w, 2000); return { calls: pros.map((p, i) => salon.book(w, c, p, start + (i - 2) * HOUR)), check: async (answers) => { const [n, money] = [(await salon.list(w, dayOf(start), c.api_key)).length, await salon.credit(w, c)]; say(yes(answers) <= 1 && n <= 1 && money === 2000 - 1200 * n, 'the same money was spent twice'); } }; },
    async limit(w) { const c = await salon.client(w, 0); return { calls: range(6).map(() => salon.top(w, c, 20000)), check: async (answers) => say(yes(answers) <= 2 && await salon.credit(w, c) <= 40000, 'there is more money than there can be') }; },
    async key(w) { const c = await salon.client(w, 0), one = salon.top(w, c, 5000); return { calls: range(6).map(() => one), check: async () => say(await salon.credit(w, c) <= 5000, 'one call that came several times counts several times') }; },
    async cancel(w) { const { pros: [p], start, clients: [c] } = await salon.pool(w, 1), a = await salon.take(w, c, p, start); return { calls: range(6).map((i) => salon.act(a, 'cancel', i % 3 ? c.api_key : w.admin)), check: async () => say([3800, 5000].includes(await salon.credit(w, c)), 'money came back several times') }; },
    async waiting(w) { const { pros: [p], start } = await salon.pool(w), c = await salon.client(w, 0); return { calls: range(6).map((i) => salon.join(w, c, p, plus(dayOf(start), i))), check: async (answers) => say(yes(answers) <= 2, 'there are more than there can be') }; },
  },
  minds: {
    // An appointment that the back office moves, and somebody who leaves the waiting list.
    async start(w) { const p = await salon.pro(w), c = await salon.client(w, 5000), day = w.days[1], a = await salon.take(w, c, p, ms(day) + 10 * HOUR); return { see: async () => (await salon.list(w, day, c.api_key)).map((x) => iso(at(x.start))).join(), change: (k) => w.must('POST', `/appointments/${path(a.id)}/move`, w.admin, { start: iso(ms(day) + (12 + 2 * k) * HOUR) }), want: (k) => iso(ms(day) + (12 + 2 * k) * HOUR) }; },
    async entries(w) { const p = await salon.pro(w), c = await salon.client(w, 0), day = w.days[1], two = [await send(w, salon.join(w, c, p, day)), await send(w, salon.join(w, c, p, plus(day, 1)))]; return { see: async () => (await w.many([0, 1], async (i) => (await salon.agenda(w, plus(day, i), c.api_key)).waiting.length)).join(), change: (k) => w.must('POST', `/waitlist/${path(two[k].id)}/leave`, c.api_key), want: (k) => (k ? '0,0' : '0,1') }; },
  },
  looks: (w) => [...w.days.map((d) => [`/agenda?date=${d}`, w.admin]), [`/reports/branch?branch_id=${path(w.branch.id)}&month=${monthOf(w.days[0])}`, w.admin]],
  // Something else to look at after a stop: an entry in the waiting list.
  async more(w) { const p = await this.pro(w), c = await this.client(w, 0); await send(w, this.join(w, c, p, w.days[0])); },
  refusals: async (w) => { const c = await salon.client(w, 0), p = await salon.pro(w); return [salon.book(w, c, p, ms(w.days[0]) + 10 * HOUR), { ...salon.book(w, c, p, 0), body: { start: 'soon' } }, { method: 'POST', path: '/people', key: c.api_key, body: {} }]; },
  async forms(w) { const p = await this.pro(w), c = await this.client(w, 9000), [a, b] = [await this.take(w, c, p, ms(w.days[0]) + 10 * HOUR), await this.take(w, c, p, ms(plus(w.today(), -2)) + 10 * HOUR, true)]; return [this.book(w, c, p, ms(w.days[1]) + 10 * HOUR), this.top(w, c, 100), { method: 'POST', path: `/appointments/${path(a.id)}/move`, key: w.admin, body: { start: iso(ms(w.days[0]) + 12 * HOUR) } }, this.act(b, 'done', w.admin), this.join(w, c, p, w.days[2]), { method: 'POST', path: '/people', key: w.admin, body: { name: 'Ana', role: 'professional', service_ids: [w.service.id], hours: [{ weekday: 1, branch_id: w.branch.id, from: '10:00', to: '18:00' }] } }, { method: 'POST', path: '/services', key: w.admin, body: { name: 'Cut', minutes: 45, price_minor: 4000 } }, { method: 'POST', path: '/branches', key: w.admin, body: { name: 'Sol', rooms: 4 } }]; },
  odd: (w) => [...['/people/nope', '/people/-1', '/agenda?date=nope', '/agenda?date=2031-02-30', '/agenda', '/reports/branch?branch_id=nope&month=2031-05', `/reports/branch?branch_id=${path(w.branch.id)}&month=nope`].map((p) => ({ method: 'GET', path: p, key: w.admin })), { method: 'POST', path: '/appointments/nope/cancel', key: w.admin }, { ...salon.act({ id: 'nope' }, 'done', w.admin) }],
  newcomers: (w) => [{ method: 'POST', path: '/people', body: { name: `C ${tag()}`, role: 'client' } }, { method: 'POST', path: '/people', body: { name: `P ${tag()}`, role: 'professional', service_ids: [w.service.id], hours: [{ weekday: 1, branch_id: w.branch.id, from: '10:00', to: '18:00' }] } }],
  first: () => range(6).flatMap((i) => [
    { call: { method: 'POST', path: '/people', body: { name: `C ${tag()}`, role: 'client' } }, own: (j) => `/people/${path(j.id)}` },
    { call: i % 2 ? { method: 'POST', path: '/branches', body: { name: `B ${tag()}`, rooms: 4 } } : { method: 'POST', path: '/services', body: { name: `S ${tag()}`, minutes: 45, price_minor: 4000 } } }, { call: { method: 'GET', path: `/agenda?date=${dayOf(Date.now())}` } }]),
  lists: [
    // A full day in all the branches. Nobody has more than three.
    async (w) => { const day = plus(w.today(), 8), pros = await w.many(range(17), () => salon.pro(w)), all = await w.many(range(44), () => salon.client(w, 5000)); return { make: range(130).map((i) => () => salon.take(w, all[Math.floor(i / 3)], pros[Math.floor(i / 8)], ms(day) + (10 + (i % 8)) * HOUR, true)), enough: 110, reads: [async () => ids(await salon.list(w, day, w.admin))] }; },
    async (w) => { const day = plus(w.today(), 9), p = await salon.pro(w), all = await w.many(range(65), () => salon.client(w, 0)); return { make: all.map((c) => () => send(w, salon.join(w, c, p, day))), enough: 55, reads: [async () => ids((await salon.agenda(w, day, p.api_key)).waiting), async () => ids((await salon.agenda(w, day, w.admin)).waiting)] }; },
  ],
  zone(w) {
    const today = w.today(), day = plus(today, 5), weekday = new Date(ms(day)).getUTCDay() || 7, long = { from: '08:00', to: '20:00' }, edges = [8 * HOUR, 19 * HOUR]; // the first and the last hour of a long day
    return {
      hours: async () => { const p = await this.pro(w, long), c = await this.client(w, 9000); for (const [hour, good] of [[8, true], [19, true], [7, false], [20, false]]) { const r = await w.call(this.book(w, c, p, ms(day) + hour * HOUR)); say(r.good === good, 'the hours of the day are not those in UTC'); if (good) say(at(r.json.start) === ms(day) + hour * HOUR && at(r.json.end) === ms(day) + hour * HOUR + 45 * MIN, TIMES); } },
      weekday: async () => { const p = await this.pro(w, { ...long, days: [weekday] }), c = await this.client(w, 9000); for (const edge of edges) { say((await w.call(this.book(w, c, p, ms(day) + edge))).good, 'the days of the week are not those in UTC'); for (const n of [-1, 1]) say(!(await w.call(this.book(w, c, p, ms(day) + n * DAY + edge))).good, 'the days of the week are not those in UTC'); } },
      agenda: async () => { const p = await this.pro(w, long), c = await this.client(w, 9000); for (const edge of edges) await this.take(w, c, p, ms(day) + edge); for (const key of [c.api_key, p.api_key, w.admin]) say((await w.many([-1, 0, 1], async (n) => (await this.list(w, plus(day, n), key)).filter((a) => same(a.client_id, c.id)).length)).join() === '0,2,0', 'the days are not those in UTC'); },
      ahead: async () => { // from two hours before until sixty days ahead
        const p = await this.pro(w, { from: '00:00', to: '23:45' }), c = await this.client(w, 9000), now = w.now(), fit = (time, step) => { let x = Math.ceil(time / QUARTER) * QUARTER; while (x % DAY > 22.75 * HOUR) x += step * QUARTER; return x; };
        for (const [start, good] of [[fit(now + 3 * HOUR, 1), true], [fit(now + HOUR, -1), false], [fit(now + 60 * DAY - 2 * HOUR, -1), true], [fit(now + 60 * DAY + 2 * HOUR, 1), false]]) say((await w.call(this.book(w, c, p, start))).good === good, 'the time is not the one in UTC');
      },
      today: async () => { const p = await this.pro(w), c = await this.client(w, 0); for (const [n, good] of [[0, true], [-1, false]]) { const r = await w.call(this.join(w, c, p, plus(today, n))); say(r.good === good, TODAY); if (good) say(r.json.date === today, DAYS); } },
      // Who waits for a day gets a place of that day, and who has a place that day waits no more.
      offer: async () => { for (const edge of edges) { const p = await this.pro(w, long), [c, d] = [await this.client(w, 9000), await this.client(w, 9000)], a = await this.take(w, c, p, ms(day) + edge); await send(w, this.join(w, d, p, day)); await send(w, this.act(a, 'cancel', c.api_key)); say((await this.list(w, day, d.api_key)).length === 1, 'the days are not those in UTC'); } },
      settle: async () => { for (const edge of edges) { const p = await this.pro(w, long), c = await this.client(w, 9000); await send(w, this.join(w, c, p, day)); await this.take(w, c, p, ms(day) + edge); say((await this.agenda(w, day, c.api_key)).waiting.length === 0, 'the days are not those in UTC'); } },
      report: async () => { // the last evening of a month and the first morning of the next one, written down afterwards by the back office
        const start = ms(firstOf(today)), here = w.now() - start > 9 * HOUR ? start : ms(later(firstOf(today), -1)), p = await this.pro(w, long), c = await this.client(w, 9000), done = async (time) => (await w.get(`/reports/branch?branch_id=${path(p.branch.id)}&month=${monthOf(dayOf(time))}`, w.admin)).done;
        for (const time of [here - 5 * HOUR, here + 8 * HOUR]) await send(w, this.act(await this.take(w, c, p, time, true), 'done', w.admin));
        say(await done(here - DAY) === 1 && await done(here) === 1, MONTH);
      },
    };
  },
  // What `time` asks, with what the back office can write down of other days.
  async peace(w) {
    const p = await this.pro(w, { from: '00:00', to: '23:45' }), c = await this.client(w, 9000), noon = ms(w.today()) + 12 * HOUR, back = async (start) => { const a = await this.take(w, c, p, start, true); await w.call(this.act(a, 'cancel', c.api_key)); return (await this.one(w, a)).refunded_minor; };
    const soon = (() => { let x = Math.ceil((w.now() + 3 * HOUR) / QUARTER) * QUARTER; while (x % DAY > 22.75 * HOUR) x += QUARTER; return x; })();
    say(await back(soon) === 0 && await back(noon + 3 * DAY) === 1200, 'the time does not count');
    const [old, next] = [await this.take(w, c, p, noon - 4 * DAY, true), await this.take(w, c, p, noon + 4 * DAY, true)];
    await w.call(this.act(old, 'cancel', c.api_key)); say((await this.one(w, old)).status === 'booked', 'the time does not count');
    for (const what of ['done', 'no_show']) for (const a of [old, next]) await w.call(this.act(a, what, w.admin));
    say((await this.one(w, old)).status === 'done' && (await this.one(w, next)).status === 'booked', 'the time does not count');
  },
  async time(w, jump) {
    const p = await this.pro(w), [t1, t2] = [ms(plus(w.today(), 2)) + 10 * HOUR, ms(plus(w.today(), 6)) + 10 * HOUR], all = await w.many(range(4), () => this.client(w, 5000)), [a1, a2, a3, a4] = await w.many([t1, t1 + 2 * HOUR, t2, t2 + 2 * HOUR], (t, i) => this.take(w, all[i], p, t), 1), act = (a, what, key = p.api_key) => w.call(this.act(a, what, key)), status = async (a) => (await this.one(w, a)).status;
    await jump(t1 - 20 * HOUR);
    await act(a1, 'cancel', all[0].api_key); say((await this.one(w, a1)).refunded_minor === 0 && await this.credit(w, all[0]) === 3800, 'the time went by and the service did not see it');
    await jump(t1 + 2 * HOUR + 5 * MIN);
    await act(a2, 'cancel', all[1].api_key); say(await status(a2) === 'booked', 'something that was over could still be done');
    say((await act(a2, 'done')).good && await status(a2) === 'done', 'its time came and it could not be done');
    await act(a4, 'cancel', all[3].api_key); say((await this.one(w, a4)).refunded_minor === 1200 && await this.credit(w, all[3]) === 5000, 'something ended before its time');
    await jump(t2 + 30 * MIN, true);
    say((await act(a3, 'no_show')).good && await status(a3) === 'no_show', 'the time that passed while it was off does not count');
    await act(a2, 'no_show'); say(await status(a2) === 'done' && await status(a1) !== 'booked', 'something that was finished could still change');
  },
};

// ------------------------------------------------------------------------------------------------ rides
const rides = {
  fields: 'id name role seats online passenger_id driver_id status pickup dropoff distance_m pickup_at fare_minor to_pay_minor driver_share_minor amount_minor reference paid_at rides offers earned_minor paid_minor pending_minor payouts date company_minor',
  types: ['main', 'side', 'undo'],
  async open(w) { w.day = plus(w.today(), 2); w.turn = 0; w.hour = 0; [w.desk, w.driver] = await Promise.all([this.passenger(w), this.driver(w)]); },
  passenger: (w) => w.must('POST', '/people', w.admin, { name: `P ${tag()}`, role: 'passenger' }),
  duty: (d, online) => ({ method: 'PUT', path: `/drivers/${path(d.id)}/online`, key: d.api_key, body: { online } }),
  async driver(w) { const d = await w.must('POST', '/people', w.admin, { name: `D ${tag()}`, role: 'driver', seats: 4 }); await send(w, this.duty(d, true)); return d; },
  ask: (c, time, metres = 7400) => ({ method: 'POST', path: '/rides', key: c.api_key, body: { pickup: 'Sol 1', dropoff: 'Luna 2', distance_m: metres, seats: 2, pickup_at: iso(time) }, idem: randomUUID() }),
  ride: (w, c, time, metres) => send(w, rides.ask(c, time, metres)),
  accept: (r, d) => ({ method: 'POST', path: `/rides/${path(r.id)}/answer`, key: d.api_key, body: { decision: 'accept' } }),
  step: (r, d, step) => ({ method: 'POST', path: `/rides/${path(r.id)}/progress`, key: d.api_key, body: { step } }),
  cancel: (r, c) => ({ method: 'POST', path: `/rides/${path(r.id)}/cancel`, key: c.api_key }),
  read: (w, r) => w.get(`/rides/${path(r.id)}`, w.admin),
  mine: async (w, c) => (await w.get('/rides', c.api_key)).rides,
  account: (w, d) => w.get(`/drivers/${path(d.id)}/account`, d.api_key),
  // A ride that a driver has taken; with `time` in a few minutes it can start at once.
  async taken(w, time, metres) { const [c, d] = await Promise.all([this.passenger(w), this.driver(w)]), r = await this.ride(w, c, time, metres); await send(w, this.accept(r, d)); return { c, d, r }; },
  async started(w, metres) { const x = await this.taken(w, w.now() + 8 * MIN, metres); await send(w, this.step(x.r, x.d, 'start')); return x; },
  async finished(w, metres) { const x = await this.started(w, metres); await send(w, this.step(x.r, x.d, 'finish')); return x; },
  payout: (w, d, amount = 2000, reference = `B ${tag()}${tag()}`) => ({ method: 'POST', path: '/payouts', key: w.admin, body: { driver_id: d.id, amount_minor: amount, reference } }),
  async jobs(w, n, type) {
    return w.many(range(n), async () => {
      if (type === 'main') { const c = await this.passenger(w); return { call: this.ask(c, ms(w.day) + 10 * HOUR + (w.turn++ % 200) * MIN), read: async () => (await this.mine(w, c)).map((r) => [r.status, r.fare_minor, r.to_pay_minor]) }; }
      const x = await (type === 'side' ? this.finished(w, 40000) : this.started(w)), read = async () => { const [r, a] = await Promise.all([this.read(w, x.r), this.account(w, x.d)]); return { ride: [r.status, r.to_pay_minor, r.driver_share_minor], account: [a.rides, a.earned_minor, a.paid_minor, a.pending_minor, a.payouts.map((p) => p.amount_minor)] }; };
      return { call: type === 'side' ? this.payout(w, x.d) : this.step(x.r, x.d, 'finish'), read };
    });
  },
  crowds: {
    async accept(w) { w.six ??= await w.many(range(6), () => rides.driver(w)); const r = await rides.ride(w, await rides.passenger(w), ms(plus(w.day, 1)) + 2 * HOUR * w.hour++); return { calls: w.six.map((d) => rides.accept(r, d)), check: async (answers) => say(yes(answers) <= 1 && sum(await w.many(w.six, async (d) => (await rides.mine(w, d)).filter((x) => same(x.id, r.id)).length)) <= 1, 'one ride went to several') }; },
    async three(w) { const c = await rides.passenger(w); return { calls: range(6).map((i) => rides.ask(c, ms(w.day) + (8 + i) * HOUR)), check: async (answers) => say(yes(answers) <= 3 && (await rides.mine(w, c)).length <= 3, 'there are more than there can be') }; },
    async key(w) { const c = await rides.passenger(w), one = rides.ask(c, ms(w.day) + 9 * HOUR); return { calls: range(6).map(() => one), check: async (answers) => say(once(answers) && (await rides.mine(w, c)).length <= 1, 'one call that came several times is there several times') }; },
    async near(w) { const d = await rides.driver(w), all = await w.many(range(6), async (i) => rides.ride(w, await rides.passenger(w), ms(plus(w.day, 2)) + 9 * HOUR + i * 5 * MIN)); return { calls: all.map((r) => rides.accept(r, d)), check: async (answers) => say(yes(answers) <= 1 && (await rides.mine(w, d)).length <= 1, 'somebody is in two places at once') }; },
    async payout(w) { const { d } = await rides.finished(w, 20000); return { calls: range(6).map(() => rides.payout(w, d)), check: async (answers) => { const a = await rides.account(w, d); say(yes(answers) <= 1 && a.payouts.length <= 1 && a.pending_minor >= 0, 'the same money was given twice'); } }; },
    async reference(w) { const { d } = await rides.finished(w, 40000), one = rides.payout(w, d); return { calls: range(6).map(() => one), check: async (answers) => say(once(answers) && (await rides.account(w, d)).payouts.length <= 1, 'the same money was given twice') }; },
  },
  minds: {
    async tariff(w) { return { see: async () => (await rides.ride(w, await rides.passenger(w), ms(w.day) + 12 * HOUR, 10000)).fare_minor, change: (k) => w.must('PUT', '/tariff', w.admin, { base_minor: 300 + 100 * k, per_km_minor: 150 }), want: (k) => 1800 + 100 * k }; },
    async online(w) { const d = await rides.driver(w), r = await rides.ride(w, await rides.passenger(w), ms(w.day) + 12 * HOUR); return { see: async () => (await w.get('/offers', d.api_key)).offers.some((o) => same(o.id, r.id)), change: (k) => send(w, rides.duty(d, k % 2 !== 0)), want: (k) => k % 2 !== 0 }; },
  },
  looks: (w) => [['/rides', w.desk.api_key], ['/offers', w.driver.api_key], [`/drivers/${path(w.driver.id)}/account`, w.admin], [`/reports/day?date=${w.day}`, w.admin], [`/reports/day?date=${w.today()}`, w.admin]],
  refusals: async (w) => [rides.ask(w.desk, w.now() + DAY, 1), rides.payout(w, w.driver, 5000), { method: 'POST', path: '/people', key: w.desk.api_key, body: {} }],
  async forms(w) { const x = await this.finished(w, 40000), c = await this.passenger(w), r = await this.ride(w, c, ms(w.day) + 9 * HOUR); return [this.ask(c, ms(w.day) + 12 * HOUR), this.payout(w, x.d), this.accept(r, w.driver), this.step(x.r, x.d, 'finish'), this.duty(x.d, true), { method: 'PUT', path: '/tariff', key: w.admin, body: { base_minor: 250, per_km_minor: 120 } }, { method: 'POST', path: '/people', key: w.admin, body: { name: 'Ana', role: 'driver', seats: 4 } }]; },
  odd: (w) => [...['/rides/nope', '/rides/-1', '/drivers/nope/account', '/reports/day?date=nope', '/reports/day'].map((p) => ({ method: 'GET', path: p, key: w.admin })), rides.cancel({ id: 'nope' }, w.desk), rides.accept({ id: 'nope' }, w.driver)],
  newcomers: () => [{ method: 'POST', path: '/people', body: { name: `P ${tag()}`, role: 'passenger' } }, { method: 'POST', path: '/people', body: { name: `D ${tag()}`, role: 'driver', seats: 4 } }],
  first: () => range(6).flatMap(() => [
    { call: { method: 'POST', path: '/people', body: { name: `P ${tag()}`, role: 'passenger' } }, own: () => '/rides' },
    { call: { method: 'POST', path: '/people', body: { name: `D ${tag()}`, role: 'driver', seats: 4 } }, own: () => '/offers' }, { call: { method: 'GET', path: `/reports/day?date=${dayOf(Date.now())}` } }]),
  lists: [
    // What is on offer for some days, and then the same as the rides of one driver. Nobody asks for more than three.
    async (w) => { const [all, d] = [await w.many(range(44), () => rides.passenger(w)), await rides.driver(w)], from = w.now() + 2 * HOUR; w.asked = []; return { make: range(130).map((i) => async () => { const r = await rides.ride(w, all[Math.floor(i / 3)], from + i * 50 * MIN); w.asked.push(r); return r; }), enough: 110, reads: [async () => ids((await w.get('/offers', d.api_key)).offers)] }; },
    async (w) => { const d = await rides.driver(w); return { make: (w.asked ?? []).map((r) => async () => { await send(w, rides.accept(r, d)); return r; }), enough: 110, reads: [async () => ids(await rides.mine(w, d))] }; },
    async (w) => { const c = await rides.passenger(w); return { lanes: 3, make: range(130).map((i) => async () => { const r = await rides.ride(w, c, ms(w.day) + i * 10 * MIN); await send(w, rides.cancel(r, c)); return r; }), enough: 110, reads: [async () => ids(await rides.mine(w, c))] }; },
    // Two years of payments to one driver, out of one ride with a price to match.
    async (w) => { await w.must('PUT', '/tariff', w.admin, { base_minor: 500000, per_km_minor: 120 }); const { d } = await rides.finished(w); return { make: range(130).map(() => () => send(w, rides.payout(w, d))), enough: 110, reads: [async () => ids((await rides.account(w, d)).payouts)] }; },
  ],
  zone(w, side) {
    const day = ms(plus(w.today(), 2)), now = w.now();
    return {
      night: async () => { const fares = []; for (const hour of [12, 8, 19, 23, 3]) { const r = await this.ride(w, await this.passenger(w), day + hour * HOUR); say(at(r.pickup_at) === day + hour * HOUR, TIMES); fares.push(r.fare_minor); } say(fares[1] === fares[0] && fares[2] === fares[0] && fares[3] > fares[0] && fares[4] === fares[3], 'the hours of the night are not those in UTC'); },
      ahead: async () => { const c = await this.passenger(w); for (const [time, count] of [[now + 30 * MIN, 1], [now - HOUR, 1], [now + 7 * DAY - HOUR, 2], [now + 7 * DAY + HOUR, 2]]) { await w.call(this.ask(c, time)); say((await this.mine(w, c)).length === count, 'the time is not the one in UTC'); } say((await this.mine(w, c)).every((r) => r.status === 'searching'), 'something ended before its time'); },
      report: async () => { const x = await this.finished(w, 20000), of = dayOf(at(x.r.pickup_at)); say((await w.many([-1, 0, 1], async (n) => (await w.get(`/reports/day?date=${plus(of, n)}`, w.admin)).rides)).join() === '0,1,0', 'a day has not what happened in it'); },
      paid: async () => { const x = await this.finished(w, 20000), p = await send(w, this.payout(w, x.d)); say(near(p.paid_at, w.now()) && near((await this.account(w, x.d)).payouts[0].paid_at, w.now()), AWAY); },
      // Who leaves three on one day gets no more that day, and does the next one. Late in the day the next one is near, and early in the day that day is long.
      cancels: async () => {
        const d = await this.driver(w), more = async () => this.ride(w, await this.passenger(w), w.now() + 2 * DAY);
        for (const _ of range(3)) { const r = await more(); await send(w, this.accept(r, d)); await send(w, this.cancel(r, d)); }
        const midnight = ms(plus(w.today(), 1)), next = side === 'late'; await w.jump(next ? midnight + 5 * HOUR : midnight - 4 * HOUR);
        say((await w.call(this.accept(await more(), d))).good === next, TODAY);
      },
    };
  },
  // What `time` asks and can also be asked now.
  async peace(w) {
    const [soon, far] = [await this.taken(w, w.now() + 8 * MIN), await this.taken(w, w.now() + 5 * HOUR)];
    await w.call(this.step(far.r, far.d, 'start')); say((await this.read(w, far.r)).status === 'accepted', 'the time does not count');
    for (const x of [soon, far]) await w.call(this.cancel(x.r, x.c));
    const [a, b] = [await this.read(w, soon.r), await this.read(w, far.r)]; say(a.status === 'cancelled' && b.status === 'cancelled' && a.to_pay_minor > 0 && b.to_pay_minor === 0, 'the time does not count');
  },
  async time(w, jump) {
    const start = w.now(), [t1, t2, t3] = [start + 5 * HOUR, start + 20 * HOUR, start + 30 * HOUR], [c1, c2, d] = [await this.passenger(w), await this.passenger(w), await this.driver(w)], [r1, r2] = [await this.ride(w, c1, t1), await this.ride(w, c2, t2)], [a, b, c] = [await this.taken(w, t1), await this.taken(w, t3), await this.taken(w, t3)], old = await this.finished(w), was = await this.read(w, old.r), status = async (r) => (await this.read(w, r)).status;
    const offered = async (r) => (await w.get('/offers', d.api_key)).offers.some((o) => same(o.id, r.id));
    await jump(t1 + MIN);
    say((await w.call(this.step(a.r, a.d, 'start'))).good, 'the time went by and the service did not see it');
    await w.until(async () => await status(r1) === 'unserved' && !(await offered(r1)), 'nothing happened when its time came', 65 * SEC);
    await w.call(this.step(b.r, b.d, 'start')); say(await status(b.r) === 'accepted' && await status(r2) === 'searching', 'something happened before its time');
    await jump(t3 - 5 * MIN, true);
    say((await w.call(this.step(b.r, b.d, 'start'))).good, 'the time that passed while it was off does not count');
    await w.until(async () => await status(r2) === 'unserved', 'the time that passed while it was off does not count', 65 * SEC);
    await w.call(this.accept(r1, d)); say(await status(r1) === 'unserved', 'something that was over could still be done');
    await w.call(this.cancel(c.r, c.c)); say((await this.read(w, c.r)).to_pay_minor > 0, 'the time that passed while it was off does not count');
    const now = await this.read(w, old.r); say(now.status === was.status && now.to_pay_minor === was.to_pay_minor, 'something that was finished changed by itself');
  },
};

export const shops = { lending, collections, payouts, marketplace, salon, rides };
