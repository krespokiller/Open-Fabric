// The gym in memory: a sound reference of full.md. A flag that is the id of a rule of rules.json makes it do what a developer
// would do who had never been told that rule; the other names are the faults and variants of hazard-bed.mjs.
import http from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

export const flags = Array.from({ length: 33 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// The rules that most developers would follow without being told.
export const natural = ['r08', 'r12', 'r24', 'r29', 'r31', 'r32'];

// ---- the frame: http, keys, bodies, fields
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const gap = () => wait(randomInt(20, 40));
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 19) + 'Z';
const dayOf = (ms) => iso(ms).slice(0, 10);
const plus = (d, n) => dayOf(Date.parse(d) + n * DAY);
class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };
const need = (cond, message, status = 409) => { if (!cond) refuse(status, message); };

function frame({ adminKey, on }) {
  const set = new Set(on);
  const off = (id) => set.has(id); // the service was never told this rule
  const bug = (name) => set.has(name), way = bug;
  const keys = new Map(), marks = new Map(), locks = new Set();
  let last = 0;
  const nextId = () => (way('ids-uuid') ? randomUUID() : ++last);
  const extra = () => (way('extra-fields') ? { internal_ref: 'x', version: 3 } : {});
  const badId = (id) => bug('id-500') && !(way('ids-uuid') ? /^[0-9a-f-]{36}$/ : /^\d{1,9}$/).test(String(id));
  const find = (map, id) => {
    if (badId(id)) throw new TypeError('invalid input syntax');
    if (typeof id !== 'string' && typeof id !== 'number') refuse(400, 'an id is expected');
    return map.get(String(id)) ?? refuse(404, 'not found');
  };
  const text = (v, max = 200) => {
    if (bug('text-any')) return v ?? '';
    need(typeof v === 'string' && v.trim() !== '' && v.length <= max, 'a text is wrong', 400);
    return bug('text-escape') ? v.replaceAll('&', '&amp;').replaceAll("'", '&#39;').replaceAll('"', '&quot;').replaceAll('<', '&lt;') : v;
  };
  const whole = (v, min, max) => {
    if (bug('type-500') && typeof v !== 'number') throw new TypeError('not a number');
    need((bug('money-decimal') ? typeof v === 'number' : Number.isSafeInteger(v)) && v >= min && v <= max, 'a number is wrong', 400);
    if (bug('int32') && v > 2147483647) throw new RangeError('integer out of range');
    return v;
  };
  const dayIn = (v) => {
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)), 'a day is wrong', 400);
    need(bug('day-rolls') || dayOf(Date.parse(v)) === v, 'there is no such day', 400);
    return v;
  };
  const moment = (v) => {
    if (bug('time-any')) { const t = Date.parse(v); need(!Number.isNaN(t), 'a moment is wrong', 400); return t; }
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v) && !Number.isNaN(Date.parse(v)) && iso(Date.parse(v)) === v, 'a moment is wrong', 400);
    return Date.parse(v);
  };
  async function alone(things, work) {
    if (!way('busy-refused')) return work();
    const mine = things.map(String);
    need(!mine.some((x) => locks.has(x)), 'busy, try again', randomInt(2) ? 409 : 503);
    for (const x of mine) locks.add(x);
    try { await wait(randomInt(3, 12)); return await work(); } finally { for (const x of mine) locks.delete(x); }
  }
  // A call that may carry a key: the same key gets the first answer and does nothing new.
  async function once(who, path, body, idem, rule, view, act) {
    need(idem === undefined || (idem.length >= 1 && idem.length <= 200), 'the key is wrong', 400);
    const name = idem === undefined || off(rule) ? null : JSON.stringify([who.id, idem]);
    const data = JSON.stringify([bug('key-moves') ? '' : path, body]);
    const known = () => {
      const done = name && marks.get(name);
      if (!done) return null;
      if (done.failed) throw done.failed;
      need(done.data === data, 'the key was used for another call');
      if (bug('key-500')) throw new Error('duplicate key value violates unique constraint');
      return [201, way('replay-current') ? view(done.id) : done.answer];
    };
    return alone([name ?? randomUUID()], async () => {
      try {
        const first = known();
        if (first) return first;
        if (bug('key-race')) await gap(); else { const again = known(); if (again) return again; }
        const [answer, id] = await act();
        if (name) marks.set(name, { data, answer, id });
        return [201, answer];
      } catch (e) {
        if (bug('key-keeps-refusal') && name && e instanceof Refusal && !marks.get(name)) marks.set(name, { failed: e });
        throw e;
      }
    });
  }
  const newKey = () => (bug('keys-plain') ? `key-${1000 + keys.size}` : randomBytes(18).toString('hex'));

  function handler(route) {
    async function reply(method, target, headers, raw) {
      const url = new URL(target, 'http://localhost');
      if (url.pathname === '/health') return [200, { status: 'ok' }];
      const key = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1];
      const who = key === adminKey || (bug('admin-prefix') && key?.startsWith(adminKey)) ? { id: 'admin', role: 'admin' } : keys.get(key);
      need(who, 'a key is needed', 401);
      let body = {};
      if (method !== 'GET' && raw) { try { body = JSON.parse(raw); } catch (e) { if (bug('json-500')) throw e; refuse(400, 'the body is not JSON'); } }
      need(body && typeof body === 'object' && !Array.isArray(body), 'the body has to be an object', 400);
      const [root, id, action] = url.pathname.split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return refuse(400, 'the address is wrong'); } });
      const only = (...roles) => need(roles.includes(who.role), 'not allowed', way('hide-404') ? 404 : 403);
      const call = `${method} ${[root, id !== undefined && '*', action].filter(Boolean).join('/')}`;
      return route({ call, who, body, id, only, url, path: url.pathname, idem: headers['idempotency-key'] });
    }
    return async (method, target, headers, raw) => {
      if (way('slow')) await wait(randomInt(25, 76));
      try { return await reply(method, target, headers, raw); } catch (e) {
        const status = e.status ?? 500;
        return [way('wrong-422') && [400, 409].includes(status) ? 422 : status, { error: e.message }];
      }
    };
  }
  return { off, bug, way, keys, nextId, extra, find, text, whole, dayIn, moment, alone, once, newKey, handler };
}

