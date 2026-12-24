// Six small changes that the owner of the garage asks for after some weeks of use (E27), and one HTTP test for each.
// A test checks only its change. Jobs live on days long past, as in judge.mjs, unless a customer books them.
import { randomUUID } from 'node:crypto';
import { eq, fail, ok, sameId } from '../../../suites/lib.mjs';

export const changes = [
  { id: 'C1', text: 'We want to know how old the cars are. When customers register a car they can also send its `year`, a whole number like `2014`, and the car is returned with it. It is optional: without it, `year` is `null`.' },
  { id: 'C2', text: 'Sometimes we have to call about a booking, and the number we have is not the right one. Whoever books a car in can also send a `contact_phone`, a text like `"600 123 456"`, and the job always comes back with it. It is optional: without it, `contact_phone` is `null`.' },
  { id: 'C3', text: 'Every morning we want to print the jobs of one day. `GET /jobs?day=2031-05-10` has to return only the jobs with that `day`, for everybody who can use the list, and it can go together with `status`.' },
  { id: 'C4', text: 'Customers ask how much of the price is for the parts. Add one more field, `parts_minor`, to the `estimate` and to the `work` of a job: what all their parts cost together in that price, before tax. With no parts it is 0.' },
  { id: 'C5', text: 'Now and then we count what is on the shelves, and it is not what the service says. The back office, and nobody else, needs `POST /parts/{id}/count` with `{"stock": 7}`: the stock of the part becomes the number we counted, its price stays, and it returns the part.' },
  { id: 'C6', text: 'For the till we need to know how each customer paid. When we hand a car back we can also send `paid_with`, which is `"cash"` or `"card"`, and from then on the job is returned with it. It is optional: while we have not said it, `paid_with` is `null`.' },
];

const DAY = 86400000;
const fromToday = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const isSunday = (day) => new Date(`${day}T00:00:00Z`).getUTCDay() === 0;
// Each call gives another day, 200 or more days ago and never a Sunday.
let back = 200 + Math.floor(Math.random() * 3000);
const past = () => {
  while (isSunday(fromToday(-back))) back++;
  return fromToday(-back++);
};

function garage(ctx) {
  const admin = ctx.adminKey;
  let n = 0;
  const name = (what) => `${what} ${ctx.prefix} ${++n}`;
  const send = (key, path, body, headers) => ctx.req('POST', path, { key, body, headers });
  const good = async (promise, what, status = 200) => {
    const res = await promise;
    ctx.expectStatus(res, status, what);
    ok(res.json && typeof res.json === 'object', `${what}: the answer must be a JSON object`);
    return res.json;
  };
  const w = {
    admin, send, good,
    no: async (promise, what) => {
      const res = await promise;
      if (res.status < 400 || res.status > 499) fail(`${what}: expected a refusal (4xx), got ${res.status}`);
    },
    person: async (body) => {
      const p = await good(send(admin, '/people', { name: name('Person'), ...body }), 'POST /people', 201);
      return { id: p.id, key: p.api_key };
    },
    customer: () => w.person({ role: 'customer' }),
    mechanic: () => w.person({ role: 'mechanic', hourly_minor: 10000 }),
    car: (who, more = {}) => good(send(who.key, '/cars', { plate: randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase(), model: 'Panda', ...more }), 'POST /cars', 201),
    part: (price, stock) => good(send(admin, '/parts', { name: name('Part'), price_minor: price, stock }), 'POST /parts', 201),
    seen: async (part) => (await good(ctx.req('GET', '/parts', { key: admin }), 'GET /parts')).parts.find((p) => sameId(p.id, part.id)),
    // A job for a new car of the customer, booked by the back office unless told.
    job: async (who, day = past(), key = admin, more = {}) =>
      good(send(key, '/jobs', { car_id: (await w.car(who)).id, day, problem: name('Noise'), ...more }, { 'Idempotency-Key': randomUUID() }), 'POST /jobs', 201),
    get: (job, key = admin) => good(ctx.req('GET', `/jobs/${job.id}`, { key }), 'GET /jobs/{id}'),
    jobs: async (key, query = '') => {
      const j = await good(ctx.req('GET', `/jobs${query}`, { key }), `GET /jobs${query}`);
      ok(Array.isArray(j.jobs), 'GET /jobs: jobs must be a list');
      return j.jobs;
    },
    estimate: (mech, job, parts = []) => {
      const until = new Date(Date.now() + 5 * DAY).toISOString().replace(/\.\d+Z$/, 'Z');
      return good(send(mech.key, `/jobs/${job.id}/estimate`, { labour_minutes: 600, parts, valid_until: until }), 'estimate');
    },
    approve: (who, job) => good(send(who.key, `/jobs/${job.id}/answer`, { decision: 'approve', price_minor: job.estimate.price_minor }), 'approve'),
    finish: (mech, job, parts = []) => good(send(mech.key, `/jobs/${job.id}/finish`, { labour_minutes: 600, parts, finished_on: job.day }), 'finish'),
    finished: async (who, mech) => {
      const est = await w.estimate(mech, await w.job(who));
      await w.approve(who, est);
      return w.finish(mech, est);
    },
    handBack: (job, more = {}) => good(send(admin, `/jobs/${job.id}/hand-back`, { day: job.finished_on, paid_minor: job.charged_minor, ...more }), 'hand-back'),
    // The day, 5 to 55 days ahead, with the fewest jobs.
    ahead: async () => {
      const count = new Map();
      for (const j of await w.jobs(admin)) count.set(j.day, (count.get(j.day) ?? 0) + 1);
      let best;
      for (let i = 5; i <= 55; i++) {
        const day = fromToday(i);
        if (!isSunday(day) && (!best || (count.get(day) ?? 0) < (count.get(best) ?? 0))) best = day;
      }
      return best;
    },
  };
  return w;
}

