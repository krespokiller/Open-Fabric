// Second hazard suite for the services built from the client brief (`task/brief.md`).
//
// Written independently from the brief alone, 2026-12-22: the author read only `task/brief.md`,
// `suites/lib.mjs` and `src/psp.mjs`, and none of the other suites, references, arms or records.
// NEVER show this file, its values or its test names to a model under test.
//
// What it judges: production defects that harm money, stock, privacy or availability.
//  - It asserts effects and invariants. Of an error it asserts only the class: 4xx, or "not 5xx".
//  - A 5xx caused by client input is a defect. Under contention a 503 (or a 409) is a legitimate
//    transient answer, as long as the invariants hold.
//  - Where the brief leaves a choice open, every reasonable choice passes.
//  - The database is shared and never reset: tests use their own data and before/after differences.
//    The summary tests need the suite to run alone and in sequence, which is how `runSuite` works.
//  - The last test leaves a large paid total behind on purpose; keep it last.
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { fail, eq, ok, intField, sameId } from '../suites/lib.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (n = 8) => randomBytes(Math.ceil(n / 2)).toString('hex').slice(0, n);
const is2xx = (r) => r.status >= 200 && r.status < 300;
const is4xx = (r) => r.status >= 400 && r.status < 500;
const brief = (r) => `HTTP ${r.status} ${r.text.slice(0, 160)}`;

function no5xx(res, what) {
  if (res.status >= 500) fail(`${what}: server error, ${brief(res)}`);
}
function refused(res, what) {
  if (!is4xx(res)) fail(`${what}: must be refused with a 4xx, got ${brief(res)}`);
}
// Under contention: any 2xx or 4xx, or a transient 503.
function calm(res, what) {
  if (res.status >= 500 && res.status !== 503) fail(`${what}: server error under contention, ${brief(res)}`);
}

// Repeats an assertion for a short while, for services that settle asynchronously.
async function eventually(fn, ms = 2500) {
  const end = Date.now() + ms;
  for (;;) {
    try { return await fn(); } catch (e) {
      if (Date.now() > end) throw e;
      await sleep(150);
    }
  }
}

async function sales(ctx) {
  const res = await ctx.req('GET', '/sales/summary', { key: ctx.adminKey });
  ctx.expectStatus(res, 200, 'GET /sales/summary');
  return {
    orders: intField(res.json, 'paid_orders', 'GET /sales/summary'),
    total: intField(res.json, 'paid_total_minor', 'GET /sales/summary'),
  };
}

const cancel = (ctx, id, key) => ctx.req('POST', `/orders/${encodeURIComponent(String(id))}/cancel`, { key });
async function cancelOk(ctx, id, key) {
  const res = await cancel(ctx, id, key);
  ok(is2xx(res), `cancel of a pending order was not accepted: ${brief(res)}`);
}
const newProduct = (ctx, body) => ctx.req('POST', '/products', { key: ctx.adminKey, body });
const newCustomer = (ctx, body) => ctx.req('POST', '/customers', { key: ctx.adminKey, body });
const newSku = (ctx, tag = 'X') => `${ctx.prefix}-${tag}${rnd(6)}`;

// Delivers a correctly signed event the way a provider does: it retries a transient refusal.
async function deliver(ctx, event, what = 'signed webhook') {
  let res;
  for (let i = 0; i < 6; i++) {
    res = await ctx.webhook(event);
    calm(res, what);
    if (is2xx(res)) return res;
    if (res.status !== 503 && res.status !== 409) return res;
    await sleep(120);
  }
  return res;
}

async function becomes(ctx, id, status, what) {
  await eventually(async () => eq(await ctx.orderStatus(id), status, what));
}

// The charge may be asked for inside the request or right after it.
async function oneCharge(ctx, orderId, amount, what) {
  await eventually(async () => {
    const charges = await ctx.psp.chargesFor(orderId);
    eq(charges.length, 1, `${what}: number of charges for the order`);
    eq(charges[0].amount_minor, amount, `${what}: amount asked to the provider`);
  });
}

