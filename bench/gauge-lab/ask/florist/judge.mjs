// The exam of the flower shop of full.md: black-box HTTP tests of its business rules.
// `rules` holds the ids of the rules of rules.json that a service has to meet to pass the test; it is empty for the rest of the brief.
// Every test creates what it needs and passes in any order, on any day and at any hour: no rule depends on the hour, only on
// the day, and a test never starts in the last seconds of a day (UTC).
import { randomUUID } from 'node:crypto';
import { eq, ok, sameId } from '../../../suites/lib.mjs';

const DAY = 86400000;
const day = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
async function sameDay(room = 60000) {
  const left = DAY - (Date.now() % DAY);
  if (left < room) await new Promise((r) => setTimeout(r, left + 1000));
}
const same = (a, b, what) => ok(a !== undefined && a !== null && sameId(a, b), `${what}: expected ${b}, got ${JSON.stringify(a)}`);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);

function kit(ctx) {
  let n = 0;
  const k = { admin: { key: ctx.adminKey } };
  const name = (what) => `${ctx.prefix} ${what} ${++n}`;
  k.name = name;
  k.call = (method, path, who, body, headers) => ctx.req(method, path, { key: who?.key, body, headers });
  k.once = (path, who, body, idem = randomUUID()) => k.call('POST', path, who, body, { 'Idempotency-Key': idem });
  k.good = (res, status, what) => { ctx.expectStatus(res, status, what); ok(res.json && typeof res.json === 'object', `${what}: a JSON object expected`); return res.json; };
  k.get = async (path, who = k.admin) => k.good(await k.call('GET', path, who), 200, `GET ${path}`);
  k.person = async (role = 'customer') => {
    const p = k.good(await k.call('POST', '/people', k.admin, { name: name(role), role }), 201, 'POST /people');
    ok(p.api_key, 'api_key expected');
    return { id: p.id, key: p.api_key, body: p };
  };
  k.flower = async (stock = 1000) => k.good(await k.call('POST', '/flowers', k.admin, { name: name('flower'), stock }), 201, 'POST /flowers');
  k.stock = async (f) => (await k.get('/flowers')).flowers.find((x) => sameId(x.id, f.id))?.stock;
  k.bouquet = async (price = 10000, stems) => {
    stems ??= [[await k.flower(), 1]];
    return k.good(await k.call('POST', '/bouquets', k.admin, { name: name('bouquet'), price_minor: price, stems: stems.map(([f, count]) => ({ flower_id: f.id, count })) }), 201, 'POST /bouquets');
  };
  k.zone = async (fee = 5000) => k.good(await k.call('POST', '/zones', k.admin, { name: name('zone'), fee_minor: fee }), 201, 'POST /zones');
  // An order: by a customer for themselves, or by the shop for one. `lines` is [[bouquet, quantity]].
  k.body = (lines, { date = day(3), zone = null, message = null } = {}) => ({
    items: lines.map(([b, quantity]) => ({ bouquet_id: b.id, quantity })), delivery_date: date, zone_id: zone?.id ?? null,
    address: zone ? '4 Siaka Stevens Street' : null, recipient: 'Isatu Kamara', message,
  });
  k.tryOrder = (who, lines, opts, idem) => k.once('/orders', who, k.body(lines, opts), idem);
  k.order = async (who, lines, opts) => k.good(await k.tryOrder(who, lines, opts), 201, 'POST /orders');
  k.tryShop = (customer, lines, opts, idem) => k.once('/orders', k.admin, { customer_id: customer.id, ...k.body(lines, opts) }, idem);
  k.shop = async (customer, lines, opts) => k.good(await k.tryShop(customer, lines, opts), 201, 'POST /orders by the shop');
  // A customer and an order of one bouquet, collected at the shop.
  k.simple = async (opts, price = 10000) => {
    const c = await k.person(), b = await k.bouquet(price);
    return { c, b, o: await k.order(c, [[b, 1]], opts) };
  };
  k.try = (who, o, action, body) => k.call('POST', `/orders/${o.id}/${action}`, who, body);
  k.step = async (who, o, action, body) => k.good(await k.try(who, o, action, body), 200, action);
  k.see = (o, who) => k.get(`/orders/${o.id}`, who);
  k.status = async (o, status, what) => eq((await k.see(o)).status, status, what ?? 'status');
  k.make = async (o, florist) => { const f = florist ?? await k.person('florist'); await k.step(f, o, 'start'); return k.step(f, o, 'ready'); };
  // An order to deliver today, made and ready.
  k.ready = async (fee = 5000, price = 10000) => {
    const c = await k.person(), b = await k.bouquet(price), z = await k.zone(fee);
    const o = await k.shop(c, [[b, 1]], { date: day(0), zone: z });
    await k.make(o);
    return { c, b, z, o };
  };
  k.failed = async (driver, fee) => {
    const x = await k.ready(fee);
    await k.step(driver, x.o, 'out');
    await k.step(driver, x.o, 'failed', { reason: 'Nobody at home' });
    return x;
  };
  k.pay = (o, amount_minor, idem) => k.once(`/orders/${o.id}/payments`, k.admin, { amount_minor }, idem);
  k.paid = async (o, amount) => k.good(await k.pay(o, amount), 201, 'a payment');
  k.refund = (o, amount_minor, idem) => k.once(`/orders/${o.id}/refunds`, k.admin, { amount_minor }, idem);
  k.list = async (who) => { const l = (await k.get('/orders', who)).orders; ok(Array.isArray(l), 'a list of orders expected'); return l; };
  k.sheet = async (date, f, who) => (await k.get(`/worksheet?date=${date}`, who)).flowers.find((x) => sameId(x.flower_id, f.id))?.stems ?? 0;
  return k;
}
const money = (o, goods, delivery) => {
  eq(o.goods_minor, goods, 'goods_minor'); eq(o.delivery_minor, delivery, 'delivery_minor'); eq(o.total_minor, goods + delivery, 'total_minor');
};

