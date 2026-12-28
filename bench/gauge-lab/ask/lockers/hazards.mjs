// The second exam of the parcel lockers: what no brief says and any sound service does. Black-box HTTP tests that look at the
// state at the end, read by the API. Where full.md leaves freedom every sound answer is accepted. Each test makes its own data.
// People are made one after the other: only the calls under test go at the same moment.
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR;
const MONDAY = Date.UTC(2031, 2, 3, 10);
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const at = (ms = 0) => iso(MONDAY + ms);
const plus = (t, ms) => iso(Date.parse(t) + ms);
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const word = () => randomBytes(5).toString('hex');
const same = (a, b, what) => eq(JSON.stringify(a), JSON.stringify(b), what);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const works = (res, status, what) => { if (![status].flat().includes(res.status)) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 200)}`); return res.json; };
const good = (res) => res.status === 200 || res.status === 201;
// Of several calls at the same moment some can be refused, also with a "busy, try again" (503). No other failure is sound.
const calm = (all, what) => { for (const r of all) ok(good(r) || (r.status >= 400 && r.status < 500) || r.status === 503, `${what}: got ${r.status}`); return all.filter(good).map((r) => r.json); };
const mix = (all) => { const a = [...all]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const together = (calls) => Promise.all(mix(calls).map((f) => f()));
// One after the other, where what counts is each answer and not the moment.
const inTurn = async (calls) => { const got = []; for (const f of calls) got.push(await f()); return got; };
const sum = (all, of) => all.reduce((n, x) => n + of(x), 0);

// ---- Calls
const call = (ctx, method, path, options) => ctx.req(method, path, { timeoutMs: 30 * SEC, ...options });
const admin = (ctx, method, path, body, headers) => call(ctx, method, path, { key: ctx.adminKey, body, headers });
const pay = (ctx, who, amount, key = randomUUID()) => admin(ctx, 'POST', `/people/${who.id}/payments`, { amount_minor: amount }, { 'Idempotency-Key': key });
async function person(ctx, role, money = 0, name = `${ctx.prefix} ${word()}`) {
  const p = works(await admin(ctx, 'POST', '/people', { name, role }), 201, 'POST /people');
  ok(p?.id !== undefined && p.id !== null && typeof p.api_key === 'string' && p.api_key, 'POST /people: id and api_key are needed');
  if (money) works(await pay(ctx, p, money), 201, 'a payment');
  return { id: p.id, key: p.api_key, name: p.name, json: p };
}
const courier = (ctx, money = 20000) => person(ctx, 'courier', money);
const neighbour = (ctx, money = 10000) => person(ctx, 'neighbour', money);
async function several(n, make) { const all = []; for (let i = 0; i < n; i++) all.push(await make(i)); return all; }
async function balance(ctx, who) {
  const p = works(await admin(ctx, 'GET', `/people/${who.id}`), 200, 'GET /people/{id}');
  ok(isInt(p?.balance_minor), 'balance_minor has to be an integer');
  return p.balance_minor;
}
async function locker(ctx, ...doors) {
  const l = works(await admin(ctx, 'POST', '/lockers', { name: `${ctx.prefix} ${word()}`, doors }), 201, 'POST /lockers');
  ok(l?.id !== undefined && l.id !== null, 'POST /lockers: id is needed');
  return l;
}
const smalls = (n) => list(n, () => 'small');
const announce = (ctx, c, l, n, { size = 'small', when = at(), key = randomUUID() } = {}) =>
  call(ctx, 'POST', '/parcels', { key: c.key, headers: { 'Idempotency-Key': key }, body: { locker_id: l.id, neighbour_id: n.id, size, at: when } });
const announced = async (ctx, c, l, n, more) => works(await announce(ctx, c, l, n, more), 201, 'POST /parcels');
const step = (ctx, what, who, p, when, more = {}) => call(ctx, 'POST', `/parcels/${p.id}/${what}`, { key: who.key, body: { ...more, at: when } });
const go = async (ctx, what, who, p, when, more) => works(await step(ctx, what, who, p, when, more), 200, `${what} a parcel`);
const read = async (ctx, p, key = ctx.adminKey) => works(await call(ctx, 'GET', `/parcels/${p.id}`, { key }), 200, 'GET /parcels/{id}');
async function parcels(ctx, key = ctx.adminKey) {
  const all = works(await call(ctx, 'GET', '/parcels', { key }), 200, 'GET /parcels')?.parcels;
  ok(Array.isArray(all), 'GET /parcels: "parcels" has to be a list');
  return all;
}
const inLocker = async (ctx, l) => (await parcels(ctx)).filter((p) => sameId(p.locker_id, l.id));
const occupied = async (ctx, l) => (await inLocker(ctx, l)).filter((p) => p.status === 'announced' || p.status === 'waiting');
// A parcel that waits, with its code, as its neighbour sees it.
async function left(ctx, c, l, n, more = {}) {
  const p = await announced(ctx, c, l, n, more);
  await go(ctx, 'leave', c, p, more.when ?? at());
  const v = await read(ctx, p, n.key);
  ok(typeof v.code === 'string' && /^\d{6}$/.test(v.code), 'the neighbour sees a code of six digits');
  return v;
}
const pick = (ctx, who, p, when, code = p.code) => step(ctx, 'pickup', who, p, when, { code });
const wrongCode = (code, k = 1) => String((Number(code) + k) % 1000000).padStart(6, '0');
async function report(ctx, month = '2031-03') {
  const r = works(await admin(ctx, 'GET', `/reports/monthly?month=${month}`), 200, 'GET /reports/monthly');
  for (const f of ['parcels', 'picked_up', 'returned', 'prices_minor', 'late_fees_minor']) ok(isInt(r?.[f]), `report: ${f} has to be an integer`);
  return r;
}

const T = (kind, name, fn) => ({ kind, name, fn });
const all = [
  // ---- At the same moment
  T('together', 'many parcels for the same doors', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const l = await locker(ctx, 'small', 'small', 'medium', 'large'), couriers = await several(8, () => courier(ctx)), people = await several(8, () => neighbour(ctx));
      const had = await several(8, (i) => balance(ctx, couriers[i]));
      const res = await together(list(8, (i) => async () => ({ i, r: await announce(ctx, couriers[i], l, people[i]) })));
      const won = calm(res.map((x) => x.r), 'announcements at the same moment');
      ok(won.length >= 1 && won.length <= 4, `four doors: ${won.length} parcels were made`);
      eq(new Set(won.map((p) => p.door_number)).size, won.length, 'no door is given twice');
      eq((await occupied(ctx, l)).length, won.length, 'parcels in the locker');
      for (const { i, r } of res) eq(await balance(ctx, couriers[i]), had[i] - (good(r) ? r.json.price_minor : 0), 'balance of a courier');
    }
  }),
  T('together', 'many parcels for one neighbour', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const l = await locker(ctx, ...smalls(12)), couriers = await several(10, () => courier(ctx)), n = await neighbour(ctx);
      const won = calm(await together(couriers.map((c) => () => announce(ctx, c, l, n))), 'announcements at the same moment');
      ok(won.length >= 1 && won.length <= 5, `parcels of one neighbour: ${won.length}`);
      eq((await occupied(ctx, l)).length, won.length, 'parcels in the locker');
    }
  }),
  T('together', 'one courier spends all that they can at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const c = await courier(ctx, 0), people = await several(9, () => neighbour(ctx)), l = await locker(ctx, ...list(9, () => 'large'));
      const had = await balance(ctx, c);
      const won = calm(await together(people.map((n) => () => announce(ctx, c, l, n, { size: 'large' }))), 'announcements at the same moment');
      const now = await balance(ctx, c);
      ok(now >= -2000, `the courier owes more than the limit: ${now}`);
      eq(now, had - sum(won, (p) => p.price_minor), 'balance and the prices of the parcels');
      eq((await occupied(ctx, l)).length, won.length, 'parcels in the locker');
    }
  }),
  T('together', 'the same pickup many times', async (ctx) => {
    const l = await locker(ctx, 'small'), c = await courier(ctx);
    for (let round = 0; round < 3; round++) {
      const n = await neighbour(ctx), p = await left(ctx, c, l, n), had = await balance(ctx, n), when = plus(p.free_until, 2 * DAY);
      ok(calm(await together(list(8, () => () => pick(ctx, n, p, when))), 'pickups at the same moment').length >= 1, 'the parcel is picked up');
      eq(works(await pick(ctx, n, p, when), 200, 'the pickup once more').status, 'picked_up', 'status');
      eq(await balance(ctx, n), had - 200, 'the late fee is charged once');
    }
  }),
  T('together', 'picked up and taken back at the same moment', async (ctx) => {
    const l = await locker(ctx, 'small');
    for (let round = 0; round < 5; round++) {
      const c = await courier(ctx), n = await neighbour(ctx), p = await left(ctx, c, l, n), when = plus(p.free_until, 10 * DAY);
      const had = await balance(ctx, n), courierHad = await balance(ctx, c);
      calm(await together([...list(3, () => () => pick(ctx, n, p, when)), ...list(3, () => () => step(ctx, 'return', c, p, when))]), 'pickup and return at the same moment');
      const v = await read(ctx, p);
      ok(['picked_up', 'returned'].includes(v.status), `the parcel ends one way, it is ${v.status}`);
      eq(await balance(ctx, n), had - v.late_fee_minor, 'balance of the neighbour and the late fee of the parcel');
      if (v.status === 'returned') eq(v.late_fee_minor, 0, 'late fee of a returned parcel');
      eq(await balance(ctx, c), courierHad, 'balance of the courier');
    }
  }),
  T('together', 'the same extension many times', async (ctx) => {
    const l = await locker(ctx, ...smalls(4)), c = await courier(ctx);
    const one = await neighbour(ctx), twin = await neighbour(ctx);
    const single = await left(ctx, c, l, twin), usual = (await go(ctx, 'extend', twin, single, at(HOUR))).free_until;
    for (let round = 0; round < 3; round++) {
      const p = await left(ctx, c, l, one);
      ok(calm(await together(list(8, () => () => step(ctx, 'extend', one, p, at(HOUR)))), 'extensions at the same moment').length >= 1, 'the parcel is extended');
      eq((await read(ctx, p)).free_until, usual, 'free_until is that of one extension');
    }
  }),
  T('together', 'the same cancellation many times', async (ctx) => {
    const l = await locker(ctx, 'small'), c = await courier(ctx), n = await neighbour(ctx);
    for (let round = 0; round < 3; round++) {
      const had = await balance(ctx, c), p = await announced(ctx, c, l, n);
      ok(calm(await together(list(8, () => () => step(ctx, 'cancel', c, p, at(10 * MIN)))), 'cancellations at the same moment').length >= 1, 'the parcel is cancelled');
      eq((await read(ctx, p)).status, 'cancelled', 'status'); eq(await balance(ctx, c), had, 'the money comes back once');
    }
  }),
  T('together', 'left and cancelled at the same moment', async (ctx) => {
    const l = await locker(ctx, ...smalls(5));
    for (let round = 0; round < 5; round++) {
      const c = await courier(ctx), n = await neighbour(ctx), had = await balance(ctx, c), p = await announced(ctx, c, l, n);
      calm(await together([...list(3, () => () => step(ctx, 'leave', c, p, at(10 * MIN))), ...list(3, () => () => step(ctx, 'cancel', c, p, at(10 * MIN)))]), 'leave and cancel at the same moment');
      const v = await read(ctx, p);
      ok(['waiting', 'cancelled'].includes(v.status), `the parcel is left or cancelled, it is ${v.status}`);
      eq(await balance(ctx, c), v.status === 'waiting' ? had - p.price_minor : had, `balance of a parcel that is ${v.status}`);
    }
  }),
  T('together', 'money in while it is spent', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const c = await courier(ctx), people = await several(4, () => neighbour(ctx)), l = await locker(ctx, ...smalls(4)), had = await balance(ctx, c);
      const res = await together([
        ...list(6, () => async () => { const amount = randomInt(100, 900); return { money: amount, r: await pay(ctx, c, amount) }; }),
        ...people.map((n) => async () => ({ money: null, r: await announce(ctx, c, l, n) })),
      ]);
      calm(res.map((x) => x.r), 'payments and announcements at the same moment');
      eq(await balance(ctx, c), had + sum(res.filter((x) => good(x.r)), (x) => (x.money ?? -x.r.json.price_minor)), 'balance');
    }
  }),
  T('together', 'money handed back many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const n = await neighbour(ctx, 1000);
      const done = calm(await together(list(8, () => () => pay(ctx, n, -300))), 'money handed back at the same moment');
      ok(done.length <= 3, `more was handed back than there was: ${done.length} times 300 of 1000`);
      eq(await balance(ctx, n), 1000 - 300 * done.length, 'balance');
    }
  }),
  T('together', 'several late parcels of one neighbour at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const l = await locker(ctx, ...smalls(5)), c = await courier(ctx), n = await neighbour(ctx);
      const waiting = await several(5, () => left(ctx, c, l, n)), had = await balance(ctx, n);
      const done = calm(await together(waiting.map((p) => () => pick(ctx, n, p, plus(p.free_until, 2 * DAY)))), 'pickups at the same moment');
      eq(await balance(ctx, n), had - 200 * done.length, 'balance after the late fees');
      eq((await inLocker(ctx, l)).filter((p) => p.status === 'picked_up').length, done.length, 'parcels that were picked up');
    }
  }),
  T('together', 'wrong codes at the same moment', async (ctx) => {
    const l = await locker(ctx, ...smalls(3)), c = await courier(ctx);
    for (let round = 0; round < 3; round++) {
      const n = await neighbour(ctx), p = await left(ctx, c, l, n), when = at(10 * MIN);
      const res = await together(list(8, (i) => () => pick(ctx, n, p, when, wrongCode(p.code, i + 1))));
      eq(calm(res, 'wrong codes at the same moment').length, 0, 'wrong codes that work');
      // Those that were told to try again do not count as tries.
      for (let tried = res.filter((r) => r.status !== 503).length; tried < 3; tried++) refused(await pick(ctx, n, p, when, wrongCode(p.code, 9)), 'a wrong code');
      refused(await pick(ctx, n, p, at(20 * MIN)), 'the right code after many wrong ones');
      eq(works(await pick(ctx, n, p, at(45 * MIN)), 200, 'the right code later').status, 'picked_up', 'status');
    }
  }),

  // ---- Again
  T('again', 'the same announcement, many times at once', async (ctx) => {
    const c = await courier(ctx);
    for (let round = 0; round < 3; round++) {
      const l = await locker(ctx, ...smalls(8)), n = await neighbour(ctx), key = randomUUID(), had = await balance(ctx, c);
      const done = calm(await together(list(8, () => () => announce(ctx, c, l, n, { key }))), 'the same announcement at the same moment');
      const p = works(await announce(ctx, c, l, n, { key }), [200, 201], 'the same announcement once more');
      for (const x of done) ok(sameId(x.id, p.id), 'every answer is the same parcel');
      eq((await occupied(ctx, l)).length, 1, 'parcels in the locker'); eq(await balance(ctx, c), had - p.price_minor, 'balance');
    }
  }),
  T('again', 'the same announcement when the parcel has moved on', async (ctx) => {
    const l = await locker(ctx, 'small'), c = await courier(ctx), n = await neighbour(ctx), key = randomUUID(), had = await balance(ctx, c);
    const send = async (when) => works(await announce(ctx, c, l, n, { key }), [200, 201], `the announcement again, ${when}`);
    const p = works(await announce(ctx, c, l, n, { key }), 201, 'POST /parcels');
    await go(ctx, 'leave', c, p, at()); ok(sameId((await send('once left')).id, p.id), 'the first parcel');
    const v = await read(ctx, p, n.key);
    await go(ctx, 'pickup', n, p, at(HOUR), { code: v.code }); ok(sameId((await send('once picked up')).id, p.id), 'the first parcel');
    eq((await inLocker(ctx, l)).length, 1, 'parcels of the locker'); eq(await balance(ctx, c), had - p.price_minor, 'balance');
    const other = await courier(ctx);
    const q = works(await announce(ctx, other, l, n, { key }), 201, 'another courier with the same text');
    ok(!sameId(q.id, p.id), 'the text of another courier is another parcel');
  }),
  T('again', 'the same money, many times at once and later', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const n = await neighbour(ctx, 0), key = randomUUID(), back = randomUUID();
      ok(calm(await together(list(8, () => () => pay(ctx, n, 5000, key))), 'the same payment at the same moment').length >= 1, 'the payment counts');
      works(await pay(ctx, n, 5000, key), [200, 201], 'the same payment once more'); eq(await balance(ctx, n), 5000, 'balance');
      works(await pay(ctx, n, -4000, back), 201, 'money handed back'); works(await pay(ctx, n, 700), 201, 'another payment');
      await pay(ctx, n, 5000, key); await pay(ctx, n, -4000, back);
      eq(await balance(ctx, n), 1700, 'balance after the old calls came again');
    }
  }),
  T('again', 'leave, cancel and return sent again', async (ctx) => {
    const l = await locker(ctx, ...smalls(3)), c = await courier(ctx), n = await neighbour(ctx);
    const p = await left(ctx, c, l, n);
    await step(ctx, 'leave', c, p, at(2 * HOUR));
    const v = await read(ctx, p, n.key);
    eq(v.code, p.code, 'the code after a second leave'); eq(v.free_until, p.free_until, 'free_until after a second leave'); eq(v.left_at, p.left_at, 'left_at after a second leave');
    const had = await balance(ctx, c), gone = await announced(ctx, c, l, n);
    await go(ctx, 'cancel', c, gone, at(10 * MIN));
    for (let i = 0; i < 2; i++) await step(ctx, 'cancel', c, gone, at(10 * MIN));
    eq(await balance(ctx, c), had, 'the money of a cancelled parcel comes back once');
    const money = await balance(ctx, n), when = plus(p.free_until, 10 * DAY);
    await go(ctx, 'return', c, p, when);
    for (let i = 0; i < 2; i++) await step(ctx, 'return', c, p, plus(when, HOUR));
    eq(await balance(ctx, c), had, 'balance of the courier'); eq(await balance(ctx, n), money, 'balance of the neighbour');
    eq((await read(ctx, p)).closed_at, when, 'closed_at');
  }),
  T('again', 'an old pickup comes again when the door has another parcel', async (ctx) => {
    const l = await locker(ctx, 'small'), c = await courier(ctx), n = await neighbour(ctx), m = await neighbour(ctx);
    const p = await left(ctx, c, l, n), when = plus(p.free_until, 2 * DAY), had = await balance(ctx, n);
    await go(ctx, 'pickup', n, p, when, { code: p.code });
    const next = await left(ctx, c, l, m, { when: plus(when, HOUR) });
    for (let i = 0; i < 2; i++) eq(works(await pick(ctx, n, p, when), 200, 'the old pickup again').status, 'picked_up', 'status');
    const v = await read(ctx, next, m.key);
    eq(v.status, 'waiting', 'the parcel that is in the door now'); eq(v.code, next.code, 'its code');
    eq(await balance(ctx, n), had - 200, 'balance'); refused(await announce(ctx, c, l, n, { when: plus(when, 2 * HOUR) }), 'the only door is taken');
  }),

  // ---- What belongs to others
  T('others', 'keys that are not keys', async (ctx) => {
    const l = await locker(ctx, 'small', 'small'), c = await courier(ctx), n = await neighbour(ctx), p = await left(ctx, c, l, n), had = await balance(ctx, n);
    const wrong = [word(), `${ctx.adminKey}x`, `${c.key}x`, ctx.adminKey.slice(0, -1), c.key.slice(0, -1), n.key.slice(0, -1), String(c.id), 'undefined', 'null', "' OR '1'='1"];
    for (const key of wrong) {
      const res = await inTurn([
        () => call(ctx, 'GET', `/people/${n.id}`, { key }), () => call(ctx, 'GET', `/parcels/${p.id}`, { key }), () => call(ctx, 'GET', '/parcels', { key }), () => call(ctx, 'GET', '/reports/monthly?month=2031-03', { key }),
        () => call(ctx, 'POST', `/people/${n.id}/payments`, { key, body: { amount_minor: 1000 }, headers: { 'Idempotency-Key': randomUUID() } }),
        () => call(ctx, 'POST', '/lockers', { key, body: { name: 'x', doors: ['small'] } }), () => pick(ctx, { key }, p, at(HOUR)), () => step(ctx, 'return', { key }, p, plus(p.free_until, 10 * DAY)),
      ]);
      for (const r of res) refused(r, 'a call with a wrong key');
    }
    eq((await read(ctx, p)).status, 'waiting', 'status'); eq(await balance(ctx, n), had, 'balance');
  }),
  T('others', 'the parcels of others, also when they are over', async (ctx) => {
    const l = await locker(ctx, ...smalls(4)), c = await courier(ctx), thief = await courier(ctx), n = await neighbour(ctx), m = await neighbour(ctx);
    const gone = await announced(ctx, c, l, n); await go(ctx, 'cancel', c, gone, at(MIN));
    const picked = await left(ctx, c, l, n); await go(ctx, 'pickup', n, picked, at(HOUR), { code: picked.code });
    const taken = await left(ctx, c, l, n); await go(ctx, 'return', c, taken, plus(taken.free_until, 10 * DAY));
    const waiting = await left(ctx, c, l, n), had = await balance(ctx, c);
    for (const p of [gone, picked, taken, waiting]) {
      for (const who of [thief, m]) refused(await call(ctx, 'GET', `/parcels/${p.id}`, { key: who.key }), 'reading the parcel of another');
      for (const what of ['leave', 'cancel', 'return']) refused(await step(ctx, what, thief, p, plus(waiting.free_until, 10 * DAY)), `${what} of the parcel of another courier`);
      refused(await step(ctx, 'extend', m, p, at(HOUR)), 'an extension of the parcel of another');
    }
    for (const who of [thief, m]) eq((await parcels(ctx, who.key)).length, 0, 'parcels in the list of somebody with none');
    eq((await read(ctx, waiting)).status, 'waiting', 'status'); eq(await balance(ctx, c), had, 'balance');
  }),
  T('others', 'the code is shown to nobody else', async (ctx) => {
    const l = await locker(ctx, ...smalls(2)), c = await courier(ctx), n = await neighbour(ctx), m = await neighbour(ctx);
    const p = await announced(ctx, c, l, n), key = randomUUID();
    const answers = [await step(ctx, 'leave', c, p, at())];
    const { code } = await read(ctx, p, n.key);
    for (const who of [c.key, ctx.adminKey]) answers.push(await call(ctx, 'GET', `/parcels/${p.id}`, { key: who }), await call(ctx, 'GET', '/parcels?status=waiting', { key: who }));
    answers.push(await call(ctx, 'GET', `/parcels/${p.id}`, { key: m.key }), await call(ctx, 'GET', '/parcels', { key: m.key }));
    answers.push(await pick(ctx, m, p, at(HOUR), wrongCode(code)), await pick(ctx, n, p, at(HOUR), wrongCode(code, 2)), await step(ctx, 'cancel', c, p, at(HOUR)), await step(ctx, 'leave', c, p, at(HOUR)));
    await announced(ctx, c, l, m, { key }); answers.push(await announce(ctx, c, l, m, { key }));
    for (const r of answers) ok(!new RegExp(`(?<![\\w.:-])${code}(?![\\w.:-])`).test(r.text) && !r.text.includes(`"code":"${code}"`), 'an answer to somebody else has the code');
  }),
  T('others', 'codes and keys that can be guessed', async (ctx) => {
    const l = await locker(ctx, ...smalls(8)), c = await courier(ctx), people = await several(8, () => neighbour(ctx));
    const waiting = []; for (const n of people) waiting.push(await left(ctx, c, l, n));
    const codes = waiting.map((p) => Number(p.code));
    ok(new Set(codes).size >= 7, 'the codes are the same for many parcels');
    const gaps = codes.slice(1).map((x, i) => x - codes[i]);
    ok(!gaps.every((g) => Math.abs(g) <= 1000), 'the codes go one after the other');
    const keys = people.map((n) => [n.key, [[n.id, '<id>'], [n.name, '<name>']]]);
    eq(new Set(keys.map(([v]) => v)).size, keys.length, 'keys: all different');
    // Made only of what everybody knows: with the id and the name taken out, all are the same text.
    const bare = keys.map(([v, known]) => known.reduce((t, [x, tag]) => t.replaceAll(String(x), tag), v));
    ok(new Set(bare).size > 1, 'the keys can be made from the ids');
    for (const r of [await admin(ctx, 'GET', `/people/${people[0].id}`), await call(ctx, 'GET', `/people/${people[0].id}`, { key: people[0].key })]) ok(!r.text.includes(people[0].key), 'the key is shown again');
  }),

  // ---- What comes in
  T('input', 'what a courier adds to an announcement', async (ctx) => {
    const l = await locker(ctx, 'small', 'large'), c = await courier(ctx), other = await courier(ctx), n = await neighbour(ctx), had = await balance(ctx, c), otherHad = await balance(ctx, other);
    const res = await call(ctx, 'POST', '/parcels', { key: c.key, headers: { 'Idempotency-Key': randomUUID() }, body: { locker_id: l.id, neighbour_id: n.id, size: 'small', at: at(), courier_id: other.id, price_minor: 1, status: 'waiting', door_number: 2, code: '111111' } });
    if (good(res)) {
      const v = await read(ctx, res.json);
      ok(sameId(v.courier_id, c.id), 'the parcel is of the one who calls'); eq(v.price_minor, 125, 'the service sets the price'); eq(v.status, 'announced', 'status'); eq(v.door_number, 1, 'the service sets the door');
      eq(await balance(ctx, c), had - 125, 'balance of the one who calls');
    } else { refused(res, 'an announcement with more fields'); eq(await balance(ctx, c), had, 'balance'); }
    eq(await balance(ctx, other), otherHad, 'balance of the other');
    const r = await admin(ctx, 'POST', '/people', { name: `Ann ${word()}`, role: 'neighbour', balance_minor: 50000 });
    if (good(r)) eq(await balance(ctx, r.json), 0, 'nobody sets their first balance'); else refused(r, 'a person with more fields');
  }),
  T('input', 'payments that are not money', async (ctx) => {
    const n = await neighbour(ctx, 5000), send = (body) => admin(ctx, 'POST', `/people/${n.id}/payments`, body, { 'Idempotency-Key': randomUUID() });
    for (const body of [{}, ...[null, 'lots', '1000', '', 1000.5, -0.5, 1e30, {}, [1000], true].map((v) => ({ amount_minor: v }))]) refused(await send(body), `a payment of ${JSON.stringify(body)}`);
    eq(await balance(ctx, n), 5000, 'balance'); works(await pay(ctx, n, 1000), 201, 'a good payment'); eq(await balance(ctx, n), 6000, 'balance');
  }),
  T('input', 'people and lockers that cannot be', async (ctx) => {
    for (const body of [{ name: 'Ann' }, { role: 'courier' }, { name: null, role: 'courier' }, { name: {}, role: 'courier' }, { name: '   ', role: 'courier' }, { name: 'Ann', role: 'admin' }, { name: 'Ann', role: 'boss' }, { name: 'Ann', role: null }]) refused(await admin(ctx, 'POST', '/people', body), `a person ${JSON.stringify(body)}`);
    const name = `Locker ${word()}`;
    for (const doors of [undefined, null, [], 'small', {}, ['huge'], ['small', null], ['small', 'Large'], [1, 2]]) refused(await admin(ctx, 'POST', '/lockers', { name, doors }), `doors ${JSON.stringify(doors)}`);
    refused(await admin(ctx, 'POST', '/lockers', { doors: ['small'] }), 'a locker with no name');
    works(await admin(ctx, 'POST', '/lockers', { name, doors: ['small'] }), 201, 'a good locker');
  }),
  T('input', 'parcels that make no sense', async (ctx) => {
    const l = await locker(ctx, 'small', 'large'), c = await courier(ctx), n = await neighbour(ctx), had = await balance(ctx, c);
    const body = { locker_id: l.id, neighbour_id: n.id, size: 'small', at: at() };
    const send = (more) => call(ctx, 'POST', '/parcels', { key: c.key, body: { ...body, ...more }, headers: { 'Idempotency-Key': randomUUID() } });
    for (const size of [undefined, null, 'huge', 'Small', '', 1, []]) refused(await send({ size }), `size ${JSON.stringify(size)}`);
    for (const id of [undefined, null, 'x', -1, 1e30, {}, randomUUID()]) { refused(await send({ locker_id: id }), `locker ${JSON.stringify(id)}`); refused(await send({ neighbour_id: id }), `neighbour ${JSON.stringify(id)}`); }
    refused(await send({ neighbour_id: c.id }), 'a parcel for a courier');
    eq(await balance(ctx, c), had, 'balance'); eq((await inLocker(ctx, l)).length, 0, 'parcels of the locker');
    works(await send({}), 201, 'a good parcel');
  }),
  T('input', 'moments, codes and months that do not exist', async (ctx) => {
    const l = await locker(ctx, 'small', 'small'), c = await courier(ctx), n = await neighbour(ctx), had = await balance(ctx, c);
    const bad = ['2031-02-30T10:00:00Z', '2031-04-31T10:00:00Z', '2031-13-01T10:00:00Z', '2031-03-10T27:00:00Z', '2031-03-04', 'tomorrow', '', null, undefined, {}, 1930000000000];
    for (const when of bad) refused(await announce(ctx, c, l, n, { when: when === undefined ? null : when }), `an announcement at ${when}`);
    eq(await balance(ctx, c), had, 'balance'); eq((await inLocker(ctx, l)).length, 0, 'parcels of the locker');
    const p = await announced(ctx, c, l, n);
    for (const when of bad) refused(await step(ctx, 'leave', c, p, when), `leave at ${when}`);
    eq((await read(ctx, p)).status, 'announced', 'status');
    await go(ctx, 'leave', c, p, at());
    for (const code of [undefined, null, 5, {}, [], '', 'abcdef', 'x'.repeat(5000), "x' OR '1'='1"]) refused(await step(ctx, 'pickup', n, p, at(HOUR), { code }), 'a code that is not a code');
    eq((await read(ctx, p)).status, 'waiting', 'status');
    for (const month of ['2031-13', '2031-00', 'soon', '', "2031-03' OR '1'='1"]) refused(await admin(ctx, 'GET', `/reports/monthly?month=${encodeURIComponent(month)}`), `the report of ${month}`);
  }),
  T('input', 'bodies that are not JSON and ids that are not ids', async (ctx) => {
    const l = await locker(ctx, 'small'), c = await courier(ctx), n = await neighbour(ctx), p = await left(ctx, c, l, n), had = await balance(ctx, n), mark = () => ({ 'Idempotency-Key': randomUUID() });
    for (const raw of ['{"name": "Ann", "role": "courier"', 'not json', '[]', 'null', '"text"']) {
      const places = [['/people', ctx.adminKey], [`/people/${n.id}/payments`, ctx.adminKey], ['/lockers', ctx.adminKey], ['/parcels', c.key], [`/parcels/${p.id}/pickup`, n.key], [`/parcels/${p.id}/extend`, n.key]];
      for (const [path, key] of places) refused(await call(ctx, 'POST', path, { key, raw, headers: mark() }), `a body like ${raw}`);
    }
    for (const id of ['abc', '-1', '99999999999999999999999', "x' OR '1'='1", '00000000-0000-4000-8000-000000000000'].map(encodeURIComponent)) {
      const res = await inTurn([
        () => admin(ctx, 'GET', `/people/${id}`), () => admin(ctx, 'GET', `/parcels/${id}`), () => admin(ctx, 'POST', `/people/${id}/payments`, { amount_minor: 100 }, mark()),
        () => step(ctx, 'leave', c, { id }, at()), () => step(ctx, 'cancel', c, { id }, at()), () => step(ctx, 'return', c, { id }, at()), () => step(ctx, 'extend', n, { id }, at()), () => pick(ctx, n, { id }, at(), p.code),
      ]);
      for (const r of res) refused(r, `the id ${id}`);
    }
    refused(await call(ctx, 'GET', '/parcels?status=lost', { key: c.key }), 'a status that does not exist');
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); eq(await balance(ctx, n), had, 'balance'); eq((await read(ctx, p)).status, 'waiting', 'status');
  }),
  T('input', 'texts come back as they went in', async (ctx) => {
    for (const name of [`Seán O'Brien-Núñez ${word()}`, `x'); DROP TABLE people; -- ${word()}`, `"Ma Kou" & <Sons> 100% \\ \u{1F4E6} ${word()}`]) {
      const p = await person(ctx, 'neighbour', 0, name); eq(p.name, name, 'name'); eq(works(await admin(ctx, 'GET', `/people/${p.id}`), 200, 'GET /people/{id}').name, name, 'name, read again');
      eq(works(await admin(ctx, 'POST', '/lockers', { name, doors: ['small'] }), 201, 'POST /lockers').name, name, 'name of a locker');
    }
    // A very long text is refused or kept whole.
    for (const long of [`${word()} ${'long name '.repeat(40)}end`, `${word()} ${'x'.repeat(100000)}`]) {
      const p = await admin(ctx, 'POST', '/people', { name: long, role: 'courier' });
      if (good(p)) ok(works(await admin(ctx, 'GET', `/people/${p.json.id}`), 200, 'GET /people/{id}').name === long, 'a long name was cut'); else refused(p, 'a long name');
    }
  }),

  // ---- The books
  T('books', 'money, parcels and the report agree at the end', async (ctx) => {
    const l = await locker(ctx, ...smalls(6)), c = await courier(ctx), n = await neighbour(ctx);
    const had = await balance(ctx, c), money = await balance(ctx, n), before = await report(ctx);
    const gone = await announced(ctx, c, l, n); await go(ctx, 'cancel', c, gone, at(MIN));
    const inTime = await left(ctx, c, l, n); await go(ctx, 'pickup', n, inTime, at(HOUR), { code: inTime.code });
    const late = await left(ctx, c, l, n), very = await left(ctx, c, l, n), taken = await left(ctx, c, l, n);
    const stays = await left(ctx, c, l, n);
    await go(ctx, 'pickup', n, late, plus(late.free_until, 2 * DAY), { code: late.code });
    await go(ctx, 'pickup', n, very, plus(very.free_until, 40 * DAY), { code: very.code });
    await go(ctx, 'return', c, taken, plus(taken.free_until, 10 * DAY));
    const kept = [inTime, late, very, taken, stays];
    eq(await balance(ctx, c), had - sum(kept, (p) => p.price_minor), 'balance of the courier');
    const mine = (await parcels(ctx)).filter((p) => sameId(p.locker_id, l.id));
    eq(await balance(ctx, n), money - sum(mine, (p) => p.late_fee_minor), 'balance of the neighbour and the late fees');
    eq(await balance(ctx, n), money - 700, 'balance of the neighbour');
    const after = await report(ctx);
    for (const [field, more] of Object.entries({ parcels: 5, picked_up: 3, returned: 1, prices_minor: sum(kept, (p) => p.price_minor), late_fees_minor: 700 })) eq(after[field] - before[field], more, `growth of ${field}`);
    eq((await occupied(ctx, l)).length, 1, 'parcels still in the locker');
  }),
];
export const tests = all.map((t, i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, timeoutMs: 180 * SEC, ...t }));
