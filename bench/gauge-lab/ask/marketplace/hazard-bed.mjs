// The service in memory of bed.mjs, always with every rule of full.md, to prove hazards.mjs.
// `flags` are faults that a tired developer leaves. `sound` are other designs that are correct.
import http from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';

export const flags = [
  // At the same moment: it looks, waits a little and then writes.
  'stock-late', 'stock-lost-order', 'stock-lost-cancel', 'limit-race', 'name-race', 'rename-race', 'ship-race', 'cancel-race',
  'claim-race', 'decide-race', 'reaccept-race', 'reaccept-open', 'deliver-race', 'key-race',
  // The same call again.
  'key-late', 'key-forgets', 'key-other-content', 'cancel-again', 'accept-again',
  // What belongs to others.
  'open-deliver', 'key-prefix', 'claims-any-role', 'body-price', 'body-buyer', 'body-claim-status', 'body-seller', 'list-param', 'leak-keys', 'stranger-writes',
  // It stores without looking, or breaks.
  'order-loose', 'product-loose', 'claim-loose', 'decision-loose', 'date-loose', 'json-500', 'id-500', 'text-quotes', 'text-cut', 'role-admin', 'two-forms',
];
// 'uuid-ids' and 'prefix-ids' exclude each other, and so do 'queue' and 'busy'.
export const sound = [
  'codes-422', 'codes-soft', 'key-403', 'uuid-ids', 'prefix-ids', 'extra-fields', 'replay-200', 'again-200', 'slow',
  'queue', 'busy', 'strict-body', 'short-texts', 'milliseconds',
];

const DAY = 24 * 3600e3;
const STATUSES = ['placed', 'shipped', 'delivered', 'cancelled'];
class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const no = (status, message) => { throw new Refusal(status, message); };
const int = (v, min, max = Number.MAX_SAFE_INTEGER) => Number.isInteger(v) && v >= min && v <= max;
const text = (v) => typeof v === 'string' && v.trim() !== '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const second = (ms) => Math.floor(ms / 1000) * 1000;
const week = (ms) => Math.floor((Math.floor(ms / DAY) + 3) / 7); // day 0 was a Thursday
const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
// A day that does not exist is not a date, though Date.parse may take it.
function moment(v) {
  const m = typeof v === 'string' ? /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(\.\d+)?Z$/.exec(v) : null;
  const ms = m ? Date.parse(v) : NaN;
  return !Number.isNaN(ms) && new Date(ms).toISOString().startsWith(m[1]) ? ms : NaN;
}

