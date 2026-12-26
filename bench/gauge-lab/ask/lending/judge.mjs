// The exam of full.md: black-box HTTP tests. `rules` holds the ids of rules.json that a service has to meet to pass the test.
// Each test creates its own shops, shoppers and plans. All days are worked out from today, in UTC.
import { randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

// ---- days ----
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const addDays = (day, n) => iso(Date.parse(day) + n * DAY);
const day = (n = 0) => addDays(iso(Date.now()), n);
const monthOf = (d) => d.slice(0, 7);
const dayOf = (d) => Number(d.slice(8));
const daysIn = (d) => new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)), 0)).getUTCDate();
// The same day `n` months later, for days that every month has, and null when that month does not have the day.
function monthsLater(d, n) {
  const [y, m, dd] = d.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, dd));
  return t.getUTCDate() === dd ? iso(t.getTime()) : null;
}
const monthNumber = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
// The day of purchase whose first instalment is due `from` days from today. A few days of the year cannot be a due date one
// month after a purchase on the same day, so it goes on by `step` days until it finds one.
function boughtForDue(from, step) {
  for (let n = from; ; n += step) {
    const bought = monthsLater(day(n), -1);
    if (bought) return bought;
  }
}
// The latest day, today included, that every month has.
function plainDay() {
  let n = 0;
  while (dayOf(day(n)) > 28) n--;
  return day(n);
}
// A test that starts just before midnight waits for the new day, so that today does not change in the middle.
async function steadyDay() {
  const left = DAY - (Date.now() % DAY);
  if (left < 20000) await new Promise((r) => setTimeout(r, left + 500));
}

