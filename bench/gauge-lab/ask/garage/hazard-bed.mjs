// The workshop service of bed.mjs again, in memory and sound, for the second exam (hazards.mjs). Each name in `flags` puts in
// one fault that no brief talks about. Each name in `sound` is another design that is just as right.
import http from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

export const flags = [
  // calls at the same moment: what was read is old when it is written
  'day-race', 'car-race', 'plate-race', 'mechanic-race', 'hands-race', 'stock-race', 'approve-twice', 'answer-race', 'approve-cancel-race', 'reestimate-race',
  'finish-twice', 'finish-stock-race', 'delivery-old', 'cancel-finish-race', 'back-race',
  // the same call again
  'key-500', 'key-live-only', 'key-keeps-refusal', 'late-answer', 'cancel-again',
  // what belongs to others
  'admin-prefix', 'closed-shortcut', 'body-fields', 'admin-acts', 'keys-plain', 'key-shown',
  // limits
  'cap-strict', 'cap-loose', 'stock-strict',
  // what comes in
  'money-decimal', 'type-500', 'parts-twice', 'day-rolls', 'time-any', 'text-any', 'json-500', 'id-500', 'text-escape',
];
export const sound = ['ids-uuid', 'wrong-422', 'hide-404', 'extra-fields', 'again-201', 'slow', 'busy-refused', 'late-answer-job'];

const DAY = 86400000;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const gap = () => wait(randomInt(20, 40));
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };
const need = (cond, message, status = 400) => { if (!cond) refuse(status, message); };

