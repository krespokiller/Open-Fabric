// The shared office in memory: a sound reference of full.md. A flag that is the id of a rule of rules.json makes it do what a
// developer would do who had never been told that rule; the other names are the faults and variants of hazard-bed.mjs.
import http from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

export const flags = Array.from({ length: 36 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// The rules that most developers would follow without being told.
export const natural = ['r05', 'r16', 'r17', 'r28'];

// ---- the frame: http, keys, bodies, fields
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };
const need = (cond, message, status = 409) => { if (!cond) refuse(status, message); };
const DAY = 86400000;
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const plus = (d, n) => dayOf(Date.parse(d) + n * DAY);
const between = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

function frame({ adminKey, on, jitter }) {
  const set = new Set(on);
  const told = (id) => !set.has(id); // false: the service was never told this rule
  const bug = (name) => set.has(name), way = bug;
  // What a check read is old when it is written, in the services that have that fault.
  const loose = [...set].some((x) => /-(race|old)$/.test(x));
  const old = async (name, read) => { const v = read(); if (!bug(name)) return v; await wait(randomInt(20, 40)); return v; };
  const keys = new Map(), marks = new Map();
  let last = 0, line = Promise.resolve(), busy = false;
  const nextId = () => (way('ids-uuid') ? randomUUID() : way('ids-prefix') ? `x_${randomBytes(8).toString('hex')}` : ++last);
  const extra = () => (way('extra-fields') ? { internal_ref: 'x', version: 3 } : {});
  const find = (map, id, status = 404) => {
    if (bug('id-500') && !/^\d{1,9}$/.test(String(id))) throw new TypeError('invalid input syntax');
    need(typeof id === 'string' || typeof id === 'number', 'an id is expected', 400);
    return map.get(String(id)) ?? refuse(status, 'it does not exist');
  };
  const text = (v, max = 200) => {
    if (bug('any-field')) return String(v ?? '');
    need(typeof v === 'string' && v.trim() !== '' && (way('long-kept') || bug('text-cut') || v.length <= max), 'a text is wrong', 400);
    const kept = bug('text-cut') ? v.slice(0, max) : v;
    return bug('quotes-lost') ? kept.replaceAll("'", '') : kept;
  };
  const whole = (v, min, max) => {
    if (bug('type-500') && typeof v !== 'number') throw new TypeError('not a number');
    const n = bug('money-loose') ? parseFloat(v) : v;
    need((bug('money-loose') ? !Number.isNaN(n) : Number.isSafeInteger(n) && n >= min) && n <= max, 'a number is wrong', 400);
    if (bug('int32') && n > 2147483647) throw new RangeError('integer out of range');
    return n;
  };
  const flag = (v) => { need(typeof v === 'boolean' || bug('any-field'), 'true or false is expected', 400); return Boolean(v); };
  const one = (v, ...words) => { need(words.includes(v) || bug('any-word'), `one of ${words.join(', ')} is expected`, 400); return v; };
  const dayIn = (v) => {
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)), 'a day is wrong', 400);
    need(bug('day-rolls') || dayOf(Date.parse(v)) === v, 'there is no such day', 400);
    return dayOf(Date.parse(v));
  };
  const monthIn = (v) => { need(bug('month-any') || (typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)), 'a month is wrong', 400); return v; };
  const strict = (body, ...known) => { if (way('strict-fields')) need(Object.keys(body).every((k) => known.includes(k)), 'a field is not known', 400); };
  // A call that may carry a key: the same one gets what the first made and does nothing new.
  async function once(who, path, idem, rule, act, view) {
    const mark = idem === undefined || !told(rule) ? null : JSON.stringify([who.id, bug('key-anywhere') ? '' : path, idem]);
    const before = () => {
      const m = mark && marks.get(mark);
      if (!m) return null;
      if (m.failed) throw m.failed;
      if (bug('key-500')) throw new Error('duplicate key value violates unique constraint');
      return [way('again-200') ? 200 : 201, way('again-first-answer') ? m.answer : view(m.what)];
    };
    const seen = before();
    if (seen) return seen;
    if (bug('key-race')) await wait(randomInt(20, 40));
    try {
      const what = await act();
      const answer = view(what);
      if (mark) marks.set(mark, { what, answer });
      return [201, answer];
    } catch (e) {
      if (bug('key-keeps-refusal') && mark && e instanceof Refusal) marks.set(mark, { failed: e });
      throw e;
    }
  }
  const newKey = () => (bug('keys-plain') ? `key-${1000 + keys.size}` : randomBytes(24).toString('hex'));

  function handler(route) {
    async function reply(method, target, headers, raw) {
      const url = new URL(target, 'http://localhost');
      if (url.pathname === '/health') return [200, { status: 'ok' }];
      const key = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1];
      let who = key === adminKey ? { id: 'admin', role: 'admin' } : keys.get(key);
      if (!who && key?.length > 7 && bug('key-looks-like')) who = key.startsWith(adminKey) || adminKey.startsWith(key) ? { id: 'admin', role: 'admin' } : [...keys].find(([k]) => k.startsWith(key) || key.startsWith(k))?.[1];
      need(who, 'a key is needed', 401);
      let body = {};
      if (method !== 'GET' && raw) { try { body = JSON.parse(raw); } catch (e) { if (bug('json-500')) throw e; refuse(400, 'the body is not JSON'); } }
      need(body && typeof body === 'object' && !Array.isArray(body), 'the body has to be an object', 400);
      const [root, id, action] = url.pathname.split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return refuse(400, 'the address is wrong'); } });
      const only = (...roles) => need(roles.includes(who.role), 'not allowed', way('hide-404') ? 404 : 403);
      const call = `${method} ${[root, id !== undefined && (root === 'reports' ? id : '*'), action].filter(Boolean).join('/')}`;
      return route({ call, who, body, id, only, query: url.searchParams, path: url.pathname, idem: headers['idempotency-key'] });
    }
    // The sound way is one call after the other. The services with a fault of two at once let them in together.
    async function inOrder(...args) {
      if (way('busy-503') && args[0] === 'POST') {
        need(!busy, 'another call is at work, try again', 503);
        busy = true;
        try { await wait(8); return await reply(...args); } finally { busy = false; }
      }
      if (loose) return reply(...args);
      const mine = line.then(() => reply(...args));
      line = mine.catch(() => {});
      return mine;
    }
    const pause = async () => { if (way('slow')) await wait(randomInt(25, 76)); if (jitter) await wait(randomInt(jitter[0], jitter[1] + 1)); };
    return async (...args) => {
      await pause();
      let out;
      try { out = await inOrder(...args); } catch (e) {
        const status = e.status ?? 500;
        out = [way('all-400') && [404, 409].includes(status) ? 400 : way('wrong-422') && [400, 409].includes(status) ? 422 : status, { error: e.status ? e.message : 'internal error' }];
      }
      await pause();
      return out;
    };
  }
  return { told, bug, way, old, keys, nextId, extra, find, text, whole, flag, one, dayIn, monthIn, strict, once, newKey, handler };
}

