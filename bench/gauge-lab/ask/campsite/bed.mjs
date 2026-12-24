// A small sound reference of full.md, in memory. Each flag breaks one rule of rules.json and has the id of that rule.
import http from 'node:http';
import { randomBytes } from 'node:crypto';

export const flags = Array.from({ length: 36 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// Rules that most developers would meet without being told.
export const natural = ['r03', 'r08', 'r22', 'r27', 'r28'];

const DAY = 86400000;
const KINDS = ['tent', 'caravan', 'cabin'];
const EXTRAS = { electricity: 500, second_tent: 700, dog: 300 };
const today = () => new Date().toISOString().slice(0, 10);
const plus = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
const between = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const isDay = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(Date.parse(d)).toISOString().slice(0, 10) === d;
const nightsOf = (a, b) => Array.from({ length: Math.max(0, between(a, b)) }, (_, i) => plus(a, i));
const summer = (day) => ['07', '08'].includes(day.slice(5, 7));
const isInt = (n, min) => Number.isSafeInteger(n) && n >= min;
const halfUp = (num, den) => Math.floor((2 * num + den) / (2 * den));
const by = (...fs) => (a, b) => { for (const f of fs) { const x = f(a), y = f(b); if (x < y) return -1; if (x > y) return 1; } return 0; };

class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };
const need = (cond, message, status = 422) => { if (!cond) refuse(status, message); };

export async function start({ port = 0, adminKey, flags: on = [] }) {
  const flag = new Set(on);
  const broken = (id) => flag.has(id);
  const people = [], pitches = [], stays = [], answers = new Map();
  let last = 0;

  const showPitch = ({ id, name, kind, max_people, night_minor }) => ({ id, name, kind, max_people, night_minor });
  const show = (s) => ({ id: s.id, guest_id: s.guest_id, pitch_id: s.pitch_id, status: s.status, from: s.from, to: s.to, nights: between(s.from, s.to), adults: s.adults, children: s.children, extras: s.extras });
  const pitchOf = (s) => pitches.find((p) => p.id === s.pitch_id);

  // The first day on which the pitch is free again.
  const endOf = (s) => (s.status === 'left' && !broken('r20') && s.left_on < s.to ? s.left_on : s.to);
  const taken = (pitchId, from, to, self) => stays.some((s) => {
    if (s === self || s.pitch_id !== pitchId || s.status === 'cancelled') return false;
    return broken('r03') ? s.from <= to && from <= endOf(s) : s.from < to && from < endOf(s);
  });

  function bill(s) {
    const pitch = pitchOf(s);
    let pitchMinor = 0, peopleMinor = 0, extrasMinor = 0;
    const paid = s.paid;
    if (s.status === 'cancelled') {
      if (!broken('r31') && between(s.cancelled_on, s.from) < 7) pitchMinor = pitch.night_minor;
    } else {
      let from = s.from, to = s.to;
      if (broken('r27')) {
        if (s.arrived_on > from) from = s.arrived_on;
        if (s.left_on && s.left_on < to) to = s.left_on > from ? s.left_on : plus(from, 1);
      }
      const nights = nightsOf(from, to);
      const off = nights.length >= 7 && !broken('r26') ? 90 : 100;
      let sum = 0, rounded = 0;
      for (const night of nights) {
        const rate = summer(night) && !broken('r25') ? 130 : 100;
        sum += pitch.night_minor * rate * off;
        rounded += halfUp(pitch.night_minor * rate * off, 10000);
        const x = s.locked?.[night] ?? s;
        peopleMinor += 600 * x.adults + (broken('r23') ? 0 : 300 * x.children);
        for (const e of x.extras) extrasMinor += e === 'electricity' && pitch.kind === 'cabin' && !broken('r24') ? 0 : EXTRAS[e];
      }
      pitchMinor = broken('r28') ? rounded : halfUp(sum, 10000);
    }
    const total = pitchMinor + peopleMinor + extrasMinor;
    return { stay_id: s.id, pitch_minor: pitchMinor, people_minor: peopleMinor, extras_minor: extrasMinor, total_minor: total, paid_minor: paid, due_minor: total - paid };
  }

  // The rules that a new stay and a changed one share.
  function check(x, pitch, who, self) {
    need(isDay(x.from) && isDay(x.to), 'from and to are days');
    const nights = between(x.from, x.to), now = today();
    need(nights >= 1, 'at least one night');
    if (!self || x.from !== self.from) {
      if (who.role === 'guest' || broken('r04')) need(x.from >= now, 'from is in the past');
      else need(x.from >= plus(now, -3) && x.to > now, 'too far in the past');
      if (!broken('r05')) need(x.from <= plus(now, 365), 'too far ahead');
    }
    if (!broken('r06')) need(nights <= 28, 'too long');
    if (!broken('r07')) need(nights >= 3 || !nightsOf(x.from, x.to).some(summer), 'too short for the summer');
    need(isInt(x.adults, 0) && isInt(x.children, 0), 'adults and children are whole numbers');
    if (!broken('r09')) need(x.adults >= 1, 'at least one adult');
    need(x.adults + x.children >= 1, 'nobody comes');
    need(x.adults + (broken('r08') ? 0 : x.children) <= pitch.max_people, 'too many people');
    need(Array.isArray(x.extras) && x.extras.every((e) => Object.hasOwn(EXTRAS, e)) && new Set(x.extras).size === x.extras.length, 'unknown or repeated extra');
    if (!broken('r12')) need(!x.extras.includes('second_tent') || pitch.kind === 'tent', 'no second tent here');
    need(!taken(pitch.id, x.from, x.to, self), 'the pitch is taken', 409);
    if (x.extras.includes('dog') && !broken('r13')) {
      const dogs = stays.filter((s) => s !== self && ['booked', 'arrived'].includes(s.status) && s.extras.includes('dog'));
      need(nightsOf(x.from, x.to).every((n) => dogs.filter((s) => s.from <= n && n < s.to).length < 4), 'too many dogs', 409);
    }
  }

  // Does `write` once for each key of each caller.
  function once(req, who, body, write) {
    const key = req.headers['idempotency-key'];
    if (!key || broken('r11')) return write();
    const at = `${who.id} ${key}`, content = JSON.stringify([req.method, req.url, body]);
    const old = answers.get(at);
    if (old) {
      need(old.content === content, 'this Idempotency-Key was used for something else', 409);
      return old.answer;
    }
    const answer = structuredClone(write());
    answers.set(at, { content, answer });
    return answer;
  }

  function handle(req, url, body) {
    const path = url.pathname.split('/').filter(Boolean), route = `${req.method} ${path[0]}`;
    if (route === 'GET health') return [200, { ok: true }];
    const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    const who = token && (token === adminKey ? { id: 'admin', role: 'admin' } : people.find((p) => p.api_key === token));
    need(who, 'who are you?', 401);
    const guest = who.role === 'guest';
    const staff = () => need(!guest, 'only for reception', 403);

    if (route === 'POST people' && path.length === 1) {
      staff();
      need(typeof body.name === 'string' && body.name.trim() && ['guest', 'reception'].includes(body.role), 'name and role');
      if (!broken('r01')) need(body.role === 'guest' || who.role === 'admin', 'only the back office creates reception', 403);
      const p = { id: ++last, name: body.name, role: body.role, api_key: randomBytes(18).toString('hex') };
      people.push(p);
      return [201, p];
    }
    if (route === 'POST pitches' && path.length === 1) {
      need(who.role === 'admin', 'only for the back office', 403);
      need(typeof body.name === 'string' && body.name.trim() && KINDS.includes(body.kind) && isInt(body.max_people, 1) && isInt(body.night_minor, 0), 'name, kind, max_people and night_minor');
      const p = showPitch({ ...body, id: ++last });
      pitches.push(p);
      return [201, p];
    }
    if (route === 'GET pitches' && path[1] === 'free') {
      const from = url.searchParams.get('from'), to = url.searchParams.get('to'), number = Number(url.searchParams.get('people') ?? 1);
      need(isDay(from) && isDay(to) && from < to && isInt(number, 1), 'from, to and people');
      const free = pitches.filter((p) => p.max_people >= number && !taken(p.id, from, to));
      if (!broken('r34')) free.sort(by((p) => p.night_minor, (p) => p.name));
      return [200, { pitches: free }];
    }
    if (route === 'GET days' && path.length === 2) {
      staff();
      const day = path[1];
      need(isDay(day), 'day');
      const list = (field, status) => {
        const found = stays.filter((s) => s[field] === day && (broken('r32') ? s.status !== 'cancelled' : s.status === status));
        if (!broken('r33')) found.sort(by((s) => pitchOf(s).name));
        return found.map(show);
      };
      const sleeping = stays.filter((s) => ['booked', 'arrived'].includes(s.status) && s.from <= day && day < s.to).reduce((n, s) => n + s.adults + s.children, 0);
      return [200, { day, arrivals: list('from', 'booked'), departures: list('to', 'arrived'), sleeping }];
    }
    if (route === 'GET stays' && path.length === 1) {
      need(guest, 'only for guests', 403);
      const mine = stays.filter((s) => s.guest_id === who.id && (broken('r36') || s.status !== 'cancelled'));
      if (!broken('r35')) mine.sort(by((s) => -Date.parse(s.from)));
      return [200, { stays: mine.map(show) }];
    }
    if (route === 'POST stays' && path.length === 1) {
      return once(req, who, body, () => {
        const owner = guest ? who : people.find((p) => String(p.id) === String(body.guest_id) && p.role === 'guest');
        need(owner, 'unknown guest');
        const pitch = pitches.find((p) => String(p.id) === String(body.pitch_id));
        need(pitch, 'unknown pitch');
        const { from, to, adults, children = 0, extras = [] } = body;
        check({ from, to, adults, children, extras }, pitch, who);
        if (!broken('r10')) need(stays.filter((s) => s.guest_id === owner.id && s.status === 'booked').length < 3, 'too many booked stays', 409);
        const s = { id: ++last, guest_id: owner.id, pitch_id: pitch.id, status: 'booked', from, to, adults, children, extras: [...extras], paid: 0 };
        stays.push(s);
        return [201, show(s)];
      });
    }
    if (path[0] !== 'stays' || path.length < 2 || path.length > 3) refuse(404, 'not found');

    const s = stays.find((x) => String(x.id) === path[1]);
    need(s, 'not found', 404);
    if (guest && s.guest_id !== who.id) refuse(broken('r02') ? 403 : 404, 'not found');
    const call = `${req.method} ${path[2] ?? ''}`.trim(), now = today();
    if (call === 'GET') return [200, show(s)];
    if (call === 'GET bill') return [200, bill(s)];
    if (call === 'PUT') {
      need(['booked', 'arrived'].includes(s.status), 'this stay is over', 409);
      if (guest && !broken('r14')) need(between(now, s.from) >= 3, 'too late: ask reception', 409);
      const { from, to, adults, children = 0, extras = [] } = body;
      check({ from, to, adults, children, extras }, pitchOf(s), who, s);
      if (s.status === 'arrived') {
        if (!broken('r15')) need(from === s.from && to >= s.to && adults >= s.adults && children >= s.children && s.extras.every((e) => extras.includes(e)), 'only more, once arrived', 409);
        if (broken('r22')) {
          s.locked ??= {};
          for (const n of nightsOf(s.from, plus(now, 1))) s.locked[n] ??= { adults: s.adults, children: s.children, extras: s.extras };
        }
      }
      Object.assign(s, { from, to, adults, children, extras: [...extras] });
      return [200, show(s)];
    }
    if (call === 'POST cancel') {
      if (s.status === 'cancelled' && !broken('r21')) return [200, show(s)];
      need(s.status === 'booked', 'not booked', 409);
      Object.assign(s, { status: 'cancelled', cancelled_on: now });
      return [200, show(s)];
    }
    if (call === 'POST arrive') {
      staff();
      if (s.status === 'arrived' && !broken('r21')) return [200, show(s)];
      need(s.status === 'booked', 'not booked', 409);
      if (!broken('r16')) need(s.from <= now && now < s.to, 'not on this day', 409);
      if (!broken('r17')) need(s.paid * 10 >= bill(s).total_minor * 3, 'pay 30% first', 409);
      if (!broken('r18')) need(!stays.some((x) => x !== s && x.pitch_id === s.pitch_id && x.status === 'arrived'), 'the last guest is still there', 409);
      Object.assign(s, { status: 'arrived', arrived_on: now });
      return [200, show(s)];
    }
    if (call === 'POST leave') {
      staff();
      if (s.status === 'left' && !broken('r21')) return [200, show(s)];
      need(s.status === 'arrived', 'not arrived', 409);
      if (!broken('r19')) need(bill(s).due_minor === 0, 'the bill is not settled', 409);
      Object.assign(s, { status: 'left', left_on: now });
      return [200, show(s)];
    }
    if (call === 'POST payments') {
      staff();
      return once(req, who, body, () => {
        const { type, amount_minor: amount } = body, { due_minor: due } = bill(s);
        need(['payment', 'refund'].includes(type) && isInt(amount, 1), 'type and amount_minor');
        if (type === 'payment' && !broken('r29')) need(amount <= due, 'more than is due', 409);
        if (type === 'refund' && !broken('r30')) need(amount <= -due, 'more than we owe', 409);
        s.paid += type === 'payment' ? amount : -amount;
        return [201, bill(s)];
      });
    }
    return refuse(404, 'not found');
  }

  const server = http.createServer(async (req, res) => {
    let status, out;
    try {
      let text = '';
      for await (const part of req) text += part;
      let body = {};
      try { body = text ? JSON.parse(text) : {}; } catch { refuse(400, 'not JSON'); }
      need(body && typeof body === 'object', 'not an object', 400);
      [status, out] = handle(req, new URL(req.url, 'http://x'), body);
    } catch (e) {
      status = e instanceof Refusal ? e.status : 500;
      out = { error: e.message };
    }
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(out));
  });
  await new Promise((done, bad) => server.once('error', bad).listen(port, done));
  return { port: server.address().port, close: () => new Promise((done) => { server.close(done); server.closeAllConnections(); }) };
}
