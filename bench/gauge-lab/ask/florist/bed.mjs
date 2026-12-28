// The flower shop in memory: a sound reference of full.md. A flag that is the id of a rule of rules.json makes it do what a
// developer would do who had never been told that rule; the other names are the faults and variants of hazard-bed.mjs.
import http from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

export const flags = Array.from({ length: 32 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// The rules that most developers would follow without being told.
export const natural = ['r02', 'r08', 'r14', 'r21', 'r27', 'r28'];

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
  const keys = new Map(), marks = new Map(), locks = new Set();
  let last = 0;
  const nextId = () => (way('ids-uuid') ? randomUUID() : ++last);
  const extra = () => (way('extra-fields') ? { internal_ref: 'x', version: 3 } : {});
  const badId = (id) => bug('id-500') && !(way('ids-uuid') ? /^[0-9a-f-]{36}$/ : /^\d{1,9}$/).test(String(id));
  const find = (map, id) => {
    if (badId(id)) throw new TypeError('invalid input syntax');
    if (typeof id !== 'string' && typeof id !== 'number') refuse(400, 'an id is expected');
    return map.get(String(id)) ?? refuse(404, 'not found');
  };
  const text = (v, max = 200) => {
    if (bug('text-any')) return v ?? '';
    need(typeof v === 'string' && v.trim() !== '' && v.length <= max, 'a text is wrong', 400);
    return bug('text-escape') ? v.replaceAll('&', '&amp;').replaceAll("'", '&#39;').replaceAll('"', '&quot;').replaceAll('<', '&lt;') : v;
  };
  const whole = (v, min, max) => {
    if (bug('type-500') && typeof v !== 'number') throw new TypeError('not a number');
    need((bug('money-decimal') ? typeof v === 'number' : Number.isSafeInteger(v)) && v >= min && v <= max, 'a number is wrong', 400);
    if (bug('int32') && v > 2147483647) throw new RangeError('integer out of range');
    return v;
  };
  const dayIn = (v) => {
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)), 'a day is wrong', 400);
    need(bug('day-rolls') || dayOf(Date.parse(v)) === v, 'there is no such day', 400);
    return v;
  };
  const moment = (v) => {
    if (bug('time-any')) { const t = Date.parse(v); need(!Number.isNaN(t), 'a moment is wrong', 400); return t; }
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v) && !Number.isNaN(Date.parse(v)) && iso(Date.parse(v)) === v, 'a moment is wrong', 400);
    return Date.parse(v);
  };
  async function alone(things, work) {
    if (!way('busy-refused')) return work();
    const mine = things.map(String);
    need(!mine.some((x) => locks.has(x)), 'busy, try again', randomInt(2) ? 409 : 503);
    for (const x of mine) locks.add(x);
    try { await wait(randomInt(3, 12)); return await work(); } finally { for (const x of mine) locks.delete(x); }
  }
  // A call that may carry a key: the same key gets the first answer and does nothing new.
  async function once(who, path, body, idem, rule, view, act) {
    need(idem === undefined || (idem.length >= 1 && idem.length <= 200), 'the key is wrong', 400);
    const name = idem === undefined || off(rule) ? null : JSON.stringify([who.id, idem]);
    const data = JSON.stringify([bug('key-moves') ? '' : path, body]);
    const known = () => {
      const done = name && marks.get(name);
      if (!done) return null;
      if (done.failed) throw done.failed;
      need(done.data === data, 'the key was used for another call');
      if (bug('key-500')) throw new Error('duplicate key value violates unique constraint');
      return [201, way('replay-current') ? view(done.id) : done.answer];
    };
    return alone([name ?? randomUUID()], async () => {
      try {
        const first = known();
        if (first) return first;
        if (bug('key-race')) await gap(); else { const again = known(); if (again) return again; }
        const [answer, id] = await act();
        if (name) marks.set(name, { data, answer, id });
        return [201, answer];
      } catch (e) {
        if (bug('key-keeps-refusal') && name && e instanceof Refusal && !marks.get(name)) marks.set(name, { failed: e });
        throw e;
      }
    });
  }
  const newKey = () => (bug('keys-plain') ? `key-${1000 + keys.size}` : randomBytes(18).toString('hex'));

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
      const call = `${method} ${[root, id !== undefined && '*', action].filter(Boolean).join('/')}`;
      return route({ call, who, body, id, only, url, path: url.pathname, idem: headers['idempotency-key'] });
    }
    return async (method, target, headers, raw) => {
      if (way('slow')) await wait(randomInt(25, 76));
      try { return await reply(method, target, headers, raw); } catch (e) {
        const status = e.status ?? 500;
        return [way('wrong-422') && [400, 409].includes(status) ? 422 : status, { error: e.message }];
      }
    };
  }
  return { off, bug, way, keys, nextId, extra, find, text, whole, dayIn, moment, alone, once, newKey, handler };
}

