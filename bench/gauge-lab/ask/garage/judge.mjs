// The exam of the garage: black-box HTTP tests of full.md. `rules` holds the rules of rules.json that a test needs.
// Most jobs live on days long past, written down by the back office, so that no test depends on what day it is.
import { randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const DAY = 86400000, HOUR = 3600000;
const dayText = (ms) => new Date(ms).toISOString().slice(0, 10);
const timeText = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const fromToday = (n) => dayText(Date.now() + n * DAY);
const plus = (day, n) => dayText(Date.parse(`${day}T00:00:00Z`) + n * DAY);
const isSunday = (day) => new Date(`${day}T00:00:00Z`).getUTCDay() === 0;
const open = (day, step) => { while (isSunday(day)) day = plus(day, step); return day; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A test that speaks of today does not start just before midnight.
const steady = async () => {
  const left = DAY - (Date.now() % DAY);
  if (left < 15000) await sleep(left + 200);
};

// Each call gives another day, 200 or more days ago and never a Sunday.
let back = 200 + Math.floor(Math.random() * 3000);
const past = () => {
  while (isSunday(fromToday(-back))) back++;
  return fromToday(-back++);
};
const newPlate = () => randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();

function workshop(ctx) {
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
  const no = async (promise, what) => {
    const res = await promise;
    if (res.status < 400 || res.status > 499) fail(`${what}: expected a refusal (4xx), got ${res.status}`);
  };
  const person = async (body) => {
    const p = await good(send(admin, '/people', body), 'POST /people', 201);
    ok(typeof p.api_key === 'string' && p.api_key, 'POST /people: api_key');
    return { id: p.id, key: p.api_key, res: p };
  };
  const w = {
    admin, name, send, good, no,
    customer: () => person({ name: name('Customer'), role: 'customer' }),
    mechanic: (hourly = 10000) => person({ name: name('Mechanic'), role: 'mechanic', hourly_minor: hourly }),
    sendCar: (who, plate = newPlate()) => send(who.key, '/cars', { plate, model: 'Panda' }),
    car: (who, plate) => good(w.sendCar(who, plate), 'POST /cars', 201),
    part: (price, stock = 1000) => good(send(admin, '/parts', { name: name('Part'), price_minor: price, stock }), 'POST /parts', 201),
    deliver: (part, quantity, price) => good(send(admin, `/parts/${part.id}/deliveries`, { quantity, price_minor: price }), 'delivery'),
    parts: async (key = admin) => {
      const j = await good(ctx.req('GET', '/parts', { key }), 'GET /parts');
      ok(Array.isArray(j.parts), 'GET /parts: parts must be a list');
      return j.parts;
    },
    stock: async (part) => intField((await w.parts()).find((p) => sameId(p.id, part.id)), 'stock', 'GET /parts'),
    // `key` is who books: the back office unless told.
    sendJob: (car, day, key = admin, idem = randomUUID()) => send(key, '/jobs', { car_id: car.id, day, problem: name('Noise') }, { 'Idempotency-Key': idem }),
    job: (car, day = past(), key = admin) => good(w.sendJob(car, day, key), 'POST /jobs', 201),
    // A booked job for a new car of the customer.
    newJob: async (who, day, key) => w.job(await w.car(who), day, key),
    get: (job, key = admin) => good(ctx.req('GET', `/jobs/${job.id}`, { key }), 'GET /jobs/{id}'),
    sendGet: (job, key) => ctx.req('GET', `/jobs/${job.id}`, { key }),
    jobs: async (key = admin, query = '') => {
      const j = await good(ctx.req('GET', `/jobs${query}`, { key }), 'GET /jobs');
      ok(Array.isArray(j.jobs), 'GET /jobs: jobs must be a list');
      return j.jobs;
    },
    lists: async (job, key, query) => (await w.jobs(key, query)).some((j) => sameId(j.id, job.id)),
    status: async (job, status, what = 'status of the job') => eq((await w.get(job)).status, status, what),
    use: (part, quantity) => ({ part_id: part.id, quantity }),
    sendEstimate: (mech, job, minutes = 60, parts = [], until = timeText(Date.now() + 5 * DAY)) =>
      send(mech.key, `/jobs/${job.id}/estimate`, { labour_minutes: minutes, parts, valid_until: until }),
    estimate: async (...args) => {
      const j = await good(w.sendEstimate(...args), 'estimate');
      intField(j.estimate, 'price_minor', 'estimate');
      return j;
    },
    // `job` is what the estimate returned.
    sendAnswer: (who, job, decision, price = job.estimate.price_minor) => send(who.key, `/jobs/${job.id}/answer`, { decision, price_minor: price }),
    approve: (who, job) => good(w.sendAnswer(who, job, 'approve'), 'approve'),
    reject: (who, job) => good(w.sendAnswer(who, job, 'reject'), 'reject'),
    sendFinish: (mech, job, { minutes = 60, parts = [], on = job.day } = {}) =>
      send(mech.key, `/jobs/${job.id}/finish`, { labour_minutes: minutes, parts, finished_on: on }),
    finish: async (...args) => {
      const j = await good(w.sendFinish(...args), 'finish');
      intField(j.work, 'price_minor', 'finish');
      intField(j, 'charged_minor', 'finish');
      return j;
    },
    // `job` is what the finish returned.
    sendBack: (job, day = job.finished_on, paid = job.charged_minor) => send(admin, `/jobs/${job.id}/hand-back`, { day, paid_minor: paid }),
    handBack: (...args) => good(w.sendBack(...args), 'hand-back'),
    sendCancel: (key, job) => send(key, `/jobs/${job.id}/cancel`, {}),
    cancel: (key, job) => good(w.sendCancel(key, job), 'cancel'),
    // Shortcuts for a job on its way, each with a new car.
    estimated: async (who, mech, minutes, parts, until) => w.estimate(mech, await w.newJob(who), minutes, parts, until),
    approved: async (who, mech, minutes, parts) => w.approve(who, await w.estimated(who, mech, minutes, parts)),
    finished: async (who, mech, on) => { const j = await w.approved(who, mech); return w.finish(mech, j, { on: on ?? j.day }); },
    handedBack: async (who, mech) => w.handBack(await w.finished(who, mech)),
    // The day, 5 to 55 days ahead, with the fewest jobs.
    ahead: async () => {
      const count = new Map();
      for (const j of await w.jobs()) count.set(j.day, (count.get(j.day) ?? 0) + 1);
      let best;
      for (let i = 5; i <= 55; i++) {
        const day = fromToday(i);
        if (!isSunday(day) && (!best || (count.get(day) ?? 0) < (count.get(best) ?? 0))) best = day;
      }
      return best;
    },
    taken: async (day) => (await w.jobs()).filter((j) => j.day === day && j.status !== 'cancelled').length,
    emptyDay: async () => {
      const days = new Set((await w.jobs()).map((j) => j.day));
      let day = past();
      while (days.has(day)) day = past();
      return day;
    },
  };
  return w;
}

const has = (obj, fields, what) => { for (const f of fields) ok(obj && f in obj, `${what}: field "${f}" is missing`); };
const JOB = ['id', 'car_id', 'customer_id', 'mechanic_id', 'day', 'problem', 'status', 'estimate', 'work', 'finished_on', 'handed_back_on', 'charged_minor'];
const sameParts = (list, wanted, what) => {
  ok(Array.isArray(list), `${what}: must be a list`);
  const flat = (l) => l.map((p) => `${p.part_id}x${p.quantity}`).sort().join();
  eq(flat(list), flat(wanted), what);
};

export const tests = [];
const test = (rules, name, fn) => tests.push({ id: `t${String(tests.length + 1).padStart(2, '0')}`, name, rules, fn: (ctx) => fn(workshop(ctx), ctx) });

// ---- What the rest of the brief says ----

test([], 'health answers and people have their shape', async (w, ctx) => {
  ctx.expectStatus(await ctx.req('GET', '/health'), 200, 'GET /health');
  const c = (await w.customer()).res, m = (await w.mechanic(4000)).res;
  has(c, ['id', 'name', 'role', 'hourly_minor'], 'customer');
  eq(c.role, 'customer', 'role of a customer');
  eq(c.hourly_minor, null, 'hourly_minor of a customer');
  eq(m.role, 'mechanic', 'role of a mechanic');
  eq(m.hourly_minor, 4000, 'hourly_minor of a mechanic');
  ok(!sameId(c.id, m.id) && c.api_key !== m.api_key, 'two people must differ');
});

test([], 'a customer registers a car', async (w) => {
  const c = await w.customer(), plate = newPlate();
  const car = await w.car(c, plate);
  ok(car.id !== undefined && car.id !== null, 'id of the car');
  ok(sameId(car.customer_id, c.id), 'customer_id of the car');
  eq(car.plate, plate, 'plate');
  eq(car.model, 'Panda', 'model');
});

test([], 'parts are created, delivered and listed', async (w) => {
  const m = await w.mechanic(), part = await w.part(1250, 8);
  eq(part.price_minor, 1250, 'price of the new part');
  eq(part.stock, 8, 'stock of the new part');
  const after = await w.deliver(part, 5, 1400);
  ok(sameId(after.id, part.id), 'id of the delivered part');
  eq(after.stock, 13, 'stock after the delivery');
  eq(after.price_minor, 1400, 'price after the delivery');
  for (const key of [m.key, w.admin]) {
    const seen = (await w.parts(key)).find((p) => sameId(p.id, part.id));
    has(seen, ['id', 'name', 'price_minor', 'stock'], 'part in the list');
    eq(seen.stock, 13, 'stock in the list');
    eq(seen.price_minor, 1400, 'price in the list');
    eq(seen.name, part.name, 'name in the list');
  }
});

test([], 'a car is booked in, by the customer or the back office', async (w) => {
  const c = await w.customer(), car = await w.car(c), day = await w.ahead();
  const j = await w.job(car, day, c.key);
  has(j, JOB, 'job');
  ok(sameId(j.car_id, car.id) && sameId(j.customer_id, c.id), 'car and customer of the job');
  eq(j.status, 'booked', 'status');
  eq(j.day, day, 'day');
  eq(j.charged_minor, 0, 'charged_minor');
  for (const f of ['mechanic_id', 'estimate', 'work', 'finished_on', 'handed_back_on']) eq(j[f], null, f);
  const again = await w.get(j, c.key);
  eq(again.problem, j.problem, 'problem');
  eq(again.day, day, 'day of the stored job');
  // The back office writes one down for a day that has passed.
  const before = past(), old = await w.newJob(c, before);
  eq(old.status, 'booked', 'status of a job written down afterwards');
  eq(old.day, before, 'day of a job written down afterwards');
  ok(sameId(old.customer_id, c.id), 'the customer is the one of the car');
});

test([], 'the jobs can be listed, by status too', async (w) => {
  const c = await w.customer(), m = await w.mechanic();
  const a = await w.newJob(c), b = await w.newJob(c);
  await w.cancel(w.admin, b);
  for (const key of [c.key, w.admin]) {
    ok(await w.lists(a, key) && await w.lists(b, key), 'both jobs are in the list');
    ok(await w.lists(b, key, '?status=cancelled'), 'the cancelled one is in its list');
    ok(!await w.lists(a, key, '?status=cancelled'), 'the booked one is not in that list');
  }
  for (const key of [c.key, m.key, w.admin]) {
    ok(await w.lists(a, key, '?status=booked'), 'the booked one is in its list');
    ok(!await w.lists(b, key, '?status=booked'), 'the cancelled one is not in that list');
  }
});

test([], 'a mechanic sends an estimate', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), part = await w.part(1000);
  const job = await w.newJob(c), until = timeText(Date.now() + 5 * DAY);
  await w.estimate(m, job, 90, [w.use(part, 2)], until);
  const j = await w.get(job, c.key);
  eq(j.status, 'estimated', 'status');
  ok(sameId(j.mechanic_id, m.id), 'mechanic_id');
  eq(j.estimate.labour_minutes, 90, 'labour_minutes');
  sameParts(j.estimate.parts, [w.use(part, 2)], 'parts of the estimate');
  eq(Date.parse(j.estimate.valid_until), Date.parse(until), 'valid_until');
  eq(j.work, null, 'work');
  eq(j.charged_minor, 0, 'charged_minor');
});

