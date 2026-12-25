// The sound reference of full.md, in memory, for the second exam (hazards.mjs). Each flag of `flags` is a fault that a tired
// developer or a coding agent leaves there; each one of `sound` is another design that is just as correct.
import http from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

export const flags = [
  // Two steps with a wait between the look and the write
  'book-lock-by-day', 'day-pieces-race', 'day-express-race',
  'top-up-lost', 'top-up-limit-race', 'phone-race', 'phone-unique-as-typed', 'cancel-race', 'cancel-over-receive',
  'receive-over-cancel', 'prize-counts-before', 'prize-counts-after', 'late-refund-race', 'receive-balance-race',
  'book-writes-old-balance', 'cancel-writes-old-balance',
  // The same call again
  'key-race-top-up', 'key-race-order', 'key-with-body', 'key-of-live-order', 'cancel-again-pays', 'receive-cancelled',
  // Whose it is
  'no-key-passes', 'id-is-a-key', 'key-by-prefix', 'body-names-customer', 'body-sets-price',
  'body-sets-balance', 'query-names-customer', 'no-day-lists-all', 'top-up-shows-key',
  // What comes in
  'amount-read-loosely', 'quantity-not-checked', 'charge-before-lines', 'day-rolls-over', 'price-not-checked', 'body-not-checked', 'id-read-loosely', 'text-is-cut', 'text-loses-quotes',
];
export const sound = [
  'codes-422', 'codes-400', 'no-key-403', 'number-ids', 'uuid-ids', 'extra-fields', 'repeat-while-busy-409', 'repeat-is-200',
  'key-with-other-body-422', 'cancel-again-200', 'one-call-per-customer-409', 'unknown-fields-400', 'long-text-400', 'slow',
];

const DAY = 86400000;
const today = () => new Date(Date.now()).toISOString().slice(0, 10);
const time = (day) => { const [y, m, d] = day.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const plus = (day, n) => new Date(time(day) + n * DAY).toISOString().slice(0, 10);
const between = (a, b) => Math.round((time(b) - time(a)) / DAY);
const sunday = (day) => new Date(time(day)).getUTCDay() === 0;
const looksLikeDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isText = (s) => typeof s === 'string' && s.trim() !== '';
const nextOpen = (day, n) => { let d = day; while (n > 0) { d = plus(d, 1); if (!sunday(d)) n--; } return d; };
const percent = (amount, p) => Math.floor((amount * p + 50) / 100);
const sum = (lines) => lines.reduce((n, l) => n + l.quantity, 0);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const gap = () => pause(40);

class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };

// Runs the works that share a name one after the other.
function queues() {
  const last = new Map();
  return (name, work) => {
    const run = (last.get(name) ?? Promise.resolve()).then(work);
    last.set(name, run.catch(() => {}));
    return run;
  };
}

