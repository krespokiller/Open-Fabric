// The second exam of the laundry service: black-box HTTP tests of what any sound service does, whatever its design.
// Where the brief leaves freedom, every sound answer passes; what counts is the state at the end, read by the API.
import { randomInt, randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const DAY = 86400000;
const PATIENCE = 30000;
const plus = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const sunday = (day) => new Date(`${day}T00:00:00Z`).getUTCDay() === 0;
const path = (id) => encodeURIComponent(String(id));
const lines = (list) => list.map(([code, quantity]) => ({ code, quantity }));
const times = (n, make) => Promise.all(Array.from({ length: n }, (_, i) => make(i)));

const good = (res, status, what) => { if (res.status !== status) fail(`${what}: expected HTTP ${status}, got ${res.status}`); return res.json ?? {}; };
const worked = (res) => res.status >= 200 && res.status < 300;
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal, got ${res.status}`);
const answered = (res, what) => ok(res.status < 500, `${what}: expected an answer or a refusal, got ${res.status}`);

// What every test uses. It creates two members of staff, `a` and `b`; `booked` keeps the orders to clean up at the end.
async function world(ctx) {
  const { adminKey: admin } = ctx;
  const req = (method, to, options = {}) => ctx.req(method, to, { timeoutMs: PATIENCE, ...options });
  const tag = `${ctx.prefix}${randomInt(1e6)}`.toLowerCase().replace(/[^a-z0-9]/g, '');
  const booked = [];
  let n = 0;

  async function staff() {
    const j = good(await req('POST', '/staff', { key: admin, body: { name: `Staff ${tag} ${++n}` } }), 201, 'create staff');
    return { id: j.id, key: j.api_key };
  }
  const a = await staff(), b = await staff();
  const phone = () => `7${String(randomInt(1e11)).padStart(11, '0')}`;
  const newCustomer = (body) => req('POST', '/customers', { key: a.key, body });
  const topUp = (c, amount, { key = a.key, idem = randomUUID() } = {}) => req('POST', `/customers/${path(c.id)}/top-ups`, { key, body: { amount_minor: amount }, headers: { 'Idempotency-Key': idem } });
  // Cash comes in top-ups of 9000 at most, so that no gift matters.
  async function customer(funds = 0) {
    const tel = phone();
    const j = good(await newCustomer({ name: `Customer ${tag} ${++n}`, phone: tel }), 201, 'create customer');
    const c = { id: j.id, key: j.api_key, phone: tel };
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

  const putService = (code, body, key = admin) => req('PUT', `/services/${path(code)}`, { key, body });
  async function service(price, offered = true) {
    const code = `${tag}-${++n}`;
    good(await putService(code, { name: `Service ${code}`, price_minor: price, offered }), 200, 'create service');
    return code;
  }
  async function findService(code) {
    const { services } = good(await req('GET', '/services', { key: admin }), 200, 'list services');
    ok(Array.isArray(services), 'services must be a list');
    return services.find((s) => s.code === code);
  }

  async function post(key, body, idem = randomUUID()) {
    const res = await req('POST', '/orders', { key, body, headers: { 'Idempotency-Key': idem } });
    if (worked(res) && res.json?.id !== undefined) booked.push(res.json.id);
    return res;
  }
  const book = (c, day, list, { express = false, idem } = {}) => post(c.key, { drop_off: day, express, lines: lines(list) }, idem);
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

  async function load(day) {
    const all = await list(day);
    return { pieces: all.reduce((s, o) => s + o.pieces, 0), express: all.filter((o) => o.express === true).length };
  }
  // An open day to drop off, from two days from now on, with room for the pieces and the express orders of the test.
  async function freeDay({ pieces = 10, express = 0, not = [], offsets = [] } = {}) {
    const start = new Date(Date.now()).toISOString().slice(0, 10);
    const days = [];
    for (let i = 2; i <= 28; i++) days.push(plus(start, i));
    const fit = days.filter((d) => !not.includes(d) && !sunday(d) && offsets.every((k) => !sunday(plus(d, k))));
    const first = randomInt(fit.length);
    for (let i = 0; i < fit.length; i++) {
      const day = fit[(first + i) % fit.length];
      const now = await load(day);
      if (now.pieces + pieces <= 100 && now.express + express <= 5) return day;
    }
    return fail('the test found no day with room');
  }
  const cleanUp = async () => { for (const id of new Set(booked)) { try { await cancel({ id }); } catch { /* it only makes room */ } } };

  return { req, admin, tag, a, b, staff, phone, newCustomer, customer, topUp, getCustomer, hasBalance, balance, putService, service, findService, post, book, order, read, list, load, receive, progress, cancel, freeDay, cleanUp };
}

const charged = (orders) => orders.reduce((s, o) => s + intField(o, 'charged_minor', 'order'), 0);

export const tests = [];
function test(kind, name, fn) {
  tests.push({
    id: `h${String(tests.length + 1).padStart(2, '0')}`, name, kind, timeoutMs: 180000,
    fn: async (ctx) => { const w = await world(ctx); try { await fn(w); } finally { await w.cleanUp(); } },
  });
}

// ---- Calls at the same moment

test('together', 'bookings for several days at once do not spend the same money twice', async (w) => {
  const code = await w.service(2000), days = [];
  for (let i = 0; i < 4; i++) days.push(await w.freeDay({ not: days }));
  for (let round = 0; round < 3; round++) {
    const c = await w.customer(3000);
    const won = (await times(8, (i) => w.book(c, days[i % 4], [[code, 1]]))).filter(worked).length;
    eq(won, 1, 'bookings that worked');
    let orders = 0;
    for (const day of days) orders += (await w.list(day, c.key)).length;
    eq(orders, 1, 'orders of the customer');
    await w.hasBalance(c, 1000, 'after the bookings');
  }
});

test('together', 'the last pieces of a day are not sold twice', async (w) => {
  const code = await w.service(100), filler = await w.customer(27000), day = await w.freeDay({ pieces: 20 });
  const people = [];
  for (let i = 0; i < 8; i++) people.push(await w.customer(9000));
  for (let left = 80 - (await w.load(day)).pieces; left > 0; left -= 40) await w.order(filler, day, [[code, Math.min(left, 40)]]);
  for (let round = 0; round < 3; round++) {
    const won = (await Promise.all(people.map((c) => w.book(c, day, [[code, 20]])))).filter(worked);
    ok((await w.load(day)).pieces <= 100, 'the day has more pieces than it takes');
    eq(won.length, 1, 'bookings that worked');
    good(await w.cancel(won[0].json), 200, 'cancel');
  }
});

test('together', 'the last express order of a day is not sold twice', async (w) => {
  const code = await w.service(1500), filler = await w.customer(18000), day = await w.freeDay({ pieces: 20, express: 1 });
  const people = [];
  for (let i = 0; i < 8; i++) people.push(await w.customer(9000));
  for (let n = (await w.load(day)).express; n < 4; n++) await w.order(filler, day, [[code, 1]], { express: true });
  for (let round = 0; round < 3; round++) {
    const won = (await Promise.all(people.map((c) => w.book(c, day, [[code, 1]], { express: true })))).filter(worked);
    ok((await w.load(day)).express <= 5, 'the day has more express orders than it takes');
    eq(won.length, 1, 'bookings that worked');
    good(await w.cancel(won[0].json), 200, 'cancel');
  }
});

test('together', 'no top-up is lost', async (w) => {
  const c = await w.customer();
  let paid = 0;
  for (let round = 0; round < 3; round++) {
    const won = (await times(9, (i) => w.topUp(c, 1000, { key: [w.a.key, w.b.key, w.admin][i % 3] }))).filter(worked).length;
    ok(won > 0, 'no top-up worked');
    paid += won * 1000;
    await w.hasBalance(c, paid, 'after the top-ups');
  }
});

test('together', 'top-ups at once do not go over the biggest balance', async (w) => {
  for (let round = 0; round < 2; round++) {
    const c = await w.customer(45000);
    const won = (await times(8, (i) => w.topUp(c, 3000, { key: i % 2 ? w.admin : w.a.key }))).filter(worked).length;
    eq(won, 1, 'top-ups that worked');
    await w.hasBalance(c, 48000, 'after the top-ups');
  }
});

test('together', 'a phone gets one customer', async (w) => {
  for (let round = 0; round < 3; round++) {
    const tel = w.phone();
    const forms = [tel, `${tel.slice(0, 3)} ${tel.slice(3)}`, `${tel.slice(0, 6)} ${tel.slice(6)}`, `${tel.slice(0, 3)} ${tel.slice(3, 6)} ${tel.slice(6)}`];
    const won = (await times(8, (i) => w.newCustomer({ name: `Twin ${i}`, phone: forms[i % 4] }))).filter(worked).length;
    eq(won, 1, 'customers created with the same phone');
    refused(await w.newCustomer({ name: 'Twin', phone: tel }), 'the same phone later');
  }
});

test('together', 'an order cancelled by several at once gives the money back once', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay();
  for (let round = 0; round < 4; round++) {
    const o = await w.order(c, day, [[code, 1]]);
    const all = await times(8, (i) => w.cancel(o, i % 2 ? c : w.a));
    ok(all.some(worked), 'no cancellation worked');
    eq((await w.read(o)).status, 'cancelled', 'status');
    await w.hasBalance(c, 9000, 'after the cancellations');
  }
});

test('together', 'an order is received or cancelled, not both', async (w) => {
  const c = await w.customer(18000), code = await w.service(2000), day = await w.freeDay({ pieces: 20 });
  let left = 18000;
  for (let round = 0; round < 6; round++) {
    const o = await w.order(c, day, [[code, 1]]);
    const kinds = Array.from({ length: 8 }, (_, i) => ((i + round) % 2 ? 'receive' : 'cancel'));
    // A call without a body gets there sooner, so in half of the rounds the cancellations leave a little later.
    const late = async (ms) => { if (ms) await new Promise((r) => setTimeout(r, ms)); return w.cancel(o, c); };
    const all = await Promise.all(kinds.map((k, i) => (k === 'receive' ? w.receive(o, day, [[code, 1]]) : late(round % 2 ? round * (2 + i) : 0))));
    const won = (kind) => all.some((res, i) => kinds[i] === kind && worked(res));
    ok(won('receive') !== won('cancel'), 'one of the two has to work, and only one');
    eq((await w.read(o)).status, won('receive') ? 'received' : 'cancelled', 'status');
    if (won('receive')) left -= 2000;
    await w.hasBalance(c, left, 'after the calls');
  }
});

test('together', 'the prize of every fifth order comes once when many are collected', async (w) => {
  const code = await w.service(1500);
  for (let round = 0; round < 2; round++) {
    const c = await w.customer(18000), day = await w.freeDay({ pieces: 12 }), orders = [];
    for (let i = 0; i < 10; i++) {
      const o = await w.order(c, day, [[code, 1]]);
      good(await w.receive(o, day, [[code, 1]]), 200, 'receive');
      good(await w.progress(o, 'ready', day), 200, 'mark as ready');
      orders.push(o);
    }
    await Promise.all(orders.map((o) => w.progress(o, 'collected', day)));
    // A sound service can ask some of them to come back.
    for (const o of orders) if ((await w.read(o)).status !== 'collected') good(await w.progress(o, 'collected', day), 200, 'mark as collected');
    await w.hasBalance(c, 4000, 'after ten collected orders');
  }
});

test('together', 'a late order gives money back once', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay({ offsets: [20] });
  for (let round = 1; round <= 3; round++) {
    const o = await w.order(c, day, [[code, 1]]);
    good(await w.receive(o, day, [[code, 1]]), 200, 'receive');
    const all = await times(8, () => w.progress(o, 'ready', plus(day, 20)));
    ok(all.some(worked), 'no call worked');
    eq((await w.read(o)).charged_minor, 1600, 'charged_minor');
    await w.hasBalance(c, 9000 - 1600 * round, 'after the calls');
  }
});

test('together', 'orders received at once do not spend the same money twice', async (w) => {
  const code = await w.service(1500);
  for (let round = 0; round < 2; round++) {
    const c = await w.customer(10500), day = await w.freeDay({ pieces: 15 }), orders = [];
    for (let i = 0; i < 6; i++) orders.push(await w.order(c, day, [[code, 1]]));
    const won = (await Promise.all(orders.map((o) => w.receive(o, day, [[code, 2]])))).filter(worked).length;
    eq(won, 1, 'receipts that worked');
    const list = await w.list(day, c.key);
    eq(list.filter((o) => o.status === 'received').length, 1, 'received orders');
    eq(charged(list), 10500, 'what the orders have taken');
    await w.hasBalance(c, 0, 'after the receipts');
  }
});

test('together', 'bookings, cancellations and top-ups at once keep the balance right', async (w) => {
  const c = await w.customer(18000), code = await w.service(2000), day = await w.freeDay({ pieces: 20 });
  let paid = 18000;
  for (let round = 0; round < 3; round++) {
    const orders = [];
    for (let i = 0; i < 3; i++) orders.push(await w.order(c, day, [[code, 1]]));
    const all = await Promise.all([0, 1, 2].flatMap((i) => [w.cancel(orders[i], i % 2 ? c : w.a), w.topUp(c, 1000), w.book(c, day, [[code, 1]])]));
    paid += 1000 * all.filter((res, i) => i % 3 === 1 && worked(res)).length;
    const list = await w.list(day, c.key);
    await w.hasBalance(c, paid - charged(list), 'after the calls');
    for (const o of list) good(await w.cancel(o), 200, 'cancel');
    await w.hasBalance(c, paid, 'after cancelling the rest');
  }
});

// ---- The same call again

test('again', 'a top-up sent many times at once counts once', async (w) => {
  const c = await w.customer();
  for (let round = 1; round <= 3; round++) {
    const idem = randomUUID();
    const all = await times(8, () => w.topUp(c, 2000, { idem }));
    ok(all.some(worked), 'no top-up worked');
    await w.hasBalance(c, 2000 * round, 'after the calls');
    answered(await w.topUp(c, 2000, { idem }), 'the same call later');
    await w.hasBalance(c, 2000 * round, 'after the same call later');
  }
});

test('again', 'an order sent many times at once is booked once', async (w) => {
  const c = await w.customer(18000), code = await w.service(2000), day = await w.freeDay();
  for (let round = 1; round <= 3; round++) {
    const idem = randomUUID();
    const all = (await times(8, () => w.book(c, day, [[code, 1]], { idem }))).filter(worked);
    ok(all.length > 0, 'no booking worked');
    eq(new Set(all.map((res) => String(res.json?.id))).size, 1, 'different orders in the answers');
    eq((await w.list(day, c.key)).length, round, 'orders of the customer');
    await w.hasBalance(c, 18000 - 2000 * round, 'after the calls');
  }
});

test('again', 'a key that was used does nothing with another body', async (w) => {
  const c = await w.customer(), code = await w.service(2000), day = await w.freeDay(), first = randomUUID(), second = randomUUID();
  good(await w.topUp(c, 5000, { idem: first }), 201, 'top-up');
  answered(await w.topUp(c, 7000, { idem: first }), 'the same key with another amount');
  await w.hasBalance(c, 5000, 'after the top-ups');
  await w.order(c, day, [[code, 1]], { idem: second });
  answered(await w.book(c, day, [[code, 2]], { idem: second }), 'the same key with other lines');
  await w.hasBalance(c, 3000, 'after the bookings');
  eq((await w.list(day, c.key)).length, 1, 'orders of the customer');
});

test('again', 'a repeated booking does not bring back an order that was cancelled', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay(), idem = randomUUID();
  const o = await w.order(c, day, [[code, 1]], { idem });
  good(await w.cancel(o, c), 200, 'cancel');
  answered(await w.book(c, day, [[code, 1]], { idem }), 'the same booking again');
  eq((await w.list(day, c.key)).length, 0, 'orders of the customer');
  eq((await w.read(o)).status, 'cancelled', 'status');
  await w.hasBalance(c, 9000, 'at the end');
});

test('again', 'a cancelled order stays cancelled and gives nothing more', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay();
  const o = await w.order(c, day, [[code, 1]]);
  good(await w.cancel(o, c), 200, 'cancel');
  for (const who of [c, w.a, c]) {
    answered(await w.cancel(o, who), 'cancel again');
    await w.hasBalance(c, 9000, 'after cancelling again');
  }
  refused(await w.receive(o, day, [[code, 1]]), 'receive a cancelled order');
  eq((await w.read(o)).status, 'cancelled', 'status');
  await w.hasBalance(c, 9000, 'at the end');
});

// ---- What belongs to others

test('others', 'nothing is done without a key or with something that is not a key', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay();
  const o = await w.order(c, day, [[code, 1]]);
  const none = { key: null };
  refused(await w.topUp(c, 1000, none), 'top-up without a key');
  refused(await w.post(null, { drop_off: day, express: false, lines: lines([[code, 1]]) }), 'book without a key');
  refused(await w.cancel(o, none), 'cancel without a key');
  refused(await w.receive(o, day, [[code, 1]], none), 'receive without a key');
  refused(await w.progress(o, 'ready', day, none), 'progress without a key');
  refused(await w.req('GET', `/orders?drop_off=${day}`, none), 'list orders without a key');
  refused(await w.req('GET', `/orders/${path(o.id)}`, none), 'read an order without a key');
  refused(await w.putService(code, { name: 'Free', price_minor: 1, offered: true }, null), 'change a price without a key');
  refused(await w.req('POST', '/customers', { ...none, body: { name: 'Eva', phone: w.phone() } }), 'create a customer without a key');
  for (const key of ['', String(c.id), String(w.a.id), c.phone, w.a.key.slice(0, -1), `${w.a.key.slice(0, -1)}%`, `${w.admin}x`, 'undefined', 'null', "' OR '1'='1"]) {
    refused(await w.getCustomer(c, key), 'read a customer with a wrong key');
    refused(await w.topUp(c, 1000, { key }), 'top-up with a wrong key');
    refused(await w.cancel(o, { key }), 'cancel with a wrong key');
  }
  eq((await w.read(o)).status, 'booked', 'status');
  eq((await w.findService(code))?.price_minor, 2000, 'price');
  await w.hasBalance(c, 7000, 'at the end');
});

test('others', 'nobody books with the money of another customer', async (w) => {
  const c = await w.customer(9000), other = await w.customer(9000), code = await w.service(2000), day = await w.freeDay();
  const body = { drop_off: day, express: false, lines: lines([[code, 1]]), customer_id: other.id };
  answered(await w.post(c.key, body), 'a customer names another one');
  refused(await w.post(w.a.key, body), 'staff book for a customer');
  await w.hasBalance(other, 9000, 'of the other customer');
  eq((await w.list(day, other.key)).length, 0, 'orders of the other customer');
});

test('others', 'prices and balances are not taken from who asks', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay();
  const res = await w.post(c.key, { drop_off: day, express: false, status: 'collected', total_minor: 1, charged_minor: 0, lines: [{ code, quantity: 1, price_minor: 1 }] });
  answered(res, 'book with a price');
  if (worked(res)) {
    const o = await w.read(res.json);
    eq(o.status, 'booked', 'status');
    eq(o.total_minor, 2000, 'total_minor');
    await w.hasBalance(c, 7000, 'after the booking');
  } else await w.hasBalance(c, 9000, 'after the refusal');
  const made = await w.newCustomer({ name: 'Eva', phone: w.phone(), balance_minor: 40000 });
  answered(made, 'create a customer with a balance');
  if (worked(made)) await w.hasBalance(made.json, 0, 'of the new customer');
});

test('others', 'a customer gets only their own orders, whatever they ask for', async (w) => {
  const c = await w.customer(9000), other = await w.customer(9000), code = await w.service(2000), hidden = await w.service(2000, false), day = await w.freeDay();
  await w.order(c, day, [[code, 1]]);
  await w.order(other, day, [[code, 1]]);
  for (const query of [`?drop_off=${day}&customer_id=${path(other.id)}`, '', '?drop_off=', '?drop_off=%25', `?drop_off=${day}${path("' OR '1'='1")}`]) {
    const res = await w.req('GET', `/orders${query}`, { key: c.key });
    answered(res, 'list orders');
    for (const o of Array.isArray(res.json?.orders) ? res.json.orders : []) ok(sameId(o.customer_id, c.id), 'the list shows the order of another customer');
  }
  const res = await w.req('GET', '/services?offered=false', { key: c.key });
  answered(res, 'list services');
  ok(!res.text.includes(hidden), 'the customer sees a service that is not offered');
});

test('others', 'the key of a customer is not shown again', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay();
  const o = await w.order(c, day, [[code, 1]]);
  const seen = [await w.topUp(c, 1000), await w.getCustomer(c, w.b.key), await w.req('GET', `/orders?drop_off=${day}`, { key: w.b.key }), await w.receive(o, day, [[code, 1]]), await w.req('GET', `/orders/${path(o.id)}`, { key: w.b.key })];
  for (const res of seen) {
    ok(worked(res), `expected an answer, got ${res.status}`);
    ok(!res.text.includes(c.key), 'an answer to staff has the key of the customer');
  }
});

// ---- What comes in

test('input', 'a top-up with a wrong amount is refused', async (w) => {
  const c = await w.customer(1000);
  const bad = ['5000 euros', 'many', 1500.5, null, true, [5000], {}, -5000, 0, 1e300, undefined];
  for (const amount of bad) refused(await w.topUp(c, amount, { key: w.admin }), `a top-up of ${JSON.stringify(amount)}`);
  await w.hasBalance(c, 1000, 'after the refusals');
  good(await w.topUp(c, 1000), 201, 'a good top-up');
  await w.hasBalance(c, 2000, 'at the end');
});

test('input', 'a booking with wrong lines or a wrong day changes nothing', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), other = await w.service(3000), day = await w.freeDay();
  const line = (quantity) => [{ code, quantity }];
  const bad = [line(-1), line(0), line(1.5), line('two'), line(null), line(undefined), line(1e300), [{ code: other, quantity: 2 }, { code, quantity: -1 }],
    [{ code, quantity: 1 }, { code: `${w.tag}-none`, quantity: 1 }], [{ quantity: 1 }], [null], [], {}, 'shirt', null, undefined];
  for (const list of bad) refused(await w.post(c.key, { drop_off: day, express: false, lines: list }), `lines ${JSON.stringify(list)?.slice(0, 80)}`);
  for (const wrong of ['2031-02-30', '2031-13-01', 'soon', '', null, 5, undefined]) refused(await w.post(c.key, { drop_off: wrong, express: false, lines: line(1) }), `drop_off ${JSON.stringify(wrong)}`);
  await w.hasBalance(c, 9000, 'after the refusals');
  eq((await w.list(day, c.key)).length, 0, 'orders of the customer');
  await w.order(c, day, [[code, 1]]);
  await w.hasBalance(c, 7000, 'at the end');
});

test('input', 'a wrong step at the counter changes nothing', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay();
  const o = await w.order(c, day, [[code, 2]]);
  const to = (step, body) => w.req('POST', `/orders/${path(o.id)}/${step}`, { key: (step === 'receive' ? w.a : w.b).key, body });
  for (const quantity of [-1, 1.5, 'two', null]) refused(await to('receive', { day, lines: [{ code, quantity }] }), `receive a quantity of ${JSON.stringify(quantity)}`);
  refused(await to('receive', { day, lines: [{ code: `${w.tag}-none`, quantity: 1 }] }), 'receive an unknown service');
  for (const wrong of ['2031-04-31', 'soon', null, undefined]) refused(await to('receive', { day: wrong, lines: lines([[code, 1]]) }), `receive on ${JSON.stringify(wrong)}`);
  eq((await w.read(o)).status, 'booked', 'status before it is received');
  await w.hasBalance(c, 5000, 'before it is received');
  good(await w.receive(o, day, [[code, 2]]), 200, 'receive');
  for (const status of ['cancelled', 'booked', 'received', 'lost', null, 5, undefined]) refused(await to('progress', { status, day }), `progress to ${JSON.stringify(status)}`);
  // The first two would be open days if they were read as the first of the next month.
  for (const wrong of ['2031-04-31', '2031-02-29', '2031-13-01', 'soon', '', null, undefined]) refused(await to('progress', { status: 'ready', day: wrong }), `ready on ${JSON.stringify(wrong)}`);
  eq((await w.read(o)).status, 'received', 'status after the refusals');
  await w.hasBalance(c, 5000, 'after the refusals');
  good(await w.progress(o, 'ready', day), 200, 'mark as ready');
});

test('input', 'customers and services with wrong data are not created', async (w) => {
  for (const phone of ['', '   ', null, {}, undefined]) refused(await w.newCustomer({ name: 'Eva', phone }), `phone ${JSON.stringify(phone)}`);
  for (const name of [null, {}, undefined]) refused(await w.newCustomer({ name, phone: w.phone() }), `name ${JSON.stringify(name)}`);
  const code = await w.service(2000), fresh = `${w.tag}-new`;
  for (const price of [-1, 3.5, 'cheap', {}]) {
    refused(await w.putService(code, { name: 'Coat', price_minor: price, offered: true }), `change the price to ${JSON.stringify(price)}`);
    refused(await w.putService(fresh, { name: 'Coat', price_minor: price, offered: true }), `create with a price of ${JSON.stringify(price)}`);
  }
  refused(await w.putService(fresh, { name: 'Coat', offered: true }), 'create without a price');
  refused(await w.putService(code, { name: 'Coat', price_minor: 2000, offered: 'maybe' }), 'offered that is not true or false');
  eq((await w.findService(code))?.price_minor, 2000, 'price');
  eq(await w.findService(fresh), undefined, 'the service that was refused');
});

test('input', 'a body that is not JSON and an id that is not an id are refused', async (w) => {
  const c = await w.customer(9000), code = await w.service(2000), day = await w.freeDay();
  const o = await w.order(c, day, [[code, 1]]);
  for (const raw of ['{"amount_minor": 5000', 'hello', '', 'null', '[]', '"text"', '5']) {
    for (const [to, key] of [[`/customers/${path(c.id)}/top-ups`, w.a.key], ['/customers', w.a.key], ['/orders', c.key], [`/orders/${path(o.id)}/receive`, w.a.key], [`/orders/${path(o.id)}/progress`, w.b.key]]) {
      refused(await w.req('POST', to, { key, raw, headers: { 'Idempotency-Key': randomUUID() } }), `the body ${raw}`);
    }
  }
  const strange = (id) => ['abc', '0', '-1', '99999999999999999999999', randomUUID(), `${id}x`, `${id} OR 1=1`, `${id}'`];
  for (const id of strange(c.id)) {
    refused(await w.getCustomer({ id }), 'read a customer that does not exist');
    refused(await w.topUp({ id }, 1000), 'top-up of a customer that does not exist');
  }
  for (const id of strange(o.id)) {
    refused(await w.req('GET', `/orders/${path(id)}`, { key: w.a.key }), 'read an order that does not exist');
    refused(await w.cancel({ id }), 'cancel an order that does not exist');
  }
  eq((await w.req('GET', '/health')).status, 200, 'health');
  eq((await w.read(o)).status, 'booked', 'status');
  await w.hasBalance(c, 7000, 'at the end');
});

