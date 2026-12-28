// The exam of the gym of full.md: black-box HTTP tests of its business rules.
// `rules` holds the ids of the rules of rules.json that a service has to meet to pass the test; it is empty for the rest of the brief.
// Every test creates what it needs and passes in any order, on any day and at any hour: classes are put on relative to now,
// no rule depends on an hour of the day, the classes of one week are taken from next week, and a test never starts near midnight (UTC).
import { randomUUID } from 'node:crypto';
import { eq, ok, sameId } from '../../../suites/lib.mjs';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const iso = (ms) => new Date(ms).toISOString().slice(0, 19) + 'Z';
const day = (n) => iso(Date.now() + n * DAY).slice(0, 10);
const plusDays = (d, n) => iso(Date.parse(d) + n * DAY).slice(0, 10);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function sameDay(room = 90000) {
  const gone = Date.now() % DAY;
  if (DAY - gone < room) await wait(DAY - gone + room);
  else if (gone < room) await wait(room - gone);
}
const nextMonday = () => { const d = Date.parse(day(0)); return d + (7 - ((new Date(d).getUTCDay() + 6) % 7)) * DAY; };
// Day i of next week (0 is Monday) at an hour of that day.
const weekday = (i, hour = 10) => nextMonday() + i * DAY + hour * HOUR;
const soon = (ms) => Math.floor((Date.now() + ms) / 1000) * 1000;
const same = (a, b, what) => ok(a !== undefined && a !== null && sameId(a, b), `${what}: expected ${b}, got ${JSON.stringify(a)}`);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);

function kit(ctx) {
  let n = 0;
  const k = { admin: { key: ctx.adminKey } };
  const name = (what) => `${ctx.prefix} ${what} ${++n}`;
  k.call = (method, path, who, body, headers) => ctx.req(method, path, { key: who?.key, body, headers });
  k.once = (path, who, body, idem = randomUUID()) => k.call('POST', path, who, body, { 'Idempotency-Key': idem });
  k.good = (res, status, what) => { ctx.expectStatus(res, status, what); ok(res.json && typeof res.json === 'object', `${what}: a JSON object expected`); return res.json; };
  k.get = async (path, who = k.admin) => k.good(await k.call('GET', path, who), 200, `GET ${path}`);
  k.person = async (role = 'member') => {
    const p = k.good(await k.call('POST', '/people', k.admin, { name: name(role), role }), 201, 'POST /people');
    ok(p.api_key, 'api_key expected');
    return { id: p.id, key: p.api_key, body: p };
  };
  k.plan = async (price = 30000, weekly = null) => k.good(await k.call('POST', '/plans', k.admin, { name: name('plan'), price_minor: price, weekly_classes: weekly }), 201, 'POST /plans');
  k.trySell = (m, plan, start = day(0), idem) => k.once(`/members/${m.id}/memberships`, k.admin, { plan_id: plan.id, start_date: start }, idem);
  k.sell = async (m, plan, start) => k.good(await k.trySell(m, plan, start), 201, 'a membership');
  // A member with a membership from today.
  k.member = async ({ price, weekly, start } = {}) => { const m = await k.person(); m.ship = await k.sell(m, await k.plan(price, weekly), start); return m; };
  k.account = (m, who = k.admin) => k.get(`/members/${m.id}/account`, who);
  k.pay = (m, amount_minor, idem) => k.once(`/members/${m.id}/payments`, k.admin, { amount_minor }, idem);
  k.paid = async (m, amount) => k.good(await k.pay(m, amount), 201, 'a payment');
  k.tryClass = (trainer, at, { places = 10, minutes = 10 } = {}) => k.call('POST', '/classes', k.admin, { trainer_id: trainer.id, title: name('class'), starts_at: iso(at), minutes, places });
  k.class = async (at = soon(3 * DAY), opts = {}) => {
    const trainer = opts.trainer ?? await k.person('trainer');
    const c = k.good(await k.tryClass(trainer, at, opts), 201, 'POST /classes');
    return { ...c, trainer };
  };
  k.see = async (c) => (await k.get(`/classes?date=${c.starts_at.slice(0, 10)}`)).classes.find((x) => sameId(x.id, c.id));
  k.tryBook = (m, c, idem) => k.once(`/classes/${c.id}/bookings`, m, {}, idem);
  k.tryDesk = (m, c, idem) => k.once(`/classes/${c.id}/bookings`, k.admin, { member_id: m.id }, idem);
  k.book = async (m, c) => k.good(await k.tryBook(m, c), 201, 'a booking');
  k.desk = async (m, c) => k.good(await k.tryDesk(m, c), 201, 'a booking by the desk');
  k.tryCancel = (b, who = k.admin) => k.call('POST', `/bookings/${b.id}/cancel`, who);
  k.cancel = async (b, who) => k.good(await k.tryCancel(b, who), 200, 'cancel');
  k.tryMark = (b, present, who = k.admin) => k.call('POST', `/bookings/${b.id}/attendance`, who, { present });
  k.mark = async (b, present, who) => k.good(await k.tryMark(b, present, who), 200, 'attendance');
  // A booking made before the class begins, then the wait until it has begun.
  k.started = async (m, opts) => {
    const c = await k.class(soon(2500), { minutes: 5, ...opts }), b = await k.desk(m, c);
    await wait(Math.max(0, Date.parse(c.starts_at) - Date.now()) + 600);
    return { c, b };
  };
  k.list = async (c, who = k.admin) => (await k.get(`/classes/${c.id}/bookings`, who)).bookings;
  k.statusOf = async (c, b) => (await k.list(c)).find((x) => sameId(x.id, b.id))?.status;
  k.fees = async (m) => (await k.account(m)).fees;
  k.owed = async (m) => (await k.account(m)).owed_minor;
  k.tryFreeze = (ship, from, days, who = k.admin) => k.call('POST', `/memberships/${ship.id}/freeze`, who, { from_date: from, days });
  k.freeze = async (ship, from, days, who) => k.good(await k.tryFreeze(ship, from, days, who), 200, 'freeze');
  // A class that begins within the hour, and `more` moments of the same week, none of them overlapping it.
  k.lateWeek = () => {
    const turn = nextMonday() - 7 * DAY;
    const next = turn > Date.now() ? turn : turn + 7 * DAY;
    const base = next - Date.now() < 70 * MIN && next - Date.now() > 0 ? next + MIN : soon(20 * MIN);
    return [0, 11, 22].map((m) => base + m * MIN);
  };
  return k;
}

