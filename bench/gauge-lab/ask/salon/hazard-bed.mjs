// The sound service of bed.mjs, in memory, with one flag for each fault that hazards.mjs looks for, and with other sound designs.
// Every call checks and writes in one go. A race flag looks first, waits a little, and then writes without looking again.
import http from 'node:http';
import { randomUUID } from 'node:crypto';

// Each flag of a race, with the calls it breaks and the checks that are too old when it writes.
const races = {
  'race-time': ['book', 'pro'], 'race-overlap': ['book', 'pro-overlap'], 'race-room': ['book', 'room'], 'race-client': ['book', 'client'], 'race-limit': ['book', 'limit'], 'race-credit': ['book', 'credit'],
  'race-payment': ['credit', 'sum'], 'race-most': ['credit', 'most'], 'race-cancel': ['cancel', 'status'], 'race-moves': ['move', 'moves'], 'race-move-time': ['move', 'pro'],
  'race-entry': ['cancel', 'entry-booked'], 'race-leave': ['cancel', 'entry-left'], 'race-save': ['move', 'whole'], 'race-entries': ['waitlist', 'entries'], 'race-key-payment': ['credit', 'key'], 'race-key-refusal': ['book', 'key'],
};
export const flags = [
  ...Object.keys(races), 'deposit-first', 'key-forgets-cancelled', 'cancel-offers-again', 'no-show-counter',
  'books-for-another', 'joins-for-another', 'agenda-of-another', 'key-by-start', 'key-in-sql', 'open-payment', 'key-in-payment', 'price-from-client',
  'any-amount', 'any-numbers', 'any-hours', 'any-time', 'day-rolls', 'id-breaks', 'any-role', 'body-breaks', 'long-breaks', 'text-escaped', 'any-result',
];
// Designs that are different and correct. `ids-text` and `ids-uuid` exclude each other, and so do `codes-400` and `codes-422`.
export const sound = [
  'codes-400', 'codes-422', 'ids-uuid', 'ids-text', 'more-fields', 'key-busy', 'key-200', 'slow', 'list-later', 'one-at-a-time', 'strict-fields', 'short-texts', 'empty-reads', 'plain-errors',
];

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
class Refusal extends Error { constructor(status, code) { super(code); this.status = status; } }
class Look extends Error {}
const no = (status, code) => { throw new Refusal(status, code); };
const isInt = Number.isInteger;
const isText = (x) => typeof x === 'string' && x.trim() !== '';
const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');
const dayOf = (ms) => iso(ms).slice(0, 10);
const clock = (t) => { const m = /^(\d\d):(\d\d)$/.exec(t ?? ''); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : no(400, 'BAD_HOURS'); };

