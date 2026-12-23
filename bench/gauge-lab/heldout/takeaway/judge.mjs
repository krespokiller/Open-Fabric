// Takeaway orders, held-out exam: the tests that prove the exam. The reference and the sound variants pass them all, and
// each planted defect fails at least one. It prints counts only, unless --names is given.
//   node gauge-lab/heldout/takeaway/judge.mjs [--port 8320] [--names] [--only flag,flag]
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR, QUARTER = 15 * MIN;
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const dayText = (ms) => iso(ms).slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A day of its own for each use, far away, so that a test never meets the orders of another one.
const seed = Math.floor(Math.random() * 3000);
let used = 0;
const freshDay = () => (Math.floor(Date.now() / DAY) + 300 + ((seed + used++) % 3000)) * DAY;
const freshSlot = () => freshDay() + 18 * HOUR;

// --- calls
async function person(ctx, role = 'customer') {
  const r = await ctx.req('POST', '/people', { key: ctx.adminKey, body: { name: `Person ${ctx.prefix}`, role } });
  ctx.expectStatus(r, 201, 'POST /people');
  ok(typeof r.json?.api_key === 'string' && r.json.api_key, 'POST /people: api_key');
  return { id: r.json.id, key: r.json.api_key };
}
async function dish(ctx, { price = 1000, left = 100, options = [] } = {}) {
  const r = await ctx.req('POST', '/dishes', { key: ctx.adminKey, body: { name: `Dish ${ctx.prefix}`, price_minor: price, portions_left: left, options } });
  ctx.expectStatus(r, 201, 'POST /dishes');
  return r.json;
}
async function code(ctx, more = {}) {
  const body = { code: `C${randomUUID().slice(0, 12).replace('-', '')}`.toUpperCase(), percent: 10, min_minor: 0, max_uses: 100, last_day: dayText(Date.now() + 40 * DAY), ...more };
  const r = await ctx.req('POST', '/codes', { key: ctx.adminKey, body });
  ctx.expectStatus(r, 201, 'POST /codes');
  return r.json.code;
}
const item = (d, quantity = 1, options = []) => ({ dish_id: d.id, quantity, options });
const send = (ctx, who, body, key = randomUUID()) => ctx.req('POST', '/orders', { key: who.key, body: { zone: 'collection', ...body }, headers: { 'Idempotency-Key': key } });
async function order(ctx, who, body, what = 'an order that is allowed') {
  const r = await send(ctx, who, body);
  ctx.expectStatus(r, 201, what);
  eq(r.json?.status, 'pending', `${what}: status`);
  return r.json;
}
const refused = (r, what) => ok(r.status >= 400 && r.status < 500, `${what}: expected a refusal, got HTTP ${r.status}`);
async function get(ctx, o) {
  const r = await ctx.req('GET', `/orders/${encodeURIComponent(o.id)}`, { key: ctx.adminKey });
  ctx.expectStatus(r, 200, 'GET /orders/{id}');
  return r.json;
}
// A service may handle an event after its answer, so a new status can take a moment.
async function becomes(ctx, o, status, what) {
  for (let i = 0; i < 40; i++) { if ((await get(ctx, o)).status === status) return; await sleep(50); }
  fail(`${what}: the order never became ${status}`);
}
const accepted = (r, what) => ok(r.status >= 200 && r.status < 300, `${what}: expected 2xx, got HTTP ${r.status}`);
const event = (o, type, more = {}) => ({ id: `evt_${randomUUID()}`, type: `charge.${type}`, order_id: o.id, amount_minor: o.total_minor, ...more });
async function settle(ctx, o, type = 'succeeded') {
  const e = event(o, type);
  accepted(await ctx.webhook(e), 'a signed event');
  await becomes(ctx, o, type === 'succeeded' ? 'paid' : 'failed', 'a signed event');
  return e;
}
const cancel = (ctx, o, key = ctx.adminKey) => ctx.req('POST', `/orders/${encodeURIComponent(o.id)}/cancel`, { key });
async function cancelled(ctx, o, key) {
  const r = await cancel(ctx, o, key);
  ctx.expectStatus(r, 200, 'a cancellation that is allowed');
  eq(r.json?.status, 'cancelled', 'status after a cancellation');
  return r.json;
}
const move = (ctx, o, cook, status) => ctx.req('POST', `/orders/${encodeURIComponent(o.id)}/move`, { key: cook.key, body: { status } });
async function moved(ctx, o, cook, ...steps) {
  for (const s of steps) { const r = await move(ctx, o, cook, s); ctx.expectStatus(r, 200, `move to ${s}`); eq(r.json?.status, s, 'status after a move'); }
}
async function menu(ctx) {
  const r = await ctx.req('GET', '/dishes', { key: ctx.adminKey });
  ctx.expectStatus(r, 200, 'GET /dishes');
  ok(Array.isArray(r.json?.dishes), 'GET /dishes: dishes');
  return r.json.dishes;
}
async function left(ctx, d) {
  const x = (await menu(ctx)).find((y) => sameId(y.id, d.id));
  ok(x, 'the dish is on the menu');
  return x.portions_left;
}
async function mine(ctx, who) {
  const r = await ctx.req('GET', '/orders', { key: who.key });
  ctx.expectStatus(r, 200, 'GET /orders');
  ok(Array.isArray(r.json?.orders), 'GET /orders: orders');
  return r.json.orders;
}
const FIGURES = ['orders', 'portions', 'discount_minor', 'delivery_minor', 'income_minor'];
async function report(ctx, day) {
  const r = await ctx.req('GET', `/reports/day?date=${dayText(day)}`, { key: ctx.adminKey });
  ctx.expectStatus(r, 200, 'GET /reports/day');
  eq(r.json?.date, dayText(day), 'date of the report');
  for (const f of FIGURES) ok(isInt(r.json[f]), `report: ${f} is a whole number`);
  return r.json;
}
// A slot between `from` and `to` minutes from now that takes the order. Few slots are that near, so each user cancels.
async function near(ctx, who, from, to, body) {
  for (;;) {
    const now = Date.now(), slots = [];
    for (let s = Math.ceil((now + from * MIN) / QUARTER) * QUARTER; s <= now + to * MIN; s += QUARTER) slots.push(s);
    if (!slots.length) { await sleep(3000); continue; }
    let r;
    for (const s of slots) { r = await send(ctx, who, { slot: iso(s), ...body }); if (r.status === 201) return r.json; }
    fail(`an order for a slot ${from} to ${to} minutes from now: got HTTP ${r.status}`);
  }
}
const count = (rs, status) => rs.filter((r) => r.status === status).length;
const people = (ctx, n) => Promise.all(Array.from({ length: n }, () => person(ctx)));