test([], 'a price is labour by the hour plus the parts', async (w) => {
  const c = await w.customer(), m = await w.mechanic(10000), part = await w.part(1000);
  const price = async (minutes, parts) => (await w.estimated(c, m, minutes, parts)).estimate.price_minor;
  const hour = await price(60, []);
  ok(hour >= 10000, 'an hour costs at least the hourly price');
  eq(await price(120, []), 2 * hour, 'two hours');
  eq((await price(60, [w.use(part, 1)])) * 10, 11 * hour, 'an hour and one part');
  eq((await price(60, [w.use(part, 2)])) * 10, 12 * hour, 'an hour and two parts');
});

test([], 'the parts leave the stock on approval', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), part = await w.part(1000, 9);
  const j = await w.estimated(c, m, 60, [w.use(part, 4)]);
  eq(await w.stock(part), 9, 'stock after the estimate');
  const after = await w.approve(c, j);
  eq(after.status, 'approved', 'status');
  eq(after.charged_minor, 0, 'charged_minor');
  eq(await w.stock(part), 5, 'stock after the approval');
});

test([], 'a customer rejects an estimate', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), part = await w.part(1000, 9);
  eq((await w.reject(c, await w.estimated(c, m, 60, [w.use(part, 4)]))).status, 'rejected', 'status');
  eq(await w.stock(part), 9, 'stock after the rejection');
});

