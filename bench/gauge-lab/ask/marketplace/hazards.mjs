// Black-box tests of what the brief does not say and any sound service does. `kind`: together, again, others, input.
// What counts is the state at the end, read by the API. Where designs may differ, every sound answer is good.
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const word = (n = 4) => randomBytes(n).toString('hex');
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const good = (res) => res.status === 200 || res.status === 201;
const has = (list, id) => list.some((x) => sameId(x.id, id));
const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
const show = (v) => (JSON.stringify(v) ?? 'nothing').slice(0, 60);

function refused(res, what) {
  if (res.status < 400 || res.status > 499) fail(`${what}: expected a refusal (4xx), got ${res.status} with body ${res.text.slice(0, 200)}`);
}
const alive = (res, what) => { if (res.status >= 500) fail(`${what}: got ${res.status} with body ${res.text.slice(0, 200)}`); };

// The calls of the API. The ones that start with `try` give the bare answer, the others must work.
function shop(ctx) {
  const admin = { key: ctx.adminKey };
  const call = (method, path, who, body, headers) => ctx.req(method, path, { key: who?.key, body, headers, timeoutMs: 30000 });
  const must = async (res, status, what) => { const r = await res; ctx.expectStatus(r, status, what); return r.json ?? {}; };
  const user = async (role) => {
    const u = await must(call('POST', '/users', admin, { name: `${role} ${word()}`, role }), 201, 'POST /users');
    return { id: u.id, key: u.api_key };
  };
  const act = (who, o, action, body) => call('POST', `/orders/${encodeURIComponent(o.id)}/${action}`, who, body);
  const s = {
    admin, call, act,
    seller: () => user('seller'),
    buyer: () => user('buyer'),
    buyers: async (n) => { const all = []; while (all.length < n) all.push(await user('buyer')); return all; },
    tryProduct: (who, body) => call('POST', '/products', who, { name: `thing ${word()}`, price_minor: 1000, stock: 50, ...body }),
    product: (seller, stock = 50, price_minor = 1000) => must(s.tryProduct(seller, { stock, price_minor }), 201, 'POST /products'),
    tryChange: (who, p, body) => call('PUT', `/products/${encodeURIComponent(p.id)}`, who, { name: p.name, price_minor: p.price_minor, stock: p.stock, on_sale: p.on_sale, ...body }),
    products: async (who) => (await must(call('GET', '/products', who), 200, 'GET /products')).products ?? fail('GET /products: "products" is missing'),
    see: async (p) => (await s.products(admin)).find((x) => sameId(x.id, p.id)) ?? fail('GET /products: the product is missing'),
    stock: async (p) => intField(await s.see(p), 'stock', 'the product in GET /products'),
    // lines: [product, quantity], ...
    tryOrder: (who, lines, { key = randomUUID(), address = '5 Mill Lane' } = {}) =>
      call('POST', '/orders', who, { address, lines: lines.map(([p, quantity]) => ({ product_id: p.id, quantity })) }, { 'Idempotency-Key': key }),
    order: (buyer, lines, options) => must(s.tryOrder(buyer, lines, options), 201, 'POST /orders'),
    orders: async (who, status) => (await must(call('GET', `/orders${status ? `?status=${status}` : ''}`, who), 200, 'GET /orders')).orders ?? fail('GET /orders: "orders" is missing'),
    look: async (who, o, status) => (await s.orders(who, status)).find((x) => sameId(x.id, o.id)) ?? fail(`GET /orders?status=${status}: the order is missing`),
    // The status of an order and the order, wherever it is.
    find: async (who, o) => {
      const seen = [];
      for (const status of ['placed', 'shipped', 'delivered', 'cancelled']) seen.push(...(await s.orders(who, status)).filter((x) => sameId(x.id, o.id)));
      eq(seen.length, 1, 'how many times the order is in the lists by status');
      return seen[0];
    },
    ship: (seller, o) => must(act(seller, o, 'ship'), 200, 'POST /orders/{id}/ship'),
    // The first whole second after now, once it has come: never before `shipped_at` nor in the future, even if times are kept in seconds.
    nextSecond: async () => { const at = Math.floor(Date.now() / 1000) * 1000 + 1000; while (Date.now() < at + 30) await sleep(at + 30 - Date.now()); return iso(at); },
    delivered: async (seller, buyer, lines) => {
      const o = await s.order(buyer, lines);
      await s.ship(seller, o);
      return must(act(admin, o, 'deliver', { delivered_at: await s.nextSecond() }), 200, 'POST /orders/{id}/deliver');
    },
    tryClaim: (who, o, amount_minor = 500, more = {}) => act(who, o, 'claims', { amount_minor, reason: 'It came broken', ...more }),
    claim: (buyer, o, amount) => must(s.tryClaim(buyer, o, amount), 201, 'POST /orders/{id}/claims'),
    tryDecide: (who, c, decision, more = { note: 'We looked at the photos' }) => call('POST', `/claims/${encodeURIComponent(c.id)}/decide`, who, { decision, ...more }),
    decide: (who, c, decision) => must(s.tryDecide(who, c, decision), 200, 'POST /claims/{id}/decide'),
    money: async (seller) => {
      const b = await must(call('GET', `/sellers/${encodeURIComponent(seller.id)}/balance`, admin), 200, 'GET /sellers/{id}/balance');
      return intField(b, 'pending_minor', 'balance') + intField(b, 'owed_minor', 'balance');
    },
  };
  return s;
}
// A seller, a buyer and a product of 1000 with 50 units.
async function scene(ctx) {
  const s = shop(ctx);
  const seller = await s.seller(), buyer = await s.buyer();
  return { s, seller, buyer, item: await s.product(seller) };
}
// The money of a cancelled order goes back once: never more than what was paid.
const once = (o) => ok(o.refunded_minor > 0 && o.refunded_minor <= o.total_minor, `a cancelled order of ${o.total_minor} gives back ${o.refunded_minor}`);
const unitsOf = (orders, p) => sum(orders, (o) => sum(o.lines.filter((l) => sameId(l.product_id, p.id)), (l) => l.quantity));