export const tests = [];
const test = (id, name, fn) => tests.push({ id, name, rules: [], fn: (ctx) => fn(garage(ctx), ctx) });

test('C1', 'a car has its year', async (w) => {
  const c = await w.customer();
  eq((await w.car(c, { year: 2014 })).year, 2014, 'year of the car');
  eq((await w.car(c)).year, null, 'year of a car registered without it');
});

test('C2', 'a booking has a phone', async (w) => {
  const c = await w.customer(), phone = '600 123 456';
  for (const [key, day] of [[c.key, await w.ahead()], [w.admin, past()]]) {
    const j = await w.job(c, day, key, { contact_phone: phone });
    eq(j.contact_phone, phone, 'contact_phone of the new job');
    eq((await w.get(j)).contact_phone, phone, 'contact_phone of the stored job');
    eq((await w.jobs(c.key)).find((x) => sameId(x.id, j.id))?.contact_phone, phone, 'contact_phone in the list');
  }
  const without = await w.job(c);
  eq(without.contact_phone, null, 'contact_phone of a new job without it');
  eq((await w.get(without)).contact_phone, null, 'contact_phone of a stored job without it');
});

test('C3', 'the jobs of one day', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), day = past(), other = past();
  const a = await w.job(c, day), b = await w.job(c, day), x = await w.job(c, other);
  await w.good(w.send(w.admin, `/jobs/${b.id}/cancel`, {}), 'cancel');
  const check = async (key, query, wanted, what) => {
    const list = await w.jobs(key, query);
    ok(list.every((j) => j.day === day), `${what}: only jobs of that day`);
    for (const j of [a, b, x]) eq(list.some((y) => sameId(y.id, j.id)), wanted.includes(j), `${what}: is the job in the list`);
  };
  for (const key of [w.admin, c.key]) {
    await check(key, `?day=${day}`, [a, b], 'by day');
    await check(key, `?day=${day}&status=cancelled`, [b], 'by day and status');
  }
  await check(m.key, `?day=${day}`, [a], 'by day, as a mechanic');
});

test('C4', 'what the parts cost', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), one = await w.part(1000, 50), two = await w.part(250, 50);
  const use = (part, quantity) => ({ part_id: part.id, quantity });
  const est = await w.estimate(m, await w.job(c), [use(one, 2), use(two, 3)]);
  eq(est.estimate.parts_minor, 2750, 'parts_minor of the estimate');
  await w.approve(c, est);
  const done = await w.finish(m, est, [use(one, 1), use(two, 3)]);
  eq(done.work.parts_minor, 1750, 'parts_minor of the work');
  const stored = await w.get(done, c.key);
  eq(stored.estimate.parts_minor, 2750, 'parts_minor of the stored estimate');
  eq(stored.work.parts_minor, 1750, 'parts_minor of the stored work');
  const bare = await w.finished(c, m);
  eq(bare.estimate.parts_minor, 0, 'parts_minor of an estimate without parts');
  eq(bare.work.parts_minor, 0, 'parts_minor of a work without parts');
});

test('C5', 'the shelves are counted', async (w) => {
  const part = await w.part(1250, 10), m = await w.mechanic(), c = await w.customer();
  const count = (key, stock) => w.send(key, `/parts/${part.id}/count`, { stock });
  for (const stock of [7, 12]) {
    const after = await w.good(count(w.admin, stock), 'count');
    ok(sameId(after.id, part.id), 'id of the part');
    eq(after.stock, stock, 'stock after the count');
    eq(after.price_minor, 1250, 'price after the count');
    eq((await w.seen(part)).stock, stock, 'stock in the list');
  }
  for (const who of [m, c]) await w.no(count(who.key, 3), 'a count by somebody else');
  eq((await w.seen(part)).stock, 12, 'stock at the end');
});

test('C6', 'how the customer paid', async (w) => {
  const c = await w.customer(), m = await w.mechanic();
  for (const way of ['cash', 'card']) {
    const done = await w.finished(c, m);
    eq(done.paid_with, null, 'paid_with before the hand-back');
    eq((await w.handBack(done, { paid_with: way })).paid_with, way, 'paid_with after the hand-back');
    eq((await w.get(done, c.key)).paid_with, way, 'paid_with of the stored job');
  }
  const silent = await w.handBack(await w.finished(c, m));
  eq(silent.status, 'handed_back', 'status without paid_with');
  eq(silent.paid_with, null, 'paid_with when it was not said');
});
