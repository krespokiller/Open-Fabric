// The author's own tests for the held-out exam `stock`. They only prove the exam: every sound design passes, every defect fails.
import { randomUUID } from 'node:crypto';
import { eq, ok, fail, intField, sameId } from '../../../suites/lib.mjs';

const DAY = 86400000;
const dayAt = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const all = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => f(i)));

function kit(c) {
  const post = (path, key, body, idem) => c.req('POST', path, { key, body, headers: idem === null ? {} : { 'Idempotency-Key': idem ?? randomUUID() } });
  const plain = (path, key, body) => post(path, key, body, null);
  const get = (path, key = c.adminKey) => c.req('GET', path, { key });
  const good = (r, status, what) => { c.expectStatus(r, status, what); ok(r.json && typeof r.json === 'object', `${what}: a JSON object`); return r.json; };
  const refused = (r, what) => { if (r.status < 400 || r.status > 499) fail(`${what}: expected a refusal, got ${r.status}`); };
  const settled = (r, what) => { if (r.status >= 500) fail(`${what}: got ${r.status}`); return r.status < 300; };
  const w = {
    post, plain, get, good, refused, settled, admin: c.adminKey,
    async product(o = {}) { return good(await plain('/products', c.adminKey, { name: `Soap ${c.prefix}`, case_size: 10, price_minor: 100, keep_back: 0, ...o }), 201, 'new product').id; },
    async keeper(warehouse = 'north') { return good(await plain('/staff', c.adminKey, { name: 'Ada', role: 'keeper', warehouse }), 201, 'new keeper').api_key; },
    async seller() { const s = good(await plain('/staff', c.adminKey, { name: 'Sol', role: 'seller' }), 201, 'new seller'); return { id: s.id, key: s.api_key }; },
    receipt: (key, product_id, cases, o = {}, idem) => post('/receipts', key, { product_id, cases, broken_units: 0, received_on: dayAt(0), ...o }, idem),
    reserve: (key, product_id, quantity, o = {}, idem) => post('/reservations', key, { product_id, warehouse: 'north', quantity, ship_on: dayAt(3), ...o }, idem),
    move: (product_id, quantity, o = {}, idem) => post('/moves', c.adminKey, { product_id, from: 'north', to: 'south', quantity, ...o }, idem),
    count: (key, product_id, counted, idem) => post('/counts', key, { product_id, counted }, idem),
    ship: (key, id, quantity, at = new Date(Date.now() - 60000).toISOString().slice(0, 19) + 'Z') => plain(`/reservations/${id}/ship`, key, { quantity, at }),
    cancel: (key, id) => plain(`/reservations/${id}/cancel`, key, {}),
    arrive: (key, id, quantity) => plain(`/moves/${id}/arrive`, key, { quantity }),
    async line(product_id, warehouse = 'north', key = c.adminKey) {
      const j = good(await get(`/stock?warehouse=${warehouse}`, key), 200, 'stock');
      eq(j.warehouse, warehouse, 'stock: warehouse');
      ok(Array.isArray(j.stock), 'stock: list');
      const l = j.stock.filter((x) => sameId(x.product_id, product_id));
      eq(l.length, 1, 'stock: lines of the product');
      return l[0];
    },
    async stock(product_id, on_hand, reserved, what, warehouse = 'north') {
      const l = await w.line(product_id, warehouse);
      eq(intField(l, 'on_hand', what), on_hand, `${what}: on_hand`);
      eq(intField(l, 'reserved', what), reserved, `${what}: reserved`);
      eq(intField(l, 'available', what), on_hand - reserved, `${what}: available`);
      return l;
    },
    async list(key) { const j = good(await get('/reservations', key), 200, 'reservations'); ok(Array.isArray(j.reservations), 'reservations: list'); return j.reservations; },
    async one(id) { return (await w.list(c.adminKey)).find((r) => sameId(r.id, id)) ?? fail('the reservation is not in the list'); },
    async report(id, from = dayAt(-9), to = dayAt(1)) { return good(await get(`/reports/products/${id}?from=${from}&to=${to}`), 200, 'report'); },
    async full(cases = 10, o = {}) { const p = await w.product(o), k = await w.keeper(); good(await w.receipt(k, p, cases), 201, 'receipt'); return { p, k }; },
    async booked(key, p, n, o) { return good(await w.reserve(key, p, n, o), 201, 'reservation'); },
  };
  return w;
}
const is = (o, want, what) => { for (const [k, v] of Object.entries(want)) eq(o[k], v, `${what}: ${k}`); };
const tests = [];
const test = (name, fn, more = {}) => tests.push({ id: `S${String(tests.length + 1).padStart(2, '0')}`, name, fn: (c) => fn(kit(c), c), ...more });
export { tests };

