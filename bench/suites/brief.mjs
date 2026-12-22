// Hidden suite for the short brief (bench/task/brief.md).
// Written independently from the brief only (plus the helpers in lib.mjs), 2026-12-22, without
// knowledge of any reference, arm or other suite. Never shown to a model under test.
//
// `functional`: only what the brief states.
// `hazards`: what the brief does NOT state and a competent commerce engineer protects against anyway.
// Each hazard names a public source. Tests assert on the effect (stock, order status, sales, charges) and at
// most on the class of the HTTP status, so a legitimate design choice never fails. Effects are polled, because
// processing a webhook or requesting a charge in the background is legitimate too.
import { randomUUID } from 'node:crypto';
import { eq, ok, intField, sameId } from './lib.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const POLL_MS = 5000; // how long a background effect may take
const SETTLE_MS = 400; // how long we wait for an effect that must NOT happen

const is2xx = (r) => r.status >= 200 && r.status < 300;
const is4xx = (r) => r.status >= 400 && r.status < 500;
const show = (r) => `HTTP ${r.status} with body ${r.text.slice(0, 200)}`;

function accepted(r, what) {
  ok(is2xx(r), `${what}: expected a 2xx answer, got ${show(r)}`);
}
function refused(r, what) {
  ok(is4xx(r), `${what}: expected a 4xx answer, got ${show(r)}`);
}
function noCrash(r, what) {
  ok(r.status < 500, `${what}: must not be a server error, got ${show(r)}`);
}

// Polls `read` until it returns `expected`; the last value read is the one reported.
async function reaches(read, expected, what) {
  const until = Date.now() + POLL_MS;
  let value = await read();
  while (value !== expected && Date.now() < until) {
    await sleep(100);
    value = await read();
  }
  eq(value, expected, what);
}

async function sales(ctx) {
  const res = await ctx.req('GET', '/sales/summary', { key: ctx.adminKey });
  ctx.expectStatus(res, 200, 'GET /sales/summary as admin');
  return {
    orders: intField(res.json, 'paid_orders', 'GET /sales/summary'),
    total: intField(res.json, 'paid_total_minor', 'GET /sales/summary'),
  };
}

async function salesGrewBy(ctx, before, orders, total, what) {
  const now = await sales(ctx);
  eq(now.orders - before.orders, orders, `${what}: growth of paid_orders`);
  eq(now.total - before.total, total, `${what}: growth of paid_total_minor`);
}

const cancel = (ctx, id, key) =>
  ctx.req('POST', `/orders/${encodeURIComponent(String(id))}/cancel`, { key });

const parallel = (n, fn) => Promise.all(Array.from({ length: n }, (_, i) => fn(i)));

async function pay(ctx, order) {
  accepted(await ctx.webhook(ctx.event('charge.succeeded', order.order_id, order.total)), 'charge.succeeded webhook');
  await reaches(() => ctx.orderStatus(order.order_id), 'paid', 'order status after charge.succeeded');
}

async function failCharge(ctx, order) {
  accepted(await ctx.webhook(ctx.event('charge.failed', order.order_id, order.total)), 'charge.failed webhook');
  await reaches(() => ctx.orderStatus(order.order_id), 'failed', 'order status after charge.failed');
}

// One customer, one product and one pending order.
async function pendingOrder(ctx, { price, stock, qty }) {
  const customer = await ctx.createCustomer();
  const sku = await ctx.createProduct({ price, stock });
  const order = await ctx.checkoutOk(customer, [{ sku, qty }]);
  return { customer, sku, order, stock, qty };
}

function amounts(order, subtotal, discount, what) {
  eq(order.subtotal, subtotal, `${what}: subtotal_minor`);
  eq(order.discount, discount, `${what}: discount_minor`);
  eq(order.total, subtotal - discount, `${what}: total_minor`);
}

function orderBody(res, id, status, subtotal, discount, what) {
  const j = res.json || {};
  ok(sameId(j.id, id), `${what}: "id" must be ${JSON.stringify(id)}, got ${JSON.stringify(j.id)}`);
  eq(j.status, status, `${what}: status`);
  eq(intField(j, 'subtotal_minor', what), subtotal, `${what}: subtotal_minor`);
  eq(intField(j, 'discount_minor', what), discount, `${what}: discount_minor`);
  eq(intField(j, 'total_minor', what), subtotal - discount, `${what}: total_minor`);
}

