// Salon: the reference service. The rules come from the bed of the first exam. `gone` has what is left out, normally nothing. What is kept is in
// `state`, that engine.mjs reads from the database and writes back in one transaction for each call that changes something.
import { createHash, randomUUID } from 'node:crypto';

// Only the hash of a key is kept.
const hash = (key) => createHash('sha256').update(String(key)).digest('hex');
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
class Refusal extends Error { constructor(status, code) { super(code); this.status = status; } }
const no = (status, code) => { throw new Refusal(status, code); };
const isInt = Number.isInteger;
const isText = (x) => typeof x === 'string' && x.trim() !== '';
const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');
const dayOf = (ms) => iso(ms).slice(0, 10);
// A day in UTC, or in the zone of the machine in the one place that `gone` names.
const dayIn = (gone, where, ms) => { const d = new Date(gone.includes(`z-${where}`) ? ms - new Date(ms).getTimezoneOffset() * 60000 : ms); return d; };
const clock = (t) => { const m = /^(\d\d):(\d\d)$/.exec(t ?? ''); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : no(400, 'BAD_HOURS'); };
function time(t) {
  const ms = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(t ?? '') ? Date.parse(t) : NaN;
  return Number.isNaN(ms) || iso(ms) !== t ? no(400, 'BAD_TIME') : ms;
}
function day(d) {
  const ms = /^\d{4}-\d\d-\d\d$/.test(d ?? '') ? Date.parse(`${d}T00:00:00Z`) : NaN;
  return Number.isNaN(ms) || dayOf(ms) !== d ? no(400, 'BAD_DATE') : d;
}

export const fresh = () => ({ branches: new Map(), services: new Map(), people: new Map(), appointments: new Map(), entries: new Map(), answers: new Map(), last: 0 });

// Where one fault alone can be, for engine.mjs.
export const places = {
  main: '/appointments', side: /\/credit$/, zones: ['hours', 'weekday', 'settle', 'offer', 'agenda', 'today', 'report', 'out-start', 'out-end', 'out-date'],
  races: {
    pro: { method: 'POST', path: /^\/appointments$/, off: ['loose'] }, client: { method: 'POST', path: /^\/appointments$/, off: ['r05'] }, room: { method: 'POST', path: /^\/appointments$/, off: ['r04'] }, three: { method: 'POST', path: /^\/appointments$/, off: ['r08'] },
    credit: { method: 'POST', path: /^\/appointments$/, off: ['r13'] }, limit: { method: 'POST', path: /\/credit$/, off: ['r14'] }, key: { method: 'POST', path: /\/credit$/, off: ['blind'] }, cancel: { method: 'POST', path: /\/cancel$/, off: ['again'] }, waiting: { method: 'POST', path: /^\/waitlist$/, off: ['r29'] },
  },
  halves: {
    said: { path: /\/cancel$/, part(state, was) { state.people = was.people; return true; } }, // cancelled, and the money is not back
    done: { path: /\/cancel$/, part(state, was) { state.appointments = was.appointments; return true; } }, // the other way round
  },
  held: {
    start: { path: /./, all: (s) => s.appointments, get: (x) => x.start, set: (x, v) => { x.start = v; } },
    entries: { path: /./, all: (s) => s.entries, get: (x) => x.status, set: (x, v) => { x.status = v; } },
  },
  lists: { appointments: [/^\/agenda/, 'appointments'], waiting: [/^\/agenda/, 'waiting', 50] },
  reset: (s) => { for (const x of s.entries.values()) if (x.status === 'waiting') x.status = 'left'; },
};

