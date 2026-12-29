// The pharmacy in memory: a sound reference of full.md. A flag that is the id of a rule of rules.json makes it do what a
// developer would do who had never been told that rule; the other names are the faults and variants of hazard-bed.mjs.
import http from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

// ---- the frame: http, keys, bodies, fields
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const gap = () => wait(randomInt(20, 40));
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 19) + 'Z';
const dayOf = (ms) => iso(ms).slice(0, 10);
const plus = (d, n) => dayOf(Date.parse(d) + n * DAY);
class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };
const need = (cond, message, status = 409) => { if (!cond) refuse(status, message); };

function frame({ adminKey, on }) {
  const set = new Set(on);
  const off = (id) => set.has(id); // the service was never told this rule
  const bug = (name) => set.has(name), way = bug;
  const keys = new Map(), marks = new Map();
  let last = 0, busy = false;
  const nextId = () => (way('ids-uuid') ? randomUUID() : ++last);
  const extra = () => (way('extra-fields') ? { internal_ref: 'x', version: 3 } : {});
  const find = (map, id) => {
    if (bug('id-500') && !(way('ids-uuid') ? /^[0-9a-f-]{36}$/ : /^\d{1,9}$/).test(String(id))) throw new TypeError('invalid input syntax');
    if (typeof id !== 'string' && typeof id !== 'number') refuse(400, 'an id is expected');
    return map.get(String(id)) ?? refuse(404, 'not found');
  };
  const text = (v, max = 200) => {
    if (bug('text-any')) return v ?? '';
    if (bug('text-cut') && typeof v === 'string') v = v.slice(0, max);
    need(typeof v === 'string' && v.trim() !== '' && v.length <= max, 'a text is wrong', 400);
    return bug('text-escape') ? v.replaceAll('&', '&amp;').replaceAll("'", '&#39;').replaceAll('"', '&quot;').replaceAll('<', '&lt;') : v;
  };
  const whole = (v, min, max) => {
    if (bug('type-500') && typeof v !== 'number') throw new TypeError('not a number');
    if (bug('text-number') && typeof v === 'string') v = Number(v);
    need((bug('money-decimal') ? typeof v === 'number' : Number.isSafeInteger(v)) && v >= min && v <= max, 'a number is wrong', 400);
    return v;
  };
  const dayIn = (v) => {
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)), 'a day is wrong', 400);
    need(bug('day-rolls') || dayOf(Date.parse(v)) === v, 'there is no such day', 400);
    return v;
  };
  const moment = (v) => {
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v) && !Number.isNaN(Date.parse(v)), 'a moment is wrong', 400);
    need(bug('day-rolls') || iso(Date.parse(v)) === v, 'there is no such moment', 400);
    return Date.parse(v);
  };
  // A call that may carry a key: the same text with the same `scope` gets what the first one made and does nothing new.
  // `view` shows the thing as it is now; the answer of the first call is what the service gives.
  async function once(scope, idem, rule, view, act) {
    need(idem === undefined || (idem.length >= 1 && idem.length <= 200), 'the key is wrong', 400);
    const name = idem === undefined || off(rule) ? null : JSON.stringify([bug('key-of-all') ? '' : scope, idem]);
    const known = () => {
      const done = name && marks.get(name);
      if (!done) return null;
      if (done.failed) throw done.failed;
      need(!way('again-409') || rule !== 'r22', 'it was written down already');
      if (bug('key-500')) throw new Error('duplicate key value violates unique constraint');
      return [way('again-200') ? 200 : 201, way('replay-current') ? view(done.thing) : done.answer];
    };
    const first = known();
    if (first) return first;
    if (bug('key-race')) await gap();
    try {
      const thing = await act();
      const answer = view(thing);
      if (name && bug('key-last')) for (const k of marks.keys()) if (JSON.parse(k)[0] === scope) marks.delete(k);
      if (name) marks.set(name, { thing, answer });
      return [201, answer];
    } catch (e) {
      if (bug('key-keeps-refusal') && name && e instanceof Refusal) marks.set(name, { failed: e });
      throw e;
    }
  }
  // Checks and then acts. `race` names the fault that leaves time between the two.
  async function step(race, check, act) {
    const seen = check();
    if ([race].flat().some(bug)) await gap(); else check();
    return act(seen);
  }
  const newKey = (p) => {
    const key = bug('keys-plain') ? `key-${p.id}` : randomBytes(18).toString('hex');
    keys.set(key, p);
    return key;
  };

  function handler(route) {
    async function reply(method, target, headers, raw) {
      const url = new URL(target, 'http://localhost');
      if (url.pathname === '/health') return [200, { status: 'ok' }];
      const key = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1];
      const who = key === adminKey || (bug('admin-prefix') && key?.startsWith(adminKey)) ? { id: 'admin', role: 'admin' } : keys.get(key);
      need(who, 'a key is needed', 401);
      let body = {};
      if (method !== 'GET' && raw) { try { body = JSON.parse(raw); } catch (e) { if (bug('json-500')) throw e; refuse(400, 'the body is not JSON'); } }
      need(body && typeof body === 'object' && !Array.isArray(body), 'the body has to be an object', 400);
      const [root, id, action] = url.pathname.split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return refuse(400, 'the address is wrong'); } });
      const only = (...roles) => need(roles.includes(who.role), 'not allowed', way('hide-404') ? 404 : 403);
      const call = `${method} ${[root, id !== undefined && (root === 'reports' ? id : '*'), action].filter(Boolean).join('/')}`;
      return route({ call, who, body, id, only, url, idem: headers['idempotency-key'] });
    }
    // Another sound design: while a call that writes is at work, the others are told to try again.
    async function inTurn(method, ...rest) {
      if (!way('busy-refused') || method === 'GET') return reply(method, ...rest);
      need(!busy, 'busy, try again', randomInt(2) ? 409 : 503);
      busy = true;
      try { await wait(randomInt(3, 12)); return await reply(method, ...rest); } finally { busy = false; }
    }
    return async (...all) => {
      if (way('slow')) await wait(randomInt(25, 76));
      try { return await inTurn(...all); } catch (e) {
        const status = e.status ?? 500;
        return [way('wrong-422') && [400, 409].includes(status) ? 422 : status, { error: e.message }];
      }
    };
  }
  return { off, bug, way, nextId, extra, find, text, whole, dayIn, moment, once, step, newKey, handler, keys };
}

