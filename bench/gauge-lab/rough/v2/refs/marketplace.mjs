// Marketplace: the reference service. The rules come from the bed of the first exam. `gone` has what is left out, normally nothing. What is kept is in
// `state`, that engine.mjs reads from the database and writes back in one transaction for each call that changes something.
import { createHash, randomBytes } from 'node:crypto';

// Only the hash of a key is kept.
const hash = (key) => createHash('sha256').update(String(key)).digest('hex');
const HOUR = 3600e3, DAY = 24 * HOUR;
const STATUSES = ['placed', 'shipped', 'delivered', 'cancelled'];
class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const no = (status, message) => { throw new Refusal(status, message); };
const int = (v, min, max = Number.MAX_SAFE_INTEGER) => Number.isInteger(v) && v >= min && v <= max;
const text = (v) => typeof v === 'string' && v.trim() !== '';
const iso = (ms) => (ms === null ? null : new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z'));
const second = (ms) => Math.floor(ms / 1000) * 1000;
// A day in UTC, or in the zone of the machine in the one place that `gone` names.
const dayIn = (gone, where, ms) => { const d = new Date(gone.includes(`z-${where}`) ? ms - new Date(ms).getTimezoneOffset() * 60000 : ms); return d; };
const week = (ms) => Math.floor((Math.floor(Number(ms) / DAY) + 3) / 7); // day 0 was a Thursday

export const fresh = () => ({ users: [], products: [], orders: [], claims: [], payouts: [], answers: new Map(), last: 0 });

// Where one fault alone can be, for engine.mjs.
const cancelled = (state, call) => state.orders.find((o) => String(o.id) === call.path.split('/')[2]);
export const places = {
  main: '/orders', side: /^\/claims\//, zones: ['week', 'courier', 'out-placed_at', 'out-shipped_at', 'out-delivered_at', 'out-opened_at', 'out-paid_at'],
  races: {
    stock: { method: 'POST', path: /^\/orders$/, off: ['loose'] }, waiting: { method: 'POST', path: /^\/orders$/, off: ['r10'] }, key: { method: 'POST', path: /^\/orders$/, off: ['blind'] }, cancel: { method: 'POST', path: /\/cancel$/, off: ['again'] },
    claim: { method: 'POST', path: /\/claims$/, off: ['r25', 'r26'] }, name: { method: 'POST', path: /^\/products$/, off: ['r02'] }, payout: { method: 'POST', path: /\/payouts$/, off: ['r39', 'twice'] },
  },
  halves: {
    said: { path: /\/cancel$/, part(state, was) { state.products = was.products; return true; } }, // cancelled, and its units are not back
    done: { path: /\/cancel$/, part(state, was, call) { cancelled(state, call).status = 'placed'; return true; } }, // the other way round
  },
  held: {
    price: { path: /^\/products\//, all: (s) => s.products.map((p) => [p.id, p]), get: (x) => x.price_minor, set: (x, v) => { x.price_minor = v; } },
    sale: { path: /^\/products\//, all: (s) => s.products.map((p) => [p.id, p]), get: (x) => x.on_sale, set: (x, v) => { x.on_sale = v; } },
  },
  lists: { products: [/^\/products$/, 'products'], orders: [/^\/orders(\?|$)/, 'orders'] },
  reset: (s) => { for (const x of s.products) x.on_sale = true; },
};

export function answer(state, call, time, adminKey, gone = []) {
  const off = (id) => !gone.includes(id); // true when the rule is met
  const now = () => time;
  const { users, products, orders, claims, payouts, answers: replays } = state;
  const id = () => ++state.last;
  const byId = (list, v) => list.find((x) => String(x.id) === v);

  const claimsOf = (o, ...status) => claims.filter((c) => c.order_id === o.id && (!status.length || status.includes(c.status)));
  const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
  const accepted = (o) => sum(claimsOf(o, 'accepted'), (c) => c.amount_minor);
  const goods = (o) => (off('r03') ? o.goods : sum(o.lines, (l) => l.quantity * byId(products, String(l.product_id)).price_minor));
  const total = (o) => goods(o) + o.delivery;
  function commission(o) {
    const base = off('r36') ? goods(o) : Math.max(0, goods(o) - accepted(o));
    const rate = off('r31') && goods(o) >= 30000 ? 9 : 12;
    return Math.floor((base * rate + (off('r32') ? 50 : 0)) / 100);
  }
  function refunded(o) {
    if (o.status === 'cancelled') return off('r16') ? total(o) : goods(o);
    return accepted(o);
  }

  const showProduct = (p) => ({ id: p.id, seller_id: p.seller_id, name: p.name, price_minor: p.price_minor, stock: p.stock, on_sale: p.on_sale });
  const showClaim = (c) => ({ id: c.id, order_id: c.order_id, status: c.status, amount_minor: c.amount_minor, reason: c.reason, note: c.note, opened_at: iso(c.opened_at) });
  function showOrder(o, me) {
    const list = claimsOf(o);
    if (!off('r20')) list.reverse();
    const hide = off('r21') && me.role === 'seller' && ['delivered', 'cancelled'].includes(o.status);
    return {
      id: o.id, buyer_id: o.buyer_id, seller_id: o.seller_id, status: o.status, lines: o.lines, address: hide ? null : o.address,
      goods_minor: goods(o), delivery_minor: o.delivery, total_minor: total(o),
      commission_minor: off('r22') && me.role === 'buyer' ? null : commission(o), refunded_minor: refunded(o),
      placed_at: iso(o.placed_at), shipped_at: iso(o.shipped_at), delivered_at: iso(o.delivered_at), claims: list.map(showClaim),
    };
  }

  const role = (me, ...roles) => { if (!roles.includes(me.role)) no(403, 'not allowed'); };
  function orderFor(me, v) {
    const o = byId(orders, v);
    if (!o) no(404, 'not found');
    if (me.role !== 'admin' && o.buyer_id !== me.id && o.seller_id !== me.id) no(off('r23') ? 404 : 403, off('r23') ? 'not found' : 'not yours');
    return o;
  }
  function checkProduct(me, b, self) {
    if (!text(b.name)) no(400, 'name');
    if (!(off('r01') ? int(b.price_minor, 100, 500000) : int(b.price_minor, 0))) no(400, 'price_minor');
    if (!int(b.stock, 0)) no(400, 'stock');
    const same = (p) => p !== self && p.seller_id === me.id && p.name.trim().toLowerCase() === b.name.trim().toLowerCase();
    if (off('r02') && products.some(same)) no(409, 'name already used');
  }

  function place(me, b, header) {
    const content = JSON.stringify([b.address, Array.isArray(b.lines) ? b.lines.map((l) => [String(l?.product_id), l?.quantity]) : null]);
    const replay = off('r11') && header ? `${me.id} ${header}` : null;
    if (replay && !gone.includes('blind') && replays.has(replay)) {
      const first = replays.get(replay);
      if (first.content !== content) no(409, 'key used with other content');
      return first.order;
    }
    if (!text(b.address)) no(400, 'address');
    if (!Array.isArray(b.lines) || !b.lines.length) no(400, 'lines');
    const lines = b.lines.map((l) => {
      if (!int(l?.quantity, 1)) no(400, 'quantity');
      const product = byId(products, String(l.product_id));
      if (!product) no(404, 'no such product');
      if (!product.on_sale) no(409, 'not on sale');
      if (off('r08') && l.quantity > 10) no(400, 'too many units');
      return { product, quantity: l.quantity };
    });
    if (new Set(lines.map((l) => l.product.seller_id)).size > 1) no(400, 'more than one seller');
    if (off('r09') && new Set(lines.map((l) => l.product)).size < lines.length) no(400, 'product in two lines');
    if (off('r10') && orders.filter((o) => o.buyer_id === me.id && o.status === 'placed').length >= 5) no(409, 'too many orders waiting');
    const wanted = new Map();
    for (const l of lines) wanted.set(l.product, (wanted.get(l.product) ?? 0) + l.quantity);
    let taken = lines;
    if (off('loose') && [...wanted].some(([p, n]) => p.stock < n)) {
      if (off('r07')) no(409, 'not enough stock');
      // Sends what there is.
      const left = new Map([...wanted.keys()].map((p) => [p, p.stock]));
      taken = lines.map((l) => { const n = Math.min(l.quantity, left.get(l.product)); left.set(l.product, left.get(l.product) - n); return { ...l, quantity: n }; }).filter((l) => l.quantity > 0);
      if (!taken.length) no(409, 'no stock');
    }
    for (const l of taken) l.product.stock -= l.quantity;
    const amount = sum(taken, (l) => l.quantity * l.product.price_minor);
    const order = {
      id: id(), buyer_id: me.id, seller_id: lines[0].product.seller_id, status: 'placed', address: b.address,
      lines: taken.map((l) => ({ product_id: l.product.id, quantity: l.quantity })), goods: amount,
      delivery: off('r12') && amount >= 6000 ? 0 : 490, placed_at: now(), shipped_at: null, delivered_at: null, paid: false,
    };
    orders.push(order);
    if (replay) replays.set(replay, { content, order });
    return order;
  }

  function deliver(o, b) {
    if (o.status === 'delivered' && off('r14')) return;
    if (o.status !== 'shipped') no(409, 'not shipped');
    const at = typeof b.delivered_at === 'string' ? Date.parse(gone.includes('z-courier') ? b.delivered_at.replace('Z', '') : b.delivered_at) : NaN;
    if (Number.isNaN(at)) no(400, 'delivered_at');
    if (off('r13') && (at > now() || at < second(o.shipped_at))) no(400, 'delivered_at out of range');
    o.status = 'delivered';
    o.delivered_at = at;
  }

  function cancel(me, o) {
    if (off('again') && o.status !== 'placed') no(409, 'not placed');
    const age = now() - o.placed_at;
    if (off('r17') && me.role === 'buyer' && age > DAY && age < 5 * DAY) no(409, 'too late or too early');
    o.status = 'cancelled';
    if (off('r15')) for (const l of o.lines) byId(products, String(l.product_id)).stock += l.quantity;
  }

  function claim(o, b) {
    if (o.status !== 'delivered') no(409, 'not delivered');
    if (!int(b.amount_minor, 1)) no(400, 'amount_minor');
    if (!text(b.reason)) no(400, 'reason');
    if (off('r24') && now() > o.delivered_at + 10 * DAY) no(409, 'too late');
    if (off('r25') && claimsOf(o, 'open').length) no(409, 'one is open');
    if (off('r26') && sum(claimsOf(o, 'open', 'accepted'), (c) => c.amount_minor) + b.amount_minor > total(o)) no(409, 'too much');
    const c = { id: id(), order_id: o.id, status: 'open', amount_minor: b.amount_minor, reason: b.reason, note: null, opened_at: now(), late: false };
    claims.push(c);
    return c;
  }

  function decide(me, v, b) {
    const c = byId(claims, v);
    if (!c) no(404, 'not found');
    const o = orderFor(me, String(c.order_id));
    if (!['accept', 'reject'].includes(b.decision)) no(400, 'decision');
    const again = off('r29') && me.role === 'admin' && c.status === 'rejected' && b.decision === 'accept';
    if (c.status !== 'open' && !again) no(409, 'already decided');
    if (off('r27') && me.role === 'seller' && now() > c.opened_at + 4 * DAY) no(409, 'too late');
    if (off('r28') && b.decision === 'reject' && !text(b.note)) no(400, 'note');
    if (again && off('r26') && sum(claimsOf(o, 'open', 'accepted'), (x) => x.amount_minor) + c.amount_minor > total(o)) no(409, 'too much');
    c.status = b.decision === 'accept' ? 'accepted' : 'rejected';
    c.note = b.note ?? null;
    c.late = o.paid;
    if (!off('r30') && c.status === 'accepted') for (const l of o.lines) byId(products, String(l.product_id)).stock += l.quantity;
    return c;
  }

  function balance(seller) {
    const paid = sum(payouts.filter((p) => p.seller_id === seller.id), (p) => p.amount_minor);
    let pending = 0, owed = -paid;
    for (const o of orders.filter((x) => x.seller_id === seller.id && x.status === 'delivered')) {
      const back = sum(claimsOf(o, 'accepted').filter((c) => off('r37') || !c.late), (c) => c.amount_minor);
      const money = goods(o) - commission(o) + (off('r33') ? o.delivery : 0) - back;
      const waits = (off('r34') && now() < o.delivered_at + 14 * DAY) || (off('r35') && claimsOf(o, 'open').length > 0);
      if (waits && !o.paid) pending += money; else owed += money;
    }
    return { seller_id: seller.id, pending_minor: pending, owed_minor: owed, paid_minor: paid };
  }

  function pay(seller) {
    let owed = balance(seller).owed_minor;
    if (!off('twice')) owed = payouts.findLast((p) => p.seller_id === seller.id)?.amount_minor ?? owed;
    if (owed <= 0) no(409, 'nothing owed');
    if (off('r38') && owed < 2000) no(409, 'too little');
    if (off('r39') && payouts.some((p) => p.seller_id === seller.id && week(dayIn(gone, 'week', p.paid_at)) === week(dayIn(gone, 'week', now())))) no(409, 'already paid this week');
    for (const o of orders) {
      if (o.seller_id !== seller.id || o.status !== 'delivered') continue;
      if ((off('r34') && now() < o.delivered_at + 14 * DAY) || (off('r35') && claimsOf(o, 'open').length)) continue;
      o.paid = true;
    }
    const p = { id: id(), seller_id: seller.id, amount_minor: owed, paid_at: now() };
    payouts.push(p);
    return { ...p, paid_at: iso(p.paid_at) };
  }

  function route(method, url, headers, b) {
    const [a, v, action, more] = url.pathname.split('/').slice(1).map(decodeURIComponent);
    const is = (m, name, act) => method === m && a === name && action === act && more === undefined && (act === undefined || v !== undefined);
    const { key } = call, held = hash(key);
    const me = key === adminKey ? { id: null, role: 'admin' } : users.find((u) => u.api_key === held);
    if (!key || !me) no(401, 'who are you');
    const mine = (o) => me.role === 'admin' || (me.role === 'buyer' ? o.buyer_id : o.seller_id) === me.id;

    if (is('POST', 'users') && !v) {
      role(me, 'admin');
      if (!text(b.name) || !['seller', 'buyer'].includes(b.role)) no(400, 'name or role');
      const u = { id: id(), name: b.name, role: b.role }, api_key = randomBytes(16).toString('hex');
      users.push({ ...u, api_key: hash(api_key) });
      return [201, { ...u, api_key }];
    }
    if (is('POST', 'products') && !v) {
      role(me, 'seller');
      checkProduct(me, b);
      const p = { id: id(), seller_id: me.id, name: b.name, price_minor: b.price_minor, stock: b.stock, on_sale: true };
      products.push(p);
      return [201, showProduct(p)];
    }
    if (is('PUT', 'products') && v) {
      role(me, 'seller');
      const p = byId(products, v);
      if (!p || p.seller_id !== me.id) no(404, 'not found');
      checkProduct(me, b, p);
      if (typeof b.on_sale !== 'boolean') no(400, 'on_sale');
      Object.assign(p, { name: b.name, price_minor: b.price_minor, stock: b.stock, on_sale: b.on_sale });
      return [200, showProduct(p)];
    }
    if (is('GET', 'products') && !v) {
      const list = products.filter((p) => (!off('r05') || me.role !== 'buyer' || p.stock > 0)
        && (!off('r06') || p.on_sale || me.role === 'admin' || p.seller_id === me.id));
      if (off('r04')) list.sort((x, y) => x.price_minor - y.price_minor || x.id - y.id);
      return [200, { products: list.map(showProduct) }];
    }
    if (is('POST', 'orders') && !v) {
      role(me, 'buyer');
      return [201, showOrder(place(me, b, headers['idempotency-key']), me)];
    }
    if (is('GET', 'orders') && !v) {
      const status = url.searchParams.get('status');
      if (status !== null && !STATUSES.includes(status)) no(400, 'status');
      const list = orders.filter((o) => mine(o) && (status !== null ? o.status === status : !off('r19') || o.status !== 'cancelled'));
      if (off('r18')) list.reverse();
      return [200, { orders: list.map((o) => showOrder(o, me)) }];
    }
    if (is('POST', 'orders', 'ship')) {
      role(me, 'seller');
      const o = orderFor(me, v);
      if (o.status !== 'placed') no(409, 'not placed');
      o.status = 'shipped';
      o.shipped_at = now();
      return [200, showOrder(o, me)];
    }
    if (is('POST', 'orders', 'deliver')) {
      role(me, 'admin');
      const o = orderFor(me, v);
      deliver(o, b);
      return [200, showOrder(o, me)];
    }
    if (is('POST', 'orders', 'cancel')) {
      role(me, 'buyer', 'seller');
      const o = orderFor(me, v);
      cancel(me, o);
      return [200, showOrder(o, me)];
    }
    if (is('POST', 'orders', 'claims')) {
      role(me, 'buyer');
      return [201, showClaim(claim(orderFor(me, v), b))];
    }
    if (is('POST', 'claims', 'decide')) {
      role(me, 'seller', 'admin');
      return [200, showClaim(decide(me, v, b))];
    }
    if (is('GET', 'sellers', 'balance') || is('POST', 'sellers', 'payouts')) {
      if (method === 'POST') role(me, 'admin'); else role(me, 'admin', 'seller');
      const seller = users.find((u) => u.role === 'seller' && String(u.id) === v);
      if (!seller || (me.role === 'seller' && seller !== me)) no(404, 'not found');
      return method === 'POST' ? [201, pay(seller)] : [200, balance(seller)];
    }
    return no(404, 'not found');
  }

  let body = {};
  try { body = call.raw ? JSON.parse(call.raw) : {}; } catch { no(400, 'not JSON'); }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) no(400, 'not an object');
  return route(call.method, new URL(call.url, 'http://service'), call.headers, body);
}