test('products and staff have their shapes', async (w, c) => {
  const p = w.good(await w.plain('/products', w.admin, { name: 'Mop', case_size: 12, price_minor: 250, keep_back: 24 }), 201, 'product');
  is(p, { name: 'Mop', case_size: 12, price_minor: 250, keep_back: 24 }, 'product');
  const k = w.good(await w.plain('/staff', w.admin, { name: 'Ada', role: 'keeper', warehouse: 'harbour' }), 201, 'keeper');
  is(k, { name: 'Ada', role: 'keeper', warehouse: 'harbour' }, 'keeper');
  const s = w.good(await w.plain('/staff', w.admin, { name: 'Sol', role: 'seller' }), 201, 'seller');
  is(s, { role: 'seller', warehouse: null }, 'seller');
  ok(s.api_key && k.api_key && s.api_key !== k.api_key, 'api keys');
  eq((await c.req('GET', '/health')).status, 200, 'health');
});

test('what makes no sense is refused', async (w, c) => {
  const { p, k } = await w.full(10), s = await w.seller();
  w.refused(await w.plain('/staff', w.admin, { name: 'Ada', role: 'keeper' }), 'keeper without a warehouse');
  w.refused(await w.plain('/staff', w.admin, { name: 'Ada', role: 'keeper', warehouse: 'west' }), 'keeper of an unknown warehouse');
  w.refused(await w.plain('/products', w.admin, { name: 'x', case_size: 0, price_minor: 1, keep_back: 0 }), 'cases of 0');
  w.refused(await w.plain('/products', w.admin, { name: 'a\0b', case_size: 1, price_minor: 1, keep_back: 0 }), 'a zero byte in a name');
  w.refused(await w.reserve(s.key, p, 5, { warehouse: 'west' }), 'unknown warehouse');
  for (const q of [1.5, -5, 0, null, 'many']) w.refused(await w.reserve(s.key, p, q), `quantity ${q}`);
  w.refused(await w.receipt(k, p, -1), 'negative cases');
  w.refused(await w.receipt(k, p, 1, { broken_units: 11 }), 'more broken than came');
  w.refused(await w.reserve(s.key, randomUUID(), 1), 'unknown product');
  w.refused(await w.cancel(w.admin, '99999999'), 'unknown reservation');
  w.refused(await w.get('/reports/products/99999999?from=2031-05-01&to=2031-05-02'), 'report of an unknown product');
  w.refused(await c.req('POST', '/reservations', { key: s.key, raw: '{"product_id":', headers: { 'Idempotency-Key': randomUUID() } }), 'broken JSON');
  w.refused(await w.get(`/reports/products/${p}?from=2031-02-01&to=2031-02-30`), 'a day that does not exist');
  w.refused(await w.move(p, 1, { to: 'north' }), 'a move to the same warehouse');
  await w.stock(p, 100, 0, 'after the refusals');
});

