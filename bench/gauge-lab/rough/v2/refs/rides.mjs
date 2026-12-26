// Rides: the reference service. The rules come from the bed of the first exam. `gone` has what is left out, normally nothing. What is kept is in
// `state`, that engine.mjs reads from the database and writes back in one transaction for each call that changes something.
import { createHash, randomUUID } from 'node:crypto';

// Only the hash of a key is kept.
const hash = (key) => createHash('sha256').update(String(key)).digest('hex');
const MIN = 60_000, DAY = 86_400_000;
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
// A day in UTC, or in the zone of the machine in the one place that `gone` names.
const dayIn = (gone, where, ms) => { const d = new Date(gone.includes(`z-${where}`) ? ms - new Date(ms).getTimezoneOffset() * 60000 : ms); return d; };
const int = (v) => typeof v === 'number' && Number.isSafeInteger(v);
const text = (v) => typeof v === 'string' && v.trim() !== '';

class Refusal extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const refuse = (status, message) => { throw new Refusal(status, message); };

export const fresh = () => ({ people: [], rides: [], payouts: [], answers: new Map(), tariff: { base_minor: 250, per_km_minor: 120 }, last: 0 });

// Where one fault alone can be, for engine.mjs.
const rideOf = (state, call) => state.rides.find((r) => String(r.id) === call.path.split('/')[2]);
export const places = {
  main: '/rides', side: /^\/payouts$/, zones: ['night', 'cancels', 'report', 'out-pickup_at', 'out-paid_at'],
  races: {
    accept: { method: 'POST', path: /\/answer$/, off: ['loose', 'r18'] }, three: { method: 'POST', path: /^\/rides$/, off: ['r03'] }, key: { method: 'POST', path: /^\/rides$/, off: ['r04'] }, near: { method: 'POST', path: /\/answer$/, off: ['r13'] },
    payout: { method: 'POST', path: /^\/payouts$/, off: ['r31'] }, reference: { method: 'POST', path: /^\/payouts$/, off: ['r33'] },
  },
  halves: {
    said: { path: /\/progress$/, part(state, was, call) { const r = rideOf(state, call); if (r.status !== 'finished') return false; r.to_pay = 0; r.share = 0; return true; } }, // finished, and nobody has the money
    done: { path: /\/progress$/, part(state, was, call) { const r = rideOf(state, call); if (r.status !== 'finished') return false; r.status = 'started'; return true; } }, // the other way round
  },
  held: {
    tariff: { path: /^\/tariff$/, all: (s) => [['tariff', s]], get: (x) => x.tariff, set: (x, v) => { x.tariff = v; } },
    online: { path: /\/online$/, all: (s) => s.people.map((p) => [p.id, p]), get: (x) => x.online, set: (x, v) => { x.online = v; } },
  },
  lists: { rides: [/^\/rides$/, 'rides'], offers: [/^\/offers$/, 'offers'], payouts: [/\/account$/, 'payouts'] },
  reset: (s) => { for (const x of s.people) if (x.role === 'driver') x.online = false; },
};