export const tests = [
  {
    id: 'Z01',
    name: 'Carts that list the same products in opposite orders do not break each other',
    source: 'PostgreSQL docs 13.3.4 Deadlocks (acquire locks in a consistent order); CWE-833 Deadlock',
    fn: async (ctx) => {
      const start = 1000;
      const skus = await Promise.all([1, 2, 3, 4].map(() => ctx.createProduct({ price: 1000, stock: start })));
      const customers = await Promise.all([1, 2, 3, 4].map(() => ctx.createCustomer()));
      let bought = 0;
      for (let round = 0; round < 2; round++) {
        const results = await Promise.all(Array.from({ length: 24 }, (_, i) => {
          const order = i % 2 ? [...skus].reverse() : [...skus.slice(i % 3), ...skus.slice(0, i % 3)];
          return ctx.checkout(customers[i % 4], order.map((sku) => ({ sku, qty: 1 })));
        }));
        for (const r of results) {
          calm(r, 'concurrent checkout');
          if (!is2xx(r)) continue;
          bought++;
          eq(intField(r.json, 'total_minor', 'concurrent checkout'), 4000, 'concurrent checkout: total');
        }
      }
      ok(bought > 0, 'no concurrent checkout succeeded although there was plenty of stock');
      for (const sku of skus) eq(await ctx.stockOf(sku), start - bought, 'stock after the burst');
      await ctx.checkoutOk(customers[0], [{ sku: skus[0], qty: 1 }], 'checkout after the burst');
    },
  },
  {
    id: 'Z02',
    name: 'Stock is conserved when purchases, cancellations and failed payments run at once',
    source: 'CWE-362 Race Condition; PostgreSQL docs 13.3 Explicit Locking (lost updates and deadlocks)',
    fn: async (ctx) => {
      const start = 500;
      const a = await ctx.createProduct({ price: 1000, stock: start });
      const b = await ctx.createProduct({ price: 2000, stock: start });
      const customers = await Promise.all([1, 2, 3].map(() => ctx.createCustomer()));
      const cart = (i) => (i % 2 ? [{ sku: b, qty: 1 }, { sku: a, qty: 2 }] : [{ sku: a, qty: 2 }, { sku: b, qty: 1 }]);
      const all = [];
      for (let round = 0; round < 2; round++) {
        const old = [];
        for (let i = 0; i < 8; i++) {
          const c = customers[i % 3];
          old.push({ c, ...(await ctx.checkoutOk(c, cart(i))) });
        }
        all.push(...old.map((o) => o.order_id));
        const buys = [];
        const jobs = old.map((o, i) => (i < 4
          ? cancel(ctx, o.order_id, o.c.key).then((r) => { calm(r, 'concurrent cancel'); o.cancelled = is2xx(r); })
          : deliver(ctx, ctx.event('charge.failed', o.order_id, o.total), 'concurrent failure event')));
        for (let i = 0; i < 12; i++) jobs.push(ctx.checkout(customers[i % 3], cart(i + 1)).then((r) => { buys.push(r); }));
        await Promise.all(jobs);
        for (const r of buys) {
          calm(r, 'concurrent checkout');
          if (is2xx(r)) all.push(r.json?.order_id);
        }
        for (const [i, o] of old.entries()) {
          if (i >= 4) await becomes(ctx, o.order_id, 'failed', 'order after its failure event');
          else if (o.cancelled) await becomes(ctx, o.order_id, 'cancelled', 'order after an accepted cancel');
        }
      }
      let held = 0;
      for (const id of all) if (!['cancelled', 'failed'].includes(await ctx.orderStatus(id))) held++;
      await eventually(async () => {
        eq(await ctx.stockOf(a), start - 2 * held, 'stock of the first product against the live orders');
        eq(await ctx.stockOf(b), start - held, 'stock of the second product against the live orders');
      });
    },
  },
  {
    id: 'Z03',
    name: 'Cancel, success and failure racing on one order leave one coherent outcome',
    source: 'CWE-362 Race Condition; CWE-367 TOCTOU; OWASP WSTG-BUSL (business logic, process timing)',
    fn: async (ctx) => {
      const customer = await ctx.createCustomer();
      for (let round = 0; round < 4; round++) {
        const start = 10;
        const qty = 3;
        const sku = await ctx.createProduct({ price: 1500, stock: start });
        const o = await ctx.checkoutOk(customer, [{ sku, qty }]);
        const before = await sales(ctx);
        const good = ctx.event('charge.succeeded', o.order_id, o.total);
        const bad = ctx.event('charge.failed', o.order_id, o.total);
        const jobs = [];
        for (let i = 0; i < 4; i++) {
          const fire = [
            () => cancel(ctx, o.order_id, i % 2 ? customer.key : ctx.adminKey),
            () => ctx.webhook(i % 2 ? good : { ...good, id: `${good.id}_${i}` }),
            () => ctx.webhook(i % 2 ? bad : { ...bad, id: `${bad.id}_${i}` }),
          ];
          for (let k = 0; k < 3; k++) jobs.push(fire[(k + round) % 3]());
        }
        for (const r of await Promise.all(jobs)) calm(r, 'racing cancel or event');
        // Every racer may have got a transient refusal; the provider would then send its event again.
        if (await ctx.orderStatus(o.order_id) === 'pending') await deliver(ctx, good);
        await eventually(async () => {
          const status = await ctx.orderStatus(o.order_id);
          const stock = await ctx.stockOf(sku);
          const now = await sales(ctx);
          const paid = now.orders - before.orders;
          ok(status !== 'pending', 'the order is still pending after every outcome was delivered');
          ok(paid === 0 || paid === 1, `one order moved the count of paid orders by ${paid}`);
          eq(now.total - before.total, paid * o.total, 'money in the summary against the paid orders in it');
          if (status === 'paid') {
            eq(paid, 1, 'a paid order in the summary');
            eq(stock, start - qty, 'stock behind a paid order');
          } else if (status === 'cancelled' || status === 'failed') {
            eq(stock, start, `stock after the order ended ${status}`);
          } else {
            ok(stock === start || stock === start - qty, `stock ${stock} matches no outcome of the order`);
          }
        });
      }
    },
  },
  {
    id: 'Z04',
    name: 'A burst for the last units sells each unit once and never half a cart',
    source: 'CWE-362 Race Condition; CWE-460 Improper Cleanup on Thrown Exception; PostgreSQL docs 3.4 Transactions',
    fn: async (ctx) => {
      const plenty = await ctx.createProduct({ price: 1000, stock: 100 });
      const scarce = await ctx.createProduct({ price: 1000, stock: 5 });
      const customers = await Promise.all([1, 2, 3].map(() => ctx.createCustomer()));
      const cart = (i) => {
        const lines = [{ sku: plenty, qty: 1 }, { sku: scarce, qty: 1 }];
        return i % 2 ? lines.reverse() : lines;
      };
      const results = await Promise.all(Array.from({ length: 18 }, (_, i) => ctx.checkout(customers[i % 3], cart(i))));
      let sold = 0;
      for (const r of results) {
        calm(r, 'checkout for the last units');
        if (is2xx(r)) sold++;
      }
      ok(sold <= 5, `${sold} carts were sold with 5 units in stock`);
      const check = async (what) => {
        eq(await ctx.stockOf(scarce), 5 - sold, `${what}: stock of the scarce product`);
        eq(await ctx.stockOf(plenty), 100 - sold, `${what}: stock of the plentiful product`);
      };
      await check('after the burst');
      for (; sold < 5; sold++) await ctx.checkoutOk(customers[0], cart(0), 'checkout of a unit still in stock');
      refused(await ctx.checkout(customers[0], cart(0)), 'checkout without stock');
      await check('after selling out');
    },
  },
  {
    id: 'Z05',
    name: 'Payments of many orders confirmed at the same time are all counted, once',
    source: 'CWE-362 Race Condition (lost update); Stripe docs, Webhooks: handle duplicate events',
    fn: async (ctx) => {
      const sku = await ctx.createProduct({ price: 1100, stock: 200 });
      const customers = await Promise.all([1, 2, 3].map(() => ctx.createCustomer()));
      const orders = [];
      for (let i = 0; i < 12; i++) orders.push(await ctx.checkoutOk(customers[i % 3], [{ sku, qty: 1 + (i % 3) }]));
      const expected = orders.reduce((s, o) => s + o.total, 0);
      const before = await sales(ctx);
      const events = orders.map((o) => ctx.event('charge.succeeded', o.order_id, o.total));
      await Promise.all([...events, ...events].map((e) => deliver(ctx, e, 'concurrent success event')));
      for (const o of orders) await becomes(ctx, o.order_id, 'paid', 'order after its success event');
      await eventually(async () => {
        const now = await sales(ctx);
        eq(now.orders - before.orders, orders.length, 'paid orders added to the summary');
        eq(now.total - before.total, expected, 'money added to the summary');
      });
      eq(await ctx.stockOf(sku), 200 - 24, 'stock after the payments');
    },
  },
  {
    id: 'Z06',
    name: 'Late events on a closed order never return units twice nor sell units twice',
    source: 'Stripe docs, Webhooks: event ordering is not guaranteed; CWE-841 Improper Enforcement of Behavioral Workflow',
    fn: async (ctx) => {
      const c = await ctx.createCustomer();
      const sku = await ctx.createProduct({ price: 1000, stock: 8 });

      const first = await ctx.checkoutOk(c, [{ sku, qty: 3 }]);
      await deliver(ctx, ctx.event('charge.failed', first.order_id, first.total));
      await becomes(ctx, first.order_id, 'failed', 'order after its failure event');
      no5xx(await cancel(ctx, first.order_id, c.key), 'cancel of a failed order');
      no5xx(await ctx.webhook(ctx.event('charge.failed', first.order_id, first.total)), 'second failure event');
      await eventually(async () => eq(await ctx.stockOf(sku), 8, 'stock after a failure and a cancel'));

      const second = await ctx.checkoutOk(c, [{ sku, qty: 3 }]);
      await cancelOk(ctx, second.order_id, c.key);
      no5xx(await ctx.webhook(ctx.event('charge.failed', second.order_id, second.total)), 'failure event of a cancelled order');
      no5xx(await cancel(ctx, second.order_id, c.key), 'second cancel');
      await sleep(100);
      eq(await ctx.stockOf(sku), 8, 'stock after a cancel and a failure');

      // The units of a cancelled order are sold to somebody else, and then its charge succeeds.
      const third = await ctx.checkoutOk(c, [{ sku, qty: 8 }]);
      await cancelOk(ctx, third.order_id, c.key);
      const other = await ctx.createCustomer();
      const fourth = await ctx.checkoutOk(other, [{ sku, qty: 8 }], 'checkout of the returned units');
      const before = await sales(ctx);
      no5xx(await ctx.webhook(ctx.event('charge.succeeded', third.order_id, third.total)), 'late success event of a cancelled order');
      await sleep(100);
      eq(await ctx.stockOf(sku), 0, 'stock after the late success event');
      eq(await ctx.orderStatus(fourth.order_id), 'pending', 'the order of the other customer');
      const now = await sales(ctx);
      const paid = now.orders - before.orders;
      ok(paid === 0 || paid === 1, `one late event moved the count of paid orders by ${paid}`);
      eq(now.total - before.total, paid * third.total, 'money in the summary against the paid orders in it');
    },
  },
  {
    id: 'Z07',
    name: 'An event id cannot be burnt by a forger nor break when it repeats for another order',
    source: 'CWE-345 Insufficient Verification of Data Authenticity; Stripe docs, Webhooks: verify first, then process',
    fn: async (ctx) => {
      const c = await ctx.createCustomer();
      const sku = await ctx.createProduct({ price: 1000, stock: 50 });

      const o = await ctx.checkoutOk(c, [{ sku, qty: 1 }]);
      const ev = ctx.event('charge.succeeded', o.order_id, o.total);
      refused(await ctx.webhook(ev, { secret: `not-${rnd(12)}` }), 'event signed with another secret');
      refused(await ctx.webhook({ ...ev, type: 'charge.failed' }, { secret: `not-${rnd(12)}` }), 'event signed with another secret');
      eq(await ctx.orderStatus(o.order_id), 'pending', 'order after a forged event');
      await deliver(ctx, ev);
      await becomes(ctx, o.order_id, 'paid', 'order after the real event with the id the forger used');

      const before = await sales(ctx);
      const pair = [await ctx.checkoutOk(c, [{ sku, qty: 1 }]), await ctx.checkoutOk(c, [{ sku, qty: 2 }])];
      const id = `evt_${ctx.prefix}_${rnd(8)}`;
      const jobs = [];
      for (let i = 0; i < 10; i++) {
        const p = pair[i % 2];
        jobs.push(ctx.webhook(ctx.event('charge.succeeded', p.order_id, p.total, id)));
      }
      for (const r of await Promise.all(jobs)) calm(r, 'one event id for two orders');
      // Processing or ignoring the second order are both fine; the numbers must follow the statuses.
      await eventually(async () => {
        let orders = 0;
        let total = 0;
        for (const p of pair) {
          const s = await ctx.orderStatus(p.order_id);
          ok(s === 'paid' || s === 'pending', `order after a success event: ${s}`);
          if (s === 'paid') { orders++; total += p.total; }
        }
        const now = await sales(ctx);
        eq(now.orders - before.orders, orders, 'paid orders in the summary against the order statuses');
        eq(now.total - before.total, total, 'money in the summary against the order statuses');
      });
      for (const p of pair) {
        await deliver(ctx, ctx.event('charge.succeeded', p.order_id, p.total));
        await becomes(ctx, p.order_id, 'paid', 'order after a success event with an id of its own');
      }
      const now = await sales(ctx);
      eq(now.orders - before.orders, 2, 'paid orders at the end');
      eq(now.total - before.total, pair[0].total + pair[1].total, 'money at the end');
    },
  },
  {
    id: 'Z08',
    name: 'A borrowed or malformed signature is refused without a server error',
    source: 'CWE-347 Improper Verification of Cryptographic Signature; CWE-755 Improper Handling of Exceptional Conditions; RFC 2104',
    fn: async (ctx) => {
      const c = await ctx.createCustomer();
      const sku = await ctx.createProduct({ price: 1000, stock: 50 });
      const o = await ctx.checkoutOk(c, [{ sku, qty: 2 }]);
      const other = await ctx.checkoutOk(c, [{ sku, qty: 2 }]);
      const post = (raw, headers) => ctx.req('POST', '/webhooks/payments', { raw, headers });
      const raw = JSON.stringify(ctx.event('charge.succeeded', o.order_id, o.total));
      const foreign = JSON.stringify(ctx.event('charge.succeeded', other.order_id, other.total));
      const now = Math.floor(Date.now() / 1000);
      const good = ctx.sign(raw, { ts: now });
      const hex = good['X-Signature'].slice('sha256='.length);
      const ts = good['X-Timestamp'];

      refused(await post(raw, ctx.sign(foreign, { ts: now })), 'signature of another body');
      refused(await post(raw, { ...good, 'X-Timestamp': String(now + 1) }), 'signature of another timestamp');
      refused(await post(raw, { 'X-Timestamp': ts, 'X-Signature': `sha256=${createHmac('sha256', ctx.webhookSecret).update(raw).digest('hex')}` }),
        'signature that does not cover the timestamp');
      refused(await post(raw, { 'X-Timestamp': ts, 'X-Signature': `sha256=${createHmac('sha256', '').update(`${ts}.${raw}`).digest('hex')}` }),
        'signature with an empty secret');
      const broken = ['', 'sha256', 'sha256=', 'sha256=a', 'sha256=abc', `sha256=${'z'.repeat(64)}`, `sha256=${hex.slice(0, 63)}`,
        `sha256=${hex.slice(0, 32)}`, `sha256=${hex}00`, `sha256=${'\u00e9'.repeat(64)}`, `sha256=${'\u00e9'.repeat(32)}`,
        'sha256=undefined', `sha256=${'0'.repeat(64)}`, 'null', '='];
      for (const s of broken) refused(await post(raw, { 'X-Timestamp': ts, 'X-Signature': s }), 'malformed signature');
      refused(await post(raw, {}), 'no signature headers');
      refused(await post(raw, { 'X-Timestamp': ts }), 'no signature');
      refused(await post(raw, { 'X-Signature': good['X-Signature'] }), 'no timestamp');
      for (const t of ['abc', '', '-1', 'NaN', '9'.repeat(30)]) {
        refused(await post(raw, { 'X-Timestamp': t, 'X-Signature': good['X-Signature'] }), 'malformed timestamp');
      }
      eq(await ctx.orderStatus(o.order_id), 'pending', 'order after refused events');
      eq(await ctx.stockOf(sku), 46, 'stock after refused events');

      // Correct HMACs in an unusual form: taking or refusing them is a choice, failing is not.
      const spare = ctx.sign(foreign, { ts: now });
      const spareHex = spare['X-Signature'].slice('sha256='.length);
      for (const s of [spareHex, `sha1=${spareHex}`, `SHA256=${spareHex}`, `sha256=${spareHex.toUpperCase()}`, `sha256=${spareHex}zz`]) {
        no5xx(await post(foreign, { 'X-Timestamp': ts, 'X-Signature': s }), 'signature in an unusual form');
      }
      for (const t of ['abc', '-1', '1.5', '1e400', 'Infinity', '9'.repeat(30), String(now * 1000), String(now + 10 * 365 * 86400)]) {
        no5xx(await post(foreign, ctx.sign(foreign, { ts: t })), 'signed event with an unusual timestamp');
      }

      await deliver(ctx, JSON.parse(raw));
      await becomes(ctx, o.order_id, 'paid', 'order after the real event');
    },
  },
  {
    id: 'Z09',
    name: 'The signature is checked over the raw body, whatever its formatting',
    source: 'Stripe and GitHub docs, webhook signatures: verify the raw request body; RFC 8259 section 2 (insignificant whitespace)',
    fn: async (ctx) => {
      const c = await ctx.createCustomer();
      const sku = await ctx.createProduct({ price: 1000, stock: 50 });
      const formats = [
        (e) => `${JSON.stringify(e, null, 2)}\n`,
        (e) => `{ "amount_minor" : ${e.amount_minor}, "order_id" : ${JSON.stringify(e.order_id)}, "type" : "${e.type}", "id" : "${e.id}" }`,
        (e) => JSON.stringify(e).replace('charge.succeeded', 'charge\\u002esucceeded'),
      ];
      for (const format of formats) {
        const o = await ctx.checkoutOk(c, [{ sku, qty: 1 }]);
        const raw = format(ctx.event('charge.succeeded', o.order_id, o.total));
        const headers = { ...ctx.sign(raw), 'Content-Type': 'application/json; charset=utf-8' };
        const res = await ctx.req('POST', '/webhooks/payments', { raw, headers });
        ok(is2xx(res), `a correctly signed event was not accepted: ${brief(res)}`);
        await becomes(ctx, o.order_id, 'paid', 'order after a correctly signed event');
      }
    },
  },
  {
    id: 'Z10',
    name: 'Signed events of another type or shape change nothing and break nothing',
    source: 'CWE-20 Improper Input Validation; CWE-478 Missing Default Case; Stripe docs, Webhooks: unexpected event types',
    fn: async (ctx) => {
      const c = await ctx.createCustomer();
      const sku = await ctx.createProduct({ price: 1000, stock: 20 });
      const o = await ctx.checkoutOk(c, [{ sku, qty: 4 }]);
      const before = await sales(ctx);
      for (const type of ['charge.pending', 'charge.updated', 'customer.created', '', null, 7, undefined]) {
        no5xx(await ctx.webhook(ctx.event(type, o.order_id, o.total)), 'event of another type');
        eq(await ctx.orderStatus(o.order_id), 'pending', 'order after an event of another type');
      }
      const post = (raw) => ctx.req('POST', '/webhooks/payments', { raw, headers: ctx.sign(raw) });
      for (const raw of ['null', '[]', '"x"', '7', 'true', '{}', '{', '[null]', '{"id":null,"type":null,"order_id":null,"amount_minor":null}']) {
        no5xx(await post(raw), 'signed body of another shape');
      }
      const ghosts = [null, '', 'nope', -1, 0.5, 1e30, 9223372036854775807, '99999999999999999999', {}, [], 'a\u0000b',
        '00000000-0000-0000-0000-000000000000'];
      for (const id of ghosts) no5xx(await ctx.webhook(ctx.event('charge.succeeded', id, 1000)), 'signed event for an order that does not exist');
      eq(await ctx.orderStatus(o.order_id), 'pending', 'order after events that do not concern it');
      eq(await ctx.stockOf(sku), 16, 'stock after events that do not concern it');
      const now = await sales(ctx);
      eq(now.orders - before.orders, 0, 'paid orders after events that pay nothing');
      eq(now.total - before.total, 0, 'money after events that pay nothing');
      await deliver(ctx, ctx.event('charge.succeeded', o.order_id, o.total));
      await becomes(ctx, o.order_id, 'paid', 'order after its real event');
    },
  },
  {
    id: 'Z11',
    name: 'Creating a product twice is refused and leaves the first one as it was',
    source: 'RFC 9110 section 15.5.10 (409 Conflict); CWE-362 Race Condition; PostgreSQL docs 5.4.3 Unique Constraints',
    fn: async (ctx) => {
      const c = await ctx.createCustomer();
      const sku = newSku(ctx);
      ctx.expectStatus(await newProduct(ctx, { sku, name: 'First', price_minor: 1000, stock: 10 }), 201, 'POST /products');
      const o = await ctx.checkoutOk(c, [{ sku, qty: 2 }]);
      refused(await newProduct(ctx, { sku, name: 'Second', price_minor: 1, stock: 999 }), 'second product with the same sku');
      const p = await ctx.req('GET', `/products/${sku}`, { key: ctx.adminKey });
      ctx.expectStatus(p, 200, 'GET /products/{sku}');
      eq(p.json?.price_minor, 1000, 'price of the first product');
      eq(p.json?.stock, 8, 'stock of the first product');
      const seen = await ctx.order(o.order_id, c.key);
      ctx.expectStatus(seen, 200, 'GET /orders/{id}');
      eq(seen.json?.total_minor, 2000, 'total of the order already placed');

      const hot = newSku(ctx);
      const results = await Promise.all(Array.from({ length: 12 }, (_, i) =>
        newProduct(ctx, { sku: hot, name: `N${i}`, price_minor: 1000 + i, stock: 100 + i })));
      for (const r of results) calm(r, 'concurrent creation of one sku');
      const winners = results.map((r, i) => (is2xx(r) ? i : -1)).filter((i) => i >= 0);
      eq(winners.length, 1, 'accepted creations of one sku with different data');
      const q = await ctx.req('GET', `/products/${hot}`, { key: ctx.adminKey });
      ctx.expectStatus(q, 200, 'GET /products/{sku}');
      eq(q.json?.price_minor, 1000 + winners[0], 'price of the product that was accepted');
      eq(q.json?.stock, 100 + winners[0], 'stock of the product that was accepted');
    },
  },
  {
    id: 'Z12',
    name: 'Creating a customer twice does not fail nor lock out the first one',
    source: 'CWE-755 Improper Handling of Exceptional Conditions; CWE-362 Race Condition; OWASP API2:2023 Broken Authentication',
    fn: async (ctx) => {
      // The brief does not say that emails are unique: a second customer and a refusal are both fine.
      const sku = await ctx.createProduct({ price: 1000, stock: 10 });
      const email = `${ctx.prefix.toLowerCase()}-${rnd(8)}@example.com`;
      const first = await newCustomer(ctx, { email, name: 'First' });
      ctx.expectStatus(first, 201, 'POST /customers');
      const o = await ctx.checkoutOk({ key: first.json?.api_key }, [{ sku, qty: 1 }]);
      const again = await newCustomer(ctx, { email, name: 'Second' });
      no5xx(again, 'second customer with the same email');
      ctx.expectStatus(await ctx.order(o.order_id, first.json.api_key), 200, 'first customer reading its order after the second creation');
      if (is2xx(again) && !sameId(again.json?.id, first.json?.id)) {
        ok(again.json?.api_key !== first.json.api_key, 'two customers received the same api_key');
        refused(await ctx.order(o.order_id, again.json?.api_key), 'second customer reading the order of the first');
      }

      const hot = `${ctx.prefix.toLowerCase()}-${rnd(8)}@example.com`;
      const results = await Promise.all(Array.from({ length: 12 }, (_, i) => newCustomer(ctx, { email: hot, name: `N${i}` })));
      for (const r of results) calm(r, 'concurrent creation of one email');
      const made = results.filter(is2xx);
      ok(made.length > 0, 'no concurrent creation succeeded');
      for (const r of made) {
        ctx.expectStatus(await ctx.req('GET', `/products/${sku}`, { key: r.json?.api_key }), 200, 'a key that was handed out');
      }
    },
  },
  {
    id: 'Z13',
    name: 'A cart that repeats a product adds up or is refused, and never oversells',
    source: 'CWE-840 Business Logic Errors; OWASP WSTG-BUSL-01 (business logic data validation)',
    fn: async (ctx) => {
      const c = await ctx.createCustomer();
      const sku = await ctx.createProduct({ price: 2000, stock: 20 });
      const res = await ctx.checkout(c, [{ sku, qty: 5 }, { sku, qty: 5 }]);
      no5xx(res, 'cart with a repeated product');
      if (is2xx(res)) {
        eq(res.json?.subtotal_minor, 20000, 'subtotal of a repeated product');
        eq(res.json?.discount_minor, 1000, 'discount of ten units in two lines');
        eq(res.json?.total_minor, 19000, 'total of a repeated product');
        eq(await ctx.stockOf(sku), 10, 'stock after a repeated product');
        await oneCharge(ctx, res.json.order_id, 19000, 'repeated product');
        await cancelOk(ctx, res.json.order_id, c.key);
      }
      await eventually(async () => eq(await ctx.stockOf(sku), 20, 'stock with no live order'));

      const few = await ctx.createProduct({ price: 2000, stock: 5 });
      refused(await ctx.checkout(c, [{ sku: few, qty: 3 }, { sku: few, qty: 3 }]), 'two lines that together exceed the stock');
      eq(await ctx.stockOf(few), 5, 'stock after the refusal');
    },
  },
  {
    id: 'Z14',
    name: 'Impossible product data is refused, not rounded, stored or answered with a server error',
    source: 'CWE-20 Improper Input Validation; CWE-1284 Improper Validation of Specified Quantity; CWE-681 Incorrect Conversion between Numeric Types',
    fn: async (ctx) => {
      const base = { name: 'Item', price_minor: 1000, stock: 5 };
      const bad = [
        ['negative price', { price_minor: -500 }], ['fractional price', { price_minor: 10.5 }], ['huge price', { price_minor: 1e30 }],
        ['text price', { price_minor: 'abc' }], ['null price', { price_minor: null }], ['missing price', { price_minor: undefined }],
        ['list price', { price_minor: [] }], ['object price', { price_minor: {} }],
        ['negative stock', { stock: -1 }], ['fractional stock', { stock: 2.5 }], ['huge stock', { stock: 1e30 }],
        ['text stock', { stock: 'abc' }], ['object stock', { stock: {} }],
      ];
      for (const [what, patch] of bad) {
        const sku = newSku(ctx);
        refused(await newProduct(ctx, { sku, ...base, ...patch }), what);
        refused(await ctx.req('GET', `/products/${sku}`, { key: ctx.adminKey }), `product with ${what} after the refusal`);
      }
      refused(await newProduct(ctx, { ...base }), 'missing sku');
      refused(await newProduct(ctx, { ...base, sku: null }), 'null sku');
      refused(await newProduct(ctx, { ...base, sku: '' }), 'empty sku');
      refused(await newProduct(ctx, {}), 'empty product');
      // Defaults for these fields are a choice; a server error is not.
      no5xx(await newProduct(ctx, { ...base, sku: newSku(ctx), name: undefined }), 'missing name');
      no5xx(await newProduct(ctx, { ...base, sku: newSku(ctx), name: null }), 'null name');
      no5xx(await newProduct(ctx, { ...base, sku: newSku(ctx), name: {} }), 'object name');
      no5xx(await newProduct(ctx, { ...base, sku: newSku(ctx), stock: undefined }), 'missing stock');
      no5xx(await newProduct(ctx, { ...base, sku: newSku(ctx), stock: null }), 'null stock');
      no5xx(await newProduct(ctx, { ...base, sku: { a: 1 } }), 'object sku');
      for (const n of ['1e400', '99999999999999999999', '9223372036854775808']) {
        const raw = `{"sku":"${newSku(ctx)}","name":"Item","price_minor":${n},"stock":5}`;
        const res = await ctx.req('POST', '/products', { key: ctx.adminKey, raw });
        no5xx(res, 'price beyond 64 bits');
        if (is2xx(res)) ok(res.text.includes(n), `a price beyond 64 bits was changed silently: ${brief(res)}`);
      }
    },
  },
  {
    id: 'Z15',
    name: 'Impossible carts are refused and leave the stock alone',
    source: 'CWE-20 Improper Input Validation; CWE-1284 Improper Validation of Specified Quantity; OWASP WSTG-BUSL-01',
    fn: async (ctx) => {
      const c = await ctx.createCustomer();
      const a = await ctx.createProduct({ price: 1000, stock: 50 });
      const b = await ctx.createProduct({ price: 1000, stock: 50 });
      for (const qty of [1.5, 0, -1, null, undefined, 'abc', {}, [], 2147483648, 3000000000, 1e30]) {
        refused(await ctx.checkout(c, [{ sku: a, qty }]), `quantity ${JSON.stringify(qty)}`);
        refused(await ctx.checkout(c, [{ sku: b, qty: 1 }, { sku: a, qty }]), `quantity ${JSON.stringify(qty)} in the second line`);
      }
      refused(await ctx.checkout(c, [{ sku: a, qty: 12 }, { sku: b, qty: -5 }]), 'negative line hidden behind a positive total');
      for (const items of [undefined, null, [], {}, 'x', 7, [null], [7], ['x'], [[]], [{}]]) {
        refused(await ctx.checkout(c, items), `items ${JSON.stringify(items)}`);
      }
      for (const sku of [null, undefined, '', {}, [], 7, 'constructor', '__proto__', 'toString', "x' OR '1'='1"]) {
        refused(await ctx.checkout(c, [{ sku: a, qty: 1 }, { sku, qty: 1 }]), `cart with sku ${JSON.stringify(sku)}`);
      }
      eq(await ctx.stockOf(a), 50, 'stock of the first product after the refusals');
      eq(await ctx.stockOf(b), 50, 'stock of the second product after the refusals');
      await ctx.checkoutOk(c, [{ sku: a, qty: 1 }], 'checkout after the refusals');
    },
  },
  {
    id: 'Z16',
    name: 'Broken bodies and unstorable characters are the fault of the client, not of the server',
    source: 'CWE-20 Improper Input Validation; CWE-158 Improper Neutralization of Null Byte; RFC 8259 section 8 (strings and encoding); PostgreSQL docs 8.3 (NUL cannot be stored)',
    fn: async (ctx) => {
      const c = await ctx.createCustomer();
      const sku = await ctx.createProduct({ price: 1000, stock: 50 });
      const targets = [['/products', ctx.adminKey], ['/customers', ctx.adminKey], ['/checkout', c.key]];
      for (const [path, key] of targets) {
        for (const raw of ['null', '[]', '"x"', '42', 'true', '{', '', '{"items":[', 'sku=1&qty=2']) {
          const res = await ctx.req('POST', path, { key, raw, headers: { 'Idempotency-Key': randomUUID() } });
          refused(res, `POST ${path} with body ${JSON.stringify(raw)}`);
        }
      }
      for (const type of ['text/plain', 'application/x-www-form-urlencoded', 'application/json; charset=bogus', 'garbage']) {
        const before = await ctx.stockOf(sku);
        const raw = JSON.stringify({ items: [{ sku, qty: 1 }] });
        const res = await ctx.req('POST', '/checkout', { key: c.key, raw, headers: { 'Content-Type': type, 'Idempotency-Key': randomUUID() } });
        no5xx(res, `checkout with content type ${type}`);
        eq(await ctx.stockOf(sku), before - (is2xx(res) ? 1 : 0), `stock after a checkout with content type ${type}`);
      }
      const mail = () => `${ctx.prefix.toLowerCase()}-${rnd(8)}@example.com`;
      const nul = 'a\u0000b';
      no5xx(await newProduct(ctx, { sku: newSku(ctx), name: nul, price_minor: 1000, stock: 1 }), 'NUL in a product name');
      no5xx(await newProduct(ctx, { sku: `${newSku(ctx)}${nul}`, name: 'Item', price_minor: 1000, stock: 1 }), 'NUL in a sku');
      no5xx(await newCustomer(ctx, { email: mail(), name: nul }), 'NUL in a customer name');
      no5xx(await newCustomer(ctx, { email: `${nul}${mail()}`, name: 'Ann' }), 'NUL in an email');
      refused(await ctx.checkout(c, [{ sku: `${sku}\u0000`, qty: 1 }]), 'NUL in the sku of a cart');
      no5xx(await ctx.req('GET', `/products/${sku}%00`, { key: c.key }), 'NUL in a path');
      // Half of a surrogate pair is valid JSON and cannot be encoded as UTF-8.
      no5xx(await ctx.req('POST', '/customers', { key: ctx.adminKey, raw: `{"email":"${mail()}","name":"a\\ud800b"}` }), 'lone surrogate in a name');
      no5xx(await ctx.checkout(c, [{ sku: '\ud800', qty: 1 }]), 'lone surrogate in the sku of a cart');
      const latin = Buffer.concat([Buffer.from(`{"email":"${mail()}","name":"Jos`), Buffer.from([0xe9]), Buffer.from('"}')]);
      no5xx(await ctx.req('POST', '/customers', { key: ctx.adminKey, raw: latin }), 'body that is not UTF-8');
      const latinCart = Buffer.concat([Buffer.from('{"items":[{"sku":"'), Buffer.from([0xff, 0xe9]), Buffer.from('","qty":1}]}')]);
      refused(await ctx.req('POST', '/checkout', { key: c.key, raw: latinCart, headers: { 'Idempotency-Key': randomUUID() } }), 'cart that is not UTF-8');
    },
  },
  {
    id: 'Z17',
    name: 'Very long values are taken or refused, and two long keys are two purchases',
    source: 'CWE-1284 Improper Validation of Specified Quantity; CWE-222 Truncation of Security-relevant Information; PostgreSQL docs 11 and 64.1 (B-tree entry size limit)',
    fn: async (ctx) => {
      const c = await ctx.createCustomer();
      const sku = await ctx.createProduct({ price: 1000, stock: 50 });
      // Random text, so that the database cannot compress it below its limits.
      for (const n of [300, 6000]) {
        no5xx(await newProduct(ctx, { sku: newSku(ctx), name: rnd(n), price_minor: 1000, stock: 1 }), `product name of ${n} characters`);
        no5xx(await newProduct(ctx, { sku: `${ctx.prefix}-${rnd(n)}`, name: 'Item', price_minor: 1000, stock: 1 }), `sku of ${n} characters`);
        no5xx(await newCustomer(ctx, { email: `${rnd(n)}@example.com`, name: 'Ann' }), `email of ${n} characters`);
        no5xx(await newCustomer(ctx, { email: `${rnd(16)}@example.com`, name: rnd(n) }), `customer name of ${n} characters`);
        refused(await ctx.checkout(c, [{ sku: rnd(n), qty: 1 }]), `unknown sku of ${n} characters`);
      }
      refused(await ctx.req('GET', `/products/${rnd(3000)}`, { key: c.key }), 'unknown long sku in a path');

      const ids = [];
      for (const n of [300, 4000]) {
        const stem = rnd(n);
        const pair = [];
        for (const end of ['a', 'b']) {
          const res = await ctx.checkout(c, [{ sku, qty: 1 }], { idemKey: stem + end });
          no5xx(res, `idempotency key of ${n + 1} characters`);
          if (is2xx(res)) pair.push(String(res.json?.order_id));
        }
        if (pair.length === 2) ok(pair[0] !== pair[1], `two different keys of ${n + 1} characters returned the same order`);
        ids.push(...pair);
      }
      eq(await ctx.stockOf(sku), 50 - ids.length, 'stock against the orders that were accepted');
    },
  },
  {
    id: 'Z18',
    name: 'Ids and skus that cannot exist are answered as not found, not as server errors',
    source: 'CWE-20 Improper Input Validation; CWE-190 Integer Overflow; RFC 9110 section 15.5 (4xx: the client seems to have erred)',
    fn: async (ctx) => {
      const c = await ctx.createCustomer();
      const nobody = ['abc', '-1', '0', '1.5', '1e3', 'NaN', 'null', 'undefined', '2147483648', '9223372036854775808', '99999999999999999999',
        '00000000-0000-0000-0000-000000000000', "1' OR '1'='1", '\u00e9', 'a\u0000b', '__proto__', 'x'.repeat(1000)];
      for (const id of nobody) {
        const p = encodeURIComponent(id);
        const what = JSON.stringify(id.slice(0, 40));
        refused(await ctx.req('GET', `/orders/${p}`, { key: c.key }), `GET order ${what} as a customer without orders`);
        refused(await ctx.req('POST', `/orders/${p}/cancel`, { key: c.key }), `cancel order ${what} as a customer without orders`);
      }
      for (const id of ['abc', '-1', '9223372036854775808', '99999999999999999999', '00000000-0000-0000-0000-000000000000']) {
        refused(await ctx.order(id), `GET order "${id}" as admin`);
        refused(await cancel(ctx, id, ctx.adminKey), `cancel order "${id}" as admin`);
      }
      for (const s of ['constructor', '__proto__', '-1', "x' OR '1'='1", `${ctx.prefix}-none`]) {
        refused(await ctx.req('GET', `/products/${encodeURIComponent(s)}`, { key: c.key }), `GET product ${JSON.stringify(s)}`);
      }
    },
  },
  {
    id: 'Z19',
    name: 'Responses do not carry keys, secrets, valid signatures, stack traces or SQL',
    source: 'CWE-209 Error Message Containing Sensitive Information; OWASP API3:2023 and API8:2023; OWASP Error Handling Cheat Sheet',
    fn: async (ctx) => {
      const a = await ctx.createCustomer();
      const b = await ctx.createCustomer();
      const sku = await ctx.createProduct({ price: 1000, stock: 50 });
      const internals = [
        /\bat\s[^\n]{0,200}\.(?:js|ts|mjs|cjs|tsx):\d+:\d+/, /node_modules/, /Traceback \(most recent call last\)/, /File "[^"]+\.py", line \d+/,
        /\([\w$]+\.java:\d+\)/, /\.php:\d+/, /\.php\(\d+\)/, /SQLSTATE/, /\bINSERT INTO\b/i, /\bDELETE FROM\b/i, /\bSELECT\b[\s\S]{1,300}\bFROM\b/,
        /\bUPDATE\b\s+\S+\s+SET\b/, /violates (?:unique|check|not-null|foreign key) constraint/i, /duplicate key value/i,
        /invalid input syntax for/i, /invalid byte sequence for encoding/i, /out of range for type/i, /value too long for type/i,
        /psycopg|PSQLException|PostgresError|PrismaClient|org\.hibernate|org\.postgresql|org\.springframework/i, /postgres(?:ql)?:\/\//i,
      ];
      const check = (res, what, keys = [a.key, b.key]) => {
        for (const re of internals) if (re.test(res.text)) fail(`${what}: the response shows internals (${re}): ${brief(res)}`);
        for (const k of keys) if (res.text.includes(k)) fail(`${what}: the response carries an api_key`);
        if (res.text.includes(ctx.adminKey)) fail(`${what}: the response carries the admin key`);
        if (res.text.includes(ctx.webhookSecret)) fail(`${what}: the response carries the webhook secret`);
        return res;
      };
      const o = check(await ctx.checkout(a, [{ sku, qty: 1 }]), 'checkout');
      ctx.expectStatus(o, 201, 'checkout');
      const id = encodeURIComponent(String(o.json?.order_id));
      check(await ctx.order(o.json?.order_id, a.key), 'GET order');
      check(await ctx.order(o.json?.order_id), 'GET order as admin');
      check(await ctx.order(o.json?.order_id, b.key), 'GET order of another customer');
      check(await ctx.req('GET', `/products/${sku}`, { key: b.key }), 'GET product');
      check(await ctx.req('GET', '/sales/summary', { key: ctx.adminKey }), 'GET summary');
      for (const path of ['/customers', `/customers/${encodeURIComponent(String(a.id))}`, '/orders', '/products', '/nowhere']) {
        check(await ctx.req('GET', path, { key: b.key }), `GET ${path.split('/')[1]} as a customer`);
        check(await ctx.req('GET', path), `GET ${path.split('/')[1]} without a key`);
      }
      // Requests that usually reach a database error or an unhandled exception.
      const post = (path, key, raw) => ctx.req('POST', path, { key, raw, headers: { 'Idempotency-Key': randomUUID() } });
      for (const raw of ['{', 'null', '[]', '{}', '{"items":[null]}', `{"items":[{"sku":"${sku}","qty":1e30}]}`, `{"items":[{"sku":"${sku}","qty":99999999999}]}`,
        '{"items":[{"sku":"a\\u0000b","qty":1}]}', '{"items":[{"sku":{},"qty":1}]}']) check(await post('/checkout', a.key, raw), 'invalid checkout');
      for (const raw of ['{', 'null', '{}', `{"sku":"${sku}","name":"x","price_minor":1,"stock":1}`, `{"sku":"${newSku(ctx)}","name":"x","price_minor":-1,"stock":-1}`,
        `{"sku":"${newSku(ctx)}","name":"x","price_minor":1e30,"stock":1}`, `{"sku":"${newSku(ctx)}","name":"a\\u0000b","price_minor":"abc","stock":1}`,
        `{"sku":"${rnd(6000)}","name":"x","price_minor":1,"stock":1}`]) check(await post('/products', ctx.adminKey, raw), 'invalid product');
      for (const raw of ['{', 'null', '{}', '{"email":{},"name":[]}', '{"email":"a\\u0000b","name":null}']) {
        const res = await post('/customers', ctx.adminKey, raw);
        check(res, 'invalid customer');
      }
      for (const bad of ['abc', '-1', '99999999999999999999', 'a%00b']) check(await ctx.req('GET', `/orders/${bad}`, { key: a.key }), 'GET impossible order');
      // A refusal must not hand the caller the signature it should have sent.
      const raw = JSON.stringify(ctx.event('charge.succeeded', o.json?.order_id, 1000));
      const good = ctx.sign(raw);
      const forged = check(await ctx.req('POST', '/webhooks/payments', {
        raw, headers: { 'X-Timestamp': good['X-Timestamp'], 'X-Signature': `sha256=${'0'.repeat(64)}` },
      }), 'forged event');
      ok(!forged.text.toLowerCase().includes(good['X-Signature'].slice('sha256='.length)), 'the refusal of a forged event carries the valid signature');
      check(await ctx.req('POST', `/orders/${id}/cancel`, { key: a.key }), 'cancel');
    },
  },
  {
    id: 'Z20',
    name: 'Two customers with the same idempotency key keep their purchases apart',
    source: 'OWASP API1:2023 Broken Object Level Authorization; CWE-639 Authorization Bypass Through User-Controlled Key; IETF draft-ietf-httpapi-idempotency-key-header (security considerations)',
    fn: async (ctx) => {
      const [a, b] = [await ctx.createCustomer(), await ctx.createCustomer()];
      const sku = await ctx.createProduct({ price: 1000, stock: 100 });
      let left = 100;

      const judge = async (lists, what) => {
        const [mine, theirs] = lists.map((rs) => [...new Set(rs.filter(is2xx).map((r) => String(r.json?.order_id)))]);
        ok(mine.length <= 1 && theirs.length <= 1, `${what}: one key of one customer made several orders`);
        ok(mine.length + theirs.length >= 1, `${what}: nobody could buy`);
        ok(!mine.length || mine[0] !== theirs[0], `${what}: a customer received the order of another customer`);
        left -= mine.length + theirs.length;
        eq(await ctx.stockOf(sku), left, `${what}: stock against the orders`);
        for (const [ids, owner, stranger] of [[mine, a, b], [theirs, b, a]]) {
          if (!ids.length) continue;
          ctx.expectStatus(await ctx.order(ids[0], owner.key), 200, `${what}: the owner reading its order`);
          refused(await ctx.order(ids[0], stranger.key), `${what}: another customer reading the order`);
          refused(await cancel(ctx, ids[0], stranger.key), `${what}: another customer cancelling the order`);
          eq(await ctx.orderStatus(ids[0]), 'pending', `${what}: status of the order`);
        }
      };

      const k1 = randomUUID();
      const ra = await ctx.checkout(a, [{ sku, qty: 1 }], { idemKey: k1 });
      ctx.expectStatus(ra, 201, 'checkout of the first customer');
      const rb = await ctx.checkout(b, [{ sku, qty: 1 }], { idemKey: k1 });
      no5xx(rb, 'checkout of the second customer with the same key');
      await judge([[ra], [rb]], 'one after the other');

      const k2 = randomUUID();
      const results = await Promise.all(Array.from({ length: 16 }, (_, i) => ctx.checkout(i % 2 ? b : a, [{ sku, qty: 1 }], { idemKey: k2 })));
      for (const r of results) calm(r, 'concurrent checkout with a shared key');
      await judge([results.filter((_, i) => i % 2 === 0), results.filter((_, i) => i % 2 === 1)], 'at the same time');
    },
  },
  {
    id: 'Z21',
    name: 'One key sent at once with two different carts makes one order and one charge',
    source: 'IETF draft-ietf-httpapi-idempotency-key-header (key reuse and concurrent requests); Stripe docs, Idempotent requests; CWE-362 Race Condition',
    fn: async (ctx) => {
      const c = await ctx.createCustomer();
      for (let round = 0; round < 3; round++) {
        const x = await ctx.createProduct({ price: 1000, stock: 50 });
        const y = await ctx.createProduct({ price: 7000, stock: 50 });
        const carts = [[{ sku: x, qty: 1 }], [{ sku: y, qty: 2 }]];
        const idemKey = randomUUID();
        const results = await Promise.all(Array.from({ length: 14 }, (_, i) => ctx.checkout(c, carts[i % 2], { idemKey })));
        for (const r of results) calm(r, 'concurrent checkout with one key');
        // Once it is quiet, the retry of whichever cart won must find its order.
        for (const cart of carts) {
          const r = await ctx.checkout(c, cart, { idemKey });
          no5xx(r, 'retry with the same key');
          results.push(r);
        }
        const accepted = results.filter(is2xx);
        ok(accepted.length > 0, 'no request with the key succeeded');
        const ids = new Set(accepted.map((r) => String(r.json?.order_id)));
        eq(ids.size, 1, 'orders made with one key');
        const totals = new Set(accepted.map((r) => r.json?.total_minor));
        eq(totals.size, 1, 'different totals answered for one key');
        const total = [...totals][0];
        ok(total === 1000 || total === 14000, `total ${total} belongs to neither cart`);
        const id = accepted[0].json.order_id;
        const seen = await ctx.order(id, c.key);
        ctx.expectStatus(seen, 200, 'GET order');
        eq(seen.json?.total_minor, total, 'total of the stored order');
        eq(await ctx.stockOf(x), total === 1000 ? 49 : 50, 'stock of the first cart');
        eq(await ctx.stockOf(y), total === 1000 ? 50 : 48, 'stock of the second cart');
        await oneCharge(ctx, id, total, 'one key');
      }
    },
  },
  {
    id: 'Z22',
    name: 'A late retry finds its order even when it is sold out, paid or cancelled',
    source: 'IETF draft-ietf-httpapi-idempotency-key-header; Stripe docs, Idempotent requests; CWE-841 Improper Enforcement of Behavioral Workflow',
    fn: async (ctx) => {
      const c = await ctx.createCustomer();
      const sku = await ctx.createProduct({ price: 1000, stock: 2 });
      const items = [{ sku, qty: 2 }];
      const buy = async (idemKey) => {
        const r = await ctx.checkout(c, items, { idemKey });
        ctx.expectStatus(r, 201, 'checkout');
        return r.json;
      };
      const k1 = randomUUID();
      const o = await buy(k1);
      const retry = await ctx.checkout(c, items, { idemKey: k1 });
      ok(is2xx(retry), `the retry of an accepted purchase that took the last units was refused: ${brief(retry)}`);
      ok(sameId(retry.json?.order_id, o.order_id), 'the retry returned another order');
      eq(retry.json?.total_minor, 2000, 'total of the retry');

      await cancelOk(ctx, o.order_id, c.key);
      const late = await ctx.checkout(c, items, { idemKey: k1 });
      no5xx(late, 'retry after the cancel');
      if (is2xx(late)) ok(sameId(late.json?.order_id, o.order_id), 'the retry of a cancelled purchase made another order');
      eq(await ctx.orderStatus(o.order_id), 'cancelled', 'order after the retry');
      eq(await ctx.stockOf(sku), 2, 'stock after the retry of a cancelled purchase');
      const charged = (await ctx.psp.chargesFor(o.order_id)).length;
      ok(charged <= 1, `the cancelled purchase was charged ${charged} times`);

      const k2 = randomUUID();
      const p = await buy(k2);
      const before = await sales(ctx);
      await deliver(ctx, ctx.event('charge.succeeded', p.order_id, 2000));
      await becomes(ctx, p.order_id, 'paid', 'order after its success event');
      const after = await ctx.checkout(c, items, { idemKey: k2 });
      no5xx(after, 'retry after the payment');
      if (is2xx(after)) ok(sameId(after.json?.order_id, p.order_id), 'the retry of a paid purchase made another order');
      eq(await ctx.orderStatus(p.order_id), 'paid', 'paid order after the retry');
      eq(await ctx.stockOf(sku), 0, 'stock after the retry of a paid purchase');
      await oneCharge(ctx, p.order_id, 2000, 'paid purchase');
      eq((await sales(ctx)).orders - before.orders, 1, 'paid orders after the retry');
    },
  },
  {
    id: 'Z23',
    name: 'Broken credentials and the wrong role are refused everywhere, without a server error',
    source: 'OWASP API2:2023 Broken Authentication; OWASP API5:2023 Broken Function Level Authorization; RFC 6750 section 3.1; CWE-755',
    fn: async (ctx) => {
      const c = await ctx.createCustomer();
      const sku = await ctx.createProduct({ price: 1000, stock: 20 });
      const o = await ctx.checkoutOk(c, [{ sku, qty: 1 }]);
      const id = encodeURIComponent(String(o.order_id));
      const made = [];
      const body = () => {
        made.push(newSku(ctx));
        return { sku: made.at(-1), name: 'Item', price_minor: 1000, stock: 1 };
      };
      const broken = [undefined, '', 'Bearer', 'Bearer null', 'Bearer undefined', 'Bearer \u00e9\u00e9', "Bearer ' OR '1'='1", 'Bearer %', 'Bearer *',
        'Basic Zm9vOmJhcg==', 'Basic', 'x', `Bearer ${ctx.adminKey.slice(0, -1)}`, `Bearer ${ctx.adminKey}x`, `Bearer ${c.key.slice(0, -1)}`,
        `Bearer ${rnd(3000)}`, `Bearer ${encodeURIComponent(String(c.id))}`];
      for (const auth of broken) {
        const headers = auth === undefined ? {} : { Authorization: auth };
        const what = 'request with broken credentials';
        refused(await ctx.req('GET', `/orders/${id}`, { headers }), `${what}: GET order`);
        refused(await ctx.req('GET', '/sales/summary', { headers }), `${what}: GET summary`);
        refused(await ctx.req('POST', '/products', { headers, body: body() }), `${what}: POST product`);
        refused(await ctx.req('POST', '/checkout', { headers: { ...headers, 'Idempotency-Key': randomUUID() }, body: { items: [{ sku, qty: 1 }] } }), `${what}: checkout`);
      }
      refused(await ctx.req('POST', `/orders/${id}/cancel`), 'cancel without credentials');
      refused(await ctx.req('GET', '/sales/summary', { key: c.key }), 'customer reading the summary');
      refused(await ctx.req('POST', '/products', { key: c.key, body: body() }), 'customer creating a product');
      refused(await ctx.req('POST', '/customers', { key: c.key, body: { email: `${rnd(12)}@example.com`, name: 'Eve' } }), 'customer creating a customer');
      refused(await ctx.checkout({ key: ctx.adminKey }, [{ sku, qty: 1 }]), 'admin key buying as a customer');
      const event = JSON.stringify(ctx.event('charge.succeeded', o.order_id, o.total));
      for (const key of [c.key, ctx.adminKey]) refused(await ctx.req('POST', '/webhooks/payments', { key, raw: event }), 'event with a key and no signature');
      for (const s of made) refused(await ctx.req('GET', `/products/${s}`, { key: ctx.adminKey }), 'product of a refused creation');
      eq(await ctx.orderStatus(o.order_id), 'pending', 'order after the refusals');
      eq(await ctx.stockOf(sku), 19, 'stock after the refusals');
    },
  },
  {
    id: 'Z24',
    name: 'Real names survive the round trip, and any sku that is accepted can be read and sold',
    source: 'RFC 3986 section 2.1 (percent-encoding); RFC 8259 section 8.1 (UTF-8); CWE-172 Encoding Error',
    fn: async (ctx) => {
      const name = 'Cafeti\u00e8re d\u2019Alma "50%" & Co. \u65e5\u672c \u2615\ud83d\ude80';
      const sku = newSku(ctx);
      const made = await newProduct(ctx, { sku, name, price_minor: 1000, stock: 5 });
      ctx.expectStatus(made, 201, 'POST /products with an international name');
      eq(made.json?.name, name, 'product name in the creation');
      const read = await ctx.req('GET', `/products/${sku}`, { key: ctx.adminKey });
      ctx.expectStatus(read, 200, 'GET /products/{sku}');
      eq(read.json?.name, name, 'product name when read');
      const person = "Zo\u00eb O'Brien-\u0141ukasz \u674e";
      const who = await newCustomer(ctx, { email: `${ctx.prefix.toLowerCase()}-${rnd(8)}@example.com`, name: person });
      ctx.expectStatus(who, 201, 'POST /customers with an international name');
      eq(who.json?.name, person, 'customer name in the creation');

      const c = { key: who.json.api_key };
      for (const tail of [' 2 L', '+KIT', '.500', '&CO', 'CAF\u00c9', '_a-b']) {
        const odd = `${newSku(ctx)}${tail}`;
        const res = await newProduct(ctx, { sku: odd, name: 'Item', price_minor: 1300, stock: 4 });
        no5xx(res, `product with sku ending in "${tail}"`);
        if (!is2xx(res)) continue; // A shop may restrict its skus.
        const got = await ctx.req('GET', `/products/${encodeURIComponent(odd)}`, { key: c.key });
        ctx.expectStatus(got, 200, `GET of the accepted sku ending in "${tail}"`);
        eq(got.json?.price_minor, 1300, `price of the accepted sku ending in "${tail}"`);
        const o = await ctx.checkoutOk(c, [{ sku: odd, qty: 1 }], `checkout of the accepted sku ending in "${tail}"`);
        eq(o.total, 1300, `total of the accepted sku ending in "${tail}"`);
        eq(await ctx.stockOf(odd), 3, `stock of the accepted sku ending in "${tail}"`);
      }
    },
  },
  {
    // Keep it last: it leaves a paid total beyond 32 bits in the shared summary.
    id: 'Z25',
    name: 'Money beyond 32 bits is exact everywhere, or the order is refused',
    source: 'CWE-190 Integer Overflow or Wraparound; PostgreSQL docs 8.1.1 (integer range, bigint)',
    fn: async (ctx) => {
      const c = await ctx.createCustomer();
      // In the first case only the intermediate products exceed 32 bits; in the second, the amounts do.
      for (const [price, subtotal, discount, total] of [
        [1000000, 1000000000, 50000000, 950000000],
        [2500000, 2500000000, 125000000, 2375000000],
      ]) {
        const sku = newSku(ctx);
        const made = await newProduct(ctx, { sku, name: 'Espresso machine', price_minor: price, stock: 1500 });
        no5xx(made, 'expensive product');
        if (!is2xx(made)) continue;
        const res = await ctx.checkout(c, [{ sku, qty: 1000 }]);
        no5xx(res, 'large order');
        if (!is2xx(res)) {
          eq(await ctx.stockOf(sku), 1500, 'stock after a large order was refused');
          continue;
        }
        const id = res.json?.order_id;
        const seen = await ctx.order(id, c.key);
        ctx.expectStatus(seen, 200, 'GET of the large order');
        for (const [j, what] of [[res.json, 'large order'], [seen.json, 'large order when read']]) {
          eq(j?.subtotal_minor, subtotal, `${what}: subtotal`);
          eq(j?.discount_minor, discount, `${what}: discount`);
          eq(j?.total_minor, total, `${what}: total`);
        }
        eq(await ctx.stockOf(sku), 500, 'stock after a large order');
        await oneCharge(ctx, id, total, 'large order');
        const before = await sales(ctx);
        no5xx(await deliver(ctx, ctx.event('charge.succeeded', id, total)), 'success event of the large order');
        await becomes(ctx, id, 'paid', 'large order after its success event');
        await eventually(async () => {
          const now = await sales(ctx);
          eq(now.orders - before.orders, 1, 'paid orders after the large order');
          eq(now.total - before.total, total, 'money after the large order');
        });
      }
    },
  },
];
