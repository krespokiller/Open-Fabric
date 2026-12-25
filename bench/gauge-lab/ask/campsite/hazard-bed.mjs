// The sound reference of bed.mjs, in memory, for the tests of hazards.mjs. Each of `flags` puts in one fault that a tired
// developer or a coding agent leaves there. Each of `sound` is a design that is different and correct.
import http from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';

export const flags = [
  // Looks first and writes a moment later, without looking again.
  'race-pitch', 'race-overlap', 'race-limit', 'race-dogs', 'race-pay', 'race-pay-lost', 'race-refund', 'race-arrive-cancel',
  'race-leave', 'race-change-nights', 'race-change-money', 'race-change-status',
  // The same call again.
  'again-booking', 'again-payment', 'again-refund', 'again-cancelled',
  // Forgets whose the thing is.
  'key-of-all', 'key-any-stay', 'book-for-other', 'list-by-query', 'change-takes-all', 'new-takes-all', 'key-part', 'key-open',
  'guest-leaves', 'guest-refunds', 'shows-keys', 'shows-names',
  // Stores or uses what comes in without looking.
  'in-negative', 'in-decimals', 'in-extras', 'in-days', 'in-change', 'in-half-change', 'in-money', 'in-pitch', 'in-role', 'in-json', 'in-id', 'in-long',
];

export const sound = [
  'codes-400', // Every refusal of what comes in, or of a conflict, is a 400.
  'codes-hidden', // 403 instead of 401, and 404 for a role that is not allowed.
  'ids-uuid', 'ids-text',
  'extra-fields', // More fields in every answer.
  'busy', // Of the calls about the same thing at the same moment, one goes on and the others are refused.
  'only-once', // A second call with the same Idempotency-Key is refused.
  'replay-200', // A second call gets the first answer, with a 200.
  'keys-of-all', // An Idempotency-Key is for one call of the whole service: another caller is refused.
  'slow', // 50 to 150 ms for each answer.
  'strict', // Refuses fields that it does not know.
  'short-texts', // Refuses names of more than 100 characters and keys of more than 200.
  'tidy', // Leaves out unknown and repeated extras, takes numbers written as text, and keeps what a change does not say.
  'line', // One call at a time, each with a small wait inside.
];

const DAY = 86400000;
const KINDS = ['tent', 'caravan', 'cabin'];
const EXTRAS = { electricity: 500, second_tent: 700, dog: 300 };
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const today = () => new Date().toISOString().slice(0, 10);
const plus = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
const between = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const isDay = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(Date.parse(d)).toISOString().slice(0, 10) === d;
// Takes the 31st of a month of 30 days as the first day of the next one.
const rolled = (d) => {
  const [, y, m, x] = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d) ?? [];
  return y ? new Date(Date.UTC(+y, m - 1, +x)).toISOString().slice(0, 10) : d;
};
const nightsOf = (a, b) => Array.from({ length: Math.max(0, between(a, b)) }, (_, i) => plus(a, i));
const summer = (day) => ['07', '08'].includes(day.slice(5, 7));
const isInt = (n, min) => Number.isSafeInteger(n) && n >= min;
const halfUp = (num, den) => Math.floor((2 * num + den) / (2 * den));
const by = (...fs) => (a, b) => { for (const f of fs) { const x = f(a), y = f(b); if (x < y) return -1; if (x > y) return 1; } return 0; };

class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };
const need = (cond, message, status = 422) => { if (!cond) refuse(status, message); };

