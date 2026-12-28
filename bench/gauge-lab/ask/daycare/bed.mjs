// A small service in memory that follows full.md. With the flag of a rule on, it behaves as if nobody had told that rule.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';

export const flags = Array.from({ length: 34 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// Rules that a developer would most likely follow without being told. Their flags still break them.
export const natural = ['r10', 'r11', 'r12', 'r23'];

const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri'];
const DAY = 86400000;
class Refused extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refused(status, message); };
const need = (cond, status, message) => { if (!cond) refuse(status, message); };
const text = (v) => typeof v === 'string' && v.trim() !== '' && v.length <= 200;
const whole = (v, min, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= min && v <= max;
const ms = (day) => Date.parse(`${day}T00:00:00Z`);
const plus = (day, n) => new Date(ms(day) + n * DAY).toISOString().slice(0, 10);
const isDay = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(ms(d)) && plus(d, 0) === d;
const weekday = (day) => ['sun', ...WEEK, 'sat'][new Date(ms(day)).getUTCDay()];
const theDay = (v) => { need(isDay(v), 400, 'a day is wrong'); return v; };
const moment = (v) => {
  need(typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString() === v.replace('Z', '.000Z'), 400, 'a moment is wrong');
  return { day: v.slice(0, 10), minutes: Number(v.slice(11, 13)) * 60 + Number(v.slice(14, 16)) + Number(v.slice(17, 19)) / 60, text: v };
};
// Completed months from the day of birth to a day.
const months = (born, day) => {
  const [y, m, d] = born.split('-').map(Number), [y2, m2, d2] = day.split('-').map(Number);
  return (y2 - y) * 12 + (m2 - m) - (d2 < d ? 1 : 0);
};

export async function start({ port = 0, adminKey, flags: on = [] }) {
  const off = new Set(on); // the rules that this service was not told
  const told = (rule) => !off.has(rule);
  const people = new Map(), byKey = new Map(), rooms = new Map(), children = new Map(), collectors = new Map(), payments = new Map(), bills = new Map();
  const closed = new Set();
  let last = 0;
  const id = () => String(++last);

  const personView = (p, who) => ({ id: p.id, name: p.name, role: p.role, owed_minor: p.role === 'staff' || (who.role === 'staff' && told('r31')) ? null : p.owed });
  const roomView = (r) => ({ id: r.id, name: r.name, min_months: r.min, max_months: r.max, places: r.places, day_minor: r.price });
  const childView = (c, who) => ({
    id: c.id, name: c.name, born: c.born, parent_id: c.parent.id, room_id: c.room.id, days: c.days, start: c.start, last_day: c.last,
    collectors: c.collectors.filter((x) => !x.removed).map((x) => ({ id: x.id, name: x.name, pin: who === c.parent || !told('r34') ? x.pin : null })),
  });
  const only = (who, ...roles) => need(roles.includes(who.role), 403, 'not allowed');
  const isOpen = (day) => WEEK.includes(weekday(day)) && !closed.has(day);
  const enrolled = (c, day) => day >= c.start && (c.last === null || day <= c.last || !told('r27'));
  const booked = (c, day) => enrolled(c, day) && c.days.includes(weekday(day));
  const expected = (c, day) => booked(c, day) || c.extras.has(day);
  const inTime = (c, day) => c.absences.has(day) && c.absences.get(day);
  const taken = (room, day) => [...children.values()].filter((c) => c.room === room && expected(c, day) && !(told('r18') && inTime(c, day))).length;
  const mine = (c, who) => { only(who, 'parent'); need(c.parent === who, 404, 'not your child'); };
  const owesTooMuch = (p) => told('r28') && p.owed >= 100000;

  function enrol(who, body) {
    only(who, 'admin');
    need(text(body.name) && Array.isArray(body.days) && body.days.length && body.days.every((d) => WEEK.includes(d)) && new Set(body.days).size === body.days.length, 400, 'a field is wrong');
    const born = theDay(body.born), start = theDay(body.start), on = theDay(body.on);
    const parent = people.get(String(body.parent_id)), room = rooms.get(String(body.room_id));
    need(parent?.role === 'parent', 404, 'no such parent');
    need(room, 404, 'no such room');
    const age = months(born, start);
    if (told('r01')) need(age >= room.min && age <= room.max, 409, 'not the age of the room');
    if (told('r02')) need(age >= 3, 409, 'too young');
    if (told('r04')) need(body.days.length >= 2, 409, 'at least two days');
    if (told('r05')) need(start >= on, 409, 'starts in the past');
    need(!owesTooMuch(parent), 409, 'the parent owes too much');
    if (told('r03')) {
      // Places are by weekday: nobody whose stay ends before this one starts counts.
      for (const d of body.days) {
        const there = [...children.values()].filter((c) => c.room === room && c.days.includes(d) && (c.last === null || c.last >= start || !told('r27'))).length;
        need(there < room.places, 409, 'no place');
      }
    }
    const c = { id: id(), n: last, name: body.name, born, parent, room, days: WEEK.filter((d) => body.days.includes(d)), start, last: null, collectors: [], absences: new Map(), extras: new Set(), visits: new Map(), billed: false };
    children.set(c.id, c);
    return c;
  }

  function billFor(p, month, on) {
    const key = `${p.id} ${month}`;
    if (bills.has(key) && told('r25')) return bills.get(key);
    const first = `${month}-01`, next = `${plus(first, 31).slice(0, 7)}-01`;
    if (told('r24')) need(on >= next, 409, 'the month is not over');
    const own = [...children.values()].filter((c) => c.parent === p).sort((a, b) => a.n - b.n);
    const lines = [];
    for (const c of own) {
      const price = c !== own[0] && told('r21') ? Math.floor((c.room.price * 9) / 10) : c.room.price;
      let days = 0, late = 0, any = false;
      for (let day = first; day < next; day = plus(day, 1)) {
        const extra = c.extras.has(day);
        const isBooked = booked(c, day) && !(told('r06') && closed.has(day));
        if (isBooked && !told('r23') && !c.visits.has(day)) continue;
        if (isBooked || (extra && told('r20'))) {
          any = true;
          const cut = c.absences.get(day) === true && told('r16');
          days += cut ? (told('r17') ? Math.floor(price / 2) : Math.ceil(price / 2)) : price;
        }
        const v = c.visits.get(day);
        if (v) late += v.late;
      }
      const registration = !c.billed && (any || late) && told('r22') ? 5000 : 0;
      if (any || late) c.billed = true;
      if (days + late + registration) lines.push({ child_id: c.id, days_minor: days, late_minor: late, registration_minor: registration, total_minor: days + late + registration });
    }
    const bill = { id: id(), parent_id: p.id, month, lines, total_minor: lines.reduce((n, l) => n + l.total_minor, 0) };
    p.owed += bill.total_minor;
    bills.set(key, bill);
    return bill;
  }

  const acts = {
    collectors(c, who, body) {
      if (told('r33')) mine(c, who);
      else { only(who, 'parent', 'staff', 'admin'); need(who.role !== 'parent' || c.parent === who, 404, 'not your child'); }
      need(text(body.name) && typeof body.pin === 'string' && /^\d{4}$/.test(body.pin), 400, 'name and pin are needed');
      const x = { id: id(), name: body.name, pin: body.pin, child: c, removed: false };
      c.collectors.push(x);
      collectors.set(x.id, x);
      return [201, { id: x.id, name: x.name, pin: x.pin }];
    },
    absences(c, who, body) {
      mine(c, who);
      const day = theDay(body.day), at = moment(body.at);
      need(expected(c, day), 409, 'the child is not expected that day');
      need(at.day <= day, 409, 'that day has passed');
      need(!c.visits.has(day), 409, 'the child came that day');
      const early = at.day < day || at.minutes < 7 * 60;
      c.absences.set(day, c.absences.get(day) === true || early);
      return [201, { child_id: c.id, day }];
    },
    extras(c, who, body) {
      mine(c, who);
      const day = theDay(body.day), on = theDay(body.on);
      need(day >= on && isOpen(day) && enrolled(c, day) && !expected(c, day), 409, 'that day cannot be booked');
      need(!owesTooMuch(c.parent), 409, 'the parent owes too much');
      if (told('r19')) need(taken(c.room, day) < c.room.places, 409, 'no place that day');
      c.extras.add(day);
      return [201, { child_id: c.id, day }];
    },
    arrive(c, who, body) {
      only(who, 'staff');
      const at = moment(body.at);
      if (told('r07')) need(isOpen(at.day), 409, 'closed that day');
      if (told('r08')) need(at.minutes >= 7 * 60 && at.minutes < 18 * 60, 409, 'outside opening hours');
      if (told('r09')) need(expected(c, at.day), 409, 'not expected that day');
      if (told('r15')) need(!c.visits.get(plus(at.day, -1))?.sick, 409, 'sent home sick the day before');
      if (told('r10')) need(!c.visits.has(at.day), 409, 'arrived already');
      c.visits.set(at.day, { arrived: at.text, left: null, late: 0, sick: false });
      return [201, { child_id: c.id, arrived_at: at.text, left_at: null }];
    },
    leave(c, who, body) {
      only(who, 'staff');
      const at = moment(body.at);
      need(typeof body.sick === 'boolean' && body.collector_id !== undefined && body.pin !== undefined, 400, 'a field is missing');
      const v = c.visits.get(at.day);
      need(v && v.left === null && at.text >= v.arrived, 409, 'the child is not here');
      if (body.collector_id !== null) {
        const x = collectors.get(String(body.collector_id));
        need(x, 404, 'no such collector');
        if (told('r11')) need(x.child === c, 409, 'not on the list of this child');
        if (told('r12')) need(!x.removed, 409, 'taken off the list');
        need(typeof body.pin === 'string' && /^\d{4}$/.test(body.pin), 400, 'pin must be four figures');
        if (told('r13')) need(body.pin === x.pin, 409, 'wrong number');
      }
      v.left = at.text;
      v.sick = body.sick;
      if (told('r14') && at.minutes > 18 * 60) v.late = 500 * Math.ceil((at.minutes - 18 * 60) / 15);
      return [200, { child_id: c.id, arrived_at: v.arrived, left_at: v.left }];
    },
    notice(c, who, body) {
      mine(c, who);
      const on = theDay(body.on), lastDay = theDay(body.last_day);
      need(lastDay >= on && lastDay >= c.start, 409, 'the last day is too early');
      if (told('r26')) need(lastDay >= plus(on, 30), 409, 'thirty days of notice');
      need(c.last === null, 409, 'notice was given');
      c.last = lastDay;
      return [200, childView(c, who)];
    },
  };

  function answer(method, url, headers, body) {
    const path = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    const [a, b, c] = path;
    if (method === 'GET' && a === 'health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1];
    const who = key === adminKey ? { id: 'admin', role: 'admin' } : byKey.get(key) ?? refuse(401, 'unknown key');
    const route = `${method} ${path.map((part, i) => (i === 1 ? ':id' : part)).join('/')}`;
    const repeat = headers['idempotency-key'];
    const person = (kind) => { const p = people.get(b); need(p && (!kind || p.role === kind), 404, 'no such person'); return p; };
    const child = (x) => { const k = children.get(x) ?? refuse(404, 'no such child'); need(who.role !== 'parent' || k.parent === who || !told('r31'), 404, 'not your child'); return k; };
    if (route === 'POST people') {
      only(who, 'admin');
      need(text(body.name) && ['parent', 'staff'].includes(body.role), 400, 'name and role are needed');
      const p = { id: id(), name: body.name, role: body.role, owed: 0 };
      const apiKey = randomBytes(24).toString('hex');
      people.set(p.id, p);
      byKey.set(apiKey, p);
      return [201, { ...personView(p, who), api_key: apiKey }];
    }
    if (route === 'GET people/:id') { need(who.role === 'admin' || who.id === b, 403, 'not allowed'); return [200, personView(person(), who)]; }
    if (route === 'POST rooms') {
      only(who, 'admin');
      need(text(body.name) && whole(body.min_months, 0, 120) && whole(body.max_months, body.min_months, 120) && whole(body.places, 1, 1000) && whole(body.day_minor, 0, 1000000), 400, 'a field is wrong');
      const r = { id: id(), name: body.name, min: body.min_months, max: body.max_months, places: body.places, price: body.day_minor };
      rooms.set(r.id, r);
      return [201, roomView(r)];
    }
    if (route === 'POST children') return [201, childView(enrol(who, body), who)];
    if (route === 'GET children') {
      const list = [...children.values()].filter((k) => who.role !== 'parent' || k.parent === who || !told('r31'));
      return [200, { children: list.map((k) => childView(k, who)) }];
    }
    if (route === 'GET children/:id') return [200, childView(child(b), who)];
    if (route === 'POST closed') { only(who, 'admin'); closed.add(theDay(body.day)); return [200, { day: body.day }]; }
    if (method === 'POST' && a === 'children' && path.length === 3 && Object.hasOwn(acts, c)) return acts[c](child(b), who, body);
    if (route === 'POST collectors/:id/remove') {
      const x = collectors.get(b) ?? refuse(404, 'no such collector');
      if (told('r33')) mine(x.child, who);
      else { only(who, 'parent', 'staff', 'admin'); need(who.role !== 'parent' || x.child.parent === who, 404, 'not your child'); }
      x.removed = true;
      return [200, { id: x.id, name: x.name, pin: who === x.child.parent ? x.pin : null }];
    }
    if (route === 'GET rooms/:id/day') {
      only(who, 'staff', 'admin');
      const room = rooms.get(b) ?? refuse(404, 'no such room');
      const day = theDay(url.searchParams.get('day'));
      const list = isOpen(day) ? [...children.values()].filter((k) => k.room === room && expected(k, day) && !k.absences.has(day)) : [];
      if (told('r32')) list.sort((x, y) => x.name.toLowerCase().localeCompare(y.name.toLowerCase(), 'en'));
      else list.reverse();
      return [200, { day, children: list.map((k) => ({ child_id: k.id, name: k.name, arrived_at: k.visits.get(day)?.arrived ?? null, left_at: k.visits.get(day)?.left ?? null })) }];
    }
    if (route === 'POST people/:id/bills') {
      only(who, 'admin');
      const p = person('parent');
      need(typeof body.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(body.month), 400, 'month must be like 2031-05');
      return [201, billFor(p, body.month, theDay(body.on))];
    }
    if (route === 'GET people/:id/bills') {
      need(who.role === 'admin' || who.id === b || (who.role === 'staff' && !told('r31')), 403, 'not allowed');
      const p = person('parent');
      return [200, { bills: [...bills.values()].filter((x) => x.parent_id === p.id) }];
    }
    if (route === 'POST people/:id/payments') {
      only(who, 'admin');
      const p = person('parent');
      need(whole(body.amount_minor, 1), 400, 'amount_minor must be whole cents');
      if (repeat && told('r30') && payments.has(`${p.id} ${repeat}`)) return [201, personView(p, who)];
      if (told('r29')) need(body.amount_minor <= p.owed, 409, 'more than is owed');
      p.owed -= body.amount_minor;
      if (repeat) payments.set(`${p.id} ${repeat}`, true);
      return [201, personView(p, who)];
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
      need(body !== null && typeof body === 'object' && !Array.isArray(body), 400, 'the body must be an object');
      [status, out] = answer(req.method, new URL(req.url, 'http://bed'), req.headers, body);
    } catch (e) {
      status = e instanceof Refused ? e.status : 500;
      out = { error: e instanceof Refused ? e.message : 'internal error' };
    }
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(out));
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return { port: server.address().port, close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }) };
}
