// The second exam of the garage: what no brief says and any sound service does. Black-box HTTP tests that look at the state
// at the end, read by the API. Where the brief leaves freedom every sound answer is accepted. Each test makes its own data;
// most jobs are on days long past, written down by the office.
import { randomInt, randomBytes, randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const SEC = 1000, HOUR = 3600000, DAY = 86400000;
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const fromToday = (n) => dayOf(Date.now() + n * DAY);
const plus = (d, n) => dayOf(Date.parse(d) + n * DAY);
const timeOf = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const isSunday = (d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 0;
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const word = () => randomBytes(5).toString('hex');
const same = (a, b, what) => eq(JSON.stringify(a), JSON.stringify(b), what);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const works = (res, status, what) => { if (![status].flat().includes(res.status)) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 200)}`); return res.json; };
const good = (res) => res.status === 200 || res.status === 201;
// Of several calls at the same moment some can be refused, also with a "busy, try again" (503). No other failure is sound.
const calm = (all, what) => { for (const r of all) ok(good(r) || (r.status >= 400 && r.status < 500) || r.status === 503, `${what}: got ${r.status}`); return all.filter(good).map((r) => r.json); };
const mix = (all) => { const a = [...all]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const later = (ms, act) => new Promise((r) => setTimeout(r, ms)).then(act);

// ---- Calls
const call = (ctx, method, path, options) => ctx.req(method, path, { timeoutMs: 30 * SEC, ...options });
const admin = (ctx, method, path, body, headers) => call(ctx, method, path, { key: ctx.adminKey, body, headers });
async function person(ctx, body) {
  const p = works(await admin(ctx, 'POST', '/people', { name: `${ctx.prefix} ${word()}`, ...body }), 201, 'POST /people');
  ok(p?.id !== undefined && p.id !== null && typeof p.api_key === 'string' && p.api_key, 'POST /people: id and api_key are needed');
  return { id: p.id, key: p.api_key, name: p.name };
}
const customer = (ctx, more) => person(ctx, { role: 'customer', ...more });
const mechanic = (ctx, hourly_minor = 10000) => person(ctx, { role: 'mechanic', hourly_minor });
const plate = () => randomBytes(4).toString('hex').toUpperCase();
const sendCar = (ctx, who, p = plate(), more = {}) => call(ctx, 'POST', '/cars', { key: who.key, body: { plate: p, model: 'Corolla', ...more } });
const car = async (ctx, who, p) => works(await sendCar(ctx, who, p), 201, 'POST /cars');
async function part(ctx, stock = 100, price_minor = 1000) {
  return works(await admin(ctx, 'POST', '/parts', { name: `Part ${word()}`, price_minor, stock }), 201, 'POST /parts');
}
async function stock(ctx, p) {
  const all = works(await admin(ctx, 'GET', '/parts'), 200, 'GET /parts')?.parts;
  const found = all?.find((x) => sameId(x.id, p.id));
  ok(isInt(found?.stock), 'the part is in the list, with its stock');
  return found.stock;
}
const use = (p, quantity) => ({ part_id: p.id, quantity });

// A day long past that is not a Sunday. Far enough back that nobody else is likely to have it.
const past = (from = 4000, to = 14000) => { for (;;) { const d = fromToday(-randomInt(from, to)); if (!isSunday(d)) return d; } };
const jobs = async (ctx, key = ctx.adminKey) => {
  const all = works(await call(ctx, 'GET', '/jobs', { key }), 200, 'GET /jobs')?.jobs;
  ok(Array.isArray(all), 'GET /jobs: "jobs" has to be a list');
  return all;
};
async function emptyDay(ctx) {
  const used = new Set((await jobs(ctx)).map((j) => j.day));
  // Its own stretch of days: a day that this fills up is not met again by the tests that take any day.
  let d = past(15000, 19000); while (used.has(d)) d = past(15000, 19000);
  return d;
}
const book = (ctx, c, d = past(), key = ctx.adminKey, idem = randomUUID(), more = {}) =>
  call(ctx, 'POST', '/jobs', { key, body: { car_id: c.id, day: d, problem: `Noise ${word()}`, ...more }, headers: { 'Idempotency-Key': idem } });
const job = async (ctx, who, d) => works(await book(ctx, await car(ctx, who), d), 201, 'POST /jobs');
const get = async (ctx, j) => works(await admin(ctx, 'GET', `/jobs/${j.id}`), 200, 'GET /jobs/{id}');
const inDays = (n) => timeOf(Date.now() + n * DAY);
const estimate = (ctx, m, j, minutes = 60, parts = [], until = inDays(5)) =>
  call(ctx, 'POST', `/jobs/${j.id}/estimate`, { key: m.key, body: { labour_minutes: minutes, parts, valid_until: until } });
const answer = (ctx, who, j, decision = 'approve', price = j.estimate.price_minor) => call(ctx, 'POST', `/jobs/${j.id}/answer`, { key: who.key, body: { decision, price_minor: price } });
const finish = (ctx, m, j, { minutes = 60, parts = [], on = j.day } = {}) => call(ctx, 'POST', `/jobs/${j.id}/finish`, { key: m.key, body: { labour_minutes: minutes, parts, finished_on: on } });
const back = (ctx, j, d = j.finished_on, paid = j.charged_minor) => admin(ctx, 'POST', `/jobs/${j.id}/hand-back`, { day: d, paid_minor: paid });
const drop = (ctx, key, j) => call(ctx, 'POST', `/jobs/${j.id}/cancel`, { key });

const estimated = async (ctx, who, m, minutes, parts) => works(await estimate(ctx, m, await job(ctx, who), minutes, parts), 200, 'estimate');
const approved = async (ctx, who, m, minutes, parts) => works(await answer(ctx, who, await estimated(ctx, who, m, minutes, parts)), 200, 'approve');
const finished = async (ctx, who, m) => works(await finish(ctx, m, await approved(ctx, who, m)), 200, 'finish');

const T = (kind, name, fn) => ({ kind, name, fn });
const all = [
  // ---- At the same moment
  T('together', 'many cars booked for one day', async (ctx) => {
    const who = await customer(ctx);
    for (let round = 0; round < 3; round++) {
      const d = await emptyDay(ctx), cars = [];
      for (let i = 0; i < 11; i++) cars.push(await car(ctx, who));
      const won = calm(await Promise.all(cars.map((c) => book(ctx, c, d))), 'bookings at the same moment');
      ok(won.length <= 6, `cars of one day: ${won.length}`);
      eq((await jobs(ctx)).filter((j) => j.day === d).length, won.length, 'jobs of the day');
    }
  }),
  T('together', 'one car booked many times', async (ctx) => {
    const who = await customer(ctx);
    for (let round = 0; round < 3; round++) {
      const c = await car(ctx, who);
      const won = calm(await Promise.all(list(8, () => book(ctx, c))), 'bookings at the same moment');
      ok(won.length <= 1, `open jobs of one car: ${won.length}`);
      eq((await jobs(ctx)).filter((j) => sameId(j.car_id, c.id)).length, won.length, 'jobs of the car');
      if (!won.length) works(await book(ctx, c), 201, 'a booking after all were refused');
    }
  }),
  T('together', 'one plate registered many times', async (ctx) => {
    const people = await Promise.all(list(8, () => customer(ctx)));
    for (let round = 0; round < 3; round++) {
      const p = plate(), typed = [p, p.toLowerCase(), `${p.slice(0, 4)} ${p.slice(4)}`, ` ${p} `];
      const won = calm(await Promise.all(people.map((c, i) => sendCar(ctx, c, typed[i % 4]))), 'registrations at the same moment');
      ok(won.length <= 1, `one plate, ${won.length} cars`);
    }
  }),
  T('together', 'two mechanics estimate the same job', async (ctx) => {
    const who = await customer(ctx), two = [await mechanic(ctx), await mechanic(ctx)];
    for (let round = 0; round < 3; round++) {
      const j = await job(ctx, who);
      const res = await Promise.all(list(8, (i) => estimate(ctx, two[i % 2], j, 60 + 30 * (i % 2)))); calm(res, 'estimates at the same moment');
      const winners = new Set(res.map((r, i) => (good(r) ? i % 2 : null)).filter((x) => x !== null));
      ok(winners.size <= 1, 'both mechanics were told that the job is theirs');
      if (winners.size) {
        const [w] = winners, now = await get(ctx, j);
        ok(sameId(now.mechanic_id, two[w].id), 'mechanic_id'); eq(now.estimate.labour_minutes, 60 + 30 * w, 'the estimate of the mechanic of the job');
      }
    }
  }),
  T('together', 'a mechanic estimates many jobs at once', async (ctx) => {
    const who = await customer(ctx);
    for (let round = 0; round < 2; round++) {
      const m = await mechanic(ctx), booked = [];
      for (let i = 0; i < 10; i++) booked.push(await job(ctx, who));
      const won = calm(await Promise.all(booked.map((j) => estimate(ctx, m, j))), 'estimates at the same moment');
      ok(won.length <= 5, `jobs in hand of one mechanic: ${won.length}`);
      eq((await jobs(ctx)).filter((j) => sameId(j.mechanic_id, m.id) && j.status === 'estimated').length, won.length, 'jobs of the mechanic');
    }
  }),
  T('together', 'approvals that want the same parts', async (ctx) => {
    const who = await customer(ctx);
    for (let round = 0; round < 2; round++) {
      const p = await part(ctx, 5), m = await mechanic(ctx), sent = [];
      for (let i = 0; i < 5; i++) sent.push(await estimated(ctx, who, m, 60, [use(p, 2)]));
      const won = calm(await Promise.all(sent.map((j) => answer(ctx, who, j))), 'approvals at the same moment');
      ok(won.length <= 2, `five pieces, ${won.length} jobs that take two`);
      eq(await stock(ctx, p), 5 - 2 * won.length, 'stock');
      const now = await Promise.all(sent.map((j) => get(ctx, j)));
      eq(now.filter((j) => j.status === 'approved').length, won.length, 'approved jobs');
    }
  }),
  T('together', 'the same approval many times', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx);
    for (let round = 0; round < 3; round++) {
      const p = await part(ctx, 20), j = await estimated(ctx, who, m, 60, [use(p, 3)]);
      calm(await Promise.all(list(8, () => answer(ctx, who, j))), 'approvals at the same moment');
      works(await answer(ctx, who, j), 200, 'the approval once more');
      eq(await stock(ctx, p), 17, 'stock'); eq((await get(ctx, j)).status, 'approved', 'status');
    }
  }),
  T('together', 'yes and no at the same moment', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx);
    for (let round = 0; round < 4; round++) {
      const p = await part(ctx, 10), j = await estimated(ctx, who, m, 60, [use(p, 3)]);
      const done = calm(await Promise.all(list(8, (i) => answer(ctx, who, j, i % 2 === round % 2 ? 'approve' : 'reject'))), 'answers at the same moment');
      const now = await get(ctx, j), said = new Set(done.map((x) => x.status));
      ok(said.size <= 1, 'the customer was told yes and no');
      if (said.size) eq(now.status, [...said][0], 'status');
      eq(await stock(ctx, p), now.status === 'approved' ? 7 : 10, 'stock'); eq(now.charged_minor, now.status === 'rejected' ? 3000 : 0, 'charged_minor');
    }
  }),
  T('together', 'approving and cancelling the same job', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx);
    for (const lag of [0, 0, 4, 12]) {
      const p = await part(ctx, 10), j = await estimated(ctx, who, m, 60, [use(p, 3)]);
      const [a, b] = await Promise.all([later(lag, () => answer(ctx, who, j)), drop(ctx, ctx.adminKey, j)]); calm([a, b], 'approving and cancelling at the same moment');
      const now = await get(ctx, j);
      if (good(b)) eq(now.status, 'cancelled', 'a job that was cancelled stays so');
      eq(await stock(ctx, p), now.status === 'approved' ? 7 : 10, 'stock');
    }
  }),
  T('together', 'approving and estimating again', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx);
    for (const lag of [0, 0, 4, 12]) {
      const p = await part(ctx, 10), j = await estimated(ctx, who, m, 60, [use(p, 3)]);
      const [a, b] = await Promise.all([later(lag, () => answer(ctx, who, j)), estimate(ctx, m, j, 120, [use(p, 5)])]); calm([a, b], 'answering and estimating at the same moment');
      const now = await get(ctx, j);
      if (good(b)) { eq(now.status, 'estimated', 'a new estimate waits for its answer'); eq(now.estimate.labour_minutes, 120, 'the new estimate'); }
      eq(await stock(ctx, p), now.status === 'approved' ? 10 - now.estimate.parts[0].quantity : 10, 'stock');
    }
  }),
  T('together', 'the same job finished many times', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx);
    for (let round = 0; round < 3; round++) {
      const p = await part(ctx, 20), j = await approved(ctx, who, m, 600, [use(p, 4)]);
      calm(await Promise.all(list(8, () => finish(ctx, m, j, { minutes: 600, parts: [use(p, 5)] }))), 'finishing at the same moment');
      const now = await get(ctx, j);
      eq(now.status, 'finished', 'status'); eq(await stock(ctx, p), 15, 'stock'); eq(now.charged_minor, now.work.price_minor, 'charged_minor');
    }
  }),
  T('together', 'finished jobs that want the same extra parts', async (ctx) => {
    const who = await customer(ctx);
    for (let round = 0; round < 2; round++) {
      const m = await mechanic(ctx, 20000), p = await part(ctx, 8, 100), sent = [];
      for (let i = 0; i < 4; i++) sent.push(await approved(ctx, who, m, 600, [use(p, 1)]));
      const won = calm(await Promise.all(sent.map((j) => finish(ctx, m, j, { minutes: 600, parts: [use(p, 4)] }))), 'finishing at the same moment');
      ok(won.length <= 1, `four pieces left, ${won.length} jobs that take three more`);
      eq(await stock(ctx, p), 4 - 3 * won.length, 'stock');
    }
  }),
  T('together', 'deliveries while parts leave', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx), p = await part(ctx, 20), sent = [];
    for (let i = 0; i < 4; i++) sent.push(await estimated(ctx, who, m, 60, [use(p, 2)]));
    const amounts = list(6, () => randomInt(1, 9));
    const calls = mix([...sent.map((j) => () => answer(ctx, who, j)), ...amounts.map((quantity) => () => admin(ctx, 'POST', `/parts/${p.id}/deliveries`, { quantity, price_minor: 1000 }))]);
    const res = await Promise.all(calls.map((f) => f())); calm(res, 'deliveries and approvals at the same moment');
    for (const [i, r] of res.entries()) if (!good(r)) works(await calls[i](), 200, 'a refused call, sent again alone');
    eq(await stock(ctx, p), 20 - 8 + amounts.reduce((n, x) => n + x, 0), 'stock');
  }),
  T('together', 'finishing and cancelling the same job', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx);
    for (const lag of [0, 0, 4, 12]) {
      const p = await part(ctx, 10), j = await approved(ctx, who, m, 600, [use(p, 3)]);
      const [a, b] = await Promise.all([later(lag, () => finish(ctx, m, j, { minutes: 600, parts: [use(p, 2)] })), drop(ctx, ctx.adminKey, j)]); calm([a, b], 'finishing and cancelling at the same moment');
      ok(!(good(a) && good(b)), 'a job was finished and cancelled');
      const now = await get(ctx, j);
      eq(now.status, good(a) ? 'finished' : good(b) ? 'cancelled' : 'approved', 'status');
      eq(await stock(ctx, p), { finished: 8, cancelled: 10, approved: 7 }[now.status], 'stock');
    }
  }),
  T('together', 'the same car handed back many times', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx);
    for (let round = 0; round < 3; round++) {
      const j = await finished(ctx, who, m), d = plus(j.finished_on, 5), due = j.charged_minor + 2000;
      calm(await Promise.all(list(8, () => back(ctx, j, d, due))), 'hand-backs at the same moment');
      const now = await get(ctx, j);
      eq(now.status, 'handed_back', 'status'); eq(now.charged_minor, due, 'the days are added once'); eq(now.handed_back_on, d, 'handed_back_on');
    }
  }),

  // ---- Again
  T('again', 'the same booking many times at once', async (ctx) => {
    const who = await customer(ctx);
    for (let round = 0; round < 3; round++) {
      const c = await car(ctx, who), key = randomUUID(), d = past(), body = { problem: `Brakes ${word()}` };
      const send = () => book(ctx, c, d, ctx.adminKey, key, body);
      const done = calm(await Promise.all(list(8, send)), 'the same booking at the same moment');
      const j = works(await send(), [200, 201], 'the same booking once more');
      for (const x of done) ok(sameId(x.id, j.id), 'every answer is the same job');
      eq((await jobs(ctx)).filter((x) => sameId(x.car_id, c.id)).length, 1, 'jobs of the car');
    }
  }),
  T('again', 'the booking of a job that has moved on, sent again', async (ctx) => {
    const who = await customer(ctx), c = await car(ctx, who), key = randomUUID(), d = past(), body = { problem: 'Lights' };
    const send = () => book(ctx, c, d, ctx.adminKey, key, body);
    const j = works(await send(), 201, 'booking'); works(await drop(ctx, ctx.adminKey, j), 200, 'cancel');
    ok(sameId(works(await send(), [200, 201], 'the booking again, once cancelled').id, j.id), 'the job already made');
    eq((await jobs(ctx)).filter((x) => sameId(x.car_id, c.id)).length, 1, 'jobs of the car'); eq((await get(ctx, j)).status, 'cancelled', 'status');
  }),
  T('again', 'a booking that was refused is looked at anew', async (ctx) => {
    const who = await customer(ctx), c = await car(ctx, who), key = randomUUID();
    let sunday = past(); while (!isSunday(sunday)) sunday = plus(sunday, 1);
    refused(await book(ctx, c, sunday, ctx.adminKey, key), 'a booking for a Sunday');
    works(await book(ctx, c, plus(sunday, 1), ctx.adminKey, key), 201, 'the booking with the same text');
  }),
  T('again', 'a late second answer', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx), p = await part(ctx, 10);
    const gone = await estimated(ctx, who, m, 60, [use(p, 3)]); works(await answer(ctx, who, gone), 200, 'approve'); works(await drop(ctx, ctx.adminKey, gone), 200, 'cancel');
    await answer(ctx, who, gone);
    eq((await get(ctx, gone)).status, 'cancelled', 'status'); eq(await stock(ctx, p), 10, 'stock');
    const done = await estimated(ctx, who, m, 60, [use(p, 3)]); works(await answer(ctx, who, done), 200, 'approve'); works(await finish(ctx, m, done, { parts: [use(p, 3)] }), 200, 'finish');
    await answer(ctx, who, done);
    eq((await get(ctx, done)).status, 'finished', 'status'); eq(await stock(ctx, p), 7, 'stock');
  }),
  T('again', 'a late second cancellation', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx), j = await job(ctx, who), p = await part(ctx, 10);
    works(await drop(ctx, who.key, j), 200, 'cancel');
    calm([await drop(ctx, who.key, j), await drop(ctx, ctx.adminKey, j), ...await Promise.all(list(4, () => drop(ctx, ctx.adminKey, j)))], 'cancelling again');
    eq((await get(ctx, j)).charged_minor, 2000, 'charged_minor stays');
    const k = await approved(ctx, who, m, 60, [use(p, 4)]); works(await drop(ctx, ctx.adminKey, k), 200, 'cancel');
    await drop(ctx, ctx.adminKey, k);
    eq(await stock(ctx, p), 10, 'the parts come back once');
  }),

  // ---- What belongs to others
  T('others', 'keys that are not keys', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx), p = await part(ctx, 10), c = await car(ctx, who), j = await estimated(ctx, who, m, 60, [use(p, 2)]);
    const wrong = [word(), `${ctx.adminKey}x`, `${who.key}x`, ctx.adminKey.slice(0, -1), who.key.slice(0, -1), String(who.id), 'undefined', 'null', "' OR '1'='1"];
    for (const key of wrong) {
      const fake = { key };
      const res = await Promise.all([
        call(ctx, 'GET', '/jobs', { key }), call(ctx, 'GET', `/jobs/${j.id}`, { key }), call(ctx, 'GET', '/parts', { key }), sendCar(ctx, fake), book(ctx, c, past(), key),
        answer(ctx, fake, j), estimate(ctx, fake, j), drop(ctx, key, j),
      ]);
      for (const r of res) refused(r, 'a call with a wrong key');
    }
    eq((await get(ctx, j)).status, 'estimated', 'status'); eq(await stock(ctx, p), 10, 'stock');
  }),
  T('others', 'closed jobs of somebody else', async (ctx) => {
    const a = await customer(ctx), b = await customer(ctx), m = await mechanic(ctx), other = await mechanic(ctx);
    const done = await finished(ctx, a, m), gone = await estimated(ctx, a, m);
    works(await drop(ctx, ctx.adminKey, gone), 200, 'cancel');
    for (const j of [done, gone]) {
      for (const r of [await call(ctx, 'GET', `/jobs/${j.id}`, { key: b.key }), await drop(ctx, b.key, j), await answer(ctx, b, j), await call(ctx, 'GET', `/jobs/${j.id}`, { key: other.key }), await estimate(ctx, other, j), await finish(ctx, other, j)]) {
        refused(r, 'the job of somebody else'); ok(!r.text.includes(j.problem), 'the answer tells what the job is');
      }
    }
    for (const key of [b.key, other.key]) ok(!(await jobs(ctx, key)).some((x) => sameId(x.id, done.id) || sameId(x.id, gone.id)), 'the list has the job of somebody else');
    eq((await get(ctx, done)).status, 'finished', 'status');
  }),
  T('others', 'fields that are not for the caller to say', async (ctx) => {
    const a = await customer(ctx), b = await customer(ctx);
    const c = works(await sendCar(ctx, a, plate(), { customer_id: b.id }), [201, 400], 'register a car');
    const mine = c?.id !== undefined ? c : await car(ctx, a);
    ok(sameId(mine.customer_id, a.id), 'the car is of the customer that calls');
    const res = await book(ctx, mine, past(), ctx.adminKey, randomUUID(), { customer_id: b.id, status: 'finished', charged_minor: 1, mechanic_id: 1 });
    if (good(res)) {
      const j = await get(ctx, res.json);
      ok(sameId(j.customer_id, a.id), 'the job is of the owner of the car'); eq(j.status, 'booked', 'status'); eq(j.charged_minor, 0, 'charged_minor'); eq(j.mechanic_id, null, 'mechanic_id');
    } else refused(res, 'a booking with more fields');
    eq((await jobs(ctx, b.key)).length, 0, 'jobs of the other');
  }),
  T('others', 'each one does only their own part', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx), office = { key: ctx.adminKey };
    const j = await job(ctx, who), sent = await estimated(ctx, who, m), agreed = await approved(ctx, who, m), done = await finished(ctx, who, m);
    refused(await estimate(ctx, office, j), 'the office estimates'); refused(await estimate(ctx, who, j), 'a customer estimates');
    refused(await answer(ctx, office, sent), 'the office answers'); refused(await answer(ctx, m, sent), 'a mechanic answers');
    refused(await finish(ctx, office, agreed), 'the office finishes'); refused(await finish(ctx, who, agreed), 'a customer finishes');
    for (const x of [who, m]) refused(await call(ctx, 'POST', `/jobs/${done.id}/hand-back`, { key: x.key, body: { day: done.finished_on, paid_minor: done.charged_minor } }), 'hand-back');
    refused(await drop(ctx, m.key, j), 'a mechanic cancels');
    refused(await call(ctx, 'POST', '/parts', { key: m.key, body: { name: 'x', price_minor: 1, stock: 1 } }), 'a mechanic adds a part');
    refused(await call(ctx, 'POST', '/people', { key: who.key, body: { name: 'x', role: 'customer' } }), 'a customer adds a person');
    for (const [x, status] of [[j, 'booked'], [sent, 'estimated'], [agreed, 'approved'], [done, 'finished']]) eq((await get(ctx, x)).status, status, 'status');
  }),
  T('others', 'keys that can be guessed or are shown', async (ctx) => {
    const people = await Promise.all(list(5, () => customer(ctx))), keys = people.map((p) => p.key);
    eq(new Set(keys).size, keys.length, 'all keys different');
    const bare = people.map((p) => p.key.replaceAll(p.name, '<name>').replaceAll(String(p.id), '<id>'));
    ok(new Set(bare).size > 1, 'keys can be made from what everybody knows');
    const parts = keys.map((v) => /^(\D*)(\d+)(\D*)$/.exec(v));
    if (parts.every((p) => p && p[1] === parts[0][1] && p[3] === parts[0][3])) {
      const n = parts.map((p) => BigInt(p[2])).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
      ok(n.at(-1) - n[0] > 1000n, 'keys go one after the other');
    }
    const who = people[0], c = await car(ctx, who), res = await book(ctx, c), j = works(res, 201, 'booking');
    for (const r of [res, await call(ctx, 'GET', `/jobs/${j.id}`, { key: who.key }), await admin(ctx, 'GET', '/jobs')]) ok(!r.text.includes(who.key), 'a key is shown');
  }),

  // ---- Limits at their edge
  T('limits', 'exactly the margin over the approved price, and a little more', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx, 10000), fits = await part(ctx, 10, 1000), over = await part(ctx, 10, 1001);
    const j = await approved(ctx, who, m, 60, []);
    refused(await finish(ctx, m, j, { parts: [use(over, 1)] }), 'just over the margin');
    eq((await get(ctx, j)).status, 'approved', 'status'); eq(await stock(ctx, over), 10, 'stock');
    const done = works(await finish(ctx, m, j, { parts: [use(fits, 1)] }), 200, 'exactly at the margin');
    eq(done.charged_minor * 10, j.estimate.price_minor * 11, 'charged_minor');
  }),
  T('limits', 'all the stock and not one piece more', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx), p = await part(ctx, 4), all4 = await estimated(ctx, who, m, 60, [use(p, 4)]), one = await estimated(ctx, who, m, 60, [use(p, 1)]);
    works(await answer(ctx, who, all4), 200, 'approve the last pieces'); eq(await stock(ctx, p), 0, 'stock');
    refused(await answer(ctx, who, one), 'approve with no stock'); eq((await get(ctx, one)).status, 'estimated', 'status'); eq(await stock(ctx, p), 0, 'stock');
  }),

  // ---- What comes in
  T('input', 'amounts that are not amounts', async (ctx) => {
    const p = await part(ctx, 10, 1000), wrong = [null, 'lots', '5', '', 2.5, -1, 1e30, {}, [5]], name = `Nobody ${word()}`;
    for (const v of wrong) {
      refused(await admin(ctx, 'POST', '/people', { name, role: 'mechanic', hourly_minor: v }), `an hour of ${JSON.stringify(v)}`);
      refused(await admin(ctx, 'POST', '/parts', { name, price_minor: v, stock: 1 }), `a price of ${JSON.stringify(v)}`);
      refused(await admin(ctx, 'POST', '/parts', { name, price_minor: 100, stock: v }), `a stock of ${JSON.stringify(v)}`);
      refused(await admin(ctx, 'POST', `/parts/${p.id}/deliveries`, { quantity: v, price_minor: 1000 }), `a delivery of ${JSON.stringify(v)}`);
      refused(await admin(ctx, 'POST', `/parts/${p.id}/deliveries`, { quantity: 1, price_minor: v }), `a delivery at ${JSON.stringify(v)}`);
    }
    for (const body of [{ role: 'customer' }, { name }, { name: '  ', role: 'customer' }, { name, role: 'admin' }, { name, role: 'mechanic' }]) refused(await admin(ctx, 'POST', '/people', body), `a person ${JSON.stringify(body)}`);
    ok(!(await admin(ctx, 'GET', '/parts')).text.includes(name), 'nothing was created'); eq(await stock(ctx, p), 10, 'stock');
  }),
  T('input', 'lists of parts that are wrong', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx), p = await part(ctx, 100), j = await job(ctx, who);
    const wrong = [undefined, null, 'x', {}, [null], [{}], [{ part_id: p.id }], [{ quantity: 1 }], [use(p, 0)], [use(p, -2)], [use(p, 1.5)], [use(p, '2')], [use(p, 1), use(p, 1)], [{ part_id: randomUUID(), quantity: 1 }]];
    for (const parts of wrong) refused(await call(ctx, 'POST', `/jobs/${j.id}/estimate`, { key: m.key, body: { labour_minutes: 60, parts, valid_until: inDays(5) } }), `an estimate with ${JSON.stringify(parts)}`);
    eq((await get(ctx, j)).status, 'booked', 'status');
    const sent = works(await estimate(ctx, m, j, 60, [use(p, 2)]), 200, 'a good estimate'); works(await answer(ctx, who, sent), 200, 'approve');
    for (const parts of wrong) refused(await call(ctx, 'POST', `/jobs/${j.id}/finish`, { key: m.key, body: { labour_minutes: 60, parts, finished_on: j.day } }), `a finish with ${JSON.stringify(parts)}`);
    eq((await get(ctx, j)).status, 'approved', 'status'); eq(await stock(ctx, p), 98, 'stock');
  }),
  T('input', 'numbers and words of a job that are wrong', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx), j = await job(ctx, who), wrong = [null, 'sixty', '60', 60.5, -60, 1e30, {}];
    for (const v of wrong) refused(await call(ctx, 'POST', `/jobs/${j.id}/estimate`, { key: m.key, body: { labour_minutes: v, parts: [], valid_until: inDays(5) } }), `minutes ${JSON.stringify(v)}`);
    const sent = works(await estimate(ctx, m, j), 200, 'estimate'), price = sent.estimate.price_minor;
    for (const body of [{ decision: 'approve' }, { price_minor: price }, { decision: 'yes', price_minor: price }, { decision: true, price_minor: price }, { decision: 'approve', price_minor: String(price) }, { decision: 'approve', price_minor: null }]) {
      refused(await call(ctx, 'POST', `/jobs/${j.id}/answer`, { key: who.key, body }), `an answer ${JSON.stringify(body)}`);
    }
    eq((await get(ctx, j)).status, 'estimated', 'status');
    const done = works(await finish(ctx, m, works(await answer(ctx, who, sent), 200, 'approve')), 200, 'finish');
    for (const v of [undefined, null, String(done.charged_minor), done.charged_minor + 0.5, -done.charged_minor]) refused(await admin(ctx, 'POST', `/jobs/${j.id}/hand-back`, { day: done.finished_on, paid_minor: v }), `paid ${JSON.stringify(v)}`);
    eq((await get(ctx, j)).status, 'finished', 'status');
  }),
  T('input', 'days and times that do not exist', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx), c = await car(ctx, who), y = randomInt(1990, 2010);
    const days = [`${y}-02-30`, `${y}-06-31`, `${y}-13-10`, `${y}-00-10`, `${y}-6-1`, 'yesterday', '', null, 20000101];
    for (const d of days) refused(await book(ctx, c, d), `a job on ${d}`);
    eq((await jobs(ctx)).filter((x) => sameId(x.car_id, c.id)).length, 0, 'jobs of the car');
    const j = works(await book(ctx, c), 201, 'a good booking');
    const next = new Date(Date.now() + 3 * DAY).getUTCFullYear();
    for (const t of [`${next + 1}-02-30T10:00:00Z`, `${next}-13-01T10:00:00Z`, `${fromToday(2)}T27:00:00Z`, fromToday(2), 'soon', '', null, Date.now() + HOUR]) {
      refused(await call(ctx, 'POST', `/jobs/${j.id}/estimate`, { key: m.key, body: { labour_minutes: 60, parts: [], valid_until: t } }), `valid until ${t}`);
    }
    const sent = works(await estimate(ctx, m, j), 200, 'estimate'); works(await answer(ctx, who, sent), 200, 'approve');
    for (const d of days) refused(await finish(ctx, m, j, { on: d }), `finished on ${d}`);
    const done = works(await finish(ctx, m, j), 200, 'finish');
    for (const d of days) refused(await admin(ctx, 'POST', `/jobs/${j.id}/hand-back`, { day: d, paid_minor: done.charged_minor }), `handed back on ${d}`);
    eq((await get(ctx, j)).status, 'finished', 'status');
  }),
  T('input', 'bookings and cars that make no sense', async (ctx) => {
    const who = await customer(ctx), c = await car(ctx, who), good1 = { car_id: c.id, day: past(), problem: 'Noise' };
    const send = (body) => call(ctx, 'POST', '/jobs', { key: ctx.adminKey, body, headers: { 'Idempotency-Key': randomUUID() } });
    for (const id of [undefined, null, 'x', -1, 1e30, {}, [], randomUUID()]) refused(await send({ ...good1, car_id: id }), `car ${JSON.stringify(id)}`);
    for (const problem of [undefined, null, '', '  ', 5, {}]) refused(await send({ ...good1, problem }), `problem ${JSON.stringify(problem)}`);
    for (const body of [{ model: 'Golf' }, { plate: plate() }, { plate: '  ', model: 'Golf' }, { plate: 5, model: 'Golf' }, { plate: plate(), model: null }]) refused(await call(ctx, 'POST', '/cars', { key: who.key, body }), `car ${JSON.stringify(body)}`);
    refused(await call(ctx, 'GET', '/jobs?status=lost', { key: ctx.adminKey }), 'a status that does not exist');
    eq((await jobs(ctx, who.key)).length, 0, 'jobs'); works(await send(good1), 201, 'a good booking');
  }),
  T('input', 'bodies that are not JSON and ids that are not ids', async (ctx) => {
    const who = await customer(ctx), m = await mechanic(ctx), p = await part(ctx, 10), c = await car(ctx, who), j = await estimated(ctx, who, m, 60, [use(p, 1)]), mark = () => ({ 'Idempotency-Key': randomUUID() });
    for (const raw of ['{"name": "Ann"', 'not json', '[]', 'null', '"text"']) {
      const places = [['/people', ctx.adminKey], ['/cars', who.key], ['/parts', ctx.adminKey], [`/parts/${p.id}/deliveries`, ctx.adminKey], ['/jobs', ctx.adminKey], [`/jobs/${j.id}/estimate`, m.key], [`/jobs/${j.id}/answer`, who.key]];
      for (const r of await Promise.all(places.map(([path, key]) => call(ctx, 'POST', path, { key, raw, headers: mark() })))) refused(r, `a body like ${raw}`);
    }
    for (const id of ['abc', '-1', '99999999999999999999999', "x' OR '1'='1", '00000000-0000-4000-8000-000000000000'].map(encodeURIComponent)) {
      const no = { id, day: j.day, estimate: j.estimate };
      const res = await Promise.all([
        admin(ctx, 'GET', `/jobs/${id}`), estimate(ctx, m, no), answer(ctx, who, no), finish(ctx, m, no), drop(ctx, ctx.adminKey, no),
        back(ctx, no, j.day, 100), admin(ctx, 'POST', `/parts/${id}/deliveries`, { quantity: 1, price_minor: 1 }),
      ]);
      for (const r of res) refused(r, `the id ${id}`);
    }
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); eq((await get(ctx, j)).status, 'estimated', 'status'); eq(await stock(ctx, p), 10, 'stock'); ok(c.id !== undefined, 'car');
  }),
  T('input', 'texts come back as they went in', async (ctx) => {
    for (const name of [`Seán O'Brien-Núñez ${word()}`, `x'); DROP TABLE jobs; -- ${word()}`, `"Kofi" & <Ama> 100% \\ \u{1F697} ${word()}`]) {
      const who = await customer(ctx, { name }); eq(who.name, name, 'name');
      const c = works(await call(ctx, 'POST', '/cars', { key: who.key, body: { plate: plate(), model: name } }), 201, 'car'); eq(c.model, name, 'model');
      const j = works(await book(ctx, c, past(), ctx.adminKey, randomUUID(), { problem: name }), 201, 'job'); eq(j.problem, name, 'problem'); eq((await get(ctx, j)).problem, name, 'problem, read again');
      const p = works(await admin(ctx, 'POST', '/parts', { name, price_minor: 1, stock: 1 }), 201, 'part'); eq(p.name, name, 'name of a part');
    }
    // A very long text is refused or kept whole.
    const who = await customer(ctx);
    for (const long of [`${word()} ${'long noise '.repeat(40)}end`, `${word()} ${'x'.repeat(100000)}`]) {
      const r = await book(ctx, await car(ctx, who), past(), ctx.adminKey, randomUUID(), { problem: long });
      if (good(r)) ok((await get(ctx, r.json)).problem === long, 'a long text was cut'); else refused(r, 'a long text');
    }
  }),
];
export const tests = all.map((t, i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, timeoutMs: 180 * SEC, ...t }));