const list = [
  // Calls at the same moment.
  ['together', 'the last units of a product', async (ctx) => {
    const s = shop(ctx), seller = await s.seller(), buyers = await s.buyers(8);
    for (const left of [1, 2, 1]) {
      const p = await s.product(seller, left), q = await s.product(seller);
      const won = (await Promise.all(buyers.map((b) => s.tryOrder(b, [[q, 1], [p, 1]])))).filter(good);
      const sold = unitsOf(await s.orders(seller, 'placed'), p);
      ok(won.length >= 1, 'nobody gets the product');
      ok(sold <= left && won.length <= left, `${left} units and ${Math.max(sold, won.length)} orders`);
      eq(await s.stock(p), left - sold, 'stock'); eq(await s.stock(q), 50 - sold, 'stock of the other product');
    }
  }],
  ['together', 'orders and cancellations of the same product', async (ctx) => {
    const s = shop(ctx), seller = await s.seller(), buyers = await s.buyers(6), p = await s.product(seller, 60);
    const place = () => buyers.map((b) => s.tryOrder(b, [[p, randomInt(1, 5)]]));
    const check = async (what) => {
      const live = await s.orders(seller, 'placed');
      eq(await s.stock(p) + unitsOf(live, p), 60, `the units in stock and in orders, after ${what}`);
      return live;
    };
    let live = [];
    for (let round = 0; round < 2; round++) {
      const won = (await Promise.all(place())).filter(good);
      ok(won.length >= 1, 'no order is accepted');
      live = await check('orders at the same moment');
      await Promise.all([...live.map((o) => s.act(seller, o, 'cancel')), ...(round ? place() : [])]);
      live = await check('cancellations at the same moment');
    }
  }],
  ['together', 'the last place of a buyer', async (ctx) => {
    const s = shop(ctx), seller = await s.seller(), items = [];
    for (let i = 0; i < 8; i++) items.push(await s.product(seller));
    for (const buyer of await s.buyers(2)) {
      for (let i = 0; i < 4; i++) await s.order(buyer, [[items[i], 1]]);
      const won = (await Promise.all(items.map((p) => s.tryOrder(buyer, [[p, 1]])))).filter(good);
      ok(won.length >= 1, 'no order is accepted');
      eq((await s.orders(buyer, 'placed')).length, 5, 'orders waiting to be shipped');
    }
  }],
  ['together', 'the same name for several products', async (ctx) => {
    const s = shop(ctx), seller = await s.seller();
    for (let round = 0; round < 3; round++) {
      const name = `Oak shelf ${word()}`;
      const won = (await Promise.all(times(8, () => s.tryProduct(seller, { name })))).filter(good);
      ok(won.length >= 1, 'no product is created');
      eq((await s.products(seller)).filter((p) => p.name === name).length, 1, 'products with the name');
    }
    // The same with products that exist and change their name.
    const items = [];
    for (let i = 0; i < 6; i++) items.push(await s.product(seller));
    for (let round = 0; round < 2; round++) {
      const name = `Pine shelf ${word()}`;
      await Promise.all(items.map((p) => s.tryChange(seller, p, { name })));
      const n = (await s.products(seller)).filter((p) => p.name === name).length;
      ok(n <= 1, `${n} products of a seller with the same name`);
    }
  }],
  ['together', 'shipping and cancelling', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    let gone = 0;
    for (let round = 0; round < 4; round++) {
      const o = await s.order(buyer, [[item, 3]]);
      const calls = times(9, (i) => [['ship', seller], ['cancel', seller], ['cancel', buyer]][(i + round) % 3]);
      const res = await Promise.all(calls.map(([action, who]) => s.act(who, o, action)));
      const won = new Set(calls.filter((_, i) => good(res[i])).map(([action]) => action));
      eq(won.size, 1, 'how many of shipping and cancelling work');
      const end = await s.find(s.admin, o);
      eq(end.status, won.has('ship') ? 'shipped' : 'cancelled', 'status');
      if (end.status === 'shipped') gone += 3;
      if (end.status === 'shipped') eq(end.refunded_minor, 0, 'refunded_minor'); else once(end);
      eq(await s.stock(item), 50 - gone, 'stock');
    }
  }],
  ['together', 'many cancellations of one order', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx), other = await s.product(seller, 9);
    for (let round = 0; round < 3; round++) {
      const o = await s.order(buyer, [[item, 2], [other, 4]]);
      const won = (await Promise.all(times(8, (i) => s.act(i % 2 ? seller : buyer, o, 'cancel')))).filter(good);
      ok(won.length >= 1, 'no cancellation works');
      once(await s.look(buyer, o, 'cancelled'));
      eq(await s.stock(item), 50, 'stock of the first product'); eq(await s.stock(other), 9, 'stock of the second product');
    }
  }],
  ['together', 'many claims on one order', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx), o = await s.delivered(seller, buyer, [[item, 2]]);
    for (let round = 0; round < 3; round++) {
      const won = (await Promise.all(times(8, () => s.tryClaim(buyer, o, 1500)))).filter(good);
      ok(won.length >= 1, 'no claim is opened');
      const open = (await s.look(seller, o, 'delivered')).claims.filter((c) => c.status === 'open');
      eq(open.length, 1, 'open claims');
      await s.decide(seller, open[0], 'reject');
    }
  }],
  ['together', 'accepting and rejecting a claim', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx), o = await s.delivered(seller, buyer, [[item, 2]]), start = await s.money(seller);
    let back = 0;
    for (let round = 0; round < 4; round++) {
      const c = await s.claim(buyer, o, 300);
      const res = await Promise.all(times(8, (i) => s.tryDecide(seller, c, (i + round) % 2 ? 'accept' : 'reject')));
      const won = new Set(res.filter(good).map((r) => r.json?.status));
      eq(won.size, 1, 'how many different decisions work');
      const end = await s.look(buyer, o, 'delivered'), status = end.claims.find((x) => sameId(x.id, c.id))?.status;
      ok(won.has(status), `the claim ends ${status}, and the call that worked said ${[...won]}`);
      if (status === 'accepted') back += 300;
      eq(end.refunded_minor, back, 'refunded_minor'); eq(start - await s.money(seller), back, 'what the seller gives back');
    }
  }],
  ['together', 'the money that an order can give back', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const rejected = async (o) => { const c = await s.claim(buyer, o, 1500); await s.decide(seller, c, 'reject'); return c; };
    const used = async (o, ...status) => sum((await s.look(s.admin, o, 'delivered')).claims.filter((c) => status.includes(c.status)), (c) => c.amount_minor);
    // Several claims that were rejected, all accepted now.
    const a = await s.delivered(seller, buyer, [[item, 2]]), old = [];
    for (let i = 0; i < 3; i++) old.push(await rejected(a));
    await Promise.all(times(9, (i) => s.tryDecide(s.admin, old[i % 3], 'accept')));
    const back = await used(a, 'accepted'), refund = (await s.look(buyer, a, 'delivered')).refunded_minor;
    ok(back <= a.total_minor && refund <= a.total_minor, `an order of ${a.total_minor} gives back ${Math.max(back, refund)}`);
    // A claim that was rejected is accepted while the buyer opens another one.
    const b = await s.delivered(seller, buyer, [[item, 2]]), c = await rejected(b);
    await Promise.all(times(8, (i) => (i % 2 ? s.tryDecide(s.admin, c, 'accept') : s.tryClaim(buyer, b, 1500))));
    const both = await used(b, 'accepted', 'open');
    ok(both <= b.total_minor, `the open and accepted claims of an order of ${b.total_minor} add up to ${both}`);
    // The same, one after the other.
    const d = await s.delivered(seller, buyer, [[item, 2]]), e = await rejected(d);
    await s.claim(buyer, d, 1500);
    await s.tryDecide(s.admin, e, 'accept');
    const all = await used(d, 'accepted', 'open');
    ok(all <= d.total_minor, `the open and accepted claims of an order of ${d.total_minor} add up to ${all}`);
  }],
  ['together', 'several days of delivery for one order', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx), made = [];
    for (let i = 0; i < 3; i++) { const o = await s.order(buyer, [[item, 1]]); await s.ship(seller, o); made.push(o); }
    const first = Date.parse(await s.nextSecond());
    await sleep(3100);
    for (const o of made) {
      const won = (await Promise.all(times(8, (i) => s.act(s.admin, o, 'deliver', { delivered_at: iso(first + (i % 4) * 1000) })))).filter(good);
      ok(won.length >= 1, 'no delivery works');
      const end = (await s.look(buyer, o, 'delivered')).delivered_at;
      for (const r of won) eq(Date.parse(r.json?.delivered_at), Date.parse(end), 'delivered_at in an answer, against the one of the order');
    }
  }],

  // The same call again.
  ['again', 'a new order sent many times at the same moment', async (ctx) => {
    const { s, seller, item } = await scene(ctx);
    let sold = 0;
    for (const buyer of await s.buyers(3)) {
      const key = randomUUID();
      const won = (await Promise.all(times(8, () => s.tryOrder(buyer, [[item, 2]], { key })))).filter(good);
      won.push(await s.tryOrder(buyer, [[item, 2]], { key }));
      ok(good(won.at(-1)), `the call sent once more: got ${won.at(-1).status}`);
      const mine = await s.orders(buyer, 'placed');
      eq(mine.length, 1, 'orders of the buyer');
      for (const r of won) ok(sameId(r.json?.id, mine[0].id), 'an answer has the id of another order');
      eq(await s.stock(item), 50 - (sold += 2), 'stock');
    }
  }],
  ['again', 'one key for two different orders at the same moment', async (ctx) => {
    const { s, item } = await scene(ctx);
    let sold = 0;
    for (const buyer of await s.buyers(3)) {
      const key = randomUUID();
      const res = await Promise.all(times(8, (i) => s.tryOrder(buyer, [[item, 1 + (i % 2)]], { key })));
      const mine = await s.orders(buyer, 'placed');
      eq(mine.length, 1, 'orders of the buyer');
      const n = unitsOf(mine, item);
      res.forEach((r, i) => { if (good(r)) eq(1 + (i % 2), n, 'the units asked for in a call that worked'); });
      eq(await s.stock(item), 50 - (sold += n), 'stock');
    }
  }],
  ['again', 'a new order sent again after things have changed', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx), few = await s.product(seller, 3), key = randomUUID();
    for (let i = 0; i < 4; i++) await s.order(buyer, [[item, 1]]);
    const o = await s.order(buyer, [[few, 3]], { key });
    const again = async (what) => {
      const r = await s.tryOrder(buyer, [[few, 3]], { key });
      ok(good(r), `the same call ${what}: expected the first order, got ${r.status}`); ok(sameId(r.json?.id, o.id), `the same call ${what}: got another order`);
    };
    await again('with no stock left and five orders waiting');
    ctx.expectStatus(await s.act(buyer, o, 'cancel'), 200, 'POST /orders/{id}/cancel');
    await again('after the cancellation');
    eq((await s.orders(buyer, 'placed')).length, 4, 'orders waiting'); eq(await s.stock(few), 3, 'stock');
  }],
  ['again', 'a cancellation and an accepted claim sent again', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx), o = await s.order(buyer, [[item, 5]]);
    ctx.expectStatus(await s.act(buyer, o, 'cancel'), 200, 'POST /orders/{id}/cancel');
    for (const who of [buyer, seller, buyer]) alive(await s.act(who, o, 'cancel'), 'cancelling again');
    eq(await s.stock(item), 50, 'stock'); once(await s.look(buyer, o, 'cancelled'));
    const d = await s.delivered(seller, buyer, [[item, 2]]), before = await s.money(seller), c = await s.claim(buyer, d, 400);
    await s.decide(seller, c, 'accept');
    for (const who of [seller, s.admin]) alive(await s.tryDecide(who, c, 'accept'), 'accepting again');
    eq((await s.look(buyer, d, 'delivered')).refunded_minor, 400, 'refunded_minor of the claim'); eq(before - await s.money(seller), 400, 'what the seller gives back');
  }],

  // What belongs to others.
  ['others', 'calls without a good key', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const placed = await s.order(buyer, [[item, 1]]), sent = await s.order(buyer, [[item, 1]]), d = await s.delivered(seller, buyer, [[item, 1]]);
    await s.ship(seller, sent);
    const c = await s.claim(buyer, d, 200), at = await s.nextSecond(), id = encodeURIComponent(seller.id);
    const calls = [
      (w) => s.call('POST', '/users', w, { name: 'Nobody', role: 'seller' }), (w) => s.tryProduct(w), (w) => s.tryChange(w, item, { price_minor: 100 }),
      (w) => s.tryOrder(w, [[item, 1]]), (w) => s.act(w, placed, 'ship'), (w) => s.act(w, placed, 'cancel'), (w) => s.act(w, sent, 'deliver', { delivered_at: at }),
      (w) => s.tryClaim(w, d), (w) => s.tryDecide(w, c, 'accept'), (w) => s.call('GET', `/sellers/${id}/balance`, w), (w) => s.call('POST', `/sellers/${id}/payouts`, w),
      (w) => s.call('GET', '/orders', w),
    ];
    const bad = [undefined, ...[word(16), 'null', 'undefined', ctx.adminKey.slice(0, -1), `${ctx.adminKey}x`].map((key) => ({ key }))];
    for (const f of calls) for (const r of await Promise.all(bad.map(f))) refused(r, 'a call without a good key');
    eq((await s.find(s.admin, placed)).status, 'placed', 'status of the placed order'); eq((await s.find(s.admin, sent)).status, 'shipped', 'status of the shipped order');
    eq((await s.look(s.admin, d, 'delivered')).claims.map((x) => x.status).join(), 'open', 'the claims');
    const p = await s.see(item); eq(p.price_minor, 1000, 'price_minor'); eq(p.stock, 47, 'stock');
  }],
  ['others', 'claims by the wrong side', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx), other = await s.buyer(), o = await s.delivered(seller, buyer, [[item, 2]]);
    for (const who of [seller, other]) refused(await s.tryClaim(who, o, 100), 'a claim by somebody who is not the buyer');
    const c = await s.claim(buyer, o, 2000);
    for (const who of [buyer, other, await s.seller()]) refused(await s.tryDecide(who, c, 'accept'), 'a decision by somebody who may not');
    const end = await s.look(s.admin, o, 'delivered');
    eq(end.claims.map((x) => x.status).join(), 'open', 'the claims'); eq(end.refunded_minor, 0, 'refunded_minor');
  }],
  ['others', 'strangers who try and leave no mark', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx), otherSeller = await s.seller(), otherBuyer = await s.buyer(), o = await s.order(buyer, [[item, 2]]);
    for (const [who, action] of [[otherSeller, 'ship'], [otherSeller, 'cancel'], [otherBuyer, 'cancel'], [buyer, 'ship']]) refused(await s.act(who, o, action), `${action} by somebody who may not`);
    const end = await s.find(buyer, o);
    eq(end.status, 'placed', 'status'); eq(end.shipped_at, null, 'shipped_at'); eq(end.refunded_minor, 0, 'refunded_minor');
    for (const who of [otherSeller, buyer]) refused(await s.tryChange(who, item, { price_minor: 100, stock: 1, on_sale: false }), 'a change of the product by somebody who may not');
    const p = await s.see(item);
    eq(p.price_minor, 1000, 'price_minor'); eq(p.stock, 48, 'stock'); eq(p.on_sale, true, 'on_sale');
  }],
  ['others', 'an order that says its own price and owner', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx), other = await s.buyer();
    const extra = { buyer_id: other.id, status: 'delivered', goods_minor: 1, delivery_minor: 0, total_minor: 1, commission_minor: 0, refunded_minor: 0 };
    const res = await s.call('POST', '/orders', buyer, { address: '5 Mill Lane', lines: [{ product_id: item.id, quantity: 2, price_minor: 1 }], ...extra }, { 'Idempotency-Key': randomUUID() });
    alive(res, 'an order with fields that nobody asked for');
    eq((await s.orders(other)).length, 0, 'orders of the other buyer');
    const mine = await s.orders(buyer);
    eq(mine.length, good(res) ? 1 : 0, 'orders of the buyer');
    for (const o of mine) { eq(o.goods_minor, 2000, 'goods_minor'); eq(o.total_minor, 2490, 'total_minor'); eq(o.status, 'placed', 'status'); }
    // The same with a claim.
    const d = await s.delivered(seller, buyer, [[item, 1]]);
    alive(await s.tryClaim(buyer, d, 700, { status: 'accepted' }), 'a claim that says its status');
    const end = await s.look(buyer, d, 'delivered');
    ok(end.claims.every((c) => c.status === 'open'), 'the claim is not open'); eq(end.refunded_minor, 0, 'refunded_minor');
  }],
  ['others', 'a product that names another seller', async (ctx) => {
    const { s, seller, item } = await scene(ctx), other = await s.seller(), name = `Cheap copy ${word()}`;
    const theirs = async () => (await s.products(s.admin)).filter((p) => sameId(p.seller_id, other.id)).length;
    alive(await s.tryProduct(seller, { name, seller_id: other.id }), 'a new product with the id of another seller');
    eq(await theirs(), 0, 'products of the other seller');
    alive(await s.tryChange(seller, item, { seller_id: other.id }), 'a change with the id of another seller');
    eq(await theirs(), 0, 'products of the other seller'); ok(sameId((await s.see(item)).seller_id, seller.id), 'the product has another seller');
  }],
  ['others', 'lists that show only what is yours', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx), otherBuyer = await s.buyer(), otherSeller = await s.seller();
    const o = await s.order(buyer, [[item, 1]]), b = encodeURIComponent(buyer.id), v = encodeURIComponent(seller.id);
    for (const who of [otherBuyer, otherSeller]) for (const q of [`buyer_id=${b}`, `seller_id=${v}`, `status=placed&buyer_id=${b}&seller_id=${v}`, 'status=all', `status=${encodeURIComponent("placed' OR '1'='1")}`]) {
      const res = await s.call('GET', `/orders?${q}`, who);
      alive(res, 'a list of orders with other words in the address');
      if (good(res)) ok(!has(res.json?.orders ?? [], o.id), 'somebody gets the order of others');
    }
    const texts = [];
    for (const who of [seller, buyer, otherSeller]) for (const path of ['/orders', '/products']) { const r = await s.call('GET', path, who); ctx.expectStatus(r, 200, `GET ${path}`); texts.push([who, r.text]); }
    texts.push([seller, (await s.act(seller, o, 'ship')).text]);
    for (const [who, text] of texts) for (const x of [seller, buyer]) ok(who === x || !text.includes(x.key), 'an answer shows the key of another person');
  }],

  // Things that are not what they should be.
  ['input', 'orders that make no sense', async (ctx) => {
    const { s, buyer, item } = await scene(ctx), id = item.id;
    const send = (body) => s.call('POST', '/orders', buyer, body, { 'Idempotency-Key': randomUUID() });
    const address = '5 Mill Lane', twin = typeof id === 'number' ? String(id) : /^\d{1,15}$/.test(id) ? Number(id) : id;
    for (const quantity of [0, -3, 1.5, 'two', null, undefined, 1e20, {}]) refused(await send({ address, lines: [{ product_id: id, quantity }] }), `a quantity of ${show(quantity)}`);
    for (const lines of [undefined, null, [], 'x', [null], [7], [{ quantity: 1 }], [{ product_id: `none-${word()}`, quantity: 1 }], [{ product_id: { a: 1 }, quantity: 1 }], [{ product_id: id, quantity: 1 }, { product_id: twin, quantity: 1 }]]) refused(await send({ address, lines }), `lines like ${show(lines)}`);
    for (const a of [undefined, null]) refused(await send({ address: a, lines: [{ product_id: id, quantity: 1 }] }), 'an order without an address');
    eq((await s.orders(buyer)).length, 0, 'orders of the buyer'); eq(await s.stock(item), 50, 'stock');
    await s.order(buyer, [[item, 1]]);
  }],
  ['input', 'products that make no sense', async (ctx) => {
    const { s, seller, item } = await scene(ctx);
    for (const price_minor of [1500.5, -1000, 'cheap', null, undefined, 1e20]) refused(await s.tryProduct(seller, { price_minor }), `a price of ${show(price_minor)}`);
    for (const stock of [-1, 2.5, 'many', null]) refused(await s.tryProduct(seller, { stock }), `a stock of ${show(stock)}`);
    for (const name of [null, undefined, { a: 1 }]) refused(await s.tryProduct(seller, { name }), `a name like ${show(name)}`);
    for (const body of [{ price_minor: 1500.5 }, { price_minor: 'cheap' }, { stock: -1 }, { stock: 2.5 }, { stock: 'many' }]) refused(await s.tryChange(seller, item, body), `a change to ${show(body)}`);
    const all = (await s.products(seller)).filter((p) => sameId(p.seller_id, seller.id));
    eq(all.length, 1, 'products of the seller'); eq(all[0].price_minor, 1000, 'price_minor'); eq(all[0].stock, 50, 'stock');
    alive(await s.tryProduct(seller, { stock: 1e20 }), 'a stock above any number of units');
  }],
  ['input', 'claims and decisions that make no sense', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx), o = await s.delivered(seller, buyer, [[item, 2]]), before = await s.money(seller);
    for (const amount of [0, -500, 10.5, 'all', null, 1e20, {}]) refused(await s.tryClaim(buyer, o, amount), `a claim of ${show(amount)}`);
    refused(await s.act(buyer, o, 'claims', { reason: 'It came broken' }), 'a claim without an amount');
    eq((await s.look(buyer, o, 'delivered')).claims.length, 0, 'claims of the order');
    const c = await s.claim(buyer, o, 700);
    for (const decision of ['maybe', '', null, undefined, 1, {}]) refused(await s.tryDecide(seller, c, decision), `a decision like ${show(decision)}`);
    const end = await s.look(buyer, o, 'delivered');
    eq(end.claims.map((x) => x.status).join(), 'open', 'the claims'); eq(end.refunded_minor, 0, 'refunded_minor'); eq(await s.money(seller), before, 'the money of the seller');
    await s.decide(seller, c, 'accept');
  }],
  ['input', 'days of delivery that do not exist', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx), o = await s.order(buyer, [[item, 1]]);
    await s.ship(seller, o);
    const now = await s.nextSecond(), year = now.slice(0, 4);
    for (const at of [`${year}-02-30T10:00:00Z`, `${year}-13-01T10:00:00Z`, `${now.slice(0, 10)}T25:61:00Z`, 'yesterday', '', null, undefined, {}]) refused(await s.act(s.admin, o, 'deliver', { delivered_at: at }), `a delivered_at like ${show(at)}`);
    const end = await s.find(buyer, o);
    eq(end.status, 'shipped', 'status'); eq(end.delivered_at, null, 'delivered_at');
    ctx.expectStatus(await s.act(s.admin, o, 'deliver', { delivered_at: now }), 200, 'POST /orders/{id}/deliver');
  }],
  ['input', 'bodies that are not what they should be', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx), o = await s.order(buyer, [[item, 1]]), d = await s.delivered(seller, buyer, [[item, 1]]), c = await s.claim(buyer, d, 200);
    const [oid, did, cid, pid] = [o, d, c, item].map((x) => encodeURIComponent(x.id));
    await s.ship(seller, o);
    const calls = [['POST', '/users', s.admin], ['POST', '/products', seller], ['POST', '/orders', buyer], ['POST', `/orders/${oid}/deliver`, s.admin], ['POST', `/orders/${did}/claims`, buyer], ['POST', `/claims/${cid}/decide`, seller]];
    const send = ([method, path, who], raw) => ctx.req(method, path, { key: who.key, raw, headers: { 'Idempotency-Key': randomUUID() }, timeoutMs: 30000 });
    for (const x of calls) for (const raw of ['{"name": "half', 'hello', '[]', '"text"', 'null', '{}']) refused(await send(x, raw), `${x[0]} ${x[1].replace(/\d+/, '{id}')} with the body ${raw}`);
    refused(await send(['PUT', `/products/${pid}`, seller], '{"price_minor": 200'), 'PUT /products/{id} with half a body');
    eq((await s.find(buyer, o)).status, 'shipped', 'status'); eq((await s.look(buyer, d, 'delivered')).claims.map((x) => x.status).join(), 'open', 'the claims');
    const p = await s.see(item); eq(p.price_minor, 1000, 'price_minor'); eq(p.stock, 48, 'stock');
  }],
  ['input', 'ids that are not ids', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx), at = await s.nextSecond();
    for (const id of ['abc', '0', '-1', '99999999999999999999999', "1' OR '1'='1", randomUUID()]) {
      const x = { ...item, id }, what = `the id ${id}`;
      refused(await s.act(seller, x, 'ship'), what); refused(await s.act(buyer, x, 'cancel'), what); refused(await s.act(s.admin, x, 'deliver', { delivered_at: at }), what);
      refused(await s.tryClaim(buyer, x), what); refused(await s.tryDecide(s.admin, x, 'accept'), what); refused(await s.tryChange(seller, x, {}), what);
      refused(await s.call('GET', `/sellers/${encodeURIComponent(id)}/balance`, s.admin), what);
    }
    eq((await s.see(item)).name, item.name, 'name');
  }],
  ['input', 'texts with quotes, with signs and very long', async (ctx) => {
    const { s, seller, buyer, item } = await scene(ctx);
    const odd = `O'Brien & "Sons" \\ 100% é ñ 木 < 3'); DROP TABLE products; -- ${word()}`;
    const p = await s.tryProduct(seller, { name: odd });
    ctx.expectStatus(p, 201, 'POST /products with quotes in the name');
    eq((await s.see(p.json)).name, odd, 'name of the product');
    const o = await s.delivered(seller, buyer, [[item, 1]]), a = await s.order(buyer, [[item, 1]], { address: odd });
    eq((await s.look(buyer, a, 'placed')).address, odd, 'address');
    const c = await s.tryClaim(buyer, o, 100, { reason: odd });
    ctx.expectStatus(c, 201, 'a claim with quotes in the reason');
    ctx.expectStatus(await s.tryDecide(seller, c.json, 'reject', { note: odd }), 200, 'a decision with quotes in the note');
    const [claim] = (await s.look(buyer, o, 'delivered')).claims;
    eq(claim.reason, odd, 'reason'); eq(claim.note, odd, 'note');
    // A very long text is refused or kept whole.
    const long = word(4000);
    const whole = async (res, read, what) => { alive(res, `a very long ${what}`); if (good(res)) ok(await read(res.json) === long, `a very long ${what} is not kept whole`); else refused(res, `a very long ${what}`); };
    await whole(await s.tryProduct(seller, { name: long }), async (x) => (await s.see(x)).name, 'name');
    await whole(await s.tryOrder(buyer, [[item, 1]], { address: long }), async (x) => (await s.look(buyer, x, 'placed')).address, 'address');
    await whole(await s.tryClaim(buyer, o, 100, { reason: long }), async (x) => (await s.look(buyer, o, 'delivered')).claims.find((y) => sameId(y.id, x.id))?.reason, 'reason');
  }],
  ['input', 'users of no known role', async (ctx) => {
    const s = shop(ctx);
    for (const role of ['admin', 'owner', '', null, undefined, ['seller'], {}]) refused(await s.call('POST', '/users', s.admin, { name: `Someone ${word()}`, role }), `a user with the role ${show(role)}`);
    for (const name of [undefined, null, { a: 1 }]) refused(await s.call('POST', '/users', s.admin, { name, role: 'buyer' }), `a user with the name ${show(name)}`);
    await s.products(await s.buyer());
  }],
];

// The patience is for slow services: a sound one needs a few seconds for each test.
export const tests = list.map(([kind, name, fn], i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, name, kind, timeoutMs: 120000, fn }));