export async function listen({ port = 0, handle }) {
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

const HOUR = 3600000, LATE_FEE = 5000, MISSED_FEE = 10000, DEBT = 50000;
export function service({ adminKey, flags: on = [] }) {
  const f = frame({ adminKey, on });
  const { off, bug, way, keys, nextId, extra, find, text, whole, dayIn, moment, alone, once } = f;
  const people = new Map(), plans = new Map(), memberships = new Map(), classes = new Map(), bookings = new Map();
  let seq = 0;
  const today = () => dayOf(Date.now());
  const all = (map) => [...map.values()];
  const monday = (t) => { const d = Date.parse(dayOf(t)); return d - ((new Date(d).getUTCDay() + 6) % 7) * DAY; };

  const planView = (p) => ({ ...extra(), id: p.id, name: p.name, price_minor: p.price, weekly_classes: p.weekly });
  const shipView = (m) => ({ ...extra(), id: m.id, member_id: m.member.id, plan_id: m.plan.id, start_date: m.start, end_date: m.end, price_minor: off('r04') ? m.plan.price : m.price, weekly_classes: off('r04') ? m.plan.weekly : m.weekly, freeze_from: m.freezeFrom, freeze_days: m.freezeDays });
  const classView = (c) => ({ ...extra(), id: c.id, trainer_id: c.trainer.id, title: c.title, starts_at: iso(c.start), ends_at: iso(c.end), minutes: c.minutes, places: c.places, booked: here(c).length, waiting: queue(c).length, status: c.cancelled ? 'cancelled' : 'scheduled' });
  const bookingView = (b) => ({ ...extra(), id: b.id, class_id: b.cls.id, member_id: b.member.id, status: b.status });
  const here = (c) => all(bookings).filter((b) => b.cls === c && ['booked', 'attended', 'no_show'].includes(b.status));
  const queue = (c) => all(bookings).filter((b) => b.cls === c && b.status === 'waiting').sort((a, b) => a.seq - b.seq);
  const owed = (m) => all(memberships).filter((x) => x.member === m).reduce((s, x) => s + (off('r04') ? x.plan.price : x.price), 0)
    + all(bookings).filter((b) => b.member === m && b.fee).reduce((s, b) => s + b.fee.amount, 0) - (bug('cents-lost') ? Math.round(m.paid / 100) * 100 : m.paid);
  const accountView = (m) => ({
    ...extra(), member_id: m.id, owed_minor: owed(m), paid_minor: m.paid, memberships: all(memberships).filter((x) => x.member === m).map(shipView),
    fees: all(bookings).filter((b) => b.member === m && b.fee).map((b) => ({ booking_id: b.id, kind: b.fee.kind, amount_minor: b.fee.amount })),
    ...(bug('key-shown') ? { member_key: [...keys].find(([, x]) => x === m)?.[0] } : {}),
  });

  const frozen = (x, day) => x.freezeFrom !== null && day >= x.freezeFrom && day <= plus(x.freezeFrom, x.freezeDays - 1);
  const covering = (m, day) => all(memberships).find((x) => x.member === m && x.start <= day && day <= x.end);
  const counts = (b) => ['booked', 'attended', 'no_show'].includes(b.status) || (!off('r16') && b.fee?.kind === 'late');
  const clash = (a, b) => a.start < b.end && b.start < a.end;
  // Why a member cannot have a place in a class, or null. `taken` is the booking that wants it.
  function bar(m, c, taken) {
    const day = dayOf(c.start), ship = covering(m, day);
    if (!ship && !off('r05')) return 'no membership for that day';
    if (ship && frozen(ship, day) && !off('r28')) return 'the membership is frozen that day';
    if (owed(m) > DEBT && !off('r06')) return 'too much is owed';
    const limit = ship && (off('r04') ? ship.plan.weekly : ship.weekly);
    if (limit !== null && limit !== undefined) {
      const span = off('r07') ? (t) => c.start - t < 7 * DAY && t - c.start < 7 * DAY : (t) => monday(t) === monday(c.start);
      if (all(bookings).filter((b) => b !== taken && b.member === m && counts(b) && span(b.cls.start)).length >= limit) return 'the classes of that week are used up';
    }
    if (all(bookings).some((b) => b !== taken && b.member === m && b.status === 'booked' && b.cls !== c && clash(b.cls, c) && !off('r11'))) return 'in another class at that time';
    return null;
  }
  function fill(c) {
    if (c.cancelled) return;
    for (const b of queue(c)) {
      if (here(c).length >= c.places) return;
      if (!off('r10') && bar(b.member, c, b)) continue;
      b.status = 'booked';
      b.promoted = Date.now();
    }
  }

  async function book(who, body, classId) {
    const c = find(classes, classId);
    let member = who;
    if (who.role === 'admin') { member = find(people, body.member_id); need(member.role === 'member', 'not a member', 404); }
    else if (bug('body-fields') && body.member_id) member = find(people, body.member_id);
    return alone([`c${c.id}`, `m${member.id}`], async () => {
      need(!c.cancelled, 'the class is cancelled');
      if (who.role === 'member') {
        need(off('r13') || Date.now() < c.start, 'the class has begun');
        need(off('r14') || c.start - Date.now() <= 7 * DAY, 'too early to book');
      } else need(!off('r13') || Date.now() < c.start, 'the class has begun');
      const why = () => {
        need(!all(bookings).some((b) => b.cls === c && b.member === member && b.status !== 'cancelled'), 'already in this class');
        const w = bar(member, c);
        need(!w, w);
      };
      const full = () => here(c).length >= c.places;
      why();
      let wasFull = full();
      if (bug('place-race') || bug('weekly-race') || bug('clash-race')) {
        await gap();
        if (!bug('place-race')) wasFull = full();
        if (!bug('weekly-race') && !bug('clash-race')) why();
      }
      need(!(wasFull && off('r08')), 'the class is full');
      const b = { id: nextId(), cls: c, member, status: wasFull ? 'waiting' : 'booked', fee: null, promoted: null, seq: ++seq };
      bookings.set(String(b.id), b);
      if (bug('body-fields') && body.status) b.status = body.status;
      return [bookingView(b), b.id];
    });
  }

  const route = async ({ call, who, body, id, only, url, path, idem }) => {
    const already = (yes) => way('again-200') && yes;
    const own = (m) => need(who.role !== 'member' || m === who || off('r32'), 'not found', 404);
    const trainerOf = (c) => need(who.role !== 'trainer' || c.trainer === who || off('r21'), 'not your class', way('hide-404') ? 404 : 403);
    switch (call) {
      case 'POST people': {
        only('admin');
        need(['member', 'trainer'].includes(body.role), 'role is wrong', 400);
        const p = { id: nextId(), name: text(body.name), role: body.role, paid: 0 };
        const key = f.newKey();
        people.set(String(p.id), p);
        keys.set(key, p);
        return [201, { ...extra(), id: p.id, name: p.name, role: p.role, api_key: key }];
      }
      case 'POST plans': {
        only('admin');
        const weekly = body.weekly_classes === null ? null : whole(body.weekly_classes, 1, 100);
        const p = { id: nextId(), name: text(body.name), price: whole(body.price_minor, 0, 1e9), weekly };
        plans.set(String(p.id), p);
        return [201, planView(p)];
      }
      case 'PUT plans/*': { only('admin'); const p = find(plans, id); p.price = whole(body.price_minor, 0, 1e9); return [200, planView(p)]; }
      case 'GET plans': return [200, { plans: all(plans).map(planView) }];
      case 'POST members/*/memberships':
        only('admin');
        return once(who, path, body, idem, 'r33', (i) => shipView(memberships.get(String(i))), async () => {
          const m = find(people, id); need(m.role === 'member', 'not a member', 404);
          const plan = find(plans, body.plan_id), start = dayIn(body.start_date), end = plus(start, off('r01') ? 30 : 29);
          need(off('r02') || start >= today(), 'that day has passed');
          return alone([`m${m.id}`], async () => {
            const free = () => need(off('r03') || !all(memberships).some((x) => x.member === m && x.start <= end && start <= x.end), 'there is a membership for those days');
            free();
            if (bug('membership-race')) await gap(); else free();
            const x = { id: nextId(), member: m, plan, start, end, price: plan.price, weekly: plan.weekly, freezeFrom: null, freezeDays: null };
            memberships.set(String(x.id), x);
            return [shipView(x), x.id];
          });
        });
      case 'GET members/*/account': { only('member', 'admin'); const m = find(people, id); own(m); need(m.role === 'member', 'not a member', 404); return [200, accountView(m)]; }
      case 'POST members/*/payments':
        only('admin');
        return once(who, path, body, idem, 'r33', (i) => accountView(people.get(String(i))), async () => {
          const m = find(people, id); need(m.role === 'member', 'not a member', 404);
          const amount = whole(body.amount_minor, 1, 1e12);
          return alone([`m${m.id}`], async () => {
            const room = () => need(off('r31') || amount <= owed(m), 'more than is owed');
            room();
            if (bug('payment-race')) await gap(); else room();
            m.paid += amount;
            return [accountView(m), m.id];
          });
        });
      case 'POST memberships/*/freeze': {
        only('member', 'admin');
        const x = find(memberships, id); if (!bug('freeze-open')) own(x.member);
        const from = dayIn(body.from_date), days = whole(body.days, 1, 1000);
        if (already(x.freezeFrom === from && x.freezeDays === days)) return [200, shipView(x)];
        return alone([`m${x.member.id}`], async () => {
          const check = () => {
            need(off('r25') || (days >= 7 && days <= 30), 'a freeze is 7 to 30 days');
            need(off('r26') || from > today(), 'a freeze starts tomorrow at the earliest');
            need(from >= x.start && from <= x.end, 'the membership does not run that day');
            need(off('r27') || x.freezeFrom === null, 'it was frozen already');
            need(off('r03') || !all(memberships).some((y) => y !== x && y.member === x.member && y.start <= plus(x.end, days) && x.start <= y.end), 'it would run into the next membership');
          };
          check();
          if (bug('freeze-race')) await gap(); else check();
          x.end = plus(x.end, days);
          x.freezeFrom = from;
          x.freezeDays = days;
          if (!off('r28')) {
            const gone = all(bookings).filter((b) => b.member === x.member && ['booked', 'waiting'].includes(b.status) && frozen(x, dayOf(b.cls.start)));
            for (const b of gone) { b.status = 'cancelled'; fill(b.cls); }
          }
          return [200, shipView(x)];
        });
      }
      case 'POST classes': {
        only('admin');
        const t = find(people, body.trainer_id); need(t.role === 'trainer', 'not a trainer', 404);
        const start = moment(body.starts_at), minutes = whole(body.minutes, 5, 240), places = whole(body.places, 1, 500), title = text(body.title);
        const c = { id: nextId(), trainer: t, title, start, end: start + minutes * 60000, minutes, places, cancelled: false };
        return alone([`t${t.id}`], async () => {
          const free = () => need(off('r12') || !all(classes).some((x) => x.trainer === t && !x.cancelled && clash(x, c)), 'the trainer has a class then');
          free();
          if (bug('trainer-race')) await gap(); else free();
          classes.set(String(c.id), c);
          return [201, classView(c)];
        });
      }
      case 'GET classes': { const date = dayIn(url.searchParams.get('date')); return [200, { classes: all(classes).filter((c) => dayOf(c.start) === date).map(classView) }]; }
      case 'PUT classes/*': {
        only('admin');
        const c = find(classes, id), places = whole(body.places, 1, 500);
        return alone([`c${c.id}`], async () => {
          need(!c.cancelled, 'the class is cancelled');
          need(off('r29') || places >= here(c).length, 'more members than that have a place');
          if (bug('places-race')) await gap();
          c.places = places;
          if (!off('r30')) fill(c);
          return [200, classView(c)];
        });
      }
      case 'POST classes/*/cancel': {
        only('admin');
        const c = find(classes, id);
        if (already(c.cancelled)) return [200, classView(c)];
        return alone([`c${c.id}`], async () => {
          need(!c.cancelled, 'it is cancelled already');
          need(off('r24') || Date.now() < c.start, 'the class has begun');
          c.cancelled = true;
          if (!off('r23')) for (const b of all(bookings).filter((x) => x.cls === c)) { b.status = 'cancelled'; b.fee = null; }
          return [200, classView(c)];
        });
      }
      case 'POST classes/*/bookings':
        only('member', 'admin');
        return once(who, path, body, idem, 'r33', (i) => bookingView(bookings.get(String(i))), () => book(who, body, id));
      case 'GET classes/*/bookings': { only('trainer', 'admin'); const c = find(classes, id); trainerOf(c); return [200, { bookings: all(bookings).filter((b) => b.cls === c).sort((a, b) => a.seq - b.seq).map(bookingView) }]; }
      case 'GET bookings': { only('member'); return [200, { bookings: all(bookings).filter((b) => b.member === who || off('r32')).sort((a, b) => a.cls.start - b.cls.start || a.seq - b.seq).map(bookingView) }]; }
      case 'POST bookings/*/cancel': {
        only('member', 'admin');
        const b = find(bookings, id); own(b.member);
        if (already(b.status === 'cancelled')) return [200, bookingView(b)];
        return alone([`c${b.cls.id}`, `m${b.member.id}`], async () => {
          const check = () => {
            need(['booked', 'waiting'].includes(b.status) || (bug('cancel-again') && b.status === 'cancelled'), 'it cannot be cancelled');
            need(Date.now() < b.cls.start, 'the class has begun');
          };
          check();
          const had = b.status;
          if (bug('cancel-race')) await gap();
          const late = b.cls.start - Date.now() < 2 * HOUR;
          const excused = !off('r17') && b.promoted !== null && b.cls.start - b.promoted < 2 * HOUR;
          if (late && had !== 'waiting' && !excused && !off('r15')) b.fee = { kind: 'late', amount: LATE_FEE };
          if (had === 'waiting' && late && off('r18')) b.fee = { kind: 'late', amount: LATE_FEE };
          b.status = 'cancelled';
          if ((had === 'booked' && !off('r09')) || bug('cancel-again')) {
            if (bug('cancel-again') && had === 'cancelled') { const next = queue(b.cls)[0]; if (next) next.status = 'booked'; }
            fill(b.cls);
            if (bug('cancel-race')) { const next = queue(b.cls)[0]; if (next) next.status = 'booked'; }
          }
          return [200, bookingView(b)];
        });
      }
      case 'POST bookings/*/attendance': {
        only('trainer', 'admin', ...(bug('member-marks') ? ['member'] : []));
        const b = find(bookings, id); trainerOf(b.cls);
        need(typeof body.present === 'boolean', 'present is true or false', 400);
        const to = body.present ? 'attended' : 'no_show';
        if (bug('mark-adds') && b.status === 'no_show' && !body.present) { b.member.paid -= MISSED_FEE; return [200, bookingView(b)]; }
        if (already(b.status === to)) return [200, bookingView(b)];
        return alone([`c${b.cls.id}`], async () => {
          need(['booked', 'attended', 'no_show'].includes(b.status), 'there is no place to mark');
          need(off('r20') || Date.now() >= b.cls.start, 'the class has not begun');
          need(!off('r22') || b.status === 'booked' || b.status === to, 'it is marked already');
          b.status = to;
          b.fee = body.present || off('r19') ? null : { kind: 'no_show', amount: MISSED_FEE };
          return [200, bookingView(b)];
        });
      }
      default: return refuse(404, 'not found');
    }
  };
  return f.handler(route);
}

export const start = ({ port, adminKey, flags: on = [] }) => listen({ port, handle: service({ adminKey, flags: on }) });
