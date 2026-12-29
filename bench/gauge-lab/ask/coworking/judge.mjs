// The exam of the shared office of full.md: black-box HTTP tests of its business rules.
// `rules` holds the ids of the rules of rules.json that a service has to meet to pass the test; it is empty for the rest of the brief.
// The service counts with its own clock, so the days are chosen from today in a way that their kind is always the same:
// - `mid(n)`: n days after the second Monday of next month. mid(0) to mid(4) are from Monday to Friday, mid(5) is a Saturday, and all
//   of mid(0) to mid(13) are in that month, at least 8 days from today and less than 90;
// - `far`: the eighth day of the month after that one, less than 90 days from today;
// - days close to today are used only where any day of the week and of the month does, at hours when the rooms are always open. A room is
//   never on the very edge of a limit of days: a service that counts in hours would pass or fail by the hour of the run.
import { randomBytes, randomUUID } from 'node:crypto';
import { eq, ok, intField, sameId } from '../../../suites/lib.mjs';

const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const day = (n = 0) => iso(Date.now() + n * DAY);
const month = (k = 0) => { const now = new Date(); return iso(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + k, 1)).slice(0, 7); };
const first = (m) => `${m}-01`;
const mid = (n = 0) => { const start = Date.parse(first(month(1))), toMonday = (8 - new Date(start).getUTCDay()) % 7; return iso(start + (toMonday + 7 + n) * DAY); };
const far = () => `${month(2)}-08`;
const nextYear = () => new Date().getUTCFullYear() + 1;
const word = () => randomBytes(5).toString('hex');
const same = (a, b, what) => ok(a !== undefined && a !== null && sameId(a, b), `${what}: expected ${b}, got ${JSON.stringify(a)}`);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got HTTP ${res.status}`);
const has = (list, x) => list.some((y) => sameId(y.id, x.id));
const fields = (o, names, what) => { for (const f of names) ok(o?.[f] !== undefined, `${what}: field "${f}" is missing`); };
const MEMBER = ['id', 'name', 'email', 'plan', 'desk_id', 'start', 'last_month', 'next_plan', 'suspended'];
const BILL = ['membership_minor', 'desks_minor', 'rooms_minor', 'visits_minor', 'total_minor', 'paid_minor', 'left_minor'];
const REPORT = ['members', 'membership_minor', 'desks_minor', 'rooms_minor', 'visits_minor', 'total_minor', 'paid_minor'];
// A test does not start in the last minute of a day.
async function sameDay() { const left = DAY - (Date.now() % DAY); if (left < 60000) await new Promise((r) => setTimeout(r, left + 1000)); }

function kit(ctx) {
  let n = 0;
  const w = { admin: { key: ctx.adminKey } };
  const name = (what) => `${ctx.prefix} ${what} ${++n}`;
  w.mail = () => `guest-${word()}@example.org`;
  w.call = (method, path, who, body, headers) => ctx.req(method, path, { key: who?.key, body, headers });
  w.once = (path, who, body, idem = randomUUID()) => w.call('POST', path, who, body, { 'Idempotency-Key': idem });
  w.good = (res, status, what) => { ctx.expectStatus(res, status, what); ok(res.json && typeof res.json === 'object', `${what}: a JSON object expected`); return res.json; };
  w.get = async (path, who = w.admin) => w.good(await w.call('GET', path, who), 200, `GET ${path}`);
  w.desk = async () => w.good(await w.call('POST', '/desks', w.admin, { name: name('desk') }), 201, 'POST /desks');
  w.room = async (hour = 1000, seats = 6) => w.good(await w.call('POST', '/rooms', w.admin, { name: name('room'), seats, hour_minor: hour }), 201, 'POST /rooms');
  // Members of long ago enough: from the first day of this month, unless the test is about that.
  w.tryMember = (plan, { desk = null, start = first(month()) } = {}) => w.call('POST', '/members', w.admin, { name: name(plan), email: `member-${word()}@example.org`, plan, desk_id: desk?.id ?? null, start });
  w.member = async (plan = 'day', opts = {}) => {
    const m = w.good(await w.tryMember(plan, plan === 'resident' && !opts.desk ? { ...opts, desk: await w.desk() } : opts), 201, 'POST /members');
    ok(typeof m.api_key === 'string' && m.api_key, 'api_key expected');
    return { id: m.id, key: m.api_key, body: m };
  };
  w.see = (m, who) => w.get(`/members/${m.id}`, who);
  w.tryDesk = (m, desk, date, idem) => w.once('/desk-bookings', m, { desk_id: desk.id, date }, idem);
  w.bookDesk = async (m, desk, date) => w.good(await w.tryDesk(m, desk, date), 201, 'POST /desk-bookings');
  // `hours` is like '10:00-11:00'.
  w.tryRoom = (m, room, date, hours = '10:00-11:00', { people = 1, idem, title = 'A meeting' } = {}) => {
    const [from, to] = hours.split('-');
    return w.once('/room-bookings', m, { room_id: room.id, title, people, start: `${date}T${from}:00Z`, end: `${date}T${to}:00Z` }, idem);
  };
  w.bookRoom = async (m, room, date, hours, more) => w.good(await w.tryRoom(m, room, date, hours, more), 201, 'POST /room-bookings');
  w.tryVisit = (m, date, email = w.mail(), idem = undefined) => w.once('/visits', m, { name: 'Awa Sarr', email, date }, idem);
  w.visit = async (m, date, email) => w.good(await w.tryVisit(m, date, email), 201, 'POST /visits');
  w.cancel = async (m, what, b) => w.good(await w.call('POST', `/${what}/${b.id}/cancel`, m), 200, `cancel of ${what}`);
  w.arrive = (v, code) => w.call('POST', `/visits/${v.id}/arrive`, w.admin, { code });
  w.bill = async (m, when, who) => { const b = await w.get(`/members/${m.id}/bill?month=${when}`, who); for (const f of BILL) intField(b, f, 'bill'); return b; };
  w.pay = (m, when, amount_minor, idem) => w.once(`/members/${m.id}/payments`, w.admin, { month: when, amount_minor }, idem);
  w.list = async (what, who) => { const l = (await w.get(`/${what}`, who))[what === 'visits' ? 'visits' : 'bookings']; ok(Array.isArray(l), `a list of ${what} expected`); return l; };
  w.calendar = async (room, date, who) => { const l = (await w.get(`/rooms/${room.id}/calendar?date=${date}`, who)).bookings; ok(Array.isArray(l), 'a list of bookings expected'); return l; };
  w.plan = (m, plan, when, desk = null) => w.call('POST', `/members/${m.id}/plan`, w.admin, { plan, desk_id: desk?.id ?? null, month: when });
  w.leave = (m, when, who = w.admin) => w.call('POST', `/members/${m.id}/leave`, who, { month: when });
  w.report = async (when) => { const r = await w.get(`/reports/monthly?month=${when}`); return Object.fromEntries(REPORT.map((f) => [f, intField(r, f, 'report')])); };
  return w;
}

const list = [
  // ---- The rest of the brief
  ['the service answers and asks for a key', [], async (w) => {
    eq((await w.call('GET', '/health')).status, 200, 'GET /health');
    refused(await w.call('GET', '/rooms'), 'a list without a key'); refused(await w.call('GET', '/desk-bookings', { key: 'nobody-has-this-key' }), 'a list with an unknown key');
  }],
  ['members are created and read', [], async (w) => {
    const m = await w.member('flex'); fields(m.body, MEMBER, 'POST /members'); eq(m.body.plan, 'flex', 'plan'); eq(m.body.start, first(month()), 'start'); eq(m.body.suspended, false, 'suspended');
    for (const f of ['desk_id', 'last_month', 'next_plan']) eq(m.body[f], null, f);
    const got = await w.see(m, m); same(got.id, m.id, 'id'); eq(got.api_key, undefined, 'the key is not shown again');
    const desk = await w.desk(); same((await w.member('resident', { desk })).body.desk_id, desk.id, 'desk_id of a resident');
  }],
  ['desks and rooms', [], async (w) => {
    const m = await w.member(), d = await w.desk(), r = await w.room(1200, 4); fields(d, ['id', 'name', 'taken'], 'POST /desks'); eq(r.seats, 4, 'seats'); eq(r.hour_minor, 1200, 'hour_minor');
    ok(has((await w.get('/desks', m)).desks, d), 'the desk is in the list'); ok(has((await w.get('/rooms', m)).rooms, r), 'the room is in the list');
    eq(w.good(await w.call('PUT', `/rooms/${r.id}`, w.admin, { hour_minor: 1300 }), 200, 'PUT /rooms/{id}').hour_minor, 1300, 'the new price');
  }],
  ['a desk is booked', [], async (w) => {
    const m = await w.member(), d = await w.desk(), b = await w.bookDesk(m, d, mid()); fields(b, ['id', 'member_id', 'desk_id', 'date', 'status', 'included', 'price_minor', 'charged_minor'], 'POST /desk-bookings');
    same(b.member_id, m.id, 'member_id'); same(b.desk_id, d.id, 'desk_id'); eq(b.date, mid(), 'date'); eq(b.status, 'booked', 'status'); eq(b.included, false, 'included'); eq(b.charged_minor, b.price_minor, 'charged_minor');
    const taken = async (on) => (await w.get(`/desks${on ? `?date=${on}` : ''}`)).desks.find((x) => sameId(x.id, d.id))?.taken; eq(await taken(mid()), true, 'taken on that day'); eq(await taken(mid(1)), false, 'taken on another day'); eq(await taken(), null, 'taken without a day');
    refused(await w.tryDesk(await w.member(), d, mid()), 'a desk that is taken');
  }],
  ['a room is booked', [], async (w) => {
    const m = await w.member(), r = await w.room(1000), b = await w.bookRoom(m, r, mid(), '10:00-12:00', { people: 3, title: 'Plans for the year' });
    fields(b, ['id', 'member_id', 'room_id', 'title', 'people', 'start', 'end', 'status', 'included_minutes', 'price_minor', 'charged_minor'], 'POST /room-bookings'); same(b.room_id, r.id, 'room_id'); eq(b.title, 'Plans for the year', 'title'); eq(b.people, 3, 'people');
    eq(b.start, `${mid()}T10:00:00Z`, 'start'); eq(b.end, `${mid()}T12:00:00Z`, 'end'); eq(b.status, 'booked', 'status'); eq(b.included_minutes, 0, 'included_minutes'); eq(b.price_minor, 2000, 'price_minor'); eq(b.charged_minor, 2000, 'charged_minor');
    eq((await w.bookRoom(m, r, mid(1), '10:00-11:30')).price_minor, 1500, 'an hour and a half');
  }],
  ['a visitor comes', [], async (w) => {
    const m = await w.member('flex'), v = await w.visit(m, day()); fields(v, ['id', 'member_id', 'name', 'email', 'date', 'code', 'status', 'price_minor', 'charged_minor'], 'POST /visits'); eq(v.status, 'expected', 'status'); ok(/^\d{6}$/.test(v.code), 'a code of six digits');
    refused(await w.arrive(v, String((Number(v.code) + 1) % 1000000).padStart(6, '0')), 'a wrong code'); eq((await w.get(`/visits/${v.id}`)).status, 'expected', 'status after a wrong code'); eq(w.good(await w.arrive(v, v.code), 200, 'arrive').status, 'arrived', 'status'); refused(await w.call('POST', `/visits/${v.id}/cancel`, m), 'cancelling a visit that has come');
  }],
  ['the bill of a month', [], async (w) => {
    const m = await w.member(), d = await w.bookDesk(m, await w.desk(), mid()), r = await w.bookRoom(m, await w.room(), mid(1)), b = await w.bill(m, month(1), m); same(b.member_id, m.id, 'member_id'); eq(b.month, month(1), 'month');
    eq(b.desks_minor, d.price_minor, 'desks_minor'); eq(b.rooms_minor, r.price_minor, 'rooms_minor'); eq(b.visits_minor, 0, 'visits_minor'); eq(b.total_minor, b.membership_minor + d.price_minor + r.price_minor, 'total_minor'); eq(b.left_minor, b.total_minor, 'left_minor'); eq((await w.bill(m, month(2))).desks_minor, 0, 'the month after');
    const p = w.good(await w.pay(m, month(1), 300), 201, 'payment'); eq(p.paid_minor, 300, 'paid_minor'); eq(p.left_minor, b.total_minor - 300, 'left_minor'); eq((await w.bill(m, month(2))).paid_minor, 0, 'paid_minor of the month after');
  }],
  ['paying too much', [], async (w) => {
    const m = await w.member(), b = await w.bookDesk(m, await w.desk(), mid()), all = (await w.bill(m, month(1))).total_minor; ok(b.price_minor > 0, 'there is something to pay'); refused(await w.pay(m, month(1), all + 1), 'more than the bill'); w.good(await w.pay(m, month(1), all - 1), 201, 'payment');
    refused(await w.pay(m, month(1), 2), 'more than what is left'); eq(w.good(await w.pay(m, month(1), 1), 201, 'payment').left_minor, 0, 'left_minor');
  }],
  ['lists begin with the soonest', [], async (w) => {
    const m = await w.member('flex'), d = await w.desk(), r = await w.room(); for (const n of [3, 1, 2]) { await w.bookDesk(m, d, mid(n)); await w.visit(m, mid(n)); await w.bookRoom(m, r, mid(n)); }
    for (const what of ['desk-bookings', 'visits']) eq((await w.list(what, m)).map((b) => b.date).join(' '), [1, 2, 3].map(mid).join(' '), what); eq((await w.list('room-bookings', m)).map((b) => b.start.slice(0, 10)).join(' '), [1, 2, 3].map(mid).join(' '), 'room-bookings');
  }],
  ['the report of a month', [], async (w) => {
    const m1 = month(1), before = await w.report(m1), m = await w.member('flex'), n = await w.member(), d = await w.bookDesk(n, await w.desk(), mid()), r = await w.bookRoom(n, await w.room(), mid()); w.good(await w.pay(n, m1, 500), 201, 'payment');
    const after = await w.report(m1), fee = (await w.bill(m, m1)).membership_minor + (await w.bill(n, m1)).membership_minor;
    for (const [f, more] of Object.entries({ members: 2, membership_minor: fee, desks_minor: d.price_minor, rooms_minor: r.price_minor, visits_minor: 0, total_minor: fee + d.price_minor + r.price_minor, paid_minor: 500 })) eq(after[f] - before[f], more, `growth of ${f}`);
  }],
  ['what is cancelled is free for others', [], async (w) => {
    const m = await w.member(), n = await w.member(), d = await w.desk(), r = await w.room(), a = await w.bookDesk(m, d, mid()), b = await w.bookRoom(m, r, mid()); eq((await w.cancel(m, 'desk-bookings', a)).status, 'cancelled', 'status'); eq((await w.cancel(m, 'room-bookings', b)).status, 'cancelled', 'status');
    eq((await w.calendar(r, mid())).length, 0, 'the calendar without what is cancelled'); await w.bookDesk(n, d, mid()); await w.bookRoom(n, r, mid());
  }],
  ['who makes each call', [], async (w) => {
    const m = await w.member('flex'), n = await w.member('flex'), v = await w.visit(m, day());
    refused(await w.call('POST', '/desks', m, { name: 'x' }), 'a member adds a desk'); refused(await w.call('POST', '/rooms', m, { name: 'x', seats: 1, hour_minor: 1 }), 'a member adds a room'); refused(await w.call('POST', '/members', m, { name: 'x', email: 'x@example.org', plan: 'day', desk_id: null, start: day() }), 'a member adds a member');
    refused(await w.once(`/members/${m.id}/payments`, m, { month: month(), amount_minor: 100 }), 'a member writes a payment down'); refused(await w.call('POST', `/members/${n.id}/suspend`, m), 'a member suspends another'); refused(await w.call('POST', `/members/${m.id}/plan`, m, { plan: 'day', desk_id: null, month: month(1) }), 'a member changes the plan');
    refused(await w.call('POST', `/visits/${v.id}/arrive`, m, { code: v.code }), 'a member lets a visitor in'); refused(await w.call('GET', `/reports/monthly?month=${month()}`, m), 'a member reads the report'); refused(await w.leave(n, month(1), m), 'a member leaves for another');
  }],
  ['each one sees their own', [], async (w) => {
    const m = await w.member('flex'), n = await w.member('flex'), all = { 'desk-bookings': await w.bookDesk(m, await w.desk(), mid()), 'room-bookings': await w.bookRoom(m, await w.room(), mid()), visits: await w.visit(m, mid()) };
    for (const [what, b] of Object.entries(all)) { same((await w.get(`/${what}/${b.id}`, m)).id, b.id, 'id'); refused(await w.call('GET', `/${what}/${b.id}`, n), `reading ${what} of another`); refused(await w.call('POST', `/${what}/${b.id}/cancel`, n), `cancelling ${what} of another`); eq((await w.list(what, n)).length, 0, `${what} in the list of another`); ok(has(await w.list(what), b), 'the front desk finds it'); }
    refused(await w.call('GET', `/members/${m.id}`, n), 'reading another member'); refused(await w.call('GET', `/members/${m.id}/bill?month=${month(1)}`, n), 'the bill of another');
  }],
  ['only while one is a member', [], async (w) => {
    const d = await w.desk(), late = await w.member('day', { start: mid(3) }); refused(await w.tryDesk(late, d, mid(2)), 'a desk before the first day'); await w.bookDesk(late, d, mid(3));
    const m = await w.member(); w.good(await w.leave(m, month(1), m), 200, 'leave'); await w.bookDesk(m, d, mid(4)); refused(await w.tryDesk(m, d, far()), 'a desk after the last month'); eq((await w.see(m)).last_month, month(1), 'last_month');
  }],
  ['nothing is booked for the past', [], async (w) => {
    const m = await w.member('flex', { start: first(month(-2)) }); refused(await w.tryDesk(m, await w.desk(), day(-1)), 'a desk yesterday'); refused(await w.tryRoom(m, await w.room(), day(-1)), 'a room yesterday'); refused(await w.tryVisit(m, day(-1)), 'a visit yesterday'); await w.bookDesk(m, await w.desk(), day());
  }],
  ['the price of a room changes', [], async (w) => {
    const m = await w.member(), r = await w.room(1000), b = await w.bookRoom(m, r, mid()); w.good(await w.call('PUT', `/rooms/${r.id}`, w.admin, { hour_minor: 5000 }), 200, 'PUT /rooms/{id}');
    eq((await w.get(`/room-bookings/${b.id}`)).price_minor, 1000, 'price_minor of what was booked'); eq((await w.bill(m, month(1))).rooms_minor, 1000, 'rooms_minor'); eq((await w.bookRoom(m, r, mid(1))).price_minor, 5000, 'price_minor of a new booking');
  }],
  ['the plan of that day is the one that counts', [], async (w) => {
    const m = await w.member(), d = await w.desk(); w.good(await w.plan(m, 'flex', month(1)), 200, 'plan'); const a = await w.bookDesk(m, d, day()), b = await w.bookDesk(m, d, mid()); eq(a.included, false, 'included today'); ok(a.price_minor > 0, 'price today'); eq(b.included, true, 'included next month'); eq(b.price_minor, 0, 'price next month');
  }],
  ['leaving cancels what comes after', [], async (w) => {
    const m = await w.member(), d = await w.desk(), a = await w.bookDesk(m, d, mid()), b = await w.bookDesk(m, d, far()), r = await w.bookRoom(m, await w.room(), far()); w.good(await w.leave(m, month(1)), 200, 'leave');
    eq((await w.get(`/desk-bookings/${a.id}`)).status, 'booked', 'what is before'); for (const x of [await w.get(`/desk-bookings/${b.id}`), await w.get(`/room-bookings/${r.id}`)]) { eq(x.status, 'cancelled', 'status of what is after'); eq(x.charged_minor, 0, 'charged_minor'); } eq((await w.bill(m, month(2))).total_minor, 0, 'the bill after leaving'); await w.bookDesk(await w.member(), d, far());
  }],
  ['a new change of plan takes the place of the one before', [], async (w) => {
    const m = await w.member(); w.good(await w.plan(m, 'flex', month(1)), 200, 'plan'); const d = await w.desk(), v = w.good(await w.plan(m, 'resident', month(2), d), 200, 'another plan'); eq(v.plan, 'day', 'plan'); eq(v.next_plan?.plan, 'resident', 'next_plan'); eq(v.next_plan?.month, month(2), 'month'); same(v.next_plan?.desk_id, d.id, 'desk_id');
    ok((await w.bookDesk(m, await w.desk(), mid())).price_minor > 0, 'next month is still by the day');
  }],
  ['a visit is cancelled', [], async (w) => {
    const m = await w.member('flex'), some = []; for (let i = 0; i < 3; i++) some.push(await w.visit(m, day(1))); const c = await w.cancel(m, 'visits', some[2]); eq(c.status, 'cancelled', 'status'); eq(c.charged_minor, 0, 'charged_minor before the day');
    const today = []; for (let i = 0; i < 3; i++) today.push(await w.visit(m, day())); eq((await w.cancel(m, 'visits', today[2])).charged_minor, today[2].price_minor, 'charged_minor on the day'); refused(await w.arrive(today[2], today[2].code), 'a visitor whose visit was cancelled');
  }],

  // ---- One rule each
  ['what the plans cost', ['r01'], async (w) => {
    for (const [plan, fee] of [['day', 0], ['flex', 60000], ['resident', 150000]]) { const m = await w.member(plan); for (const k of [0, 1]) eq((await w.bill(m, month(k))).membership_minor, fee, `a month of ${plan}`); }
  }],
  ['starting in the middle of a month', ['r02'], async (w) => {
    const y = nextYear();
    for (const [start, share] of [[`${y}-04-16`, 15 / 30], [`${y}-04-11`, 20 / 30], [`${y}-04-30`, 1 / 30], [`${y}-03-10`, 22 / 31]]) { const m = await w.member('flex', { start }), whole = (await w.bill(m, `${y}-06`)).membership_minor; eq((await w.bill(m, start.slice(0, 7))).membership_minor, Math.floor(Math.round(whole * share * 1000) / 1000), `starting on ${start}`); }
    const m = await w.member('flex', { start: `${y}-04-16` }); eq((await w.bill(m, `${y}-03`)).membership_minor, 0, 'the month before');
  }],
  ['the thirteenth month', ['r03'], async (w) => {
    const y = nextYear(), m = await w.member('flex', { start: `${y}-04-01` }), fee = (await w.bill(m, `${y}-04`)).membership_minor; for (const [when, part] of [[`${y}-12`, 1], [`${y + 1}-03`, 1], [`${y + 1}-04`, 0.9], [`${y + 2}-01`, 0.9]]) eq((await w.bill(m, when)).membership_minor, fee * part, `the fee of ${when}`);
    const old = await w.member('day', { start: first(month(-12)) }), n = await w.member('flex'); w.good(await w.plan(old, 'flex', month(1)), 200, 'plan'); eq((await w.bill(old, month(1))).membership_minor, (await w.bill(n, month(1))).membership_minor * 0.9, 'the fee of an old member who changes plan');
  }],
  ['the desk of a resident is their own', ['r04'], async (w) => {
    const d = await w.desk(); await w.member('resident', { desk: d }); refused(await w.tryMember('resident', { desk: d }), 'the desk of another resident');
    const e = await w.desk(), m = await w.member(); await w.bookDesk(m, e, mid()); refused(await w.tryMember('resident', { desk: e }), 'a desk that somebody has booked'); refused(await w.plan(await w.member(), 'resident', month(1), e), 'a change to a desk that somebody has booked'); await w.member('resident', { desk: e, start: far() });
  }],
  ['nobody else uses the desk of a resident', ['r05'], async (w) => {
    const d = await w.desk(); await w.member('resident', { desk: d, start: mid(2) }); const m = await w.member(); await w.bookDesk(m, d, mid(1)); refused(await w.tryDesk(m, d, mid(2)), 'the desk of a resident'); eq((await w.get(`/desks?date=${mid(2)}`)).desks.find((x) => sameId(x.id, d.id))?.taken, true, 'taken');
  }],
  ['what a day costs', ['r06'], async (w) => {
    const m = await w.member(), b = await w.bookDesk(m, await w.desk(), mid()); eq(b.price_minor, 2500, 'price_minor'); eq((await w.bill(m, month(1))).desks_minor, 2500, 'desks_minor');
  }],
  ['the desk days of flex', ['r07'], async (w) => {
    const m = await w.member('flex'), d = await w.desk(); for (let i = 0; i < 8; i++) { const b = await w.bookDesk(m, d, mid(i)); eq(b.included, true, `day ${i + 1}: included`); eq(b.price_minor, 0, `day ${i + 1}: price_minor`); }
    const more = await w.bookDesk(m, d, mid(8)); eq(more.included, false, 'day 9: included'); eq(more.price_minor, 1800, 'day 9: price_minor'); eq((await w.bookDesk(m, d, far())).included, true, 'the month after'); eq((await w.bill(m, month(1))).desks_minor, 1800, 'desks_minor');
  }],
  ['a resident books no desk', ['r08'], async (w) => { refused(await w.tryDesk(await w.member('resident'), await w.desk(), mid()), 'a resident books a desk'); }],
  ['one desk a day', ['r09'], async (w) => {
    const m = await w.member(), a = await w.desk(), b = await w.desk(), had = await w.bookDesk(m, a, mid()); refused(await w.tryDesk(m, b, mid()), 'another desk for the same day'); await w.bookDesk(m, b, mid(1)); await w.cancel(m, 'desk-bookings', had); await w.bookDesk(m, b, mid());
  }],
  ['how far ahead', ['r10'], async (w) => {
    const m = await w.member('flex'), d = await w.desk(), r = await w.room(); await w.bookDesk(m, d, day(90)); refused(await w.tryDesk(m, d, day(91)), 'a desk 91 days ahead'); await w.bookRoom(m, r, day(89)); refused(await w.tryRoom(m, r, day(91)), 'a room 91 days ahead'); await w.visit(m, day(90)); refused(await w.tryVisit(m, day(91)), 'a visit 91 days ahead');
  }],
  ['a desk cancelled in time', ['r11'], async (w) => {
    const m = await w.member(), b = await w.bookDesk(m, await w.desk(), day(1)), c = await w.cancel(m, 'desk-bookings', b); eq(c.charged_minor, 0, 'charged_minor'); eq(c.price_minor, b.price_minor, 'price_minor'); eq((await w.bill(m, day(1).slice(0, 7))).desks_minor, 0, 'desks_minor');
  }],
  ['what was included comes back', ['r07', 'r11', 'r18', 'r21'], async (w) => {
    const m = await w.member('flex'), d = await w.desk(), some = []; for (let i = 0; i < 8; i++) some.push(await w.bookDesk(m, d, mid(i))); await w.cancel(m, 'desk-bookings', some[3]); eq((await w.bookDesk(m, d, mid(8))).included, true, 'included after one came back'); eq((await w.bookDesk(m, d, mid(9))).included, false, 'included after that');
    const f = await w.member('flex'), r = await w.room(), c = await w.bookRoom(f, r, mid(), '10:00-13:00'); await w.cancel(f, 'room-bookings', c); eq((await w.bookRoom(f, r, mid(1), '10:00-13:00')).price_minor, 0, 'the included hours come back');
  }],
  ['a desk cancelled on its day', ['r12'], async (w) => {
    const m = await w.member(), b = await w.bookDesk(m, await w.desk(), day()), c = await w.cancel(m, 'desk-bookings', b); eq(c.status, 'cancelled', 'status'); eq(c.charged_minor, b.price_minor, 'charged_minor'); eq((await w.bill(m, month())).desks_minor, b.price_minor, 'desks_minor');
  }],
  ['the hours of the rooms from Monday to Friday', ['r13'], async (w) => {
    const m = await w.member(), r = await w.room(); for (const [n, hours] of [[0, '07:30-08:30'], [0, '19:30-20:30'], [4, '20:00-21:00'], [2, '06:00-07:00']]) refused(await w.tryRoom(m, r, mid(n), hours), `a room at ${hours}`); await w.bookRoom(m, r, mid(0), '08:00-09:00'); await w.bookRoom(m, r, mid(4), '19:00-20:00');
  }],
  ['the hours of the rooms at the weekend', ['r13'], async (w) => {
    const m = await w.member(), r = await w.room(); for (const n of [5, 6]) { refused(await w.tryRoom(m, r, mid(n), '08:00-09:00'), 'a room at 8'); refused(await w.tryRoom(m, r, mid(n), '13:30-14:30'), 'a room until 14:30'); await w.bookRoom(m, r, mid(n), '09:00-10:00'); await w.bookRoom(m, r, mid(n), '13:00-14:00'); }
  }],
  ['on the hour or at the half hour', ['r14'], async (w) => {
    const m = await w.member(), r = await w.room(); for (const hours of ['10:15-11:15', '10:00-11:15', '10:10-11:30', '10:01-12:01']) refused(await w.tryRoom(m, r, mid(), hours), `a room at ${hours}`); await w.bookRoom(m, r, mid(), '10:30-11:30');
  }],
  ['how long a room is booked for', ['r15'], async (w) => {
    const m = await w.member(), r = await w.room(); refused(await w.tryRoom(m, r, mid(), '10:00-10:30'), 'half an hour'); refused(await w.tryRoom(m, r, mid(), '10:00-14:30'), 'four hours and a half'); await w.bookRoom(m, r, mid(), '10:00-11:00'); await w.bookRoom(m, r, mid(), '13:00-17:00');
  }],
  ['the seats of a room', ['r16'], async (w) => { const m = await w.member(), r = await w.room(1000, 4); refused(await w.tryRoom(m, r, mid(), '10:00-11:00', { people: 5 }), 'five people in a room for four'); await w.bookRoom(m, r, mid(), '10:00-11:00', { people: 4 }); }],
  ['bookings that overlap', ['r17'], async (w) => {
    const m = await w.member(), n = await w.member(), r = await w.room(); await w.bookRoom(m, r, mid(), '11:00-13:00'); for (const hours of ['11:00-13:00', '10:00-11:30', '12:30-14:00', '11:30-12:30', '10:00-14:00']) refused(await w.tryRoom(n, r, mid(), hours), `a room at ${hours}`);
    await w.bookRoom(n, r, mid(), '10:00-11:00'); await w.bookRoom(n, r, mid(), '13:00-14:00'); await w.bookRoom(n, await w.room(), mid(), '11:00-12:00'); await w.bookRoom(n, r, mid(1), '11:00-13:00');
  }],
  ['the included hours of flex', ['r18'], async (w) => {
    const m = await w.member('flex'), r = await w.room(1000), a = await w.bookRoom(m, r, mid(0), '10:00-12:00'); eq(a.included_minutes, 120, 'included_minutes'); eq(a.price_minor, 0, 'price_minor'); eq((await w.bookRoom(m, r, mid(1))).price_minor, 0, 'the third hour');
    const c = await w.bookRoom(m, r, mid(2)); eq(c.included_minutes, 0, 'included_minutes of the fourth hour'); eq(c.price_minor, 1000, 'price_minor of the fourth hour'); eq((await w.bookRoom(m, r, far())).price_minor, 0, 'the month after');
  }],
  ['the included hours of a resident', ['r18'], async (w) => {
    const m = await w.member('resident'), r = await w.room(1000); for (const n of [0, 1]) eq((await w.bookRoom(m, r, mid(n), '10:00-14:00')).price_minor, 0, 'four hours'); const c = await w.bookRoom(m, r, mid(2)); eq(c.included_minutes, 0, 'included_minutes of the ninth hour'); ok(c.price_minor > 0, 'the ninth hour is paid');
  }],
  ['a booking longer than what is left', ['r19'], async (w) => {
    const m = await w.member('flex'), r = await w.room(1000), a = await w.bookRoom(m, r, mid(), '10:00-14:00'); eq(a.included_minutes, 180, 'included_minutes'); eq(a.price_minor, 1000, 'price_minor'); eq((await w.bill(m, month(1))).rooms_minor, 1000, 'rooms_minor');
  }],
  ['residents pay less for rooms', ['r20'], async (w) => {
    const m = await w.member('resident'), r = await w.room(3000); for (const n of [0, 1]) await w.bookRoom(m, r, mid(n), '10:00-14:00'); eq((await w.bookRoom(m, r, mid(2), '10:00-12:00')).price_minor, 4800, 'two hours more');
  }],
  ['a room cancelled in time', ['r21'], async (w) => {
    const m = await w.member(), b = await w.bookRoom(m, await w.room(), day(3)); eq((await w.cancel(m, 'room-bookings', b)).charged_minor, 0, 'charged_minor'); eq((await w.bill(m, day(3).slice(0, 7))).rooms_minor, 0, 'rooms_minor');
  }],
  ['a room cancelled late', ['r22'], async (w) => {
    const m = await w.member(), b = await w.bookRoom(m, await w.room(1001), day(1)), c = await w.cancel(m, 'room-bookings', b); eq(c.charged_minor, 500, 'charged_minor'); eq(c.price_minor, 1001, 'price_minor'); eq((await w.bill(m, day(1).slice(0, 7))).rooms_minor, 500, 'rooms_minor');
  }],
  ['the included hours of a room cancelled late', ['r18', 'r22'], async (w) => {
    const m = await w.member('flex'), r = await w.room(1000), a = await w.bookRoom(m, r, day(1), '10:00-13:00'); eq((await w.cancel(m, 'room-bookings', a)).charged_minor, 0, 'charged_minor'); const b = await w.bookRoom(m, r, day(1), '10:00-13:00'); eq(b.included_minutes, 0, 'included_minutes'); eq(b.price_minor, 3000, 'price_minor');
  }],
  ['four bookings of rooms at a time', ['r23'], async (w) => {
    const m = await w.member(), r = await w.room(), some = []; for (let i = 0; i < 4; i++) some.push(await w.bookRoom(m, r, mid(i))); refused(await w.tryRoom(m, r, mid(7)), 'the fifth booking'); await w.cancel(m, 'room-bookings', some[1]); await w.bookRoom(m, r, mid(7));
  }],
  ['who can invite', ['r24'], async (w) => { refused(await w.tryVisit(await w.member('day'), mid()), 'a day member invites'); await w.visit(await w.member('flex'), mid()); await w.visit(await w.member('resident'), mid()); }],
  ['what visitors cost', ['r25'], async (w) => {
    const m = await w.member('flex'), got = []; for (let i = 0; i < 4; i++) got.push((await w.visit(m, mid())).price_minor); eq(got.join(' '), '0 0 700 700', 'price_minor of four visits'); eq((await w.visit(m, mid(1))).price_minor, 0, 'another day'); eq((await w.bill(m, month(1))).visits_minor, 1400, 'visits_minor');
  }],
  ['five visits a day', ['r26'], async (w) => { const m = await w.member('flex'); for (let i = 0; i < 5; i++) await w.visit(m, mid()); refused(await w.tryVisit(m, mid()), 'the sixth visit'); await w.visit(m, mid(1)); }],
  ['the same person again and again', ['r27'], async (w) => {
    const m = await w.member('flex'), n = await w.member('resident'), who = `Guest-${word()}@example.org`; await w.visit(m, mid(0), who); const b = await w.visit(n, mid(1), who.toUpperCase()); await w.visit(m, mid(2), who.toLowerCase());
    refused(await w.tryVisit(m, mid(3), who), 'the fourth time'); refused(await w.tryVisit(n, mid(3), who.toLowerCase()), 'the fourth time, by another member'); await w.visit(m, far(), who); await w.cancel(n, 'visits', b); await w.visit(n, mid(4), who);
  }],
  ['a visitor on another day', ['r28'], async (w) => { const m = await w.member('flex'), v = await w.visit(m, day(1)); refused(await w.arrive(v, v.code), 'coming the day before'); eq((await w.get(`/visits/${v.id}`)).status, 'expected', 'status'); }],
  ['who sees the code of a visit', ['r29'], async (w) => {
    const m = await w.member('flex'), v = await w.visit(m, day()); eq((await w.get(`/visits/${v.id}`)).code, null, 'the front desk'); eq((await w.list('visits')).find((x) => sameId(x.id, v.id))?.code, null, 'the front desk, in the list'); eq((await w.get(`/visits/${v.id}`, m)).code, v.code, 'the member'); eq(w.good(await w.arrive(v, v.code), 200, 'arrive').code, null, 'the front desk, when they come');
  }],
  ['when a change of plan begins', ['r30'], async (w) => {
    const m = await w.member('day', { start: first(month(-3)) }); refused(await w.plan(m, 'flex', month()), 'a change in this month'); refused(await w.plan(m, 'flex', month(-1)), 'a change in the month before'); const v = w.good(await w.plan(m, 'flex', month(1)), 200, 'plan'); eq(v.plan, 'day', 'plan today'); eq(v.next_plan?.plan, 'flex', 'next_plan'); eq(v.next_plan?.month, month(1), 'month');
    const other = await w.member('flex'); eq((await w.bill(m, month())).membership_minor, (await w.bill(await w.member('day'), month())).membership_minor, 'the fee of this month'); eq((await w.bill(m, month(2))).membership_minor, (await w.bill(other, month(2))).membership_minor, 'the fee once changed');
  }],
  ['when a member can leave', ['r31'], async (w) => { const m = await w.member('flex'); refused(await w.leave(m, month(), m), 'leaving this month'); w.good(await w.leave(m, month(1), m), 200, 'leave'); ok((await w.bill(m, month(1))).membership_minor > 0, 'the last month is paid'); eq((await w.bill(m, month(2))).membership_minor, 0, 'the month after'); }],
  ['how long a resident stays', ['r32'], async (w) => {
    const m = await w.member('resident'); refused(await w.leave(m, month(1)), 'leaving after two months'); w.good(await w.leave(m, month(2)), 200, 'leaving after three'); w.good(await w.leave(await w.member('resident', { start: first(month(-6)) }), month(1)), 200, 'leaving after a long time');
  }],
  ['a suspended member', ['r33'], async (w) => {
    const m = await w.member('flex'), d = await w.desk(), r = await w.room(), b = await w.bookDesk(m, d, mid()); eq(w.good(await w.call('POST', `/members/${m.id}/suspend`, w.admin), 200, 'suspend').suspended, true, 'suspended'); refused(await w.tryDesk(m, d, mid(1)), 'a desk'); refused(await w.tryRoom(m, r, mid(1)), 'a room'); refused(await w.tryVisit(m, mid(1)), 'a visit');
    eq((await w.get(`/desk-bookings/${b.id}`, m)).status, 'booked', 'what they had'); eq(w.good(await w.call('POST', `/members/${m.id}/resume`, w.admin), 200, 'resume').suspended, false, 'suspended'); await w.bookDesk(m, d, mid(1));
  }],
  ['what others see in the calendar', ['r34'], async (w) => {
    const m = await w.member(), n = await w.member(), r = await w.room(); await w.bookRoom(m, r, mid(), '12:00-13:00', { title: 'A secret' }); await w.bookRoom(n, r, mid(), '10:00-11:00', { title: 'Mine' });
    const [a, b] = await w.calendar(r, mid(), n); eq(a?.title, 'Mine', 'title of their own'); same(a.member_id, n.id, 'member_id of their own'); eq(b?.start, `${mid()}T12:00:00Z`, 'start of the other'); eq(b.end, `${mid()}T13:00:00Z`, 'end of the other'); eq(b.title, null, 'title of the other'); eq(b.member_id, null, 'member_id of the other'); eq((await w.calendar(r, mid()))[1]?.title, 'A secret', 'title, for the front desk');
  }],
  ['the same payment twice', ['r35'], async (w) => {
    const m = await w.member('flex'), idem = randomUUID(); w.good(await w.pay(m, month(1), 1000, idem), 201, 'payment'); const again = await w.pay(m, month(1), 1000, idem); ok([200, 201].includes(again.status), `the same payment again: got ${again.status}`); eq((await w.bill(m, month(1))).paid_minor, 1000, 'paid_minor'); w.good(await w.pay(m, month(1), 1000), 201, 'another payment'); eq((await w.bill(m, month(1))).paid_minor, 2000, 'paid_minor after another of the same amount');
  }],
  ['the same booking twice', ['r36'], async (w) => {
    const m = await w.member('flex'), d = await w.desk(), r = await w.room(), guest = w.mail(), calls = [(k) => w.tryDesk(m, d, mid(), k), (k) => w.tryRoom(m, r, mid(), '10:00-11:00', { idem: k }), (k) => w.tryVisit(m, mid(), guest, k)];
    for (const send of calls) { const idem = randomUUID(), a = w.good(await send(idem), 201, 'a booking'), res = await send(idem); ok([200, 201].includes(res.status), `the same call again: got ${res.status}`); same(res.json?.id, a.id, 'id'); } for (const what of ['desk-bookings', 'room-bookings', 'visits']) eq((await w.list(what, m)).length, 1, what);
  }],
];
export const tests = list.map(([name, rules, fn], i) => ({ id: `t${String(i + 1).padStart(2, '0')}`, name, rules, fn: async (ctx) => { await sameDay(); await fn(kit(ctx)); } }));
