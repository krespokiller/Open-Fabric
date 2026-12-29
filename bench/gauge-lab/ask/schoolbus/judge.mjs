// The exam of the school bus of full.md: black-box HTTP tests of its business rules.
// `rules` holds the ids of the rules of rules.json that a service has to meet to pass the test; it is empty for the rest of the brief.
// Every moment, day and month is given in the calls and nothing is asked of the clock, so the result does not depend on the hour
// or the day of the run. The weeks of the calls are always the same: the 3rd of March of 2031 is a Monday.
import { randomInt, randomUUID } from 'node:crypto';
import { eq, ok, sameId, intField } from '../../../suites/lib.mjs';

const [MON, TUE, FRI, SAT, SUN, NEXT] = ['2031-03-03', '2031-03-04', '2031-03-07', '2031-03-08', '2031-03-09', '2031-03-10'];
const at = (date, time = '06:30') => `${date}T${time}:00Z`;
const same = (a, b, what) => ok(a !== undefined && a !== null && sameId(a, b), `${what}: expected ${b}, got ${JSON.stringify(a)}`);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const CHILD = ['id', 'family_id', 'name', 'birth_date', 'route_id', 'stop_id', 'service', 'starts_on', 'alone', 'receivers'];
const TRIP = ['id', 'route_id', 'driver_id', 'date', 'direction', 'status', 'started_at', 'closed_at', 'children'];
const RIDE = ['child_id', 'name', 'stop_id', 'status', 'boarded_at', 'left_at', 'receiver_id'];
const CHARGE = ['id', 'family_id', 'month', 'amount_minor', 'late_minor', 'paid_minor', 'children'];
const fields = (o, names, what) => { for (const f of names) ok(o?.[f] !== undefined, `${what}: field "${f}" is missing`); };

