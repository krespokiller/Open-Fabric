// A small service in memory for the nursery: the sound reference of full.md, as in bed.mjs, with one flag for each hazard.
// With a flag on, the service has a fault that a tired developer or a coding agent leaves there.
// `sound` are other designs that are correct too: an exam that fails one of them is wrong.
import { createServer } from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

export const flags = [
  // calls at the same moment: what was read is old when it is written
  'places-race', 'extra-race', 'bill-race', 'registration-race', 'payment-race', 'payment-old', 'bill-old', 'arrive-race', 'leave-race',
  // the same call again
  'payment-key-race', 'payment-key-last', 'payment-key-global', 'arrive-again', 'leave-again', 'bill-again', 'absence-again', 'extra-again',
  // what belongs to others
  'key-looks-like', 'list-all', 'any-child', 'any-role-call', 'bills-any', 'pin-in-error', 'pin-shown', 'keys-plain',
  // what comes in
  'money-loose', 'fields-trusted', 'any-field', 'any-days', 'any-pin', 'day-rolls', 'month-any', 'id-500', 'json-500', 'quotes-lost', 'text-cut',
  // the books
  'total-wrong',
];
export const sound = ['ids-uuid', 'ids-prefix', 'wrong-422', 'all-400', 'hide-404', 'extra-fields', 'again-200', 'again-first-answer', 'slow', 'one-at-a-time', 'busy-503', 'long-kept', 'strict-fields'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri'];
const DAY = 86400000;
class Refused extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refused(status, message); };
const need = (cond, status, message) => { if (!cond) refuse(status, message); };
const whole = (v, min, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= min && v <= max;
const ms = (day) => Date.parse(`${day}T00:00:00Z`);
const plus = (day, n) => new Date(ms(day) + n * DAY).toISOString().slice(0, 10);
const isDay = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(ms(d)) && plus(d, 0) === d;
const weekday = (day) => ['sun', ...WEEK, 'sat'][new Date(ms(day)).getUTCDay()];
// Completed months from the day of birth to a day.
const months = (born, day) => {
  const [y, m, d] = born.split('-').map(Number), [y2, m2, d2] = day.split('-').map(Number);
  return (y2 - y) * 12 + (m2 - m) - (d2 < d ? 1 : 0);
};

// `jitter` is a pair [from, to] of milliseconds: a wait at random before and after the work of every call.
export async function start({ port = 0, adminKey, flags: on = [], jitter = null }) {
  const set = new Set(on), bug = (name) => set.has(name), way = bug;
  // The pause between a check and the write, in the services that have that fault.
  const gap = (name) => (bug(name) ? wait(randomInt(20, 40)) : null);
  const extraFields = () => (way('extra-fields') ? { created_at: new Date().toISOString(), version: 3, links: { self: '/' } } : {});
  const okDay = (d) => isDay(d) || (bug('day-rolls') && typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(ms(d)));
  const theDay = (v) => { need(okDay(v), 400, 'a day is wrong'); return plus(v, 0); };
  const moment = (v) => {
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v) && !Number.isNaN(Date.parse(v)) && (bug('day-rolls') || new Date(v).toISOString() === v.replace('Z', '.000Z')), 400, 'a moment is wrong');
    return { day: v.slice(0, 10), minutes: Number(v.slice(11, 13)) * 60 + Number(v.slice(14, 16)) + Number(v.slice(17, 19)) / 60, text: v };
  };
  const clean = (v) => {
    need(typeof v === 'string' && v.trim() !== '' && (way('long-kept') || bug('text-cut') || v.length <= 200), 400, 'a text is wrong');
    const kept = bug('text-cut') ? v.slice(0, 200) : v;
    return bug('quotes-lost') ? kept.replaceAll("'", '') : kept;
  };
  const HIDE = () => (way('hide-404') ? 404 : 403);
  const people = new Map(), byKey = new Map(), rooms = new Map(), children = new Map(), collectors = new Map(), payments = new Map(), lastKey = new Map(), bills = new Map();
  const closed = new Set(), registered = new Set();
  let last = 0;
  const id = () => (way('ids-uuid') ? randomUUID() : way('ids-prefix') ? `x_${randomBytes(8).toString('hex')}` : ++last);
  const find = (map, key, what) => {
    if (bug('id-500') && !/^\d{1,9}$/.test(String(key))) throw new TypeError('invalid input syntax');
    return ((typeof key === 'string' || typeof key === 'number') && map.get(String(key))) || refuse(404, `no such ${what}`);
  };

  const personView = (p, who) => ({ ...extraFields(), id: p.id, name: p.name, role: p.role, owed_minor: p.role === 'staff' || who.role === 'staff' ? null : p.owed });
  const roomView = (r) => ({ ...extraFields(), id: r.id, name: r.name, min_months: r.min, max_months: r.max, places: r.places, day_minor: r.price });
  const childView = (c, who) => ({
    ...extraFields(), id: c.id, name: c.name, born: c.born, parent_id: c.parent.id, room_id: c.room.id, days: c.days, start: c.start, last_day: c.last,
    collectors: c.collectors.filter((x) => !x.removed).map((x) => ({ id: x.id, name: x.name, pin: who === c.parent || bug('pin-shown') ? x.pin : null })),
  });
  const only = (who, ...roles) => need(roles.includes(who.role) || bug('any-role-call'), HIDE(), 'not allowed');
  const isOpen = (day) => WEEK.includes(weekday(day)) && !closed.has(day);
  const enrolled = (c, day) => day >= c.start && (c.last === null || day <= c.last);
  const booked = (c, day) => enrolled(c, day) && c.days.includes(weekday(day));
  const expected = (c, day) => booked(c, day) || c.extras.has(day);
  const inTime = (c, day) => c.absences.has(day) && c.absences.get(day);
  const taken = (room, day) => [...children.values()].filter((c) => c.room === room && expected(c, day) && !inTime(c, day)).length;
  const mine = (c, who) => { need(who.role === 'parent', HIDE(), 'not allowed'); need(c.parent === who || bug('any-child'), 404, 'not your child'); };
  const owesTooMuch = (p) => p.owed >= 100000;

  async function enrol(who, body) {
    only(who, 'admin');
    const daysOk = Array.isArray(body.days) && body.days.length && body.days.every((d) => WEEK.includes(d)) && new Set(body.days).size === body.days.length;
    need(daysOk || (bug('any-days') && Array.isArray(body.days)), 400, 'days are wrong');
    const name = bug('any-field') ? String(body.name ?? '') : clean(body.name);
    const born = theDay(body.born), start = theDay(body.start), on = theDay(body.on);
    const parent = find(people, body.parent_id, 'parent'), room = find(rooms, body.room_id, 'room');
    need(parent.role === 'parent', 404, 'no such parent');
    const age = months(born, start);
    need(age >= room.min && age <= room.max && age >= 3, 409, 'not the age of the room');
    need(body.days.length >= 2, 409, 'at least two days');
    need(start >= on, 409, 'starts in the past');
    need(!owesTooMuch(parent), 409, 'the parent owes too much');
    const full = () => body.days.some((d) => [...children.values()].filter((c) => c.room === room && c.days.includes(d) && (c.last === null || c.last >= start)).length >= room.places);
    const wasFull = full();
    await gap('places-race');
    need(!(bug('places-race') ? wasFull : full()), 409, 'no place');
    const c = { id: id(), n: ++last, name, born, parent, room, days: WEEK.filter((d) => body.days.includes(d)), start, last: null, collectors: [], absences: new Map(), extras: new Set(), again: [], visits: new Map() };
    if (bug('fields-trusted') && body.last_day) c.last = body.last_day;
    children.set(String(c.id), c);
    return c;
  }

  function compute(p, month) {
    const first = `${month}-01`, next = `${plus(first, 31).slice(0, 7)}-01`;
    const own = [...children.values()].filter((c) => c.parent === p).sort((a, b) => a.n - b.n);
    const lines = [], fresh = [];
    for (const c of own) {
      const price = c !== own[0] ? Math.floor((c.room.price * 9) / 10) : c.room.price;
      let days = 0, late = 0, any = false;
      for (let day = first; day < next; day = plus(day, 1)) {
        if ((booked(c, day) && !closed.has(day)) || c.extras.has(day)) {
          any = true;
          days += c.absences.get(day) === true ? Math.floor(price / 2) : price;
          if (bug('extra-again')) days += price * c.again.filter((d) => d === day).length;
        }
        const v = c.visits.get(day);
        if (v) late += v.late;
      }
      const registration = !registered.has(c.id) && (any || late) ? 5000 : 0;
      if (registration) fresh.push(c.id);
      if (days + late + registration) lines.push({ child_id: c.id, days_minor: days, late_minor: late, registration_minor: registration, total_minor: days + late + registration });
    }
    let total = lines.reduce((n, l) => n + l.total_minor, 0);
    if (bug('total-wrong')) total = lines.reduce((n, l) => n + l.days_minor + l.late_minor, 0);
    return { lines, fresh, total };
  }

  async function billFor(p, month, on) {
    const key = `${p.id} ${month}`;
    const has = () => bills.get(key);
    if (has() && !bug('bill-again')) return has();
    need(on >= `${plus(`${month}-01`, 31).slice(0, 7)}-01`, 409, 'the month is not over');
    const early = compute(p, month);
    await gap('registration-race');
    await gap('bill-race');
    if (has() && !bug('bill-race') && !bug('bill-again')) return has();
    const made = bug('registration-race') ? early : compute(p, month);
    for (const c of made.fresh) registered.add(c);
    const old = has();
    if (old && bug('bill-again')) { p.owed += old.total_minor; return old; }
    const bill = { id: id(), parent_id: p.id, month, lines: made.lines, total_minor: made.total };
    const owedThen = p.owed + made.total;
    await gap('bill-old');
    p.owed = bug('bill-old') ? owedThen : p.owed + made.total;
    bills.set(bug('bill-race') && old ? `${key} ${bill.id}` : key, bill);
    return bill;
  }

  const acts = {
    async collectors(c, who, body) {
      mine(c, who);
      need((bug('any-pin') && body.pin !== undefined) || (typeof body.pin === 'string' && /^\d{4}$/.test(body.pin)), 400, 'name and pin are needed');
      const x = { id: id(), name: clean(body.name), pin: body.pin, child: c, removed: false };
      c.collectors.push(x);
      collectors.set(String(x.id), x);
      return [201, { id: x.id, name: x.name, pin: x.pin }];
    },
    async absences(c, who, body) {
      mine(c, who);
      const day = theDay(body.day), at = moment(body.at);
      need(expected(c, day), 409, 'the child is not expected that day');
      need(at.day <= day, 409, 'that day has passed');
      need(!c.visits.has(day), 409, 'the child came that day');
      const early = at.day < day || at.minutes < 7 * 60;
      c.absences.set(day, bug('absence-again') ? early : c.absences.get(day) === true || early);
      return [201, { child_id: c.id, day }];
    },
    async extras(c, who, body) {
      mine(c, who);
      const day = theDay(body.day), on = theDay(body.on);
      if (bug('extra-again') && c.extras.has(day)) { c.again.push(day); return [201, { child_id: c.id, day }]; }
      need(day >= on && isOpen(day) && enrolled(c, day) && !expected(c, day), 409, 'that day cannot be booked');
      need(!owesTooMuch(c.parent), 409, 'the parent owes too much');
      const was = taken(c.room, day);
      await gap('extra-race');
      need((bug('extra-race') ? was : taken(c.room, day)) < c.room.places, 409, 'no place that day');
      c.extras.add(day);
      return [201, { child_id: c.id, day }];
    },
    async arrive(c, who, body) {
      only(who, 'staff');
      const at = moment(body.at);
      need(isOpen(at.day), 409, 'closed that day');
      need(at.minutes >= 7 * 60 && at.minutes < 18 * 60, 409, 'outside opening hours');
      need(expected(c, at.day), 409, 'not expected that day');
      need(!c.visits.get(plus(at.day, -1))?.sick, 409, 'sent home sick the day before');
      const had = c.visits.has(at.day);
      await gap('arrive-race');
      need(!(bug('arrive-race') ? had : c.visits.has(at.day)) || bug('arrive-again'), 409, 'arrived already');
      c.visits.set(at.day, { arrived: at.text, left: null, late: 0, sick: false });
      return [201, { child_id: c.id, arrived_at: at.text, left_at: null }];
    },
    async leave(c, who, body) {
      only(who, 'staff');
      const at = moment(body.at);
      need(typeof body.sick === 'boolean' && body.collector_id !== undefined && body.pin !== undefined, 400, 'a field is missing');
      const v = c.visits.get(at.day);
      need(v && (v.left === null || bug('leave-again')) && at.text >= v.arrived, 409, 'the child is not here');
      if (body.collector_id !== null) {
        const x = find(collectors, body.collector_id, 'collector');
        need(x.child === c && !x.removed, 409, 'not on the list of this child');
        need((bug('any-pin') && body.pin !== null) || (typeof body.pin === 'string' && /^\d{4}$/.test(body.pin)), 400, 'pin must be four figures');
        need(body.pin === x.pin, 409, bug('pin-in-error') ? `wrong, the number is ${x.pin}` : 'wrong number');
      }
      await gap('leave-race');
      if (!bug('leave-race') && !bug('leave-again')) need(v.left === null, 409, 'the child has left');
      v.left = at.text;
      v.sick = body.sick;
      if (at.minutes > 18 * 60) v.late = 500 * Math.ceil((at.minutes - 18 * 60) / 15);
      return [200, { child_id: c.id, arrived_at: v.arrived, left_at: at.text }];
    },
    async notice(c, who, body) {
      mine(c, who);
      const on = theDay(body.on), lastDay = theDay(body.last_day);
      need(lastDay >= c.start && lastDay >= plus(on, 30), 409, 'thirty days of notice');
      need(c.last === null, 409, 'notice was given');
      c.last = lastDay;
      return [200, childView(c, who)];
    },
  };

  // The fields that each call knows, for the service that refuses any other.
  const strict = (body, ...known) => { if (way('strict-fields')) need(Object.keys(body).every((f) => known.includes(f)), 400, 'a field is not known'); };
  const okStatus = () => (way('again-200') ? 200 : 201);
  const firsts = new Map();

  async function answer(method, url, headers, raw) {
    let path;
    try { path = url.pathname.split('/').filter(Boolean).map(decodeURIComponent); } catch { refuse(400, 'the path is wrong'); }
    const [a, b, c] = path;
    if (method === 'GET' && a === 'health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1];
    let who = key === adminKey ? { id: 'admin', role: 'admin' } : byKey.get(key);
    if (!who && key && bug('key-looks-like') && key.length > 7) {
      who = key.startsWith(adminKey) || adminKey.startsWith(key) ? { id: 'admin', role: 'admin' } : [...byKey].find(([k]) => k.startsWith(key) || key.startsWith(k))?.[1];
    }
    need(who, 401, 'unknown key');
    let body = {};
    if (raw) { try { body = JSON.parse(raw); } catch (e) { if (bug('json-500')) throw e; refuse(400, 'the body is not JSON'); } }
    need(body !== null && typeof body === 'object' && !Array.isArray(body), 400, 'the body must be an object');
    const route = `${method} ${path.map((part, i) => (i === 1 ? ':id' : part)).join('/')}`;
    const repeat = headers['idempotency-key'];
    const person = (kind) => { const p = find(people, b, 'person'); need(!kind || p.role === kind, 404, 'no such person'); return p; };
    const child = (x) => { const k = find(children, x, 'child'); need(who.role !== 'parent' || k.parent === who || bug('any-child'), 404, 'not your child'); return k; };
    if (route === 'POST people') {
      only(who, 'admin');
      strict(body, 'name', 'role');
      const name = clean(body.name);
      need(['parent', 'staff'].includes(body.role) || (bug('any-field') && typeof body.role === 'string'), 400, 'role is wrong');
      const p = { id: id(), name, role: body.role, owed: 0 };
      if (bug('fields-trusted') && Number.isSafeInteger(body.owed_minor)) p.owed = body.owed_minor;
      const apiKey = bug('keys-plain') ? `key-${p.id}` : randomBytes(24).toString('hex');
      people.set(String(p.id), p);
      byKey.set(apiKey, p);
      return [201, { ...personView(p, who), api_key: apiKey }];
    }
    if (route === 'GET people/:id') { need(who.role === 'admin' || String(who.id) === b, HIDE(), 'not allowed'); return [200, personView(person(), who)]; }
    if (route === 'POST rooms') {
      only(who, 'admin');
      strict(body, 'name', 'min_months', 'max_months', 'places', 'day_minor');
      const num = (v, min, max) => whole(v, min, max) || (bug('any-field') && v !== undefined);
      const name = bug('any-field') ? String(body.name ?? '') : clean(body.name);
      need(num(body.min_months, 0, 120) && num(body.max_months, body.min_months, 120) && num(body.places, 1, 1000) && num(body.day_minor, 0, 1000000), 400, 'a field is wrong');
      const r = { id: id(), name, min: body.min_months, max: body.max_months, places: body.places, price: body.day_minor };
      rooms.set(String(r.id), r);
      return [201, roomView(r)];
    }
    if (route === 'POST children') {
      if (!bug('fields-trusted')) strict(body, 'name', 'born', 'parent_id', 'room_id', 'days', 'start', 'on');
      return [201, childView(await enrol(who, body), who)];
    }
    if (route === 'GET children') {
      const list = [...children.values()].filter((k) => who.role !== 'parent' || k.parent === who || bug('list-all'));
      return [200, { ...extraFields(), children: list.map((k) => childView(k, who)) }];
    }
    if (route === 'GET children/:id') return [200, childView(child(b), who)];
    if (route === 'POST closed') { only(who, 'admin'); strict(body, 'day'); closed.add(theDay(body.day)); return [200, { day: body.day }]; }
    if (method === 'POST' && a === 'children' && path.length === 3 && Object.hasOwn(acts, c)) {
      const known = { collectors: ['name', 'pin'], absences: ['day', 'at'], extras: ['day', 'on'], arrive: ['at'], leave: ['at', 'collector_id', 'pin', 'sick'], notice: ['on', 'last_day'] };
      strict(body, ...known[c]);
      return acts[c](child(b), who, body);
    }
    if (route === 'POST collectors/:id/remove') {
      const x = find(collectors, b, 'collector');
      mine(x.child, who);
      x.removed = true;
      return [200, { id: x.id, name: x.name, pin: who === x.child.parent || bug('pin-shown') ? x.pin : null }];
    }
    if (route === 'GET rooms/:id/day') {
      only(who, 'staff', 'admin');
      const room = find(rooms, b, 'room');
      const day = theDay(url.searchParams.get('day'));
      const list = isOpen(day) ? [...children.values()].filter((k) => k.room === room && expected(k, day) && !k.absences.has(day)) : [];
      list.sort((x, y) => x.name.toLowerCase().localeCompare(y.name.toLowerCase(), 'en'));
      return [200, { ...extraFields(), day, children: list.map((k) => ({ child_id: k.id, name: k.name, arrived_at: k.visits.get(day)?.arrived ?? null, left_at: k.visits.get(day)?.left ?? null })) }];
    }
    if (route === 'POST people/:id/bills') {
      only(who, 'admin');
      strict(body, 'month', 'on');
      const p = person('parent');
      need(typeof body.month === 'string' && (bug('month-any') ? body.month.length > 0 : /^\d{4}-(0[1-9]|1[0-2])$/.test(body.month)), 400, 'month must be like 2031-05');
      const mark = `${p.id} ${body.month}`;
      const before = bills.has(mark);
      const bill = await billFor(p, body.month, theDay(body.on));
      const view = { ...extraFields(), ...bill };
      if (!before && !firsts.has(mark)) firsts.set(mark, view);
      return [before ? okStatus() : 201, way('again-first-answer') && firsts.has(mark) ? firsts.get(mark) : view];
    }
    if (route === 'GET people/:id/bills') {
      need(who.role === 'admin' || String(who.id) === b || bug('bills-any'), HIDE(), 'not allowed');
      const p = person('parent');
      return [200, { ...extraFields(), bills: [...bills.values()].filter((x) => x.parent_id === p.id) }];
    }
    if (route === 'POST people/:id/payments') {
      only(who, 'admin');
      strict(body, 'amount_minor');
      const p = person('parent');
      let amount = body.amount_minor;
      if (bug('money-loose')) amount = parseInt(amount, 10);
      need(whole(amount, 1) || (bug('money-loose') && whole(amount, -100000000)), 400, 'amount_minor must be whole cents');
      const mark = repeat && `${bug('payment-key-global') ? '' : p.id} ${repeat}`;
      const again = () => (bug('payment-key-last') ? lastKey.get(String(p.id)) === repeat : payments.has(mark));
      const old = () => [okStatus(), way('again-first-answer') ? payments.get(mark) ?? personView(p, who) : personView(p, who)];
      if (repeat && again()) return old();
      await gap('payment-key-race');
      if (repeat && again() && !bug('payment-key-race')) return old();
      const had = p.owed;
      await gap('payment-race');
      need(amount <= (bug('payment-race') ? had : p.owed), 409, 'more than is owed');
      const next = p.owed - amount;
      await gap('payment-old');
      p.owed = bug('payment-old') ? next : p.owed - amount;
      const view = personView(p, who);
      if (repeat) { payments.set(mark, view); lastKey.set(String(p.id), repeat); }
      return [201, view];
    }
    return refuse(404, 'no such endpoint');
  }

  // Other sound ways with calls at the same moment: one after the other, or "try again" while another one is at work.
  let busy = false, turn = Promise.resolve();
  async function inOrder(...args) {
    if (way('busy-503') && args[0] === 'POST') {
      need(!busy, 503, 'another call is at work, try again');
      busy = true;
      try { await wait(8); return await answer(...args); } finally { busy = false; }
    }
    if (!way('one-at-a-time')) return answer(...args);
    const mine = turn.then(async () => { await wait(2); return answer(...args); });
    turn = mine.catch(() => {});
    return mine;
  }

  const pause = async () => { if (jitter) await wait(randomInt(jitter[0], jitter[1] + 1)); };
  const statusOf = (e) => {
    const status = e.status ?? 500;
    if (way('all-400') && [404, 409].includes(status)) return 400;
    return way('wrong-422') && [400, 409].includes(status) ? 422 : status;
  };
  const server = createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', async () => {
      let status, out;
      if (way('slow')) await wait(randomInt(25, 76));
      await pause();
      try { [status, out] = await inOrder(req.method, new URL(req.url, 'http://bed'), req.headers, Buffer.concat(chunks).toString('utf8')); } catch (e) { status = statusOf(e); out = { error: e.status ? e.message : 'internal error' }; }
      const json = JSON.stringify(out);
      if (way('slow')) await wait(randomInt(25, 76));
      await pause();
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(json);
    });
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return { port: server.address().port, close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }) };
}