export async function listen({ port = 0, handle }) {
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

const FREE_DELIVERY = 150000;
export function service({ adminKey, flags: on = [] }) {
  const f = frame({ adminKey, on });
  const { off, bug, way, keys, nextId, extra, find, text, whole, dayIn, alone, once } = f;
  const people = new Map(), flowers = new Map(), bouquets = new Map(), zones = new Map(), orders = new Map();
  let seq = 0;
  const today = () => dayOf(Date.now());

  const flowerView = (x) => ({ ...extra(), id: x.id, name: x.name, stock: x.stock });
  const bouquetView = (b) => ({ ...extra(), id: b.id, name: b.name, price_minor: b.price, on_sale: b.onSale, stems: b.stems.map((s) => ({ flower_id: s.flower.id, count: s.count })) });
  const zoneView = (z) => ({ ...extra(), id: z.id, name: z.name, fee_minor: z.fee });
  const price = (o) => {
    const goods = o.items.reduce((s, i) => s + i.quantity * (off('r05') ? i.bouquet.price : i.unit), 0);
    const fee = !o.zone ? 0 : (goods >= FREE_DELIVERY && !off('r06') ? 0 : (off('r05') ? o.zone.fee : o.fee));
    const delivery = fee * (off('r24') ? 1 : 1 + o.again);
    return { goods, delivery, total: goods + delivery };
  };
  const toPay = (o) => (o.status === 'cancelled' ? o.charge : price(o).total);
  const orderView = (o, who) => {
    const p = price(o);
    const money = who.role !== 'driver' || off('r15');
    const m = (v) => (money ? v : null);
    return {
      ...extra(), id: o.id, customer_id: o.customer.id, status: o.status, delivery_date: o.date, zone_id: o.zone?.id ?? null, address: o.address, recipient: o.recipient,
      message: who.role === 'driver' && !off('r16') ? null : o.message,
      items: o.items.map((i) => ({ bouquet_id: i.bouquet.id, quantity: i.quantity, unit_minor: m(off('r05') ? i.bouquet.price : i.unit) })),
      goods_minor: m(p.goods), delivery_minor: m(p.delivery), total_minor: m(p.total), to_pay_minor: m(toPay(o)), paid_minor: m(o.paid),
      florist_id: o.florist?.id ?? null, driver_id: o.driver?.id ?? null, reason: o.reason,
      ...(bug('key-shown') ? { customer_key: [...keys].find(([, x]) => x === o.customer)?.[0] } : {}),
    };
  };
  const stemsOf = (items) => {
    const out = new Map();
    for (const i of items) for (const s of i.bouquet.stems) out.set(s.flower, (out.get(s.flower) ?? 0) + s.count * i.quantity);
    return out;
  };
  const giveBack = (o) => { for (const [flower, n] of stemsOf(o.items)) flower.stock += n; };
  const mine = (o, who) => {
    if (who.role === 'customer') need(o.customer === who || off('r14') || (bug('closed-open') && o.status === 'cancelled'), 'not found', 404);
    return o;
  };
  const owes = (c) => [...orders.values()].some((o) => o.customer === c && ['delivered', 'cancelled'].includes(o.status) && toPay(o) > o.paid);

  async function place(who, body) {
    let customer = who;
    if (who.role === 'admin') { customer = find(people, body.customer_id); need(customer.role === 'customer', 'not a customer', 404); }
    else if (bug('body-fields') && body.customer_id) customer = find(people, body.customer_id);
    need(Array.isArray(body.items) && body.items.length >= 1 && body.items.length <= 50, 'items are wrong', 400);
    const items = body.items.map((i) => {
      need(i && typeof i === 'object', 'an item is wrong', 400);
      const bouquet = find(bouquets, i.bouquet_id), quantity = whole(i.quantity, 1, 100000);
      return { bouquet, quantity, unit: bouquet.price };
    });
    need(new Set(items.map((i) => i.bouquet)).size === items.length, 'the same bouquet twice', 400);
    const date = dayIn(body.delivery_date);
    const zone = body.zone_id === null ? null : find(zones, body.zone_id);
    need(zone ? body.address !== null && body.address !== undefined : true, 'a delivery needs an address', 400);
    const address = body.address === null || body.address === undefined ? null : text(body.address, 500);
    const recipient = text(body.recipient);
    const message = body.message === null || body.message === undefined ? null : text(body.message, 500);
    const admin = who.role === 'admin';
    need(items.every((i) => i.bouquet.onSale) || off('r07'), 'not on sale');
    if (!admin) {
      need(off('r01') ? date >= today() : date > today(), 'too soon');
      need(off('r03') || date <= plus(today(), 30), 'too far ahead');
      need(off('r04') || items.reduce((s, i) => s + i.quantity, 0) <= 20, 'too many bouquets');
      need(off('r13') || !owes(customer), 'you owe for an earlier order');
    }
    need(off('r02') || date >= today(), 'that day has passed');
    const stems = [...stemsOf(items)];
    return alone(['stock'], async () => {
      const enough = () => need(off('r08') || stems.every(([flower, n]) => flower.stock >= n), 'not enough flowers');
      if (bug('per-line-stock')) need(items.every((i) => i.bouquet.stems.every((s) => s.flower.stock >= s.count * i.quantity)), 'not enough flowers'); else if (!bug('half-stock')) enough();
      if (bug('last-stems-race')) await gap();
      if (bug('half-stock')) for (const [flower, n] of stems) { need(flower.stock >= n, 'not enough flowers'); flower.stock -= n; }
      else { if (!bug('last-stems-race') && !bug('per-line-stock')) enough(); for (const [flower, n] of stems) flower.stock -= n; }
      const o = { id: nextId(), customer, status: 'placed', date, zone, fee: zone?.fee ?? 0, address, recipient, message, items, paid: 0, charge: 0, again: 0, florist: null, driver: null, reason: null, seq: ++seq };
      orders.set(String(o.id), o);
      if (bug('body-fields')) { if (body.status) o.status = body.status; if (body.paid_minor) o.paid = body.paid_minor; }
      return [orderView(o, who), o.id];
    });
  }

  // A step of an order: who may, from where, and what it does. `race` names the fault that reads before and writes later.
  async function step(o, race, check, act) {
    return alone([o.id], async () => {
      check();
      if (bug(race)) await gap();
      act();
      return o;
    });
  }

  const route = async ({ call, who, body, id, only, url, path, idem }) => {
    const person = () => { const o = find(orders, id); return mine(o, who); };
    const moved = async (p) => { const o = await p; return [200, orderView(o, who)]; };
    const already = (o, status, is = true) => way('again-200') && o.status === status && is;
    switch (call) {
      case 'POST people': {
        only('admin');
        need(['customer', 'florist', 'driver'].includes(body.role), 'role is wrong', 400);
        const p = { id: nextId(), name: text(body.name), role: body.role };
        const key = f.newKey();
        people.set(String(p.id), p);
        keys.set(key, p);
        return [201, { ...extra(), id: p.id, name: p.name, role: p.role, api_key: key }];
      }
      case 'POST flowers': {
        only('admin');
        const x = { id: nextId(), name: text(body.name), stock: whole(body.stock, 0, 1e7) };
        flowers.set(String(x.id), x);
        return [201, flowerView(x)];
      }
      case 'GET flowers': only('admin', 'florist'); return [200, { flowers: [...flowers.values()].map(flowerView) }];
      case 'POST flowers/*/deliveries': {
        only('admin');
        return once(who, path, body, idem, 'r29', (i) => flowerView(flowers.get(String(i))), async () => {
          const x = find(flowers, id), n = whole(body.stems, 1, 1e7), seen = x.stock;
          if (bug('delivery-lost')) await gap();
          x.stock = (bug('delivery-lost') ? seen : x.stock) + n;
          return [flowerView(x), x.id];
        });
      }
      case 'POST flowers/*/waste': {
        only('admin', 'florist');
        const x = find(flowers, id), n = whole(body.stems, 1, 1e7);
        return alone(['stock'], async () => {
          const enough = () => need(off('r30') || x.stock >= n, 'not that many in stock');
          enough();
          if (bug('waste-race')) await gap(); else enough();
          x.stock -= n;
          return [200, flowerView(x)];
        });
      }
      case 'POST bouquets': {
        only('admin');
        need(Array.isArray(body.stems) && body.stems.length >= 1 && body.stems.length <= 50, 'stems are wrong', 400);
        const stems = body.stems.map((s) => ({ flower: find(flowers, s?.flower_id), count: whole(s?.count, 1, 1000) }));
        need(new Set(stems.map((s) => s.flower)).size === stems.length, 'the same flower twice', 400);
        const b = { id: nextId(), name: text(body.name), price: whole(body.price_minor, 0, 1e9), stems, onSale: true };
        bouquets.set(String(b.id), b);
        return [201, bouquetView(b)];
      }
      case 'PUT bouquets/*': {
        only('admin');
        const b = find(bouquets, id), p = whole(body.price_minor, 0, 1e9);
        need(typeof body.on_sale === 'boolean', 'on_sale is wrong', 400);
        b.price = p;
        b.onSale = body.on_sale;
        return [200, bouquetView(b)];
      }
      case 'GET bouquets': return [200, { bouquets: [...bouquets.values()].map(bouquetView) }];
      case 'POST zones': {
        only('admin');
        const z = { id: nextId(), name: text(body.name), fee: whole(body.fee_minor, 0, 1e9) };
        zones.set(String(z.id), z);
        return [201, zoneView(z)];
      }
      case 'PUT zones/*': { only('admin'); const z = find(zones, id); z.fee = whole(body.fee_minor, 0, 1e9); return [200, zoneView(z)]; }
      case 'GET zones': return [200, { zones: [...zones.values()].map(zoneView) }];
      case 'POST orders':
        only('customer', 'admin');
        return once(who, path, body, idem, 'r29', (i) => orderView(orders.get(String(i)), who), () => place(who, body));
      case 'GET orders': {
        const list = [...orders.values()].filter((o) => who.role === 'customer' ? o.customer === who || off('r14') : true);
        list.sort(off('r32') ? (a, b) => b.seq - a.seq : (a, b) => a.date.localeCompare(b.date) || a.seq - b.seq);
        return [200, { orders: list.map((o) => orderView(o, who)) }];
      }
      case 'GET orders/*': return [200, orderView(person(), who)];
      case 'POST orders/*/start': {
        only('florist');
        const o = find(orders, id);
        if (already(o, 'preparing', o.florist === who)) return [200, orderView(o, who)];
        const room = () => need(off('r19') || [...orders.values()].filter((x) => x.florist === who && x.status === 'preparing').length < 3, 'too many on your table');
        return moved(alone([`f${who.id}`, o.id], async () => {
          need(o.status === 'placed', 'not waiting to be made');
          need(off('r17') || o.date <= plus(today(), 1), 'too early to make it');
          room();
          if (bug('start-race') || bug('florist-limit-race')) await gap();
          if (!bug('start-race')) need(o.status === 'placed', 'not waiting to be made');
          if (!bug('florist-limit-race')) room();
          o.status = 'preparing';
          o.florist = who;
          return o;
        }));
      }
      case 'POST orders/*/ready': {
        only('florist');
        const o = find(orders, id);
        if (already(o, 'ready', o.florist === who)) return [200, orderView(o, who)];
        return moved(step(o, 'none', () => { need(o.status === 'preparing', 'not being made'); need(off('r18') || o.florist === who, 'another florist is making it'); }, () => { o.status = 'ready'; }));
      }
      case 'POST orders/*/out': {
        only('driver');
        const o = find(orders, id);
        if (already(o, 'out', o.driver === who)) return [200, orderView(o, who)];
        const load = () => need(off('r22') || [...orders.values()].filter((x) => x.driver === who && x.status === 'out').length < 5, 'too many out');
        return moved(alone([`d${who.id}`, o.id], async () => {
          need(o.status === 'ready', 'not ready');
          need(o.zone, 'it is collected at the shop');
          need(off('r20') || o.date === today(), 'not the day');
          load();
          if (bug('out-race') || bug('driver-limit-race')) await gap();
          if (!bug('out-race')) need(o.status === 'ready', 'not ready');
          if (!bug('driver-limit-race')) load();
          o.status = 'out';
          o.driver = who;
          return o;
        }));
      }
      case 'POST orders/*/delivered': {
        only('driver', 'admin');
        const o = find(orders, id);
        if (already(o, 'delivered', who.role === 'admin' ? !o.zone : o.driver === who)) return [200, orderView(o, who)];
        return moved(step(o, 'none', () => {
          if (who.role === 'admin') { need(!o.zone || bug('admin-acts'), 'a driver takes it'); need(o.status === 'ready' || (bug('admin-acts') && o.status === 'out'), 'not ready'); need(!off('r26'), 'the shop does not hand over'); }
          else { need(o.status === 'out', 'not out'); need(off('r21') || o.driver === who, 'another driver has it'); }
        }, () => { o.status = 'delivered'; }));
      }
      case 'POST orders/*/failed': {
        only('driver');
        const o = find(orders, id);
        const reason = body.reason === undefined || body.reason === null || body.reason === '' ? (off('r23') ? null : refuse(400, 'say why')) : text(body.reason, 500);
        if (already(o, 'failed', o.driver === who)) return [200, orderView(o, who)];
        return moved(step(o, 'none', () => { need(o.status === 'out', 'not out'); need(off('r21') || o.driver === who, 'another driver has it'); }, () => { o.status = 'failed'; o.reason = reason; }));
      }
      case 'POST orders/*/reschedule': {
        only('admin');
        const o = find(orders, id), date = dayIn(body.delivery_date);
        return moved(step(o, 'reschedule-race', () => {
          need(o.status === 'failed', 'it did not fail');
          need(date >= today(), 'that day has passed');
          need(off('r25') || o.again < 1, 'only once');
        }, () => { o.again += 1; o.date = date; o.status = 'ready'; o.driver = null; }));
      }
      case 'POST orders/*/cancel': {
        only('customer', 'admin');
        const o = person();
        if (already(o, 'cancelled')) return [200, orderView(o, who)];
        let was;
        return moved(step(o, 'cancel-race', () => {
          was = o.status;
          const from = who.role === 'customer' ? (off('r09') ? ['placed', 'preparing', 'ready'] : ['placed']) : (off('r10') ? ['placed'] : ['placed', 'preparing', 'ready']);
          need(from.includes(o.status) || (bug('cancel-again') && o.status === 'cancelled'), 'it cannot be cancelled now');
        }, () => {
          if (was === 'placed' || off('r11') || (bug('cancel-again') && o.status === 'cancelled')) giveBack(o);
          o.charge = who.role === 'customer' && !off('r12') && o.date <= plus(today(), 1) ? Math.floor((price(o).goods + 1) / 2) : 0;
          o.status = 'cancelled';
        }));
      }
      case 'POST orders/*/payments':
      case 'POST orders/*/refunds': {
        only('admin');
        const back = call.endsWith('refunds');
        return once(who, path, body, idem, 'r29', (i) => orderView(orders.get(String(i)), who), async () => {
          const o = find(orders, id), amount = whole(body.amount_minor, 1, 1e12);
          const room = () => need(off(back ? 'r28' : 'r27') || amount <= (back ? o.paid - toPay(o) : toPay(o) - o.paid), back ? 'more than was paid too much' : 'more than what is to pay');
          room();
          if (bug(back ? 'refund-race' : 'payment-race')) await gap(); else room();
          o.paid += back ? -amount : amount;
          return [orderView(o, who), o.id];
        });
      }
      case 'GET worksheet': {
        only('admin', 'florist');
        const date = dayIn(url.searchParams.get('date'));
        const open = [...orders.values()].filter((o) => o.date === date && (off('r31') ? o.status !== 'delivered' : ['placed', 'preparing'].includes(o.status)));
        const sums = stemsOf(open.flatMap((o) => o.items));
        return [200, { date, flowers: [...sums].map(([x, n]) => ({ flower_id: x.id, name: x.name, stems: n })) }];
      }
      default: return refuse(404, 'not found');
    }
  };
  return f.handler(route);
}

export const start = ({ port, adminKey, flags: on = [] }) => listen({ port, handle: service({ adminKey, flags: on }) });