const list = [];
const test = (id, name, fn, more = {}) => list.push({ id, name, fn, ...more });

// --- shapes and menu
test('shape', 'an order and a dish have the fields of the brief', async (ctx) => {
  const d = await dish(ctx, { price: 950, left: 30, options: [{ name: 'Extra cheese', price_minor: 150 }] });
  eq(d.price_minor, 950, 'price_minor'); eq(d.portions_left, 30, 'portions_left'); eq(d.options?.[0]?.price_minor, 150, 'price of the option');
  const c = await person(ctx), slot = freshSlot();
  const o = await order(ctx, c, { slot: iso(slot), items: [item(d, 2, ['Extra cheese']), item(d, 1)], zone: 'north', address: '12 Hill Road' });
  eq(o.slot, iso(slot), 'slot'); eq(o.zone, 'north', 'zone'); eq(o.address, '12 Hill Road', 'address'); eq(o.code, null, 'code');
  eq(o.items?.length, 2, 'items'); eq(o.items[0].quantity, 2, 'quantity'); eq(o.items[0].options?.[0], 'Extra cheese', 'options'); ok(sameId(o.items[0].dish_id, d.id), 'dish_id');
  eq(o.dishes_minor, 3150, 'dishes_minor'); eq(o.discount_minor, 0, 'discount_minor'); eq(o.delivery_minor, 350, 'delivery_minor'); eq(o.total_minor, 3500, 'total_minor'); eq(o.refund_minor, 0, 'refund_minor');
  eq(await left(ctx, d), 27, 'portions_left after the order');
  eq((await order(ctx, c, { slot: iso(freshSlot()), items: [item(d)] })).address, null, 'address of a collection');
});
test('menu', 'a dish with no portions stays on the menu, and a change of one field keeps the other', async (ctx) => {
  const d = await dish(ctx, { price: 700, left: 5 });
  const patch = (body) => ctx.req('PATCH', `/dishes/${d.id}`, { key: ctx.adminKey, body });
  let r = await patch({ portions_left: 0 }); ctx.expectStatus(r, 200, 'PATCH /dishes/{id}');
  eq(r.json.portions_left, 0, 'portions_left'); eq(r.json.price_minor, 700, 'price_minor');
  eq(await left(ctx, d), 0, 'portions_left on the menu');
  refused(await send(ctx, await person(ctx), { slot: iso(freshSlot()), items: [item(d)] }), 'an order for a dish that ran out');
  r = await patch({ price_minor: 800 }); eq(r.json?.price_minor, 800, 'price_minor'); eq(r.json.portions_left, 0, 'portions_left');
});
test('newprice', 'a new price is for new orders only', async (ctx) => {
  const d = await dish(ctx, { price: 900 }), c = await person(ctx);
  const o = await order(ctx, c, { slot: iso(freshSlot()), items: [item(d, 2)] });
  ctx.expectStatus(await ctx.req('PATCH', `/dishes/${d.id}`, { key: ctx.adminKey, body: { price_minor: 1100 } }), 200, 'PATCH');
  const again = await get(ctx, o); eq(again.dishes_minor, 1800, 'dishes_minor of the old order'); eq(again.total_minor, 1800, 'total_minor of the old order');
  eq((await order(ctx, c, { slot: iso(freshSlot()), items: [item(d, 2)] })).total_minor, 2200, 'total_minor of a new order');
});