// `wait` is [least, most] ms of a random wait in every answer.
export function start({ port = 0, adminKey, flags: list = [], wait = null }) {
  const on = new Set(list);
  const is = (flag) => on.has(flag);
  for (const flag of list) if (!flags.includes(flag) && !sound.includes(flag)) throw new Error(`unknown flag ${flag}`);
  const callers = new Map([[adminKey, { role: 'admin', id: 'admin' }]]);
  const customers = new Map(); const services = new Map(); const orders = new Map(); const answers = new Map();
  const keys = new Map(); const busy = new Set(); const inLine = queues();
  let ids = 0;
  const slow = is('slow') ? [50, 150] : wait;
  const delay = () => (slow ? pause(randomInt(slow[0], slow[1] + 1)) : null);

  const newId = (letter) => { ids++; return is('uuid-ids') ? randomUUID() : is('number-ids') ? ids : `${letter}${ids}`; };
  const live = (day) => [...orders.values()].filter((o) => o.drop_off === day && o.status !== 'cancelled');
  const collected = (c) => [...orders.values()].filter((o) => o.customer === c && o.status === 'collected').length;
  const readyBy = (day, express) => nextOpen(day, express ? 1 : 3);
  const isDay = (s) => looksLikeDay(s) && (is('day-rolls-over') || (time(s) >= 0 && plus(s, 0) === s));

  function total(lines, express) {
    let price = lines.reduce((n, l) => n + l.quantity * l.price_minor, 0);
    if (sum(lines) >= 10) price -= percent(price, 10);
    if (express) price += percent(price, 40);
    return Math.max(price, 1500);
  }
  function checkCharge(c, amount) {
    if (amount > 0 && c.balance - amount < (collected(c) ? -2000 : 0)) refuse(409, 'not enough balance');
  }
  function text(value, what) {
    if (!isText(value)) refuse(400, `${what} is needed`);
    if (is('long-text-400') && value.length > 200) refuse(400, `${what} is too long`);
    if (is('text-loses-quotes')) return value.replace(/'/g, "''");
    return is('text-is-cut') ? value.slice(0, 255) : value;
  }
  function only(value, ...fields) {
    if (is('unknown-fields-400')) for (const f of Object.keys(value)) if (!fields.includes(f)) refuse(400, `unknown field ${f}`);
  }

  function readLines(input, known = []) {
    if (!Array.isArray(input) || input.length === 0) refuse(400, 'lines are needed');
    const lines = [];
    for (const l of input) {
      if (!l || !isText(l.code)) refuse(400, 'wrong line');
      only(l, 'code', 'quantity');
      if (is('quantity-not-checked') ? typeof l.quantity !== 'number' : !Number.isSafeInteger(l.quantity) || l.quantity < 1) refuse(400, 'wrong quantity');
      const service = services.get(l.code) ?? refuse(400, 'unknown service');
      const old = known.find((x) => x.code === l.code);
      if (!old && !service.offered) refuse(409, 'service not offered');
      const same = lines.find((x) => x.code === l.code);
      if (same) same.quantity += l.quantity;
      else lines.push({ code: l.code, quantity: l.quantity, price_minor: old ? old.price_minor : is('body-sets-price') && l.price_minor ? l.price_minor : service.price_minor });
    }
    if (sum(lines) > 40) refuse(409, 'too many pieces');
    return lines;
  }

  const more = () => (is('extra-fields') ? { created_at: new Date().toISOString(), links: { self: '/' } } : {});
  const showCustomer = (c) => ({ id: c.id, name: c.name, phone: c.phone, balance_minor: c.balance, ...more() });
  const showOrder = (o, who) => ({
    id: o.id, customer_id: o.customer.id, status: o.status, express: o.express, drop_off: o.drop_off, ready_by: o.ready_by,
    lines: o.lines.map((l) => ({ ...l, ...more() })), pieces: sum(o.lines), total_minor: o.total, charged_minor: o.charged,
    staff_id: who.role === 'customer' ? null : o.staff, ...more(),
  });

  const allow = (who, ...roles) => { if (!roles.includes(who.role)) refuse(403, 'not allowed'); };
  const mine = (who, id) => { if (who.role === 'customer' && String(who.id) !== String(id)) refuse(404, 'not found'); };
  const look = (map, id) => map.get(String(id)) ?? (is('id-read-loosely') ? map.get(String(id).match(/^[a-z]?\d+/)?.[0]) : undefined);
  const findCustomer = (id) => look(customers, id) ?? refuse(404, 'not found');
  const findOrder = (id, who) => { const o = look(orders, id) ?? refuse(404, 'not found'); mine(who, o.customer.id); return o; };
  const stepDay = (b) => { if (!isDay(b.day)) refuse(400, 'wrong day'); if (sunday(b.day)) refuse(409, 'closed on Sunday'); return b.day; };
  const newKey = (role, id) => {
    const key = `${role}_${randomBytes(16).toString('hex')}`;
    callers.set(key, { role, id });
    keys.set(String(id), key);
    return key;
  };
  function caller(header) {
    const key = (header ?? '').replace(/^Bearer ?/, '');
    if (callers.has(key)) return callers.get(key);
    if (is('no-key-passes') && !key) return { role: 'staff', id: null };
    if (is('id-is-a-key') && keys.has(key)) return callers.get(keys.get(key));
    if (is('key-by-prefix') && key.length > 20) for (const [k, who] of callers) if (k.startsWith(key)) return who;
    return refuse(401, 'unknown key');
  }

  // The same key from the same caller gets the first answer.
  async function once(who, kind, header, b, work) {
    if (!header) return work();
    const key = JSON.stringify([who.role, who.id, kind, header, is('key-with-body') ? b : null]);
    const first = answers.get(key);
    if (first?.busy) refuse(409, 'the first call has not ended');
    if (first && !(is('key-of-live-order') && orders.get(String(first.answer[1].id))?.status === 'cancelled')) {
      if (is('key-with-other-body-422') && first.body !== JSON.stringify(b)) refuse(422, 'key used with another body');
      return is('repeat-is-200') ? [200, first.answer[1]] : first.answer;
    }
    if (is(`key-race-${kind}`)) await gap();
    if (is('repeat-while-busy-409')) {
      answers.set(key, { busy: true });
      await pause(15);
    }
    try {
      const answer = structuredClone(await work());
      answers.set(key, { answer, body: JSON.stringify(b) });
      return answer;
    } catch (e) { answers.delete(key); throw e; }
  }

  // One call at a time for each customer; the others are told to come back.
  async function alone(c, work) {
    if (!is('one-call-per-customer-409')) return work();
    if (busy.has(c)) refuse(409, 'another call of this customer is running');
    busy.add(c);
    try { await pause(15); return await work(); } finally { busy.delete(c); }
  }

  async function book(who, b, c) {
    const looks = {
      'day-pieces-race': (o) => { if (live(b.drop_off).reduce((n, x) => n + sum(x.lines), 0) + sum(o.lines) > 100) refuse(409, 'the day is full'); },
      'day-express-race': (o) => { if (o.express && live(b.drop_off).filter((x) => x.express).length >= 5) refuse(409, 'no more express orders'); },
      'book-lock-by-day': (o) => checkCharge(c, o.price),
    };
    if (!isDay(b.drop_off)) refuse(400, 'wrong day');
    if (b.express !== undefined && typeof b.express !== 'boolean') refuse(400, 'wrong express');
    if (sunday(b.drop_off)) refuse(409, 'closed on Sunday');
    const ahead = between(today(), b.drop_off);
    if (ahead < 0 || ahead > 30) refuse(409, 'day out of range');
    const express = b.express === true;
    if (is('charge-before-lines') && Array.isArray(b.lines)) {
      const good = b.lines.filter((l) => services.has(l?.code) && Number.isSafeInteger(l.quantity) && l.quantity > 0);
      if (good.length && good.length < b.lines.length) c.balance -= good.reduce((n, l) => n + l.quantity * services.get(l.code).price_minor, 0);
    }
    const lines = readLines(b.lines);
    const price = total(lines, express);
    const o = { lines, express, price };
    // What the lock of the service does not cover is a look and a later write.
    const loose = Object.keys(looks).filter((f) => is(f));
    const write = () => {
      const made = { id: newId('o'), customer: c, status: 'booked', express, drop_off: b.drop_off, ready_by: readyBy(b.drop_off, express), lines, total: price, charged: price, staff: null, receiver: null, last: null, ready: null };
      orders.set(String(made.id), made);
      return [201, showOrder(made, who)];
    };
    const steps = async () => {
      for (const look of Object.values(looks)) look(o);
      const seen = c.balance;
      await gap();
      for (const [name, look] of Object.entries(looks)) if (!loose.includes(name)) look(o);
      c.balance = is('book-writes-old-balance') ? seen - price : c.balance - price;
      return write();
    };
    if (is('book-lock-by-day')) return inLine(b.drop_off, steps);
    if (loose.length || is('book-writes-old-balance')) return steps();
    for (const look of Object.values(looks)) look(o);
    c.balance -= price;
    return write();
  }

  const routes = [
    ['POST', /^\/staff$/, (who, b) => {
      allow(who, 'admin');
      only(b, 'name');
      const name = text(b.name, 'name'), id = newId('s');
      return [201, { id, name, api_key: newKey('staff', id), ...more() }];
    }],
    ['POST', /^\/customers$/, async (who, b) => {
      allow(who, 'staff');
      only(b, 'name', 'phone');
      const name = text(b.name, 'name'), typed = text(b.phone, 'phone'), phone = typed.replace(/\s/g, '');
      const used = () => { if ([...customers.values()].some((c) => c.phone === phone)) refuse(409, 'phone already used'); };
      used();
      if (is('phone-race')) await gap();
      else if (is('phone-unique-as-typed')) { await gap(); if ([...customers.values()].some((c) => c.typed === typed)) refuse(409, 'phone already used'); }
      const c = { id: newId('c'), name, phone, typed, balance: is('body-sets-balance') && b.balance_minor ? b.balance_minor : 0 };
      customers.set(String(c.id), c);
      return [201, { ...showCustomer(c), api_key: newKey('customer', c.id) }];
    }],
    ['GET', /^\/customers\/([^/]+)$/, (who, b, [id]) => {
      mine(who, id);
      return [200, showCustomer(findCustomer(id))];
    }],
    ['POST', /^\/customers\/([^/]+)\/top-ups$/, (who, b, [id], q, header) => {
      allow(who, 'staff', 'admin');
      const c = findCustomer(id);
      return once(who, 'top-up', header, b, () => alone(c, () => {
        only(b, 'amount_minor');
        const amount = is('amount-read-loosely') ? Math.trunc(Number.parseFloat(b.amount_minor)) : b.amount_minor;
        if (!Number.isSafeInteger(amount) || amount < 1) refuse(400, 'wrong amount');
        if (amount < 1000) refuse(409, 'too small');
        if (amount > 20000 && who.role !== 'admin') refuse(403, 'only the back office');
        const added = amount + (amount >= 10000 ? percent(amount, 10) : 0);
        const look = () => { if (c.balance + added > 50000) refuse(409, 'too much balance'); };
        const answer = () => [201, is('top-up-shows-key') ? { ...showCustomer(c), api_key: keys.get(String(c.id)) } : showCustomer(c)];
        look();
        if (is('top-up-lost')) { const seen = c.balance; return gap().then(() => { c.balance = seen + added; return answer(); }); }
        if (is('top-up-limit-race')) return gap().then(() => { c.balance += added; return answer(); });
        c.balance += added;
        return answer();
      }));
    }],
    ['PUT', /^\/services\/([^/]+)$/, (who, b, [code]) => {
      allow(who, 'admin');
      only(b, 'name', 'price_minor', 'offered');
      if (typeof b.price_minor !== 'number' || (!is('price-not-checked') && (!Number.isSafeInteger(b.price_minor) || b.price_minor < 0)) || typeof b.offered !== 'boolean') refuse(400, 'wrong service');
      const s = { code, name: text(b.name, 'name'), price_minor: b.price_minor, offered: b.offered };
      services.set(code, s);
      return [200, { ...s, ...more() }];
    }],
    ['GET', /^\/services$/, (who, b, p, q) => {
      only(Object.fromEntries(q));
      return [200, { services: [...services.values()].filter((s) => s.offered || who.role !== 'customer').map((s) => ({ ...s, ...more() })), ...more() }];
    }],
    ['POST', /^\/orders$/, (who, b, p, q, header) => {
      allow(who, 'customer');
      const named = is('body-names-customer') ? b.customer_id ?? who.id : who.id;
      only(b, 'drop_off', 'express', 'lines');
      const c = findCustomer(named);
      return once(who, 'order', header, b, () => alone(c, () => book(who, b, c)));
    }],
    ['GET', /^\/orders$/, (who, b, p, q) => {
      allow(who, 'customer', 'staff');
      only(Object.fromEntries(q), 'drop_off');
      const day = q.get('drop_off');
      const all = is('no-day-lists-all') && !day;
      if (!all && !isDay(day)) refuse(400, 'drop_off is needed');
      const owner = is('query-names-customer') ? q.get('customer_id') ?? who.id : who.id;
      const found = [...orders.values()].filter((o) => (all || (o.drop_off === day && (who.role === 'staff' || String(o.customer.id) === String(owner)))) && o.status !== 'cancelled');
      found.sort((x, y) => Number(y.express) - Number(x.express));
      return [200, { orders: found.map((o) => showOrder(o, who)), ...more() }];
    }],
    ['GET', /^\/orders\/([^/]+)$/, (who, b, [id]) => [200, showOrder(findOrder(id, who), who)]],
    ['POST', /^\/orders\/([^/]+)\/receive$/, (who, b, [id]) => {
      allow(who, 'staff');
      const o = findOrder(id, who), c = o.customer;
      return alone(c, async () => {
        only(b, 'day', 'lines');
        const day = stepDay(b);
        const look = () => { if (o.status !== 'booked' && !(is('receive-cancelled') && o.status === 'cancelled')) refuse(409, 'wrong step'); };
        look();
        const late = between(o.drop_off, day);
        if (late < 0 || late > 7) refuse(409, 'out of the days to receive it');
        const lines = readLines(b.lines, o.lines);
        const price = total(lines, o.express);
        checkCharge(c, price - o.charged);
        if (is('receive-balance-race')) { await gap(); look(); }
        else if (is('receive-over-cancel')) { await gap(); if (o.status === 'received') refuse(409, 'wrong step'); }
        const difference = price - o.charged;
        c.balance -= difference;
        Object.assign(o, { lines, total: price, charged: o.charged + difference, status: 'received', staff: who.id, receiver: who.id, last: day, ready_by: readyBy(day, o.express) });
        return [200, showOrder(o, who)];
      });
    }],
    ['POST', /^\/orders\/([^/]+)\/progress$/, (who, b, [id]) => {
      allow(who, 'staff');
      const o = findOrder(id, who), c = o.customer;
      return alone(c, async () => {
        only(b, 'status', 'day');
        if (b.status !== 'ready' && b.status !== 'collected') refuse(400, 'wrong status');
        const day = stepDay(b);
        if (o.status !== (b.status === 'ready' ? 'received' : 'ready')) refuse(409, 'wrong step');
        if (day < o.last) refuse(409, 'earlier than the step before');
        if (b.status === 'ready') {
          if (who.id === o.receiver) refuse(409, 'another member of staff has to do it');
          if (day > o.ready_by) {
            const back = percent(o.total, 20);
            if (is('late-refund-race')) await gap();
            o.charged -= back; c.balance += back;
          }
          Object.assign(o, { status: 'ready', staff: who.id, last: day, ready: day });
          return [200, showOrder(o, who)];
        }
        const kept = between(o.ready, day);
        if (kept > 90) refuse(409, 'the clothes went to charity');
        const fee = Math.max(0, kept - 30) * 100;
        checkCharge(c, fee);
        let count = collected(c) + 1;
        c.balance -= fee; o.charged += fee;
        if (is('prize-counts-before')) await gap();
        Object.assign(o, { status: 'collected', staff: who.id, last: day });
        if (is('prize-counts-after')) { await gap(); count = collected(c); }
        if (count % 5 === 0) c.balance += 500;
        return [200, showOrder(o, who)];
      });
    }],
    ['POST', /^\/orders\/([^/]+)\/cancel$/, (who, b, [id]) => {
      allow(who, 'customer', 'staff');
      const o = findOrder(id, who), c = o.customer;
      return alone(c, async () => {
        if (o.status === 'cancelled' && is('cancel-again-200')) return [200, showOrder(o, who)];
        if (o.status !== 'booked' && !(is('cancel-again-pays') && o.status === 'cancelled')) refuse(409, 'it cannot be cancelled');
        const due = is('cancel-again-pays') ? o.total : o.charged;
        const back = who.role === 'customer' && today() >= o.drop_off ? percent(due, 50) : due;
        const seen = c.balance;
        if (is('cancel-race')) await gap();
        else if (is('cancel-over-receive') || is('cancel-writes-old-balance')) {
          await gap();
          if (o.status === 'cancelled' || (is('cancel-writes-old-balance') && o.status !== 'booked')) refuse(409, 'it cannot be cancelled');
        }
        c.balance = is('cancel-writes-old-balance') ? seen + back : c.balance + back;
        o.charged -= back; o.status = 'cancelled';
        return [200, showOrder(o, who)];
      });
    }],
    ['GET', /^\/reports\/sales$/, (who, b, p, q) => {
      allow(who, 'admin');
      const month = q.get('month') ?? '';
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) refuse(400, 'wrong month');
      const counted = [...orders.values()].filter((o) => o.status === 'collected' && o.last.startsWith(month));
      return [200, { month, orders: counted.length, pieces: counted.reduce((n, o) => n + sum(o.lines), 0), revenue_minor: counted.reduce((n, o) => n + o.charged, 0) }];
    }],
  ];

  // Without flags nothing waits after the body has arrived, so two calls never mix.
  async function answer(req, raw) {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/health') return [200, { status: 'ok' }];
    const who = caller(req.headers.authorization);
    for (const [method, pattern, work] of routes) {
      const found = method === req.method && url.pathname.match(pattern);
      if (!found) continue;
      let body = {};
      if (is('body-not-checked')) { if (raw) body = JSON.parse(raw); } else {
        if (raw) { try { body = JSON.parse(raw); } catch { refuse(400, 'wrong JSON'); } }
        if (!body || typeof body !== 'object' || Array.isArray(body)) refuse(400, 'wrong body');
      }
      return work(who, body, found.slice(1).map(decodeURIComponent), url.searchParams, req.headers['idempotency-key']);
    }
    return refuse(404, 'not found');
  }
  function code(status) {
    if (status === 401 && is('no-key-403')) return 403;
    if ([400, 409].includes(status) && is('codes-422')) return 422;
    if ([409, 422].includes(status) && is('codes-400')) return 400;
    return status;
  }

  const server = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (d) => parts.push(d));
    req.on('end', async () => {
      let out;
      try { out = await answer(req, Buffer.concat(parts).toString('utf8')); } catch (e) { out = [e instanceof Refusal ? code(e.status) : 500, { error: e.message }]; }
      const body = JSON.stringify(out[1]);
      await delay();
      if (res.destroyed) return;
      res.writeHead(out[0], { 'Content-Type': 'application/json' });
      res.end(body);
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
