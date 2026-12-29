// The hostel in memory: a sound reference of full.md. A flag that is the id of a rule of rules.json makes it do what a
// developer would do who had never been told that rule; the other names are the faults and variants of hazard-bed.mjs.
import http from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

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
  const keys = new Map(), marks = new Map();
  let last = 0, busy = false;
  const nextId = () => (way('ids-uuid') ? randomUUID() : ++last);
  const extra = () => (way('extra-fields') ? { internal_ref: 'x', version: 3 } : {});
  const find = (map, id) => {
    if (bug('id-500') && !(way('ids-uuid') ? /^[0-9a-f-]{36}$/ : /^\d{1,9}$/).test(String(id))) throw new TypeError('invalid input syntax');
    if (typeof id !== 'string' && typeof id !== 'number') refuse(400, 'an id is expected');
    return map.get(String(id)) ?? refuse(404, 'not found');
  };
  const text = (v, max = 200) => {
    if (bug('text-any')) return v ?? '';
    if (bug('text-cut') && typeof v === 'string') v = v.slice(0, max);
    need(typeof v === 'string' && v.trim() !== '' && v.length <= max, 'a text is wrong', 400);
    return bug('text-escape') ? v.replaceAll('&', '&amp;').replaceAll("'", '&#39;').replaceAll('"', '&quot;').replaceAll('<', '&lt;') : v;
  };
  const whole = (v, min, max) => {
    if (bug('type-500') && typeof v !== 'number') throw new TypeError('not a number');
    if (bug('text-number') && typeof v === 'string') v = Number(v);
    need((bug('money-decimal') ? typeof v === 'number' : Number.isSafeInteger(v)) && v >= min && v <= max, 'a number is wrong', 400);
    return v;
  };
  const dayIn = (v) => {
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)), 'a day is wrong', 400);
    need(bug('day-rolls') || dayOf(Date.parse(v)) === v, 'there is no such day', 400);
    return v;
  };
  const moment = (v) => {
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v) && !Number.isNaN(Date.parse(v)), 'a moment is wrong', 400);
    need(bug('day-rolls') || iso(Date.parse(v)) === v, 'there is no such moment', 400);
    return Date.parse(v);
  };
  // A call that may carry a key: the same text with the same `scope` gets what the first one made and does nothing new.
  // `view` shows the thing as it is now; the answer of the first call is what the service gives.
  async function once(scope, idem, rule, view, act) {
    need(idem === undefined || (idem.length >= 1 && idem.length <= 200), 'the key is wrong', 400);
    const name = idem === undefined || off(rule) ? null : JSON.stringify([bug('key-of-all') ? '' : scope, idem]);
    const known = () => {
      const done = name && marks.get(name);
      if (!done) return null;
      if (done.failed) throw done.failed;
      need(!way('again-409') || rule !== 'r20', 'it was written down already');
      if (bug('key-500')) throw new Error('duplicate key value violates unique constraint');
      return [way('again-200') ? 200 : 201, way('replay-current') ? view(done.thing) : done.answer];
    };
    const first = known();
    if (first) return first;
    if (bug('key-race')) await gap();
    try {
      const thing = await act();
      const answer = view(thing);
      if (name && bug('key-last')) for (const k of marks.keys()) if (JSON.parse(k)[0] === scope) marks.delete(k);
      if (name) marks.set(name, { thing, answer });
      return [201, answer];
    } catch (e) {
      if (bug('key-keeps-refusal') && name && e instanceof Refusal) marks.set(name, { failed: e });
      throw e;
    }
  }
  // Checks and then acts. `race` names the fault that leaves time between the two.
  async function step(race, check, act) {
    const seen = check();
    if ([race].flat().some(bug)) await gap(); else check();
    return act(seen);
  }
  const newKey = (p) => {
    const key = bug('keys-plain') ? `key-${p.id}` : randomBytes(18).toString('hex');
    keys.set(key, p);
    return key;
  };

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
      const call = `${method} ${[root, id !== undefined && (root === 'reports' ? id : '*'), action].filter(Boolean).join('/')}`;
      return route({ call, who, body, id, only, url, idem: headers['idempotency-key'] });
    }
    // Another sound design: while a call that writes is at work, the others are told to try again.
    async function inTurn(method, ...rest) {
      if (!way('busy-refused') || method === 'GET') return reply(method, ...rest);
      need(!busy, 'busy, try again', randomInt(2) ? 409 : 503);
      busy = true;
      try { await wait(randomInt(3, 12)); return await reply(method, ...rest); } finally { busy = false; }
    }
    return async (...all) => {
      if (way('slow')) await wait(randomInt(25, 76));
      try { return await inTurn(...all); } catch (e) {
        const status = e.status ?? 500;
        return [way('wrong-422') && [400, 409].includes(status) ? 422 : status, { error: e.message }];
      }
    };
  }
  return { off, bug, way, nextId, extra, find, text, whole, dayIn, moment, once, step, newKey, handler, keys };
}