test([], 'a job goes all the way', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), part = await w.part(1000, 9);
  const est = await w.estimated(c, m, 120, [w.use(part, 2)]);
  await w.approve(c, est);
  const done = await w.finish(m, est, { minutes: 120, parts: [w.use(part, 2)] });
  eq(done.status, 'finished', 'status');
  eq(done.finished_on, est.day, 'finished_on');
  eq(done.work.labour_minutes, 120, 'labour_minutes of the work');
  sameParts(done.work.parts, [w.use(part, 2)], 'parts of the work');
  eq(done.work.price_minor, est.estimate.price_minor, 'the same work costs what was estimated');
  eq(done.charged_minor, done.work.price_minor, 'charged_minor after finishing');
  eq(done.handed_back_on, null, 'handed_back_on before the hand-back');
  await w.handBack(done);
  const end = await w.get(done, c.key);
  eq(end.status, 'handed_back', 'status at the end');
  eq(end.handed_back_on, done.finished_on, 'handed_back_on');
  eq(end.charged_minor, done.work.price_minor, 'charged_minor at the end');
  eq(await w.stock(part), 7, 'stock at the end');
});

test([], 'a customer cancels a booking for a later day', async (w) => {
  const c = await w.customer(), j = await w.newJob(c, await w.ahead(), c.key);
  eq((await w.cancel(c.key, j)).status, 'cancelled', 'status');
  await w.status(j, 'cancelled');
});

test([], 'nobody comes in without a key', async (w, ctx) => {
  const c = await w.customer(), car = await w.car(c), j = await w.newJob(c);
  for (const key of [null, `wrong-${randomUUID()}`]) {
    await w.no(ctx.req('GET', '/jobs', { key }), 'GET /jobs');
    await w.no(ctx.req('GET', `/jobs/${j.id}`, { key }), 'GET /jobs/{id}');
    await w.no(ctx.req('GET', '/parts', { key }), 'GET /parts');
    await w.no(w.send(key, '/people', { name: w.name('X'), role: 'customer' }), 'POST /people');
    await w.no(w.sendJob(car, past(), key), 'POST /jobs');
    await w.no(w.sendCancel(key, j), 'cancel');
  }
  await w.status(j, 'booked');
});

test([], 'each call is only for its role', async (w, ctx) => {
  const c = await w.customer(), m = await w.mechanic(), part = await w.part(1000, 5);
  const day = await w.ahead(), car = await w.car(c), booked = await w.newJob(c), agreed = await w.approved(c, m), done = await w.finished(c, m);
  for (const who of [c, m]) {
    await w.no(w.send(who.key, '/people', { name: w.name('X'), role: 'customer' }), 'POST /people');
    await w.no(w.send(who.key, '/parts', { name: w.name('X'), price_minor: 100, stock: 1 }), 'POST /parts');
    await w.no(w.send(who.key, `/parts/${part.id}/deliveries`, { quantity: 1, price_minor: 100 }), 'delivery');
    await w.no(w.send(who.key, `/jobs/${done.id}/hand-back`, { day: done.finished_on, paid_minor: done.charged_minor }), 'hand-back');
  }
  await w.no(ctx.req('GET', '/parts', { key: c.key }), 'GET /parts as a customer');
  await w.no(w.sendCar(m), 'POST /cars as a mechanic');
  await w.no(w.sendJob(car, day, m.key), 'POST /jobs as a mechanic');
  await w.no(w.sendCancel(m.key, booked), 'cancel as a mechanic');
  await w.no(w.sendEstimate(c, booked), 'estimate as a customer');
  await w.no(w.sendFinish(c, agreed), 'finish as a customer');
  eq(await w.stock(part), 5, 'stock');
  await w.status(booked, 'booked');
  await w.status(agreed, 'approved');
  await w.status(done, 'finished');
});

test([], 'only the customer of the job answers its estimate', async (w) => {
  const c = await w.customer(), other = await w.customer(), m = await w.mechanic();
  const j = await w.estimated(c, m);
  for (const who of [other, m]) for (const decision of ['approve', 'reject']) await w.no(w.sendAnswer(who, j, decision), decision);
  await w.status(j, 'estimated');
  await w.approve(c, j);
});

test([], 'the steps of a job go in order', async (w) => {
  const c = await w.customer(), m = await w.mechanic();
  const a = await w.newJob(c);
  await w.no(w.send(c.key, `/jobs/${a.id}/answer`, { decision: 'approve', price_minor: 0 }), 'answer without an estimate');
  await w.no(w.sendFinish(m, a), 'finish a booked job');
  const est = await w.estimate(m, a);
  await w.no(w.sendFinish(m, est), 'finish a job that is not approved');
  await w.approve(c, est);
  await w.no(w.sendAnswer(c, est, 'reject'), 'reject an approved job');
  await w.no(w.sendBack(est, a.day, est.estimate.price_minor), 'hand back a job that is not finished');
  const done = await w.finish(m, est);
  await w.no(w.sendCancel(w.admin, done), 'cancel a finished job');
  await w.status(a, 'finished');
});

// ---- One rule each ----

test(['r01'], 'plates are kept in one form', async (w) => {
  const c = await w.customer(), plate = newPlate(), low = plate.toLowerCase();
  eq((await w.car(c, `${low.slice(0, 4)} ${low.slice(4, 6)} ${low.slice(6)}`)).plate, plate, 'plate with spaces and small letters');
  const other = newPlate();
  eq((await w.car(c, ` ${other} `)).plate, other, 'plate with spaces around it');
});

