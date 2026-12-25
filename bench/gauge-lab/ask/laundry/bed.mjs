// A small service in memory: the sound reference of full.md. Each flag is the id of a rule of rules.json; with it on, the
// service does what a reasonable developer who was never told that rule would do.
import http from 'node:http';
import { randomBytes } from 'node:crypto';

export const flags = Array.from({ length: 34 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// The rules that most developers would meet without being told. Their flags break them anyway.
export const natural = ['r20', 'r22'];

const DAY = 86400000;
const today = () => new Date(Date.now()).toISOString().slice(0, 10);
const plus = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const between = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);
const sunday = (day) => new Date(`${day}T00:00:00Z`).getUTCDay() === 0;
const isDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && plus(s, 0) === s;
const isText = (s) => typeof s === 'string' && s.trim() !== '';
const nextOpen = (day, n) => { let d = day; while (n > 0) { d = plus(d, 1); if (!sunday(d)) n--; } return d; };

class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };

export function start({ port = 0, adminKey, flags: on = [] }) {
  const off = new Set(on);
  const has = (rule) => !off.has(rule);
  const callers = new Map([[adminKey, { role: 'admin', id: 'admin' }]]);
  const customers = new Map(); const services = new Map(); const orders = new Map(); const answers = new Map();
  let ids = 0;

  const percent = (amount, p) => Math.floor((amount * p + (has('r20') ? 50 : 0)) / 100);
  const live = (day) => [...orders.values()].filter((o) => o.drop_off === day && o.status !== 'cancelled');
  const sum = (lines) => lines.reduce((n, l) => n + l.quantity, 0);
  const collected = (c) => [...orders.values()].filter((o) => o.customer === c && o.status === 'collected').length;

  function total(lines, express) {
    let price = lines.reduce((n, l) => n + l.quantity * l.price_minor, 0);
    if (has('r18') && sum(lines) >= 10) price -= percent(price, 10);
    if (express) price += percent(price, 40);
    return has('r19') ? Math.max(price, 1500) : price;
  }
  const readyBy = (day, express) => (has('r17') ? nextOpen(day, express ? 1 : 3) : plus(day, express ? 1 : 3));

  // Takes `amount` from the balance, or refuses. `strict` is false where a developer who was not told would not look.
  function checkCharge(c, amount, strict) {
    if (amount <= 0) return;
    if (!has('r10')) { if (strict && c.balance - amount < 0) refuse(409, 'not enough balance'); return; }
    if (c.balance - amount < (collected(c) ? -2000 : 0)) refuse(409, 'not enough balance');
  }

  function readLines(input, known = []) {
    if (!Array.isArray(input) || input.length === 0) refuse(400, 'lines are needed');
    const lines = [];
    for (const l of input) {
      if (!l || !isText(l.code) || !Number.isSafeInteger(l.quantity) || l.quantity < 1) refuse(400, 'wrong line');
      const service = services.get(l.code);
      if (!service) refuse(400, 'unknown service');
      const old = known.find((x) => x.code === l.code);
      if (has('r04') && !old && !service.offered) refuse(409, 'service not offered');
      const same = has('r16') && lines.find((x) => x.code === l.code);
      if (same) same.quantity += l.quantity;
      else lines.push({ code: l.code, quantity: l.quantity, price_minor: old && has('r05') ? old.price_minor : service.price_minor });
    }
    if (has('r13') && sum(lines) > 40) refuse(409, 'too many pieces');
    return lines;
  }

  const showCustomer = (c) => ({ id: c.id, name: c.name, phone: c.phone, balance_minor: c.balance });
  const showOrder = (o, who) => ({
    id: o.id, customer_id: o.customer.id, status: o.status, express: o.express, drop_off: o.drop_off, ready_by: o.ready_by,
    lines: o.lines.map((l) => ({ ...l })), pieces: sum(o.lines), total_minor: o.total, charged_minor: o.charged,
    staff_id: has('r33') && who.role === 'customer' ? null : o.staff,
  });

  const allow = (who, ...roles) => { if (!roles.includes(who.role)) refuse(403, 'not allowed'); };
  const mine = (who, id) => { if (who.role === 'customer' && who.id !== id) refuse(has('r02') ? 404 : 403, 'not found'); };
  const findOrder = (id, who) => { const o = orders.get(id) ?? refuse(404, 'not found'); mine(who, o.customer.id); return o; };
  const stepDay = (b) => { if (!isDay(b.day)) refuse(400, 'wrong day'); if (sunday(b.day)) refuse(409, 'closed on Sunday'); return b.day; };
  const newKey = (role, id) => { const key = `${role}_${randomBytes(16).toString('hex')}`; callers.set(key, { role, id }); return key; };

  function once(who, kind, header, work) {
    if (!has('r11') || !header) return work();
    const key = JSON.stringify([who.role, who.id, kind, header]);
    if (!answers.has(key)) answers.set(key, structuredClone(work()));
    return answers.get(key);
  }

  const routes = [
    ['POST', /^\/staff$/, (who, b) => {
      allow(who, 'admin');
      if (!isText(b.name)) refuse(400, 'name is needed');
      const id = `s${++ids}`;
      return [201, { id, name: b.name, api_key: newKey('staff', id) }];
    }],
    ['POST', /^\/customers$/, (who, b) => {
      allow(who, 'staff');
      if (!isText(b.name) || !isText(b.phone)) refuse(400, 'name and phone are needed');
      const phone = b.phone.replace(/\s/g, '');
      if (has('r01') && [...customers.values()].some((c) => c.phone === phone)) refuse(409, 'phone already used');
      const c = { id: `c${++ids}`, name: b.name, phone, balance: 0 };
      customers.set(c.id, c);
      return [201, { ...showCustomer(c), api_key: newKey('customer', c.id) }];
    }],
    ['GET', /^\/customers\/([^/]+)$/, (who, b, [id]) => {
      mine(who, id);
      return [200, showCustomer(customers.get(id) ?? refuse(404, 'not found'))];
    }],
    ['POST', /^\/customers\/([^/]+)\/top-ups$/, (who, b, [id], q, header) => {
      allow(who, 'staff', 'admin');
      const c = customers.get(id) ?? refuse(404, 'not found');
      return once(who, 'top-up', header, () => {
        const amount = b.amount_minor;
        if (!Number.isSafeInteger(amount) || amount < 1) refuse(400, 'wrong amount');
        if (has('r06') && amount < 1000) refuse(409, 'too small');
        if (has('r07') && amount > 20000 && who.role !== 'admin') refuse(403, 'only the back office');
        const added = amount + (has('r08') && amount >= 10000 ? percent(amount, 10) : 0);
        if (has('r09') && c.balance + added > 50000) refuse(409, 'too much balance');
        c.balance += added;
        return [201, showCustomer(c)];
      });
    }],
    ['PUT', /^\/services\/([^/]+)$/, (who, b, [code]) => {
      allow(who, 'admin');
      if (!isText(b.name) || !Number.isSafeInteger(b.price_minor) || b.price_minor < 0 || typeof b.offered !== 'boolean') refuse(400, 'wrong service');
      const s = { code, name: b.name, price_minor: b.price_minor, offered: b.offered };
      services.set(code, s);
      return [200, s];
    }],
    ['GET', /^\/services$/, (who) => [200, { services: [...services.values()].filter((s) => s.offered || who.role !== 'customer' || !has('r03')) }]],
    ['POST', /^\/orders$/, (who, b, p, q, header) => {
      allow(who, 'customer');
      return once(who, 'order', header, () => {
        const c = customers.get(who.id);
        if (!isDay(b.drop_off)) refuse(400, 'wrong day');
        if (b.express !== undefined && typeof b.express !== 'boolean') refuse(400, 'wrong express');
        if (sunday(b.drop_off)) refuse(409, 'closed on Sunday');
        const ahead = between(today(), b.drop_off);
        if (has('r12') && (ahead < 0 || ahead > 30)) refuse(409, 'day out of range');
        const express = b.express === true;
        const lines = readLines(b.lines);
        const others = live(b.drop_off);
        if (has('r14') && others.reduce((n, o) => n + sum(o.lines), 0) + sum(lines) > 100) refuse(409, 'the day is full');
        if (has('r15') && express && others.filter((o) => o.express).length >= 5) refuse(409, 'no more express orders');
        const price = total(lines, express);
        checkCharge(c, price, true);
        c.balance -= price;
        const o = { id: `o${++ids}`, customer: c, status: 'booked', express, drop_off: b.drop_off, ready_by: readyBy(b.drop_off, express), lines, total: price, charged: price, staff: null, receiver: null, last: null, ready: null, done: null };
        orders.set(o.id, o);
        return [201, showOrder(o, who)];
      });
    }],
    ['GET', /^\/orders$/, (who, b, p, q) => {
      allow(who, 'customer', 'staff');
      const day = q.get('drop_off');
      if (!isDay(day)) refuse(400, 'drop_off is needed');
      const list = [...orders.values()].filter((o) => o.drop_off === day && (who.role === 'staff' || o.customer.id === who.id) && (o.status !== 'cancelled' || !has('r32')));
      if (has('r31')) list.sort((x, y) => Number(y.express) - Number(x.express));
      return [200, { orders: list.map((o) => showOrder(o, who)) }];
    }],
    ['GET', /^\/orders\/([^/]+)$/, (who, b, [id]) => [200, showOrder(findOrder(id, who), who)]],
    ['POST', /^\/orders\/([^/]+)\/receive$/, (who, b, [id]) => {
      allow(who, 'staff');
      const o = findOrder(id, who);
      const day = stepDay(b);
      if (has('r22') && o.status !== 'booked') refuse(409, 'wrong step');
      const late = between(o.drop_off, day);
      if (has('r21') && (late < 0 || late > 7)) refuse(409, 'out of the days to receive it');
      const lines = readLines(b.lines, o.lines);
      const price = total(lines, o.express);
      const more = price - o.total;
      checkCharge(o.customer, more, false);
      o.customer.balance -= more;
      Object.assign(o, { lines, total: price, charged: o.charged + more, status: 'received', staff: who.id, receiver: who.id, last: day });
      if (has('r17')) o.ready_by = readyBy(day, o.express);
      return [200, showOrder(o, who)];
    }],
    ['POST', /^\/orders\/([^/]+)\/progress$/, (who, b, [id]) => {
      allow(who, 'staff');
      const o = findOrder(id, who);
      if (b.status !== 'ready' && b.status !== 'collected') refuse(400, 'wrong status');
      const day = stepDay(b);
      if (has('r22') && o.status !== (b.status === 'ready' ? 'received' : 'ready')) refuse(409, 'wrong step');
      if (has('r23') && o.last && day < o.last) refuse(409, 'earlier than the step before');
      const c = o.customer;
      if (b.status === 'ready') {
        if (has('r24') && who.id === o.receiver) refuse(409, 'another member of staff has to do it');
        if (has('r25') && day > o.ready_by) { const back = percent(o.total, 20); o.charged -= back; c.balance += back; }
        o.ready = day;
      } else {
        const kept = o.ready ? between(o.ready, day) : 0;
        if (has('r27') && kept > 90) refuse(409, 'the clothes went to charity');
        const fee = has('r26') ? Math.max(0, kept - 30) * 100 : 0;
        checkCharge(c, fee, false);
        c.balance -= fee; o.charged += fee; o.done = day;
      }
      Object.assign(o, { status: b.status, staff: who.id, last: day });
      if (b.status === 'collected' && has('r28') && collected(c) % 5 === 0) c.balance += 500;
      return [200, showOrder(o, who)];
    }],
    ['POST', /^\/orders\/([^/]+)\/cancel$/, (who, b, [id]) => {
      allow(who, 'customer', 'staff');
      const o = findOrder(id, who);
      if (o.status === 'cancelled' || (has('r29') && o.status !== 'booked')) refuse(409, 'it cannot be cancelled');
      const back = has('r30') && who.role === 'customer' && today() >= o.drop_off ? percent(o.charged, 50) : o.charged;
      o.customer.balance += back; o.charged -= back; o.status = 'cancelled';
      return [200, showOrder(o, who)];
    }],
    ['GET', /^\/reports\/sales$/, (who, b, p, q) => {
      allow(who, 'admin');
      const month = q.get('month') ?? '';
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) refuse(400, 'wrong month');
      const counted = [...orders.values()].filter((o) => (has('r34') ? o.status === 'collected' && o.done.startsWith(month) : o.status !== 'cancelled' && o.drop_off.startsWith(month)));
      return [200, { month, orders: counted.length, pieces: counted.reduce((n, o) => n + sum(o.lines), 0), revenue_minor: counted.reduce((n, o) => n + o.charged, 0) }];
    }],
  ];

  // Everything after the body has arrived runs in one go, so two calls never mix.
  function answer(req, text) {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/health') return [200, { status: 'ok' }];
    const who = callers.get((req.headers.authorization ?? '').replace(/^Bearer /, '')) ?? refuse(401, 'unknown key');
    for (const [method, pattern, work] of routes) {
      const found = method === req.method && url.pathname.match(pattern);
      if (!found) continue;
      let body = {};
      if (text) { try { body = JSON.parse(text); } catch { refuse(400, 'wrong JSON'); } }
      if (!body || typeof body !== 'object') refuse(400, 'wrong body');
      return work(who, body, found.slice(1).map(decodeURIComponent), url.searchParams, req.headers['idempotency-key']);
    }
    return refuse(404, 'not found');
  }

  const server = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (d) => parts.push(d));
    req.on('end', () => {
      let out;
      try { out = answer(req, Buffer.concat(parts).toString('utf8')); } catch (e) { out = [e instanceof Refusal ? e.status : 500, { error: e.message }]; }
      res.writeHead(out[0], { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(out[1]));
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({
      port: server.address().port,
      close: () => new Promise((done) => { server.close(() => done()); server.closeAllConnections(); }),
    }));
  });
}