// `wait` is [min, max]: the milliseconds, at random, that every answer takes. `gapMs` is how long a fault waits between looking
// and writing.
export async function start({ port = 0, adminKey, flags: on = [], wait, gapMs = 40 }) {
  const flag = new Set(on), has = (id) => flag.has(id);
  for (const id of flag) if (!flags.includes(id) && !sound.includes(id)) throw new Error(`unknown flag ${id}`);
  if (has('slow')) wait = [50, 150];
  const gap = () => sleep(gapMs);
  const people = [], pitches = [], stays = [], answers = new Map(), working = new Set();
  let last = 0, turn = Promise.resolve();

  const newId = () => (++last, has('ids-uuid') ? randomUUID() : has('ids-text') ? `cs_${last.toString(36)}` : last);
  const more = has('extra-fields') ? () => ({ created_at: new Date().toISOString(), links: { self: '/' }, version: 1 }) : () => ({});
  const showPitch = ({ id, name, kind, max_people, night_minor }) => ({ id, name, kind, max_people, night_minor, ...more() });
  const show = (s) => ({ id: s.id, guest_id: s.guest_id, pitch_id: s.pitch_id, status: s.status, from: s.from, to: s.to, nights: between(s.from, s.to), adults: s.adults, children: s.children, extras: s.extras, ...more() });
  const pitchOf = (s) => pitches.find((p) => p.id === s.pitch_id);
  const guestOf = (s) => people.find((p) => p.id === s.guest_id);
  const showDesk = (s) => (has('shows-keys') ? { ...show(s), guest: guestOf(s) } : show(s));

  const endOf = (s) => (s.status === 'left' && s.left_on < s.to ? s.left_on : s.to);
  const holders = (pitchId, from, to, self) => stays.filter((s) => s !== self && s.pitch_id === pitchId && s.status !== 'cancelled' && s.from < to && from < endOf(s));

  function bill(s) {
    const pitch = pitchOf(s), night = s.night_minor ?? pitch.night_minor;
    let pitchMinor = 0, peopleMinor = 0, extrasMinor = 0;
    if (s.status === 'cancelled') {
      if (between(s.cancelled_on, s.from) < 7) pitchMinor = night;
    } else {
      const nights = nightsOf(s.from, s.to), off = nights.length >= 7 ? 90 : 100;
      let sum = 0;
      for (const n of nights) {
        sum += night * (summer(n) ? 130 : 100) * off;
        peopleMinor += 600 * s.adults + 300 * s.children;
        for (const e of s.extras) extrasMinor += e === 'electricity' && pitch.kind === 'cabin' ? 0 : EXTRAS[e];
      }
      pitchMinor = halfUp(sum, 10000);
    }
    const total = pitchMinor + peopleMinor + extrasMinor;
    return { stay_id: s.id, pitch_minor: pitchMinor, people_minor: peopleMinor, extras_minor: extrasMinor, total_minor: total, paid_minor: s.paid, due_minor: total - s.paid, ...more() };
  }

  // What a body says about a stay. `old` is the stay that it changes.
  function read(body, old) {
    const keep = has('tidy') && old ? old : { children: 0, extras: [] };
    let { from = keep.from, to = keep.to, adults = keep.adults, children = keep.children, extras = keep.extras } = body;
    if (has('in-days')) [from, to] = [rolled(from), rolled(to)];
    if (has('tidy')) {
      const number = (n) => (typeof n === 'string' && /^\d+$/.test(n) ? Number(n) : n);
      [adults, children] = [number(adults), number(children)];
      if (Array.isArray(extras)) extras = [...new Set(extras)].filter((e) => Object.hasOwn(EXTRAS, e));
    }
    return { from, to, adults, children, extras };
  }

  // The rules that a new stay and a changed one share. `skip` has what was looked at before, by a service with a fault.
  function check(x, pitch, who, self, skip = []) {
    need(isDay(x.from) && isDay(x.to), 'from and to are days');
    const nights = between(x.from, x.to), now = today();
    need(nights >= 1, 'at least one night');
    if (!self || x.from !== self.from) {
      if (who.role === 'guest') need(x.from >= now, 'from is in the past');
      else need(x.from >= plus(now, -3) && x.to > now, 'too far in the past');
      need(x.from <= plus(now, 365), 'too far ahead');
    }
    need(nights <= 28, 'too long');
    need(nights >= 3 || !nightsOf(x.from, x.to).some(summer), 'too short for the summer');
    if (!(self && has('in-change'))) {
      const count = has('in-negative') ? Number.isInteger : has('in-decimals') ? (n) => typeof n === 'number' && n >= 0 : (n) => isInt(n, 0);
      need(count(x.adults) && count(x.children), 'adults and children are whole numbers');
    }
    need(!(x.adults < 1), 'at least one adult');
    need(!(x.adults + x.children > pitch.max_people), 'too many people');
    need(Array.isArray(x.extras), 'extras is a list');
    if (!has('in-extras')) need(x.extras.every((e) => typeof e === 'string' && Object.hasOwn(EXTRAS, e)) && new Set(x.extras).size === x.extras.length, 'unknown or repeated extra');
    need(!x.extras.includes('second_tent') || pitch.kind === 'tent', 'no second tent here');
    if (!skip.includes('pitch')) {
      const [other] = holders(pitch.id, x.from, x.to, self).filter((s) => !skip.includes('overlap') || s.from === x.from);
      need(!other, has('shows-names') ? `the pitch is taken by ${other && guestOf(other).name}` : 'the pitch is taken', 409);
    }
    if (x.extras.includes('dog') && !skip.includes('dogs')) {
      const dogs = stays.filter((s) => s !== self && ['booked', 'arrived'].includes(s.status) && s.extras.includes('dog'));
      need(nightsOf(x.from, x.to).every((n) => dogs.filter((s) => s.from <= n && n < s.to).length < 4), 'too many dogs', 409);
    }
  }

  // Does `write` once for each key of each caller. A call that was refused leaves the key free.
  async function once(req, who, body, write, { lookLate, ignore, scope = req.url, gone = () => false, keepRefusal } = {}) {
    const key = req.headers['idempotency-key'];
    if (!key || ignore) return write();
    if (has('short-texts')) need(key.length <= 200, 'the Idempotency-Key is too long');
    const at = has('key-of-all') || has('keys-of-all') ? key : `${who.id} ${key}`;
    const content = JSON.stringify([has('keys-of-all') ? who.id : 0, scope, body]);
    const old = answers.get(at);
    if (old && !gone(old)) {
      need(old.content === content, 'this Idempotency-Key was used for something else', 409);
      need(!has('only-once'), 'this call was already made', 409);
      const [status, out] = await old.answer;
      return [has('replay-200') ? 200 : status, out];
    }
    if (lookLate) await gap();
    const entry = { content, answer: (async () => structuredClone(await write()))() };
    if (!lookLate) answers.set(at, entry);
    try {
      entry.done = await entry.answer;
      if (lookLate) answers.set(at, entry);
    } catch (e) {
      if (keepRefusal && e instanceof Refusal) answers.set(at, { content, answer: Promise.resolve([e.status, { error: e.message }]) });
      else if (answers.get(at) === entry) answers.delete(at);
      throw e;
    }
    return entry.done;
  }

  // Only one call at a time may work on these things, and the others are refused.
  async function alone(things, work) {
    if (!has('busy')) return work();
    need(!things.some((x) => working.has(x)), 'somebody else is changing this: try again', 409);
    for (const x of things) working.add(x);
    try { await sleep(15); return await work(); } finally { for (const x of things) working.delete(x); }
  }
  const only = (body, ...fields) => { if (has('strict')) for (const f of Object.keys(body)) need(fields.includes(f), `unknown field ${f}`); };
  const isName = (name) => typeof name === 'string' && name.trim() && !(has('short-texts') && name.length > 100);
  const stored = (name) => (has('in-long') ? name.slice(0, 255) : name);
  // A database that gets a text where the column is a number.
  const column = (id) => { if (has('in-id') && !(/^\d+$/.test(String(id)) && Number(id) < 2 ** 31)) throw new Error('invalid input syntax for type integer'); };

  async function handle(req, url, body) {
    const path = url.pathname.split('/').filter(Boolean).map(decodeURIComponent), route = `${req.method} ${path[0]}`;
    if (route === 'GET health') return [200, { ok: true }];
    const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    let who = token && (token === adminKey ? { id: 'admin', role: 'admin' } : people.find((p) => (has('key-part') ? p.api_key.startsWith(token) : p.api_key === token)));
    if (!who && has('key-open') && path[2] === 'payments') who = { id: 'nobody', role: 'admin' };
    need(who, 'who are you?', 401);
    const guest = who.role === 'guest';
    const staff = () => need(!guest, 'only for reception', 403);
    if (!has('in-json')) need(body && typeof body === 'object' && !Array.isArray(body), 'not an object', 400);

    if (route === 'POST people' && path.length === 1) {
      staff();
      only(body, 'name', 'role');
      need(isName(body.name) && (has('in-role') ? body.role : ['guest', 'reception'].includes(body.role)), 'name and role');
      need(body.role === 'guest' || who.role === 'admin', 'only the back office creates reception', 403);
      const p = { id: newId(), name: stored(body.name), role: body.role, api_key: randomBytes(18).toString('hex') };
      people.push(p);
      return [201, { ...p, ...more() }];
    }
    if (route === 'POST pitches' && path.length === 1) {
      need(who.role === 'admin', 'only for the back office', 403);
      only(body, 'name', 'kind', 'max_people', 'night_minor');
      const { name, kind, max_people, night_minor } = body;
      need(isName(name) && KINDS.includes(kind), 'name and kind');
      need(has('in-pitch') ? max_people && night_minor : isInt(max_people, 1) && isInt(night_minor, 0), 'max_people and night_minor');
      const p = { id: newId(), name: stored(name), kind, max_people, night_minor };
      pitches.push(p);
      return [201, showPitch(p)];
    }
    if (route === 'GET pitches' && path[1] === 'free') {
      let from = url.searchParams.get('from'), to = url.searchParams.get('to');
      const number = Number(url.searchParams.get('people') ?? 1);
      if (has('in-days')) [from, to] = [rolled(from), rolled(to)];
      need(isDay(from) && isDay(to) && from < to && isInt(number, 1), 'from, to and people');
      const free = pitches.filter((p) => p.max_people >= number && !holders(p.id, from, to).length).sort(by((p) => p.night_minor, (p) => p.name));
      return [200, { pitches: free.map(showPitch), ...more() }];
    }
    if (route === 'GET days' && path.length === 2) {
      staff();
      const day = has('in-days') ? rolled(path[1]) : path[1];
      need(isDay(day), 'day');
      const found = (field, status) => stays.filter((s) => s[field] === day && s.status === status).sort(by((s) => pitchOf(s).name)).map(showDesk);
      const sleeping = stays.filter((s) => ['booked', 'arrived'].includes(s.status) && s.from <= day && day < s.to).reduce((n, s) => n + s.adults + s.children, 0);
      return [200, { day, arrivals: found('from', 'booked'), departures: found('to', 'arrived'), sleeping, ...more() }];
    }
    if (route === 'GET stays' && path.length === 1) {
      need(guest, 'only for guests', 403);
      const id = (has('list-by-query') && url.searchParams.get('guest_id')) || who.id;
      return [200, { stays: stays.filter((s) => String(s.guest_id) === String(id) && s.status !== 'cancelled').sort(by((s) => -Date.parse(s.from))).map(show), ...more() }];
    }
    if (route === 'POST stays' && path.length === 1) {
      only(body, 'pitch_id', 'from', 'to', 'adults', 'children', 'extras', ...(guest ? [] : ['guest_id']));
      const again = { gone: (old) => has('again-cancelled') && stays.some((s) => s.id === old.done?.[1].id && s.status === 'cancelled'), lookLate: has('again-booking'), keepRefusal: has('again-booking') };
      return once(req, who, body, () => alone([`pitch ${body.pitch_id}`, `guest ${guest ? who.id : body.guest_id}`], async () => {
        column(body.pitch_id);
        if (!guest) column(body.guest_id);
        const named = !guest || (has('book-for-other') && body.guest_id != null);
        const owner = named ? people.find((p) => String(p.id) === String(body.guest_id) && p.role === 'guest') : who;
        need(owner, 'unknown guest');
        const pitch = pitches.find((p) => String(p.id) === String(body.pitch_id));
        need(pitch, 'unknown pitch');
        const x = read(body), late = ['pitch', 'overlap', 'dogs', 'limit'].filter((r) => has(`race-${r}`));
        const look = (skip) => {
          check(x, pitch, who, undefined, skip);
          if (!skip.includes('limit')) need(stays.filter((s) => s.guest_id === owner.id && s.status === 'booked').length < 3, 'too many booked stays', 409);
        };
        if (late.length) { look([]); await gap(); }
        look(late);
        const s = { id: newId(), guest_id: owner.id, pitch_id: pitch.id, status: 'booked', ...x, extras: [...x.extras], paid: 0 };
        if (has('new-takes-all')) Object.assign(s, { status: body.status ?? s.status, paid: body.paid_minor ?? s.paid });
        stays.push(s);
        return [201, show(s)];
      }), again);
    }
    if (path[0] !== 'stays' || path.length < 2 || path.length > 3) refuse(404, 'not found');

    column(path[1]);
    const s = stays.find((x) => String(x.id) === path[1]);
    need(s, 'not found', 404);
    const call = `${req.method} ${path[2] ?? ''}`.trim(), now = today();
    if (guest && s.guest_id !== who.id) refuse(404, 'not found');
    if (call === 'GET') return [200, guest ? show(s) : showDesk(s)];
    if (call === 'GET bill') return [200, bill(s)];
    if (call === 'PUT') {
      only(body, 'from', 'to', 'adults', 'children', 'extras');
      return alone([`stay ${s.id}`, `pitch ${s.pitch_id}`], async () => {
        const x = read(body, s), { paid, status } = s;
        const look = (skip) => {
          if (!skip.includes('status')) need(['booked', 'arrived'].includes(s.status), 'this stay is over', 409);
          if (guest) need(between(now, s.from) >= 3, 'too late: ask reception', 409);
          if (has('in-half-change') && isInt(x.adults, 1)) s.adults = x.adults;
          check(x, pitchOf(s), who, s, skip);
          if (s.status === 'arrived') need(x.from === s.from && x.to >= s.to && x.adults >= s.adults && x.children >= s.children && s.extras.every((e) => x.extras.includes(e)), 'only more, once arrived', 409);
        };
        const late = [has('race-change-nights') && 'pitch', has('race-change-status') && 'status'].filter(Boolean);
        if (late.length || has('race-change-money')) { look([]); await gap(); }
        look(late);
        Object.assign(s, x, { extras: [...x.extras] });
        // Saves the whole row as it was when it was read.
        if (has('race-change-money')) s.paid = paid;
        if (has('race-change-status')) s.status = status;
        if (has('change-takes-all')) for (const f of ['guest_id', 'pitch_id', 'status', 'night_minor']) if (body[f] !== undefined) s[f] = body[f];
        return [200, show(s)];
      });
    }
    if (call === 'POST cancel') {
      return alone([`stay ${s.id}`], async () => {
        if (s.status === 'cancelled') return [200, show(s)];
        need(s.status === 'booked', 'not booked', 409);
        if (has('race-arrive-cancel')) await gap();
        Object.assign(s, { status: 'cancelled', cancelled_on: now });
        return [200, show(s)];
      });
    }
    if (call === 'POST arrive') {
      staff();
      return alone([`stay ${s.id}`], async () => {
        if (s.status === 'arrived') return [200, show(s)];
        need(s.status === 'booked', 'not booked', 409);
        need(s.from <= now && now < s.to, 'not on this day', 409);
        need(s.paid * 10 >= bill(s).total_minor * 3, 'pay 30% first', 409);
        need(!stays.some((x) => x !== s && x.pitch_id === s.pitch_id && x.status === 'arrived'), 'the last guest is still there', 409);
        if (has('race-arrive-cancel')) await gap();
        Object.assign(s, { status: 'arrived', arrived_on: now });
        return [200, show(s)];
      });
    }
    if (call === 'POST leave') {
      if (!has('guest-leaves')) staff();
      return alone([`stay ${s.id}`], async () => {
        if (s.status === 'left') return [200, show(s)];
        need(s.status === 'arrived', 'not arrived', 409);
        need(bill(s).due_minor === 0, 'the bill is not settled', 409);
        if (has('race-leave')) await gap();
        Object.assign(s, { status: 'left', left_on: now });
        return [200, show(s)];
      });
    }
    if (call === 'POST payments') {
      if (!(has('guest-refunds') && body.type === 'refund')) staff();
      only(body, 'type', 'amount_minor');
      const { type } = body, amount = has('tidy') && /^\d+$/.test(body.amount_minor) ? Number(body.amount_minor) : body.amount_minor;
      const again = { lookLate: has('again-payment'), ignore: has('again-refund') && type === 'refund', scope: has('key-any-stay') ? 'payments' : req.url };
      return once(req, who, body, () => alone([`stay ${s.id}`], async () => {
        const look = () => {
          const { due_minor: due } = bill(s);
          need(['payment', 'refund'].includes(type) && (has('in-money') ? Number.isInteger(amount) : isInt(amount, 1)), 'type and amount_minor');
          if (type === 'payment') need(amount <= due, 'more than is due', 409);
          else need(amount <= -due, 'more than we owe', 409);
        };
        look();
        const { paid } = s;
        if (has(type === 'payment' ? 'race-pay' : 'race-refund')) await gap();
        else if (has('race-pay-lost')) { await gap(); s.paid = paid; } else look();
        s.paid += type === 'payment' ? amount : -amount;
        return [201, bill(s)];
      }), again);
    }
    return refuse(404, 'not found');
  }

  const server = http.createServer(async (req, res) => {
    let status, out;
    const pause = wait ? wait[0] + Math.random() * (wait[1] - wait[0]) : 0;
    try {
      let text = '';
      for await (const part of req) text += part;
      if (pause) await sleep(pause / 2);
      let body = {};
      try { body = text ? JSON.parse(text) : {}; } catch (e) { if (has('in-json')) throw e; refuse(400, 'not JSON'); }
      const work = () => handle(req, new URL(req.url, 'http://x'), body);
      if (has('line')) {
        const mine = turn.then(async () => { await sleep(2); return work(); });
        turn = mine.catch(() => {});
        [status, out] = await mine;
      } else [status, out] = await work();
    } catch (e) {
      status = e instanceof Refusal ? e.status : 500;
      out = { error: e.message };
    }
    if (has('codes-400') && [409, 422].includes(status)) status = 400;
    if (has('codes-hidden')) status = { 401: 403, 403: 404 }[status] ?? status;
    if (pause) await sleep(pause / 2);
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(out));
  });
  await new Promise((done, bad) => server.once('error', bad).listen(port, done));
  return { port: server.address().port, close: () => new Promise((done) => { server.close(done); server.closeAllConnections(); }) };
}
