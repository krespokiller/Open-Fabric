// The exam of the rides service: black-box HTTP tests of the business rules of full.md.
// `rules` holds the ids of rules.json that the service has to meet for the test to pass.
// Every test makes its own people and rides. A ride that has to start is picked up in a few minutes, so its fare can be
// the one of the day or of the night: those tests compare with the `fare_minor` that the service gave, not with a number.
import { randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const inMs = (ms) => iso(Math.ceil((Date.now() + ms) / 1000) * 1000);
const inMin = (n) => inMs(n * MIN);
const midnight = () => (Math.floor(Date.now() / DAY) + 1) * DAY;
// A time of the day, `days` days after today. With 2 to 5 days it is far from every limit.
const dayAt = (days, hour = 12, minute = 0) => iso((Math.floor(Date.now() / DAY) + days) * DAY + hour * HOUR + minute * MIN);
// For the tests where all has to happen on one day: does not begin in the last seconds of a day.
async function sameDay() {
  const left = midnight() - Date.now();
  if (left < 45_000) await sleep(left + 1000);
}
const soonToday = () => iso(Math.min(Math.ceil(Date.now() / 1000) * 1000 + 5 * MIN, midnight() - 1000));

const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const near = (actual, expected, what) => ok(Number.isInteger(actual) && Math.abs(actual - expected) < 1, `${what}: expected about ${expected}, got ${JSON.stringify(actual)}`);
const same = (a, b, what) => ok(a !== undefined && a !== null && sameId(a, b), `${what}: expected id ${b}, got ${a}`);
const good = (c, res, status, what) => { c.expectStatus(res, status, what); return res.json ?? fail(`${what}: no JSON`); };

async function person(c, role, seats) {
  const body = { name: `${c.prefix} ${role}`, role, ...(role === 'driver' ? { seats } : {}) };
  const p = good(c, await c.req('POST', '/people', { key: c.adminKey, body }), 201, 'POST /people');
  ok(typeof p.api_key === 'string' && p.api_key !== '', 'POST /people: api_key');
  return { ...p, key: p.api_key };
}
const passenger = (c) => person(c, 'passenger');
const duty = (c, d, online, key = d.key) => c.req('PUT', `/drivers/${d.id}/online`, { key, body: { online } });
async function driver(c, seats = 4) {
  const d = await person(c, 'driver', seats);
  good(c, await duty(c, d, true), 200, 'going on duty');
  return d;
}
const ask = (c, p, { at = dayAt(2), m = 8000, seats = 1, key = randomUUID() } = {}) => c.req('POST', '/rides', {
  key: p.key, headers: { 'Idempotency-Key': key }, body: { pickup: 'Main Square 1', dropoff: 'Station Road 9', distance_m: m, seats, pickup_at: at },
});
// A new ride. Without `p` it is of a new passenger.
async function ride(c, { p, ...rest } = {}) {
  const who = p ?? await passenger(c);
  return { ...good(c, await ask(c, who, rest), 201, 'POST /rides'), p: who };
}
const answer = (c, d, r, decision) => c.req('POST', `/rides/${r.id}/answer`, { key: d.key, body: { decision } });
const accept = (c, d, r) => answer(c, d, r, 'accept');
const accepted = async (c, d, r) => good(c, await accept(c, d, r), 200, 'accepting');
const step = (c, d, r, name) => c.req('POST', `/rides/${r.id}/progress`, { key: d.key, body: { step: name } });
const stepped = async (c, d, r, name) => good(c, await step(c, d, r, name), 200, name);
const cancel = (c, who, r) => c.req('POST', `/rides/${r.id}/cancel`, { key: who.key });
const see = async (c, r, key = c.adminKey) => good(c, await c.req('GET', `/rides/${r.id}`, { key }), 200, 'GET /rides/{id}');
const list = async (c, who, path, field) => {
  const j = good(c, await c.req('GET', path, { key: who.key }), 200, `GET ${path}`);
  return Array.isArray(j[field]) ? j[field] : fail(`GET ${path}: "${field}" must be a list`);
};
const myRides = (c, who) => list(c, who, '/rides', 'rides');
const offers = (c, d) => list(c, d, '/offers', 'offers');
const holds = (rows, r) => rows.some((x) => sameId(x.id, r.id));
const only = (rows, mine) => rows.filter((x) => holds(mine, x)).map((x) => String(x.id)).join();
const ids = (...mine) => mine.map((x) => String(x.id)).join();
const account = async (c, d, key = c.adminKey) => good(c, await c.req('GET', `/drivers/${d.id}/account`, { key }), 200, 'GET account');
const pay = (c, d, amount_minor, reference, key = c.adminKey) => c.req('POST', '/payouts', { key, body: { driver_id: d.id, amount_minor, reference } });
const report = async (c, date) => good(c, await c.req('GET', `/reports/day?date=${date}`, { key: c.adminKey }), 200, 'GET /reports/day');

// A finished ride, seen by the back office.
async function finished(c, { d, ...rest } = {}) {
  const who = d ?? await driver(c);
  const r = await ride(c, { at: inMin(5), ...rest });
  await accepted(c, who, r);
  await stepped(c, who, r, 'start');
  await stepped(c, who, r, 'finish');
  return { ...await see(c, r), p: r.p, d: who };
}
// A driver with 5000 or more pending, and nothing paid.
const earner = async (c) => (await finished(c, { m: 50_000 })).d;

const setTariff = (c, base_minor, per_km_minor, key = c.adminKey) => c.req('PUT', '/tariff', { key, body: { base_minor, per_km_minor } });
// Runs `fn` with other prices and puts back the usual ones, also when the test was stopped.
async function withTariff(c, base, perKm, fn) {
  try {
    const t = good(c, await setTariff(c, base, perKm), 200, 'PUT /tariff');
    eq(t.base_minor, base, 'base_minor');
    eq(t.per_km_minor, perKm, 'per_km_minor');
    await fn();
  } finally {
    await fetch(`${c.base}/tariff`, {
      method: 'PUT', signal: AbortSignal.timeout(10_000), body: JSON.stringify({ base_minor: 250, per_km_minor: 120 }),
      headers: { Authorization: `Bearer ${c.adminKey}`, 'Content-Type': 'application/json', Connection: 'close' },
    }).then((r) => r.text()).catch(() => {});
  }
}

const exam = [
  // What the rest of the brief says.
  ['people have the agreed shape', [], async (c) => {
    good(c, { ...await c.req('GET', '/health'), json: {} }, 200, 'GET /health');
    const p = await passenger(c), d = await person(c, 'driver', 6);
    ok(p.id !== undefined && p.id !== null && !sameId(p.id, d.id), 'ids');
    eq(p.name, `${c.prefix} passenger`, 'name');
    eq(p.role, 'passenger', 'role');
    eq(p.seats, null, 'seats of a passenger');
    eq(p.online, null, 'online of a passenger');
    eq(d.role, 'driver', 'role');
    eq(d.seats, 6, 'seats of a driver');
    eq(typeof d.online, 'boolean', 'type of online of a driver');
    ok(p.key !== d.key, 'each person has a key');
  }],
  ['the back office endpoints are only for the back office', [], async (c) => {
    const p = await passenger(c), d = await driver(c);
    for (const key of [null, 'not-a-key', p.key, d.key]) {
      refused(await c.req('POST', '/people', { key, body: { name: 'X', role: 'passenger' } }), 'POST /people');
      refused(await setTariff(c, 250, 120, key), 'PUT /tariff');
      refused(await pay(c, d, 2500, `${c.prefix}-no`, key), 'POST /payouts');
      refused(await c.req('GET', '/reports/day?date=2031-05-10', { key }), 'GET /reports/day');
    }
  }],
  ['a driver goes on and off duty, and nobody else does it for them', [], async (c) => {
    const d = await person(c, 'driver', 4), other = await driver(c), p = await passenger(c);
    for (const online of [true, false, true]) {
      const j = good(c, await duty(c, d, online), 200, 'PUT online');
      same(j.id, d.id, 'the person');
      eq(j.online, online, 'online');
      eq(j.seats, 4, 'seats');
    }
    refused(await duty(c, d, false, other.key), 'another driver');
    refused(await duty(c, d, false, p.key), 'a passenger');
  }],
  ['a new ride has the agreed shape and the usual fare', [], async (c) => {
    const at = dayAt(2, 11, 30);
    const r = await ride(c, { at, m: 8000, seats: 2 });
    same(r.passenger_id, r.p.id, 'passenger_id');
    eq(r.driver_id, null, 'driver_id');
    eq(r.status, 'searching', 'status');
    eq(r.pickup, 'Main Square 1', 'pickup');
    eq(r.dropoff, 'Station Road 9', 'dropoff');
    eq(r.distance_m, 8000, 'distance_m');
    eq(r.seats, 2, 'seats');
    eq(Date.parse(r.pickup_at), Date.parse(at), 'pickup_at');
    eq(r.fare_minor, 1210, 'fare_minor');
    eq(r.to_pay_minor, 0, 'to_pay_minor');
    ok('driver_share_minor' in r, 'driver_share_minor is there');
  }],
  ['new prices are for the rides asked for after them', [], (c) => withTariff(c, 300, 100, async () => {
    eq((await ride(c, { m: 10_000 })).fare_minor, 1300, 'fare_minor');
  })],
  ['only a passenger asks for rides', [], async (c) => {
    const d = await driver(c);
    refused(await ask(c, d), 'a driver');
    refused(await ask(c, {}), 'nobody');
  }],
  ['each one lists their own rides', [], async (c) => {
    const d = await driver(c), idle = await driver(c);
    const a = await ride(c), b = await ride(c);
    await accepted(c, d, a);
    eq(ids(...await myRides(c, a.p)), ids(a), 'rides of the first passenger');
    eq(ids(...await myRides(c, b.p)), ids(b), 'rides of the second passenger');
    eq(ids(...await myRides(c, d)), ids(a), 'rides of the driver');
    eq((await myRides(c, idle)).length, 0, 'rides of the other driver');
    good(c, await cancel(c, a.p, a), 200, 'cancel');
    eq((await myRides(c, a.p))[0]?.status, 'cancelled', 'a cancelled ride is in the list');
  }],
  ['a ride is seen by its passenger, its driver and the back office', [], async (c) => {
    const d = await driver(c), other = await driver(c), p = await passenger(c), r = await ride(c);
    await accepted(c, d, r);
    for (const key of [r.p.key, d.key, c.adminKey]) {
      const j = await see(c, r, key);
      same(j.id, r.id, 'id');
      same(j.driver_id, d.id, 'driver_id');
      eq(j.status, 'accepted', 'status');
      eq(j.dropoff, 'Station Road 9', 'dropoff');
    }
    for (const key of [other.key, p.key, undefined]) refused(await c.req('GET', `/rides/${r.id}`, { key }), 'a stranger');
  }],
  ['a ride is on offer to all until one driver accepts it', [], async (c) => {
    const d = await driver(c), other = await driver(c), r = await ride(c);
    ok(holds(await offers(c, d), r) && holds(await offers(c, other), r), 'both drivers have the offer');
    refused(await c.req('GET', '/offers', { key: r.p.key }), 'offers of a passenger');
    refused(await accept(c, r.p, r), 'a passenger who accepts');
    const j = await accepted(c, d, r);
    eq(j.status, 'accepted', 'status');
    same(j.driver_id, d.id, 'driver_id');
    ok(!holds(await offers(c, other), r), 'an accepted ride is not on offer');
    refused(await accept(c, other, r), 'a second driver, later');
    same((await see(c, r)).driver_id, d.id, 'driver_id at the end');
  }],
  ['a ride starts, finishes and is paid', [], async (c) => {
    const d = await driver(c), other = await driver(c), r = await ride(c, { at: inMin(5) });
    await accepted(c, d, r);
    refused(await step(c, d, r, 'finish'), 'finishing before the start');
    refused(await step(c, other, r, 'start'), 'the start by another driver');
    refused(await step(c, r.p, r, 'start'), 'the start by the passenger');
    const s = await stepped(c, d, r, 'start');
    eq(s.status, 'started', 'status');
    eq(s.to_pay_minor, 0, 'to_pay_minor of a started ride');
    const f = await stepped(c, d, r, 'finish');
    eq(f.status, 'finished', 'status');
    ok(f.fare_minor > 0, 'fare_minor');
    eq(f.to_pay_minor, f.fare_minor, 'to_pay_minor');
    near(f.driver_share_minor, f.to_pay_minor * 0.8, 'driver_share_minor');
  }],
  ['a passenger cancels a ride that nobody has accepted', [], async (c) => {
    const d = await driver(c), p = await passenger(c), r = await ride(c);
    refused(await cancel(c, p, r), 'another passenger');
    refused(await cancel(c, d, r), 'a driver without the ride');
    const j = good(c, await cancel(c, r.p, r), 200, 'cancel');
    eq(j.status, 'cancelled', 'status');
    eq(j.to_pay_minor, 0, 'to_pay_minor');
    ok(!holds(await offers(c, d), r), 'a cancelled ride is not on offer');
    refused(await accept(c, d, r), 'accepting a cancelled ride');
  }],
  ['the account adds up the rides and the payouts of the driver', [], async (c) => {
    const d = await driver(c), other = await driver(c);
    const empty = await account(c, d, d.key);
    for (const f of ['rides', 'earned_minor', 'paid_minor', 'pending_minor']) eq(empty[f], 0, f);
    const a = await finished(c, { d, m: 20_000 }), b = await finished(c, { d, m: 30_000 });
    const earned = a.driver_share_minor + b.driver_share_minor;
    good(c, await pay(c, d, 2500, `${c.prefix}-1`), 201, 'POST /payouts');
    for (const key of [d.key, c.adminKey]) {
      const j = await account(c, d, key);
      same(j.driver_id, d.id, 'driver_id');
      eq(j.rides, 2, 'rides');
      eq(j.earned_minor, earned, 'earned_minor');
      eq(j.paid_minor, 2500, 'paid_minor');
      eq(j.pending_minor, earned - 2500, 'pending_minor');
      eq(j.payouts?.length, 1, 'payouts');
    }
    for (const key of [other.key, a.p.key, undefined]) refused(await c.req('GET', `/drivers/${d.id}/account`, { key }), 'a stranger');
  }],
  ['a payout has the agreed shape', [], async (c) => {
    const d = await earner(c);
    const j = good(c, await pay(c, d, 3000, `${c.prefix}-1`), 201, 'POST /payouts');
    ok(j.id !== undefined && j.id !== null, 'id');
    same(j.driver_id, d.id, 'driver_id');
    eq(j.amount_minor, 3000, 'amount_minor');
    eq(j.reference, `${c.prefix}-1`, 'reference');
    ok(Math.abs(Date.parse(j.paid_at) - Date.now()) < 10 * MIN, 'paid_at is now');
    const row = (await account(c, d)).payouts?.[0];
    same(row?.id, j.id, 'the payout in the account');
    eq(row.amount_minor, 3000, 'amount_minor in the account');
  }],
  ['the report adds up the rides of the day', [], async (c) => {
    await sameDay();
    const at = soonToday(), date = at.slice(0, 10);
    const before = await report(c, date);
    eq(before.date, date, 'date');
    const a = await finished(c, { at, m: 9000 }), b = await finished(c, { at, m: 14_000 });
    await ride(c, { at });
    const after = await report(c, date);
    const grown = (f) => intField(after, f, 'report') - intField(before, f, 'report');
    const pays = a.to_pay_minor + b.to_pay_minor, shares = a.driver_share_minor + b.driver_share_minor;
    eq(grown('rides'), 2, 'rides');
    eq(grown('to_pay_minor'), pays, 'to_pay_minor');
    eq(grown('driver_share_minor'), shares, 'driver_share_minor');
    eq(grown('company_minor'), pays - shares, 'company_minor');
  }, 130_000],

  // One rule each.
  ['no pickup in the past', ['r01'], async (c) => {
    refused(await ask(c, await passenger(c), { at: iso(Date.now() - HOUR) }), 'an hour ago');
    refused(await ask(c, await passenger(c), { at: iso(Date.now() - 2 * DAY) }), 'two days ago');
  }],
  ['no pickup more than 7 days ahead', ['r01'], async (c) => {
    await ride(c, { at: iso(Date.now() + 7 * DAY - HOUR) });
    refused(await ask(c, await passenger(c), { at: iso(Date.now() + 7 * DAY + HOUR) }), '7 days and an hour ahead');
  }],
  ['the shortest ride', ['r02'], async (c) => {
    await ride(c, { m: 500 });
    refused(await ask(c, await passenger(c), { m: 499 }), '499 metres');
  }],
  ['the longest ride', ['r02'], async (c) => {
    await ride(c, { m: 60_000 });
    refused(await ask(c, await passenger(c), { m: 60_001 }), '60001 metres');
  }],
  ['three rides searching and no more', ['r03'], async (c) => {
    const p = await passenger(c);
    const a = await ride(c, { p, at: dayAt(2) });
    await ride(c, { p, at: dayAt(3) });
    await ride(c, { p, at: dayAt(4) });
    refused(await ask(c, p, { at: dayAt(5) }), 'the fourth ride');
    good(c, await cancel(c, p, a), 200, 'cancel');
    await ride(c, { p, at: dayAt(5) });
  }],
  ['accepted and started rides count too', ['r03'], async (c) => {
    const p = await passenger(c), d = await driver(c), e = await driver(c);
    const a = await ride(c, { p, at: inMin(5) }), b = await ride(c, { p, at: dayAt(3) });
    await accepted(c, d, a);
    await stepped(c, d, a, 'start');
    await accepted(c, e, b);
    await ride(c, { p, at: dayAt(4) });
    refused(await ask(c, p, { at: dayAt(5) }), 'the fourth ride');
  }],
  ['the same key gives the same ride', ['r04'], async (c) => {
    const p = await passenger(c), other = await passenger(c), key = randomUUID(), at = dayAt(3);
    const a = await ride(c, { p, key, at }), b = await ride(c, { p, key, at });
    same(b.id, a.id, 'the repeated ride');
    eq((await myRides(c, p)).length, 1, 'rides of the passenger');
    ok(!sameId((await ride(c, { p: other, key, at })).id, a.id), 'the key of another passenger is another ride');
  }],
  ['the list of rides has the latest pickup first', ['r05'], async (c) => {
    const p = await passenger(c), d = await driver(c), made = [];
    for (const day of [3, 4, 2]) made.push(await ride(c, { p, at: dayAt(day) }));
    const right = ids(made[1], made[0], made[2]);
    eq(ids(...await myRides(c, p)), right, 'rides of the passenger');
    for (const r of made) await accepted(c, d, r);
    eq(ids(...await myRides(c, d)), right, 'rides of the driver');
  }],
  ['a new driver is off duty', ['r06'], async (c) => {
    eq((await person(c, 'driver', 4)).online, false, 'online');
  }],
  ['off duty there are no offers and no accepting', ['r07'], async (c) => {
    const d = await driver(c), r = await ride(c);
    good(c, await duty(c, d, false), 200, 'going off duty');
    ok(!holds(await offers(c, d), r), 'no offer off duty');
    refused(await accept(c, d, r), 'accepting off duty');
    good(c, await duty(c, d, true), 200, 'going on duty');
    await accepted(c, d, r);
  }],
  ['going off duty keeps the rides', ['r08'], async (c) => {
    const d = await driver(c), r = await ride(c, { at: inMin(5) });
    await accepted(c, d, r);
    good(c, await duty(c, d, false), 200, 'going off duty');
    const j = await see(c, r);
    eq(j.status, 'accepted', 'status');
    same(j.driver_id, d.id, 'driver_id');
    eq((await stepped(c, d, r, 'start')).status, 'started', 'status');
    eq((await stepped(c, d, r, 'finish')).status, 'finished', 'status');
  }],
  ['the people have to fit in the car', ['r09'], async (c) => {
    const d = await driver(c, 3), full = await ride(c, { seats: 3 }), big = await ride(c, { seats: 4, at: dayAt(4) });
    const mine = await offers(c, d);
    ok(holds(mine, full), 'the ride that fits is on offer');
    ok(!holds(mine, big), 'the ride that does not fit is not on offer');
    refused(await accept(c, d, big), 'accepting a ride that does not fit');
    await accepted(c, d, full);
  }],
  ['the offers have the earliest pickup first', ['r10'], async (c) => {
    const d = await driver(c), made = [];
    for (const day of [3, 4, 2]) made.push(await ride(c, { at: dayAt(day) }));
    eq(only(await offers(c, d), made), ids(made[2], made[0], made[1]), 'offers');
  }],
  ['a declined ride is only for the others', ['r11'], async (c) => {
    const d = await driver(c), other = await driver(c), r = await ride(c);
    eq(good(c, await answer(c, d, r, 'decline'), 200, 'decline').status, 'searching', 'status');
    ok(!holds(await offers(c, d), r), 'not on offer for who declined it');
    refused(await accept(c, d, r), 'accepting after declining');
    ok(holds(await offers(c, other), r), 'on offer for the others');
    await accepted(c, other, r);
  }],
  ['one ride for one driver, also at the same moment', ['r12'], async (c) => {
    const drivers = [await driver(c), await driver(c), await driver(c)];
    for (const day of [2, 3, 4, 5]) {
      const r = await ride(c, { at: dayAt(day) });
      const all = await Promise.all(drivers.map((d) => accept(c, d, r)));
      const won = drivers.filter((_, i) => all[i].status === 200);
      eq(won.length, 1, 'drivers who got the ride');
      for (const res of all) if (res.status !== 200) refused(res, 'the other drivers');
      same((await see(c, r)).driver_id, won[0].id, 'driver_id');
    }
  }],
  ['45 minutes between the rides of a driver', ['r13'], async (c) => {
    const d = await driver(c), at = (h, m) => ride(c, { at: dayAt(3, h, m) });
    const first = await at(12, 0), after = await at(12, 44), before = await at(11, 16), next = await at(12, 45), previous = await at(11, 15);
    await accepted(c, d, first);
    const mine = await offers(c, d);
    ok(!holds(mine, after) && !holds(mine, before), 'the close ones are not on offer');
    ok(holds(mine, next) && holds(mine, previous), 'the others are');
    refused(await accept(c, d, after), '44 minutes after');
    refused(await accept(c, d, before), '44 minutes before');
    await accepted(c, d, next);
    await accepted(c, d, previous);
  }],
  ['the destination is not in the offers', ['r14'], async (c) => {
    const d = await driver(c), r = await ride(c);
    const offer = (await offers(c, d)).find((x) => sameId(x.id, r.id)) ?? fail('the ride is not on offer');
    eq(offer.dropoff, null, 'dropoff in the offer');
    eq(offer.pickup, 'Main Square 1', 'pickup in the offer');
    eq((await accepted(c, d, r)).dropoff, 'Station Road 9', 'dropoff once accepted');
  }],
  ['a ride that nobody took in time', ['r15'], async (c) => {
    const p = await passenger(c), d = await driver(c);
    const r = await ride(c, { p, at: inMs(5000) });
    await sleep(Math.max(0, Date.parse(r.pickup_at) - Date.now()) + 500);
    const limit = performance.now() + 20_000; // a sound service may look at the clock every few seconds
    while ((await see(c, r)).status !== 'unserved' && performance.now() < limit) await sleep(1000);
    eq((await see(c, r)).status, 'unserved', 'status');
    ok(!holds(await offers(c, d), r), 'not on offer');
    refused(await accept(c, d, r), 'accepting it');
    refused(await cancel(c, p, r), 'cancelling it');
    eq((await see(c, r, p.key)).status, 'unserved', 'status at the end');
  }],
  ['no start more than 10 minutes early', ['r16'], async (c) => {
    const d = await driver(c), e = await driver(c), far = await ride(c, { at: inMin(12) }), close = await ride(c, { at: inMin(9) });
    await accepted(c, d, far);
    refused(await step(c, d, far, 'start'), '12 minutes before');
    eq((await see(c, far)).status, 'accepted', 'status');
    await accepted(c, e, close);
    eq((await stepped(c, e, close, 'start')).status, 'started', 'status');
  }],
  ['repeating an accept', ['r18'], async (c) => {
    const d = await driver(c), r = await ride(c, { at: inMin(5) });
    await accepted(c, d, r);
    const j = await accepted(c, d, r);
    eq(j.status, 'accepted', 'status');
    same(j.driver_id, d.id, 'driver_id');
    await stepped(c, d, r, 'start');
    eq((await accepted(c, d, r)).status, 'started', 'status after the start');
  }],
  ['repeating a start and a finish', ['r18'], async (c) => {
    const d = await driver(c), r = await ride(c, { at: inMin(5) });
    await accepted(c, d, r);
    await stepped(c, d, r, 'start');
    eq((await stepped(c, d, r, 'start')).status, 'started', 'status');
    const a = await stepped(c, d, r, 'finish'), b = await stepped(c, d, r, 'finish');
    eq(b.status, 'finished', 'status');
    eq(b.to_pay_minor, a.to_pay_minor, 'to_pay_minor');
    const j = await account(c, d);
    eq(j.rides, 1, 'rides in the account');
    eq(j.earned_minor, a.driver_share_minor, 'earned_minor');
  }],
  ['part of a kilometre costs its part', ['r19'], async (c) => {
    eq((await ride(c, { m: 7400 })).fare_minor, 1138, 'fare of 7400 metres');
    eq((await ride(c, { m: 12_750 })).fare_minor, 1780, 'fare of 12750 metres');
  }],
  ['the night is dearer from 22:00', ['r20'], async (c) => {
    eq((await ride(c, { at: dayAt(2, 21, 59) })).fare_minor, 1210, 'fare at 21:59');
    near((await ride(c, { at: dayAt(2, 22, 0) })).fare_minor, 1512.5, 'fare at 22:00');
    near((await ride(c, { at: dayAt(3, 23, 40) })).fare_minor, 1512.5, 'fare at 23:40');
  }],
  ['the night is dearer until 06:00', ['r20'], async (c) => {
    near((await ride(c, { at: dayAt(3, 0, 20) })).fare_minor, 1512.5, 'fare at 00:20');
    near((await ride(c, { at: dayAt(2, 5, 59) })).fare_minor, 1512.5, 'fare at 05:59');
    eq((await ride(c, { at: dayAt(2, 6, 0) })).fare_minor, 1210, 'fare at 06:00');
  }],
  ['the discount after 5 finished rides', ['r21'], async (c) => {
    const p = await passenger(c);
    for (let n = 0; n < 4; n++) await finished(c, { p });
    eq((await ride(c, { p, m: 10_000 })).fare_minor, 1450, 'fare with 4 finished rides');
    await finished(c, { p });
    eq((await ride(c, { p, m: 10_000 })).fare_minor, 1305, 'fare with 5 finished rides');
  }],
  ['the lowest fare', ['r22'], async (c) => {
    eq((await ride(c, { m: 1000 })).fare_minor, 500, 'fare of 1 kilometre');
    eq((await ride(c, { m: 3000 })).fare_minor, 610, 'fare of 3 kilometres');
  }],
  ['the lowest fare comes after the rest of the calculation', ['r22'], async (c) => {
    eq((await ride(c, { m: 1000, at: dayAt(2, 23, 0) })).fare_minor, 500, 'fare of 1 kilometre at night');
  }],
  // The two fares leave a part that has to go up and one that has to go down, by day and by night.
  ['the part of the driver goes up to the nearest cent', ['r23'], (c) => withTariff(c, 201, 120, async () => {
    const r = await finished(c, { m: 10_000 });
    eq(r.driver_share_minor, Math.floor((r.to_pay_minor * 8 + 5) / 10), `driver_share_minor of ${r.to_pay_minor}`);
  })],
  ['the part of the driver goes down to the nearest cent', ['r23'], (c) => withTariff(c, 219, 120, async () => {
    const r = await finished(c, { m: 10_000 });
    eq(r.driver_share_minor, Math.floor((r.to_pay_minor * 8 + 5) / 10), `driver_share_minor of ${r.to_pay_minor}`);
  })],
  ['the rides already asked for keep their fare', ['r24'], async (c) => {
    const d = await driver(c), later = await ride(c, { m: 10_000 }), now = await ride(c, { m: 10_000, at: inMin(5) });
    await accepted(c, d, now);
    await withTariff(c, 900, 300, async () => {
      eq((await see(c, later)).fare_minor, later.fare_minor, 'fare of the ride that waits');
      await stepped(c, d, now, 'start');
      const j = await stepped(c, d, now, 'finish');
      eq(j.fare_minor, now.fare_minor, 'fare of the finished ride');
      eq(j.to_pay_minor, now.fare_minor, 'to_pay_minor of the finished ride');
    });
  }],
  ['nobody cancels a started ride', ['r25'], async (c) => {
    for (const byDriver of [false, true]) {
      const d = await driver(c), r = await ride(c, { at: inMin(5) });
      await accepted(c, d, r);
      await stepped(c, d, r, 'start');
      refused(await cancel(c, byDriver ? d : r.p, r), `cancel by the ${byDriver ? 'driver' : 'passenger'}`);
      const j = await see(c, r);
      eq(j.status, 'started', 'status');
      eq(j.to_pay_minor, 0, 'to_pay_minor');
    }
  }],
  ['a late cancellation costs 40% of the fare', ['r26'], async (c) => {
    const d = await driver(c), r = await ride(c, { at: inMin(13) });
    await accepted(c, d, r);
    const j = good(c, await cancel(c, r.p, r), 200, 'cancel');
    eq(j.status, 'cancelled', 'status');
    near(j.to_pay_minor, r.fare_minor * 0.4, 'to_pay_minor');
    near((await see(c, r)).driver_share_minor, j.to_pay_minor * 0.8, 'driver_share_minor');
  }],
  ['an early cancellation is free, and so is one without a driver', ['r26'], async (c) => {
    const d = await driver(c), early = await ride(c, { at: inMin(18) }), alone = await ride(c, { at: inMin(8) });
    await accepted(c, d, early);
    for (const r of [early, alone]) {
      const j = good(c, await cancel(c, r.p, r), 200, 'cancel');
      eq(j.status, 'cancelled', 'status');
      eq(j.to_pay_minor, 0, 'to_pay_minor');
      eq((await see(c, r)).driver_share_minor, 0, 'driver_share_minor');
    }
  }],
  ['a late cancellation is in the account and in the report', ['r26'], async (c) => {
    await sameDay();
    const at = soonToday(), date = at.slice(0, 10), before = await report(c, date);
    const d = await driver(c), r = await ride(c, { at, m: 20_000 });
    await accepted(c, d, r);
    good(c, await cancel(c, r.p, r), 200, 'cancel');
    const j = await see(c, r), a = await account(c, d), after = await report(c, date);
    ok(j.to_pay_minor > 0 && j.driver_share_minor > 0, 'something is paid');
    eq(a.rides, 0, 'finished rides in the account');
    eq(a.earned_minor, j.driver_share_minor, 'earned_minor');
    eq(after.rides - before.rides, 0, 'finished rides in the report');
    eq(after.to_pay_minor - before.to_pay_minor, j.to_pay_minor, 'to_pay_minor in the report');
    eq(after.driver_share_minor - before.driver_share_minor, j.driver_share_minor, 'driver_share_minor in the report');
  }, 130_000],
  ['a ride that its driver cancels is for another one', ['r27'], async (c) => {
    const d = await driver(c), other = await driver(c), r = await ride(c);
    await accepted(c, d, r);
    good(c, await cancel(c, d, r), 200, 'cancel');
    const j = await see(c, r);
    eq(j.status, 'searching', 'status');
    eq(j.driver_id, null, 'driver_id');
    eq(j.to_pay_minor, 0, 'to_pay_minor');
    ok(!holds(await offers(c, d), r), 'not on offer for who cancelled it');
    refused(await accept(c, d, r), 'accepting it again');
    ok(holds(await offers(c, other), r), 'on offer for the others');
    same((await accepted(c, other, r)).driver_id, other.id, 'driver_id at the end');
  }],
  ['three cancellations in a day are enough', ['r28'], async (c) => {
    await sameDay();
    const d = await driver(c);
    for (const day of [2, 3, 4]) {
      const r = await ride(c, { at: dayAt(day) });
      await accepted(c, d, r);
      good(c, await cancel(c, d, r), 200, 'cancel');
    }
    const r = await ride(c, { at: dayAt(5) });
    ok(!holds(await offers(c, d), r), 'no more offers today');
    refused(await accept(c, d, r), 'accepting after 3 cancellations');
  }, 130_000],
  ['cancelling again changes nothing', ['r29'], async (c) => {
    const d = await driver(c), r = await ride(c), taken = await ride(c);
    await accepted(c, d, taken);
    for (const x of [r, taken]) {
      for (let n = 0; n < 3; n++) {
        const j = good(c, await cancel(c, x.p, x), 200, 'cancel');
        same(j.id, x.id, 'id');
        eq(j.status, 'cancelled', 'status');
        eq(j.to_pay_minor, 0, 'to_pay_minor');
      }
    }
  }],
  ['passengers do not see the part of the driver', ['r30'], async (c) => {
    const asked = await ride(c);
    eq(asked.driver_share_minor, null, 'in a new ride');
    const r = await finished(c);
    ok(r.driver_share_minor > 0, 'the back office sees it');
    ok((await see(c, r, r.d.key)).driver_share_minor > 0, 'the driver sees it');
    eq((await see(c, r, r.p.key)).driver_share_minor, null, 'in a finished ride');
    eq((await myRides(c, r.p))[0]?.driver_share_minor, null, 'in the list');
  }],
  ['no payout over what is pending', ['r31'], async (c) => {
    const d = await earner(c), { pending_minor } = await account(c, d);
    refused(await pay(c, d, pending_minor + 1, `${c.prefix}-1`), 'one cent over');
    good(c, await pay(c, d, pending_minor - 2500, `${c.prefix}-2`), 201, 'a part');
    refused(await pay(c, d, 2600, `${c.prefix}-3`), 'over the rest');
    good(c, await pay(c, d, 2500, `${c.prefix}-4`), 201, 'the rest');
    eq((await account(c, d)).pending_minor, 0, 'pending_minor');
  }],
  ['no payouts over what is pending at the same moment', ['r31'], async (c) => {
    const d = await earner(c), { pending_minor } = await account(c, d);
    const all = await Promise.all([1, 2, 3, 4].map((n) => pay(c, d, pending_minor - 100, `${c.prefix}-${n}`)));
    eq(all.filter((r) => r.status === 201).length, 1, 'payouts that worked');
    eq((await account(c, d)).pending_minor, 100, 'pending_minor');
  }],
  ['the smallest payout', ['r32'], async (c) => {
    const d = await earner(c);
    refused(await pay(c, d, 1999, `${c.prefix}-1`), '1999');
    good(c, await pay(c, d, 2000, `${c.prefix}-2`), 201, '2000');
    eq((await account(c, d)).paid_minor, 2000, 'paid_minor');
  }],
  ['a reference is one payout', ['r33'], async (c) => {
    const d = await earner(c), reference = `${c.prefix}-1`;
    const a = good(c, await pay(c, d, 2000, reference), 201, 'POST /payouts');
    const again = await pay(c, d, 2000, reference);
    ok([200, 201].includes(again.status), `the repeated payout works, got ${again.status}`);
    same(again.json?.id, a.id, 'the repeated payout');
    const j = await account(c, d);
    eq(j.paid_minor, 2000, 'paid_minor');
    eq(j.payouts?.length, 1, 'payouts');
  }],
  ['the account has the newest payout first', ['r34'], async (c) => {
    const d = await earner(c);
    const a = good(c, await pay(c, d, 2400, `${c.prefix}-1`), 201, 'POST /payouts');
    await sleep(1100);
    const b = good(c, await pay(c, d, 2300, `${c.prefix}-2`), 201, 'POST /payouts');
    eq(ids(...(await account(c, d)).payouts ?? []), ids(b, a), 'payouts');
  }],

  // More than one rule.
  ['half a cent goes up', ['r20', 'r23'], async (c) => {
    eq((await ride(c, { at: dayAt(2, 23, 0), m: 8000 })).fare_minor, 1513, 'fare of 8 kilometres at night');
  }],
];

export const tests = exam.map(([name, rules, fn, timeoutMs], i) => ({ id: `t${String(i + 1).padStart(2, '0')}`, name, rules, fn, ...(timeoutMs ? { timeoutMs } : {}) }));