test('each role does only its own work', async (w, c) => {
  const { p, k } = await w.full(10), s = await w.seller();
  for (const path of ['/stock?warehouse=north', '/reservations', `/reports/products/${p}?from=2031-05-01&to=2031-05-02`]) {
    w.refused(await c.req('GET', path), `no key ${path}`);
    w.refused(await w.get(path, 'nobody'), `wrong key ${path}`);
  }
  for (const key of [k, s.key]) {
    w.refused(await w.plain('/staff', key, { name: 'Eve', role: 'seller' }), 'staff by staff');
    w.refused(await w.plain('/products', key, { name: 'x', case_size: 1, price_minor: 1, keep_back: 0 }), 'product by staff');
    w.refused(await w.post('/moves', key, { product_id: p, from: 'north', to: 'south', quantity: 1 }), 'move by staff');
    w.refused(await w.get(`/reports/products/${p}?from=2031-05-01&to=2031-05-02`, key), 'report by staff');
  }
  w.refused(await w.reserve(k, p, 1), 'reservation by a keeper');
  w.refused(await w.receipt(s.key, p, 1), 'receipt by a seller');
  w.refused(await w.count(s.key, p, 1), 'count by a seller');
  await w.stock(p, 100, 0, 'after the refusals');
});

test('nobody touches or sees what belongs to others', async (w) => {
  const { p, k } = await w.full(10), a = await w.seller(), b = await w.seller(), south = await w.keeper('south'), harbour = await w.keeper('harbour');
  const r = await w.booked(a.key, p, 10);
  w.refused(await w.cancel(b.key, r.id), 'cancel by another seller');
  w.refused(await w.cancel(k, r.id), 'cancel by a keeper');
  w.refused(await w.ship(south, r.id, 10), 'ship by a keeper of another warehouse');
  w.refused(await w.ship(a.key, r.id, 10), 'ship by the seller');
  eq((await w.list(b.key)).length, 0, 'list of the other seller');
  eq((await w.list(a.key)).length, 1, 'own list');
  ok(!(await w.list(south)).some((x) => sameId(x.id, r.id)), 'list of another warehouse');
  ok((await w.list(k)).some((x) => sameId(x.id, r.id)), 'list of the warehouse');
  w.refused(await w.get('/stock?warehouse=north', south), 'stock of another warehouse');
  eq((await w.line(p, 'north', k)).on_hand, 100, 'own stock');
  eq((await w.line(p, 'north', a.key)).on_hand, 100, 'stock for a seller');
  const m = w.good(await w.move(p, 5), 201, 'move');
  w.refused(await w.arrive(k, m.id, 5), 'arrival told by the first warehouse');
  w.refused(await w.arrive(harbour, m.id, 5), 'arrival told by a third warehouse');
  await w.stock(p, 95, 10, 'after the refusals');
});

test('receipts add whole cases minus the broken units', async (w) => {
  const p = await w.product({ case_size: 12 }), k = await w.keeper('harbour');
  const r = w.good(await w.receipt(k, p, 10, { broken_units: 3, received_on: dayAt(-7) }), 201, '7 days ago');
  is(r, { warehouse: 'harbour', units: 117, received_on: dayAt(-7) }, 'receipt');
  ok(sameId(r.product_id, p), 'receipt: product');
  w.refused(await w.receipt(k, p, 1, { received_on: dayAt(-8) }), '8 days ago');
  w.refused(await w.receipt(k, p, 1, { received_on: dayAt(1) }), 'tomorrow');
  await w.stock(p, 117, 0, 'after the receipt', 'harbour');
  await w.stock(p, 0, 0, 'where nothing came');
});

test('a seller leaves keep_back available, the back office does not have to', async (w) => {
  const { p } = await w.full(10, { keep_back: 20 }), s = await w.seller();
  const r = await w.booked(s.key, p, 30);
  is(r, { status: 'reserved', warehouse: 'north', quantity: 30, shipped_quantity: 0, ship_on: dayAt(3), shipped_at: null, total_minor: 2760 }, 'reservation');
  ok(sameId(r.product_id, p) && sameId(r.seller_id, s.id), 'reservation: product and seller');
  w.refused(await w.reserve(s.key, p, 51), 'one unit too many');
  await w.booked(s.key, p, 50);
  eq((await w.stock(p, 100, 80, 'at the limit')).low, false, 'low at the limit');
  w.refused(await w.reserve(s.key, p, 1), 'the units kept back');
  w.refused(await w.reserve(w.admin, p, 21), 'more than available');
  eq((await w.booked(w.admin, p, 1)).seller_id, null, 'seller_id of the back office');
  eq((await w.stock(p, 100, 81, 'under the limit')).low, true, 'low under the limit');
  await w.booked(w.admin, p, 19);
  await w.stock(p, 100, 100, 'all reserved');
});