function kit(ctx) {
  let n = 0;
  const k = { admin: { key: ctx.adminKey } };
  const name = (what) => `${ctx.prefix} ${what} ${++n}`;
  k.name = name;
  k.call = (method, path, who, body, headers) => ctx.req(method, path, { key: who?.key, body, headers });
  k.once = (path, who, body, idem = randomUUID()) => k.call('POST', path, who, body, { 'Idempotency-Key': idem });
  k.good = (res, status, what) => { ctx.expectStatus(res, status, what); ok(res.json && typeof res.json === 'object', `${what}: a JSON object expected`); return res.json; };
  k.get = async (path, who = k.admin) => k.good(await k.call('GET', path, who), 200, `GET ${path}`);
  k.person = async (role) => {
    const p = k.good(await k.call('POST', '/people', k.admin, { name: name(role), role }), 201, 'POST /people');
    ok(typeof p.api_key === 'string' && p.api_key, 'POST /people: "api_key"');
    return { id: p.id, key: p.api_key, body: p };
  };
  k.family = () => k.person('family');
  k.tryRoute = (driver, { km = [3], seats = 10 } = {}) => k.call('POST', '/routes', k.admin, { name: name('route'), driver_id: driver.id, seats, stops: km.map((d) => ({ name: name('stop'), distance_km: d })) });
  // A route with its driver. The stops are given by how far they are; one, near the school, unless the test needs others.
  k.route = async (opts, driver) => {
    driver ??= await k.person('driver');
    const r = k.good(await k.tryRoute(driver, opts), 201, 'POST /routes');
    ok(Array.isArray(r.stops) && r.stops.length > 0, 'a route has its stops');
    return { ...r, driver };
  };
  // A child of eight who uses the bus both ways since January.
  k.childBody = (family, stop, more = {}) => ({ family_id: family.id, name: name('child'), birth_date: '2022-06-15', stop_id: stop.id, service: 'both', starts_on: '2031-01-07', ...more });
  k.tryChild = (family, stop, more, idem) => k.once('/children', k.admin, k.childBody(family, stop, more), idem);
  k.child = async (family, stop, more) => k.good(await k.tryChild(family, stop, more), 201, 'POST /children');
  k.kids = async (f) => (await k.get('/children', f)).children.filter((c) => sameId(c.family_id, f.id));
  k.kid = (c, who) => k.get(`/children/${c.id}`, who);
  // A route, a family and its child.
  k.set = async (opts, more) => { const r = await k.route(opts), f = await k.family(); return { r, f, d: r.driver, c: await k.child(f, r.stops[0], more) }; };
  k.addReceiver = (f, c, who = name('receiver')) => k.call('POST', `/children/${c.id}/receivers`, f, { name: who, document: name('ID') });
  k.check = async (c, r) => k.good(await k.call('POST', `/children/${c.id}/receivers/${r.id}/check`, k.admin), 200, 'checking a receiver');
  k.receiver = async (f, c, checked = true) => {
    const who = name('receiver'), v = k.good(await k.addReceiver(f, c, who), 201, 'POST receivers'), r = v.receivers.find((x) => x.name === who);
    ok(r, 'the receiver is on the list'); if (checked) await k.check(c, r);
    return r;
  };
  k.alone = async (f, c, alone = true) => k.good(await k.call('POST', `/children/${c.id}/alone`, f, { alone }), 200, 'alone');
  k.absent = (f, c, date, when = at('2031-01-02')) => k.call('POST', `/children/${c.id}/absences`, f, { date, at: when });
  k.away = async (f, c, date) => k.good(await k.absent(f, c, date), 201, 'an absence');
  k.tryTrip = (d, r, direction = 'morning', when = at(MON, direction === 'morning' ? '06:30' : '13:30'), idem) => k.once('/trips', d, { route_id: r.id, direction, at: when }, idem);
  k.trip = async (d, r, direction, when) => { const t = k.good(await k.tryTrip(d, r, direction, when), 201, 'POST /trips'); ok(Array.isArray(t.children), 'a trip has its list'); return t; };
  k.try = (d, t, what, child, when = t.started_at, more = {}) => k.call('POST', `/trips/${t.id}/${what}`, d, { ...(child ? { child_id: child.id } : {}), ...more, at: when });
  k.step = async (d, t, what, child, when, more) => k.good(await k.try(d, t, what, child, when, more), 200, `${what} on a trip`);
  k.hand = (d, t, child, receiver, when) => k.try(d, t, 'deliver', child, when, { receiver_id: receiver?.id ?? null });
  k.see = (t, who) => k.get(`/trips/${t.id}`, who);
  k.on = (t, c) => t.children.find((x) => sameId(x.child_id, c.id));
  k.state = async (t, c) => k.on(await k.see(t), c)?.status;
  // Everybody on a trip gets on and off at the school, and it is closed: only for the mornings.
  k.whole = async (d, t) => { for (const x of t.children) { await k.step(d, t, 'board', { id: x.child_id }); await k.step(d, t, 'deliver', { id: x.child_id }, undefined, { receiver_id: null }); } return k.step(d, t, 'close'); };
  // A trip of the afternoon with the child already on board.
  k.home = async ({ d, r, c }, date = MON) => { const t = await k.trip(d, r, 'afternoon', at(date, '13:30')); await k.step(d, t, 'board', c); return t; };
  k.tryCharge = (f, month = '2031-03', when = '2031-06-02T09:00:00Z') => k.call('POST', `/people/${f.id}/charges`, k.admin, { month, at: when });
  k.charge = async (f, month, when) => k.good(await k.tryCharge(f, month, when), 201, 'POST charges');
  // What a month costs at a stop to a family with one child who uses it both ways: what the other tests compare with.
  k.plain = async (stop) => { const f = await k.family(); await k.child(f, stop); return (await k.charge(f)).amount_minor; };
  k.charges = async (who) => { const l = (await k.get('/charges', who)).charges; ok(Array.isArray(l), '"charges" has to be a list'); return l; };
  k.again = async (c) => (await k.charges(k.admin)).find((x) => sameId(x.id, c.id));
  k.pay = (c, amount_minor, idem) => k.once(`/charges/${c.id}/payments`, k.admin, { amount_minor }, idem);
  k.paid = async (c, amount) => k.good(await k.pay(c, amount), 201, 'a payment');
  k.late = (c, when) => k.call('POST', `/charges/${c.id}/late`, k.admin, { at: when });
  k.owed = async (f) => intField(await k.get(`/people/${f.id}`), 'owed_minor', 'person');
  k.report = async (month) => { const r = await k.get(`/reports/monthly?month=${month}`); return Object.fromEntries(['trips', 'returned', 'charged_minor', 'paid_minor'].map((f) => [f, intField(r, f, 'report')])); };
  // Other families can have charges and trips in the same month, so only what it grew counts.
  k.grown = async (month, before, expected) => { const now = await k.report(month); for (const f of Object.keys(before)) eq(now[f] - before[f], expected[f] ?? 0, `growth of ${f}`); };
  return k;
}
const has = (list, x) => list.some((y) => sameId(y.id, x.id));
// The first `n` days from Monday to Friday of March, from a day on.
const schoolDays = (n, from = 3) => { const all = []; for (let d = from; all.length < n; d++) { const date = `2031-03-${String(d).padStart(2, '0')}`; if (![0, 6].includes(new Date(date).getUTCDay())) all.push(date); } return all; };

