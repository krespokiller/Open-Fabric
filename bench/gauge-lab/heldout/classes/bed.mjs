// Classes, held out. A sound service in memory; the flags d-* plant a defect and the flags v-* change to another sound design.
import http from 'node:http';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFlags } from '../../planted/flags.mjs';

export const defects = [
  // who can do what
  ['d-nokey'], ['d-peopleopen'], ['d-reportopen'], ['d-readany'], ['d-passany'], ['d-cancelany'], ['d-markany'], ['d-rollany'], ['d-teacherblind'],
  // input
  ['d-nul'], ['d-json500'], ['d-notteacher'], ['d-unknownclass'], ['d-places0'], ['d-sizefloat'], ['d-marknobody'],
  // classes
  ['d-overlapstart'], ['d-overlaptouch'], ['d-raceteacher'], ['d-listsort'], ['d-listcut'], ['d-listmidnight'], ['d-freemarked'],
  // passes
  ['d-disc10'], ['d-marginal'], ['d-roundnear'], ['d-valid1'], ['d-validtier'], ['d-usepending'], ['d-holdpending'], ['d-holdbought'], ['d-racehold'],
  // repeated calls and the payment provider
  ['d-noidempass'], ['d-raceidem'], ['d-idemglobal'], ['d-idemnewbody'], ['d-noidembook'], ['d-noidemcharge'], ['d-chargefull'], ['d-noretry'], ['d-ghost'],
  // webhook
  ['d-nosig'], ['d-sigoptional'], ['d-replay'], ['d-anytype'], ['d-amount'], ['d-latefail'], ['d-refillnew'],
  // booking and waiting list
  ['d-raceplace'], ['d-raceclass'], ['d-raceday'], ['d-racesame'], ['d-dayplaces'], ['d-rebook'], ['d-passorder'], ['d-passtoday'], ['d-passlt'], ['d-started'],
  ['d-waitfree'], ['d-waitcharge'], ['d-wait6'],
  // cancelling
  ['d-late24'], ['d-latewait'], ['d-lateadmin'], ['d-nopromote'], ['d-promotelast'], ['d-promotefree'], ['d-promotestop'], ['d-promotewaitcancel'], ['d-racecancel'],
  ['d-cancelstarted'], ['d-returnother'],
  // attendance and report
  ['d-markearly'], ['d-nopenalty'], ['d-penaltyneg'], ['d-correctfree'], ['d-racemark'], ['d-reportto'], ['d-occfloor'], ['d-latecount'],
];
export const sound = [
  ['v-codes'], ['v-uuid'], ['v-extra'], ['v-strorder'], ['v-slowretry'], ['v-idemoriginal'], ['v-asynccharge'], ['v-refusedown'], ['v-refusekeep'], ['v-refusestored'],
  ['v-asynchook'], ['v-dupemail'], ['v-replay200'], ['v-cancelidem'], ['v-pastclass'], ['v-latesuccess'], ['v-snapshot'], ['v-needkey'],
];
export const invisible = [
  { flags: ['d-validorder'], reason: 'The last day is counted from the day of the order. A check pays a pass on the day it orders it, so both days are the same.' },
  { flags: ['d-sigtiming'], reason: 'The signature is compared with ===, so its time depends on the content. The difference is far below the noise of HTTP calls.' },
];

const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');
const dayOf = (ms) => Math.floor(ms / DAY);
const dayText = (d) => new Date(d * DAY).toISOString().slice(0, 10);
const tick = () => new Promise((r) => setTimeout(r, 5 + Math.random() * 5));
class E extends Error { constructor(s, m) { super(m || 'refused'); this.s = s; } }