test('ship_on goes from today to 30 days after', async (w) => {
  const { p } = await w.full(10), s = await w.seller();
  await w.booked(s.key, p, 1, { ship_on: dayAt(0) });
  await w.booked(s.key, p, 1, { ship_on: dayAt(30) });
  w.refused(await w.reserve(s.key, p, 1, { ship_on: dayAt(31) }), '31 days');
  w.refused(await w.reserve(s.key, p, 1, { ship_on: dayAt(-1) }), 'yesterday');
});

test('prices of cases and loose units', async (w) => {
  for (const [size, price, pairs] of [[12, 250, [[30, 7020], [12, 2760], [11, 2750], [24, 5520], [13, 3010]]], [3, 35, [[3, 96], [2, 70], [30, 960], [31, 995]]], [1, 99, [[5, 455]]]]) {
    const { p } = await w.full(100, { case_size: size, price_minor: price });
    for (const [n, total] of pairs) eq((await w.booked(w.admin, p, n)).total_minor, total, `${n} units in cases of ${size} at ${price}`);
  }
});

test('the limit of a seller', async (w) => {
  const { p, k } = await w.full(100, { case_size: 10, price_minor: 1000 }), s = await w.seller(), other = await w.seller();
  // a case costs 9200: 20 cases are 184000, 7 loose units are 7000, 17 units are 16200
  const big = await w.booked(s.key, p, 200);
  w.refused(await w.reserve(s.key, p, 17), 'over the limit');
  const small = await w.booked(s.key, p, 7);
  w.good(await w.cancel(s.key, small.id), 200, 'cancel');
  const exact = await w.booked(s.key, p, 7);
  eq(big.total_minor + exact.total_minor, 191000, 'reserved so far');
  await w.booked(s.key, p, 9);
  w.refused(await w.reserve(s.key, p, 1), 'over the exact limit');
  await w.booked(other.key, p, 200);
  await w.booked(w.admin, p, 300);
  w.good(await w.ship(k, big.id, 200), 200, 'ship');
  await w.booked(s.key, p, 200);
});

test('the lists are whole and in order', async (w) => {
  const { p } = await w.full(20), s = await w.seller(), made = [];
  for (const d of [9, 2, 5, 2, 7]) made.push({ d, id: (await w.booked(s.key, p, 1, { ship_on: dayAt(d) })).id });
  for (let i = 0; i < 65; i++) made.push({ d: 5, id: (await w.booked(s.key, p, 1, { ship_on: dayAt(5) })).id });
  w.good(await w.cancel(s.key, made[1].id), 200, 'cancel');
  const want = [...made].sort((a, b) => a.d - b.d).map((x) => String(x.id));
  const seen = await w.list(s.key);
  eq(JSON.stringify(seen.map((r) => String(r.id))), JSON.stringify(want), 'order of the list');
  eq(seen[0].status, 'cancelled', 'the cancelled one is there');
  const mine = [];
  for (let i = 0; i < 3; i++) mine.push(String(await w.product()));
  const stock = w.good(await w.get('/stock?warehouse=south'), 200, 'stock').stock.map((x) => String(x.product_id));
  eq(JSON.stringify(stock.filter((x) => mine.includes(x))), JSON.stringify(mine), 'order of the stock');
});