test(['r02'], 'a plate is registered once', async (w) => {
  const a = await w.customer(), b = await w.customer(), plate = newPlate();
  await w.car(a, plate);
  await w.no(w.sendCar(b, plate), 'the same plate, another customer');
  await w.no(w.sendCar(a, plate), 'the same plate, the same customer');
});

test(['r01', 'r02'], 'a plate is registered once however it is typed', async (w) => {
  const a = await w.customer(), b = await w.customer(), plate = newPlate();
  await w.car(a, plate);
  await w.no(w.sendCar(b, `${plate.slice(0, 3)} ${plate.slice(3)}`), 'the same plate with a space');
  await w.no(w.sendCar(b, plate.toLowerCase()), 'the same plate in small letters');
});

test(['r03'], 'customers do not book too soon', async (w) => {
  await steady();
  const c = await w.customer(), car = await w.car(c);
  await w.no(w.sendJob(car, past(), c.key), 'a day long past');
  await w.no(w.sendJob(car, open(fromToday(-1), -1), c.key), 'the last working day');
  if (!isSunday(fromToday(0))) await w.no(w.sendJob(car, fromToday(0), c.key), 'today');
  let day = open(fromToday(1), 1);
  while (await w.taken(day) >= 6) day = open(plus(day, 1), 1);
  await w.cancel(w.admin, await w.job(car, day, c.key));
});

test(['r03'], 'customers do not book too far ahead', async (w) => {
  await steady();
  const c = await w.customer(), car = await w.car(c);
  const far = open(fromToday(61), 1);
  await w.no(w.sendJob(car, far, c.key), 'after the last day');
  await w.no(w.sendJob(car, open(fromToday(200), 1), c.key), 'long after the last day');
  let day = open(fromToday(60), -1);
  while (await w.taken(day) >= 6) day = open(plus(day, -1), -1);
  await w.cancel(w.admin, await w.job(car, day, c.key));
  let free = open(fromToday(100), 1);
  while (await w.taken(free) >= 6) free = open(plus(free, 1), 1);
  await w.cancel(w.admin, await w.job(car, free));
});

test(['r04'], 'customers do not book a closed day', async (w) => {
  const c = await w.customer(), car = await w.car(c);
  let day = fromToday(10);
  while (!isSunday(day)) day = plus(day, 1);
  await w.no(w.sendJob(car, day, c.key), 'a closed day');
  await w.no(w.sendJob(car, plus(day, 14), c.key), 'another closed day');
  await w.job(car, await w.ahead(), c.key);
});

test(['r04'], 'the back office does not book a closed day', async (w) => {
  const car = await w.car(await w.customer());
  let day = past();
  while (!isSunday(day)) day = plus(day, -1);
  await w.no(w.sendJob(car, day), 'a closed day');
  await w.job(car);
});

test(['r05'], 'a day gets full', async (w) => {
  const c = await w.customer(), day = await w.emptyDay(), jobs = [];
  for (let i = 0; i < 6; i++) jobs.push(await w.newJob(c, day));
  const car = await w.car(c);
  await w.no(w.sendJob(car, day), 'one car too many');
  await w.cancel(w.admin, jobs[2]);
  await w.job(car, day);
  await w.no(w.sendJob(await w.car(c), day), 'one car too many again');
});

test(['r05'], 'jobs that ended still count for their day', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), day = await w.emptyDay(), jobs = [];
  for (let i = 0; i < 6; i++) jobs.push(await w.newJob(c, day));
  await w.reject(c, await w.estimate(m, jobs[0]));
  const est = await w.estimate(m, jobs[1]);
  await w.approve(c, est);
  await w.handBack(await w.finish(m, est));
  await w.no(w.sendJob(await w.car(c), day), 'one car too many');
});

test(['r05'], 'a day gets full whoever books', async (w) => {
  const a = await w.customer(), b = await w.customer(), day = await w.ahead(), jobs = [];
  while (await w.taken(day) < 6) {
    const who = jobs.length % 2 ? a : b;
    jobs.push(await w.newJob(who, day, jobs.length % 3 ? who.key : w.admin));
    ok(jobs.length <= 6, 'the list must show the jobs of the day');
  }
  const last = await w.customer(), car = await w.car(last);
  await w.no(w.sendJob(car, day, last.key), 'one car too many, by a customer');
  await w.no(w.sendJob(car, day), 'one car too many, by the back office');
  if (jobs.length) {
    await w.cancel(w.admin, jobs.pop());
    jobs.push(await w.job(car, day, last.key));
  }
  for (const j of jobs) await w.cancel(w.admin, j);
});

test(['r06'], 'customers book their own cars', async (w) => {
  const a = await w.customer(), b = await w.customer(), car = await w.car(a), day = await w.ahead();
  await w.no(w.sendJob(car, day, b.key), 'the car of another customer');
  await w.job(car, day, a.key);
});

test(['r07'], 'a car has one open job', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), car = await w.car(c);
  const first = await w.job(car);
  await w.no(w.sendJob(car, past()), 'a second job while booked');
  await w.cancel(w.admin, first);
  const second = await w.estimate(m, await w.job(car));
  await w.no(w.sendJob(car, past()), 'a second job while estimated');
  await w.reject(c, second);
  await w.job(car);
});

test(['r07'], 'a car is busy until it is handed back', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), car = await w.car(c);
  const est = await w.estimate(m, await w.job(car));
  await w.approve(c, est);
  await w.no(w.sendJob(car, past()), 'a second job while approved');
  const done = await w.finish(m, est);
  await w.no(w.sendJob(car, past()), 'a second job while finished');
  await w.handBack(done);
  await w.job(car);
});

test(['r08'], 'a repeated booking gives the first job', async (w) => {
  const c = await w.customer(), car = await w.car(c), day = await w.ahead(), key = randomUUID();
  const body = { car_id: car.id, day, problem: 'It does not start' };
  const book = () => w.send(c.key, '/jobs', body, { 'Idempotency-Key': key });
  const first = await w.good(book(), 'first booking', 201);
  for (let i = 0; i < 2; i++) {
    const res = await book();
    ok(res.status === 200 || res.status === 201, `repeated booking: got ${res.status}`);
    ok(sameId(res.json?.id, first.id), 'repeated booking: the same job');
  }
  eq((await w.jobs()).filter((j) => sameId(j.car_id, car.id)).length, 1, 'jobs of the car');
});

