// Judge of the task "dispatch" (task/dispatch.md): black-box HTTP tests written from the brief only.
// Conventions of the whole file:
// - A refusal is any 4xx. A 5xx is never a correct answer here.
// - Ids can be numbers or strings, answers can have more fields, and ties can come in any order.
// - Times are compared as instants, so 18:20:00Z and 18:20:00.000Z are the same.
// - The brief does not say whether an `at` in the future is refused, so every valid `at` here is a few days ago.
// - Reports cover the whole database, so the tests compare the report before and after.
import { randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, intField } from './lib.mjs';

// ---------- helpers ----------

const is2xx = (r) => r.status >= 200 && r.status < 300;
const is4xx = (r) => r.status >= 400 && r.status < 500;
const short = (r) => `HTTP ${r.status} with body ${String(r.text).slice(0, 200)}`;
const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);
const times = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => f(i)));

function expect(res, status, what) {
  if (res.status !== status) fail(`${what}: expected HTTP ${status}, got ${short(res)}`);
  return res.json;
}
function refused(res, what) {
  if (!is4xx(res)) fail(`${what}: expected a refusal (4xx), got ${short(res)}`);
}
function answered(res, what) {
  if (!is2xx(res) && !is4xx(res)) fail(`${what}: expected an answer or a refusal, got ${short(res)}`);
}

