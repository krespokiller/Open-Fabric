// A small theatre service in memory: the sound reference of full.md. Each flag breaks one rule of rules.json.
import http from 'node:http';
import { randomBytes } from 'node:crypto';

export const flags = Array.from({ length: 38 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// Rules that most developers would meet without being told.
export const natural = ['r04', 'r06', 'r10', 'r22', 'r26', 'r27', 'r33', 'r34', 'r35', 'r38'];

const MIN = 60000, HOUR = 60 * MIN;
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const month = (ms) => new Date(ms).toISOString().slice(0, 7);
class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };
const need = (cond, message, status = 400) => { if (!cond) refuse(status, message); };
const text = (v) => typeof v === 'string' && v.trim() !== '';
const whole = (v) => Number.isSafeInteger(v);

export async function start({ port, adminKey, flags: on = new Set() }) {
  const off = new Set(on); // the rules that are switched off
  const rule = (id) => !off.has(id);
  const people = new Map(), keys = new Map(), shows = new Map(), orders = new Map(), codes = new Map();
  const topUps = new Map(), sent = new Map();
  let last = 0;
  const nextId = () => ++last;

  const personView = (p) => ({ id: p.id, name: p.name, role: p.role, friend: p.role === 'customer' ? p.friend : null, balance_minor: p.role === 'customer' ? p.balance : null });
  const showView = (s) => ({ id: s.id, title: s.title, starts_at: iso(s.starts), on_sale_at: iso(s.onSale), status: s.status, seats_free: [...s.seats.values()].filter((x) => x.status === 'free').length });
  const orderView = (o, who) => {
    const blind = who.role === 'usher' && rule('r29');
    return { id: o.id, customer_id: o.customer.id, performance_id: o.show.id, status: o.status, seats: o.seats, total_minor: blind ? null : o.total, held_until: iso(o.until), refund_minor: blind ? null : o.refund, tickets: o.tickets.map(({ seat, code, used }) => ({ seat, code, used })) };
  };
  const release = (o) => { for (const n of o.seats) o.show.seats.get(n).status = 'free'; };
  const expire = (now) => {
    if (!rule('r15')) return;
    for (const o of orders.values()) if (o.status === 'held' && now >= o.until) { o.status = 'expired'; release(o); }
  };
  const share = (o, now) => (o.show.starts - now >= 72 * HOUR ? o.total : Math.floor(o.total / 2));
  const endOrder = (o, refund) => {
    if (o.status === 'paid') { o.refund = refund; o.customer.balance += refund; }
    o.status = 'cancelled';
    if (rule('r26')) release(o);
  };
  const find = (map, id, what) => map.get(Number(id)) ?? refuse(404, `${what} not found`);
  const ownOrder = (id, who) => {
    const o = find(orders, id, 'order');
    if (who.role === 'customer' && o.customer !== who) refuse(rule('r30') ? 404 : 403, rule('r30') ? 'order not found' : 'not your order');
    return o;
  };
  const lonely = (show, wanted) => {
    const free = (seat, taken) => seat && seat.status === 'free' && !taken.has(seat.name);
    const alone = (seat, taken) => free(seat, taken) && ![seat.number - 1, seat.number + 1].some((n) => free(show.seats.get(seat.row + n), taken));
    const none = new Set(), after = new Set(wanted);
    return [...show.seats.values()].some((seat) => alone(seat, after) && !alone(seat, none));
  };

  const routes = [
    ['POST', /^\/people$/, ['admin'], ({ body }) => {
      need(text(body.name) && ['usher', 'customer'].includes(body.role), 'name and role are needed');
      need(body.friend === undefined || typeof body.friend === 'boolean', 'friend has to be true or false');
      const p = { id: nextId(), name: body.name, role: body.role, friend: body.friend === true, balance: 0 };
      const key = randomBytes(18).toString('hex');
      people.set(p.id, p); keys.set(key, p);
      return [201, { ...personView(p), api_key: key }];
    }],
    ['GET', /^\/people\/([^/]+)$/, ['admin', 'customer', 'usher'], ({ id, who }) => {
      need(who.role === 'admin' || String(who.id) === id, 'not allowed', 403);
      return [200, personView(find(people, id, 'person'))];
    }],
    ['POST', /^\/people\/([^/]+)\/top-ups$/, ['admin'], ({ id, body, idem }) => {
      const p = find(people, id, 'person');
      need(p.role === 'customer', 'only customers have a balance');
      const mark = `${p.id} ${idem}`;
      if (idem && rule('r21') && topUps.has(mark)) return [200, topUps.get(mark)];
      need(whole(body.amount_minor) && body.amount_minor >= (rule('r19') ? 500 : 1), 'the amount is too small');
      need(!rule('r20') || p.balance + body.amount_minor <= 100000, 'the balance would be too high', 409);
      p.balance += body.amount_minor;
      const done = { id: nextId(), customer_id: p.id, amount_minor: body.amount_minor, balance_minor: p.balance };
      if (idem) topUps.set(mark, done);
      return [201, done];
    }],
    ['POST', /^\/performances$/, ['admin'], ({ body, now }) => {
      const starts = Date.parse(body.starts_at), onSale = Date.parse(body.on_sale_at);
      need(text(body.title) && !Number.isNaN(starts) && !Number.isNaN(onSale), 'title, starts_at and on_sale_at are needed');
      need(Array.isArray(body.rows) && body.rows.length, 'rows are needed');
      need(body.rows.every((r) => text(r?.row) && whole(r.seats) && r.seats > 0 && whole(r.price_minor) && r.price_minor >= 0), 'a row is wrong');
      need(new Set(body.rows.map((r) => r.row)).size === body.rows.length, 'a row is repeated');
      need(!rule('r01') || starts > now, 'it has to start in the future');
      need(!rule('r02') || ![...shows.values()].some((s) => s.status === 'scheduled' && Math.abs(s.starts - starts) < 3 * HOUR), 'too close to another performance', 409);
      const seats = new Map();
      for (const r of body.rows) for (let n = 1; n <= r.seats; n++) seats.set(r.row + n, { name: r.row + n, row: r.row, number: n, price: r.price_minor, status: 'free' });
      const s = { id: nextId(), title: body.title, starts, onSale, status: 'scheduled', seats };
      shows.set(s.id, s);
      return [201, showView(s)];
    }],
    ['GET', /^\/performances$/, ['admin', 'customer', 'usher'], ({ now }) => {
      const list = [...shows.values()].filter((s) => (!rule('r05') || s.starts > now) && (rule('r06') || s.status !== 'cancelled'));
      if (rule('r04')) list.sort((a, b) => a.starts - b.starts);
      return [200, { performances: list.map(showView) }];
    }],
    ['GET', /^\/performances\/([^/]+)\/seats$/, ['admin', 'customer', 'usher'], ({ id }) => {
      const list = [...find(shows, id, 'performance').seats.values()];
      if (!rule('r07')) list.sort((a, b) => (a.name < b.name ? -1 : 1));
      return [200, { seats: list.map((x) => ({ seat: x.name, status: x.status, price_minor: x.price })) }];
    }],
    ['POST', /^\/performances\/([^/]+)\/cancel$/, ['admin'], ({ id, now }) => {
      const s = find(shows, id, 'performance');
      if (s.status === 'cancelled') { need(rule('r28'), 'already cancelled', 409); return [200, showView(s)]; }
      need(!rule('r03') || s.starts > now, 'it has already started', 409);
      s.status = 'cancelled';
      for (const o of orders.values()) if (o.show === s && ['held', 'paid'].includes(o.status)) endOrder(o, rule('r27') ? o.total : share(o, now));
      return [200, showView(s)];
    }],
    ['POST', /^\/orders$/, ['customer'], ({ who, body, now, idem }) => {
      const mark = `${who.id} ${idem}`;
      if (idem && rule('r16') && sent.has(mark)) return [200, orderView(sent.get(mark), who)];
      need(Array.isArray(body.seats) && body.seats.length && new Set(body.seats).size === body.seats.length, 'seats are needed, none repeated');
      const s = find(shows, body.performance_id, 'performance');
      need(body.seats.every((n) => s.seats.has(n)), 'there is no such seat');
      need(s.status === 'scheduled', 'the performance is cancelled', 409);
      need(now >= s.onSale - (who.friend && rule('r08') ? 48 * HOUR : 0), 'not on sale yet', 409);
      need(!rule('r09') || now < s.starts, 'it has already started', 409);
      const mine = [...orders.values()].filter((o) => o.customer === who);
      need(!rule('r12') || !mine.some((o) => o.status === 'held'), 'there is an order to pay first', 409);
      const wanted = rule('r10') ? body.seats : body.seats.filter((n) => s.seats.get(n).status === 'free');
      need(wanted.length && wanted.every((n) => s.seats.get(n).status === 'free'), 'a seat is not free', 409);
      const had = mine.filter((o) => o.show === s && ['held', 'paid'].includes(o.status)).reduce((n, o) => n + o.seats.length, 0);
      need(!rule('r11') || had + wanted.length <= 8, 'too many seats', 409);
      need(!rule('r13') || !lonely(s, wanted), 'it leaves a seat alone', 409);
      const prices = wanted.map((n) => s.seats.get(n).price), full = prices.reduce((a, b) => a + b, 0);
      let total = full;
      if (who.friend && (wanted.length <= 4 || !rule('r18'))) total = rule('r17') ? prices.reduce((sum, p) => sum + Math.floor((p * 9 + 5) / 10), 0) : Math.floor((full * 9 + 5) / 10);
      const o = { id: nextId(), customer: who, show: s, status: 'held', seats: [...wanted], total, until: now + (rule('r14') ? 10 : 15) * MIN, refund: 0, tickets: [], paidAt: null };
      for (const n of wanted) s.seats.get(n).status = 'held';
      orders.set(o.id, o);
      if (idem) sent.set(mark, o);
      return [201, orderView(o, who)];
    }],
    ['GET', /^\/orders\/([^/]+)$/, ['admin', 'customer', 'usher'], ({ id, who }) => [200, orderView(ownOrder(id, who), who)]],
    ['POST', /^\/orders\/([^/]+)\/pay$/, ['customer'], ({ id, who, now }) => {
      const o = ownOrder(id, who);
      if (o.status === 'paid' && rule('r23')) return [200, orderView(o, who)];
      need(o.status === 'held', `the order is ${o.status}`, 409);
      need(!rule('r09') || now < o.show.starts, 'it has already started', 409);
      need(!rule('r22') || who.balance >= o.total, 'the balance is too low', 409);
      who.balance -= o.total;
      o.status = 'paid'; o.paidAt = now;
      for (const n of o.seats) {
        const t = { seat: n, code: randomBytes(9).toString('hex'), used: false, order: o };
        o.show.seats.get(n).status = 'sold';
        o.tickets.push(t); codes.set(t.code, t);
      }
      return [200, orderView(o, who)];
    }],
    ['POST', /^\/orders\/([^/]+)\/cancel$/, ['customer'], ({ id, who, now }) => {
      const o = ownOrder(id, who);
      if (o.status === 'cancelled' && rule('r28')) return [200, orderView(o, who)];
      need(['held', 'paid'].includes(o.status), `the order is ${o.status}`, 409);
      need(o.status === 'held' || !rule('r25') || o.show.starts - now >= 24 * HOUR, 'too late to cancel', 409);
      endOrder(o, rule('r24') ? share(o, now) : o.total);
      return [200, orderView(o, who)];
    }],
    ['POST', /^\/performances\/([^/]+)\/entries$/, ['usher'], ({ id, body, now }) => {
      const s = find(shows, id, 'performance');
      need(text(body.code), 'code is needed');
      const t = codes.get(body.code) ?? refuse(404, 'no such ticket');
      need(!rule('r34') || t.order.show === s, 'the ticket is for another performance', 409);
      need(!rule('r35') || t.order.status === 'paid', 'the order is cancelled', 409);
      need(!rule('r31') || now >= s.starts - 45 * MIN, 'the door is not open yet', 409);
      need(!rule('r32') || now < s.starts + 20 * MIN, 'the door is closed', 409);
      need(!rule('r33') || !t.used, 'the ticket was already used', 409);
      t.used = true;
      return [200, { seat: t.seat, customer_name: t.order.customer.name, entered_at: iso(now) }];
    }],
    ['GET', /^\/reports\/sales$/, ['admin'], ({ query, now }) => {
      const m = query.get('month');
      need(/^\d{4}-(0[1-9]|1[0-2])$/.test(m ?? ''), 'month is wrong');
      const all = [...orders.values()].filter((o) => o.paidAt !== null && month(rule('r36') ? o.show.starts : o.paidAt) === m && (rule('r38') || o.show.starts <= now));
      const paid = all.filter((o) => o.status === 'paid'), tickets = paid.flatMap((o) => o.tickets);
      return [200, { month: m, tickets_sold: tickets.length, tickets_used: tickets.filter((t) => t.used).length, income_minor: (rule('r37') ? all : paid).reduce((n, o) => n + o.total - o.refund, 0) }];
    }],
  ];

  function answer(req, raw) {
    const url = new URL(req.url, 'http://service');
    if (url.pathname === '/health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    const who = key === adminKey ? { role: 'admin' } : keys.get(key);
    need(who, 'a key is needed', 401);
    for (const [method, path, roles, act] of routes) {
      const hit = method === req.method && path.exec(url.pathname);
      if (!hit) continue;
      need(roles.includes(who.role), 'not allowed', 403);
      let body = {};
      if (raw) { try { body = JSON.parse(raw); } catch { refuse(400, 'the body is not JSON'); } }
      need(body && typeof body === 'object', 'the body has to be an object');
      const now = Date.now();
      expire(now);
      return act({ id: hit[1], who, body, now, query: url.searchParams, idem: req.headers['idempotency-key'] });
    }
    return refuse(404, 'not found');
  }

  const server = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', () => {
      let status, body;
      try { [status, body] = answer(req, Buffer.concat(parts).toString('utf8')); } catch (e) { status = e.status ?? 500; body = { error: e.message }; }
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    });
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return { port: server.address().port, close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }) };
}
