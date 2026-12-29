// The exam of the hostel of full.md: black-box HTTP tests of its business rules.
// `rules` holds the ids of the rules of rules.json that a service has to meet to pass the test; it is empty for the rest of the brief.
// Every moment, day and month is given in the calls and is always the same one, so the result does not depend on the hour or
// the day of the run. Every test has its own rooms and people. A plain stay is of two nights in the middle of a week.
import { randomUUID } from 'node:crypto';
import { eq, ok, sameId } from '../../../suites/lib.mjs';

const HOUR = 3600000, DAY = 24 * HOUR;
const MONDAY = Date.parse('2031-03-03T10:00:00Z');
const iso = (t) => new Date(t).toISOString().slice(0, 19) + 'Z';
const at = (more = 0) => iso(MONDAY + more);
const day = (n) => at(n * DAY).slice(0, 10); // 0 is the Monday on which people book
const TUESDAY = 8; // the arrival of a plain stay
const on = (n, time) => `${day(n)}T${time}:00Z`;
const same = (a, b, what) => ok(a !== undefined && a !== null && sameId(a, b), `${what}: expected ${b}, got ${JSON.stringify(a)}`);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const fields = (o, names, what) => { for (const f of names) ok(o?.[f] !== undefined, `${what}: field "${f}" is missing`); };
const has = (list, o) => list.some((x) => sameId(x.id, o.id));
const BOOKING = ['id', 'guest_id', 'room_id', 'people', 'arrival', 'departure', 'status', 'stay_minor', 'tax_minor', 'extras_minor', 'total_minor', 'deposit_minor', 'paid_minor', 'refunded_minor', 'beds', 'booked_at', 'closed_at'];

function kit(ctx) {
  let n = 0;
  const k = { admin: { key: ctx.adminKey } };
  const name = (what) => `${ctx.prefix} ${what} ${++n}`;
  k.call = (method, path, who, body, headers) => ctx.req(method, path, { key: who?.key, body, headers });
  k.once = (path, who, body, idem = randomUUID()) => k.call('POST', path, who, body, { 'Idempotency-Key': idem });
  k.good = (res, status, what) => { ctx.expectStatus(res, status, what); ok(res.json && typeof res.json === 'object', `${what}: a JSON object expected`); return res.json; };
  k.get = async (path, who = k.admin) => k.good(await k.call('GET', path, who), 200, `GET ${path}`);
  k.tryPerson = (role, more = {}, who = k.admin) => k.call('POST', '/people', who, { name: name(role), role, ...(role === 'guest' ? { born_on: '2000-05-10', woman: false } : {}), ...more });
  k.person = async (role = 'guest', more) => { const p = k.good(await k.tryPerson(role, more), 201, 'POST /people'); ok(p.api_key, 'api_key expected'); return { id: p.id, key: p.api_key, body: p }; };
  k.room = async ({ kind = 'dorm', beds = 8, price = 10000, women = false } = {}) => k.good(await k.call('POST', '/rooms', k.admin, { name: name('room'), kind, women_only: women, beds, price_minor: price }), 201, 'POST /rooms');
  k.body = (room, { people = 1, from = TUESDAY, nights = 2, when = at() } = {}) => ({ room_id: room.id, people, arrival: day(from), departure: day(from + nights), at: when });
  k.tryBook = (guest, room, opts, idem) => k.once('/bookings', guest, k.body(room, opts), idem);
  k.book = async (guest, room, opts) => k.good(await k.tryBook(guest, room, opts), 201, 'POST /bookings');
  k.try = (who, b, action, when, more = {}) => k.call('POST', `/bookings/${b.id}/${action}`, who, { ...more, at: when });
  k.step = async (who, b, action, when, more) => k.good(await k.try(who, b, action, when, more), 200, action);
  k.pay = (b, amount_minor, when = at(HOUR), idem) => k.once(`/bookings/${b.id}/payments`, k.admin, { amount_minor, at: when }, idem);
  k.paid = async (b, amount = b.total_minor, when) => k.good(await k.pay(b, amount, when), 201, 'a payment');
  k.extra = (b, kind, count = 1, when = on(TUESDAY, '18:00'), idem) => k.once(`/bookings/${b.id}/extras`, k.admin, { kind, count, at: when }, idem);
  // A booking that is paid in full, and one whose guests are already in.
  k.whole = async (room, opts, guest) => { const g = guest ?? await k.person(), b = await k.book(g, room ?? await k.room(), opts); await k.paid(b, b.total_minor, opts?.when ?? at()); return { g, b }; };
  k.inside = async (room, opts, guest) => { const x = await k.whole(room, opts, guest); x.b = await k.step(k.admin, x.b, 'check-in', on(opts?.from ?? TUESDAY, '15:00')); return x; };
  k.see = (b, who) => k.get(`/bookings/${b.id}`, who);
  k.status = async (b, status) => eq((await k.see(b)).status, status, 'status');
  k.list = async (who, status) => { const l = (await k.get(`/bookings${status ? `?status=${status}` : ''}`, who)).bookings; ok(Array.isArray(l), 'a list of bookings expected'); return l; };
  k.free = async (room, { from = TUESDAY, nights = 2, when = at() } = {}, who) => (await k.get(`/availability?arrival=${day(from)}&departure=${day(from + nights)}&at=${when}`, who)).rooms.find((r) => sameId(r.room_id, room.id))?.free;
  k.beds = async (room, who) => { const l = (await k.get(`/rooms/${room.id}/beds`, who)).beds; ok(Array.isArray(l), 'a list of beds expected'); return l; };
  k.count = async (room, status) => (await k.beds(room)).filter((x) => x.status === status).length;
  k.clean = async (room, who = k.admin, when = on(TUESDAY + 2, '12:00')) => k.good(await k.call('POST', `/rooms/${room.id}/clean`, who, { at: when }), 200, 'clean');
  k.report = async (month) => k.get(`/reports/monthly?month=${month}`);
  k.grown = async (before, more) => { const now = await k.report(before.month); for (const f of ['arrivals', 'person_nights', 'tax_minor']) eq(now[f] - before[f], more[f] ?? 0, `growth of ${f} in ${before.month}`); };
  return k;
}

