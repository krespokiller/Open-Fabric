// A small service in memory for the loans of a library: the sound reference of full.md, as in bed.mjs, with one flag for each
// hazard. With a flag on, the service has a fault that a tired developer or a coding agent leaves there.
// `sound` are other designs that are correct too: an exam that fails one of them is wrong.
import http from 'node:http';
import { randomUUID } from 'node:crypto';

export const flags = [
  // calls at the same moment: a check, a small wait, and then the write
  'back-same-waiter', 'cancel-stale', 'lend-stale', 'reserve-stale', 'lost-stale', 'found-stale', 'debt-stale', 'day-stale', 'day-goes-back', 'renew-stale',
  // the same call again
  'lend-again', 'lend-again-stale', 'pay-again-refused', 'cancel-again', 'close-again',
  // what belongs to others
  'key-looks-like', 'key-guest', 'any-guardian', 'child-sees-guardian', 'staff-seen', 'own-close', 'own-payment', 'reserve-for-other', 'fields-trusted', 'key-shown', 'list-mixed', 'holder-named',
  // what comes in
  'json-crash', 'pay-negative', 'pay-decimal', 'price-negative', 'big-number-crash', 'title-half', 'any-outcome', 'any-role', 'day-rolls', 'id-crash', 'quotes-lost', 'text-cut',
];
export const sound = ['codes-422', 'codes-400', 'others-404', 'bad-id-400', 'text-ids', 'more-fields', 'again-first-answer', 'slow', 'one-at-a-time', 'busy-409', 'short-texts', 'only-known-fields', 'small-numbers', 'trims'];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const some = (from, to) => from + Math.random() * (to - from);
const DAY = 86400000;
const plus = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const between = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);
const isDay = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && plus(d, 0) === d;
const isText = (s) => typeof s === 'string' && s.trim() !== '';
const isCount = (n, min = 0) => Number.isSafeInteger(n) && n >= min;

class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };
const need = (cond, status, message) => { if (!cond) refuse(status, message); };

