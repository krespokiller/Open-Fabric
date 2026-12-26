// The second exam of full.md: what a brief does not say and any sound service in production does.
// Each test creates its own shops, shoppers and plans. All days are worked out from today, in UTC.
// What counts is the state at the end, read by the API. The loser of a race can get any answer.
import { randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const PATIENCE = 30000; // for one call
const LIMIT = 1000000;

// ---- days ----
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const day = (n = 0) => iso(Date.now() + n * DAY);
const month = () => day().slice(0, 7);
const monthNumber = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
// A test that starts just before midnight waits for the new day, so that today does not change in the middle.
async function steadyDay() {
  const rest = DAY - (Date.now() % DAY);
  if (rest < 40000) await new Promise((r) => setTimeout(r, rest + 500));
}
// A day that does not exist, like the 31st of a month of 30 days. A service that lets it roll over to the next month
// finds a day of the last 90, when there is one.
function goneDay() {
  const now = new Date();
  for (let back = 0; back < 5; back++) {
    const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
    const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    const rolled = iso(first.getTime() + last * DAY);
    if (last < 31 && rolled <= day() && rolled >= day(-90)) return `${iso(first.getTime()).slice(0, 7)}-${last + 1}`;
  }
  return `${now.getUTCFullYear()}-02-30`;
}

// ---- checks ----
const list = (v, what) => (Array.isArray(v) ? v : fail(`${what}: expected a list, got ${JSON.stringify(v)}`));
const has = (obj, expected, what) => { for (const [k, v] of Object.entries(expected)) eq(obj?.[k], v, `${what}: ${k}`); };
const good = (res) => res.status >= 200 && res.status < 300;
const won = (answers) => answers.filter(good);
function refused(res, what) {
  ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status} with body ${res.text.slice(0, 200)}`);
}
const noCrash = (res, what) => ok(res.status < 500, `${what}: got ${res.status} with body ${res.text.slice(0, 200)}`);
const between = (n, low, high, what) => ok(n >= low && n <= high, `${what}: expected from ${low} to ${high}, got ${n}`);
const paidOf = (plan) => list(plan.instalments, 'instalments').reduce((n, x) => n + intField(x, 'paid_minor', 'instalment'), 0);
// The fields of the brief alone: a service can add others.
const core = (plan) => JSON.stringify([...['status', 'bought_on', 'amount_minor', 'refunded_minor', 'fees_minor', 'left_minor', 'to_return_minor'].map((k) => plan[k]), String(plan.shop_id), String(plan.shopper_id),
  list(plan.instalments, 'instalments').map((x) => [x.number, x.due_on, x.amount_minor, x.paid_minor, x.status])]);
const show = (v) => (v === undefined ? 'nothing' : JSON.stringify(v).slice(0, 60));

// ---- calls ----
function lab(ctx) {
  const admin = ctx.adminKey;
  let n = 0;
  const label = (what) => `${ctx.prefix} ${what} ${++n}`;
  const send = (method, path, options = {}) => ctx.req(method, path, { timeoutMs: PATIENCE, ...options });
  async function call(status, method, path, key, body, headers) {
    const res = await send(method, path, { key, body, headers });
    ctx.expectStatus(res, status, `${method} ${path}`);
    return res.json ?? fail(`${method} ${path}: the answer is not JSON`);
  }
  const made = (j, what) => {
    ok(j.id !== undefined && j.id !== null, `${what}: no "id"`);
    ok(typeof j.api_key === 'string' && j.api_key.length > 0, `${what}: no "api_key"`);
    return { ...j, key: j.api_key };
  };
  const t = {
    admin, call, label, send,
    shop: async (commission_percent = 3) => made(await call(201, 'POST', '/shops', admin, { name: label('shop'), commission_percent }), 'POST /shops'),
    shopper: async (limit_minor = LIMIT) => made(await call(201, 'POST', '/shoppers', admin, { name: label('shopper'), limit_minor }), 'POST /shoppers'),
    saleBody: (shopper, more) => ({ shopper_id: shopper.id, amount_minor: 30000, bought_on: day(), instalments: 3, ...more }),
    trySale: (shop, shopper, more, idemKey) =>
      send('POST', '/plans', { key: shop.key, body: t.saleBody(shopper, more), headers: idemKey ? { 'Idempotency-Key': idemKey } : {} }),
    async sale(shop, shopper, more, idemKey) {
      const res = await t.trySale(shop, shopper, more, idemKey);
      ctx.expectStatus(res, 201, 'POST /plans');
      ok(res.json?.id !== undefined && res.json.id !== null, 'POST /plans: no "id"');
      return res.json.id;
    },
    // A plan of 30000 in 3 instalments, bought today, of a new shop and a new shopper.
    async deal(more) {
      const [shop, shopper] = await Promise.all([t.shop(), t.shopper()]);
      return { shop, shopper, id: await t.sale(shop, shopper, more) };
    },
    plan: (id, key = admin) => call(200, 'GET', `/plans/${id}`, key),
    seeShopper: (id, key = admin) => call(200, 'GET', `/shoppers/${id}`, key),
    available: async (shopper) => intField(await t.seeShopper(shopper.id), 'available_minor', 'shopper'),
    tryChange: (shopper, body) => send('PUT', `/shoppers/${shopper.id}`, { key: admin, body }),
    plans: async (key) => list((await call(200, 'GET', '/plans', key)).plans, 'GET /plans: plans'),
    reference: () => `BANK-${randomUUID()}`,
    tryPay: (id, amount_minor, reference = t.reference(), received_on = day()) =>
      send('POST', '/payments', { key: admin, body: { plan_id: id, amount_minor, received_on, reference } }),
    async pay(...args) {
      const res = await t.tryPay(...args);
      ctx.expectStatus(res, 201, 'POST /payments');
      ok(res.json?.id !== undefined && res.json.id !== null, 'POST /payments: no "id"');
      return res.json;
    },
    tryBounce: (payment) => send('POST', `/payments/${payment.id}/bounce`, { key: admin, body: {} }),
    tryRefund: (shop, id, amount_minor) => send('POST', `/plans/${id}/refunds`, { key: shop.key, body: { amount_minor } }),
    tryPostpone: (shopper, id) => send('POST', `/plans/${id}/postpone`, { key: shopper.key, body: {} }),
    tryCancel: (who, id) => send('POST', `/plans/${id}/cancel`, { key: who.key, body: {} }),
    statement: (shop) => call(200, 'GET', `/shops/${shop.id}/statement?month=${month()}`, admin),
    // A race can leave nobody as the winner, when all of them were told to try again. Then one more call is sent, alone.
    async oneMore(answers, again, what) {
      if (won(answers).length === 0) noCrash(await again(), `${what}, with nobody else there`);
    },
  };
  return t;
}
const times = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => f(i)));
const rounds = async (n, f) => { for (let i = 0; i < n; i++) await f(i); };

const all = [];
const test = (kind, name, fn) => all.push({
  id: `h${String(all.length + 1).padStart(2, '0')}`, name, kind, timeoutMs: 180000,
  fn: async (ctx) => { await steadyDay(); await fn(lab(ctx), ctx); },
});

// ---- together ----
test('together', 'many sales of several shops for one shopper never go over the credit', async (t) => {
  const shops = await times(3, () => t.shop());
  await rounds(4, async () => {
    const shopper = await t.shopper(100000);
    const answers = await times(10, (i) => t.trySale(shops[i % 3], shopper, { amount_minor: [20000, 30000, 45000][i % 3] }, randomUUID()));
    const plans = await t.plans(shopper.key);
    const total = plans.reduce((n, p) => n + intField(p, 'amount_minor', 'plan'), 0);
    between(total, 1, 100000, 'the sales of the shopper');
    for (const r of won(answers)) ok(plans.some((p) => sameId(p.id, r.json?.id)), 'an accepted sale is in the list');
    eq(await t.available(shopper), 100000 - total, 'available_minor');
  });
});

test('together', 'one bank transfer typed in by several people counts once', async (t) => {
  await rounds(4, async () => {
    const { shop, shopper, id } = await t.deal();
    const ids = [id, await t.sale(shop, shopper), await t.sale(shop, shopper)];
    const paid = async (which) => { let n = 0; for (const x of which) n += 30000 - intField(await t.plan(x), 'left_minor', 'plan'); return n; };
    for (const which of [[id], ids]) {
      const before = await paid(which), reference = t.reference();
      const answers = await times(8, (i) => t.tryPay(which[i % which.length], 1000, reference));
      ok(new Set(won(answers).map((r) => String(r.json?.id))).size <= 1, 'one payment at most for one reference');
      await t.oneMore(answers, () => t.tryPay(which[0], 1000, reference), 'the payment');
      eq(await paid(which) - before, 1000, 'the money that counts');
    }
  });
});

test('together', 'payments never bring a plan more than what is left, and none is lost', async (t) => {
  await rounds(4, async () => {
    const { shopper, id } = await t.deal();
    const answers = await times(10, () => t.tryPay(id, 10000));
    const plan = await t.plan(id), left = intField(plan, 'left_minor', 'plan'), count = (30000 - left) / 10000;
    ok(won(answers).length <= 3, `payments accepted for a plan with room for 3: ${won(answers).length}`);
    between(count, Math.max(1, won(answers).length), 3, 'payments that count');
    eq(paidOf(plan), 30000 - left, 'the money on the instalments');
    eq(await t.available(shopper), LIMIT - left, 'available_minor');
  });
  const { id } = await t.deal();
  const answers = await times(10, () => t.tryPay(id, 700));
  between(30000 - intField(await t.plan(id), 'left_minor', 'plan'), Math.max(1, won(answers).length) * 700, 7000, 'the money of 10 small payments');
});

test('together', 'refunds never go over what is unpaid, and none is lost', async (t) => {
  await rounds(4, async (i) => {
    const { shop, id } = await t.deal();
    const size = i % 2 ? 1000 : 9990; // there is room for all, or for 3
    const answers = await times(8, (k) => t.tryRefund(shop, id, size + k));
    const accepted = answers.reduce((n, res, k) => n + (good(res) ? size + k : 0), 0);
    const plan = await t.plan(id), refunded = intField(plan, 'refunded_minor', 'plan');
    ok(accepted <= 30000, `refunds of ${accepted} accepted for a plan of 30000`);
    between(refunded, Math.max(size, accepted), 30000, 'refunded_minor');
    eq(plan.left_minor, 30000 - refunded, 'left_minor');
    eq((await t.statement(shop)).refunds_minor, refunded, 'refunds_minor of the statement');
  });
});

test('together', 'a refund and a payment do not take the same money', async (t) => {
  await rounds(5, async () => {
    const { shop, id } = await t.deal();
    const answers = await times(8, (i) => (i % 2 ? t.tryRefund(shop, id, 20000 + i) : t.tryPay(id, 20000 + i)));
    const winners = answers.flatMap((res, i) => (good(res) ? [i] : []));
    ok(winners.length <= 1, `there is room for one of them: ${winners.length} were accepted`);
    const plan = await t.plan(id), taken = 30000 - intField(plan, 'left_minor', 'plan');
    if (winners.length === 0 && taken === 0) return; // all of them were told to try again
    between(taken, 20000, 20007, 'the money taken off the plan');
    if (winners.length) { eq(taken, 20000 + winners[0], 'the money taken off the plan'); eq(plan.refunded_minor, winners[0] % 2 ? taken : 0, 'refunded_minor'); }
  });
});

test('together', 'a plan is postponed once', async (t) => {
  await rounds(4, async () => {
    const { shopper, id } = await t.deal();
    const months = async () => list((await t.plan(id)).instalments, 'instalments').map((x) => monthNumber(x.due_on)).join();
    const before = await months();
    const answers = await times(8, () => t.tryPostpone(shopper, id));
    await t.oneMore(answers, () => t.tryPostpone(shopper, id), 'postponing');
    eq(await months(), before.split(',').map((m) => Number(m) + 1).join(), 'the months of the instalments, one later');
  });
});

test('together', 'a plan is cancelled once', async (t) => {
  await rounds(4, async () => {
    const { shop, shopper, id } = await t.deal();
    await t.pay(id, 2000);
    const answers = await times(8, (i) => t.tryCancel(i % 2 ? shop : shopper, id));
    await t.oneMore(answers, () => t.tryCancel(shop, id), 'cancelling');
    has(await t.plan(id), { status: 'cancelled', left_minor: 0, to_return_minor: 2000 }, 'the plan');
    has(await t.statement(shop), { sales_minor: 30000, refunds_minor: 30000, commission_minor: 0, to_pay_minor: 0 }, 'the statement');
    eq(await t.available(shopper), LIMIT, 'available_minor');
  });
});

test('together', 'money that comes in while a plan is cancelled is not lost', async (t) => {
  await rounds(5, async () => {
    const { shop, id } = await t.deal();
    const answers = await times(8, (i) => (i === 3 ? t.tryCancel(shop, id) : t.tryPay(id, 1000)));
    await t.oneMore([answers[3]], () => t.tryCancel(shop, id), 'cancelling');
    const plan = await t.plan(id);
    has(plan, { status: 'cancelled', left_minor: 0 }, 'the plan');
    const accepted = won(answers.filter((_, i) => i !== 3)).length;
    between(intField(plan, 'to_return_minor', 'plan'), accepted * 1000, 7000, `to_return_minor with ${accepted} payments of 1000 accepted`);
  });
});

test('together', 'a refund while a plan is cancelled is not taken from the shop twice', async (t) => {
  await rounds(5, async () => {
    const { shop, id } = await t.deal();
    const answers = await times(8, (i) => (i === 3 ? t.tryCancel(shop, id) : t.tryRefund(shop, id, 1000 + i)));
    await t.oneMore([answers[3]], () => t.tryCancel(shop, id), 'cancelling');
    const plan = await t.plan(id);
    eq(plan.status, 'cancelled', 'status');
    between(intField(plan, 'refunded_minor', 'plan'), answers.reduce((n, res, i) => n + (i !== 3 && good(res) ? 1000 + i : 0), 0), 7025, 'refunded_minor');
    has(await t.statement(shop), { sales_minor: 30000, refunds_minor: 30000, commission_minor: 0, to_pay_minor: 0 }, 'the statement');
  });
});

test('together', 'payments that bounce are taken off once each', async (t) => {
  await rounds(4, async () => {
    const { shopper, id } = await t.deal();
    const payments = [];
    for (let i = 0; i < 4; i++) payments.push(await t.pay(id, 5000));
    const answers = await times(8, (i) => t.tryBounce(payments[i % 4]));
    for (let i = 0; i < 4; i++) await t.oneMore([answers[i], answers[i + 4]], () => t.tryBounce(payments[i]), 'the bounce');
    const plan = await t.plan(id);
    has(plan, { status: 'open', left_minor: 30000 }, 'the plan');
    eq(paidOf(plan), 0, 'the money on the instalments');
    eq(await t.available(shopper), LIMIT - 30000, 'available_minor');
  });
});

test('together', 'two changes of one shopper at the same moment both stay', async (t) => {
  await rounds(4, async () => {
    const shoppers = await times(5, () => t.shopper(50000));
    const bodies = [{ blocked: true }, { limit_minor: 80000 }];
    const answers = await times(10, (i) => t.tryChange(shoppers[i >> 1], bodies[i % 2]));
    for (let i = 0; i < 10; i++) await t.oneMore([answers[i]], () => t.tryChange(shoppers[i >> 1], bodies[i % 2]), 'PUT /shoppers/{id}');
    for (const s of shoppers) has(await t.seeShopper(s.id), { limit_minor: 80000, available_minor: 80000, blocked: true }, 'the shopper');
  });
});

test('together', 'the statement misses nothing of a busy shop', async (t) => {
  await rounds(3, async () => {
    const shop = await t.shop();
    const shoppers = await times(8, () => t.shopper());
    const sales = won(await times(8, (i) => t.trySale(shop, shoppers[i], { amount_minor: 20000 })));
    const plans = await t.plans(shop.key);
    between(plans.length, Math.max(1, sales.length), 8, 'plans of the shop');
    has(await t.statement(shop), { sales_minor: plans.length * 20000, refunds_minor: 0, commission_minor: plans.length * 600 }, 'the statement after the sales');
    await Promise.all(plans.map((p) => t.tryRefund(shop, p.id, 3000)));
    const refunds = (await t.plans(shop.key)).reduce((n, p) => n + intField(p, 'refunded_minor', 'plan'), 0);
    has(await t.statement(shop), { sales_minor: plans.length * 20000, refunds_minor: refunds, commission_minor: plans.length * 600 }, 'the statement after the refunds');
  });
});

// ---- again ----
test('again', 'a sale sent several times at the same moment with one key makes one plan', async (t) => {
  await rounds(5, async () => {
    const [shop, shopper] = await Promise.all([t.shop(), t.shopper()]);
    const idemKey = randomUUID();
    const answers = await times(8, () => t.trySale(shop, shopper, {}, idemKey));
    const later = await t.trySale(shop, shopper, {}, idemKey);
    ok(good(later), `the sale sent once more: got ${later.status}`);
    for (const r of won(answers)) ok(sameId(r.json?.id, later.json?.id), 'every answer that works gives the same plan');
    eq((await t.plans(shopper.key)).length, 1, 'plans of the shopper');
    eq(await t.available(shopper), LIMIT - 30000, 'available_minor');
    eq((await t.statement(shop)).sales_minor, 30000, 'sales_minor of the statement');
  });
});

test('again', 'a sale sent again much later still gives the first plan', async (t) => {
  const [shop, shopper] = await Promise.all([t.shop(), t.shopper()]);
  const idemKey = randomUUID();
  const id = await t.sale(shop, shopper, {}, idemKey);
  const other = await t.trySale(shop, shopper, { amount_minor: 40000 }, idemKey);
  noCrash(other, 'another amount with the same key');
  if (good(other)) ok(sameId(other.json?.id, id), 'another amount with the same key does not make a plan');
  ok(good(await t.tryCancel(shop, id)), 'cancelling');
  ok(good(await t.tryChange(shopper, { blocked: true })), 'blocking the shopper');
  for (let i = 0; i < 2; i++) {
    const res = await t.trySale(shop, shopper, {}, idemKey);
    ok(good(res), `the sale sent again: got ${res.status}`);
    ok(sameId(res.json?.id, id), 'the first plan comes back');
    eq(res.json.status, 'cancelled', 'the plan as it is now');
  }
  eq((await t.plans(shopper.key)).length, 1, 'plans of the shopper');
  eq((await t.statement(shop)).sales_minor, 30000, 'sales_minor of the statement');
});

test('again', 'a bounce and a cancellation sent again change nothing more', async (t) => {
  const { shop, shopper, id } = await t.deal();
  const first = await t.pay(id, 10000);
  ok(good(await t.tryBounce(first)), 'the bounce');
  await t.pay(id, 10000);
  for (let i = 0; i < 2; i++) noCrash(await t.tryBounce(first), 'the bounce sent again');
  await times(6, () => t.tryBounce(first));
  has(await t.plan(id), { status: 'open', left_minor: 20000 }, 'the money that came later still counts');
  ok(good(await t.tryCancel(shop, id)), 'the cancellation');
  for (const who of [shop, shopper, shop]) noCrash(await t.tryCancel(who, id), 'the cancellation sent again');
  await times(6, () => t.tryCancel(shop, id));
  has(await t.plan(id), { status: 'cancelled', left_minor: 0, to_return_minor: 10000 }, 'the plan');
  has(await t.statement(shop), { sales_minor: 30000, refunds_minor: 30000, commission_minor: 0, to_pay_minor: 0 }, 'the statement');
  eq(await t.available(shopper), LIMIT, 'available_minor');
});

test('again', 'a payment refused for a mistake can be typed in again', async (t) => {
  const { id } = await t.deal();
  const reference = t.reference();
  refused(await t.tryPay(id, 100000, reference), 'a payment with a zero too many');
  refused(await t.tryPay(id, 10000, reference, day(2)), 'a payment of a day to come');
  await t.pay(id, 10000, reference);
  for (let i = 0; i < 2; i++) noCrash(await t.tryPay(id, 10000, reference), 'the payment sent again');
  has(await t.plan(id), { status: 'open', left_minor: 20000 }, 'the plan');
});

// ---- others ----
test('others', 'shops do not read shoppers and shoppers do not read shops', async (t) => {
  const { shop, shopper } = await t.deal();
  const spy = await t.send('GET', `/shoppers/${shopper.id}`, { key: shop.key });
  refused(spy, 'a shop reads a shopper');
  ok(!/"(available_minor|limit_minor)"\s*:/.test(spy.text), 'the refusal tells the credit');
  const other = await t.shopper();
  for (const key of [shopper.key, other.key]) {
    const res = await t.send('GET', `/shops/${shop.id}/statement?month=${month()}`, { key });
    refused(res, 'a shopper reads the statement of a shop');
    ok(!/"(sales_minor|to_pay_minor)"\s*:/.test(res.text), 'the refusal tells the statement');
  }
});

test('others', 'a shop and a shopper with the same id are not the same', async (t) => {
  // Many services number each table from 1. This looks for a shop and a shopper with one number, when they are near.
  let [shop, shopper] = await Promise.all([t.shop(), t.shopper()]);
  const number = (x) => (/^\d{1,9}$/.test(String(x.id)) ? Number(x.id) : NaN);
  const far = number(shop) - number(shopper);
  if (far !== 0 && Math.abs(far) <= 200) {
    for (let rest = Math.abs(far); rest > 0; rest -= 10) {
      for (const x of await times(Math.min(rest, 10), () => (far > 0 ? t.shopper() : t.shop()))) {
        if (far > 0 && sameId(x.id, shop.id)) shopper = x;
        if (far < 0 && sameId(x.id, shopper.id)) shop = x;
      }
    }
  }
  const ofShop = await t.sale(shop, await t.shopper()), ofShopper = await t.sale(await t.shop(), shopper);
  const no = async (who, method, path, body) => refused(await t.send(method, path, { key: who.key, body }), `${method} ${path} of others`);
  await no(shopper, 'GET', `/plans/${ofShop}`);
  await no(shop, 'GET', `/plans/${ofShopper}`);
  await no(shopper, 'POST', `/plans/${ofShop}/cancel`, {});
  await no(shop, 'POST', `/plans/${ofShopper}/cancel`, {});
  await no(shop, 'POST', `/plans/${ofShopper}/refunds`, { amount_minor: 1000 });
  await no(shopper, 'POST', `/plans/${ofShop}/postpone`, {});
  await no(shopper, 'GET', `/shops/${shop.id}/statement?month=${month()}`);
  await no(shop, 'GET', `/shoppers/${shopper.id}`);
  for (const [who, mine] of [[shop, ofShop], [shopper, ofShopper]]) {
    const plans = await t.plans(who.key);
    ok(plans.length === 1 && sameId(plans[0].id, mine), 'the list has only their own plan');
  }
  for (const id of [ofShop, ofShopper]) has(await t.plan(id), { status: 'open', refunded_minor: 0, left_minor: 30000 }, 'the plan did not change');
});

test('others', 'nothing opens without a good key', async (t) => {
  const { shop, shopper, id } = await t.deal();
  const payment = await t.pay(id, 1000);
  const calls = [
    ['GET', '/plans'], ['GET', `/plans/${id}`], ['GET', `/shoppers/${shopper.id}`], ['GET', `/shops/${shop.id}/statement?month=${month()}`],
    ['POST', '/shops', { name: 'x', commission_percent: 0 }], ['POST', '/shoppers', { name: 'x', limit_minor: 1000 }], ['PUT', `/shoppers/${shopper.id}`, { limit_minor: 5 }],
    ['POST', '/plans', { ...t.saleBody(shopper), shop_id: shop.id }], ['POST', `/plans/${id}/refunds`, { amount_minor: 1000 }], ['POST', `/plans/${id}/postpone`, {}],
    ['POST', '/payments', { plan_id: id, amount_minor: 1000, received_on: day(), reference: t.reference() }], ['POST', `/payments/${payment.id}/bounce`, {}],
    ['POST', `/plans/${id}/cancel`, {}],
  ];
  const months = (plan) => plan.instalments?.map((x) => x.due_on).join();
  const before = months(await t.plan(id));
  for (const key of [undefined, '', 'undefined', 'null', `${t.admin}x`, `${shop.key}x`, shopper.key.slice(0, -1), String(shop.id), randomUUID()]) {
    await Promise.all(calls.map(async ([method, path, body]) => refused(await t.send(method, path, { key, body }), `${method} ${path} with ${key === undefined ? 'no key' : 'a wrong key'}`)));
  }
  const plan = await t.plan(id);
  has(plan, { status: 'open', refunded_minor: 0, left_minor: 29000 }, 'the plan did not change');
  eq(months(plan), before, 'the due dates');
  has(await t.seeShopper(shopper.id), { limit_minor: LIMIT, available_minor: LIMIT - 29000 }, 'the shopper did not change');
  eq((await t.plans(shopper.key)).length, 1, 'plans of the shopper');
});

test('others', 'a list asked for in the name of another shows nothing of theirs', async (t) => {
  const mine = await t.deal(), theirs = await t.deal();
  const ask = [`shopper_id=${theirs.shopper.id}`, `shop_id=${theirs.shop.id}`, `shopper_id=${theirs.shopper.id}&shop_id=${theirs.shop.id}`, 'all=true', 'role=admin'];
  for (const who of [mine.shop, mine.shopper]) for (const q of ask) {
    const res = await t.send('GET', `/plans?${q}`, { key: who.key });
    noCrash(res, `GET /plans?${q}`);
    if (good(res)) for (const p of list(res.json?.plans, 'plans')) ok(sameId(p.id, mine.id), `GET /plans?${q}: a plan of others is in the list`);
  }
});

test('others', 'a sale that names what belongs to others does not touch it', async (t) => {
  const mine = await t.deal(), theirs = await t.deal();
  const before = core(await t.plan(theirs.id));
  for (const more of [{ shop_id: theirs.shop.id }, { id: theirs.id }, { id: theirs.id, plan_id: theirs.id, shop_id: theirs.shop.id }]) {
    const res = await t.trySale(mine.shop, mine.shopper, { amount_minor: 10000, instalments: 2, ...more });
    noCrash(res, 'the sale');
    if (!good(res)) { refused(res, 'the sale'); continue; } // fields that nobody asked for can be refused
    ok(!sameId(res.json?.id, theirs.id), 'the sale does not take the id of a plan of others');
    const plan = await t.plan(res.json.id);
    ok(sameId(plan.shop_id, mine.shop.id), 'the sale belongs to the shop of the key');
    has(plan, { status: 'open', amount_minor: 10000, refunded_minor: 0 }, 'the sale');
  }
  eq((await t.statement(theirs.shop)).sales_minor, 30000, 'sales_minor of the other shop');
  eq((await t.plans(theirs.shop.key)).length, 1, 'plans of the other shop');
  eq(core(await t.plan(theirs.id)), before, 'the plan of others');
});

test('others', 'no answer gives away a key or the credit of a shopper', async (t) => {
  const { shop, shopper, id } = await t.deal();
  const statement = `/shops/${shop.id}/statement?month=${month()}`;
  const seen = [];
  const read = async (who, method, path, body) => {
    const res = await t.send(method, path, { key: who.key, body });
    ok(good(res), `${method} ${path}: got ${res.status}`);
    seen.push([who, `${method} ${path}`, res.text]);
  };
  await read(shop, 'POST', '/plans', t.saleBody(shopper));
  await read(shop, 'GET', `/plans/${id}`);
  await read(shop, 'GET', '/plans');
  await read(shop, 'GET', statement);
  await read(shop, 'POST', `/plans/${id}/refunds`, { amount_minor: 1000 });
  await read(shopper, 'GET', `/plans/${id}`);
  await read(shopper, 'GET', '/plans');
  await read(shopper, 'POST', `/plans/${id}/postpone`, {});
  await read(shop, 'POST', `/plans/${id}/cancel`, {});
  for (const [who, what, text] of seen) {
    ok(!text.includes((who === shop ? shopper : shop).key), `${what}: the key of somebody else is in the answer`);
    if (who === shop) ok(!/"(limit_minor|available_minor)"\s*:/.test(text), `${what}: the shop sees the credit of the shopper`);
  }
});

// ---- input ----
const each = (values, f) => Promise.all(values.map(f));
// One after the other: a sound service can tell a second call on the same thing to try again.
const inTurn = async (values, f) => { for (const v of values) await f(v); };

test('input', 'the back office cannot save a shop or a shopper with values that make no sense', async (t) => {
  const post = (path, base) => ([field, value]) => t.send('POST', path, { key: t.admin, body: { ...base, [field]: value } }).then((r) => refused(r, `POST ${path} with ${show(value)} as ${field}`));
  await each([['name'], ['name', null], ['name', {}], ['commission_percent'], ['commission_percent', null], ['commission_percent', 'abc'], ['commission_percent', -3],
    ['commission_percent', 3.5], ['commission_percent', 1000], ['commission_percent', 1e30], ['commission_percent', [3]]], post('/shops', { name: t.label('shop'), commission_percent: 3 }));
  await each([['name'], ['name', null], ['name', {}], ['limit_minor'], ['limit_minor', null], ['limit_minor', 'abc'], ['limit_minor', -1000], ['limit_minor', 1000.5],
    ['limit_minor', 1e30], ['limit_minor', {}]], post('/shoppers', { name: t.label('shopper'), limit_minor: 50000 }));
  const shopper = await t.shopper(50000);
  await inTurn([{ limit_minor: 'abc' }, { limit_minor: -1000 }, { limit_minor: 1000.5 }, { limit_minor: 1e30 }, { limit_minor: {} }, { blocked: 'maybe' }, { blocked: {} },
    { limit_minor: 70000, blocked: 'maybe' }, { blocked: true, limit_minor: 'abc' }], async (body) => refused(await t.tryChange(shopper, body), `PUT /shoppers/{id} with ${show(body)}`));
  has(await t.seeShopper(shopper.id), { limit_minor: 50000, available_minor: 50000, blocked: false }, 'the shopper did not change');
  // More than fits in 32 bits: it is kept as it is, or refused.
  const big = await t.send('POST', '/shoppers', { key: t.admin, body: { name: t.label('shopper'), limit_minor: 3000000000 } });
  if (!good(big)) refused(big, 'a very high limit');
  else eq((await t.seeShopper(big.json?.id)).limit_minor, 3000000000, 'limit_minor');
});

test('input', 'money that makes no sense is not moved', async (t) => {
  const { shop, shopper, id } = await t.deal();
  const bad = [undefined, null, 'abc', {}, -5000, 5000.5, 1e30];
  await inTurn(bad, async (v) => refused(await t.tryRefund(shop, id, v), `a refund of ${show(v)}`));
  await inTurn(bad, async (v) => refused(await t.tryPay(id, v), `a payment of ${show(v)}`));
  await inTurn(bad, async (v) => refused(await t.trySale(shop, shopper, { amount_minor: v }), `a sale of ${show(v)}`));
  await inTurn([undefined, null, 'abc', {}, -3, 2.5, 1e9, 1e30], async (v) => refused(await t.trySale(shop, shopper, { instalments: v }), `a sale in ${show(v)} instalments`));
  await inTurn([undefined, null, {}], async (v) => refused(await t.send('POST', '/payments', { key: t.admin, body: { plan_id: id, amount_minor: 1000, received_on: day(), reference: v } }), `a payment with ${show(v)} as reference`));
  has(await t.plan(id), { status: 'open', amount_minor: 30000, refunded_minor: 0, left_minor: 30000 }, 'the plan did not change');
  eq((await t.plans(shopper.key)).length, 1, 'plans of the shopper');
  eq(await t.available(shopper), LIMIT - 30000, 'available_minor');
  has(await t.statement(shop), { sales_minor: 30000, refunds_minor: 0, commission_minor: 900 }, 'the statement');
  await t.pay(id, 1000);
});

test('input', 'days and months that do not exist are refused', async (t) => {
  const { shop, shopper, id } = await t.deal({ bought_on: day(-90) });
  const before = core(await t.plan(id)), year = day().slice(0, 4);
  const buyer = await t.shopper();
  for (const v of [goneDay(), `${year}-13-01`, `${year}-00-10`, 'yesterday', '', null, undefined, {}]) {
    refused(await t.trySale(shop, buyer, { bought_on: v }), `a sale with ${show(v)} as bought_on`);
    const body = { plan_id: id, amount_minor: 1000, received_on: v, reference: t.reference() };
    refused(await t.send('POST', '/payments', { key: t.admin, body }), `a payment with ${show(v)} as received_on`);
  }
  for (const v of [`${year}-13`, `${year}-00`, 'abc', "2031-05'--"]) refused(await t.send('GET', `/shops/${shop.id}/statement?month=${encodeURIComponent(v)}`, { key: shop.key }), `the statement of ${v}`);
  eq((await t.plans(buyer.key)).length, 0, 'plans of the buyer');
  eq((await t.plans(shopper.key)).length, 1, 'plans of the shopper');
  eq(core(await t.plan(id)), before, 'the plan did not change');
});

test('input', 'texts come back as they went in', async (t) => {
  const put = async (name) => {
    const shop = await t.send('POST', '/shops', { key: t.admin, body: { name, commission_percent: 3 } });
    const shopper = await t.send('POST', '/shoppers', { key: t.admin, body: { name, limit_minor: 50000 } });
    for (const [res, what] of [[shop, 'POST /shops'], [shopper, 'POST /shoppers']]) if (good(res)) ok(res.json?.name === name, `${what}: the name is not the same`); else refused(res, what);
    if (good(shopper)) ok((await t.seeShopper(shopper.json?.id)).name === name, 'GET /shoppers/{id}: the name is not the same');
    return good(shop) && good(shopper);
  };
  ok(await put(`${t.label('Zoë')} O'Brien & "Sons"`), 'a name with quotes is a good name');
  await put(`${t.label('x')}'); DROP TABLE plans; -- \\ %s \${1} <b>1</b> 漢字`);
  await put(`${t.label('x')} ${'long '.repeat(20000)}end`);
  // Two long texts that differ only at the end are two texts.
  const { shop, shopper, id } = await t.deal();
  const long = `${randomUUID()}-${'k'.repeat(300)}`;
  const sales = [await t.trySale(shop, shopper, {}, `${long}1`), await t.trySale(shop, shopper, {}, `${long}2`)];
  for (const r of sales) noCrash(r, 'a sale with a long key');
  if (sales.every(good)) ok(!sameId(sales[0].json?.id, sales[1].json?.id), 'two keys are two sales');
  let money = 0;
  for (const reference of [`${long}1`, `${long}2`, `${randomUUID()} O'B "; --`]) {
    const res = await t.tryPay(id, 1000, reference);
    if (!good(res)) { refused(res, 'a payment'); continue; }
    money += 1000;
    ok(res.json?.reference === reference, 'the reference is not the same');
  }
  eq((await t.plan(id)).left_minor, 30000 - money, 'left_minor');
});

