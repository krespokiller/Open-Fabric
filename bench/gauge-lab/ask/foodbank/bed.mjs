// A small service in memory that meets the whole of full.md. Each flag breaks the rule of rules.json with the same id.
import http from 'node:http';
import { randomBytes } from 'node:crypto';

export const flags = Array.from({ length: 36 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// Rules that a developer would most likely meet without being told.
export const natural = ['r02', 'r04', 'r08', 'r16', 'r17', 'r22', 'r27', 'r28', 'r32', 'r36'];

const MINUTE = 60000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const monthOf = (ms) => dayOf(ms).slice(0, 7);
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const monthAfter = (m) => { const [y, n] = m.split('-').map(Number); return monthOf(Date.UTC(y, n, 1)); };
const isDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && dayOf(Date.parse(s)) === s;
const isMonth = (s) => typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const whole = (v, min) => Number.isInteger(v) && v >= min;
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

class Refused extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refused(status, message); };
const need = (cond, message) => { if (!cond) refuse(400, message); };

export function start({ port, adminKey, flags: on = new Set() }) {
  const off = (id) => new Set(on).has(id);
  const people = [], products = [], batches = [], sessions = [], orders = [];
  const answers = new Map();
  let last = 0;
  const id = () => ++last;
  const find = (list, value, what) => list.find((x) => String(x.id) === String(value)) ?? refuse(404, `${what} not found`);

  // Points
  const pointsOfMonth = (h, month) => {
    const members = off('r05') ? h.members : h.history.filter((x) => x.from <= month).at(-1).members;
    return 40 + 10 * members;
  };
  const spent = (h, month) => orders.filter((o) => o.household === h && o.month === month && !o.refunded).reduce((n, o) => n + o.points, 0);
  const left = (h, month) => {
    let n = pointsOfMonth(h, month) - spent(h, month);
    if (off('r04')) for (let m = h.since; m < month; m = monthAfter(m)) n += Math.max(0, pointsOfMonth(h, m) - spent(h, m));
    return n;
  };

  // Food
  const good = (b, day) => (off('r08') ? b.best_before > day : b.best_before >= day);
  const giveBack = (o) => { for (const { batch, quantity } of o.taken) batch.left += quantity; o.taken = []; };
  const available = (p) => batches.filter((b) => b.product === p && good(b, dayOf(Date.now()))).reduce((n, b) => n + b.left, 0);

  // Orders that nobody came for
  const missedAt = (s) => s.ends + (off('r33') ? 0 : HOUR);
  const settle = () => {
    for (const o of orders) if (o.status === 'booked' && Date.now() >= missedAt(o.session)) {
      o.status = 'missed';
      if (!off('r34')) giveBack(o);
    }
  };
  const cancel = (o) => {
    o.status = 'cancelled';
    if (!off('r27')) { giveBack(o); o.freed = true; }
    if (!off('r28') && o.session.starts - Date.now() >= 12 * HOUR) o.refunded = true;
  };
  const placesLeft = (s) => s.places - orders.filter((o) => o.session === s && !o.freed).length;
  const contribution = (h, value) => {
    if (!off('r26') && h.members >= 6) return 0;
    let c = Math.floor(value / 10);
    if (!off('r24')) c -= c % 10;
    return off('r25') ? c : Math.min(c, 500);
  };

  const show = {
    person: (h, who) => (h.role === 'volunteer' ? { id: h.id, name: h.name, role: h.role } : {
      id: h.id, name: h.name, role: h.role, members: h.members, valid_until: h.valid_until,
      note: who === h && !off('r03') ? null : h.note,
      points_left: off('r06') ? left(h, monthOf(Date.now())) : Math.max(0, left(h, monthOf(Date.now()))),
    }),
    product: (p) => ({ id: p.id, name: p.name, points: p.points, value_minor: p.value_minor, available: available(p) }),
    batch: (b) => ({ id: b.id, product_id: b.product.id, quantity: b.quantity, best_before: b.best_before }),
    session: (s) => ({ id: s.id, starts_at: iso(s.starts), ends_at: iso(s.ends), places: s.places, places_left: placesLeft(s) }),
    order: (o) => ({
      id: o.id, household_id: o.household.id, session_id: o.session.id, status: o.status,
      items: o.items.map((i) => ({ product_id: i.product.id, quantity: i.quantity })),
      points: o.points, value_minor: o.value_minor, contribution_minor: o.contribution_minor,
    }),
  };

  const checkHousehold = (b) => {
    need(whole(b.members, 1), 'members');
    need(isDay(b.valid_until), 'valid_until');
    need(b.note === undefined || b.note === null || typeof b.note === 'string', 'note');
  };

  // The same person who sends a key again gets the first answer.
  const once = (who, kind, key, make) => {
    if (key === undefined || off('r21')) return make();
    const at = `${kind} ${who.id} ${key}`;
    if (!answers.has(at)) answers.set(at, structuredClone(make()));
    return answers.get(at);
  };

  function book(h, b) {
    need(Array.isArray(b.items) && b.items.length > 0, 'items');
    const s = find(sessions, b.session_id, 'session');
    let items = [];
    for (const line of b.items) {
      need(whole(line?.quantity, 1), 'quantity');
      const product = find(products, line.product_id, 'product');
      const same = off('r20') ? null : items.find((i) => i.product === product);
      if (same) same.quantity += line.quantity; else items.push({ product, quantity: line.quantity });
    }
    if (!off('r19') && items.some((i) => i.quantity > 5)) refuse(409, 'too many units of one product');
    const now = Date.now();
    const day = dayOf(s.starts);
    if (!off('r14') && now < s.starts - 14 * DAY) refuse(409, 'the session is not open yet');
    if (now > s.starts - (off('r15') ? 0 : 24 * HOUR)) refuse(409, 'too late to order');
    if (!off('r01') && day > h.valid_until) refuse(409, 'the household is not valid on that day');
    if (!off('r18') && orders.some((o) => o.household === h && o.status === 'booked')) refuse(409, 'there is a booked order');
    if (!off('r35') && orders.filter((o) => o.household === h && o.status === 'missed' && o.session.starts >= now - 60 * DAY).length >= 2) refuse(409, 'too many missed orders');
    if (!off('r16') && placesLeft(s) < 1) refuse(409, 'the session is full');

    const plan = [];
    const free = (x) => x.left - plan.filter((t) => t.batch === x).reduce((n, t) => n + t.quantity, 0);
    for (const item of items) {
      const usable = batches.filter((x) => x.product === item.product && good(x, day));
      if (!off('r12')) usable.sort((x, y) => byText(x.best_before, y.best_before) || x.id - y.id);
      let wanted = item.quantity;
      for (const batch of usable) {
        const quantity = Math.min(wanted, free(batch));
        if (quantity > 0) { plan.push({ batch, quantity }); wanted -= quantity; }
      }
      if (wanted > 0 && !off('r17')) refuse(409, 'not enough food');
      item.quantity -= wanted;
    }
    items = items.filter((i) => i.quantity > 0);
    if (!items.length) refuse(409, 'not enough food');

    const sum = (field) => items.reduce((n, i) => n + i.quantity * i.product[field], 0);
    const points = sum('points'), value = sum('value_minor');
    const month = off('r13') ? monthOf(now) : monthOf(s.starts);
    if (points > left(h, month)) refuse(409, 'not enough points');
    for (const { batch, quantity } of plan) batch.left -= quantity;
    const o = { id: id(), household: h, session: s, status: 'booked', items, points, value_minor: value, contribution_minor: contribution(h, value), month, taken: plan, freed: false, refunded: false };
    orders.push(o);
    return show.order(o);
  }

  const routes = [
    ['POST', /^\/people$/, ['admin'], 201, ({ body: b }) => {
      need(typeof b.name === 'string' && b.name.trim(), 'name');
      need(['volunteer', 'household'].includes(b.role), 'role');
      const person = { id: id(), name: b.name, role: b.role, key: randomBytes(18).toString('hex') };
      if (b.role === 'household') {
        checkHousehold(b);
        Object.assign(person, { members: b.members, valid_until: b.valid_until, note: b.note ?? null, since: monthOf(Date.now()), history: [{ from: '0000-00', members: b.members }] });
      }
      people.push(person);
      return { ...show.person(person), api_key: person.key };
    }],
    ['GET', /^\/households\/([^/]+)$/, ['household', 'volunteer', 'admin'], 200, ({ who, at }) => {
      if (who.role === 'household' && String(who.id) !== at) refuse(403, 'not yours');
      return show.person(find(people.filter((p) => p.role === 'household'), at, 'household'), who);
    }],
    ['PUT', /^\/households\/([^/]+)$/, ['admin'], 200, ({ at, body: b }) => {
      const h = find(people.filter((p) => p.role === 'household'), at, 'household');
      const next = { members: h.members, valid_until: h.valid_until, note: h.note, ...b };
      checkHousehold(next);
      if (next.members !== h.members) {
        const from = monthAfter(monthOf(Date.now()));
        h.history = [...h.history.filter((x) => x.from < from), { from, members: next.members }];
      }
      Object.assign(h, { members: next.members, valid_until: next.valid_until, note: next.note });
      if (off('r02')) for (const o of orders) if (o.household === h && o.status === 'booked') {
        o.contribution_minor = contribution(h, o.value_minor);
        if (dayOf(o.session.starts) > h.valid_until) cancel(o);
      }
      return show.person(h);
    }],
    ['POST', /^\/products$/, ['admin'], 201, ({ body: b }) => {
      need(typeof b.name === 'string' && b.name.trim(), 'name');
      need(whole(b.points, 0), 'points');
      need(whole(b.value_minor, 0), 'value_minor');
      const p = { id: id(), name: b.name, points: b.points, value_minor: b.value_minor };
      products.push(p);
      return show.product(p);
    }],
    ['GET', /^\/products$/, ['household', 'volunteer', 'admin'], 200, () => {
      const list = [...products];
      if (!off('r09')) list.sort((a, b) => byText(a.name.toLowerCase(), b.name.toLowerCase()) || a.id - b.id);
      return { products: list.map(show.product) };
    }],
    ['POST', /^\/batches$/, ['volunteer'], 201, ({ who, body: b, idem }) => once(who, 'batch', idem, () => {
      need(whole(b.quantity, 1), 'quantity');
      need(isDay(b.best_before), 'best_before');
      const product = find(products, b.product_id, 'product');
      if (!off('r07') && b.best_before < dayOf(Date.now() + 3 * DAY)) refuse(409, 'best_before is too close');
      const batch = { id: id(), product, quantity: b.quantity, left: b.quantity, best_before: b.best_before };
      batches.push(batch);
      return show.batch(batch);
    })],
    ['POST', /^\/sessions$/, ['admin'], 201, ({ body: b }) => {
      const starts = Date.parse(b.starts_at), ends = Date.parse(b.ends_at);
      need(!Number.isNaN(starts) && !Number.isNaN(ends), 'times');
      need(whole(b.places, 1), 'places');
      need(starts > Date.now(), 'the start is not in the future');
      need(ends > starts && dayOf(ends) === dayOf(starts), 'the end');
      if (!off('r10') && sessions.some((s) => starts < s.ends && s.starts < ends)) refuse(409, 'overlaps another session');
      const s = { id: id(), starts, ends, places: b.places };
      sessions.push(s);
      return show.session(s);
    }],
    ['GET', /^\/sessions$/, ['household', 'volunteer', 'admin'], 200, () => {
      const list = [...sessions];
      if (!off('r11')) list.sort((a, b) => a.starts - b.starts);
      return { sessions: list.map(show.session) };
    }],
    ['POST', /^\/orders$/, ['household'], 201, ({ who, body, idem }) => once(who, 'order', idem, () => book(who, body))],
    ['GET', /^\/orders$/, ['household', 'volunteer'], 200, ({ who, query }) => {
      let list;
      if (who.role === 'household') list = orders.filter((o) => o.household === who);
      else {
        need(query.get('session_id'), 'session_id');
        const s = find(sessions, query.get('session_id'), 'session');
        list = orders.filter((o) => o.session === s && (off('r23') || o.status !== 'cancelled'));
      }
      if (off('r22')) list.reverse();
      return { orders: list.map(show.order) };
    }],
    ['POST', /^\/orders\/([^/]+)\/cancel$/, ['household', 'volunteer'], 200, ({ who, at }) => {
      const o = find(orders, at, 'order');
      if (who.role === 'household' && o.household !== who) refuse(403, 'not yours');
      if (o.status === 'cancelled' && !off('r30')) return show.order(o);
      if (o.status !== 'booked') refuse(409, `the order is ${o.status}`);
      if (!off('r29') && Date.now() >= o.session.starts) refuse(409, 'the session has started');
      cancel(o);
      return show.order(o);
    }],
    ['POST', /^\/orders\/([^/]+)\/collect$/, ['volunteer'], 200, ({ at }) => {
      const o = find(orders, at, 'order');
      if (o.status !== 'booked' && !off('r32')) refuse(409, `the order is ${o.status}`);
      if (!off('r31') && Date.now() < o.session.starts) refuse(409, 'the session has not started');
      o.status = 'collected';
      return show.order(o);
    }],
    ['GET', /^\/reports\/monthly$/, ['admin'], 200, ({ query }) => {
      const month = query.get('month');
      need(isMonth(month), 'month');
      const mine = orders.filter((o) => o.month === month);
      const done = mine.filter((o) => o.status === 'collected');
      const sum = (field) => done.reduce((n, o) => n + o[field], 0);
      return {
        month, households: off('r36') ? done.length : new Set(done.map((o) => o.household)).size, orders: done.length,
        missed: mine.filter((o) => o.status === 'missed').length, value_minor: sum('value_minor'), contribution_minor: sum('contribution_minor'),
      };
    }],
  ];

  function handle(method, url, headers, text) {
    const { pathname, searchParams: query } = new URL(url, 'http://localhost');
    if (method === 'GET' && pathname === '/health') return [200, { status: 'ok' }];
    const route = routes.find((r) => r[0] === method && r[1].test(pathname));
    if (!route) refuse(404, 'no such endpoint');
    const [, pattern, roles, status, run] = route;
    const key = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1];
    const who = key === adminKey ? { id: 'admin', role: 'admin' } : people.find((p) => p.key === key);
    if (!key || !who) refuse(401, 'who are you');
    if (!roles.includes(who.role)) refuse(403, 'not for you');
    let body = {};
    if (method !== 'GET' && text) { try { body = JSON.parse(text); } catch { refuse(400, 'not JSON'); } }
    need(body && typeof body === 'object' && !Array.isArray(body), 'body');
    settle();
    return [status, run({ who, body, query, at: decodeURIComponent(pattern.exec(pathname)[1] ?? ''), idem: headers['idempotency-key'] })];
  }

  const server = http.createServer(async (req, res) => {
    let status, out;
    try {
      let text = '';
      req.setEncoding('utf8');
      for await (const part of req) text += part;
      [status, out] = handle(req.method, req.url, req.headers, text);
    } catch (e) {
      [status, out] = [e.status ?? 500, { error: e.message }];
    }
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(out));
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({
      port: server.address().port,
      close: () => new Promise((done) => { server.close(() => done()); server.closeAllConnections(); }),
    }));
  });
}