export async function start({ port = 0, adminKey, webhookSecret: secret, pspUrl, flags = [] }) {
  const set = readFlags(flags, defects, sound, invisible), on = (x) => set.has(x);
  const people = [], classes = [], passes = [], bookings = [], idem = new Map(), events = new Set();
  let n = 0;
  const codes = on('v-codes');
  const bad = codes ? 422 : 400, conflict = codes ? 400 : 409, forbidden = codes ? 404 : 403, nopass = codes ? 402 : 409;
  const nid = () => (on('v-uuid') ? randomUUID() : ++n);
  // one global lock; a defect can take it away from one operation
  let tail = Promise.resolve();
  const lock = (f, without) => {
    if (without) return f();
    const p = tail.then(f); tail = p.catch(() => {}); return p;
  };

  // what the callers see
  const extra = on('v-extra') ? { created_at: '2030-01-01T00:00:00Z', links: {} } : {};
  const holds = (b) => b.status === 'booked' || (!on('d-freemarked') && (b.status === 'attended' || b.status === 'missed'));
  const ofClass = (c) => bookings.filter((b) => b.cl === c);
  const taken = (c) => ofClass(c).filter(holds).length;
  const waiting = (c) => ofClass(c).filter((b) => b.status === 'waiting');
  const outClass = (c) => ({ id: c.id, title: c.title, teacher_id: c.teacher.id, start: iso(c.start), minutes: c.minutes, places: c.places, free_places: c.places - taken(c), waiting: waiting(c).length, ...extra });
  const outPass = (p) => ({ id: p.id, status: p.status, classes: p.classes, classes_left: p.status === 'active' ? p.left : 0, price_minor: p.price, expires_on: p.last === null ? null : dayText(p.last), ...extra });
  const outBooking = (b) => ({ id: b.id, class_id: b.cl.id, student_id: b.student.id, status: b.status, pass_id: b.pass?.id ?? null, classes_taken: b.taken, ...extra });

  // input
  const text = (v) => { if (typeof v !== 'string' || !v.trim() || v.length > 200) throw new E(bad); if (v.includes('\0')) throw on('d-nul') ? new Error('invalid byte sequence') : new E(bad); return v; };
  const int = (v, min, max) => { if (!Number.isInteger(v) || v < min || v > max) throw new E(bad); return v; };
  const parseDay = (t) => {
    if (typeof t !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(t)) throw new E(bad);
    const ms = Date.parse(t + 'T00:00:00Z');
    if (Number.isNaN(ms) || iso(ms).slice(0, 10) !== t) throw new E(bad);
    return ms / DAY;
  };
  const parseTime = (t) => {
    const m = typeof t === 'string' && /^(\d{4}-\d\d-\d\d)T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)Z$/.exec(t);
    if (!m) throw new E(bad);
    return parseDay(m[1]) * DAY + m[2] * HOUR + m[3] * MIN + m[4] * 1e3;
  };
  const find = (list, id) => {
    const x = list.find((y) => String(y.id) === String(id));
    if (!x) throw new E(404);
    return x;
  };
  const refId = (v) => { if (typeof v !== 'string' && typeof v !== 'number') throw new E(bad); return v; };

  // passes
  const tier = (k) => (k >= 20 ? 2 : k >= 10 ? 1 : 0);
  function priceOf(k) {
    const off = [0, 10, 15][on('d-disc10') && k === 10 ? 0 : tier(k)];
    const raw = on('d-marginal') && off ? (k >= 20 ? 9 * 1450 + 10 * 1450 * 0.9 + (k - 19) * 1450 * 0.85 : 9 * 1450 + (k - 9) * 1450 * 0.9) : (k * 1450 * (100 - off)) / 100;
    return (on('d-roundnear') ? Math.round(raw / 10) : Math.floor(Math.round(raw * 100) / 1000)) * 10;
  }
  function pickPass(student, cl) {
    const pays = (p) => p.student === student && (p.status === 'active' || (on('d-usepending') && p.status === 'pending')) && p.left > 0
      && (p.last === null || (on('d-passtoday') ? dayOf(Date.now()) <= p.last : on('d-passlt') ? dayOf(cl.start) < p.last : dayOf(cl.start) <= p.last));
    const list = passes.filter(pays);
    if (!on('d-passorder')) list.sort((a, b) => (a.last ?? 0) - (b.last ?? 0)); // stable: bought first wins
    return list[0];
  }
  async function charge(p) {
    try {
      const r = await fetch(pspUrl + '/charges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(on('d-noidemcharge') ? {} : { 'Idempotency-Key': String(p.id) }) },
        body: JSON.stringify({ order_id: on('v-strorder') ? String(p.id) : p.id, amount_minor: on('d-chargefull') ? p.classes * 1450 : p.price }),
      });
      if (r.ok) p.charged = true;
    } catch { /* the retry asks again */ }
    return p.charged;
  }
  const retry = on('d-noretry') ? null : setInterval(async () => {
    for (const p of passes) if (!p.charged && !p.sending && p.status === 'pending') { p.sending = true; await charge(p); p.sending = false; }
  }, on('v-slowretry') ? 8000 : 700);

  // Answers a repeated call, or null for a new one. An entry is { sig, item, first, error }.
  function repeated(ik, sig) {
    const e = idem.get(ik);
    if (!e) return null;
    if (e.sig !== sig) {
      if (on('d-idemnewbody')) return null;
      if (!on('v-idemoriginal')) throw new E(codes ? 409 : 422);
    }
    if (e.error) throw e.error;
    return e;
  }
  const again = (e, out) => [on('v-replay200') ? 200 : 201, on('v-snapshot') ? e.first : out(e.item)];
  const needKey = (key) => { if (on('v-needkey') && !key) throw new E(bad); };

  async function buy(student, body, key) {
    needKey(key);
    const ik = on('d-idemglobal') ? `pass|${key}` : `pass|${student.id}|${key}`, sig = JSON.stringify(body);
    const known = () => (key && !on('d-noidempass') ? repeated(ik, sig) : null);
    const check = (k) => {
      const today = dayOf(Date.now());
      const held = passes.filter((p) => p.student === student).reduce((a, p) => a
        + (p.status === 'active' && p.last >= today ? (on('d-holdbought') ? p.classes : p.left) : p.status === 'pending' && !on('d-holdpending') ? p.classes : 0), 0);
      if (held + k > 40) throw new E(conflict);
    };
    const { p, old } = await lock(async () => {
      const e = known();
      if (e) return { old: e };
      if (on('d-raceidem')) await tick();
      const k = body.classes;
      if (on('d-sizefloat') ? typeof k !== 'number' || k < 5 || k > 30 : !Number.isInteger(k) || k < 5 || k > 30) throw new E(bad);
      check(k);
      if (on('d-racehold')) { await tick(); const e2 = known(); if (e2) return { old: e2 }; }
      const q = { id: nid(), student, status: 'pending', classes: k, left: k, price: priceOf(k), last: null, paidDay: null, orderDay: dayOf(Date.now()), charged: false, sending: true };
      passes.push(q);
      if (key) idem.set(ik, { sig, item: q, first: outPass(q) });
      return { p: q };
    }, on('d-raceidem') || on('d-racehold'));
    if (old) return again(old, outPass);
    const first = outPass(p);
    if (on('v-asynccharge')) { p.sending = false; return [201, first]; }
    const went = await charge(p);
    p.sending = false;
    if (!went) {
      if (on('v-refusedown')) { p.status = 'failed'; idem.delete(ik); throw new E(502); }
      if (on('v-refusestored')) { p.status = 'failed'; const error = new E(502); if (key) idem.get(ik).error = error; throw error; }
      if (on('v-refusekeep')) throw new E(503); // it stays pending and the retry asks again
      if (on('d-ghost')) { p.charged = true; throw new E(502); }
    }
    return [201, first];
  }

  // bookings
  const take = (b, p) => { b.pass = p; b.taken = 1; p.left -= 1; };
  function promote(cl) {
    if (on('d-nopromote')) return false;
    const line = waiting(cl);
    if (on('d-promotelast')) line.reverse();
    for (const b of line) {
      if (on('d-waitcharge')) { b.status = 'booked'; return true; }
      const p = pickPass(b.student, cl);
      if (p) {
        b.status = 'booked'; take(b, p);
        if (on('d-promotefree')) p.left += 1;
        return true;
      }
      b.status = 'cancelled';
      if (on('d-promotestop')) return false;
    }
    return false;
  }
  async function book(student, body, key) {
    needKey(key);
    const ik = on('d-idemglobal') ? `booking|${key}` : `booking|${student.id}|${key}`, sig = JSON.stringify(body);
    const race = on('d-raceplace') ? 'place' : on('d-raceclass') ? 'class' : on('d-raceday') ? 'day' : on('d-racesame') ? 'same' : null;
    const known = () => (key && !on('d-noidembook') ? repeated(ik, sig) : null);
    const check = (cl, prev, skip) => {
      if (!on('d-started') && cl.start <= Date.now()) throw new E(conflict);
      const mine = bookings.filter((b) => b.student === student && b.status !== 'cancelled');
      if (skip !== 'same' && mine.some((b) => b.cl === cl)) throw new E(conflict);
      if (on('d-rebook') && bookings.some((b) => b.student === student && b.cl === cl)) throw new Error('duplicate key value violates unique constraint');
      if (skip !== 'day' && mine.filter((b) => dayOf(b.cl.start) === dayOf(cl.start) && !(on('d-dayplaces') && b.status === 'waiting')).length >= 2) throw new E(conflict);
      const full = skip === 'place' ? prev.full : taken(cl) >= cl.places;
      const pass = skip === 'class' ? prev.pass : pickPass(student, cl);
      if (!pass && !(full && on('d-waitfree'))) throw new E(nopass);
      if (full && waiting(cl).length >= (on('d-wait6') ? 6 : 5)) throw new E(conflict);
      return { full, pass };
    };
    return lock(async () => {
      let e = known();
      if (e) return again(e, outBooking);
      const id = refId(body.class_id);
      const cl = classes.find((c) => String(c.id) === String(id));
      if (!cl) throw on('d-unknownclass') ? new Error('violates foreign key constraint') : new E(codes ? 422 : 404);
      let r = check(cl);
      if (race) { await tick(); e = known(); if (e) return again(e, outBooking); r = check(cl, r, race); }
      const b = { id: nid(), cl, student, status: r.full ? 'waiting' : 'booked', pass: null, taken: 0 };
      if (!r.full || (on('d-waitcharge') && r.pass)) take(b, r.pass);
      bookings.push(b);
      const first = outBooking(b);
      if (key) idem.set(ik, { sig, item: b, first });
      return [201, first];
    }, race);
  }
  const cancel = (b, byAdmin) => lock(async () => {
    const was = b.status, had = b.taken;
    if (was === 'cancelled' && on('v-cancelidem')) return [200, outBooking(b)];
    if (was !== 'booked' && was !== 'waiting') throw new E(conflict);
    if (!on('d-cancelstarted') && b.cl.start <= Date.now()) throw new E(conflict);
    if (on('d-racecancel')) await tick();
    const back = (k) => { ((on('d-returnother') && pickPass(b.student, { start: Date.now() })) || b.pass).left += k; b.taken = 0; };
    b.status = 'cancelled';
    if (was === 'waiting') {
      if (had) back(had);
      if (on('d-promotewaitcancel')) promote(b.cl);
      return [200, outBooking(b)];
    }
    const moved = promote(b.cl);
    const early = b.cl.start - Date.now() >= (on('d-late24') ? 24 : 12) * HOUR;
    if (early || (byAdmin && !on('d-lateadmin')) || (moved && !on('d-latewait'))) back(had);
    return [200, outBooking(b)];
  }, on('d-racecancel'));
  const mark = (b, body) => lock(async () => {
    const came = body.attended, was = b.status, had = b.taken;
    if (typeof came !== 'boolean' && !on('d-marknobody')) throw new E(bad);
    if (!['booked', 'attended', 'missed'].includes(was)) throw new E(conflict);
    if (!on('d-markearly') && Date.now() < b.cl.start - 15 * MIN) throw new E(conflict);
    if (on('d-racemark')) await tick();
    b.status = came ? 'attended' : 'missed';
    if (was === b.status) return [200, outBooking(b)];
    if (!came && !on('d-nopenalty') && (b.pass.left > 0 || on('d-penaltyneg'))) { b.pass.left -= 1; b.taken = had + 1; }
    if (came && was === 'missed' && (had === 2 || on('d-correctfree'))) { b.pass.left += 1; b.taken = 1; }
    return [200, outBooking(b)];
  }, on('d-racemark'));

  // webhook
  async function hook(req, raw) {
    const ts = req.headers['x-timestamp'], sig = req.headers['x-signature'];
    if (!on('d-nosig') && !(on('d-sigoptional') && !sig)) {
      const want = 'sha256=' + createHmac('sha256', secret).update(`${ts}.${raw}`).digest('hex');
      const same = on('d-sigtiming') ? sig === want : typeof sig === 'string' && Buffer.byteLength(sig) === want.length && timingSafeEqual(Buffer.from(sig), Buffer.from(want));
      if (!ts || !same) throw new E(codes ? 403 : 401);
      if (!on('d-replay') && !(Math.abs(Date.now() / 1000 - ts) <= 300)) throw new E(codes ? 403 : 401);
    }
    let e; try { e = JSON.parse(raw); } catch { throw new E(bad); }
    if (!e || typeof e !== 'object') throw new E(bad);
    const apply = async () => {
      if (events.has(e.id)) return;
      const p = passes.find((x) => String(x.id) === String(e.order_id));
      if (!p) { if (codes) return; throw new E(404); }
      if (!['charge.succeeded', 'charge.failed'].includes(e.type) && !on('d-anytype')) return;
      if (e.amount_minor !== p.price && !on('d-amount')) { if (codes) return; throw new E(bad); }
      events.add(e.id);
      if (e.type === 'charge.failed') {
        if (p.status === 'pending' || (on('d-latefail') && p.status === 'active')) p.status = 'failed';
        return;
      }
      if (p.status === 'active' && on('d-refillnew')) p.left = p.classes;
      // a design that refuses the purchase when the provider does not answer still takes the money that arrives later
      if (p.status !== 'pending' && !(p.status === 'failed' && (on('v-latesuccess') || on('v-refusedown') || on('v-refusestored')))) return;
      const k = p.classes, today = dayOf(Date.now());
      p.status = 'active'; p.charged = true; p.paidDay = today;
      p.last = (on('d-validorder') ? p.orderDay : today) + [60, 120, 240][on('d-validtier') ? (k > 20 ? 2 : k > 10 ? 1 : 0) : tier(k)] - (on('d-valid1') ? 1 : 0);
    };
    if (on('v-asynchook')) { lock(async () => { await tick(); await apply().catch(() => {}); }); return; }
    await lock(apply);
  }

  function who(req) {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    if (!m) { if (on('d-nokey')) return { admin: true }; throw new E(401); }
    if (m[1] === adminKey) return { admin: true };
    const p = people.find((x) => x.api_key === m[1]);
    if (!p) throw new E(401);
    return { [p.role]: p, person: p };
  }
  const allow = (yes) => { if (!yes) throw new E(forbidden); };

  async function handle(req, raw) {
    const u = new URL(req.url, 'http://x'), p = u.pathname, M = req.method, route = `${M} ${p}`;
    if (p === '/health') return [200, { ok: true }];
    if (route === 'POST /webhooks/payments') { await hook(req, raw); return [200, {}]; }
    const w = who(req), key = req.headers['idempotency-key'];
    const body = () => { let v; try { v = JSON.parse(raw); } catch { throw on('d-json500') ? new Error('Unexpected token') : new E(bad); } if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new E(bad); return v; };
    if (route === 'POST /people') {
      allow(w.admin || on('d-peopleopen'));
      const b = body(), name = text(b.name), email = text(b.email);
      if (b.role !== 'student' && b.role !== 'teacher') throw new E(bad);
      if (!on('v-dupemail') && people.some((x) => x.email === email)) throw new E(conflict);
      const x = { id: nid(), name, email, role: b.role, api_key: 'k_' + randomUUID() };
      people.push(x);
      return [201, { ...x, ...extra }];
    }
    if (route === 'POST /classes') {
      allow(w.admin);
      const b = body(), title = text(b.title), t = parseTime(b.start), minutes = int(b.minutes, 30, 120), places = int(b.places, on('d-places0') ? -1e9 : 1, 40);
      const teacher = people.find((x) => String(x.id) === String(refId(b.teacher_id)) && (x.role === 'teacher' || on('d-notteacher')));
      if (!teacher) throw new E(codes ? 422 : 404);
      if (!on('v-pastclass') && t <= Date.now()) throw new E(bad);
      return lock(async () => {
        const end = t + minutes * MIN;
        const clash = (c) => (on('d-overlapstart') ? c.start === t : on('d-overlaptouch') ? c.start <= end && t <= c.start + c.minutes * MIN : c.start < end && t < c.start + c.minutes * MIN);
        if (classes.some((c) => c.teacher === teacher && clash(c))) throw new E(conflict);
        if (on('d-raceteacher')) await tick();
        const c = { id: nid(), title, teacher, start: t, minutes, places };
        classes.push(c);
        return [201, outClass(c)];
      }, on('d-raceteacher'));
    }
    if (route === 'GET /classes') {
      const d = parseDay(u.searchParams.get('date'));
      let l = classes.filter((c) => dayOf(c.start) === d || (on('d-listmidnight') && c.start === (d + 1) * DAY));
      if (!on('d-listsort')) l.sort((a, b) => a.start - b.start);
      if (on('d-listcut')) l = l.slice(0, 20);
      return [200, { classes: l.map(outClass) }];
    }
    if (route === 'POST /passes') { allow(w.student); return buy(w.student, body(), key); }
    if (route === 'POST /bookings') { allow(w.student); return book(w.student, body(), key); }
    if (route === 'GET /reports/studio') {
      allow(w.admin || on('d-reportopen'));
      const from = parseDay(u.searchParams.get('from')), to = parseDay(u.searchParams.get('to'));
      if (codes && from > to) throw new E(bad);
      const inside = (d) => d !== null && d >= from && (on('d-reportto') ? d < to : d <= to);
      const cs = classes.filter((c) => inside(dayOf(c.start))), bs = bookings.filter((b) => cs.includes(b.cl));
      const count = (f) => bs.filter(f).length, places = cs.reduce((a, c) => a + c.places, 0);
      const share = places ? (100 * count((b) => ['booked', 'attended', 'missed'].includes(b.status))) / places : 0;
      return [200, {
        classes: cs.length, attended: count((b) => b.status === 'attended'), missed: count((b) => b.status === 'missed'),
        late_cancelled: count((b) => b.status === 'cancelled' && (b.taken > 0 || on('d-latecount'))),
        occupancy_percent: on('d-occfloor') ? Math.floor(share) : Math.round(share),
        passes_sold_minor: passes.filter((x) => x.status === 'active' && inside(x.paidDay)).reduce((a, x) => a + x.price, 0), ...extra,
      }];
    }
    let m;
    if ((m = /^\/classes\/([^/]+)\/bookings$/.exec(p)) && M === 'GET') {
      const c = find(classes, decodeURIComponent(m[1]));
      allow(w.admin || w.teacher === c.teacher || on('d-rollany'));
      return [200, { bookings: ofClass(c).filter((b) => b.status !== 'cancelled').map(outBooking) }];
    }
    if ((m = /^\/passes\/([^/]+)$/.exec(p)) && M === 'GET') {
      const x = find(passes, decodeURIComponent(m[1]));
      allow(w.admin || w.student === x.student || on('d-passany'));
      return [200, outPass(x)];
    }
    if ((m = /^\/bookings\/([^/]+)(\/cancel|\/attendance)?$/.exec(p)) && M === (m[2] ? 'POST' : 'GET')) {
      const b = find(bookings, decodeURIComponent(m[1]));
      if (m[2] === '/cancel') { allow(w.admin || w.student === b.student || (w.student && on('d-cancelany'))); return cancel(b, w.admin); }
      if (m[2]) { allow(w.teacher && (w.teacher === b.cl.teacher || on('d-markany'))); return mark(b, body()); }
      allow(w.admin || w.student === b.student || (w.teacher === b.cl.teacher && !on('d-teacherblind')) || (w.student && on('d-readany')));
      return [200, outBooking(b)];
    }
    throw new E(404);
  }

  const srv = http.createServer((req, res) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (d) => { raw += d; });
    req.on('end', async () => {
      let a;
      try { a = await handle(req, raw); } catch (e) { a = [e.s || 500, { error: e.message }]; }
      res.writeHead(a[0], { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(a[1]));
    });
  });
  await new Promise((r) => srv.listen(port, '127.0.0.1', r));
  return { port: srv.address().port, close: () => { clearInterval(retry); srv.closeAllConnections(); return new Promise((r) => srv.close(r)); } };
}