test(['r08'], 'the key of a booking is of its caller', async (w) => {
  const a = await w.customer(), b = await w.customer(), carA = await w.car(a), carB = await w.car(b), key = randomUUID();
  const day = await w.ahead();
  const one = await w.good(w.sendJob(carA, day, a.key, key), 'booking of one customer', 201);
  const two = await w.good(w.sendJob(carB, day, b.key, key), 'booking of the other, with the same key', 201);
  ok(!sameId(one.id, two.id), 'two callers get two jobs');
  ok(sameId(two.car_id, carB.id), 'the second caller gets a job of their car');
  const body = { car_id: (await w.car(a)).id, day: past(), problem: 'Lights' }, headers = { 'Idempotency-Key': randomUUID() };
  const first = await w.good(w.send(w.admin, '/jobs', body, headers), 'booking of the back office', 201);
  const again = await w.send(w.admin, '/jobs', body, headers);
  ok(again.status === 200 || again.status === 201, `repeated booking of the back office: got ${again.status}`);
  ok(sameId(again.json?.id, first.id), 'the back office gets the first job');
});

test(['r09'], 'customers see their own jobs', async (w) => {
  const a = await w.customer(), b = await w.customer(), m = await w.mechanic();
  const mine = await w.newJob(a), later = await w.estimated(a, m), theirs = await w.newJob(b);
  for (const j of [mine, later]) {
    await w.no(w.sendGet(j, b.key), 'the job of another customer');
    ok(!await w.lists(j, b.key), 'the job of another customer is not in the list');
    await w.get(j, a.key);
    ok(await w.lists(j, a.key), 'the own job is in the list');
  }
  ok(await w.lists(theirs, b.key), 'the own job is in the list of the other');
});

test(['r10'], 'mechanics see what is booked and what is theirs', async (w) => {
  const c = await w.customer(), a = await w.mechanic(), b = await w.mechanic();
  const booked = await w.newJob(c), est = await w.estimated(c, a), done = await w.finished(c, a), dropped = await w.newJob(c);
  await w.cancel(w.admin, dropped);
  for (const m of [a, b]) {
    await w.get(booked, m.key);
    ok(await w.lists(booked, m.key), 'a booked job is in the list');
    await w.no(w.sendGet(dropped, m.key), 'a cancelled job without a mechanic');
    ok(!await w.lists(dropped, m.key), 'a cancelled job without a mechanic is not in the list');
  }
  for (const j of [est, done]) {
    await w.get(j, a.key);
    ok(await w.lists(j, a.key), 'the own job is in the list');
    await w.no(w.sendGet(j, b.key), 'the job of another mechanic');
    ok(!await w.lists(j, b.key), 'the job of another mechanic is not in the list');
  }
});

test(['r11'], 'the list of jobs has an order', async (w) => {
  const c = await w.customer(), base = past();
  back += 8;
  const early = open(plus(base, -5), -1), days = [base, early, open(plus(base, -2), -1), early, base, early];
  const made = [];
  for (const day of days) made.push({ ...(await w.newJob(c, day)), n: made.length });
  const wanted = [...made].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.n - b.n)).map((j) => String(j.id)).join();
  const mine = new Set(made.map((j) => String(j.id)));
  for (const key of [w.admin, c.key]) {
    eq((await w.jobs(key)).map((j) => String(j.id)).filter((id) => mine.has(id)).join(), wanted, 'order of the jobs');
  }
});

test(['r12'], 'a job stays with its mechanic for the estimate', async (w) => {
  const c = await w.customer(), a = await w.mechanic(), b = await w.mechanic();
  const j = await w.estimated(c, a);
  await w.no(w.sendEstimate(b, j, 90), 'the estimate of another mechanic');
  const now = await w.get(j);
  ok(sameId(now.mechanic_id, a.id), 'mechanic_id');
  eq(now.estimate.labour_minutes, 60, 'the estimate stays');
});

test(['r12'], 'a job stays with its mechanic for the work', async (w) => {
  const c = await w.customer(), a = await w.mechanic(), b = await w.mechanic();
  const j = await w.approved(c, a);
  await w.no(w.sendFinish(b, j), 'the work of another mechanic');
  await w.status(j, 'approved');
  await w.finish(a, j);
});

test(['r13'], 'a mechanic has so many jobs in hand', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), jobs = [];
  for (let i = 0; i < 5; i++) jobs.push(await w.estimated(c, m));
  await w.approve(c, jobs[0]);
  await w.approve(c, jobs[1]);
  const next = await w.newJob(c);
  await w.no(w.sendEstimate(m, next), 'one job too many');
  await w.status(next, 'booked');
  await w.cancel(w.admin, jobs[4]);
  await w.estimate(m, next);
  await w.no(w.sendEstimate(m, await w.newJob(c)), 'one job too many again');
});

test(['r13'], 'jobs that ended leave the hands of the mechanic', async (w) => {
  const c = await w.customer(), m = await w.mechanic();
  await w.finished(c, m);
  await w.reject(c, await w.estimated(c, m));
  for (let i = 0; i < 5; i++) await w.estimated(c, m);
  await w.no(w.sendEstimate(m, await w.newJob(c)), 'one job too many');
});

test(['r14'], 'no estimate before the car is here', async (w) => {
  await steady();
  const c = await w.customer(), m = await w.mechanic();
  const far = await w.newJob(c, await w.ahead(), c.key);
  await w.no(w.sendEstimate(m, far), 'estimate of a job for a later day');
  await w.status(far, 'booked');
  let day = open(fromToday(1), 1);
  while (await w.taken(day) >= 6) day = open(plus(day, 1), 1);
  const near = await w.newJob(c, day);
  await w.no(w.sendEstimate(m, near), 'estimate of a job for the next working day');
  await w.cancel(w.admin, near);
  const today = fromToday(0);
  if (!isSunday(today) && await w.taken(today) < 6) {
    const now = await w.newJob(c, today);
    await w.estimate(m, now);
    await w.cancel(w.admin, now);
  }
  await w.estimated(c, m);
});

test(['r15'], 'an estimate has a least labour', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), j = await w.newJob(c);
  await w.no(w.sendEstimate(m, j, 29), '29 minutes');
  await w.no(w.sendEstimate(m, j, 15), '15 minutes');
  await w.status(j, 'booked');
  await w.estimate(m, j, 30);
});

