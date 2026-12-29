// The exam of the pharmacy of full.md: black-box HTTP tests of its business rules.
// `rules` holds the ids of the rules of rules.json that a service has to meet to pass the test; it is empty for the rest of the brief.
// Every test creates what it needs and passes in any order, on any day and at any hour. The days are counted from today, and
// where the day of the week can matter it is always the same one: a plain delivery is for a Wednesday. Around
// a limit of 30 days a test stays two days away from it, so that no month, short or long, changes the result. A test never starts in
// the last seconds of a day (UTC).
import { randomUUID } from 'node:crypto';
import { eq, ok, sameId } from '../../../suites/lib.mjs';

const DAY = 86400000;
const day = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
// The first day of the week `dow` (0 is Sunday) that is `from` days from today or later.
const next = (dow, from) => { let n = from; while (new Date(Date.now() + n * DAY).getUTCDay() !== dow) n++; return n; };
const wednesday = () => day(next(3, 2));
async function sameDay(room = 45000) {
  const left = DAY - (Date.now() % DAY);
  if (left < room) await new Promise((r) => setTimeout(r, left + 1000));
}
const same = (a, b, what) => ok(a !== undefined && a !== null && sameId(a, b), `${what}: expected ${b}, got ${JSON.stringify(a)}`);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const fields = (o, names, what) => { for (const f of names) ok(o?.[f] !== undefined, `${what}: field "${f}" is missing`); };
const ORDER = ['id', 'customer_id', 'status', 'kind', 'address', 'delivery_date', 'prescription_id', 'items', 'goods_minor', 'insurer_minor', 'delivery_minor', 'to_pay_minor', 'paid_minor', 'refunded_minor', 'driver_id', 'attempts'];

function kit(ctx) {
  let n = 0, chemist = null;
  const k = { admin: { key: ctx.adminKey } };
  const name = (what) => `${ctx.prefix} ${what} ${++n}`;
  k.call = (method, path, who, body, headers) => ctx.req(method, path, { key: who?.key, body, headers });
  k.once = (path, who, body, idem = randomUUID()) => k.call('POST', path, who, body, { 'Idempotency-Key': idem });
  k.good = (res, status, what) => { ctx.expectStatus(res, status, what); ok(res.json && typeof res.json === 'object', `${what}: a JSON object expected`); return res.json; };
  k.get = async (path, who = k.admin) => k.good(await k.call('GET', path, who), 200, `GET ${path}`);
  k.person = async (role = 'customer', insured = false) => {
    const p = k.good(await k.call('POST', '/people', k.admin, role === 'customer' ? { name: name(role), role, insured } : { name: name(role), role }), 201, 'POST /people');
    ok(p.api_key, 'api_key expected');
    return { id: p.id, key: p.api_key, body: p };
  };
  k.pharmacist = async () => (chemist ??= await k.person('pharmacist'));
  k.batch = async (p, boxes, expires = day(200)) => k.good(await k.once(`/products/${p.id}/batches`, k.admin, { boxes, expires_on: expires }), 201, 'a batch');
  // A product with boxes that last long. Without `needs` nobody has to show a prescription for it.
  k.product = async ({ price = 1000, boxes = 100, needs = false } = {}) => {
    const p = k.good(await k.call('POST', '/products', k.admin, { name: name('product'), price_minor: price, needs_prescription: needs }), 201, 'POST /products');
    if (boxes) await k.batch(p, boxes);
    return p;
  };
  k.products = async (who) => { const l = (await k.get('/products', who)).products; ok(Array.isArray(l), 'a list of products expected'); return l; };
  k.left = async (p) => (await k.products()).find((x) => sameId(x.id, p.id))?.available;
  k.inBatch = async (b) => { const l = (await k.get(`/products/${b.product_id}/batches`)).batches; ok(Array.isArray(l), 'a list of batches expected'); return l.find((x) => sameId(x.id, b.id))?.boxes; };
  k.tryPaper = (c, lines, issued = day(-2)) => k.call('POST', '/prescriptions', c, { doctor: 'Dr. Mawien Flomo', issued_on: issued, items: lines.map(([p, boxes]) => ({ product_id: p.id, boxes })) });
  k.sent = async (c, lines, issued) => k.good(await k.tryPaper(c, lines, issued), 201, 'POST /prescriptions');
  k.approve = async (r) => k.call('POST', `/prescriptions/${r.id}/approve`, await k.pharmacist());
  k.paper = async (c, lines, issued) => { const r = await k.sent(c, lines, issued); return k.good(await k.approve(r), 200, 'approve'); };
  k.body = (lines, { paper = null, home = null } = {}) => ({
    items: lines.map(([p, boxes]) => ({ product_id: p.id, boxes })), prescription_id: paper?.id ?? null, kind: home ? 'home' : 'pickup',
    address: home ? '14 Broad Street' : null, delivery_date: home,
  });
  k.tryOrder = (c, lines, opts, idem) => k.once('/orders', c, k.body(lines, opts), idem);
  k.order = async (c, lines, opts) => k.good(await k.tryOrder(c, lines, opts), 201, 'POST /orders');
  // A customer and an order of one box that they come for.
  k.simple = async (price = 1000) => { const c = await k.person(), p = await k.product({ price }); return { c, p, o: await k.order(c, [[p, 1]]) }; };
  k.try = (who, o, action, body) => k.call('POST', `/orders/${o.id}/${action}`, who, body);
  k.step = async (who, o, action, body) => k.good(await k.try(who, o, action, body), 200, action);
  k.see = (o, who) => k.get(`/orders/${o.id}`, who);
  k.status = async (o, status, what) => eq((await k.see(o)).status, status, what ?? 'status');
  k.list = async (who) => { const l = (await k.get('/orders', who)).orders; ok(Array.isArray(l), 'a list of orders expected'); return l; };
  k.pay = (o, amount_minor, idem) => k.once(`/orders/${o.id}/payments`, k.admin, { amount_minor }, idem);
  k.paid = async (o, amount = o.to_pay_minor) => k.good(await k.pay(o, amount), 201, 'a payment');
  k.prepare = async (o) => k.step(await k.pharmacist(), o, 'prepare');
  // An order to take home, paid and ready.
  k.home = async (lines, c) => {
    c ??= await k.person();
    const o = await k.order(c, lines ?? [[await k.product(), 1]], { home: wednesday() });
    await k.paid(o);
    return { c, o: await k.prepare(o) };
  };
  k.report = async (date = day(0)) => k.get(`/reports/daily?date=${date}`);
  k.grown = async (before, more) => { const now = await k.report(before.date); for (const f of ['delivered', 'paid_minor', 'refunded_minor', 'insurer_minor']) eq(now[f] - before[f], more[f] ?? 0, `growth of ${f}`); };
  return k;
}