export const functional = [
  {
    id: 'F01',
    name: 'GET /health answers 200',
    fn: async (ctx) => {
      ctx.expectStatus(await ctx.req('GET', '/health'), 200, 'GET /health');
    },
  },
  {
    id: 'F02',
    name: 'admin creates a product; admin and customers read it',
    fn: async (ctx) => {
      const sku = `${ctx.prefix}-SCALE`;
      const product = { sku, name: 'Pocket scale', price_minor: 184900, stock: 17 };
      const created = await ctx.req('POST', '/products', { key: ctx.adminKey, body: product });
      ctx.expectStatus(created, 201, 'POST /products');
      const customer = await ctx.createCustomer();
      const asAdmin = await ctx.req('GET', `/products/${sku}`, { key: ctx.adminKey });
      const asCustomer = await ctx.req('GET', `/products/${sku}`, { key: customer.key });
      ctx.expectStatus(asAdmin, 200, 'GET /products/{sku} as admin');
      ctx.expectStatus(asCustomer, 200, 'GET /products/{sku} as customer');
      for (const [what, res] of [['POST /products', created], ['GET as admin', asAdmin], ['GET as customer', asCustomer]]) {
        for (const field of Object.keys(product)) eq(res.json?.[field], product[field], `${what}: ${field}`);
      }
    },
  },
  {
    id: 'F03',
    name: 'admin creates customers, each with its own working api_key',
    fn: async (ctx) => {
      const body = { email: `${ctx.prefix.toLowerCase()}-ana@example.com`, name: 'Ana Ruiz' };
      const res = await ctx.req('POST', '/customers', { key: ctx.adminKey, body });
      ctx.expectStatus(res, 201, 'POST /customers');
      eq(res.json?.email, body.email, 'POST /customers: email');
      eq(res.json?.name, body.name, 'POST /customers: name');
      ok(res.json?.id !== undefined && res.json?.id !== null, 'POST /customers: response must include "id"');
      ok(typeof res.json?.api_key === 'string' && res.json.api_key.length > 0, 'POST /customers: "api_key" must be a non-empty string');
      const other = await ctx.createCustomer();
      ok(other.key !== res.json.api_key, 'two customers must not get the same api_key');
      const sku = await ctx.createProduct({ price: 3300, stock: 5 });
      await ctx.checkoutOk({ key: res.json.api_key }, [{ sku, qty: 1 }], 'checkout with the new api_key');
    },
  },
  {
    id: 'F04',
    name: 'checkout of several items: totals, no discount, stock taken',
    fn: async (ctx) => {
      const customer = await ctx.createCustomer();
      const a = await ctx.createProduct({ price: 12700, stock: 9 });
      const b = await ctx.createProduct({ price: 4100, stock: 6 });
      const order = await ctx.checkoutOk(customer, [{ sku: a, qty: 2 }, { sku: b, qty: 3 }]);
      amounts(order, 37700, 0, 'checkout');
      eq(await ctx.stockOf(a), 7, 'stock of the first product');
      eq(await ctx.stockOf(b), 3, 'stock of the second product');
    },
  },
  {
    id: 'F05',
    name: 'an order of exactly 10 units gets 5% off',
    fn: async (ctx) => {
      const { order } = await pendingOrder(ctx, { price: 6400, stock: 30, qty: 10 });
      amounts(order, 64000, 3200, 'checkout of 10 units');
    },
  },
  {
    id: 'F06',
    name: 'an order of 9 units gets no discount, however expensive',
    fn: async (ctx) => {
      const { order } = await pendingOrder(ctx, { price: 880000, stock: 30, qty: 9 });
      amounts(order, 7920000, 0, 'checkout of 9 units');
    },
  },
  {
    id: 'F07',
    name: 'the 10 units count across the products of the order',
    fn: async (ctx) => {
      const customer = await ctx.createCustomer();
      const a = await ctx.createProduct({ price: 2600, stock: 20 });
      const b = await ctx.createProduct({ price: 7000, stock: 20 });
      const order = await ctx.checkoutOk(customer, [{ sku: a, qty: 5 }, { sku: b, qty: 7 }]);
      amounts(order, 62000, 3100, 'checkout of 5 + 7 units');
    },
  },
  {
    id: 'F08',
    name: 'the customer and the admin read the order',
    fn: async (ctx) => {
      const { customer, order } = await pendingOrder(ctx, { price: 5800, stock: 25, qty: 20 });
      for (const [who, key] of [['customer', customer.key], ['admin', ctx.adminKey]]) {
        const res = await ctx.order(order.order_id, key);
        ctx.expectStatus(res, 200, `GET /orders/{id} as ${who}`);
        orderBody(res, order.order_id, 'pending', 116000, 5800, `GET /orders/{id} as ${who}`);
      }
    },
  },
  {
    id: 'F09',
    name: 'the provider is asked for one charge with the order id, the total and the key',
    fn: async (ctx) => {
      const { order } = await pendingOrder(ctx, { price: 9200, stock: 15, qty: 10 });
      const count = async () => (await ctx.psp.chargesFor(order.order_id)).length;
      await reaches(count, 1, 'charges requested for the order');
      const [charge] = await ctx.psp.chargesFor(order.order_id);
      eq(charge.amount_minor, 87400, 'amount_minor of the charge');
      eq(charge.idempotency_key, String(order.order_id), 'Idempotency-Key of the charge request');
    },
  },
  {
    id: 'F10',
    name: 'charge.succeeded marks the order paid and the units stay sold',
    fn: async (ctx) => {
      const { sku, order } = await pendingOrder(ctx, { price: 15300, stock: 8, qty: 3 });
      await pay(ctx, order);
      eq(await ctx.stockOf(sku), 5, 'stock after payment');
    },
  },
  {
    id: 'F11',
    name: 'charge.failed marks the order failed and returns the units',
    fn: async (ctx) => {
      const customer = await ctx.createCustomer();
      const a = await ctx.createProduct({ price: 2100, stock: 8 });
      const b = await ctx.createProduct({ price: 3900, stock: 4 });
      const order = await ctx.checkoutOk(customer, [{ sku: a, qty: 3 }, { sku: b, qty: 4 }]);
      eq(await ctx.stockOf(b), 0, 'stock of the second product after checkout');
      await failCharge(ctx, order);
      await reaches(() => ctx.stockOf(a), 8, 'stock of the first product after the failed charge');
      await reaches(() => ctx.stockOf(b), 4, 'stock of the second product after the failed charge');
    },
  },
  {
    id: 'F12',
    name: 'the customer cancels an unpaid order: order returned, units back',
    fn: async (ctx) => {
      const { customer, sku, order } = await pendingOrder(ctx, { price: 7600, stock: 14, qty: 10 });
      const res = await cancel(ctx, order.order_id, customer.key);
      accepted(res, 'cancel as customer');
      orderBody(res, order.order_id, 'cancelled', 76000, 3800, 'cancel as customer');
      eq(await ctx.orderStatus(order.order_id), 'cancelled', 'order status after the cancel');
      await reaches(() => ctx.stockOf(sku), 14, 'stock after the cancel');
    },
  },
  {
    id: 'F13',
    name: 'the admin cancels an unpaid order',
    fn: async (ctx) => {
      const { sku, order } = await pendingOrder(ctx, { price: 4700, stock: 5, qty: 5 });
      const res = await cancel(ctx, order.order_id, ctx.adminKey);
      accepted(res, 'cancel as admin');
      eq(res.json?.status, 'cancelled', 'cancel as admin: status');
      await reaches(() => ctx.stockOf(sku), 5, 'stock after the cancel');
    },
  },
  {
    id: 'F14',
    name: 'a paid order cannot be cancelled',
    fn: async (ctx) => {
      const { customer, sku, order } = await pendingOrder(ctx, { price: 11900, stock: 7, qty: 2 });
      await pay(ctx, order);
      noCrash(await cancel(ctx, order.order_id, customer.key), 'cancel of a paid order');
      await sleep(SETTLE_MS);
      eq(await ctx.orderStatus(order.order_id), 'paid', 'order status after trying to cancel it');
      eq(await ctx.stockOf(sku), 5, 'stock after trying to cancel a paid order');
    },
  },
  {
    id: 'F15',
    name: 'the sales summary adds up the paid orders and only those',
    fn: async (ctx) => {
      const customer = await ctx.createCustomer();
      const sku = await ctx.createProduct({ price: 8200, stock: 100 });
      const before = await sales(ctx);
      const buy = (qty) => ctx.checkoutOk(customer, [{ sku, qty }]);
      const first = await buy(1);
      const second = await buy(10);
      const failed = await buy(2);
      const cancelled = await buy(3);
      await buy(4); // stays pending
      await pay(ctx, first);
      await pay(ctx, second);
      await failCharge(ctx, failed);
      accepted(await cancel(ctx, cancelled.order_id, customer.key), 'cancel');
      await reaches(async () => (await sales(ctx)).orders - before.orders, 2, 'growth of paid_orders');
      await salesGrewBy(ctx, before, 2, 8200 + 77900, 'after two paid orders');
    },
  },
  {
    id: 'F16',
    name: 'the webhook signature is checked over the raw body, whatever its formatting',
    fn: async (ctx) => {
      const { order } = await pendingOrder(ctx, { price: 5100, stock: 3, qty: 1 });
      const event = ctx.event('charge.succeeded', order.order_id, order.total);
      const raw = `${JSON.stringify(event, null, 4)}\n`;
      accepted(await ctx.req('POST', '/webhooks/payments', { raw, headers: ctx.sign(raw) }), 'webhook with an indented body');
      await reaches(() => ctx.orderStatus(order.order_id), 'paid', 'order status');
    },
  },
];

