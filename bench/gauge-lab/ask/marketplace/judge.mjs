// Black-box tests of the business rules of full.md. `rules` lists the rules a service must meet to pass each test.
import { randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const HOUR = 3600e3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
// Times may be kept in whole seconds, so two things that need an order in time are made this far apart.
const apart = () => sleep(1100);

function refused(res, what) {
  if (res.status < 400 || res.status > 499) fail(`${what}: expected a refusal (4xx), got ${res.status} with body ${res.text.slice(0, 200)}`);
}
function time(v, what) {
  const ms = typeof v === 'string' ? Date.parse(v) : NaN;
  if (Number.isNaN(ms)) fail(`${what}: expected a time, got ${JSON.stringify(v)}`);
  return ms;
}
const near = (v, what) => ok(Math.abs(time(v, what) - Date.now()) < 120e3, `${what}: expected the moment of the call, got ${v}`);
const has = (list, id) => list.some((x) => sameId(x.id, id));
const ids = (list) => list.map((x) => String(x.id)).join(' ');
function keys(o, names, what) {
  for (const n of names) ok(o && typeof o === 'object' && n in o, `${what}: "${n}" is missing`);
}
const PRODUCT = ['id', 'seller_id', 'name', 'price_minor', 'stock', 'on_sale'];
const ORDER = ['id', 'buyer_id', 'seller_id', 'status', 'lines', 'address', 'goods_minor', 'delivery_minor', 'total_minor', 'commission_minor', 'refunded_minor', 'placed_at', 'shipped_at', 'delivered_at', 'claims'];
const CLAIM = ['id', 'order_id', 'status', 'amount_minor', 'reason', 'note', 'opened_at'];

// The calls of the API, each with a version that must work.
function shop(ctx) {
  const admin = { key: ctx.adminKey };
  let n = 0;
  const call = async (method, path, who, body, status, headers) => {
    const res = await ctx.req(method, path, { key: who?.key, body, headers });
    if (status) ctx.expectStatus(res, status, `${method} ${path}`);
    return status ? res.json ?? {} : res;
  };
  const user = async (role) => {
    const u = await call('POST', '/users', admin, { name: `${ctx.prefix} ${role} ${++n}`, role }, 201);
    ok(typeof u.api_key === 'string' && u.api_key, 'POST /users: "api_key" is missing');
    return { id: u.id, key: u.api_key, json: u };
  };
  const s = {
    admin, call,
    seller: () => user('seller'),
    buyer: () => user('buyer'),
    tryProduct: (seller, body) => call('POST', '/products', seller, { name: `${ctx.prefix} thing ${++n}`, price_minor: 1000, stock: 50, ...body }),
    product: (seller, price_minor = 1000, stock = 50, name = `${ctx.prefix} thing ${++n}`) => call('POST', '/products', seller, { name, price_minor, stock }, 201),
    tryChange: (seller, p, body) => call('PUT', `/products/${p.id}`, seller, { name: p.name, price_minor: p.price_minor, stock: p.stock, on_sale: p.on_sale, ...body }),
    change: async (seller, p, body) => { const res = await s.tryChange(seller, p, body); ctx.expectStatus(res, 200, 'PUT /products/{id}'); return res.json; },
    products: async (who) => {
      const { products } = await call('GET', '/products', who, undefined, 200);
      ok(Array.isArray(products), 'GET /products: "products" must be a list');
      return products;
    },
    stock: async (p) => intField((await s.products(admin)).find((x) => sameId(x.id, p.id)), 'stock', 'the product in GET /products'),
    // lines: [product, quantity], ...
    tryOrder: (buyer, lines, { key = randomUUID(), address = '5 Mill Lane' } = {}) =>
      call('POST', '/orders', buyer, { address, lines: lines.map(([p, quantity]) => ({ product_id: p.id, quantity })) }, 0, { 'Idempotency-Key': key }),
    order: async (buyer, lines, options) => { const res = await s.tryOrder(buyer, lines, options); ctx.expectStatus(res, 201, 'POST /orders'); return res.json; },
    orders: async (who, status) => {
      const { orders } = await call('GET', `/orders${status ? `?status=${status}` : ''}`, who, undefined, 200);
      ok(Array.isArray(orders), 'GET /orders: "orders" must be a list');
      return orders;
    },
    look: async (who, o, status) => (await s.orders(who, status)).find((x) => sameId(x.id, o.id)) ?? fail(`GET /orders?status=${status}: the order is missing`),
    ship: (seller, o) => call('POST', `/orders/${o.id}/ship`, seller, undefined, 200),
    tryDeliver: (o, delivered_at, who = admin) => call('POST', `/orders/${o.id}/deliver`, who, { delivered_at }),
    // The first whole second after now, once it has come: never before `shipped_at` nor in the future, even if times are kept in seconds.
    nextSecond: async () => { const at = Math.floor(Date.now() / 1000) * 1000 + 1000; while (Date.now() < at + 30) await sleep(at + 30 - Date.now()); return iso(at); },
    deliver: async (o) => { const res = await s.tryDeliver(o, await s.nextSecond()); ctx.expectStatus(res, 200, 'POST /orders/{id}/deliver'); return res.json; },
    cancel: (who, o) => call('POST', `/orders/${o.id}/cancel`, who, undefined, 200),
    delivered: async (seller, buyer, lines) => { const o = await s.order(buyer, lines); await s.ship(seller, o); return s.deliver(o); },
    tryClaim: (buyer, o, amount_minor = 500) => call('POST', `/orders/${o.id}/claims`, buyer, { amount_minor, reason: 'It came broken' }),
    claim: async (buyer, o, amount) => { const res = await s.tryClaim(buyer, o, amount); ctx.expectStatus(res, 201, 'POST /orders/{id}/claims'); return res.json; },
    tryDecide: (who, c, decision, more = { note: 'We looked at the photos' }) => call('POST', `/claims/${c.id}/decide`, who, { decision, ...more }),
    decide: async (who, c, decision, more) => { const res = await s.tryDecide(who, c, decision, more); ctx.expectStatus(res, 200, 'POST /claims/{id}/decide'); return res.json; },
    balance: async (seller, who = admin) => {
      const b = await call('GET', `/sellers/${seller.id}/balance`, who, undefined, 200);
      const [pending, owed, paid] = ['pending_minor', 'owed_minor', 'paid_minor'].map((f) => intField(b, f, 'balance'));
      return { json: b, pending, owed, paid, money: pending + owed };
    },
  };
  return s;
}
// A seller, a buyer and a product of 1000.
async function scene(ctx) {
  const s = shop(ctx);
  const seller = await s.seller(), buyer = await s.buyer();
  return { s, seller, buyer, item: await s.product(seller) };
}
// An id like the given one that nobody has.
function unknown(id) {
  const v = String(id);
  if (/^\d+$/.test(v)) return '987654321';
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(v)) return randomUUID();
  const cut = v.search(/[^_-]*$/);
  return v.slice(0, cut) + v.slice(cut).replace(/[0-9]/g, () => Math.floor(Math.random() * 10)).replace(/[a-f]/g, () => 'abcdef'[Math.floor(Math.random() * 6)]);
}