// ---- calls ----
const list = (v, what) => (Array.isArray(v) ? v : fail(`${what}: expected a list, got ${JSON.stringify(v)}`));
function refused(res, what) {
  ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status} with body ${res.text.slice(0, 200)}`);
}

function lab(ctx) {
  const admin = ctx.adminKey;
  let n = 0;
  const label = (what) => `${ctx.prefix} ${what} ${++n}`;
  async function call(status, method, path, key, body, headers) {
    const res = await ctx.req(method, path, { key, body, headers });
    ctx.expectStatus(res, status, `${method} ${path}`);
    return res.json ?? fail(`${method} ${path}: the answer is not JSON`);
  }
  const made = (j, what) => {
    ok(j.id !== undefined && j.id !== null, `${what}: no "id"`);
    ok(typeof j.api_key === 'string' && j.api_key.length > 0, `${what}: no "api_key"`);
    return { ...j, key: j.api_key };
  };
  const t = {
    admin, call, label,
    shop: async (commission_percent = 3) => made(await call(201, 'POST', '/shops', admin, { name: label('shop'), commission_percent }), 'POST /shops'),
    shopper: async (limit_minor = 1000000) => made(await call(201, 'POST', '/shoppers', admin, { name: label('shopper'), limit_minor }), 'POST /shoppers'),
    trySale: (shop, shopper, { amount = 30000, bought = day(), n: instalments = 3, headers } = {}) =>
      ctx.req('POST', '/plans', { key: shop.key, headers, body: { shopper_id: shopper.id, amount_minor: amount, bought_on: bought, instalments } }),
    async sale(shop, shopper, options) {
      const res = await t.trySale(shop, shopper, options);
      ctx.expectStatus(res, 201, 'POST /plans');
      ok(res.json?.id !== undefined && res.json.id !== null, 'POST /plans: no "id"');
      return res.json.id;
    },
    // A plan of a new shop and a new shopper.
    async deal(options) {
      const shop = await t.shop(), shopper = await t.shopper();
      return { shop, shopper, id: await t.sale(shop, shopper, options) };
    },
    plan: (id, key = admin) => call(200, 'GET', `/plans/${id}`, key),
    seeShopper: (id, key = admin) => call(200, 'GET', `/shoppers/${id}`, key),
    change: (shopper, body) => call(200, 'PUT', `/shoppers/${shopper.id}`, admin, body),
    plans: async (key) => list((await call(200, 'GET', '/plans', key)).plans, 'GET /plans: plans'),
    reference: () => `BANK-${randomUUID()}`,
    tryPay: (id, amount_minor, received_on = day(), reference = t.reference()) =>
      ctx.req('POST', '/payments', { key: admin, body: { plan_id: id, amount_minor, received_on, reference } }),
    async pay(...args) {
      const res = await t.tryPay(...args);
      ctx.expectStatus(res, 201, 'POST /payments');
      return res.json;
    },
    bounce: (payment) => call(200, 'POST', `/payments/${payment.id}/bounce`, admin, {}),
    tryRefund: (shop, id, amount_minor) => ctx.req('POST', `/plans/${id}/refunds`, { key: shop.key, body: { amount_minor } }),
    refund: (shop, id, amount_minor) => call(201, 'POST', `/plans/${id}/refunds`, shop.key, { amount_minor }),
    tryPostpone: (shopper, id) => ctx.req('POST', `/plans/${id}/postpone`, { key: shopper.key, body: {} }),
    postpone: (shopper, id) => call(200, 'POST', `/plans/${id}/postpone`, shopper.key, {}),
    tryCancel: (who, id) => ctx.req('POST', `/plans/${id}/cancel`, { key: who.key, body: {} }),
    cancel: (who, id) => call(200, 'POST', `/plans/${id}/cancel`, who.key, {}),
    statement: (shop, month = monthOf(day()), key = admin) => call(200, 'GET', `/shops/${shop.id}/statement?month=${month}`, key),
    // Leaves the first unpaid instalment 3 days away or more, whatever the service takes as the first due date.
    async clearNear(id) {
      const plan = await t.plan(id);
      const near = parts(plan).filter((x) => x.due_on < day(3));
      if (near.length) await t.pay(id, sumOf(near, 'amount_minor') + fees(plan));
    },
  };
  return t;
}

const sumOf = (rows, field) => rows.reduce((n, x) => n + intField(x, field, 'instalment'), 0);
const parts = (plan) => [...list(plan.instalments, 'instalments')].sort((a, b) => a.number - b.number);
const column = (plan, field) => parts(plan).map((x) => x[field]);
const same = (actual, expected, what) => eq(JSON.stringify(actual), JSON.stringify(expected), what);
const has = (obj, expected, what) => { for (const [k, v] of Object.entries(expected)) eq(obj?.[k], v, `${what}: ${k}`); };
const fees = (plan) => intField(plan, 'fees_minor', 'plan');
const left = (plan) => intField(plan, 'left_minor', 'plan');
// How many instalments, by the due dates that the service gives, were due more than 5 days ago.
const overdue = (plan) => parts(plan).filter((x) => x.due_on < day(-5)).length;
// Two instalments of 10000: the first one was due a week ago or a little more, the second is due in about three weeks.
const lateDeal = () => ({ amount: 20000, n: 2, bought: boughtForDue(-7, -1) });

const all = [];
const test = (name, rules, fn) => all.push({ id: `t${String(all.length + 1).padStart(2, '0')}`, name, rules, fn: async (ctx) => { await steadyDay(); await fn(lab(ctx), ctx); } });

// ---- the rest of the brief ----
test('shops and shoppers are created and read', [], async (t, ctx) => {
  eq((await ctx.req('GET', '/health')).status, 200, 'GET /health');
  const shop = await t.call(201, 'POST', '/shops', t.admin, { name: 'Corner shop', commission_percent: 4 });
  has(shop, { name: 'Corner shop', commission_percent: 4 }, 'POST /shops');
  const made = await t.call(201, 'POST', '/shoppers', t.admin, { name: 'Ana', limit_minor: 100000 });
  const expected = { name: 'Ana', limit_minor: 100000, available_minor: 100000, blocked: false };
  has(made, expected, 'POST /shoppers');
  ok(typeof made.api_key === 'string' && typeof shop.api_key === 'string' && made.api_key !== shop.api_key, 'each one gets a key');
  for (const key of [made.api_key, t.admin]) {
    const seen = await t.seeShopper(made.id, key);
    has(seen, expected, 'GET /shoppers/{id}');
    ok(sameId(seen.id, made.id), 'GET /shoppers/{id}: id');
    ok(!('api_key' in seen), 'GET /shoppers/{id}: the key must not be there');
  }
});

test('the back office changes a shopper', [], async (t) => {
  const shopper = await t.shopper(50000);
  has(await t.change(shopper, { limit_minor: 80000 }), { limit_minor: 80000, available_minor: 80000, blocked: false }, 'limit only');
  has(await t.change(shopper, { blocked: true }), { limit_minor: 80000, blocked: true }, 'blocked only');
  has(await t.change(shopper, { limit_minor: 90000, blocked: false }), { limit_minor: 90000, available_minor: 90000, blocked: false }, 'both');
  has(await t.seeShopper(shopper.id), { name: shopper.name, limit_minor: 90000, available_minor: 90000, blocked: false }, 'read again');
});

test('a sale makes a plan with equal monthly instalments', [], async (t, ctx) => {
  const shop = await t.shop(), shopper = await t.shopper();
  const bought = day();
  const res = await t.trySale(shop, shopper, { amount: 30000, n: 3, bought });
  ctx.expectStatus(res, 201, 'POST /plans');
  const expected = { status: 'open', bought_on: bought, amount_minor: 30000, refunded_minor: 0 };
  has(res.json, expected, 'POST /plans');
  for (const key of [shopper.key, t.admin]) {
    const plan = await t.plan(res.json.id, key);
    has(plan, { ...expected, fees_minor: 0, left_minor: 30000, to_return_minor: 0 }, 'GET /plans/{id}');
    ok(sameId(plan.shop_id, shop.id) && sameId(plan.shopper_id, shopper.id), 'shop_id and shopper_id');
    const rows = list(plan.instalments, 'instalments');
    same(rows.map((x) => [x.number, x.amount_minor, x.paid_minor]), [[1, 10000, 0], [2, 10000, 0], [3, 10000, 0]], 'number, amount and paid');
    // A day that some months do not have is for other tests.
    if (dayOf(bought) <= 28) rows.forEach((x, i) => {
      eq(dayOf(x.due_on), dayOf(bought), 'the day of the month of due_on');
      eq(monthNumber(x.due_on), monthNumber(rows[0].due_on) + i, 'one instalment each month');
    });
  }
  has(await t.plan(res.json.id, shop.key), expected, 'GET /plans/{id} for the shop');
});

test('sales use up credit and money that comes in frees it', [], async (t) => {
  const shop = await t.shop(), shopper = await t.shopper(50000);
  const free = async (expected, what) => eq((await t.seeShopper(shopper.id)).available_minor, expected, `available_minor ${what}`);
  const first = await t.sale(shop, shopper, { amount: 30000 });
  await free(20000, 'after a sale');
  refused(await t.trySale(shop, shopper, { amount: 20001 }), 'a sale above the credit');
  eq((await t.plans(shopper.key)).length, 1, 'plans of the shopper');
  const second = await t.sale(shop, shopper, { amount: 20000, n: 2 });
  await free(0, 'with nothing left');
  await t.pay(first, 10000);
  await free(10000, 'after a payment');
  await t.refund(shop, first, 6000);
  await free(16000, 'after a refund');
  await t.cancel(shop, second);
  await free(36000, 'after a cancellation');
});

test('each one lists their own plans', [], async (t) => {
  const [shopA, shopB, ana, ben] = [await t.shop(), await t.shop(), await t.shopper(), await t.shopper()];
  const a1 = await t.sale(shopA, ana), a2 = await t.sale(shopA, ben), b1 = await t.sale(shopB, ana);
  await t.cancel(shopA, a2);
  const ids = async (key) => (await t.plans(key)).map((p) => String(p.id)).sort();
  const sorted = (...x) => x.map(String).sort();
  same(await ids(shopA.key), sorted(a1, a2), 'plans of the first shop');
  same(await ids(shopB.key), sorted(b1), 'plans of the second shop');
  same(await ids(ana.key), sorted(a1, b1), 'plans of the first shopper');
  same(await ids(ben.key), sorted(a2), 'plans of the second shopper');
  const every = await ids(t.admin);
  ok([a1, a2, b1].every((id) => every.includes(String(id))), 'the back office sees them all');
  has((await t.plans(ben.key))[0], { status: 'cancelled', amount_minor: 30000, left_minor: 0 }, 'a plan in the list');
});

test('only the right role can use each endpoint', [], async (t, ctx) => {
  const { shop, shopper, id } = await t.deal();
  const payment = await t.pay(id, 1000);
  const no = async (method, path, key, body) => refused(await ctx.req(method, path, { key, body }), `${method} ${path} with the wrong key`);
  for (const key of [undefined, 'not-a-key', shop.key, shopper.key]) {
    await no('POST', '/shops', key, { name: 'x', commission_percent: 3 });
    await no('POST', '/shoppers', key, { name: 'x', limit_minor: 1000 });
    await no('PUT', `/shoppers/${shopper.id}`, key, { limit_minor: 2000000 });
    await no('POST', '/payments', key, { plan_id: id, amount_minor: 1000, received_on: day(), reference: t.reference() });
    await no('POST', `/payments/${payment.id}/bounce`, key, {});
  }
  await no('GET', '/plans', undefined);
  await no('GET', `/plans/${id}`, undefined);
  await no('POST', '/plans', shopper.key, { shopper_id: shopper.id, amount_minor: 30000, bought_on: day(), instalments: 3 });
  await no('POST', `/plans/${id}/refunds`, shopper.key, { amount_minor: 1000 });
  await no('POST', `/plans/${id}/postpone`, shop.key, {});
  has(await t.plan(id), { status: 'open', refunded_minor: 0, left_minor: 29000 }, 'the plan did not change');
  eq((await t.seeShopper(shopper.id)).limit_minor, 1000000, 'the limit did not change');
});

test('nobody reaches the plans and data of others', [], async (t, ctx) => {
  const { shop, shopper, id } = await t.deal();
  const otherShop = await t.shop(), other = await t.shopper();
  const no = async (method, path, key, body) => refused(await ctx.req(method, path, { key, body }), `${method} ${path} of others`);
  await no('GET', `/plans/${id}`, otherShop.key);
  await no('GET', `/plans/${id}`, other.key);
  await no('GET', `/shoppers/${shopper.id}`, other.key);
  await no('GET', `/shops/${shop.id}/statement?month=${monthOf(day())}`, otherShop.key);
  await no('POST', `/plans/${id}/refunds`, otherShop.key, { amount_minor: 1000 });
  await no('POST', `/plans/${id}/cancel`, otherShop.key, {});
  await no('POST', `/plans/${id}/cancel`, other.key, {});
  await no('POST', `/plans/${id}/postpone`, other.key, {});
  has(await t.plan(id), { status: 'open', refunded_minor: 0, left_minor: 30000 }, 'the plan did not change');
});

test('payments bring a plan to paid, and then it is closed', [], async (t, ctx) => {
  const { shop, shopper, id } = await t.deal();
  const reference = t.reference();
  const payment = await t.pay(id, 12000, day(), reference);
  has(payment, { amount_minor: 12000, received_on: day(), reference, status: 'received' }, 'POST /payments');
  ok(sameId(payment.plan_id, id) && payment.id !== undefined && payment.id !== null, 'id and plan_id of the payment');
  let plan = await t.plan(id);
  has(plan, { status: 'open', amount_minor: 30000, left_minor: 18000, to_return_minor: 0 }, 'after a payment');
  eq(sumOf(parts(plan), 'paid_minor'), 12000, 'the money is on the instalments');
  await t.pay(id, 18000);
  plan = await t.plan(id);
  has(plan, { status: 'paid', left_minor: 0, fees_minor: 0 }, 'after the last payment');
  same(parts(plan).map((x) => [x.paid_minor, x.status]), Array(3).fill([10000, 'paid']), 'instalments');
  refused(await t.tryRefund(shop, id, 1000), 'a refund on a paid plan');
  refused(await t.tryPostpone(shopper, id), 'postponing a paid plan');
  refused(await t.tryCancel(shop, id), 'cancelling a paid plan');
  eq((await ctx.req('GET', `/plans/${id}`, { key: shop.key })).json?.status, 'paid', 'status for the shop');
});

test('a payment that bounces is taken off the plan', [], async (t, ctx) => {
  const { id } = await t.deal();
  const first = await t.pay(id, 10000), second = await t.pay(id, 20000);
  eq((await t.plan(id)).status, 'paid', 'status before');
  const back = await t.bounce(second);
  has(back, { amount_minor: 20000, received_on: day(), reference: second.reference, status: 'bounced' }, 'POST /payments/{id}/bounce');
  ok(sameId(back.id, second.id) && sameId(back.plan_id, id), 'id and plan_id');
  const plan = await t.plan(id);
  has(plan, { status: 'open', left_minor: 20000 }, 'after the first bounce');
  eq(sumOf(parts(plan), 'paid_minor'), 10000, 'the money on the instalments');
  refused(await ctx.req('POST', `/payments/${second.id}/bounce`, { key: t.admin, body: {} }), 'bouncing it twice');
  await t.bounce(first);
  has(await t.plan(id), { status: 'open', left_minor: 30000 }, 'after the second bounce');
});

test('an unpaid instalment is due until its day and late after it', [], async (t) => {
  for (const [from, step] of [[0, 1], [-1, -1]]) {
    const { shopper, id } = await t.deal({ amount: 20000, n: 2, bought: boughtForDue(from, step) });
    const plan = await t.plan(id, shopper.key);
    for (const x of parts(plan)) eq(x.status, x.due_on < day() ? 'late' : 'due', `status of an instalment due on ${x.due_on}`);
    eq(plan.status, 'open', 'status of the plan');
  }
});

test('a late instalment brings a fee by itself', [], async (t) => {
  const { id, shopper } = await t.deal(lateDeal());
  const plan = await t.plan(id, shopper.key);
  ok(fees(plan) > 0 && fees(plan) % 500 === 0, `5% of an instalment of 10000: got ${fees(plan)}`);
  has(plan, { status: 'open', amount_minor: 20000, left_minor: 20000 + fees(plan) }, 'the plan with a fee');
  await t.pay(id, left(plan));
  has(await t.plan(id), { status: 'paid', left_minor: 0, fees_minor: fees(plan) }, 'paid with the fee');
});

test('postponing moves the unpaid instalments one month', [], async (t) => {
  const { shopper, id } = await t.deal({ bought: plainDay() });
  await t.clearNear(id);
  const before = parts(await t.plan(id));
  const first = before.findIndex((x) => x.status !== 'paid');
  const plan = await t.postpone(shopper, id);
  same(column(plan, 'due_on'), before.map((x, i) => (i < first ? x.due_on : monthsLater(x.due_on, 1))), 'due dates');
  same(column(plan, 'amount_minor'), [10000, 10000, 10000], 'amounts');
  eq(plan.status, 'open', 'status');
  same(column(await t.plan(id), 'due_on'), column(plan, 'due_on'), 'due dates read again');
});

test('a refund lowers what is left', [], async (t) => {
  const { shop, id } = await t.deal();
  has(await t.refund(shop, id, 4000), { status: 'open', amount_minor: 30000, refunded_minor: 4000 }, 'POST /plans/{id}/refunds');
  let plan = await t.plan(id);
  has(plan, { amount_minor: 30000, refunded_minor: 4000, left_minor: 26000, fees_minor: 0 }, 'after a refund');
  eq(sumOf(parts(plan), 'amount_minor'), 26000, 'sum of the instalments');
  await t.refund(shop, id, 3000);
  plan = await t.plan(id);
  has(plan, { refunded_minor: 7000, left_minor: 23000 }, 'after two refunds');
  await t.refund(shop, id, 23000);
  has(await t.plan(id), { status: 'paid', amount_minor: 30000, refunded_minor: 30000, left_minor: 0 }, 'after a refund of the rest');
});

test('a cancelled plan is empty and closed', [], async (t) => {
  const { shop, shopper, id } = await t.deal();
  await t.refund(shop, id, 2000);
  const expected = { status: 'cancelled', amount_minor: 30000, refunded_minor: 2000, fees_minor: 0, left_minor: 0, to_return_minor: 0 };
  const plan = await t.cancel(shopper, id);
  has(plan, expected, 'POST /plans/{id}/cancel');
  same(plan.instalments, [], 'instalments');
  has(await t.plan(id), expected, 'read again');
  refused(await t.tryCancel(shop, id), 'cancelling twice');
  refused(await t.tryRefund(shop, id, 1000), 'a refund on a cancelled plan');
  refused(await t.tryPostpone(shopper, id), 'postponing a cancelled plan');
  const other = await t.sale(shop, shopper);
  has(await t.cancel(shop, other), { status: 'cancelled', amount_minor: 30000, refunded_minor: 0 }, 'cancelled by the shop');
});

test('the statement adds up the sales of the month', [], async (t) => {
  const shop = await t.shop(4), shopper = await t.shopper(), month = monthOf(day());
  const empty = { month, sales_minor: 0, refunds_minor: 0, commission_minor: 0, to_pay_minor: 0 };
  has(await t.statement(shop), empty, 'with no sales');
  await t.sale(shop, shopper, { amount: 30000 });
  await t.sale(shop, shopper, { amount: 20000, n: 2 });
  for (const key of [shop.key, t.admin]) {
    const s = await t.statement(shop, month, key);
    has(s, { month, sales_minor: 50000, refunds_minor: 0, commission_minor: 2000, to_pay_minor: 48000 }, 'with two sales');
    ok(sameId(s.shop_id, shop.id), 'shop_id');
  }
  has(await t.statement(await t.shop(), month), empty, 'of another shop');
});

// ---- one rule each ----
test('the amount of a sale', ['r01'], async (t) => {
  const shop = await t.shop(), shopper = await t.shopper();
  refused(await t.trySale(shop, shopper, { amount: 4999, n: 2 }), 'a sale of 4999');
  refused(await t.trySale(shop, shopper, { amount: 200001, n: 2 }), 'a sale of 200001');
  await t.sale(shop, shopper, { amount: 5000, n: 2 });
  await t.sale(shop, shopper, { amount: 200000, n: 2 });
  eq((await t.plans(shopper.key)).length, 2, 'plans of the shopper');
});

test('the number of instalments', ['r02'], async (t) => {
  const shop = await t.shop(), shopper = await t.shopper();
  refused(await t.trySale(shop, shopper, { amount: 60000, n: 1 }), 'a plan of 1 instalment');
  refused(await t.trySale(shop, shopper, { amount: 60000, n: 13 }), 'a plan of 13 instalments');
  for (const n of [2, 12]) eq(parts(await t.plan(await t.sale(shop, shopper, { amount: 60000, n }))).length, n, 'instalments');
});

test('the days of a sale', ['r03'], async (t) => {
  const shop = await t.shop();
  for (const n of [1, -91]) refused(await t.trySale(shop, await t.shopper(), { bought: day(n) }), `bought_on ${n} days from today`);
  for (const n of [0, -90]) await t.sale(shop, await t.shopper(), { bought: day(n) });
});

test('the same sale sent again', ['r04'], async (t) => {
  const shop = await t.shop(), shopper = await t.shopper(30000);
  const headers = { 'Idempotency-Key': randomUUID() };
  const id = await t.sale(shop, shopper, { headers });
  await t.refund(shop, id, 2000);
  const again = await t.trySale(shop, shopper, { headers });
  ok(again.status === 200 || again.status === 201, `the sale sent again: got ${again.status}`);
  ok(sameId(again.json?.id, id), 'the same plan comes back');
  has(again.json, { status: 'open', amount_minor: 30000, refunded_minor: 2000 }, 'the plan as it is now');
  eq((await t.plans(shopper.key)).length, 1, 'plans of the shopper');
  const other = await t.sale(await t.shop(), await t.shopper(), { headers });
  ok(!sameId(other, id), 'the key of another shop is another sale');
});

test('the answer to a refused sale', ['r05'], async (t) => {
  const shop = await t.shop();
  const poor = await t.shopper(10000), blocked = await t.shopper(), late = await t.shopper();
  await t.change(blocked, { blocked: true });
  await t.sale(shop, late, { amount: 20000, n: 2, bought: boughtForDue(-7, -1) });
  const answers = [];
  for (const shopper of [poor, blocked, late]) {
    const res = await t.trySale(shop, shopper);
    if (res.status < 400) continue; // whether each reason refuses the sale is for other tests
    const strip = (k, v) => (/time|date|trace|request|instance|path/i.test(k) ? undefined : v);
    const body = res.json ? JSON.stringify(res.json, strip) : res.text;
    answers.push(`${res.status} ${body.replaceAll(String(shopper.id), '#')}`);
  }
  ok(answers.length > 0, 'a sale above the credit is refused');
  for (const a of answers) eq(a, answers[0], 'the answer for another reason');
});

test('late fees and credit', ['r06'], async (t) => {
  const shop = await t.shop(), shopper = await t.shopper(100000);
  const id = await t.sale(shop, shopper, lateDeal());
  ok(fees(await t.plan(id)) > 0, 'the plan has a fee');
  eq((await t.seeShopper(shopper.id)).available_minor, 80000, 'available_minor');
});

test('a limit below the debt', ['r07'], async (t) => {
  const shop = await t.shop(), shopper = await t.shopper(50000);
  const id = await t.sale(shop, shopper);
  const before = await t.plan(id);
  has(await t.change(shopper, { limit_minor: 10000 }), { limit_minor: 10000, available_minor: 0, blocked: false }, 'PUT /shoppers/{id}');
  has(await t.seeShopper(shopper.id), { limit_minor: 10000, available_minor: 0 }, 'read again');
  const after = await t.plan(id);
  has(after, { status: 'open', left_minor: 30000 }, 'the plan');
  same(parts(after).map((x) => [x.due_on, x.amount_minor]), parts(before).map((x) => [x.due_on, x.amount_minor]), 'the instalments');
});

test('buying with a late instalment', ['r08'], async (t) => {
  const shop = await t.shop(), shopper = await t.shopper();
  const id = await t.sale(shop, shopper, { amount: 20000, n: 2, bought: boughtForDue(-1, -1) });
  refused(await t.trySale(shop, shopper), 'a sale with a late instalment');
  eq((await t.plans(shopper.key)).length, 1, 'plans of the shopper');
  await t.pay(id, left(await t.plan(id)));
  await t.sale(shop, shopper);
});

test('a blocked shopper', ['r09'], async (t) => {
  const shop = await t.shop(), shopper = await t.shopper();
  const a = await t.sale(shop, shopper), b = await t.sale(shop, shopper);
  await t.clearNear(a);
  await t.change(shopper, { blocked: true });
  refused(await t.trySale(shop, shopper), 'a sale to a blocked shopper');
  eq((await t.seeShopper(shopper.id, shopper.key)).blocked, true, 'the shopper sees themself');
  eq((await t.plans(shopper.key)).length, 2, 'the shopper sees the plans');
  eq((await t.plan(a, shopper.key)).status, 'open', 'the shopper sees a plan');
  await t.postpone(shopper, a);
  await t.pay(a, 1000);
  eq((await t.cancel(shopper, b)).status, 'cancelled', 'the shopper cancels');
  await t.change(shopper, { blocked: false });
  await t.sale(shop, shopper);
});

test('sales at the same moment', ['r10'], async (t) => {
  const shops = [await t.shop(), await t.shop()];
  for (let round = 0; round < 6; round++) {
    const shopper = await t.shopper(35000);
    const answers = await Promise.all([0, 1, 2, 3].map((i) => t.trySale(shops[i % 2], shopper)));
    eq(answers.filter((r) => r.status === 201).length, 1, 'sales accepted at the same moment');
    for (const r of answers) if (r.status !== 201) refused(r, 'the other sales');
    eq((await t.plans(shopper.key)).length, 1, 'plans of the shopper');
    eq((await t.seeShopper(shopper.id)).available_minor, 5000, 'available_minor');
  }
});

test('the day of the first instalment', ['r11'], async (t) => {
  const bought = plainDay();
  const { id } = await t.deal({ bought });
  const plan = await t.plan(id);
  same(column(plan, 'due_on'), [1, 2, 3].map((n) => monthsLater(bought, n)), 'due dates');
  same(column(plan, 'paid_minor'), [0, 0, 0], 'nothing is paid yet');
});

test('a price that does not divide', ['r12'], async (t) => {
  const shop = await t.shop(), shopper = await t.shopper();
  same(column(await t.plan(await t.sale(shop, shopper, { amount: 10004, n: 6 })), 'amount_minor'), [1669, 1667, 1667, 1667, 1667, 1667], 'amounts');
  same(column(await t.plan(await t.sale(shop, shopper, { amount: 10000, n: 3 })), 'amount_minor'), [3334, 3333, 3333], 'amounts');
});

test('months without that day', ['r13'], async (t) => {
  let n = 0;
  while (dayOf(day(n)) !== 31) n--; // never more than 62 days back
  const { id } = await t.deal({ amount: 120000, n: 12, bought: day(n) });
  const dues = column(await t.plan(id), 'due_on');
  eq(dues.length, 12, 'instalments');
  dues.forEach((d, i) => {
    eq(monthNumber(d), monthNumber(dues[0]) + i, 'one instalment each month');
    eq(dayOf(d), daysIn(d), `the last day of the month, in ${d}`);
  });
});

test('the order in which money covers instalments', ['r14'], async (t) => {
  const { id } = await t.deal();
  await t.pay(id, 15000);
  let plan = await t.plan(id);
  same(column(plan, 'paid_minor'), [10000, 5000, 0], 'paid');
  same(column(plan, 'status'), ['paid', 'due', 'due'], 'status');
  await t.pay(id, 6000);
  plan = await t.plan(id);
  same(column(plan, 'paid_minor'), [10000, 10000, 1000], 'paid after another payment');
});

test('when fees are covered', ['r15'], async (t) => {
  const { id } = await t.deal(lateDeal());
  const fee = fees(await t.plan(id));
  ok(fee > 0, 'the plan has a fee');
  await t.pay(id, 10000);
  let plan = await t.plan(id);
  eq(sumOf(parts(plan), 'paid_minor'), 10000, 'the money is all on the instalments');
  has(plan, { fees_minor: fee, left_minor: 10000 + fee }, 'the plan');
  await t.pay(id, 10000);
  plan = await t.plan(id);
  same(column(plan, 'status'), ['paid', 'paid'], 'the instalments are paid');
  has(plan, { status: 'open', fees_minor: fee, left_minor: fee }, 'only the fee is left');
});

test('a payment that is too large', ['r16'], async (t) => {
  const { id } = await t.deal();
  refused(await t.tryPay(id, 30001), 'one cent more than what is left');
  has(await t.plan(id), { status: 'open', left_minor: 30000 }, 'nothing of it counts');
  await t.pay(id, 10000);
  refused(await t.tryPay(id, 20001), 'one cent more, after a payment');
  await t.pay(id, 20000);
  refused(await t.tryPay(id, 1), 'one cent on a paid plan');
  has(await t.plan(id), { status: 'paid', left_minor: 0 }, 'the plan');
});

test('a payment on a cancelled plan', ['r16'], async (t) => {
  const { shop, id } = await t.deal();
  await t.cancel(shop, id);
  refused(await t.tryPay(id, 1000), 'a payment on a cancelled plan');
  has(await t.plan(id), { status: 'cancelled', left_minor: 0, to_return_minor: 0 }, 'the plan');
});

test('a payment typed in later', ['r17'], async (t) => {
  const options = lateDeal();
  const { id } = await t.deal(options);
  ok(fees(await t.plan(id)) > 0, 'the plan has a fee');
  await t.pay(id, 20000, options.bought);
  has(await t.plan(id), { status: 'paid', fees_minor: 0, left_minor: 0 }, 'the money had arrived in time');
});

test('the days of a payment', ['r18'], async (t) => {
  const bought = day(-10);
  const { id } = await t.deal({ bought });
  refused(await t.tryPay(id, 1000, addDays(bought, -1)), 'received before bought_on');
  refused(await t.tryPay(id, 1000, day(1)), 'received tomorrow');
  eq(sumOf(parts(await t.plan(id)), 'paid_minor'), 0, 'nothing is paid');
  for (const d of [bought, day()]) eq((await t.pay(id, 1000, d)).received_on, d, 'received_on');
});

test('the same bank transfer twice', ['r19'], async (t) => {
  const { id } = await t.deal(), { id: other } = await t.deal();
  const reference = t.reference();
  const payment = await t.pay(id, 1000, day(), reference);
  refused(await t.tryPay(id, 1000, day(), reference), 'the same reference on the same plan');
  refused(await t.tryPay(other, 2000, day(), reference), 'the same reference on another plan');
  eq((await t.plan(id)).left_minor, 29000, 'left_minor');
  await t.bounce(payment);
  refused(await t.tryPay(id, 1000, day(), reference), 'the same reference after it bounced');
  has(await t.plan(id), { left_minor: 30000 }, 'the plan');
  eq((await t.plan(other)).left_minor, 30000, 'left_minor of the other plan');
});

test('a bounce brings the fees of the past', ['r20'], async (t) => {
  const options = lateDeal();
  const { id } = await t.deal(options), { id: twin } = await t.deal(options); // nobody pays the twin
  const payment = await t.pay(id, 20000, options.bought);
  await t.bounce(payment);
  const plan = await t.plan(id), expected = await t.plan(twin);
  ok(fees(expected) > 0, 'a plan that nobody pays has a fee');
  has(plan, { status: 'open', fees_minor: fees(expected), left_minor: left(expected) }, 'as if the money had never arrived');
  same(parts(plan).map((x) => [x.paid_minor, x.status]), parts(expected).map((x) => [x.paid_minor, x.status]), 'the instalments');
});

test('a bounce keeps refunds and postponements', ['r20'], async (t) => {
  const { shop, shopper, id } = await t.deal();
  const original = column(await t.plan(id), 'due_on');
  const payment = await t.pay(id, 10000);
  await t.postpone(shopper, id);
  await t.refund(shop, id, 4000);
  const before = await t.plan(id);
  await t.bounce(payment);
  const after = await t.plan(id);
  same(column(after, 'due_on'), column(before, 'due_on'), 'due dates');
  ok(JSON.stringify(column(after, 'due_on')) !== JSON.stringify(original), 'the plan is still postponed');
  same(column(after, 'amount_minor'), column(before, 'amount_minor'), 'amounts');
  has(after, { status: 'open', refunded_minor: 4000, left_minor: 26000 }, 'the plan');
  eq(sumOf(parts(after), 'paid_minor'), 0, 'nothing is paid');
});

test('the day on which a fee comes', ['r21'], async (t) => {
  const { id: early } = await t.deal({ amount: 20000, n: 2, bought: boughtForDue(-5, 1) });
  let plan = await t.plan(early);
  eq(fees(plan), 500 * overdue(plan), 'fees_minor in the days of grace');
  const { id } = await t.deal({ amount: 20000, n: 2, bought: boughtForDue(-6, -1) });
  plan = await t.plan(id);
  ok(overdue(plan) > 0 && fees(plan) >= 500 * overdue(plan), 'fees_minor after the days of grace');
});

test('a fee for each instalment', ['r22'], async (t) => {
  const { id } = await t.deal({ amount: 20000, n: 2, bought: day(-90) });
  const plan = await t.plan(id);
  eq(overdue(plan), 2, 'instalments that are long overdue');
  eq(fees(plan), 1000, 'fees_minor');
});

test('the cents of a fee', ['r23'], async (t) => {
  const { id } = await t.deal({ ...lateDeal(), amount: 20030 });
  const fee = fees(await t.plan(id));
  ok(fee > 0 && fee % 500 === 0, `5% of 10015: got ${fee}`);
});

test('postponing again', ['r24'], async (t) => {
  const { shopper, id } = await t.deal();
  await t.clearNear(id);
  const dues = column(await t.postpone(shopper, id), 'due_on');
  refused(await t.tryPostpone(shopper, id), 'postponing a second time');
  same(column(await t.plan(id), 'due_on'), dues, 'due dates');
});

test('the last day to postpone', ['r25'], async (t) => {
  for (const [from, step] of [[2, -1], [-7, -1]]) {
    const { shopper, id } = await t.deal({ amount: 20000, n: 2, bought: boughtForDue(from, step) });
    refused(await t.tryPostpone(shopper, id), `postponing with ${from} days left`);
  }
  const { shopper, id } = await t.deal({ amount: 20000, n: 2, bought: boughtForDue(3, 1) });
  await t.clearNear(id);
  await t.postpone(shopper, id);
});

test('the instalments that a refund lowers', ['r26'], async (t) => {
  const { shop, id } = await t.deal();
  const amounts = async () => { const rows = parts(await t.plan(id)); return [1, 2, 3].map((n) => rows.find((x) => x.number === n)?.amount_minor ?? 0); };
  await t.refund(shop, id, 4000);
  same(await amounts(), [10000, 10000, 6000], 'amounts after a refund');
  await t.refund(shop, id, 11000);
  same(await amounts(), [10000, 5000, 0], 'amounts after two refunds');
});

test('the largest refund', ['r27'], async (t) => {
  const { shop, id } = await t.deal();
  await t.pay(id, 20000);
  refused(await t.tryRefund(shop, id, 10001), 'a refund of more than what is unpaid');
  has(await t.plan(id), { refunded_minor: 0, left_minor: 10000 }, 'the plan did not change');
  await t.refund(shop, id, 10000);
  has(await t.plan(id), { status: 'paid', refunded_minor: 10000, left_minor: 0 }, 'after the largest refund');
});

test('fees after a refund', ['r28'], async (t) => {
  const { shop, id } = await t.deal(lateDeal());
  const fee = fees(await t.plan(id));
  ok(fee > 0, 'the plan has a fee');
  await t.refund(shop, id, 15000);
  has(await t.plan(id), { status: 'open', fees_minor: fee, left_minor: 5000 + fee }, 'after a refund');
  await t.refund(shop, id, 5000);
  has(await t.plan(id), { status: 'open', fees_minor: fee, left_minor: fee }, 'after a refund of the rest');
});

test('the last day to cancel', ['r29'], async (t) => {
  const last = await t.deal({ bought: day(-14) });
  eq((await t.cancel(last.shopper, last.id)).status, 'cancelled', 'the shopper on the last day');
  for (const n of [-15, -45]) {
    const { shop, shopper, id } = await t.deal({ bought: day(n) });
    refused(await t.tryCancel(shopper, id), `the shopper, ${-n} days after`);
    eq((await t.plan(id)).status, 'open', 'status');
    eq((await t.cancel(shop, id)).status, 'cancelled', 'the shop');
  }
});

test('the money of a cancelled plan', ['r30'], async (t) => {
  const { shop, id } = await t.deal(lateDeal());
  await t.pay(id, 20300); // the instalments and a part of the fee
  const plan = await t.plan(id);
  has(plan, { status: 'open', to_return_minor: 0 }, 'before');
  ok(left(plan) > 0, 'a part of the fee is left');
  await t.cancel(shop, id);
  has(await t.plan(id), { status: 'cancelled', to_return_minor: 20300, left_minor: 0, fees_minor: 0 }, 'after');
});

test('the month of a sale and of a refund', ['r31'], async (t) => {
  const bought = day(-40);
  const { shop, id } = await t.deal({ bought });
  await t.refund(shop, id, 4000);
  has(await t.statement(shop, monthOf(bought)), { sales_minor: 30000, refunds_minor: 0 }, 'the month of the sale');
  has(await t.statement(shop), { sales_minor: 0, refunds_minor: 4000 }, 'this month');
});

test('the cents of the commission', ['r32'], async (t) => {
  const shop = await t.shop(3), shopper = await t.shopper();
  let sales = 0, commission = 0;
  for (const [amount, part] of [[5050, 152], [5050, 152], [5150, 155], [5110, 153]]) { // 151.5, 151.5, 154.5 and 153.3
    await t.sale(shop, shopper, { amount, n: 2 });
    sales += amount; commission += part;
    has(await t.statement(shop), { sales_minor: sales, commission_minor: commission, to_pay_minor: sales - commission }, 'the statement');
  }
});

test('the commission after a refund', ['r33'], async (t) => {
  const { shop, id } = await t.deal();
  await t.refund(shop, id, 10000);
  has(await t.statement(shop), { sales_minor: 30000, refunds_minor: 10000, commission_minor: 900, to_pay_minor: 19100 }, 'the statement');
});

test('a cancelled sale in the statement', ['r34'], async (t) => {
  const { shop, shopper, id } = await t.deal();
  await t.sale(shop, shopper, { amount: 20000, n: 2 });
  await t.refund(shop, id, 5000);
  await t.cancel(shop, id);
  has(await t.statement(shop), { sales_minor: 50000, refunds_minor: 30000, commission_minor: 600, to_pay_minor: 19400 }, 'the statement');
});

test('what a shop sees of a plan', ['r35'], async (t, ctx) => {
  const shop = await t.shop(), shopper = await t.shopper();
  const hidden = (plan, what) => has(plan, { instalments: null, fees_minor: null, left_minor: null, to_return_minor: null }, what);
  const made = await t.trySale(shop, shopper);
  ctx.expectStatus(made, 201, 'POST /plans');
  hidden(made.json, 'POST /plans');
  const { id } = made.json;
  await t.pay(id, 10000);
  hidden(await t.plan(id, shop.key), 'GET /plans/{id}');
  hidden((await t.plans(shop.key))[0], 'GET /plans');
  hidden(await t.refund(shop, id, 1000), 'POST /plans/{id}/refunds');
  hidden(await t.cancel(shop, id), 'POST /plans/{id}/cancel');
});

test('the order of a list of plans', ['r36'], async (t) => {
  const shop = await t.shop(), ids = [];
  for (const n of [-3, 0, -3, -10, 0, -10]) ids.push(String(await t.sale(shop, await t.shopper(), { bought: day(n) })));
  const expected = [4, 1, 2, 0, 5, 3].map((i) => ids[i]);
  for (const key of [shop.key, t.admin]) same((await t.plans(key)).map((p) => String(p.id)).filter((id) => ids.includes(id)), expected, 'the order');
});

// ---- several rules ----
test('a part of an instalment paid in time and typed in later', ['r14', 'r17'], async (t) => {
  const options = lateDeal();
  const { id } = await t.deal(options), { id: twin } = await t.deal(options); // nobody pays the twin
  await t.pay(id, 4000, options.bought);
  const less = fees(await t.plan(twin)) - fees(await t.plan(id));
  ok(less > 0 && less % 200 === 0, `the fee is 5% of what was missing: ${less} less than with nothing paid`);
});

test('a payment that takes away a fee and is then too large', ['r16', 'r17'], async (t) => {
  const options = lateDeal();
  const { id } = await t.deal(options);
  const before = left(await t.plan(id));
  ok(before > 20000, 'the plan has a fee');
  refused(await t.tryPay(id, before, options.bought), 'a payment of the instalments and a fee that goes away');
  eq((await t.plan(id)).left_minor, before, 'left_minor');
});

test('a sale cancelled in a later month', ['r31', 'r34'], async (t) => {
  const bought = day(-40);
  const { shop, id } = await t.deal({ bought });
  await t.cancel(shop, id);
  has(await t.statement(shop, monthOf(bought)), { sales_minor: 30000, refunds_minor: 0, commission_minor: 900, to_pay_minor: 29100 }, 'the month of the sale');
  has(await t.statement(shop), { sales_minor: 0, refunds_minor: 30000, commission_minor: -900, to_pay_minor: -29100 }, 'the month of the cancellation');
});

export const tests = all;
