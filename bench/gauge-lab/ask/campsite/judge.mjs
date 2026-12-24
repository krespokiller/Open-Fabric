// The exam of the campsite: black-box HTTP tests of the business rules of full.md.
// `rules` has the ids of all the rules of rules.json that a service has to meet for the test to pass.
import { randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const DAY = 86400000;
const plus = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
const summer = (day) => ['07', '08'].includes(day.slice(5, 7));
const span = (day, n) => Array.from({ length: n }, (_, i) => plus(day, i));

// The helpers of one test. Close to midnight UTC it waits for the new day, so that "today" does not change halfway.
async function site(ctx) {
  const left = DAY - (Date.now() % DAY);
  if (left < 25000) await new Promise((done) => setTimeout(done, left + 1500));
  const today = new Date().toISOString().slice(0, 10);
  const admin = ctx.adminKey;
  let n = 0;
  const day = (offset) => plus(today, offset);
  // The first day, from `min` days after today, that `good` accepts.
  const find = (good, min = 5, max = 355) => {
    for (let i = min; i <= max; i++) if (good(day(i))) return day(i);
    return fail('the test found no day');
  };
  // A day that starts `nights` nights out of July and August, or in them.
  const quiet = (nights, min = 20) => find((d) => !span(d, nights).some(summer), min);
  const hot = (nights) => find((d) => span(d, nights).every(summer));
  // The same, but any of the year: for what the whole campsite shares.
  const quietAny = (nights) => {
    const all = Array.from({ length: 300 }, (_, i) => day(30 + i)).filter((d) => !span(d, nights).some(summer));
    return all[Math.floor(Math.random() * all.length)];
  };

  const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
  const good = (res, status, what) => { ctx.expectStatus(res, status, what); return res.json; };
  const get = async (path, key = admin) => good(await ctx.req('GET', path, { key }), 200, `GET ${path}`);

  const person = async (role = 'guest', key = admin) => {
    const p = good(await ctx.req('POST', '/people', { key, body: { name: `${ctx.prefix} ${role} ${++n}`, role } }), 201, `create a ${role}`);
    ok(p?.id != null && typeof p.api_key === 'string' && p.api_key, 'a new person has an id and an api_key');
    return { id: p.id, key: p.api_key, json: p };
  };
  const pitch = async ({ name = `${ctx.prefix} pitch ${++n}`, kind = 'tent', max_people = 6, night_minor = 2000 } = {}) => {
    const p = good(await ctx.req('POST', '/pitches', { key: admin, body: { name, kind, max_people, night_minor } }), 201, 'create a pitch');
    ok(p?.id != null, 'a new pitch has an id');
    return p;
  };
  const tryBook = (key, p, from, nights, { guest, adults = 2, children = 0, extras = [], idem = randomUUID() } = {}) =>
    ctx.req('POST', '/stays', { key, headers: { 'Idempotency-Key': idem }, body: { ...(guest && { guest_id: guest.id }), pitch_id: p.id, from, to: plus(from, nights), adults, children, extras } });
  // The back office books, for a new guest if none is given.
  const book = async (p, from, nights, more = {}) => {
    const guest = more.guest ?? await person();
    return good(await tryBook(admin, p, from, nights, { ...more, guest }), 201, 'book a stay');
  };
  const own = async (guest, p, from, nights, more = {}) => good(await tryBook(guest.key, p, from, nights, more), 201, 'a guest books a stay');
  const act = (s, call, key = admin) => ctx.req('POST', `/stays/${s.id}/${call}`, { key });
  const does = async (s, call, key = admin) => good(await act(s, call, key), 200, call);
  const change = (s, fields, key = admin) => ctx.req('PUT', `/stays/${s.id}`, { key, body: { from: s.from, to: s.to, adults: s.adults, children: s.children, extras: s.extras, ...fields } });
  const changed = async (s, fields, key = admin) => good(await change(s, fields, key), 200, 'change a stay');
  const stay = (s, key = admin) => get(`/stays/${s.id}`, key);
  const bill = async (s, key = admin) => {
    const b = await get(`/stays/${s.id}/bill`, key);
    for (const f of ['pitch_minor', 'people_minor', 'extras_minor', 'total_minor', 'paid_minor', 'due_minor']) intField(b, f, 'bill');
    return b;
  };
  const money = (s, type, amount_minor, idem = randomUUID(), key = admin) => ctx.req('POST', `/stays/${s.id}/payments`, { key, headers: { 'Idempotency-Key': idem }, body: { type, amount_minor } });
  const pay = async (s, amount, type = 'payment') => good(await money(s, type, amount), 201, `write down a ${type}`);
  const settle = async (s) => { const { due_minor: due } = await bill(s); if (due > 0) await pay(s, due); };
  const arrived = async (p, nights = 4, more = {}) => { const s = await book(p, today, nights, more); await settle(s); return does(s, 'arrive'); };
  const has = (list, x) => { ok(Array.isArray(list), 'a list was expected'); return list.some((y) => sameId(y?.id, x.id)); };
  const order = (list, items, what) => {
    ok(Array.isArray(list), `${what}: a list was expected`);
    eq(list.map((x) => items.findIndex((y) => sameId(x?.id, y.id))).filter((i) => i >= 0).join(), items.map((_, i) => i).join(), what);
  };
  const free = async (from, nights, number = 2, key = admin) => (await get(`/pitches/free?from=${from}&to=${plus(from, nights)}&people=${number}`, key)).pitches;
  return { ...ctx, admin, today, day, find, quiet, hot, quietAny, refused, good, get, person, pitch, tryBook, book, own, act, does, change, changed, stay, bill, money, pay, settle, arrived, has, order, free };
}

const same = (s, want, what) => {
  for (const [k, v] of Object.entries(want)) {
    if (k === 'extras') eq(JSON.stringify([...(s?.extras ?? fail(`${what}: no extras`))].sort()), JSON.stringify([...v].sort()), `${what}: extras`);
    else if (k.endsWith('id')) ok(sameId(s?.[k], v), `${what}: ${k}`);
    else eq(s?.[k], v, `${what}: ${k}`);
  }
};
const sums = (b, want, what = 'bill') => { for (const [k, v] of Object.entries(want)) eq(b[`${k}_minor`], v, `${what}: ${k}_minor`); };

const list = [];
const test = (name, rules, fn) => list.push({ id: `t${String(list.length + 1).padStart(2, '0')}`, name, rules, fn: async (ctx) => fn(await site(ctx)) });

// ---- The rest of the brief ----

test('people and pitches are created and returned whole', [], async (c) => {
  eq((await c.req('GET', '/health')).status, 200, 'health');
  for (const role of ['guest', 'reception']) {
    const p = await c.person(role);
    eq(p.json.role, role, 'role');
    ok(p.json.name.startsWith(c.prefix), 'name');
  }
  const desk = await c.person('reception');
  await c.person('guest', desk.key);
  for (const kind of ['tent', 'caravan', 'cabin']) {
    const name = `${c.prefix} ${kind}`;
    same(await c.pitch({ name, kind, max_people: 5, night_minor: 3100 }), { name, kind, max_people: 5, night_minor: 3100 }, 'pitch');
  }
});

test('a guest books a stay and reads it', [], async (c) => {
  const g = await c.person(), p = await c.pitch(), from = c.quiet(4);
  const want = { guest_id: g.id, pitch_id: p.id, status: 'booked', from, to: plus(from, 4), nights: 4, adults: 2, children: 1, extras: ['electricity', 'second_tent'] };
  const s = await c.own(g, p, from, 4, { children: 1, extras: want.extras });
  same(s, want, 'new stay');
  same(await c.stay(s, g.key), { id: s.id, ...want }, 'stay read by the guest');
  const mine = (await c.get('/stays', g.key)).stays;
  ok(c.has(mine, s), 'the stay is in the list of the guest');
  same(mine.find((x) => sameId(x.id, s.id)), want, 'stay in the list');
});

test('reception books for a guest', [], async (c) => {
  const g = await c.person(), other = await c.person(), desk = await c.person('reception'), p = await c.pitch(), from = c.quiet(3);
  const s = c.good(await c.tryBook(desk.key, p, from, 3, { guest: g }), 201, 'reception books');
  same(s, { guest_id: g.id, status: 'booked', nights: 3, extras: [] }, 'new stay');
  same(await c.stay(s, desk.key), { id: s.id, guest_id: g.id }, 'read by reception');
  same(await c.stay(s, g.key), { id: s.id, guest_id: g.id }, 'read by the guest');
  ok(!c.has((await c.get('/stays', other.key)).stays, s), 'the stay is not in the list of another guest');
});

test('free pitches are the ones that are free and big enough', [], async (c) => {
  const g = await c.person(), from = c.quiet(12);
  const small = await c.pitch({ max_people: 2 }), big = await c.pitch({ max_people: 4 }), busy = await c.pitch({ max_people: 4 });
  const s = await c.book(busy, plus(from, 2), 3);
  const four = await c.free(from, 4, 4, g.key);
  ok(c.has(four, big), 'a free pitch that is big enough');
  same(four.find((x) => sameId(x.id, big.id)), { name: big.name, kind: 'tent', max_people: 4, night_minor: 2000 }, 'free pitch');
  ok(!c.has(four, small), 'a pitch that is too small');
  ok(!c.has(four, busy), 'a pitch that is taken on some of the nights');
  ok(c.has(await c.free(from, 4, 2), small), 'a small pitch for few people');
  ok(c.has(await c.free(plus(from, 8), 3, 4), busy), 'a pitch that is taken on other nights');
  await c.does(s, 'cancel');
  ok(c.has(await c.free(from, 4, 4), busy), 'a pitch after a cancelled stay');
});

test('two stays never share a night on a pitch', [], async (c) => {
  const g = await c.person(), p = await c.pitch(), from = c.quiet(20);
  const s = await c.book(p, plus(from, 5), 5);
  for (const [at, nights] of [[5, 5], [3, 3], [9, 3], [6, 3], [3, 9]]) c.refused(await c.tryBook(g.key, p, plus(from, at), nights), 'a taken night');
  await c.own(g, p, plus(from, 13), 3);
  await c.does(s, 'cancel');
  await c.own(g, p, plus(from, 6), 3);
});

test('the bill of the example, and payments', [], async (c) => {
  const g = await c.person(), p = await c.pitch({ night_minor: 2400 }), s = await c.own(g, p, c.quiet(2), 2, { extras: ['electricity'] });
  const b = await c.bill(s, g.key);
  ok(sameId(b.stay_id, s.id), 'stay_id');
  sums(b, { pitch: 4800, people: 2400, extras: 1000, total: 8200, paid: 0, due: 8200 });
  sums(await c.pay(s, 5000), { total: 8200, paid: 5000, due: 3200 }, 'first payment');
  sums(await c.pay(s, 3200), { total: 8200, paid: 8200, due: 0 }, 'second payment');
  sums(await c.bill(s), { total: 8200, paid: 8200, due: 0 });
});

test('the three extras cost their price each night', [], async (c) => {
  const p = await c.pitch({ night_minor: 1500 }), s = await c.book(p, c.quietAny(3), 3, { adults: 3, extras: ['electricity', 'second_tent', 'dog'] });
  try {
    sums(await c.bill(s), { pitch: 4500, people: 5400, extras: 4500, total: 14400, due: 14400 });
  } finally { await c.act(s, 'cancel'); }
});

test('a booked stay can change, and its bill with it', [], async (c) => {
  const g = await c.person(), p = await c.pitch(), from = c.quiet(12), s = await c.own(g, p, plus(from, 3), 3, { extras: ['electricity'] });
  const want = { from: plus(from, 1), to: plus(from, 6), adults: 3, children: 0, extras: ['second_tent'] };
  same(await c.changed(s, want, g.key), { ...want, id: s.id, pitch_id: p.id, guest_id: g.id, status: 'booked', nights: 5 }, 'changed stay');
  same(await c.stay(s), { ...want, nights: 5 }, 'stay read again');
  sums(await c.bill(s), { pitch: 10000, people: 9000, extras: 3500, total: 22500 });
});

test('a changed stay respects the other stays and the size of the pitch', [], async (c) => {
  const p = await c.pitch({ max_people: 3 }), from = c.quiet(16), s = await c.book(p, from, 3);
  await c.book(p, plus(from, 8), 3);
  c.refused(await c.change(s, { to: plus(from, 10) }), 'a change into the nights of another stay');
  c.refused(await c.change(s, { adults: 4 }), 'a change to too many adults');
  c.refused(await c.change(s, { to: from }), 'a change to no nights');
  same(await c.stay(s), { from, to: plus(from, 3), adults: 2 }, 'stay after the refusals');
  c.refused(await c.tryBook(c.admin, p, plus(from, 13), 3, { guest: await c.person(), adults: 4 }), 'a new stay with too many adults');
  await c.changed(s, { to: plus(from, 5), adults: 3 });
});

test('money is given back when the stay gets cheaper', [], async (c) => {
  const p = await c.pitch(), s = await c.book(p, c.quiet(3), 3, { extras: ['electricity', 'second_tent'] });
  sums(await c.pay(s, 13200), { paid: 13200, due: 0 }, 'payment');
  await c.changed(s, { extras: [] });
  sums(await c.bill(s), { total: 9600, paid: 13200, due: -3600 });
  sums(await c.pay(s, 1600, 'refund'), { paid: 11600, due: -2000 }, 'refund');
  sums(await c.pay(s, 2000, 'refund'), { paid: 9600, due: 0 }, 'second refund');
});

test('nobody comes in without the right key', [], async (c) => {
  const g = await c.person(), desk = await c.person('reception'), p = await c.pitch(), s = await c.own(g, p, c.quiet(3), 3);
  const body = { name: `${c.prefix} no`, kind: 'tent', max_people: 2, night_minor: 1000 };
  for (const key of [null, `${c.prefix}-nobody`]) {
    for (const path of ['/stays', `/stays/${s.id}`, `/stays/${s.id}/bill`, `/days/${s.from}`]) c.refused(await c.req('GET', path, { key }), 'a call without a good key');
    c.refused(await c.act(s, 'cancel', key), 'a cancel without a good key');
  }
  c.refused(await c.req('POST', '/pitches', { key: g.key, body }), 'a guest creates a pitch');
  c.refused(await c.req('POST', '/pitches', { key: desk.key, body }), 'reception creates a pitch');
  c.refused(await c.req('POST', '/people', { key: g.key, body: { name: 'x', role: 'guest' } }), 'a guest creates a person');
  c.refused(await c.req('GET', `/days/${s.from}`, { key: g.key }), 'a guest reads a day');
  c.refused(await c.money(s, 'payment', 100, randomUUID(), g.key), 'a guest writes down a payment');
  same(await c.stay(s), { status: 'booked' }, 'stay');
  sums(await c.bill(s), { paid: 0 });
});

test('a guest cannot touch the stay of somebody else, nor do the work of reception', [], async (c) => {
  const g = await c.person(), other = await c.person(), p = await c.pitch(), s = await c.own(g, p, c.today, 4);
  c.refused(await c.req('GET', `/stays/${s.id}`, { key: other.key }), 'read');
  c.refused(await c.req('GET', `/stays/${s.id}/bill`, { key: other.key }), 'bill');
  c.refused(await c.change(s, { adults: 3 }, other.key), 'change');
  c.refused(await c.act(s, 'cancel', other.key), 'cancel');
  await c.settle(s);
  c.refused(await c.act(s, 'arrive', g.key), 'a guest records the arrival');
  same(await c.stay(s), { status: 'booked', adults: 2 }, 'stay');
});

test('a whole visit, from the booking to the departure', [], async (c) => {
  const g = await c.person(), desk = await c.person('reception'), p = await c.pitch();
  const s = c.good(await c.tryBook(desk.key, p, c.today, 4, { guest: g }), 201, 'book');
  const { due_minor: due } = await c.bill(s, desk.key);
  sums(c.good(await c.money(s, 'payment', due, randomUUID(), desk.key), 201, 'pay'), { paid: due, due: 0 }, 'payment');
  same(await c.does(s, 'arrive', desk.key), { id: s.id, status: 'arrived' }, 'arrive');
  same(await c.stay(s, g.key), { status: 'arrived' }, 'stay after the arrival');
  same(await c.does(s, 'leave', desk.key), { id: s.id, status: 'left' }, 'leave');
  same(await c.stay(s, g.key), { status: 'left', from: c.today, to: c.day(4) }, 'stay after the departure');
});

test('each call needs a stay with the right status', [], async (c) => {
  const p = await c.pitch(), q = await c.pitch(), s = await c.book(p, c.today, 4);
  await c.settle(s);
  c.refused(await c.act(s, 'leave'), 'a booked stay leaves');
  await c.does(s, 'arrive');
  c.refused(await c.act(s, 'cancel'), 'an arrived stay is cancelled');
  await c.does(s, 'leave');
  c.refused(await c.act(s, 'cancel'), 'a stay that left is cancelled');
  c.refused(await c.change(s, { adults: 3 }), 'a stay that left changes');
  const t = await c.book(q, c.today, 4);
  await c.settle(t);
  same(await c.does(t, 'cancel'), { id: t.id, status: 'cancelled' }, 'cancel');
  c.refused(await c.act(t, 'arrive'), 'a cancelled stay arrives');
  c.refused(await c.change(t, { adults: 3 }), 'a cancelled stay changes');
  same(await c.stay(t), { status: 'cancelled', adults: 2 }, 'cancelled stay');
});

test('the page of a day', [], async (c) => {
  const p = await c.pitch(), from = c.quiet(3), to = plus(from, 3), page = (d) => c.get(`/days/${d}`);
  const before = await page(from), lastBefore = await page(plus(to, -1)), endBefore = await page(to);
  const s = await c.book(p, from, 3, { children: 1 }), after = await page(from);
  eq(after.day, from, 'day');
  ok(c.has(after.arrivals, s), 'the stay is in arrivals');
  same(after.arrivals.find((x) => sameId(x.id, s.id)), { pitch_id: p.id, from, to, status: 'booked' }, 'arrival');
  eq(after.sleeping, intField(before, 'sleeping', 'day') + 3, 'sleeping on the first night');
  eq((await page(plus(to, -1))).sleeping, lastBefore.sleeping + 3, 'sleeping on the last night');
  eq((await page(to)).sleeping, endBefore.sleeping, 'sleeping on the day to');
  await c.does(s, 'cancel');
  eq((await page(from)).sleeping, before.sleeping, 'sleeping after a cancel');
  const t = await c.arrived(p);
  ok(c.has((await page(t.to)).departures, t), 'the stay is in departures');
});

// ---- One rule each ----

test('who creates a receptionist', ['r01'], async (c) => {
  const desk = await c.person('reception');
  c.refused(await c.req('POST', '/people', { key: desk.key, body: { name: `${c.prefix} second`, role: 'reception' } }), 'reception creates reception');
});

test('the stay of somebody else does not exist', ['r02'], async (c) => {
  const g = await c.person(), other = await c.person(), p = await c.pitch(), s = await c.own(g, p, c.quiet(3), 3);
  eq((await c.req('GET', `/stays/${s.id}`, { key: other.key })).status, 404, 'read');
  eq((await c.req('GET', `/stays/${s.id}/bill`, { key: other.key })).status, 404, 'bill');
  eq((await c.change(s, { adults: 3 }, other.key)).status, 404, 'change');
  eq((await c.act(s, 'cancel', other.key)).status, 404, 'cancel');
});

test('one stay starts on the day another ends', ['r03'], async (c) => {
  const p = await c.pitch(), from = c.quiet(12);
  await c.book(p, plus(from, 4), 3);
  ok(c.has(await c.free(plus(from, 7), 3), p), 'free from the day the other ends');
  await c.book(p, plus(from, 7), 3);
  await c.book(p, plus(from, 1), 3);
});

test('how far back a stay can start', ['r04'], async (c) => {
  const g = await c.person(), desk = await c.person('reception'), some = await c.person();
  const typed = async (from, to) => c.tryBook(desk.key, await c.pitch(), c.day(from), to - from, { guest: some });
  c.refused(await typed(-4, 2), 'reception, 4 days ago');
  c.refused(await typed(-3, 0), 'reception, a stay that has ended');
  same(c.good(await typed(-3, 2), 201, 'reception, 3 days ago'), { from: c.day(-3), nights: 5 }, 'stay');
  c.refused(await c.tryBook(g.key, await c.pitch(), c.day(-1), 4), 'a guest, yesterday');
  await c.own(g, await c.pitch(), c.today, 4);
});

test('how far ahead a stay can start', ['r05'], async (c) => {
  const g = await c.person(), p = await c.pitch();
  c.refused(await c.tryBook(g.key, p, c.day(366), 3), '366 days ahead');
  await c.own(g, p, c.day(365), 3);
});

test('how long a stay can last', ['r06'], async (c) => {
  const g = await c.person(), p = await c.pitch(), from = c.day(20);
  c.refused(await c.tryBook(g.key, p, from, 29), '29 nights');
  const s = await c.own(g, p, from, 28);
  eq(s.nights, 28, 'nights');
  c.refused(await c.change(s, { to: plus(from, 29) }, g.key), 'a change to 29 nights');
});

test('the shortest stay in summer', ['r07'], async (c) => {
  const g = await c.person(), p = await c.pitch();
  const from = c.hot(5);
  c.refused(await c.tryBook(g.key, p, from, 1), '1 night in summer');
  c.refused(await c.tryBook(g.key, p, from, 2), '2 nights in summer');
  await c.own(g, p, from, 3);
  // A first or a last night of summer, whichever is at hand: `edge` is the first day of the other season.
  const edge = c.find((d) => summer(d) !== summer(plus(d, -1)), 10, 350), q = await c.pitch();
  c.refused(await c.tryBook(g.key, q, plus(edge, -1), 2), '2 nights, one of them in summer');
  await c.own(g, q, summer(edge) ? plus(edge, -2) : edge, 2);
});

test('children and the size of the pitch', ['r08'], async (c) => {
  const g = await c.person(), p = await c.pitch({ max_people: 4 }), from = c.quiet(3);
  c.refused(await c.tryBook(g.key, p, from, 3, { adults: 2, children: 3 }), '5 people for 4 places');
  const s = await c.own(g, p, from, 3, { adults: 2, children: 2 });
  c.refused(await c.change(s, { children: 3 }, g.key), 'a change to 5 people');
});

test('children alone', ['r09'], async (c) => {
  const g = await c.person(), p = await c.pitch(), from = c.quiet(3);
  c.refused(await c.tryBook(g.key, p, from, 3, { adults: 0, children: 2 }), 'no adult');
  const s = await c.own(g, p, from, 3, { adults: 1, children: 2 });
  c.refused(await c.change(s, { adults: 0 }, g.key), 'a change to no adult');
});

test('how many booked stays a guest has', ['r10'], async (c) => {
  const g = await c.person(), from = c.quiet(3), mine = [];
  mine.push(await c.own(g, await c.pitch(), c.today, 4));
  for (let i = 0; i < 2; i++) mine.push(await c.own(g, await c.pitch(), from, 3));
  const p = await c.pitch();
  c.refused(await c.tryBook(g.key, p, from, 3), 'the guest books a fourth');
  c.refused(await c.tryBook(c.admin, p, from, 3, { guest: g }), 'the back office books a fourth');
  await c.changed(mine[1], { adults: 3 }, g.key);
  await c.does(mine[1], 'cancel', g.key);
  await c.own(g, p, from, 3);
  await c.settle(mine[0]);
  await c.does(mine[0], 'arrive');
  await c.own(g, await c.pitch(), from, 3);
});

test('a booking comes again', ['r11'], async (c) => {
  const g = await c.person(), p = await c.pitch(), q = await c.pitch(), from = c.quiet(3), idem = randomUUID();
  const s = await c.own(g, p, from, 3, { idem });
  const again = await c.own(g, p, from, 3, { idem });
  same(again, { id: s.id, guest_id: s.guest_id, pitch_id: p.id, status: 'booked', from, to: s.to, nights: 3, adults: 2, children: 0, extras: [] }, 'second answer');
  c.refused(await c.tryBook(g.key, q, from, 3, { idem, adults: 3 }), 'the same key with other content');
  eq((await c.get('/stays', g.key)).stays.length, 1, 'stays of the guest');
});

test('a payment comes again', ['r11'], async (c) => {
  const s = await c.book(await c.pitch(), c.quiet(3), 3), idem = randomUUID();
  const first = c.good(await c.money(s, 'payment', 1000, idem), 201, 'payment');
  await c.pay(s, 500);
  const again = c.good(await c.money(s, 'payment', 1000, idem), 201, 'the same payment');
  for (const f of ['total_minor', 'paid_minor', 'due_minor']) eq(again[f], first[f], `second answer: ${f}`);
  c.refused(await c.money(s, 'payment', 1100, idem), 'the same key with other content');
  sums(await c.bill(s), { paid: 1500 });
});

test('where a second tent is possible', ['r12'], async (c) => {
  const g = await c.person(), from = c.quiet(3), caravan = await c.pitch({ kind: 'caravan' }), cabin = await c.pitch({ kind: 'cabin' });
  c.refused(await c.tryBook(g.key, caravan, from, 3, { extras: ['second_tent'] }), 'on a caravan pitch');
  c.refused(await c.tryBook(g.key, cabin, from, 3, { extras: ['second_tent'] }), 'in a cabin');
  await c.own(g, await c.pitch(), from, 3, { extras: ['second_tent'] });
  const s = await c.own(g, caravan, from, 3);
  c.refused(await c.change(s, { extras: ['second_tent'] }, g.key), 'a change on a caravan pitch');
});

test('how many dogs sleep here on a night', ['r13'], async (c) => {
  const from = c.quietAny(6), made = [], extras = ['dog'];
  const dog = async (at, nights) => { const s = await c.book(await c.pitch(), plus(from, at), nights, { extras }); made.push(s); return s; };
  const more = async (at, nights) => c.tryBook(c.admin, await c.pitch(), plus(from, at), nights, { extras, guest: await c.person() });
  try {
    for (const at of [0, 0, 3, 3]) await dog(at, 3);
    await dog(1, 4);
    const s = await dog(0, 3);
    c.refused(await more(0, 3), 'a fifth dog on a night');
    c.refused(await more(2, 3), 'a fifth dog on one night only');
    const quiet = await c.book(await c.pitch(), from, 3);
    c.refused(await c.change(quiet, { extras }), 'a change that brings a fifth dog');
    await c.changed(s, { adults: 3 });
    await c.does(s, 'cancel');
    await dog(0, 3);
  } finally { for (const s of made) await c.act(s, 'cancel'); }
});

test('the dogs of guests who have left', ['r13'], async (c) => {
  const made = [], extras = ['dog'];
  const dog = async (from, nights) => { const s = await c.book(await c.pitch(), from, nights, { extras }); made.push(s); return s; };
  try {
    const s = await dog(c.today, 5);
    for (let i = 0; i < 3; i++) await dog(c.day(1), 4);
    c.refused(await c.tryBook(c.admin, await c.pitch(), c.day(1), 4, { extras, guest: await c.person() }), 'a fifth dog');
    await c.settle(s);
    await c.does(s, 'arrive');
    await c.does(s, 'leave');
    await dog(c.day(1), 4);
  } finally { for (const s of made) await c.act(s, 'cancel'); }
});

test('until when a guest changes a stay', ['r14'], async (c) => {
  const g = await c.person(), desk = await c.person('reception');
  const three = await c.own(g, await c.pitch(), c.day(3), 4), two = await c.own(g, await c.pitch(), c.day(2), 4);
  await c.changed(three, { adults: 3 }, g.key);
  c.refused(await c.change(two, { adults: 3 }, g.key), 'a guest, two days before');
  await c.changed(two, { adults: 3 }, desk.key);
});

test('what changes after the arrival', ['r15'], async (c) => {
  const s = await c.arrived(await c.pitch({ max_people: 12 }), 5, { adults: 2, children: 2, extras: ['electricity'] });
  c.refused(await c.change(s, { to: plus(s.to, -1) }), 'fewer nights');
  c.refused(await c.change(s, { adults: 1 }), 'fewer adults');
  c.refused(await c.change(s, { children: 1 }), 'fewer children');
  c.refused(await c.change(s, { adults: 3, children: 1 }), 'an adult for a child');
  c.refused(await c.change(s, { extras: ['second_tent'] }), 'one extra for another');
  await c.change(s, { from: c.day(1), to: plus(s.to, 1) });
  eq((await c.stay(s)).from, c.today, 'from after the arrival');
  const want = { from: c.today, to: plus(s.to, 2), adults: 3, children: 3, extras: ['electricity', 'second_tent'] };
  same(await c.changed(s, want), { ...want, status: 'arrived', nights: 7 }, 'more of everything');
});

test('the first day for an arrival', ['r16'], async (c) => {
  const early = await c.book(await c.pitch(), c.day(1), 4), now = await c.book(await c.pitch(), c.today, 4);
  await c.settle(early);
  await c.settle(now);
  c.refused(await c.act(early, 'arrive'), 'the day before');
  await c.does(now, 'arrive');
});

test('what is paid before the arrival', ['r17'], async (c) => {
  const s = await c.book(await c.pitch(), c.today, 4);
  c.refused(await c.act(s, 'arrive'), 'nothing paid');
  const enough = Math.ceil((await c.bill(s)).total_minor * 3 / 10);
  await c.pay(s, enough - 1);
  c.refused(await c.act(s, 'arrive'), 'a cent too little');
  await c.pay(s, 1);
  await c.does(s, 'arrive');
});

test('nobody leaves with something to pay', ['r19'], async (c) => {
  const s = await c.book(await c.pitch(), c.today, 4), { total_minor: total } = await c.bill(s);
  await c.pay(s, total - 1);
  await c.does(s, 'arrive');
  c.refused(await c.act(s, 'leave'), 'a cent to pay');
  same(await c.stay(s), { status: 'arrived' }, 'stay');
  await c.pay(s, 1);
  await c.does(s, 'leave');
});

test('nobody leaves with something to get back', ['r19'], async (c) => {
  const s = await c.book(await c.pitch(), c.today, 4, { extras: ['electricity'] });
  await c.settle(s);
  const { due_minor: due } = await c.bill(await c.changed(s, { extras: [] }));
  if (due >= 0) return; // This service owes nothing here: that is not what this test is about.
  await c.does(s, 'arrive');
  c.refused(await c.act(s, 'leave'), 'we owe money');
  await c.pay(s, -due, 'refund');
  await c.does(s, 'leave');
});

test('the pitch after an early departure', ['r20'], async (c) => {
  const p = await c.pitch(), g = await c.person(), s = await c.arrived(p, 6);
  await c.does(s, 'leave');
  if ((await c.tryBook(c.admin, p, c.today, 4, { guest: g })).status === 201) return;
  // A service that never lets a stay start on the day another ends is asked for the next day.
  const q = await c.pitch(), from = c.quiet(8);
  await c.book(q, from, 3);
  if ((await c.tryBook(c.admin, q, plus(from, 3), 3, { guest: await c.person() })).status === 201) fail('the pitch is not free on the day of the departure');
  await c.book(p, c.day(1), 4);
});

test('the same call twice', ['r21'], async (c) => {
  const g = await c.person(), a = await c.own(g, await c.pitch(), c.quiet(3), 3), b = await c.book(await c.pitch(), c.today, 4);
  await c.settle(b);
  for (const [s, call, status, key] of [[a, 'cancel', 'cancelled', g.key], [b, 'arrive', 'arrived'], [b, 'leave', 'left']]) {
    await c.does(s, call, key);
    same(await c.does(s, call, key), { id: s.id, status, from: s.from, to: s.to, adults: 2 }, `second ${call}`);
    same(await c.stay(s), { status }, `stay after the second ${call}`);
  }
});

test('the bill after a change halfway', ['r22'], async (c) => {
  const s = await c.arrived(await c.pitch(), 4, { extras: ['second_tent'] });
  await c.changed(s, { adults: 3, extras: ['second_tent', 'electricity'] });
  sums(await c.bill(s), { people: 7200, extras: 4800 }, 'with one adult and one extra more');
  await c.changed(s, { to: plus(s.to, 1), adults: 3, extras: ['second_tent', 'electricity'] });
  sums(await c.bill(s), { people: 9000, extras: 6000 }, 'with one night more');
});

test('what a child pays', ['r23'], async (c) => {
  const s = await c.book(await c.pitch(), c.quiet(3), 3, { adults: 1, children: 2 });
  sums(await c.bill(s), { pitch: 6000, people: 3600, extras: 0, total: 9600 });
});

test('electricity in a cabin', ['r24'], async (c) => {
  const s = await c.book(await c.pitch({ kind: 'cabin', night_minor: 6000 }), c.quiet(3), 3, { extras: ['electricity'] });
  same(s, { extras: ['electricity'] }, 'stay');
  sums(await c.bill(s), { pitch: 18000, people: 3600, extras: 0, total: 21600 });
});

test('the price of the pitch in summer', ['r25'], async (c) => {
  const s = await c.book(await c.pitch(), c.hot(4), 4, { extras: ['electricity'] });
  sums(await c.bill(s), { pitch: 10400, people: 4800, extras: 2000, total: 17200 }, 'summer');
  const edge = c.find((d) => summer(d) !== summer(plus(d, -1)), 10, 350), warm = summer(edge) ? 3 : 2;
  const t = await c.book(await c.pitch(), plus(edge, -2), 5);
  sums(await c.bill(t), { pitch: 10000 + 600 * warm, people: 6000 }, 'some nights in summer');
});

test('the discount of a long stay', ['r26'], async (c) => {
  const s = await c.book(await c.pitch(), c.quiet(7), 7, { extras: ['electricity'] }), t = await c.book(await c.pitch(), c.quiet(6), 6);
  sums(await c.bill(s), { pitch: 12600, people: 8400, extras: 3500, total: 24500 }, '7 nights');
  sums(await c.bill(t), { pitch: 12000, people: 7200, total: 19200 }, '6 nights');
});

test('the bill after an early departure', ['r27'], async (c) => {
  const s = await c.arrived(await c.pitch(), 5, { extras: ['electricity'] }), before = await c.bill(s);
  sums(before, { people: 6000, extras: 2500 }, 'before');
  await c.does(s, 'leave');
  const { pitch_minor: pitch, total_minor: total } = before;
  sums(await c.bill(s), { pitch, people: 6000, extras: 2500, total, due: 0 }, 'after');
});

test('how amounts are rounded', ['r28'], async (c) => {
  const p = await c.pitch({ night_minor: 2415 });
  const near = async (from, nights, right, what) => {
    const { pitch_minor: got } = await c.bill(await c.book(p, from, nights));
    // An amount that is far away has another cause, and another test looks at it.
    if (got !== right && Math.abs(got - right) <= 15) fail(`${what}: expected ${right}, got ${got}`);
  };
  await near(c.hot(3), 3, 9419, 'three nights');
  await near(c.quiet(7), 7, 15215, 'seven nights');
});

test('the most that can be paid', ['r29'], async (c) => {
  const s = await c.book(await c.pitch(), c.quiet(3), 3);
  c.refused(await c.money(s, 'payment', 9601), 'a cent too much');
  await c.pay(s, 9000);
  c.refused(await c.money(s, 'payment', 601), 'a cent too much after a payment');
  sums(await c.pay(s, 600), { paid: 9600, due: 0 }, 'all paid');
  c.refused(await c.money(s, 'payment', 1), 'a cent when all is paid');
});

test('the most that can be given back', ['r30'], async (c) => {
  const s = await c.book(await c.pitch(), c.quiet(3), 3, { extras: ['electricity'] });
  await c.pay(s, 5000);
  c.refused(await c.money(s, 'refund', 100), 'a refund while the guest has to pay');
  await c.settle(s);
  c.refused(await c.money(s, 'refund', 1), 'a refund when all is paid');
  const { due_minor: due } = await c.bill(await c.changed(s, { extras: [] }));
  if (due >= 0) return; // This service owes nothing here: that is not what this test is about.
  c.refused(await c.money(s, 'refund', -due + 1), 'a cent too much');
  await c.pay(s, -due, 'refund');
});

test('what a cancelled stay costs', ['r31'], async (c) => {
  const g = await c.person(), nothing = { pitch: 0, people: 0, extras: 0, total: 0 }, extras = ['electricity'];
  const week = await c.own(g, await c.pitch(), c.day(7), 4, { extras });
  await c.does(week, 'cancel', g.key);
  sums(await c.bill(week), nothing, 'the seventh day before');
  for (const key of [g.key, c.admin]) {
    const late = await c.own(g, await c.pitch(), c.day(6), 4, { extras });
    await c.does(late, 'cancel', key);
    sums(await c.bill(late), { ...nothing, pitch: 2000, total: 2000 }, 'the sixth day before');
  }
});

test('who is still to arrive', ['r32'], async (c) => {
  const s = await c.arrived(await c.pitch()), t = await c.book(await c.pitch(), c.today, 4), u = await c.book(await c.pitch(), c.today, 4);
  await c.does(u, 'cancel');
  const { arrivals } = await c.get(`/days/${c.today}`);
  ok(c.has(arrivals, t), 'a booked stay is in arrivals');
  ok(!c.has(arrivals, s), 'an arrived stay is not in arrivals');
  ok(!c.has(arrivals, u), 'a cancelled stay is not in arrivals');
});

test('who is still to leave', ['r32'], async (c) => {
  const s = await c.arrived(await c.pitch()), t = await c.book(await c.pitch(), c.today, 4), u = await c.arrived(await c.pitch());
  await c.does(u, 'leave');
  const { departures } = await c.get(`/days/${c.day(4)}`);
  ok(c.has(departures, s), 'an arrived stay is in departures');
  ok(!c.has(departures, t), 'a booked stay is not in departures');
  ok(!c.has(departures, u), 'a stay that left is not in departures');
});

test('the order of the lists of a day', ['r33'], async (c) => {
  const p = {}, coming = {}, going = {}, from = c.quiet(3);
  for (const x of ['b', 'd', 'a', 'c']) p[x] = await c.pitch({ name: `${c.prefix} ${x}` });
  for (const x of ['c', 'a', 'd', 'b']) { coming[x] = await c.book(p[x], from, 3); going[x] = await c.book(p[x], c.today, 4); await c.settle(going[x]); }
  for (const x of ['d', 'b', 'c', 'a']) await c.does(going[x], 'arrive');
  const sorted = (o) => ['a', 'b', 'c', 'd'].map((x) => o[x]);
  c.order((await c.get(`/days/${from}`)).arrivals, sorted(coming), 'arrivals');
  c.order((await c.get(`/days/${c.day(4)}`)).departures, sorted(going), 'departures');
});

test('the order of the free pitches', ['r34'], async (c) => {
  const make = (x, night_minor) => c.pitch({ name: `${c.prefix} ${x}`, night_minor });
  const a = await make('a', 10000), d = await make('d', 2000), b = await make('b', 2000), e = await make('e', 900), f = await make('c', 2000);
  c.order(await c.free(c.quiet(3), 3), [e, b, f, d, a], 'free pitches');
});

test('the order of the stays of a guest', ['r35'], async (c) => {
  const g = await c.person(), from = c.quiet(12), at = async (n) => c.own(g, await c.pitch(), plus(from, n), 3);
  const middle = await at(4), last = await at(8), first = await at(0);
  c.order((await c.get('/stays', g.key)).stays, [last, middle, first], 'stays');
});

test('cancelled stays in the list of a guest', ['r36'], async (c) => {
  const g = await c.person(), from = c.quiet(3), s = await c.own(g, await c.pitch(), from, 3), t = await c.own(g, await c.pitch(), from, 3);
  await c.does(s, 'cancel', g.key);
  const { stays } = await c.get('/stays', g.key);
  ok(c.has(stays, t), 'the booked stay is there');
  ok(!c.has(stays, s), 'the cancelled stay is not there');
  same(await c.stay(s, g.key), { status: 'cancelled' }, 'the cancelled stay by its id');
});

// ---- Several rules at once ----

test('a long stay in summer', ['r25', 'r26', 'r28'], async (c) => {
  const s = await c.book(await c.pitch({ night_minor: 2350 }), c.hot(7), 7);
  sums(await c.bill(s), { pitch: 19247, people: 8400, total: 27647 });
});

test('a family in a cabin for a week and a day', ['r23', 'r24', 'r26'], async (c) => {
  const s = await c.book(await c.pitch({ kind: 'cabin', night_minor: 5000 }), c.quiet(8), 8, { adults: 2, children: 3, extras: ['electricity'] });
  sums(await c.bill(s), { pitch: 36000, people: 16800, extras: 0, total: 52800 });
});

test('a late arrival', ['r04', 'r16', 'r27'], async (c) => {
  const s = await c.book(await c.pitch(), c.day(-3), 4);
  await c.settle(s);
  await c.does(s, 'arrive');
  sums(await c.bill(s), { people: 4800, due: 0 });
});

test('an extra after some nights', ['r04', 'r16', 'r22', 'r27'], async (c) => {
  const s = await c.book(await c.pitch(), c.day(-2), 5);
  await c.settle(s);
  await c.does(s, 'arrive');
  await c.changed(s, { adults: 3, extras: ['electricity'] });
  sums(await c.bill(s), { people: 9000, extras: 2500 });
});

export const tests = list;