export const tests = [];
const test = (rules, name, fn) => tests.push({ id: `t${String(tests.length + 1).padStart(2, '0')}`, name, rules, fn: async (ctx) => fn(kit(ctx), ctx) });

// ---- the rest of the brief ----
test([], 'the service answers and asks for a key', async (k, ctx) => {
  ctx.expectStatus(await ctx.req('GET', '/health'), 200, 'GET /health');
  refused(await k.call('GET', '/bookings'), 'a list without a key'); refused(await k.call('GET', '/bookings', { key: `${ctx.prefix}-nobody` }), 'a list with an unknown key');
});
test([], 'people are created and read', async (k) => {
  const g = await k.person('guest', { woman: true, born_on: '1999-12-31' }), other = await k.person(), desk = await k.person('reception');
  eq(g.body.role, 'guest', 'role'); eq(g.body.born_on, '1999-12-31', 'born_on'); eq(g.body.woman, true, 'woman'); eq(g.body.no_shows, 0, 'no_shows');
  for (const p of [desk, await k.person('cleaner')]) for (const f of ['born_on', 'woman', 'no_shows']) eq(p.body[f], null, `${f} of who is not a guest`);
  for (const who of [g, desk, k.admin]) same((await k.get(`/people/${g.id}`, who)).id, g.id, 'id'); refused(await k.call('GET', `/people/${g.id}`, other), 'another guest reads them');
});
test([], 'who registers whom', async (k) => {
  const desk = await k.person('reception'); k.good(await k.tryPerson('guest', {}, desk), 201, 'a guest by the reception');
  refused(await k.tryPerson('cleaner', {}, desk), 'a cleaner by the reception'); refused(await k.tryPerson('guest', {}, await k.person()), 'a guest by a guest');
});
test([], 'rooms and their beds', async (k) => {
  const r = await k.room({ beds: 3, price: 12000 }); eq(r.kind, 'dorm', 'kind'); eq(r.beds, 3, 'beds'); eq(r.women_only, false, 'women_only'); eq(r.price_minor, 12000, 'price_minor');
  const beds = await k.beds(r); eq(beds.map((b) => b.number).sort().join(), '1,2,3', 'numbers'); ok(beds.every((b) => b.status === 'free' && b.booking_id === null), 'all the beds are free');
  eq(k.good(await k.call('PUT', `/rooms/${r.id}`, k.admin, { price_minor: 13000 }), 200, 'PUT /rooms/{id}').price_minor, 13000, 'price_minor changed');
  ok(has((await k.get('/rooms', await k.person())).rooms, r), 'guests see the room'); eq(await k.free(r, {}, await k.person()), 3, 'free');
});
test([], 'a booking and its shape', async (k) => {
  const g = await k.person(), r = await k.room(), b = await k.book(g, r); fields(b, BOOKING, 'POST /bookings');
  same(b.guest_id, g.id, 'guest_id'); same(b.room_id, r.id, 'room_id'); eq(b.people, 1, 'people'); eq(b.arrival, day(TUESDAY), 'arrival'); eq(b.departure, day(TUESDAY + 2), 'departure'); eq(b.status, 'pending', 'status');
  eq(b.stay_minor, 20000, 'stay_minor'); eq(b.extras_minor, 0, 'extras_minor'); eq(b.total_minor, b.stay_minor + b.tax_minor, 'total_minor'); eq(b.paid_minor, 0, 'paid_minor'); eq(b.refunded_minor, 0, 'refunded_minor');
  eq(b.beds, null, 'beds'); eq(b.booked_at, at(), 'booked_at'); eq(b.closed_at, null, 'closed_at'); eq((await k.see(b, g)).total_minor, b.total_minor, 'total_minor, read again'); eq(await k.free(r), 7, 'free');
});
test([], 'the reception books for a guest', async (k) => {
  const g = await k.person(), desk = await k.person('reception'), r = await k.room(), b = k.good(await k.once('/bookings', desk, { guest_id: g.id, ...k.body(r) }), 201, 'POST /bookings'); same(b.guest_id, g.id, 'guest_id'); ok(has(await k.list(g), b), 'it is in the list of the guest');
  refused(await k.once('/bookings', desk, { guest_id: desk.id, ...k.body(r) }), 'for somebody who is not a guest');
});
test([], 'a whole stay', async (k) => {
  const desk = await k.person('reception'), cleaner = await k.person('cleaner'), r = await k.room({ beds: 4 }), { b } = await k.whole(r, { people: 2 }); await k.status(b, 'confirmed');
  const x = await k.step(desk, b, 'check-in', on(TUESDAY, '15:00')); eq(x.status, 'in_house', 'status'); eq(x.beds?.length, 2, 'beds'); eq(new Set(x.beds).size, 2, 'two different beds');
  const taken = (await k.beds(r)).filter((y) => y.status === 'taken'); eq(taken.map((y) => y.number).sort().join(), [...x.beds].sort().join(), 'beds that are taken'); for (const y of taken) same(y.booking_id, b.id, 'booking_id');
  const out = await k.step(desk, b, 'check-out', on(TUESDAY + 2, '10:00')); eq(out.status, 'checked_out', 'status'); eq(out.closed_at, on(TUESDAY + 2, '10:00'), 'closed_at'); eq(await k.count(r, 'dirty'), 2, 'dirty beds');
  const c = await k.clean(r, cleaner); ok(Array.isArray(c.beds) && c.beds.every((y) => y.status === 'free'), 'all the beds are free after cleaning');
});
test([], 'who does each step', async (k) => {
  const { g, b } = await k.whole(), cleaner = await k.person('cleaner'), desk = await k.person('reception');
  for (const who of [g, cleaner]) {
    refused(await k.once(`/bookings/${b.id}/payments`, who, { amount_minor: 100, at: at(HOUR) }), 'recording a payment'); refused(await k.try(who, b, 'check-in', on(TUESDAY, '15:00')), 'checking in'); refused(await k.try(who, b, 'no-show', on(TUESDAY + 1, '15:00')), 'marking a no-show');
  }
  for (const who of [g, cleaner, desk]) { refused(await k.call('POST', '/rooms', who, { name: 'Attic', kind: 'dorm', women_only: false, beds: 4, price_minor: 100 }), 'creating a room'); refused(await k.call('GET', '/reports/monthly?month=2031-03', who), 'the report'); }
  refused(await k.call('GET', '/bookings', cleaner), 'a cleaner reads bookings'); refused(await k.tryBook(cleaner, await k.room()), 'a cleaner books'); refused(await k.try(cleaner, b, 'cancel', at(HOUR)), 'a cleaner cancels'); refused(await k.call('GET', `/rooms/${b.room_id}/beds`, g), 'a guest reads the beds');
  await k.status(b, 'confirmed');
});
test([], 'steps out of their turn', async (k) => {
  const g = await k.person(), b = await k.book(g, await k.room()); refused(await k.try(k.admin, b, 'check-in', on(TUESDAY, '15:00')), 'checking in without having paid'); refused(await k.extra(b, 'towel'), 'an extra before they come'); refused(await k.try(k.admin, b, 'check-out', on(TUESDAY + 2, '10:00')), 'checking out before they come');
  const x = await k.inside(); refused(await k.try(x.g, x.b, 'cancel', on(TUESDAY, '16:00')), 'cancelling once they are in'); refused(await k.try(k.admin, x.b, 'no-show', on(TUESDAY + 1, '16:00')), 'a no-show of somebody who is in'); await k.status(x.b, 'in_house');
});
test([], 'a cancelled booking does not move again', async (k) => {
  const { g, b } = await k.whole(), c = await k.step(g, b, 'cancel', at(2 * HOUR)); eq(c.status, 'cancelled', 'status'); eq(c.closed_at, at(2 * HOUR), 'closed_at');
  refused(await k.try(k.admin, b, 'check-in', on(TUESDAY, '15:00')), 'checking in'); refused(await k.pay(b, 100, at(3 * HOUR)), 'paying'); await k.status(b, 'cancelled'); eq(await k.free({ id: b.room_id }, { when: at(3 * HOUR) }), 8, 'free');
});
test([], 'the list and its status', async (k) => {
  const g = await k.person(), r = await k.room(), a = await k.book(g, r), { b } = await k.whole(r, {}, g);
  for (const who of [g, k.admin, await k.person('reception')]) { const l = await k.list(who), c = await k.list(who, 'confirmed'); ok(has(l, a) && has(l, b), 'both are in the list without a status'); ok(has(c, b) && !has(c, a) && c.every((x) => x.status === 'confirmed'), 'the list of one status has only that status'); }
});
test([], 'late at night', async (k) => {
  const { b } = await k.whole(await k.room(), { nights: 3 }); eq((await k.step(k.admin, b, 'check-in', on(TUESDAY + 1, '01:30'))).status, 'in_house', 'status of who comes after midnight');
  const x = await k.whole(await k.room()); refused(await k.try(k.admin, x.b, 'check-in', on(TUESDAY + 2, '15:00')), 'checking in once the stay is over');
});
test([], 'what does not exist', async (k) => {
  const g = await k.person(), r = await k.room(); refused(await k.call('GET', '/bookings/999999999', k.admin), 'a booking that does not exist'); refused(await k.tryBook(g, { id: 999999999 }), 'a room that does not exist'); refused(await k.once('/bookings', k.admin, { guest_id: 999999999, ...k.body(r) }), 'a guest that does not exist'); eq(await k.free(r), 8, 'free');
});