test(['r15'], 'the finished work has a least labour', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), j = await w.approved(c, m);
  await w.no(w.sendFinish(m, j, { minutes: 29 }), '29 minutes');
  await w.no(w.sendFinish(m, j, { minutes: 15 }), '15 minutes');
  await w.status(j, 'approved');
  await w.finish(m, j, { minutes: 30 });
});

test(['r16'], 'an estimate is valid for some time', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), a = await w.newJob(c), b = await w.newJob(c);
  const at = (ms) => timeText(Date.now() + ms);
  await w.no(w.sendEstimate(m, a, 60, [], at(-HOUR)), 'valid until an hour ago');
  await w.no(w.sendEstimate(m, a, 60, [], at(-3 * DAY)), 'valid until some days ago');
  await w.status(a, 'booked');
  await w.estimate(m, a, 60, [], at(HOUR));
  // Whole days here, so that a limit counted in days or in hours gives the same answer.
  await w.no(w.sendEstimate(m, b, 60, [], at(15 * DAY + HOUR)), 'valid for too long');
  await w.status(b, 'booked');
  await w.estimate(m, b, 60, [], at(14 * DAY - HOUR));
});

test(['r17'], 'a mechanic changes an estimate that was sent', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), first = await w.estimated(c, m, 60);
  const second = await w.estimate(m, first, 120);
  eq(second.status, 'estimated', 'status');
  eq(second.estimate.labour_minutes, 120, 'labour_minutes');
  eq(second.estimate.price_minor, 2 * first.estimate.price_minor, 'price of the new estimate');
  eq((await w.approve(c, second)).status, 'approved', 'status after the answer');
});

test(['r17'], 'a mechanic changes an estimate that was approved', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), first = await w.approved(c, m, 60);
  const second = await w.estimate(m, first, 120);
  eq(second.status, 'estimated', 'status');
  await w.no(w.sendFinish(m, first, { minutes: 120 }), 'finish before the new answer');
  await w.approve(c, second);
  eq((await w.finish(m, second, { minutes: 120 })).work.price_minor, second.estimate.price_minor, 'price of the work');
});

test(['r18'], 'an answer can come too late', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), a = await w.newJob(c), b = await w.newJob(c);
  const until = (Math.floor(Date.now() / 1000) + 4) * 1000;
  const one = await w.estimate(m, a, 60, [], timeText(until)), two = await w.estimate(m, b, 60, [], timeText(until));
  while (Date.now() < until + 250) await sleep(Math.max(20, until + 250 - Date.now()));
  await w.no(w.sendAnswer(c, one, 'approve'), 'approve too late');
  await w.no(w.sendAnswer(c, two, 'reject'), 'reject too late');
  await w.status(a, 'estimated');
  await w.status(b, 'estimated');
  eq((await w.get(b)).charged_minor, 0, 'charged_minor');
});

test(['r19'], 'an answer carries the price that was seen', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), j = await w.estimated(c, m), price = j.estimate.price_minor;
  for (const wrong of [price - 1, price + 1, price * 2]) {
    await w.no(w.sendAnswer(c, j, 'approve', wrong), 'approve another price');
    await w.no(w.sendAnswer(c, j, 'reject', wrong), 'reject another price');
  }
  const now = await w.get(j);
  eq(now.status, 'estimated', 'status');
  eq(now.charged_minor, 0, 'charged_minor');
  await w.approve(c, j);
});

test(['r20'], 'approving twice is approving once', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), part = await w.part(1000, 10);
  const j = await w.approved(c, m, 60, [w.use(part, 3)]);
  const again = await w.approve(c, j);
  ok(sameId(again.id, j.id), 'the same job');
  eq(again.status, 'approved', 'status');
  eq(again.charged_minor, 0, 'charged_minor');
  eq(await w.stock(part), 7, 'stock');
});

test(['r20'], 'rejecting twice is rejecting once', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), j = await w.reject(c, await w.estimated(c, m));
  const again = await w.reject(c, j);
  eq(again.status, 'rejected', 'status');
  eq(again.charged_minor, j.charged_minor, 'charged_minor');
});

test(['r21'], 'a rejection has a charge', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), j = await w.reject(c, await w.estimated(c, m));
  eq(j.charged_minor, 3000, 'charged_minor');
  eq((await w.get(j)).charged_minor, 3000, 'charged_minor of the stored job');
});

test(['r22'], 'an approval needs its parts', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), plenty = await w.part(1000, 10), few = await w.part(1000, 5);
  const one = await w.estimated(c, m, 60, [w.use(few, 4)]);
  const two = await w.estimated(c, m, 60, [w.use(plenty, 2), w.use(few, 2)]);
  const three = await w.estimated(c, m, 60, [w.use(few, 1)]);
  await w.approve(c, one);
  await w.no(w.sendAnswer(c, two, 'approve'), 'approve without enough parts');
  await w.status(two, 'estimated');
  eq(await w.stock(plenty), 10, 'stock of the part there was enough of');
  eq(await w.stock(few), 1, 'stock of the part there was not enough of');
  await w.approve(c, three);
  eq(await w.stock(few), 0, 'stock after the last one');
});

test(['r23'], 'a cancelled job gives its parts back', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), a = await w.part(1000, 10), b = await w.part(1000, 3);
  const j = await w.approved(c, m, 60, [w.use(a, 4), w.use(b, 3)]);
  await w.cancel(w.admin, j);
  eq(await w.stock(a), 10, 'stock of the first part');
  eq(await w.stock(b), 3, 'stock of the second part');
  // One that was never approved has nothing to give back.
  await w.cancel(w.admin, await w.estimated(c, m, 60, [w.use(a, 4)]));
  eq(await w.stock(a), 10, 'stock after cancelling an estimate');
});

test(['r24'], 'the stock follows the real work', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), a = await w.part(100, 20), b = await w.part(100, 20), d = await w.part(100, 20), e = await w.part(100, 20);
  const j = await w.approved(c, m, 600, [w.use(a, 5), w.use(b, 5), w.use(d, 5)]);
  await w.finish(m, j, { minutes: 600, parts: [w.use(a, 3), w.use(b, 6), w.use(e, 2)] });
  eq(await w.stock(a), 17, 'stock of a part used less');
  eq(await w.stock(b), 14, 'stock of a part used more');
  eq(await w.stock(d), 20, 'stock of a part not used');
  eq(await w.stock(e), 18, 'stock of a part that was not in the estimate');
});