export async function start({ port = 0, adminKey, flags: on = [] }) {
  const handle = service({ adminKey, flags: on });
  const server = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', async () => {
      const [status, body] = await handle(req.method, req.url, req.headers, Buffer.concat(parts).toString('utf8'));
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    });
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return { port: server.address().port, close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }) };
}

export const flags = Array.from({ length: 36 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// The rules that most developers would follow without being told.
export const natural = ['r05', 'r09', 'r10', 'r19', 'r21', 'r28', 'r30'];

const HOME = 15000, FREE_FROM = 200000;
function service({ adminKey, flags: on }) {
  const f = frame({ adminKey, on });
  const { off, bug, way, nextId, extra, find, text, whole, dayIn, once, step } = f;
  const people = new Map(), products = new Map(), batches = new Map(), prescriptions = new Map(), orders = new Map();
  const money = [];
  let seq = 0;
  const today = () => dayOf(Date.now());
  // `calendar-month` reads 30 days as a month, which is not right: the exam has to say the same of it on any date.
  const later = (d) => {
    if (!bug('calendar-month')) return plus(d, 30);
    const [y, m, n] = d.split('-').map(Number);
    return dayOf(Date.UTC(y, m, Math.min(n, new Date(Date.UTC(y, m + 1, 0)).getUTCDate())));
  };
  const has = (b, name) => need(typeof b[name] === 'boolean', `${name} is wrong`, 400);

  // ---- stock
  const sellable = (p) => {
    const list = [...batches.values()].filter((b) => b.product === p && b.expires >= (off('r07') ? today() : later(today())));
    return off('r08') ? list : list.sort((a, b) => a.expires.localeCompare(b.expires) || a.seq - b.seq);
  };
  const available = (p) => sellable(p).reduce((s, b) => s + b.boxes, 0);
  function take(p, n) {
    const from = [], list = sellable(p);
    for (const b of list) { const k = Math.min(Math.max(b.boxes, 0), n); if (k) { b.boxes -= k; n -= k; from.push([b, k]); } }
    if (n && list.length) { list.at(-1).boxes -= n; from.push([list.at(-1), n]); }
    return from;
  }

  // ---- what is shown
  const productView = (p) => ({ ...extra(), id: p.id, name: p.name, price_minor: p.price, needs_prescription: p.needs, on_sale: p.onSale, available: available(p) });
  const batchView = (b) => ({ ...extra(), id: b.id, product_id: b.product.id, boxes: b.boxes, expires_on: b.expires });
  const prescriptionView = (r) => ({ ...extra(), id: r.id, customer_id: r.customer.id, doctor: r.doctor, issued_on: r.issued, items: r.items.map((i) => ({ product_id: i.product.id, boxes: i.boxes, used: i.used })), status: r.status, reason: r.reason });
  const unit = (i) => (off('r10') ? i.product.price : i.unit);
  const bill = (o) => {
    const goods = o.items.reduce((s, i) => s + i.boxes * unit(i), 0);
    const covered = o.customer.insured && !off('r13') ? o.items.filter((i) => i.product.needs).reduce((s, i) => s + i.boxes * unit(i), 0) : 0;
    const insurer = off('r14') ? Math.round((covered * 8) / 10) : Math.floor((covered * 8) / 10);
    const delivery = !o.home || off('r11') || (goods >= FREE_FROM && !off('r12')) ? 0 : HOME;
    return { goods, insurer, delivery, due: goods - insurer + delivery };
  };
  const orderView = (o, who) => {
    const b = bill(o), hidden = who.role === 'driver' && !off('r31');
    return {
      ...extra(), id: o.id, customer_id: o.customer.id, status: o.status, kind: o.kind, address: o.address, delivery_date: o.date,
      prescription_id: hidden ? null : o.prescription?.id ?? null, items: hidden ? null : o.items.map((i) => ({ product_id: i.product.id, boxes: i.boxes, unit_minor: unit(i) })),
      goods_minor: b.goods, insurer_minor: b.insurer, delivery_minor: b.delivery, to_pay_minor: b.due, paid_minor: o.paid, refunded_minor: o.refunded,
      driver_id: o.driver?.id ?? null, attempts: o.attempts, ...(bug('key-shown') ? { customer_key: [...f.keys].find(([, x]) => x === o.customer)?.[0] } : {}),
    };
  };
  const sees = (o, who) => {
    if (who.role === 'customer') return o.customer === who || off('r30') || (bug('closed-open') && ['delivered', 'cancelled'].includes(o.status));
    if (who.role === 'driver' && !off('r32')) return o.driver === who || (o.status === 'ready' && o.kind === 'home');
    return true;
  };
  const visible = (o, who) => { need(sees(o, who), 'not found', 404); return o; };
  const OPEN = ['placed', 'ready', 'out'];

  async function place(who, body) {
    need(Array.isArray(body.items) && body.items.length >= 1 && body.items.length <= 50, 'items are wrong', 400);
    let customer = who;
    if (bug('body-fields') && body.customer_id) customer = find(people, body.customer_id);
    const items = body.items.map((i) => {
      need(i && typeof i === 'object', 'an item is wrong', 400);
      const product = find(products, i.product_id);
      return { product, boxes: whole(i.boxes, 1, 100000), unit: product.price };
    });
    need(new Set(items.map((i) => i.product)).size === items.length, 'the same product twice', 400);
    need(['pickup', 'home'].includes(body.kind), 'kind is wrong', 400);
    const home = body.kind === 'home';
    const address = home ? text(body.address, 500) : null, date = home ? dayIn(body.delivery_date) : null;
    const none = body.prescription_id === null || body.prescription_id === undefined;
    const paper = none ? null : find(prescriptions, body.prescription_id);
    if (paper) need(paper.customer === who || off('r01') || bug('prescription-of-others'), 'not found', 404);
    if (home) {
      need(off('r15') || new Date(date).getUTCDay() !== 0, 'not on Sundays');
      need(off('r16') || date >= today(), 'that day has passed');
      need(off('r17') || date <= plus(today(), 14), 'too far ahead');
    }
    need(off('r34') || items.every((i) => i.product.onSale), 'not on sale');
    const line = (i) => paper?.items.find((x) => x.product === i.product);
    for (const i of items) {
      if (!i.product.needs) need(off('r06') || i.boxes <= 5, 'too many boxes');
      else if (!off('r01')) need(paper && paper.status === 'approved' && line(i), 'a prescription is needed');
    }
    if (paper && items.some((i) => i.product.needs)) need(off('r02') || later(paper.issued) >= today(), 'the prescription is too old');
    const room = () => need(off('r33') || [...orders.values()].filter((o) => o.customer === who && OPEN.includes(o.status)).length < 3, 'too many open orders');
    const left = () => { for (const i of items) if (i.product.needs && line(i)) need(off('r04') || line(i).used + i.boxes <= line(i).boxes, 'more than the prescription says'); };
    const enough = () => { for (const i of items) need(off('r09') || available(i.product) >= i.boxes, 'not enough boxes'); };
    room(); left();
    if (bug('open-race') || bug('prescription-race')) await gap();
    if (!bug('open-race')) room();
    if (!bug('prescription-race')) left();
    const o = { id: nextId(), customer, status: 'placed', kind: body.kind, home, address, date, prescription: paper, items, taken: [], paid: 0, refunded: 0, driver: null, attempts: 0, seq: ++seq };
    if (bug('half-stock')) for (const i of items) { need(available(i.product) >= i.boxes, 'not enough boxes'); o.taken.push(...take(i.product, i.boxes)); }
    else {
      enough();
      if (bug('stock-race')) await gap();
      if (bug('stock-lost')) { const seen = [...batches.values()].map((b) => [b, b.boxes]); await gap(); for (const [b, n] of seen) b.boxes = n; }
      for (const i of items) o.taken.push(...take(i.product, i.boxes));
    }
    for (const i of items) if (i.product.needs && line(i)) line(i).used += i.boxes;
    if (bug('body-fields')) { if (body.status) o.status = body.status; if (body.paid_minor) o.paid = body.paid_minor; }
    orders.set(String(o.id), o);
    if (off('r35')) money.push({ day: today(), insurer: bill(o).insurer });
    return o;
  }

  const inStatus = (o, ...s) => need(s.includes(o.status), `the order is ${o.status}`);
  const paidUp = (o) => need(off('r20') || o.paid >= bill(o).due, 'it is not paid');
  const over = (o) => { o.status = 'delivered'; money.push({ day: today(), delivered: 1, insurer: off('r35') ? 0 : bill(o).insurer }); };

  return f.handler(async ({ call, who, body, id, only, url, idem }) => {
    const order = () => visible(find(orders, id), who);
    const shown = (o) => [200, orderView(o, who)];
    const again = (o, status, mine = true) => way('again-same') && o.status === status && mine;
    switch (call) {
      case 'POST people': {
        only('admin');
        need(['customer', 'pharmacist', 'assistant', 'driver'].includes(body.role) || bug('any-role'), 'role is wrong', 400);
        if (body.role === 'customer') has(body, 'insured');
        const p = { id: nextId(), name: text(body.name), role: body.role, insured: body.role === 'customer' ? body.insured : null };
        people.set(String(p.id), p);
        return [201, { ...extra(), id: p.id, name: p.name, role: p.role, insured: p.insured, api_key: f.newKey(p) }];
      }
      case 'POST products': {
        only('admin');
        has(body, 'needs_prescription');
        const p = { id: nextId(), name: text(body.name), price: whole(body.price_minor, 1, 1e9), needs: body.needs_prescription, onSale: true };
        products.set(String(p.id), p);
        return [201, productView(p)];
      }
      case 'PUT products/*': {
        only('admin');
        const p = find(products, id), price = whole(body.price_minor, 1, 1e9);
        has(body, 'on_sale');
        p.price = price;
        p.onSale = body.on_sale;
        return [200, productView(p)];
      }
      case 'GET products': return [200, { products: [...products.values()].filter((p) => p.onSale || who.role !== 'customer' || off('r34')).map(productView) }];
      case 'POST products/*/batches': {
        only('admin');
        const p = find(products, id);
        return once(`batch ${p.id}`, idem, 'r22', batchView, () => {
          const b = { id: nextId(), product: p, boxes: whole(body.boxes, 1, 1e7), expires: dayIn(body.expires_on), seq: ++seq };
          batches.set(String(b.id), b);
          return b;
        });
      }
      case 'GET products/*/batches': { only('admin', 'pharmacist', 'assistant'); const p = find(products, id); return [200, { batches: [...batches.values()].filter((b) => b.product === p).map(batchView) }]; }
      case 'POST prescriptions': {
        only('customer');
        const doctor = text(body.doctor), issued = dayIn(body.issued_on);
        need(Array.isArray(body.items) && body.items.length >= 1 && body.items.length <= 50, 'items are wrong', 400);
        const items = body.items.map((i) => { need(i && typeof i === 'object', 'an item is wrong', 400); return { product: find(products, i.product_id), boxes: whole(i.boxes, 1, 1000), used: 0 }; });
        need(new Set(items.map((i) => i.product)).size === items.length, 'the same product twice', 400);
        need(off('r03') || issued <= today(), 'it is dated after today');
        need(off('r02') || later(issued) >= today(), 'the prescription is too old');
        const r = { id: nextId(), customer: who, doctor, issued, items, status: 'pending', reason: null };
        if (bug('body-fields') && body.status) r.status = body.status;
        prescriptions.set(String(r.id), r);
        return [201, prescriptionView(r)];
      }
      case 'GET prescriptions': only('customer', 'pharmacist', 'assistant', 'admin'); return [200, { prescriptions: [...prescriptions.values()].reverse().filter((r) => who.role !== 'customer' || r.customer === who || off('r30')).map(prescriptionView) }];
      case 'GET prescriptions/*': {
        only('customer', 'pharmacist', 'assistant', 'admin');
        const r = find(prescriptions, id);
        need(who.role !== 'customer' || r.customer === who || off('r30'), 'not found', 404);
        return [200, prescriptionView(r)];
      }
      case 'POST prescriptions/*/approve':
      case 'POST prescriptions/*/reject': {
        only('pharmacist');
        const r = find(prescriptions, id), yes = call.endsWith('approve'), reason = yes ? null : text(body.reason, 500);
        return step('review-race', () => need(r.status === 'pending' || bug('review-again'), 'it was reviewed already'), () => {
          r.status = yes ? 'approved' : 'rejected';
          r.reason = reason;
          return [200, prescriptionView(r)];
        });
      }
      case 'POST orders': only('customer'); return once(`order ${who.id}`, idem, 'r23', (o) => orderView(o, who), () => place(who, body));
      case 'GET orders': {
        const list = [...orders.values()].filter((o) => sees(o, who) || bug('list-all'));
        list.sort((a, b) => (off('r36') ? a.seq - b.seq : b.seq - a.seq));
        return [200, { orders: list.map((o) => orderView(o, who)) }];
      }
      case 'GET orders/*': return shown(order());
      case 'POST orders/*/payments': {
        only('admin', 'pharmacist', 'assistant');
        const o = order();
        return once(`payment ${o.id}`, idem, 'r22', (x) => orderView(x, who), () => {
          const amount = whole(body.amount_minor, 1, 1e12);
          const check = () => { need(o.status !== 'cancelled', 'the order is cancelled'); need(off('r21') || o.paid + amount <= bill(o).due, 'more than is still to pay'); return o.paid; };
          return step(['payment-race', 'payment-lost'], check, (seen) => {
            o.paid = bug('payment-lost') ? seen + amount : o.paid + amount;
            money.push({ day: today(), paid: amount });
            return o;
          });
        });
      }
      case 'POST orders/*/prepare': {
        only('pharmacist', 'assistant');
        const o = order();
        if (again(o, 'ready')) return shown(o);
        need(off('r24') || who.role === 'pharmacist' || !o.items.some((i) => i.product.needs), 'only a pharmacist', 403);
        return step('prepare-race', () => inStatus(o, 'placed'), () => { o.status = 'ready'; return shown(o); });
      }
      case 'POST orders/*/hand-over': {
        only('pharmacist', 'assistant');
        const o = order();
        if (again(o, 'delivered')) return shown(o);
        return step('hand-race', () => { inStatus(o, 'ready'); need(o.kind === 'pickup' || way('counter-any'), 'it is taken home'); paidUp(o); }, () => { over(o); return shown(o); });
      }
      case 'POST orders/*/out': {
        only('driver');
        const o = order();
        if (again(o, 'out', o.driver === who)) return shown(o);
        const free = () => { inStatus(o, 'ready'); need(o.kind === 'home', 'the customer comes for it'); paidUp(o); };
        const load = () => need(off('r25') || [...orders.values()].filter((x) => x.driver === who && x.status === 'out').length < 5, 'too many orders out');
        free(); load();
        if (bug('out-race') || bug('load-race')) await gap();
        if (!bug('out-race')) free();
        if (!bug('load-race')) load();
        o.status = 'out';
        o.driver = who;
        return shown(o);
      }
      case 'POST orders/*/delivered':
      case 'POST orders/*/failed': {
        only('driver');
        const done = call.endsWith('delivered'), o = find(orders, id);
        if (again(o, 'delivered', done && o.driver === who)) return shown(o);
        need(o.status !== 'out' ? sees(o, who) : off('r26') || o.driver === who, 'not found', 404);
        return step('door-race', () => { if (!(bug('delivered-again') && o.status === 'delivered' && done)) inStatus(o, 'out'); }, () => {
          if (done) { over(o); return shown(o); }
          o.attempts += 1;
          o.status = 'ready';
          o.driver = null;
          if (o.attempts >= 2 && !off('r27')) o.kind = 'pickup';
          return shown(o);
        });
      }
      case 'POST orders/*/cancel': {
        only('customer', 'admin');
        const o = order();
        if (again(o, 'cancelled')) return shown(o);
        return step('cancel-race', () => {
          if (bug('cancel-again') && o.status === 'cancelled') return;
          inStatus(o, 'placed', 'ready');
          need(off('r18') || who.role === 'admin' || o.status === 'placed', 'it is ready, only the office can cancel it');
        }, () => {
          o.status = 'cancelled';
          if (!off('r19')) for (const [b, k] of o.taken) (bug('back-to-first') ? sellable(b.product)[0] ?? b : b).boxes += k;
          if (o.prescription && !off('r05')) for (const i of o.items) { const l = o.prescription.items.find((x) => x.product === i.product); if (l && i.product.needs) l.used -= i.boxes; }
          const back = off('r28') ? 0 : o.paid - (o.attempts > 0 && !off('r29') ? Math.min(o.paid, bill(o).delivery) : 0);
          o.refunded += back;
          if (back) money.push({ day: today(), refunded: back });
          return shown(o);
        });
      }
      case 'GET reports/daily': {
        only('admin');
        const date = dayIn(url.searchParams.get('date')), of = money.filter((m) => m.day === date), sum = (k) => of.reduce((s, m) => s + (m[k] ?? 0), 0);
        return [200, { ...extra(), date, delivered: sum('delivered'), paid_minor: sum('paid'), refunded_minor: sum('refunded'), insurer_minor: sum('insurer') }];
      }
      default: return refuse(404, 'no such endpoint');
    }
  });
}