export async function start({ port = 0, adminKey, flags: on = [] }) {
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

export const flags = Array.from({ length: 36 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// The rules that most developers would follow without being told.
export const natural = ['r01', 'r10', 'r11', 'r13', 'r19', 'r22', 'r34'];

const TAX = 300, TAXED = 5, HOLD = DAY, EXTRAS = { towel: 1000, breakfast: 2500, laundry: 4000 };
const STATUSES = ['pending', 'confirmed', 'in_house', 'checked_out', 'cancelled', 'no_show'];
const nightsBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / DAY;
function service({ adminKey, flags: on }) {
  const f = frame({ adminKey, on });
  const { off, bug, way, nextId, extra, find, text, whole, dayIn, moment, once, step } = f;
  const people = new Map(), rooms = new Map(), bookings = new Map();
  let seq = 0;

  // ---- money
  const price = (b) => {
    const base = off('r22') ? b.room.price : b.price, heads = (b.room.kind === 'dorm' ? !off('r01') : off('r02')) ? b.people : 1;
    const more = off('r05') ? Math.round((base * 20) / 100) : Math.floor((base * 20) / 100);
    const each = b.nights.map((d) => heads * (base + ([5, 6].includes(new Date(d).getUTCDay()) && !off('r03') ? more : 0)));
    const all = each.reduce((s, n) => s + n, 0), less = b.nights.length < 7 || off('r04') ? 0 : off('r05') ? Math.round(all / 10) : Math.floor(all / 10);
    const stay = all - less, tax = off('r06') ? 0 : TAX * b.people * (off('r07') ? b.nights.length : Math.min(TAXED, b.nights.length));
    return { stay, tax, extras: b.extras, total: stay + tax + b.extras, deposit: off('r18') ? Math.floor(stay / 2) : each[0] };
  };

  // ---- beds by night. A booking counts until the day it ends, and one without its deposit for a day.
  // `as-it-was` answers how things were at that moment: what ended later had not ended yet.
  const notYet = (b, at) => way('as-it-was') && b.closedAt !== null && at < b.closedAt;
  const holds = (b, at) => notYet(b, at) || ['confirmed', 'in_house', 'checked_out'].includes(b.status) || (b.status === 'pending' && (off('r17') || at < b.bookedAt + HOLD));
  const lastDay = (b, at) => (b.leftOn && !notYet(b, at) && !off('r29') && b.leftOn < b.departure ? b.leftOn : b.departure);
  const sleeps = (b, d, at) => b.arrival <= d && (off('r13') ? d <= lastDay(b, at) : d < lastDay(b, at));
  function free(room, nights, at) {
    const near = [...bookings.values()].filter((b) => b.room === room && holds(b, at));
    const alone = room.kind === 'private' && !off('r12');
    if (bug('nights-together')) return room.beds - near.filter((b) => nights.some((d) => sleeps(b, d, at))).reduce((s, b) => s + (alone ? room.beds : b.people), 0);
    return Math.min(...(bug('first-night-only') ? nights.slice(0, 1) : nights).map((d) => {
      const there = near.filter((b) => sleeps(b, d, at));
      return alone && there.length ? 0 : Math.max(0, room.beds - there.reduce((s, b) => s + b.people, 0));
    }));
  }
  const span = (arrival, departure) => {
    need(departure > arrival, 'the departure has to be after the arrival', 400);
    return nightsBetween(arrival, departure);
  };
  const nightList = (arrival, n) => Array.from({ length: n }, (_, i) => plus(arrival, i));

  // ---- what is shown
  const personView = (p) => ({ ...extra(), id: p.id, name: p.name, role: p.role, born_on: p.born, woman: p.woman, no_shows: p.role === 'guest' ? p.noShows : null });
  const roomView = (r) => ({ ...extra(), id: r.id, name: r.name, kind: r.kind, women_only: r.womenOnly, beds: r.beds, price_minor: r.price });
  const bookingView = (b) => {
    const m = price(b);
    return {
      ...extra(), id: b.id, guest_id: b.guest.id, room_id: b.room.id, people: b.people, arrival: b.arrival, departure: b.departure, status: b.status,
      stay_minor: m.stay, tax_minor: m.tax, extras_minor: m.extras, total_minor: m.total, deposit_minor: m.deposit, paid_minor: b.paid, refunded_minor: b.refunded,
      beds: b.beds, booked_at: iso(b.bookedAt), closed_at: b.closedAt === null ? null : iso(b.closedAt),
      ...(bug('key-shown') ? { guest_key: [...f.keys].find(([, x]) => x === b.guest)?.[0] } : {}),
    };
  };
  const bedsView = (r, who) => ({ ...extra(), beds: r.state.map((s, i) => ({ number: i + 1, status: s.status, booking_id: who.role === 'cleaner' && !off('r35') ? null : s.booking })) });

  async function book(who, body) {
    const guest = who.role === 'guest' && !(bug('body-fields') && body.guest_id) ? who : find(people, body.guest_id);
    need(guest.role === 'guest', 'not a guest', 404);
    const room = find(rooms, body.room_id), count = whole(body.people, 1, 1000), arrival = dayIn(body.arrival), departure = dayIn(body.departure), at = moment(body.at);
    const n = span(arrival, departure);
    need(off('r08') || n <= 14, 'too many nights');
    need(off('r09') || arrival <= plus(dayOf(at), 180), 'too far ahead');
    need(off('r10') || arrival >= dayOf(at), 'that day has passed');
    if (room.kind === 'dorm') need(off('r14') || `${Number(guest.born.slice(0, 4)) + 18}${guest.born.slice(4)}` <= arrival, 'too young for a dorm');
    need(off('r15') || !room.womenOnly || guest.woman, 'the room is for women');
    need(off('r16') || guest.noShows < 2, 'they did not come twice');
    const nights = nightList(arrival, n);
    const fits = () => need(off('r11') ? room.kind === 'dorm' || free(room, nights, at) > 0 || off('r12') : count <= free(room, nights, at), 'there are not enough beds');
    fits();
    if (bug('beds-race')) await gap(); else fits();
    const b = { id: nextId(), guest, room, people: count, arrival, departure, nights, price: room.price, status: 'pending', paid: 0, refunded: 0, extras: 0, beds: null, bookedAt: at, closedAt: null, lastAt: at, leftOn: null, seq: ++seq };
    if (bug('body-fields')) { if (STATUSES.includes(body.status)) b.status = body.status; if (body.paid_minor) b.paid = body.paid_minor; }
    bookings.set(String(b.id), b);
    return b;
  }

  const inStatus = (b, ...s) => need(s.includes(b.status), `the booking is ${b.status}`);
  const forward = (b, at) => need(off('r26') || at >= b.lastAt, 'earlier than the previous step');
  const close = (b, status, at) => { b.status = status; b.closedAt = at; b.lastAt = at; };
  const release = (b, status) => { for (const s of b.room.state) if (s.booking === b.id) { s.status = status; s.booking = null; } };

  return f.handler(async ({ call, who, body, id, only, url, idem }) => {
    const desk = () => only('admin', 'reception');
    const booking = () => {
      const b = find(bookings, id);
      need(who.role !== 'guest' || b.guest === who || off('r34') || (bug('closed-open') && b.closedAt !== null), 'not found', 404);
      return b;
    };
    const shown = (b) => [200, bookingView(b)];
    const again = (b, status) => way('again-same') && b.status === status;
    const paidUp = (b) => need(b.paid >= price(b).total, 'it is not paid');
    switch (call) {
      case 'POST people': {
        desk();
        need(['guest', 'reception', 'cleaner'].includes(body.role) || bug('any-role'), 'role is wrong', 400);
        need(who.role === 'admin' || body.role === 'guest', 'the reception registers only guests', 403);
        const guest = body.role === 'guest';
        if (guest) need(typeof body.woman === 'boolean', 'woman is wrong', 400);
        const p = { id: nextId(), name: text(body.name), role: body.role, born: guest ? dayIn(body.born_on) : null, woman: guest ? body.woman : null, noShows: 0 };
        people.set(String(p.id), p);
        return [201, { ...personView(p), api_key: f.newKey(p) }];
      }
      case 'GET people/*': { const p = find(people, id); need(['admin', 'reception'].includes(who.role) || p === who, 'not found', 404); return [200, personView(p)]; }
      case 'POST rooms': {
        only('admin');
        need(['dorm', 'private'].includes(body.kind), 'kind is wrong', 400);
        need(typeof body.women_only === 'boolean', 'women_only is wrong', 400);
        const r = { id: nextId(), name: text(body.name), kind: body.kind, womenOnly: body.women_only, beds: whole(body.beds, 1, 100), price: whole(body.price_minor, 1, 1e9) };
        r.state = Array.from({ length: r.beds }, () => ({ status: 'free', booking: null }));
        rooms.set(String(r.id), r);
        return [201, roomView(r)];
      }
      case 'PUT rooms/*': { only('admin'); const r = find(rooms, id); r.price = whole(body.price_minor, 1, 1e9); return [200, roomView(r)]; }
      case 'GET rooms': return [200, { rooms: [...rooms.values()].map(roomView) }];
      case 'GET availability': {
        const q = url.searchParams, arrival = dayIn(q.get('arrival')), departure = dayIn(q.get('departure')), at = moment(q.get('at')), nights = nightList(arrival, span(arrival, departure));
        return [200, { rooms: [...rooms.values()].map((r) => ({ room_id: r.id, free: Math.max(0, free(r, nights, at)) })) }];
      }
      case 'GET rooms/*/beds': only('admin', 'reception', 'cleaner'); return [200, bedsView(find(rooms, id), who)];
      case 'POST rooms/*/clean': {
        only('admin', 'reception', 'cleaner');
        const r = find(rooms, id);
        moment(body.at);
        for (const s of r.state) if (s.status === 'dirty' || bug('clean-all')) { s.status = 'free'; s.booking = null; }
        return [200, bedsView(r, who)];
      }
      case 'POST bookings': only('guest', 'reception', 'admin'); return once(`booking ${who.id}`, idem, 'r21', bookingView, () => book(who, body));
      case 'GET bookings': {
        only('guest', 'reception', 'admin');
        const status = url.searchParams.get('status');
        need(status === null || STATUSES.includes(status), 'unknown status', 400);
        const list = [...bookings.values()].filter((b) => (status === null || b.status === status) && (who.role !== 'guest' || b.guest === who || off('r34') || bug('list-all')));
        list.sort(off('r36') ? (a, b) => b.seq - a.seq : (a, b) => a.arrival.localeCompare(b.arrival) || a.seq - b.seq);
        return [200, { bookings: list.map(bookingView) }];
      }
      case 'GET bookings/*': only('guest', 'reception', 'admin'); return shown(booking());
      case 'POST bookings/*/payments': {
        desk();
        const b = booking();
        return once(`payment ${b.id}`, idem, 'r20', bookingView, () => {
          const amount = whole(body.amount_minor, 1, 1e12), at = moment(body.at);
          const check = () => {
            inStatus(b, 'pending', 'confirmed', 'in_house');
            forward(b, at);
            need(b.status !== 'pending' || holds(b, at), 'the booking counts no more');
            need(off('r19') || b.paid + amount <= price(b).total, 'more than is still to pay');
            return b.paid;
          };
          return step(['payment-race', 'payment-lost'], check, (seen) => {
            b.paid = bug('payment-lost') ? seen + amount : b.paid + amount;
            b.lastAt = at;
            if (b.status === 'pending' && b.paid >= price(b).deposit) b.status = 'confirmed';
            return b;
          });
        });
      }
      case 'POST bookings/*/check-in': {
        desk();
        const b = booking(), at = moment(body.at), room = b.room;
        if (again(b, 'in_house')) return shown(b);
        const check = () => {
          inStatus(b, 'confirmed');
          forward(b, at);
          need(off('r23') ? dayOf(at) >= b.arrival : at >= Date.parse(b.arrival) + 14 * 3600000, 'too early');
          need(dayOf(at) < b.departure, 'their stay is over');
          if (!off('r24')) paidUp(b);
          const good = room.state.map((s, i) => ({ s, n: i + 1 })).filter(({ s }) => s.status === 'free' || (off('r25') && s.status === 'dirty'));
          const wanted = room.kind === 'private' ? room.beds : b.people;
          need(good.length >= wanted, 'there are not enough clean beds');
          return good.slice(0, wanted);
        };
        const seen = check();
        if (bug('beds-twice') || bug('check-in-race')) await gap();
        const got = bug('beds-twice') ? seen : bug('check-in-race') ? room.state.map((s, i) => ({ s, n: i + 1 })).filter(({ s }) => s.status === 'free').slice(0, seen.length) : check();
        if (bug('beds-twice')) inStatus(b, 'confirmed');
        for (const { s } of got) { s.status = 'taken'; s.booking = b.id; }
        b.beds = got.map((x) => x.n);
        b.status = 'in_house';
        b.lastAt = at;
        return shown(b);
      }
      case 'POST bookings/*/extras': {
        desk();
        const b = booking();
        return once(`extra ${b.id}`, idem, 'r20', bookingView, () => {
          need(Object.hasOwn(EXTRAS, body.kind), 'kind is wrong', 400);
          const cost = (off('r27') ? 0 : EXTRAS[body.kind]) * whole(body.count, 1, 100), at = moment(body.at);
          return step('extras-lost', () => { inStatus(b, 'in_house'); forward(b, at); return b.extras; }, (seen) => { b.extras = (bug('extras-lost') ? seen : b.extras) + cost; b.lastAt = at; return b; });
        });
      }
      case 'POST bookings/*/check-out': {
        desk();
        const b = booking(), at = moment(body.at);
        if (again(b, 'checked_out')) return shown(b);
        return step('check-out-race', () => { if (!(bug('check-out-again') && b.status === 'checked_out')) inStatus(b, 'in_house'); forward(b, at); if (!off('r28')) paidUp(b); }, () => {
          if (off('r29')) b.refunded += Math.floor((price(b).stay * Math.max(0, nightsBetween(dayOf(at), b.departure))) / b.nights.length);
          release(b, bug('left-clean') ? 'free' : 'dirty');
          b.leftOn = dayOf(at);
          close(b, 'checked_out', at);
          return shown(b);
        });
      }
      case 'POST bookings/*/cancel': {
        only('guest', 'reception', 'admin');
        const b = booking(), at = moment(body.at);
        if (again(b, 'cancelled')) return shown(b);
        return step('cancel-race', () => { if (!(bug('cancel-again') && b.status === 'cancelled')) inStatus(b, 'pending', 'confirmed'); forward(b, at); }, () => {
          const early = nightsBetween(dayOf(at), b.arrival) >= 2 && !off('r30');
          b.refunded += early || off('r31') && !off('r30') ? b.paid : Math.max(0, b.paid - price(b).deposit);
          release(b, 'free');
          close(b, 'cancelled', at);
          return shown(b);
        });
      }
      case 'POST bookings/*/no-show': {
        desk();
        const b = booking(), at = moment(body.at);
        if (again(b, 'no_show')) return shown(b);
        return step('no-show-race', () => { if (!(bug('no-show-again') && b.status === 'no_show')) inStatus(b, 'confirmed'); forward(b, at); need(dayOf(at) > b.arrival || (off('r32') && dayOf(at) >= b.arrival), 'they can still come'); }, () => {
          b.guest.noShows += 1;
          b.refunded += off('r32') ? 0 : Math.max(0, b.paid - price(b).deposit);
          release(b, 'free');
          close(b, 'no_show', at);
          return shown(b);
        });
      }
      case 'GET reports/monthly': {
        only('admin');
        const month = url.searchParams.get('month');
        need(/^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? '') || bug('month-any'), 'month is wrong', 400);
        const out = { month, arrivals: 0, person_nights: 0, tax_minor: 0 };
        for (const b of bookings.values()) {
          if (!['in_house', 'checked_out'].includes(b.status) && !bug('report-all')) continue;
          if (b.arrival.startsWith(month)) out.arrivals++;
          b.nights.forEach((d, i) => {
            if (!(off('r33') ? b.arrival : d).startsWith(month)) return;
            out.person_nights += b.people;
            if ((i < TAXED || off('r07')) && !off('r06')) out.tax_minor += TAX * b.people;
          });
        }
        return [200, { ...extra(), ...out }];
      }
      default: return refuse(404, 'no such endpoint');
    }
  });
}