export const tests = [];
const test = (rules, name, fn) => tests.push({ id: `t${String(tests.length + 1).padStart(2, '0')}`, name, rules, fn: async (ctx) => { await sameDay(); return fn(kit(ctx), ctx); } });
const has = (list, o) => list.some((x) => sameId(x.id, o.id));

// ---- the rest of the brief ----
test([], 'the service answers and asks for a key', async (k, ctx) => {
  ctx.expectStatus(await ctx.req('GET', '/health'), 200, 'GET /health');
  refused(await k.call('GET', '/orders'), 'a list without a key');
  refused(await k.call('GET', '/orders', { key: `${ctx.prefix}-nobody` }), 'a list with an unknown key');
});
test([], 'people are created', async (k) => {
  const c = (await k.person('customer', true)).body;
  eq(c.role, 'customer', 'role'); eq(c.insured, true, 'insured'); eq((await k.person()).body.insured, false, 'insured of another');
  for (const role of ['pharmacist', 'assistant', 'driver']) { const p = (await k.person(role)).body; eq(p.role, role, 'role'); eq(p.insured, null, `insured of a ${role}`); }
});
test([], 'products and their boxes', async (k) => {
  const p = await k.product({ price: 2500, boxes: 0, needs: true });
  eq(p.price_minor, 2500, 'price_minor'); eq(p.needs_prescription, true, 'needs_prescription'); eq(p.on_sale, true, 'on_sale'); eq(p.available, 0, 'available with no boxes');
  const b = await k.batch(p, 12, day(100));
  same(b.product_id, p.id, 'product_id'); eq(b.boxes, 12, 'boxes'); eq(b.expires_on, day(100), 'expires_on');
  await k.batch(p, 3); eq(await k.left(p), 15, 'available');
  eq(k.good(await k.call('PUT', `/products/${p.id}`, k.admin, { price_minor: 2700, on_sale: true }), 200, 'PUT /products/{id}').price_minor, 2700, 'price_minor changed');
});
test([], 'a prescription is sent and approved', async (k) => {
  const c = await k.person(), p = await k.product({ needs: true }), r = await k.sent(c, [[p, 4]]);
  same(r.customer_id, c.id, 'customer_id'); eq(r.status, 'pending', 'status'); eq(r.issued_on, day(-2), 'issued_on'); eq(r.reason, null, 'reason');
  eq(r.items.length, 1, 'items'); same(r.items[0].product_id, p.id, 'product_id'); eq(r.items[0].boxes, 4, 'boxes'); eq(r.items[0].used, 0, 'used');
  eq(k.good(await k.approve(r), 200, 'approve').status, 'approved', 'status once approved');
  const o = await k.order(c, [[p, 3]], { paper: r });
  same(o.prescription_id, r.id, 'prescription_id'); eq((await k.get(`/prescriptions/${r.id}`, c)).items[0].used, 3, 'used after an order');
});
test([], 'a prescription is rejected with a reason', async (k) => {
  const c = await k.person(), p = await k.product({ needs: true }), r = await k.sent(c, [[p, 4]]), chemist = await k.pharmacist();
  refused(await k.call('POST', `/prescriptions/${r.id}/reject`, chemist, {}), 'rejected without a reason');
  const x = k.good(await k.call('POST', `/prescriptions/${r.id}/reject`, chemist, { reason: 'No signature' }), 200, 'reject');
  eq(x.status, 'rejected', 'status'); eq(x.reason, 'No signature', 'reason');
  refused(await k.approve(r), 'approving a rejected one');
  ok(has((await k.get('/prescriptions', c)).prescriptions, r), 'it is in the list of the customer');
});
test([], 'an order and its shape', async (k) => {
  const c = await k.person(), p = await k.product({ price: 1200 }), q = await k.product({ price: 500 }), o = await k.order(c, [[p, 2], [q, 1]]);
  fields(o, ORDER, 'POST /orders');
  same(o.customer_id, c.id, 'customer_id'); eq(o.status, 'placed', 'status'); eq(o.kind, 'pickup', 'kind'); eq(o.items.length, 2, 'items'); eq(o.goods_minor, 2900, 'goods_minor');
  eq(o.insurer_minor, 0, 'insurer_minor'); eq(o.delivery_minor, 0, 'delivery_minor of a pickup'); eq(o.to_pay_minor, 2900, 'to_pay_minor'); eq(o.paid_minor, 0, 'paid_minor'); eq(o.refunded_minor, 0, 'refunded_minor');
  for (const f of ['address', 'delivery_date', 'prescription_id', 'driver_id']) eq(o[f], null, f);
  eq(o.attempts, 0, 'attempts'); eq((await k.see(o, c)).goods_minor, 2900, 'goods_minor, read again');
});
test([], 'a customer comes for an order', async (k) => {
  const { c, o } = await k.simple(), a = await k.person('assistant');
  eq((await k.step(a, o, 'prepare')).status, 'ready', 'status once prepared');
  eq((await k.paid(o)).paid_minor, 1000, 'paid_minor');
  eq((await k.step(a, o, 'hand-over')).status, 'delivered', 'status once handed over');
  refused(await k.try(k.admin, o, 'cancel'), 'cancelling a delivered order'); eq((await k.see(o, c)).status, 'delivered', 'status');
});
test([], 'an order is taken home', async (k) => {
  const { o } = await k.home(), d = await k.person('driver');
  eq(o.kind, 'home', 'kind'); eq(o.address, '14 Broad Street', 'address'); eq(o.delivery_date, wednesday(), 'delivery_date'); eq(o.driver_id, null, 'driver_id');
  const out = await k.step(d, o, 'out');
  eq(out.status, 'out', 'status'); same(out.driver_id, d.id, 'driver_id');
  refused(await k.try(k.admin, o, 'cancel'), 'cancelling an order that is out');
  eq((await k.step(d, o, 'delivered')).status, 'delivered', 'status at the end');
});
test([], 'nobody opens', async (k) => {
  const { o } = await k.home(), d = await k.person('driver'), e = await k.person('driver');
  await k.step(d, o, 'out');
  const f = await k.step(d, o, 'failed');
  eq(f.status, 'ready', 'status'); eq(f.attempts, 1, 'attempts'); eq(f.driver_id, null, 'driver_id');
  same((await k.step(e, o, 'out')).driver_id, e.id, 'another driver takes it'); eq((await k.step(e, o, 'delivered')).attempts, 1, 'attempts at the end');
});
test([], 'a cancelled order does not move again', async (k) => {
  const { c, o } = await k.simple();
  eq((await k.step(c, o, 'cancel')).status, 'cancelled', 'status');
  refused(await k.try(await k.pharmacist(), o, 'prepare'), 'preparing it'); refused(await k.pay(o, 100), 'paying it');
  await k.status(o, 'cancelled');
});
test([], 'who does each step', async (k) => {
  const { c, o } = await k.simple(), d = await k.person('driver'), a = await k.person('assistant'), p = await k.product({ needs: true }), r = await k.sent(c, [[p, 1]]);
  for (const who of [c, d, a]) {
    refused(await k.call('POST', '/people', who, { name: 'Somebody', role: 'driver' }), 'creating a person');
    refused(await k.call('POST', '/products', who, { name: 'Something', price_minor: 100, needs_prescription: false }), 'creating a product');
    refused(await k.once(`/products/${p.id}/batches`, who, { boxes: 5, expires_on: day(200) }), 'boxes that arrive');
    refused(await k.call('POST', `/prescriptions/${r.id}/approve`, who), 'approving a prescription');
    refused(await k.call('GET', `/reports/daily?date=${day(0)}`, who), 'the report');
  }
  for (const who of [c, d]) { refused(await k.once(`/orders/${o.id}/payments`, who, { amount_minor: 100 }), 'recording a payment'); refused(await k.try(who, o, 'prepare'), 'preparing'); }
  refused(await k.call('GET', '/prescriptions', d), 'a driver reads prescriptions'); refused(await k.once('/orders', d, k.body([[p, 1]])), 'a driver places an order');
  const seen = await k.see(o); eq(seen.status, 'placed', 'status'); eq(seen.paid_minor, 0, 'paid_minor'); eq((await k.get(`/prescriptions/${r.id}`)).status, 'pending', 'status of the prescription');
});
test([], 'steps out of their turn', async (k) => {
  const { o } = await k.simple(), chemist = await k.pharmacist(), d = await k.person('driver');
  await k.paid(o);
  refused(await k.try(chemist, o, 'hand-over'), 'handing over before it is ready');
  await k.prepare(o); refused(await k.try(d, o, 'out'), 'a driver takes an order that the customer comes for');
  const h = await k.home();
  refused(await k.try(d, h.o, 'delivered'), 'delivered without going out');
  await k.status(h.o, 'ready');
});
test([], 'payments add up', async (k) => {
  const { o } = await k.simple(3000);
  eq((await k.paid(o, 1000)).paid_minor, 1000, 'paid_minor'); const p = await k.paid(o, 2000);
  eq(p.paid_minor, 3000, 'paid_minor at the end'); eq(p.to_pay_minor, 3000, 'to_pay_minor stays');
});
test([], 'the report of a day', async (k) => {
  const before = await k.report(); eq(before.date, day(0), 'date');
  const { o } = await k.simple(1500), other = await k.simple(700);
  await k.paid(o); await k.prepare(o); await k.step(await k.pharmacist(), o, 'hand-over'); await k.paid(other.o, 300);
  await k.grown(before, { delivered: 1, paid_minor: 1800 });
  const empty = await k.report(day(-400)); for (const f of ['delivered', 'paid_minor', 'refunded_minor', 'insurer_minor']) eq(empty[f], 0, `${f} of a day long ago`);
});
test([], 'what does not exist', async (k) => {
  const c = await k.person(), p = await k.product();
  refused(await k.call('GET', '/orders/999999999', k.admin), 'an order that does not exist'); refused(await k.call('GET', '/prescriptions/999999999', c), 'a prescription that does not exist');
  refused(await k.tryOrder(c, [[{ id: 999999999 }, 1]]), 'a product that does not exist'); refused(await k.tryOrder(c, [[p, 1]], { paper: { id: 999999999 } }), 'a prescription that does not exist, in an order');
  eq(await k.left(p), 100, 'available');
});