test('a shipment takes what left and frees the rest', async (w) => {
  const { p, k } = await w.full(10), s = await w.seller();
  const r = await w.booked(s.key, p, 40);
  w.refused(await w.ship(k, r.id, 41), 'more than reserved');
  w.refused(await w.ship(k, r.id, 0), 'nothing');
  const at = `${dayAt(-4)}T18:20:00Z`;
  const x = w.good(await w.ship(k, r.id, 25, at), 200, 'ship');
  is(x, { status: 'shipped', quantity: 40, shipped_quantity: 25, total_minor: 2 * 920 + 500, ship_on: dayAt(3) }, 'shipped');
  eq(Date.parse(x.shipped_at), Date.parse(at), 'shipped_at');
  await w.stock(p, 75, 0, 'after the shipment');
  w.refused(await w.ship(k, r.id, 10), 'second shipment');
  await w.stock(p, 75, 0, 'after a second shipment');
  w.refused(await w.cancel(s.key, r.id), 'cancel after the shipment');
  await w.stock(p, 75, 0, 'after a late cancel');
  is(await w.one(r.id), { status: 'shipped', shipped_quantity: 25, total_minor: 2340 }, 'in the list');
});

test('a cancelled reservation is over', async (w) => {
  const { p, k } = await w.full(10), s = await w.seller();
  const r = await w.booked(s.key, p, 40);
  await w.booked(s.key, p, 20);
  eq(w.good(await w.cancel(w.admin, r.id), 200, 'cancel').status, 'cancelled', 'status');
  await w.stock(p, 100, 20, 'after the cancel');
  w.settled(await w.cancel(w.admin, r.id), 'second cancel');
  await w.stock(p, 100, 20, 'after a second cancel');
  w.refused(await w.ship(k, r.id, 40), 'ship a cancelled one');
  await w.stock(p, 100, 20, 'after shipping a cancelled one');
});

test('a move leaves at once and arrives when it arrives', async (w) => {
  const { p } = await w.full(10, { keep_back: 30 }), south = await w.keeper('south');
  await w.booked(w.admin, p, 20);
  w.refused(await w.move(p, 81), 'reserved units');
  const m = w.good(await w.move(p, 80), 201, 'move');
  is(m, { status: 'on_the_way', from: 'north', to: 'south', quantity: 80, arrived_quantity: null, lost_quantity: null }, 'move');
  await w.stock(p, 20, 20, 'first warehouse');
  await w.stock(p, 0, 0, 'second warehouse', 'south');
  w.refused(await w.arrive(south, m.id, 81), 'more than left');
  is(w.good(await w.arrive(south, m.id, 78), 200, 'arrive'), { status: 'arrived', quantity: 80, arrived_quantity: 78, lost_quantity: 2 }, 'arrived');
  await w.stock(p, 78, 0, 'second warehouse after', 'south');
  w.settled(await w.arrive(south, m.id, 78), 'second arrival');
  await w.stock(p, 78, 0, 'after a second arrival', 'south');
  await w.stock(p, 20, 20, 'first warehouse after');
  const none = w.good(await w.move(p, 5, { from: 'south', to: 'north' }), 201, 'move back');
  is(w.good(await w.arrive(await w.keeper(), none.id, 0), 200, 'nothing arrived'), { arrived_quantity: 0, lost_quantity: 5 }, 'nothing arrived');
});

test('a count wins and cancels the newest reservations', async (w) => {
  const { p, k } = await w.full(10), s = await w.seller(), south = await w.keeper('south');
  w.good(await w.receipt(south, p, 5), 201, 'receipt');
  const ids = [];
  for (const [n, d] of [[30, 9], [10, 1], [20, 2], [5, 5]]) ids.push((await w.booked(s.key, p, n, { ship_on: dayAt(d) })).id);
  const far = await w.booked(s.key, p, 50, { warehouse: 'south' });
  const a = w.good(await w.count(k, p, 65), 201, 'count at the edge');
  is(a, { warehouse: 'north', expected: 100, counted: 65, difference: -35 }, 'count');
  eq(a.cancelled_reservations?.length, 0, 'nothing to cancel');
  const b = w.good(await w.count(k, p, 45), 201, 'count under');
  is(b, { expected: 65, difference: -20 }, 'count under');
  eq(JSON.stringify(b.cancelled_reservations.map(String).sort()), JSON.stringify([ids[3], ids[2]].map(String).sort()), 'cancelled ones');
  await w.stock(p, 45, 40, 'after the count');
  for (const [i, status] of [[0, 'reserved'], [1, 'reserved'], [2, 'cancelled'], [3, 'cancelled']]) eq((await w.one(ids[i])).status, status, `reservation ${i}`);
  eq((await w.one(far.id)).status, 'reserved', 'the other warehouse');
  is(w.good(await w.count(k, p, 50), 201, 'count over'), { expected: 45, counted: 50, difference: 5 }, 'count over');
  is(w.good(await w.count(k, p, 0), 201, 'count of nothing'), { expected: 50, counted: 0, difference: -50 }, 'count of nothing');
  await w.stock(p, 0, 0, 'after nothing');
});