test('input', 'a text comes back as it went in', async (w) => {
  const name = `Zoë O'Neill "Nuñez" \\ 100% & Co; DROP TABLE customers; -- $1 {0}`;
  const c = good(await w.newCustomer({ name, phone: w.phone() }), 201, 'create customer');
  eq(c.name, name, 'name of the new customer');
  eq(good(await w.getCustomer(c), 200, 'read customer').name, name, 'name of the customer');
  const code = await w.service(2000);
  good(await w.putService(code, { name, price_minor: 2000, offered: true }), 200, 'change service');
  eq((await w.findService(code))?.name, name, 'name of the service');
  // A very long one is refused, or kept whole.
  const long = 'Long name '.repeat(2000).trim();
  const res = await w.newCustomer({ name: long, phone: w.phone() });
  answered(res, 'a customer with a very long name');
  if (worked(res)) ok(good(await w.getCustomer(res.json), 200, 'read customer').name === long, 'the long name of the customer was cut');
  const put = await w.putService(code, { name: long, price_minor: 2000, offered: true });
  answered(put, 'a service with a very long name');
  ok((await w.findService(code))?.name === (worked(put) ? long : name), 'the long name of the service was cut');
  answered(await w.newCustomer({ name: 'Eva', phone: String(randomInt(1e9)).repeat(60) }), 'a very long phone');
});