// --- slots
test('notice', 'an order comes 45 minutes or more before its slot', async (ctx) => {
  const d = await dish(ctx), c = await person(ctx);
  for (let s = Math.floor(Date.now() / QUARTER) * QUARTER - QUARTER; s < Date.now() + 44 * MIN; s += QUARTER) refused(await send(ctx, c, { slot: iso(s), items: [item(d)] }), 'an order for a slot that is too near');
  await cancelled(ctx, await near(ctx, c, 45.3, 59.7, { items: [item(d)] }));
}, { timeoutMs: 120000 });
test('grid', 'a slot starts on the quarter', async (ctx) => {
  const d = await dish(ctx), c = await person(ctx), s = freshSlot();
  for (const x of [5 * MIN, 1 * MIN, 30e3]) refused(await send(ctx, c, { slot: iso(s + x), items: [item(d)] }), 'an order off the quarter');
  await order(ctx, c, { slot: iso(s + 3 * QUARTER), items: [item(d)] });
});
test('places', 'five places in a slot; failed and cancelled orders give theirs back', async (ctx) => {
  const d = await dish(ctx), [a, b, c] = await people(ctx, 3), slot = iso(freshSlot()), items = [item(d)];
  const os = [];
  for (const who of [a, a, a, b, b]) os.push(await order(ctx, who, { slot, items }));
  refused(await send(ctx, c, { slot, items }), 'a sixth order in a slot');
  await cancelled(ctx, os[0], a.key);
  await order(ctx, c, { slot, items }, 'an order in a place that a cancelled one gave back');
  await settle(ctx, os[3], 'failed');
  await order(ctx, c, { slot, items }, 'an order in a place that a failed one gave back');
  refused(await send(ctx, c, { slot, items }), 'a sixth order in a slot');
});
test('big', 'more than 8 portions take two places, 8 take one', async (ctx) => {
  const d = await dish(ctx, { left: 200 }), [a, b] = await people(ctx, 2);
  let slot = iso(freshSlot());
  for (const who of [a, a, a, b, b]) await order(ctx, who, { slot, items: [item(d, 8)] }, 'five orders of 8 portions in a slot');
  slot = iso(freshSlot());
  await order(ctx, a, { slot, items: [item(d, 9)] }); await order(ctx, a, { slot, items: [item(d, 5), item(d, 4)] });
  refused(await send(ctx, b, { slot, items: [item(d, 9)] }), 'a third order of 9 portions in a slot');
  await order(ctx, b, { slot, items: [item(d)] }); refused(await send(ctx, b, { slot, items: [item(d)] }), 'an order in a slot with two big orders and a small one');
});

// --- what an order can have
test('portions', 'from 1 to 20 portions in the whole order', async (ctx) => {
  const d = await dish(ctx, { left: 200 }), c = await person(ctx), slot = iso(freshSlot());
  refused(await send(ctx, c, { slot, items: [item(d, 21)] }), 'an order of 21 portions');
  refused(await send(ctx, c, { slot, items: [item(d, 11), item(d, 10)] }), 'an order of 21 portions in two items');
  for (const items of [[], [item(d, 0)], [item(d, -1)], [item(d, 3), item(d, -1)], [item(d, 1.5)]]) refused(await send(ctx, c, { slot, items }), 'an order with a quantity that is not a whole number from 1');
  await order(ctx, c, { slot, items: [item(d, 10), item(d, 10)] });
  eq(await left(ctx, d), 180, 'portions_left');
});
test('stock', 'an order never takes more than there is, adding up its items', async (ctx) => {
  const d = await dish(ctx, { left: 5, options: [{ name: 'Hot', price_minor: 0 }] }), c = await person(ctx), slot = iso(freshSlot());
  refused(await send(ctx, c, { slot, items: [item(d, 6)] }), 'an order of 6 of 5 portions');
  refused(await send(ctx, c, { slot, items: [item(d, 3), item(d, 3, ['Hot'])] }), 'an order of 3 and 3 of 5 portions');
  eq(await left(ctx, d), 5, 'portions_left after refusals');
  await order(ctx, c, { slot, items: [item(d, 3), item(d, 2, ['Hot'])] }, 'an order of all the portions'); eq(await left(ctx, d), 0, 'portions_left');
});
test('options', 'an option costs its price for each portion, and must be on the dish', async (ctx) => {
  const d = await dish(ctx, { price: 800, options: [{ name: 'Cheese', price_minor: 150 }, { name: 'Egg', price_minor: 90 }] }), c = await person(ctx), slot = iso(freshSlot());
  eq((await order(ctx, c, { slot, items: [item(d, 3, ['Cheese', 'Egg'])] })).dishes_minor, 3120, 'dishes_minor');
  refused(await send(ctx, c, { slot, items: [item(d, 1, ['Gold'])] }), 'an option that the dish does not have');
});
test('back', 'portions come back until the kitchen starts', async (ctx) => {
  const d = await dish(ctx, { left: 20 }), c = await person(ctx), cook = await person(ctx, 'kitchen'), make = () => order(ctx, c, { slot: iso(freshSlot()), items: [item(d, 2), item(d, 1)] });
  let o = await make(); await cancelled(ctx, o, c.key); eq(await left(ctx, d), 20, 'portions_left after cancelling a pending order');
  o = await make(); await settle(ctx, o); await cancelled(ctx, o, c.key); eq(await left(ctx, d), 20, 'portions_left after cancelling a paid order');
  o = await make(); await settle(ctx, o, 'failed'); eq(await left(ctx, d), 20, 'portions_left after a failed payment');
  o = await make(); await settle(ctx, o); await moved(ctx, o, cook, 'cooking'); await cancelled(ctx, o); eq(await left(ctx, d), 17, 'portions_left after cancelling a cooking order');
});

