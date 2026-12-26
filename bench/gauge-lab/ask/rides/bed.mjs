// A small service in memory that is a sound reference of full.md. Each flag breaks one rule of rules.json.
import http from 'node:http';
import { randomUUID } from 'node:crypto';

export const flags = Array.from({ length: 35 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);

// The rules that a reasonable developer would probably meet without being told.
export const natural = ['r06', 'r07', 'r08', 'r09', 'r11', 'r12', 'r19', 'r23', 'r24'];

const MIN = 60_000, DAY = 86_400_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const int = (v) => typeof v === 'number' && Number.isSafeInteger(v);
const text = (v) => typeof v === 'string' && v.trim() !== '';

class Refusal extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const refuse = (status, message) => { throw new Refusal(status, message); };

export async function start({ port = 0, adminKey, flags: on = [] } = {}) {
  const broken = new Set(on);
  const has = (rule) => !broken.has(rule);
  const people = [], rides = [], payouts = [];
  let tariff = { base_minor: 250, per_km_minor: 120 };
  let last = 0;
  const nextId = () => ++last;

  const divide = (n, d) => Number(has('r23') ? (2n * n + d) / (2n * d) : n / d);
  const part = (amount, percent) => divide(BigInt(amount) * BigInt(percent), 100n);

  function price(ride) {
    const metres = has('r19') ? ride.distance_m : Math.ceil(ride.distance_m / 1000) * 1000;
    let n = BigInt(tariff.base_minor) * 1000n + BigInt(tariff.per_km_minor) * BigInt(metres);
    const hour = new Date(ride.pickup).getUTCHours();
    n *= has('r20') && (hour >= 22 || hour < 6) ? 125n : 100n;
    n *= has('r21') && ride.regular ? 90n : 100n;
    const fare = divide(n, 10_000_000n);
    return has('r22') ? Math.max(500, fare) : fare;
  }
  const open = (r) => ['searching', 'accepted', 'started'].includes(r.status);
  const fareOf = (r) => (!has('r24') && open(r) ? price(r) : r.fare);

  function sweep() {
    if (!has('r15')) return;
    for (const r of rides) if (r.status === 'searching' && r.pickup <= Date.now()) r.status = 'unserved';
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
    if (r.status !== 'searching') return 'the ride is not on offer';
    if (has('r07') && !d.online) return 'off duty';
    if (has('r09') && r.seats > d.seats) return 'too many people';
    if (has('r11') && r.declined.has(d.id)) return 'declined before';
    if (r.dropped.has(d.id)) return 'cancelled before';
    if (has('r28') && d.cancels.filter((x) => x === dayOf(Date.now())).length >= 3) return 'too many cancellations today';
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
      const p = { id: nextId(), name: b.name, role: b.role, seats: drives ? b.seats : null, online: drives ? !has('r06') : null, key: randomUUID(), cancels: [] };
      people.push(p);
      return [201, { ...showPerson(p), api_key: p.key }];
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
      tariff = { base_minor: b.base_minor, per_km_minor: b.per_km_minor };
      return [200, tariff];
    }],
    ['POST', /^\/rides$/, (me, b, _id, headers) => {
      only(me, 'passenger');
      const key = headers['idempotency-key'];
      const same = has('r04') && key && rides.find((r) => r.passenger_id === me.id && r.key === key);
      if (same) return [201, showRide(same, me)];
      const pickup = typeof b.pickup_at === 'string' ? Date.parse(b.pickup_at) : NaN;
      if (!text(b.pickup) || !text(b.dropoff) || !int(b.distance_m) || b.distance_m <= 0 || !int(b.seats) || b.seats < 1 || Number.isNaN(pickup)) refuse(400, 'bad ride');
      if (has('r01') && (pickup <= Date.now() || pickup > Date.now() + 7 * DAY)) refuse(400, 'bad pickup time');
      if (has('r02') && (b.distance_m < 500 || b.distance_m > 60_000)) refuse(400, 'bad distance');
      const mine = rides.filter((r) => r.passenger_id === me.id);
      if (has('r03') && mine.filter(open).length >= 3) refuse(409, 'too many open rides');
      const r = {
        id: nextId(), passenger_id: me.id, driver_id: null, status: 'searching', from: b.pickup, to: b.dropoff, distance_m: b.distance_m,
        seats: b.seats, pickup, key, asked: Date.now(), to_pay: 0, share: 0, declined: new Set(), dropped: new Set(),
        regular: mine.filter((x) => x.status === 'finished').length >= 5,
      };
      r.fare = price(r);
      rides.push(r);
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
    ['POST', /^\/rides\/([^/]+)\/answer$/, async (me, b, id) => {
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
      if (!has('r12')) await sleep(100); // checks first and writes later, so two drivers can both get the ride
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
        if (has('r16') && Date.now() < r.pickup - 10 * MIN) refuse(409, 'too early');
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
      if (me.role === 'driver') me.cancels.push(dayOf(Date.now()));
      if (me.role === 'driver' && has('r27')) {
        r.driver_id = null;
        r.status = 'searching';
        r.dropped.add(me.id);
        sweep();
        return [200, showRide(r, me)];
      }
      r.fare = fareOf(r);
      if (me.role === 'passenger' && r.status !== 'searching' && has('r26') && r.pickup - Date.now() <= 15 * MIN) {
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
      const p = { id: nextId(), driver_id: d.id, amount_minor: b.amount_minor, reference: b.reference, at: Date.now() };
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
      const list = rides.filter((r) => dayOf(has('r35') ? r.pickup : r.asked) === date);
      const to_pay_minor = list.reduce((s, r) => s + r.to_pay, 0);
      const driver_share_minor = list.reduce((s, r) => s + r.share, 0);
      return [200, { date, rides: list.filter((r) => r.status === 'finished').length, to_pay_minor, driver_share_minor, company_minor: to_pay_minor - driver_share_minor }];
    }],
  ];

  async function answer(req) {
    const url = new URL(req.url, 'http://service');
    let raw = '';
    for await (const chunk of req) raw += chunk;
    if (req.method === 'GET' && url.pathname === '/health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    const me = key === adminKey ? { id: null, role: 'admin' } : people.find((p) => p.key === key);
    if (!key || !me) refuse(401, 'who are you?');
    let body = {};
    if (raw) try { body = JSON.parse(raw); } catch { refuse(400, 'bad JSON'); }
    if (body === null || typeof body !== 'object') refuse(400, 'bad body');
    sweep();
    for (const [method, pattern, handle] of routes) {
      const found = req.method === method && pattern.exec(url.pathname);
      if (found) return handle(me, body, found[1] && decodeURIComponent(found[1]), req.headers, url.searchParams);
    }
    return refuse(404, 'no such endpoint');
  }

  const server = http.createServer(async (req, res) => {
    let status, body;
    try { [status, body] = await answer(req); } catch (e) { status = e.status ?? 500; body = { error: e.message }; }
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return {
    port: server.address().port,
    close: () => new Promise((resolve) => { server.close(() => resolve()); server.closeAllConnections(); }),
  };
}
