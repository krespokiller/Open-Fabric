// The exam of the laundry service: black-box HTTP tests of the business rules of full.md.
// `rules` holds the ids of rules.json that a service has to meet for the test to pass; [] is for the rest of the brief.
import { randomInt, randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const DAY = 86400000;
const today = () => new Date(Date.now()).toISOString().slice(0, 10);
const plus = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const weekday = (day) => new Date(`${day}T00:00:00Z`).getUTCDay();
const sunday = (day) => weekday(day) === 0;
const [MON, FRI, SAT] = [1, 5, 6];

// A test that depends on which day is today does not start in the last seconds of a day.
async function awayFromMidnight() {
  for (let n = 0; n < 40 && DAY - (Date.now() % DAY) < 15000; n++) await new Promise((r) => setTimeout(r, 500));
}

const good = (res, status, what) => { if (res.status !== status) fail(`${what}: expected HTTP ${status}, got ${res.status}`); return res.json ?? {}; };
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal, got ${res.status}`);

// What every test uses. It creates two members of staff, `a` and `b`; `booked` keeps the orders to clean up at the end.
async function world(ctx) {
  const { req, adminKey: admin } = ctx;
  const tag = `${ctx.prefix}${randomInt(1e6)}`.toLowerCase().replace(/[^a-z0-9]/g, '');
  const booked = [];
  let n = 0;
  const path = (id) => encodeURIComponent(String(id));

  async function staff(name = `Staff ${tag} ${++n}`) {
    const j = good(await req('POST', '/staff', { key: admin, body: { name } }), 201, 'create staff');
    ok(typeof j.api_key === 'string' && j.api_key, 'create staff: api_key');
    return { id: j.id, name, key: j.api_key };
  }
  const a = await staff(), b = await staff();
  const phone = () => `6${String(randomInt(1e11)).padStart(11, '0')}`;
  const newCustomer = (tel, name = `Customer ${tag} ${++n}`) => req('POST', '/customers', { key: a.key, body: { name, phone: tel } });
  const topUp = (c, amount, { key = a.key, idem = randomUUID() } = {}) => req('POST', `/customers/${path(c.id)}/top-ups`, { key, body: { amount_minor: amount }, headers: { 'Idempotency-Key': idem } });
  // Cash comes in top-ups of 9000 at most, so that nothing else about top-ups matters.
  async function customer(funds = 0) {
    const j = good(await newCustomer(phone()), 201, 'create customer');
    ok(typeof j.api_key === 'string' && j.api_key, 'create customer: api_key');
    const c = { id: j.id, key: j.api_key };
    for (let left = funds; left > 0;) {
      const amount = left <= 9000 ? left : Math.min(9000, left - 1000);
      good(await topUp(c, amount), 201, 'top-up');
      left -= amount;
    }
    return c;
  }
  const getCustomer = (c, key = a.key) => req('GET', `/customers/${path(c.id)}`, { key });
  const balance = async (c) => intField(good(await getCustomer(c), 200, 'read customer'), 'balance_minor', 'customer');
  const hasBalance = async (c, amount, what) => eq(await balance(c), amount, `balance ${what}`);

  const putService = (code, price, offered = true, key = admin) => req('PUT', `/services/${path(code)}`, { key, body: { name: `Service ${code}`, price_minor: price, offered } });
  async function service(price, offered = true) {
    const code = `${tag}-${++n}`;
    good(await putService(code, price, offered), 200, 'create service');
    return code;
  }
  const change = async (code, price, offered = true) => good(await putService(code, price, offered), 200, 'change service');
  async function services(key) {
    const { services: list } = good(await req('GET', '/services', { key }), 200, 'list services');
    ok(Array.isArray(list), 'services must be a list');
    return list;
  }

  const lines = (list) => list.map(([code, quantity]) => ({ code, quantity }));
  async function book(c, day, list, { express = false, idem = randomUUID() } = {}) {
    const res = await req('POST', '/orders', { key: c.key, body: { drop_off: day, express, lines: lines(list) }, headers: { 'Idempotency-Key': idem } });
    if (res.status === 201 && res.json?.id !== undefined) booked.push(res.json.id);
    return res;
  }
  const order = async (c, day, list, options) => good(await book(c, day, list, options), 201, 'book order');
  const read = async (o, key = a.key) => good(await req('GET', `/orders/${path(o.id)}`, { key }), 200, 'read order');
  async function list(day, key = a.key) {
    const { orders } = good(await req('GET', `/orders?drop_off=${day}`, { key }), 200, 'list orders');
    ok(Array.isArray(orders), 'orders must be a list');
    return orders;
  }
  const receive = (o, day, list, who = a) => req('POST', `/orders/${path(o.id)}/receive`, { key: who.key, body: { day, lines: lines(list) } });
  const progress = (o, status, day, who = b) => req('POST', `/orders/${path(o.id)}/progress`, { key: who.key, body: { status, day } });
  const cancel = (o, who = a) => req('POST', `/orders/${path(o.id)}/cancel`, { key: who.key });
  const received = async (o, day, list, who) => good(await receive(o, day, list, who), 200, 'receive');
  const ready = async (o, day, who) => good(await progress(o, 'ready', day, who), 200, 'mark as ready');
  const collected = async (o, day, who) => good(await progress(o, 'collected', day, who), 200, 'mark as collected');
  // Books an order and takes it to `ready`, all on one day.
  async function untilReady(c, day, list) { const o = await order(c, day, list); await received(o, day, list); await ready(o, day); return o; }
  async function untilCollected(c, day, list) { const o = await untilReady(c, day, list); return collected(o, day); }

  // The work that a day already has. A service that cannot list its orders counts as free.
  async function load(day) {
    const { json } = await req('GET', `/orders?drop_off=${day}`, { key: a.key });
    const all = (Array.isArray(json?.orders) ? json.orders : []).filter((o) => o?.status !== 'cancelled');
    return { pieces: all.reduce((s, o) => s + (Number(o.pieces) || 0), 0), express: all.filter((o) => o.express === true).length };
  }
  // An open day to drop off, with room for the pieces and the express orders of the test, far from the first and last day
  // that can be booked. The days at the distances of `offsets` are open too.
  async function freeDay({ pieces = 10, express = 0, offsets = [], where = () => true, from = 2, to = 28 } = {}) {
    const start = today();
    const days = [];
    for (let i = from; i <= to; i++) days.push(plus(start, i));
    const fit = days.filter((d) => !sunday(d) && offsets.every((k) => !sunday(plus(d, k))) && where(d));
    ok(fit.length > 0, 'the test found no day');
    const first = randomInt(fit.length);
    for (let i = 0; i < fit.length; i++) {
      const day = fit[(first + i) % fit.length];
      const now = await load(day);
      if (now.pieces + pieces <= 100 && now.express + express <= 5) return day;
    }
    return fit[first];
  }

  async function sales(month) {
    const j = good(await req('GET', `/reports/sales?month=${month}`, { key: admin }), 200, 'report');
    eq(j.month, month, 'report: month');
    return [intField(j, 'orders', 'report'), intField(j, 'pieces', 'report'), intField(j, 'revenue_minor', 'report')];
  }
  const cleanUp = async () => { for (const id of booked) { try { await cancel({ id }); } catch { /* it only makes room */ } } };

  return { req, admin, tag, a, b, staff, phone, newCustomer, customer, topUp, getCustomer, balance, hasBalance, putService, service, change, services, book, order, read, list, load, receive, progress, cancel, received, ready, collected, untilReady, untilCollected, freeDay, sales, cleanUp };
}

function amounts(o, total, charged, what) {
  eq(intField(o, 'total_minor', what), total, `${what}: total_minor`);
  eq(intField(o, 'charged_minor', what), charged, `${what}: charged_minor`);
}
function hasLines(o, expected, what) {
  ok(Array.isArray(o.lines), `${what}: lines`);
  eq(o.lines.length, expected.length, `${what}: number of lines`);
  for (const [code, quantity, price] of expected) {
    const line = o.lines.find((l) => l?.code === code);
    ok(line, `${what}: a line is missing`);
    eq(line.quantity, quantity, `${what}: quantity`);
    eq(line.price_minor, price, `${what}: price of a line`);
  }
  eq(o.pieces, expected.reduce((s, l) => s + l[1], 0), `${what}: pieces`);
}
const difference = (before, after) => after.map((v, i) => v - before[i]).join(' ');

export const tests = [];
function test(rules, name, fn) {
  tests.push({
    id: `t${String(tests.length + 1).padStart(2, '0')}`, name, rules,
    fn: async (ctx) => { const w = await world(ctx); try { await fn(w); } finally { await w.cleanUp(); } },
  });
}

// ---- The rest of the brief

test([], 'the back office creates staff, and nobody else does', async (w) => {
  const res = await w.req('POST', '/staff', { key: w.admin, body: { name: 'Marta' } });
  const j = good(res, 201, 'create staff');
  ok(j.id !== undefined && j.id !== null, 'staff: id');
  eq(j.name, 'Marta', 'staff: name');
  ok(typeof j.api_key === 'string' && j.api_key, 'staff: api_key');
  const c = await w.customer();
  refused(await w.req('POST', '/staff', { key: w.a.key, body: { name: 'Eva' } }), 'staff creates staff');
  refused(await w.req('POST', '/staff', { key: c.key, body: { name: 'Eva' } }), 'a customer creates staff');
});

test([], 'staff create a customer, who can be read without the key', async (w) => {
  const phone = w.phone();
  const j = good(await w.newCustomer(phone, 'Lucia'), 201, 'create customer');
  ok(typeof j.api_key === 'string' && j.api_key, 'customer: api_key');
  for (const key of [j.api_key, w.a.key, w.admin]) {
    const c = good(await w.getCustomer(j, key), 200, 'read customer');
    ok(sameId(c.id, j.id), 'customer: id');
    eq(c.name, 'Lucia', 'customer: name');
    eq(c.phone, phone, 'customer: phone');
    eq(c.balance_minor, 0, 'customer: balance_minor');
    ok(!('api_key' in c), 'a customer is read without the key');
  }
});

test([], 'a call without a known key is refused', async (w) => {
  const c = await w.customer();
  for (const key of [null, `nobody-${w.tag}`]) {
    refused(await w.getCustomer(c, key), 'read a customer');
    refused(await w.req('GET', '/services', { key }), 'list services');
    refused(await w.req('POST', '/staff', { key, body: { name: 'Eva' } }), 'create staff');
    refused(await w.req('GET', '/reports/sales?month=2031-05', { key }), 'report');
  }
});

test([], 'customers and staff cannot do what is for others', async (w) => {
  const c = await w.customer(5000), code = await w.service(2000), day = await w.freeDay();
  const o = await w.order(c, day, [[code, 1]]);
  refused(await w.topUp(c, 2000, { key: c.key }), 'a customer tops up');
  refused(await w.req('POST', '/customers', { key: c.key, body: { name: 'Eva', phone: w.phone() } }), 'a customer creates a customer');
  refused(await w.putService(code, 1, true, c.key), 'a customer changes a price');
  refused(await w.putService(code, 1, true, w.a.key), 'staff change a price');
  refused(await w.receive(o, day, [[code, 1]], c), 'a customer receives an order');
  await w.received(o, day, [[code, 1]]);
  refused(await w.progress(o, 'ready', day, c), 'a customer marks an order as ready');
  refused(await w.req('GET', '/reports/sales?month=2031-05', { key: w.a.key }), 'staff read the report');
  refused(await w.req('GET', '/reports/sales?month=2031-05', { key: c.key }), 'a customer reads the report');
  await w.hasBalance(c, 3000, 'at the end');
});

test([], 'a customer cannot see or touch what is of another one', async (w) => {
  const c = await w.customer(5000), other = await w.customer(), code = await w.service(2000), day = await w.freeDay();
  const o = await w.order(c, day, [[code, 1]]);
  refused(await w.getCustomer(c, other.key), 'read another customer');
  refused(await w.req('GET', `/orders/${encodeURIComponent(String(o.id))}`, { key: other.key }), 'read the order of another customer');
  refused(await w.cancel(o, other), 'cancel the order of another customer');
  eq((await w.read(o)).status, 'booked', 'status');
});

test([], 'top-ups add to the balance', async (w) => {
  const c = await w.customer();
  const first = good(await w.topUp(c, 5000), 201, 'top-up by staff');
  ok(sameId(first.id, c.id), 'top-up: id');
  eq(first.balance_minor, 5000, 'top-up: balance_minor');
  eq(good(await w.topUp(c, 2500, { key: w.admin }), 201, 'top-up by the back office').balance_minor, 7500, 'second top-up: balance_minor');
  await w.hasBalance(c, 7500, 'after two top-ups');
});

test([], 'services are created, changed and listed', async (w) => {
  const c = await w.customer(), code = `${w.tag}-coat`;
  const made = good(await w.req('PUT', `/services/${code}`, { key: w.admin, body: { name: 'Coat', price_minor: 1200, offered: true } }), 200, 'create service');
  eq(JSON.stringify([made.code, made.name, made.price_minor, made.offered]), JSON.stringify([code, 'Coat', 1200, true]), 'service');
  const changed = good(await w.req('PUT', `/services/${code}`, { key: w.admin, body: { name: 'Long coat', price_minor: 1300, offered: true } }), 200, 'change service');
  eq(changed.price_minor, 1300, 'changed price');
  for (const key of [c.key, w.a.key, w.admin]) {
    const found = (await w.services(key)).filter((s) => s.code === code);
    eq(found.length, 1, 'times that the service is in the list');
    eq(JSON.stringify([found[0].name, found[0].price_minor, found[0].offered]), JSON.stringify(['Long coat', 1300, true]), 'service in the list');
  }
});

test([], 'a customer books an order and pays it from the balance', async (w) => {
  const c = await w.customer(9000), shirt = await w.service(350), coat = await w.service(1200), day = await w.freeDay();
  const o = await w.order(c, day, [[shirt, 2], [coat, 1]]);
  ok(o.id !== undefined && o.id !== null, 'order: id');
  ok(sameId(o.customer_id, c.id), 'order: customer_id');
  eq(o.status, 'booked', 'order: status');
  eq(o.express, false, 'order: express');
  eq(o.drop_off, day, 'order: drop_off');
  ok(/^\d{4}-\d{2}-\d{2}$/.test(o.ready_by), 'order: ready_by');
  eq(o.staff_id, null, 'order: staff_id');
  hasLines(o, [[shirt, 2, 350], [coat, 1, 1200]], 'order');
  amounts(o, 1900, 1900, 'order');
  await w.hasBalance(c, 7100, 'after the booking');
});

test([], 'an express order costs 40% more', async (w) => {
  const c = await w.customer(9000), shirt = await w.service(350), coat = await w.service(1200), day = await w.freeDay({ express: 1 });
  const o = await w.order(c, day, [[shirt, 2], [coat, 1]], { express: true });
  eq(o.express, true, 'order: express');
  amounts(o, 2660, 2660, 'express order');
  await w.hasBalance(c, 6340, 'after the booking');
});

test([], 'orders are read one by one and by day', async (w) => {
  const c = await w.customer(9000), other = await w.customer(9000), code = await w.service(2000);
  const day = await w.freeDay(), another = await w.freeDay({ where: (d) => d !== day });
  const o = await w.order(c, day, [[code, 1]]), theirs = await w.order(other, day, [[code, 2]]), later = await w.order(c, another, [[code, 1]]);
  for (const key of [c.key, w.a.key, w.admin]) {
    const j = await w.read(o, key);
    ok(sameId(j.id, o.id), 'read order: id');
    hasLines(j, [[code, 1, 2000]], 'read order');
  }
  const own = await w.list(day, c.key);
  eq(own.length, 1, 'orders that the customer sees');
  ok(sameId(own[0].id, o.id), 'the customer sees their own order');
  const all = await w.list(day);
  for (const x of [o, theirs]) ok(all.some((y) => sameId(x.id, y.id)), 'staff see the orders of everybody');
  ok(!all.some((y) => sameId(later.id, y.id)), 'an order of another day is not in the list');
});

test([], 'receiving an order charges or gives back the difference', async (w) => {
  const c = await w.customer(12000), code = await w.service(1000), coat = await w.service(1700), day = await w.freeDay();
  const up = await w.order(c, day, [[code, 2]]), down = await w.order(c, day, [[code, 5]]);
  await w.hasBalance(c, 5000, 'after two bookings');
  const more = await w.received(up, day, [[code, 3], [coat, 1]]);
  eq(more.status, 'received', 'status');
  ok(sameId(more.staff_id, w.a.id), 'staff_id');
  hasLines(more, [[code, 3, 1000], [coat, 1, 1700]], 'received order');
  amounts(more, 4700, 4700, 'received order');
  await w.hasBalance(c, 2300, 'after bringing more');
  amounts(await w.received(down, day, [[code, 2]]), 2000, 2000, 'order with less');
  await w.hasBalance(c, 5300, 'after bringing less');
});

test([], 'an order goes through all its steps', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay();
  const o = await w.order(c, day, [[code, 1]]);
  await w.received(o, day, [[code, 1]]);
  const ready = await w.ready(o, day);
  eq(ready.status, 'ready', 'status');
  ok(sameId(ready.staff_id, w.b.id), 'staff_id when it is ready');
  const done = await w.collected(o, day, await w.staff());
  eq(done.status, 'collected', 'status');
  ok(!sameId(done.staff_id, w.b.id) && done.staff_id !== null, 'staff_id when it is collected');
  const j = await w.read(o);
  eq(j.status, 'collected', 'status when it is read');
  amounts(j, 2000, 2000, 'collected order');
  await w.hasBalance(c, 7000, 'at the end');
});

test([], 'a booked order is cancelled well before its day', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay({ from: 3 });
  for (const who of [c, w.a]) {
    const o = await w.order(c, day, [[code, 1]]);
    await w.hasBalance(c, 7000, 'after the booking');
    const j = good(await w.cancel(o, who), 200, 'cancel');
    eq(j.status, 'cancelled', 'status');
    eq(j.charged_minor, 0, 'charged_minor');
    await w.hasBalance(c, 9000, 'after the cancellation');
    eq((await w.read(o)).status, 'cancelled', 'status when it is read');
  }
});

test([], 'the report adds up the orders of a month', async (w) => {
  await awayFromMidnight();
  const day = await w.freeDay({ from: 0, to: 1 }), month = day.slice(0, 7);
  const c = await w.customer(9000), code = await w.service(1000);
  const before = await w.sales(month);
  await w.untilCollected(c, day, [[code, 2]]);
  await w.untilCollected(c, day, [[code, 3]]);
  eq(difference(before, await w.sales(month)), '2 5 5000', 'what two orders add to the report');
});

test([], 'the shop is closed on Sunday', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000);
  const day = await w.freeDay({ where: (d) => weekday(d) === SAT, to: 27 });
  refused(await w.book(c, plus(day, 1), [[code, 1]]), 'drop off on a Sunday');
  const o = await w.order(c, day, [[code, 1]]);
  refused(await w.receive(o, plus(day, 1), [[code, 1]]), 'receive on a Sunday');
  await w.received(o, day, [[code, 1]]);
  refused(await w.progress(o, 'ready', plus(day, 1)), 'ready on a Sunday');
  await w.ready(o, day);
  refused(await w.progress(o, 'collected', plus(day, 1)), 'collected on a Sunday');
  await w.collected(o, day);
  await w.hasBalance(c, 7000, 'at the end');
});

// ---- One rule each

test(['r01'], 'a phone belongs to one customer', async (w) => {
  const phone = w.phone();
  good(await w.newCustomer(phone), 201, 'first customer');
  refused(await w.newCustomer(phone), 'the same phone');
  refused(await w.newCustomer(`${phone.slice(0, 3)} ${phone.slice(3, 6)} ${phone.slice(6)}`), 'the same phone with spaces');
  const spaced = w.phone();
  good(await w.newCustomer(`${spaced.slice(0, 4)} ${spaced.slice(4)}`), 201, 'another phone, with spaces');
  refused(await w.newCustomer(spaced), 'that phone without spaces');
});

test(['r02'], 'what is of another customer does not exist', async (w) => {
  const c = await w.customer(5000), other = await w.customer(), code = await w.service(2000), day = await w.freeDay();
  const o = await w.order(c, day, [[code, 1]]);
  eq((await w.getCustomer(c, other.key)).status, 404, 'read another customer');
  eq((await w.req('GET', `/orders/${encodeURIComponent(String(o.id))}`, { key: other.key })).status, 404, 'read the order of another customer');
  eq((await w.cancel(o, other)).status, 404, 'cancel the order of another customer');
});

test(['r03'], 'customers do not see the services that are not offered', async (w) => {
  const c = await w.customer(), on = await w.service(2000), hidden = await w.service(2000, false);
  const sees = async (key, code) => (await w.services(key)).some((s) => s.code === code);
  ok(await sees(c.key, on), 'the customer sees a service that is offered');
  ok(!(await sees(c.key, hidden)), 'the customer does not see the other one');
  ok(await sees(w.a.key, hidden) && await sees(w.admin, hidden), 'staff and admin see both');
});

test(['r04'], 'a service that is not offered cannot be added', async (w) => {
  const c = await w.customer(9000), on = await w.service(2000), gone = await w.service(2000, false), day = await w.freeDay();
  refused(await w.book(c, day, [[on, 1], [gone, 1]]), 'book it');
  const o = await w.order(c, day, [[on, 1]]);
  refused(await w.receive(o, day, [[on, 1], [gone, 1]]), 'add it at the counter');
  await w.hasBalance(c, 7000, 'after the refusals');
  await w.received(o, day, [[on, 1]]);
});

test(['r04'], 'an order goes on with a service that is not offered any more', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay();
  const o = await w.order(c, day, [[code, 1]]);
  await w.change(code, 2000, false);
  hasLines(await w.received(o, day, [[code, 1]]), [[code, 1, 2000]], 'received order');
  await w.ready(o, day);
  await w.collected(o, day);
});

test(['r05'], 'a line keeps the price of the booking', async (w) => {
  const c = await w.customer(9000), old = await w.service(1000), added = await w.service(900), day = await w.freeDay();
  const o = await w.order(c, day, [[old, 2]]);
  await w.change(old, 1300);
  await w.change(added, 1100);
  const read = await w.read(o);
  hasLines(read, [[old, 2, 1000]], 'order after the change');
  amounts(read, 2000, 2000, 'order after the change');
  const j = await w.received(o, day, [[old, 3], [added, 1]]);
  hasLines(j, [[old, 3, 1000], [added, 1, 1100]], 'received order');
  amounts(j, 4100, 4100, 'received order');
  await w.hasBalance(c, 4900, 'at the end');
});

test(['r06'], 'the smallest top-up', async (w) => {
  const c = await w.customer();
  refused(await w.topUp(c, 999), 'a top-up of 999');
  refused(await w.topUp(c, 999, { key: w.admin }), 'a top-up of 999 by the back office');
  await w.hasBalance(c, 0, 'after the refusals');
  good(await w.topUp(c, 1000), 201, 'a top-up of 1000');
  await w.hasBalance(c, 1000, 'at the end');
});

test(['r07'], 'the biggest top-up that staff can record', async (w) => {
  const c = await w.customer(), other = await w.customer();
  refused(await w.topUp(c, 20001), 'a top-up of 20001 by staff');
  await w.hasBalance(c, 0, 'after the refusal');
  good(await w.topUp(c, 20000), 201, 'a top-up of 20000 by staff');
  good(await w.topUp(other, 20001, { key: w.admin }), 201, 'a top-up of 20001 by the back office');
});

test(['r08'], 'a big top-up adds a gift', async (w) => {
  const c = await w.customer(), other = await w.customer();
  eq(good(await w.topUp(c, 10000), 201, 'a top-up of 10000').balance_minor, 11000, 'balance after 10000');
  good(await w.topUp(c, 15000, { key: w.admin }), 201, 'a top-up of 15000');
  await w.hasBalance(c, 27500, 'after 15000 more');
  good(await w.topUp(other, 9990), 201, 'a top-up of 9990');
  await w.hasBalance(other, 9990, 'after 9990');
});

test(['r09'], 'a top-up cannot leave too much balance', async (w) => {
  const c = await w.customer(45000);
  refused(await w.topUp(c, 5001), 'a top-up up to 50001');
  refused(await w.topUp(c, 5001, { key: w.admin }), 'a top-up up to 50001 by the back office');
  await w.hasBalance(c, 45000, 'after the refusals');
  good(await w.topUp(c, 5000), 201, 'a top-up up to 50000');
  await w.hasBalance(c, 50000, 'at the end');
});

test(['r09'], 'what is given back can take the balance over the limit', async (w) => {
  const c = await w.customer(45000), code = await w.service(3000), day = await w.freeDay({ from: 3 });
  const o = await w.order(c, day, [[code, 1]]);
  good(await w.topUp(c, 8000), 201, 'a top-up up to 50000');
  good(await w.cancel(o), 200, 'cancel');
  await w.hasBalance(c, 53000, 'after the cancellation');
  refused(await w.topUp(c, 1000), 'one more top-up');
});

test(['r10'], 'a new customer cannot book without balance', async (w) => {
  const c = await w.customer(4000), code = await w.service(2000), dear = await w.service(2001), day = await w.freeDay();
  await w.order(c, day, [[code, 1]]);
  refused(await w.book(c, day, [[dear, 1]]), 'book one cent too much');
  await w.hasBalance(c, 2000, 'after the refusal');
  eq((await w.list(day, c.key)).length, 1, 'orders of the customer');
  await w.order(c, day, [[code, 1]]);
  await w.hasBalance(c, 0, 'at the end');
});

test(['r10'], 'a receipt that the balance does not cover changes nothing', async (w) => {
  const c = await w.customer(3000), code = await w.service(2000), day = await w.freeDay();
  const o = await w.order(c, day, [[code, 1]]);
  refused(await w.receive(o, day, [[code, 2]]), 'receive more than the balance covers');
  const j = await w.read(o);
  eq(j.status, 'booked', 'status after the refusal');
  hasLines(j, [[code, 1, 2000]], 'order after the refusal');
  await w.hasBalance(c, 1000, 'after the refusal');
  await w.received(o, day, [[code, 1]]);
});

test(['r10'], 'a customer with a collected order can go a little below zero', async (w) => {
  const c = await w.customer(5000), code = await w.service(2000), exact = await w.service(5000), dear = await w.service(5001), day = await w.freeDay();
  await w.untilCollected(c, day, [[code, 1]]);
  refused(await w.book(c, day, [[dear, 1]]), 'book down to -2001');
  await w.hasBalance(c, 3000, 'after the refusal');
  await w.order(c, day, [[exact, 1]]);
  await w.hasBalance(c, -2000, 'at the end');
});

test(['r11'], 'a repeated top-up counts once', async (w) => {
  const c = await w.customer(), other = await w.customer(), idem = randomUUID();
  const first = good(await w.topUp(c, 2000, { idem }), 201, 'first top-up');
  good(await w.topUp(c, 3000), 201, 'a top-up with another key');
  const again = await w.topUp(c, 2000, { idem });
  ok(again.status === 200 || again.status === 201, 'the repeated call works');
  eq(again.json?.balance_minor, first.balance_minor, 'balance in the repeated answer');
  await w.hasBalance(c, 5000, 'after the repeated call');
  good(await w.topUp(other, 4000, { key: w.b.key, idem }), 201, 'the same key from another caller');
  await w.hasBalance(other, 4000, 'of the other customer');
});

test(['r11'], 'a repeated order is booked once', async (w) => {
  const c = await w.customer(9000), other = await w.customer(9000), code = await w.service(2000), day = await w.freeDay(), idem = randomUUID();
  const first = await w.order(c, day, [[code, 1]], { idem });
  const again = await w.book(c, day, [[code, 1]], { idem });
  ok(again.status === 200 || again.status === 201, 'the repeated call works');
  ok(sameId(again.json?.id, first.id), 'the repeated answer has the same order');
  await w.hasBalance(c, 7000, 'after the repeated call');
  eq((await w.list(day, c.key)).length, 1, 'orders of the customer');
  const theirs = await w.order(other, day, [[code, 1]], { idem });
  ok(!sameId(theirs.id, first.id), 'the same key from another caller books another order');
  await w.hasBalance(other, 7000, 'of the other customer');
});

test(['r12'], 'the first and the last day to drop off', async (w) => {
  await awayFromMidnight();
  const c = await w.customer(9000), code = await w.service(2000), now = today();
  const step = (from, by) => (sunday(plus(now, from)) ? plus(now, from + by) : plus(now, from));
  refused(await w.book(c, step(-1, -1), [[code, 1]]), 'a day that has passed');
  refused(await w.book(c, step(31, 1), [[code, 1]]), 'more than 30 days ahead');
  await w.hasBalance(c, 9000, 'after the refusals');
  await w.order(c, step(0, 1), [[code, 1]]);
  await w.order(c, step(30, -1), [[code, 1]]);
});

test(['r13'], 'the most pieces that can be booked', async (w) => {
  const c = await w.customer(9000), code = await w.service(100), other = await w.service(100), day = await w.freeDay({ pieces: 50 });
  refused(await w.book(c, day, [[code, 41]]), 'book 41 pieces');
  refused(await w.book(c, day, [[code, 21], [other, 20]]), 'book 41 pieces of two services');
  await w.hasBalance(c, 9000, 'after the refusals');
  await w.order(c, day, [[code, 20], [other, 20]]);
});

test(['r13'], 'the most pieces that can be received', async (w) => {
  const c = await w.customer(9000), code = await w.service(100), day = await w.freeDay({ pieces: 50 });
  const o = await w.order(c, day, [[code, 2]]);
  refused(await w.receive(o, day, [[code, 41]]), 'receive 41 pieces');
  eq((await w.read(o)).status, 'booked', 'status after the refusal');
  await w.received(o, day, [[code, 40]]);
});

// Books until the day has 100 pieces, `last` of them in the last order. Answers that order.
async function fill(w, c, code, day, last) {
  for (let left = 100 - last - (await w.load(day)).pieces; left > 0;) {
    const q = Math.min(left, 40);
    await w.order(c, day, [[code, q]]);
    left -= q;
  }
  refused(await w.book(c, day, [[code, last + 1]]), 'one piece more than the day takes');
  return w.order(c, day, [[code, last]]);
}

test(['r14'], 'a day takes a number of pieces', async (w) => {
  const c = await w.customer(27000), code = await w.service(100), day = await w.freeDay({ pieces: 40 });
  const last = await fill(w, c, code, day, 20);
  refused(await w.book(c, day, [[code, 1]]), 'book on a full day');
  good(await w.cancel(last), 200, 'cancel');
  await w.order(c, day, [[code, 20]]);
});

test(['r14'], 'the counter takes more pieces on a full day', async (w) => {
  const c = await w.customer(27000), code = await w.service(100), day = await w.freeDay({ pieces: 40 });
  const last = await fill(w, c, code, day, 2);
  eq((await w.received(last, day, [[code, 5]])).pieces, 5, 'pieces received');
  refused(await w.book(c, day, [[code, 1]]), 'book on a full day');
});

test(['r15'], 'a day takes a number of express orders', async (w) => {
  const c = await w.customer(27000), code = await w.service(2000), day = await w.freeDay({ express: 2 });
  let last;
  for (let n = (await w.load(day)).express; n < 5; n++) last = await w.order(c, day, [[code, 1]], { express: true });
  refused(await w.book(c, day, [[code, 1]], { express: true }), 'one express order more');
  await w.order(c, day, [[code, 1]]);
  good(await w.cancel(last), 200, 'cancel');
  await w.order(c, day, [[code, 1]], { express: true });
});

test(['r16'], 'two lines of the same service are one', async (w) => {
  const c = await w.customer(9000), code = await w.service(1000), other = await w.service(1100), day = await w.freeDay();
  const o = await w.order(c, day, [[code, 1], [other, 1], [code, 2]]);
  hasLines(o, [[code, 3, 1000], [other, 1, 1100]], 'booked order');
  amounts(o, 4100, 4100, 'booked order');
  hasLines(await w.received(o, day, [[code, 1], [code, 1]]), [[code, 2, 1000]], 'received order');
});

test(['r17'], 'the day when an order has to be ready', async (w) => {
  const c = await w.customer(18000), code = await w.service(2000);
  const mon = await w.freeDay({ where: (d) => weekday(d) === MON }), fri = await w.freeDay({ where: (d) => weekday(d) === FRI }), sat = await w.freeDay({ express: 1, where: (d) => weekday(d) === SAT });
  const early = await w.order(c, mon, [[code, 1]]), normal = await w.order(c, fri, [[code, 1]]), express = await w.order(c, sat, [[code, 1]], { express: true });
  eq(early.ready_by, plus(mon, 3), 'ready_by of an order for Monday');
  eq(normal.ready_by, plus(fri, 4), 'ready_by of an order for Friday');
  eq(express.ready_by, plus(sat, 2), 'ready_by of an express order for Saturday');
  eq((await w.received(normal, plus(fri, 1), [[code, 1]])).ready_by, plus(fri, 5), 'ready_by of an order received on Saturday');
  eq((await w.received(express, plus(sat, 2), [[code, 1]])).ready_by, plus(sat, 3), 'ready_by of an express order received on Monday');
});

test(['r18'], 'an order with many pieces is cheaper', async (w) => {
  const c = await w.customer(18000), code = await w.service(300), day = await w.freeDay({ pieces: 30 });
  amounts(await w.order(c, day, [[code, 9]]), 2700, 2700, 'order of 9 pieces');
  const o = await w.order(c, day, [[code, 10]]);
  amounts(o, 2700, 2700, 'order of 10 pieces');
  amounts(await w.received(o, day, [[code, 9]]), 2700, 2700, 'order received with 9 pieces');
  const other = await w.order(c, day, [[code, 8]]);
  amounts(await w.received(other, day, [[code, 12]]), 3240, 3240, 'order received with 12 pieces');
});

test(['r18'], 'the discount comes before the express price', async (w) => {
  const c = await w.customer(9000), code = await w.service(300), day = await w.freeDay({ pieces: 20, express: 1 });
  amounts(await w.order(c, day, [[code, 10]], { express: true }), 3780, 3780, 'express order of 10 pieces');
  await w.hasBalance(c, 5220, 'after the booking');
});

test(['r19'], 'the smallest total', async (w) => {
  const c = await w.customer(9000), code = await w.service(350), half = await w.service(1000), over = await w.service(1510), day = await w.freeDay({ express: 1 });
  const o = await w.order(c, day, [[code, 1]]);
  amounts(o, 1500, 1500, 'a small order');
  await w.hasBalance(c, 7500, 'after a small order');
  amounts(await w.order(c, day, [[half, 1]], { express: true }), 1500, 1500, 'a small express order');
  amounts(await w.order(c, day, [[over, 1]]), 1510, 1510, 'an order over the smallest total');
  amounts(await w.received(o, day, [[code, 2]]), 1500, 1500, 'a small order when it is received');
});

test(['r20'], 'a percentage goes to the nearest cent', async (w) => {
  const c = await w.customer(9000), up = await w.service(1504), down = await w.service(1503), day = await w.freeDay({ express: 2 });
  amounts(await w.order(c, day, [[up, 1]], { express: true }), 2106, 2106, 'express order of 1504');
  amounts(await w.order(c, day, [[down, 1]], { express: true }), 2104, 2104, 'express order of 1503');
  await w.hasBalance(c, 4790, 'at the end');
});

test(['r21'], 'the days when an order can be received', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay({ from: 4, offsets: [-1, 7, 8] });
  const o = await w.order(c, day, [[code, 1]]);
  refused(await w.receive(o, plus(day, -1), [[code, 1]]), 'receive on the day before');
  refused(await w.receive(o, plus(day, 8), [[code, 1]]), 'receive 8 days later');
  eq((await w.read(o)).status, 'booked', 'status after the refusals');
  await w.received(o, plus(day, 7), [[code, 1]]);
  await w.received(await w.order(c, day, [[code, 1]]), day, [[code, 1]]);
});

test(['r22'], 'no step is skipped, undone or repeated', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay(), lines = [[code, 1]];
  const o = await w.order(c, day, lines);
  refused(await w.progress(o, 'ready', day), 'booked to ready');
  refused(await w.progress(o, 'collected', day), 'booked to collected');
  await w.received(o, day, lines);
  refused(await w.receive(o, day, lines), 'received twice');
  refused(await w.progress(o, 'collected', day), 'received to collected');
  await w.ready(o, day);
  refused(await w.progress(o, 'ready', day), 'ready twice');
  refused(await w.receive(o, day, lines), 'ready to received');
  await w.collected(o, day);
  refused(await w.progress(o, 'collected', day), 'collected twice');
  refused(await w.progress(o, 'ready', day), 'collected to ready');
  eq((await w.read(o)).status, 'collected', 'status at the end');
  await w.hasBalance(c, 7000, 'at the end');
});

test(['r22'], 'two people record the same step at once', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay(), third = await w.staff();
  const o = await w.order(c, day, [[code, 1]]);
  const one = (list, what) => eq(list.filter((r) => r.status === 200).length, 1, `${what}: calls that worked`);
  one(await Promise.all([w.a, w.a, w.a].map((who) => w.receive(o, day, [[code, 2]], who))), 'receive');
  await w.hasBalance(c, 5000, 'after the receipt');
  one(await Promise.all([w.b, third, w.b].map((who) => w.progress(o, 'ready', day, who))), 'ready');
  one(await Promise.all([w.b, third, w.a].map((who) => w.progress(o, 'collected', day, who))), 'collected');
});

test(['r23'], 'a step is not earlier than the step before', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay({ offsets: [1, 2, 3] });
  const o = await w.order(c, day, [[code, 1]]);
  await w.received(o, plus(day, 2), [[code, 1]]);
  refused(await w.progress(o, 'ready', plus(day, 1)), 'ready before it was received');
  await w.ready(o, plus(day, 2));
  refused(await w.progress(o, 'collected', plus(day, 1)), 'collected before it was ready');
  await w.collected(o, plus(day, 2));
});

test(['r24'], 'another member of staff marks the order as ready', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay();
  const o = await w.order(c, day, [[code, 1]]);
  await w.received(o, day, [[code, 1]], w.a);
  refused(await w.progress(o, 'ready', day, w.a), 'ready by the one who received it');
  eq((await w.read(o)).status, 'received', 'status after the refusal');
  await w.ready(o, day, w.b);
});

test(['r25'], 'a late order gives money back', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay({ offsets: [20] });
  const late = await w.order(c, day, [[code, 1]]), inTime = await w.order(c, day, [[code, 1]]);
  await w.received(late, day, [[code, 1]]);
  await w.received(inTime, day, [[code, 1]]);
  eq((await w.ready(inTime, day)).charged_minor, 2000, 'charged_minor of an order in time');
  await w.hasBalance(c, 5000, 'after an order in time');
  eq((await w.ready(late, plus(day, 20))).charged_minor, 1600, 'charged_minor of a late order');
  await w.hasBalance(c, 5400, 'after a late order');
});

test(['r26'], 'keeping clean clothes for long has a price', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay({ offsets: [30, 31, 33] });
  const [free, one, three] = [await w.untilReady(c, day, [[code, 1]]), await w.untilReady(c, day, [[code, 1]]), await w.untilReady(c, day, [[code, 1]])];
  amounts(await w.collected(free, plus(day, 30)), 2000, 2000, 'collected after 30 days');
  await w.hasBalance(c, 3000, 'after 30 days');
  amounts(await w.collected(one, plus(day, 31)), 2000, 2100, 'collected after 31 days');
  amounts(await w.collected(three, plus(day, 33)), 2000, 2300, 'collected after 33 days');
  await w.hasBalance(c, 2600, 'at the end');
});

test(['r27'], 'clothes that nobody collects go to charity', async (w) => {
  const c = await w.customer(18000), code = await w.service(2000), day = await w.freeDay({ offsets: [90, 91] });
  const o = await w.untilReady(c, day, [[code, 1]]);
  refused(await w.progress(o, 'collected', plus(day, 91)), 'collect after 91 days');
  eq((await w.read(o)).status, 'ready', 'status after the refusal');
  await w.hasBalance(c, 16000, 'after the refusal');
  await w.collected(o, plus(day, 90));
});

test(['r28'], 'every fifth collected order has a prize', async (w) => {
  const c = await w.customer(27000), code = await w.service(2000);
  for (let n = 1; n <= 10; n++) {
    const o = await w.untilCollected(c, await w.freeDay(), [[code, 1]]);
    eq(o.charged_minor, 2000, `charged_minor of order ${n}`);
    await w.hasBalance(c, 27000 - 2000 * n + 500 * Math.floor(n / 5), `after ${n} collected orders`);
  }
});

test(['r29'], 'a received order cannot be cancelled', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay();
  const o = await w.order(c, day, [[code, 1]]);
  const both = async (what) => { refused(await w.cancel(o, c), `the customer cancels a ${what} order`); refused(await w.cancel(o, w.a), `staff cancel a ${what} order`); };
  await w.received(o, day, [[code, 1]]);
  await both('received');
  await w.ready(o, day);
  await both('ready');
  await w.collected(o, day);
  await both('collected');
  await w.hasBalance(c, 7000, 'at the end');
});

// On a Sunday no order for today can exist, so the second half of this test only runs on the other days.
test(['r30'], 'what a cancellation gives back', async (w) => {
  await awayFromMidnight();
  const c = await w.customer(9000), code = await w.service(2000), later = await w.freeDay({ from: 3 });
  good(await w.cancel(await w.order(c, later, [[code, 1]]), c), 200, 'the customer cancels before the day');
  await w.hasBalance(c, 9000, 'after cancelling before the day');
  if (sunday(today())) return;
  good(await w.cancel(await w.order(c, today(), [[code, 1]]), w.a), 200, 'staff cancel on the day');
  await w.hasBalance(c, 9000, 'after staff cancel on the day');
  eq(good(await w.cancel(await w.order(c, today(), [[code, 1]]), c), 200, 'the customer cancels on the day').charged_minor, 1000, 'charged_minor');
  await w.hasBalance(c, 8000, 'after the customer cancels on the day');
});

test(['r31'], 'express orders come first in the list', async (w) => {
  const c = await w.customer(18000), code = await w.service(2000), day = await w.freeDay({ express: 2 });
  const made = [];
  for (const express of [false, true, false, true]) made.push(await w.order(c, day, [[code, 1]], { express }));
  const expected = [1, 3, 0, 2].map((i) => String(made[i].id)).join(' ');
  for (const key of [w.a.key, c.key]) {
    const ids = (await w.list(day, key)).map((o) => String(o.id)).filter((id) => made.some((o) => sameId(o.id, id)));
    eq(ids.join(' '), expected, 'order of the list');
  }
});

test(['r32'], 'the list leaves out the cancelled orders', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay({ from: 3 });
  const kept = await w.order(c, day, [[code, 1]]), gone = await w.order(c, day, [[code, 1]]);
  good(await w.cancel(gone), 200, 'cancel');
  for (const key of [w.a.key, c.key]) {
    const list = await w.list(day, key);
    ok(list.some((o) => sameId(o.id, kept.id)), 'the other order is in the list');
    ok(!list.some((o) => sameId(o.id, gone.id)), 'the cancelled order is not in the list');
  }
  eq((await w.read(gone, c.key)).status, 'cancelled', 'status when it is read');
});

test(['r33'], 'customers do not see who handled their order', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay();
  const o = await w.order(c, day, [[code, 1]]);
  await w.received(o, day, [[code, 1]]);
  const seen = async (key) => [await w.read(o, key), (await w.list(day, key)).find((x) => sameId(x.id, o.id))].map((x) => x?.staff_id);
  for (const id of await seen(c.key)) eq(id, null, 'staff_id for the customer');
  for (const id of await seen(w.a.key)) ok(sameId(id, w.a.id), 'staff_id for staff');
});

test(['r34'], 'the report covers what was collected in the month', async (w) => {
  const month = (day) => day.slice(0, 7);
  const day = await w.freeDay({ offsets: [28], where: (d) => month(d) !== month(plus(d, 28)) }), end = plus(day, 28);
  const c = await w.customer(18000), code = await w.service(1000), lines = [[code, 2]];
  const first = await w.sales(month(day)), second = await w.sales(month(end));
  const o = await w.untilReady(c, day, lines);
  await w.untilReady(c, day, lines);
  await w.received(await w.order(c, day, lines), day, lines);
  good(await w.cancel(await w.order(c, day, lines)), 200, 'cancel');
  await w.order(c, day, lines);
  await w.collected(o, end);
  eq(difference(first, await w.sales(month(day))), '0 0 0', 'what is added to the month of the drop-off');
  eq(difference(second, await w.sales(month(end))), '1 2 2000', 'what is added to the month of the collection');
});

// ---- Two rules that meet

test(['r08', 'r09'], 'the gift counts for the biggest balance', async (w) => {
  const c = await w.customer(36000);
  refused(await w.topUp(c, 13000), 'a top-up up to 50300 with its gift');
  await w.hasBalance(c, 36000, 'after the refusal');
});

test(['r10', 'r26'], 'a collection that the balance does not cover is refused', async (w) => {
  const c = await w.customer(2000), code = await w.service(2000), day = await w.freeDay({ offsets: [31] });
  const o = await w.untilReady(c, day, [[code, 1]]);
  refused(await w.progress(o, 'collected', plus(day, 31)), 'collect without balance');
  eq((await w.read(o)).status, 'ready', 'status after the refusal');
  await w.hasBalance(c, 0, 'after the refusal');
  good(await w.topUp(c, 1000), 201, 'top-up');
  await w.collected(o, plus(day, 31));
  await w.hasBalance(c, 900, 'at the end');
});

test(['r17', 'r25'], 'an order is late from the day after its ready_by', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay({ where: (d) => weekday(d) === FRI });
  const inTime = await w.order(c, day, [[code, 1]]), late = await w.order(c, day, [[code, 1]]);
  for (const o of [inTime, late]) await w.received(o, day, [[code, 1]]);
  eq((await w.ready(inTime, plus(day, 4))).charged_minor, 2000, 'charged_minor of an order ready on Tuesday');
  eq((await w.ready(late, plus(day, 5))).charged_minor, 1600, 'charged_minor of an order ready on Wednesday');
});

test(['r18', 'r19'], 'the smallest total comes after the discount', async (w) => {
  const c = await w.customer(9000), code = await w.service(160), day = await w.freeDay({ pieces: 20 });
  amounts(await w.order(c, day, [[code, 10]]), 1500, 1500, 'order of 10 pieces');
});

test(['r18', 'r20'], 'each percentage is rounded on its own', async (w) => {
  const c = await w.customer(9000), code = await w.service(333), other = await w.service(338), day = await w.freeDay({ pieces: 20, express: 1 });
  amounts(await w.order(c, day, [[code, 9], [other, 1]], { express: true }), 4201, 4201, 'express order of 10 pieces');
});

test(['r20', 'r25'], 'what a late order gives back is rounded', async (w) => {
  const c = await w.customer(9000), code = await w.service(2003), day = await w.freeDay({ offsets: [20] });
  const o = await w.order(c, day, [[code, 1]]);
  await w.received(o, day, [[code, 1]]);
  eq((await w.ready(o, plus(day, 20))).charged_minor, 1602, 'charged_minor');
  await w.hasBalance(c, 7398, 'at the end');
});