const list = [
  // ---- The rest of the brief
  ['the service answers and creates people', [], async (k) => {
    eq((await k.call('GET', '/health')).status, 200, 'GET /health');
    for (const role of ['member', 'trainer']) { const p = await k.person(role); eq(p.body.role, role, 'role'); ok(typeof p.body.name === 'string' && 'id' in p.body, 'id and name'); }
    refused(await k.call('POST', '/people', k.admin, { name: 'x', role: 'cleaner' }), 'a role that does not exist');
  }],
  ['plans, listed for everybody and repriced by the desk', [], async (k) => {
    const p = await k.plan(45000, 3), q = await k.plan(60000, null), m = await k.person();
    eq(p.price_minor, 45000, 'price_minor'); eq(p.weekly_classes, 3, 'weekly_classes'); eq(q.weekly_classes, null, 'no limit');
    k.good(await k.call('PUT', `/plans/${p.id}`, k.admin, { price_minor: 50000 }), 200, 'PUT /plans/{id}');
    eq((await k.get('/plans', m)).plans.find((x) => sameId(x.id, p.id))?.price_minor, 50000, 'price_minor');
  }],
  ['a membership, as it is returned, and the account', [], async (k) => {
    const m = await k.person(), p = await k.plan(30000, 2), s = await k.sell(m, p, day(1));
    same(s.member_id, m.id, 'member_id'); same(s.plan_id, p.id, 'plan_id'); eq(s.start_date, day(1), 'start_date'); eq(s.price_minor, 30000, 'price_minor'); eq(s.weekly_classes, 2, 'weekly_classes');
    eq(s.freeze_from, null, 'freeze_from'); eq(s.freeze_days, null, 'freeze_days');
    const a = await k.account(m, m);
    same(a.member_id, m.id, 'member_id'); eq(a.owed_minor, 30000, 'owed_minor'); eq(a.paid_minor, 0, 'paid_minor'); eq(a.memberships.length, 1, 'memberships'); eq(a.fees.length, 0, 'fees');
  }],
  ['payments in parts', [], async (k) => {
    const m = await k.member();
    eq((await k.paid(m, 10000)).owed_minor, 20000, 'owed_minor');
    const a = await k.paid(m, 20000);
    eq(a.owed_minor, 0, 'owed_minor'); eq(a.paid_minor, 30000, 'paid_minor');
  }],
  ['a class, as it is returned and listed', [], async (k) => {
    const at = soon(2 * DAY), c = await k.class(at, { places: 4, minutes: 45 }), m = await k.member();
    same(c.trainer_id, c.trainer.id, 'trainer_id'); eq(c.starts_at, iso(at), 'starts_at'); eq(c.ends_at, iso(at + 45 * MIN), 'ends_at'); eq(c.minutes, 45, 'minutes');
    eq(c.places, 4, 'places'); eq(c.booked, 0, 'booked'); eq(c.waiting, 0, 'waiting'); eq(c.status, 'scheduled', 'status');
    await k.book(m, c);
    eq((await k.get(`/classes?date=${c.starts_at.slice(0, 10)}`, m)).classes.find((x) => sameId(x.id, c.id))?.booked, 1, 'booked');
  }],
  ['a member books, sees it and cancels', [], async (k) => {
    const m = await k.member(), c = await k.class(), b = await k.book(m, c);
    same(b.class_id, c.id, 'class_id'); same(b.member_id, m.id, 'member_id'); eq(b.status, 'booked', 'status');
    ok((await k.get('/bookings', m)).bookings.some((x) => sameId(x.id, b.id)), 'in the own list');
    eq((await k.cancel(b, m)).status, 'cancelled', 'status');
    eq((await k.see(c)).booked, 0, 'booked'); eq((await k.fees(m)).length, 0, 'fees');
  }],
  ['the trainer sees the class and marks who came', [], async (k) => {
    const m = await k.member(), { c, b } = await k.started(m);
    eq((await k.list(c, c.trainer)).length, 1, 'bookings');
    eq((await k.mark(b, true, c.trainer)).status, 'attended', 'status');
  }],
  ['the bookings of a member go by the start of the class', [], async (k) => {
    const m = await k.member(), made = [];
    for (const d of [5, 2, 6, 3]) made.push(await k.book(m, await k.class(soon(d * DAY))));
    const seen = (await k.get('/bookings', m)).bookings.map((x) => made.findIndex((b) => sameId(b.id, x.id))).filter((i) => i >= 0);
    eq(seen.join(), '1,3,0,2', 'the order');
  }],
  ['each call is only for the people that the table names', [], async (k) => {
    const m = await k.member(), c = await k.class(), b = await k.book(m, c), p = await k.plan();
    refused(await k.call('GET', '/plans'), 'a call without a key'); refused(await k.call('GET', '/plans', { key: randomUUID() }), 'an unknown key');
    for (const who of [m, c.trainer]) {
      refused(await k.call('POST', '/people', who, { name: 'x', role: 'member' }), 'POST /people');
      refused(await k.call('POST', '/plans', who, { name: 'x', price_minor: 1, weekly_classes: null }), 'POST /plans');
      refused(await k.once(`/members/${m.id}/memberships`, who, { plan_id: p.id, start_date: day(60) }), 'a membership');
      refused(await k.once(`/members/${m.id}/payments`, who, { amount_minor: 1 }), 'a payment');
      refused(await k.call('PUT', `/classes/${c.id}`, who, { places: 99 }), 'PUT /classes');
      refused(await k.call('POST', `/classes/${c.id}/cancel`, who), 'a cancelled class');
    }
    refused(await k.tryMark(b, true, m), 'a member marks'); refused(await k.call('GET', `/classes/${c.id}/bookings`, m), 'a member reads the class list');
    refused(await k.tryBook(c.trainer, c), 'a trainer books');
    eq((await k.see(c)).places, 10, 'places'); eq((await k.account(m)).paid_minor, 0, 'paid_minor');
  }],
  ['things that are not there', [], async (k) => {
    const m = await k.member();
    refused(await k.tryBook(m, { id: 999999 }), 'a class that is not'); refused(await k.trySell(m, { id: 999999 }, day(60)), 'a plan that is not');
    refused(await k.call('POST', '/classes', k.admin, { trainer_id: m.id, title: 'x', starts_at: iso(soon(DAY)), minutes: 45, places: 5 }), 'a member as trainer');
  }],
  ['the desk books for a member', [], async (k) => {
    const m = await k.member(), c = await k.class(), b = await k.desk(m, c);
    same(b.member_id, m.id, 'member_id'); eq(b.status, 'booked', 'status');
  }],
  ['a class called off', [], async (k) => {
    const c = await k.class();
    eq(k.good(await k.call('POST', `/classes/${c.id}/cancel`, k.admin), 200, 'cancel').status, 'cancelled', 'status');
    refused(await k.tryBook(await k.member(), c), 'a booking for a cancelled class');
  }],
  ['the places of a class are changed', [], async (k) => {
    const c = await k.class();
    eq(k.good(await k.call('PUT', `/classes/${c.id}`, k.admin, { places: 25 }), 200, 'places').places, 25, 'places');
    eq((await k.see(c)).places, 25, 'places');
  }],

  // ---- One rule each
  ['how long a membership runs', ['r01'], async (k) => {
    const m = await k.person(), s = await k.sell(m, await k.plan(), day(3));
    eq(s.end_date, plusDays(day(3), 29), 'end_date');
  }],
  ['a membership starts today or later', ['r02'], async (k) => {
    const m = await k.person(), p = await k.plan();
    refused(await k.trySell(m, p, day(-1)), 'yesterday');
    await k.sell(m, p, day(0));
  }],
  ['memberships never share a day', ['r03'], async (k) => {
    const m = await k.person(), p = await k.plan(), first = await k.sell(m, p, day(5));
    refused(await k.trySell(m, p, first.end_date), 'starting on the last day');
    refused(await k.trySell(m, p, day(0)), 'ending inside it');
    await k.sell(m, p, plusDays(first.end_date, 1));
  }],
  ['a membership keeps its price and its limit', ['r04'], async (k) => {
    const m = await k.person(), p = await k.plan(30000, 3);
    await k.sell(m, p);
    k.good(await k.call('PUT', `/plans/${p.id}`, k.admin, { price_minor: 40000 }), 200, 'a new price');
    const a = await k.account(m);
    eq(a.owed_minor, 30000, 'owed_minor'); eq(a.memberships[0].price_minor, 30000, 'price_minor');
  }],
  ['a booking needs a membership that covers the day', ['r05'], async (k) => {
    const none = await k.person(), c = await k.class(), later = await k.member({ start: day(5) });
    refused(await k.tryBook(none, c), 'without a membership'); refused(await k.tryDesk(none, c), 'the desk, without a membership');
    refused(await k.tryBook(later, c), 'before it starts');
    await k.book(later, await k.class(soon(6 * DAY)));
  }],
  ['who owes too much books nothing', ['r06'], async (k) => {
    const edge = await k.member({ price: 50000 }), over = await k.member({ price: 50001 }), c = await k.class();
    await k.book(edge, c);
    refused(await k.tryBook(over, c), 'a member who owes more than 500.00'); refused(await k.tryDesk(over, c), 'the desk for them');
    await k.paid(over, 1);
    await k.book(over, c);
  }],
  ['the weekly limit goes from Monday to Sunday', ['r07'], async (k) => {
    const m = await k.member({ weekly: 1 }), other = await k.member({ weekly: 1 });
    await k.desk(m, await k.class(weekday(6))); await k.desk(m, await k.class(weekday(7)));
    await k.desk(other, await k.class(weekday(0)));
    refused(await k.tryDesk(other, await k.class(weekday(6, 14))), 'a second in that week');
  }],
  ['a full class has a waiting list', ['r08'], async (k) => {
    const c = await k.class(undefined, { places: 1 }), a = await k.member(), b = await k.member();
    eq((await k.book(a, c)).status, 'booked', 'first'); eq((await k.book(b, c)).status, 'waiting', 'second');
    const seen = await k.see(c);
    eq(seen.booked, 1, 'booked'); eq(seen.waiting, 1, 'waiting');
  }],
  ['the first who waits gets the place', ['r09'], async (k) => {
    const c = await k.class(undefined, { places: 1 }), a = await k.member(), b = await k.member(), d = await k.member();
    const x = await k.book(a, c), y = await k.book(b, c), z = await k.book(d, c);
    await k.cancel(x, a);
    eq(await k.statusOf(c, y), 'booked', 'the first waiting'); eq(await k.statusOf(c, z), 'waiting', 'the second waiting');
  }],
  ['who may not take the place is passed over', ['r10'], async (k) => {
    const at = soon(3 * DAY), c = await k.class(at, { places: 1 }), a = await k.member(), b = await k.member(), d = await k.member();
    const x = await k.book(a, c), y = await k.book(b, c), z = await k.book(d, c);
    await k.book(b, await k.class(at));
    await k.cancel(x, a);
    eq(await k.statusOf(c, y), 'waiting', 'in another class at that time'); eq(await k.statusOf(c, z), 'booked', 'the next one');
  }],
  ['one place in a class, and one class at a time', ['r11'], async (k) => {
    const at = soon(3 * DAY), m = await k.member(), c = await k.class(at, { minutes: 60 });
    await k.book(m, c);
    refused(await k.tryBook(m, c), 'the same class again');
    refused(await k.tryBook(m, await k.class(at + 59 * MIN)), 'a class that overlaps');
    refused(await k.tryDesk(m, await k.class(at - 30 * MIN, { minutes: 60 })), 'the desk, a class that overlaps');
    await k.book(m, await k.class(at + 60 * MIN));
  }],
  ['a trainer has one class at a time', ['r12'], async (k) => {
    const at = soon(3 * DAY), c = await k.class(at, { minutes: 60 });
    refused(await k.tryClass(c.trainer, at + 59 * MIN), 'a class that overlaps');
    await k.class(at + 60 * MIN, { trainer: c.trainer });
  }],
  ['a member does not book a class that has started', ['r13'], async (k) => {
    const m = await k.member(), c = await k.class(soon(-10000));
    refused(await k.tryBook(m, c), 'the member');
    await k.desk(m, c);
  }],
  ['how early a member books', ['r14'], async (k) => {
    const m = await k.member(), far = await k.class(soon(7 * DAY + HOUR)), near = await k.class(soon(7 * DAY - HOUR));
    refused(await k.tryBook(m, far), 'more than 7 days before');
    await k.book(m, near);
    await k.desk(m, far);
  }],
  ['what cancelling late costs', ['r15'], async (k) => {
    const m = await k.member(), early = await k.book(m, await k.class(soon(2 * HOUR + 5 * MIN))), late = await k.book(m, await k.class(soon(HOUR)));
    await k.cancel(early, m);
    eq((await k.fees(m)).length, 0, 'fees when cancelled in time');
    await k.cancel(late, m);
    const fees = await k.fees(m);
    eq(fees.length, 1, 'fees'); eq(fees[0].kind, 'late', 'kind'); eq(fees[0].amount_minor, 5000, 'amount_minor'); same(fees[0].booking_id, late.id, 'booking_id');
    eq(await k.owed(m), 35000, 'owed_minor');
  }],
  ['a late cancel uses up a class of the week', ['r16'], async (k) => {
    const [a, b] = k.lateWeek(), m = await k.member({ weekly: 1 }), x = await k.desk(m, await k.class(a));
    await k.cancel(x, m);
    refused(await k.tryDesk(m, await k.class(b)), 'another class that week');
  }],
  ['a place got at the last minute is left free', ['r17'], async (k) => {
    const c = await k.class(soon(HOUR), { places: 1 }), a = await k.member(), b = await k.member();
    const x = await k.book(a, c), y = await k.book(b, c);
    await k.cancel(x, k.admin);
    eq(await k.statusOf(c, y), 'booked', 'status');
    await k.cancel(y, b);
    eq((await k.fees(b)).length, 0, 'fees');
  }],
  ['leaving the waiting list is free', ['r18'], async (k) => {
    const c = await k.class(soon(HOUR), { places: 1 }), a = await k.member(), b = await k.member();
    await k.book(a, c);
    const y = await k.book(b, c);
    eq((await k.cancel(y, b)).status, 'cancelled', 'status');
    eq((await k.fees(b)).length, 0, 'fees');
  }],
  ['not coming costs a fee', ['r19'], async (k) => {
    const m = await k.member(), { c, b } = await k.started(m);
    eq((await k.mark(b, false, c.trainer)).status, 'no_show', 'status');
    const fees = await k.fees(m);
    eq(fees.length, 1, 'fees'); eq(fees[0].kind, 'no_show', 'kind'); eq(fees[0].amount_minor, 10000, 'amount_minor'); eq(await k.owed(m), 40000, 'owed_minor');
  }],
  ['attendance is not marked before the class', ['r20'], async (k) => {
    const c = await k.class(soon(HOUR)), b = await k.book(await k.member(), c);
    refused(await k.tryMark(b, true, c.trainer), 'the trainer'); refused(await k.tryMark(b, false), 'the desk');
    eq(await k.statusOf(c, b), 'booked', 'status');
  }],
  ['a trainer marks only their own classes', ['r21'], async (k) => {
    const { c, b } = await k.started(await k.member()), other = await k.person('trainer');
    refused(await k.tryMark(b, true, other), 'another trainer'); refused(await k.call('GET', `/classes/${c.id}/bookings`, other), 'the list of another');
    await k.mark(b, true, k.admin);
  }],
  ['a wrong mark is corrected', ['r22'], async (k) => {
    const m = await k.member(), { c, b } = await k.started(m);
    await k.mark(b, false, c.trainer);
    eq((await k.mark(b, true, c.trainer)).status, 'attended', 'status');
    eq((await k.fees(m)).length, 0, 'fees'); eq(await k.owed(m), 30000, 'owed_minor');
  }],
  ['a cancelled class takes its bookings with it', ['r23'], async (k) => {
    const m = await k.member({ weekly: 1 }), c = await k.class(weekday(1)), b = await k.desk(m, c);
    k.good(await k.call('POST', `/classes/${c.id}/cancel`, k.admin), 200, 'cancel');
    eq(await k.statusOf(c, b), 'cancelled', 'status'); eq((await k.fees(m)).length, 0, 'fees');
    await k.desk(m, await k.class(weekday(2)));
  }],
  ['a class that has started is not cancelled', ['r24'], async (k) => {
    const c = await k.class(soon(-10000));
    refused(await k.call('POST', `/classes/${c.id}/cancel`, k.admin), 'a started class');
    eq((await k.see(c)).status, 'scheduled', 'status');
  }],
  ['how long a freeze lasts', ['r25'], async (k) => {
    const a = await k.member(), b = await k.member();
    refused(await k.tryFreeze(a.ship, day(2), 6), '6 days'); refused(await k.tryFreeze(a.ship, day(2), 31), '31 days');
    await k.freeze(a.ship, day(2), 7); await k.freeze(b.ship, day(2), 30);
  }],
  ['a freeze starts tomorrow at the earliest', ['r26'], async (k) => {
    const m = await k.member();
    refused(await k.tryFreeze(m.ship, day(0), 10), 'today'); refused(await k.tryFreeze(m.ship, day(-3), 10), 'the past');
    await k.freeze(m.ship, day(1), 10, m);
  }],
  ['a membership is frozen once and ends later', ['r27'], async (k) => {
    const m = await k.member(), s = await k.freeze(m.ship, day(3), 10);
    eq(s.end_date, plusDays(m.ship.end_date, 10), 'end_date'); eq(s.freeze_from, day(3), 'freeze_from'); eq(s.freeze_days, 10, 'freeze_days');
    refused(await k.tryFreeze(m.ship, day(20), 10), 'a second freeze');
  }],
  ['nothing is booked on frozen days', ['r28'], async (k) => {
    const m = await k.member(), inside = await k.class(soon(3 * DAY)), after = await k.class(soon(12 * DAY));
    const b = await k.book(m, inside);
    await k.freeze(m.ship, day(2), 7);
    eq(await k.statusOf(inside, b), 'cancelled', 'the booking on a frozen day'); eq((await k.fees(m)).length, 0, 'fees');
    refused(await k.tryBook(m, inside), 'a booking on a frozen day');
    await k.desk(m, after);
  }],
  ['places are never fewer than the booked', ['r29'], async (k) => {
    const c = await k.class(undefined, { places: 3 });
    await k.book(await k.member(), c); await k.book(await k.member(), c);
    refused(await k.call('PUT', `/classes/${c.id}`, k.admin, { places: 1 }), 'fewer than the booked');
    k.good(await k.call('PUT', `/classes/${c.id}`, k.admin, { places: 2 }), 200, 'as many as the booked');
  }],
  ['more places move the waiting list up', ['r30'], async (k) => {
    const c = await k.class(undefined, { places: 1 });
    await k.book(await k.member(), c);
    const y = await k.book(await k.member(), c), z = await k.book(await k.member(), c);
    k.good(await k.call('PUT', `/classes/${c.id}`, k.admin, { places: 2 }), 200, 'places');
    eq(await k.statusOf(c, y), 'booked', 'the first waiting'); eq(await k.statusOf(c, z), 'waiting', 'the second waiting');
  }],
  ['never more than what is owed', ['r31'], async (k) => {
    const m = await k.member();
    refused(await k.pay(m, 30001), 'more than the price');
    await k.paid(m, 29000);
    refused(await k.pay(m, 1001), 'more than what is left');
    eq((await k.paid(m, 1000)).owed_minor, 0, 'owed_minor');
  }],
  ['a member sees only their own things', ['r32'], async (k) => {
    const a = await k.member(), b = await k.member(), c = await k.class(), x = await k.book(a, c);
    refused(await k.call('GET', `/members/${a.id}/account`, b), 'the account of another'); refused(await k.tryCancel(x, b), 'the booking of another');
    refused(await k.tryFreeze(a.ship, day(2), 10, b), 'the membership of another');
    ok(!(await k.get('/bookings', b)).bookings.some((y) => sameId(y.id, x.id)), 'the list of another');
    eq(await k.statusOf(c, x), 'booked', 'status');
  }],
  ['a repeated booking does nothing new', ['r33'], async (k) => {
    const m = await k.member(), c = await k.class(), d = await k.class(soon(4 * DAY)), idem = randomUUID();
    const b = k.good(await k.tryBook(m, c, idem), 201, 'a booking');
    const again = await k.tryBook(m, c, idem);
    ok(again.status === 200 || again.status === 201, 'the first answer expected'); same(again.json?.id, b.id, 'id');
    refused(await k.tryBook(m, d, idem), 'the same key for another class');
    eq((await k.see(c)).booked, 1, 'booked'); eq((await k.see(d)).booked, 0, 'booked');
  }],
  ['a repeated membership does nothing new', ['r33'], async (k) => {
    const m = await k.person(), p = await k.plan(), idem = randomUUID();
    const s = k.good(await k.trySell(m, p, day(1), idem), 201, 'a membership');
    const again = await k.trySell(m, p, day(1), idem);
    ok(again.status === 200 || again.status === 201, 'the first answer expected'); same(again.json?.id, s.id, 'id');
    refused(await k.trySell(m, p, day(40), idem), 'the same key with another day');
    eq((await k.account(m)).owed_minor, 30000, 'owed_minor');
  }],
  ['a repeated payment does nothing new', ['r33'], async (k) => {
    const m = await k.member(), idem = randomUUID();
    k.good(await k.pay(m, 10000, idem), 201, 'a payment');
    const again = await k.pay(m, 10000, idem);
    ok(again.status === 200 || again.status === 201, 'the first answer expected');
    refused(await k.pay(m, 10001, idem), 'the same key with another amount');
    eq((await k.account(m)).paid_minor, 10000, 'paid_minor');
  }],

  // ---- Where two rules meet
  ['a fee can stop the next booking', ['r06', 'r15'], async (k) => {
    const m = await k.member({ price: 48000 }), x = await k.book(m, await k.class(soon(HOUR)));
    await k.cancel(x, m);
    refused(await k.tryBook(m, await k.class()), 'a member who owes 530.00');
  }],
  ['a missed class counts in the week', ['r07', 'r19'], async (k) => {
    await sameDay(8 * MIN);
    const m = await k.member({ weekly: 1 }), { c, b } = await k.started(m);
    await k.mark(b, false, c.trainer);
    eq((await k.fees(m)).length, 1, 'fees');
    refused(await k.tryDesk(m, await k.class(soon(6 * MIN))), 'another class of the same week');
  }],
  ['who owes is passed over in the waiting list', ['r06', 'r10'], async (k) => {
    const c = await k.class(undefined, { places: 1 }), a = await k.member(), b = await k.member({ price: 48000 }), d = await k.member();
    const x = await k.book(a, c), y = await k.book(b, c), z = await k.book(d, c);
    await k.sell(b, await k.plan(30000), day(40));
    await k.cancel(x, a);
    eq(await k.statusOf(c, y), 'waiting', 'who owes 780.00'); eq(await k.statusOf(c, z), 'booked', 'the next one');
  }],
  ['a freeze does not run into the next membership', ['r03', 'r27'], async (k) => {
    const m = await k.member(), p = await k.plan();
    await k.sell(m, p, plusDays(m.ship.end_date, 5));
    refused(await k.tryFreeze(m.ship, day(2), 7), 'seven days where five are free');
    eq((await k.account(m)).memberships.find((s) => sameId(s.id, m.ship.id)).end_date, m.ship.end_date, 'end_date');
  }],
];

export const tests = list.map(([name, rules, run], i) => ({ id: `t${String(i + 1).padStart(2, '0')}`, name, rules, timeoutMs: 1200000, fn: async (ctx) => { await sameDay(); return run(kit(ctx), ctx); } }));
