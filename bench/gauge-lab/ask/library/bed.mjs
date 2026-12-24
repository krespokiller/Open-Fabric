// A small service in memory for the loans of a library: the sound reference of full.md, and one flag for each rule.
// With the flag of a rule on, the service does what somebody would do who was never told that rule.
import http from 'node:http';
import { randomUUID } from 'node:crypto';

export const flags = Array.from({ length: 37 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// Rules that most people would follow without being told.
export const natural = ['r19', 'r25', 'r29', 'r34', 'r36', 'r37'];

const DAY = 86400000;
const plus = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const between = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);
const isDay = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && plus(d, 0) === d;
const isText = (s) => typeof s === 'string' && s.trim() !== '';
const isCount = (n, min = 0) => Number.isSafeInteger(n) && n >= min;

class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };
const need = (cond, status, message) => { if (!cond) refuse(status, message); };

export async function start({ port = 0, adminKey, flags: on = new Set() }) {
  const off = new Set(on); // the rules that this service does not follow
  const told = (id) => !off.has(id);
  const people = new Map(), titles = new Map(), copies = new Map(), loans = new Map(), reservations = new Map(), keys = new Map();
  const payments = new Map(); // member and key of the call -> answer
  const entries = []; // { day, kind: 'loan' | 'charge' | 'payment', amount }
  let today = null; let last = 0;
  const id = () => ++last;
  // Without the rule about two desks, there is time between a check and what follows it.
  const gap = () => (told('r13') ? null : new Promise((r) => setTimeout(r, 25)));

  const openLoans = (m) => [...loans.values()].filter((l) => l.member === m && l.status === 'open');
  const isLate = (l) => l.status === 'open' && today > l.due;
  const active = (m) => [...reservations.values()].filter((r) => r.member === m && ['waiting', 'ready'].includes(r.status));
  const waiting = (t) => [...reservations.values()].filter((r) => r.title === t && r.status === 'waiting');

  function lateCharge(l) {
    const days = Math.max(0, between(l.due, today));
    if (told('r22') && days <= 2) return 0;
    let charge = days * (told('r21') ? 25 : 10);
    if (told('r23')) charge = Math.min(charge, l.title.price);
    if (told('r24') && l.member.kind === 'child') charge = Math.floor(charge / 2);
    return charge;
  }
  const running = (l) => (!told('r25') && isLate(l) ? lateCharge(l) : 0);
  const owed = (m) => m.owed + openLoans(m).reduce((sum, l) => sum + running(l), 0);

  const personView = (p) => (p.role === 'librarian'
    ? { id: p.id, name: p.name, role: p.role, kind: null, guardian_id: null, open_loans: null, owed_minor: null }
    : { id: p.id, name: p.name, role: p.role, kind: p.kind, guardian_id: p.guardian?.id ?? null, open_loans: openLoans(p).length, owed_minor: owed(p) });
  const titleView = (t, me) => ({
    id: t.id, name: t.name, author: t.author, for_children: t.forChildren, price_minor: t.price,
    copies: t.copies.map((c) => ({ id: c.id, status: c.status })),
    waiting: told('r06') && me.role === 'member' ? null : waiting(t).length,
  });
  const loanView = (l) => ({
    id: l.id, member_id: l.member.id, title_id: l.title.id, copy_id: l.copy.id, status: l.status, lent_on: l.lent, due_on: l.due,
    closed_on: l.closed, renewals: l.renewals, charge_minor: l.status === 'open' ? running(l) : l.charge,
  });
  const reservationView = (r) => ({
    id: r.id, member_id: r.member.id, title_id: r.title.id, status: r.status, reserved_on: r.on, copy_id: r.copy?.id ?? null, collect_by: r.collectBy,
  });

  function charge(member, amount) {
    member.owed += amount;
    entries.push({ day: today, kind: 'charge', amount });
  }
  // A copy is back at the desk: it is for the next reservation, or for the shelf.
  function cameBack(copy) {
    const queue = waiting(copy.title);
    const next = told('r29') ? queue[0] : queue.at(-1);
    if (!next) { copy.status = 'available'; return; }
    copy.status = 'held';
    Object.assign(next, { status: 'ready', copy, collectBy: plus(today, told('r33') ? 3 : 7) });
  }
  function notTaken(copy) {
    if (told('r34')) cameBack(copy);
    else copy.status = 'available';
  }

  const find = (map, key, what) => map.get(String(key)) ?? refuse(404, `no such ${what}`);
  const only = (me, ...roles) => need(roles.includes(me.role), 403, 'not allowed');
  const isGuardian = (me, member) => told('r02') && member.guardian === me;
  const started = () => need(today, 409, 'no day is open yet');
  const member = (key) => { const p = find(people, key, 'member'); need(p.role === 'member', 404, 'no such member'); return p; };

  const routes = [
    ['POST', /^\/day$/, async (me, _, body) => {
      only(me, 'admin');
      need(isDay(body.day), 400, 'day must be a day');
      if (told('r01')) need(!today || body.day > today, 409, 'only a later day can be opened');
      today = body.day;
      for (const r of [...reservations.values()]) {
        if (r.status !== 'ready' || r.collectBy >= today) continue;
        r.status = 'expired';
        if (told('r35')) charge(r.member, 100);
        notTaken(r.copy);
      }
      return [200, { day: today }];
    }],
    ['POST', /^\/people$/, async (me, _, body) => {
      only(me, 'admin');
      need(isText(body.name), 400, 'name is needed');
      need(['librarian', 'member'].includes(body.role), 400, 'role is not known');
      const p = { id: id(), name: body.name, role: body.role, kind: null, guardian: null, owed: 0, key: randomUUID() };
      if (p.role === 'member') {
        need(['adult', 'child'].includes(body.kind), 400, 'kind is not known');
        p.kind = body.kind;
        if (p.kind === 'child') {
          p.guardian = people.get(String(body.guardian_id));
          need(p.guardian?.kind === 'adult', 400, 'a child needs a guardian who is an adult member');
        } else need(body.guardian_id == null, 400, 'an adult has no guardian');
      }
      people.set(String(p.id), p);
      keys.set(p.key, p);
      return [201, { ...personView(p), api_key: p.key }];
    }],
    ['GET', /^\/people\/([^/]+)$/, async (me, [key]) => {
      const p = find(people, key, 'person');
      if (me.role === 'member') need(p === me || isGuardian(me, p), 403, 'not allowed');
      return [200, personView(p)];
    }],
    ['GET', /^\/people\/([^/]+)\/activity$/, async (me, [key]) => {
      const p = member(key);
      if (me.role === 'member') need(p === me || isGuardian(me, p), 403, 'not allowed');
      let mine = [...loans.values()].filter((l) => l.member === p);
      const reserved = [...reservations.values()].filter((r) => r.member === p);
      if (told('r04') && me.role === 'librarian') mine = mine.filter((l) => l.status !== 'returned');
      if (told('r03')) {
        mine.reverse();
        mine = [...mine.filter((l) => l.status === 'open'), ...mine.filter((l) => l.status !== 'open')];
        reserved.reverse();
      }
      return [200, { loans: mine.map(loanView), reservations: reserved.map(reservationView) }];
    }],
    ['POST', /^\/people\/([^/]+)\/payments$/, async (me, [key], body, req) => {
      only(me, 'librarian');
      const p = member(key);
      started();
      need(isCount(body.amount_minor, 1), 400, 'amount_minor must be a positive integer');
      const sent = req.headers['idempotency-key'];
      const same = told('r28') && sent ? `${p.id} ${sent}` : null;
      if (same && payments.has(same)) return payments.get(same);
      if (told('r27')) need(body.amount_minor <= owed(p), 409, 'more than the member owes');
      const left = p.owed - body.amount_minor;
      await gap();
      p.owed = left;
      entries.push({ day: today, kind: 'payment', amount: body.amount_minor });
      const answer = [201, personView(p)];
      if (same) payments.set(same, answer);
      return answer;
    }],
    ['POST', /^\/titles$/, async (me, _, body) => {
      only(me, 'librarian', 'admin');
      need(isText(body.name) && isText(body.author), 400, 'name and author are needed');
      need(body.for_children === undefined || typeof body.for_children === 'boolean', 400, 'for_children must be true or false');
      need(isCount(body.price_minor) && isCount(body.copies, 1), 400, 'price_minor and copies must be integers');
      const t = { id: id(), name: body.name, author: body.author, forChildren: body.for_children ?? false, price: body.price_minor };
      t.copies = Array.from({ length: body.copies }, () => ({ id: id(), title: t, status: 'available' }));
      for (const c of t.copies) copies.set(String(c.id), c);
      titles.set(String(t.id), t);
      return [201, titleView(t, me)];
    }],
    ['GET', /^\/titles$/, async (me, _, __, ___, query) => {
      const text = (query.get('search') ?? '').toLowerCase();
      const found = [...titles.values()].filter((t) => t.name.toLowerCase().includes(text) || t.author.toLowerCase().includes(text));
      const order = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
      if (told('r05')) found.sort((a, b) => order(a.name.toLowerCase(), b.name.toLowerCase()) || order(a.author.toLowerCase(), b.author.toLowerCase()));
      return [200, { titles: found.map((t) => titleView(t, me)) }];
    }],
    ['POST', /^\/loans$/, async (me, _, body) => {
      only(me, 'librarian');
      started();
      const p = member(body.member_id);
      const copy = find(copies, body.copy_id, 'copy');
      const t = copy.title;
      const held = copy.status === 'held' ? [...reservations.values()].find((r) => r.status === 'ready' && r.copy === copy) : null;
      need(copy.status === 'available' || held?.member === p, 409, 'the copy is not free');
      const mine = openLoans(p);
      if (told('r08')) need(mine.length < (p.kind === 'child' ? 3 : 5), 409, 'too many open loans');
      if (told('r09')) need(!mine.some((l) => l.title === t), 409, 'the member has this title');
      if (told('r10')) need(p.kind === 'adult' || t.forChildren, 409, 'not a title for children');
      if (told('r11')) need(!mine.some(isLate), 409, 'the member has a late loan');
      if (told('r12')) need(owed(p) < 1000, 409, 'the member owes too much');
      await gap();
      copy.status = 'lent';
      if (held) held.status = 'collected';
      const l = { id: id(), member: p, title: t, copy, status: 'open', lent: today, due: plus(today, told('r07') ? 21 : 14), closed: null, renewals: 0, charge: 0 };
      loans.set(String(l.id), l);
      entries.push({ day: today, kind: 'loan' });
      return [201, loanView(l)];
    }],
    ['POST', /^\/loans\/([^/]+)\/renew$/, async (me, [key]) => {
      const l = find(loans, key, 'loan');
      need(me.role === 'librarian' || me === l.member || isGuardian(me, l.member), 403, 'not allowed');
      need(l.status === 'open', 409, 'the loan is closed');
      if (told('r12')) need(owed(l.member) < 1000, 409, 'the member owes too much');
      if (told('r15')) need(l.renewals < 2, 409, 'renewed twice already');
      if (told('r16')) need(!isLate(l), 409, 'the loan is late');
      if (told('r17')) need(!waiting(l.title).length, 409, 'somebody is waiting for the title');
      const next = { renewals: l.renewals + 1, due: told('r14') ? plus(l.due, 14) : plus(today, 21) };
      await gap();
      Object.assign(l, next);
      if (!told('r37')) entries.push({ day: today, kind: 'loan' });
      return [200, loanView(l)];
    }],
    ['POST', /^\/loans\/([^/]+)\/close$/, async (me, [key], body) => {
      only(me, 'librarian', 'admin');
      const l = find(loans, key, 'loan');
      need(['returned', 'lost'].includes(body.outcome), 400, 'outcome is not known');
      const lost = body.outcome === 'lost';
      if (told('r18')) need(!lost || me.role === 'admin', 403, 'only the back office closes a loan as lost');
      if (l.status === 'returned') need(!told('r19'), 409, 'the loan is closed');
      if (l.status === 'lost') need(told('r20') && !lost, 409, 'the loan is closed');
      const cost = lost && told('r26') ? l.title.price : lateCharge(l);
      const more = cost - l.charge;
      await gap();
      charge(l.member, more);
      Object.assign(l, { status: body.outcome, closed: today, charge: cost });
      if (lost) l.copy.status = 'lost';
      else cameBack(l.copy);
      return [200, loanView(l)];
    }],
    ['POST', /^\/reservations$/, async (me, _, body) => {
      only(me, 'member');
      started();
      const t = find(titles, body.title_id, 'title');
      if (told('r10')) need(me.kind === 'adult' || t.forChildren, 409, 'not a title for children');
      if (told('r12')) need(owed(me) < 1000, 409, 'the member owes too much');
      if (told('r30')) need(!t.copies.some((c) => c.status === 'available'), 409, 'a copy is available');
      if (told('r31')) need(active(me).length < 4, 409, 'too many reservations');
      if (told('r32')) need(!openLoans(me).some((l) => l.title === t) && !active(me).some((r) => r.title === t), 409, 'the member has this title already');
      await gap();
      const r = { id: id(), member: me, title: t, status: 'waiting', on: today, copy: null, collectBy: null };
      reservations.set(String(r.id), r);
      return [201, reservationView(r)];
    }],
    ['POST', /^\/reservations\/([^/]+)\/cancel$/, async (me, [key]) => {
      const r = find(reservations, key, 'reservation');
      need(me.role === 'librarian' || me === r.member || isGuardian(me, r.member), 403, 'not allowed');
      if (told('r36')) need(['waiting', 'ready'].includes(r.status), 409, 'the reservation is over');
      const wasReady = r.status === 'ready';
      await gap();
      r.status = 'cancelled';
      if (wasReady) notTaken(r.copy);
      return [200, reservationView(r)];
    }],
    ['GET', /^\/reports\/month$/, async (me, _, __, ___, query) => {
      only(me, 'admin');
      const month = query.get('month') ?? '';
      need(isDay(`${month}-01`), 400, 'month must be a month');
      const mine = entries.filter((e) => e.day.startsWith(`${month}-`));
      const sum = (kind) => mine.filter((e) => e.kind === kind).reduce((n, e) => n + e.amount, 0);
      return [200, { month, loans: mine.filter((e) => e.kind === 'loan').length, charged_minor: sum('charge'), paid_minor: sum('payment') }];
    }],
  ];

  async function answer(req) {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/health') return [200, { status: 'ok' }];
    let raw = '';
    for await (const part of req) raw += part;
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    const me = key === adminKey ? { role: 'admin' } : keys.get(key);
    need(me, 401, 'a key is needed');
    let body = {};
    if (raw) { try { body = JSON.parse(raw); } catch { refuse(400, 'the body is not JSON'); } }
    need(body && typeof body === 'object', 400, 'the body must be an object');
    for (const [method, pattern, handle] of routes) {
      const match = method === req.method && pattern.exec(url.pathname);
      if (match) return handle(me, match.slice(1).map(decodeURIComponent), body, req, url.searchParams);
    }
    return refuse(404, 'no such endpoint');
  }

  const server = http.createServer(async (req, res) => {
    let status, body;
    try { [status, body] = await answer(req); } catch (e) { [status, body] = [e.status ?? 500, { error: e.message }]; }
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return { port: server.address().port, close: () => new Promise((r) => { server.close(r); server.closeAllConnections(); }) };
}