test('the report adds up the right days', async (w) => {
  const { p, k } = await w.full(10), south = await w.keeper('south');
  w.good(await w.receipt(k, p, 3, { broken_units: 1, received_on: dayAt(-5) }), 201, 'late receipt');
  is(await w.report(p, dayAt(-6), dayAt(-5)), { received_units: 29, shipped_units: 0, sales_minor: 0, lost_units: 0, found_units: 0 }, 'last day of the report');
  eq((await w.report(p, dayAt(-5), dayAt(-1))).received_units, 29, 'first day of the report');
  eq((await w.report(p, dayAt(-4), dayAt(-1))).received_units, 0, 'day after');
  eq((await w.report(p, dayAt(0), dayAt(0))).received_units, 100, 'today');
  await w.booked(w.admin, p, 7);
  for (const [n, at] of [[20, `${dayAt(-3)}T00:00:00Z`], [15, `${dayAt(-3)}T23:59:59Z`], [4, `${dayAt(-2)}T12:00:00Z`]]) w.good(await w.ship(k, (await w.booked(w.admin, p, n + 1)).id, n, at), 200, 'ship');
  is(await w.report(p, dayAt(-3), dayAt(-3)), { received_units: 0, shipped_units: 35, sales_minor: 1840 + 1420 }, 'shipped that day');
  is(await w.report(p, dayAt(-2), dayAt(-2)), { shipped_units: 4, sales_minor: 400 }, 'shipped the next day');
  const m = w.good(await w.move(p, 40), 201, 'move');
  is(await w.report(p), { lost_units: 0 }, 'before the arrival');
  w.good(await w.arrive(south, m.id, 37), 200, 'arrive');
  is(await w.report(p, dayAt(0), dayAt(0)), { lost_units: 3, found_units: 0 }, 'lost on the way');
  w.good(await w.count(k, p, 40), 201, 'count under');
  w.good(await w.count(k, p, 46), 201, 'count over');
  const left = 129 - 39 - 40;
  is(await w.report(p), { received_units: 129, shipped_units: 39, sales_minor: 3660, lost_units: 3 + left - 40, found_units: 6 }, 'all of it');
});

test('a repeated request counts once', async (w) => {
  const { p, k } = await w.full(10), s = await w.seller(), key = () => randomUUID();
  const twice = async (what, send) => {
    const id = key(), a = w.good(await send(id), 201, what), b = await send(id);
    ok(b.status === 200 || b.status === 201, `${what} again: got ${b.status}`);
    ok(sameId(a.id, b.json?.id), `${what} again: the same id`);
    return id;
  };
  const i = await twice('receipt', (x) => w.receipt(k, p, 1, {}, x));
  await twice('reservation', (x) => w.reserve(s.key, p, 10, {}, x));
  await twice('move', (x) => w.move(p, 15, {}, x));
  await w.stock(p, 95, 10, 'after the repeats');
  w.settled(await w.receipt(k, p, 2, {}, i), 'the same key with another body');
  await w.stock(p, 95, 10, 'after another body');
  const c = key(), first = w.good(await w.count(k, p, 50, c), 201, 'count');
  w.good(await w.receipt(k, p, 1), 201, 'receipt after the count');
  const again = await w.count(k, p, 50, c);
  ok(sameId(first.id, again.json?.id), 'count again: the same id');
  await w.stock(p, 60, 10, 'after the repeated count');
});

