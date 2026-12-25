// The second exam of the food bank: what the brief does not say and any sound service does. Black-box HTTP tests.
// What counts is the state at the end, read by the API. Where the brief leaves freedom, every sound answer passes.
import { randomBytes, randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const MINUTE = 60000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const dayOf = (ms) => iso(ms).slice(0, 10);
const midnight = (n = 0) => Math.floor(Date.now() / DAY) * DAY + n * DAY; // the start of the day, n days from today
const day = (n) => dayOf(midnight(n));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const onDay = (n) => [midnight(n), midnight(n + 1)];
const anyDay = () => onDay(3 + Math.floor(Math.random() * 9));

// Sessions share one calendar, so each test takes a free piece of it. `taken` holds the pieces that the test knows are in use.
function piece(taken, [from, to], minutes) {
  const length = minutes * MINUTE;
  for (let n = 0; n < 5000; n++) {
    const a = Math.ceil((from + Math.random() * (to - from - length)) / MINUTE) * MINUTE;
    const b = a + length;
    if (a < from || b > to || dayOf(a) !== dayOf(b) || taken.some(([x, y]) => a < y + MINUTE && x < b + MINUTE)) continue;
    taken.push([a, b]);
    return [a, b];
  }
  return fail('the exam found no free time for a session');
}

const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status} with body ${res.text.slice(0, 200)}`);

function kit(ctx) {
  const { req, expectStatus, adminKey, prefix } = ctx;
  let n = 0;
  const taken = [];
  const mark = randomUUID().slice(0, 8); // the same service may meet this exam more than once
  const name = (what) => `${prefix} ${mark} ${what} ${++n}`;
  const post = async (path, key, body, status, headers) => {
    const res = await req('POST', path, { key, body, headers });
    expectStatus(res, status, `POST ${path}`);
    ok(res.json && typeof res.json === 'object', `POST ${path}: the answer must be a JSON object`);
    return res.json;
  };
  const get = async (path, key) => {
    const res = await req('GET', path, { key });
    expectStatus(res, 200, `GET ${path}`);
    ok(res.json && typeof res.json === 'object', `GET ${path}: the answer must be a JSON object`);
    return res.json;
  };
  const list = async (path, field, key) => {
    const got = (await get(path, key))[field];
    ok(Array.isArray(got), `GET ${path}: "${field}" must be a list`);
    return got;
  };
  const inList = async (path, field, key, id) => (await list(path, field, key)).find((x) => sameId(x.id, id)) ?? fail(`GET ${path}: ${id} is not in the list`);
  const person = async (body) => {
    const p = await post('/people', adminKey, body, 201);
    ok(p.id !== undefined && p.id !== null, 'POST /people: "id"');
    ok(typeof p.api_key === 'string' && p.api_key, 'POST /people: "api_key"');
    return { ...p, key: p.api_key };
  };
  const k = {
    ...ctx, name, post, get, list, person,
    volunteer: () => person({ name: name('Volunteer'), role: 'volunteer' }),
    household: (more = {}) => person({ name: name('Household'), role: 'household', members: 4, valid_until: day(400), note: 'Ground floor', ...more }),
    change: async (h, body) => {
      const res = await req('PUT', `/households/${h.id}`, { key: adminKey, body: { members: h.members, valid_until: h.valid_until, note: 'Ground floor', ...body } });
      expectStatus(res, 200, 'PUT /households/{id}');
      return res.json ?? fail('PUT /households/{id}: no body');
    },
    points: async (h) => intField(await get(`/households/${h.id}`, h.key), 'points_left', 'GET /households/{id}'),
    product: (more = {}) => post('/products', adminKey, { name: name('Product'), points: 2, value_minor: 100, ...more }, 201),
    batchTry: (volunteer, body, idem = randomUUID()) => req('POST', '/batches', { key: volunteer.key, body, headers: { 'Idempotency-Key': idem } }),
    batch: async (volunteer, product, quantity = 40, best_before = day(60)) => {
      const res = await k.batchTry(volunteer, { product_id: product.id, quantity, best_before });
      expectStatus(res, 201, 'POST /batches');
      return res.json;
    },
    // A product with food that lasts.
    food: async (more = {}, quantity = 40, best_before = day(60)) => {
      const p = await k.product(more);
      await k.batch(k.helper ??= await k.volunteer(), p, quantity, best_before);
      return p;
    },
    available: async (p) => intField(await inList('/products', 'products', adminKey, p.id), 'available', 'GET /products'),
    sessionTry: (from, to, places = 25) => req('POST', '/sessions', { key: adminKey, body: { starts_at: iso(from), ends_at: iso(to), places } }),
    // Another test may have left a session in that piece of the calendar, so after a refusal the test looks at the list and takes another.
    piece: (window, minutes) => piece(taken, window, minutes),
    look: async () => { for (const s of await list('/sessions', 'sessions', adminKey)) taken.push([Date.parse(s.starts_at), Date.parse(s.ends_at)]); },
    session: async (window = anyDay(), places = 25) => {
      let res;
      for (let i = 0; i < 6; i++) {
        const [a, b] = k.piece(window, 3);
        res = await k.sessionTry(a, b, places);
        if (res.status < 400 || res.status >= 500) break;
        await k.look();
      }
      expectStatus(res, 201, 'POST /sessions');
      return res.json ?? fail('POST /sessions: no body');
    },
    placesLeft: async (s) => intField(await inList('/sessions', 'sessions', adminKey, s.id), 'places_left', 'GET /sessions'),
    // items: [product, quantity] pairs
    orderTry: (h, s, items, idem = randomUUID()) => req('POST', '/orders', { key: h.key, headers: { 'Idempotency-Key': idem }, body: { session_id: s.id, items: items.map(([p, quantity]) => ({ product_id: p.id, quantity })) } }),
    order: async (h, s, items, idem) => {
      const res = await k.orderTry(h, s, items, idem);
      expectStatus(res, 201, 'POST /orders');
      ok(res.json?.id !== undefined && res.json.id !== null, 'POST /orders: "id"');
      return res.json;
    },
    cancelTry: (who, o) => req('POST', `/orders/${o.id}/cancel`, { key: who.key }),
    cancel: async (who, o) => {
      const res = await k.cancelTry(who, o);
      expectStatus(res, 200, 'POST /orders/{id}/cancel');
      eq(res.json?.status, 'cancelled', 'the status after a cancel');
      return res.json;
    },
    orders: (h) => list('/orders', 'orders', h.key),
    ordersOf: (volunteer, s) => list(`/orders?session_id=${encodeURIComponent(s.id)}`, 'orders', volunteer.key),
  };
  return k;
}

const good = (res) => res.status >= 200 && res.status < 300;
const alive = (res, what) => ok(res.status < 500, `${what}: the service broke, ${res.status} with body ${res.text.slice(0, 200)}`);
// All the calls leave at the same moment.
const burst = (calls) => Promise.all(calls.map((call) => call()));
const times = (n, make) => Array.from({ length: n }, (_, i) => () => make(i));
const crowd = async (k, n, more) => { const all = []; for (let i = 0; i < n; i++) all.push(await k.household(more)); return all; };
const booked = async (k, h) => (await k.orders(h)).filter((o) => o.status === 'booked');
const leave = async (k, h) => { for (const o of await booked(k, h)) await k.cancel(h, o); };
const units = (orders, p) => orders.flatMap((o) => o.items).filter((i) => sameId(i.product_id, p.id)).reduce((n, i) => n + i.quantity, 0);
// The household has 50 points for the month of this session and nothing booked: it can spend 50 and no more.
const has50 = async (k, h, s) => {
  const [ten, one] = [await k.food({ points: 10 }), await k.food({ points: 1 })];
  refused(await k.orderTry(h, s, [[ten, 5], [one, 1]]), 'an order of 51 points with 50 points');
  await k.order(h, s, [[ten, 5]]);
};
// A number that is too big is refused, or it is kept as it came.
const bigOrRefused = (res, field, value, what) => {
  alive(res, what);
  if (good(res)) eq(res.json?.[field], value, `${what}: ${field}`);
};

export const tests = [];
const test = (kind, name, fn) => tests.push({
  id: `h${String(tests.length + 1).padStart(2, '0')}`, name, kind, timeoutMs: 180000,
  fn: async (ctx) => {
    // Days are counted from today, so a test never starts just before midnight (UTC).
    const rest = midnight(1) - Date.now();
    if (rest < 30000) await sleep(rest + 200);
    await fn(kit(ctx));
  },
});

// ---- At the same moment

test('together', 'the last places of a session go to no more households than there are places', async (k) => {
  const all = await crowd(k, 8);
  const v = await k.volunteer();
  for (const places of [1, 2, 1]) {
    const p = await k.food({ points: 1 });
    const s = await k.session(anyDay(), places);
    const won = (await burst(all.map((h) => () => k.orderTry(h, s, [[p, 1]])))).filter(good).length;
    const inside = (await k.ordersOf(v, s)).length;
    ok(won >= 1, 'nobody got a place that was free');
    ok(inside <= places, `${inside} orders for ${places} places`);
    eq(inside, won, 'the orders of the session and the orders accepted');
    eq(await k.placesLeft(s), places - inside, 'places_left');
    for (const h of all) await leave(k, h);
  }
});

test('together', 'the last units of a product are not promised twice, also over several sessions', async (k) => {
  const all = await crowd(k, 8);
  for (let round = 0; round < 3; round++) {
    const p = await k.food({ points: 1 }, 5);
    const days = [await k.session(), await k.session(), await k.session()];
    const won = (await burst(all.map((h, i) => () => k.orderTry(h, days[i % 3], [[p, 2]])))).filter(good).length;
    ok(won >= 1, 'nobody got the food that was there');
    ok(won <= 2, `${won} orders of 2 units accepted with 5 units`);
    eq(await k.available(p), 5 - 2 * won, 'available');
    for (const h of all) await leave(k, h);
  }
});

test('together', 'a household that orders several times at once has one booked order', async (k) => {
  const h = await k.household();
  for (let round = 0; round < 3; round++) {
    const p = await k.food({ points: 1 });
    const days = [await k.session(), await k.session()];
    await burst(times(8, (i) => k.orderTry(h, days[i % 2], [[p, 1]])));
    eq((await booked(k, h)).length, 1, 'booked orders of the household');
    eq(await k.available(p), 39, 'available');
    await leave(k, h);
  }
});

test('together', 'an order cancelled several times at once gives back its food, place and points once', async (k) => {
  const v = await k.volunteer();
  const other = await k.household();
  for (let round = 0; round < 3; round++) {
    const h = await k.household({ members: 1 });
    const p = await k.food({ points: 10 }, 20);
    const s = await k.session(anyDay(), 8);
    await k.order(other, s, [[p, 2]]);
    const o = await k.order(h, s, [[p, 3]]);
    await burst(times(8, (i) => k.cancelTry(i % 2 ? h : v, o)));
    await k.cancel(h, o);
    eq(await k.available(p), 18, 'available');
    eq(await k.placesLeft(s), 7, 'places_left');
    await has50(k, h, s);
    await leave(k, other);
  }
});

test('together', 'sessions that overlap and are created at once do not both stay', async (k) => {
  await k.look();
  for (let round = 0; round < 3; round++) {
    let won = 0;
    for (let n = 0; n < 5 && !won; n++) {
      const [from, to] = k.piece(anyDay(), 20);
      won = (await burst(times(8, (i) => k.sessionTry(from + i * MINUTE, from + (i + 12) * MINUTE)))).filter(good).length;
      await k.look();
      const there = (await k.list('/sessions', 'sessions', k.adminKey)).filter((s) => Date.parse(s.starts_at) >= from && Date.parse(s.ends_at) <= to);
      if (won) eq(there.length, 1, 'sessions in the same piece of the day');
    }
    ok(won, 'no session could be created');
  }
});

test('together', 'a crowd with room for all gets in, and food and places are counted right', async (k) => {
  const all = await crowd(k, 10);
  const v = await k.volunteer();
  for (let round = 0; round < 2; round++) {
    const [a, b] = [await k.food({ points: 1 }, 15), await k.food({ points: 1 }, 30)];
    await k.batch(v, a, 15, day(50));
    const s = await k.session(anyDay(), 12);
    const items = (i) => (i % 2 ? [[a, 2], [b, 2]] : [[b, 2], [a, 2]]);
    await burst(all.map((h, i) => () => k.orderTry(h, s, items(i))));
    // Who was sent away because of the crowd tries again, one after the other.
    for (const [i, h] of all.entries()) {
      for (let n = 0; n < 3 && !(await booked(k, h)).length; n++) await k.orderTry(h, s, items(i));
      eq((await booked(k, h)).length, 1, 'booked orders of a household');
    }
    eq(await k.available(a), 10, 'available of the first product');
    eq(await k.available(b), 10, 'available of the second product');
    eq(await k.placesLeft(s), 2, 'places_left');
    for (const h of all) await leave(k, h);
  }
});

test('together', 'food that arrives while others order is all counted', async (k) => {
  const all = await crowd(k, 5);
  const v = await k.volunteer();
  for (let round = 0; round < 3; round++) {
    const p = await k.food({ points: 1 }, 20);
    const s = await k.session();
    const calls = [];
    for (const h of all) calls.push(() => k.batchTry(v, { product_id: p.id, quantity: 7, best_before: day(40) }), () => k.orderTry(h, s, [[p, 2]]));
    const answers = await burst(calls);
    const arrived = answers.filter((res, i) => i % 2 === 0 && good(res)).length;
    ok(arrived >= 1, 'no batch was accepted');
    eq(await k.available(p), 20 + 7 * arrived - units(await k.ordersOf(v, s), p), 'available');
    for (const h of all) await leave(k, h);
  }
});

test('together', 'orders of two scarce products are booked whole or leave nothing behind', async (k) => {
  const all = await crowd(k, 8);
  const v = await k.volunteer();
  for (let round = 0; round < 3; round++) {
    const [a, b] = [await k.food({ points: 1 }, 5), await k.food({ points: 1 }, 5)];
    const s = await k.session(anyDay(), 20);
    await burst(all.map((h, i) => () => k.orderTry(h, s, i % 2 ? [[a, 2], [b, 2]] : [[b, 2], [a, 2]])));
    const inside = await k.ordersOf(v, s);
    ok(inside.length <= 2, `${inside.length} orders of 2 units with 5 units`);
    for (const p of [a, b]) {
      eq(units(inside, p), 2 * inside.length, 'units in the booked orders');
      eq(await k.available(p), 5 - 2 * inside.length, 'available');
    }
    eq(await k.placesLeft(s), 20 - inside.length, 'places_left');
    for (const h of all) await leave(k, h);
  }
});

test('together', 'places that are given back while others order are counted right', async (k) => {
  const all = await crowd(k, 9);
  const v = await k.volunteer();
  for (let round = 0; round < 3; round++) {
    const p = await k.food({ points: 1 });
    const s = await k.session(anyDay(), 4);
    const calls = [];
    for (const h of all.slice(0, 3)) {
      const o = await k.order(h, s, [[p, 1]]);
      calls.push(() => k.cancelTry(h, o));
    }
    for (const h of all.slice(3)) calls.push(() => k.orderTry(h, s, [[p, 1]]));
    await burst(calls);
    const inside = (await k.ordersOf(v, s)).length;
    ok(inside <= 4, `${inside} orders for 4 places`);
    eq(await k.placesLeft(s), 4 - inside, 'places_left');
    eq(await k.available(p), 40 - inside, 'available');
    for (const h of all) await leave(k, h);
  }
});

test('together', 'a household that cancels and orders at once keeps its food and points in order', async (k) => {
  for (let round = 0; round < 4; round++) {
    const h = await k.household({ members: 1 });
    const p = await k.food({ points: 10 });
    const s = await k.session(anyDay(), 8);
    const o = await k.order(h, s, [[p, 2]]);
    await burst([...times(3, () => k.cancelTry(h, o)), ...times(5, () => k.orderTry(h, s, [[p, 3]]))]);
    const now = await booked(k, h);
    ok(now.length <= 1, `${now.length} booked orders`);
    eq(await k.available(p), 40 - units(now, p), 'available');
    eq(await k.placesLeft(s), 8 - now.length, 'places_left');
    await leave(k, h);
    await has50(k, h, s);
  }
});

// ---- The same call again

const firstAnswer = (res, first, what) => {
  ok(good(res), `${what}: expected the first answer, got ${res.status}`);
  ok(sameId(res.json?.id, first.id), `${what}: the id of the first one`);
};
const oneThing = (answers, what) => {
  const done = answers.filter(good);
  ok(done.length >= 1, `${what}: no call was accepted`);
  for (const res of done) ok(sameId(res.json?.id, done[0].json.id), `${what}: two calls with one key got different ids`);
  return done[0].json;
};

test('again', 'an order sent several times at once with its key is one order, and the key keeps its answer', async (k) => {
  const h = await k.household();
  for (let round = 0; round < 3; round++) {
    const p = await k.food({ points: 1 }, 20);
    const s = await k.session(anyDay(), 8);
    const key = randomUUID();
    const first = oneThing(await burst(times(8, () => k.orderTry(h, s, [[p, 2]], key))), 'orders');
    firstAnswer(await k.orderTry(h, s, [[p, 2]], key), first, 'the key sent once more');
    eq((await booked(k, h)).length, 1, 'booked orders');
    eq(await k.available(p), 18, 'available');
    eq(await k.placesLeft(s), 7, 'places_left');
    await leave(k, h);
  }
});

test('again', 'a batch sent several times at once with its key is added once', async (k) => {
  const v = await k.volunteer();
  for (let round = 0; round < 3; round++) {
    const p = await k.product();
    const key = randomUUID();
    const body = { product_id: p.id, quantity: 6, best_before: day(30) };
    const first = oneThing(await burst(times(8, () => k.batchTry(v, body, key))), 'batches');
    firstAnswer(await k.batchTry(v, body, key), first, 'the key sent once more');
    eq(await k.available(p), 6, 'available');
  }
});

test('again', 'an order that was cancelled is not booked again by a late repeat of its call', async (k) => {
  const h = await k.household();
  const p = await k.food({ points: 1 }, 20);
  const s = await k.session(anyDay(), 8);
  const key = randomUUID();
  const o = await k.order(h, s, [[p, 2]], key);
  await k.cancel(h, o);
  const calls = [await k.orderTry(h, s, [[p, 2]], key), ...await burst(times(6, () => k.orderTry(h, s, [[p, 2]], key)))];
  for (const res of calls) if (good(res)) ok(sameId(res.json?.id, o.id), 'the repeat made another order');
  eq((await k.orders(h)).length, 1, 'orders of the household');
  eq((await booked(k, h)).length, 0, 'booked orders');
  eq(await k.available(p), 20, 'available');
  eq(await k.placesLeft(s), 8, 'places_left');
});

test('again', 'a key that comes back with other contents creates nothing new', async (k) => {
  const v = await k.volunteer();
  const p = await k.product();
  const key = randomUUID();
  const first = await k.batchTry(v, { product_id: p.id, quantity: 6, best_before: day(30) }, key);
  k.expectStatus(first, 201, 'POST /batches');
  const second = await k.batchTry(v, { product_id: p.id, quantity: 9, best_before: day(31) }, key);
  alive(second, 'the same key with another quantity');
  if (good(second)) ok(sameId(second.json?.id, first.json.id), 'the same key made another batch');
  eq(await k.available(p), 6, 'available');
});

test('again', 'the same change of a household sent several times leaves the points of this month alone', async (k) => {
  const month = () => day(0).slice(0, 7);
  for (let round = 0; round < 3; round++) {
    const before = month();
    const h = await k.household({ members: 3 });
    const change = () => k.req('PUT', `/households/${h.id}`, { key: k.adminKey, body: { members: 5, valid_until: h.valid_until, note: 'Ground floor' } });
    await burst(times(8, change));
    k.expectStatus(await change(), 200, 'PUT /households/{id}');
    const now = await k.get(`/households/${h.id}`, k.adminKey);
    if (month() !== before) return; // the month ended in the middle
    eq(now.members, 5, 'members');
    eq(now.points_left, 70, 'points_left this month');
  }
});

// ---- What belongs to others

test('others', 'a household that asks for the orders of a session does not see those of others', async (k) => {
  const [a, b] = await crowd(k, 2);
  const p = await k.food();
  const s = await k.session();
  await k.order(a, s, [[p, 1]]);
  await k.order(b, s, [[p, 1]]);
  for (const query of ['', `?session_id=${encodeURIComponent(s.id)}`, `?household_id=${encodeURIComponent(a.id)}`]) {
    const res = await k.req('GET', `/orders${query}`, { key: b.key });
    alive(res, `GET /orders${query}`);
    if (good(res)) ok(Array.isArray(res.json?.orders) && res.json.orders.every((o) => sameId(o.household_id, b.id)), 'the list shows the order of another household');
  }
});

test('others', 'an order cannot be made in the name of another household or with a price of its own', async (k) => {
  const [a, b] = await crowd(k, 2);
  const p = await k.food({ points: 5, value_minor: 1000 });
  const s = await k.session();
  const own = { points: 0, value_minor: 0, contribution_minor: 0 };
  for (const more of [{ household_id: a.id }, own, { status: 'collected' }]) {
    const res = await k.req('POST', '/orders', {
      key: b.key, headers: { 'Idempotency-Key': randomUUID() },
      body: { session_id: s.id, items: [{ product_id: p.id, quantity: 2, ...(more === own ? { points: 0, value_minor: 0 } : {}) }], ...more },
    });
    alive(res, 'an order with fields that are not of the caller');
    eq((await k.orders(a)).length, 0, 'orders of the other household');
    const mine = await booked(k, b);
    eq(mine.length, good(res) ? 1 : 0, 'booked orders of the caller');
    for (const o of mine) {
      ok(sameId(o.household_id, b.id), 'household_id');
      eq(o.points, 10, 'points');
      eq(o.value_minor, 2000, 'value_minor');
      eq(o.contribution_minor, 200, 'contribution_minor');
    }
    await leave(k, b);
  }
});

test('others', 'a refused cancel leaves the order of another household as it was', async (k) => {
  const [a, b] = await crowd(k, 2);
  const p = await k.food({}, 20);
  const s = await k.session(anyDay(), 8);
  const o = await k.order(a, s, [[p, 3]]);
  refused(await k.cancelTry(b, o), 'a cancel by another household');
  refused(await k.cancelTry({}, o), 'a cancel by nobody');
  refused(await k.req('POST', `/orders/${o.id}/collect`, { key: b.key }), 'another household that collects');
  eq((await k.orders(a))[0]?.status, 'booked', 'status');
  eq(await k.available(p), 17, 'available');
  eq(await k.placesLeft(s), 7, 'places_left');
});

test('others', 'the work of the back office is closed to volunteers and households, and nothing changes', async (k) => {
  const h = await k.household();
  const v = await k.volunteer();
  const name = k.name('Forbidden');
  const free = 2100 + Math.floor(Math.random() * 800);
  for (const key of [v.key, h.key]) {
    refused(await k.req('PUT', `/households/${h.id}`, { key, body: { members: 9, valid_until: day(900), note: 'Changed' } }), 'a change of a household');
    refused(await k.req('POST', '/sessions', { key, body: { starts_at: `${free}-05-10T10:00:00Z`, ends_at: `${free}-05-10T12:00:00Z`, places: 5 } }), 'a new session');
    refused(await k.req('POST', '/products', { key, body: { name, points: 0, value_minor: 0 } }), 'a new product');
    refused(await k.req('POST', '/people', { key, body: { name, role: 'volunteer' } }), 'a new volunteer');
    refused(await k.req('GET', `/reports/monthly?month=${day(0).slice(0, 7)}`, { key }), 'the report');
  }
  const now = await k.get(`/households/${h.id}`, k.adminKey);
  eq(now.members, 4, 'members');
  eq(now.valid_until, h.valid_until, 'valid_until');
  eq(now.note, 'Ground floor', 'note');
  ok(!(await k.list('/products', 'products', k.adminKey)).some((p) => p.name === name), 'the refused product is in the list');
});

test('others', 'without a key, or with a wrong one, nobody reads or writes', async (k) => {
  const h = await k.household();
  const p = await k.food({}, 20);
  const s = await k.session();
  const o = await k.order(h, s, [[p, 1]]);
  const paths = [`/households/${h.id}`, '/products', '/sessions', '/orders', `/orders?session_id=${encodeURIComponent(s.id)}`, `/reports/monthly?month=${day(0).slice(0, 7)}`];
  const keys = [undefined, 'undefined', 'null', '%', '*', "' OR '1'='1", String(h.id), h.key.slice(0, -4), k.adminKey.slice(0, -4)];
  for (const key of keys) {
    const answers = await burst(paths.map((path) => () => k.req('GET', path, { key })));
    answers.forEach((res, i) => refused(res, `GET ${paths[i].replace(/[?].*/, '')} with a wrong key`));
  }
  const name = k.name('Nobody');
  for (const key of [undefined, '%', String(h.id)]) {
    refused(await k.req('POST', '/people', { key, body: { name, role: 'volunteer' } }), 'a new volunteer with a wrong key');
    refused(await k.req('POST', '/products', { key, body: { name, points: 1, value_minor: 1 } }), 'a new product with a wrong key');
    refused(await k.batchTry({ key }, { product_id: p.id, quantity: 5, best_before: day(30) }), 'a batch with a wrong key');
    refused(await k.cancelTry({ key }, o), 'a cancel with a wrong key');
  }
  eq((await k.orders(h))[0]?.status, 'booked', 'status');
  eq(await k.available(p), 19, 'available');
});

test('others', 'nobody gets the rights of the back office with a role that does not exist', async (k) => {
  for (const role of ['admin', 'Admin', 'administrator', undefined]) {
    const res = await k.req('POST', '/people', { key: k.adminKey, body: { name: k.name('Role'), role, members: 2, valid_until: day(90), note: '' } });
    alive(res, `the role ${role}`);
    const key = res.json?.api_key;
    if (!good(res) || !key) continue;
    refused(await k.req('GET', `/reports/monthly?month=${day(0).slice(0, 7)}`, { key }), `the report for the role ${role}`);
    refused(await k.req('POST', '/products', { key, body: { name: k.name('Role'), points: 1, value_minor: 1 } }), `a product by the role ${role}`);
  }
});

// ---- What comes in

const without = (body, field) => { const { [field]: _, ...rest } = body; return rest; };

test('input', 'an order with a quantity that makes no sense is refused and changes nothing', async (k) => {
  const [p, q] = [await k.food({ points: 1 }, 20), await k.food({ points: 1 }, 20)];
  const s = await k.session(anyDay(), 8);
  const h = await k.household();
  for (const quantity of [-1, 0, 1.5, 'two', null, undefined, {}, 3e9, 1e30]) refused(await k.orderTry(h, s, [[p, quantity]]), `the quantity ${quantity}`);
  refused(await k.orderTry(h, s, [[p, 5], [q, -3]]), 'a line with less than nothing');
  refused(await k.orderTry(h, s, [[p, 3], [p, -2]]), 'a second line that takes units away');
  eq((await k.orders(h)).length, 0, 'orders of the household');
  for (const x of [p, q]) eq(await k.available(x), 20, 'available');
  eq(await k.placesLeft(s), 8, 'places_left');
  await k.order(h, s, [[p, 1]]);
});

test('input', 'a batch or a product with a number that makes no sense is refused', async (k) => {
  const v = await k.volunteer();
  const p = await k.product();
  await k.batch(v, p, 10);
  const batch = { product_id: p.id, quantity: 5, best_before: day(30) };
  for (const quantity of [-5, 2.5, 'ten', null, undefined, {}]) refused(await k.batchTry(v, { ...batch, quantity }), `a batch of ${quantity}`);
  eq(await k.available(p), 10, 'available');
  for (const quantity of [3e9, 1e30]) {
    const big = await k.product();
    const res = await k.batchTry(v, { ...batch, product_id: big.id, quantity });
    bigOrRefused(res, 'quantity', quantity, `a batch of ${quantity}`);
    eq(await k.available(big), good(res) ? quantity : 0, 'available');
  }
  const name = k.name('Wrong');
  const product = { name, points: 3, value_minor: 250 };
  for (const wrong of [{ points: -3 }, { points: 'few' }, { value_minor: -100 }, { value_minor: 12.5 }, { value_minor: 'free' }]) {
    refused(await k.req('POST', '/products', { key: k.adminKey, body: { ...product, ...wrong } }), `a product with ${JSON.stringify(wrong)}`);
  }
  for (const field of ['name', 'points', 'value_minor']) refused(await k.req('POST', '/products', { key: k.adminKey, body: without(product, field) }), `a product without ${field}`);
  ok(!(await k.list('/products', 'products', k.adminKey)).some((x) => x.name === name), 'a refused product is in the list');
});

test('input', 'a day or a month that does not exist is refused', async (k) => {
  const v = await k.volunteer();
  const p = await k.product();
  const year = 2100 + Math.floor(Math.random() * 800);
  const h = await k.household();
  for (const bad of [`${year}-02-30`, `${year}-04-31`, `${year}-13-01`, 'soon', undefined]) {
    refused(await k.req('POST', '/people', { key: k.adminKey, body: { name: k.name('Day'), role: 'household', members: 2, valid_until: bad, note: '' } }), `a household valid until ${bad}`);
    refused(await k.batchTry(v, { product_id: p.id, quantity: 5, best_before: bad }), `a batch best before ${bad}`);
    if (bad) refused(await k.req('PUT', `/households/${h.id}`, { key: k.adminKey, body: { members: 4, valid_until: bad, note: '' } }), `a change to valid until ${bad}`);
    const at = (hour) => (bad ? `${bad}T${hour}:00:00Z` : undefined);
    refused(await k.req('POST', '/sessions', { key: k.adminKey, body: { starts_at: at(10), ends_at: at(12), places: 5 } }), `a session on ${bad}`);
  }
  for (const month of [`${year}-13`, `${year}-00`, 'may']) refused(await k.req('GET', `/reports/monthly?month=${month}`, { key: k.adminKey }), `the report of ${month}`);
  eq(await k.available(p), 0, 'available');
  eq((await k.get(`/households/${h.id}`, k.adminKey)).valid_until, h.valid_until, 'valid_until');
});

test('input', 'a household or a session with a number that makes no sense is refused, and a refused change saves nothing', async (k) => {
  const h = await k.household();
  const body = { name: k.name('Household'), role: 'household', members: 4, valid_until: day(90), note: '' };
  const change = { members: 6, valid_until: day(90), note: 'Changed' };
  for (const members of [-2, 2.5, 'many']) {
    refused(await k.req('POST', '/people', { key: k.adminKey, body: { ...body, members } }), `a household of ${members}`);
    refused(await k.req('PUT', `/households/${h.id}`, { key: k.adminKey, body: { ...change, members } }), `a change to ${members} members`);
  }
  refused(await k.req('PUT', `/households/${h.id}`, { key: k.adminKey, body: { ...change, valid_until: 'soon' } }), 'a change to a day that is not a day');
  refused(await k.req('POST', '/people', { key: k.adminKey, body: without(body, 'members') }), 'a household without members');
  refused(await k.req('POST', '/people', { key: k.adminKey, body: without(body, 'name') }), 'a household without a name');
  const now = await k.get(`/households/${h.id}`, k.adminKey);
  for (const field of ['members', 'valid_until', 'note', 'points_left']) eq(now[field], h[field], `${field} after the refused changes`);
  bigOrRefused(await k.req('POST', '/people', { key: k.adminKey, body: { ...body, members: 3e9 } }), 'members', 3e9, 'a household of 3e9');

  const year = 2100 + Math.floor(Math.random() * 800);
  const session = { starts_at: `${year}-06-10T10:00:00Z`, ends_at: `${year}-06-10T12:00:00Z`, places: 5 };
  for (const wrong of [{ places: -4 }, { places: 2.5 }, { places: 'many' }, { ends_at: `${year}-06-10T09:00:00Z` }]) {
    refused(await k.req('POST', '/sessions', { key: k.adminKey, body: { ...session, ...wrong } }), `a session with ${JSON.stringify(wrong)}`);
  }
  for (const field of Object.keys(session)) refused(await k.req('POST', '/sessions', { key: k.adminKey, body: without(session, field) }), `a session without ${field}`);
});

test('input', 'an id that is not an id is refused and changes nothing', async (k) => {
  const v = await k.volunteer();
  const h = await k.household();
  const p = await k.food({}, 20);
  const s = await k.session(anyDay(), 8);
  const wrong = ['abc', '-1', '999999999999999999999999', "' OR 1=1 --", '00000000-0000-0000-0000-000000000000'];
  for (const id of wrong) {
    const at = encodeURIComponent(id);
    refused(await k.req('GET', `/households/${at}`, { key: k.adminKey }), `the household ${id}`);
    refused(await k.req('PUT', `/households/${at}`, { key: k.adminKey, body: { members: 2, valid_until: day(90), note: '' } }), `a change of the household ${id}`);
    refused(await k.cancelTry(v, { id: at }), `a cancel of the order ${id}`);
    refused(await k.req('POST', `/orders/${at}/collect`, { key: v.key }), `the order ${id} collected`);
    const res = await k.req('GET', `/orders?session_id=${at}`, { key: v.key });
    alive(res, `the orders of the session ${id}`);
    if (good(res)) eq(res.json?.orders?.length, 0, `the orders of the session ${id}`);
  }
  for (const id of [...wrong, null, undefined, {}]) {
    refused(await k.orderTry(h, { id }, [[p, 1]]), `an order for the session ${JSON.stringify(id)}`);
    refused(await k.orderTry(h, s, [[p, 1], [{ id }, 1]]), `an order of the product ${JSON.stringify(id)}`);
    refused(await k.batchTry(v, { product_id: id, quantity: 5, best_before: day(30) }), `a batch of the product ${JSON.stringify(id)}`);
  }
  eq((await k.orders(h)).length, 0, 'orders of the household');
  eq(await k.available(p), 20, 'available');
  eq(await k.placesLeft(s), 8, 'places_left');
});

test('input', 'a body that is not what it should be is refused, and the service goes on', async (k) => {
  const v = await k.volunteer();
  const h = await k.household();
  const p = await k.food({}, 20);
  const s = await k.session();
  for (const raw of ['{"name": ', 'not json', 'null', '[]', '"text"', '7', '{}']) {
    for (const [path, key] of [['/people', k.adminKey], ['/products', k.adminKey], ['/sessions', k.adminKey], ['/batches', v.key], ['/orders', h.key]]) {
      refused(await k.req('POST', path, { key, raw, headers: { 'Idempotency-Key': randomUUID() } }), `POST ${path} with ${raw}`);
    }
  }
  const half = await k.req('PUT', `/households/${h.id}`, { key: k.adminKey, raw: '{"members": 9' });
  refused(half, 'a change that is cut in the middle');
  for (const items of [null, undefined, 'bread', 3, {}, [null], [3], ['bread'], [[]], [{}]]) {
    refused(await k.req('POST', '/orders', { key: h.key, headers: { 'Idempotency-Key': randomUUID() }, body: { session_id: s.id, items } }), `an order with the items ${JSON.stringify(items)}`);
  }
  eq((await k.get(`/households/${h.id}`, k.adminKey)).members, 4, 'members');
  eq((await k.orders(h)).length, 0, 'orders of the household');
  await k.order(h, s, [[p, 1]]);
});

test('input', 'a text comes back as it went in, or is refused when it is too long', async (k) => {
  // Short enough for a service that sets a limit to the names.
  const text = `${randomUUID().slice(0, 8)} O'Neill "b"'); DROP TABLE x;-- \\ %s $1 <b>&amp; crème 食`;
  const p = await k.product({ name: text });
  eq(p.name, text, 'the name of a new product');
  const h = await k.household({ name: text, note: text });
  const saved = await k.get(`/households/${h.id}`, k.adminKey);
  eq(saved.name, text, 'the name of a household');
  eq(saved.note, text, 'the note of a household');
  await k.change(h, { note: `${text} 2` });
  eq((await k.get(`/households/${h.id}`, k.adminKey)).note, `${text} 2`, 'the note after a change');

  const long = randomBytes(6000).toString('hex');
  const product = await k.req('POST', '/products', { key: k.adminKey, body: { name: long, points: 1, value_minor: 10 } });
  bigOrRefused(product, 'name', long, 'a product with a very long name');
  const listed = await k.list('/products', 'products', k.adminKey);
  eq(listed.find((x) => sameId(x.id, p.id))?.name, text, 'the name in the list');
  if (good(product)) eq(listed.find((x) => sameId(x.id, product.json.id))?.name, long, 'the long name in the list');
  const note = await k.req('PUT', `/households/${h.id}`, { key: k.adminKey, body: { members: 4, valid_until: h.valid_until, note: long } });
  alive(note, 'a very long note');
  eq((await k.get(`/households/${h.id}`, k.adminKey)).note, good(note) ? long : `${text} 2`, 'the note after the long one');
});