// --- zones and the limit of a day
test('zones', 'fee and minimum of each zone', async (ctx) => {
  const d = await dish(ctx, { price: 100, left: 300 }), e = await dish(ctx, { price: 1, left: 300 });
  for (const [zone, fee, min] of [['centre', 200, 1200], ['north', 350, 2000], ['hills', 500, 3000]]) {
    const c = await person(ctx), half = await dish(ctx, { price: min / 2 }), less = await dish(ctx, { price: min / 2 - 1 }), slot = iso(freshSlot()), address = '1 Main Street';
    refused(await send(ctx, c, { slot, zone, address, items: [item(half), item(less)] }), `an order under the minimum of ${zone}`);
    const o = await order(ctx, c, { slot, zone, address, items: [item(half, 2)] }); eq(o.delivery_minor, fee, `fee of ${zone}`); eq(o.total_minor, min + fee, 'total_minor');
  }
  const o = await order(ctx, await person(ctx), { slot: iso(freshSlot()), items: [item(d), item(e)] }); eq(o.total_minor, 101, 'total of a small collection');
  refused(await send(ctx, await person(ctx), { slot: iso(freshSlot()), zone: 'moon', address: 'x', items: [item(d, 20)] }), 'a zone that does not exist');
});
test('minimum', 'the minimum looks at the price before the discount', async (ctx) => {
  const d = await dish(ctx, { price: 1000 }), c = await person(ctx), k = await code(ctx, { percent: 20 });
  const o = await order(ctx, c, { slot: iso(freshSlot()), zone: 'north', address: 'x', items: [item(d, 2)], code: k }); eq(o.discount_minor, 400, 'discount_minor'); eq(o.total_minor, 1950, 'total_minor');
});
test('free', 'delivery is free from 50 euros after the discount, never in the hills', async (ctx) => {
  const d = await dish(ctx, { price: 2500 }), c = await person(ctx), k = await code(ctx), address = 'x', at = () => iso(freshSlot());
  for (const [zone, fee] of [['centre', 0], ['north', 0], ['hills', 500]]) eq((await order(ctx, c, { slot: at(), zone, address, items: [item(d, 2)] })).delivery_minor, fee, `delivery_minor in ${zone} for 50 euros`);
  const o = await order(ctx, c, { slot: at(), zone: 'centre', address, items: [item(d, 2)], code: k }); eq(o.delivery_minor, 200, 'delivery_minor for 45 euros after the discount'); eq(o.total_minor, 4700, 'total_minor');
});
test('address', 'a delivery needs an address', async (ctx) => {
  const d = await dish(ctx, { price: 3000 }), c = await person(ctx), slot = iso(freshSlot());
  refused(await send(ctx, c, { slot, zone: 'centre', items: [item(d)] }), 'a delivery without an address');
  refused(await send(ctx, c, { slot, zone: 'centre', address: null, items: [item(d)] }), 'a delivery with a null address');
});
test('three', 'three orders for the slots of one day', async (ctx) => {
  const d = await dish(ctx), c = await person(ctx), day = freshDay(), items = [item(d)], at = (h) => iso(day + h * HOUR);
  const os = []; for (const h of [0, 12, 23.75]) os.push(await order(ctx, c, { slot: at(h), items }));
  refused(await send(ctx, c, { slot: at(20), items }), 'a fourth order for one day');
  await order(ctx, c, { slot: iso(freshSlot()), items }, 'an order for another day');
  await cancelled(ctx, os[0], c.key); await order(ctx, c, { slot: at(20), items }, 'an order in place of a cancelled one');
  await settle(ctx, os[1], 'failed'); await order(ctx, c, { slot: at(21), items }, 'an order in place of a failed one');
});

// --- codes
test('discount', 'the discount is rounded down and leaves the delivery out', async (ctx) => {
  const at = () => iso(freshSlot());
  let c = await person(ctx), d = await dish(ctx, { price: 1999 });
  let o = await order(ctx, c, { slot: at(), zone: 'centre', address: 'x', items: [item(d)], code: await code(ctx) }); eq(o.discount_minor, 199, '10% of 1999'); eq(o.total_minor, 2000, 'total_minor');
  c = await person(ctx);
  for (const [price, percent, want] of [[100, 29, 29], [1300, 7, 91], [2300, 14, 322], [350, 50, 175]]) {
    d = await dish(ctx, { price }); o = await order(ctx, c, { slot: at(), items: [item(d)], code: await code(ctx, { percent }) }); eq(o.discount_minor, want, `${percent}% of ${price}`);
  }
});
test('lastday', 'the last day is about the day of ordering', async (ctx) => {
  const toMidnight = DAY - (Date.now() % DAY); if (toMidnight < 20e3) await sleep(toMidnight + 500);
  const d = await dish(ctx), c = await person(ctx), today = Date.now(), at = () => iso(freshSlot());
  await order(ctx, c, { slot: at(), items: [item(d)], code: await code(ctx, { last_day: dayText(today) }) }, 'an order on the last day of its code');
  refused(await send(ctx, c, { slot: at(), items: [item(d)], code: await code(ctx, { last_day: dayText(today - DAY) }) }), 'an order after the last day of its code');
});
test('codes', 'capitals, minimum and codes that do not work', async (ctx) => {
  const d = await dish(ctx, { price: 1000 }), c = await person(ctx), at = () => iso(freshSlot());
  const k = await code(ctx, { code: `mix${randomUUID().slice(0, 8)}`, min_minor: 2000 }); eq(k, k.toUpperCase(), 'the code in capitals');
  refused(await send(ctx, c, { slot: at(), items: [item(d)], code: k }), 'an order under the minimum of its code');
  const o = await order(ctx, c, { slot: at(), items: [item(d, 2)], code: k.toLowerCase() }); eq(o.code, k, 'code of the order'); eq(o.discount_minor, 200, 'discount_minor');
  refused(await send(ctx, c, { slot: at(), items: [item(d, 2)], code: 'NOSUCHCODE' }), 'an order with a code that does not exist');
});
test('uses', 'once for each customer, max_uses for all, and uses that come back', async (ctx) => {
  const d = await dish(ctx), [a, b, c] = await people(ctx, 3), k = await code(ctx, { max_uses: 2 }), use = () => ({ slot: iso(freshSlot()), items: [item(d)], code: k });
  const o = await order(ctx, a, use()); refused(await send(ctx, a, use()), 'a second use by one customer');
  const p = await order(ctx, b, use()); refused(await send(ctx, c, use()), 'a third use of a code for two');
  await cancelled(ctx, o, a.key); await order(ctx, a, use(), 'a use that a cancelled order gave back');
  await settle(ctx, p, 'failed'); await order(ctx, c, use(), 'a use that a failed order gave back');
});