test('two people can use the same key', async (w) => {
  const { p } = await w.full(10), a = await w.seller(), b = await w.seller(), x = randomUUID();
  const one = w.good(await w.reserve(a.key, p, 5, {}, x), 201, 'first'), two = w.good(await w.reserve(b.key, p, 5, {}, x), 201, 'second');
  ok(!sameId(one.id, two.id) && sameId(two.seller_id, b.id), 'each one gets their own');
  await w.stock(p, 100, 10, 'both count');
});

test('the same request at the same moment counts once', async (w) => {
  const p = await w.product(), k = await w.keeper(), s = await w.seller();
  let hand = 0, res = 0;
  for (let i = 0; i < 6; i++) {
    const x = randomUUID(), y = randomUUID();
    ok((await all(3, () => w.receipt(k, p, 2, {}, x))).map((r) => w.settled(r, 'receipt')).some(Boolean), 'one receipt works');
    await w.stock(p, hand += 20, res, 'receipts');
    ok((await all(3, () => w.reserve(s.key, p, 3, {}, y))).map((r) => w.settled(r, 'reservation')).some(Boolean), 'one reservation works');
    await w.stock(p, hand, res += 3, 'reservations');
  }
});

test('calls at the same moment keep the stock right', async (w) => {
  const south = await w.keeper('south');
  for (let i = 0; i < 6; i++) {
    const p = await w.product(), k = await w.keeper(), s = await w.seller();
    const won = async (list, what) => (await Promise.all(list)).map((r) => w.settled(r, what)).filter(Boolean).length;
    const came = await won([1, 2, 3, 4].map(() => w.receipt(k, p, 3)), 'receipt');
    await w.stock(p, came * 30, 0, 'receipts together');
    w.good(await w.count(k, p, 100), 201, 'count');
    const got = await won([1, 2, 3].map(() => w.reserve(s.key, p, 60)), 'reservation');
    ok(got === 1, `reservations of the same units: ${got}`);
    await w.stock(p, 100, 60, 'reservations together');
    const gone = await won([1, 2, 3].map(() => w.move(p, 30)), 'move');
    ok(gone === 1, `moves of the same units: ${gone}`);
    await w.stock(p, 70, 60, 'moves together');
    const m = w.good(await w.move(p, 10), 201, 'move');
    await won([1, 2, 3].map(() => w.arrive(south, m.id, 10)), 'arrive');
    await w.stock(p, 10, 0, 'arrivals together', 'south');
  }
});

test('one reservation ends in one way', async (w) => {
  for (let i = 0; i < 6; i++) {
    const { p, k } = await w.full(10), s = await w.seller();
    const [a, b, c] = [await w.booked(s.key, p, 10), await w.booked(s.key, p, 10), await w.booked(s.key, p, 10)];
    await all(3, async () => w.settled(await w.ship(k, a.id, 10), 'ship'));
    await w.stock(p, 90, 20, 'shipments together');
    await all(3, async () => w.settled(await w.cancel(s.key, b.id), 'cancel'));
    await w.stock(p, 90, 10, 'cancels together');
    const won = (await Promise.all([w.ship(k, c.id, 10), w.cancel(s.key, c.id)])).map((r) => w.settled(r, 'ship or cancel'));
    ok(won[0] !== won[1], 'only one of ship and cancel works');
    await w.stock(p, won[0] ? 80 : 90, 0, 'ship and cancel together');
  }
});

test('the limit of a seller holds for calls at the same moment', async (w) => {
  const { p } = await w.full(1000, { case_size: 1, price_minor: 1000 });
  for (let i = 0; i < 6; i++) {
    const s = await w.seller();
    const won = (await all(3, () => w.reserve(s.key, p, 120))).map((r) => w.settled(r, 'reservation')).filter(Boolean).length;
    eq(won, 1, 'reservations under the limit');
  }
});

test('a busy moment is not an error', async (w) => {
  await w.full(1);
  for (let i = 0; i < 3; i++) for (const r of await all(40, () => w.get('/stock?warehouse=north'))) eq(r.status, 200, 'stock on a busy moment');
});
