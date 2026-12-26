// The sound reference of bed.mjs, a small service in memory, for the second exam. Each flag of `flags` leaves one fault
// that a tired developer or a coding agent leaves. Each one of `sound` is another design that is also right.
import http from 'node:http';
import { randomUUID } from 'node:crypto';

export const flags = [
  // Checks first and writes later.
  'race-limit', 'race-close-rides', 'race-accept-over-cancel', 'race-start-over-cancel', 'race-cancel-over-start', 'race-finish-pays-twice',
  'race-driver-cancel-counts', 'race-driver-cancel-over-cancel', 'race-report-total', 'race-reference', 'reference-by-driver', 'race-new-ride-key',
  // The same call again.
  'limit-before-key', 'key-only-of-open-rides', 'pending-before-reference', 'cancel-again-later-costs', 'cancel-again-pays-again',
  // What belongs to others.
  'list-without-key', 'cancel-without-key', 'id-as-key', 'anyone-cancels', 'anyone-finishes', 'old-driver-cancels',
  'passenger-from-body', 'fare-from-body', 'seats-from-body', 'destination-in-decline', 'destination-in-ride', 'share-in-cancel',
  // What comes in.
  'distance-unchecked', 'body-breaks', 'id-breaks', 'day-breaks', 'any-step-finishes', 'online-truthy', 'prices-unchecked', 'payout-unchecked',
  'any-role', 'quotes-cut', 'long-breaks',
];

export const sound = [
  'code-422', // 422 for a bad body
  'code-404', // 404 for what belongs to others, 400 for what cannot be done now
  'code-403', // 403 without a good key
  'uuid', // ids are uuids
  'extras', // more fields in every answer
  'slow', // 50 to 150 ms more in every answer
  'busy', // a call that meets another one on the same ride, person or reference is refused
  'payout-200', // 200 for a repeated payout, and a refusal if it names another driver
  'strict', // fields that are not in the brief are refused
  'short', // no text longer than 200
  'peek', // a driver can read a ride that is on offer for them, without the destination
  'calm-cancel', // a driver who cancels again a ride that they left gets it as it is
  'easy', // half of the prices keeps the other half, and an empty report for a day that does not exist
  'millis', // times with milliseconds
];

const MIN = 60_000, DAY = 86_400_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const int = (v) => typeof v === 'number' && Number.isSafeInteger(v);

class Refusal extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const refuse = (status, message) => { throw new Refusal(status, message); };