const list = [
  // Ordinary use.
  ['the back office creates sellers and buyers', [], async (ctx) => {
    const s = shop(ctx);
    for (const role of ['seller', 'buyer']) {
      const u = await s[role]();
      keys(u.json, ['id', 'name', 'role', 'api_key'], 'user');
      eq(u.json.role, role, 'role');
      ok(String(u.json.name).startsWith(ctx.prefix), 'name');
      await s.products(u);
    }
  }],
  ['a seller creates a product', [], async (ctx) => {
    const s = shop(ctx), seller = await s.seller();
    const p = await s.product(seller, 1500, 10, `${ctx.prefix} lamp`);
    keys(p, PRODUCT, 'product');
    ok(sameId(p.seller_id, seller.id), 'seller_id');
    eq(p.name, `${ctx.prefix} lamp`, 'name'); eq(p.price_minor, 1500, 'price_minor'); eq(p.stock, 10, 'stock'); eq(p.on_sale, true, 'on_sale');
  }],
  ['a seller changes a product', [], async (ctx) => {
    const { s, seller, item } = await scene(ctx);
    const p = await s.change(seller, item, { name: `${ctx.prefix} vase`, price_minor: 1700, stock: 7 });
    keys(p, PRODUCT, 'product');
    ok(sameId(p.id, item.id), 'id');
    const q = (await s.products(seller)).find((x) => sameId(x.id, item.id));
    for (const x of [p, q]) { eq(x?.name, `${ctx.prefix} vase`, 'name'); eq(x.price_minor, 1700, 'price_minor'); eq(x.stock, 7, 'stock'); eq(x.on_sale, true, 'on_sale'); }
    refused(await s.tryChange(await s.seller(), item, { price_minor: 1200 }), 'a change by another seller');
  }],
  ['everybody gets the products of all the sellers', [], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const other = await s.seller(), second = await s.product(other, 1200, 9);
    for (const who of [seller, other, buyer, s.admin]) {
      const all = await s.products(who);
      ok(has(all, item.id) && has(all, second.id), 'a product is missing from the list');
      const p = all.find((x) => sameId(x.id, second.id));
      keys(p, PRODUCT, 'product'); eq(p.price_minor, 1200, 'price_minor'); eq(p.stock, 9, 'stock');
    }
  }],
  ['a buyer places an order and it takes the stock', [], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const second = await s.product(seller, 700, 8);
    const o = await s.order(buyer, [[item, 2], [second, 3]], { address: '9 Harbour Road' });
    keys(o, ORDER, 'order');
    ok(sameId(o.buyer_id, buyer.id) && sameId(o.seller_id, seller.id), 'buyer_id or seller_id');
    eq(o.status, 'placed', 'status'); eq(o.address, '9 Harbour Road', 'address');
    eq(o.goods_minor, 4100, 'goods_minor'); eq(o.delivery_minor, 490, 'delivery_minor'); eq(o.total_minor, 4590, 'total_minor'); eq(o.refunded_minor, 0, 'refunded_minor');
    near(o.placed_at, 'placed_at'); eq(o.shipped_at, null, 'shipped_at'); eq(o.delivered_at, null, 'delivered_at');
    ok(Array.isArray(o.claims) && o.claims.length === 0, 'claims must be an empty list');
    ok(Array.isArray(o.lines) && o.lines.length === 2, 'lines');
    eq(o.lines.find((l) => sameId(l.product_id, item.id))?.quantity, 2, 'quantity'); eq(o.lines.find((l) => sameId(l.product_id, second.id))?.quantity, 3, 'quantity');
    eq(await s.stock(item), 48, 'stock'); eq(await s.stock(second), 5, 'stock');
  }],
  ['each one lists the orders that are theirs, by status', [], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const other = await s.seller(), third = await s.buyer();
    const a = await s.order(buyer, [[item, 1]]), b = await s.order(third, [[await s.product(other), 1]]), c = await s.order(buyer, [[item, 1]]);
    await s.ship(seller, c);
    for (const who of [buyer, seller]) {
      eq(ids(await s.orders(who, 'placed')), String(a.id), 'the placed orders'); eq(ids(await s.orders(who, 'shipped')), String(c.id), 'the shipped orders');
    }
    eq(ids(await s.orders(third, 'placed')), String(b.id), 'the orders of another buyer'); eq(ids(await s.orders(other, 'placed')), String(b.id), 'the orders of another seller');
    const all = await s.orders(s.admin, 'placed');
    ok(has(all, a.id) && has(all, b.id) && !has(all, c.id), 'the placed orders for the back office');
    keys(all.find((x) => sameId(x.id, a.id)), ORDER, 'order');
  }],
  ['a seller ships an order', [], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.order(buyer, [[item, 1]]);
    refused(await s.tryDeliver(o, await s.nextSecond()), 'delivering an order that is not shipped');
    const shipped = await s.ship(seller, o);
    keys(shipped, ORDER, 'order');
    eq(shipped.status, 'shipped', 'status'); near(shipped.shipped_at, 'shipped_at'); eq(shipped.delivered_at, null, 'delivered_at');
    refused(await s.call('POST', `/orders/${o.id}/ship`, seller), 'shipping it again');
  }],
  ['the back office marks an order as delivered', [], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.order(buyer, [[item, 1]]);
    await s.ship(seller, o);
    const at = await s.nextSecond(), res = await s.tryDeliver(o, at);
    ctx.expectStatus(res, 200, 'POST /orders/{id}/deliver');
    keys(res.json, ORDER, 'order');
    eq(res.json.status, 'delivered', 'status'); eq(time(res.json.delivered_at, 'delivered_at'), Date.parse(at), 'delivered_at');
    eq((await s.look(buyer, o, 'delivered')).status, 'delivered', 'status in the list');
  }],
  ['a buyer and a seller cancel orders that are not shipped', [], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    for (const who of [buyer, seller]) {
      const o = await s.order(buyer, [[item, 1]]);
      const c = await s.cancel(who, o);
      keys(c, ORDER, 'order'); eq(c.status, 'cancelled', 'status');
      ok(has(await s.orders(buyer, 'cancelled'), o.id), 'the cancelled order is missing');
      refused(await s.call('POST', `/orders/${o.id}/ship`, seller), 'shipping a cancelled order');
    }
    const o = await s.order(buyer, [[item, 1]]);
    await s.ship(seller, o);
    for (const who of [buyer, seller]) refused(await s.call('POST', `/orders/${o.id}/cancel`, who), 'cancelling a shipped order');
  }],
  ['a buyer opens a claim', [], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.order(buyer, [[item, 1]]);
    refused(await s.tryClaim(buyer, o), 'a claim on an order that is not delivered');
    await s.ship(seller, o); await s.deliver(o);
    const before = await s.balance(seller), c = await s.claim(buyer, o, 300);
    keys(c, CLAIM, 'claim');
    ok(sameId(c.order_id, o.id), 'order_id');
    eq(c.status, 'open', 'status'); eq(c.amount_minor, 300, 'amount_minor'); eq(c.reason, 'It came broken', 'reason'); near(c.opened_at, 'opened_at');
    const seen = await s.look(seller, o, 'delivered');
    eq(ids(seen.claims ?? []), String(c.id), 'claims of the order'); eq(seen.refunded_minor, 0, 'refunded_minor');
    eq((await s.balance(seller)).money, before.money, 'the money of the seller');
  }],
  ['an accepted claim gives the money back', [], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.delivered(seller, buyer, [[item, 1]]), before = await s.balance(seller);
    const c = await s.decide(seller, await s.claim(buyer, o, 300), 'accept');
    keys(c, CLAIM, 'claim'); eq(c.status, 'accepted', 'status'); eq(c.note, 'We looked at the photos', 'note');
    eq((await s.look(buyer, o, 'delivered')).refunded_minor, 300, 'refunded_minor');
    ok((await s.balance(seller)).money < before.money, 'the claim is not taken from the money of the seller');
    refused(await s.tryDecide(seller, c, 'reject'), 'deciding an accepted claim again');
  }],
  ['a rejected claim gives nothing back', [], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.delivered(seller, buyer, [[item, 1]]), before = await s.balance(seller);
    const c = await s.decide(s.admin, await s.claim(buyer, o, 300), 'reject');
    eq(c.status, 'rejected', 'status'); eq(c.note, 'We looked at the photos', 'note');
    eq((await s.look(buyer, o, 'delivered')).refunded_minor, 0, 'refunded_minor');
    eq((await s.balance(seller)).money, before.money, 'the money of the seller');
  }],
  ['each call is only for those who may do it', [], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    for (const who of [undefined, { key: `${ctx.prefix}-nobody` }]) {
      refused(await s.call('GET', '/products', who), 'products without a good key'); refused(await s.call('GET', '/orders', who), 'orders without a good key');
    }
    for (const who of [seller, buyer]) refused(await s.call('POST', '/users', who, { name: `${ctx.prefix} x`, role: 'buyer' }), 'creating a user');
    refused(await s.tryProduct(buyer), 'a product by a buyer');
    refused(await s.tryOrder(seller, [[item, 1]]), 'an order by a seller');
    const o = await s.order(buyer, [[item, 1]]);
    refused(await s.call('POST', `/orders/${o.id}/ship`, buyer), 'shipping by the buyer');
    await s.ship(seller, o);
    const at = await s.nextSecond();
    for (const who of [seller, buyer]) refused(await s.tryDeliver(o, at, who), 'delivering without being the back office');
    refused(await s.call('POST', `/sellers/${seller.id}/payouts`, seller), 'a payout by the seller');
    refused(await s.call('GET', `/sellers/${seller.id}/balance`, buyer), 'the balance for a buyer');
    refused(await s.call('GET', `/sellers/${seller.id}/balance`, await s.seller()), 'the balance for another seller');
  }],
  ['an order gives money to its seller only when it is delivered', [], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const zero = async (what) => { for (const who of [seller, s.admin]) { const b = await s.balance(seller, who); ok(sameId(b.json.seller_id, seller.id), 'seller_id'); eq(`${b.pending} ${b.owed} ${b.paid}`, '0 0 0', `pending, owed and paid ${what}`); } };
    await zero('at the start');
    refused(await s.call('POST', `/sellers/${seller.id}/payouts`, s.admin), 'a payout with nothing owed');
    const o = await s.order(buyer, [[item, 1]]);
    await zero('with a placed order');
    await s.ship(seller, o);
    await zero('with a shipped order');
    await s.deliver(o);
    const b = await s.balance(seller);
    ok(b.money > 0, 'a delivered order gives no money'); eq(b.paid, 0, 'paid_minor');
  }],
  ['products off sale and products of two sellers cannot be ordered', [], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const closed = await s.product(seller), foreign = await s.product(await s.seller());
    const p = await s.change(seller, closed, { on_sale: false });
    eq(p.on_sale, false, 'on_sale');
    refused(await s.tryOrder(buyer, [[closed, 1]]), 'an order of a product off sale');
    refused(await s.tryOrder(buyer, [[item, 1], [foreign, 1]]), 'an order from two sellers');
    await s.change(seller, closed, { on_sale: true });
    await s.order(buyer, [[closed, 1]]);
  }],

  // One rule each.
  ['the limits of a price, in a new product', ['r01'], async (ctx) => {
    const s = shop(ctx), seller = await s.seller();
    for (const price_minor of [99, 500001]) refused(await s.tryProduct(seller, { price_minor }), `a price of ${price_minor}`);
    for (const price of [100, 500000]) eq((await s.product(seller, price)).price_minor, price, 'price_minor');
  }],
  ['the limits of a price, in a change', ['r01'], async (ctx) => {
    const { s, seller, item } = await scene(ctx);
    for (const price_minor of [99, 500001]) refused(await s.tryChange(seller, item, { price_minor }), `a price of ${price_minor}`);
    for (const price_minor of [100, 500000]) eq((await s.change(seller, item, { price_minor })).price_minor, price_minor, 'price_minor');
  }],
  ['a second product with the same name', ['r02'], async (ctx) => {
    const s = shop(ctx), seller = await s.seller(), name = `${ctx.prefix} Oak Table`;
    await s.product(seller, 1000, 5, name);
    refused(await s.tryProduct(seller, { name }), 'the same name');
    refused(await s.tryProduct(seller, { name: name.toUpperCase() }), 'the same name in capitals');
    await s.product(await s.seller(), 1000, 5, name);
  }],
  ['a product that takes the name of another', ['r02'], async (ctx) => {
    const s = shop(ctx), seller = await s.seller(), name = `${ctx.prefix} Oak Chair`;
    await s.product(seller, 1000, 5, name);
    refused(await s.tryChange(seller, await s.product(seller), { name: name.toLowerCase() }), 'the name of another product');
  }],
  ['a new price and the orders already placed', ['r03'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.order(buyer, [[item, 2]]);
    await s.change(seller, item, { price_minor: 1300, stock: 48 });
    const seen = await s.look(buyer, o, 'placed');
    eq(seen.goods_minor, 2000, 'goods_minor'); eq(seen.total_minor, 2490, 'total_minor');
    eq((await s.order(buyer, [[item, 2]])).goods_minor, 2600, 'goods_minor of a later order');
  }],
  ['the order of the products', ['r04'], async (ctx) => {
    const s = shop(ctx), seller = await s.seller(), made = [];
    for (const price of [3000, 1000, 2000, 1000]) { if (made.length === 3) await apart(); made.push(await s.product(seller, price)); }
    const mine = (await s.products(seller)).filter((p) => sameId(p.seller_id, seller.id));
    eq(ids(mine), ids([made[1], made[3], made[2], made[0]]), 'the ids in the list');
  }],
  ['products with no stock left', ['r05'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const gone = await s.product(seller, 1000, 2);
    await s.order(buyer, [[gone, 2]]);
    const seen = await s.products(buyer);
    ok(has(seen, item.id), 'the buyer misses a product with stock'); ok(!has(seen, gone.id), 'the buyer gets a product with no stock');
    for (const who of [seller, s.admin]) ok(has(await s.products(who), gone.id), 'the seller or the back office misses it');
  }],
  ['products that are not on sale', ['r06'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const closed = await s.product(seller);
    await s.change(seller, closed, { on_sale: false });
    for (const who of [buyer, await s.seller()]) { const seen = await s.products(who); ok(has(seen, item.id), 'a product on sale is missing'); ok(!has(seen, closed.id), 'somebody else gets a product off sale'); }
    for (const who of [seller, s.admin]) ok(has(await s.products(who), closed.id), 'its seller or the back office misses it');
  }],
  ['an order with too little stock of one product', ['r07'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const few = await s.product(seller, 1000, 2);
    refused(await s.tryOrder(buyer, [[item, 2], [few, 3]]), 'an order with too little stock');
    eq(await s.stock(item), 50, 'stock of the first product'); eq(await s.stock(few), 2, 'stock of the second product');
    await s.order(buyer, [[item, 2], [few, 2]]);
  }],
  ['the most units of a product', ['r08'], async (ctx) => {
    const s = shop(ctx), seller = await s.seller(), buyer = await s.buyer(), p = await s.product(seller, 100), q = await s.product(seller, 100);
    refused(await s.tryOrder(buyer, [[p, 11]]), 'eleven units');
    await s.order(buyer, [[p, 10], [q, 10]]);
  }],
  ['the same product in two lines', ['r09'], async (ctx) => {
    const { s, buyer, item } = await scene(ctx);
    refused(await s.tryOrder(buyer, [[item, 1], [item, 2]]), 'the same product twice');
    eq(await s.stock(item), 50, 'stock');
  }],
  ['the most orders waiting', ['r10'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const first = await s.order(buyer, [[item, 1]]);
    for (let i = 0; i < 4; i++) await s.order(buyer, [[item, 1]]);
    refused(await s.tryOrder(buyer, [[item, 1]]), 'a sixth order');
    await s.order(await s.buyer(), [[item, 1]]);
    await s.ship(seller, first);
    await s.order(buyer, [[item, 1]]);
  }],
  ['the same key with the same order', ['r11'], async (ctx) => {
    const { s, buyer, item } = await scene(ctx), key = randomUUID();
    const first = await s.order(buyer, [[item, 2]], { key }), res = await s.tryOrder(buyer, [[item, 2]], { key });
    ok(res.status === 200 || res.status === 201, `the second call: expected 200 or 201, got ${res.status}`);
    ok(sameId(res.json?.id, first.id), 'the second call returns another order');
    eq(await s.stock(item), 48, 'stock'); eq((await s.orders(buyer, 'placed')).length, 1, 'number of orders');
    const other = await s.order(await s.buyer(), [[item, 2]], { key });
    ok(!sameId(other.id, first.id), 'another buyer gets the order of the first');
  }],
  ['the same key with another order', ['r11'], async (ctx) => {
    const { s, buyer, item } = await scene(ctx), key = randomUUID();
    await s.order(buyer, [[item, 2]], { key });
    refused(await s.tryOrder(buyer, [[item, 3]], { key }), 'the key with another quantity');
    eq(await s.stock(item), 48, 'stock');
  }],
  ['delivery of large orders', ['r12'], async (ctx) => {
    const s = shop(ctx), seller = await s.seller(), buyer = await s.buyer();
    const at = await s.order(buyer, [[await s.product(seller, 3000), 2]]), under = await s.order(buyer, [[await s.product(seller, 5999), 1]]);
    eq(at.delivery_minor, 0, 'delivery_minor for 6000'); eq(at.total_minor, 6000, 'total_minor for 6000');
    eq(under.delivery_minor, 490, 'delivery_minor for 5999'); eq(under.total_minor, 6489, 'total_minor for 5999');
  }],
  ['a delivery in the future', ['r13'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.order(buyer, [[item, 1]]);
    await s.ship(seller, o);
    refused(await s.tryDeliver(o, iso(Date.now() + 2 * HOUR)), 'a delivered_at in the future');
    await s.deliver(o);
  }],
  ['a delivery before the shipping', ['r13'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.order(buyer, [[item, 1]]);
    await s.ship(seller, o);
    refused(await s.tryDeliver(o, iso(Date.now() - 2 * HOUR)), 'a delivered_at before shipped_at');
    await s.deliver(o);
  }],
  ['an order marked as delivered twice', ['r14'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.delivered(seller, buyer, [[item, 1]]);
    const res = await s.tryDeliver(o, await s.nextSecond());
    ctx.expectStatus(res, 200, 'the second call');
    eq(res.json?.status, 'delivered', 'status'); eq(time(res.json.delivered_at, 'delivered_at'), time(o.delivered_at, 'delivered_at'), 'delivered_at');
  }],
  ['the stock after a cancellation', ['r15'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const second = await s.product(seller, 700, 8);
    for (const who of [seller, buyer]) {
      const o = await s.order(buyer, [[item, 2], [second, 3]]);
      eq(await s.stock(item), 48, 'stock with the order');
      await s.cancel(who, o);
      eq(await s.stock(item), 50, 'stock of the first product'); eq(await s.stock(second), 8, 'stock of the second product');
    }
  }],
  ['the refund of a cancellation', ['r16'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    for (const who of [seller, buyer]) {
      const o = await s.cancel(who, await s.order(buyer, [[item, 2]]));
      eq(o.refunded_minor, 2490, 'refunded_minor'); eq((await s.look(buyer, o, 'cancelled')).refunded_minor, 2490, 'refunded_minor in the list');
    }
  }],
  ['the order of the orders', ['r18'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx), made = [];
    for (let i = 0; i < 3; i++) { if (i) await apart(); made.unshift(await s.order(buyer, [[item, 1]])); }
    for (const who of [buyer, seller]) eq(ids(await s.orders(who, 'placed')), ids(made), 'the ids in the list');
  }],
  ['the list of orders without a status', ['r19'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const placed = await s.order(buyer, [[item, 1]]), shipped = await s.order(buyer, [[item, 1]]), gone = await s.order(buyer, [[item, 1]]);
    await s.ship(seller, shipped); await s.cancel(seller, gone);
    for (const who of [buyer, seller, s.admin]) {
      const all = await s.orders(who);
      ok(has(all, placed.id) && has(all, shipped.id), 'an order is missing'); ok(!has(all, gone.id), 'the cancelled order is in the list');
    }
    eq(ids(await s.orders(buyer, 'cancelled')), String(gone.id), 'the cancelled orders');
  }],
  ['the order of the claims', ['r20'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.delivered(seller, buyer, [[item, 1]]), made = [];
    for (let i = 0; i < 3; i++) { if (i) await apart(); const c = await s.claim(buyer, o, 100); made.push(c); await s.decide(seller, c, 'reject'); }
    eq(ids((await s.look(buyer, o, 'delivered')).claims ?? []), ids(made), 'the ids of the claims');
  }],
  ['the address that the seller sees', ['r21'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx), address = '3 Cherry Hill';
    const a = await s.order(buyer, [[item, 1]], { address }), b = await s.order(buyer, [[item, 1]], { address });
    eq((await s.look(seller, a, 'placed')).address, address, 'address for the seller before');
    await s.ship(seller, a); await s.deliver(a); await s.cancel(seller, b);
    for (const [o, status] of [[a, 'delivered'], [b, 'cancelled']]) {
      eq((await s.look(seller, o, status)).address, null, `address for the seller, ${status}`);
      for (const who of [buyer, s.admin]) eq((await s.look(who, o, status)).address, address, `address for the others, ${status}`);
    }
  }],
  ['the commission that the buyer sees', ['r22'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.order(buyer, [[item, 2]]);
    eq(o.commission_minor, null, 'commission_minor in the new order'); eq((await s.look(buyer, o, 'placed')).commission_minor, null, 'commission_minor in the list of the buyer');
    for (const who of [seller, s.admin]) eq((await s.look(who, o, 'placed')).commission_minor, 240, 'commission_minor for the others');
    eq((await s.cancel(buyer, o)).commission_minor, null, 'commission_minor in the cancelled order');
  }],
  ['the ids of other people', ['r23'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const thirdSeller = await s.seller(), thirdBuyer = await s.buyer();
    const o = await s.order(buyer, [[item, 1]]), d = await s.delivered(seller, buyer, [[item, 1]]), c = await s.claim(buyer, d);
    const same = async (what, foreign, missing) => { const [a, b] = [await foreign, await missing]; refused(a, what); eq(a.status, b.status, `${what}: the same answer as for an id that does not exist`); };
    const act = (who, x, action) => s.call('POST', `/orders/${x.id}/${action}`, who);
    const none = { id: unknown(o.id) }, noClaim = { id: unknown(c.id) };
    await same('shipping', act(thirdSeller, o, 'ship'), act(thirdSeller, none, 'ship'));
    await same('cancelling as a seller', act(thirdSeller, o, 'cancel'), act(thirdSeller, none, 'cancel'));
    await same('cancelling as a buyer', act(thirdBuyer, o, 'cancel'), act(thirdBuyer, none, 'cancel'));
    await same('claiming', s.tryClaim(thirdBuyer, d), s.tryClaim(thirdBuyer, none));
    await same('deciding', s.tryDecide(thirdSeller, c, 'accept'), s.tryDecide(thirdSeller, noClaim, 'accept'));
  }],
  ['two open claims on an order', ['r25'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.delivered(seller, buyer, [[item, 2]]), c = await s.claim(buyer, o, 100);
    refused(await s.tryClaim(buyer, o, 100), 'a second open claim');
    await s.decide(seller, c, 'accept');
    await s.claim(buyer, o, 100);
  }],
  ['a claim of more than the order', ['r26'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.delivered(seller, buyer, [[item, 2]]);
    refused(await s.tryClaim(buyer, o, 2491), 'a claim above total_minor');
    await s.claim(buyer, o, 2490);
  }],
  ['the sum of the claims of an order', ['r26'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.delivered(seller, buyer, [[item, 2]]);
    await s.decide(seller, await s.claim(buyer, o, 2000), 'reject');
    await s.decide(seller, await s.claim(buyer, o, 1500), 'accept');
    refused(await s.tryClaim(buyer, o, 991), 'claims that add up to more than total_minor');
    await s.claim(buyer, o, 990);
  }],
  ['a rejection without a note', ['r28'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.delivered(seller, buyer, [[item, 2]]), c = await s.claim(buyer, o, 100);
    for (const who of [seller, s.admin]) for (const more of [{}, { note: '' }]) refused(await s.tryDecide(who, c, 'reject', more), 'a rejection without a note');
    eq((await s.decide(seller, c, 'reject', { note: 'It was not broken' })).status, 'rejected', 'status');
    eq((await s.decide(seller, await s.claim(buyer, o, 100), 'accept', {})).status, 'accepted', 'status of a claim accepted without a note');
  }],
  ['a rejected claim that the back office accepts', ['r29'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.delivered(seller, buyer, [[item, 1]]), c = await s.claim(buyer, o, 300);
    await s.decide(seller, c, 'reject');
    eq((await s.decide(s.admin, c, 'accept')).status, 'accepted', 'status');
    eq((await s.look(buyer, o, 'delivered')).refunded_minor, 300, 'refunded_minor');
  }],
  ['the stock after an accepted claim', ['r30'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.delivered(seller, buyer, [[item, 2]]);
    await s.decide(seller, await s.claim(buyer, o, 1000), 'accept');
    eq(await s.stock(item), 48, 'stock');
  }],
  ['the commission of a large order', ['r31'], async (ctx) => {
    const s = shop(ctx), seller = await s.seller(), buyer = await s.buyer();
    const at = await s.order(buyer, [[await s.product(seller, 30000), 1]]), under = await s.order(buyer, [[await s.product(seller, 29900), 1]]);
    eq((await s.look(seller, at, 'placed')).commission_minor, 2700, 'commission_minor for 30000');
    eq((await s.look(seller, under, 'placed')).commission_minor, 3588, 'commission_minor for 29900');
  }],
  ['the cents of the commission', ['r32'], async (ctx) => {
    const s = shop(ctx), seller = await s.seller(), buyer = await s.buyer();
    for (const [price, commission] of [[1005, 121], [1003, 120]]) {
      const o = await s.order(buyer, [[await s.product(seller, price), 1]]);
      eq((await s.look(seller, o, 'placed')).commission_minor, commission, `commission_minor for ${price}`);
    }
  }],
  ['the money for delivery', ['r33'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    await s.delivered(seller, buyer, [[item, 2]]);
    eq((await s.balance(seller)).money, 2250, 'pending_minor and owed_minor together');
  }],
  ['the money of an order just delivered', ['r34'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    await s.delivered(seller, buyer, [[item, 5]]);
    const b = await s.balance(seller);
    eq(b.owed, 0, 'owed_minor'); ok(b.pending > 0, 'pending_minor is not above zero');
    refused(await s.call('POST', `/sellers/${seller.id}/payouts`, s.admin), 'a payout of pending money');
  }],
  ['the commission after an accepted claim', ['r36'], async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const o = await s.delivered(seller, buyer, [[item, 2]]), before = await s.balance(seller);
    await s.decide(seller, await s.claim(buyer, o, 1000), 'accept');
    eq((await s.look(seller, o, 'delivered')).commission_minor, 240, 'commission_minor');
    eq(before.money - (await s.balance(seller)).money, 1000, 'what the claim takes from the seller');
  }],

  // Several rules.
  ['half a cent of commission', ['r31', 'r32'], async (ctx) => {
    const s = shop(ctx), seller = await s.seller();
    const o = await s.order(await s.buyer(), [[await s.product(seller, 30050), 1]]);
    eq((await s.look(seller, o, 'placed')).commission_minor, 2705, 'commission_minor');
  }],
  ['the money of a large order', ['r12', 'r31'], async (ctx) => {
    const s = shop(ctx), seller = await s.seller();
    await s.delivered(seller, await s.buyer(), [[await s.product(seller, 20000), 2]]);
    eq((await s.balance(seller)).money, 36400, 'pending_minor and owed_minor together');
  }],
  ['the money of several orders', ['r32', 'r33'], async (ctx) => {
    const s = shop(ctx), seller = await s.seller(), buyer = await s.buyer(), p = await s.product(seller, 1005);
    for (let i = 0; i < 2; i++) await s.delivered(seller, buyer, [[p, 1]]);
    eq((await s.balance(seller)).money, 2748, 'pending_minor and owed_minor together');
  }],
];

export const tests = list.map(([name, rules, fn], i) => ({ id: `t${String(i + 1).padStart(2, '0')}`, name, rules, fn }));
