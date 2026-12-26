// The second exam of the rides service: what the brief takes for granted and any sound service in production does.
// Black-box HTTP tests. Each one makes its own people and rides, so they pass in any order, more than once on the same
// service, and after judge.mjs. Where the brief leaves freedom every sound answer is good: what counts is the state at
// the end, read by the API. A ride that has to start is picked up in a few minutes, by day or by night, so those tests
// compare with the fare that the service gave and not with a number.
import { randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const HUGE = 1e30;
// Milliseconds from one kind of calls to the other that meets it, one for each round, because services take different times.
// Below zero the cancellation goes first.
const WAITS = [-16, -6, -2, 0, 4, 10, 20];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const inMs = (ms) => iso(Math.ceil((Date.now() + ms) / 1000) * 1000);
const inMin = (n) => inMs(n * MIN);
// A time of the day, `days` days after today. With 2 to 5 days it is far from every limit.
const dayAt = (days, hour = 12, minute = 0) => iso((Math.floor(Date.now() / DAY) + days) * DAY + hour * HOUR + minute * MIN);
const some = (n, fn) => Promise.all(Array.from({ length: n }, (_, i) => fn(i)));
const word = (what) => `${what} ${randomUUID()}`;

const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const alive = (res, what) => ok(res.status < 500, `${what}: got ${res.status}`);
// One of many calls at the same moment: it works, it is refused, or it is told to try again.
const settled = (all, what) => { for (const res of all) ok(res.status < 500 || res.status === 503, `${what}: got ${res.status}`); };
const worked = (res) => res.status === 200 || res.status === 201;
const near = (actual, expected, what) => ok(Number.isInteger(actual) && Math.abs(actual - expected) < 1, `${what}: expected about ${expected}, got ${JSON.stringify(actual)}`);
const same = (a, b, what) => ok(a !== undefined && a !== null && sameId(a, b), `${what}: expected id ${b}, got ${a}`);
const good = (c, res, status, what) => { c.expectStatus(res, status, what); return res.json ?? fail(`${what}: no JSON`); };

async function person(c, role, seats) {
  const body = { name: word(role), role, ...(role === 'driver' ? { seats } : {}) };
  const p = good(c, await c.req('POST', '/people', { key: c.adminKey, body }), 201, 'POST /people');
  ok(typeof p.api_key === 'string' && p.api_key !== '', 'POST /people: api_key');
  return { ...p, key: p.api_key };
}
const passenger = (c) => person(c, 'passenger');
const duty = (c, d, body, key = d.key) => c.req('PUT', `/drivers/${d.id}/online`, { key, body });
async function driver(c, seats = 4) {
  const d = await person(c, 'driver', seats);
  good(c, await duty(c, d, { online: true }), 200, 'going on duty');
  return d;
}
const trip = (more = {}) => ({ pickup: 'Main Square 1', dropoff: 'Station Road 9', distance_m: 8000, seats: 1, pickup_at: dayAt(2), ...more });
const ask = (c, p, body = trip(), key = randomUUID()) => c.req('POST', '/rides', { key: p.key, headers: { 'Idempotency-Key': key }, body });
// A new ride. Without `p` it is of a new passenger.
async function ride(c, more, p, key) {
  const who = p ?? await passenger(c);
  return { ...good(c, await ask(c, who, trip(more), key), 201, 'POST /rides'), p: who };
}
const answer = (c, d, r, body, key = d.key) => c.req('POST', `/rides/${r.id}/answer`, { key, body });
const accept = (c, d, r) => answer(c, d, r, { decision: 'accept' });
const accepted = async (c, d, r) => good(c, await accept(c, d, r), 200, 'accepting');
const step = (c, d, r, name) => c.req('POST', `/rides/${r.id}/progress`, { key: d.key, body: { step: name } });
const stepped = async (c, d, r, name) => good(c, await step(c, d, r, name), 200, name);
const cancel = (c, who, r) => c.req('POST', `/rides/${r.id}/cancel`, { key: who.key });
const see = async (c, r) => good(c, await c.req('GET', `/rides/${r.id}`, { key: c.adminKey }), 200, 'GET /rides/{id}');
const list = async (c, who, path, field) => {
  const j = good(c, await c.req('GET', path, { key: who.key }), 200, `GET ${path}`);
  return Array.isArray(j[field]) ? j[field] : fail(`GET ${path}: "${field}" must be a list`);
};
const myRides = (c, who) => list(c, who, '/rides', 'rides');
const offers = (c, d) => list(c, d, '/offers', 'offers');
const find = (rows, r) => rows.find((x) => sameId(x.id, r.id));
const account = async (c, d) => good(c, await c.req('GET', `/drivers/${d.id}/account`, { key: c.adminKey }), 200, 'GET account');
const payout = (c, body) => c.req('POST', '/payouts', { key: c.adminKey, body });
const pay = (c, d, amount_minor, reference) => payout(c, { driver_id: d.id, amount_minor, reference });
const report = async (c, date) => good(c, await c.req('GET', `/reports/day?date=${date}`, { key: c.adminKey }), 200, 'GET /reports/day');

// A ride for some minutes from now that `d` has accepted, and one that has also begun.
async function taken(c, d, minutes = 5, more = {}) {
  const r = await ride(c, { pickup_at: inMin(minutes), ...more });
  await accepted(c, d, r);
  return r;
}
async function begun(c, d, more) {
  const r = await taken(c, d, 5, more);
  await stepped(c, d, r, 'start');
  return r;
}
// A driver with more than 5000 pending, and nothing paid.
async function earner(c) {
  const d = await driver(c);
  await stepped(c, d, await begun(c, d, { distance_m: 60_000 }), 'finish');
  return d;
}
async function has(c, r, status, d, what) {
  const j = await see(c, r);
  eq(j.status, status, `${what}: status`);
  if (d) same(j.driver_id, d.id, `${what}: driver_id`); else eq(j.driver_id, null, `${what}: driver_id`);
  return j;
}
// Puts back the usual prices, also when the test was stopped.
const usualPrices = (c) => fetch(`${c.base}/tariff`, {
  method: 'PUT', signal: AbortSignal.timeout(20_000), body: JSON.stringify({ base_minor: 250, per_km_minor: 120 }),
  headers: { Authorization: `Bearer ${c.adminKey}`, 'Content-Type': 'application/json', Connection: 'close' },
}).then((r) => r.text()).catch(() => {});
const without = (body, field) => { const rest = { ...body }; delete rest[field]; return rest; };

const exam = [
  // Calls at the same moment.
  ['many new rides of one passenger at once', 'together', async (c) => {
    for (let round = 0; round < 3; round++) {
      const p = await passenger(c);
      const all = await some(8, (i) => ask(c, p, trip({ pickup_at: dayAt(2 + (i % 4), 9 + i) })));
      settled(all, 'POST /rides');
      const won = all.filter(worked).length, open = (await myRides(c, p)).filter((r) => r.status === 'searching').length;
      ok(won >= 1 && won <= 3, `rides that were given: ${won}`);
      eq(open, won, 'open rides in the list');
    }
  }],
  ['one driver accepts many rides of the same hour at once', 'together', async (c) => {
    const d = await driver(c);
    for (const day of [2, 3, 4]) {
      const rides = await some(6, (i) => ride(c, { pickup_at: dayAt(day, 12, i * 5) }));
      const all = await Promise.all(rides.map((r) => accept(c, d, r)));
      settled(all, 'accept');
      eq(all.filter(worked).length, 1, 'rides that the driver got');
      const mine = await myRides(c, d);
      eq(rides.filter((r) => find(mine, r)).length, 1, 'rides of that hour in the list of the driver');
    }
  }],
  ['drivers accept a ride while its passenger cancels it', 'together', async (c) => {
    const drivers = await some(6, () => driver(c));
    for (const [i, wait] of WAITS.entries()) {
      const r = await ride(c, { pickup_at: dayAt(2 + (i % 4), 9 + i) });
      const [stop, ...all] = await Promise.all([sleep(Math.max(0, wait)).then(() => cancel(c, r.p, r)), ...drivers.map((d) => sleep(Math.max(0, -wait)).then(() => accept(c, d, r)))]);
      settled([stop, ...all], 'accept and cancel');
      const cancelled = worked(stop), won = all.filter(worked).length;
      ok(won <= 1, `drivers who got the ride: ${won}`);
      const j = await see(c, r);
      eq(j.status, cancelled ? 'cancelled' : won ? 'accepted' : 'searching', 'status at the end');
      eq(j.to_pay_minor, 0, 'to_pay_minor');
    }
  }],
  ['a ride starts while its passenger cancels it', 'together', async (c) => {
    for (const wait of WAITS) {
      const d = await driver(c), r = await taken(c, d);
      const [starts, stops] = await Promise.all([
        sleep(Math.max(0, -wait)).then(() => some(3, () => step(c, d, r, 'start'))),
        sleep(Math.max(0, wait)).then(() => some(3, () => cancel(c, r.p, r))),
      ]);
      settled([...starts, ...stops], 'start and cancel');
      const started = starts.some(worked), cancelled = stops.some(worked);
      ok(started !== cancelled, `one of the two works: start ${started}, cancel ${cancelled}`);
      const j = await see(c, r);
      eq(j.status, started ? 'started' : 'cancelled', 'status at the end');
      near(j.to_pay_minor, started ? 0 : r.fare_minor * 0.4, 'to_pay_minor');
      eq((await account(c, d)).earned_minor, j.driver_share_minor, 'earned_minor');
    }
  }],
  ['a ride is finished many times at once', 'together', async (c) => {
    const d = await driver(c);
    let earned = 0;
    for (let n = 1; n <= 3; n++) {
      const r = await begun(c, d);
      const all = await some(8, () => step(c, d, r, 'finish'));
      settled(all, 'finish');
      ok(all.some(worked), 'one of them works');
      const j = await has(c, r, 'finished', d, 'at the end');
      eq(j.to_pay_minor, r.fare_minor, 'to_pay_minor');
      earned += j.driver_share_minor;
      const a = await account(c, d);
      eq(a.rides, n, 'rides in the account');
      eq(a.earned_minor, earned, 'earned_minor');
      eq(a.pending_minor, earned, 'pending_minor');
    }
  }],
  ['a driver cancels one ride many times at once', 'together', async (c) => {
    for (let round = 0; round < 3; round++) {
      const d = await driver(c), [r, next] = await some(2, (i) => ride(c, { pickup_at: dayAt(2 + i) }));
      await accepted(c, d, r);
      const all = await some(8, () => cancel(c, d, r));
      settled(all, 'cancel');
      ok(all.some(worked), 'one of them works');
      await has(c, r, 'searching', null, 'at the end');
      eq((await accepted(c, d, next)).status, 'accepted', 'another ride after one cancellation');
    }
  }],
  ['the passenger and the driver cancel at once', 'together', async (c) => {
    for (let round = 0; round < 4; round++) {
      const d = await driver(c), r = await taken(c, d, 8);
      const order = round % 2 ? [d, r.p, d, r.p, d, r.p] : [r.p, d, r.p, d, r.p, d];
      const all = await Promise.all(order.map((who) => cancel(c, who, r)));
      settled(all, 'cancel');
      ok(all.some(worked), 'one of them works');
      const j = await see(c, r), byPassenger = all.some((res, i) => order[i] !== d && worked(res));
      eq(j.status, byPassenger ? 'cancelled' : 'searching', 'status at the end');
      // The passenger pays only if the ride still had its driver, and then that driver earns the part.
      if (j.to_pay_minor !== 0) near(j.to_pay_minor, r.fare_minor * 0.4, 'to_pay_minor');
      eq((await account(c, d)).earned_minor, j.driver_share_minor, 'earned_minor');
    }
  }],
  ['many drivers finish rides of the same day at once', 'together', async (c) => {
    const pickup_at = inMin(6), date = pickup_at.slice(0, 10);
    const drivers = await some(8, () => driver(c));
    const rides = await Promise.all(drivers.map((d, i) => begun(c, d, { pickup_at, distance_m: 9000 + i * 1000 })));
    const before = await report(c, date);
    const all = await Promise.all(rides.map((r, i) => step(c, drivers[i], r, 'finish')));
    settled(all, 'finish');
    for (const [i, res] of all.entries()) if (!worked(res)) await stepped(c, drivers[i], rides[i], 'finish');
    const after = await report(c, date), seen = await Promise.all(rides.map((r) => see(c, r)));
    const grown = (f) => intField(after, f, 'report') - intField(before, f, 'report');
    const total = (f) => seen.reduce((s, r) => s + r[f], 0);
    eq(grown('rides'), 8, 'rides');
    eq(grown('to_pay_minor'), total('to_pay_minor'), 'to_pay_minor');
    eq(grown('driver_share_minor'), total('driver_share_minor'), 'driver_share_minor');
    eq(grown('company_minor'), total('to_pay_minor') - total('driver_share_minor'), 'company_minor');
  }],
  ['one reference for two drivers at once', 'together', async (c) => {
    const two = await some(2, () => earner(c));
    for (let round = 1; round <= 2; round++) {
      const reference = word('bank');
      const all = await some(8, (i) => pay(c, two[i % 2], 2000, reference));
      settled(all, 'POST /payouts');
      ok(all.some(worked), 'one of them works');
      const rows = (await Promise.all(two.map((d) => account(c, d)))).flatMap((a) => a.payouts ?? []);
      eq(rows.filter((p) => p.reference === reference).length, 1, 'payouts with that reference');
      eq(rows.length, round, 'payouts of the two drivers');
    }
  }],

  // The same call again.
  ['a new ride sent many times at once', 'again', async (c) => {
    for (let round = 0; round < 3; round++) {
      const p = await passenger(c), key = randomUUID(), body = trip({ pickup_at: dayAt(3) });
      const all = await some(8, () => ask(c, p, body, key));
      settled(all, 'POST /rides');
      const mine = await myRides(c, p);
      eq(mine.length, 1, 'rides of the passenger');
      ok(all.some(worked), 'one of them works');
      for (const res of all.filter(worked)) same(res.json?.id, mine[0].id, 'the ride in each answer');
      same((await ride(c, body, p, key)).id, mine[0].id, 'the ride when it is sent later');
    }
  }],
  ['a payout sent many times at once', 'again', async (c) => {
    const d = await earner(c);
    for (let round = 1; round <= 2; round++) {
      const reference = word('bank');
      const all = await some(8, () => pay(c, d, 2000, reference));
      settled(all, 'POST /payouts');
      ok(all.some(worked), 'one of them works');
      const a = await account(c, d), row = a.payouts?.find((p) => p.reference === reference) ?? fail('the payout is not in the account');
      eq(a.paid_minor, 2000 * round, 'paid_minor');
      eq(a.payouts.length, round, 'payouts');
      for (const res of all.filter(worked)) same(res.json?.id, row.id, 'the payout in each answer');
    }
  }],
  ['a ride sent again when the passenger can ask for no more', 'again', async (c) => {
    const p = await passenger(c), keys = [randomUUID(), randomUUID(), randomUUID()], made = [];
    for (const [i, key] of keys.entries()) made.push(await ride(c, { pickup_at: dayAt(2 + i) }, p, key));
    const again = async (i, what) => {
      const res = await ask(c, p, trip({ pickup_at: dayAt(2 + i) }), keys[i]);
      ok(worked(res), `${what}: expected the ride that exists, got ${res.status}`);
      same(res.json?.id, made[i].id, what);
    };
    await again(2, 'the third ride again');
    good(c, await cancel(c, p, made[0]), 200, 'cancel');
    await again(0, 'the cancelled ride again');
    eq((await myRides(c, p)).length, 3, 'rides of the passenger');
  }],
  ['a payout sent again when nothing is pending', 'again', async (c) => {
    const d = await earner(c), { pending_minor } = await account(c, d), reference = word('bank');
    const a = good(c, await pay(c, d, pending_minor, reference), 201, 'POST /payouts');
    for (let n = 0; n < 2; n++) {
      const res = await pay(c, d, pending_minor, reference);
      ok(worked(res), `the same payout again: expected the one that exists, got ${res.status}`);
      same(res.json?.id, a.id, 'the same payout again');
    }
    const j = await account(c, d);
    eq(j.pending_minor, 0, 'pending_minor');
    eq(j.payouts?.length, 1, 'payouts');
  }],
  ['a cancellation sent again costs the same', 'again', async (c) => {
    const [d, e] = await some(2, () => driver(c));
    // Free when it is cancelled, and it would cost money a moment later.
    const early = await ride(c, { pickup_at: inMs(15 * MIN + 5000) });
    await accepted(c, d, early);
    const first = good(c, await cancel(c, early.p, early), 200, 'cancel');
    // One that costs money, sent many times.
    const late = await taken(c, e, 8);
    const all = await some(6, () => cancel(c, late.p, late));
    settled(all, 'cancel');
    ok(all.some(worked), 'one of them works');
    const j = await see(c, late);
    eq(j.status, 'cancelled', 'status of the late one');
    near(j.to_pay_minor, late.fare_minor * 0.4, 'to_pay_minor of the late one');
    eq((await account(c, e)).earned_minor, j.driver_share_minor, 'earned_minor for the late one');
    await sleep(Math.max(0, Date.parse(early.pickup_at) - 15 * MIN - Date.now()) + 1000);
    good(c, await cancel(c, early.p, early), 200, 'cancel again');
    const k = await see(c, early);
    eq(k.status, 'cancelled', 'status of the early one');
    eq(k.to_pay_minor, first.to_pay_minor, 'to_pay_minor of the early one');
    eq((await account(c, d)).earned_minor, k.driver_share_minor, 'earned_minor for the early one');
  }],

  // What belongs to others.
  ['without a good key nothing is shown and nothing changes', 'others', async (c) => {
    const d = await driver(c), r = await taken(c, d), free = await ride(c);
    for (const key of [null, 'not-a-key', d.key.slice(0, -1), String(d.id), 'undefined']) {
      const what = 'a call without a good key';
      refused(await c.req('GET', '/rides', { key }), what);
      refused(await c.req('GET', '/offers', { key }), what);
      refused(await duty(c, d, { online: false }, key), what);
      refused(await answer(c, d, free, { decision: 'accept' }, key), what);
      refused(await step(c, { key }, r, 'start'), what);
      refused(await cancel(c, { key }, r), what);
    }
    await has(c, r, 'accepted', d, 'the accepted ride');
    await has(c, free, 'searching', null, 'the other ride');
    ok(find(await offers(c, d), free), 'the driver is still on duty');
  }],
  ['nobody touches the ride of others', 'others', async (c) => {
    const [d, e] = await some(2, () => driver(c)), q = await passenger(c), r = await taken(c, d);
    refused(await cancel(c, e, r), 'cancel by another driver');
    refused(await cancel(c, q, r), 'cancel by another passenger');
    await has(c, r, 'accepted', d, 'before the start');
    await stepped(c, d, r, 'start');
    refused(await step(c, e, r, 'finish'), 'finish by another driver');
    refused(await step(c, q, r, 'finish'), 'finish by another passenger');
    refused(await step(c, r.p, r, 'finish'), 'finish by its passenger');
    eq((await has(c, r, 'started', d, 'before the finish')).to_pay_minor, 0, 'to_pay_minor');
    eq((await stepped(c, d, r, 'finish')).status, 'finished', 'status');
    eq((await account(c, e)).earned_minor, 0, 'earned_minor of the other driver');
  }],
  ['a driver who left a ride does not touch it any more', 'others', async (c) => {
    const [d, e] = await some(2, () => driver(c)), r = await taken(c, d);
    good(c, await cancel(c, d, r), 200, 'cancel');
    refused(await step(c, d, r, 'start'), 'start by the first driver');
    await accepted(c, e, r);
    alive(await cancel(c, d, r), 'the first driver cancels again');
    refused(await step(c, d, r, 'start'), 'start by the first driver, later');
    await has(c, r, 'accepted', e, 'with the second driver');
    await stepped(c, e, r, 'start');
    refused(await step(c, d, r, 'finish'), 'finish by the first driver');
    await has(c, r, 'started', e, 'on the road');
    const j = await stepped(c, e, r, 'finish');
    eq((await account(c, d)).earned_minor, 0, 'earned_minor of the first driver');
    eq((await account(c, e)).earned_minor, j.driver_share_minor, 'earned_minor of the second driver');
  }],
  ['a body does not decide what the service decides', 'others', async (c) => {
    const [p, q] = await some(2, () => passenger(c)), [d, e] = await some(2, () => driver(c));
    // A service can refuse the fields that it does not know, or leave them out.
    const res = await ask(c, p, trip({ passenger_id: q.id, driver_id: d.id, status: 'finished', fare_minor: 1, to_pay_minor: 1, driver_share_minor: 90_000 }));
    alive(res, 'a ride with other fields');
    eq((await myRides(c, q)).length, 0, 'rides of the other passenger');
    eq((await myRides(c, p)).length, worked(res) ? 1 : 0, 'rides of the passenger');
    if (worked(res)) {
      const j = await has(c, res.json, 'searching', null, 'the ride');
      same(j.passenger_id, p.id, 'passenger_id');
      eq(j.fare_minor, 1210, 'fare_minor');
      eq(j.to_pay_minor, 0, 'to_pay_minor');
    }
    eq((await account(c, d)).earned_minor, 0, 'earned_minor');
    const r = await ride(c), wide = await ride(c, { seats: 5 });
    const took = await answer(c, d, r, { decision: 'accept', driver_id: e.id });
    alive(took, 'an answer with other fields');
    await has(c, r, worked(took) ? 'accepted' : 'searching', worked(took) ? d : null, 'the ride');
    alive(await duty(c, d, { online: true, seats: 40 }), 'online with other fields');
    const j = good(c, await duty(c, d, { online: true }), 200, 'PUT online');
    eq(j.seats, 4, 'seats of the driver');
    ok(!find(await offers(c, d), wide), 'the ride for five is not for a car of four');
  }],
  ['the destination is only for who took the ride', 'others', async (c) => {
    const [d, e, f] = await some(3, () => driver(c)), small = await driver(c, 1);
    const dropoff = word('Mill Lane'), r = await ride(c, { dropoff, seats: 2 });
    const hidden = (res, what) => { alive(res, what); ok(!res.text.includes(dropoff), `${what}: it shows the destination`); };
    const look = (who) => c.req('GET', `/rides/${r.id}`, { key: who.key });
    hidden(await look(d), 'GET /rides/{id} before accepting');
    hidden(await answer(c, e, r, { decision: 'decline' }), 'decline');
    hidden(await accept(c, small, r), 'an accept that is refused');
    eq((await accepted(c, d, r)).dropoff, dropoff, 'dropoff for who accepted');
    hidden(await accept(c, f, r), 'an accept that is late');
    hidden(await look(f), 'GET /rides/{id} of the ride of another');
    good(c, await cancel(c, d, r), 200, 'cancel');
    const offer = await c.req('GET', '/offers', { key: f.key });
    ok(find(offer.json?.offers ?? [], r), 'the ride is on offer again');
    hidden(offer, 'the offers after a driver left the ride');
  }],
  ['the passenger never sees the part of the driver', 'others', async (c) => {
    const d = await driver(c), p = await passenger(c), key = randomUUID(), body = trip({ pickup_at: inMin(8) });
    const r = await ride(c, body, p, key);
    await accepted(c, d, r);
    for (const what of ['cancel', 'cancel again']) {
      const j = good(c, await cancel(c, p, r), 200, what);
      ok(j.to_pay_minor > 0, `${what}: to_pay_minor`);
      eq(j.driver_share_minor, null, `${what}: driver_share_minor`);
    }
    const again = await ask(c, p, body, key);
    ok(worked(again), `the ride sent again: got ${again.status}`);
    eq(again.json?.driver_share_minor, null, 'the ride sent again: driver_share_minor');
    ok((await see(c, r)).driver_share_minor > 0, 'the back office sees it');
  }],

  // What comes in.
  ['a new ride with bad fields', 'input', async (c) => {
    const p = await passenger(c), day = dayAt(2).slice(0, 10);
    const bad = [
      ...[8000.5, -8000, 'far', null, {}, true, HUGE].map((v) => ({ ...trip(), distance_m: v })),
      ...[1.5, 0, -2, 'two', {}, HUGE].map((v) => ({ ...trip(), seats: v })),
      ...['tomorrow', `${day}T25:61:00Z`, '2031-02-30T12:00:00Z', null, {}].map((v) => ({ ...trip(), pickup_at: v })),
      ...['pickup', 'dropoff', 'distance_m', 'pickup_at'].map((f) => without(trip(), f)),
      { ...trip(), pickup: null }, { ...trip(), dropoff: {} },
    ];
    for (const body of bad) refused(await ask(c, p, body), JSON.stringify(body));
    eq((await myRides(c, p)).length, 0, 'rides of the passenger');
    eq((await ride(c, {}, p)).fare_minor, 1210, 'fare of a good ride');
  }],
  ['a body that is not what it should be', 'input', async (c) => {
    const [d, p] = await Promise.all([driver(c), passenger(c)]), r = await begun(c, d), free = await ride(c);
    const calls = [
      ['POST', '/people', c.adminKey], ['PUT', '/tariff', c.adminKey], ['POST', '/payouts', c.adminKey], ['POST', '/rides', p.key],
      ['PUT', `/drivers/${d.id}/online`, d.key], ['POST', `/rides/${free.id}/answer`, d.key], ['POST', `/rides/${r.id}/progress`, d.key],
    ];
    try {
      for (const [method, path, key] of calls) {
        for (const raw of ['{"name": "Ann", ', 'hello', '[]', 'null']) {
          refused(await c.req(method, path, { key, raw, headers: { 'Idempotency-Key': randomUUID() } }), `${method} ${path} with ${raw}`);
        }
      }
      eq((await myRides(c, p)).length, 0, 'rides of the passenger');
      await has(c, r, 'started', d, 'the started ride');
      ok(find(await offers(c, d), free), 'the driver is on duty and the ride is on offer');
      eq((await ride(c)).fare_minor, 1210, 'fare of a good ride');
    } finally { await usualPrices(c); }
  }],
  ['ids and days that are not ids nor days', 'input', async (c) => {
    const d = await driver(c), p = await passenger(c);
    for (const text of ['abc', '-1', '99999999999999999999999', "x' OR '1'='1", '00000000-0000-0000-0000-000000000000']) {
      const id = encodeURIComponent(text), r = { id };
      refused(await c.req('GET', `/rides/${id}`, { key: c.adminKey }), `ride ${text}`);
      refused(await c.req('GET', `/drivers/${id}/account`, { key: c.adminKey }), `account ${text}`);
      refused(await accept(c, d, r), `accept ${text}`);
      refused(await step(c, d, r, 'start'), `start ${text}`);
      refused(await cancel(c, p, r), `cancel ${text}`);
    }
    for (const date of ['yesterday', '2031-13-45', "2031-05-10' OR '1'='1"]) {
      refused(await c.req('GET', `/reports/day?date=${encodeURIComponent(date)}`, { key: c.adminKey }), `report of ${date}`);
    }
    const none = await c.req('GET', '/reports/day?date=2031-02-30', { key: c.adminKey });
    alive(none, 'report of a day that does not exist');
    if (worked(none)) eq(none.json?.rides, 0, 'rides of a day that does not exist');
    alive(await c.req('GET', '/reports/day', { key: c.adminKey }), 'report without a day');
    eq((await account(c, d)).rides, 0, 'the service goes on');
  }],
  ['words that the service does not know', 'input', async (c) => {
    const d = await driver(c), off = await person(c, 'driver', 4), r = await begun(c, d), free = await ride(c);
    for (const v of ['maybe', null, {}, undefined]) {
      const what = JSON.stringify(v) ?? 'nothing';
      refused(await duty(c, d, { online: v }), `online ${what}`);
      refused(await duty(c, off, { online: v }), `online ${what}`);
      refused(await answer(c, d, free, { decision: v }), `decision ${what}`);
      refused(await step(c, d, r, v), `step ${what}`);
    }
    ok(find(await offers(c, d), free), 'the driver is on duty and the ride is on offer');
    ok(!find(await offers(c, off), free), 'the other driver is off duty');
    eq((await has(c, r, 'started', d, 'the started ride')).to_pay_minor, 0, 'to_pay_minor');
  }],
  ['prices and payouts with bad amounts', 'input', async (c) => {
    const d = await earner(c), { pending_minor } = await account(c, d);
    try {
      for (const [base_minor, per_km_minor] of [[-250, 120], [250, -120], [250.5, 120], [250, 120.5], ['cheap', 120], [250, null], [250, HUGE]]) {
        refused(await c.req('PUT', '/tariff', { key: c.adminKey, body: { base_minor, per_km_minor } }), `prices ${base_minor} and ${per_km_minor}`);
      }
      alive(await c.req('PUT', '/tariff', { key: c.adminKey, body: { base_minor: 250 } }), 'half of the prices');
      eq((await ride(c)).fare_minor, 1210, 'fare of a good ride');
    } finally { await usualPrices(c); }
    const fine = () => ({ driver_id: d.id, amount_minor: 2500, reference: word('bank') });
    const bad = [
      ...[2500.5, -2500, 'lots', null, {}, HUGE].map((v) => ({ ...fine(), amount_minor: v })),
      ...[null, {}].map((v) => ({ ...fine(), reference: v })),
      ...['abc', null, {}].map((v) => ({ ...fine(), driver_id: v })),
      ...['driver_id', 'amount_minor', 'reference'].map((f) => without(fine(), f)),
    ];
    for (const body of bad) refused(await payout(c, body), JSON.stringify(body));
    const j = await account(c, d);
    eq(j.pending_minor, pending_minor, 'pending_minor');
    eq(j.payouts?.length, 0, 'payouts');
    good(c, await payout(c, fine()), 201, 'a good payout');
  }],
  ['people with bad fields', 'input', async (c) => {
    const bad = [
      ...[null, {}, undefined].map((name) => ({ name, role: 'passenger' })),
      ...['admin', 'pilot', null, undefined].map((role) => ({ name: 'Ann', role, seats: 4 })),
      ...[0, -1, 2.5, 'many', null, undefined, HUGE].map((seats) => ({ name: 'Ann', role: 'driver', seats })),
    ];
    for (const body of bad) {
      const res = await c.req('POST', '/people', { key: c.adminKey, body });
      refused(res, JSON.stringify(body));
      ok(!res.json?.api_key, 'no key for a person who is not created');
    }
    eq((await person(c, 'driver', 4)).seats, 4, 'a good driver');
  }],
  ['quotes and signs come back as they went in', 'input', async (c) => {
    // Short, because a service can have a limit for its texts.
    const odd = () => `O'Neil "${randomUUID().slice(0, 13)}" \\ 5% <b> $1'); DROP TABLE rides;--`;
    const [name, pickup, dropoff] = [1, 2, 3].map(() => `${odd()} ñ€你`), reference = odd();
    eq(good(c, await c.req('POST', '/people', { key: c.adminKey, body: { name, role: 'passenger' } }), 201, 'POST /people').name, name, 'name');
    const r = await ride(c, { pickup, dropoff }), d = await earner(c);
    const j = (await myRides(c, r.p))[0];
    eq(j?.pickup, pickup, 'pickup');
    eq(j.dropoff, dropoff, 'dropoff');
    eq(find(await offers(c, d), r)?.pickup, pickup, 'pickup in the offer');
    const a = good(c, await pay(c, d, 2000, reference), 201, 'POST /payouts'), b = await pay(c, d, 2000, reference);
    same(b.json?.id, a.id, 'the same payout again');
    eq((await account(c, d)).payouts?.[0]?.reference, reference, 'reference');
  }],
  ['very long texts', 'input', async (c) => {
    // A service can refuse them or keep them whole.
    const long = Array.from({ length: 550 }, () => randomUUID()).join('');
    const p = await passenger(c), d = await earner(c);
    const who = await c.req('POST', '/people', { key: c.adminKey, body: { name: long, role: 'passenger' } });
    if (worked(who)) ok(who.json?.name === long, 'the name is not whole'); else refused(who, 'a long name');
    const res = await ask(c, p, trip({ pickup: long }));
    const mine = await myRides(c, p);
    if (worked(res)) ok(mine[0]?.pickup === long, 'the pickup is not whole'); else { refused(res, 'a long pickup'); eq(mine.length, 0, 'rides'); }
    const paid = await pay(c, d, 2000, long), a = await account(c, d);
    if (worked(paid)) ok(a.payouts?.[0]?.reference === long, 'the reference is not whole'); else { refused(paid, 'a long reference'); eq(a.paid_minor, 0, 'paid_minor'); }
    good(c, await pay(c, d, 2000, word('bank')), 201, 'a good payout');
  }],
];

export const tests = exam.map(([name, kind, fn], i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, name, kind, fn, timeoutMs: 120_000 }));