// ---- one rule each ----
test(['r01'], 'a dorm is paid by person', async (k) => {
  const g = await k.person(), r = await k.room(); eq((await k.book(g, r, { people: 3 })).stay_minor, 60000, 'stay_minor of three people'); eq((await k.book(g, r, { people: 1, nights: 1 })).stay_minor, 10000, 'stay_minor of one person, one night');
});
test(['r02'], 'a private room is paid whole', async (k) => {
  const g = await k.person(); for (const people of [1, 3]) eq((await k.book(g, await k.room({ kind: 'private', beds: 3, price: 30000 }), { people })).stay_minor, 60000, `stay_minor of ${people}`);
});
test(['r03'], 'the weekend costs more', async (k) => {
  const g = await k.person(), r = await k.room(); // 4 is a Friday
  for (const [from, nights, stay] of [[10, 1, 10000], [11, 1, 12000], [12, 1, 12000], [13, 1, 10000], [10, 4, 44000]]) eq((await k.book(g, r, { from, nights })).stay_minor, stay, `stay_minor of ${nights} nights from ${day(from)}`);
});
test(['r03', 'r04'], 'a week costs less', async (k) => {
  const g = await k.person(), r = await k.room(); eq((await k.book(g, r, { nights: 7 })).stay_minor, 66600, 'stay_minor of seven nights'); eq((await k.book(g, r, { nights: 6 })).stay_minor, 64000, 'stay_minor of six nights');
});
test(['r04'], 'ten per cent of a long stay', async (k) => {
  const g = await k.person(), r = await k.room(), weeks = []; for (const nights of [6, 7]) weeks.push((await k.book(g, r, { from: 7, nights })).stay_minor);
  // From a Monday: the seventh night is a plain one, so without the discount the week would cost 10000 more.
  eq(weeks[1], (weeks[0] + 10000) * 0.9, 'stay_minor of a week');
});
test(['r03', 'r05'], 'the pesewas of the weekend', async (k) => { eq((await k.book(await k.person(), await k.room({ price: 1234 }), { from: 11, nights: 1, people: 2 })).stay_minor, 2960, 'stay_minor'); });
test(['r03', 'r04', 'r05'], 'the pesewas of a week', async (k) => {
  // Five nights of 1239 and two of 1486: 9167, less 916.
  eq((await k.book(await k.person(), await k.room({ price: 1239 }), { nights: 7 })).stay_minor, 8251, 'stay_minor');
});
test(['r06'], 'the tax of the city', async (k) => {
  const g = await k.person(), b = await k.book(g, await k.room(), { people: 2 }); eq(b.tax_minor, 1200, 'tax_minor in a dorm'); eq(b.total_minor, 41200, 'total_minor'); eq((await k.book(g, await k.room({ kind: 'private', beds: 4 }), { people: 3 })).tax_minor, 1800, 'tax_minor in a private room');
});
test(['r06', 'r07'], 'the tax of a long stay', async (k) => { const g = await k.person(), r = await k.room(); for (const [nights, tax] of [[5, 1500], [6, 1500], [9, 1500]]) eq((await k.book(g, r, { nights })).tax_minor, tax, `tax_minor of ${nights} nights`); });
test(['r08'], 'the longest stay', async (k) => { const g = await k.person(), r = await k.room(); refused(await k.tryBook(g, r, { nights: 15 }), 'fifteen nights'); await k.book(g, r, { nights: 14 }); });
test(['r09'], 'how far ahead', async (k) => { const g = await k.person(), r = await k.room(); refused(await k.tryBook(g, r, { from: 181 }), '181 days ahead'); await k.book(g, r, { from: 180 }); });
test(['r10'], 'an arrival that has passed', async (k) => { const g = await k.person(), r = await k.room(); refused(await k.tryBook(g, r, { from: -1, nights: 3 }), 'yesterday'); await k.book(g, r, { from: 0, when: on(0, '23:00') }); });
test(['r11'], 'no more people than beds', async (k) => {
  const g = await k.person(), r = await k.room({ beds: 4 }); await k.book(g, r, { people: 3 }); refused(await k.tryBook(g, r, { people: 2 }), 'two people when one bed is left'); refused(await k.tryBook(g, r, { people: 2, from: TUESDAY + 1, nights: 3 }), 'two people when one bed is left on one of the nights');
  await k.book(g, r, { people: 1 }); eq(await k.free(r), 0, 'free'); eq(await k.free(r, { from: TUESDAY + 2 }), 4, 'free later'); refused(await k.tryBook(g, await k.room({ kind: 'private', beds: 2 }), { people: 3 }), 'three people in a private room of two beds');
});
test(['r12'], 'a private room is for one booking', async (k) => {
  const g = await k.person(), r = await k.room({ kind: 'private', beds: 3 }); await k.book(g, r, { people: 1 }); eq(await k.free(r), 0, 'free'); refused(await k.tryBook(g, r, { people: 1 }), 'another booking'); refused(await k.tryBook(g, r, { people: 1, from: TUESDAY - 1 }), 'another booking that shares a night'); await k.book(g, r, { people: 3, from: TUESDAY + 3 });
});
test(['r13'], 'one leaves and another arrives', async (k) => {
  const g = await k.person(), r = await k.room({ beds: 2 }); await k.book(g, r, { people: 2 }); await k.book(g, r, { people: 2, from: TUESDAY + 2 }); await k.book(g, r, { people: 2, from: TUESDAY - 2 }); refused(await k.tryBook(g, r, { from: TUESDAY + 1 }), 'a night that is full');
});
test(['r14'], 'too young for a dorm', async (k) => {
  const young = await k.person('guest', { born_on: '2013-03-12' }), just = await k.person('guest', { born_on: '2013-03-11' }), r = await k.room();
  refused(await k.tryBook(young, r), 'somebody who turns 18 the day after the arrival'); await k.book(just, r); await k.book(young, await k.room({ kind: 'private', beds: 2 })); await k.book(young, r, { from: TUESDAY + 1 });
});
test(['r15'], 'a room for women', async (k) => { const r = await k.room({ women: true }); refused(await k.tryBook(await k.person(), r), 'a man books'); await k.book(await k.person('guest', { woman: true }), r); });
test(['r16'], 'who did not come twice', async (k) => {
  const g = await k.person(), r = await k.room(), miss = async () => { const { b } = await k.whole(r, {}, g); await k.step(k.admin, b, 'no-show', on(TUESDAY + 1, '12:00')); };
  await miss(); eq((await k.get(`/people/${g.id}`)).no_shows, 1, 'no_shows'); await miss(); eq((await k.get(`/people/${g.id}`)).no_shows, 2, 'no_shows');
  refused(await k.tryBook(g, r, { from: 20, when: at(12 * DAY) }), 'booking again'); refused(await k.once('/bookings', k.admin, { guest_id: g.id, ...k.body(r, { from: 20, when: at(12 * DAY) }) }), 'the office books for them');
});
test(['r17'], 'a booking without its deposit', async (k) => {
  const g = await k.person(), h = await k.person(), r = await k.room({ beds: 1 }), b = await k.book(g, r); refused(await k.tryBook(h, r, { when: at(23 * HOUR) }), 'the same bed after 23 hours'); eq(await k.free(r, { when: at(23 * HOUR) }), 0, 'free after 23 hours');
  eq(await k.free(r, { when: at(25 * HOUR) }), 1, 'free after 25 hours'); refused(await k.pay(b, b.total_minor, at(25 * HOUR)), 'paying after 25 hours'); await k.book(h, r, { when: at(25 * HOUR) });
  const s = await k.room({ beds: 1 }); await k.whole(s, {}, g); refused(await k.tryBook(h, s, { when: at(3 * DAY) }), 'the bed of a booking that is paid');
});
test(['r18'], 'the deposit', async (k) => {
  const g = await k.person(), b = await k.book(g, await k.room(), { people: 2, nights: 3 }); eq(b.deposit_minor, 20000, 'deposit_minor'); eq((await k.paid(b, 19999)).status, 'pending', 'status with less'); const c = await k.paid(b, 1); eq(c.status, 'confirmed', 'status with the deposit'); eq(c.paid_minor, 20000, 'paid_minor');
});
test(['r03', 'r18'], 'the deposit of a weekend and of a week', async (k) => { const g = await k.person(), r = await k.room(); eq((await k.book(g, r, { from: 11, nights: 3 })).deposit_minor, 12000, 'deposit_minor from a Friday'); eq((await k.book(g, r, { nights: 8 })).deposit_minor, 10000, 'deposit_minor of a long stay'); });
test(['r19'], 'no more than what is to pay', async (k) => { const b = await k.book(await k.person(), await k.room()); refused(await k.pay(b, b.total_minor + 1), 'one too much'); await k.paid(b, b.total_minor - 100); refused(await k.pay(b, 101), 'one too much at the end'); eq((await k.paid(b, 100)).paid_minor, b.total_minor, 'paid_minor'); });
test(['r20'], 'a payment sent twice', async (k) => { const b = await k.book(await k.person(), await k.room()), key = randomUUID(); k.good(await k.pay(b, 3000, at(HOUR), key), 201, 'a payment'); await k.pay(b, 3000, at(HOUR), key); eq((await k.see(b)).paid_minor, 3000, 'paid_minor'); await k.paid(b, 3000); eq((await k.see(b)).paid_minor, 6000, 'paid_minor after another'); });
test(['r20', 'r27'], 'an extra sent twice', async (k) => { const { b } = await k.inside(), key = randomUUID(), when = on(TUESDAY, '18:00'); k.good(await k.extra(b, 'towel', 1, when, key), 201, 'an extra'); await k.extra(b, 'towel', 1, when, key); eq((await k.see(b)).extras_minor, 1000, 'extras_minor'); });
test(['r21'], 'a booking sent twice', async (k) => {
  const g = await k.person(), r = await k.room(), key = randomUUID(), b = k.good(await k.tryBook(g, r, {}, key), 201, 'POST /bookings'), res = await k.tryBook(g, r, {}, key); ok([200, 201].includes(res.status), `the booking again: got ${res.status}`); same(res.json.id, b.id, 'the first booking'); eq(await k.free(r), 7, 'free'); eq((await k.list(k.admin)).filter((x) => sameId(x.guest_id, g.id)).length, 1, 'bookings');
});
test(['r22'], 'a booking keeps its price', async (k) => { const g = await k.person(), r = await k.room(), b = await k.book(g, r); k.good(await k.call('PUT', `/rooms/${r.id}`, k.admin, { price_minor: 20000 }), 200, 'PUT /rooms/{id}'); eq((await k.see(b)).stay_minor, 20000, 'stay_minor'); eq((await k.see(b)).total_minor, b.total_minor, 'total_minor'); eq((await k.book(g, r)).stay_minor, 40000, 'stay_minor of the next one'); });
test(['r23'], 'from two in the afternoon', async (k) => { const { b } = await k.whole(); refused(await k.try(k.admin, b, 'check-in', on(TUESDAY - 1, '15:00')), 'the day before'); refused(await k.try(k.admin, b, 'check-in', on(TUESDAY, '13:59')), 'at 13:59'); await k.step(k.admin, b, 'check-in', on(TUESDAY, '14:00')); });
test(['r24'], 'all is paid on arriving', async (k) => { const b = await k.book(await k.person(), await k.room()); await k.paid(b, b.total_minor - 1); refused(await k.try(k.admin, b, 'check-in', on(TUESDAY, '15:00')), 'checking in with one to pay'); await k.paid(b, 1, on(TUESDAY, '15:00')); await k.step(k.admin, b, 'check-in', on(TUESDAY, '15:00')); });
test(['r25'], 'a bed that is not clean', async (k) => {
  const r = await k.room({ beds: 2 }), x = await k.inside(r, { people: 2 }), y = await k.whole(r, { from: TUESDAY + 2 }), when = on(TUESDAY + 2, '15:00'); await k.step(k.admin, x.b, 'check-out', on(TUESDAY + 2, '10:00')); eq(await k.count(r, 'dirty'), 2, 'dirty beds');
  refused(await k.try(k.admin, y.b, 'check-in', when), 'checking in with all the beds dirty'); await k.clean(r); await k.step(k.admin, y.b, 'check-in', when);
});
test(['r26'], 'no step goes back in time', async (k) => { const { b } = await k.inside(); refused(await k.extra(b, 'towel', 1, on(TUESDAY, '14:30')), 'an extra before they came'); refused(await k.try(k.admin, b, 'check-out', on(TUESDAY, '14:59')), 'leaving before they came'); const c = await k.book(await k.person(), await k.room()); refused(await k.pay(c, 100, at(-HOUR)), 'a payment before the booking'); await k.paid(c, 100, at()); });
test(['r27'], 'what extras cost', async (k) => { const { b } = await k.inside(); let sum = 0; for (const [kind, count, cost] of [['towel', 1, 1000], ['breakfast', 2, 5000], ['laundry', 1, 4000]]) { const x = k.good(await k.extra(b, kind, count), 201, 'an extra'); eq(x.extras_minor, sum += cost, `extras_minor after ${kind}`); eq(x.total_minor, b.total_minor + sum, 'total_minor'); } });
test(['r27', 'r28'], 'nobody leaves owing', async (k) => { const { b } = await k.inside(), out = on(TUESDAY + 2, '10:00'); k.good(await k.extra(b, 'breakfast'), 201, 'an extra'); refused(await k.try(k.admin, b, 'check-out', out), 'leaving without paying the breakfast'); await k.status(b, 'in_house'); await k.paid(b, 2500, out); await k.step(k.admin, b, 'check-out', out); });
test(['r29'], 'who leaves early', async (k) => {
  const r = await k.room({ beds: 2 }), x = await k.inside(r, { people: 2, nights: 4 }), g = await k.person(), when = on(TUESDAY + 1, '10:00'); refused(await k.tryBook(g, r, { from: TUESDAY + 1, when }), 'a bed of somebody who is still in');
  const out = await k.step(k.admin, x.b, 'check-out', when); eq(out.refunded_minor, 0, 'refunded_minor'); eq(out.total_minor, x.b.total_minor, 'total_minor'); eq(await k.free(r, { from: TUESDAY + 1, when }), 2, 'free'); await k.book(g, r, { from: TUESDAY + 1, people: 2, when });
});
test(['r30'], 'cancelled in time', async (k) => { const { g, b } = await k.whole(); eq((await k.step(g, b, 'cancel', on(TUESDAY - 2, '23:00'))).refunded_minor, b.total_minor, 'refunded_minor'); eq((await k.see(b)).paid_minor, b.total_minor, 'paid_minor stays'); });
test(['r18', 'r31'], 'cancelled late', async (k) => { const { g, b } = await k.whole(await k.room(), { people: 2 }); eq((await k.step(g, b, 'cancel', on(TUESDAY - 1, '00:30'))).refunded_minor, b.total_minor - 20000, 'refunded_minor'); });
test(['r18', 'r32'], 'who does not come', async (k) => {
  const { b } = await k.whole(); refused(await k.try(k.admin, b, 'no-show', on(TUESDAY, '23:30')), 'on the same day'); const x = await k.step(k.admin, b, 'no-show', on(TUESDAY + 1, '00:30')); eq(x.status, 'no_show', 'status'); eq(x.refunded_minor, b.total_minor - 10000, 'refunded_minor'); eq(x.closed_at, on(TUESDAY + 1, '00:30'), 'closed_at');
  eq(await k.free({ id: b.room_id }, { from: TUESDAY + 1, nights: 1, when: on(TUESDAY + 1, '01:00') }), 8, 'free'); refused(await k.try(k.admin, b, 'check-in', on(TUESDAY + 1, '15:00')), 'coming afterwards');
});
test(['r06', 'r07', 'r33'], 'nights of two months', async (k) => {
  const a = await k.report('2031-04'), m = await k.report('2031-05'), when = '2031-04-20T10:00:00Z', from = (Date.parse('2031-04-28') - Date.parse('2031-03-03')) / DAY; eq(a.month, '2031-04', 'month');
  await k.inside(await k.room(), { people: 2, from, nights: 6, when }); await k.whole(await k.room(), { from, when }); await k.grown(a, { arrivals: 1, person_nights: 6, tax_minor: 1800 }); await k.grown(m, { person_nights: 6, tax_minor: 1200 });
});
test(['r34'], 'what guests see', async (k) => {
  const g = await k.person(), h = await k.person(), r = await k.room(), b = await k.book(g, r), c = await k.book(h, r);
  for (const [who, own, other] of [[g, b, c], [h, c, b]]) { const l = await k.list(who); ok(has(l, own) && !has(l, other), 'only their own'); refused(await k.call('GET', `/bookings/${other.id}`, who), 'the booking of another'); refused(await k.try(who, other, 'cancel', at(HOUR)), 'cancelling the booking of another'); }
  for (const who of [k.admin, await k.person('reception')]) { const l = await k.list(who); ok(has(l, b) && has(l, c), 'the reception sees all'); }
});
test(['r35'], 'what cleaners see', async (k) => { const r = await k.room(), { b } = await k.inside(r), seen = async (who) => (await k.beds(r, who)).find((x) => x.status === 'taken')?.booking_id; eq(await seen(await k.person('cleaner')), null, 'booking_id for a cleaner'); same(await seen(await k.person('reception')), b.id, 'booking_id for the reception'); });
test(['r36'], 'who arrives first, first', async (k) => {
  const g = await k.person(), r = await k.room(), ids = []; for (const from of [12, 6, 9]) ids.push(String((await k.book(g, r, { from })).id)); const want = [ids[1], ids[2], ids[0]].join(); for (const who of [g, k.admin]) eq((await k.list(who)).map((b) => String(b.id)).filter((id) => ids.includes(id)).join(), want, 'the order of the list');
});