test(['r25'], 'how the minutes of an estimate count', async (w) => {
  const c = await w.customer(), m = await w.mechanic(12000);
  const price = async (minutes) => (await w.estimated(c, m, minutes)).estimate.price_minor;
  const hour = await price(60);
  eq(await price(46), hour, '46 minutes and an hour');
  eq(await price(59), hour, '59 minutes and an hour');
  eq((await price(61)) * 4, hour * 5, '61 minutes and an hour and a quarter');
  eq((await price(45)) * 4, hour * 3, '45 minutes and three quarters');
});

test(['r25'], 'how the minutes of the work count', async (w) => {
  const c = await w.customer(), m = await w.mechanic(12000), j = await w.approved(c, m, 120);
  const done = await w.finish(m, j, { minutes: 106 });
  eq(done.work.labour_minutes, 106, 'labour_minutes');
  eq(done.work.price_minor, j.estimate.price_minor, 'price of the work');
});

test(['r26'], 'who gets the discount', async (w) => {
  const c = await w.customer(), fresh = await w.customer(), m = await w.mechanic(), part = await w.part(2000);
  const price = async (who, parts) => {
    const j = await w.estimated(who, m, 60, parts);
    await w.cancel(w.admin, j);
    return j.estimate.price_minor;
  };
  const labour = await price(fresh, []), both = await price(fresh, [w.use(part, 1)]);
  await w.handedBack(c, m);
  await w.handedBack(c, m);
  const third = await w.finished(c, m);
  eq(await price(c, [w.use(part, 1)]), both, 'price before the discount');
  await w.handBack(third);
  eq((await price(c, [w.use(part, 1)])) * 10, both * 10 - labour, 'price with the discount');
  eq(await price(fresh, [w.use(part, 1)]), both, 'price for another customer');
});

test(['r26'], 'the work keeps the discount of its estimate', async (w) => {
  const c = await w.customer(), m = await w.mechanic();
  await w.handedBack(c, m);
  await w.handedBack(c, m);
  const without = await w.approved(c, m);
  await w.handedBack(c, m);
  const withIt = await w.approved(c, m);
  eq(withIt.estimate.price_minor * 10, without.estimate.price_minor * 9, 'price of the estimate with the discount');
  eq((await w.finish(m, withIt)).work.price_minor, withIt.estimate.price_minor, 'price of the work with the discount');
  eq((await w.finish(m, without)).work.price_minor, without.estimate.price_minor, 'price of the work without the discount');
});

test(['r27'], 'prices have the tax', async (w) => {
  const c = await w.customer(), m = await w.mechanic(10000), part = await w.part(1000);
  eq((await w.estimated(c, m, 60)).estimate.price_minor, 12100, 'price of the labour');
  const j = await w.approved(c, m, 60, [w.use(part, 3)]);
  eq(j.estimate.price_minor, 15730, 'price of labour and parts');
  const done = await w.finish(m, j, { parts: [w.use(part, 2)] });
  eq(done.work.price_minor, 14520, 'price of the work');
  eq(done.charged_minor, 14520, 'charged_minor');
});

test(['r28'], 'how a price gets to whole cents', async (w) => {
  const c = await w.customer(), exact = await w.mechanic(10000);
  // What the service adds on top of 10000, so that this test does not depend on the tax.
  const top = BigInt((await w.estimated(c, exact, 60)).estimate.price_minor);
  for (const [hourly, partPrice] of [[100, 0], [4007, 0], [4003, 0], [4002, 1002], [4001, 1003], [4005, 1001]]) {
    const m = await w.mechanic(hourly), parts = partPrice ? [w.use(await w.part(partPrice), 1)] : [];
    const twice = BigInt(hourly + 2 * partPrice); // twice the price of half an hour and the part
    const wanted = Number((2n * twice * top + 20000n) / 40000n);
    eq((await w.estimated(c, m, 30, parts)).estimate.price_minor, wanted, `price of half an hour at ${hourly} and ${partPrice} of parts`);
  }
});

test(['r29'], 'the work uses the prices of the estimate', async (w) => {
  const c = await w.customer(), m = await w.mechanic(100000), up = await w.part(1000), down = await w.part(1000);
  const list = [w.use(up, 2), w.use(down, 2)];
  const est = await w.estimated(c, m, 60, list);
  await w.deliver(up, 1, 1500);
  eq((await w.get(est)).estimate.price_minor, est.estimate.price_minor, 'the estimate keeps its price');
  await w.approve(c, est);
  await w.deliver(down, 1, 700);
  const done = await w.finish(m, est, { parts: list });
  eq(done.work.price_minor, est.estimate.price_minor, 'price of the work');
});

test(['r29'], 'a part that was not in the estimate has its own price', async (w) => {
  const c = await w.customer(), m = await w.mechanic(100000), known = await w.part(1000), extra = await w.part(1000);
  const est = await w.approved(c, m, 60, [w.use(known, 1)]);
  const unit = (await w.estimated(c, m, 60, [w.use(known, 2)])).estimate.price_minor - est.estimate.price_minor; // 1000 with the tax
  await w.deliver(known, 1, 4000);
  await w.deliver(extra, 1, 3000);
  const done = await w.finish(m, est, { parts: [w.use(known, 2), w.use(extra, 1)] });
  eq(done.work.price_minor - est.estimate.price_minor, 4 * unit, 'what the extra parts add');
});

test(['r30'], 'the work does not cost much more than approved', async (w) => {
  const c = await w.customer(), m = await w.mechanic(1000), j = await w.approved(c, m, 600);
  await w.no(w.sendFinish(m, j, { minutes: 675 }), 'too far above');
  await w.no(w.sendFinish(m, j, { minutes: 1200 }), 'twice the price');
  const now = await w.get(j);
  eq(now.status, 'approved', 'status');
  eq(now.work, null, 'work');
  eq((await w.finish(m, j, { minutes: 660 })).work.price_minor * 10, j.estimate.price_minor * 11, 'price at the limit');
});