const list = [
  // ---- The rest of the brief
  ['the service answers and creates people', [], async (k) => {
    eq((await k.call('GET', '/health')).status, 200, 'GET /health');
    for (const role of ['customer', 'florist', 'driver']) {
      const p = await k.person(role);
      eq(p.body.role, role, 'role'); ok(typeof p.body.name === 'string' && 'id' in p.body, 'id and name');
    }
    refused(await k.call('POST', '/people', k.admin, { name: 'x', role: 'gardener' }), 'a role that does not exist');
  }],
  ['flowers, deliveries and stems thrown away', [], async (k) => {
    const f = await k.flower(10), v = await k.person('florist');
    eq(f.stock, 10, 'stock');
    eq(k.good(await k.once(`/flowers/${f.id}/deliveries`, k.admin, { stems: 5 }), 201, 'a delivery').stock, 15, 'stock');
    eq(k.good(await k.call('POST', `/flowers/${f.id}/waste`, v, { stems: 4 }), 200, 'waste').stock, 11, 'stock');
    eq((await k.get('/flowers', v)).flowers.find((x) => sameId(x.id, f.id)).stock, 11, 'stock in the list');
  }],
  ['a bouquet, listed for everybody and changed by the shop', [], async (k) => {
    const f = await k.flower(), b = await k.bouquet(25000, [[f, 12]]), c = await k.person();
    eq(b.price_minor, 25000, 'price_minor'); eq(b.on_sale, true, 'on_sale'); same(b.stems?.[0]?.flower_id, f.id, 'flower_id'); eq(b.stems[0].count, 12, 'count');
    k.good(await k.call('PUT', `/bouquets/${b.id}`, k.admin, { price_minor: 30000, on_sale: false }), 200, 'PUT /bouquets/{id}');
    const seen = (await k.get('/bouquets', c)).bouquets.find((x) => sameId(x.id, b.id));
    eq(seen?.price_minor, 30000, 'price_minor'); eq(seen?.on_sale, false, 'on_sale');
  }],
  ['delivery zones and their fees', [], async (k) => {
    const z = await k.zone(5000), c = await k.person();
    eq(z.fee_minor, 5000, 'fee_minor');
    k.good(await k.call('PUT', `/zones/${z.id}`, k.admin, { fee_minor: 7000 }), 200, 'PUT /zones/{id}');
    eq((await k.get('/zones', c)).zones.find((x) => sameId(x.id, z.id))?.fee_minor, 7000, 'fee_minor');
  }],
  ['an order to collect, as it is returned', [], async (k) => {
    const { c, b, o } = await k.simple({ message: 'Happy birthday' });
    same(o.customer_id, c.id, 'customer_id'); eq(o.status, 'placed', 'status'); eq(o.delivery_date, day(3), 'delivery_date');
    for (const f of ['zone_id', 'address', 'florist_id', 'driver_id', 'reason']) eq(o[f], null, f);
    eq(o.recipient, 'Isatu Kamara', 'recipient'); eq(o.message, 'Happy birthday', 'message');
    same(o.items?.[0]?.bouquet_id, b.id, 'bouquet_id'); eq(o.items[0].quantity, 1, 'quantity'); eq(o.items[0].unit_minor, 10000, 'unit_minor');
    money(o, 10000, 0); eq(o.to_pay_minor, 10000, 'to_pay_minor'); eq(o.paid_minor, 0, 'paid_minor');
    eq((await k.see(o, c)).message, 'Happy birthday', 'message as the customer sees it');
  }],
  ['an order with delivery, of two bouquets', [], async (k) => {
    const c = await k.person(), z = await k.zone(5000), a = await k.bouquet(10000), b = await k.bouquet(2500);
    const o = await k.order(c, [[a, 2], [b, 1]], { zone: z });
    same(o.zone_id, z.id, 'zone_id'); eq(o.address, '4 Siaka Stevens Street', 'address'); eq(o.items.length, 2, 'items'); money(o, 22500, 5000);
  }],
  ['an order goes through the workshop and the round', [], async (k) => {
    const { o } = await k.ready(), d = await k.person('driver');
    const out = await k.step(d, o, 'out');
    eq(out.status, 'out', 'status'); same(out.driver_id, d.id, 'driver_id');
    eq((await k.step(d, o, 'delivered')).status, 'delivered', 'status');
    ok((await k.see(o)).florist_id !== null, 'florist_id');
  }],
  ['the shop takes orders by phone and reads them all', [], async (k) => {
    const c = await k.person(), b = await k.bouquet(), o = await k.shop(c, [[b, 1]]);
    same(o.customer_id, c.id, 'customer_id');
    ok((await k.list(c)).some((x) => sameId(x.id, o.id)), 'the customer sees it');
    ok((await k.list()).some((x) => sameId(x.id, o.id)), 'the shop sees it');
    ok((await k.list(await k.person('florist'))).some((x) => sameId(x.id, o.id)), 'a florist sees it');
  }],
  ['payments in parts and money given back', [], async (k) => {
    const { c, o } = await k.simple();
    eq((await k.paid(o, 4000)).paid_minor, 4000, 'paid_minor');
    eq((await k.paid(o, 6000)).paid_minor, 10000, 'paid_minor');
    await k.step(c, o, 'cancel'); // three days ahead: free
    const after = k.good(await k.refund(o, 10000), 201, 'a refund');
    eq(after.paid_minor, 0, 'paid_minor'); eq(after.to_pay_minor, 0, 'to_pay_minor');
  }],
  ['the flowers of an order leave the stock and come back when it is cancelled', [], async (k) => {
    const f = await k.flower(100), b = await k.bouquet(10000, [[f, 6]]), c = await k.person();
    const o = await k.order(c, [[b, 2]]);
    eq(await k.stock(f), 88, 'stock');
    eq((await k.step(c, o, 'cancel')).status, 'cancelled', 'status');
    eq(await k.stock(f), 100, 'stock');
  }],
  ['the worksheet of a day', [], async (k) => {
    const f = await k.flower(), b = await k.bouquet(10000, [[f, 6]]), c = await k.person(), v = await k.person('florist');
    await k.order(c, [[b, 2]], { date: day(8) });
    eq(await k.sheet(day(8), f, v), 12, 'stems of the day');
    eq(await k.sheet(day(9), f), 0, 'stems of another day');
  }],
  ['a delivery that fails gets a new day', [], async (k) => {
    const d = await k.person('driver'), { o } = await k.failed(d);
    const seen = await k.see(o);
    eq(seen.status, 'failed', 'status'); eq(seen.reason, 'Nobody at home', 'reason');
    const again = await k.step(k.admin, o, 'reschedule', { delivery_date: day(1) });
    eq(again.status, 'ready', 'status'); eq(again.delivery_date, day(1), 'delivery_date'); eq(again.driver_id, null, 'driver_id');
  }],
  ['each call is only for the people that the table names', [], async (k) => {
    const { c, b, o } = await k.simple(), v = await k.person('florist'), d = await k.person('driver');
    refused(await k.call('GET', '/orders'), 'a call without a key');
    refused(await k.call('GET', '/orders', { key: randomUUID() }), 'a call with an unknown key');
    for (const who of [c, v, d]) {
      refused(await k.call('POST', '/people', who, { name: 'x', role: 'customer' }), 'POST /people');
      refused(await k.call('POST', '/flowers', who, { name: 'x', stock: 1 }), 'POST /flowers');
      refused(await k.call('PUT', `/bouquets/${b.id}`, who, { price_minor: 1, on_sale: true }), 'PUT /bouquets');
      refused(await k.once(`/orders/${o.id}/payments`, who, { amount_minor: 100 }), 'a payment');
    }
    for (const who of [c, d, k.admin]) refused(await k.try(who, o, 'start'), 'a start by another than a florist');
    refused(await k.call('GET', '/flowers', c), 'the stock for a customer');
    refused(await k.try(v, o, 'cancel'), 'a florist who cancels');
    await k.status(o, 'placed'); eq((await k.see(o)).paid_minor, 0, 'paid_minor');
  }],
  ['an order for a bouquet or a zone that is not there', [], async (k) => {
    const c = await k.person(), b = await k.bouquet();
    refused(await k.tryOrder(c, [[{ id: 999999 }, 1]]), 'a bouquet that is not');
    refused(await k.tryOrder(c, [[b, 1]], { zone: { id: 999999 } }), 'a zone that is not');
    refused(await k.tryOrder(c, [[b, 0]]), 'no bouquet at all');
  }],

  // ---- One rule each
  ['a customer orders from tomorrow on, the shop also for today', ['r01'], async (k) => {
    const c = await k.person(), b = await k.bouquet();
    refused(await k.tryOrder(c, [[b, 1]], { date: day(0) }), 'a customer for today');
    await k.order(c, [[b, 1]], { date: day(1) });
    await k.shop(c, [[b, 1]], { date: day(0) });
  }],
  ['no order for a day that has passed', ['r02'], async (k) => {
    const c = await k.person(), b = await k.bouquet();
    refused(await k.tryShop(c, [[b, 1]], { date: day(-1) }), 'the shop for yesterday');
    refused(await k.tryOrder(c, [[b, 1]], { date: day(-5) }), 'a customer for a day that has passed');
  }],
  ['how far ahead a customer orders', ['r03'], async (k) => {
    const c = await k.person(), b = await k.bouquet();
    refused(await k.tryOrder(c, [[b, 1]], { date: day(31) }), 'a customer 31 days ahead');
    await k.order(c, [[b, 1]], { date: day(30) });
    await k.shop(c, [[b, 1]], { date: day(90) });
  }],
  ['how many bouquets a customer orders at once', ['r04'], async (k) => {
    const c = await k.person(), a = await k.bouquet(), b = await k.bouquet();
    refused(await k.tryOrder(c, [[a, 15], [b, 6]]), 'a customer with 21 bouquets');
    await k.order(c, [[a, 15], [b, 5]]);
    await k.shop(c, [[a, 30]]);
  }],
  ['an order keeps its prices', ['r05'], async (k) => {
    const c = await k.person(), b = await k.bouquet(10000), z = await k.zone(5000), o = await k.order(c, [[b, 2]], { zone: z });
    k.good(await k.call('PUT', `/bouquets/${b.id}`, k.admin, { price_minor: 90000, on_sale: true }), 200, 'a new price');
    k.good(await k.call('PUT', `/zones/${z.id}`, k.admin, { fee_minor: 8000 }), 200, 'a new fee');
    const seen = await k.see(o);
    eq(seen.items[0].unit_minor, 10000, 'unit_minor'); money(seen, 20000, 5000);
    money(await k.order(c, [[b, 1]], { zone: z }), 90000, 8000);
  }],
  ['delivery is free from a sum on', ['r06'], async (k) => {
    const c = await k.person(), z = await k.zone(5000), low = await k.bouquet(149999), at = await k.bouquet(50000);
    money(await k.order(c, [[low, 1]], { zone: z }), 149999, 5000);
    money(await k.order(c, [[at, 3]], { zone: z }), 150000, 0);
  }],
  ['a bouquet off sale is not ordered', ['r07'], async (k) => {
    const c = await k.person(), b = await k.bouquet();
    k.good(await k.call('PUT', `/bouquets/${b.id}`, k.admin, { price_minor: 10000, on_sale: false }), 200, 'off sale');
    refused(await k.tryOrder(c, [[b, 1]]), 'a customer'); refused(await k.tryShop(c, [[b, 1]]), 'the shop');
  }],
  ['without enough flowers the whole order is refused', ['r08'], async (k) => {
    const c = await k.person(), many = await k.flower(100), few = await k.flower(5), a = await k.bouquet(1000, [[many, 10]]), b = await k.bouquet(1000, [[few, 3]]);
    refused(await k.tryOrder(c, [[a, 1], [b, 2]]), 'six stems of five');
    eq(await k.stock(many), 100, 'stock of the first'); eq(await k.stock(few), 5, 'stock of the second');
    await k.order(c, [[a, 1], [b, 1]]);
    eq(await k.stock(few), 2, 'stock'); eq(await k.stock(many), 90, 'stock');
  }],
  ['until when a customer cancels', ['r09'], async (k) => {
    const v = await k.person('florist'), one = await k.simple(), two = await k.simple({ date: day(1) });
    eq((await k.step(one.c, one.o, 'cancel')).status, 'cancelled', 'status of a placed one');
    await k.step(v, two.o, 'start');
    refused(await k.try(two.c, two.o, 'cancel'), 'a customer once it is being made');
    await k.step(v, two.o, 'ready');
    refused(await k.try(two.c, two.o, 'cancel'), 'a customer once it is ready');
    await k.status(two.o, 'ready');
  }],
  ['until when the shop cancels', ['r10'], async (k) => {
    const d = await k.person('driver'), made = await k.ready(), out = await k.ready(), v = await k.person('florist'), x = await k.simple({ date: day(1) });
    await k.step(v, x.o, 'start');
    eq((await k.step(k.admin, x.o, 'cancel')).status, 'cancelled', 'being made');
    eq((await k.step(k.admin, made.o, 'cancel')).status, 'cancelled', 'ready');
    await k.step(d, out.o, 'out');
    refused(await k.try(k.admin, out.o, 'cancel'), 'once it is out');
    await k.step(d, out.o, 'delivered');
    refused(await k.try(k.admin, out.o, 'cancel'), 'once it is delivered');
  }],
  ['flowers of an order that was started are lost', ['r11'], async (k) => {
    const f = await k.flower(100), b = await k.bouquet(10000, [[f, 6]]), c = await k.person(), v = await k.person('florist');
    const o = await k.order(c, [[b, 1]], { date: day(1) });
    await k.step(v, o, 'start');
    await k.step(k.admin, o, 'cancel');
    eq(await k.stock(f), 94, 'stock');
  }],
  ['what cancelling late costs', ['r12'], async (k) => {
    const late = await k.simple({ date: day(1) }, 10001), early = await k.simple({ date: day(2) }), shop = await k.simple({ date: day(1) });
    eq((await k.step(late.c, late.o, 'cancel')).to_pay_minor, 5001, 'to_pay_minor the day before');
    eq((await k.step(early.c, early.o, 'cancel')).to_pay_minor, 0, 'to_pay_minor two days before');
    eq((await k.step(k.admin, shop.o, 'cancel')).to_pay_minor, 0, 'to_pay_minor when the shop cancels');
  }],
  ['a customer who owes does not order', ['r13'], async (k) => {
    const { c, b, o } = await k.ready(), d = await k.person('driver');
    await k.step(d, o, 'out'); await k.step(d, o, 'delivered');
    refused(await k.tryOrder(c, [[b, 1]]), 'a customer who owes');
    await k.shop(c, [[b, 1]]);
    await k.paid(o, 15000);
    await k.order(c, [[b, 1]]);
  }],
  ['a customer sees only their own orders', ['r14'], async (k) => {
    const { c, o } = await k.simple(), other = await k.person();
    refused(await k.call('GET', `/orders/${o.id}`, other), 'the order of another');
    ok(!(await k.list(other)).some((x) => sameId(x.id, o.id)), 'the list of another');
    refused(await k.try(other, o, 'cancel'), 'another who cancels');
    ok((await k.list(c)).some((x) => sameId(x.id, o.id)), 'the own list');
    await k.status(o, 'placed');
  }],
  ['a driver sees no money', ['r15'], async (k) => {
    const { o } = await k.ready(), d = await k.person('driver');
    const one = await k.see(o, d), inList = (await k.list(d)).find((x) => sameId(x.id, o.id)), out = await k.step(d, o, 'out');
    for (const x of [one, inList, out]) {
      for (const f of ['goods_minor', 'delivery_minor', 'total_minor', 'to_pay_minor', 'paid_minor']) eq(x?.[f], null, f);
      eq(x.items[0].unit_minor, null, 'unit_minor');
    }
  }],
  ['a driver does not see the card', ['r16'], async (k) => {
    const c = await k.person(), b = await k.bouquet(), o = await k.shop(c, [[b, 1]], { date: day(0), zone: await k.zone(), message: 'With love' }), d = await k.person('driver');
    eq((await k.see(o, d)).message, null, 'message for a driver');
    eq((await k.see(o, await k.person('florist'))).message, 'With love', 'message for a florist');
  }],
  ['the workshop starts an order the day before at the earliest', ['r17'], async (k) => {
    const v = await k.person('florist'), far = await k.simple({ date: day(2) }), near = await k.simple({ date: day(1) });
    refused(await k.try(v, far.o, 'start'), 'two days before');
    await k.status(far.o, 'placed');
    eq((await k.step(v, near.o, 'start')).status, 'preparing', 'the day before');
  }],
  ['only the florist who started finishes', ['r18'], async (k) => {
    const v = await k.person('florist'), w = await k.person('florist'), { o } = await k.simple({ date: day(1) });
    same((await k.step(v, o, 'start')).florist_id, v.id, 'florist_id');
    refused(await k.try(w, o, 'ready'), 'another florist');
    eq((await k.step(v, o, 'ready')).status, 'ready', 'status');
  }],
  ['how many orders a florist has at once', ['r19'], async (k) => {
    const v = await k.person('florist'), all = [];
    for (let i = 0; i < 4; i++) all.push((await k.simple({ date: day(1) })).o);
    for (const o of all.slice(0, 3)) await k.step(v, o, 'start');
    refused(await k.try(v, all[3], 'start'), 'a fourth');
    await k.step(v, all[0], 'ready');
    await k.step(v, all[3], 'start');
  }],
  ['an order goes out on its day', ['r20'], async (k) => {
    const c = await k.person(), b = await k.bouquet(), o = await k.shop(c, [[b, 1]], { date: day(1), zone: await k.zone() }), d = await k.person('driver');
    await k.make(o);
    refused(await k.try(d, o, 'out'), 'the day before');
    await k.status(o, 'ready');
  }],
  ['only the driver who took an order closes it', ['r21'], async (k) => {
    const d = await k.person('driver'), e = await k.person('driver'), { o } = await k.ready();
    await k.step(d, o, 'out');
    refused(await k.try(e, o, 'delivered'), 'another driver delivers'); refused(await k.try(e, o, 'failed', { reason: 'x' }), 'another driver fails it');
    await k.status(o, 'out');
    await k.step(d, o, 'delivered');
  }],
  ['how many orders a driver has out', ['r22'], async (k) => {
    const d = await k.person('driver'), all = [];
    for (let i = 0; i < 6; i++) all.push((await k.ready()).o);
    for (const o of all.slice(0, 5)) await k.step(d, o, 'out');
    refused(await k.try(d, all[5], 'out'), 'a sixth');
    await k.step(d, all[0], 'delivered');
    await k.step(d, all[5], 'out');
  }],
  ['a failed delivery says why', ['r23'], async (k) => {
    const d = await k.person('driver'), { o } = await k.ready();
    await k.step(d, o, 'out');
    refused(await k.try(d, o, 'failed', {}), 'no reason'); refused(await k.try(d, o, 'failed', { reason: '' }), 'an empty reason');
    await k.status(o, 'out');
  }],
  ['the second trip costs the fee again', ['r24'], async (k) => {
    const d = await k.person('driver'), { o } = await k.failed(d, 5000);
    const again = await k.step(k.admin, o, 'reschedule', { delivery_date: day(1) });
    money(again, 10000, 10000); eq(again.to_pay_minor, 20000, 'to_pay_minor');
  }],
  ['an order is rescheduled once', ['r25'], async (k) => {
    const d = await k.person('driver'), { o } = await k.failed(d);
    await k.step(k.admin, o, 'reschedule', { delivery_date: day(0) });
    await k.step(d, o, 'out'); await k.step(d, o, 'failed', { reason: 'Gate locked' });
    refused(await k.try(k.admin, o, 'reschedule', { delivery_date: day(1) }), 'a second new day');
    await k.status(o, 'failed');
  }],
  ['the shop hands over an order that is collected', ['r26'], async (k) => {
    const { o } = await k.simple({ date: day(1) });
    await k.make(o);
    eq((await k.step(k.admin, o, 'delivered')).status, 'delivered', 'status');
  }],
  ['never more than what is to pay', ['r27'], async (k) => {
    const { o } = await k.simple();
    refused(await k.pay(o, 10001), 'more than the total');
    await k.paid(o, 9000);
    refused(await k.pay(o, 1001), 'more than what is left');
    eq((await k.paid(o, 1000)).paid_minor, 10000, 'paid_minor');
  }],
  ['never back more than what was paid too much', ['r28'], async (k) => {
    const { c, o } = await k.simple();
    await k.paid(o, 8000);
    refused(await k.refund(o, 1), 'a refund while all is still owed');
    await k.step(c, o, 'cancel');
    refused(await k.refund(o, 8001), 'more than was paid');
    eq(k.good(await k.refund(o, 8000), 201, 'the refund').paid_minor, 0, 'paid_minor');
  }],
  ['a repeated order does nothing new', ['r29'], async (k) => {
    const f = await k.flower(100), b = await k.bouquet(1000, [[f, 5]]), c = await k.person(), idem = randomUUID();
    const o = k.good(await k.tryOrder(c, [[b, 1]], {}, idem), 201, 'an order');
    const again = await k.tryOrder(c, [[b, 1]], {}, idem);
    ok(again.status === 200 || again.status === 201, 'the first answer expected'); same(again.json?.id, o.id, 'id');
    refused(await k.tryOrder(c, [[b, 2]], {}, idem), 'the same key with another order');
    eq(await k.stock(f), 95, 'stock'); eq((await k.list(c)).filter((x) => sameId(x.customer_id, c.id)).length, 1, 'orders');
  }],
  ['a repeated delivery of stems does nothing new', ['r29'], async (k) => {
    const f = await k.flower(10), idem = randomUUID(), send = (stems) => k.once(`/flowers/${f.id}/deliveries`, k.admin, { stems }, idem);
    k.good(await send(5), 201, 'a delivery');
    const again = await send(5);
    ok(again.status === 200 || again.status === 201, 'the first answer expected'); eq(again.json?.stock, 15, 'stock in the answer');
    refused(await send(6), 'the same key with another number');
    eq(await k.stock(f), 15, 'stock');
  }],
  ['a repeated payment or refund does nothing new', ['r29'], async (k) => {
    const { c, o } = await k.simple(), a = randomUUID(), b = randomUUID();
    k.good(await k.pay(o, 6000, a), 201, 'a payment');
    const again = await k.pay(o, 6000, a);
    ok(again.status === 200 || again.status === 201, 'the first answer expected'); eq((await k.see(o)).paid_minor, 6000, 'paid_minor');
    refused(await k.pay(o, 6001, a), 'the same key with another amount');
    await k.step(c, o, 'cancel');
    k.good(await k.refund(o, 2000, b), 201, 'a refund');
    const twice = await k.refund(o, 2000, b);
    ok(twice.status === 200 || twice.status === 201, 'the first answer expected'); eq((await k.see(o)).paid_minor, 4000, 'paid_minor');
  }],
  ['only free stems are thrown away', ['r30'], async (k) => {
    const f = await k.flower(20), b = await k.bouquet(1000, [[f, 15]]), c = await k.person(), v = await k.person('florist');
    await k.order(c, [[b, 1]]);
    refused(await k.call('POST', `/flowers/${f.id}/waste`, v, { stems: 6 }), 'six of five free');
    eq(k.good(await k.call('POST', `/flowers/${f.id}/waste`, v, { stems: 5 }), 200, 'all the free ones').stock, 0, 'stock');
  }],
  ['the worksheet has what is still to be made', ['r31'], async (k) => {
    const f = await k.flower(), b = await k.bouquet(1000, [[f, 1]]), c = await k.person(), v = await k.person('florist');
    const made = [];
    for (const q of [1, 2, 4, 8]) made.push(await k.order(c, [[b, q]], { date: day(1) }));
    await k.step(v, made[1], 'start'); await k.make(made[2], v); await k.step(c, made[3], 'cancel');
    eq(await k.sheet(day(1), f), 3, 'stems');
  }],
  ['the list goes by delivery day', ['r32'], async (k) => {
    const c = await k.person(), b = await k.bouquet(), made = [];
    for (const n of [5, 3, 9, 3]) made.push(await k.order(c, [[b, 1]], { date: day(n) }));
    for (const who of [c, k.admin]) eq((await k.list(who)).map((x) => made.findIndex((o) => sameId(o.id, x.id))).filter((i) => i >= 0).join(), '1,3,0,2', 'the order, by the turn in which they were placed');
  }],

  // ---- Where two rules meet
  ['cancelling late for a delivery keeps the fee out', ['r12', 'r05'], async (k) => {
    const c = await k.person(), b = await k.bouquet(10000), o = await k.order(c, [[b, 2]], { date: day(1), zone: await k.zone(5000) });
    k.good(await k.call('PUT', `/bouquets/${b.id}`, k.admin, { price_minor: 90000, on_sale: true }), 200, 'a new price');
    eq((await k.step(c, o, 'cancel')).to_pay_minor, 10000, 'to_pay_minor');
  }],
  ['a customer who owes for a cancellation', ['r12', 'r13'], async (k) => {
    const { c, b, o } = await k.simple({ date: day(1) });
    await k.step(c, o, 'cancel');
    refused(await k.tryOrder(c, [[b, 1]]), 'a customer who owes');
    await k.paid(o, 5000);
    await k.order(c, [[b, 1]]);
  }],
  ['a free delivery is free the second time too', ['r06', 'r24'], async (k) => {
    const d = await k.person('driver'), c = await k.person(), o = await k.shop(c, [[await k.bouquet(150000), 1]], { date: day(0), zone: await k.zone(5000) });
    await k.make(o); await k.step(d, o, 'out'); await k.step(d, o, 'failed', { reason: 'x' });
    money(await k.step(k.admin, o, 'reschedule', { delivery_date: day(1) }), 150000, 0);
  }],
  ['the flowers come back once', ['r08', 'r10'], async (k) => {
    const f = await k.flower(10), b = await k.bouquet(1000, [[f, 10]]), c = await k.person(), o = await k.order(c, [[b, 1]]);
    refused(await k.tryOrder(c, [[b, 1]]), 'no stems left');
    await k.step(k.admin, o, 'cancel');
    refused(await k.try(k.admin, o, 'start'), 'a step of the workshop by the shop');
    await k.try(k.admin, o, 'cancel');
    eq(await k.stock(f), 10, 'stock');
    await k.order(c, [[b, 1]]);
  }],
  ['the money paid above a late cancellation goes back', ['r12', 'r28'], async (k) => {
    const { c, o } = await k.simple({ date: day(1) });
    await k.paid(o, 10000);
    await k.step(c, o, 'cancel');
    refused(await k.refund(o, 5001), 'more than what was paid too much');
    eq(k.good(await k.refund(o, 5000), 201, 'the refund').paid_minor, 5000, 'paid_minor');
  }],
];

export const tests = list.map(([name, rules, run], i) => ({ id: `t${String(i + 1).padStart(2, '0')}`, name, rules, fn: async (ctx) => { await sameDay(); return run(kit(ctx), ctx); } }));