// ---- several at once ----
test(['r02', 'r03', 'r04', 'r06', 'r07', 'r18'], 'a week in a private room', async (k) => { const b = await k.book(await k.person(), await k.room({ kind: 'private', beds: 2, price: 30000 }), { people: 2, from: 11, nights: 7 }); eq(b.stay_minor, 199800, 'stay_minor'); eq(b.tax_minor, 3000, 'tax_minor'); eq(b.deposit_minor, 36000, 'deposit_minor'); eq(b.total_minor, 202800, 'total_minor'); });
test(['r25'], 'only the clean beds are given', async (k) => {
  const r = await k.room({ beds: 3 }), x = await k.inside(r, { people: 2 }), y = await k.whole(r, { from: TUESDAY + 2 }); await k.step(k.admin, x.b, 'check-out', on(TUESDAY + 2, '10:00')); const got = (await k.step(k.admin, y.b, 'check-in', on(TUESDAY + 2, '15:00'))).beds;
  eq(got?.length, 1, 'beds'); ok(!x.b.beds.includes(got[0]), 'the bed is not one of the dirty ones'); await k.clean(r, k.admin, on(TUESDAY + 2, '16:00')); eq(await k.count(r, 'taken'), 1, 'beds that are taken after cleaning'); eq(await k.count(r, 'free'), 2, 'beds that are free after cleaning');
});
test(['r18', 'r31'], 'who paid only the deposit and cancels late', async (k) => { const g = await k.person(), b = await k.book(g, await k.room()); await k.paid(b, 10000); eq((await k.step(k.admin, b, 'cancel', on(TUESDAY, '10:00'))).refunded_minor, 0, 'refunded_minor'); });