// --- cancelling and the kitchen
test('refund', 'whole from two hours before, half after that, whole for the back office', async (ctx) => {
  const d = await dish(ctx, { price: 1001 }), c = await person(ctx), items = [item(d)];
  let o = await near(ctx, c, 121, 300, { items }); await settle(ctx, o); eq((await cancelled(ctx, o, c.key)).refund_minor, 1001, 'refund two hours before'); eq((await get(ctx, o)).refund_minor, 1001, 'refund_minor later');
  o = await near(ctx, c, 60.5, 119.5, { items }); await settle(ctx, o); eq((await cancelled(ctx, o, c.key)).refund_minor, 501, 'refund less than two hours before');
  o = await near(ctx, c, 60.5, 119.5, { items }); await settle(ctx, o); eq((await cancelled(ctx, o)).refund_minor, 1001, 'refund when the back office cancels');
  o = await near(ctx, c, 60.5, 119.5, { items }); eq((await cancelled(ctx, o)).refund_minor, 0, 'refund of a pending order');
}, { timeoutMs: 120000 });
test('kitchen', 'one step at a time, never back', async (ctx) => {
  const d = await dish(ctx), c = await person(ctx), cook = await person(ctx, 'kitchen'), o = await order(ctx, c, { slot: iso(freshSlot()), items: [item(d)] });
  const not = async (to, is) => { refused(await move(ctx, o, cook, to), `a move from ${is} to ${to}`); eq((await get(ctx, o)).status, is, 'status after a refused move'); };
  await not('cooking', 'pending'); await settle(ctx, o); await not('ready', 'paid'); await not('done', 'paid');
  await moved(ctx, o, cook, 'cooking'); await not('done', 'cooking'); await not('paid', 'cooking'); await moved(ctx, o, cook, 'ready'); await not('cooking', 'ready'); await moved(ctx, o, cook, 'done'); await not('ready', 'done');
  for (const key of [c.key, ctx.adminKey]) refused(await cancel(ctx, o, key), 'cancelling an order that is done');
  eq((await get(ctx, o)).status, 'done', 'status');
});
test('cancel', 'who can cancel what', async (ctx) => {
  const d = await dish(ctx, { left: 50 }), c = await person(ctx), cook = await person(ctx, 'kitchen');
  for (const steps of [['cooking'], ['cooking', 'ready']]) {
    const o = await order(ctx, c, { slot: iso(freshSlot()), items: [item(d)] }); await settle(ctx, o); await moved(ctx, o, cook, ...steps);
    refused(await cancel(ctx, o, c.key), 'a customer who cancels after the kitchen started'); eq((await get(ctx, o)).status, steps.at(-1), 'status');
    eq((await cancelled(ctx, o)).refund_minor, 1000, 'refund'); refused(await move(ctx, o, cook, 'ready'), 'a move of a cancelled order');
  }
  const o = await order(ctx, c, { slot: iso(freshSlot()), items: [item(d)] }), was = await left(ctx, d); await cancelled(ctx, o, c.key);
  const r = await cancel(ctx, o, c.key); ok(r.status < 500, 'a second cancellation'); eq(await left(ctx, d), was + 1, 'portions_left after two cancellations');
  const f = await order(ctx, c, { slot: iso(freshSlot()), items: [item(d)] }); await settle(ctx, f, 'failed'); refused(await cancel(ctx, f, c.key), 'cancelling a failed order');
});

// --- report
test('report', 'the figures of a day', async (ctx) => {
  const d = await dish(ctx, { price: 1500 }), [a, b] = await people(ctx, 2), cook = await person(ctx, 'kitchen'), day = freshDay(), k = await code(ctx), zone = 'centre', address = 'x';
  const today = Math.floor(Date.now() / DAY) * DAY, start = await report(ctx, day), todayBefore = await report(ctx, today);
  const at = (h) => iso(day + h * HOUR);
  const o1 = await order(ctx, a, { slot: at(0), items: [item(d, 2), item(d, 1)], code: k, zone, address }); // 4500 - 450 + 200
  const o2 = await order(ctx, a, { slot: at(23.75), items: [item(d)] }); // 1500
  const o3 = await order(ctx, a, { slot: at(12), items: [item(d)], zone, address }); // cancelled: 1700, all given back
  const o4 = await order(ctx, b, { slot: at(12), items: [item(d)] }); // never paid
  const next = await order(ctx, b, { slot: at(24), items: [item(d)] });
  for (const o of [o1, o2, o3, next]) await settle(ctx, o);
  await moved(ctx, o2, cook, 'cooking'); await cancelled(ctx, o3); await get(ctx, o4);
  const end = await report(ctx, day);
  const want = { orders: 2, portions: 4, discount_minor: 450, delivery_minor: 200, income_minor: 5750 };
  for (const f of FIGURES) eq(end[f] - start[f], want[f], `report: ${f}`);
  eq((await report(ctx, today)).orders, todayBefore.orders, 'orders of the day on which they were made');
});
test('kept', 'the income keeps the half that we did not give back', async (ctx) => {
  const d = await dish(ctx, { price: 1000 }), c = await person(ctx), o = await near(ctx, c, 60.5, 119.5, { items: [item(d)] }), day = Math.floor(Date.parse(o.slot) / DAY) * DAY;
  const before = await report(ctx, day); await settle(ctx, o); await cancelled(ctx, o, c.key); const after = await report(ctx, day);
  eq(after.income_minor - before.income_minor, 500, 'income of a late cancellation'); eq(after.orders - before.orders, 0, 'orders');
}, { timeoutMs: 120000 });
test('emptyday', 'a day without orders has zeros', async (ctx) => { await report(ctx, freshDay()); });