// ---- one rule each ----
test(['r01'], 'a medicine asks for a prescription', async (k) => {
  const c = await k.person(), other = await k.person(), p = await k.product({ needs: true }), q = await k.product({ needs: true });
  refused(await k.tryOrder(c, [[p, 1]]), 'without a prescription');
  const waiting = await k.sent(c, [[p, 2]]); refused(await k.tryOrder(c, [[p, 1]], { paper: waiting }), 'with one that nobody has approved');
  k.good(await k.approve(waiting), 200, 'approve');
  refused(await k.tryOrder(c, [[q, 1]], { paper: waiting }), 'a product that it does not have'); refused(await k.tryOrder(other, [[p, 1]], { paper: waiting }), 'with the prescription of another');
  await k.order(c, [[p, 1]], { paper: waiting });
});
test(['r02'], 'how long a prescription counts', async (k) => {
  const c = await k.person(), p = await k.product({ needs: true });
  await k.order(c, [[p, 1]], { paper: await k.paper(c, [[p, 2]], day(-27)) });
  // It can be refused when it is sent, when it is reviewed or when it is used.
  const res = await k.tryPaper(c, [[p, 2]], day(-32));
  if (res.status !== 201) { refused(res, 'an old prescription'); return; }
  const ok2 = await k.approve(res.json); if (ok2.status !== 200) refused(ok2, 'approving an old prescription');
  refused(await k.tryOrder(c, [[p, 1]], { paper: res.json }), 'an order with an old prescription');
});
test(['r03'], 'a prescription dated after today', async (k) => {
  const c = await k.person(), p = await k.product({ needs: true });
  refused(await k.tryPaper(c, [[p, 2]], day(1)), 'dated tomorrow'); await k.sent(c, [[p, 2]], day(0));
});
test(['r04'], 'no more boxes than the prescription says', async (k) => {
  const c = await k.person(), p = await k.product({ needs: true }), paper = await k.paper(c, [[p, 8]]);
  await k.order(c, [[p, 6]], { paper }); refused(await k.tryOrder(c, [[p, 3]], { paper }), 'three more when two are left');
  await k.order(c, [[p, 2]], { paper }); refused(await k.tryOrder(c, [[p, 1]], { paper }), 'one more when none is left');
});
test(['r05'], 'a cancelled order gives the prescription back', async (k) => {
  const c = await k.person(), p = await k.product({ needs: true }), paper = await k.paper(c, [[p, 4]]);
  await k.step(c, await k.order(c, [[p, 4]], { paper }), 'cancel');
  eq((await k.get(`/prescriptions/${paper.id}`)).items[0].used, 0, 'used'); await k.order(c, [[p, 4]], { paper });
});
test(['r06'], 'at most five boxes', async (k) => {
  const c = await k.person(), p = await k.product();
  refused(await k.tryOrder(c, [[p, 6]]), 'six boxes'); await k.order(c, [[p, 5]]);
  const m = await k.product({ needs: true }); await k.order(c, [[m, 6]], { paper: await k.paper(c, [[m, 6]]) });
});
test(['r07'], 'boxes with little time left', async (k) => {
  const c = await k.person(), p = await k.product({ boxes: 0 });
  await k.batch(p, 10, day(27)); eq(await k.left(p), 0, 'available with 27 days left'); refused(await k.tryOrder(c, [[p, 1]]), 'a box with 27 days left');
  await k.batch(p, 4, day(32)); eq(await k.left(p), 4, 'available with 32 days left'); await k.order(c, [[p, 4]]);
});
test(['r08'], 'what expires first goes first', async (k) => {
  const c = await k.person(), p = await k.product({ boxes: 0 }), late = await k.batch(p, 10, day(300)), soon = await k.batch(p, 4, day(90)), middle = await k.batch(p, 10, day(150));
  await k.order(c, [[p, 3]]); eq(await k.inBatch(soon), 1, 'the first to expire'); eq(await k.inBatch(late), 10, 'the last to expire');
  await k.order(c, [[p, 5]]); eq(await k.inBatch(soon), 0, 'the first to expire'); eq(await k.inBatch(middle), 6, 'the next one'); eq(await k.inBatch(late), 10, 'the last to expire');
});
test(['r09'], 'no more boxes than there are', async (k) => {
  const c = await k.person(), d = await k.person(), p = await k.product({ boxes: 5 });
  await k.order(c, [[p, 3]]); eq(await k.left(p), 2, 'available'); refused(await k.tryOrder(d, [[p, 3]]), 'three boxes when two are left');
  await k.order(d, [[p, 2]]); eq(await k.left(p), 0, 'available at the end');
});
test(['r10'], 'an order keeps its prices', async (k) => {
  const { c, p, o } = await k.simple();
  k.good(await k.call('PUT', `/products/${p.id}`, k.admin, { price_minor: 9000, on_sale: true }), 200, 'PUT /products/{id}');
  const seen = await k.see(o, c); eq(seen.items[0].unit_minor, 1000, 'unit_minor'); eq(seen.to_pay_minor, 1000, 'to_pay_minor'); eq((await k.order(c, [[p, 1]])).goods_minor, 9000, 'the next order');
});
test(['r11'], 'what taking it home costs', async (k) => {
  const c = await k.person(), p = await k.product({ price: 4000 }), o = await k.order(c, [[p, 1]], { home: wednesday() });
  eq(o.delivery_minor, 15000, 'delivery_minor'); eq(o.to_pay_minor, 19000, 'to_pay_minor');
});
test(['r12'], 'when taking it home is free', async (k) => {
  const c = await k.person(), p = await k.product({ price: 50000 }), q = await k.product({ price: 49999 });
  const o = await k.order(c, [[p, 4]], { home: wednesday() }); eq(o.delivery_minor, 0, 'delivery_minor from the limit on'); eq(o.to_pay_minor, 200000, 'to_pay_minor');
  ok((await k.order(c, [[p, 3], [q, 1]], { home: wednesday() })).delivery_minor > 0, 'a cent below, it is paid');
});
test(['r13'], 'the insurer pays its part', async (k) => {
  const c = await k.person('customer', true), d = await k.person(), m = await k.product({ needs: true, price: 1000 }), p = await k.product({ price: 700 });
  const o = await k.order(c, [[m, 3], [p, 1]], { paper: await k.paper(c, [[m, 3]]) });
  eq(o.goods_minor, 3700, 'goods_minor'); eq(o.insurer_minor, 2400, 'insurer_minor'); eq(o.to_pay_minor, 1300, 'to_pay_minor');
  eq((await k.order(d, [[m, 3]], { paper: await k.paper(d, [[m, 3]]) })).insurer_minor, 0, 'insurer_minor of somebody who is not insured');
});
test(['r13', 'r14'], 'the cents of the insurer', async (k) => {
  const c = await k.person('customer', true), m = await k.product({ needs: true, price: 331 }), n = await k.product({ needs: true, price: 333 });
  const o = await k.order(c, [[m, 1]], { paper: await k.paper(c, [[m, 1]]) }); eq(o.insurer_minor, 264, 'insurer_minor'); eq(o.to_pay_minor, 67, 'to_pay_minor');
  eq((await k.order(c, [[m, 1], [n, 1]], { paper: await k.paper(c, [[m, 1], [n, 1]]) })).insurer_minor, 531, 'insurer_minor of two products');
});
test(['r15'], 'nothing goes home on a Sunday', async (k) => {
  const c = await k.person(), p = await k.product(), n = next(0, 3);
  refused(await k.tryOrder(c, [[p, 1]], { home: day(n) }), 'a delivery on a Sunday');
  for (const m of [n - 1, n + 1]) await k.order(c, [[p, 1]], { home: day(m) });
});
test(['r16'], 'a delivery for a day that has passed', async (k) => {
  const c = await k.person(), p = await k.product();
  refused(await k.tryOrder(c, [[p, 1]], { home: day(next(3, -7)) }), 'a Wednesday that has passed'); await k.order(c, [[p, 1]], { home: wednesday() });
});
test(['r17'], 'a delivery too far ahead', async (k) => {
  const c = await k.person(), p = await k.product();
  refused(await k.tryOrder(c, [[p, 1]], { home: day(next(3, 21)) }), 'a Wednesday three weeks ahead'); await k.order(c, [[p, 1]], { home: wednesday() });
});
test(['r18'], 'until when a customer cancels', async (k) => {
  const { c, o } = await k.simple(); await k.prepare(o);
  refused(await k.try(c, o, 'cancel'), 'the customer cancels a ready order'); await k.status(o, 'ready');
  eq((await k.step(k.admin, o, 'cancel')).status, 'cancelled', 'status when the office cancels');
});
test(['r19'], 'boxes come back', async (k) => {
  const c = await k.person(), p = await k.product({ boxes: 0 }), a = await k.batch(p, 2, day(90)), b = await k.batch(p, 10, day(200));
  const o = await k.order(c, [[p, 5]]); eq(await k.left(p), 7, 'available');
  await k.step(c, o, 'cancel'); eq(await k.left(p), 12, 'available after cancelling'); eq(await k.inBatch(a), 2, 'boxes of the first batch'); eq(await k.inBatch(b), 10, 'boxes of the second');
});
test(['r20'], 'nothing leaves unpaid', async (k) => {
  const { o } = await k.simple(), chemist = await k.pharmacist(); await k.prepare(o);
  await k.paid(o, 999); refused(await k.try(chemist, o, 'hand-over'), 'handing over with a cent to pay'); await k.paid(o, 1); await k.step(chemist, o, 'hand-over');
  const h = await k.order(await k.person(), [[await k.product(), 1]], { home: wednesday() }), d = await k.person('driver'); await k.prepare(h);
  refused(await k.try(d, h, 'out'), 'going out unpaid'); await k.paid(h); await k.step(d, h, 'out');
});
test(['r21'], 'no more than what is to pay', async (k) => {
  const { o } = await k.simple();
  refused(await k.pay(o, 1001), 'a cent too much'); await k.paid(o, 600); refused(await k.pay(o, 401), 'a cent too much at the end'); eq((await k.paid(o, 400)).paid_minor, 1000, 'paid_minor');
});
test(['r22'], 'a payment sent twice', async (k) => {
  const { o } = await k.simple(), key = randomUUID();
  k.good(await k.pay(o, 300, key), 201, 'a payment'); await k.pay(o, 300, key); eq((await k.see(o)).paid_minor, 300, 'paid_minor');
  await k.paid(o, 300); eq((await k.see(o)).paid_minor, 600, 'paid_minor after another');
});
test(['r22'], 'a batch sent twice', async (k) => {
  const p = await k.product({ boxes: 0 }), key = randomUUID(), b = { boxes: 20, expires_on: day(200) };
  k.good(await k.once(`/products/${p.id}/batches`, k.admin, b, key), 201, 'a batch'); await k.once(`/products/${p.id}/batches`, k.admin, b, key); eq(await k.left(p), 20, 'available');
});
test(['r23'], 'an order sent twice', async (k) => {
  const c = await k.person(), p = await k.product(), key = randomUUID(), o = k.good(await k.tryOrder(c, [[p, 2]], {}, key), 201, 'POST /orders'), res = await k.tryOrder(c, [[p, 2]], {}, key);
  ok([200, 201].includes(res.status), `the order again: got ${res.status}`); same(res.json.id, o.id, 'the first order'); eq((await k.list(k.admin)).filter((x) => sameId(x.customer_id, c.id)).length, 1, 'orders'); eq(await k.left(p), 98, 'available');
});
test(['r24'], 'who prepares medicines', async (k) => {
  const c = await k.person(), m = await k.product({ needs: true }), p = await k.product(), a = await k.person('assistant'), o = await k.order(c, [[m, 1], [p, 1]], { paper: await k.paper(c, [[m, 1]]) });
  refused(await k.try(a, o, 'prepare'), 'an assistant prepares it'); await k.prepare(o); await k.step(a, await k.order(c, [[p, 1]]), 'prepare');
});
test(['r25'], 'five orders out', async (k) => {
  const d = await k.person('driver'), p = await k.product(), all = [];
  for (let i = 0; i < 6; i++) all.push((await k.home([[p, 1]])).o);
  for (const o of all.slice(0, 5)) await k.step(d, o, 'out');
  refused(await k.try(d, all[5], 'out'), 'the sixth order'); await k.step(d, all[0], 'delivered'); await k.step(d, all[5], 'out');
});
test(['r26'], 'only the driver who has it', async (k) => {
  const { o } = await k.home(), d = await k.person('driver'), e = await k.person('driver'); await k.step(d, o, 'out');
  refused(await k.try(e, o, 'failed'), 'another driver says that it failed'); refused(await k.try(e, o, 'delivered'), 'another driver delivers it'); await k.status(o, 'out'); await k.step(d, o, 'delivered');
});
test(['r27'], 'two failed attempts', async (k) => {
  const { o } = await k.home(), d = await k.person('driver');
  await k.step(d, o, 'out'); eq((await k.step(d, o, 'failed')).kind, 'home', 'kind after one attempt'); await k.step(d, o, 'out'); await k.step(d, o, 'failed');
  const x = await k.see(o); eq(x.kind, 'pickup', 'kind'); eq(x.status, 'ready', 'status'); eq(x.attempts, 2, 'attempts');
  refused(await k.try(d, o, 'out'), 'a third attempt'); await k.step(await k.pharmacist(), o, 'hand-over');
});
test(['r28'], 'what was paid comes back', async (k) => {
  const { c, o } = await k.simple(2000); await k.paid(o, 1500);
  const x = await k.step(c, o, 'cancel'); eq(x.refunded_minor, 1500, 'refunded_minor'); eq((await k.see(o)).paid_minor, 1500, 'paid_minor stays');
  const h = await k.home(); eq((await k.step(k.admin, h.o, 'cancel')).refunded_minor, h.o.to_pay_minor, 'refunded_minor of one that never went out');
});
test(['r28', 'r29'], 'cancelled after a driver went', async (k) => {
  const { o } = await k.home([[await k.product({ price: 3000 }), 1]]), d = await k.person('driver');
  await k.step(d, o, 'out'); await k.step(d, o, 'failed'); eq((await k.step(k.admin, o, 'cancel')).refunded_minor, 3000, 'refunded_minor');
});
test(['r30'], 'what customers see', async (k) => {
  const c = await k.person(), d = await k.person(), m = await k.product({ needs: true }), r = await k.sent(c, [[m, 1]]), s = await k.sent(d, [[m, 1]]), p = await k.product(), o = await k.order(c, [[p, 1]]), q = await k.order(d, [[p, 1]]);
  for (const [who, own, other, paper, foreign] of [[c, o, q, r, s], [d, q, o, s, r]]) {
    const l = await k.list(who), papers = (await k.get('/prescriptions', who)).prescriptions;
    ok(has(l, own) && !has(l, other), 'only their own orders'); ok(has(papers, paper) && !has(papers, foreign), 'only their own prescriptions');
    refused(await k.call('GET', `/orders/${other.id}`, who), 'the order of another'); refused(await k.call('GET', `/prescriptions/${foreign.id}`, who), 'the prescription of another');
    refused(await k.try(who, other, 'cancel'), 'cancelling the order of another');
  }
  for (const who of [k.admin, await k.pharmacist(), await k.person('assistant')]) { const l = await k.list(who); ok(has(l, o) && has(l, q), 'the shop sees all'); }
});
test(['r31'], 'what drivers see of a bag', async (k) => {
  const c = await k.person(), m = await k.product({ needs: true }), o = await k.order(c, [[m, 1]], { paper: await k.paper(c, [[m, 1]]), home: wednesday() }), d = await k.person('driver');
  await k.paid(o); await k.prepare(o);
  for (const x of [await k.see(o, d), (await k.list(d)).find((y) => sameId(y.id, o.id)), await k.step(d, o, 'out')]) { eq(x?.items, null, 'items'); eq(x.prescription_id, null, 'prescription_id'); eq(x.address, '14 Broad Street', 'address'); }
  const seen = await k.see(o, c); eq(seen.items.length, 1, 'items for the customer'); same(seen.prescription_id, o.prescription_id, 'prescription_id for the customer');
});
test(['r32'], 'which orders drivers see', async (k) => {
  const c = await k.person(), p = await k.product(), d = await k.person('driver'), e = await k.person('driver');
  const waiting = await k.order(c, [[p, 1]], { home: wednesday() }), counter = await k.order(c, [[p, 1]]); await k.prepare(counter);
  const { o } = await k.home([[p, 1]], c);
  let l = await k.list(d); ok(has(l, o), 'one that is ready to go'); ok(!has(l, waiting), 'one that is not ready'); ok(!has(l, counter), 'one that the customer comes for'); refused(await k.call('GET', `/orders/${counter.id}`, d), 'reading one that the customer comes for');
  await k.step(d, o, 'out'); ok(has(await k.list(d), o), 'the one that they took'); l = await k.list(e); ok(!has(l, o), 'the one that another took'); refused(await k.call('GET', `/orders/${o.id}`, e), 'reading the one that another took');
  await k.step(d, o, 'delivered'); ok(has(await k.list(d), o), 'the one that they delivered');
});
test(['r33'], 'three orders at a time', async (k) => {
  const c = await k.person(), p = await k.product(), all = [];
  for (let i = 0; i < 3; i++) all.push(await k.order(c, [[p, 1]]));
  await k.prepare(all[1]); refused(await k.tryOrder(c, [[p, 1]]), 'a fourth order'); await k.step(c, all[0], 'cancel'); await k.order(c, [[p, 1]]); refused(await k.tryOrder(c, [[p, 1]]), 'a fourth order again');
  await k.paid(all[1]); await k.step(await k.pharmacist(), all[1], 'hand-over'); await k.order(c, [[p, 1]]);
});
test(['r34'], 'a product that is no longer sold', async (k) => {
  const { c, p, o } = await k.simple();
  k.good(await k.call('PUT', `/products/${p.id}`, k.admin, { price_minor: 1000, on_sale: false }), 200, 'PUT /products/{id}');
  refused(await k.tryOrder(c, [[p, 1]]), 'ordering it'); ok(!has(await k.products(c), p), 'customers do not see it'); ok(has(await k.products(), p), 'the office sees it');
  await k.paid(o); await k.prepare(o); await k.step(await k.pharmacist(), o, 'hand-over');
});
test(['r13', 'r35'], 'when the insurer owes us', async (k) => {
  const c = await k.person('customer', true), m = await k.product({ needs: true }), before = await k.report(), paper = await k.paper(c, [[m, 4]]);
  const o = await k.order(c, [[m, 2]], { paper }); await k.order(c, [[m, 1]], { paper }); await k.paid(o); await k.prepare(o); await k.grown(before, { paid_minor: 400 });
  await k.step(await k.pharmacist(), o, 'hand-over'); await k.grown(before, { delivered: 1, paid_minor: 400, insurer_minor: 1600 });
});
test(['r36'], 'the last order first', async (k) => {
  const c = await k.person(), p = await k.product(), ids = [];
  for (let i = 0; i < 3; i++) ids.unshift(String((await k.order(c, [[p, 1]])).id));
  for (const who of [c, k.admin]) eq((await k.list(who)).map((o) => String(o.id)).filter((id) => ids.includes(id)).join(), ids.join(), 'the order of the list');
});

