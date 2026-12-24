// Black-box HTTP tests of full.md. `rules` holds the ids of all the rules of rules.json that a service has to meet to pass.
// The tests never take free_until for granted: they read it from the service, so only the tests of that value depend on it.
import { randomUUID } from 'node:crypto';
import { eq, ok, fail, intField, sameId } from '../../../suites/lib.mjs';

const MINUTE = 60000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const ms = (t) => (typeof t === 'number' ? t : Date.parse(t));
const iso = (t) => new Date(ms(t)).toISOString().replace(/\.\d{3}Z$/, 'Z');
const plus = (t, d) => iso(ms(t) + d);
const sunday = (t) => new Date(ms(t)).getUTCDay() === 0;
const MONDAY = '2031-03-03T10:00:00Z';

function sameTime(actual, expected, what) {
  if (typeof actual !== 'string' || !actual.endsWith('Z') || ms(actual) !== ms(expected)) fail(`${what}: expected ${iso(expected)}, got ${JSON.stringify(actual)}`);
}
function near(actual, expected, what) {
  ok(Number.isInteger(actual) && Math.abs(actual - expected) < 1, `${what}: expected about ${expected}, got ${JSON.stringify(actual)}`);
}
function refused(res, what) {
  ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got HTTP ${res.status} with body ${res.text.slice(0, 200)}`);
}
function done(res, what) {
  ok(res.status >= 200 && res.status < 300 && res.json, `${what}: expected it to work, got HTTP ${res.status} with body ${res.text.slice(0, 200)}`);
  return res.json;
}

function world(ctx) {
  const { req, adminKey, prefix } = ctx;
  let n = 0;
  const w = {
    admin: { key: adminKey },
    async person(role, money = 0) {
      const j = done(await req('POST', '/people', { key: adminKey, body: { name: `${prefix} ${role} ${++n}`, role } }), `create a ${role}`);
      ok(j.id !== undefined && j.id !== null && typeof j.api_key === 'string' && j.api_key, `create a ${role}: "id" and "api_key" are needed`);
      const p = { id: j.id, key: j.api_key };
      if (money) done(await w.pay(p, money), 'payment');
      return p;
    },
    // With money by default, so that no limit of debt comes near.
    courier: (money = 20000) => w.person('courier', money),
    neighbour: (money = 10000) => w.person('neighbour', money),
    pay: (p, amount, headers = {}, key = adminKey) => req('POST', `/people/${p.id}/payments`, { key, body: { amount_minor: amount }, headers }),
    async balance(p) {
      return intField(done(await req('GET', `/people/${p.id}`, { key: adminKey }), 'read a person'), 'balance_minor', 'person');
    },
    async locker(...doors) {
      const j = done(await req('POST', '/lockers', { key: adminKey, body: { name: `${prefix} locker ${++n}`, doors } }), 'create a locker');
      ok(j.id !== undefined && j.id !== null, 'create a locker: "id" is needed');
      return j;
    },
    tryAnnounce: (courier, locker, neighbour, at = MONDAY, size = 'small', headers = {}) =>
      req('POST', '/parcels', { key: courier.key, headers, body: { locker_id: locker.id, neighbour_id: neighbour.id, size, at } }),
    announce: async (...args) => done(await w.tryAnnounce(...args), 'announce a parcel'),
    step: (what, who, p, at, more = {}) => req('POST', `/parcels/${p.id}/${what}`, { key: who.key, body: { ...more, at } }),
    go: async (what, who, p, at, more) => done(await w.step(what, who, p, at, more), `${what} a parcel`),
    get: (who, p) => req('GET', `/parcels/${p.id}`, { key: who.key }),
    read: async (who, p) => done(await w.get(who, p), 'read a parcel'),
    async list(who, status) {
      const j = done(await req('GET', `/parcels${status ? `?status=${status}` : ''}`, { key: who.key }), 'list parcels');
      ok(Array.isArray(j.parcels), 'list: "parcels" must be an array');
      return j.parcels;
    },
    // Announces and leaves a parcel. Answers it with its code, from whoever the service shows it to.
    async left(courier, locker, neighbour, at = MONDAY, size = 'small') {
      const p = await w.announce(courier, locker, neighbour, at, size);
      const j = await w.go('leave', courier, p, at);
      let { code } = await w.read(neighbour, p);
      code ??= j.code ?? (await w.read(w.admin, p)).code;
      ok(typeof code === 'string', 'a waiting parcel must have a code');
      ok(typeof j.free_until === 'string' && !Number.isNaN(ms(j.free_until)), 'a waiting parcel must have "free_until"');
      return { ...j, code };
    },
    pick: (who, p, at, code = p.code) => w.step('pickup', who, p, at, { code }),
    pickOk: async (who, p, at) => done(await w.pick(who, p, at), 'pick up a parcel'),
    async report(month) {
      const j = done(await req('GET', `/reports/monthly?month=${month}`, { key: adminKey }), 'report');
      return Object.fromEntries(['parcels', 'picked_up', 'returned', 'prices_minor', 'late_fees_minor'].map((f) => [f, intField(j, f, 'report')]));
    },
    // Other tests may have parcels in the same month, so only the difference counts.
    async grown(month, before, expected, what) {
      const now = await w.report(month);
      for (const f of Object.keys(before)) eq(now[f] - before[f], expected[f] ?? 0, `${what}: growth of ${f}`);
    },
  };
  return w;
}

const wrong = (code, k = 1) => String((Number(code) + k) % 1000000).padStart(6, '0');
const has = (list, p) => list.some((x) => sameId(x.id, p.id));

const list = [
  // The rest of the brief
  ['the service answers and asks for a key', [], async (ctx) => {
    ctx.expectStatus(await ctx.req('GET', '/health'), 200, 'GET /health');
    refused(await ctx.req('GET', '/parcels'), 'a list without a key');
    refused(await ctx.req('GET', '/parcels', { key: `${ctx.prefix}-nobody` }), 'a list with an unknown key');
  }],
  ['a person is created and read', [], async (ctx) => {
    const w = world(ctx);
    for (const role of ['courier', 'neighbour']) {
      const name = `${ctx.prefix} ${role}`;
      const res = await ctx.req('POST', '/people', { key: ctx.adminKey, body: { name, role } });
      ctx.expectStatus(res, 201, 'POST /people');
      ok(typeof res.json?.api_key === 'string' && res.json.api_key, 'POST /people: "api_key"');
      eq(res.json.name, name, 'name');
      eq(res.json.role, role, 'role');
      for (const key of [ctx.adminKey, res.json.api_key]) {
        const got = await ctx.req('GET', `/people/${res.json.id}`, { key });
        ctx.expectStatus(got, 200, 'GET /people/{id}');
        ok(sameId(got.json.id, res.json.id), 'the same id');
        eq(got.json.name, name, 'name');
        eq(got.json.role, role, 'role');
        eq(intField(got.json, 'balance_minor', 'person'), res.json.balance_minor, 'balance_minor');
        ok(!('api_key' in got.json), 'the key is not shown again');
      }
      refused(await ctx.req('GET', `/people/${res.json.id}`, { key: (await w.neighbour(0)).key }), 'another person reads it');
      refused(await ctx.req('POST', '/people', { key: res.json.api_key, body: { name: 'x', role } }), 'a person creates people');
    }
  }],
  ['a payment adds money', [], async (ctx) => {
    const w = world(ctx);
    const p = await w.neighbour(0);
    const before = await w.balance(p);
    const res = await w.pay(p, 700);
    ctx.expectStatus(res, 201, 'payment');
    ok(sameId(res.json.id, p.id), 'the payment returns the person');
    eq(res.json.balance_minor, before + 700, 'balance after a payment');
    done(await w.pay(p, 700), 'another payment');
    eq(await w.balance(p), before + 1400, 'balance after two payments without a key');
    refused(await w.pay(p, 700, {}, p.key), 'a person pays themselves');
    eq(await w.balance(p), before + 1400, 'balance after the refusal');
  }],
  ['a locker is created', [], async (ctx) => {
    const w = world(ctx);
    const doors = ['small', 'large', 'medium', 'small'], name = `${ctx.prefix} square`;
    const res = await ctx.req('POST', '/lockers', { key: ctx.adminKey, body: { name, doors } });
    ctx.expectStatus(res, 201, 'POST /lockers');
    ok(res.json.id !== undefined && res.json.id !== null, 'locker id');
    eq(res.json.name, name, 'locker name');
    eq(res.json.doors?.length, 4, 'number of doors');
    doors.forEach((size, i) => { eq(res.json.doors[i].number, i + 1, 'door number'); eq(res.json.doors[i].size, size, 'door size'); });
    refused(await ctx.req('POST', '/lockers', { key: (await w.courier(0)).key, body: { name, doors } }), 'a courier creates a locker');
  }],
  ['an announced parcel, its shape, its door and its price', [], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('large', 'small', 'medium');
    for (const [size, door, price] of [['small', 2, 125], ['medium', 3, 225], ['large', 1, 375]]) {
      const before = await w.balance(c);
      const res = await w.tryAnnounce(c, l, n, MONDAY, size);
      ctx.expectStatus(res, 201, 'POST /parcels');
      const p = res.json;
      ok(sameId(p.locker_id, l.id) && sameId(p.courier_id, c.id) && sameId(p.neighbour_id, n.id), 'the ids of the parcel');
      eq(p.size, size, 'size');
      eq(p.status, 'announced', 'status');
      eq(p.door_number, door, `door of a ${size} parcel`);
      eq(p.price_minor, price, `price of a ${size} parcel`);
      eq(p.late_fee_minor, 0, 'late_fee_minor');
      sameTime(p.announced_at, MONDAY, 'announced_at');
      for (const f of ['code', 'left_at', 'free_until', 'closed_at']) eq(p[f], null, f);
      eq(await w.balance(c), before - price, 'balance of the courier');
    }
  }],
  ['a parcel is left and picked up', [], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    const p = await w.announce(c, l, n, MONDAY);
    const money = await w.balance(n);
    const leave = await w.step('leave', c, p, plus(MONDAY, HOUR));
    ctx.expectStatus(leave, 200, 'leave');
    eq(leave.json.status, 'waiting', 'status after leave');
    sameTime(leave.json.left_at, plus(MONDAY, HOUR), 'left_at');
    ok(ms(leave.json.free_until) > ms(leave.json.left_at), 'free_until comes after left_at');
    eq(leave.json.closed_at, null, 'closed_at while it waits');
    const code = (await w.read(n, p)).code ?? leave.json.code ?? (await w.read(w.admin, p)).code;
    ok(/^\d{6}$/.test(code ?? ''), 'the code has six digits');
    const at = plus(MONDAY, 5 * HOUR);
    refused(await w.pick(n, p, plus(MONDAY, 4 * HOUR), wrong(code)), 'a wrong code');
    const res = await w.pick(n, p, at, code);
    ctx.expectStatus(res, 200, 'pickup');
    eq(res.json.status, 'picked_up', 'status after pickup');
    eq(res.json.code, null, 'code after pickup');
    eq(res.json.late_fee_minor, 0, 'late_fee_minor in time');
    sameTime(res.json.closed_at, at, 'closed_at');
    eq(await w.balance(n), money, 'balance of the neighbour');
    eq((await w.read(c, p)).status, 'picked_up', 'status for the courier');
  }],
  ['a parcel is taken back', [], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    const p = await w.left(c, l, n);
    const at = plus(p.free_until, 30 * DAY);
    const res = await w.step('return', c, p, at);
    ctx.expectStatus(res, 200, 'return');
    eq(res.json.status, 'returned', 'status after return');
    eq(res.json.code, null, 'code after return');
    sameTime(res.json.closed_at, at, 'closed_at');
    refused(await w.pick(n, p, plus(at, HOUR)), 'pick up a returned parcel');
  }],
  ['a parcel is cancelled', [], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    const p = await w.announce(c, l, n);
    const at = plus(MONDAY, 10 * MINUTE);
    const res = await w.step('cancel', c, p, at);
    ctx.expectStatus(res, 200, 'cancel');
    eq(res.json.status, 'cancelled', 'status after cancel');
    sameTime(res.json.closed_at, at, 'closed_at');
    refused(await w.step('leave', c, p, plus(at, MINUTE)), 'leave a cancelled parcel');
    const q = await w.left(c, l, n);
    refused(await w.step('cancel', c, q, plus(MONDAY, 10 * MINUTE)), 'cancel a waiting parcel');
    eq((await w.read(c, q)).status, 'waiting', 'status after the refusal');
  }],
  ['a parcel keeps its door until it is over', [], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    const full = async (at, what) => refused(await w.tryAnnounce(c, l, n, at), `the only door is taken by a parcel ${what}`);
    refused(await w.tryAnnounce(c, l, n, MONDAY, 'medium'), 'a medium parcel and only a small door');
    const a = await w.announce(c, l, n);
    await full(MONDAY, 'announced');
    await w.go('cancel', c, a, plus(MONDAY, MINUTE));
    const b = await w.left(c, l, n, plus(MONDAY, HOUR));
    await full(plus(MONDAY, HOUR), 'waiting');
    await w.pickOk(n, b, plus(MONDAY, 2 * HOUR));
    const d = await w.left(c, l, n, plus(MONDAY, 3 * HOUR));
    const at = plus(d.free_until, 30 * DAY);
    await w.go('return', c, d, at);
    eq((await w.announce(c, l, n, plus(at, MINUTE))).door_number, 1, 'door after a return');
  }],
  ['the list and its status', [], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small', 'small');
    const a = await w.announce(c, l, n), b = await w.left(c, l, n);
    ctx.expectStatus(await ctx.req('GET', '/parcels?status=waiting', { key: c.key }), 200, 'GET /parcels');
    for (const who of [c, w.admin]) {
      const all = await w.list(who), waiting = await w.list(who, 'waiting'), announced = await w.list(who, 'announced');
      ok(has(all, a) && has(all, b), 'both are in the list without a status');
      ok(has(waiting, b) && !has(waiting, a), 'only the one that waits is in the list of waiting');
      ok(has(announced, a) && !has(announced, b), 'only the announced one is in the list of announced');
      ok(waiting.every((p) => p.status === 'waiting'), 'the list of waiting has only waiting parcels');
    }
    ok(has(await w.list(n, 'waiting'), b), 'the neighbour finds the parcel that waits');
  }],
  ['who reads a parcel', [], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    const p = await w.left(c, l, n);
    for (const who of [c, n, w.admin]) {
      const got = await w.get(who, p);
      ctx.expectStatus(got, 200, 'GET /parcels/{id}');
      ok(sameId(got.json.id, p.id), 'the same parcel');
      eq(got.json.status, 'waiting', 'status');
      eq(got.json.price_minor, 125, 'price_minor');
    }
    refused(await w.get(await w.courier(0), p), 'another courier reads it');
    refused(await w.get(await w.neighbour(0), p), 'another neighbour reads it');
  }],
  ['who does each step', [], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small', 'small');
    refused(await w.tryAnnounce(n, l, n), 'a neighbour announces');
    const a = await w.announce(c, l, n);
    refused(await w.step('leave', n, a, MONDAY), 'a neighbour leaves');
    refused(await w.step('cancel', n, a, MONDAY), 'a neighbour cancels');
    const p = await w.left(c, l, n);
    const at = plus(MONDAY, HOUR);
    refused(await w.step('extend', c, p, at), 'a courier extends');
    refused(await w.step('extend', await w.neighbour(0), p, at), 'another neighbour extends');
    refused(await w.pick(c, p, at), 'a courier picks up');
    refused(await w.step('return', n, p, plus(p.free_until, 30 * DAY)), 'a neighbour takes a parcel back');
    refused(await ctx.req('GET', '/reports/monthly?month=2031-03', { key: c.key }), 'a courier reads the report');
    const now = await w.read(c, p);
    eq(now.status, 'waiting', 'status after the refusals');
    sameTime(now.free_until, p.free_until, 'free_until after the refusals');
  }],
  ['an extension gives more time at no cost', [], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    const p = await w.left(c, l, n), money = await w.balance(n);
    const res = await w.step('extend', n, p, plus(MONDAY, HOUR));
    ctx.expectStatus(res, 200, 'extend');
    eq(res.json.status, 'waiting', 'status after extend');
    ok(ms(res.json.free_until) > ms(p.free_until), 'free_until moves to a later time');
    const got = await w.pickOk(n, p, res.json.free_until);
    eq(got.late_fee_minor, 0, 'late fee at the new free_until');
    eq(await w.balance(n), money, 'balance of the neighbour');
  }],
  ['two whole days late, in years to come and in years gone', [], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    for (const start of [MONDAY, '2024-03-04T10:00:00Z']) {
      const p = await w.left(c, l, n, start), money = await w.balance(n);
      const got = await w.pickOk(n, p, plus(p.free_until, 2 * DAY));
      eq(got.late_fee_minor, 200, 'late fee');
      eq(await w.balance(n), money - 200, 'balance of the neighbour');
    }
  }],
  ['the report of a month', [], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small', 'medium', 'large');
    const at = '2031-12-01T10:00:00Z', before = await w.report('2031-12');
    const res = await ctx.req('GET', '/reports/monthly?month=2031-12', { key: ctx.adminKey });
    ctx.expectStatus(res, 200, 'GET /reports/monthly');
    eq(res.json.month, '2031-12', 'month');
    await w.announce(c, l, n, at, 'large');
    const a = await w.left(c, l, n, at), b = await w.left(c, l, n, at, 'medium');
    await w.pickOk(n, a, plus(a.free_until, 2 * DAY));
    await w.go('return', c, b, plus(b.free_until, 15 * DAY));
    const now = await w.report('2031-12');
    for (const [f, more] of Object.entries({ parcels: 3, picked_up: 1, returned: 1, prices_minor: 725 })) eq(now[f] - before[f], more, `growth of ${f}`);
    ok(now.late_fees_minor - before.late_fees_minor >= 200, 'the late fee is in the report');
  }],

  // One rule each
  ['no step goes back in time', ['r01'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small', 'small');
    const a = await w.announce(c, l, n);
    refused(await w.step('cancel', c, a, plus(MONDAY, -MINUTE)), 'cancel before the announcement');
    refused(await w.step('leave', c, a, plus(MONDAY, -HOUR)), 'leave before the announcement');
    eq((await w.read(c, a)).status, 'announced', 'status after the refusals');
    const p = await w.left(c, l, n); // left at the same time as announced
    refused(await w.pick(n, p, plus(MONDAY, -MINUTE)), 'pick up before it was left');
    await w.go('extend', n, p, plus(MONDAY, 2 * HOUR));
    refused(await w.pick(n, p, plus(MONDAY, HOUR)), 'pick up before the extension');
    await w.pickOk(n, p, plus(MONDAY, 2 * HOUR));
  }],
  ['closed at night', ['r02'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small', 'small', 'small');
    const a = await w.announce(c, l, n, '2031-03-03T21:00:00Z');
    refused(await w.step('leave', c, a, '2031-03-03T23:00:00Z'), 'leave at 23:00');
    refused(await w.step('leave', c, a, '2031-03-04T05:59:00Z'), 'leave at 05:59');
    await w.go('leave', c, a, '2031-03-04T06:00:00Z');
    const p = await w.left(c, l, n);
    refused(await w.pick(n, p, '2031-03-03T23:30:00Z'), 'pick up at 23:30');
    refused(await w.pick(n, p, '2031-03-04T03:00:00Z'), 'pick up at 03:00');
    await w.pickOk(n, p, '2031-03-04T22:59:00Z');
    const q = await w.left(c, l, n);
    const day = (k, time) => `${plus(q.free_until, k * DAY).slice(0, 10)}T${time}:00Z`;
    refused(await w.step('return', c, q, day(30, '23:00')), 'take back at 23:00');
    refused(await w.step('return', c, q, day(31, '05:59')), 'take back at 05:59');
    await w.go('return', c, q, day(31, '06:00'));
    const night = await w.announce(c, l, n, '2031-03-03T23:30:00Z');
    await w.go('cancel', c, night, '2031-03-03T23:40:00Z');
  }],
  ['the first balance', ['r03'], async (ctx) => {
    const w = world(ctx);
    for (const [role, balance] of [['courier', 500], ['neighbour', 0]]) {
      const j = done(await ctx.req('POST', '/people', { key: ctx.adminKey, body: { name: `${ctx.prefix} new`, role } }), 'create a person');
      eq(j.balance_minor, balance, `first balance of a ${role}`);
      eq(await w.balance(j), balance, `balance of a new ${role}`);
    }
  }],
  ['money handed back', ['r04'], async (ctx) => {
    const w = world(ctx);
    const p = await w.neighbour(1000);
    const had = await w.balance(p);
    done(await w.pay(p, -300), 'a negative payment');
    eq(await w.balance(p), had - 300, 'balance after handing money back');
    refused(await w.pay(p, -(had - 299)), 'more than there is');
    eq(await w.balance(p), had - 300, 'balance after the refusal');
    done(await w.pay(p, -(had - 300)), 'all that there is');
    eq(await w.balance(p), 0, 'balance after handing everything back');
  }],
  ['the same payment twice', ['r05'], async (ctx) => {
    const w = world(ctx);
    const p = await w.neighbour(0), had = await w.balance(p), key = randomUUID();
    done(await w.pay(p, 700, { 'Idempotency-Key': key }), 'payment');
    await w.pay(p, 700, { 'Idempotency-Key': key });
    eq(await w.balance(p), had + 700, 'balance after the repeated payment');
    done(await w.pay(p, 700, { 'Idempotency-Key': randomUUID() }), 'another payment');
    eq(await w.balance(p), had + 1400, 'balance after another payment');
  }],
  ['how far a courier can owe', ['r06'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(0), a = await w.neighbour(), b = await w.neighbour();
    const l = await w.locker(...Array(7).fill('large'), 'small', 'small');
    const had = await w.balance(c);
    ok(had < 625, `a new courier has less than 625, got ${had}`);
    done(await w.pay(c, 625 - had), 'payment');
    for (let i = 0; i < 7; i++) await w.announce(c, l, i < 4 ? a : b, MONDAY, 'large');
    eq(await w.balance(c), -2000, 'balance after seven large parcels');
    refused(await w.tryAnnounce(c, l, b), 'one more parcel');
    eq(await w.balance(c), -2000, 'balance after the refusal');
    done(await w.pay(c, 124), 'payment');
    refused(await w.tryAnnounce(c, l, b), 'one cent short');
    done(await w.pay(c, 1), 'payment');
    await w.announce(c, l, b);
  }],
  ['the lowest door first', ['r08'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('large', 'small', 'small', 'medium', 'small');
    const got = [];
    for (let i = 0; i < 3; i++) got.push(await w.announce(c, l, n));
    eq(got.map((p) => p.door_number).join(), '2,3,5', 'doors of three small parcels');
    await w.go('cancel', c, got[2], plus(MONDAY, MINUTE));
    await w.go('cancel', c, got[0], plus(MONDAY, MINUTE));
    eq((await w.announce(c, l, n, plus(MONDAY, HOUR))).door_number, 2, 'door after two are free again');
  }],
  ['a bigger door when there is no other', ['r09'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('large', 'medium', 'small', 'large');
    const doors = [];
    for (let i = 0; i < 3; i++) {
      const p = await w.announce(c, l, n);
      eq(p.price_minor, 125, 'price of a small parcel');
      eq(p.size, 'small', 'size of the parcel');
      doors.push(p.door_number);
    }
    eq(doors.slice(0, 2).join(), '3,2', 'doors of the first two small parcels');
    ok([1, 4].includes(doors[2]), `the third one goes to a large door, got ${doors[2]}`);
    ok([1, 4].includes((await w.announce(c, l, n, MONDAY, 'medium')).door_number), 'a medium parcel goes to the other large door');
  }],
  ['five parcels at most', ['r10'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker(...Array(4).fill('small')), m = await w.locker(...Array(4).fill('small'));
    const first = await w.announce(c, l, n);
    await w.left(c, l, n);
    await w.left(c, l, n);
    await w.announce(c, m, n);
    await w.announce(c, m, n);
    refused(await w.tryAnnounce(c, m, n), 'the sixth parcel');
    await w.announce(c, m, await w.neighbour());
    await w.go('cancel', c, first, plus(MONDAY, MINUTE));
    await w.announce(c, m, n, plus(MONDAY, HOUR));
    refused(await w.tryAnnounce(c, l, n, plus(MONDAY, HOUR)), 'the sixth parcel again');
  }],
  ['the same announcement twice', ['r12'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small', 'small');
    const had = await w.balance(c), headers = { 'Idempotency-Key': randomUUID() };
    const p = await w.announce(c, l, n, MONDAY, 'small', headers);
    const again = await w.announce(c, l, n, MONDAY, 'small', headers);
    ok(sameId(again.id, p.id), 'the second answer is the first parcel');
    eq(again.door_number, p.door_number, 'door_number');
    eq(await w.balance(c), had - 125, 'balance of the courier');
    const other = await w.announce(c, l, n, MONDAY, 'small', { 'Idempotency-Key': randomUUID() });
    ok(!sameId(other.id, p.id), 'another key is another parcel');
  }],
  ['many parcels in a month', ['r13'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = [await w.neighbour(), await w.neighbour(), await w.neighbour()], l = await w.locker(...Array(13).fill('small'));
    let k = 0;
    const next = (at) => w.announce(c, l, n[k++ % 3], at);
    eq((await next('2031-06-30T10:00:00Z')).price_minor, 125, 'price in the month before');
    for (let i = 1; i <= 9; i++) {
      const at = `2031-07-0${i}T10:00:00Z`, p = await next(at);
      eq(p.price_minor, 125, `price of parcel ${i}`);
      if (i === 2 || i === 5) await w.go('cancel', c, p, plus(at, MINUTE));
    }
    for (const at of ['2031-07-20T10:00:00Z', '2031-07-31T10:00:00Z']) {
      const had = await w.balance(c), p = await next(at);
      near(p.price_minor, 106.25, 'price from the tenth parcel on');
      eq(await w.balance(c), had - p.price_minor, 'balance of the courier');
    }
    eq((await next('2031-08-01T10:00:00Z')).price_minor, 125, 'price in the month after');
  }],
  ['the parcels of another courier', ['r14'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), other = await w.courier(), n = await w.neighbour(), l = await w.locker('small', 'small');
    const a = await w.announce(c, l, n);
    refused(await w.step('leave', other, a, MONDAY), 'another courier leaves it');
    refused(await w.step('cancel', other, a, MONDAY), 'another courier cancels it');
    eq((await w.read(c, a)).status, 'announced', 'status after the refusals');
    const p = await w.left(c, l, n), at = plus(p.free_until, 30 * DAY);
    refused(await w.step('return', other, p, at), 'another courier takes it back');
    await w.go('return', c, p, at);
  }],
  ['one day to leave it', ['r15'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small', 'small');
    const a = await w.announce(c, l, n), b = await w.announce(c, l, n);
    await w.go('leave', c, a, plus(MONDAY, DAY));
    refused(await w.step('leave', c, b, plus(MONDAY, DAY + MINUTE)), 'leave after 24 hours');
    eq((await w.read(c, b)).status, 'announced', 'status after the refusal');
    eq((await w.go('cancel', c, b, plus(MONDAY, DAY + HOUR))).status, 'cancelled', 'status after cancel');
  }],
  ['money back for a cancelled parcel', ['r16'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small', 'medium', 'large');
    for (const [size, price, wait, back] of [['small', 125, HOUR, 125], ['large', 375, 10 * MINUTE, 375], ['medium', 225, HOUR + MINUTE, 112.5], ['large', 375, 30 * HOUR, 187.5]]) {
      const p = await w.announce(c, l, n, MONDAY, size), had = await w.balance(c);
      await w.go('cancel', c, p, plus(MONDAY, wait));
      const got = (await w.balance(c)) - had;
      if (back === price) eq(got, back, `money back for a ${size} parcel`); else near(got, back, `money back for a ${size} parcel`);
    }
  }],
  ['who sees the code', ['r17'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    const p = await w.announce(c, l, n);
    const mine = (parcels) => parcels.find((x) => sameId(x.id, p.id)) ?? fail('the parcel is not in the list');
    eq((await w.go('leave', c, p, MONDAY)).code, null, 'code in the answer to the courier');
    for (const who of [c, w.admin]) {
      eq((await w.read(who, p)).code, null, 'code for the courier and the office');
      eq(mine(await w.list(who, 'waiting')).code, null, 'code in the list of the courier and the office');
    }
    const { code } = await w.read(n, p);
    ok(/^\d{6}$/.test(code ?? ''), 'the neighbour sees the code');
    eq(mine(await w.list(n, 'waiting')).code, code, 'code in the list of the neighbour');
  }],
  ['somebody else picks it up', ['r18'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), friend = await w.neighbour(), l = await w.locker('small');
    const p = await w.left(c, l, n), had = await w.balance(n), friendHad = await w.balance(friend);
    const got = await w.pickOk(friend, p, plus(p.free_until, 2 * DAY));
    eq(got.status, 'picked_up', 'status');
    ok(sameId(got.neighbour_id, n.id), 'the parcel is still for the same neighbour');
    eq(await w.balance(n), had - 200, 'balance of the neighbour it was for');
    eq(await w.balance(friend), friendHad, 'balance of the one who picked it up');
  }],
  ['three wrong codes', ['r19'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    const p = await w.left(c, l, n), at = (m) => plus(MONDAY, m * MINUTE);
    for (const k of [1, 2, 3]) refused(await w.pick(n, p, at(10 * k), wrong(p.code, k)), 'a wrong code');
    refused(await w.pick(n, p, at(31)), 'the right code just after the third wrong one');
    refused(await w.pick(n, p, at(59)), 'the right code 29 minutes after the third wrong one');
    eq((await w.read(c, p)).status, 'waiting', 'status after the refusals');
    refused(await w.pick(n, p, at(61), wrong(p.code)), 'a wrong code when it is open again');
    eq((await w.pickOk(n, p, at(62))).status, 'picked_up', 'status after the right code');
  }],
  ['the same pickup twice', ['r20'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    const p = await w.left(c, l, n), had = await w.balance(n), at = plus(p.free_until, 2 * DAY);
    await w.pickOk(n, p, at);
    const res = await w.pick(n, p, at);
    ctx.expectStatus(res, 200, 'the second pickup');
    ok(sameId(res.json.id, p.id), 'the same parcel');
    eq(res.json.status, 'picked_up', 'status');
    eq(res.json.late_fee_minor, 200, 'late fee');
    sameTime(res.json.closed_at, at, 'closed_at');
    eq(await w.balance(n), had - 200, 'balance of the neighbour');
  }],
  ['a neighbour who owes picks up', ['r21'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(0), l = await w.locker('small', 'small', 'small', 'small');
    const had = await w.balance(n), parcels = [];
    for (let i = 0; i < 4; i++) parcels.push(await w.left(c, l, n));
    for (const [i, p] of parcels.entries()) {
      eq((await w.pickOk(n, p, plus(p.free_until, 5 * DAY))).status, 'picked_up', 'status');
      eq(await w.balance(n), had - 500 * (i + 1), 'balance of the neighbour');
    }
  }],
  ['how long it is free', ['r22'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small', 'small');
    const a = await w.announce(c, l, n);
    const at = plus(MONDAY, 5 * HOUR);
    sameTime((await w.go('leave', c, a, at)).free_until, plus(at, 72 * HOUR), 'free_until');
    sameTime((await w.left(c, l, n, plus(MONDAY, DAY))).free_until, plus(MONDAY, 4 * DAY), 'free_until');
  }],
  ['never on a Sunday', ['r23'], async (ctx) => {
    // One parcel for each day of the week: whatever the free time is, one of them would end on a Sunday.
    const w = world(ctx);
    const c = await w.courier(), n = [await w.neighbour(), await w.neighbour()], l = await w.locker(...Array(7).fill('small'));
    const moved = (from, to, what) => {
      const usual = Math.min(...from.map((t, i) => ms(to[i]) - ms(t)));
      from.forEach((t, i) => {
        const end = ms(t) + usual;
        sameTime(to[i], sunday(end) ? end + DAY : end, what);
      });
    };
    const parcels = [], left = [], longer = [];
    for (let i = 0; i < 7; i++) {
      left.push(plus(MONDAY, i * DAY));
      parcels.push(await w.left(c, l, n[i % 2], left[i]));
    }
    const first = parcels.map((p) => p.free_until);
    ok(!first.some(sunday), 'no free_until is on a Sunday');
    moved(left, first, 'free_until');
    for (const [i, p] of parcels.entries()) longer.push((await w.go('extend', n[i % 2], p, plus(left[i], HOUR))).free_until);
    ok(!longer.some(sunday), 'no free_until is on a Sunday after an extension');
    moved(first, longer, 'free_until after an extension');
  }],
  ['how much an extension adds', ['r24'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small', 'small', 'small');
    for (let i = 0; i < 3; i++) {
      const at = plus(MONDAY, i * DAY), p = await w.left(c, l, n, at);
      if (sunday(plus(p.free_until, 2 * DAY))) continue;
      sameTime((await w.go('extend', n, p, plus(at, HOUR))).free_until, plus(p.free_until, 48 * HOUR), 'free_until after an extension');
      return;
    }
    fail('free_until is not as expected');
  }],
  ['one extension', ['r25'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    const p = await w.left(c, l, n);
    const { free_until } = await w.go('extend', n, p, plus(MONDAY, HOUR));
    refused(await w.step('extend', n, p, plus(MONDAY, 2 * HOUR)), 'a second extension');
    sameTime((await w.read(n, p)).free_until, free_until, 'free_until after the refusal');
  }],
  ['too late to extend', ['r26'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small', 'small');
    const a = await w.left(c, l, n), b = await w.left(c, l, n);
    ok(ms((await w.go('extend', n, a, a.free_until)).free_until) > ms(a.free_until), 'an extension at free_until works');
    refused(await w.step('extend', n, b, plus(b.free_until, MINUTE)), 'an extension after free_until');
    sameTime((await w.read(n, b)).free_until, b.free_until, 'free_until after the refusal');
  }],
  ['a part of a day late', ['r27'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    for (const [late, fee] of [[0, 0], [MINUTE, 100], [DAY, 100], [25 * HOUR, 200]]) {
      const p = await w.left(c, l, n), had = await w.balance(n);
      eq((await w.pickOk(n, p, plus(p.free_until, late))).late_fee_minor, fee, `late fee after ${late / MINUTE} minutes`);
      eq(await w.balance(n), had - fee, 'balance of the neighbour');
    }
  }],
  ['the highest late fee', ['r28'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    for (const days of [5, 6]) {
      const p = await w.left(c, l, n), had = await w.balance(n);
      eq((await w.pickOk(n, p, plus(p.free_until, days * DAY))).late_fee_minor, 500, `late fee after ${days} days`);
      eq(await w.balance(n), had - 500, 'balance of the neighbour');
    }
  }],
  ['late and still in the locker', ['r29'], async (ctx) => {
    // In years gone, so that it is late also for the clock of the server.
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    const p = await w.left(c, l, n, '2024-03-04T10:00:00Z'), had = await w.balance(n);
    refused(await w.pick(n, p, plus(p.free_until, 2 * DAY), wrong(p.code)), 'a wrong code');
    for (const who of [c, n, w.admin]) {
      eq((await w.read(who, p)).late_fee_minor, 0, 'late fee of a waiting parcel');
      eq((await w.list(who, 'waiting')).find((x) => sameId(x.id, p.id))?.late_fee_minor, 0, 'late fee in the list');
    }
    eq(await w.balance(n), had, 'balance of the neighbour');
  }],
  ['when a parcel can go back', ['r30'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    const p = await w.left(c, l, n);
    refused(await w.step('return', c, p, plus(p.free_until, DAY)), 'one day after free_until');
    refused(await w.step('return', c, p, plus(p.free_until, 7 * DAY - MINUTE)), 'one minute before the 7 days');
    eq((await w.read(c, p)).status, 'waiting', 'status after the refusals');
    eq((await w.go('return', c, p, plus(p.free_until, 7 * DAY))).status, 'returned', 'status after 7 days');
  }],
  ['a very late pickup', ['r31'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    for (const days of [8, 40]) {
      const p = await w.left(c, l, n);
      eq((await w.pickOk(n, p, plus(p.free_until, days * DAY))).status, 'picked_up', `status ${days} days after free_until`);
    }
  }],
  ['a returned parcel and the neighbour', ['r32'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    const had = await w.balance(n), p = await w.left(c, l, n);
    eq((await w.go('return', c, p, plus(p.free_until, 30 * DAY))).late_fee_minor, 0, 'late fee of a returned parcel');
    eq((await w.read(w.admin, p)).late_fee_minor, 0, 'late fee of a returned parcel, read later');
    eq(await w.balance(n), had, 'balance of the neighbour');
  }],
  ['a returned parcel and the courier', ['r33'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    const p = await w.left(c, l, n), had = await w.balance(c);
    eq((await w.go('return', c, p, plus(p.free_until, 30 * DAY))).price_minor, 125, 'price of a returned parcel');
    eq(await w.balance(c), had, 'balance of the courier');
  }],
  ['whose parcels are in the list', ['r34'], async (ctx) => {
    const w = world(ctx);
    const c = [await w.courier(), await w.courier()], n = [await w.neighbour(), await w.neighbour()], l = await w.locker('small', 'small');
    const p = [await w.left(c[0], l, n[0]), await w.left(c[1], l, n[1])];
    for (const status of [undefined, 'waiting']) {
      for (const people of [c, n]) for (const i of [0, 1]) {
        const got = await w.list(people[i], status);
        ok(has(got, p[i]), 'their own parcel is in the list');
        ok(!has(got, p[1 - i]), 'the parcel of somebody else is not in the list');
      }
      const all = await w.list(w.admin, status);
      ok(has(all, p[0]) && has(all, p[1]), 'the office gets both');
    }
  }],
  ['the order of the list', ['r35'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small', 'small', 'small');
    const ids = [];
    for (const day of [0, 4, 2]) ids.push(String((await w.announce(c, l, n, plus(MONDAY, day * DAY))).id));
    for (const status of [undefined, 'announced']) {
      const got = (await w.list(c, status)).map((p) => String(p.id)).filter((x) => ids.includes(x));
      eq(got.join(), [ids[1], ids[2], ids[0]].join(), 'order of the list');
    }
  }],
  ['a parcel that is not there yet', ['r36'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small', 'small');
    const p = await w.announce(c, l, n), gone = await w.announce(c, l, n);
    await w.go('cancel', c, gone, plus(MONDAY, MINUTE));
    for (const x of [p, gone]) {
      refused(await w.get(n, x), 'the neighbour reads it');
      ok(!has(await w.list(n), x), 'it is not in the list of the neighbour');
    }
    ok(!has(await w.list(n, 'announced'), p) && !has(await w.list(n, 'cancelled'), gone), 'it is not in the list with its status');
    await w.go('leave', c, p, plus(MONDAY, HOUR));
    eq((await w.read(n, p)).status, 'waiting', 'status for the neighbour');
    ok(has(await w.list(n), p), 'the parcel is in the list when it has been left');
  }],
  ['announced in one month and picked up in the next', ['r37'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small');
    const may = await w.report('2031-05'), june = await w.report('2031-06');
    const p = await w.left(c, l, n, '2031-05-31T10:00:00Z');
    await w.pickOk(n, p, plus(p.free_until, 2 * DAY));
    await w.grown('2031-05', may, { parcels: 1, picked_up: 1, prices_minor: 125, late_fees_minor: 200 }, 'first month');
    await w.grown('2031-06', june, {}, 'second month');
  }],
  ['cancelled parcels and the report', ['r38'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small', 'small', 'large');
    const at = '2031-10-06T10:00:00Z', before = await w.report('2031-10');
    await w.announce(c, l, n, at);
    await w.go('cancel', c, await w.announce(c, l, n, at), plus(at, MINUTE));
    await w.go('cancel', c, await w.announce(c, l, n, at, 'large'), plus(at, 3 * HOUR));
    await w.grown('2031-10', before, { parcels: 1, prices_minor: 125 }, 'one parcel and two cancelled ones');
  }],

  // Rules that show only through another one
  ['the cents of a lower price', ['r07', 'r13'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = [await w.neighbour(), await w.neighbour(), await w.neighbour()], l = await w.locker(...Array(12).fill('large'));
    for (let i = 0; i < 9; i++) await w.announce(c, l, n[i % 3], MONDAY, 'large');
    const had = await w.balance(c);
    eq((await w.announce(c, l, n[0], MONDAY, 'large')).price_minor, 318, 'price of the tenth large parcel');
    eq(await w.balance(c), had - 318, 'balance of the courier');
  }],
  ['the cents of half the money', ['r07', 'r16'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(), l = await w.locker('small', 'medium');
    for (const [size, back] of [['small', 63], ['medium', 113]]) {
      const p = await w.announce(c, l, n, MONDAY, size), had = await w.balance(c);
      await w.go('cancel', c, p, plus(MONDAY, 3 * HOUR));
      eq((await w.balance(c)) - had, back, `money back for a ${size} parcel`);
    }
  }],
  ['a parcel for a neighbour who owes', ['r11', 'r21'], async (ctx) => {
    const w = world(ctx);
    const c = await w.courier(), n = await w.neighbour(0), l = await w.locker('small', 'small');
    const had = await w.balance(n);
    if (had > 0) fail(`a new neighbour has no money, got ${had}`);
    const parcels = [await w.left(c, l, n), await w.left(c, l, n)];
    for (const p of parcels) await w.pickOk(n, p, plus(p.free_until, 5 * DAY));
    eq(await w.balance(n), -1000, 'balance of the neighbour');
    const at = plus(parcels[1].free_until, 6 * DAY);
    refused(await w.tryAnnounce(c, l, n, at), 'a parcel for a neighbour who owes 1000');
    done(await w.pay(n, 1), 'payment');
    await w.announce(c, l, n, at);
  }],
];

export const tests = list.map(([name, rules, fn], i) => ({ id: `t${String(i + 1).padStart(2, '0')}`, name, rules, fn }));