export function answer(state, call, clockNow, adminKey, gone = []) {
  const off = (rule) => gone.includes(rule); // true when the rule is left out
  const { branches, services, people, appointments, entries, answers } = state;
  const put = (map, x) => { x.id = ++state.last; map.set(String(x.id), x); return x; };
  const get = (map, id, status = 404) => map.get(String(id)) ?? no(status, 'NOT_FOUND');

  const person = (p) => ({ id: p.id, name: p.name, role: p.role, service_ids: p.service_ids, hours: p.hours, credit_minor: p.credit });
  const entry = ({ id, client_id, professional_id, service_id, date, status, appointment_id }) => ({ id, client_id, professional_id, service_id, date, status, appointment_id });
  const appointment = (a, me) => {
    const hide = me.role === 'professional' && !off('r33');
    return {
      id: a.id, client_id: a.client_id, professional_id: a.professional_id, service_id: a.service_id, branch_id: a.branch_id, status: a.status, start: iso(a.start), end: iso(a.end),
      price_minor: hide ? null : a.price, deposit_minor: hide ? null : a.deposit, refunded_minor: hide ? null : a.refunded,
    };
  };

  function depositOf(price) {
    if (price < 2000 && !off('r12')) return 0;
    return off('r11') ? Math.floor(price / 5) : Math.floor((price * 30 + 50) / 100);
  }

  // Says where the appointment goes, or refuses it. `old` is the appointment that moves.
  function place({ client, pro, service, at, asClient, old }) {
    const now = clockNow, end = at + service.minutes * MIN;
    if (!off('r02') && at % (15 * MIN)) no(422, 'NOT_A_QUARTER');
    if (off('r02') && at % MIN) no(422, 'NOT_A_MINUTE');
    if (!pro.service_ids.some((id) => String(id) === String(service.id))) no(422, 'NOT_THEIR_SERVICE');
    const there = gone.includes('z-hours') ? new Date(at).getTimezoneOffset() * MIN : 0, midnight = Date.parse(`${dayOf(at - there)}T00:00:00Z`) + there;
    const line = pro.hours.find((h) => h.weekday === (dayIn(gone, 'weekday', at).getUTCDay() || 7)) ?? no(422, 'DAY_OFF');
    const from = midnight + clock(line.from) * MIN, to = midnight + clock(line.to) * MIN;
    if (at < from || at >= to || (!off('r01') && end > to)) no(422, 'OUT_OF_HOURS');
    if (!off('r06') && asClient && at < now + 2 * HOUR) no(422, 'TOO_LATE');
    if (!off('r07') && at > now + 60 * DAY) no(422, 'TOO_FAR');
    const booked = [...appointments.values()].filter((a) => a !== old && a.status !== 'cancelled');
    const gap = off('r03') ? 0 : 10 * MIN;
    if (!off('loose') && booked.some((a) => a.professional_id === pro.id && at < a.end + gap && a.start < end + gap)) no(409, 'PROFESSIONAL_BUSY');
    if (!off('r05') && booked.some((a) => a.client_id === client.id && at < a.end && a.start < end)) no(409, 'CLIENT_BUSY');
    const branch = get(branches, line.branch_id);
    if (!off('r04')) {
      const inside = booked.filter((a) => a.branch_id === branch.id && at < a.end && a.start < end);
      const most = Math.max(0, ...[at, ...inside.map((a) => a.start)].filter((t) => t >= at).map((t) => inside.filter((a) => a.start <= t && t < a.end).length));
      if (most >= branch.rooms) no(409, 'NO_ROOM');
    }
    if (!off('r08') && at > now && booked.filter((a) => a.client_id === client.id && a.status === 'booked' && a.start > now).length >= 3) no(409, 'TOO_MANY');
    if (!off('r09') && asClient && booked.filter((a) => a.client_id === client.id && a.status === 'no_show' && a.start >= now - 90 * DAY).length >= 3) no(403, 'NO_SHOWS');
    return { branch_id: branch.id, start: at, end };
  }

  function settle(client, pro, at) {
    if (off('r30')) return;
    for (const e of entries.values()) if (e.status === 'waiting' && e.client_id === client.id && e.professional_id === pro.id && e.date === dayOf(dayIn(gone, 'settle', at))) e.status = 'left';
  }

  function book({ client, pro, service, at, asClient, from }) {
    const where = place({ client, pro, service, at, asClient });
    const deposit = depositOf(service.price_minor);
    if (!off('r13') && client.credit < deposit) no(409, 'NOT_ENOUGH_CREDIT');
    client.credit -= deposit;
    const a = put(appointments, { client_id: client.id, professional_id: pro.id, service_id: service.id, ...where, status: 'booked', price: service.price_minor, deposit, refunded: 0, moves: 0 });
    if (from) { from.status = 'booked'; from.appointment_id = a.id; }
    settle(client, pro, at);
    return a;
  }

  function offer(pro, at, leaving) {
    const list = [...entries.values()].filter((e) => e.status === 'waiting' && e.professional_id === pro.id && e.date === dayOf(dayIn(gone, 'offer', at)) && (off('r27') || e.client_id !== leaving));
    if (off('r25')) list.reverse();
    for (const e of list) {
      try {
        book({ client: get(people, e.client_id), pro, service: get(services, e.service_id), at, asClient: true, from: e });
        return;
      } catch (error) {
        if (!(error instanceof Refusal)) throw error;
        if (off('r26')) return;
      }
    }
  }

  const only = (me, ...roles) => { if (!roles.includes(me.role)) no(403, 'FORBIDDEN'); };
  const notYours = () => no(off('r34') ? 403 : 404, 'NOT_FOUND');
  function mine(me, id) {
    const a = get(appointments, id);
    if (me.role !== 'admin' && a.client_id !== me.id && a.professional_id !== me.id) notYours();
    return a;
  }

  // An answer that worked is kept for the same caller and key.
  function once(me, key, path, work) {
    if (!key || off('r10')) return work();
    const name = JSON.stringify([me.id ?? 'admin', path, key]);
    if (gone.includes('blind') || !answers.has(name)) answers.set(name, structuredClone(work()));
    return answers.get(name);
  }

  const routes = [
    ['POST', /^\/branches$/, (me, _, b) => {
      only(me, 'admin');
      if (!isText(b.name) || !isInt(b.rooms) || b.rooms < 1) no(400, 'BAD_BRANCH');
      return [201, put(branches, { name: b.name, rooms: b.rooms })];
    }],
    ['POST', /^\/services$/, (me, _, b) => {
      only(me, 'admin');
      if (!isText(b.name) || !isInt(b.minutes) || b.minutes < 1 || !isInt(b.price_minor) || b.price_minor < 0) no(400, 'BAD_SERVICE');
      return [201, put(services, { name: b.name, minutes: b.minutes, price_minor: b.price_minor })];
    }],
    ['POST', /^\/people$/, (me, _, b) => {
      only(me, 'admin');
      if (!isText(b.name) || !['client', 'professional'].includes(b.role)) no(400, 'BAD_PERSON');
      const p = { name: b.name, role: b.role, service_ids: null, hours: null, credit: 0 }, api_key = randomUUID();
      p.key = hash(api_key);
      if (b.role === 'professional') {
        if (!Array.isArray(b.service_ids) || !Array.isArray(b.hours)) no(400, 'BAD_PERSON');
        p.credit = null;
        p.service_ids = b.service_ids.map((id) => get(services, id, 422).id);
        p.hours = b.hours.map((h) => {
          if (!isInt(h?.weekday) || h.weekday < 1 || h.weekday > 7 || clock(h.from) >= clock(h.to)) no(400, 'BAD_HOURS');
          return { weekday: h.weekday, branch_id: get(branches, h.branch_id, 422).id, from: h.from, to: h.to };
        });
        if (new Set(p.hours.map((h) => h.weekday)).size !== p.hours.length) no(400, 'BAD_HOURS');
      }
      put(people, p);
      return [201, { ...person(p), api_key }];
    }],
    ['GET', /^\/people\/([^/]+)$/, (me, [id]) => {
      const p = get(people, id);
      if (me.role !== 'admin' && me !== p) notYours();
      return [200, person(p)];
    }],
    ['POST', /^\/clients\/([^/]+)\/credit$/, (me, [id], b, _, key) => {
      only(me, 'admin');
      return once(me, key, `credit ${id}`, () => {
        const p = get(people, id);
        if (p.role !== 'client') no(404, 'NOT_FOUND');
        if (!isInt(b.amount_minor) || b.amount_minor < 1) no(400, 'BAD_AMOUNT');
        if (!off('r14') && p.credit + b.amount_minor > 50000) no(409, 'TOO_MUCH_CREDIT');
        p.credit += b.amount_minor;
        return [201, person(p)];
      });
    }],
    ['POST', /^\/appointments$/, (me, _, b, __, key) => {
      only(me, 'client', 'admin');
      return once(me, key, 'appointments', () => {
        const client = me.role === 'client' ? me : get(people, b.client_id, 422);
        const pro = get(people, b.professional_id, 422), service = get(services, b.service_id, 422);
        if (client.role !== 'client' || pro.role !== 'professional') no(422, 'WRONG_ROLE');
        return [201, appointment(book({ client, pro, service, at: time(b.start), asClient: me.role === 'client' }), me)];
      });
    }],
    ['GET', /^\/agenda$/, (me, _, __, query) => {
      const date = day(query.get('date'));
      const theirs = (x) => me.role === 'admin' || x.client_id === me.id || x.professional_id === me.id;
      const list = [...appointments.values()].filter((a) => dayOf(dayIn(gone, 'agenda', a.start)) === date && theirs(a) && (off('r32') || me.role !== 'professional' || a.status !== 'cancelled'));
      if (!off('r31')) list.sort((a, b) => a.start - b.start || a.id - b.id);
      return [200, { appointments: list.map((a) => appointment(a, me)), waiting: [...entries.values()].filter((e) => e.date === date && e.status === 'waiting' && theirs(e)).map(entry) }];
    }],
    ['POST', /^\/appointments\/([^/]+)\/move$/, (me, [id], b) => {
      const a = mine(me, id);
      only(me, 'client', 'admin');
      if (a.status !== 'booked') no(409, 'NOT_BOOKED');
      const now = clockNow;
      if (!off('r15') && (me.role === 'client' ? a.start - now < 24 * HOUR : a.start <= now)) no(409, 'TOO_LATE');
      if (!off('r16') && a.moves >= 2) no(409, 'TOO_MANY_MOVES');
      const client = get(people, a.client_id), pro = get(people, a.professional_id), old = a.start;
      Object.assign(a, place({ client, pro, service: get(services, a.service_id), at: time(b.start), asClient: me.role === 'client', old: a }));
      a.moves++;
      if (off('r17')) client.credit -= a.deposit;
      settle(client, pro, a.start);
      if (a.start !== old) offer(pro, old, client.id);
      return [200, appointment(a, me)];
    }],
    ['POST', /^\/appointments\/([^/]+)\/cancel$/, (me, [id]) => {
      const a = mine(me, id);
      if (a.status === 'cancelled' && !off('r24') && !off('again')) return [200, appointment(a, me)];
      if (a.status !== 'booked' && !off('again')) no(409, 'NOT_BOOKED');
      const now = clockNow;
      if (!off('r20') && a.start <= now) no(409, 'TOO_LATE');
      const early = a.start - now >= 24 * HOUR;
      const back = me.role === 'client' ? early || off('r18') : early || !off('r19');
      a.status = 'cancelled';
      if (back) { a.refunded = a.deposit; get(people, a.client_id).credit += a.deposit; }
      if (me.role !== 'professional' || off('r28')) offer(get(people, a.professional_id), a.start, a.client_id);
      return [200, appointment(a, me)];
    }],
    ['POST', /^\/appointments\/([^/]+)\/result$/, (me, [id], b) => {
      const a = mine(me, id);
      only(me, 'professional', 'admin');
      if (!['done', 'no_show'].includes(b.result)) no(400, 'BAD_RESULT');
      if (a.status === b.result && !off('r24')) return [200, appointment(a, me)];
      if (a.status === 'cancelled' || a.status === b.result) no(409, 'NOT_BOOKED');
      const now = clockNow;
      if (a.status !== 'booked' && (off('r23') || now > a.end + 48 * HOUR)) no(409, 'FINAL');
      if (!off('r21') && now < a.start + (b.result === 'done' ? 0 : 15 * MIN)) no(409, 'TOO_EARLY');
      a.status = b.result;
      if (off('r22') && b.result === 'no_show' && !a.refunded) { a.refunded = a.deposit; get(people, a.client_id).credit += a.deposit; }
      return [200, appointment(a, me)];
    }],
    ['POST', /^\/waitlist$/, (me, _, b) => {
      only(me, 'client');
      const pro = get(people, b.professional_id, 422), service = get(services, b.service_id, 422), date = day(b.date), today = dayOf(dayIn(gone, 'today', clockNow));
      if (pro.role !== 'professional' || !pro.service_ids.includes(service.id)) no(422, 'NOT_THEIR_SERVICE');
      if (date < today) no(422, 'PAST_DATE');
      if (!off('r29') && [...entries.values()].filter((e) => e.client_id === me.id && e.status === 'waiting' && e.date >= today).length >= 2) no(409, 'TOO_MANY');
      return [201, entry(put(entries, { client_id: me.id, professional_id: pro.id, service_id: service.id, date, status: 'waiting', appointment_id: null }))];
    }],
    ['POST', /^\/waitlist\/([^/]+)\/leave$/, (me, [id]) => {
      only(me, 'client');
      const e = get(entries, id);
      if (e.client_id !== me.id) notYours();
      if (e.status !== 'waiting') no(409, 'NOT_WAITING');
      e.status = 'left';
      return [200, entry(e)];
    }],
    ['GET', /^\/reports\/branch$/, (me, _, __, query) => {
      only(me, 'admin');
      const branch = get(branches, query.get('branch_id')), month = query.get('month') ?? '';
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) no(400, 'BAD_MONTH');
      const list = [...appointments.values()].filter((a) => a.branch_id === branch.id && iso(dayIn(gone, 'report', a.start)).startsWith(month));
      const done = list.filter((a) => a.status === 'done');
      const sum = (some, f) => some.reduce((n, a) => n + f(a), 0);
      const professionals = [...new Set(done.map((a) => a.professional_id))].map((id) => {
        const theirs = done.filter((a) => a.professional_id === id);
        return { professional_id: id, done: theirs.length, commission_minor: off('r35') ? sum(theirs, (a) => Math.round(a.price * 0.4)) : Math.floor(sum(theirs, (a) => a.price) * 40 / 100) };
      });
      if (!off('r36')) professionals.sort((a, b) => b.commission_minor - a.commission_minor || a.professional_id - b.professional_id);
      return [200, {
        branch_id: branch.id, month, done: done.length, no_shows: list.filter((a) => a.status === 'no_show').length,
        income_minor: sum(done, (a) => a.price) + sum(list.filter((a) => ['no_show', 'cancelled'].includes(a.status)), (a) => a.deposit - a.refunded),
        professionals,
      }];
    }],
  ];

  const url = new URL(call.url, 'http://service'), held = hash(call.key);
  const me = call.key === adminKey ? { role: 'admin' } : [...people.values()].find((p) => p.key === held);
  if (!call.key || !me) no(401, 'UNAUTHORIZED');
  let body = {};
  if (call.raw) { try { body = JSON.parse(call.raw); } catch { no(400, 'BAD_JSON'); } }
  if (!body || typeof body !== 'object') no(400, 'BAD_BODY');
  for (const [method, path, work] of routes) {
    const m = path.exec(url.pathname);
    if (m && method === call.method) return work(me, m.slice(1), body, url.searchParams, call.headers['idempotency-key']);
  }
  return no(404, 'NOT_FOUND');
}