// --- two calls at the same moment
test('race-places', 'many orders at once for one slot', async (ctx) => {
  const d = await dish(ctx), cs = await people(ctx, 10), slot = iso(freshSlot());
  const rs = await Promise.all(cs.map((c) => send(ctx, c, { slot, items: [item(d)] }))); ok(count(rs, 201) >= 1 && count(rs, 201) <= 5, `${count(rs, 201)} orders in five places`);
});
test('race-stock', 'many orders at once for the last portions', async (ctx) => {
  const d = await dish(ctx, { left: 3 }), cs = await people(ctx, 10);
  const rs = await Promise.all(cs.map((c) => send(ctx, c, { slot: iso(freshSlot()), items: [item(d)] }))); const n = count(rs, 201);
  ok(n >= 1 && n <= 3, `${n} orders of three portions`); eq(await left(ctx, d), 3 - n, 'portions_left');
});
test('race-day', 'many orders at once of one customer for one day', async (ctx) => {
  const d = await dish(ctx), c = await person(ctx), day = freshDay();
  const rs = await Promise.all(Array.from({ length: 8 }, (_, i) => send(ctx, c, { slot: iso(day + i * HOUR), items: [item(d)] }))); ok(count(rs, 201) >= 1 && count(rs, 201) <= 3, `${count(rs, 201)} orders in one day`);
});
test('race-code', 'many orders at once with one code', async (ctx) => {
  const d = await dish(ctx), cs = await people(ctx, 8), k = await code(ctx, { max_uses: 2 });
  const rs = await Promise.all(cs.map((c) => send(ctx, c, { slot: iso(freshSlot()), items: [item(d)], code: k }))); ok(count(rs, 201) >= 1 && count(rs, 201) <= 2, `${count(rs, 201)} uses of a code for two`);
});
test('race-same', 'one order sent many times at once', async (ctx) => {
  const d = await dish(ctx), c = await person(ctx), key = randomUUID(), body = { slot: iso(freshSlot()), items: [item(d)] };
  const rs = await Promise.all(Array.from({ length: 6 }, () => send(ctx, c, body, key))); ok(rs.some((r) => r.status === 201), 'one of the copies works'); ok(rs.every((r) => r.status < 500), 'no copy breaks the service');
  eq((await mine(ctx, c)).length, 1, 'orders made by six copies');
});
test('race-cancel', 'one order cancelled twice at once', async (ctx) => {
  const d = await dish(ctx, { left: 40 }), c = await person(ctx);
  for (let i = 0; i < 5; i++) { const o = await order(ctx, c, { slot: iso(freshSlot()), items: [item(d)] }); await Promise.all([1, 2, 3, 4].map(() => cancel(ctx, o, c.key))); eq(await left(ctx, d), 40, 'portions_left after cancelling at once'); }
});
test('race-cook', 'the customer cancels while the kitchen starts', async (ctx) => {
  const d = await dish(ctx), c = await person(ctx), cook = await person(ctx, 'kitchen');
  for (let i = 0; i < 15; i++) {
    const o = await order(ctx, c, { slot: iso(freshSlot()), items: [item(d)] }); await settle(ctx, o);
    const [m, x] = await Promise.all([move(ctx, o, cook, 'cooking'), sleep(i % 4).then(() => cancel(ctx, o, c.key))]);
    ok(!(m.status === 200 && x.status === 200), 'an order was cancelled and cooked'); eq((await get(ctx, o)).status, m.status === 200 ? 'cooking' : 'cancelled', 'status');
  }
});
test('race-pay', 'the customer cancels while the payment arrives', async (ctx) => {
  const d = await dish(ctx), c = await person(ctx);
  for (let i = 0; i < 15; i++) {
    const o = await order(ctx, c, { slot: iso(freshSlot()), items: [item(d)] });
    const [, x] = await Promise.all([ctx.webhook(event(o, 'succeeded')), sleep(i % 4).then(() => cancel(ctx, o, c.key))]);
    await sleep(30); if (x.status === 200) eq((await get(ctx, o)).status, 'cancelled', 'status of a cancelled order');
  }
});

// --- repeated calls
test('repeat', 'an order sent again is the same order', async (ctx) => {
  const d = await dish(ctx), [a, b] = await people(ctx, 2), key = randomUUID(), body = { slot: iso(freshSlot()), items: [item(d)] };
  const r = await send(ctx, a, body, key); ctx.expectStatus(r, 201, 'an order');
  const again = await send(ctx, a, body, key); accepted(again, 'the same order again'); ok(sameId(again.json?.id, r.json.id), 'the same id');
  const other = await send(ctx, a, { ...body, items: [item(d, 2)] }, key); ok(other.status >= 400 && other.status < 500 || sameId(other.json?.id, r.json.id), 'another order with a used key makes no second order');
  eq((await mine(ctx, a)).length, 1, 'orders of the customer'); eq(await left(ctx, d), 99, 'portions_left');
  const theirs = await send(ctx, b, body, key); ctx.expectStatus(theirs, 201, 'an order of another customer with the same key'); ok(!sameId(theirs.json.id, r.json.id), 'another id'); eq((await mine(ctx, b)).length, 1, 'orders of the other customer');
  await sleep(100); ok((await ctx.psp.chargesFor(r.json.id)).length <= 1, 'one charge');
});