// `flags` can also hold `jitter`: 5 to 30 ms at random before and after each answer is made.
export async function start({ port = 0, adminKey, flags: on = [] } = {}) {
  const set = new Set(on), has = (flag) => set.has(flag);
  for (const flag of set) if (flag !== 'jitter' && !flags.includes(flag) && !sound.includes(flag)) throw new Error(`no such flag: ${flag}`);
  const people = [], rides = [], payouts = [], locks = new Set(), totals = new Map();
  let tariff = { base_minor: 250, per_km_minor: 120 };
  let last = 0;
  const nextId = () => (has('uuid') ? randomUUID() : ++last);
  const late = () => sleep(25); // the time between a check and its write
  const iso = (ms) => (has('millis') ? new Date(ms).toISOString() : new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z'));
  const more = (o) => (has('extras') ? { ...o, version: 3, created_at: iso(Date.now()), links: { self: '/' } } : o);
  const text = (v) => typeof v === 'string' && v.trim() !== '' && !(has('short') && v.length > 200);
  const kept = (v) => (has('quotes-cut') ? v.replace(/['"\\]/g, '') : v);

  const divide = (n, d) => Number((2n * n + d) / (2n * d));
  const part = (amount, percent) => divide(BigInt(amount) * BigInt(percent), 100n);
  function price(ride) {
    if (!int(ride.distance_m) || !int(tariff.base_minor) || !int(tariff.per_km_minor)) return Math.max(500, Math.round(tariff.base_minor + (tariff.per_km_minor * ride.distance_m) / 1000));
    let n = BigInt(tariff.base_minor) * 1000n + BigInt(tariff.per_km_minor) * BigInt(ride.distance_m);
    const hour = new Date(ride.pickup).getUTCHours();
    n *= hour >= 22 || hour < 6 ? 125n : 100n;
    n *= ride.regular ? 90n : 100n;
    return Math.max(500, divide(n, 10_000_000n));
  }
  const open = (r) => ['searching', 'accepted', 'started'].includes(r.status);
  const sweep = () => { for (const r of rides) if (r.status === 'searching' && r.pickup <= Date.now()) r.status = 'unserved'; };

  const showPerson = (p) => more({ id: p.id, name: p.name, role: p.role, seats: p.seats, online: p.online });
  const showPayout = (p) => more({ id: p.id, driver_id: p.driver_id, amount_minor: p.amount_minor, reference: p.reference, paid_at: iso(p.at) });
  function showRide(r, me, all = false) {
    const hidden = me.role === 'driver' && r.driver_id !== me.id && !all;
    return more({
      id: r.id, passenger_id: r.passenger_id, driver_id: r.driver_id, status: r.status,
      pickup: r.from, dropoff: hidden ? null : r.to, distance_m: r.distance_m, seats: r.seats, pickup_at: iso(r.pickup),
      fare_minor: r.fare, to_pay_minor: r.to_pay, driver_share_minor: me.role === 'passenger' && !all ? null : r.share,
    });
  }

  function whyNot(d, r) {
    if (r.status !== 'searching') return 'the ride is not on offer';
    if (!d.online) return 'off duty';
    if (r.seats > d.seats) return 'too many people';
    if (r.declined.has(d.id)) return 'declined before';
    if (r.dropped.has(d.id)) return 'cancelled before';
    if (d.cancels.filter((x) => x === dayOf(Date.now())).length >= 3) return 'too many cancellations today';
    if (rides.some((o) => o.driver_id === d.id && ['accepted', 'started'].includes(o.status) && Math.abs(o.pickup - r.pickup) < 45 * MIN)) return 'too close to another ride';
    return null;
  }

  function account(d) {
    const mine = rides.filter((r) => r.driver_id === d.id), paid = payouts.filter((p) => p.driver_id === d.id);
    const earned_minor = mine.reduce((s, r) => s + r.share, 0) + d.extra;
    const paid_minor = paid.reduce((s, p) => s + p.amount_minor, 0);
    return more({ driver_id: d.id, rides: mine.filter((r) => r.status === 'finished').length, earned_minor, paid_minor, pending_minor: earned_minor - paid_minor, payouts: [...paid].reverse().map(showPayout) });
  }
  const dayTotal = (date) => {
    const list = rides.filter((r) => dayOf(r.pickup) === date);
    return { rides: list.filter((r) => r.status === 'finished').length, to_pay: list.reduce((s, r) => s + r.to_pay, 0), share: list.reduce((s, r) => s + r.share, 0) };
  };

  const only = (me, ...roles) => { if (!roles.includes(me.role)) refuse(403, 'not allowed'); };
  const others = () => refuse(has('code-404') ? 404 : 403, 'not yours');
  const conflict = (why) => refuse(has('code-404') ? 400 : 409, why);
  const bad = (why) => refuse(has('code-422') ? 422 : 400, why);
  const find = (list, id) => {
    if (has('id-breaks') && !/^\d{1,15}$/.test(id)) throw new Error('invalid input syntax for type bigint');
    return list.find((x) => String(x.id) === id) ?? refuse(404, 'not found');
  };
  const driver = (id) => find(people.filter((p) => p.role === 'driver'), String(id));
  const amount = (v) => int(v) && v >= 0;
  const fields = (b, ...names) => { if (has('strict') && Object.keys(b).some((k) => !names.includes(k))) bad('unknown field'); };

  const routes = [
    ['POST', /^\/people$/, (me, b) => {
      only(me, 'admin');
      fields(b, 'name', 'role', 'seats');
      if (!text(b.name) || !(['passenger', 'driver'].includes(b.role) || (has('any-role') && b.role))) bad('bad person');
      const drives = b.role === 'driver';
      if (drives && !(int(b.seats) && b.seats > 0)) bad('bad seats');
      const p = { id: nextId(), name: kept(b.name), role: b.role, seats: drives ? b.seats : null, online: drives ? false : null, key: randomUUID(), cancels: [], extra: 0 };
      people.push(p);
      return [201, { ...showPerson(p), api_key: p.key }];
    }],
    ['PUT', /^\/drivers\/([^/]+)\/online$/, (me, b, id) => {
      only(me, 'driver');
      if (String(me.id) !== id) others();
      fields(b, 'online');
      if (typeof b.online !== 'boolean' && !has('online-truthy')) bad('bad online');
      me.online = Boolean(b.online);
      if (has('seats-from-body') && b.seats) me.seats = b.seats;
      return [200, showPerson(me)];
    }],
    ['PUT', /^\/tariff$/, (me, b) => {
      only(me, 'admin');
      fields(b, 'base_minor', 'per_km_minor');
      const next = has('easy') && Object.keys(b).length ? { ...tariff, ...b } : b;
      if (!has('prices-unchecked') && (!amount(next.base_minor) || !amount(next.per_km_minor))) bad('bad prices');
      tariff = { base_minor: next.base_minor, per_km_minor: next.per_km_minor };
      return [200, more(tariff)];
    }],
    ['POST', /^\/rides$/, async (me, b, _id, headers) => {
      only(me, 'passenger');
      const key = headers['idempotency-key'];
      const full = () => rides.filter((r) => r.passenger_id === me.id && open(r)).length >= 3;
      if (has('limit-before-key') && full()) conflict('too many open rides');
      const same = key && rides.find((r) => r.passenger_id === me.id && r.key === key && !(has('key-only-of-open-rides') && !open(r)));
      if (same) return [201, showRide(same, me)];
      fields(b, 'pickup', 'dropoff', 'distance_m', 'seats', 'pickup_at');
      const pickup = typeof b.pickup_at === 'string' ? Date.parse(b.pickup_at) : NaN;
      if (!text(b.pickup) || !text(b.dropoff) || !(int(b.distance_m) || (has('distance-unchecked') && b.distance_m > 0)) || !int(b.seats) || b.seats < 1 || Number.isNaN(pickup)) bad('bad ride');
      if (pickup <= Date.now() || pickup > Date.now() + 7 * DAY) bad('bad pickup time');
      if (b.distance_m < 500 || b.distance_m > 60_000) bad('bad distance');
      if (full()) conflict('too many open rides');
      if (has('race-limit') || has('race-new-ride-key')) {
        await late();
        // Only one of the two checks is left in two steps.
        const twin = has('race-limit') && key && rides.find((r) => r.passenger_id === me.id && r.key === key);
        if (twin) return [201, showRide(twin, me)];
        if (has('race-new-ride-key') && full()) conflict('too many open rides');
      }
      const r = {
        id: nextId(), passenger_id: has('passenger-from-body') ? b.passenger_id ?? me.id : me.id, driver_id: null, status: 'searching',
        from: kept(b.pickup), to: kept(b.dropoff), distance_m: b.distance_m, seats: b.seats, pickup, key, to_pay: 0, share: 0,
        declined: new Set(), dropped: new Set(), regular: rides.filter((x) => x.passenger_id === me.id && x.status === 'finished').length >= 5,
      };
      r.fare = has('fare-from-body') && b.fare_minor ? b.fare_minor : price(r);
      rides.push(r);
      return [201, showRide(r, me)];
    }],
    ['GET', /^\/rides$/, (me) => {
      only(me, 'passenger', 'driver');
      const mine = rides.filter((r) => me.nobody || (me.role === 'driver' ? r.driver_id : r.passenger_id) === me.id).sort((a, b) => b.pickup - a.pickup);
      return [200, more({ rides: mine.map((r) => showRide(r, me)) })];
    }],
    ['GET', /^\/rides\/([^/]+)$/, (me, _b, id) => {
      const r = find(rides, id);
      const mine = me.role === 'admin' || r.passenger_id === me.id || r.driver_id === me.id;
      if (!mine && has('destination-in-ride') && me.role === 'driver') return [200, showRide(r, me, true)];
      if (!mine && !(has('peek') && me.role === 'driver' && whyNot(me, r) === null)) others();
      return [200, showRide(r, me)];
    }],
    ['GET', /^\/offers$/, (me) => {
      only(me, 'driver');
      return [200, more({ offers: rides.filter((r) => whyNot(me, r) === null).sort((a, b) => a.pickup - b.pickup).map((r) => showRide(r, me)) })];
    }],
    ['POST', /^\/rides\/([^/]+)\/answer$/, async (me, b, id) => {
      only(me, 'driver');
      const r = find(rides, id);
      fields(b, 'decision');
      if (b.decision === 'decline') {
        if (r.status !== 'searching') conflict('not on offer');
        r.declined.add(me.id);
        return [200, showRide(r, me, has('destination-in-decline'))];
      }
      if (b.decision !== 'accept') bad('bad decision');
      if (r.driver_id === me.id) return [200, showRide(r, me)];
      const why = whyNot(me, r);
      if (why) conflict(why);
      if (has('race-close-rides')) { await late(); if (r.status !== 'searching') conflict('taken'); }
      if (has('race-accept-over-cancel')) {
        await late(); // looks again at all but the state of the ride
        if (r.driver_id !== null || whyNot(me, { ...r, status: 'searching' })) conflict('taken');
      }
      r.driver_id = me.id;
      r.status = 'accepted';
      return [200, showRide(r, me)];
    }],
    ['POST', /^\/rides\/([^/]+)\/progress$/, async (me, b, id) => {
      only(me, 'driver');
      const r = find(rides, id);
      if (r.driver_id !== me.id && !(has('anyone-finishes') && b.step === 'finish')) others();
      fields(b, 'step');
      if (!['start', 'finish'].includes(b.step) && !has('any-step-finishes')) bad('bad step');
      const did = b.step === 'start' ? ['started', 'finished'] : ['finished'];
      if (did.includes(r.status)) return [200, showRide(r, me)];
      if (b.step === 'start') {
        if (r.status !== 'accepted') conflict('not accepted');
        if (Date.now() < r.pickup - 10 * MIN) conflict('too early');
        if (rides.some((o) => o.driver_id === me.id && o.status === 'started')) conflict('another ride is started');
        if (has('race-start-over-cancel')) await late();
        r.status = 'started';
        return [200, showRide(r, me)];
      }
      if (r.status !== 'started') conflict('not started');
      if (has('race-finish-pays-twice')) {
        await late();
        if (r.status === 'finished') me.extra += r.share;
      }
      r.status = 'finished';
      r.to_pay = r.fare;
      r.share = part(r.to_pay, 80);
      if (has('race-report-total')) {
        const date = dayOf(r.pickup), t = totals.get(date) ?? { rides: 0, to_pay: 0, share: 0 };
        await late();
        totals.set(date, { rides: t.rides + 1, to_pay: t.to_pay + r.to_pay, share: t.share + r.share });
      }
      return [200, showRide(r, me)];
    }],
    ['POST', /^\/rides\/([^/]+)\/cancel$/, async (me, _b, id) => {
      const r = find(rides, id);
      const old = r.dropped.has(me.id);
      if (r.passenger_id !== me.id && r.driver_id !== me.id) {
        if (has('calm-cancel') && old) return [200, showRide(r, me)];
        if (!(has('old-driver-cancels') && old) && !has('anyone-cancels') && !me.nobody) others();
      }
      if (r.status === 'cancelled') {
        if (has('cancel-again-later-costs') && r.driver_id && r.pickup - Date.now() <= 15 * MIN) { r.to_pay = part(r.fare, 40); r.share = part(r.to_pay, 80); }
        if (has('cancel-again-pays-again') && r.driver_id) people.find((p) => p.id === r.driver_id).extra += r.share;
        return [200, showRide(r, me)];
      }
      if (!open(r) || r.status === 'started') conflict('cannot be cancelled now');
      if (me.role === 'driver') {
        if (has('race-driver-cancel-counts') || has('race-driver-cancel-over-cancel')) {
          await late();
          if (r.status === 'started' || (!has('race-driver-cancel-over-cancel') && r.status === 'cancelled')) conflict('cannot be cancelled now');
          if (!has('race-driver-cancel-counts') && r.dropped.has(me.id)) return [200, showRide(r, me)];
        }
        me.cancels.push(dayOf(Date.now()));
        r.driver_id = null;
        r.status = 'searching';
        r.dropped.add(me.id);
        sweep();
        return [200, showRide(r, me)];
      }
      if (has('race-cancel-over-start')) await late();
      if (r.driver_id !== null && r.pickup - Date.now() <= 15 * MIN) {
        r.to_pay = part(r.fare, 40);
        r.share = part(r.to_pay, 80);
      }
      r.status = 'cancelled';
      return [200, showRide(r, me, has('share-in-cancel'))];
    }],
    ['POST', /^\/payouts$/, async (me, b) => {
      only(me, 'admin');
      fields(b, 'driver_id', 'amount_minor', 'reference');
      if (!(int(b.amount_minor) || (has('payout-unchecked') && typeof b.amount_minor === 'number')) || b.amount_minor <= 0 || !text(b.reference)) bad('bad payout');
      const reference = kept(b.reference), pending = () => account(driver(b.driver_id)).pending_minor;
      if (has('pending-before-reference') && b.amount_minor > pending()) conflict('more than pending');
      const same = payouts.find((p) => p.reference === reference && !(has('reference-by-driver') && String(p.driver_id) !== String(b.driver_id)));
      if (same) {
        if (has('payout-200') && String(same.driver_id) !== String(b.driver_id)) conflict('a payout of another driver');
        return [has('payout-200') ? 200 : 201, showPayout(same)];
      }
      const d = driver(b.driver_id);
      if (b.amount_minor < 2000) bad('too small');
      if (has('race-reference')) await late();
      if (has('long-breaks') && reference.length > 2700) throw new Error('index row size exceeds the maximum');
      if (b.amount_minor > pending()) conflict('more than pending');
      const p = { id: nextId(), driver_id: d.id, amount_minor: b.amount_minor, reference, at: Date.now() };
      payouts.push(p);
      return [201, showPayout(p)];
    }],
    ['GET', /^\/drivers\/([^/]+)\/account$/, (me, _b, id) => {
      if (me.role !== 'admin' && String(me.id) !== id) others();
      return [200, account(driver(id))];
    }],
    ['GET', /^\/reports\/day$/, (me, _b, _id, _headers, query) => {
      only(me, 'admin');
      const date = query.get('date') ?? '', ms = Date.parse(`${date}T00:00:00Z`);
      const real = /^\d{4}-\d\d-\d\d$/.test(date) && !Number.isNaN(ms);
      if (has('day-breaks') && !(real && dayOf(ms) === date)) throw new Error('date/time field value out of range');
      if (!real || (dayOf(ms) !== date && !has('easy'))) bad('bad date');
      const t = has('race-report-total') ? totals.get(date) ?? { rides: 0, to_pay: 0, share: 0 } : dayTotal(date);
      return [200, more({ date, rides: t.rides, to_pay_minor: t.to_pay, driver_share_minor: t.share, company_minor: t.to_pay - t.share })];
    }],
  ];

  function whoIs(req, path) {
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    if (key === adminKey) return { id: null, role: 'admin' };
    const me = key && people.find((p) => p.key === key || (has('id-as-key') && String(p.id) === key));
    if (me) return me;
    if (has('list-without-key') && req.method === 'GET' && path === '/rides') return { id: null, role: 'passenger', nobody: true };
    if (has('cancel-without-key') && path.endsWith('/cancel')) return { id: null, role: 'passenger', nobody: true };
    return refuse(has('code-403') ? 403 : 401, 'who are you?');
  }

  async function answer(req) {
    const url = new URL(req.url, 'http://service');
    let raw = '';
    req.setEncoding('utf8');
    for await (const chunk of req) raw += chunk;
    if (req.method === 'GET' && url.pathname === '/health') return [200, { status: 'ok' }];
    const me = whoIs(req, url.pathname);
    let body = {};
    if (raw) try { body = JSON.parse(raw); } catch (e) { if (has('body-breaks')) throw e; bad('bad JSON'); }
    if (body === null || typeof body !== 'object' || Array.isArray(body)) bad('bad body');
    sweep();
    for (const [method, pattern, handle] of routes) {
      const found = req.method === method && pattern.exec(url.pathname);
      if (!found) continue;
      const run = () => handle(me, body, found[1] && decodeURIComponent(found[1]), req.headers, url.searchParams);
      if (!has('busy') || method === 'GET') return run();
      const mine = [me.id, found[1], body.reference, url.pathname === '/payouts' ? body.driver_id : null].filter((x) => x != null).map(String);
      if (mine.some((x) => locks.has(x))) conflict('try again');
      for (const x of mine) locks.add(x);
      try { await sleep(15); return await run(); } finally { for (const x of mine) locks.delete(x); }
    }
    return refuse(404, 'no such endpoint');
  }

  const between = (a, b) => sleep(a + Math.random() * (b - a));
  const server = http.createServer(async (req, res) => {
    let status, body;
    if (has('slow')) await between(50, 150);
    if (has('jitter')) await between(5, 30);
    try { [status, body] = await answer(req); } catch (e) { status = e.status ?? 500; body = more({ error: e.message }); }
    if (has('jitter')) await between(5, 30);
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return {
    port: server.address().port,
    close: () => new Promise((resolve) => { server.close(() => resolve()); server.closeAllConnections(); }),
  };
}