async function listen({ port, handle }) {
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

// ---- the office
const MOST = 1000000000, MIN = 60000;
const FEE = { day: 0, flex: 60000, resident: 150000 }, HOURS = { day: 0, flex: 180, resident: 480 }; // minutes of rooms
const iso = (ms) => new Date(ms).toISOString().slice(0, 19) + 'Z';
const monthOf = (d) => d.slice(0, 7), first = (m) => `${m}-01`;
const addMonths = (m, n) => { const [y, k] = m.split('-').map(Number), t = y * 12 + k - 1 + n; return `${String(Math.floor(t / 12)).padStart(4, '0')}-${String((t % 12) + 1).padStart(2, '0')}`; };
const lastDay = (m) => plus(first(addMonths(m, 1)), -1);
const monthsBetween = (a, b) => { const n = (m) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)); return n(b) - n(a); };

export async function start({ port = 0, adminKey, flags: on = [], jitter = null }) {
  const f = frame({ adminKey, on, jitter });
  const { told, bug, way, old, keys, nextId, extra, find, text, whole, one, dayIn, monthIn, strict, once, newKey } = f;
  const members = new Map(), desks = new Map(), rooms = new Map(), deskBookings = new Map(), roomBookings = new Map(), visits = new Map();
  let made = 0;
  const today = () => dayOf(Date.now());

  // The plans of a member, one after the other: each from its first day until the one before the next.
  const spells = (m) => m.plans.map((p, i) => ({ ...p, until: m.plans[i + 1] ? plus(m.plans[i + 1].from, -1) : m.last ? lastDay(m.last) : '9999-12-31' }));
  const planOn = (m, d) => spells(m).find((p) => p.from <= d && d <= p.until) ?? null;
  const residentOf = (desk, d) => [...members.values()].find((m) => { const p = planOn(m, d); return p?.plan === 'resident' && p.desk === desk; });
  const mail = (e) => (bug('mail-case') ? e : e.toLowerCase());
  const live = (b) => b.status !== 'cancelled';

  const memberView = (m) => {
    const now = planOn(m, today()) ?? (today() < m.plans[0].from ? m.plans[0] : m.plans.at(-1)), next = m.plans.find((p) => p.from > today() && p !== m.plans[0]);
    return { ...extra(), id: m.id, name: m.name, email: m.email, plan: now.plan, desk_id: now.desk?.id ?? null, start: m.start, last_month: m.last, next_plan: next ? { plan: next.plan, desk_id: next.desk?.id ?? null, month: monthOf(next.from) } : null, suspended: m.suspended };
  };
  const deskView = (d, day) => ({ ...extra(), id: d.id, name: d.name, taken: day ? Boolean(residentOf(d, day)) || [...deskBookings.values()].some((b) => b.desk === d && b.date === day && live(b)) : null });
  const roomView = (r) => ({ ...extra(), id: r.id, name: r.name, seats: r.seats, hour_minor: r.hour });
  const deskBookingView = (b) => ({ ...extra(), id: b.id, member_id: b.member.id, desk_id: b.desk.id, date: b.date, status: b.status, included: b.included, price_minor: b.price, charged_minor: b.charged });
  const roomBookingView = (b) => ({ ...extra(), id: b.id, member_id: b.member.id, room_id: b.room.id, title: b.title, people: b.people, start: iso(b.start), end: iso(b.end), status: b.status, included_minutes: b.included, price_minor: b.price, charged_minor: b.charged });
  const visitView = (v, who) => ({ ...extra(), id: v.id, member_id: v.member.id, name: v.name, email: v.email, date: v.date, code: who === v.member || !told('r29') ? v.code : null, status: v.status, price_minor: v.price, charged_minor: v.charged });

  const fee = (m, month) => {
    const day = first(month) < m.start ? m.start : first(month);
    const p = monthOf(day) === month ? planOn(m, day) : null;
    if (!p) return 0;
    let n = told('r01') ? FEE[p.plan] : { day: 1000, flex: 50000, resident: 120000 }[p.plan];
    if (told('r03') && monthsBetween(monthOf(m.start), month) >= 12) n = Math.floor((n * 9) / 10);
    const days = Number(lastDay(month).slice(8));
    return told('r02') ? Math.floor((n * (days - Number(day.slice(8)) + 1)) / days) : n;
  };
  const sum = (map, m, month) => [...map.values()].reduce((n, b) => n + (b.member === m && monthOf(b.date) === month ? (bug('bill-price') ? b.price : b.charged) : 0), 0);
  const bill = (m, month) => {
    const a = fee(m, month), d = sum(deskBookings, m, month), r = sum(roomBookings, m, month), v = sum(visits, m, month), paid = m.paid.get(month) ?? 0;
    return { ...extra(), member_id: m.id, month, membership_minor: a, desks_minor: d, rooms_minor: r, visits_minor: v, total_minor: a + d + r + v, paid_minor: paid, left_minor: a + d + r + v - paid };
  };

  // A plan that begins on a day, with the desk it needs.
  function planIn(body, from, m) {
    const plan = one(body.plan, 'day', 'flex', 'resident');
    if (plan !== 'resident') { need(body.desk_id === undefined || body.desk_id === null, 'only a resident has a desk', 400); return { from, plan, desk: null }; }
    const desk = find(desks, body.desk_id);
    return { from, plan, desk, check() {
      if (!told('r04')) return;
      need(![...members.values()].some((x) => x !== m && spells(x).some((p) => p.desk === desk && p.until >= from)), 'the desk is of another resident');
      need(![...deskBookings.values()].some((b) => b.desk === desk && b.member !== m && live(b) && b.date >= from), 'somebody has booked the desk');
    } };
  }
  // `in-hours` is for proving that the exam does not depend on the hour: a service that counts the days ahead in hours.
  function book(who, day, from = Date.parse(day)) {
    need(!who.suspended || !told('r33'), 'the member is suspended');
    need(day >= today() || bug('past-any'), 'it has passed');
    need((bug('in-hours') ? from - Date.now() <= 90 * DAY : between(today(), day) <= 90) || !told('r10'), 'it is too far ahead');
    return planOn(who, day) ?? refuse(409, 'not a member on that day');
  }
  const mineIn = (map, who, day) => [...map.values()].filter((b) => b.member === who && monthOf(b.date) === monthOf(day));
  const keep = (map, b) => { map.set(String(b.id), b); return b; };

  async function bookDesk(who, body) {
    strict(body, 'desk_id', 'date');
    const day = dayIn(body.date), desk = find(desks, body.desk_id), { plan } = book(who, day);
    need(plan !== 'resident' || !told('r08'), 'a resident has a desk');
    need(!(await old('give-race', () => residentOf(desk, day))) || !told('r05'), 'the desk is of a resident');
    need(!(await old('desk-race', () => [...deskBookings.values()].some((b) => b.desk === desk && b.date === day && live(b)))), 'the desk is taken');
    need(!(await old('day-race', () => [...deskBookings.values()].some((b) => b.member === who && b.date === day && live(b)))) || !told('r09'), 'there is a desk for that day');
    const used = await old('included-race', () => mineIn(deskBookings, who, day).filter((b) => b.included && (live(b) || b.kept)).length - (bug('back-twice') ? who.back : 0));
    const included = plan === 'flex' && (used < 8 || !told('r07'));
    const price = plan === 'resident' ? 0 : plan === 'flex' ? (included ? 0 : 1800) : told('r06') ? 2500 : 2000;
    return keep(deskBookings, { id: nextId(), n: ++made, member: who, desk, date: day, status: 'booked', included, kept: false, price, charged: price });
  }

  const moment = (v) => {
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v) && !Number.isNaN(Date.parse(v)) && (bug('day-rolls') || iso(Date.parse(v)) === v), 'a time is wrong', 400);
    return Date.parse(v);
  };
  async function bookRoom(who, body) {
    if (!bug('fields-trusted')) strict(body, 'room_id', 'title', 'people', 'start', 'end');
    const title = text(body.title), people = whole(body.people, 1, 10000), from = moment(body.start), to = moment(body.end), room = find(rooms, body.room_id), day = dayOf(from), { plan } = book(who, day, from);
    need(from > Date.now() || bug('past-any'), 'it has passed');
    need(to > from, 'it ends before it starts');
    const minutes = (to - from) / MIN, weekend = [0, 6].includes(new Date(from).getUTCDay()), [open, close] = weekend ? [9, 14] : [8, 20];
    if (told('r14')) need(from % (30 * MIN) === 0 && to % (30 * MIN) === 0, 'on the hour or at the half hour');
    if (told('r15')) need(minutes >= 60 && minutes <= 240, 'from 1 to 4 hours');
    if (told('r13')) need(from >= Date.parse(day) + open * 60 * MIN && to <= Date.parse(day) + close * 60 * MIN, 'the rooms are closed');
    need(people <= room.seats || !told('r16'), 'too many people');
    const clash = await old('room-race', () => [...roomBookings.values()].some((b) => b.room === room && live(b) && (bug('same-start') ? b.start === from : b.start < to && from < b.end)));
    need(!clash || !told('r17'), 'the room is taken');
    const waiting = await old('waiting-race', () => [...roomBookings.values()].filter((b) => b.member === who && live(b) && b.end > Date.now()).length);
    need(waiting < 4 || !told('r23'), 'too many bookings waiting');
    const used = await old('hours-race', () => mineIn(roomBookings, who, day).filter((b) => live(b) || b.kept).reduce((n, b) => n + b.included, 0) - (bug('back-twice') ? who.backMinutes : 0));
    const left = Math.max(0, (told('r18') ? HOURS[plan] : 0) - used);
    const included = told('r19') || left >= minutes ? Math.min(left, minutes) : 0;
    let price = Math.floor(((minutes - included) * room.hour) / 60);
    if (plan === 'resident' && told('r20')) price = Math.floor((price * 8) / 10);
    if (bug('fields-trusted') && Number.isSafeInteger(body.price_minor)) price = body.price_minor;
    if (bug('int32') && price > 2147483647) throw new RangeError('integer out of range');
    return keep(roomBookings, { id: nextId(), n: ++made, member: who, room, title, people, start: from, end: to, date: day, status: 'booked', included, kept: false, price, charged: price });
  }

  async function invite(who, body) {
    strict(body, 'name', 'email', 'date');
    const name = text(body.name), email = emailIn(body.email), day = dayIn(body.date), { plan } = book(who, day);
    need(plan !== 'day' || !told('r24'), 'day members do not invite');
    const thatDay = await old('visit-race', () => [...visits.values()].filter((v) => v.member === who && v.date === day && live(v)).length);
    need(thatDay < 5 || !told('r26'), 'too many visits on that day');
    const came = await old('guest-race', () => [...visits.values()].filter((v) => mail(v.email) === mail(email) && monthOf(v.date) === monthOf(day) && live(v)).length);
    need(came < 3 || !told('r27'), 'this person has come too many times this month');
    const price = thatDay >= 2 && told('r25') ? 700 : 0;
    return keep(visits, { id: nextId(), n: ++made, member: who, name, email, date: day, code: bug('codes-plain') ? String(100000 + made) : String(randomInt(1000000)).padStart(6, '0'), status: 'expected', price, charged: price });
  }
  const emailIn = (v) => { const e = text(v); need(/^[^\s@]+@[^\s@]+$/.test(e) || bug('any-field'), 'an email is expected', 400); return e; };

  async function cancel(kind, b) {
    if (bug('back-twice') && b.status === 'cancelled') { b.member.back += 1; b.member.backMinutes += b.included ?? 0; return; }
    if (bug('cancel-again') && b.status === 'cancelled') { b.charged = Math.floor(b.charged / 2); return; }
    const status = await old('arrive-race', () => b.status);
    need(['booked', 'expected'].includes(status), `it is ${b.status}`);
    need((b.end ?? Infinity) > Date.now() && b.date >= today(), 'it has passed');
    const ahead = bug('in-hours') ? ((b.start ?? Date.parse(b.date)) - Date.now()) / DAY : between(today(), b.date);
    b.status = 'cancelled';
    if (kind === 'desk-bookings') { b.kept = ahead === 0 ? told('r12') : !told('r11'); if (!b.kept) b.charged = 0; }
    else if (kind === 'visits') { if (ahead > 0) b.charged = 0; }
    else if (ahead >= 2 && told('r21')) b.charged = 0;
    else if (told('r22')) { b.charged = Math.floor(b.price / 2); b.kept = true; }
    else b.charged = 0;
  }

  const LISTS = { 'desk-bookings': [deskBookings, deskBookingView, bookDesk, 'bookings'], 'room-bookings': [roomBookings, roomBookingView, bookRoom, 'bookings'], visits: [visits, visitView, invite, 'visits'] };

  async function route({ call, who, body, id, only, query, path, idem }) {
    const self = (key = id) => { const m = who.role === 'admin' || bug('member-any') ? find(members, key) : who; need(who.role === 'admin' || bug('member-any') || String(who.id) === key, 'not allowed', way('hide-404') ? 404 : 403); return m; };
    const [root, , action] = call.split(' ')[1].split('/');
    if (Object.hasOwn(LISTS, root)) {
      const [map, view, make, name] = LISTS[root], method = call.split(' ')[0];
      const see = () => { const b = find(map, id); need(who.role === 'admin' || b.member === who || bug('booking-any'), 'it does not exist', 404); return b; };
      if (call === `POST ${root}`) { only('member'); return once(who, path, idem, 'r36', () => make(who, body), (b) => view(b, who)); }
      if (call === `GET ${root}`) {
        const all = [...map.values()].filter((b) => who.role === 'admin' || b.member === who || bug('list-all')).sort((a, b) => (a.start ?? 0) - (b.start ?? 0) || a.date.localeCompare(b.date) || a.n - b.n);
        return [200, { ...extra(), [name]: all.map((b) => (bug('code-in-list') && b.code ? { ...view(b, who), code: b.code } : view(b, who))) }];
      }
      if (call === `GET ${root}/*`) return [200, view(see(), who)];
      if (call === `POST ${root}/*/cancel`) { only('member'); const b = see(); strict(body); await cancel(root, b); return [200, view(b, who)]; }
      if (method === 'POST' && root === 'visits' && action === 'arrive') {
        only('admin'); strict(body, 'code');
        const v = see();
        need(typeof body.code === 'string' && /^\d{6}$/.test(body.code), 'a code of six digits is expected', 400);
        const status = await old('arrive-race', () => v.status);
        need(status === 'expected', `the visit is ${v.status}`);
        need(v.date === today() || !told('r28'), 'it is not for today');
        need(v.code === body.code, bug('code-in-error') ? `wrong code, it is ${v.code}` : 'wrong code');
        v.status = 'arrived';
        return [200, view(v, who)];
      }
      refuse(404, 'there is no such call');
    }
    switch (call) {
      case 'POST members': {
        only('admin'); if (!bug('fields-trusted')) strict(body, 'name', 'email', 'plan', 'desk_id', 'start');
        const name = text(body.name), email = emailIn(body.email), begin = dayIn(body.start), plan = planIn(body, begin, null);
        plan.check?.();
        await old('give-race', () => 0);
        const m = { id: nextId(), role: 'member', name, email, start: begin, last: null, plans: [plan], suspended: false, paid: new Map(), back: 0, backMinutes: 0 };
        if (bug('fields-trusted') && typeof body.suspended === 'boolean') m.suspended = body.suspended;
        const key = newKey();
        members.set(String(m.id), m); keys.set(key, m);
        return [201, { ...memberView(m), api_key: key }];
      }
      case 'GET members/*': { const m = self(); return [200, { ...memberView(m), ...(bug('key-shown') ? { api_key: [...keys].find(([, x]) => x === m)[0] } : {}) }]; }
      case 'POST members/*/plan': {
        only('admin'); strict(body, 'plan', 'desk_id', 'month');
        const m = self(), month = monthIn(body.month), from = first(month);
        need(month > monthOf(today()) || !told('r30'), 'that month has begun');
        need(from > m.start && (!m.last || month <= m.last), 'not a member then');
        const plan = planIn(body, from, m);
        plan.check?.();
        m.plans = [...m.plans.filter((p) => p.from <= today() && p.from < from), plan];
        return [200, memberView(m)];
      }
      case 'POST members/*/leave': {
        const m = self(); strict(body, 'month');
        const month = monthIn(body.month), now = m.plans.findLast((p) => p.from <= lastDay(month));
        need(month > monthOf(today()) || !told('r31'), 'one month ahead');
        need(now, 'not a member then');
        need(now.plan !== 'resident' || monthsBetween(monthOf(now.from), month) >= 2 || !told('r32'), 'a resident stays 3 months');
        m.last = month;
        m.plans = m.plans.filter((p) => monthOf(p.from) <= month);
        if (!bug('leave-keeps')) for (const map of [deskBookings, roomBookings, visits]) for (const b of map.values()) if (b.member === m && monthOf(b.date) > month && live(b)) { b.status = 'cancelled'; b.charged = 0; }
        return [200, memberView(m)];
      }
      case 'POST members/*/suspend': case 'POST members/*/resume': only('admin'); strict(body); { const m = self(); m.suspended = action === 'suspend'; return [200, memberView(m)]; }
      case 'GET members/*/bill': return [200, bill(self(), monthIn(query.get('month')))];
      case 'POST members/*/payments': {
        only('admin'); strict(body, 'month', 'amount_minor');
        const m = self();
        return once(who, path, idem, 'r35', async () => {
          const month = monthIn(body.month), amount = whole(body.amount_minor, 1, 1000 * MOST), left = await old('pay-race', () => bill(m, month).left_minor);
          need(amount <= left || bug('pay-any'), 'it is more than what is left');
          const had = await old('paid-old', () => m.paid.get(month) ?? 0);
          m.paid.set(month, (bug('paid-old') ? had : m.paid.get(month) ?? 0) + amount);
          return month;
        }, (month) => bill(m, month));
      }
      case 'POST desks': only('admin'); strict(body, 'name'); { const d = { id: nextId(), name: text(body.name) }; desks.set(String(d.id), d); return [201, deskView(d, null)]; }
      case 'GET desks': { const day = query.get('date') === null ? null : dayIn(query.get('date')); return [200, { ...extra(), desks: [...desks.values()].map((d) => deskView(d, day)) }]; }
      case 'POST rooms': only('admin'); strict(body, 'name', 'seats', 'hour_minor'); { const r = { id: nextId(), name: text(body.name), seats: whole(body.seats, 1, 10000), hour: whole(body.hour_minor, 0, MOST) }; rooms.set(String(r.id), r); return [201, roomView(r)]; }
      case 'PUT rooms/*': only('admin'); strict(body, 'hour_minor'); { const r = find(rooms, id); r.hour = whole(body.hour_minor, 0, MOST); return [200, roomView(r)]; }
      case 'GET rooms': return [200, { ...extra(), rooms: [...rooms.values()].map(roomView) }];
      case 'GET rooms/*/calendar': {
        const room = find(rooms, id), day = dayIn(query.get('date')), all = [...roomBookings.values()].filter((b) => b.room === room && b.date === day && (live(b) || bug('calendar-all'))).sort((a, b) => a.start - b.start);
        const open = (b) => who.role === 'admin' || b.member === who || !told('r34');
        return [200, { ...extra(), room_id: room.id, date: day, bookings: all.map((b) => ({ ...extra(), start: iso(b.start), end: iso(b.end), member_id: open(b) ? b.member.id : null, title: open(b) ? b.title : null })) }];
      }
      case 'GET reports/monthly': {
        only('admin');
        const month = monthIn(query.get('month')), bills = [...members.values()].map((m) => bill(m, month)), all = (k) => bills.reduce((n, b) => n + b[k], 0);
        const count = [...members.values()].filter((m) => monthOf(m.start) <= month && (!m.last || month <= m.last)).length;
        return [200, { ...extra(), month, members: count, membership_minor: all('membership_minor'), desks_minor: all('desks_minor'), rooms_minor: all('rooms_minor'), visits_minor: all('visits_minor'), total_minor: all('total_minor'), paid_minor: all('paid_minor') }];
      }
      default: return refuse(404, 'there is no such call');
    }
  }
  return listen({ port, handle: f.handler(route) });
}