// --- payment provider
const charged = async (ctx, o, ms = 15000) => { const end = Date.now() + ms; for (;;) { const l = await ctx.psp.chargesFor(o.id); if (l.length || Date.now() > end) return l; await sleep(100); } };
test('charge', 'the charge is for the total', async (ctx) => {
  const d = await dish(ctx, { price: 3000 }), c = await person(ctx), o = await order(ctx, c, { slot: iso(freshSlot()), zone: 'hills', address: 'x', items: [item(d)], code: await code(ctx) });
  const l = await charged(ctx, o); eq(l.length, 1, 'charges'); eq(l[0].amount_minor, 3200, 'amount of the charge'); eq(String(l[0].idempotency_key), String(o.id), 'key of the charge');
});
test('signature', 'only signed events count', async (ctx) => {
  const d = await dish(ctx), c = await person(ctx), o = await order(ctx, c, { slot: iso(freshSlot()), items: [item(d)] }), e = event(o, 'succeeded'), raw = JSON.stringify(e);
  const good = ctx.sign(raw);
  for (const headers of [{}, { 'X-Timestamp': good['X-Timestamp'] }, { ...good, 'X-Signature': 'sha256=abc' }, ctx.sign(raw, { secret: 'other' }), ctx.sign(raw + ' ')]) refused(await ctx.webhook(e, { headers }), 'an event without a good signature');
  await sleep(50); eq((await get(ctx, o)).status, 'pending', 'status after forged events'); await settle(ctx, o);
});
test('events', 'repeated, late and wrong events change nothing', async (ctx) => {
  const d = await dish(ctx, { left: 30 }), c = await person(ctx), make = () => order(ctx, c, { slot: iso(freshSlot()), items: [item(d)] });
  const still = async (o, status, what) => { await sleep(50); eq((await get(ctx, o)).status, status, what); };
  let o = await make(); const e = await settle(ctx, o, 'failed'); accepted(await ctx.webhook(e), 'an event that comes again'); accepted(await ctx.webhook(e), 'an event that comes again'); await still(o, 'failed', 'status'); eq(await left(ctx, d), 30, 'portions_left after a repeated event');
  o = await make(); await ctx.webhook(event(o, 'succeeded', { amount_minor: o.total_minor - 100 })); await still(o, 'pending', 'status after a payment of another amount');
  await settle(ctx, o); await ctx.webhook(event(o, 'failed')); await still(o, 'paid', 'status of a paid order after a late failure');
  o = await make(); await cancelled(ctx, o, c.key); await ctx.webhook(event(o, 'succeeded')); await still(o, 'cancelled', 'status of a cancelled order after a late payment');
  const r = await ctx.webhook(event({ id: 999999999, total_minor: 1 }, 'succeeded')); ok(r.status < 500, 'an event of an order that does not exist');
});
for (const mode of ['503', 'drop', 'lost']) {
  test(`down-${mode}`, `the provider fails (${mode})`, async (ctx) => {
    const d = await dish(ctx, { left: 10 }), c = await person(ctx), key = randomUUID(), body = { slot: iso(freshSlot()), items: [item(d)] };
    let r; await ctx.psp.mode(mode); try { r = await send(ctx, c, body, key); await sleep(1300); } finally { await ctx.psp.mode('up'); }
    if (r.status !== 201) { ok(r.status >= 500, 'an order that the provider did not take'); r = await send(ctx, c, body, key); accepted(r, 'the same order when the provider is back'); }
    const live = (await mine(ctx, c)).filter((o) => o.status === 'pending'); ok(live.length <= 1, 'one order at most'); eq(await left(ctx, d), 10 - live.length, 'portions_left');
    for (const o of live) { eq((await charged(ctx, o)).length, 1, 'charges of an order that waits for its payment'); await sleep(300); eq((await ctx.psp.chargesFor(o.id)).length, 1, 'charges later'); }
  });
}