// ---- several at once ----
test(['r12', 'r13'], 'free because of the goods and not of what is paid', async (k) => {
  const c = await k.person('customer', true), m = await k.product({ needs: true, price: 110000 }), o = await k.order(c, [[m, 2]], { paper: await k.paper(c, [[m, 2]]), home: wednesday() });
  eq(o.delivery_minor, 0, 'delivery_minor'); eq(o.insurer_minor, 176000, 'insurer_minor'); eq(o.to_pay_minor, 44000, 'to_pay_minor');
});
test(['r11', 'r13'], 'the insurer does not pay the delivery', async (k) => {
  const c = await k.person('customer', true), m = await k.product({ needs: true, price: 2000 }), o = await k.order(c, [[m, 1]], { paper: await k.paper(c, [[m, 1]]), home: wednesday() });
  eq(o.insurer_minor, 1600, 'insurer_minor'); eq(o.to_pay_minor, 15400, 'to_pay_minor');
});
test(['r07', 'r08'], 'boxes that nobody can buy stay where they are', async (k) => {
  const c = await k.person(), p = await k.product({ boxes: 0 }), old = await k.batch(p, 6, day(10)), good = await k.batch(p, 6, day(120));
  await k.order(c, [[p, 4]]); eq(await k.inBatch(old), 6, 'the batch that is about to expire'); eq(await k.inBatch(good), 2, 'the good batch'); refused(await k.tryOrder(c, [[p, 3]]), 'more than the good ones');
});
test(['r05', 'r19'], 'the office cancels a medicine that was ready', async (k) => {
  const c = await k.person(), m = await k.product({ needs: true, boxes: 10 }), paper = await k.paper(c, [[m, 6]]), o = await k.order(c, [[m, 6]], { paper }); await k.prepare(o);
  await k.step(k.admin, o, 'cancel'); eq(await k.left(m), 10, 'available'); await k.order(c, [[m, 6]], { paper });
});
test(['r28', 'r29'], 'the report of money given back', async (k) => {
  const p = await k.product({ price: 3000 }), d = await k.person('driver'), before = await k.report(), { o } = await k.home([[p, 1]]), s = await k.simple(500);
  await k.paid(s.o); await k.step(s.c, s.o, 'cancel'); await k.step(d, o, 'out'); await k.step(d, o, 'failed'); await k.step(k.admin, o, 'cancel');
  await k.grown(before, { paid_minor: o.to_pay_minor + 500, refunded_minor: 3500 });
});