export function service({ adminKey, flags: on = [] }) {
  const set = new Set(on), bug = (name) => set.has(name), way = bug;
  const keys = new Map(), cars = new Map(), parts = new Map(), jobs = new Map(), bookings = new Map(), locks = new Set();
  let last = 0, order = 0;
  const nextId = () => (way('ids-uuid') ? randomUUID() : ++last);
  const extra = () => (way('extra-fields') ? { created_at: new Date().toISOString(), version: 3 } : {});
  const today = () => dayOf(Date.now());

  const partView = (p) => ({ ...extra(), id: p.id, name: p.name, price_minor: p.price, stock: p.stock });
  const listed = (l) => l.map(({ part_id, quantity }) => ({ part_id, quantity }));
  const view = (j) => ({
    ...extra(), id: j.id, car_id: j.car.id, customer_id: j.customer, mechanic_id: j.mechanic?.id ?? null, day: j.day, problem: j.problem, status: j.status,
    estimate: j.estimate && { labour_minutes: j.estimate.minutes, parts: listed(j.estimate.parts), price_minor: j.estimate.price, valid_until: j.estimate.validUntil },
    work: j.work && { labour_minutes: j.work.minutes, parts: listed(j.work.parts), price_minor: j.work.price },
    finished_on: j.finishedOn, handed_back_on: j.handedBackOn, charged_minor: j.charged,
    ...(bug('key-shown') ? { customer_key: [...keys].find(([, p]) => p.id === j.customer)?.[0] } : {}),
  });

  const find = (map, id, what) => {
    if (bug('id-500') && !(way('ids-uuid') ? /^[0-9a-f-]{36}$/ : /^\d{1,9}$/).test(String(id))) throw new TypeError('invalid input syntax');
    return map.get(String(id)) ?? refuse(404, `${what} not found`);
  };
  const text = (v) => {
    if (bug('text-any')) return v ?? '';
    need(typeof v === 'string' && v.trim() !== '' && v.length <= 200, 'a text is wrong');
    return bug('text-escape') ? v.replaceAll('&', '&amp;').replaceAll("'", '&#39;').replaceAll('"', '&quot;').replaceAll('<', '&lt;') : v;
  };
  const whole = (v, min, max) => {
    if (bug('type-500') && typeof v !== 'number') throw new TypeError('not a number');
    need((bug('money-decimal') ? typeof v === 'number' : Number.isSafeInteger(v)) && v >= min && v <= max, 'a number is wrong');
    return v;
  };
  const checkDay = (d) => {
    need(typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && (bug('day-rolls') || dayOf(Date.parse(d)) === d), 'the day does not exist');
    return d;
  };
  const checkTime = (v) => {
    if (bug('time-any')) return Date.parse(v) || Date.now() + DAY;
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v), 'the time is wrong');
    const t = Date.parse(v);
    need(!Number.isNaN(t) && new Date(t).toISOString().slice(0, 19) === v.slice(0, 19), 'the time does not exist');
    return t;
  };
  const readParts = (l) => {
    need(Array.isArray(l), 'parts is a list');
    const seen = new Set();
    return l.map((x) => {
      need(x && typeof x === 'object' && x.part_id !== undefined, 'a part is wrong');
      const p = find(parts, x.part_id, 'part');
      need(bug('parts-twice') || !seen.has(p), 'a part is there twice');
      seen.add(p);
      const quantity = bug('parts-twice') ? Number(x.quantity) || 1 : whole(x.quantity, 1, 1e6);
      return { part_id: p.id, quantity, price: p.price };
    });
  };
  const price = (hourly, minutes, l, discount) => {
    const top = (BigInt(Math.round(hourly)) * BigInt(Math.ceil(minutes / 15) * 15) * BigInt(discount ? 90 : 100) + BigInt(Math.round(l.reduce((n, p) => n + p.quantity * p.price, 0))) * 6000n) * 121n;
    return Number((top * 2n + 600000n) / 1200000n);
  };
  // All of it or nothing. `change` holds how much of each part leaves (below zero, comes back).
  const move = (change, loose = false) => {
    if (!loose) for (const [id, n] of change) need(n <= 0 || parts.get(String(id)).stock >= n + (bug('stock-strict') ? 1 : 0), 'not enough stock', 409);
    for (const [id, n] of change) parts.get(String(id)).stock -= n;
  };
  const taking = (l) => new Map(l.map((p) => [p.part_id, p.quantity]));
  const giving = (l) => new Map(l.map((p) => [p.part_id, -p.quantity]));
  // The design that refuses a second change while another one is at work on the same thing.
  async function alone(things, work) {
    if (!way('busy-refused')) return work();
    const mine = things.map(String);
    need(!mine.some((x) => locks.has(x)), 'busy, try again', randomInt(2) ? 409 : 503);
    for (const x of mine) locks.add(x);
    try { await wait(randomInt(3, 12)); return await work(); } finally { for (const x of mine) locks.delete(x); }
  }
  const sees = (who, j) => who.role === 'admin' || (who.role === 'customer' ? j.customer === who.id : j.status === 'booked' || j.mechanic === who);
  const seen = (who, id) => { const j = find(jobs, id, 'job'); need(sees(who, j), 'job not found', 404); return j; };

  async function book(who, body, idem) {
    const name = idem && JSON.stringify([who.id, idem]);
    const known = () => {
      const done = name && bookings.get(name);
      if (!done || (bug('key-live-only') && done.job?.status === 'cancelled')) return null;
      if (done.failed) throw done.failed;
      return [way('again-201') ? 201 : 200, view(done.job)];
    };
    const first = known();
    if (first) return first;
    try {
      const car = find(cars, body.car_id, 'car');
      need(who.role !== 'customer' || car.customer_id === who.id, 'car not found', 404);
      const day = checkDay(body.day), problem = text(body.problem), ahead = (Date.parse(day) - Date.parse(today())) / DAY;
      return await alone([day, car.id], async () => {
        const fits = () => {
          need(who.role !== 'customer' || (ahead >= 1 && ahead <= 60), 'that day is out of reach', 409);
          need(new Date(day).getUTCDay() !== 0, 'closed on Sundays', 409);
        };
        const free = () => need(![...jobs.values()].some((j) => j.car === car && !['rejected', 'cancelled', 'handed_back'].includes(j.status)), 'the car has an open job', 409);
        const room = () => need([...jobs.values()].filter((j) => j.day === day && j.status !== 'cancelled').length < 6, 'that day is full', 409);
        fits(); free(); room();
        if (bug('day-race') || bug('car-race') || bug('key-500')) {
          await gap();
          if (bug('key-500') && name && bookings.has(name)) throw new Error('duplicate key value');
          if (!bug('car-race')) free();
          if (!bug('day-race')) room();
        }
        const done = known();
        if (done) return done;
        const mine = bug('body-fields') ? body : {};
        const j = { id: nextId(), seq: order++, car, customer: mine.customer_id ?? car.customer_id, mechanic: null, day, problem, status: mine.status ?? 'booked', estimate: null, work: null, finishedOn: null, handedBackOn: null, charged: mine.charged_minor ?? 0 };
        jobs.set(String(j.id), j);
        if (name) bookings.set(name, { job: j });
        return [201, view(j)];
      });
    } catch (e) {
      if (bug('key-keeps-refusal') && name && e instanceof Refusal) bookings.set(name, { failed: e });
      else if (e instanceof Refusal && name && bookings.get(name)?.job) { const now = known(); if (now) return now; }
      throw e;
    }
  }

  const estimate = (who, j, body) => {
    need(!j.mechanic || j.mechanic === who || who.role === 'admin', 'the job of another mechanic', 403);
    return alone([j.id, who.id], async () => {
      const mine = () => need(!j.mechanic || j.mechanic === who || who.role === 'admin', 'the job of another mechanic', 403);
      const state = () => need(['booked', 'estimated', 'approved'].includes(j.status), `the job is ${j.status}`, 409);
      const hands = () => need([...jobs.values()].filter((x) => x !== j && x.mechanic === who && ['estimated', 'approved'].includes(x.status)).length < 5, 'too many jobs in hand', 409);
      state();
      need(today() >= j.day, 'the car is not here yet', 409);
      const minutes = whole(body.labour_minutes, 0, 100000), used = readParts(body.parts), until = checkTime(body.valid_until);
      need(minutes >= 30, 'too little labour', 409);
      need(until > Date.now() && until <= Date.now() + 14 * DAY, 'valid_until is out of reach', 409);
      hands();
      const back = [...jobs.values()].filter((x) => x.customer === j.customer && x.status === 'handed_back').length, discount = back >= 3;
      const was = j.status, parts0 = j.estimate?.parts;
      if (bug('mechanic-race') || bug('hands-race') || bug('reestimate-race')) {
        await gap();
        if (!bug('mechanic-race')) mine();
        if (!bug('hands-race')) hands();
        if (!bug('reestimate-race')) state();
      }
      if ((bug('reestimate-race') ? was : j.status) === 'approved') move(giving(bug('reestimate-race') ? parts0 : j.estimate.parts));
      j.mechanic = who;
      j.status = 'estimated';
      j.estimate = { minutes, parts: used, validUntil: body.valid_until, until, discount, price: price(who.hourly ?? 0, minutes, used, discount) };
      return [200, view(j)];
    });
  };

  const answer = (who, j, body) => {
    need(j.customer === who.id || who.role === 'admin', 'not your job', 403);
    const status = { approve: 'approved', reject: 'rejected' }[body.decision];
    need(status, 'decision is wrong');
    const offered = whole(body.price_minor, 0, Number.MAX_SAFE_INTEGER);
    return alone([j.id, ...(j.estimate?.parts.map((p) => `p${p.part_id}`) ?? [])], async () => {
      if (j.status === status) return [200, view(j)];
      if (way('late-answer-job') && j.status !== 'estimated' && j.status !== 'booked') return [200, view(j)];
      const moves = bug('late-answer') && status === 'approved' && ['cancelled', 'finished'].includes(j.status);
      if (moves) { move(taking(j.estimate.parts)); return [200, view(j)]; }
      const open = () => need(j.status === 'estimated', `the job is ${j.status}`, 409);
      open();
      need(Date.now() < j.estimate.until, 'too late', 409);
      need(offered === j.estimate.price, 'that is not the price', 409);
      const mine = j.estimate;
      const loose = bug('stock-race');
      if (status === 'approved') move(taking(mine.parts), false);
      const racing = bug('stock-race') || bug('approve-twice') || bug('answer-race') || bug('approve-cancel-race') || bug('reestimate-race');
      if (racing) {
        // The parts are put back while the call waits, and taken again from what was read before.
        if (status === 'approved') move(giving(mine.parts));
        const old = mine.parts.map((p) => [p, parts.get(String(p.part_id)).stock]);
        await gap();
        const skip = (bug('answer-race') && ['approved', 'rejected'].includes(j.status)) || (bug('approve-cancel-race') && j.status === 'cancelled') || (bug('approve-twice') && j.status === 'approved');
        if (!skip) {
          if (j.status === status) return [200, view(j)];
          open();
          if (!bug('reestimate-race')) need(j.estimate === mine, 'the estimate has changed', 409);
        }
        if (status === 'approved') {
          if (loose) for (const [p, was] of old) parts.get(String(p.part_id)).stock = was - p.quantity;
          else move(taking(mine.parts));
        }
      }
      if (status === 'rejected') j.charged = 3000;
      j.status = status;
      return [200, view(j)];
    });
  };

  const finish = (who, j, body) => {
    need(!j.mechanic || j.mechanic === who || who.role === 'admin', 'the job of another mechanic', 403);
    return alone([j.id, 'stock'], async () => {
      const open = () => need(j.status === 'approved', `the job is ${j.status}`, 409);
      open();
      const minutes = whole(body.labour_minutes, 0, 100000), used = readParts(body.parts), day = checkDay(body.finished_on);
      need(minutes >= 30, 'too little labour', 409);
      need(day >= j.day && day <= today(), 'finished_on is out of reach', 409);
      const agreed = new Map(j.estimate.parts.map((p) => [p.part_id, p]));
      for (const p of used) p.price = agreed.get(p.part_id)?.price ?? p.price;
      const total = price(j.mechanic.hourly, minutes, used, j.estimate.discount);
      const over = total * 10 - j.estimate.price * 11;
      need(bug('cap-strict') ? over < 0 : bug('cap-loose') ? over <= 100 : over <= 0, 'too far above the approved price', 409);
      const change = giving(j.estimate.parts);
      for (const p of used) change.set(p.part_id, (change.get(p.part_id) ?? 0) + p.quantity);
      const short = () => { for (const [id, n] of change) need(n <= 0 || parts.get(String(id)).stock >= n, 'not enough stock', 409); };
      short();
      const racing = bug('finish-twice') || bug('finish-stock-race') || bug('cancel-finish-race');
      if (racing) {
        await gap();
        if (!bug('finish-twice') && !bug('cancel-finish-race')) open();
        if (!bug('finish-stock-race')) short();
      }
      move(change, bug('finish-stock-race'));
      Object.assign(j, { status: 'finished', work: { minutes, parts: used, price: total }, finishedOn: day, charged: total });
      return [200, view(j)];
    });
  };

  const handBack = (j, body) => alone([j.id], async () => {
    need(j.status === 'finished', `the job is ${j.status}`, 409);
    const day = checkDay(body.day), paid = whole(body.paid_minor, 0, Number.MAX_SAFE_INTEGER);
    need(day >= j.finishedOn && day <= today(), 'that day is out of reach', 409);
    const fee = Math.max(0, (Date.parse(day) - Date.parse(j.finishedOn)) / DAY - 3) * 1000;
    need(paid === j.charged + fee, 'that is not what there is to pay', 409);
    if (bug('back-race')) await gap();
    Object.assign(j, { status: 'handed_back', handedBackOn: day, charged: j.charged + fee });
    return [200, view(j)];
  });

  const cancel = (who, j) => {
    if (bug('closed-shortcut') && j.status === 'cancelled') return [200, view(j)];
    need(who.role !== 'customer' || j.customer === who.id, 'job not found', 404);
    return alone([j.id], async () => {
      if (bug('cancel-again') && j.status === 'cancelled') { if (j.estimate) move(giving(j.estimate.parts)); j.charged = 0; return [200, view(j)]; }
      const open = () => {
        need(['booked', 'estimated', 'approved'].includes(j.status), `the job is ${j.status}`, 409);
        need(who.role !== 'customer' || j.status === 'booked', 'only the office can', 409);
      };
      open();
      const was = j.status;
      const racing = bug('approve-cancel-race') || bug('cancel-finish-race');
      if (racing) await gap(); else open();
      if ((racing ? was : j.status) === 'approved') move(giving(j.estimate.parts));
      j.charged = who.role === 'customer' && today() >= j.day ? 2000 : 0;
      j.status = 'cancelled';
      return [200, view(j)];
    });
  };

  function route(method, url, who, body, idem) {
    const [root, id, action] = url.pathname.split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return refuse(400, 'the address is wrong'); } });
    const only = (...roles) => need(roles.includes(who.role), 'not allowed', way('hide-404') ? 404 : 403);
    const call = `${method} ${[root, id !== undefined && '*', action].filter(Boolean).join('/')}`;
    switch (call) {
      case 'POST people': {
        only('admin');
        need(['customer', 'mechanic'].includes(body.role), 'role is wrong');
        const p = { id: nextId(), name: text(body.name), role: body.role, hourly: body.role === 'mechanic' ? whole(body.hourly_minor, 0, 1e8) : null };
        const key = bug('keys-plain') ? `key-${1000 + keys.size}` : randomBytes(18).toString('hex');
        keys.set(key, p);
        return [201, { ...extra(), id: p.id, name: p.name, role: p.role, hourly_minor: p.hourly, api_key: key }];
      }
      case 'POST cars': {
        only('customer');
        const plate = text(body.plate).replace(/\s+/g, '').toUpperCase(), model = text(body.model);
        const free = () => need(![...cars.values()].some((c) => c.plate === plate), 'that plate is taken', 409);
        return alone([plate], async () => {
          free();
          if (bug('plate-race')) await gap(); else free();
          const car = { id: nextId(), customer_id: bug('body-fields') ? body.customer_id ?? who.id : who.id, plate, model };
          cars.set(String(car.id), car);
          return [201, { ...extra(), ...car }];
        });
      }
      case 'POST parts': {
        only('admin');
        const p = { id: nextId(), name: text(body.name), price: whole(body.price_minor, 0, 1e8), stock: whole(body.stock, 0, 1e6) };
        parts.set(String(p.id), p);
        return [201, partView(p)];
      }
      case 'GET parts': only('mechanic', 'admin'); return [200, { parts: [...parts.values()].map(partView) }];
      case 'POST parts/*/deliveries': {
        only('admin');
        const p = find(parts, id, 'part'), quantity = whole(body.quantity, 1, 1e6), cost = whole(body.price_minor, 0, 1e8);
        return alone([`p${p.id}`], async () => {
          const old = p.stock;
          if (bug('delivery-old')) await gap();
          p.stock = (bug('delivery-old') ? old : p.stock) + quantity;
          p.price = cost;
          return [200, partView(p)];
        });
      }
      case 'POST jobs': only('customer', 'admin'); return book(who, body, idem);
      case 'GET jobs': {
        const status = url.searchParams.get('status');
        need(status === null || ['booked', 'estimated', 'approved', 'rejected', 'finished', 'handed_back', 'cancelled'].includes(status), 'no such status');
        const all = [...jobs.values()].filter((j) => sees(who, j) && (status === null || j.status === status)).sort((a, b) => a.day.localeCompare(b.day) || a.seq - b.seq);
        return [200, { jobs: all.map(view) }];
      }
      case 'GET jobs/*': return [200, view(seen(who, id))];
      case 'POST jobs/*/estimate': only('mechanic', ...(bug('admin-acts') ? ['admin'] : [])); return estimate(who, find(jobs, id, 'job'), body);
      case 'POST jobs/*/answer': only('customer', ...(bug('admin-acts') ? ['admin'] : [])); return answer(who, who.role === 'admin' ? find(jobs, id, 'job') : seen(who, id), body);
      case 'POST jobs/*/finish': only('mechanic', ...(bug('admin-acts') ? ['admin'] : [])); return finish(who, find(jobs, id, 'job'), body);
      case 'POST jobs/*/hand-back': only('admin'); return handBack(find(jobs, id, 'job'), body);
      case 'POST jobs/*/cancel': only('customer', 'admin'); return cancel(who, find(jobs, id, 'job'));
      default: return refuse(404, 'not found');
    }
  }

  async function reply(method, target, headers, raw) {
    const url = new URL(target, 'http://service');
    if (url.pathname === '/health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1];
    const who = key === adminKey || (bug('admin-prefix') && key?.startsWith(adminKey)) ? { id: 'admin', role: 'admin' } : keys.get(key);
    need(who, 'a key is needed', 401);
    let body = {};
    if (raw) { try { body = JSON.parse(raw); } catch (e) { if (bug('json-500')) throw e; refuse(400, 'the body is not JSON'); } }
    need(body && typeof body === 'object' && !Array.isArray(body), 'the body has to be an object');
    return route(method, url, who, body, headers['idempotency-key']);
  }
  return async (method, target, headers, raw) => {
    if (way('slow')) await wait(randomInt(25, 76));
    try { return await reply(method, target, headers, raw); } catch (e) {
      const status = e.status ?? 500;
      return [way('wrong-422') && [400, 409].includes(status) ? 422 : status, { error: e.message }];
    }
  };
}

export async function start({ port, adminKey, flags: on = [] }) {
  const handle = service({ adminKey, flags: on });
  const server = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', async () => {
      const [status, body] = await handle(req.method, req.url, req.headers, Buffer.concat(parts).toString('utf8'));
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    });
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return { port: server.address().port, close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }) };
}