test(['r31'], 'when the work can be finished', async (w) => {
  await steady();
  const c = await w.customer(), m = await w.mechanic(), a = await w.approved(c, m), b = await w.approved(c, m);
  await w.no(w.sendFinish(m, a, { on: plus(a.day, -1) }), 'the day before the car came');
  await w.no(w.sendFinish(m, a, { on: fromToday(1) }), 'tomorrow');
  await w.status(a, 'approved');
  eq((await w.finish(m, a, { on: a.day })).finished_on, a.day, 'finished on the day the car came');
  await w.finish(m, b, { on: fromToday(0) });
});

test(['r32'], 'when a car can be handed back', async (w) => {
  await steady();
  const c = await w.customer(), m = await w.mechanic(), j = await w.finished(c, m, fromToday(0));
  await w.no(w.sendBack(j, fromToday(-1)), 'before it was finished');
  await w.no(w.sendBack(j, fromToday(1)), 'tomorrow');
  await w.status(j, 'finished');
  eq((await w.handBack(j, fromToday(0))).handed_back_on, fromToday(0), 'handed_back_on');
});

test(['r33'], 'what a car that stays costs', async (w) => {
  const c = await w.customer(), m = await w.mechanic();
  for (const [days, extra] of [[3, 0], [4, 1000], [10, 7000]]) {
    const j = await w.finished(c, m), total = j.charged_minor + extra;
    eq((await w.handBack(j, plus(j.finished_on, days), total)).charged_minor, total, `charged_minor after ${days} days`);
  }
});

test(['r34'], 'the car leaves when it is paid', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), j = await w.finished(c, m), price = j.charged_minor;
  for (const paid of [0, price - 1, price + 1]) await w.no(w.sendBack(j, j.finished_on, paid), 'another amount');
  const now = await w.get(j);
  eq(now.status, 'finished', 'status');
  eq(now.handed_back_on, null, 'handed_back_on');
  await w.handBack(j);
});

test(['r35'], 'who can cancel, and when', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), est = await w.estimated(c, m), agreed = await w.approved(c, m);
  await w.no(w.sendCancel(c.key, est), 'the customer, once estimated');
  await w.no(w.sendCancel(c.key, agreed), 'the customer, once approved');
  await w.status(est, 'estimated');
  await w.status(agreed, 'approved');
  eq((await w.cancel(w.admin, est)).status, 'cancelled', 'the back office, once estimated');
  eq((await w.cancel(w.admin, agreed)).status, 'cancelled', 'the back office, once approved');
});

test(['r36'], 'what a cancellation costs', async (w) => {
  const c = await w.customer(), m = await w.mechanic();
  eq((await w.cancel(c.key, await w.newJob(c))).charged_minor, 2000, 'by the customer, late');
  eq((await w.cancel(c.key, await w.newJob(c, await w.ahead(), c.key))).charged_minor, 0, 'by the customer, in time');
  eq((await w.cancel(w.admin, await w.newJob(c))).charged_minor, 0, 'by the back office');
  eq((await w.cancel(w.admin, await w.approved(c, m))).charged_minor, 0, 'by the back office, once approved');
});

test(['r36'], 'a cancellation around today', async (w) => {
  await steady();
  const c = await w.customer(), today = fromToday(0);
  let next = open(fromToday(1), 1);
  while (await w.taken(next) >= 6) next = open(plus(next, 1), 1);
  eq((await w.cancel(c.key, await w.newJob(c, next, c.key))).charged_minor, 0, 'for the next working day');
  if (!isSunday(today) && await w.taken(today) < 6) eq((await w.cancel(c.key, await w.newJob(c, today))).charged_minor, 2000, 'for today');
  eq((await w.cancel(c.key, await w.newJob(c, past()))).charged_minor, 2000, 'for a day that has passed');
});

// ---- Several rules together ----

test(['r13', 'r17'], 'a full mechanic changes an estimate', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), jobs = [];
  for (let i = 0; i < 5; i++) jobs.push(await w.estimated(c, m));
  eq((await w.estimate(m, jobs[3], 90)).estimate.labour_minutes, 90, 'labour_minutes');
  await w.no(w.sendEstimate(m, await w.newJob(c)), 'one job too many');
});

test(['r17', 'r19'], 'an answer to the old estimate is refused', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), first = await w.estimated(c, m, 60), second = await w.estimate(m, first, 120);
  await w.no(w.sendAnswer(c, first, 'approve'), 'the old price');
  await w.approve(c, second);
});

test(['r17', 'r23'], 'a new estimate gives the parts back', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), part = await w.part(1000, 5);
  const first = await w.approved(c, m, 60, [w.use(part, 4)]);
  const second = await w.estimate(m, first, 60, [w.use(part, 3)]);
  eq(await w.stock(part), 5, 'stock after the new estimate');
  await w.approve(c, second);
  eq(await w.stock(part), 2, 'stock after the new answer');
});

test(['r22', 'r24'], 'the work needs its extra parts', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), a = await w.part(100, 10), b = await w.part(100, 3);
  const j = await w.approved(c, m, 600, [w.use(a, 5), w.use(b, 2)]);
  await w.no(w.sendFinish(m, j, { minutes: 600, parts: [w.use(a, 2), w.use(b, 4)] }), 'finish without enough parts');
  await w.status(j, 'approved');
  eq(await w.stock(a), 5, 'stock of the first part');
  eq(await w.stock(b), 1, 'stock of the second part');
  await w.finish(m, j, { minutes: 600, parts: [w.use(a, 2), w.use(b, 3)] });
  eq(await w.stock(a), 8, 'stock of the first part at the end');
  eq(await w.stock(b), 0, 'stock of the second part at the end');
});

test(['r33', 'r34'], 'a car that stayed leaves when all is paid', async (w) => {
  const c = await w.customer(), m = await w.mechanic(), j = await w.finished(c, m), day = plus(j.finished_on, 5);
  await w.no(w.sendBack(j, day, j.charged_minor), 'only the work');
  eq((await w.get(j)).charged_minor, j.charged_minor, 'charged_minor after the refusal');
  eq((await w.handBack(j, day, j.charged_minor + 2000)).status, 'handed_back', 'status');
});

test(['r25', 'r26', 'r27', 'r28'], 'a whole price', async (w) => {
  const c = await w.customer(), m = await w.mechanic(4004), part = await w.part(333);
  for (let i = 0; i < 3; i++) await w.handedBack(c, m);
  eq((await w.estimated(c, m, 50, [w.use(part, 3)])).estimate.price_minor, 5569, 'price of the estimate');
});
