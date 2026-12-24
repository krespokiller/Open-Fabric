// A small service in memory that follows full.md. With the flag of a rule on, it behaves as if nobody had told that rule.
import { createServer } from 'node:http';
import { randomBytes, randomInt } from 'node:crypto';

export const flags = Array.from({ length: 38 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);

// Rules that a developer would most likely follow without being told. Their flags still break them.
export const natural = ['r08', 'r14', 'r21', 'r29', 'r31', 'r32', 'r33', 'r34'];

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const SIZES = ['small', 'medium', 'large'];
const PRICE = { small: 125, medium: 225, large: 375 };
const STATUSES = ['announced', 'waiting', 'picked_up', 'returned', 'cancelled'];

class Refused extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const refuse = (status, message) => { throw new Refused(status, message); };
const iso = (ms) => (ms === null ? null : new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z'));
const month = (ms) => new Date(ms).toISOString().slice(0, 7);
const text = (v) => typeof v === 'string' && v.trim() !== '' && v.length <= 200;

function moment(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/.test(v) || Number.isNaN(Date.parse(v))) refuse(400, 'at must be a UTC time');
  return Date.parse(v);
}

export async function start({ port = 0, adminKey, flags: on = [] }) {
  const off = new Set(on); // the rules that this service was not told
  const told = (rule) => !off.has(rule);
  const people = new Map(), byKey = new Map(), lockers = new Map(), parcels = new Map();
  const payments = new Map(), announcements = new Map();
  let last = 0;
  const id = () => String(++last);

  const showPerson = (p) => ({ id: p.id, name: p.name, role: p.role, balance_minor: p.balance });
  const lateFee = (p, at) => {
    if (at <= p.freeUntil) return 0;
    const days = (at - p.freeUntil) / DAY;
    const fee = 100 * (told('r27') ? Math.ceil(days) : Math.floor(days));
    return told('r28') ? Math.min(fee, 500) : fee;
  };
  const showParcel = (p, who) => ({
    id: p.id, locker_id: p.locker.id, door_number: p.door.number, courier_id: p.courier.id, neighbour_id: p.neighbour.id,
    size: p.size, status: p.status,
    code: p.status === 'waiting' && (who === p.neighbour || !told('r17')) ? p.code : null,
    price_minor: p.price,
    late_fee_minor: p.status === 'waiting' && !told('r29') ? lateFee(p, Date.now()) : p.fee,
    announced_at: iso(p.announcedAt), left_at: iso(p.leftAt), free_until: iso(p.freeUntil), closed_at: iso(p.closedAt),
  });
  const isOpen = (p) => p.status === 'announced' || p.status === 'waiting';
  const roundDown = (n) => (told('r07') ? Math.floor(n) : Math.round(n));
  const roundUp = (n) => (told('r07') ? Math.ceil(n) : Math.round(n));
  const notSunday = (ms) => (told('r23') && new Date(ms).getUTCDay() === 0 ? ms + DAY : ms);

  const only = (who, ...roles) => { if (!roles.includes(who.role)) refuse(403, 'not allowed'); };
  const hidden = (p, who) => who === p.neighbour && p.leftAt === null && told('r36');
  const find = (key) => parcels.get(key) ?? refuse(404, 'no such parcel');
  const forward = (p, at) => { if (told('r01') && at < p.lastAt) refuse(409, 'earlier than the previous step'); };
  const doorsOpen = (at) => {
    const hour = new Date(at).getUTCHours();
    if (told('r02') && (hour >= 23 || hour < 6)) refuse(409, 'the lockers are closed');
  };
  const mine = (p, who) => { if (told('r14') && p.courier !== who) refuse(403, 'not your parcel'); };
  const inStatus = (p, status) => { if (p.status !== status) refuse(409, `the parcel is ${p.status}`); };
  const close = (p, status, at) => { p.status = status; p.closedAt = at; p.lastAt = at; };

  function freeDoor(locker, size) {
    const taken = new Set([...parcels.values()].filter((p) => p.locker === locker && isOpen(p)).map((p) => p.door));
    const wanted = SIZES.indexOf(size);
    for (const s of told('r09') ? SIZES.slice(wanted) : [size]) {
      const free = locker.doors.filter((d) => d.size === s && !taken.has(d));
      if (free.length) return told('r08') ? free[0] : free.at(-1);
    }
    return null;
  }

  function announce(who, body, key) {
    const seen = key && told('r12') ? announcements.get(`${who.id} ${key}`) : undefined;
    if (seen) return seen;
    const at = moment(body.at);
    if (!SIZES.includes(body.size)) refuse(400, 'unknown size');
    const locker = lockers.get(String(body.locker_id)) ?? refuse(404, 'no such locker');
    const neighbour = people.get(String(body.neighbour_id));
    if (neighbour?.role !== 'neighbour') refuse(404, 'no such neighbour');
    if (told('r10') && [...parcels.values()].filter((p) => p.neighbour === neighbour && isOpen(p)).length >= 5) refuse(409, 'too many parcels for this neighbour');
    if (told('r11') && neighbour.balance <= -1000) refuse(409, 'this neighbour owes too much');
    const before = [...parcels.values()].filter((p) => p.courier === who && month(p.announcedAt) === month(at)).length;
    const price = told('r13') && before >= 9 ? roundDown((PRICE[body.size] * 85) / 100) : PRICE[body.size];
    if (who.balance - price < (told('r06') ? -2000 : 0)) refuse(402, 'not enough balance');
    const door = freeDoor(locker, body.size) ?? refuse(409, 'no free door');
    who.balance -= price;
    const p = {
      id: id(), locker, door, courier: who, neighbour, size: body.size, status: 'announced', code: null, price, fee: 0,
      announcedAt: at, leftAt: null, freeUntil: null, closedAt: null, lastAt: at, extended: false, wrong: 0, blockedUntil: null,
    };
    parcels.set(p.id, p);
    if (key) announcements.set(`${who.id} ${key}`, p);
    return p;
  }

  const steps = {
    leave(p, who, body) {
      only(who, 'courier');
      mine(p, who);
      inStatus(p, 'announced');
      const at = moment(body.at);
      forward(p, at);
      doorsOpen(at);
      if (told('r15') && at > p.announcedAt + DAY) refuse(409, 'too late to leave it');
      p.status = 'waiting';
      p.leftAt = p.lastAt = at;
      p.freeUntil = notSunday(at + (told('r22') ? 72 : 48) * HOUR);
      p.code = String(randomInt(1000000)).padStart(6, '0');
    },
    extend(p, who, body) {
      if (p.neighbour !== who) refuse(403, 'not your parcel');
      if (hidden(p, who)) refuse(404, 'no such parcel');
      inStatus(p, 'waiting');
      const at = moment(body.at);
      forward(p, at);
      if (told('r25') && p.extended) refuse(409, 'already extended');
      if (told('r26') && at > p.freeUntil) refuse(409, 'too late to extend');
      p.extended = true;
      p.freeUntil = notSunday(p.freeUntil + (told('r24') ? 48 : 24) * HOUR);
      p.lastAt = at;
    },
    pickup(p, who, body) {
      only(who, 'neighbour');
      if (!told('r18') && p.neighbour !== who) refuse(403, 'not your parcel');
      if (hidden(p, who)) refuse(404, 'no such parcel');
      if (typeof body.code !== 'string') refuse(400, 'code is missing');
      const at = moment(body.at);
      if (p.status === 'picked_up' && body.code === p.code && told('r20')) return;
      inStatus(p, 'waiting');
      forward(p, at);
      doorsOpen(at);
      if (p.blockedUntil !== null && at < p.blockedUntil) refuse(423, 'too many wrong codes');
      if (body.code !== p.code) {
        p.wrong += 1;
        if (told('r19') && p.wrong >= 3) { p.wrong = 0; p.blockedUntil = at + 30 * MIN; }
        refuse(403, 'wrong code');
      }
      if (!told('r31') && at > p.freeUntil + 7 * DAY) refuse(409, 'too late to pick it up');
      const fee = lateFee(p, at), payer = p.neighbour;
      if (!told('r21') && (payer.balance < 0 || payer.balance < fee)) refuse(402, 'pay first');
      p.fee = fee;
      payer.balance -= fee;
      close(p, 'picked_up', at);
    },
    return(p, who, body) {
      only(who, 'courier');
      mine(p, who);
      inStatus(p, 'waiting');
      const at = moment(body.at);
      forward(p, at);
      doorsOpen(at);
      if (told('r30') && at < p.freeUntil + 7 * DAY) refuse(409, 'too early to take it back');
      if (!told('r32')) { p.fee = lateFee(p, at); p.neighbour.balance -= p.fee; }
      if (!told('r33')) p.courier.balance += p.price;
      close(p, 'returned', at);
    },
    cancel(p, who, body) {
      only(who, 'courier');
      mine(p, who);
      inStatus(p, 'announced');
      const at = moment(body.at);
      forward(p, at);
      p.courier.balance += told('r16') && at > p.announcedAt + HOUR ? roundUp(p.price / 2) : p.price;
      close(p, 'cancelled', at);
    },
  };

  function report(m) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m ?? '')) refuse(400, 'month must be like 2031-05');
    const counted = [...parcels.values()].filter((p) => p.status !== 'cancelled' || !told('r38'));
    const announced = counted.filter((p) => month(p.announcedAt) === m);
    const closed = told('r37') ? announced : counted.filter((p) => p.closedAt !== null && month(p.closedAt) === m);
    const sum = (list, field) => list.reduce((total, p) => total + p[field], 0);
    return {
      month: m, parcels: announced.length,
      picked_up: closed.filter((p) => p.status === 'picked_up').length, returned: closed.filter((p) => p.status === 'returned').length,
      prices_minor: sum(announced, 'price'), late_fees_minor: sum(closed, 'fee'),
    };
  }

  function answer(method, url, headers, body) {
    const path = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    const route = `${method} ${path.map((part, i) => (i === 1 && path[0] !== 'reports' ? ':id' : part)).join('/')}`;
    if (route === 'GET health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1];
    const who = key === adminKey ? { id: 'admin', role: 'admin' } : byKey.get(key) ?? refuse(401, 'unknown key');
    const repeat = headers['idempotency-key'];

    if (route === 'POST people') {
      only(who, 'admin');
      if (!text(body.name) || !['courier', 'neighbour'].includes(body.role)) refuse(400, 'name and role are needed');
      const p = { id: id(), name: body.name, role: body.role, balance: told('r03') && body.role === 'courier' ? 500 : 0 };
      const apiKey = randomBytes(24).toString('hex');
      people.set(p.id, p);
      byKey.set(apiKey, p);
      return [201, { ...showPerson(p), api_key: apiKey }];
    }
    if (route === 'GET people/:id') {
      if (who.role !== 'admin' && who.id !== path[1]) refuse(403, 'not allowed');
      return [200, showPerson(people.get(path[1]) ?? refuse(404, 'no such person'))];
    }
    if (route === 'POST people/:id/payments') {
      only(who, 'admin');
      const p = people.get(path[1]) ?? refuse(404, 'no such person');
      const amount = body.amount_minor;
      if (!Number.isSafeInteger(amount) || amount === 0) refuse(400, 'amount_minor must be whole cents');
      if (repeat && told('r05') && payments.has(`${p.id} ${repeat}`)) return [201, showPerson(p)];
      if (amount < 0 && (!told('r04') || p.balance + amount < 0)) refuse(409, 'not enough balance');
      p.balance += amount;
      if (repeat) payments.set(`${p.id} ${repeat}`, amount);
      return [201, showPerson(p)];
    }
    if (route === 'POST lockers') {
      only(who, 'admin');
      if (!text(body.name) || !Array.isArray(body.doors) || !body.doors.length || !body.doors.every((s) => SIZES.includes(s))) refuse(400, 'name and doors are needed');
      const locker = { id: id(), name: body.name, doors: body.doors.map((size, i) => ({ number: i + 1, size })) };
      lockers.set(locker.id, locker);
      return [201, locker];
    }
    if (route === 'POST parcels') {
      only(who, 'courier');
      return [201, showParcel(announce(who, body, repeat), who)];
    }
    if (route === 'GET parcels') {
      const status = url.searchParams.get('status');
      if (status !== null && !STATUSES.includes(status)) refuse(400, 'unknown status');
      const list = [...parcels.values()].filter((p) => (status === null || p.status === status) && !hidden(p, who)
        && (who.role === 'admin' || p.courier === who || p.neighbour === who || !told('r34')));
      if (told('r35')) list.sort((a, b) => b.announcedAt - a.announcedAt || Number(b.id) - Number(a.id));
      return [200, { parcels: list.map((p) => showParcel(p, who)) }];
    }
    if (route === 'GET parcels/:id') {
      const p = find(path[1]);
      if ((who.role !== 'admin' && p.courier !== who && p.neighbour !== who) || hidden(p, who)) refuse(404, 'no such parcel');
      return [200, showParcel(p, who)];
    }
    if (method === 'POST' && path[0] === 'parcels' && path.length === 3 && Object.hasOwn(steps, path[2])) {
      const p = find(path[1]);
      steps[path[2]](p, who, body);
      return [200, showParcel(p, who)];
    }
    if (route === 'GET reports/monthly') {
      only(who, 'admin');
      return [200, report(url.searchParams.get('month'))];
    }
    return refuse(404, 'no such endpoint');
  }

  const server = createServer(async (req, res) => {
    let status, out;
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const raw = Buffer.concat(chunks).toString('utf8');
      let body = {};
      if (raw) { try { body = JSON.parse(raw); } catch { refuse(400, 'the body is not JSON'); } }
      if (body === null || typeof body !== 'object' || Array.isArray(body)) refuse(400, 'the body must be an object');
      [status, out] = answer(req.method, new URL(req.url, 'http://bed'), req.headers, body);
    } catch (e) {
      status = e instanceof Refused ? e.status : 500;
      out = { error: e instanceof Refused ? e.message : 'internal error' };
    }
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(out));
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return {
    port: server.address().port,
    close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }),
  };
}