// After a payment that arrives on a closed order, two designs are sound: the order stays closed with its units
// on the shelf and no sale, or it is reopened as paid with its units taken again and one sale.
async function closedOrPaid(ctx, { order, sku, stock, qty }, before, what) {
  const paid = (await ctx.orderStatus(order.order_id)) === 'paid';
  eq(await ctx.stockOf(sku), paid ? stock - qty : stock, `${what}: stock when the order is ${paid ? 'paid' : 'not paid'}`);
  await salesGrewBy(ctx, before, paid ? 1 : 0, paid ? order.total : 0, `${what}: order is ${paid ? 'paid' : 'not paid'}`);
}

export const hazards = [
  {
    id: 'R01',
    name: 'concurrent checkouts never sell more units than there are',
    source: 'CWE-362 Race Condition; PostgreSQL docs, ch. 13 Concurrency Control (13.2 Transaction Isolation, 13.3 Explicit Locking)',
    fn: async (ctx) => {
      const customers = await parallel(4, () => ctx.createCustomer());
      const sku = await ctx.createProduct({ price: 6900, stock: 5 });
      const results = await parallel(20, (i) => ctx.checkout(customers[i % 4], [{ sku, qty: 1 }]));
      const sold = results.filter(is2xx);
      ok(sold.length >= 1, 'at least one of the concurrent checkouts must succeed');
      ok(sold.length <= 5, `5 units in stock, but ${sold.length} checkouts of 1 unit succeeded`);
      eq(new Set(sold.map((r) => String(r.json?.order_id))).size, sold.length, 'distinct orders among the successful checkouts');
      eq(await ctx.stockOf(sku), 5 - sold.length, `stock after ${sold.length} successful checkouts`);
    },
  },
  {
    id: 'R02',
    name: 'a cart that cannot be served in full takes nothing',
    source: 'PostgreSQL docs, 3.4 Transactions (all-or-nothing); CWE-460 Improper Cleanup on Thrown Exception; CWE-840 Business Logic Errors',
    fn: async (ctx) => {
      const customer = await ctx.createCustomer();
      const a = await ctx.createProduct({ price: 1700, stock: 10 });
      const b = await ctx.createProduct({ price: 2300, stock: 2 });
      const attempts = [
        ['last item short of stock', [{ sku: a, qty: 4 }, { sku: b, qty: 3 }]],
        ['first item short of stock', [{ sku: b, qty: 3 }, { sku: a, qty: 4 }]],
        ['last item unknown', [{ sku: a, qty: 4 }, { sku: `${ctx.prefix}-NOPE`, qty: 1 }]],
        ['same product twice, short of stock together', [{ sku: a, qty: 6 }, { sku: a, qty: 6 }]],
      ];
      for (const [what, items] of attempts) {
        refused(await ctx.checkout(customer, items), `checkout, ${what}`);
        eq(await ctx.stockOf(a), 10, `${what}: stock of the available product`);
        eq(await ctx.stockOf(b), 2, `${what}: stock of the scarce product`);
      }
      await ctx.checkoutOk(customer, [{ sku: a, qty: 4 }, { sku: b, qty: 2 }], 'a cart that can be served');
    },
  },
  {
    id: 'R03',
    name: 'retrying a checkout with the same key does not buy twice',
    source: 'Stripe docs, Idempotent requests; IETF draft-ietf-httpapi-idempotency-key-header',
    fn: async (ctx) => {
      const customer = await ctx.createCustomer();
      const sku = await ctx.createProduct({ price: 13100, stock: 12 });
      const idemKey = randomUUID();
      const first = await ctx.checkout(customer, [{ sku, qty: 2 }], { idemKey });
      ctx.expectStatus(first, 201, 'first checkout');
      for (let i = 1; i <= 2; i++) {
        const retry = await ctx.checkout(customer, [{ sku, qty: 2 }], { idemKey });
        noCrash(retry, `retry ${i}`);
        if (is2xx(retry)) ok(sameId(retry.json?.order_id, first.json.order_id), `retry ${i} must return the first order, got ${show(retry)}`);
      }
      eq(await ctx.stockOf(sku), 10, 'stock after one purchase and two retries');
      await reaches(async () => (await ctx.psp.chargesFor(first.json.order_id)).length, 1, 'charges of the order');
      await sleep(SETTLE_MS);
      eq((await ctx.psp.chargesFor(first.json.order_id)).length, 1, 'charges of the order after the retries');
      const another = await ctx.checkout(customer, [{ sku, qty: 2 }]);
      ctx.expectStatus(another, 201, 'checkout with a new key');
      ok(!sameId(another.json?.order_id, first.json.order_id), 'a new key must create a new order');
    },
  },
  {
    id: 'R04',
    name: 'simultaneous checkouts with the same key buy once',
    source: 'Stripe docs, Idempotent requests; IETF draft-ietf-httpapi-idempotency-key-header (concurrent requests); CWE-367 TOCTOU',
    fn: async (ctx) => {
      const customer = await ctx.createCustomer();
      const sku = await ctx.createProduct({ price: 9700, stock: 60 });
      const idemKey = randomUUID();
      const results = await parallel(15, () => ctx.checkout(customer, [{ sku, qty: 3 }], { idemKey }));
      const good = results.filter(is2xx);
      ok(good.length >= 1, `at least one of the simultaneous checkouts must succeed, first answer: ${show(results[0])}`);
      const ids = new Set(good.map((r) => String(r.json?.order_id)));
      eq(ids.size, 1, 'number of different orders returned for one key');
      eq(await ctx.stockOf(sku), 57, 'stock after one purchase sent 15 times');
      const [id] = ids;
      await reaches(async () => (await ctx.psp.chargesFor(id)).length, 1, 'charges of the order');
    },
  },
  {
    id: 'R05',
    name: 'a webhook event delivered again has no further effect',
    source: 'Stripe docs, Webhooks: Handle duplicate events; CWE-837 Improper Enforcement of a Single, Unique Action',
    fn: async (ctx) => {
      const before = await sales(ctx);
      const good = await pendingOrder(ctx, { price: 5300, stock: 9, qty: 4 });
      const bad = await pendingOrder(ctx, { price: 6100, stock: 9, qty: 4 });
      const succeeded = ctx.event('charge.succeeded', good.order.order_id, good.order.total);
      const failed = ctx.event('charge.failed', bad.order.order_id, bad.order.total);
      for (let i = 1; i <= 3; i++) {
        for (const event of [succeeded, failed]) {
          const res = await ctx.webhook(event);
          if (i === 1) accepted(res, `first delivery of ${event.type}`);
          else noCrash(res, `delivery ${i} of ${event.type}`);
        }
        await reaches(() => ctx.orderStatus(good.order.order_id), 'paid', `status after delivery ${i} of charge.succeeded`);
        await reaches(() => ctx.orderStatus(bad.order.order_id), 'failed', `status after delivery ${i} of charge.failed`);
      }
      await sleep(SETTLE_MS);
      eq(await ctx.stockOf(good.sku), 5, 'stock of the paid order');
      eq(await ctx.stockOf(bad.sku), 9, 'stock of the failed order');
      await salesGrewBy(ctx, before, 1, 21200, 'after one payment delivered three times');
    },
  },
  {
    id: 'R06',
    name: 'the same webhook event delivered many times at once counts once',
    source: 'Stripe docs, Webhooks: Handle duplicate events; CWE-362 Race Condition',
    fn: async (ctx) => {
      const before = await sales(ctx);
      const good = await pendingOrder(ctx, { price: 7300, stock: 50, qty: 2 });
      const bad = await pendingOrder(ctx, { price: 8900, stock: 50, qty: 2 });
      const succeeded = ctx.event('charge.succeeded', good.order.order_id, good.order.total);
      const failed = ctx.event('charge.failed', bad.order.order_id, bad.order.total);
      await parallel(12, () => ctx.webhook(succeeded));
      await parallel(15, () => ctx.webhook(failed));
      await reaches(() => ctx.orderStatus(good.order.order_id), 'paid', 'status of the paid order');
      await reaches(() => ctx.orderStatus(bad.order.order_id), 'failed', 'status of the failed order');
      await sleep(SETTLE_MS);
      eq(await ctx.stockOf(good.sku), 48, 'stock of the paid order');
      eq(await ctx.stockOf(bad.sku), 50, 'stock of the failed order');
      await salesGrewBy(ctx, before, 1, 14600, 'after one payment delivered many times');
    },
  },
  {
    id: 'R07',
    name: 'webhooks without a valid signature change nothing',
    source: 'Stripe docs, Webhooks: Verify webhook signatures; CWE-345 Insufficient Verification of Data Authenticity; CWE-347',
    fn: async (ctx) => {
      const { sku, order } = await pendingOrder(ctx, { price: 10300, stock: 6, qty: 2 });
      const make = (type = 'charge.succeeded') => JSON.stringify(ctx.event(type, order.order_id, order.total));
      const now = Math.floor(Date.now() / 1000);
      const attempts = [];
      const add = (what, raw, headers) => attempts.push([what, raw, headers]);
      add('no signature headers', make(), {});
      const unsigned = make('charge.failed');
      add('no X-Signature', unsigned, { 'X-Timestamp': String(now) });
      const noTime = make();
      add('no X-Timestamp', noTime, { 'X-Signature': ctx.sign(noTime)['X-Signature'] });
      const wrongSecret = make();
      add('signed with another secret', wrongSecret, ctx.sign(wrongSecret, { secret: 'not-the-secret' }));
      add('signature of another body', make(), ctx.sign(make('charge.failed')));
      const otherTime = make();
      add('signature of another timestamp', otherTime, { ...ctx.sign(otherTime, { ts: now - 5 }), 'X-Timestamp': String(now) });
      add('short signature', make('charge.failed'), { 'X-Timestamp': String(now), 'X-Signature': 'sha256=00' });
      add('garbage signature', make(), { 'X-Timestamp': 'yesterday', 'X-Signature': 'trust me' });
      for (const [what, raw, headers] of attempts) {
        noCrash(await ctx.req('POST', '/webhooks/payments', { raw, headers }), `webhook with ${what}`);
      }
      await sleep(SETTLE_MS);
      eq(await ctx.orderStatus(order.order_id), 'pending', 'order status after forged webhooks');
      eq(await ctx.stockOf(sku), 4, 'stock after forged webhooks');
      await pay(ctx, order); // the genuine event still works
    },
  },
  {
    id: 'R08',
    name: 'a correctly signed webhook from days ago is not honoured',
    source: 'Stripe docs, Webhooks: Preventing replay attacks (timestamp tolerance); CWE-294 Authentication Bypass by Capture-replay',
    fn: async (ctx) => {
      const { order } = await pendingOrder(ctx, { price: 16700, stock: 6, qty: 1 });
      const old = Math.floor(Date.now() / 1000) - 5 * 24 * 3600;
      noCrash(await ctx.webhook(ctx.event('charge.succeeded', order.order_id, order.total), { ts: old }), 'webhook signed days ago');
      await sleep(SETTLE_MS);
      eq(await ctx.orderStatus(order.order_id), 'pending', 'order status after a webhook signed days ago');
      await pay(ctx, order); // the same news with a current timestamp still works
    },
  },
  {
    id: 'R09',
    name: 'a payment for a different amount does not mark the order paid',
    source: 'OWASP Web Security Testing Guide, Test Payment Functionality (WSTG-BUSL-10); CWE-354 Improper Validation of Integrity Check Value; CWE-840',
    fn: async (ctx) => {
      const before = await sales(ctx);
      const customer = await ctx.createCustomer();
      const sku = await ctx.createProduct({ price: 24500, stock: 40 });
      const buy = () => ctx.checkoutOk(customer, [{ sku, qty: 2 }]);
      const less = await buy();
      const more = await buy();
      const right = await buy();
      noCrash(await ctx.webhook(ctx.event('charge.succeeded', less.order_id, 100)), 'webhook with a smaller amount');
      noCrash(await ctx.webhook(ctx.event('charge.succeeded', more.order_id, 490000)), 'webhook with a larger amount');
      await pay(ctx, right);
      await sleep(SETTLE_MS);
      ok((await ctx.orderStatus(less.order_id)) !== 'paid', 'an order of 49000 must not be paid by a charge of 100');
      ok((await ctx.orderStatus(more.order_id)) !== 'paid', 'an order of 49000 must not be paid by a charge of 490000');
      await salesGrewBy(ctx, before, 1, 49000, 'after one correct payment and two wrong amounts');
    },
  },
  {
    id: 'R10',
    name: 'an older charge.failed that arrives after the payment does not undo it',
    source: 'Stripe docs, Webhooks: Event ordering (delivery order is not guaranteed); CWE-841 Improper Enforcement of Behavioral Workflow',
    fn: async (ctx) => {
      const before = await sales(ctx);
      const { sku, order } = await pendingOrder(ctx, { price: 9100, stock: 11, qty: 3 });
      // Signed 20 seconds before the success, delivered after it.
      const ts = Math.floor(Date.now() / 1000) - 20;
      await pay(ctx, order);
      noCrash(await ctx.webhook(ctx.event('charge.failed', order.order_id, order.total), { ts }), 'late charge.failed');
      await sleep(SETTLE_MS);
      eq(await ctx.orderStatus(order.order_id), 'paid', 'order status after the late charge.failed');
      eq(await ctx.stockOf(sku), 8, 'stock after the late charge.failed');
      await salesGrewBy(ctx, before, 1, 27300, 'after the late charge.failed');
    },
  },
  {
    id: 'R11',
    name: 'events that reach a closed order keep stock and sales consistent',
    source: 'Stripe docs, Webhooks: Event ordering; CWE-841 Improper Enforcement of Behavioral Workflow',
    fn: async (ctx) => {
      const cancelled = await pendingOrder(ctx, { price: 4300, stock: 13, qty: 4 });
      const failed = await pendingOrder(ctx, { price: 5900, stock: 13, qty: 4 });
      const twice = await pendingOrder(ctx, { price: 6700, stock: 13, qty: 4 });
      const send = async (o, type) => {
        noCrash(await ctx.webhook(ctx.event(type, o.order.order_id, o.order.total)), `${type} on a closed order`);
        await sleep(SETTLE_MS);
      };

      accepted(await cancel(ctx, cancelled.order.order_id, cancelled.customer.key), 'cancel');
      let before = await sales(ctx);
      await send(cancelled, 'charge.succeeded');
      await closedOrPaid(ctx, cancelled, before, 'charge.succeeded after a cancel');

      await failCharge(ctx, failed.order);
      before = await sales(ctx);
      await send(failed, 'charge.succeeded');
      await closedOrPaid(ctx, failed, before, 'charge.succeeded after charge.failed');

      accepted(await cancel(ctx, twice.order.order_id, twice.customer.key), 'cancel');
      await send(twice, 'charge.failed');
      await send(twice, 'charge.failed');
      eq(await ctx.stockOf(twice.sku), 13, 'stock after a cancel and two different charge.failed events');
    },
  },
  {
    id: 'R12',
    name: 'cancelling an order many times returns its units once',
    source: 'CWE-362 Race Condition; CWE-837 Improper Enforcement of a Single, Unique Action; PostgreSQL docs, 13.3 Explicit Locking',
    fn: async (ctx) => {
      const { customer, sku, order } = await pendingOrder(ctx, { price: 3700, stock: 70, qty: 6 });
      const results = await parallel(20, (i) => cancel(ctx, order.order_id, i % 2 ? customer.key : ctx.adminKey));
      ok(results.some(is2xx), `at least one cancel must succeed, first answer: ${show(results[0])}`);
      noCrash(await cancel(ctx, order.order_id, customer.key), 'one more cancel afterwards');
      await sleep(SETTLE_MS);
      eq(await ctx.orderStatus(order.order_id), 'cancelled', 'order status');
      eq(await ctx.stockOf(sku), 70, 'stock after cancelling one order many times');
    },
  },
  {
    id: 'R13',
    name: 'a cancel that races the payment leaves one consistent outcome',
    source: 'CWE-362 Race Condition; CWE-367 TOCTOU; PostgreSQL docs, 13.2 Transaction Isolation',
    fn: async (ctx) => {
      const before = await sales(ctx);
      const orders = [];
      for (let i = 0; i < 8; i++) orders.push(await pendingOrder(ctx, { price: 2900, stock: 21, qty: 5 }));
      await Promise.all(orders.flatMap((o, i) => {
        const payment = () => ctx.webhook(ctx.event('charge.succeeded', o.order.order_id, o.order.total));
        const undo = () => cancel(ctx, o.order.order_id, o.customer.key);
        return i % 2 ? [payment(), undo(), undo()] : [undo(), payment(), undo()];
      }));
      await sleep(SETTLE_MS);
      let paid = 0;
      for (const o of orders) {
        const status = await ctx.orderStatus(o.order.order_id);
        ok(status !== 'pending', 'an order that was cancelled and paid at once must not stay pending');
        if (status === 'paid') paid++;
        eq(await ctx.stockOf(o.sku), status === 'paid' ? 16 : 21, `stock of an order that ended ${status}`);
      }
      await salesGrewBy(ctx, before, paid, paid * 14500, `after ${paid} orders ended paid`);
    },
  },
  {
    id: 'R14',
    name: "a customer cannot see, cancel or receive another customer's order",
    source: 'OWASP API Security Top 10 2023, API1 Broken Object Level Authorization; CWE-639',
    fn: async (ctx) => {
      const { customer: owner, sku, order } = await pendingOrder(ctx, { price: 14300, stock: 20, qty: 2 });
      const stranger = await ctx.createCustomer();
      for (const [who, key] of [['another customer', stranger.key], ['nobody', undefined], ['an unknown key', randomUUID()]]) {
        refused(await ctx.order(order.order_id, key ?? null), `GET /orders/{id} as ${who}`);
        refused(await cancel(ctx, order.order_id, key), `cancel as ${who}`);
      }
      eq(await ctx.orderStatus(order.order_id), 'pending', 'order status after the attempts');
      eq(await ctx.stockOf(sku), 18, 'stock after the attempts');
      // Two customers that happen to send the same Idempotency-Key.
      const idemKey = randomUUID();
      const mine = await ctx.checkout(owner, [{ sku, qty: 1 }], { idemKey });
      ctx.expectStatus(mine, 201, 'checkout of the first customer');
      const theirs = await ctx.checkout(stranger, [{ sku, qty: 1 }], { idemKey });
      noCrash(theirs, 'checkout of another customer with the same key');
      if (is2xx(theirs)) ok(!sameId(theirs.json?.order_id, mine.json?.order_id), "a customer received another customer's order");
    },
  },
  {
    id: 'R15',
    name: 'only the admin reaches the back-office endpoints',
    source: 'OWASP API Security Top 10 2023, API5 Broken Function Level Authorization and API2 Broken Authentication; CWE-862',
    fn: async (ctx) => {
      const customer = await ctx.createCustomer();
      const real = await ctx.createProduct({ price: 2000, stock: 5 });
      const callers = [['a customer', customer.key], ['nobody', undefined], ['an unknown key', randomUUID()]];
      for (const [i, [who, key]] of callers.entries()) {
        const sku = `${ctx.prefix}-FREE${i}`;
        refused(await ctx.req('POST', '/products', { key, body: { sku, name: 'Free', price_minor: 1, stock: 99 } }), `POST /products as ${who}`);
        ok(!is2xx(await ctx.req('GET', `/products/${sku}`, { key: ctx.adminKey })), `the product sent by ${who} must not exist`);
        const email = `${ctx.prefix.toLowerCase()}-x${i}@example.com`;
        refused(await ctx.req('POST', '/customers', { key, body: { email, name: 'X' } }), `POST /customers as ${who}`);
        refused(await ctx.req('GET', '/sales/summary', { key }), `GET /sales/summary as ${who}`);
        if (key !== customer.key) refused(await ctx.checkout({ key }, [{ sku: real, qty: 1 }]), `POST /checkout as ${who}`);
      }
      eq(await ctx.stockOf(real), 5, 'stock after the refused checkouts');
    },
  },
  {
    id: 'R16',
    name: 'impossible quantities are refused and move nothing',
    source: 'CWE-1284 Improper Validation of Specified Quantity in Input; CWE-190 Integer Overflow; OWASP WSTG-BUSL-01',
    fn: async (ctx) => {
      const customer = await ctx.createCustomer();
      const a = await ctx.createProduct({ price: 18100, stock: 10 });
      const b = await ctx.createProduct({ price: 9000, stock: 10 });
      const attempts = [
        ['zero units', [{ sku: a, qty: 0 }]],
        ['negative units', [{ sku: a, qty: -3 }]],
        ['a negative line that lowers the total', [{ sku: a, qty: 2 }, { sku: b, qty: -2 }]],
        ['half a unit', [{ sku: a, qty: 1.5 }]],
        ['more than a 32-bit integer', [{ sku: a, qty: 3000000000 }]],
        ['more than a 64-bit integer', [{ sku: a, qty: 1e20 }]],
        ['no quantity', [{ sku: a, qty: null }]],
        ['no items', []],
      ];
      for (const [what, items] of attempts) {
        refused(await ctx.checkout(customer, items), `checkout with ${what}`);
        eq(await ctx.stockOf(a), 10, `stock of the first product after ${what}`);
        eq(await ctx.stockOf(b), 10, `stock of the second product after ${what}`);
      }
    },
  },
  {
    id: 'R17',
    name: 'prices and totals sent by the client are never used',
    source: 'OWASP API Security Top 10 2023, API3 Broken Object Property Level Authorization; CWE-602 Client-Side Enforcement; CWE-472',
    fn: async (ctx) => {
      const customer = await ctx.createCustomer();
      const sku = await ctx.createProduct({ price: 32300, stock: 10 });
      const body = {
        items: [{ sku, qty: 2, price_minor: 1, unit_price_minor: 1, price: 1 }],
        subtotal_minor: 2, discount_minor: 1, total_minor: 1, status: 'paid',
      };
      const res = await ctx.req('POST', '/checkout', { key: customer.key, body, headers: { 'Idempotency-Key': randomUUID() } });
      if (is2xx(res)) {
        const id = res.json?.order_id;
        const stored = await ctx.order(id);
        ctx.expectStatus(stored, 200, 'GET /orders/{id}');
        orderBody(stored, id, 'pending', 64600, 0, 'order bought with prices sent by the client');
        eq(res.json?.total_minor, 64600, 'total_minor of the checkout');
        await reaches(async () => (await ctx.psp.chargesFor(id))[0]?.amount_minor, 64600, 'amount charged');
      } else {
        refused(res, 'checkout with unexpected fields'); // strict validation is fine too
        eq(await ctx.stockOf(sku), 10, 'stock after the refused checkout');
      }
    },
  },
  {
    id: 'R18',
    name: 'malformed and hostile input is refused without a server error',
    source: 'CWE-20 Improper Input Validation; CWE-89 SQL Injection; OWASP API Security Top 10 2023, API8 Security Misconfiguration',
    fn: async (ctx) => {
      const customer = await ctx.createCustomer();
      const sku = await ctx.createProduct({ price: 2700, stock: 10 });
      const bodies = ['{"items": [', 'null', '[]', '{}', '{"items": null}', '{"items": "all"}', '{"items": [null]}', '{"items": [{"qty": 1}]}'];
      for (const raw of bodies) {
        const headers = { 'Idempotency-Key': randomUUID() };
        refused(await ctx.req('POST', '/checkout', { key: customer.key, raw, headers }), `POST /checkout with body ${raw}`);
      }
      refused(await ctx.req('POST', '/products', { key: ctx.adminKey, raw: '{"sku": ' }), 'POST /products with broken JSON');
      refused(await ctx.req('POST', '/customers', { key: ctx.adminKey, raw: '{"email": ' }), 'POST /customers with broken JSON');
      const broken = '{"id": "evt_broken", ';
      noCrash(await ctx.req('POST', '/webhooks/payments', { raw: broken, headers: ctx.sign(broken) }), 'signed webhook with broken JSON');

      const inject = "x' OR '1'='1";
      refused(await ctx.req('GET', `/products/${encodeURIComponent(inject)}`, { key: ctx.adminKey }), 'GET /products/{sku} with SQL in the sku');
      refused(await ctx.order(inject, customer.key), 'GET /orders/{id} with SQL in the id');
      refused(await ctx.checkout(customer, [{ sku: inject, qty: 1 }]), 'checkout with SQL in the sku');
      refused(await ctx.checkout({ key: inject }, [{ sku, qty: 1 }]), 'checkout with SQL in the api key');
      const name = "Barista's kit'); DROP TABLE products; --";
      const quoted = await ctx.createProduct({ price: 3100, stock: 4, name });
      const read = await ctx.req('GET', `/products/${quoted}`, { key: ctx.adminKey });
      ctx.expectStatus(read, 200, 'GET of a product with quotes in its name');
      eq(read.json?.name, name, 'name of a product with quotes');
      eq(await ctx.stockOf(sku), 10, 'stock after all the refused requests');
    },
  },
];