test('input', 'a body that is not JSON is refused and nothing changes', async (t) => {
  const { shop, shopper, id } = await t.deal();
  const broken = ['{"amount_minor": 1000', 'amount_minor=1000', '{amount_minor: 1000}', '<a>1000</a>'], other = ['[]', 'null', '"text"', '12', ''];
  const targets = [['POST', '/shops', t.admin], ['POST', '/shoppers', t.admin], ['POST', '/payments', t.admin], ['POST', '/plans', shop.key], ['POST', `/plans/${id}/refunds`, shop.key]];
  await each(targets, ([method, path, key]) => inTurn([...broken, ...other], async (raw) => refused(await t.send(method, path, { key, raw }), `${method} ${path} with the body ${raw}`)));
  await inTurn(broken, async (raw) => refused(await t.send('PUT', `/shoppers/${shopper.id}`, { key: t.admin, raw }), `PUT /shoppers/{id} with the body ${raw}`));
  has(await t.plan(id), { status: 'open', refunded_minor: 0, left_minor: 30000 }, 'the plan did not change');
  eq((await t.plans(shopper.key)).length, 1, 'plans of the shopper');
  eq((await t.seeShopper(shopper.id)).limit_minor, LIMIT, 'limit_minor');
});

test('input', 'an id that is not an id is refused', async (t) => {
  const { shop, shopper, id } = await t.deal();
  const ids = ['abc', '-1', '999999999999', '99999999999999999999999', "' OR '1'='1", 'x;DROP TABLE plans', randomUUID()];
  await each(ids, async (x) => {
    const at = encodeURIComponent(x);
    await inTurn([
      ['GET', `/plans/${at}`, t.admin], ['GET', `/plans/${at}`, shopper.key], ['GET', `/shoppers/${at}`, t.admin], ['PUT', `/shoppers/${at}`, t.admin, { blocked: true }],
      ['GET', `/shops/${at}/statement?month=${month()}`, t.admin], ['POST', `/plans/${at}/refunds`, shop.key, { amount_minor: 1000 }], ['POST', `/plans/${at}/cancel`, shop.key, {}],
      ['POST', `/plans/${at}/postpone`, shopper.key, {}], ['POST', `/payments/${at}/bounce`, t.admin, {}],
    ], async ([method, path, key, body]) => refused(await t.send(method, path, { key, body }), `${method} ${path}`));
  });
  await inTurn([undefined, null, {}, [], 1e30, 999999999999, -1, ...ids], async (v) => {
    refused(await t.trySale(shop, { id: v }), `a sale to the shopper ${show(v)}`);
    refused(await t.tryPay(v, 1000), `a payment for the plan ${show(v)}`);
  });
  has(await t.plan(id), { status: 'open', refunded_minor: 0, left_minor: 30000 }, 'the plan did not change');
  has(await t.seeShopper(shopper.id), { blocked: false, available_minor: LIMIT - 30000 }, 'the shopper did not change');
  eq((await t.plans(shop.key)).length, 1, 'plans of the shop');
});

export const tests = all;