export function answer(state, call, now, adminKey, gone = []) {
  const has = (rule) => !gone.includes(rule);
  const { people, rides, payouts, answers } = state;
  const nextId = () => ++state.last;

  const divide = (n, d) => Number(has('r23') ? (2n * n + d) / (2n * d) : n / d);
  const part = (amount, percent) => divide(BigInt(amount) * BigInt(percent), 100n);

  function price(ride) {
    const metres = has('r19') ? ride.distance_m : Math.ceil(ride.distance_m / 1000) * 1000;
    let n = BigInt(state.tariff.base_minor) * 1000n + BigInt(state.tariff.per_km_minor) * BigInt(metres);
    const hour = dayIn(gone, 'night', ride.pickup).getUTCHours();
    n *= has('r20') && (hour >= 22 || hour < 6) ? 125n : 100n;
    n *= has('r21') && ride.regular ? 90n : 100n;
    const fare = divide(n, 10_000_000n);
    return has('r22') ? Math.max(500, fare) : fare;
  }
  const open = (r) => ['searching', 'accepted', 'started'].includes(r.status);
  const fareOf = (r) => (!has('r24') && open(r) ? price(r) : r.fare);

  function sweep() {
    if (!has('r15')) return;
    for (const r of rides) if (r.status === 'searching' && r.pickup <= now) r.status = 'unserved';
  }

  const showPerson = (p) => ({ id: p.id, name: p.name, role: p.role, seats: p.seats, online: p.online });
  const showPayout = (p) => ({ id: p.id, driver_id: p.driver_id, amount_minor: p.amount_minor, reference: p.reference, paid_at: iso(p.at) });
  function showRide(r, me) {
    const hidden = me.role === 'driver' && r.driver_id !== me.id && has('r14');
    return {
      id: r.id, passenger_id: r.passenger_id, driver_id: r.driver_id, status: r.status,
      pickup: r.from, dropoff: hidden ? null : r.to, distance_m: r.distance_m, seats: r.seats, pickup_at: iso(r.pickup),
      fare_minor: fareOf(r), to_pay_minor: r.to_pay,
      driver_share_minor: me.role === 'passenger' && has('r30') ? null : r.share,
    };
  }

  function whyNot(d, r) {
    if (has('loose') && r.status !== 'searching') return 'the ride is not on offer';
    if (has('r07') && !d.online) return 'off duty';
    if (has('r09') && r.seats > d.seats) return 'too many people';
    if (has('r11') && r.declined.has(d.id)) return 'declined before';
    if (r.dropped.has(d.id)) return 'cancelled before';
    if (has('r28') && d.cancels.filter((x) => x === dayOf(dayIn(gone, 'cancels', now))).length >= 3) return 'too many cancellations today';
    if (has('r13') && rides.some((o) => o.driver_id === d.id && ['accepted', 'started'].includes(o.status) && Math.abs(o.pickup - r.pickup) < 45 * MIN)) return 'too close to another ride';
    return null;
  }

  function account(d) {
    const mine = rides.filter((r) => r.driver_id === d.id);
    const paid = payouts.filter((p) => p.driver_id === d.id);
    const earned_minor = mine.reduce((s, r) => s + r.share, 0);
    const paid_minor = paid.reduce((s, p) => s + p.amount_minor, 0);
    const list = has('r34') ? [...paid].reverse() : paid;
    return { driver_id: d.id, rides: mine.filter((r) => r.status === 'finished').length, earned_minor, paid_minor, pending_minor: earned_minor - paid_minor, payouts: list.map(showPayout) };
  }

  const only = (me, ...roles) => { if (!roles.includes(me.role)) refuse(403, 'not allowed'); };
  const find = (list, id) => list.find((x) => String(x.id) === id) ?? refuse(404, 'not found');
  const driver = (id) => find(people.filter((p) => p.role === 'driver'), String(id));
  const amount = (v) => int(v) && v >= 0;

  const routes = [
    ['POST', /^\/people$/, (me, b) => {
      only(me, 'admin');
      if (!text(b.name) || !['passenger', 'driver'].includes(b.role)) refuse(400, 'bad person');
      const drives = b.role === 'driver';
      if (drives && !(int(b.seats) && b.seats > 0)) refuse(400, 'bad seats');
      const p = { id: nextId(), name: b.name, role: b.role, seats: drives ? b.seats : null, online: drives ? !has('r06') : null, cancels: [] }, api_key = randomUUID();
      p.key = hash(api_key);
      people.push(p);
      return [201, { ...showPerson(p), api_key }];
    }],
    ['PUT', /^\/drivers\/([^/]+)\/online$/, (me, b, id) => {
      only(me, 'driver');
      if (String(me.id) !== id) refuse(403, 'not you');
      if (typeof b.online !== 'boolean') refuse(400, 'bad online');
      me.online = b.online;
      return [200, showPerson(me)];
    }],
    ['PUT', /^\/tariff$/, (me, b) => {
      only(me, 'admin');
      if (!amount(b.base_minor) || !amount(b.per_km_minor)) refuse(400, 'bad prices');
      state.tariff = { base_minor: b.base_minor, per_km_minor: b.per_km_minor };
      return [200, state.tariff];
    }],
    ['POST', /^\/rides$/, (me, b, _id, headers) => {
      only(me, 'passenger');
      const key = headers['idempotency-key'];
      const same = has('r04') && key && rides.find((r) => r.id === answers.get(`${me.id} ${key}`));
      if (same) return [201, showRide(same, me)];
      const pickup = typeof b.pickup_at === 'string' ? Date.parse(b.pickup_at) : NaN;
      if (!text(b.pickup) || !text(b.dropoff) || !int(b.distance_m) || b.distance_m <= 0 || !int(b.seats) || b.seats < 1 || Number.isNaN(pickup)) refuse(400, 'bad ride');
      if (has('r01') && (pickup <= now || pickup > now + 7 * DAY)) refuse(400, 'bad pickup time');
      if (has('r02') && (b.distance_m < 500 || b.distance_m > 60_000)) refuse(400, 'bad distance');
      const mine = rides.filter((r) => r.passenger_id === me.id);
      if (has('r03') && mine.filter(open).length >= 3) refuse(409, 'too many open rides');
      const r = {
        id: nextId(), passenger_id: me.id, driver_id: null, status: 'searching', from: b.pickup, to: b.dropoff, distance_m: b.distance_m,
        seats: b.seats, pickup, asked: now, to_pay: 0, share: 0, declined: new Set(), dropped: new Set(),
        regular: mine.filter((x) => x.status === 'finished').length >= 5,
      };
      r.fare = price(r);
      rides.push(r);
      if (key) answers.set(`${me.id} ${key}`, r.id);
      return [201, showRide(r, me)];
    }],
    ['GET', /^\/rides$/, (me) => {
      only(me, 'passenger', 'driver');
      const mine = rides.filter((r) => (me.role === 'driver' ? r.driver_id : r.passenger_id) === me.id);
      if (has('r05')) mine.sort((a, b) => b.pickup - a.pickup);
      return [200, { rides: mine.map((r) => showRide(r, me)) }];
    }],
    ['GET', /^\/rides\/([^/]+)$/, (me, _b, id) => {
      const r = find(rides, id);
      if (me.role !== 'admin' && r.passenger_id !== me.id && r.driver_id !== me.id) refuse(403, 'not yours');
      return [200, showRide(r, me)];
    }],
    ['GET', /^\/offers$/, (me) => {
      only(me, 'driver');
      const list = rides.filter((r) => whyNot(me, r) === null);
      if (has('r10')) list.sort((a, b) => a.pickup - b.pickup);
      return [200, { offers: list.map((r) => showRide(r, me)) }];
    }],
    ['POST', /^\/rides\/([^/]+)\/answer$/, (me, b, id) => {
      only(me, 'driver');
      const r = find(rides, id);
      if (b.decision === 'decline') {
        if (r.status !== 'searching') refuse(409, 'not on offer');
        r.declined.add(me.id);
        return [200, showRide(r, me)];
      }
      if (b.decision !== 'accept') refuse(400, 'bad decision');
      if (r.driver_id === me.id && has('r18')) return [200, showRide(r, me)];
      const why = whyNot(me, r);
      if (why) refuse(409, why);
      r.driver_id = me.id;
      r.status = 'accepted';
      return [200, showRide(r, me)];
    }],
    ['POST', /^\/rides\/([^/]+)\/progress$/, (me, b, id) => {
      only(me, 'driver');
      const r = find(rides, id);
      if (r.driver_id !== me.id) refuse(403, 'not your ride');
      if (!['start', 'finish'].includes(b.step)) refuse(400, 'bad step');
      const did = b.step === 'start' ? ['started', 'finished'] : ['finished'];
      if (did.includes(r.status) && has('r18')) return [200, showRide(r, me)];
      if (!has('r08') && !me.online) refuse(409, 'off duty');
      if (b.step === 'start') {
        if (r.status !== 'accepted') refuse(409, 'not accepted');
        if (has('r16') && now < r.pickup - 10 * MIN) refuse(409, 'too early');
        if (has('r17') && rides.some((o) => o.driver_id === me.id && o.status === 'started')) refuse(409, 'another ride is started');
        r.status = 'started';
      } else {
        if (r.status !== 'started') refuse(409, 'not started');
        r.fare = fareOf(r);
        r.status = 'finished';
        r.to_pay = r.fare;
        r.share = part(r.to_pay, 80);
      }
      return [200, showRide(r, me)];
    }],
    ['POST', /^\/rides\/([^/]+)\/cancel$/, (me, _b, id) => {
      const r = find(rides, id);
      if (r.passenger_id !== me.id && r.driver_id !== me.id) refuse(403, 'not yours');
      if (r.status === 'cancelled' && has('r29')) return [200, showRide(r, me)];
      if (!open(r) || (r.status === 'started' && has('r25'))) refuse(409, 'cannot be cancelled now');
      if (me.role === 'driver') me.cancels.push(dayOf(dayIn(gone, 'cancels', now)));
      if (me.role === 'driver' && has('r27')) {
        r.driver_id = null;
        r.status = 'searching';
        r.dropped.add(me.id);
        sweep();
        return [200, showRide(r, me)];
      }
      r.fare = fareOf(r);
      if (me.role === 'passenger' && r.status !== 'searching' && has('r26') && r.pickup - now <= 15 * MIN) {
        r.to_pay = part(r.fare, 40);
        r.share = part(r.to_pay, 80);
      }
      r.status = 'cancelled';
      return [200, showRide(r, me)];
    }],
    ['POST', /^\/payouts$/, (me, b) => {
      only(me, 'admin');
      if (!int(b.amount_minor) || b.amount_minor <= 0 || !text(b.reference)) refuse(400, 'bad payout');
      const same = has('r33') && payouts.find((p) => p.reference === b.reference);
      if (same) return [201, showPayout(same)];
      const d = driver(b.driver_id);
      if (has('r32') && b.amount_minor < 2000) refuse(400, 'too small');
      if (has('r31') && b.amount_minor > account(d).pending_minor) refuse(409, 'more than pending');
      const p = { id: nextId(), driver_id: d.id, amount_minor: b.amount_minor, reference: b.reference, at: now };
      payouts.push(p);
      return [201, showPayout(p)];
    }],
    ['GET', /^\/drivers\/([^/]+)\/account$/, (me, _b, id) => {
      if (me.role !== 'admin' && String(me.id) !== id) refuse(403, 'not yours');
      return [200, account(driver(id))];
    }],
    ['GET', /^\/reports\/day$/, (me, _b, _id, _headers, query) => {
      only(me, 'admin');
      const date = query.get('date') ?? '';
      if (!/^\d{4}-\d\d-\d\d$/.test(date)) refuse(400, 'bad date');
      const list = rides.filter((r) => dayOf(dayIn(gone, 'report', has('r35') ? r.pickup : r.asked)) === date);
      const to_pay_minor = list.reduce((s, r) => s + r.to_pay, 0);
      const driver_share_minor = list.reduce((s, r) => s + r.share, 0);
      return [200, { date, rides: list.filter((r) => r.status === 'finished').length, to_pay_minor, driver_share_minor, company_minor: to_pay_minor - driver_share_minor }];
    }],
  ];

  const url = new URL(call.url, 'http://service'), held = hash(call.key);
  const me = call.key === adminKey ? { id: null, role: 'admin' } : people.find((p) => p.key === held);
  if (!call.key || !me) refuse(401, 'who are you?');
  let body = {};
  if (call.raw) try { body = JSON.parse(call.raw); } catch { refuse(400, 'bad JSON'); }
  if (body === null || typeof body !== 'object') refuse(400, 'bad body');
  sweep();
  for (const [method, pattern, handle] of routes) {
    const found = call.method === method && pattern.exec(url.pathname);
    if (found) return handle(me, body, found[1] && decodeURIComponent(found[1]), call.headers, url.searchParams);
  }
  return refuse(404, 'no such endpoint');
}