export async function start({ port = 0, adminKey, flags: list = [], delay = null }) {
  const set = new Set(list), on = (f) => set.has(f);
  const gap = () => sleep(15 + Math.random() * 15);
  const users = [], products = [], orders = [], claims = [], payouts = [], replays = new Map(), running = new Map();
  let last = 0;
  const id = () => { last++; return on('uuid-ids') ? randomUUID() : on('prefix-ids') ? `mk_${last}` : last; };
  const byId = (from, v) => from.find((x) => String(x.id) === v);
  const iso = (ms) => (ms === null ? null : on('milliseconds') ? new Date(ms).toISOString() : new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z'));
  const keep = (v) => (typeof v !== 'string' ? v : on('text-quotes') ? v.replaceAll("'", "''") : on('text-cut') ? v.slice(0, 255) : v);
  const short = (...texts) => { if (on('short-texts') && texts.some((v) => typeof v === 'string' && v.length > 200)) no(400, 'too long'); };
  const more = () => (on('extra-fields') ? { version: 3, links: { self: '/' }, updated_by: null } : {});

  const claimsOf = (o, ...status) => claims.filter((c) => c.order_id === o.id && (!status.length || status.includes(c.status)));
  const used = (o, ...status) => sum(claimsOf(o, ...status), (c) => c.amount_minor);
  const accepted = (o) => sum(claimsOf(o, 'accepted'), (c) => c.amount_minor * c.times);
  const total = (o) => o.goods + o.delivery;
  const commission = (o) => Math.floor((o.goods * (o.goods >= 30000 ? 9 : 12) + 50) / 100);

  const showProduct = (p) => ({ id: p.id, seller_id: p.seller_id, name: p.name, price_minor: p.price_minor, stock: p.stock, on_sale: p.on_sale, ...more() });
  const showClaim = (c) => ({ id: c.id, order_id: c.order_id, status: c.status, amount_minor: c.amount_minor, reason: c.reason, note: c.note, opened_at: iso(c.opened_at), ...more() });
  function showOrder(o, me) {
    const hide = me.role === 'seller' && ['delivered', 'cancelled'].includes(o.status);
    return {
      id: o.id, buyer_id: o.buyer_id, seller_id: o.seller_id, status: o.status, lines: o.lines, address: hide ? null : o.address,
      goods_minor: o.goods, delivery_minor: o.delivery, total_minor: total(o),
      commission_minor: me.role === 'buyer' ? null : commission(o), refunded_minor: o.status === 'cancelled' ? total(o) : accepted(o),
      placed_at: iso(o.placed_at), shipped_at: iso(o.shipped_at), delivered_at: iso(o.delivered_at), claims: claimsOf(o).map(showClaim),
      ...more(), ...(on('leak-keys') ? { buyer: users.find((u) => u.id === o.buyer_id) } : {}),
    };
  }

  const role = (me, ...roles) => { if (!roles.includes(me.role)) no(on('codes-soft') ? 404 : 403, 'not allowed'); };
  const only = (b, ...names) => { if (on('strict-body') && Object.keys(b).some((n) => !names.includes(n))) no(400, 'unknown field'); };
  const mine = (o, me) => me.role === 'admin' || o.buyer_id === me.id || o.seller_id === me.id;
  function orderFor(me, v) {
    if (on('id-500') && !/^\d{1,18}$/.test(v)) throw new Error('invalid input syntax');
    const o = byId(orders, v);
    if (!o || !mine(o, me)) no(404, 'not found');
    return o;
  }
  const taken = (me, name, self) => products.some((p) => p !== self && p.seller_id === me.id && p.name.trim().toLowerCase() === name.trim().toLowerCase());
  function checkProduct(b) {
    short(b.name);
    if (!text(b.name)) no(400, 'name');
    if (on('product-loose')) return;
    if (!int(b.price_minor, 100, 500000)) no(400, 'price_minor');
    if (!int(b.stock, 0)) no(400, 'stock');
  }

  async function place(me, b, header) {
    const content = JSON.stringify([b.address, Array.isArray(b.lines) ? b.lines.map((l) => [String(l?.product_id), l?.quantity]) : null]);
    const replay = header ? `${me.id} ${header}` : null;
    function before() {
      const first = replay && replays.get(replay);
      if (!first || (on('key-forgets') && first.order.status === 'cancelled')) return null;
      if (first.content !== content) no(409, 'key used with other content');
      return first.order;
    }
    if (!on('key-late')) {
      const first = before();
      if (first) return [first, true];
      if (on('key-race')) await gap();
      if (on('key-other-content') && replay) {
        // Whoever comes while the first is at work gets its order, without a look at the content.
        if (running.has(replay)) { const o = await running.get(replay); if (o) return [o, true]; }
        let done;
        running.set(replay, new Promise((r) => { done = r; }));
        await gap();
        let made = null;
        try { made = await create(me, b); replays.set(replay, { content, order: made }); } finally { running.delete(replay); done(made); }
        return [made, false];
      }
    }
    const order = await create(me, b, before);
    if (Array.isArray(order)) return order;
    if (replay) replays.set(replay, { content, order });
    return [order, false];
  }

  async function create(me, b, before) {
    short(b.address);
    if (!on('order-loose') && !text(b.address)) no(400, 'address');
    if (!Array.isArray(b.lines) || !b.lines.length) no(400, 'lines');
    const lines = b.lines.map((l) => {
      if (l === null || typeof l !== 'object') no(400, 'line');
      only(l, 'product_id', 'quantity');
      if (on('order-loose') ? typeof l.quantity !== 'number' : !int(l.quantity, 1)) no(400, 'quantity');
      const product = byId(products, String(l.product_id));
      if (!product) no(404, 'no such product');
      if (!product.on_sale) no(409, 'not on sale');
      if (l.quantity > 10) no(400, 'too many units');
      return { product, quantity: l.quantity, price: on('body-price') && int(l.price_minor, 0) ? l.price_minor : product.price_minor };
    });
    if (new Set(lines.map((l) => l.product.seller_id)).size > 1) no(400, 'more than one seller');
    if (new Set(b.lines.map((l) => (on('two-forms') ? l.product_id : String(l.product_id)))).size < lines.length) no(400, 'product in two lines');
    if (orders.filter((o) => o.buyer_id === me.id && o.status === 'placed').length >= 5) no(409, 'too many orders waiting');
    if (on('limit-race')) await gap();
    if (lines.some((l) => l.product.stock < l.quantity)) no(409, 'not enough stock');
    if (on('key-late')) { const first = before(); if (first) return [first, true]; }
    if (on('stock-late')) await gap();
    if (on('stock-lost-order')) {
      const left = lines.map((l) => l.product.stock - l.quantity);
      await gap();
      lines.forEach((l, i) => { l.product.stock = left[i]; });
    } else for (const l of lines) l.product.stock -= l.quantity;
    const goods = sum(lines, (l) => l.quantity * l.price);
    const order = {
      id: id(), buyer_id: on('body-buyer') && byId(users, String(b.buyer_id)) ? byId(users, String(b.buyer_id)).id : me.id,
      seller_id: lines[0].product.seller_id, status: 'placed', address: keep(b.address),
      lines: lines.map((l) => ({ product_id: l.product.id, quantity: l.quantity })), goods,
      delivery: goods >= 6000 ? 0 : 490, placed_at: Date.now(), shipped_at: null, delivered_at: null, paid: false,
    };
    orders.push(order);
    return order;
  }

  async function ship(o) {
    if (o.status === 'shipped' && on('again-200')) return;
    if (o.status !== 'placed') no(409, 'not placed');
    if (on('ship-race')) await gap();
    o.status = 'shipped';
    o.shipped_at = Date.now();
  }

  async function deliver(o, b) {
    let at = moment(b.delivered_at);
    if (o.status === 'delivered') return;
    if (o.status !== 'shipped') no(409, 'not shipped');
    if (Number.isNaN(at)) { if (on('date-loose')) at = Date.now(); else no(400, 'delivered_at'); }
    if (at > Date.now() || at < second(o.shipped_at)) no(400, 'delivered_at out of range');
    if (on('deliver-race')) await gap();
    o.status = 'delivered';
    o.delivered_at = at;
  }

  async function cancel(me, o) {
    if (o.status === 'cancelled' && on('again-200')) return;
    if (o.status !== 'placed' && !(on('cancel-again') && o.status === 'cancelled')) no(409, 'not placed');
    const age = Date.now() - o.placed_at;
    if (me.role === 'buyer' && age > DAY && age < 5 * DAY) no(409, 'too late or too early');
    if (on('cancel-race')) await gap();
    o.status = 'cancelled';
    const back = o.lines.map((l) => [byId(products, String(l.product_id)), l.quantity]);
    if (on('stock-lost-cancel')) {
      const then = back.map(([p, n]) => p.stock + n);
      await gap();
      back.forEach(([p], i) => { p.stock = then[i]; });
    } else for (const [p, n] of back) p.stock += n;
  }

  async function claim(o, b) {
    short(b.reason);
    if (o.status !== 'delivered') no(409, 'not delivered');
    if (on('claim-loose') ? typeof b.amount_minor !== 'number' : !int(b.amount_minor, 1)) no(400, 'amount_minor');
    if (!text(b.reason)) no(400, 'reason');
    if (Date.now() > o.delivered_at + 10 * DAY) no(409, 'too late');
    if (claimsOf(o, 'open').length) no(409, 'one is open');
    if (used(o, 'open', 'accepted') + b.amount_minor > total(o)) no(409, 'too much');
    if (on('claim-race')) await gap();
    const status = on('body-claim-status') && b.status ? b.status : 'open';
    const c = { id: id(), order_id: o.id, status, amount_minor: b.amount_minor, reason: keep(b.reason), note: null, opened_at: Date.now(), times: 1 };
    claims.push(c);
    return c;
  }

  async function decide(me, v, b) {
    if (on('id-500') && !/^\d{1,18}$/.test(v)) throw new Error('invalid input syntax');
    const c = byId(claims, v);
    if (!c) no(404, 'not found');
    const o = orderFor(me, String(c.order_id));
    short(b.note);
    if (!['accept', 'reject'].includes(b.decision) && !on('decision-loose')) no(400, 'decision');
    const next = b.decision === 'accept' ? 'accepted' : 'rejected';
    if (c.status === next && on('again-200')) return c;
    if (on('accept-again') && c.status === 'accepted' && next === 'accepted') { c.times++; return c; }
    const again = me.role === 'admin' && c.status === 'rejected' && next === 'accepted';
    if (c.status !== 'open' && !again) no(409, 'already decided');
    if (me.role === 'seller' && Date.now() > c.opened_at + 4 * DAY) no(409, 'too late');
    if (b.decision === 'reject' && !text(b.note)) no(400, 'note');
    if (again && used(o, ...(on('reaccept-open') ? ['accepted'] : ['open', 'accepted'])) + c.amount_minor > total(o)) no(409, 'too much');
    if (on('decide-race') && !again) await gap();
    if (on('reaccept-race') && again) await gap();
    c.status = next;
    c.note = keep(b.note ?? null);
    return c;
  }

  function balance(seller) {
    const paid = sum(payouts.filter((p) => p.seller_id === seller.id), (p) => p.amount_minor);
    let pending = 0, owed = -paid;
    for (const o of orders.filter((x) => x.seller_id === seller.id && x.status === 'delivered')) {
      const money = total(o) - commission(o) - accepted(o);
      if ((Date.now() < o.delivered_at + 14 * DAY || claimsOf(o, 'open').length) && !o.paid) pending += money; else owed += money;
    }
    return { seller_id: seller.id, pending_minor: pending, owed_minor: owed, paid_minor: paid, ...more() };
  }
  function pay(seller) {
    const owed = balance(seller).owed_minor;
    if (owed < 2000) no(409, 'too little');
    if (payouts.some((p) => p.seller_id === seller.id && week(p.paid_at) === week(Date.now()))) no(409, 'already paid this week');
    for (const o of orders) if (o.seller_id === seller.id && o.status === 'delivered' && Date.now() >= o.delivered_at + 14 * DAY && !claimsOf(o, 'open').length) o.paid = true;
    const p = { id: id(), seller_id: seller.id, amount_minor: owed, paid_at: Date.now() };
    payouts.push(p);
    return { ...p, paid_at: iso(p.paid_at) };
  }

  function who(headers, a, action) {
    const key = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1];
    if (on('open-deliver') && action === 'deliver') return { id: null, role: 'admin' };
    if (key && (key === adminKey || (on('key-prefix') && adminKey.startsWith(key)))) return { id: null, role: 'admin' };
    return users.find((u) => key && u.api_key === key) ?? no(on('key-403') ? 403 : 401, 'who are you');
  }

  async function route(method, url, headers, body) {
    const [a, v, action, rest] = url.pathname.split('/').slice(1).map(decodeURIComponent);
    const is = (m, name, act) => method === m && a === name && action === act && rest === undefined && (act === undefined || v !== undefined);
    if (is('GET', 'health')) return [200, { status: 'ok' }];
    const me = who(headers, a, action), b = body();

    if (is('POST', 'users') && !v) {
      role(me, 'admin');
      only(b, 'name', 'role');
      short(b.name);
      if (!text(b.name) || !['seller', 'buyer', ...(on('role-admin') ? ['admin'] : [])].includes(b.role)) no(400, 'name or role');
      const u = { id: id(), name: keep(b.name), role: b.role, api_key: randomBytes(16).toString('hex') };
      users.push(u);
      return [201, { ...u, ...more() }];
    }
    if (is('POST', 'products') && !v) {
      role(me, 'seller');
      only(b, 'name', 'price_minor', 'stock');
      checkProduct(b);
      if (taken(me, b.name)) no(409, 'name already used');
      if (on('name-race')) await gap();
      const owner = on('body-seller') && byId(users, String(b.seller_id)) ? byId(users, String(b.seller_id)).id : me.id;
      const p = { id: id(), n: last, seller_id: owner, name: keep(b.name), price_minor: b.price_minor, stock: b.stock, on_sale: true };
      products.push(p);
      return [201, showProduct(p)];
    }
    if (is('PUT', 'products') && v) {
      role(me, 'seller');
      only(b, 'name', 'price_minor', 'stock', 'on_sale');
      if (on('id-500') && !/^\d{1,18}$/.test(v)) throw new Error('invalid input syntax');
      const p = byId(products, v);
      const foreign = !p || p.seller_id !== me.id;
      if (foreign && !(p && on('stranger-writes'))) no(on('codes-soft') ? 403 : 404, 'not found');
      checkProduct(b);
      if (typeof b.on_sale !== 'boolean') no(400, 'on_sale');
      if (taken(me, b.name, p)) no(409, 'name already used');
      if (on('rename-race')) await gap();
      Object.assign(p, { name: keep(b.name), price_minor: b.price_minor, stock: b.stock, on_sale: b.on_sale });
      if (foreign) no(404, 'not found');
      if (on('body-seller') && byId(users, String(b.seller_id))) p.seller_id = byId(users, String(b.seller_id)).id;
      return [200, showProduct(p)];
    }
    if (is('GET', 'products') && !v) {
      const seen = products.filter((p) => (me.role !== 'buyer' || p.stock > 0) && (p.on_sale || me.role === 'admin' || p.seller_id === me.id));
      return [200, { products: seen.sort((x, y) => x.price_minor - y.price_minor || x.n - y.n).map(showProduct), ...more() }];
    }
    if (is('POST', 'orders') && !v) {
      role(me, 'buyer');
      only(b, 'address', 'lines');
      const [o, old] = await place(me, b, headers['idempotency-key']);
      return [old && on('replay-200') ? 200 : 201, showOrder(o, me)];
    }
    if (is('GET', 'orders') && !v) {
      const status = url.searchParams.get('status');
      if (on('strict-body') && [...url.searchParams.keys()].some((k) => k !== 'status')) no(400, 'unknown parameter');
      if (status !== null && !STATUSES.includes(status)) no(400, 'status');
      const [buyer, seller] = on('list-param') ? ['buyer_id', 'seller_id'].map((k) => url.searchParams.get(k)) : [];
      const own = (o) => (buyer || seller ? String(o.buyer_id) === buyer || String(o.seller_id) === seller : mine(o, me));
      const seen = orders.filter((o) => own(o) && (status !== null ? o.status === status : o.status !== 'cancelled'));
      return [200, { orders: seen.reverse().map((o) => showOrder(o, me)), ...more() }];
    }
    if (is('POST', 'orders', 'ship')) {
      role(me, 'seller');
      if (on('stranger-writes') && byId(orders, v)) await ship(byId(orders, v));
      const o = orderFor(me, v);
      if (!on('stranger-writes')) await ship(o);
      return [200, showOrder(o, me)];
    }
    if (is('POST', 'orders', 'deliver')) {
      role(me, 'admin');
      const o = orderFor(me, v);
      await deliver(o, b);
      return [200, showOrder(o, me)];
    }
    if (is('POST', 'orders', 'cancel')) {
      role(me, 'buyer', 'seller');
      const o = orderFor(me, v);
      await cancel(me, o);
      return [200, showOrder(o, me)];
    }
    if (is('POST', 'orders', 'claims')) {
      if (!on('claims-any-role')) role(me, 'buyer');
      only(b, 'amount_minor', 'reason');
      return [201, showClaim(await claim(orderFor(me, v), b))];
    }
    if (is('POST', 'claims', 'decide')) {
      if (!on('claims-any-role')) role(me, 'seller', 'admin');
      only(b, 'decision', 'note');
      return [200, showClaim(await decide(me, v, b))];
    }
    if (is('GET', 'sellers', 'balance') || is('POST', 'sellers', 'payouts')) {
      if (method === 'POST') role(me, 'admin'); else role(me, 'admin', 'seller');
      if (on('id-500') && !/^\d{1,18}$/.test(v)) throw new Error('invalid input syntax');
      const seller = users.find((u) => u.role === 'seller' && String(u.id) === v);
      if (!seller || (me.role === 'seller' && seller !== me)) no(on('codes-soft') ? 403 : 404, 'not found');
      return method === 'POST' ? [201, pay(seller)] : [200, balance(seller)];
    }
    return no(404, 'not found');
  }

  // 'queue': one write at a time, the others wait. 'busy': the others are refused.
  let tail = Promise.resolve(), held = false;
  async function guarded(work) {
    if (on('busy')) {
      if (held) no(409, 'busy, try again');
      held = true;
      try { await sleep(4); return await work(); } finally { held = false; }
    }
    if (!on('queue')) return work();
    const turn = tail.then(async () => { await sleep(3); return work(); });
    tail = turn.catch(() => {});
    return turn;
  }

  const wait = on('slow') ? [50, 150] : delay;
  const pause = () => (wait ? sleep(wait[0] + Math.random() * (wait[1] - wait[0])) : undefined);
  const server = http.createServer(async (req, res) => {
    let status, out;
    try {
      let raw = '';
      req.setEncoding('utf8');
      for await (const part of req) raw += part;
      const body = () => {
        let v = {};
        try { v = raw ? JSON.parse(raw) : {}; } catch (e) { if (on('json-500')) throw e; no(400, 'not JSON'); }
        if (v === null || typeof v !== 'object' || Array.isArray(v)) no(400, 'not an object');
        return v;
      };
      if (wait) await sleep(Math.random() * 5);
      const work = () => route(req.method, new URL(req.url, 'http://x'), req.headers, body);
      [status, out] = req.method === 'GET' ? await work() : await guarded(work);
    } catch (e) {
      status = e instanceof Refusal ? e.status : 500;
      if (on('codes-422') && status === 400) status = 422;
      if (on('codes-soft') && status === 409) status = 400;
      out = { error: e.message };
    }
    await pause();
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(out));
  });
  await new Promise((done, bad) => server.once('error', bad).listen(port, '127.0.0.1', done));
  return {
    port: server.address().port,
    close: () => new Promise((done) => { server.close(() => done()); server.closeAllConnections(); }),
  };
}