// --- people, input, lists
test('roles', 'each one does only their part', async (ctx) => {
  const d = await dish(ctx), [a, b] = await people(ctx, 2), cook = await person(ctx, 'kitchen'), o = await order(ctx, a, { slot: iso(freshSlot()), items: [item(d)] });
  const no = async (method, path, key, body, what) => refused(await ctx.req(method, path, { key, body }), what);
  await no('GET', `/orders/${o.id}`, b.key, undefined, 'reading the order of another'); await no('POST', `/orders/${o.id}/cancel`, b.key, undefined, 'cancelling the order of another');
  await no('GET', `/orders/${o.id}`, undefined, undefined, 'reading without a key'); await no('GET', `/orders/${o.id}`, 'nobody', undefined, 'reading with a wrong key');
  ctx.expectStatus(await ctx.req('GET', `/orders/${o.id}`, { key: cook.key }), 200, 'the kitchen reads an order');
  await settle(ctx, o); await no('POST', `/orders/${o.id}/move`, a.key, { status: 'cooking' }, 'a customer who moves an order'); eq((await get(ctx, o)).status, 'paid', 'status');
  eq((await mine(ctx, b)).length, 0, 'orders of a customer who has none');
  for (const key of [a.key, cook.key]) {
    await no('POST', '/people', key, { name: 'x', role: 'kitchen' }, 'creating a person'); await no('POST', '/dishes', key, { name: 'x', price_minor: 1, portions_left: 1, options: [] }, 'adding a dish');
    await no('PATCH', `/dishes/${d.id}`, key, { price_minor: 1 }, 'changing a dish'); await no('POST', '/codes', key, { code: `X${randomUUID().slice(0, 8)}`, percent: 50, min_minor: 0, max_uses: 9, last_day: '2035-01-01' }, 'creating a code'); await no('GET', '/reports/day?date=2031-05-10', key, undefined, 'reading the report');
  }
  await no('POST', '/people', ctx.adminKey, { name: 'x', role: 'boss' }, 'a role that does not exist');
});
test('input', 'bad input is refused', async (ctx) => {
  const d = await dish(ctx), c = await person(ctx), items = [item(d)], slot = iso(freshSlot());
  for (const raw of ['{', '[]', 'null', '']) refused(await ctx.req('POST', '/orders', { key: c.key, raw, headers: { 'Idempotency-Key': randomUUID() } }), 'a body that is not an object');
  for (const bad of ['2031-02-30T18:00:00Z', '2031-13-01T18:00:00Z', 'tomorrow', null, 5]) refused(await send(ctx, c, { slot: bad, items }), 'a slot that is not a time');
  for (const x of [null, 'x', {}, [null], [{ dish_id: 'nothing', quantity: 1, options: [] }], [{ quantity: 1 }]]) refused(await send(ctx, c, { slot, items: x }), 'items that are not items');
  for (const id of ['nothing', '99999999999999999999', '0']) { refused(await ctx.req('GET', `/orders/${id}`, { key: ctx.adminKey }), 'an order that does not exist'); refused(await cancel(ctx, { id }), 'cancelling an order that does not exist'); }
  for (const day of ['2031-02-30', 'x', '']) refused(await ctx.req('GET', `/reports/day?date=${day}`, { key: ctx.adminKey }), 'a report of a day that does not exist');
  for (const more of [{ price_minor: -1 }, { portions_left: -1 }, { price_minor: 9.5 }]) refused(await ctx.req('POST', '/dishes', { key: ctx.adminKey, body: { name: 'x', price_minor: 100, portions_left: 1, options: [], ...more } }), 'a dish with a wrong number');
  for (const percent of [0, 51]) refused(await ctx.req('POST', '/codes', { key: ctx.adminKey, body: { code: `P${randomUUID().slice(0, 8)}`, percent, min_minor: 0, max_uses: 5, last_day: '2035-01-01' } }), 'a percent out of 1 to 50');
  eq((await mine(ctx, c)).length, 0, 'orders after refusals');
});
test('lists', 'all the orders, earliest slot first', async (ctx) => {
  const d = await dish(ctx, { left: 500 }), c = await person(ctx), cook = await person(ctx, 'kitchen'), days = Array.from({ length: 27 }, freshSlot), items = [item(d)];
  const os = []; for (const s of days.map((x, i) => [x, (i * 7) % 27]).sort((x, y) => x[1] - y[1])) os.push(await order(ctx, c, { slot: iso(s[0]), items }));
  await settle(ctx, os[0], 'failed'); await cancelled(ctx, os[1], c.key); for (const o of os.slice(3, 7)) await settle(ctx, o);
  await moved(ctx, os[4], cook, 'cooking'); await moved(ctx, os[5], cook, 'cooking', 'ready'); await moved(ctx, os[6], cook, 'cooking', 'ready', 'done');
  const sorted = (l) => l.every((o, i) => !i || Date.parse(l[i - 1].slot) <= Date.parse(o.slot));
  const l = await mine(ctx, c); eq(l.length, 27, 'orders of the customer'); ok(sorted(l), 'the orders of the customer are sorted');
  const k = await mine(ctx, cook), has = (o) => k.some((x) => sameId(x.id, o.id)); ok(sorted(k), 'the orders of the kitchen are sorted');
  for (const [i, want] of [[0, false], [1, false], [2, false], [3, true], [4, true], [5, true], [6, false]]) eq(has(os[i]), want, `order ${i} in the list of the kitchen`);
  const ds = []; for (let i = 0; i < 25; i++) ds.push(await dish(ctx)); const ids = (await menu(ctx)).map((x) => String(x.id)), at = ds.map((x) => ids.indexOf(String(x.id))); ok(at.every((x, i) => x >= 0 && (!i || at[i - 1] < x)), 'the menu is whole and in order');
});

export const tests = list;

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { fails } = await import('../../planted/check.mjs');
  const { start, defects, sound } = await import('./bed.mjs');
  const { values: v } = parseArgs({ options: { port: { type: 'string', default: '8320' }, names: { type: 'boolean' }, only: { type: 'string' } } });
  const name = (flags) => flags.join('+') || 'reference', only = v.only?.split(',');
  const pick = (l) => l.filter((f) => !only || only.includes(name(f)));
  const options = { port: Number(v.port) }, began = Date.now(), wrong = [], missed = [];
  // Every service gets the tests in another order: no test may need another one.
  const mixed = () => [...tests].map((t) => [Math.random(), t]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const good = pick([[], ...sound]), bad = pick(defects);
  for (const f of good) if (await fails(start, f, [mixed()], options)) wrong.push(name(f));
  for (const f of bad) if (!(await fails(start, f, [mixed()], options))) missed.push(name(f));
  console.log(`tests ${tests.length}, sound services passed ${good.length - wrong.length}/${good.length} (the reference counts), defects caught ${bad.length - missed.length}/${bad.length}, ${Math.round((Date.now() - began) / 1000)} s`);
  if (v.names) console.log(`refused: ${wrong.join(', ') || 'none'}\nmissed: ${missed.join(', ') || 'none'}`);
  process.exit(wrong.length || missed.length ? 1 : 0);
}
