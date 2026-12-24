// A small service in memory: a sound reference of full.md. Each flag takes one rule of rules.json out of it.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

export const flags = Array.from({ length: 36 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);

// Rules that many developers would meet without being told. Their flags break them all the same.
export const natural = ['r06', 'r09', 'r18', 'r19', 'r22', 'r23', 'r28', 'r34'];

const DAY = 86400000;
class Refusal extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const no = (status, message) => { throw new Refusal(status, message); };
const int = (v, min, what) => (Number.isSafeInteger(v) && v >= min ? v : no(400, `${what} is not valid`));
const text = (v, what) => (typeof v === 'string' && v.trim() ? v : no(400, `${what} is not valid`));
const dayOf = (v, what) => {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v)) no(400, `${what} is not a day`);
  const t = Date.parse(`${v}T00:00:00Z`);
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== v) no(400, `${what} is not a day`);
  return v;
};
const dayNumber = (day) => Date.parse(`${day}T00:00:00Z`) / DAY;
const today = () => new Date().toISOString().slice(0, 10);

export function start({ port = 0, adminKey, flags: on = [] }) {
  const off = new Set(on); // the rules that this service does not meet
  const has = (rule) => !off.has(rule);
  const people = new Map(), keys = new Map(), cars = new Map(), parts = new Map(), jobs = new Map(), bookings = new Map();
  let last = 0;
  const id = () => ++last;

  const showPart = (p) => ({ id: p.id, name: p.name, price_minor: p.price, stock: p.stock });
  const showPerson = (p) => ({ id: p.id, name: p.name, role: p.role, hourly_minor: p.hourly });
  const showParts = (list) => list.map(({ part_id, quantity }) => ({ part_id, quantity }));
  const show = (j) => ({
    id: j.id, car_id: j.car.id, customer_id: j.car.customer_id, mechanic_id: j.mechanic?.id ?? null, day: j.day, problem: j.problem, status: j.status,
    estimate: j.estimate && { labour_minutes: j.estimate.minutes, parts: showParts(j.estimate.parts), price_minor: j.estimate.price, valid_until: j.estimate.validUntil },
    work: j.work && { labour_minutes: j.work.minutes, parts: showParts(j.work.parts), price_minor: j.work.price },
    finished_on: j.finishedOn, handed_back_on: j.handedBackOn, charged_minor: j.charged,
  });

  const readParts = (list) => {
    if (!Array.isArray(list)) no(400, 'parts is not a list');
    const seen = new Set();
    return list.map((x) => {
      const part = parts.get(String(x?.part_id)) ?? no(400, 'no such part');
      if (seen.has(part.id)) no(400, 'a part is there twice');
      seen.add(part.id);
      return { part_id: part.id, quantity: int(x.quantity, 1, 'quantity'), price: part.price };
    });
  };
  const readMinutes = (v) => int(v, has('r15') ? 30 : 1, 'labour_minutes');

  // Whole numbers until the only division, at the end.
  const price = (hourly, minutes, list, discount) => {
    const charged = has('r25') ? Math.ceil(minutes / 15) * 15 : minutes;
    const percent = discount ? 90 : 100;
    const tax = has('r27') ? 121 : 100;
    const sum = list.reduce((s, p) => s + p.quantity * p.price, 0);
    if (!has('r28')) return Math.round((Math.round((hourly * charged * percent) / 6000) + sum) * tax / 100);
    const top = (BigInt(hourly) * BigInt(charged) * BigInt(percent) + BigInt(sum) * 6000n) * BigInt(tax);
    return Number((top * 2n + 600000n) / 1200000n);
  };

  // `change` holds how much of each part leaves (or, below zero, comes back). All of it or nothing.
  const moveStock = (change) => {
    if (has('r22')) for (const [part, n] of change) if (n > 0 && parts.get(String(part)).stock < n) no(409, 'not enough stock');
    for (const [part, n] of change) parts.get(String(part)).stock -= n;
  };
  const giveBack = (j) => {
    if (j.status === 'approved' && has('r23')) moveStock(new Map(j.estimate.parts.map((p) => [p.part_id, -p.quantity])));
  };

  const sees = (who, j) => {
    if (who.role === 'admin') return true;
    if (who.role === 'customer') return !has('r09') || j.car.customer_id === who.id;
    return !has('r10') || j.status === 'booked' || j.mechanic === who;
  };
  const find = (who, key) => {
    const j = jobs.get(key);
    return j && sees(who, j) ? j : no(404, 'no such job');
  };

  const book = (who, body, headers) => {
    const key = headers['idempotency-key'] && `${who.id}|${headers['idempotency-key']}`;
    if (has('r08') && key && bookings.has(key)) return [201, show(bookings.get(key))];
    const car = cars.get(String(body.car_id)) ?? no(404, 'no such car');
    if (has('r06') && who.role === 'customer' && car.customer_id !== who.id) no(403, 'not your car');
    const day = dayOf(body.day, 'day');
    text(body.problem, 'problem');
    const ahead = dayNumber(day) - dayNumber(today());
    if (has('r03') && who.role === 'customer' && (ahead < 1 || ahead > 60)) no(422, 'that day is out of reach');
    if (has('r04') && new Date(dayNumber(day) * DAY).getUTCDay() === 0) no(422, 'closed on that day');
    const all = [...jobs.values()];
    if (has('r07') && all.some((j) => j.car === car && !['rejected', 'cancelled', 'handed_back'].includes(j.status))) no(409, 'the car has an open job');
    if (has('r05') && all.filter((j) => j.day === day && j.status !== 'cancelled').length >= 6) no(409, 'that day is full');
    const j = { id: id(), car, mechanic: null, day, problem: body.problem, status: 'booked', estimate: null, work: null, finishedOn: null, handedBackOn: null, charged: 0 };
    jobs.set(String(j.id), j);
    if (key) bookings.set(key, j);
    return [201, show(j)];
  };

  const list = (who, query) => {
    const status = query.get('status');
    const seen = [...jobs.values()].filter((j) => sees(who, j) && (status === null || j.status === status));
    if (has('r11')) seen.sort((a, b) => dayNumber(a.day) - dayNumber(b.day) || a.id - b.id);
    return [200, { jobs: seen.map(show) }];
  };

  const estimate = (who, j, body) => {
    if (has('r12') && j.mechanic && j.mechanic !== who) no(403, 'the job of another mechanic');
    if (!(has('r17') ? ['booked', 'estimated', 'approved'] : ['booked']).includes(j.status)) no(409, `the job is ${j.status}`);
    if (has('r14') && today() < j.day) no(409, 'the car is not here yet');
    const minutes = readMinutes(body.labour_minutes);
    const used = readParts(body.parts);
    const until = typeof body.valid_until === 'string' ? Date.parse(body.valid_until) : NaN;
    if (Number.isNaN(until)) no(400, 'valid_until is not a time');
    if (has('r16') && (until <= Date.now() || until > Date.now() + 14 * DAY)) no(422, 'valid_until is out of reach');
    const inHand = [...jobs.values()].filter((x) => x !== j && x.mechanic === who && ['estimated', 'approved'].includes(x.status)).length;
    if (has('r13') && inHand >= 5) no(409, 'too many jobs in hand');
    const back = [...jobs.values()].filter((x) => x.car.customer_id === j.car.customer_id && x.status === 'handed_back').length;
    const discount = has('r26') && back >= 3;
    giveBack(j);
    j.mechanic = who;
    j.status = 'estimated';
    j.estimate = { minutes, parts: used, validUntil: body.valid_until, until, discount, price: price(who.hourly, minutes, used, discount) };
    return [200, show(j)];
  };

  const answer = (who, j, body) => {
    if (j.car.customer_id !== who.id) no(403, 'not your job');
    const status = { approve: 'approved', reject: 'rejected' }[body.decision] ?? no(400, 'decision is not valid');
    int(body.price_minor, 0, 'price_minor');
    if (has('r20') && j.status === status) return [200, show(j)];
    if (j.status !== 'estimated') no(409, `the job is ${j.status}`);
    if (has('r18') && Date.now() >= j.estimate.until) no(409, 'too late');
    if (has('r19') && body.price_minor !== j.estimate.price) no(409, 'that is not the price');
    if (status === 'approved') moveStock(new Map(j.estimate.parts.map((p) => [p.part_id, p.quantity])));
    else if (has('r21')) j.charged = 3000;
    j.status = status;
    return [200, show(j)];
  };

  const finish = (who, j, body) => {
    if (has('r12') && j.mechanic && j.mechanic !== who) no(403, 'the job of another mechanic');
    if (j.status !== 'approved') no(409, `the job is ${j.status}`);
    const minutes = readMinutes(body.labour_minutes);
    const used = readParts(body.parts);
    const day = dayOf(body.finished_on, 'finished_on');
    if (has('r31') && (day < j.day || day > today())) no(422, 'finished_on is out of reach');
    const agreed = new Map(j.estimate.parts.map((p) => [p.part_id, p]));
    if (has('r29')) for (const p of used) p.price = agreed.get(p.part_id)?.price ?? p.price;
    const total = price(j.mechanic.hourly, minutes, used, j.estimate.discount);
    if (has('r30') && total * 10 > j.estimate.price * 11) no(422, 'too far above the approved price');
    if (has('r24')) {
      const change = new Map(j.estimate.parts.map((p) => [p.part_id, -p.quantity]));
      for (const p of used) change.set(p.part_id, (change.get(p.part_id) ?? 0) + p.quantity);
      moveStock(change);
    }
    Object.assign(j, { status: 'finished', work: { minutes, parts: used, price: total }, finishedOn: day, charged: total });
    return [200, show(j)];
  };

  const handBack = (j, body) => {
    if (j.status !== 'finished') no(409, `the job is ${j.status}`);
    const day = dayOf(body.day, 'day');
    if (has('r32') && (day < j.finishedOn || day > today())) no(422, 'that day is out of reach');
    const late = Math.max(0, dayNumber(day) - dayNumber(j.finishedOn) - 3);
    const charged = j.charged + (has('r33') ? late * 1000 : 0);
    int(body.paid_minor, 0, 'paid_minor');
    if (has('r34') && body.paid_minor !== charged) no(409, 'that is not what there is to pay');
    Object.assign(j, { status: 'handed_back', handedBackOn: day, charged });
    return [200, show(j)];
  };

  const cancel = (who, j) => {
    if (who.role === 'customer' && j.car.customer_id !== who.id) no(403, 'not your job');
    if (!['booked', 'estimated', 'approved'].includes(j.status)) no(409, `the job is ${j.status}`);
    if (has('r35') && who.role === 'customer' && j.status !== 'booked') no(403, 'only the back office can');
    giveBack(j);
    j.charged = has('r36') && who.role === 'customer' && today() >= j.day ? 2000 : 0;
    j.status = 'cancelled';
    return [200, show(j)];
  };

  function route(method, url, headers, body) {
    const path = url.pathname.split('/').filter(Boolean);
    const [root, key, action] = path;
    if (method === 'GET' && url.pathname === '/health') return [200, { ok: true }];
    const token = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1];
    const who = token === adminKey ? { id: 'admin', role: 'admin' } : keys.get(token) ?? no(401, 'who are you?');
    const only = (...roles) => { if (!roles.includes(who.role)) no(403, 'not for you'); };
    const call = `${method} ${[root, key && '*', action].filter(Boolean).join('/')}`;
    if (path.length > 3) no(404, 'no such place');
    switch (call) {
      case 'POST people': {
        only('admin');
        if (!['customer', 'mechanic'].includes(body.role)) no(400, 'role is not valid');
        const p = { id: id(), name: text(body.name, 'name'), role: body.role, hourly: body.role === 'mechanic' ? int(body.hourly_minor, 0, 'hourly_minor') : null };
        const apiKey = randomUUID();
        people.set(String(p.id), p);
        keys.set(apiKey, p);
        return [201, { ...showPerson(p), api_key: apiKey }];
      }
      case 'POST cars': {
        only('customer');
        const typed = text(body.plate, 'plate');
        const plate = has('r01') ? typed.replace(/\s+/g, '').toUpperCase() : typed;
        if (has('r02') && [...cars.values()].some((c) => c.plate === plate)) no(409, 'that plate is taken');
        const car = { id: id(), customer_id: who.id, plate, model: text(body.model, 'model') };
        cars.set(String(car.id), car);
        return [201, car];
      }
      case 'POST parts': {
        only('admin');
        const p = { id: id(), name: text(body.name, 'name'), price: int(body.price_minor, 0, 'price_minor'), stock: int(body.stock, 0, 'stock') };
        parts.set(String(p.id), p);
        return [201, showPart(p)];
      }
      case 'GET parts':
        only('mechanic', 'admin');
        return [200, { parts: [...parts.values()].map(showPart) }];
      case 'POST parts/*/deliveries': {
        only('admin');
        const p = parts.get(key) ?? no(404, 'no such part');
        const quantity = int(body.quantity, 1, 'quantity'), cost = int(body.price_minor, 0, 'price_minor');
        p.stock += quantity;
        p.price = cost;
        return [200, showPart(p)];
      }
      case 'POST jobs': only('customer', 'admin'); return book(who, body, headers);
      case 'GET jobs': return list(who, url.searchParams);
      case 'GET jobs/*': return [200, show(find(who, key))];
      case 'POST jobs/*/estimate': only('mechanic'); return estimate(who, jobs.get(key) ?? no(404, 'no such job'), body);
      case 'POST jobs/*/answer': only('customer'); return answer(who, find(who, key), body);
      case 'POST jobs/*/finish': only('mechanic'); return finish(who, jobs.get(key) ?? no(404, 'no such job'), body);
      case 'POST jobs/*/hand-back': only('admin'); return handBack(find(who, key), body);
      case 'POST jobs/*/cancel': only('customer', 'admin'); return cancel(who, find(who, key));
      default: return no(404, 'no such place');
    }
  }

  const server = createServer(async (req, res) => {
    let status, out;
    try {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks).toString('utf8');
      let body = {};
      if (raw) try { body = JSON.parse(raw); } catch { no(400, 'the body is not JSON'); }
      if (typeof body !== 'object' || body === null || Array.isArray(body)) no(400, 'the body is not an object');
      [status, out] = route(req.method, new URL(req.url, 'http://localhost'), req.headers, body);
    } catch (e) {
      status = e.status ?? 500;
      out = { error: e.message };
    }
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(out));
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({
      port: server.address().port,
      close: () => new Promise((done) => { server.close(() => done()); server.closeAllConnections(); }),
    }));
  });
}