// The day `n` days ago (UTC). Fixed when the suite loads, so that midnight cannot fall inside a test.
const LOADED = Date.now();
const dayAgo = (n) => new Date(LOADED - n * 86400000).toISOString().slice(0, 10);
const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|\+00:00)$/;
function sameTime(actual, expected, what) {
  if (typeof actual !== 'string' || !TIME.test(actual) || Date.parse(actual) !== Date.parse(expected)) {
    fail(`${what}: expected the time ${expected}, got ${JSON.stringify(actual)}`);
  }
}
function sameId(a, b, what) {
  if (a === undefined || a === null || String(a) !== String(b)) fail(`${what}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

const url = (id) => encodeURIComponent(String(id));
const phone = () => `+346${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;

async function newCourier(ctx, name = `Courier ${ctx.prefix}`) {
  const body = { name, phone: phone() };
  const j = expect(await ctx.req('POST', '/couriers', { key: ctx.adminKey, body }), 201, 'POST /couriers');
  ok(j?.id !== undefined && j?.id !== null, 'POST /couriers: the answer must have "id"');
  ok(typeof j.api_key === 'string' && j.api_key.length > 0, 'POST /couriers: the answer must have "api_key"');
  return { id: j.id, key: j.api_key, json: j, sent: body };
}

const deliveryBody = (ctx, over = {}) => ({
  address: `Calle ${ctx.prefix} ${randomUUID().slice(0, 8)}`, distance_m: 2000, cash_minor: 0, deliver_by: '2031-05-10T18:30:00Z', ...over,
});
const postDelivery = (ctx, body, idem = randomUUID(), key = ctx.adminKey) =>
  ctx.req('POST', '/deliveries', { key, body, headers: { 'Idempotency-Key': idem } });

async function newDelivery(ctx, over = {}) {
  const j = expect(await postDelivery(ctx, deliveryBody(ctx, over)), 201, 'POST /deliveries');
  ok(j?.id !== undefined && j?.id !== null, 'POST /deliveries: the answer must have "id"');
  return j;
}

const act = (ctx, who, id, action, body) => ctx.req('POST', `/deliveries/${url(id)}/${action}`, { key: who.key ?? who, body });
const take = (ctx, c, id) => act(ctx, c, id, 'take');
const pickUp = (ctx, c, id) => act(ctx, c, id, 'pick-up');
const finish = (ctx, c, id, result, at) => act(ctx, c, id, 'finish', { result, at });
const cancel = (ctx, id) => act(ctx, ctx.adminKey, id, 'cancel');

async function readDelivery(ctx, id, key = ctx.adminKey) {
  return expect(await ctx.req('GET', `/deliveries/${url(id)}`, { key }), 200, 'GET /deliveries/{id}');
}
async function openList(ctx, key = ctx.adminKey) {
  const j = expect(await ctx.req('GET', '/deliveries/open', { key }), 200, 'GET /deliveries/open');
  ok(Array.isArray(j?.deliveries), 'GET /deliveries/open: "deliveries" must be a list');
  return j.deliveries;
}
async function account(ctx, c, key = ctx.adminKey) {
  const what = 'GET /couriers/{id}/account';
  const j = expect(await ctx.req('GET', `/couriers/${url(c.id)}/account`, { key }), 200, what);
  return { hand: intField(j, 'in_hand', what), cash: intField(j, 'cash_held_minor', what), fees: intField(j, 'fees_due_minor', what) };
}
async function accountIs(ctx, c, hand, cash, fees, what) {
  const a = await account(ctx, c);
  eq(a.hand, hand, `${what}: in_hand`);
  eq(a.cash, cash, `${what}: cash_held_minor`);
  eq(a.fees, fees, `${what}: fees_due_minor`);
}
const postSettlement = (ctx, c, counted, idem = randomUUID(), key = ctx.adminKey) =>
  ctx.req('POST', `/couriers/${url(c.id)}/settlements`, { key, body: { counted_minor: counted }, headers: { 'Idempotency-Key': idem } });
function settlementIs(j, deliveries, expected, counted, fees, what) {
  ok(j?.id !== undefined && j?.id !== null, `${what}: the answer must have "id"`);
  eq(j.deliveries, deliveries, `${what}: deliveries`);
  eq(j.expected_minor, expected, `${what}: expected_minor`);
  eq(j.counted_minor, counted, `${what}: counted_minor`);
  eq(j.difference_minor, counted - expected, `${what}: difference_minor`);
  eq(j.fees_minor, fees, `${what}: fees_minor`);
}
const REPORT = ['delivered', 'late', 'failed', 'cash_minor', 'fees_minor'];
async function report(ctx, date) {
  const what = `GET /reports/day?date=${date}`;
  const j = expect(await ctx.req('GET', `/reports/day?date=${date}`, { key: ctx.adminKey }), 200, what);
  eq(j?.date, date, `${what}: date`);
  return Object.fromEntries(REPORT.map((f) => [f, intField(j, f, what)]));
}
async function reportGrew(ctx, date, before, grown, what) {
  const now = await report(ctx, date);
  for (const f of REPORT) eq(now[f] - before[f], grown[f] ?? 0, `${what}: growth of "${f}" in the report of ${date}`);
}

// Creates a delivery and takes it as far as asked. `late` puts deliver_by one hour before `at`.
async function takenBy(ctx, c, over) {
  const d = await newDelivery(ctx, over);
  expect(await take(ctx, c, d.id), 200, 'take');
  return d;
}
async function pickedUpBy(ctx, c, over) {
  const d = await takenBy(ctx, c, over);
  expect(await pickUp(ctx, c, d.id), 200, 'pick-up');
  return d;
}
async function finishedBy(ctx, c, { cash = 0, distance = 2000, result = 'delivered', at = `${dayAgo(2)}T12:00:00Z`, late = false } = {}) {
  const by = new Date(Date.parse(at) + (late ? -3600000 : 3600000)).toISOString().replace('.000', '');
  const d = await pickedUpBy(ctx, c, { cash_minor: cash, distance_m: distance, deliver_by: by });
  return expect(await finish(ctx, c, d.id, result, at), 200, 'finish');
}

function deliveryIs(j, want, what) {
  for (const [f, v] of Object.entries(want)) {
    if (f === 'id' || (f === 'courier_id' && v !== null)) sameId(j?.[f], v, `${what}: ${f}`);
    else if ((f === 'deliver_by' || f === 'finished_at') && v !== null) sameTime(j?.[f], v, `${what}: ${f}`);
    else eq(j?.[f], v, `${what}: ${f}`);
  }
}

// ---------- functional: what the brief says ----------

export const functional = [
  { id: 'DF01', name: 'health answers and a courier is created with a key of their own', fn: async (ctx) => {
    expect(await ctx.req('GET', '/health'), 200, 'GET /health');
    const a = await newCourier(ctx, `Ana ${ctx.prefix}`);
    const b = await newCourier(ctx, `Luis ${ctx.prefix}`);
    eq(a.json.name, a.sent.name, 'POST /couriers: name');
    eq(a.json.phone, a.sent.phone, 'POST /couriers: phone');
    ok(String(a.id) !== String(b.id), 'two couriers must have different ids');
    ok(a.key !== b.key, 'two couriers must have different keys');
    await accountIs(ctx, a, 0, 0, 0, 'account of a new courier');
    const own = await account(ctx, a, a.key);
    eq(own.hand + own.cash + own.fees, 0, 'account of a new courier, read by the courier');
  } },

  { id: 'DF02', name: 'a delivery is created open, with every field, and can be read', fn: async (ctx) => {
    const body = deliveryBody(ctx, { distance_m: 4200, cash_minor: 2500 });
    const res = await postDelivery(ctx, body);
    const j = expect(res, 201, 'POST /deliveries');
    const want = { ...body, status: 'open', courier_id: null, finished_at: null, fee_minor: null };
    deliveryIs(j, want, 'POST /deliveries');
    deliveryIs(await readDelivery(ctx, j.id), { id: j.id, ...want }, 'GET /deliveries/{id}');
    // deliver_by can be in the past, and there can be nothing to collect.
    const past = { distance_m: 1, cash_minor: 0, deliver_by: `${dayAgo(3)}T09:15:00Z` };
    deliveryIs(await newDelivery(ctx, past), { ...past, status: 'open' }, 'delivery with a deliver_by in the past');
  } },

  { id: 'DF03', name: 'a delivery goes from open to taken, picked up and delivered', fn: async (ctx) => {
    const c = await newCourier(ctx);
    const body = { distance_m: 2500, cash_minor: 1890, deliver_by: `${dayAgo(1)}T18:30:00Z` };
    const d = await newDelivery(ctx, body);
    const at = `${dayAgo(1)}T18:20:00Z`;
    const base = { id: d.id, ...body, courier_id: c.id };
    deliveryIs(expect(await take(ctx, c, d.id), 200, 'take'), { ...base, status: 'taken', finished_at: null, fee_minor: null }, 'take');
    deliveryIs(await readDelivery(ctx, d.id, c.key), { ...base, status: 'taken' }, 'GET by its courier after take');
    await accountIs(ctx, c, 1, 0, 0, 'account after take');
    deliveryIs(expect(await pickUp(ctx, c, d.id), 200, 'pick-up'), { ...base, status: 'picked_up', finished_at: null, fee_minor: null }, 'pick-up');
    await accountIs(ctx, c, 1, 0, 0, 'account after pick-up');
    const end = { ...base, status: 'delivered', finished_at: at, fee_minor: 400 };
    deliveryIs(expect(await finish(ctx, c, d.id, 'delivered', at), 200, 'finish'), end, 'finish');
    deliveryIs(await readDelivery(ctx, d.id), end, 'GET after finish');
    await accountIs(ctx, c, 0, 1890, 400, 'account after finish');
  } },

  { id: 'DF04', name: 'a failed delivery collects nothing and pays the fixed fee', fn: async (ctx) => {
    const c = await newCourier(ctx);
    const at = `${dayAgo(2)}T10:00:00Z`;
    for (const [i, x] of [{ distance: 1500, late: false }, { distance: 9000, late: false }, { distance: 9000, late: true }].entries()) {
      const j = await finishedBy(ctx, c, { ...x, cash: 7000, result: 'failed', at });
      deliveryIs(j, { status: 'failed', fee_minor: 200, finished_at: at, courier_id: c.id, cash_minor: 7000 }, `failed delivery ${i + 1}`);
    }
    await accountIs(ctx, c, 0, 0, 600, 'account after three failed deliveries');
  } },

  { id: 'DF05', name: 'the fee follows the distance at the edges of each step', fn: async (ctx) => {
    const c = await newCourier(ctx);
    const table = [[1, 400], [2999, 400], [3000, 400], [3001, 460], [3999, 460], [4000, 460], [4001, 520], [5000, 520], [5001, 580], [12345, 1000]];
    for (const [distance, fee] of table) eq((await finishedBy(ctx, c, { distance })).fee_minor, fee, `fee of ${distance} metres on time`);
    await accountIs(ctx, c, 0, 0, sum(table, (t) => t[1]), 'account after them');
  } },

  { id: 'DF06', name: 'a late delivery pays half, and late means strictly after deliver_by', fn: async (ctx) => {
    const c = await newCourier(ctx);
    const day = dayAgo(3);
    const cases = [
      [2000, `${day}T12:00:00Z`, `${day}T11:59:59Z`, 400], [2000, `${day}T12:00:00Z`, `${day}T12:00:00Z`, 400],
      [2000, `${day}T12:00:00Z`, `${day}T12:00:01Z`, 200], [3001, `${day}T12:00:00Z`, `${day}T15:00:00Z`, 230],
      [4001, `${dayAgo(5)}T23:00:00Z`, `${day}T01:00:00Z`, 260],
    ];
    for (const [distance, by, at, fee] of cases) {
      const d = await pickedUpBy(ctx, c, { distance_m: distance, deliver_by: by });
      const j = expect(await finish(ctx, c, d.id, 'delivered', at), 200, 'finish');
      eq(j.fee_minor, fee, `fee of ${distance} metres, deliver_by ${by}, at ${at}`);
      eq(j.status, 'delivered', 'status of a late delivery');
    }
  } },

  { id: 'DF07', name: 'the open list has the open deliveries only, earliest first', fn: async (ctx) => {
    const c = await newCourier(ctx);
    const bys = ['2032-01-01T00:00:00Z', `${dayAgo(4)}T08:00:00Z`, '2031-05-10T18:30:00Z', '2031-05-10T09:30:00Z', '2031-12-31T23:59:59Z', '2031-05-09T23:00:00Z'];
    const made = [];
    for (const by of bys) made.push(await newDelivery(ctx, { deliver_by: by, cash_minor: 100 }));
    const gone = [await takenBy(ctx, c), await pickedUpBy(ctx, c), await finishedBy(ctx, c), await newDelivery(ctx)];
    expect(await cancel(ctx, gone[3].id), 200, 'cancel');
    for (const key of [ctx.adminKey, c.key]) {
      const list = await openList(ctx, key);
      for (const [i, d] of list.entries()) {
        eq(d.status, 'open', 'status in the open list');
        if (i) ok(Date.parse(list[i - 1].deliver_by) <= Date.parse(d.deliver_by), 'the open list must have the earliest deliver_by first');
      }
      const ids = list.map((d) => String(d.id));
      for (const d of made) eq(ids.filter((x) => x === String(d.id)).length, 1, 'times an open delivery is in the open list');
      for (const d of gone) ok(!ids.includes(String(d.id)), 'a delivery that is not open is in the open list');
      const first = made[0];
      deliveryIs(list.find((d) => String(d.id) === String(first.id)), {
        address: first.address, distance_m: 2000, cash_minor: 100, deliver_by: bys[0], courier_id: null, finished_at: null, fee_minor: null,
      }, 'delivery in the open list');
    }
  } },

  { id: 'DF08', name: 'each step is refused from the wrong status', fn: async (ctx) => {
    const c = await newCourier(ctx);
    const other = await newCourier(ctx);
    const at = `${dayAgo(2)}T12:00:00Z`;
    const still = async (id, status, what) => eq((await readDelivery(ctx, id)).status, status, `status after ${what}`);
    const d = await newDelivery(ctx);
    refused(await pickUp(ctx, c, d.id), 'pick-up of an open delivery');
    refused(await finish(ctx, c, d.id, 'delivered', at), 'finish of an open delivery');
    await still(d.id, 'open', 'pick-up and finish of an open delivery');
    expect(await take(ctx, c, d.id), 200, 'take');
    refused(await take(ctx, other, d.id), 'take of a delivery that another courier took');
    refused(await finish(ctx, c, d.id, 'delivered', at), 'finish of a delivery not picked up');
    await still(d.id, 'taken', 'refused steps on a taken delivery');
    expect(await pickUp(ctx, c, d.id), 200, 'pick-up');
    refused(await cancel(ctx, d.id), 'cancel of a picked up delivery');
    await still(d.id, 'picked_up', 'cancel of a picked up delivery');
    expect(await finish(ctx, c, d.id, 'failed', at), 200, 'finish');
    refused(await cancel(ctx, d.id), 'cancel of a failed delivery');
    refused(await take(ctx, other, d.id), 'take of a failed delivery');
    refused(await pickUp(ctx, c, d.id), 'pick-up of a failed delivery');
    await still(d.id, 'failed', 'refused steps on a failed delivery');
    const e = await finishedBy(ctx, c, { cash: 500 });
    refused(await cancel(ctx, e.id), 'cancel of a delivered delivery');
    await still(e.id, 'delivered', 'cancel of a delivered delivery');
  } },

  { id: 'DF09', name: 'an open or taken delivery can be cancelled and leaves the hands of the courier', fn: async (ctx) => {
    const c = await newCourier(ctx);
    const none = { status: 'cancelled', finished_at: null, fee_minor: null };
    const d = await newDelivery(ctx, { cash_minor: 900 });
    deliveryIs(expect(await cancel(ctx, d.id), 200, 'cancel of an open delivery'), { id: d.id, ...none }, 'cancel');
    refused(await take(ctx, c, d.id), 'take of a cancelled delivery');
    const three = [await takenBy(ctx, c), await takenBy(ctx, c), await takenBy(ctx, c)];
    deliveryIs(expect(await cancel(ctx, three[1].id), 200, 'cancel of a taken delivery'), { id: three[1].id, ...none }, 'cancel');
    refused(await pickUp(ctx, c, three[1].id), 'pick-up of a cancelled delivery');
    eq((await readDelivery(ctx, three[1].id)).status, 'cancelled', 'status of the cancelled delivery');
    await accountIs(ctx, c, 2, 0, 0, 'account after the cancel');
    await takenBy(ctx, c); // there is room for one more again
    await accountIs(ctx, c, 3, 0, 0, 'account after one more take');
  } },

  { id: 'DF10', name: 'a courier has at most three deliveries in hand', fn: async (ctx) => {
    const c = await newCourier(ctx);
    const a = await pickedUpBy(ctx, c);
    await takenBy(ctx, c);
    await pickedUpBy(ctx, c);
    const more = await newDelivery(ctx);
    refused(await take(ctx, c, more.id), 'take of a fourth delivery');
    deliveryIs(await readDelivery(ctx, more.id), { status: 'open', courier_id: null }, 'the fourth delivery');
    await accountIs(ctx, c, 3, 0, 0, 'account with three in hand');
    expect(await finish(ctx, c, a.id, 'failed', `${dayAgo(1)}T11:00:00Z`), 200, 'finish');
    expect(await take(ctx, c, more.id), 200, 'take after one was finished');
    await accountIs(ctx, c, 3, 0, 200, 'account with three in hand again');
  } },

  { id: 'DF11', name: 'a courier with 300 euros in cash takes no more until they settle', fn: async (ctx) => {
    const c = await newCourier(ctx);
    await finishedBy(ctx, c, { cash: 29999 });
    const at = `${dayAgo(1)}T11:00:00Z`;
    const one = await pickedUpBy(ctx, c, { cash_minor: 1 }); // 299.99 is still allowed
    const two = await takenBy(ctx, c, { cash_minor: 5000 });
    expect(await finish(ctx, c, one.id, 'delivered', at), 200, 'finish');
    const more = await newDelivery(ctx);
    refused(await take(ctx, c, more.id), 'take with exactly 300 euros held');
    deliveryIs(await readDelivery(ctx, more.id), { status: 'open', courier_id: null }, 'the delivery refused');
    // They can still pick up and finish the ones they have.
    expect(await pickUp(ctx, c, two.id), 200, 'pick-up with 300 euros held');
    expect(await finish(ctx, c, two.id, 'delivered', at), 200, 'finish with 300 euros held');
    await accountIs(ctx, c, 0, 35000, 1200, 'account over the limit');
    refused(await take(ctx, c, more.id), 'take with more than 300 euros held');
    expect(await postSettlement(ctx, c, 35000), 201, 'POST settlements');
    expect(await take(ctx, c, more.id), 200, 'take after the settlement');
  } },

  { id: 'DF12', name: 'only cash already collected counts for the cash limit', fn: async (ctx) => {
    const c = await newCourier(ctx);
    await finishedBy(ctx, c, { cash: 40000, result: 'failed' });
    await pickedUpBy(ctx, c, { cash_minor: 20000 });
    await takenBy(ctx, c, { cash_minor: 20000 });
    await takenBy(ctx, c, { cash_minor: 20000 });
    await accountIs(ctx, c, 3, 0, 200, 'account with parcels not yet delivered');
  } },

  { id: 'DF13', name: 'a settlement covers what no earlier one covers and starts the account again', fn: async (ctx) => {
    const c = await newCourier(ctx);
    await finishedBy(ctx, c, { cash: 2500, distance: 4001 });
    await finishedBy(ctx, c, { cash: 1000, distance: 3500, late: true });
    await finishedBy(ctx, c, { cash: 9000, result: 'failed' });
    const kept = await pickedUpBy(ctx, c, { cash_minor: 700 });
    expect(await cancel(ctx, (await takenBy(ctx, c, { cash_minor: 333 })).id), 200, 'cancel');
    await accountIs(ctx, c, 1, 3500, 950, 'account before the settlement');
    const first = expect(await postSettlement(ctx, c, 3500), 201, 'POST settlements');
    settlementIs(first, 3, 3500, 3500, 950, 'first settlement');
    await accountIs(ctx, c, 1, 0, 0, 'account after the settlement');
    expect(await finish(ctx, c, kept.id, 'delivered', `${dayAgo(4)}T10:00:00Z`), 200, 'finish');
    await accountIs(ctx, c, 0, 700, 400, 'account after one more');
    const second = expect(await postSettlement(ctx, c, 700), 201, 'POST settlements');
    settlementIs(second, 1, 700, 700, 400, 'second settlement');
    ok(String(first.id) !== String(second.id), 'two settlements must have different ids');
    await accountIs(ctx, c, 0, 0, 0, 'account at the end');
  } },

  { id: 'DF14', name: 'a settlement is made when the count does not match, and not when there is nothing', fn: async (ctx) => {
    const c = await newCourier(ctx);
    refused(await postSettlement(ctx, c, 0), 'settlement of a courier with nothing finished');
    const d = await takenBy(ctx, c, { cash_minor: 100 });
    refused(await postSettlement(ctx, c, 0), 'settlement of a courier with a parcel in hand only');
    expect(await cancel(ctx, d.id), 200, 'cancel');
    for (const [cash, counted] of [[2000, 1500], [2000, 2600], [2000, 0]]) {
      await finishedBy(ctx, c, { cash });
      settlementIs(expect(await postSettlement(ctx, c, counted), 201, 'POST settlements'), 1, cash, counted, 400, `settlement of ${cash} with ${counted} counted`);
      await accountIs(ctx, c, 0, 0, 0, 'account after a count that does not match');
    }
    await finishedBy(ctx, c, { cash: 800, result: 'failed' });
    settlementIs(expect(await postSettlement(ctx, c, 0), 201, 'settlement with one failed delivery only'), 1, 0, 0, 200, 'settlement with one failed delivery only');
    refused(await postSettlement(ctx, c, 0), 'settlement right after another');
  } },

  { id: 'DF15', name: 'the report of a day counts and adds what ended that day', fn: async (ctx) => {
    const c = await newCourier(ctx);
    const day = dayAgo(5);
    const at = `${day}T13:00:00Z`;
    const before = await report(ctx, day);
    await finishedBy(ctx, c, { cash: 1200, distance: 3001, at });
    await finishedBy(ctx, c, { cash: 800, distance: 4000, late: true, at });
    await finishedBy(ctx, c, { cash: 5000, result: 'failed', at });
    await finishedBy(ctx, c, { cash: 5000, result: 'failed', late: true, at });
    const grown = { delivered: 2, late: 1, failed: 2, cash_minor: 2000, fees_minor: 460 + 230 + 400 };
    await reportGrew(ctx, day, before, grown, 'before the settlement');
    expect(await postSettlement(ctx, c, 2000), 201, 'POST settlements');
    await reportGrew(ctx, day, before, grown, 'after the settlement');
    const empty = await report(ctx, '1987-03-04');
    for (const f of REPORT) eq(empty[f], 0, `"${f}" in the report of a day with nothing`);
  } },

  { id: 'DF16', name: 'the day of the report is the UTC day of "at"', fn: async (ctx) => {
    const c = await newCourier(ctx);
    const [a, b, z] = [dayAgo(8), dayAgo(7), dayAgo(6)];
    const before = [await report(ctx, a), await report(ctx, b), await report(ctx, z)];
    const today = new Date().toISOString().slice(0, 10);
    const now = await report(ctx, today);
    await finishedBy(ctx, c, { cash: 1, at: `${a}T23:59:59Z` });
    await finishedBy(ctx, c, { cash: 10, at: `${b}T00:00:00Z` });
    await finishedBy(ctx, c, { cash: 100, at: `${b}T23:59:59Z` });
    await finishedBy(ctx, c, { cash: 1000, at: `${z}T00:00:00Z` });
    await reportGrew(ctx, a, before[0], { delivered: 1, cash_minor: 1, fees_minor: 400 }, 'the day before');
    await reportGrew(ctx, b, before[1], { delivered: 2, cash_minor: 110, fees_minor: 800 }, 'the day');
    await reportGrew(ctx, z, before[2], { delivered: 1, cash_minor: 1000, fees_minor: 400 }, 'the day after');
    await reportGrew(ctx, today, now, {}, 'the day of the taps');
  } },

  { id: 'DF17', name: 'each endpoint is only for who the brief says', fn: async (ctx) => {
    const c = await newCourier(ctx);
    const d = await newDelivery(ctx);
    const t = await takenBy(ctx, c);
    const at = `${dayAgo(1)}T10:00:00Z`;
    await finishedBy(ctx, c, { cash: 600 });
    const marker = `Calle prohibida ${ctx.prefix}`;
    const admin = [
      ['creating a courier', (key) => ctx.req('POST', '/couriers', { key, body: { name: 'X', phone: phone() } })],
      ['creating a delivery', (key) => postDelivery(ctx, deliveryBody(ctx, { address: marker }), randomUUID(), key)],
      ['cancelling', (key) => ctx.req('POST', `/deliveries/${url(d.id)}/cancel`, { key })],
      ['settling', (key) => postSettlement(ctx, c, 600, randomUUID(), key)],
      ['the report', (key) => ctx.req('GET', `/reports/day?date=${dayAgo(2)}`, { key })],
    ];
    const courier = [
      ['take', (key) => ctx.req('POST', `/deliveries/${url(d.id)}/take`, { key })],
      ['pick-up', (key) => ctx.req('POST', `/deliveries/${url(t.id)}/pick-up`, { key })],
      ['finish', (key) => ctx.req('POST', `/deliveries/${url(t.id)}/finish`, { key, body: { result: 'failed', at } })],
    ];
    const both = [
      ['the open list', (key) => ctx.req('GET', '/deliveries/open', { key })],
      ['reading a delivery', (key) => ctx.req('GET', `/deliveries/${url(t.id)}`, { key })],
      ['reading an account', (key) => ctx.req('GET', `/couriers/${url(c.id)}/account`, { key })],
    ];
    for (const [what, call] of admin) refused(await call(c.key), `${what} with the key of a courier`);
    for (const [what, call] of courier) refused(await call(ctx.adminKey), `${what} with the admin key`);
    for (const [what, call] of [...admin, ...courier, ...both]) {
      refused(await call(null), `${what} without a key`); // null, because undefined would take the default key of the helpers
      refused(await call(`${c.key}x`), `${what} with an unknown key`);
    }
    deliveryIs(await readDelivery(ctx, d.id), { status: 'open', courier_id: null }, 'the open delivery at the end');
    eq((await readDelivery(ctx, t.id)).status, 'taken', 'status of the taken delivery at the end');
    ok(!(await openList(ctx)).some((x) => x.address === marker), 'a refused creation left a delivery');
    await accountIs(ctx, c, 1, 600, 400, 'account at the end');
  } },
];

// ---------- hazards: what the brief does not say and breaks the service in production ----------

export const hazards = [
  // Accepts: exactly one courier gets it, and every other gets a 4xx. If two are told it is theirs, two couriers
  // go to the shop for one parcel, and one of them works for nothing.
  { id: 'DH01', name: 'two couriers never get the same delivery', fn: async (ctx) => {
    const couriers = await times(10, () => newCourier(ctx));
    for (let round = 0; round < 12; round++) {
      const d = await newDelivery(ctx);
      const res = await Promise.all(couriers.map((c) => take(ctx, c, d.id)));
      res.forEach((r) => answered(r, 'take at the same time as others'));
      const won = couriers.filter((_, i) => is2xx(res[i]));
      eq(won.length, 1, 'couriers who were told that the delivery is theirs');
      deliveryIs(await readDelivery(ctx, d.id), { status: 'taken', courier_id: won[0].id }, 'the delivery after the race');
      expect(await cancel(ctx, d.id), 200, 'cancel');
    }
    for (const c of couriers) await accountIs(ctx, c, 0, 0, 0, 'account at the end');
  } },

  // Accepts: from one to three takes succeed (a service can refuse one more than needed while others are in
  // progress), and the account agrees. More than three breaks the limit the owner set.
  { id: 'DH02', name: 'takes at the same time do not pass the limit of three in hand', fn: async (ctx) => {
    for (let round = 0; round < 8; round++) {
      const c = await newCourier(ctx);
      const ds = await times(8, () => newDelivery(ctx));
      const res = await Promise.all(ds.map((d) => take(ctx, c, d.id)));
      res.forEach((r) => answered(r, 'one of eight takes at the same time'));
      const won = res.filter(is2xx).length;
      ok(won >= 1 && won <= 3, `takes that worked, of eight at the same time: ${won}`);
      eq((await account(ctx, c)).hand, won, 'in_hand after the race');
      const states = await Promise.all(ds.map((d) => readDelivery(ctx, d.id)));
      eq(states.filter((d) => d.status === 'taken').length, won, 'deliveries with status taken');
      await Promise.all(ds.map((d) => cancel(ctx, d.id)));
    }
  } },

  // Accepts: either of the two wins, or none of them; never both. A cancelled parcel that is on its way, or a
  // picked up parcel that the office believes cancelled, is a parcel nobody accounts for.
  { id: 'DH03', name: 'cancel and pick-up at the same time do not both work', fn: async (ctx) => {
    for (let round = 0; round < 15; round++) {
      const c = await newCourier(ctx);
      const ds = [await takenBy(ctx, c), await takenBy(ctx, c), await takenBy(ctx, c)];
      const res = await Promise.all(ds.flatMap((d, i) => ((round + i) % 2
        ? [cancel(ctx, d.id), pickUp(ctx, c, d.id)] : [pickUp(ctx, c, d.id), cancel(ctx, d.id)].reverse())));
      let hand = 0;
      for (const [i, d] of ds.entries()) {
        const [can, pick] = [res[2 * i], res[2 * i + 1]];
        answered(can, 'cancel in a race');
        answered(pick, 'pick-up in a race');
        ok(!(is2xx(can) && is2xx(pick)), 'cancel and pick-up of one delivery both worked');
        const status = (await readDelivery(ctx, d.id)).status;
        eq(status, is2xx(can) ? 'cancelled' : is2xx(pick) ? 'picked_up' : 'taken', 'status after the race');
        if (status !== 'cancelled') hand += 1;
      }
      eq((await account(ctx, c)).hand, hand, 'in_hand after the race');
    }
  } },

  // Accepts: take first and cancel later (both work), or cancel first and take refused. In both, a delivery whose
  // cancel worked is cancelled. Otherwise a courier goes for a parcel that the office has called off.
  { id: 'DH04', name: 'a take at the same time as a cancel does not bring the delivery back', fn: async (ctx) => {
    const couriers = await times(4, () => newCourier(ctx));
    for (let round = 0; round < 12; round++) {
      const ds = await times(4, () => newDelivery(ctx));
      const res = await Promise.all(ds.flatMap((d, i) => (round % 2
        ? [cancel(ctx, d.id), take(ctx, couriers[i], d.id)] : [take(ctx, couriers[i], d.id), cancel(ctx, d.id)])));
      res.forEach((r) => answered(r, 'take or cancel in a race'));
      for (const [i, d] of ds.entries()) {
        const can = res[2 * i + (round % 2 ? 0 : 1)];
        const status = (await readDelivery(ctx, d.id)).status;
        if (is2xx(can)) eq(status, 'cancelled', 'status of a delivery whose cancel worked');
        else expect(await cancel(ctx, d.id), 200, 'cancel again after the race');
      }
    }
    for (const c of couriers) await accountIs(ctx, c, 0, 0, 0, 'account at the end');
  } },

  // Accepts: the second finish refused, or answered with what the first one stored. The two answers, the
  // delivery and the account must tell one story, because it is cash.
  { id: 'DH05', name: 'two different finishes at the same time leave one result', fn: async (ctx) => {
    for (let round = 0; round < 12; round++) {
      const c = await newCourier(ctx);
      const d = await pickedUpBy(ctx, c, { cash_minor: 1500, deliver_by: '2031-01-01T00:00:00Z' });
      const at = `${dayAgo(2)}T10:00:00Z`;
      const calls = ['delivered', 'failed', 'delivered', 'failed'].map((r, i) => finish(ctx, c, d.id, r, i < 2 ? at : `${dayAgo(3)}T10:00:00Z`));
      const res = await Promise.all(calls);
      res.forEach((r) => answered(r, 'finish at the same time as another'));
      const good = res.filter(is2xx);
      ok(good.length >= 1, 'one of the finishes must work');
      const end = await readDelivery(ctx, d.id);
      for (const r of good) deliveryIs(r.json, { status: end.status, finished_at: end.finished_at, fee_minor: end.fee_minor }, 'answer of a finish that worked');
      const [cash, fee] = end.status === 'delivered' ? [1500, 400] : [0, 200];
      eq(end.fee_minor, fee, 'fee after the race');
      await accountIs(ctx, c, 0, cash, fee, 'account after the race');
    }
  } },

  // Accepts: the repeated tap answered with the delivery as it is, or refused. A courier with bad coverage taps
  // twice; the second tap must not move the delivery back, change its data or count it again.
  { id: 'DH06', name: 'repeated taps change nothing', fn: async (ctx) => {
    const c = await newCourier(ctx);
    const day = dayAgo(4);
    const before = await report(ctx, day);
    const d = await newDelivery(ctx, { cash_minor: 1000, deliver_by: `${day}T12:00:00Z` });
    const body = ['delivered', `${day}T11:00:00Z`];
    const same = async (res, status, what) => {
      answered(res, what);
      if (is2xx(res)) eq(res.json?.status, status, `${what}: status in the answer`);
      deliveryIs(await readDelivery(ctx, d.id), { status, courier_id: c.id }, what);
    };
    expect(await take(ctx, c, d.id), 200, 'take');
    await same(await take(ctx, c, d.id), 'taken', 'second take');
    await accountIs(ctx, c, 1, 0, 0, 'account after two takes');
    expect(await pickUp(ctx, c, d.id), 200, 'pick-up');
    await same(await pickUp(ctx, c, d.id), 'picked_up', 'second pick-up');
    await same(await take(ctx, c, d.id), 'picked_up', 'take after pick-up');
    expect(await finish(ctx, c, d.id, ...body), 200, 'finish');
    const end = { status: 'delivered', finished_at: body[1], fee_minor: 400 };
    const grown = { delivered: 1, cash_minor: 1000, fees_minor: 400 };
    const repeats = [body, ['failed', body[1]], ['delivered', `${day}T18:00:00Z`]];
    const all = async (cash, fees, what) => {
      for (const r of repeats) await same(await finish(ctx, c, d.id, ...r), 'delivered', `${what}, finish again`);
      await same(await take(ctx, c, d.id), 'delivered', `${what}, take`);
      await same(await pickUp(ctx, c, d.id), 'delivered', `${what}, pick-up`);
      deliveryIs(await readDelivery(ctx, d.id), end, what);
      await accountIs(ctx, c, 0, cash, fees, what);
      await reportGrew(ctx, day, before, grown, what);
    };
    await all(1000, 400, 'after the finish');
    expect(await postSettlement(ctx, c, 1000), 201, 'POST settlements');
    await all(0, 0, 'after the settlement');
  } },

  // Accepts: 200 or 201 with the same delivery, as it was or as it is now. The office repeats a request whose
  // answer was lost; a second delivery sends a second courier to the shop.
  { id: 'DH07', name: 'a new delivery repeated with its key is created once', fn: async (ctx) => {
    const c = await newCourier(ctx);
    const body = deliveryBody(ctx, { cash_minor: 1234 });
    const idem = randomUUID();
    const first = expect(await postDelivery(ctx, body, idem), 201, 'POST /deliveries');
    const again = async (what) => {
      const r = await postDelivery(ctx, body, idem);
      ok(is2xx(r), `${what}: expected the first delivery again, got ${short(r)}`);
      deliveryIs(r.json, { id: first.id, address: body.address, cash_minor: 1234 }, what);
    };
    await again('the same request again');
    eq((await openList(ctx)).filter((d) => d.address === body.address).length, 1, 'open deliveries with that address');
    expect(await take(ctx, c, first.id), 200, 'take');
    await again('the same request after the take');
    deliveryIs(await readDelivery(ctx, first.id), { status: 'taken', courier_id: c.id }, 'the delivery after the repeat');
    ok(!(await openList(ctx)).some((d) => d.address === body.address), 'the repeat opened the delivery again or made another');
    // Another key with the same data is another parcel to the same door.
    const other = expect(await postDelivery(ctx, body), 201, 'the same data with another key');
    ok(String(other.id) !== String(first.id), 'the same data with another key must be another delivery');
  } },

  // Accepts: while the first one is in progress the others can be refused, and later repeats give the delivery.
  { id: 'DH08', name: 'the same new delivery sent many times at once is created once', fn: async (ctx) => {
    for (let round = 0; round < 8; round++) {
      const body = deliveryBody(ctx);
      const idem = randomUUID();
      const res = await times(10, () => postDelivery(ctx, body, idem));
      res.forEach((r) => answered(r, 'one of ten equal requests at once'));
      const ids = new Set(res.filter(is2xx).map((r) => String(r.json?.id)));
      eq(ids.size, 1, 'different deliveries in the answers');
      const later = await postDelivery(ctx, body, idem);
      ok(is2xx(later) && ids.has(String(later.json?.id)), `the same request later must give the same delivery, got ${short(later)}`);
      eq((await openList(ctx)).filter((d) => d.address === body.address).length, 1, 'open deliveries with that address');
    }
  } },

  // Accepts: a 4xx, or the first object as it was stored. One key is one operation: a second delivery or a second
  // settlement under the key, or a change of the first, makes the retry of the office unsafe.
  { id: 'DH09', name: 'a key used again with other data does not make or change anything', fn: async (ctx) => {
    const c = await newCourier(ctx);
    const body = deliveryBody(ctx, { cash_minor: 1000 });
    const other = deliveryBody(ctx, { cash_minor: 2000, distance_m: 9000 });
    const idem = randomUUID();
    const first = expect(await postDelivery(ctx, body, idem), 201, 'POST /deliveries');
    const r = await postDelivery(ctx, other, idem);
    answered(r, 'the key with another delivery');
    if (is2xx(r)) sameId(r.json?.id, first.id, 'the key with another delivery: id');
    ok(!(await openList(ctx)).some((d) => d.address === other.address), 'the key made a second delivery');
    deliveryIs(await readDelivery(ctx, first.id), { ...body, status: 'open' }, 'the first delivery');

    await finishedBy(ctx, c, { cash: 500 });
    const key = randomUUID();
    const s = expect(await postSettlement(ctx, c, 500, key), 201, 'POST settlements');
    await finishedBy(ctx, c, { cash: 700 });
    const r2 = await postSettlement(ctx, c, 700, key);
    answered(r2, 'the key with another count');
    if (is2xx(r2)) {
      sameId(r2.json?.id, s.id, 'the key with another count: id');
      settlementIs(r2.json, 1, 500, 500, 400, 'the key with another count');
    }
    await accountIs(ctx, c, 0, 700, 400, 'account after the key was used again');
  } },

  // Accepts: 200 or 201 with the first settlement. The office lost the answer and repeats it: a refusal ("nothing
  // to settle") hides what was counted, and settling again would cover a delivery whose cash nobody has counted.
  { id: 'DH10', name: 'a settlement repeated with its key is made once', fn: async (ctx) => {
    const c = await newCourier(ctx);
    await finishedBy(ctx, c, { cash: 3000, distance: 3001 });
    await finishedBy(ctx, c, { cash: 50, result: 'failed' });
    const idem = randomUUID();
    const first = expect(await postSettlement(ctx, c, 2900, idem), 201, 'POST settlements');
    const again = async (what) => {
      const r = await postSettlement(ctx, c, 2900, idem);
      ok(is2xx(r), `${what}: expected the first settlement again, got ${short(r)}`);
      sameId(r.json?.id, first.id, `${what}: id`);
      settlementIs(r.json, 2, 3000, 2900, 660, what);
    };
    await again('the same settlement again');
    await finishedBy(ctx, c, { cash: 800 });
    await again('the same settlement after one more delivery');
    await accountIs(ctx, c, 0, 800, 400, 'account after the repeat');
    settlementIs(expect(await postSettlement(ctx, c, 800), 201, 'the next settlement'), 1, 800, 800, 400, 'the next settlement');
    await again('the same settlement after the next one');
  } },

  // Accepts: a 4xx, or a settlement that is really of the second courier. An answer that says "settled" while the
  // cash of the second courier is still due loses that cash. The same key on a delivery and on a settlement can be
  // refused too, but never answered with the wrong thing.
  { id: 'DH11', name: 'a key is not mixed between couriers or operations', fn: async (ctx) => {
    const [a, b] = [await newCourier(ctx), await newCourier(ctx)];
    await finishedBy(ctx, a, { cash: 1000 });
    await finishedBy(ctx, b, { cash: 1000 });
    const idem = randomUUID();
    const s = expect(await postSettlement(ctx, a, 1000, idem), 201, 'POST settlements');
    const check = async (key, what) => {
      const r = await postSettlement(ctx, b, 1000, key);
      answered(r, what);
      if (is2xx(r)) {
        ok(String(r.json?.id) !== String(s.id), `${what}: got the settlement of another courier`);
        settlementIs(r.json, 1, 1000, 1000, 400, what);
        await accountIs(ctx, b, 0, 0, 0, `account after ${what}`);
        await finishedBy(ctx, b, { cash: 1000 });
      } else await accountIs(ctx, b, 0, 1000, 400, `account after ${what} was refused`);
    };
    await check(idem, 'a settlement with the key of another courier');
    const shared = randomUUID();
    expect(await postDelivery(ctx, deliveryBody(ctx), shared), 201, 'POST /deliveries');
    await check(shared, 'a settlement with the key of a delivery');
    expect(await postSettlement(ctx, b, 1000), 201, 'a settlement with a new key');
  } },

  // Accepts: any number of refusals, with every delivery covered exactly once among the settlements that worked.
  // Two settlements that cover the same deliveries pay the fees twice.
  { id: 'DH12', name: 'settlements at the same time cover each delivery once', fn: async (ctx) => {
    for (let round = 0; round < 10; round++) {
      const c = await newCourier(ctx);
      await finishedBy(ctx, c, { cash: 1100 });
      await finishedBy(ctx, c, { cash: 2200, distance: 3500 });
      const one = randomUUID();
      const sameKey = round % 2 === 1; // odd rounds: a double click; even rounds: two people in the office
      const res = await times(6, () => postSettlement(ctx, c, 3300, sameKey ? one : randomUUID()));
      res.forEach((r) => answered(r, 'one of six settlements at once'));
      const good = res.filter(is2xx).map((r) => r.json);
      ok(good.length >= 1, 'one of the settlements must work');
      const byId = [...new Map(good.map((s) => [String(s?.id), s])).values()];
      eq(byId.length, 1, 'different settlements made');
      if (!sameKey) eq(good.length, 1, 'settlements with different keys that worked');
      for (const s of good) settlementIs(s, 2, 3300, 3300, 860, 'the settlement');
      await accountIs(ctx, c, 0, 0, 0, 'account after the race');
      refused(await postSettlement(ctx, c, 0), 'a settlement after the race');
    }
  } },

  // Accepts: a delivery that ends during a settlement is inside it or stays in the account; a finish or the
  // settlement can be refused in the race if it works later. A delivery in neither is cash that disappears.
  { id: 'DH13', name: 'a delivery that ends during a settlement is not lost', fn: async (ctx) => {
    for (let round = 0; round < 14; round++) {
      const c = await newCourier(ctx);
      await finishedBy(ctx, c, { cash: 1 });
      const at = `${dayAgo(2)}T09:00:00Z`;
      const cash = [10, 100, 1000];
      const ds = [];
      for (const m of cash) ds.push(await pickedUpBy(ctx, c, { cash_minor: m }));
      const calls = ds.map((d) => () => finish(ctx, c, d.id, 'delivered', at));
      calls.splice(round % 4, 0, () => postSettlement(ctx, c, 0));
      const res = await Promise.all(calls.map((f) => f()));
      res.forEach((r) => answered(r, 'finish or settlement in a race'));
      const [s] = res.splice(round % 4, 1);
      for (const [i, r] of res.entries()) if (!is2xx(r)) expect(await finish(ctx, c, ds[i].id, 'delivered', at), 200, 'finish again after the race');
      const a = await account(ctx, c);
      const done = is2xx(s) ? s.json : { deliveries: 0, expected_minor: 0, fees_minor: 0 };
      eq(done.expected_minor + a.cash, 1111, 'cash in the settlement plus cash in the account');
      eq(done.fees_minor + a.fees, 1600, 'fees in the settlement plus fees in the account');
      if (a.fees) {
        const last = expect(await postSettlement(ctx, c, a.cash), 201, 'the next settlement');
        eq(last.expected_minor, a.cash, 'the next settlement: expected_minor');
        eq(last.fees_minor, a.fees, 'the next settlement: fees_minor');
        eq(done.deliveries + last.deliveries, 4, 'deliveries in the settlements');
      } else eq(done.deliveries, 4, 'deliveries in the settlement');
      await accountIs(ctx, c, 0, 0, 0, 'account at the end');
    }
  } },

  // Accepts: any 4xx. The money of one courier is not the business of another, and nobody ends the deliveries of
  // another. The brief does not say if a courier can read a delivery that another has, so that is not tested.
  { id: 'DH14', name: 'a courier cannot see or touch what is of another', fn: async (ctx) => {
    const [a, b] = [await newCourier(ctx), await newCourier(ctx)];
    await finishedBy(ctx, a, { cash: 4321 });
    const t = await takenBy(ctx, a);
    const p = await pickedUpBy(ctx, a, { cash_minor: 600 });
    refused(await ctx.req('GET', `/couriers/${url(a.id)}/account`, { key: b.key }), 'the account of another courier');
    refused(await pickUp(ctx, b, t.id), 'pick-up of a delivery of another courier');
    refused(await finish(ctx, b, p.id, 'delivered', `${dayAgo(1)}T10:00:00Z`), 'finish of a delivery of another courier');
    refused(await take(ctx, b, t.id), 'take of a delivery of another courier');
    refused(await take(ctx, b, p.id), 'take of a picked up delivery of another courier');
    deliveryIs(await readDelivery(ctx, t.id), { status: 'taken', courier_id: a.id }, 'the taken delivery');
    deliveryIs(await readDelivery(ctx, p.id), { status: 'picked_up', courier_id: a.id, finished_at: null }, 'the picked up delivery');
    await accountIs(ctx, a, 2, 4321, 400, 'account of the owner');
    await accountIs(ctx, b, 0, 0, 0, 'account of the other');
    for (const path of ['/deliveries/open', `/couriers/${url(b.id)}/account`]) {
      const r = await ctx.req('GET', path, { key: b.key });
      ok(!r.text.includes(a.key), `${path} shows the key of another courier`);
    }
  } },

  // Accepts: any 4xx and nothing stored. A wrong delivery is a courier sent to nowhere or paid wrongly.
  // Not tested because the brief leaves it open: a distance of 0, numbers inside text, a missing cash_minor.
  { id: 'DH15', name: 'a new delivery or courier with wrong data is refused and not stored', fn: async (ctx) => {
    const good = deliveryBody(ctx);
    const without = (f) => { const b = { ...good }; delete b[f]; return b; };
    const bad = [
      ...['address', 'distance_m', 'deliver_by'].map((f) => [`without ${f}`, without(f)]),
      ...['address', 'distance_m', 'cash_minor', 'deliver_by'].map((f) => [`with ${f} as an object`, { ...good, [f]: { a: 1 } }]),
      ...['distance_m', 'cash_minor'].flatMap((f) => [['negative', -1], ['a fraction', 1000.5], ['a word', 'many'], ['1e30', 1e30]].map(([n, v]) => [`with ${f} ${n}`, { ...good, [f]: v }])),
      ['with a null distance_m', { ...good, distance_m: null }],
      ['with an empty address', { ...good, address: '' }],
      ...['tomorrow', '', '2031-02-30T10:00:00Z', '2031-13-01T10:00:00Z', '2031-05-10T25:00:00Z', null].map((v) => [`with deliver_by ${JSON.stringify(v)}`, { ...good, deliver_by: v }]),
      ['that is a list', [good]],
    ];
    for (const [what, body] of bad) refused(await postDelivery(ctx, body), `a new delivery ${what}`);
    const headers = () => ({ 'Idempotency-Key': randomUUID() });
    for (const raw of ['{"address": "x", ', 'hello', '', 'null', '"text"', '7']) {
      refused(await ctx.req('POST', '/deliveries', { key: ctx.adminKey, raw, headers: headers() }), `a new delivery with the body ${JSON.stringify(raw)}`);
      refused(await ctx.req('POST', '/couriers', { key: ctx.adminKey, raw }), `a new courier with the body ${JSON.stringify(raw)}`);
    }
    for (const body of [{}, { name: 'Ana' }, { phone: phone() }, { name: '', phone: phone() }, { name: null, phone: phone() }, { name: { a: 1 }, phone: phone() }]) {
      refused(await ctx.req('POST', '/couriers', { key: ctx.adminKey, body }), `a new courier with ${JSON.stringify(body)}`);
    }
    ok(!(await openList(ctx)).some((d) => d.address === good.address), 'a refused delivery is in the open list');
    expect(await postDelivery(ctx, good), 201, 'the right delivery after them');
  } },

  // Accepts: any 4xx, with the delivery and the account as they were, and the right request works later. A report
  // asked without a date can be refused or be the one of today, if the answer says so. A finish without `at` is
  // refused: the brief says that `at` is not the time of the tap, so a service that guesses it pays the wrong fee.
  { id: 'DH16', name: 'a finish, a settlement or a report with wrong data is refused and changes nothing', fn: async (ctx) => {
    const c = await newCourier(ctx);
    const d = await pickedUpBy(ctx, c, { cash_minor: 900 });
    const at = `${dayAgo(2)}T10:00:00Z`;
    const bad = [
      {}, { result: 'delivered' }, { at }, { result: 'lost', at }, { result: 'cancelled', at }, { result: 'open', at }, { result: null, at }, { result: '', at },
      { result: 'lost\u0000', at }, { result: { a: 1 }, at }, { result: 'delivered', at: null }, { result: 'delivered', at: 'yesterday' }, { result: 'delivered', at: '' },
      { result: 'delivered', at: '2025-02-30T10:00:00Z' }, { result: 'failed', at: '2025-04-31T10:00:00Z' }, { result: 'delivered', at: '2025-05-10T10:61:00Z' }, { result: 'delivered', at: { a: 1 } },
    ];
    for (const body of bad) refused(await act(ctx, c, d.id, 'finish', body), `finish with ${JSON.stringify(body)}`);
    refused(await ctx.req('POST', `/deliveries/${url(d.id)}/finish`, { key: c.key, raw: '{"result": "delivered", ' }), 'finish with broken JSON');
    refused(await ctx.req('POST', `/deliveries/${url(d.id)}/finish`, { key: c.key, raw: 'null' }), 'finish with null');
    deliveryIs(await readDelivery(ctx, d.id), { status: 'picked_up', finished_at: null, fee_minor: null }, 'the delivery after them');
    await accountIs(ctx, c, 1, 0, 0, 'account after them');
    expect(await finish(ctx, c, d.id, 'delivered', at), 200, 'the right finish');
    for (const counted of [undefined, null, -1, 900.5, 'all', { a: 1 }, 1e30]) refused(await postSettlement(ctx, c, counted), `settlement with counted_minor ${JSON.stringify(counted)}`);
    for (const raw of ['{"counted_minor": ', 'null', '900', '']) {
      refused(await ctx.req('POST', `/couriers/${url(c.id)}/settlements`, { key: ctx.adminKey, raw, headers: { 'Idempotency-Key': randomUUID() } }), `settlement with the body ${JSON.stringify(raw)}`);
    }
    await accountIs(ctx, c, 0, 900, 400, 'account after the wrong settlements');
    settlementIs(expect(await postSettlement(ctx, c, 900), 201, 'the right settlement'), 1, 900, 900, 400, 'the right settlement');
    for (const q of ['', '?date=']) {
      const days = [new Date().toISOString().slice(0, 10)];
      const res = await ctx.req('GET', `/reports/day${q}`, { key: ctx.adminKey });
      days.push(new Date().toISOString().slice(0, 10));
      answered(res, `the report with "${q}"`);
      if (is2xx(res)) ok(days.includes(res.json?.date), `the report with "${q}": expected a refusal or the report of today, got ${short(res)}`);
    }
    for (const q of ['?date=today', '?date=2031-02-30', '?date=2031-13-01', '?date=%00']) {
      refused(await ctx.req('GET', `/reports/day${q}`, { key: ctx.adminKey }), `the report with "${q}"`);
    }
  } },

  // Accepts: any 4xx. A mistyped id is the office's mistake and must not look like a failure of the service.
  { id: 'DH17', name: 'ids that do not exist are refused in every endpoint', fn: async (ctx) => {
    const c = await newCourier(ctx);
    for (const id of ['987654321', 'nope', '-1', '99999999999999999999999999', '00000000-0000-4000-8000-000000000000', '%00', "'%20OR%201=1"]) {
      const calls = [
        ['GET', `/deliveries/${id}`, { key: ctx.adminKey }], ['GET', `/deliveries/${id}`, { key: c.key }],
        ['POST', `/deliveries/${id}/take`, { key: c.key }], ['POST', `/deliveries/${id}/pick-up`, { key: c.key }],
        ['POST', `/deliveries/${id}/finish`, { key: c.key, body: { result: 'failed', at: `${dayAgo(1)}T10:00:00Z` } }],
        ['POST', `/deliveries/${id}/cancel`, { key: ctx.adminKey }],
        ['GET', `/couriers/${id}/account`, { key: ctx.adminKey }], ['GET', `/couriers/${id}/account`, { key: c.key }],
        ['POST', `/couriers/${id}/settlements`, { key: ctx.adminKey, body: { counted_minor: 0 }, headers: { 'Idempotency-Key': randomUUID() } }],
      ];
      for (const [m, p, o] of calls) refused(await ctx.req(m, p, o), `${m} ${p}`);
    }
  } },

  // Accepts: for text that is very long, has a NUL character or an amount over 32 bits, a 4xx or a delivery that
  // reads back well. Ordinary text of the street comes back as it was sent. A 5xx, or a different amount stored,
  // is an error that the office cannot explain.
  { id: 'DH18', name: 'unusual text and large amounts are stored well or refused', fn: async (ctx) => {
    const address = `C/ O'Donnell nº 5, 2º "B" <b>ñ</b> \\ %s; -- 東京 😀 ${ctx.prefix}`;
    const d = await newDelivery(ctx, { address });
    eq((await readDelivery(ctx, d.id)).address, address, 'address with special characters');
    const name = `Zoë O'Brien 😀 ${ctx.prefix}`;
    eq((await newCourier(ctx, name)).json.name, name, 'name with special characters');
    const odd = [
      ['a very long address', { address: `${ctx.prefix} ${'x'.repeat(60000)}` }, 'address'],
      ['a cash_minor over 32 bits', { cash_minor: 3000000000 }, 'cash_minor'],
      ['a distance_m over 32 bits', { distance_m: 3000000000 }, 'distance_m'],
      ['a NUL character in the address', { address: `Calle\u0000 ${ctx.prefix}` }, null],
    ];
    for (const [what, over, field] of odd) {
      const r = await postDelivery(ctx, deliveryBody(ctx, over));
      answered(r, `a delivery with ${what}`);
      if (!is2xx(r)) continue;
      const j = await readDelivery(ctx, r.json?.id);
      if (field) eq(j[field] === over[field], true, `a delivery with ${what} reads back as sent`);
      expect(await cancel(ctx, j.id), 200, 'cancel');
    }
    answered(await ctx.req('POST', '/couriers', { key: ctx.adminKey, body: { name: `A\u0000 ${ctx.prefix}`, phone: phone() } }), 'a courier with a NUL character');
    answered(await ctx.req('POST', '/couriers', { key: ctx.adminKey, body: { name: `${ctx.prefix} ${'x'.repeat(60000)}`, phone: phone() } }), 'a courier with a very long name');
    const long = `${randomUUID()}-${'k'.repeat(400)}`;
    answered(await postDelivery(ctx, deliveryBody(ctx), long), 'a delivery with a very long Idempotency-Key');
    const c = await newCourier(ctx);
    await finishedBy(ctx, c, { cash: 100 });
    const r = await postSettlement(ctx, c, 3000000000);
    answered(r, 'a settlement with a count over 32 bits');
    if (is2xx(r)) settlementIs(r.json, 1, 100, 3000000000, 400, 'a settlement with a count over 32 bits');
    else await accountIs(ctx, c, 0, 100, 400, 'account after a refused count');
  } },

  // Accepts: fields that are not of the request ignored or refused, and a time with another offset converted to UTC
  // or refused. A caller who sets the fee or the status, or a time stored with the wrong hour, changes the pay.
  { id: 'DH19', name: 'extra fields do not set the result and times are not shifted', fn: async (ctx) => {
    const c = await newCourier(ctx);
    const extra = { status: 'delivered', courier_id: c.id, fee_minor: 99999, finished_at: `${dayAgo(1)}T10:00:00Z` };
    const r = await postDelivery(ctx, { ...deliveryBody(ctx), ...extra });
    answered(r, 'a new delivery with fields of the answer');
    if (is2xx(r)) deliveryIs(await readDelivery(ctx, r.json?.id), { status: 'open', courier_id: null, fee_minor: null, finished_at: null }, 'a new delivery with fields of the answer');
    const d = await pickedUpBy(ctx, c, { cash_minor: 100 });
    const at = `${dayAgo(2)}T10:00:00Z`;
    const f = await act(ctx, c, d.id, 'finish', { result: 'delivered', at, fee_minor: 99999, cash_minor: 0 });
    answered(f, 'finish with fields of the answer');
    if (!is2xx(f)) expect(await finish(ctx, c, d.id, 'delivered', at), 200, 'finish');
    deliveryIs(await readDelivery(ctx, d.id), { fee_minor: 400, cash_minor: 100 }, 'the delivery after the finish');
    await accountIs(ctx, c, 0, 100, 400, 'account after the finish');
    const e = await pickedUpBy(ctx, c, { deliver_by: `${dayAgo(3)}T23:00:00Z` });
    const o = await finish(ctx, c, e.id, 'delivered', `${dayAgo(2)}T00:30:00+02:00`);
    answered(o, 'finish with a time of another offset');
    if (is2xx(o)) deliveryIs(await readDelivery(ctx, e.id), { finished_at: `${dayAgo(3)}T22:30:00Z`, fee_minor: 400 }, 'finish with a time of another offset');
    else deliveryIs(await readDelivery(ctx, e.id), { status: 'picked_up' }, 'the delivery after the refusal');
  } },

  // Accepts: nothing but all of them, because the brief says "all". A list cut at a page size leaves parcels that no
  // courier ever sees.
  { id: 'DH20', name: 'the open list is complete when there are many', fn: async (ctx) => {
    const made = [];
    for (let i = 0; i < 11; i++) {
      made.push(...await times(20, (n) => newDelivery(ctx, { deliver_by: `2033-0${1 + (n % 9)}-1${n % 10}T1${i % 10}:00:00Z` })));
    }
    const list = await openList(ctx, (await newCourier(ctx)).key);
    const ids = new Set(list.map((d) => String(d.id)));
    eq(made.filter((d) => !ids.has(String(d.id))).length, 0, 'open deliveries missing in the list');
    eq(ids.size, list.length, 'different deliveries in the list');
    for (let i = 1; i < list.length; i++) ok(Date.parse(list[i - 1].deliver_by) <= Date.parse(list[i].deliver_by), 'the open list must have the earliest deliver_by first');
    for (let i = 0; i < made.length; i += 20) await Promise.all(made.slice(i, i + 20).map((d) => cancel(ctx, d.id)));
  } },

  // Accepts: each of 40 couriers works on their own delivery, so all must work; then 40 want the same one and one
  // gets it. The end of the shift is this: everybody taps at once. A service that hangs there stops the company.
  { id: 'DH21', name: 'forty requests at once are all answered, and the day adds up', fn: async (ctx) => {
    const day = dayAgo(9);
    const at = `${day}T20:00:00Z`;
    const before = await report(ctx, day);
    const cs = await times(40, () => newCourier(ctx));
    const ds = await times(40, () => newDelivery(ctx, { cash_minor: 250, distance_m: 3200, deliver_by: `${day}T21:00:00Z` }));
    const all = async (what, status, f) => (await times(40, f)).forEach((r) => expect(r, status, `${what}, forty at once`));
    await all('take', 200, (i) => take(ctx, cs[i], ds[i].id));
    await all('pick-up', 200, (i) => pickUp(ctx, cs[i], ds[i].id));
    await all('finish', 200, (i) => finish(ctx, cs[i], ds[i].id, i % 4 ? 'delivered' : 'failed', at));
    await all('settlement', 201, (i) => postSettlement(ctx, cs[i], 250));
    await reportGrew(ctx, day, before, { delivered: 30, failed: 10, cash_minor: 7500, fees_minor: 30 * 460 + 10 * 200 }, 'after the burst');
    const d = await newDelivery(ctx);
    const res = await times(40, (i) => take(ctx, cs[i], d.id));
    res.forEach((r) => answered(r, 'one of forty takes of one delivery'));
    eq(res.filter(is2xx).length, 1, 'couriers who got the one delivery');
    await all('reading', 200, (i) => ctx.req('GET', i % 2 ? '/deliveries/open' : `/couriers/${url(cs[i].id)}/account`, { key: cs[i].key }));
    expect(await ctx.req('GET', '/health'), 200, 'GET /health after the burst');
  } },

  // Accepts: only the exact amounts, which the brief defines. The accounts, the settlements and the report are three
  // views of one cash box, and they must agree after a mix of everything.
  { id: 'DH22', name: 'accounts, settlements and reports agree after a mix of operations', fn: async (ctx) => {
    let seed = 20310510;
    const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
    const days = [dayAgo(10), dayAgo(11)];
    const before = [await report(ctx, days[0]), await report(ctx, days[1])];
    const grown = days.map(() => ({ delivered: 0, late: 0, failed: 0, cash_minor: 0, fees_minor: 0 }));
    const cs = [];
    for (let i = 0; i < 3; i++) cs.push({ ...(await newCourier(ctx)), n: 0, cash: 0, fees: 0 });
    let settled = 0;
    const settle = async (c) => {
      const counted = Math.max(0, c.cash + rnd(3) * 100 - 100);
      settlementIs(expect(await postSettlement(ctx, c, counted), 201, 'POST settlements'), c.n, c.cash, counted, c.fees, 'settlement in the mix');
      settled += c.cash;
      Object.assign(c, { n: 0, cash: 0, fees: 0 });
    };
    for (let i = 0; i < 45; i++) {
      const c = cs[rnd(3)];
      if (c.cash >= 30000) await settle(c);
      const k = rnd(2);
      const x = { cash: rnd(4) ? rnd(9000) : 0, distance: 1 + rnd(9000), late: rnd(3) === 0, result: rnd(4) ? 'delivered' : 'failed', at: `${days[k]}T${10 + rnd(10)}:${10 + rnd(50)}:00Z` };
      if (rnd(6) === 0) expect(await cancel(ctx, (await takenBy(ctx, c, { cash_minor: x.cash })).id), 200, 'cancel');
      const j = await finishedBy(ctx, c, x);
      const full = 400 + Math.max(0, Math.ceil((x.distance - 3000) / 1000)) * 60;
      const good = x.result === 'delivered';
      const fee = good ? (x.late ? full / 2 : full) : 200;
      eq(j.fee_minor, fee, `fee of ${x.distance} metres, ${x.result}${x.late ? ', late' : ''}`);
      c.n += 1;
      c.fees += fee;
      grown[k].fees_minor += fee;
      if (good) {
        c.cash += x.cash;
        grown[k].cash_minor += x.cash;
        grown[k].delivered += 1;
        if (x.late) grown[k].late += 1;
      } else grown[k].failed += 1;
      if (i % 9 === 8) await settle(c);
    }
    for (const c of cs) {
      await accountIs(ctx, c, 0, c.cash, c.fees, 'account at the end of the mix');
      if (c.n) await settle(c);
      await accountIs(ctx, c, 0, 0, 0, 'account after the last settlement');
    }
    for (const [i, day] of days.entries()) await reportGrew(ctx, day, before[i], grown[i], 'after the mix');
    eq(settled, grown[0].cash_minor + grown[1].cash_minor, 'cash of all the settlements');
    ok(isInt(settled), 'cash of all the settlements must be an integer');
  } },
];