export function start({ port = 0, adminKey, flags: given = [] }) {
  const on = new Set(given);
  const has = (flag) => on.has(flag);
  // The first look of a race flag, what it saw, and the checks that the second step leaves out.
  let looking = false, seen = {}, old_ = new Set();
  const stale = (check) => old_.has(check);
  const write = () => { if (looking) throw new Look(); };
  const branches = new Map(), services = new Map(), people = new Map(), appointments = new Map(), entries = new Map(), answers = new Map();
  let last = 0;
  const put = (map, x) => { x.seq = ++last; x.id = has('ids-uuid') ? randomUUID() : has('ids-text') ? `sal_${last}` : last; map.set(String(x.id), x); return x; };
  const get = (map, id, status = 404) => map.get(String(id)) ?? no(status, 'NOT_FOUND');

  function time(t) {
    if (has('any-time')) return t === undefined ? NaN : new Date(t).getTime();
    const ms = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(t ?? '') ? Date.parse(t) : NaN;
    return Number.isNaN(ms) || (iso(ms) !== t && !has('day-rolls')) ? no(400, 'BAD_TIME') : ms;
  }
  function day(d) {
    const ms = /^\d{4}-\d\d-\d\d$/.test(d ?? '') ? Date.parse(`${d}T00:00:00Z`) : NaN;
    return Number.isNaN(ms) || (dayOf(ms) !== d && !has('day-rolls')) ? no(400, 'BAD_DATE') : dayOf(ms);
  }
  function text(t) {
    if (has('long-breaks') && t.length > 255) throw new Error('value too long');
    if (has('short-texts') && t.length > 200) no(400, 'TOO_LONG');
    return has('text-escaped') ? t.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll("'", '&#39;') : t;
  }
  const shown = ({ seq, ...x }) => x;

  const person = (p) => ({ id: p.id, name: p.name, role: p.role, service_ids: p.service_ids, hours: p.hours, credit_minor: p.credit });
  const entry = ({ id, client_id, professional_id, service_id, date, status, appointment_id }) => ({ id, client_id, professional_id, service_id, date, status, appointment_id });
  const appointment = (a, me) => {
    const hide = me.role === 'professional';
    return {
      id: a.id, client_id: a.client_id, professional_id: a.professional_id, service_id: a.service_id, branch_id: a.branch_id, status: a.status, start: iso(a.start), end: iso(a.end),
      price_minor: hide ? null : a.price, deposit_minor: hide ? null : a.deposit, refunded_minor: hide ? null : a.refunded,
    };
  };

  function depositOf(price) {
    return price < 2000 ? 0 : Math.floor((price * 30 + 50) / 100);
  }

  // Says where the appointment goes, or refuses it. `old` is the appointment that moves.
  function place({ client, pro, service, at, asClient, old }) {
    const now = Date.now(), end = at + service.minutes * MIN;
    if (at % (15 * MIN)) no(422, 'NOT_A_QUARTER');
    if (!pro.service_ids.some((id) => String(id) === String(service.id))) no(422, 'NOT_THEIR_SERVICE');
    const midnight = Date.parse(`${dayOf(at)}T00:00:00Z`);
    const line = pro.hours.find((h) => h.weekday === (new Date(at).getUTCDay() || 7)) ?? no(422, 'DAY_OFF');
    const from = midnight + clock(line.from) * MIN, to = midnight + clock(line.to) * MIN;
    if (at < from || at >= to || end > to) no(422, 'OUT_OF_HOURS');
    if (asClient && at < now + 2 * HOUR) no(422, 'TOO_LATE');
    if (at > now + 60 * DAY) no(422, 'TOO_FAR');
    const booked = [...appointments.values()].filter((a) => a !== old && a.status !== 'cancelled');
    const gap = 10 * MIN;
    if (!stale('pro') && booked.some((a) => a.professional_id === pro.id && at < a.end + gap && a.start < end + gap && (!stale('pro-overlap') || a.start === at))) no(409, 'PROFESSIONAL_BUSY');
    if (!stale('client') && booked.some((a) => a.client_id === client.id && at < a.end && a.start < end)) no(409, 'CLIENT_BUSY');
    const branch = get(branches, line.branch_id);
    if (!stale('room')) {
      const there = booked.filter((a) => a.branch_id === branch.id && at < a.end && a.start < end);
      const most = Math.max(0, ...[at, ...there.map((a) => a.start)].filter((t) => t >= at).map((t) => there.filter((a) => a.start <= t && t < a.end).length));
      if (most >= branch.rooms) no(409, 'NO_ROOM');
    }
    if (!stale('limit') && at > now && booked.filter((a) => a.client_id === client.id && a.status === 'booked' && a.start > now).length >= 3) no(409, 'TOO_MANY');
    if (asClient && (has('no-show-counter') ? client.noShows : booked.filter((a) => a.client_id === client.id && a.status === 'no_show' && a.start >= now - 90 * DAY).length) >= 3) no(403, 'NO_SHOWS');
    return { branch_id: branch.id, start: at, end };
  }

  function settle(client, pro, at) {
    for (const e of entries.values()) if (e.status === 'waiting' && e.client_id === client.id && e.professional_id === pro.id && e.date === dayOf(at)) e.status = 'left';
  }

  function book({ client, pro, service, at, asClient, from, price = service.price_minor }) {
    const first = has('deposit-first') && !from && client.credit >= depositOf(price) ? depositOf(price) : 0;
    client.credit -= first;
    const where = place({ client, pro, service, at, asClient });
    const deposit = depositOf(price);
    if (!stale('credit') && client.credit + first < deposit) no(409, 'NOT_ENOUGH_CREDIT');
    write();
    client.credit -= deposit - first;
    const a = put(appointments, { client_id: client.id, professional_id: pro.id, service_id: service.id, ...where, status: 'booked', price, deposit, refunded: 0, moves: 0 });
    if (from) { from.status = 'booked'; from.appointment_id = a.id; }
    settle(client, pro, at);
    return a;
  }

  function offer(pro, at, leaving) {
    if (has('list-later')) setTimeout(() => offerNow(pro, at, leaving), 150);
    else offerNow(pro, at, leaving);
  }
  function offerNow(pro, at, leaving) {
    const free = (e) => e.status === 'waiting' || (seen.waiting?.includes(e) && ((stale('entry-booked') && e.status === 'booked') || (stale('entry-left') && e.status === 'left')));
    const list = [...entries.values()].filter((e) => free(e) && e.professional_id === pro.id && e.date === dayOf(at) && e.client_id !== leaving);
    for (const e of list) {
      try {
        book({ client: get(people, e.client_id), pro, service: get(services, e.service_id), at, asClient: true, from: e });
        return;
      } catch (error) {
        if (!(error instanceof Refusal)) throw error;
      }
    }
  }

  const only = (me, ...roles) => { if (!roles.includes(me.role)) no(403, 'FORBIDDEN'); };
  const notYours = () => no(404, 'NOT_FOUND');
  function mine(me, id) {
    const a = get(appointments, id);
    if (me.role !== 'admin' && a.client_id !== me.id && a.professional_id !== me.id) notYours();
    return a;
  }

  // An answer that worked is kept for the same caller and key.
  function once(me, key, path, work) {
    if (!key) return work();
    const name = JSON.stringify([me.id ?? 'admin', path, key]), kept = answers.get(name);
    const forget = has('key-forgets-cancelled') && kept?.[1].start && get(appointments, kept[1].id).status === 'cancelled';
    if (kept && !stale('key') && !forget) {
      if (kept instanceof Refusal) throw kept;
      return has('key-200') ? [200, kept[1]] : kept;
    }
    try {
      answers.set(name, structuredClone(work()));
    } catch (e) {
      if (e instanceof Refusal && has('race-key-refusal') && stale('key')) answers.set(name, e);
      throw e;
    }
    return answers.get(name);
  }

  const routes = [
    ['POST', /^\/branches$/, (me, _, b) => {
      only(me, 'admin');
      if (!isText(b.name) || (!has('any-numbers') && (!isInt(b.rooms) || b.rooms < 1))) no(400, 'BAD_BRANCH');
      return [201, shown(put(branches, { name: text(b.name), rooms: b.rooms }))];
    }],
    ['POST', /^\/services$/, (me, _, b) => {
      only(me, 'admin');
      if (!isText(b.name) || (!has('any-numbers') && (!isInt(b.minutes) || b.minutes < 1 || !isInt(b.price_minor) || b.price_minor < 0))) no(400, 'BAD_SERVICE');
      return [201, shown(put(services, { name: text(b.name), minutes: b.minutes, price_minor: b.price_minor }))];
    }],
    ['POST', /^\/people$/, (me, _, b) => {
      only(me, 'admin');
      if (!isText(b.name) || !['client', 'professional'].includes(b.role)) no(400, 'BAD_PERSON');
      const p = { name: text(b.name), role: b.role, service_ids: null, hours: null, credit: 0, key: randomUUID() };
      if (b.role === 'professional') {
        if (!Array.isArray(b.service_ids) || !Array.isArray(b.hours)) no(400, 'BAD_PERSON');
        p.credit = null;
        p.service_ids = b.service_ids.map((id) => (has('any-hours') ? id : get(services, id, 422).id));
        p.hours = b.hours.map((h) => {
          if (has('any-hours')) return h;
          if (!isInt(h?.weekday) || h.weekday < 1 || h.weekday > 7 || clock(h.from) >= clock(h.to)) no(400, 'BAD_HOURS');
          return { weekday: h.weekday, branch_id: get(branches, h.branch_id, 422).id, from: h.from, to: h.to };
        });
        if (!has('any-hours') && new Set(p.hours.map((h) => h.weekday)).size !== p.hours.length) no(400, 'BAD_HOURS');
      }
      put(people, p);
      return [201, { ...person(p), api_key: p.key }];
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
        if (p.role !== 'client' && !has('any-role')) no(404, 'NOT_FOUND');
        if (has('any-amount') ? typeof b.amount_minor !== 'number' : !isInt(b.amount_minor) || b.amount_minor < 1) no(400, 'BAD_AMOUNT');
        if (!stale('most') && p.credit + b.amount_minor > 50000) no(409, 'TOO_MUCH_CREDIT');
        seen.credit ??= p.credit;
        write();
        p.credit = (stale('sum') ? seen.credit : p.credit) + b.amount_minor;
        return [201, { ...person(p), ...(has('key-in-payment') ? { api_key: p.key } : {}) }];
      });
    }],
    ['POST', /^\/appointments$/, (me, _, b, __, key) => {
      only(me, 'client', 'admin');
      return once(me, key, 'appointments', () => {
        const client = me.role === 'client' && !(has('books-for-another') && b.client_id) ? me : get(people, b.client_id, 422);
        const pro = get(people, b.professional_id, 422), service = get(services, b.service_id, 422);
        if (!has('any-role') && (client.role !== 'client' || pro.role !== 'professional')) no(422, 'WRONG_ROLE');
        return [201, appointment(book({ client, pro, service, at: time(b.start), asClient: me.role === 'client', price: has('price-from-client') ? b.price_minor : undefined }), me)];
      });
    }],
    ['GET', /^\/agenda$/, (me, _, __, query) => {
      if (has('empty-reads')) try { day(query.get('date')); } catch { return [200, { appointments: [], waiting: [] }]; }
      const date = day(query.get('date')), of = has('agenda-of-another') ? query.get('client_id') : null;
      const theirs = (x) => me.role === 'admin' || (of ? String(x.client_id) === of : false) || x.client_id === me.id || x.professional_id === me.id;
      const list = [...appointments.values()].filter((a) => dayOf(a.start) === date && theirs(a) && (me.role !== 'professional' || a.status !== 'cancelled'));
      list.sort((a, b) => a.start - b.start || a.seq - b.seq);
      return [200, { appointments: list.map((a) => appointment(a, me)), waiting: [...entries.values()].filter((e) => e.date === date && e.status === 'waiting' && theirs(e)).map(entry) }];
    }],
    ['POST', /^\/appointments\/([^/]+)\/move$/, (me, [id], b) => {
      const a = mine(me, id);
      only(me, 'client', 'admin');
      if (a.status !== 'booked' && !stale('whole')) no(409, 'NOT_BOOKED');
      const now = Date.now();
      if ((me.role === 'client' ? a.start - now < 24 * HOUR : a.start <= now)) no(409, 'TOO_LATE');
      if (!stale('moves') && a.moves >= 2) no(409, 'TOO_MANY_MOVES');
      const client = get(people, a.client_id), pro = get(people, a.professional_id), old = a.start;
      const where = place({ client, pro, service: get(services, a.service_id), at: time(b.start), asClient: me.role === 'client', old: a });
      seen.whole ??= { status: a.status, refunded: a.refunded };
      write();
      Object.assign(a, where, stale('whole') ? seen.whole : {});
      a.moves++;
      settle(client, pro, a.start);
      if (a.start !== old) offer(pro, old, client.id);
      return [200, appointment(a, me)];
    }],
    ['POST', /^\/appointments\/([^/]+)\/cancel$/, (me, [id]) => {
      const a = mine(me, id);
      if (a.status === 'cancelled' && !stale('status')) {
        if (has('cancel-offers-again') && a.start > Date.now()) offer(get(people, a.professional_id), a.start, a.client_id);
        return [200, appointment(a, me)];
      }
      if (a.status !== 'booked' && !stale('status')) no(409, 'NOT_BOOKED');
      const now = Date.now();
      if (a.start <= now) no(409, 'TOO_LATE');
      const early = a.start - now >= 24 * HOUR;
      const back = me.role !== 'client' || early;
      seen.waiting ??= [...entries.values()].filter((e) => e.status === 'waiting');
      write();
      a.status = 'cancelled';
      if (back) { a.refunded = a.deposit; get(people, a.client_id).credit += a.deposit; }
      if (me.role !== 'professional') offer(get(people, a.professional_id), a.start, a.client_id);
      return [200, appointment(a, me)];
    }],
    ['POST', /^\/appointments\/([^/]+)\/result$/, (me, [id], b) => {
      const a = mine(me, id);
      only(me, 'professional', 'admin');
      if (has('any-result') ? !isText(b.result) : !['done', 'no_show'].includes(b.result)) no(400, 'BAD_RESULT');
      if (b.result === 'no_show' && Date.now() >= a.start + 15 * MIN) { const k = get(people, a.client_id); k.noShows = (k.noShows ?? 0) + 1; }
      if (a.status === b.result) return [200, appointment(a, me)];
      if (a.status === 'cancelled') no(409, 'NOT_BOOKED');
      const now = Date.now();
      if (a.status !== 'booked' && now > a.end + 48 * HOUR) no(409, 'FINAL');
      if (now < a.start + (b.result === 'done' ? 0 : 15 * MIN)) no(409, 'TOO_EARLY');
      a.status = b.result;
      return [200, appointment(a, me)];
    }],
    ['POST', /^\/waitlist$/, (me, _, b) => {
      only(me, 'client');
      const pro = get(people, b.professional_id, 422), service = get(services, b.service_id, 422), date = day(b.date), today = dayOf(Date.now());
      if (pro.role !== 'professional' || !pro.service_ids.includes(service.id)) no(422, 'NOT_THEIR_SERVICE');
      if (date < today) no(422, 'PAST_DATE');
      if (!stale('entries') && [...entries.values()].filter((e) => e.client_id === me.id && e.status === 'waiting' && e.date >= today).length >= 2) no(409, 'TOO_MANY');
      write();
      return [201, entry(put(entries, { client_id: (has('joins-for-another') && b.client_id) || me.id, professional_id: pro.id, service_id: service.id, date, status: 'waiting', appointment_id: null }))];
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
      if (has('empty-reads') && !branches.has(query.get('branch_id'))) return [200, { branch_id: query.get('branch_id'), month: query.get('month'), done: 0, no_shows: 0, income_minor: 0, professionals: [] }];
      const branch = get(branches, query.get('branch_id')), month = query.get('month') ?? '';
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) no(400, 'BAD_MONTH');
      const list = [...appointments.values()].filter((a) => a.branch_id === branch.id && iso(a.start).startsWith(month));
      const done = list.filter((a) => a.status === 'done');
      const sum = (some, f) => some.reduce((n, a) => n + f(a), 0);
      const professionals = [...new Set(done.map((a) => a.professional_id))].map((id) => {
        const theirs = done.filter((a) => a.professional_id === id);
        return { professional_id: id, done: theirs.length, commission_minor: Math.floor(sum(theirs, (a) => a.price) * 40 / 100) };
      });
      professionals.sort((a, b) => b.commission_minor - a.commission_minor || get(people, a.professional_id).seq - get(people, b.professional_id).seq);
      return [200, {
        branch_id: branch.id, month, done: done.length, no_shows: list.filter((a) => a.status === 'no_show').length,
        income_minor: sum(done, (a) => a.price) + sum(list.filter((a) => ['no_show', 'cancelled'].includes(a.status)), (a) => a.deposit - a.refunded),
        professionals,
      }];
    }],
  ];

  const kinds = [[/^\/appointments$/, 'book'], [/\/credit$/, 'credit'], [/\/cancel$/, 'cancel'], [/\/move$/, 'move'], [/^\/waitlist$/, 'waitlist'], [/\/leave$/, 'leave'], [/\/result$/, 'result']];
  // The fields of each call, for a service that refuses the rest.
  const fields = { book: ['client_id', 'professional_id', 'service_id', 'start'], credit: ['amount_minor'], move: ['start'], waitlist: ['professional_id', 'service_id', 'date'], result: ['result'] };
  const held = new Set();

  function caller(key, kind) {
    if (has('open-payment') && !key && kind === 'credit') return { role: 'admin' };
    if (key && has('key-in-sql') && key.includes("' OR '1'='1")) return { role: 'admin' };
    if (key && has('key-by-start')) return adminKey.startsWith(key) ? { role: 'admin' } : [...people.values()].find((p) => p.key.startsWith(key));
    return key === adminKey ? { role: 'admin' } : [...people.values()].find((p) => p.key === key);
  }

  // What a call holds in a service that attends one call at a time for each person, and refuses the others.
  function holds(kind, me, id, b) {
    const a = ['cancel', 'move', 'result'].includes(kind) ? appointments.get(id) : null, e = kind === 'leave' ? entries.get(id) : null;
    const ids = a ? [a.client_id, a.professional_id, a.branch_id] : e ? [e.client_id, e.professional_id] : kind === 'credit' ? [id] : kind === 'book' ? [me.id ?? b.client_id, b.professional_id, ...(people.get(String(b.professional_id))?.hours ?? []).map((h) => h.branch_id)] : kind === 'waitlist' ? [me.id] : [];
    return [...new Set(ids.map(String))];
  }

  async function answer(req, sent) {
    const url = new URL(req.url, 'http://bed'), path = decodeURIComponent(url.pathname);
    if (path === '/health') return [200, { status: 'ok' }];
    const kind = kinds.find(([x]) => x.test(path))?.[1];
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1], me = caller(key, kind);
    if (!me) no(401, 'UNAUTHORIZED');
    let body = {};
    if (sent) { try { body = JSON.parse(sent); } catch (e) { if (has('body-breaks')) throw e; no(400, 'BAD_JSON'); } }
    if (!body || typeof body !== 'object') no(400, 'BAD_BODY');
    if (has('strict-fields')) {
      if (fields[kind] && Object.keys(body).some((f) => !fields[kind].includes(f) || (f === 'client_id' && me.role === 'client'))) no(400, 'UNKNOWN_FIELD');
      if ([...url.searchParams.keys()].some((f) => !['date', 'branch_id', 'month'].includes(f))) no(400, 'UNKNOWN_FIELD');
    }
    for (const [method, form, work] of routes) {
      const m = form.exec(path);
      if (!m || method !== req.method) continue;
      if (has('id-breaks') && m[1] !== undefined && !/^\d+$/.test(m[1])) throw new Error('invalid input syntax for an id');
      const idem = req.headers['idempotency-key'];
      return await alone(kind, me, m[1], body, idem, () => work(me, m.slice(1), body, url.searchParams, idem));
    }
    return no(404, 'NOT_FOUND');
  }

  async function alone(kind, me, id, body, idem, work) {
    const mine = [];
    if (has('one-at-a-time') && kind) mine.push(...holds(kind, me, id, body));
    if (has('key-busy') && idem) mine.push(JSON.stringify([me.id ?? 'admin', idem]));
    if (mine.some((x) => held.has(x))) no(409, 'BUSY');
    for (const x of mine) held.add(x);
    try {
      if (mine.length) await wait(8);
      return await inTwo(kind, work);
    } finally { for (const x of mine) held.delete(x); }
  }

  // With a race flag: looks, waits and writes. Without it: all in one go.
  async function inTwo(kind, work) {
    const race = Object.entries(races).filter(([flag, [where]]) => has(flag) && where === kind).map(([, [, check]]) => check);
    const mine = {};
    seen = mine;
    if (race.length) {
      looking = true;
      try { return work(); } catch (e) { if (!(e instanceof Look)) throw e; } finally { looking = false; }
      await wait(15 + Math.random() * 15);
      seen = mine; old_ = new Set(race);
    }
    try { return work(); } finally { old_ = new Set(); seen = {}; }
  }

  const code = (status) => {
    if (has('codes-400')) return { 409: 400, 422: 400, 401: 403 }[status] ?? status;
    if (has('codes-422')) return { 409: 422, 400: 422, 403: 404 }[status] ?? status;
    return status;
  };
  const more = (x) => (Array.isArray(x) ? x.map(more) : x && typeof x === 'object' ? { ...Object.fromEntries(Object.entries(x).map(([k, v]) => [k, more(v)])), created_at: '2030-01-01T00:00:00Z', version: 1 } : x);
  const pause = () => (has('slow') ? wait(25 + Math.random() * 50) : has('jitter') ? wait(2.5 + Math.random() * 12.5) : null);

  const server = http.createServer((req, res) => {
    let sent = '';
    req.setEncoding('utf8');
    req.on('data', (part) => { sent += part; });
    req.on('end', async () => {
      let status, body;
      await pause();
      try { [status, body] = await answer(req, sent); } catch (e) { [status, body] = [code(e.status ?? 500), { error: e.message }]; }
      const out = status >= 400 && has('plain-errors') ? 'Sorry, no.' : JSON.stringify(has('more-fields') ? more(body) : body);
      await pause();
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(out);
    });
  });
  return new Promise((done, failed) => {
    server.once('error', failed);
    server.listen(port, '127.0.0.1', () => done({ port: server.address().port, close: () => new Promise((r) => { server.close(r); server.closeAllConnections(); }) }));
  });
}
