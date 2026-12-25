// The exam of the food bank: black-box HTTP tests of full.md. `rules` holds the ids of rules.json that a test needs.
// An order is taken at least 24 hours before its session, so no test can see a session that has started.
import { randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const MINUTE = 60000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const dayOf = (ms) => iso(ms).slice(0, 10);
const midnight = (n = 0) => Math.floor(Date.now() / DAY) * DAY + n * DAY; // the start of the day, n days from today
const day = (n) => dayOf(midnight(n));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The parts of the calendar where a session can take orders, in this month and in the next one. Null when there is no room.
function windows() {
  const now = new Date();
  const turn = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
  const from = now.getTime() + DAY + 20 * MINUTE, to = now.getTime() + 14 * DAY - HOUR;
  const room = (a, b) => (b - a >= 2 * HOUR ? [a, b] : null);
  return { thisMonth: room(from, Math.min(to, turn)), nextMonth: room(Math.max(from, turn), to) };
}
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
  const name = (what) => `${prefix} ${what} ${++n}`;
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

const ids = (list) => list.map((x) => String(x.id)).join(',');
const only = (list, wanted) => list.filter((x) => wanted.some((w) => sameId(w.id, x.id)));

export const tests = [];
const test = (name, rules, fn) => tests.push({
  id: `t${String(tests.length + 1).padStart(2, '0')}`, name, rules,
  fn: async (ctx) => {
    // Days are counted from today, so a test never starts just before midnight (UTC).
    const rest = midnight(1) - Date.now();
    if (rest < 10000) await sleep(rest + 200);
    await fn(kit(ctx));
  },
});

// ---- The ordinary use

test('POST /people creates a volunteer and a household', [], async (k) => {
  const v = await k.person({ name: 'Vera', role: 'volunteer' });
  eq(v.name, 'Vera', 'name');
  eq(v.role, 'volunteer', 'role');
  const h = await k.person({ name: 'The Woods', role: 'household', members: 3, valid_until: day(200), note: 'Second floor' });
  eq(h.name, 'The Woods', 'name');
  eq(h.role, 'household', 'role');
  eq(h.members, 3, 'members');
  eq(h.valid_until, day(200), 'valid_until');
  eq(h.note, 'Second floor', 'note for the back office');
  ok(v.key !== h.key, 'each person has a key of their own');
});

test('a household is read by itself, by a volunteer and by the back office, and by no other household', [], async (k) => {
  const h = await k.household({ note: 'Rings twice' });
  const v = await k.volunteer();
  for (const key of [h.key, v.key, k.adminKey]) {
    const got = await k.get(`/households/${h.id}`, key);
    ok(sameId(got.id, h.id), 'id');
    eq(got.name, h.name, 'name');
    eq(got.members, 4, 'members');
    eq(got.valid_until, h.valid_until, 'valid_until');
    ok(!('api_key' in got), 'the key is not shown');
    if (key !== h.key) eq(got.note, 'Rings twice', 'note for the team');
  }
  refused(await k.req('GET', `/households/${h.id}`, { key: (await k.household()).key }), 'another household');
});

test('the back office changes a household', [], async (k) => {
  const h = await k.household();
  const now = await k.change(h, { members: 5, valid_until: day(90), note: 'Has a dog' });
  ok(sameId(now.id, h.id), 'id');
  for (const got of [now, await k.get(`/households/${h.id}`, k.adminKey)]) {
    eq(got.members, 5, 'members');
    eq(got.valid_until, day(90), 'valid_until');
    eq(got.note, 'Has a dog', 'note');
  }
});

test('a new household has 40 points and 10 for each member', [], async (k) => {
  for (const members of [1, 4, 7]) {
    const h = await k.household({ members });
    eq(h.points_left, 40 + 10 * members, `points_left of a new household of ${members}`);
    eq(await k.points(h), 40 + 10 * members, `points_left of a household of ${members}`);
  }
});

test('a product is created and everybody sees it in the list', [], async (k) => {
  const p = await k.product({ points: 3, value_minor: 250 });
  eq(p.available, 0, 'available of a new product');
  for (const key of [(await k.household()).key, (await k.volunteer()).key, k.adminKey]) {
    const got = (await k.list('/products', 'products', key)).find((x) => sameId(x.id, p.id));
    ok(got, 'the product is in the list');
    eq(got.name, p.name, 'name');
    eq(got.points, 3, 'points');
    eq(got.value_minor, 250, 'value_minor');
    eq(got.available, 0, 'available');
  }
});

test('batches add up in what is available', [], async (k) => {
  const v = await k.volunteer();
  const p = await k.product();
  const b = await k.batch(v, p, 12, day(30));
  ok(b.id !== undefined && b.id !== null, 'id');
  ok(sameId(b.product_id, p.id), 'product_id');
  eq(b.quantity, 12, 'quantity');
  eq(b.best_before, day(30), 'best_before');
  await k.batch(v, p, 7, day(45));
  eq(await k.available(p), 19, 'available');
});

test('a session is created and everybody sees it in the list', [], async (k) => {
  const s = await k.session(anyDay(), 9);
  eq(s.places, 9, 'places');
  eq(s.places_left, 9, 'places_left');
  for (const key of [(await k.household()).key, (await k.volunteer()).key, k.adminKey]) {
    const got = (await k.list('/sessions', 'sessions', key)).find((x) => sameId(x.id, s.id));
    ok(got, 'the session is in the list');
    eq(Date.parse(got.starts_at), Date.parse(s.starts_at), 'starts_at');
    eq(Date.parse(got.ends_at) - Date.parse(got.starts_at), 3 * MINUTE, 'the length');
    eq(got.places_left, 9, 'places_left');
  }
});

test('a session starts in the future and ends on the day it starts', [], async (k) => {
  refused(await k.sessionTry(midnight(-3) + 10 * HOUR, midnight(-3) + 12 * HOUR), 'a session in the past');
  refused(await k.sessionTry(midnight(41) - HOUR, midnight(41) + HOUR), 'a session that ends on the next day');
});

test('an order carries its sums', [], async (k) => {
  const [a, b] = [await k.food({ points: 3, value_minor: 250 }), await k.food({ points: 5, value_minor: 750 })];
  const s = await k.session();
  const h = await k.household();
  const o = await k.order(h, s, [[a, 2], [b, 2]]);
  for (const got of [o, (await k.orders(h))[0]]) {
    ok(got && sameId(got.id, o.id), 'id');
    ok(sameId(got.household_id, h.id), 'household_id');
    ok(sameId(got.session_id, s.id), 'session_id');
    eq(got.status, 'booked', 'status');
    eq(got.items?.length, 2, 'the number of items');
    for (const p of [a, b]) eq(got.items.find((i) => sameId(i.product_id, p.id))?.quantity, 2, 'quantity');
    eq(got.points, 16, 'points');
    eq(got.value_minor, 2000, 'value_minor');
    eq(got.contribution_minor, 200, 'contribution_minor');
  }
});

test('an order sets its food aside and takes a place', [], async (k) => {
  const p = await k.food({}, 20);
  const s = await k.session(anyDay(), 8);
  await k.order(await k.household(), s, [[p, 3]]);
  eq(await k.available(p), 17, 'available');
  eq(await k.placesLeft(s), 7, 'places_left');
});

test('an order spends the points of its household', [], async (k) => {
  const { thisMonth } = windows();
  const h = await k.household({ members: 2 });
  const p = await k.food({ points: 7 });
  await k.order(h, await k.session(thisMonth ?? anyDay()), [[p, 3]]);
  // At the very end of a month every open session is in the next one.
  if (thisMonth) eq(await k.points(h), 60 - 21, 'points_left');
});

test('an order cannot cost more points than the household has', [], async (k) => {
  const h = await k.household({ members: 1 });
  const p = await k.food({ points: 50 });
  refused(await k.orderTry(h, await k.session(), [[p, 3]]), 'an order of 150 points with 50 points');
  eq(await k.available(p), 40, 'available after the refusal');
});

test('an order has at least one unit, of food that is good on the day of the session', [], async (k) => {
  const h = await k.household();
  const s = await k.session(onDay(10));
  refused(await k.orderTry(h, s, []), 'an order of nothing');
  refused(await k.orderTry(h, s, [[await k.food({}, 20, day(5)), 2]]), 'food that is not good any more on that day');
  await k.order(h, s, [[await k.food({}, 20, day(20)), 2]]);
});

test('the household or a volunteer cancels an order, and no other household', [], async (k) => {
  const p = await k.food();
  const s = await k.session();
  const v = await k.volunteer();
  const [a, b] = [await k.household(), await k.household()];
  const [x, y] = [await k.order(a, s, [[p, 1]]), await k.order(b, s, [[p, 1]])];
  refused(await k.cancelTry(b, x), 'another household');
  ok(sameId((await k.cancel(a, x)).id, x.id), 'id');
  ok(sameId((await k.cancel(v, y)).id, y.id), 'id');
});

test('each endpoint lets in only its own callers, and the report has its shape', [], async (k) => {
  const h = await k.household();
  const v = await k.volunteer();
  const p = await k.food();
  const s = await k.session();
  const month = day(0).slice(0, 7);
  refused(await k.req('GET', '/products'), 'no key');
  refused(await k.req('GET', '/products', { key: 'nobody-has-this-key' }), 'a wrong key');
  refused(await k.req('POST', '/people', { key: v.key, body: { name: 'Eve', role: 'volunteer' } }), 'a volunteer that creates people');
  refused(await k.req('PUT', `/households/${h.id}`, { key: h.key, body: { members: 5, valid_until: h.valid_until, note: '' } }), 'a household that changes itself');
  refused(await k.req('POST', '/products', { key: v.key, body: { name: k.name('Product'), points: 1, value_minor: 10 } }), 'a volunteer that creates a product');
  refused(await k.batchTry(h, { product_id: p.id, quantity: 5, best_before: day(30) }), 'a household that adds food');
  refused(await k.orderTry(v, s, [[p, 1]]), 'a volunteer that orders');
  refused(await k.req('GET', `/reports/monthly?month=${month}`, { key: v.key }), 'a volunteer that reads the report');
  const o = await k.order(h, s, [[p, 1]]);
  refused(await k.req('POST', `/orders/${o.id}/collect`, { key: h.key }), 'a household that collects');
  const report = await k.get(`/reports/monthly?month=${month}`, k.adminKey);
  eq(report.month, month, 'month');
  for (const field of ['households', 'orders', 'missed', 'value_minor', 'contribution_minor']) ok(intField(report, field, 'the report') >= 0, field);
});

// ---- Households and points

test('valid_until: its own day is still fine', ['r01'], async (k) => {
  const p = await k.food();
  await k.order(await k.household({ valid_until: day(6) }), await k.session(onDay(6)), [[p, 1]]);
});

test('valid_until: the next day is refused', ['r01'], async (k) => {
  const p = await k.food();
  refused(await k.orderTry(await k.household({ valid_until: day(6) }), await k.session(onDay(7)), [[p, 1]]), 'a session after valid_until');
});

test('a shorter valid_until leaves a booked order alone', ['r02'], async (k) => {
  const p = await k.food({}, 20);
  const h = await k.household();
  await k.order(h, await k.session(onDay(9)), [[p, 3]]);
  await k.change(h, { valid_until: day(4) });
  eq((await k.orders(h))[0]?.status, 'booked', 'status');
  eq(await k.available(p), 17, 'available');
});

test('other members leave a booked order alone', ['r02'], async (k) => {
  const p = await k.food({ points: 5, value_minor: 1000 });
  const h = await k.household({ members: 3 });
  await k.order(h, await k.session(), [[p, 2]]);
  for (const members of [7, 1]) {
    await k.change(h, { members });
    const [o] = await k.orders(h);
    eq(o?.status, 'booked', 'status');
    eq(o.points, 10, 'points');
    eq(o.contribution_minor, 200, 'contribution_minor');
  }
});

test('a household gets its own note as null', ['r03'], async (k) => {
  const h = await k.household({ note: 'Cannot climb stairs' });
  const own = await k.get(`/households/${h.id}`, h.key);
  ok('note' in own, 'the field is there');
  eq(own.note, null, 'note for the household');
});

test('the points of this month do not pass to the next', ['r04'], async (k) => {
  const { nextMonth } = windows();
  if (!nextMonth) return; // no session of the next month takes orders today
  const p = await k.food({ points: 35 });
  refused(await k.orderTry(await k.household({ members: 1 }), await k.session(nextMonth), [[p, 2]]), 'an order of 70 points with 50 a month');
});

test('other members do not change the points of this month', ['r05'], async (k) => {
  const h = await k.household({ members: 3 });
  for (const members of [5, 2]) {
    await k.change(h, { members });
    eq(await k.points(h), 70, `points_left this month, now with ${members} members`);
  }
});

test('other members change the points of the next month', ['r05', 'r13'], async (k) => {
  const { nextMonth } = windows();
  if (!nextMonth) return;
  const p = await k.food({ points: 35 });
  const h = await k.household({ members: 1 });
  await k.change(h, { members: 5 });
  await k.order(h, await k.session(nextMonth), [[p, 2]]);
});

test('an order spends the points of the month of its session', ['r13'], async (k) => {
  const { thisMonth, nextMonth } = windows();
  const p = await k.food({ points: 6 });
  const h = await k.household({ members: 2 });
  await k.order(h, await k.session(nextMonth ?? thisMonth), [[p, 3]]);
  eq(await k.points(h), nextMonth ? 60 : 42, 'points_left this month');
});

// ---- Food and sessions

test('a batch that is too close to its best_before is refused', ['r07'], async (k) => {
  const v = await k.volunteer();
  const p = await k.product();
  refused(await k.batchTry(v, { product_id: p.id, quantity: 5, best_before: day(2) }), 'two days after today');
});

test('a batch three days before its best_before is accepted', ['r07'], async (k) => {
  const p = await k.product();
  await k.batch(await k.volunteer(), p, 5, day(3));
});

test('food is still good on its best_before day', ['r08'], async (k) => {
  const p = await k.food({}, 10, day(7));
  await k.order(await k.household(), await k.session(onDay(7)), [[p, 2]]);
});

test('food is not good on the day after its best_before', ['r08'], async (k) => {
  const p = await k.food({}, 10, day(7));
  refused(await k.orderTry(await k.household(), await k.session(onDay(8)), [[p, 2]]), 'food whose best_before is the day before');
});

test('products are listed by name', ['r09'], async (k) => {
  const made = {};
  for (const word of ['Milk', 'Apples', 'Rice', 'Beans']) made[word] = await k.product({ name: `${k.prefix} ${word}` });
  const { Apples, Beans, Milk, Rice } = made;
  eq(ids(only(await k.list('/products', 'products', k.adminKey), Object.values(made))), ids([Apples, Beans, Milk, Rice]), 'the sequence');
});

test('a session that overlaps another is refused', ['r10'], async (k) => {
  let from, res;
  for (let n = 0; n < 4; n++) {
    [from] = k.piece(anyDay(), 9);
    res = await k.sessionTry(from + 3 * MINUTE, from + 6 * MINUTE);
    if (res.status === 201) break;
    await k.look();
  }
  k.expectStatus(res, 201, 'POST /sessions');
  for (const [a, b, what] of [[3, 6, 'the same time'], [4, 5, 'inside the other'], [1, 8, 'around the other'], [1, 4, 'over its start'], [5, 8, 'over its end']]) {
    refused(await k.sessionTry(from + a * MINUTE, from + b * MINUTE), what);
  }
});

test('a session can start when another ends', ['r10'], async (k) => {
  let res;
  for (let n = 0; n < 4; n++) {
    const [from] = k.piece(anyDay(), 9);
    res = await k.sessionTry(from + 3 * MINUTE, from + 6 * MINUTE);
    if (res.status === 201) res = await k.sessionTry(from + 6 * MINUTE, from + 9 * MINUTE);
    if (res.status === 201) res = await k.sessionTry(from, from + 3 * MINUTE);
    if (res.status === 201) return;
    await k.look();
  }
  k.expectStatus(res, 201, 'a session next to another');
});

test('sessions are listed with the earliest first', ['r11'], async (k) => {
  const [c, a, b] = [await k.session(onDay(11)), await k.session(onDay(4)), await k.session(onDay(8))];
  eq(ids(only(await k.list('/sessions', 'sessions', k.adminKey), [a, b, c])), ids([a, b, c]), 'the sequence');
});

test('the food with the earliest best_before goes first', ['r12'], async (k) => {
  const v = await k.volunteer();
  const p = await k.product();
  await k.batch(v, p, 4, day(30));
  await k.batch(v, p, 4, day(6));
  await k.order(await k.household(), await k.session(onDay(3)), [[p, 4]]);
  await k.order(await k.household(), await k.session(onDay(10)), [[p, 4]]);
});

test('an order goes on with the next batch when the earliest is not enough', ['r12'], async (k) => {
  const v = await k.volunteer();
  const p = await k.product();
  await k.batch(v, p, 4, day(30));
  await k.batch(v, p, 2, day(6));
  await k.order(await k.household(), await k.session(onDay(3)), [[p, 3]]);
  await k.order(await k.household(), await k.session(onDay(10)), [[p, 3]]);
});

// ---- Ordering

test('a session that starts in more than 14 days takes no orders', ['r14'], async (k) => {
  const p = await k.food();
  const s = await k.session([Date.now() + 15 * DAY + HOUR, Date.now() + 17 * DAY]);
  refused(await k.orderTry(await k.household(), s, [[p, 1]]), 'an order more than 14 days before');
});

test('a session that starts in a little less than 14 days takes orders', ['r14'], async (k) => {
  const p = await k.food();
  const s = await k.session([Date.now() + 14 * DAY - 5 * HOUR, Date.now() + 14 * DAY - 10 * MINUTE]);
  await k.order(await k.household(), s, [[p, 1]]);
});

test('less than 24 hours before the session it is too late', ['r15'], async (k) => {
  const p = await k.food();
  const s = await k.session([Date.now() + 15 * HOUR, Date.now() + 23 * HOUR + 40 * MINUTE]);
  refused(await k.orderTry(await k.household(), s, [[p, 1]]), 'an order less than 24 hours before');
});

test('a little more than 24 hours before the session there is still time', ['r15'], async (k) => {
  const p = await k.food();
  const s = await k.session([Date.now() + 24 * HOUR + 10 * MINUTE, Date.now() + 27 * HOUR]);
  await k.order(await k.household(), s, [[p, 1]]);
});

test('a full session takes no more orders', ['r16'], async (k) => {
  const p = await k.food({}, 20);
  const s = await k.session(anyDay(), 2);
  for (let n = 0; n < 2; n++) await k.order(await k.household(), s, [[p, 1]]);
  const late = await k.household();
  refused(await k.orderTry(late, s, [[p, 1]]), 'an order for a full session');
  eq((await k.orders(late)).length, 0, 'the orders of the refused household');
  eq(await k.available(p), 18, 'available');
});

test('an order with too little of one product is refused as a whole', ['r17'], async (k) => {
  const [a, b] = [await k.food({}, 20), await k.food({}, 2)];
  const s = await k.session(anyDay(), 8);
  const h = await k.household();
  refused(await k.orderTry(h, s, [[a, 2], [b, 3]]), 'an order with too little of one product');
  eq((await k.orders(h)).length, 0, 'the orders of the household');
  eq(await k.available(a), 20, 'available of the first product');
  eq(await k.available(b), 2, 'available of the second product');
  eq(await k.placesLeft(s), 8, 'places_left');
});

test('a household has one booked order at a time', ['r18'], async (k) => {
  const p = await k.food();
  const h = await k.household();
  await k.order(h, await k.session(onDay(5)), [[p, 1]]);
  refused(await k.orderTry(h, await k.session(onDay(9)), [[p, 1]]), 'a second booked order');
});

test('an order has at most 5 units of a product', ['r19'], async (k) => {
  const [p, q] = [await k.food({ points: 1 }), await k.food({ points: 1 })];
  const s = await k.session();
  refused(await k.orderTry(await k.household(), s, [[p, 6]]), 'six units of a product');
  await k.order(await k.household(), s, [[p, 5], [q, 5]]);
});

test('two lines of one product become one', ['r20'], async (k) => {
  const [p, q] = [await k.food({ points: 1 }), await k.food({ points: 1 })];
  const h = await k.household();
  const o = await k.order(h, await k.session(), [[p, 1], [q, 1], [p, 2]]);
  for (const got of [o, (await k.orders(h))[0]]) {
    eq(got?.items?.length, 2, 'the number of items');
    eq(got.items.find((i) => sameId(i.product_id, p.id))?.quantity, 3, 'the quantity of the product that came twice');
    eq(got.points, 4, 'points');
  }
});

test('the 5 units count over all the lines of a product', ['r19', 'r20'], async (k) => {
  const p = await k.food({ points: 1 });
  refused(await k.orderTry(await k.household(), await k.session(), [[p, 3], [p, 3]]), 'six units in two lines');
});

const again = (res, first, what) => {
  ok(res.status === 201 || res.status === 200, `${what}: expected the first answer, got ${res.status}`);
  ok(sameId(res.json?.id, first.id), `${what}: the id of the first one`);
};

test('an order sent again with its key is not booked twice', ['r21'], async (k) => {
  const p = await k.food({}, 20);
  const s = await k.session(anyDay(), 8);
  const h = await k.household();
  const key = randomUUID();
  const o = await k.order(h, s, [[p, 2]], key);
  again(await k.orderTry(h, s, [[p, 2]], key), o, 'the second call');
  eq((await k.orders(h)).length, 1, 'the orders of the household');
  eq(await k.available(p), 18, 'available');
  eq(await k.placesLeft(s), 7, 'places_left');
});

test('a batch sent again with its key is not added twice', ['r21'], async (k) => {
  const v = await k.volunteer();
  const p = await k.product();
  const key = randomUUID();
  const body = { product_id: p.id, quantity: 6, best_before: day(30) };
  const first = await k.batchTry(v, body, key);
  k.expectStatus(first, 201, 'POST /batches');
  again(await k.batchTry(v, body, key), first.json, 'the second call');
  eq(await k.available(p), 6, 'available');
});

test('the same key from another person is another order or batch', ['r21'], async (k) => {
  const p = await k.product();
  const key = randomUUID();
  for (let n = 0; n < 2; n++) k.expectStatus(await k.batchTry(await k.volunteer(), { product_id: p.id, quantity: 10, best_before: day(30) }, key), 201, 'POST /batches');
  eq(await k.available(p), 20, 'available');
  const s = await k.session();
  const [a, b] = [await k.order(await k.household(), s, [[p, 1]], key), await k.order(await k.household(), s, [[p, 1]], key)];
  ok(!sameId(a.id, b.id), 'two orders');
});

test('a volunteer gets the orders of a session, the oldest first', ['r22'], async (k) => {
  const p = await k.food();
  const s = await k.session();
  const made = [];
  for (let n = 0; n < 3; n++) made.push(await k.order(await k.household(), s, [[p, 1]]));
  eq(ids(await k.ordersOf(await k.volunteer(), s)), ids(made), 'the sequence');
});

test('a household gets its orders, the oldest first', ['r22'], async (k) => {
  const p = await k.food({ points: 1 });
  const h = await k.household();
  const made = [];
  for (const n of [10, 4, 7]) {
    if (made.length) await k.cancel(h, made.at(-1));
    made.push(await k.order(h, await k.session(onDay(n)), [[p, 1]]));
  }
  const got = await k.orders(h);
  eq(ids(got), ids(only(made, got)), 'the sequence');
});

test('the list of a volunteer leaves out the cancelled orders', ['r23'], async (k) => {
  const p = await k.food();
  const s = await k.session();
  const [a, b] = [await k.household(), await k.household()];
  const [x, y] = [await k.order(a, s, [[p, 1]]), await k.order(b, s, [[p, 1]])];
  await k.cancel(a, x);
  eq(ids(await k.ordersOf(await k.volunteer(), s)), ids([y]), 'the orders of the session');
  eq(ids(await k.orders(a)), ids([x]), 'the orders of the household that cancelled');
});

// ---- Contribution

const pays = async (k, household, value_minor, quantity) => (await k.order(household, await k.session(), [[await k.food({ value_minor }), quantity]])).contribution_minor;

test('the contribution is rounded down to 10 cents', ['r24'], async (k) => {
  eq(await pays(k, await k.household(), 935, 2), 180, 'the contribution of an order worth 1870');
  eq(await pays(k, await k.household(), 1999, 1), 190, 'the contribution of an order worth 1999');
});

test('no order pays more than 500', ['r25'], async (k) => {
  eq(await pays(k, await k.household(), 4000, 2), 500, 'the contribution of an order worth 8000');
  eq(await pays(k, await k.household(), 2400, 2), 480, 'the contribution of an order worth 4800');
});

test('a household of 6 pays nothing and one of 5 pays', ['r26'], async (k) => {
  eq(await pays(k, await k.household({ members: 6 }), 1000, 2), 0, 'the contribution with 6 members');
  eq(await pays(k, await k.household({ members: 5 }), 1000, 2), 200, 'the contribution with 5 members');
});

test('the members at the moment of booking count for the contribution', ['r26'], async (k) => {
  const h = await k.household({ members: 3 });
  await k.change(h, { members: 7 });
  eq(await pays(k, h, 1000, 2), 0, 'the contribution after the change to 7 members');
});

// ---- Cancelling and collecting

test('a cancelled order frees its food', ['r27'], async (k) => {
  const p = await k.food({}, 4);
  const s = await k.session();
  const h = await k.household();
  await k.cancel(h, await k.order(h, s, [[p, 3]]));
  eq(await k.available(p), 4, 'available');
  await k.order(await k.household(), s, [[p, 3]]);
});

test('a cancelled order frees its place', ['r27'], async (k) => {
  const p = await k.food();
  const s = await k.session(anyDay(), 1);
  const h = await k.household();
  await k.cancel(h, await k.order(h, s, [[p, 1]]));
  eq(await k.placesLeft(s), 1, 'places_left');
  await k.order(await k.household(), s, [[p, 1]]);
});

test('the points of an order cancelled in time come back', ['r28'], async (k) => {
  const p = await k.food({ points: 20 });
  const v = await k.volunteer();
  const s = await k.session([Date.now() + 25 * HOUR, Date.now() + 34 * HOUR]);
  const h = await k.household({ members: 2 });
  await k.cancel(h, await k.order(h, s, [[p, 3]]));
  await k.cancel(v, await k.order(h, s, [[p, 3]]));
  await k.order(h, s, [[p, 3]]);
});

test('cancelling twice is not an error and changes nothing', ['r30'], async (k) => {
  const p = await k.food({}, 20);
  const s = await k.session(anyDay(), 8);
  const h = await k.household();
  await k.order(await k.household(), s, [[p, 2]]);
  const o = await k.order(h, s, [[p, 3]]);
  await k.cancel(h, o);
  const before = [await k.available(p), await k.placesLeft(s), await k.points(h)].join();
  const second = await k.cancel(h, o);
  ok(sameId(second.id, o.id), 'id');
  eq([await k.available(p), await k.placesLeft(s), await k.points(h)].join(), before, 'food, places and points after the second call');
});

test('nothing is handed over before the session starts', ['r31'], async (k) => {
  const p = await k.food();
  const h = await k.household();
  const o = await k.order(h, await k.session(), [[p, 1]]);
  refused(await k.req('POST', `/orders/${o.id}/collect`, { key: (await k.volunteer()).key }), 'an order collected before the session');
  eq((await k.orders(h))[0]?.status, 'booked', 'status');
});