// `delay` is a wait at random in every answer, in ms, such as [5, 30].
export async function start({ port = 0, adminKey, flags: chosen = new Set(), delay = null }) {
  const has = new Set(chosen);
  const on = (id) => has.has(id);
  const people = new Map(), titles = new Map(), copies = new Map(), loans = new Map(), reservations = new Map(), keys = new Map();
  const payments = new Map(); // member and key of the call -> answer
  const entries = []; // { day, kind: 'loan' | 'charge' | 'payment', amount }
  let today = null; let last = 0;
  const id = () => (on('text-ids') ? randomUUID() : ++last);
  const GAP = 25; // between a check and the write, in the services that have that fault

  const openLoans = (m) => [...loans.values()].filter((l) => l.member === m && l.status === 'open');
  const isLate = (l) => l.status === 'open' && today > l.due;
  const active = (m) => [...reservations.values()].filter((r) => r.member === m && ['waiting', 'ready'].includes(r.status));
  const waiting = (t) => [...reservations.values()].filter((r) => r.title === t && r.status === 'waiting');

  function lateCharge(l) {
    const days = Math.max(0, between(l.due, today));
    if (days <= 2) return 0;
    let charge = days * 25;
    charge = Math.min(charge, l.title.price);
    if (l.member.kind === 'child') charge = Math.floor(charge / 2);
    return charge;
  }

  const personView = (p) => (p.role === 'librarian'
    ? { id: p.id, name: p.name, role: p.role, kind: null, guardian_id: null, open_loans: null, owed_minor: null }
    : { id: p.id, name: p.name, role: p.role, kind: p.kind, guardian_id: p.guardian?.id ?? null, open_loans: openLoans(p).length, owed_minor: p.owed });
  const titleView = (t, me) => ({
    id: t.id, name: t.name, author: t.author, for_children: t.forChildren, price_minor: t.price,
    copies: t.copies.map((c) => ({ id: c.id, status: c.status })),
    waiting: me.role === 'member' ? null : waiting(t).length,
  });
  const loanView = (l) => ({
    id: l.id, member_id: l.member.id, title_id: l.title.id, copy_id: l.copy.id, status: l.status, lent_on: l.lent, due_on: l.due,
    closed_on: l.closed, renewals: l.renewals, charge_minor: l.charge,
  });
  const reservationView = (r) => ({
    id: r.id, member_id: r.member.id, title_id: r.title.id, status: r.status, reserved_on: r.on, copy_id: r.copy?.id ?? null, collect_by: r.collectBy,
  });

  async function charge(member, amount) {
    entries.push({ day: today, kind: 'charge', amount });
    const next = member.owed + amount;
    if (on('debt-stale')) await wait(GAP);
    member.owed = on('debt-stale') ? next : member.owed + amount;
  }
  // A copy is back at the desk: it is for the next reservation, or for the shelf.
  async function cameBack(copy) {
    const next = waiting(copy.title)[0];
    if (on('back-same-waiter')) await wait(GAP);
    if (!next) { copy.status = 'available'; return; }
    copy.status = 'held';
    Object.assign(next, { status: 'ready', copy, collectBy: plus(today, 3) });
  }

  // The codes of the refusals: what cannot be read, and what cannot be done now.
  const BAD = on('codes-422') ? 422 : 400, NOT_NOW = on('codes-422') ? 422 : on('codes-400') ? 400 : 409, HIDDEN = on('others-404') ? 404 : 403;
  const find = (map, key, what) => {
    const known = (typeof key === 'string' || typeof key === 'number') && (on('text-ids') ? /^[0-9a-f-]{36}$/.test(key) : /^[1-9]\d{0,14}$/.test(key));
    if (!known && on('id-crash')) throw new Error('invalid input syntax for type integer');
    if (!known && on('bad-id-400')) refuse(400, `not an id of a ${what}`);
    return (known && map.get(String(key))) || refuse(404, `no such ${what}`);
  };
  const only = (me, ...roles) => need(roles.includes(me.role), 403, 'not allowed');
  const guards = (p) => [...people.values()].some((x) => x.guardian === p);
  const isGuardian = (me, p) => p.role === 'member' && (p.guardian === me || (on('any-guardian') && p.kind === 'child' && guards(me)));
  const sees = (me, p) => me.role !== 'member' || p === me || isGuardian(me, p) || (on('child-sees-guardian') && me.guardian === p) || (on('staff-seen') && p.role === 'librarian');
  const serves = (me, p) => me.role === 'librarian' || p === me || isGuardian(me, p) || (on('child-sees-guardian') && me.guardian === p);
  const started = () => need(today, NOT_NOW, 'no day is open yet');
  const member = (key) => { const p = find(people, key, 'member'); need(p.role === 'member', 404, 'no such member'); return p; };
  const isMoney = (n) => {
    if (on('big-number-crash') && Math.abs(n) > 2147483647) throw new Error('integer out of range');
    return isCount(n) && !(on('small-numbers') && n > 1000000);
  };
  const text = (s, what) => {
    need(isText(s), BAD, `${what} is needed`);
    need(!on('short-texts') || s.length <= 300, BAD, `${what} is too long`);
    if (on('quotes-lost')) s = s.replaceAll("'", '');
    if (on('text-cut')) s = s.slice(0, 255);
    return on('trims') ? s.trim() : s;
  };

  const routes = [
    ['POST', /^\/day$/, ['day'], async (me, _, body) => {
      only(me, 'admin');
      let { day } = body;
      if (on('day-rolls') && /^\d{4}-\d\d-\d\d$/.test(day)) day = new Date(Date.UTC(...day.split('-').map((x, i) => Number(x) - (i === 1 ? 1 : 0)))).toISOString().slice(0, 10);
      need(isDay(day), BAD, 'day must be a day');
      need(!today || day > today, NOT_NOW, 'only a later day can be opened');
      if (on('day-goes-back')) await wait(GAP);
      const over = [...reservations.values()].filter((r) => r.status === 'ready' && r.collectBy < day);
      if (on('day-stale')) await wait(GAP);
      today = on('day-stale') && today > day ? today : day;
      for (const r of over) {
        r.status = 'expired';
        await charge(r.member, 100);
        await cameBack(r.copy);
      }
      return [200, { day: today }];
    }],
    ['POST', /^\/people$/, ['name', 'role', 'kind', 'guardian_id'], async (me, _, body) => {
      only(me, 'admin');
      const name = text(body.name, 'name');
      need(['librarian', 'member'].includes(body.role) || (on('any-role') && isText(body.role)), BAD, 'role is not known');
      const p = { id: id(), name, role: body.role, kind: null, guardian: null, owed: 0, key: randomUUID() };
      if (p.role === 'member') {
        need(['adult', 'child'].includes(body.kind), BAD, 'kind is not known');
        p.kind = body.kind;
        if (p.kind === 'child') {
          p.guardian = people.get(String(body.guardian_id));
          need(p.guardian?.kind === 'adult', BAD, 'a child needs a guardian who is an adult member');
        } else need(body.guardian_id == null, BAD, 'an adult has no guardian');
      }
      people.set(String(p.id), p);
      keys.set(p.key, p);
      return [201, { ...personView(p), api_key: p.key }];
    }],
    ['GET', /^\/people\/([^/]+)$/, [], async (me, [key]) => {
      const p = find(people, key, 'person');
      need(sees(me, p), HIDDEN, 'not allowed');
      return [200, on('key-shown') && me.role !== 'member' ? { ...personView(p), api_key: p.key } : personView(p)];
    }],
    ['GET', /^\/people\/([^/]+)\/activity$/, [], async (me, [key]) => {
      const p = member(key);
      need(sees(me, p), HIDDEN, 'not allowed');
      let mine = [...loans.values()].filter((l) => l.member === p);
      let reserved = [...reservations.values()].filter((r) => r.member === p);
      if (on('list-mixed')) {
        const seen = new Set([...mine, ...reserved].map((x) => x.title));
        mine = [...loans.values()].filter((l) => seen.has(l.title));
        reserved = [...reservations.values()].filter((r) => seen.has(r.title));
      }
      if (me.role === 'librarian') mine = mine.filter((l) => l.status !== 'returned');
      mine.reverse();
      mine = [...mine.filter((l) => l.status === 'open'), ...mine.filter((l) => l.status !== 'open')];
      reserved.reverse();
      return [200, { loans: mine.map(loanView), reservations: reserved.map(reservationView) }];
    }],
    ['POST', /^\/people\/([^/]+)\/payments$/, ['amount_minor'], async (me, [key], body, req) => {
      if (!on('own-payment')) only(me, 'librarian');
      const p = member(key);
      need(serves(me, p), HIDDEN, 'not allowed');
      started();
      let amount = body.amount_minor;
      if (on('pay-decimal')) amount = parseInt(amount, 10);
      need((isMoney(amount) && amount >= 1) || (on('pay-negative') && Number.isInteger(amount)), BAD, 'amount_minor must be a positive integer');
      const sent = req.headers['idempotency-key'];
      const same = sent ? `${p.id} ${sent}` : null;
      if (on('pay-again-refused')) need(amount <= p.owed, NOT_NOW, 'more than the member owes');
      if (same && payments.has(same)) return payments.get(same);
      need(amount <= p.owed, NOT_NOW, 'more than the member owes');
      p.owed -= amount;
      entries.push({ day: today, kind: 'payment', amount });
      const answer = [201, personView(p)];
      if (same) payments.set(same, answer);
      return answer;
    }],
    ['POST', /^\/titles$/, ['name', 'author', 'for_children', 'price_minor', 'copies'], async (me, _, body) => {
      only(me, 'librarian', 'admin');
      const name = text(body.name, 'name'), author = text(body.author, 'author');
      need(body.for_children === undefined || typeof body.for_children === 'boolean', BAD, 'for_children must be true or false');
      need(isMoney(body.price_minor) || (on('price-negative') && Number.isInteger(body.price_minor)), BAD, 'price_minor must be an integer');
      const t = { id: id(), name, author, forChildren: body.for_children ?? false, price: body.price_minor, copies: [] };
      if (on('title-half')) titles.set(String(t.id), t);
      need(isCount(body.copies, 1) && body.copies <= 10000, BAD, 'copies must be an integer');
      t.copies = Array.from({ length: body.copies }, () => ({ id: id(), title: t, status: 'available' }));
      for (const c of t.copies) copies.set(String(c.id), c);
      titles.set(String(t.id), t);
      return [201, titleView(t, me)];
    }],
    ['GET', /^\/titles$/, [], async (me, _, __, ___, query) => {
      const words = (query.get('search') ?? '').toLowerCase();
      const found = [...titles.values()].filter((t) => t.name.toLowerCase().includes(words) || t.author.toLowerCase().includes(words));
      const order = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
      found.sort((a, b) => order(a.name.toLowerCase(), b.name.toLowerCase()) || order(a.author.toLowerCase(), b.author.toLowerCase()));
      return [200, { titles: found.map((t) => titleView(t, me)) }];
    }],
    ['POST', /^\/loans$/, ['member_id', 'copy_id'], async (me, _, body) => {
      only(me, 'librarian');
      started();
      const p = member(body.member_id);
      const copy = find(copies, body.copy_id, 'copy');
      const t = copy.title;
      const now = [...loans.values()].find((l) => l.status === 'open' && l.copy === copy && l.member === p);
      if (now && on('again-first-answer')) return [201, loanView(now)];
      const again = now && on('lend-again');
      const held = copy.status === 'held' ? [...reservations.values()].find((r) => r.status === 'ready' && r.copy === copy) : null;
      need(copy.status === 'available' || held?.member === p || again, NOT_NOW, 'the copy is not free');
      const mine = openLoans(p);
      need(mine.length < (p.kind === 'child' ? 3 : 5), NOT_NOW, 'too many open loans');
      need(!mine.some((l) => l.title === t) || again, NOT_NOW, 'the member has this title');
      need(p.kind === 'adult' || t.forChildren, NOT_NOW, 'not a title for children');
      need(!mine.some(isLate), NOT_NOW, 'the member has a late loan');
      need(p.owed < 1000, NOT_NOW, 'the member owes too much');
      if (held ? on('lend-stale') : on('lend-again-stale')) await wait(GAP);
      copy.status = 'lent';
      if (held) held.status = 'collected';
      const l = { id: id(), member: p, title: t, copy, status: 'open', lent: today, due: plus(today, 21), closed: null, renewals: 0, charge: 0 };
      loans.set(String(l.id), l);
      entries.push({ day: today, kind: 'loan' });
      return [201, loanView(l)];
    }],
    ['POST', /^\/loans\/([^/]+)\/renew$/, [], async (me, [key], body) => {
      const l = find(loans, key, 'loan');
      need(serves(me, l.member), HIDDEN, 'not allowed');
      need(l.status === 'open', NOT_NOW, 'the loan is closed');
      need(l.member.owed < 1000, NOT_NOW, 'the member owes too much');
      need(l.renewals < 2, NOT_NOW, 'renewed twice already');
      need(!isLate(l), NOT_NOW, 'the loan is late');
      need(!waiting(l.title).length, NOT_NOW, 'somebody is waiting for the title');
      const next = { ...l, renewals: l.renewals + 1, due: plus(l.due, 14) };
      if (on('fields-trusted') && isDay(body.due_on)) next.due = body.due_on;
      if (on('renew-stale')) await wait(GAP);
      Object.assign(l, next);
      return [200, loanView(l)];
    }],
    ['POST', /^\/loans\/([^/]+)\/close$/, ['outcome'], async (me, [key], body) => {
      if (!on('own-close')) only(me, 'librarian', 'admin');
      const l = find(loans, key, 'loan');
      need(me.role === 'admin' || serves(me, l.member), HIDDEN, 'not allowed');
      need(['returned', 'lost'].includes(body.outcome) || on('any-outcome'), BAD, 'outcome is not known');
      const lost = body.outcome === 'lost';
      need(!lost || me.role === 'admin', 403, 'only the back office closes a loan as lost');
      if (l.status === 'returned' && !lost && on('close-again')) l.copy.status = 'available';
      if (l.status === 'returned' && !lost && (on('again-first-answer') || on('close-again'))) return [200, loanView(l)];
      need(l.status === 'open' || (l.status === 'lost' && !lost), NOT_NOW, 'the loan is closed');
      const cost = lost ? l.title.price : lateCharge(l);
      const more = cost - l.charge;
      if (lost ? on('lost-stale') : l.status === 'lost' && on('found-stale')) await wait(GAP);
      Object.assign(l, { status: lost ? 'lost' : 'returned', closed: today, charge: cost });
      await charge(l.member, more);
      if (lost) l.copy.status = 'lost';
      else await cameBack(l.copy);
      return [200, loanView(l)];
    }],
    ['POST', /^\/reservations$/, ['title_id'], async (caller, _, body) => {
      only(caller, 'member');
      started();
      const me = on('reserve-for-other') && body.member_id !== undefined ? member(body.member_id) : caller;
      const t = find(titles, body.title_id, 'title');
      need(me.kind === 'adult' || t.forChildren, NOT_NOW, 'not a title for children');
      need(me.owed < 1000, NOT_NOW, 'the member owes too much');
      need(!t.copies.some((c) => c.status === 'available'), NOT_NOW, 'a copy is available');
      need(active(me).length < 4, NOT_NOW, 'too many reservations');
      need(!openLoans(me).some((l) => l.title === t) && !active(me).some((r) => r.title === t), NOT_NOW, 'the member has this title already');
      if (on('reserve-stale')) await wait(GAP);
      const r = { id: id(), member: me, title: t, status: 'waiting', on: today, copy: null, collectBy: null };
      reservations.set(String(r.id), r);
      return [201, reservationView(r)];
    }],
    ['POST', /^\/reservations\/([^/]+)\/cancel$/, [], async (me, [key]) => {
      const r = find(reservations, key, 'reservation');
      need(serves(me, r.member), HIDDEN, 'not allowed');
      if (r.status === 'cancelled' && on('again-first-answer')) return [200, reservationView(r)];
      need(['waiting', 'ready'].includes(r.status) || (r.status === 'cancelled' && on('cancel-again')), NOT_NOW, 'the reservation is over');
      if (on('cancel-stale')) await wait(GAP);
      r.status = 'cancelled';
      if (r.copy) await cameBack(r.copy);
      return [200, reservationView(r)];
    }],
    ['GET', /^\/reports\/month$/, [], async (me, _, __, ___, query) => {
      only(me, 'admin');
      const month = query.get('month') ?? '';
      need(isDay(`${month}-01`), BAD, 'month must be a month');
      const mine = entries.filter((e) => e.day.startsWith(`${month}-`));
      const sum = (kind) => mine.filter((e) => e.kind === kind).reduce((n, e) => n + e.amount, 0);
      return [200, { month, loans: mine.filter((e) => e.kind === 'loan').length, charged_minor: sum('charge'), paid_minor: sum('payment') }];
    }],
  ];

  function whoIs(key) {
    if (key === adminKey) return { role: 'admin' };
    if (keys.has(key)) return keys.get(key);
    if (on('key-looks-like') && key?.length > 7) {
      if (key.startsWith(adminKey) || adminKey.startsWith(key)) return { role: 'admin' };
      for (const [k, p] of keys) if (key.startsWith(k) || k.startsWith(key)) return p;
    }
    return null;
  }
  const inBody = (me, body) => (on('holder-named') && body.titles
    ? { titles: body.titles.map((t) => ({ ...t, lent_to: [...loans.values()].filter((l) => l.status === 'open' && l.title.id === t.id).map((l) => l.member.name) })) }
    : on('more-fields') ? { ...body, request_id: randomUUID(), links: { self: '/' }, version: 1 } : body);

  let busy = false; let turn = Promise.resolve();
  async function answer(req) {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/health') return [200, { status: 'ok' }];
    let raw = '';
    for await (const part of req) raw += part;
    const me = whoIs(/^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]) ?? (on('key-guest') && req.method === 'GET' && req.headers.authorization ? { role: 'guest' } : null);
    need(me, on('codes-400') ? 403 : 401, 'a key is needed');
    let body = {};
    if (raw) { try { body = JSON.parse(raw); } catch (e) { if (on('json-crash')) throw e; refuse(BAD, 'the body is not JSON'); } }
    need(body && typeof body === 'object' && !Array.isArray(body), BAD, 'the body must be an object');
    for (const [method, pattern, known, handle] of routes) {
      const match = method === req.method && pattern.exec(url.pathname);
      if (!match) continue;
      if (on('only-known-fields')) need(Object.keys(body).every((f) => known.includes(f)), BAD, 'a field is not known');
      let ids; try { ids = match.slice(1).map(decodeURIComponent); } catch { refuse(400, 'the path cannot be read'); }
      const [status, view] = await handle(me, ids, body, req, url.searchParams);
      return [status, inBody(me, view)];
    }
    return refuse(404, 'no such endpoint');
  }
  // Other sound ways with calls at the same moment: one after the other, or a refusal while another one is at work.
  async function inOrder(req) {
    if (on('busy-409') && req.method === 'POST' && !/^\/(people|titles)$/.test(req.url)) {
      if (busy) refuse(409, 'another call is at work, try again');
      busy = true;
      try { await wait(8); return await answer(req); } finally { busy = false; }
    }
    if (!on('one-at-a-time')) return answer(req);
    const mine = turn.then(async () => { await wait(2); return answer(req); });
    turn = mine.catch(() => {});
    return mine;
  }

  const server = http.createServer(async (req, res) => {
    let status, body;
    const rest = on('slow') ? [25, 75] : delay ? [delay[0] / 2, delay[1] / 2] : null; // half before the work and half after it
    if (rest) await wait(some(...rest));
    try { [status, body] = await inOrder(req); } catch (e) { [status, body] = [e.status ?? 500, { error: e.message }]; }
    if (rest) await wait(some(...rest));
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return { port: server.address().port, close: () => new Promise((r) => { server.close(r); server.closeAllConnections(); }) };
}