const list = [
  // ---- The rest of the brief
  ['the service answers and asks for a key', [], async (k) => {
    eq((await k.call('GET', '/health')).status, 200, 'GET /health');
    refused(await k.call('GET', '/children'), 'a list without a key'); refused(await k.call('GET', '/children', { key: `nobody-${randomUUID()}` }), 'a list with a key that nobody has');
  }],
  ['people are created and read', [], async (k) => {
    for (const role of ['family', 'driver']) {
      const p = await k.person(role), seen = await k.get(`/people/${p.id}`, p);
      same(seen.id, p.id, 'id'); eq(seen.role, role, 'role'); eq(seen.name, p.body.name, 'name'); eq(seen.owed_minor, role === 'family' ? 0 : null, 'owed_minor'); eq(seen.api_key, undefined, 'the key is not shown again');
    }
    refused(await k.call('POST', '/people', k.admin, { name: 'Somebody', role: 'teacher' }), 'a role that does not exist');
    const a = await k.family(), b = await k.family(); refused(await k.call('GET', `/people/${a.id}`, b), 'somebody else reads a person');
  }],
  ['a route with its stops', [], async (k) => {
    const r = await k.route({ km: [9, 4], seats: 7 }), f = await k.family();
    same(r.driver_id, r.driver.id, 'driver_id'); eq(r.seats, 7, 'seats'); eq(r.stops.map((s) => s.distance_km).join(), '9,4', 'stops'); ok(r.stops.every((s) => s.id !== undefined && s.name), 'each stop has id and name');
    const seen = (await k.get('/routes', f)).routes.find((x) => sameId(x.id, r.id)); eq(seen?.name, r.name, 'name in the list'); same(seen.stops[1].id, r.stops[1].id, 'the second stop');
  }],
  ['a child as it is returned', [], async (k) => {
    const { r, f, c } = await k.set();
    fields(c, CHILD, 'POST /children'); same(c.family_id, f.id, 'family_id'); same(c.route_id, r.id, 'route_id'); same(c.stop_id, r.stops[0].id, 'stop_id'); eq(c.birth_date, '2022-06-15', 'birth_date'); eq(c.starts_on, '2031-01-07', 'starts_on');
    eq(c.service, 'both', 'service'); eq(c.alone, false, 'alone'); eq(c.receivers.length, 0, 'receivers'); eq((await k.kid(c, f)).name, c.name, 'name as the family reads it');
  }],
  ['who can take a child is added and taken off', [], async (k) => {
    const { f, c } = await k.set(), a = await k.receiver(f, c, false), b = await k.receiver(f, c, false);
    eq(a.checked, false, 'checked'); ok(a.document && a.id !== undefined, 'document and id');
    eq((await k.check(c, a)).receivers.find((x) => sameId(x.id, a.id)).checked, true, 'checked');
    const v = k.good(await k.call('DELETE', `/children/${c.id}/receivers/${a.id}`, f), 200, 'taking a receiver off'); eq(v.receivers.map((x) => String(x.id)).join(), String(b.id), 'receivers'); eq(v.receivers[0].checked, false, 'the other one is as it was');
    eq((await k.alone(f, c)).alone, true, 'alone'); eq((await k.alone(f, c, false)).alone, false, 'alone');
  }],
  ['a morning', [], async (k) => {
    const { r, d, f, c } = await k.set(), t = await k.trip(d, r);
    fields(t, TRIP, 'POST /trips'); same(t.route_id, r.id, 'route_id'); same(t.driver_id, d.id, 'driver_id'); eq(t.date, MON, 'date'); eq(t.direction, 'morning', 'direction'); eq(t.status, 'open', 'status'); eq(t.started_at, at(MON), 'started_at'); eq(t.closed_at, null, 'closed_at');
    eq(t.children.length, 1, 'children'); fields(t.children[0], RIDE, 'a child of the trip'); eq(t.children[0].status, 'waiting', 'status of the child'); eq(t.children[0].name, c.name, 'name of the child');
    const on = k.on(await k.step(d, t, 'board', c, at(MON, '06:41')), c); eq(on.status, 'on_board', 'status of the child'); eq(on.boarded_at, at(MON, '06:41'), 'boarded_at'); eq(on.left_at, null, 'left_at');
    const off = k.on(k.good(await k.hand(d, t, c, null, at(MON, '07:20')), 200, 'deliver at the school'), c); eq(off.status, 'delivered', 'status of the child'); eq(off.left_at, at(MON, '07:20'), 'left_at'); eq(off.receiver_id, null, 'receiver_id');
    const end = await k.step(d, t, 'close', null, at(MON, '07:25')); eq(end.status, 'closed', 'status'); eq(end.closed_at, at(MON, '07:25'), 'closed_at');
    const { rides } = await k.get(`/children/${c.id}/rides?date=${MON}`, f); eq(rides?.length, 1, 'rides of the child'); same(rides[0].trip_id, t.id, 'trip_id'); eq(rides[0].direction, 'morning', 'direction'); eq(rides[0].status, 'delivered', 'status'); eq(rides[0].left_at, at(MON, '07:20'), 'left_at');
  }],
  ['an afternoon', [], async (k) => {
    const x = await k.set(), who = await k.receiver(x.f, x.c), t = await k.home(x);
    const v = k.on(k.good(await k.hand(x.d, t, x.c, who, at(MON, '13:55')), 200, 'deliver'), x.c); eq(v.status, 'delivered', 'status of the child'); same(v.receiver_id, who.id, 'receiver_id'); eq(v.left_at, at(MON, '13:55'), 'left_at');
    same((await k.get(`/children/${x.c.id}/rides?date=${MON}`, x.f)).rides[0]?.receiver_id, who.id, 'who took the child, for the family');
  }],
  ['nobody is waiting for the child', [], async (k) => {
    const x = await k.set(), t = await k.home(x), v = k.on(await k.step(x.d, t, 'return', x.c, at(MON, '14:10')), x.c);
    eq(v.status, 'returned', 'status of the child'); eq(v.left_at, at(MON, '14:10'), 'left_at'); eq(v.receiver_id, null, 'receiver_id'); eq((await k.step(x.d, t, 'close', null, at(MON, '14:20'))).status, 'closed', 'status');
  }],
  ['what cannot happen on a trip', [], async (k) => {
    const { r, d, f, c } = await k.set(), other = await k.set(), b = await k.child(f, r.stops[0]), t = await k.trip(d, r);
    refused(await k.hand(d, t, c, null), 'a child gets off without having got on'); refused(await k.try(d, t, 'board', other.c), 'a child of another route gets on');
    await k.step(d, t, 'board', c); refused(await k.try(d, t, 'missed', c), 'a child on board who did not turn up'); refused(await k.try(d, t, 'return', c), 'taken back to the school in the morning');
    eq(k.on(await k.step(d, t, 'missed', b), b).status, 'missed', 'status'); refused(await k.try(d, t, 'board', b), 'a child who did not turn up gets on'); eq(await k.state(t, c), 'on_board', 'status of the first child');
    k.good(await k.hand(d, t, c, null), 200, 'deliver'); await k.step(d, t, 'close'); refused(await k.try(d, t, 'board', b), 'getting on a closed trip');
  }],
  ['a charge as it is returned, and its payments', [], async (k) => {
    const { f, c } = await k.set(), v = await k.charge(f);
    fields(v, CHARGE, 'POST charges'); same(v.family_id, f.id, 'family_id'); eq(v.month, '2031-03', 'month'); eq(v.late_minor, 0, 'late_minor'); eq(v.paid_minor, 0, 'paid_minor'); eq(v.children.length, 1, 'children'); same(v.children[0].child_id, c.id, 'child_id'); eq(v.children[0].amount_minor, v.amount_minor, 'amount of the child');
    ok(v.amount_minor > 1000, 'amount_minor'); eq(await k.owed(f), v.amount_minor, 'owed_minor'); eq((await k.paid(v, 1000)).paid_minor, 1000, 'paid_minor'); eq(await k.owed(f), v.amount_minor - 1000, 'owed_minor');
    eq((await k.charges(f)).length, 1, 'charges of the family'); ok(has(await k.charges(k.admin), v), 'the office finds the charge');
  }],
  ['the trips of a day', [], async (k) => {
    const { r, d } = await k.set(), day = '2031-03-05', t = await k.trip(d, r, 'morning', at(day)); await k.whole(d, t); const u = await k.trip(d, r, 'morning', at('2031-03-06'));
    for (const who of [d, k.admin]) { const { trips } = await k.get(`/trips?date=${day}`, who); ok(Array.isArray(trips), '"trips" has to be a list'); ok(has(trips, t) && !has(trips, u), 'only the trips of that day'); }
  }],
  ['who does what', [], async (k) => {
    const { r, d, f, c } = await k.set(), w = await k.receiver(f, c, false);
    refused(await k.once('/children', f, k.childBody(f, r.stops[0])), 'a family registers a child'); refused(await k.tryTrip(f, r), 'a family starts a trip'); refused(await k.call('POST', `/children/${c.id}/receivers/${w.id}/check`, f), 'a family checks a document');
    refused(await k.call('POST', `/children/${c.id}/alone`, d, { alone: true }), 'a driver lets a child go alone'); refused(await k.addReceiver(d, c), 'a driver adds a receiver'); refused(await k.call('POST', `/people/${f.id}/charges`, f, { month: '2031-03', at: '2031-04-02T09:00:00Z' }), 'a family charges itself');
    refused(await k.call('GET', '/reports/monthly?month=2031-03', d), 'a driver reads the report'); refused(await k.call('GET', '/charges', d), 'a driver reads the charges'); refused(await k.call('POST', '/closed-days', f, { date: '2061-05-10' }), 'a family closes a day'); refused(await k.call('POST', `/routes/${r.id}/driver`, d, { driver_id: d.id }), 'a driver gives a route');
    const v = await k.kid(c); eq(v.alone, false, 'alone'); eq(v.receivers.length, 1, 'receivers'); eq(v.receivers[0].checked, false, 'checked');
  }],
  ['the month', [], async (k) => {
    const x = await k.set(), before = await k.report('2031-05'); eq((await k.get('/reports/monthly?month=2031-05')).month, '2031-05', 'month');
    const t = await k.home(x, '2031-05-12'); await k.step(x.d, t, 'return', x.c); await k.step(x.d, t, 'close'); const c = await k.charge(x.f, '2031-05'); await k.paid(c, 700);
    await k.grown('2031-05', before, { trips: 1, returned: 1, charged_minor: c.amount_minor, paid_minor: 700 });
  }],
  ['what does not exist', [], async (k) => {
    const { r, d, f, c } = await k.set();
    refused(await k.call('GET', '/children/999999999', k.admin), 'a child that does not exist'); refused(await k.call('GET', '/trips/999999999', k.admin), 'a trip that does not exist'); refused(await k.tryChild({ id: 999999999 }, r.stops[0]), 'a family that does not exist');
    refused(await k.tryChild(f, { id: 999999999 }), 'a stop that does not exist'); refused(await k.tryRoute({ id: f.id }), 'a family as a driver'); refused(await k.tryChild(d, r.stops[0]), 'a driver as a family'); refused(await k.tryTrip(d, { id: 999999999 }), 'a route that does not exist'); eq((await k.kid(c)).name, c.name, 'name');
  }],

  // ---- One rule each
  ['the price by how far the stop is', ['r01'], async (k) => {
    const r = await k.route({ km: [0, 5, 6, 10, 11, 25] }), want = [30000, 30000, 40000, 40000, 55000, 55000];
    for (const [i, stop] of r.stops.entries()) { const f = await k.family(); await k.child(f, stop); eq((await k.charge(f)).amount_minor, want[i], `a month at ${stop.distance_km} kilometres`); }
  }],
  ['how far a stop can be', ['r02'], async (k) => {
    const d = await k.person('driver');
    refused(await k.tryRoute(d, { km: [3, 26] }), 'a stop at 26 kilometres'); k.good(await k.tryRoute(d, { km: [3, 25] }), 201, 'a stop at 25 kilometres');
  }],
  ['one way only', ['r03'], async (k) => {
    for (const service of ['morning', 'afternoon']) { const { r, f } = await k.set({}, { service }), v = await k.charge(f); eq(v.amount_minor, (await k.plain(r.stops[0]) * 60) / 100, `a month of ${service}`); }
  }],
  ['brothers and sisters', ['r04'], async (k) => {
    const r = await k.route({ km: [3, 8] }), f = await k.family(); await k.child(f, r.stops[0]); await k.child(f, r.stops[1]); await k.child(f, r.stops[0]);
    const v = await k.charge(f), near = (await k.plain(r.stops[0]) * 80) / 100, far = await k.plain(r.stops[1]);
    eq(v.amount_minor, far + 2 * near, 'amount_minor'); eq(v.children.map((x) => x.amount_minor).sort((a, b) => a - b).join(), [near, near, far].join(), 'what each child costs');
  }],
  ['the dearest is the one who pays most', ['r03', 'r04'], async (k) => {
    const r = await k.route({ km: [3, 8] }), f = await k.family(); await k.child(f, r.stops[0]); await k.child(f, r.stops[1], { service: 'morning' });
    eq((await k.charge(f)).amount_minor, await k.plain(r.stops[0]) + (await k.plain(r.stops[1]) * 48) / 100, 'amount_minor');
  }],
  ['starting in the middle of the month', ['r05'], async (k) => {
    for (const [starts_on, part] of [['2031-03-15', 1], ['2031-03-16', 0.5], ['2031-03-31', 0.5]]) {
      const { r, f } = await k.set({}, { starts_on }), whole = await k.plain(r.stops[0]); eq((await k.charge(f)).amount_minor, whole * part, `March, starting on ${starts_on}`); eq((await k.charge(f, '2031-04')).amount_minor, whole, 'April');
    }
  }],
  ['a child who has not started is not charged', [], async (k) => {
    const { r, f } = await k.set(); await k.child(f, r.stops[0], { starts_on: '2031-04-01' });
    const v = await k.charge(f); eq(v.children.length, 1, 'children of March'); eq((await k.charge(f, '2031-04')).children.length, 2, 'children of April');
  }],
  ['away for many days', ['r06'], async (k) => {
    const { r, f, c } = await k.set(), other = await k.family(), b = await k.child(other, r.stops[0]);
    for (const date of schoolDays(8)) await k.away(f, c, date); for (const date of schoolDays(7)) await k.away(other, b, date);
    const whole = await k.plain(r.stops[0]); eq((await k.charge(f)).amount_minor, whole / 2, 'a month with 8 days away'); eq((await k.charge(other)).amount_minor, whole, 'a month with 7 days away'); eq((await k.charge(f, '2031-04')).amount_minor, whole, 'the next month');
  }],
  ['half and not less', ['r05', 'r06'], async (k) => {
    const { r, f, c } = await k.set({}, { starts_on: '2031-03-17' }); for (const date of schoolDays(8, 18)) await k.away(f, c, date);
    eq((await k.charge(f)).amount_minor, await k.plain(r.stops[0]) / 2, 'amount_minor');
  }],
  ['taken back to the school', ['r07'], async (k) => {
    const x = await k.set(), other = await k.set();
    for (const date of [MON, TUE]) { const t = await k.home(x, date); await k.step(x.d, t, 'return', x.c); await k.step(x.d, t, 'close'); }
    const v = await k.charge(x.f), plain = await k.charge(other.f); eq(v.amount_minor - plain.amount_minor, 5000, 'two times'); eq(v.children[0].amount_minor, plain.amount_minor, 'what the child costs'); eq((await k.charge(x.f, '2031-04')).amount_minor, plain.amount_minor, 'the next month');
  }],
  ['a month is charged when it is over', ['r08'], async (k) => {
    const { f } = await k.set();
    refused(await k.tryCharge(f, '2031-03', '2031-03-31T23:59:59Z'), 'March on its last day'); refused(await k.tryCharge(f, '2031-12', '2031-12-15T10:00:00Z'), 'December in the middle of it');
    await k.charge(f, '2031-03', '2031-04-01T00:00:00Z'); await k.charge(f, '2031-12', '2032-01-01T00:00:00Z');
  }],
  ['August', ['r09'], async (k) => {
    const { f } = await k.set(); refused(await k.tryCharge(f, '2031-08', '2031-09-02T09:00:00Z'), 'August'); eq(await k.owed(f), 0, 'owed_minor'); await k.charge(f, '2031-07', '2031-09-02T09:00:00Z');
  }],
  ['one charge a month', ['r10'], async (k) => {
    const { f } = await k.set(), v = await k.charge(f), res = await k.tryCharge(f);
    if (![200, 201].includes(res.status)) refused(res, 'March again'); eq((await k.charges(f)).length, 1, 'charges'); eq(await k.owed(f), v.amount_minor, 'owed_minor');
  }],
  ['paying late', ['r11'], async (k) => {
    const { f } = await k.set(), v = await k.charge(f, '2031-03', '2031-04-01T09:00:00Z'), part = v.amount_minor - 20000;
    await k.paid(v, part); refused(await k.late(v, '2031-04-10T23:59:59Z'), 'on the 10th'); eq((await k.again(v)).late_minor, 0, 'late_minor');
    const w = k.good(await k.late(v, '2031-04-11T00:00:00Z'), 200, 'on the 11th'); eq(w.late_minor, 1000, 'late_minor'); eq(w.amount_minor, v.amount_minor, 'amount_minor'); eq(await k.owed(f), 21000, 'owed_minor');
  }],
  ['late only once', ['r12'], async (k) => {
    const { f } = await k.set(), v = await k.charge(f), first = k.good(await k.late(v, '2031-05-12T09:00:00Z'), 200, 'late'); ok(first.late_minor > 0, 'late_minor');
    for (const when of ['2031-05-12T09:00:00Z', '2031-06-12T09:00:00Z']) { const res = await k.late(v, when); if (res.status !== 200) refused(res, 'late again'); }
    eq((await k.again(v)).late_minor, first.late_minor, 'late_minor');
  }],
  ['no payment beyond the month', ['r13'], async (k) => {
    const { f } = await k.set(), v = await k.charge(f), all = v.amount_minor; await k.charge(f, '2031-04');
    refused(await k.pay(v, all + 1), 'more than the month'); await k.paid(v, all - 500); refused(await k.pay(v, 501), 'more than the rest'); eq((await k.paid(v, 500)).paid_minor, all, 'paid_minor'); refused(await k.pay(v, 1), 'when it is all paid');
  }],
  ['the same call twice', ['r14'], async (k) => {
    const { r, d, f } = await k.set(), [a, b, p] = [randomUUID(), randomUUID(), randomUUID()], body = k.childBody(f, r.stops[0]), again = (res, what) => { ok([200, 201].includes(res.status), `${what} again: got ${res.status}`); return res.json; };
    const c = k.good(await k.once('/children', k.admin, body, a), 201, 'POST /children'); same(again(await k.once('/children', k.admin, body, a), 'the child').id, c.id, 'the first child'); eq((await k.kids(f)).length, 2, 'children of the family');
    const t = k.good(await k.tryTrip(d, r, 'morning', at(MON), b), 201, 'POST /trips'); same(again(await k.tryTrip(d, r, 'morning', at(MON), b), 'the trip').id, t.id, 'the first trip');
    const v = await k.charge(f); k.good(await k.pay(v, 900, p), 201, 'a payment'); await k.pay(v, 900, p); eq((await k.again(v)).paid_minor, 900, 'paid_minor'); await k.paid(v, 900); eq((await k.again(v)).paid_minor, 1800, 'paid_minor after another');
  }],
  ['the seats of a route', ['r15'], async (k) => {
    const r = await k.route({ seats: 2 }), f = await k.family(), stop = r.stops[0]; await k.child(f, stop); await k.child(f, stop, { service: 'morning' });
    refused(await k.tryChild(f, stop), 'a third child in the morning'); refused(await k.tryChild(f, stop, { service: 'morning' }), 'a third child in the morning only');
    await k.child(f, stop, { service: 'afternoon' }); refused(await k.tryChild(f, stop, { service: 'afternoon' }), 'a third child in the afternoon'); eq((await k.kids(f)).length, 3, 'children');
  }],
  ['from Monday to Friday', ['r16'], async (k) => {
    const { r, d } = await k.set(); await k.whole(d, await k.trip(d, r, 'morning', at(FRI)));
    refused(await k.tryTrip(d, r, 'morning', at(SAT)), 'on a Saturday'); refused(await k.tryTrip(d, r, 'afternoon', at(SUN, '13:30')), 'on a Sunday'); await k.trip(d, r, 'morning', at(NEXT));
  }],
  ['a day without school', ['r17'], async (k) => {
    // A Wednesday that no other test uses, some decades ahead.
    const date = new Date(Date.UTC(2040, 0, 4) + 7 * 86400000 * randomInt(2000)).toISOString().slice(0, 10), next = new Date(Date.parse(date) + 86400000).toISOString().slice(0, 10), { r, d } = await k.set();
    // Another run on the same database can have marked it already.
    const res = await k.call('POST', '/closed-days', k.admin, { date }); ok([200, 201].includes(res.status), `POST /closed-days: got ${res.status}`); eq(res.json?.date, date, 'date');
    for (const w of ['morning', 'afternoon']) refused(await k.tryTrip(d, r, w, at(date, '13:30')), `a trip of the ${w}`); await k.trip(d, r, 'morning', at(next));
  }],
  ['not before six', ['r18'], async (k) => {
    const { r, d } = await k.set(); refused(await k.tryTrip(d, r, 'morning', at(MON, '05:59')), 'at 05:59'); await k.trip(d, r, 'morning', at(MON, '06:00'));
  }],
  ['one trip each way', ['r19'], async (k) => {
    const { r, d } = await k.set(); await k.whole(d, await k.trip(d, r)); refused(await k.tryTrip(d, r, 'morning', at(MON, '08:00')), 'a second morning');
    const t = await k.trip(d, r, 'afternoon'); for (const x of t.children) await k.step(d, t, 'missed', { id: x.child_id }); await k.step(d, t, 'close');
    refused(await k.tryTrip(d, r, 'afternoon', at(MON, '15:00')), 'a second afternoon'); await k.trip(d, r, 'morning', at(TUE));
  }],
  ['whose trip it is', ['r20'], async (k) => {
    const { r, d, c } = await k.set(), other = await k.person('driver'); refused(await k.tryTrip(other, r), 'another driver starts it');
    const t = await k.trip(d, r); refused(await k.try(other, t, 'board', c), 'another driver records a child'); k.good(await k.call('POST', `/routes/${r.id}/driver`, k.admin, { driver_id: other.id }), 200, 'another driver for the route');
    refused(await k.try(other, t, 'board', c), 'the new driver records a child on the trip of the other'); await k.whole(d, t);
    refused(await k.tryTrip(d, r, 'afternoon'), 'the old driver starts a trip'); await k.trip(other, r, 'afternoon');
  }],
  ['one open trip for a driver', ['r21'], async (k) => {
    const { r, d } = await k.set(), second = await k.route({}, d), t = await k.trip(d, r);
    refused(await k.tryTrip(d, second), 'a second trip while one is open'); await k.whole(d, t); await k.trip(d, second);
  }],
  ['no step goes back in time', ['r22'], async (k) => {
    const { r, d, f, c } = await k.set(), b = await k.child(f, r.stops[0]), t = await k.trip(d, r);
    refused(await k.try(d, t, 'board', c, at(MON, '06:29')), 'getting on before the trip started'); await k.step(d, t, 'board', c, at(MON, '06:50')); refused(await k.try(d, t, 'board', b, at(MON, '06:49')), 'a child before the one before'); await k.step(d, t, 'board', b, at(MON, '06:50'));
    for (const x of [b, c]) k.good(await k.hand(d, t, x, null, at(MON, '07:20')), 200, 'deliver'); refused(await k.try(d, t, 'close', null, at(MON, '07:19')), 'closing before the last step');
  }],
  ['not on the list before starting', ['r23'], async (k) => {
    const { r, d, c } = await k.set({}, { starts_on: TUE }), t = await k.trip(d, r); eq(k.on(t, c), undefined, 'the child on the day before'); await k.step(d, t, 'close'); ok(k.on(await k.trip(d, r, 'morning', at(TUE)), c), 'the child is on the list on the first day');
  }],
  ['the list of each way', [], async (k) => {
    const { r, d, f, c } = await k.set(), m = await k.child(f, r.stops[0], { service: 'morning' }), e = await k.child(f, r.stops[0], { service: 'afternoon' }), t = await k.trip(d, r);
    ok(k.on(t, c) && k.on(t, m) && !k.on(t, e), 'the list of the morning'); await k.whole(d, t); const u = await k.trip(d, r, 'afternoon'); ok(k.on(u, c) && !k.on(u, m) && k.on(u, e), 'the list of the afternoon');
  }],
  ['until when an absence is advised', ['r24'], async (k) => {
    const { f, c } = await k.set(); refused(await k.absent(f, c, MON, at(MON, '06:00')), 'at six of that day'); refused(await k.absent(k.admin, c, MON, at(TUE, '05:00')), 'the day after'); const v = k.good(await k.absent(f, c, MON, at(MON, '05:59')), 201, 'at 05:59'); eq(v.date, MON, 'date'); same(v.child_id, c.id, 'child_id');
  }],
  ['a child who is not coming', ['r25'], async (k) => {
    const { r, d, f, c } = await k.set(), b = await k.child(f, r.stops[0]); await k.away(f, c, MON);
    const t = await k.trip(d, r); ok(!k.on(t, c) && k.on(t, b), 'the list of the morning'); await k.whole(d, t); const u = await k.trip(d, r, 'afternoon'); ok(!k.on(u, c) && k.on(u, b), 'the list of the afternoon');
    await k.step(d, u, 'missed', b); await k.step(d, u, 'close'); ok(k.on(await k.trip(d, r, 'morning', at(TUE)), c), 'the child is on the list the next day');
  }],
  ['missed in the morning, there in the afternoon', ['r26'], async (k) => {
    const { r, d, c } = await k.set(), t = await k.trip(d, r); await k.step(d, t, 'missed', c); await k.step(d, t, 'close'); const x = k.on(await k.trip(d, r, 'afternoon'), c); ok(x, 'the child is on the list of the afternoon'); eq(x.status, 'waiting', 'status');
  }],
  ['two months unpaid', ['r27'], async (k) => {
    const { r, d, f, c } = await k.set(), b = await k.child(await k.family(), r.stops[0]), jan = await k.charge(f, '2031-01'), days = ['2031-06-09', '2031-06-10', '2031-06-11'];
    let t = await k.trip(d, r, 'morning', at(days[0])); ok(k.on(t, c), 'one month unpaid'); await k.whole(d, t);
    await k.charge(f, '2031-02'); await k.paid(jan, jan.amount_minor - 1); t = await k.trip(d, r, 'morning', at(days[1])); ok(!k.on(t, c) && k.on(t, b), 'two months with something unpaid'); await k.whole(d, t);
    await k.paid(jan, 1); ok(k.on(await k.trip(d, r, 'morning', at(days[2])), c), 'one month is paid');
  }],
  ['the order of the list', ['r28'], async (k) => {
    const r = await k.route({ km: [9, 6, 2] }), f = await k.family(), got = {}; for (const i of [1, 2, 0]) got[i] = await k.child(f, r.stops[i]);
    const ids = (t) => t.children.map((x) => String(x.child_id)).join(), want = (...order) => order.map((i) => String(got[i].id)).join(), t = await k.trip(r.driver, r); eq(ids(t), want(0, 1, 2), 'the list of the morning'); await k.whole(r.driver, t); eq(ids(await k.trip(r.driver, r, 'afternoon')), want(2, 1, 0), 'the list of the afternoon');
  }],
  ['only somebody on their list', ['r29'], async (k) => {
    const x = await k.set(), b = await k.child(x.f, x.r.stops[0]), other = await k.receiver(x.f, b), own = await k.receiver(x.f, x.c), t = await k.home(x);
    refused(await k.hand(x.d, t, x.c, other), 'somebody of another child'); eq(await k.state(t, x.c), 'on_board', 'status of the child'); k.good(await k.hand(x.d, t, x.c, own), 200, 'somebody on the list');
  }],
  ['only somebody who was checked', ['r30'], async (k) => {
    const x = await k.set(), who = await k.receiver(x.f, x.c, false), t = await k.home(x);
    refused(await k.hand(x.d, t, x.c, who), 'somebody not checked'); eq(await k.state(t, x.c), 'on_board', 'status of the child'); await k.check(x.c, who); k.good(await k.hand(x.d, t, x.c, who), 200, 'once checked');
  }],
  ['alone only if the family says so', ['r31'], async (k) => {
    const x = await k.set({}, { birth_date: '2017-05-20' }), t = await k.home(x); refused(await k.hand(x.d, t, x.c, null), 'alone without permission'); eq(await k.state(t, x.c), 'on_board', 'status of the child');
    await k.alone(x.f, x.c); const v = k.on(k.good(await k.hand(x.d, t, x.c, null), 200, 'alone with permission'), x.c); eq(v.status, 'delivered', 'status of the child'); eq(v.receiver_id, null, 'receiver_id');
  }],
  ['how old to go alone', ['r32'], async (k) => {
    const x = await k.set({}, { birth_date: '2019-03-04' }), t = await k.home(x, MON); await k.call('POST', `/children/${x.c.id}/alone`, x.f, { alone: true });
    refused(await k.hand(x.d, t, x.c, null), 'the day before turning 12'); eq(await k.state(t, x.c), 'on_board', 'status of the child');
    const y = await k.set({}, { birth_date: '2019-03-04' }); await k.alone(y.f, y.c); k.good(await k.hand(y.d, await k.home(y, TUE), y.c, null), 200, 'the day of turning 12');
  }],
  ['four people for a child', ['r33'], async (k) => {
    const { f, c } = await k.set(), got = []; for (let i = 0; i < 4; i++) got.push(await k.receiver(f, c, false)); refused(await k.addReceiver(f, c), 'a fifth'); eq((await k.kid(c)).receivers.length, 4, 'receivers');
    k.good(await k.call('DELETE', `/children/${c.id}/receivers/${got[0].id}`, f), 200, 'one is taken off'); await k.receiver(f, c, false);
  }],
  ['a trip is closed when it is over', ['r34'], async (k) => {
    const { r, d, c } = await k.set(), t = await k.trip(d, r); refused(await k.try(d, t, 'close'), 'with a child waiting'); await k.step(d, t, 'board', c); refused(await k.try(d, t, 'close'), 'with a child on board'); eq((await k.see(t)).status, 'open', 'status');
    k.good(await k.hand(d, t, c, null), 200, 'deliver'); eq((await k.step(d, t, 'close')).status, 'closed', 'status');
  }],
  ['the children of others are not seen', ['r35'], async (k) => {
    const a = await k.set(), b = await k.set();
    for (const [who, own, other] of [[a.f, a.c, b.c], [b.f, b.c, a.c], [a.d, a.c, b.c], [b.d, b.c, a.c]]) { const got = (await k.get('/children', who)).children; ok(has(got, own) && !has(got, other), 'only their own children in the list'); refused(await k.call('GET', `/children/${other.id}`, who), 'reading the child of another'); }
    const all = (await k.get('/children')).children; ok(has(all, a.c) && has(all, b.c), 'the office gets both');
  }],
  ['the trips of others are not seen', ['r36'], async (k) => {
    const a = await k.set(), b = await k.set(), t = await k.trip(a.d, a.r), u = await k.trip(b.d, b.r);
    for (const [who, own, other] of [[a.d, t, u], [b.d, u, t]]) { const got = (await k.get(`/trips?date=${MON}`, who)).trips; ok(has(got, own) && !has(got, other), 'only their own trips'); refused(await k.call('GET', `/trips/${other.id}`, who), 'reading the trip of another'); }
  }],
];
export const tests = list.map(([name, rules, fn], i) => ({ id: `t${String(i + 1).padStart(2, '0')}`, name, rules, fn: async (ctx) => fn(kit(ctx), ctx) }));
