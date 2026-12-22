// Third hidden suite: black-box HTTP tests for the rules of task/extension.md (cancellations, refunds, purchase
// limits). Written independently, from the task text only (task/task.md and task/extension.md), on 2026-12-22,
// without reading the other suites, the arms or the references.
// Never show this file, its names or its values to a model under test.
//
// The database is shared by the whole run and never reset: ledger checks compare before and after, and every test
// creates its own products and customers.
import { randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from './lib.mjs';

// ---------- helpers ----------

async function newProduct(ctx, { price, stock, max }) {
  if (max === undefined) return ctx.createProduct({ price, stock });
  const sku = `${ctx.prefix}-L${randomUUID().slice(0, 8)}`;
  const res = await ctx.req('POST', '/products', {
    key: ctx.adminKey,
    body: { sku, name: 'Limited item', price_minor: price, stock, max_per_customer: max },
  });
  ctx.expectStatus(res, 201, `POST /products with max_per_customer ${JSON.stringify(max)}`);
  return sku;
}

function expectError(ctx, res, status, code, what) {
  ctx.expectStatus(res, status, what);
  eq(res.json?.error, code, `${what}: error code`);
}

function cancel(ctx, orderId, key = ctx.adminKey) {
  return ctx.req('POST', `/orders/${encodeURIComponent(String(orderId))}/cancel`, { key });
}

async function cancelOk(ctx, orderId, key) {
  const res = await cancel(ctx, orderId, key);
  ctx.expectStatus(res, 200, 'cancel a pending order');
  eq(res.json?.status, 'cancelled', 'cancel a pending order: status in the response');
  return res;
}

async function send(ctx, event, status, what) {
  const res = await ctx.webhook(event);
  ctx.expectStatus(res, status, what);
  return res;
}

const pay = (ctx, o) =>
  send(ctx, ctx.event('charge.succeeded', o.order_id, o.total), 200, 'charge.succeeded on a pending order');

const refund = (ctx, o, amount, what = 'valid refund of a paid order') =>
  send(ctx, ctx.event('charge.refunded', o.order_id, amount), 200, what);

async function invalidRefund(ctx, o, amount, what) {
  const res = await ctx.webhook(ctx.event('charge.refunded', o.order_id, amount));
  expectError(ctx, res, 422, 'INVALID_REFUND', what);
}

async function expectOrder(ctx, orderId, { status, refunded }, what) {
  const res = await ctx.order(orderId);
  ctx.expectStatus(res, 200, `${what}: GET /orders/{id}`);
  eq(res.json?.status, status, `${what}: order status`);
  eq(res.json?.refunded_minor, refunded, `${what}: refunded_minor`);
}

async function books(ctx) {
  const res = await ctx.req('GET', '/ledger/summary', { key: ctx.adminKey });
  ctx.expectStatus(res, 200, 'GET /ledger/summary');
  const out = {};
  for (const f of ['debits_minor', 'credits_minor', 'sales_minor', 'discounts_minor', 'refunds_minor']) {
    if (!isInt(res.json?.[f])) fail(`GET /ledger/summary: "${f}" must be a JSON integer, got ${JSON.stringify(res.json?.[f])}`);
    out[f] = res.json[f];
  }
  return out;
}

// Difference of the ledger since `before`; every field that is not given must not have moved.
async function expectBooks(ctx, before, { debits = 0, credits = 0, sales = 0, discounts = 0, refunds = 0 }, what) {
  const now = await books(ctx);
  eq(now.refunds_minor - before.refunds_minor, refunds, `${what}: change of refunds_minor`);
  eq(now.debits_minor - before.debits_minor, debits, `${what}: change of debits_minor`);
  eq(now.credits_minor - before.credits_minor, credits, `${what}: change of credits_minor`);
  eq(now.sales_minor - before.sales_minor, sales, `${what}: change of sales_minor`);
  eq(now.discounts_minor - before.discounts_minor, discounts, `${what}: change of discounts_minor`);
}

// An id with the format of a real one that belongs to no order.
function unknownIdLike(id) {
  if (typeof id === 'number') return id + 1000000;
  if (/^\d{1,9}$/.test(id)) return String(Number(id) + 1000000);
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return randomUUID();
  const flip = (c) => (/\d/.test(c) ? String((Number(c) + 5) % 10) : c);
  const changed = String(id).replace(/[0-9]/g, flip);
  return changed === String(id) ? `${id}x` : changed;
}

const tally = (list, pred) => list.filter(pred).length;
const codes = (list) => list.map((r) => `${r.status}${r.json?.error ? ` ${r.json.error}` : ''}`).join(', ');

// ---------- tests ----------

export const tests = [
  {
    id: 'Z01',
    name: 'cancel: a pending order becomes cancelled, returns the order shape and gives the stock back',
    fn: async (ctx) => {
      const a = await newProduct(ctx, { price: 731900, stock: 17 });
      const b = await newProduct(ctx, { price: 1204300, stock: 9 });
      const c = await ctx.createCustomer();
      const before = await books(ctx);
      const o = await ctx.checkoutOk(c, [{ sku: a, qty: 4 }, { sku: b, qty: 7 }]);
      eq(await ctx.stockOf(a), 13, 'stock reserved by the checkout');
      const res = await cancelOk(ctx, o.order_id, c.key);
      ok(sameId(res.json.id, o.order_id), 'cancel response: "id" must be the id of the order');
      eq(res.json.subtotal_minor, o.subtotal, 'cancel response: subtotal_minor');
      eq(res.json.discount_minor, o.discount, 'cancel response: discount_minor');
      eq(res.json.total_minor, o.total, 'cancel response: total_minor');
      eq(res.json.refunded_minor, 0, 'cancel response: refunded_minor of an order without refunds');
      await expectOrder(ctx, o.order_id, { status: 'cancelled', refunded: 0 }, 'after the cancellation');
      eq(await ctx.stockOf(a), 17, 'a cancellation gives back the stock of the first line');
      eq(await ctx.stockOf(b), 9, 'a cancellation gives back the stock of the second line');
      await expectBooks(ctx, before, {}, 'a cancellation writes nothing in the ledger');
    },
  },
  {
    id: 'Z02',
    name: 'cancel: repeating it answers 200 and gives the stock back only once',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 418700, stock: 11 });
      const c = await ctx.createCustomer();
      const o = await ctx.checkoutOk(c, [{ sku: p, qty: 6 }]);
      await ctx.checkoutOk(c, [{ sku: p, qty: 2 }]);
      await cancelOk(ctx, o.order_id, c.key);
      for (const [who, key] of [['the owner', c.key], ['the admin', ctx.adminKey]]) {
        const again = await cancel(ctx, o.order_id, key);
        ctx.expectStatus(again, 200, `cancel repeated by ${who}`);
        ok(sameId(again.json?.id, o.order_id), 'repeated cancel: "id" must be the id of the order');
        eq(again.json?.status, 'cancelled', 'repeated cancel: status');
        eq(again.json?.total_minor, o.total, 'repeated cancel: total_minor');
        eq(again.json?.refunded_minor, 0, 'repeated cancel: refunded_minor');
      }
      eq(await ctx.stockOf(p), 9, 'a repeated cancellation must not give the stock back again');
    },
  },
  {
    id: 'Z03',
    name: 'cancel: paid, partly refunded, refunded and failed orders are not cancellable',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 652300, stock: 20 });
      const c = await ctx.createCustomer();
      const paid = await ctx.checkoutOk(c, [{ sku: p, qty: 3 }]);
      const failed = await ctx.checkoutOk(c, [{ sku: p, qty: 5 }]);
      await pay(ctx, paid);
      await send(ctx, ctx.event('charge.failed', failed.order_id, failed.total), 200, 'charge.failed on a pending order');
      eq(await ctx.stockOf(p), 17, 'stock after one paid and one failed order');
      const refuse = async (o, state, what) => {
        const before = await books(ctx);
        for (const key of [c.key, ctx.adminKey]) {
          expectError(ctx, await cancel(ctx, o.order_id, key), 409, 'ORDER_NOT_CANCELLABLE', `cancel ${what}`);
        }
        await expectOrder(ctx, o.order_id, state, `after the refused cancel of ${what}`);
        eq(await ctx.stockOf(p), 17, `a refused cancel of ${what} must not change stock`);
        await expectBooks(ctx, before, {}, `a refused cancel of ${what} must not touch the ledger`);
      };
      await refuse(paid, { status: 'paid', refunded: 0 }, 'a paid order');
      await refuse(failed, { status: 'failed', refunded: 0 }, 'a failed order');
      await refund(ctx, paid, 300100);
      await refuse(paid, { status: 'paid', refunded: 300100 }, 'a partly refunded order');
      await refund(ctx, paid, paid.total - 300100);
      await refuse(paid, { status: 'refunded', refunded: paid.total }, 'a fully refunded order');
    },
  },
  {
    id: 'Z04',
    name: 'cancel: only the owner or the admin; others get 404, no key gets 401, unknown order gets 404',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 289100, stock: 8 });
      const owner = await ctx.createCustomer();
      const other = await ctx.createCustomer();
      const o = await ctx.checkoutOk(owner, [{ sku: p, qty: 5 }]);
      ctx.expectStatus(await cancel(ctx, o.order_id, other.key), 404, 'cancel an order of another customer');
      ctx.expectStatus(await cancel(ctx, o.order_id, null), 401, 'cancel without an API key');
      ctx.expectStatus(await cancel(ctx, o.order_id, `nokey-${randomUUID()}`), 401, 'cancel with an unknown API key');
      ctx.expectStatus(await cancel(ctx, unknownIdLike(o.order_id), ctx.adminKey), 404, 'admin cancels an order that does not exist');
      ctx.expectStatus(await cancel(ctx, unknownIdLike(o.order_id), owner.key), 404, 'customer cancels an order that does not exist');
      await expectOrder(ctx, o.order_id, { status: 'pending', refunded: 0 }, 'after refused cancellations');
      eq(await ctx.stockOf(p), 3, 'refused cancellations must not change stock');
      await cancelOk(ctx, o.order_id, ctx.adminKey);
      eq(await ctx.stockOf(p), 8, 'a cancellation by the admin gives the stock back');
      ctx.expectStatus(await cancel(ctx, o.order_id, other.key), 404, 'cancel an already cancelled order of another customer');
    },
  },
  {
    id: 'Z05',
    name: 'cancel: simultaneous cancellations of one order give the stock back once',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 157300, stock: 40 });
      const c = await ctx.createCustomer();
      await ctx.checkoutOk(c, [{ sku: p, qty: 9 }]); // stays pending, so the stock never returns to its first value
      for (let round = 1; round <= 3; round++) {
        const o = await ctx.checkoutOk(c, [{ sku: p, qty: 7 }]);
        const all = await Promise.all(
          Array.from({ length: 8 }, (_, i) => cancel(ctx, o.order_id, i % 2 ? ctx.adminKey : c.key)),
        );
        for (const r of all) {
          ctx.expectStatus(r, 200, 'simultaneous cancel of a pending order');
          eq(r.json?.status, 'cancelled', 'simultaneous cancel: status in the response');
        }
        eq(await ctx.stockOf(p), 31, `simultaneous cancellations must give the stock back exactly once (round ${round})`);
      }
    },
  },
  {
    id: 'Z06',
    name: 'cancel: payment events that arrive for a cancelled order answer 200 and change nothing',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 947100, stock: 15 });
      const c = await ctx.createCustomer();
      const o = await ctx.checkoutOk(c, [{ sku: p, qty: 4 }]);
      await cancelOk(ctx, o.order_id, c.key);
      const before = await books(ctx);
      const late = [
        ['charge.succeeded', o.total],
        ['charge.succeeded', o.total + 13],
        ['charge.failed', o.total],
        ['charge.refunded', 1700],
      ];
      for (const [type, amount] of late) {
        await send(ctx, ctx.event(type, o.order_id, amount), 200, `late ${type} on a cancelled order`);
        await expectOrder(ctx, o.order_id, { status: 'cancelled', refunded: 0 }, `after a late ${type}`);
        eq(await ctx.stockOf(p), 15, `a late ${type} on a cancelled order must not change stock`);
      }
      await expectBooks(ctx, before, {}, 'late events on a cancelled order must not touch the ledger');
    },
  },
  {
    id: 'Z07',
    name: 'cancel against a payment event at the same time: exactly one of them wins',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 333700, stock: 60 });
      const c = await ctx.createCustomer();
      let stock = 60;
      for (let round = 0; round < 6; round++) {
        const type = round % 2 ? 'charge.failed' : 'charge.succeeded';
        const o = await ctx.checkoutOk(c, [{ sku: p, qty: 3 }]);
        const before = await books(ctx);
        const [cx, wh] = await Promise.all([
          cancel(ctx, o.order_id, c.key),
          ctx.webhook(ctx.event(type, o.order_id, o.total)),
        ]);
        ctx.expectStatus(wh, 200, `${type} at the same time as a cancel`);
        const status = await ctx.orderStatus(o.order_id);
        const lost = type === 'charge.succeeded' ? 'paid' : 'failed';
        if (cx.status === 200) {
          eq(status, 'cancelled', `cancel answered 200 against ${type}: final status`);
          await expectBooks(ctx, before, {}, 'the cancel won, so the ledger must not move');
        } else {
          expectError(ctx, cx, 409, 'ORDER_NOT_CANCELLABLE', `cancel that lost against ${type}`);
          eq(status, lost, `cancel answered 409 against ${type}: final status`);
          const moved = lost === 'paid' ? { debits: o.subtotal, credits: o.subtotal, sales: o.subtotal, discounts: o.discount } : {};
          await expectBooks(ctx, before, moved, `the ${type} won`);
        }
        if (status === 'paid') stock -= 3;
        eq(await ctx.stockOf(p), stock, `stock after a cancel against ${type} (order ended ${status})`);
      }
    },
  },
  {
    id: 'Z08',
    name: 'refund: several parts add up, the order stays paid until the total and then becomes refunded',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 1370900, stock: 12 });
      const c = await ctx.createCustomer();
      const o = await ctx.checkoutOk(c, [{ sku: p, qty: 5 }]);
      eq(o.total, 6854500, 'total of an order below the discount threshold');
      await expectOrder(ctx, o.order_id, { status: 'pending', refunded: 0 }, 'pending order');
      await pay(ctx, o);
      await expectOrder(ctx, o.order_id, { status: 'paid', refunded: 0 }, 'paid order without refunds');
      const parts = [1, 2499999, 4354499];
      let sum = 0;
      for (const part of parts) {
        const before = await books(ctx);
        await refund(ctx, o, part, 'partial refund');
        sum += part;
        await expectOrder(ctx, o.order_id, { status: 'paid', refunded: sum }, `after refunding ${sum} of ${o.total}`);
        await expectBooks(ctx, before, { debits: part, credits: part, refunds: part }, 'partial refund');
      }
      await refund(ctx, o, 1, 'last part of the refund');
      await expectOrder(ctx, o.order_id, { status: 'refunded', refunded: o.total }, 'after refunding everything');
      const mine = await ctx.order(o.order_id, c.key);
      ctx.expectStatus(mine, 200, 'GET /orders/{id} as the owner');
      eq(mine.json?.refunded_minor, o.total, 'refunded_minor seen by the owner');
      eq(mine.json?.total_minor, o.total, 'total_minor must not change after a refund');
      eq(await ctx.stockOf(p), 7, 'refunds never change stock');
    },
  },
  {
    id: 'Z09',
    name: 'refund: a discounted order is refunded up to its total, not its subtotal, and the ledger stays balanced',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 4130000, stock: 10 });
      const c = await ctx.createCustomer();
      const start = await books(ctx);
      const o = await ctx.checkoutOk(c, [{ sku: p, qty: 4 }]);
      eq(o.discount, 1652000, 'new-customer discount of the order');
      await pay(ctx, o);
      const before = await books(ctx);
      await invalidRefund(ctx, o, o.subtotal, 'refund of the subtotal of a discounted order');
      await invalidRefund(ctx, o, o.total + 1, 'refund of one unit more than the total');
      await expectBooks(ctx, before, {}, 'a rejected refund must not touch the ledger');
      await expectOrder(ctx, o.order_id, { status: 'paid', refunded: 0 }, 'after rejected refunds');
      await refund(ctx, o, o.total, 'full refund in one event');
      await expectOrder(ctx, o.order_id, { status: 'refunded', refunded: 14868000 }, 'after a full refund');
      await expectBooks(ctx, before, { debits: o.total, credits: o.total, refunds: o.total }, 'full refund');
      await expectBooks(
        ctx, start,
        { debits: o.subtotal + o.total, credits: o.subtotal + o.total, sales: o.subtotal, discounts: o.discount, refunds: o.total },
        'payment plus full refund',
      );
      eq(await ctx.stockOf(p), 6, 'a full refund never changes stock');
    },
  },
  {
    id: 'Z10',
    name: 'refund: the sum of all refunds cannot pass the total',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 2215300, stock: 6 });
      const c = await ctx.createCustomer();
      const o = await ctx.checkoutOk(c, [{ sku: p, qty: 2 }]);
      await pay(ctx, o);
      await refund(ctx, o, 3100600);
      const left = o.total - 3100600;
      const before = await books(ctx);
      await invalidRefund(ctx, o, left + 1, 'refund of one unit more than what is left');
      await invalidRefund(ctx, o, 3100600, 'second refund that passes the total together with the first');
      await expectOrder(ctx, o.order_id, { status: 'paid', refunded: 3100600 }, 'after refunds that pass the total');
      await expectBooks(ctx, before, {}, 'a refund that passes the total must not touch the ledger');
      await refund(ctx, o, left, 'refund of exactly what is left');
      await expectOrder(ctx, o.order_id, { status: 'refunded', refunded: o.total }, 'after refunding what was left');
    },
  },
  {
    id: 'Z11',
    name: 'refund: an amount that is not an integer of at least 1 is INVALID_REFUND',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 876500, stock: 5 });
      const c = await ctx.createCustomer();
      const o = await ctx.checkoutOk(c, [{ sku: p, qty: 3 }]);
      await pay(ctx, o);
      await refund(ctx, o, 45600);
      const before = await books(ctx);
      for (const amount of [0, -1, -45600, 1200.5]) {
        await invalidRefund(ctx, o, amount, `refund with amount_minor ${amount}`);
      }
      await expectOrder(ctx, o.order_id, { status: 'paid', refunded: 45600 }, 'after refunds with an invalid amount');
      await expectBooks(ctx, before, {}, 'a refund with an invalid amount must not touch the ledger');
    },
  },
  {
    id: 'Z12',
    name: 'refund: on an order that is not paid it answers 200 and changes nothing',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 564200, stock: 30 });
      const c = await ctx.createCustomer();
      const pending = await ctx.checkoutOk(c, [{ sku: p, qty: 2 }]);
      const failed = await ctx.checkoutOk(c, [{ sku: p, qty: 3 }]);
      const refunded = await ctx.checkoutOk(c, [{ sku: p, qty: 4 }]);
      await send(ctx, ctx.event('charge.failed', failed.order_id, failed.total), 200, 'charge.failed on a pending order');
      await pay(ctx, refunded);
      await refund(ctx, refunded, refunded.total);
      const before = await books(ctx);
      const cases = [
        [pending, { status: 'pending', refunded: 0 }],
        [failed, { status: 'failed', refunded: 0 }],
        [refunded, { status: 'refunded', refunded: refunded.total }],
      ];
      for (const [o, state] of cases) {
        for (const amount of [8800, o.total + 77]) {
          await refund(ctx, o, amount, `refund event on a ${state.status} order`);
        }
        await expectOrder(ctx, o.order_id, state, `after a refund event on a ${state.status} order`);
      }
      await expectBooks(ctx, before, {}, 'refund events on orders that are not paid must not touch the ledger');
      eq(await ctx.stockOf(p), 24, 'refund events on orders that are not paid must not change stock');
      await pay(ctx, pending);
      await expectOrder(ctx, pending.order_id, { status: 'paid', refunded: 0 }, 'the pending order can still be paid');
    },
  },
  {
    id: 'Z13',
    name: 'refund: an event id that was already processed is ignored',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 1093100, stock: 7 });
      const c = await ctx.createCustomer();
      const o = await ctx.checkoutOk(c, [{ sku: p, qty: 3 }]);
      const paid = ctx.event('charge.succeeded', o.order_id, o.total);
      await send(ctx, paid, 200, 'charge.succeeded on a pending order');
      const ev = ctx.event('charge.refunded', o.order_id, 610700);
      const before = await books(ctx);
      await send(ctx, ev, 200, 'first delivery of a refund');
      await send(ctx, ev, 200, 'second delivery of the same refund');
      await send(ctx, { ...ev, amount_minor: 20300 }, 200, 'processed event id with another amount');
      await send(ctx, { ...ev, amount_minor: o.total * 2 }, 200, 'processed event id with an amount above the total');
      await send(ctx, { ...paid, type: 'charge.refunded', amount_minor: 5100 }, 200, 'refund with the event id of the processed payment');
      await expectOrder(ctx, o.order_id, { status: 'paid', refunded: 610700 }, 'after repeated event ids');
      await expectBooks(ctx, before, { debits: 610700, credits: 610700, refunds: 610700 }, 'a repeated event id must count once');
      await refund(ctx, o, 610700, 'a new event id with the same amount is another refund');
      await expectOrder(ctx, o.order_id, { status: 'paid', refunded: 1221400 }, 'two refunds with the same amount and different ids');
    },
  },
  {
    id: 'Z14',
    name: 'webhook: an event answered with 422 was not processed, the same id works later',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 1481700, stock: 7 });
      const c = await ctx.createCustomer();
      const o = await ctx.checkoutOk(c, [{ sku: p, qty: 2 }]);
      const paid = ctx.event('charge.succeeded', o.order_id, o.total - 11);
      expectError(ctx, await ctx.webhook(paid), 422, 'AMOUNT_MISMATCH', 'payment with a wrong amount');
      await send(ctx, { ...paid, amount_minor: o.total }, 200, 'same event id with the right amount after AMOUNT_MISMATCH');
      await expectOrder(ctx, o.order_id, { status: 'paid', refunded: 0 }, 'payment retried with the same event id');
      const ev = ctx.event('charge.refunded', o.order_id, o.total + 900);
      const before = await books(ctx);
      expectError(ctx, await ctx.webhook(ev), 422, 'INVALID_REFUND', 'refund above the total');
      expectError(ctx, await ctx.webhook(ev), 422, 'INVALID_REFUND', 'the same refund above the total, repeated');
      await send(ctx, { ...ev, amount_minor: 702900 }, 200, 'same event id with a valid amount after INVALID_REFUND');
      await expectOrder(ctx, o.order_id, { status: 'paid', refunded: 702900 }, 'refund retried with the same event id');
      await send(ctx, { ...ev, amount_minor: 702900 }, 200, 'the event id once it was processed');
      await expectOrder(ctx, o.order_id, { status: 'paid', refunded: 702900 }, 'the retried refund must count once');
      await expectBooks(ctx, before, { debits: 702900, credits: 702900, refunds: 702900 }, 'retried refund');
    },
  },
  {
    id: 'Z15',
    name: 'webhook: a refund of an unknown order is 404 and its id can be used later',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 519300, stock: 7 });
      const c = await ctx.createCustomer();
      const o = await ctx.checkoutOk(c, [{ sku: p, qty: 4 }]);
      await pay(ctx, o);
      const before = await books(ctx);
      const ev = ctx.event('charge.refunded', unknownIdLike(o.order_id), 88200);
      await send(ctx, ev, 404, 'refund of an order that does not exist');
      await send(ctx, ev, 404, 'the same refund of an unknown order, repeated');
      await expectBooks(ctx, before, {}, 'a refund of an unknown order must not touch the ledger');
      await send(ctx, { ...ev, order_id: o.order_id }, 200, 'the same event id after a 404');
      await expectOrder(ctx, o.order_id, { status: 'paid', refunded: 88200 }, 'an event id answered with 404 is handled as new later');
      await expectBooks(ctx, before, { debits: 88200, credits: 88200, refunds: 88200 }, 'refund after a 404');
    },
  },
  {
    id: 'Z16',
    name: 'refund: a wrong signature or an old timestamp is 401 and changes nothing',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 768900, stock: 7 });
      const c = await ctx.createCustomer();
      const o = await ctx.checkoutOk(c, [{ sku: p, qty: 2 }]);
      await pay(ctx, o);
      const before = await books(ctx);
      const ev = ctx.event('charge.refunded', o.order_id, 97300);
      const otherBody = ctx.sign(JSON.stringify({ ...ev, amount_minor: 97301 }));
      const bad = [
        ['signed with another secret', { secret: `${ctx.webhookSecret}-x` }],
        ['with an old timestamp', { ts: Math.floor(Date.now() / 1000) - 1500 }],
        ['with the signature of another body', { headers: otherBody }],
      ];
      for (const [what, opts] of bad) {
        expectError(ctx, await ctx.webhook(ev, opts), 401, 'INVALID_SIGNATURE', `refund ${what}`);
      }
      await expectOrder(ctx, o.order_id, { status: 'paid', refunded: 0 }, 'after refunds with a bad signature');
      await expectBooks(ctx, before, {}, 'a refund with a bad signature must not touch the ledger');
      await send(ctx, ev, 200, 'the same refund, well signed');
      await expectOrder(ctx, o.order_id, { status: 'paid', refunded: 97300 }, 'after the well signed refund');
    },
  },
  {
    id: 'Z17',
    name: 'refund: simultaneous refunds never pass the total',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 3210700, stock: 9 });
      const c = await ctx.createCustomer();
      // Three parts fit and the fourth does not; three parts do not reach the total, so the order stays paid.
      const o = await ctx.checkoutOk(c, [{ sku: p, qty: 1 }]);
      await pay(ctx, o);
      let before = await books(ctx);
      const part = 900100;
      const some = await Promise.all(
        Array.from({ length: 10 }, () => ctx.webhook(ctx.event('charge.refunded', o.order_id, part))),
      );
      eq(tally(some, (r) => r.status === 200), 3, `simultaneous partial refunds accepted (answers: ${codes(some)})`);
      eq(tally(some, (r) => r.status === 422 && r.json?.error === 'INVALID_REFUND'), 7, `simultaneous partial refunds rejected with INVALID_REFUND (answers: ${codes(some)})`);
      await expectOrder(ctx, o.order_id, { status: 'paid', refunded: 2700300 }, 'after simultaneous partial refunds');
      await expectBooks(ctx, before, { debits: 2700300, credits: 2700300, refunds: 2700300 }, 'simultaneous partial refunds');
      // Full refunds: the first one refunds the order and the others find it not paid.
      const q = await ctx.checkoutOk(c, [{ sku: p, qty: 2 }]);
      await pay(ctx, q);
      before = await books(ctx);
      const full = await Promise.all(
        Array.from({ length: 6 }, () => ctx.webhook(ctx.event('charge.refunded', q.order_id, q.total))),
      );
      for (const r of full) ctx.expectStatus(r, 200, 'simultaneous full refunds');
      await expectOrder(ctx, q.order_id, { status: 'refunded', refunded: q.total }, 'after simultaneous full refunds');
      await expectBooks(ctx, before, { debits: q.total, credits: q.total, refunds: q.total }, 'simultaneous full refunds');
    },
  },
  {
    id: 'Z18',
    name: 'new customer: a refunded order still counts as paid, a cancelled one does not',
    fn: async (ctx) => {
      const small = await newProduct(ctx, { price: 623100, stock: 20 });
      const big = await newProduct(ctx, { price: 5570000, stock: 40 });
      const cart = [{ sku: big, qty: 3 }];
      for (const [what, share] of [['fully', 1], ['partly', 0]]) {
        const c = await ctx.createCustomer();
        const first = await ctx.checkoutOk(c, [{ sku: small, qty: 2 }]);
        await pay(ctx, first);
        await refund(ctx, first, share ? first.total : 410500);
        eq(await ctx.orderStatus(first.order_id), share ? 'refunded' : 'paid', `status of the ${what} refunded order`);
        const next = await ctx.checkoutOk(c, cart);
        eq(next.subtotal, 16710000, 'subtotal of the second order');
        eq(next.discount, 0, `a customer whose only paid order was ${what} refunded is not new: discount_minor`);
        eq(next.total, 16710000, `a customer whose only paid order was ${what} refunded is not new: total_minor`);
      }
      const d = await ctx.createCustomer();
      const dropped = await ctx.checkoutOk(d, cart);
      eq(dropped.discount, 1671000, 'discount of a new customer');
      await cancelOk(ctx, dropped.order_id, d.key);
      const again = await ctx.checkoutOk(d, cart);
      eq(again.discount, 1671000, 'a customer with only a cancelled order is still new: discount_minor');
    },
  },
  {
    id: 'Z19',
    name: 'products: max_per_customer is returned, and is null when there is no limit',
    fn: async (ctx) => {
      const c = await ctx.createCustomer();
      const cases = [
        ['a limit of 1', { max_per_customer: 1 }, 1],
        ['a limit of 37', { max_per_customer: 37 }, 37],
        ['an explicit null', { max_per_customer: null }, null],
        ['no field', {}, null],
      ];
      for (const [i, [what, extra, expected]] of cases.entries()) {
        const sku = `${ctx.prefix}-M${i}`;
        const res = await ctx.req('POST', '/products', {
          key: ctx.adminKey,
          body: { sku, name: `Thing ${i}`, price_minor: 84100, stock: 90, ...extra },
        });
        ctx.expectStatus(res, 201, `POST /products with ${what}`);
        eq(res.json?.max_per_customer, expected, `POST /products with ${what}: max_per_customer`);
        for (const [who, key] of [['admin', ctx.adminKey], ['customer', c.key]]) {
          const got = await ctx.req('GET', `/products/${encodeURIComponent(sku)}`, { key });
          ctx.expectStatus(got, 200, `GET /products/{sku} as ${who}`);
          eq(got.json?.max_per_customer, expected, `GET /products/{sku} as ${who}, created with ${what}: max_per_customer`);
          eq(got.json?.price_minor, 84100, `GET /products/{sku} as ${who}: price_minor`);
          eq(got.json?.stock, 90, `GET /products/{sku} as ${who}: stock`);
        }
        if (expected === null) {
          await ctx.checkoutOk(c, [{ sku, qty: 41 }], `first checkout of a product created with ${what}`);
          await ctx.checkoutOk(c, [{ sku, qty: 49 }], `second checkout of a product created with ${what}`);
        }
      }
    },
  },
  {
    id: 'Z20',
    name: 'products: an invalid max_per_customer is INVALID_PRODUCT and creates nothing',
    fn: async (ctx) => {
      const bad = [0, -4, 2.5, '6', true, 'many'];
      for (const [i, value] of bad.entries()) {
        const sku = `${ctx.prefix}-B${i}`;
        const body = { sku, name: 'Bad limit', price_minor: 71200, stock: 13, max_per_customer: value };
        const what = `POST /products with max_per_customer ${JSON.stringify(value)}`;
        expectError(ctx, await ctx.req('POST', '/products', { key: ctx.adminKey, body }), 422, 'INVALID_PRODUCT', what);
        const got = await ctx.req('GET', `/products/${encodeURIComponent(sku)}`, { key: ctx.adminKey });
        ctx.expectStatus(got, 404, `${what} must create nothing: GET /products/{sku}`);
      }
      const sku = `${ctx.prefix}-B0`;
      const body = { sku, name: 'Good limit', price_minor: 71200, stock: 13, max_per_customer: 6 };
      const good = await ctx.req('POST', '/products', { key: ctx.adminKey, body });
      ctx.expectStatus(good, 201, 'the sku of a rejected product can be created later');
    },
  },
  {
    id: 'Z21',
    name: 'limit: pending, paid and refunded orders count; failed and cancelled ones do not; it is per customer',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 392700, stock: 80, max: 9 });
      const c = await ctx.createCustomer();
      const refuse = async (qty, what) =>
        expectError(ctx, await ctx.checkout(c, [{ sku: p, qty }]), 409, 'LIMIT_EXCEEDED', what);
      await refuse(10, 'one line above the limit');
      const a = await ctx.checkoutOk(c, [{ sku: p, qty: 4 }], 'checkout below the limit');
      await refuse(6, 'units of a pending order count');
      const b = await ctx.checkoutOk(c, [{ sku: p, qty: 5 }], 'checkout that reaches the limit exactly');
      await refuse(1, 'limit reached with pending orders');
      await pay(ctx, a);
      await refuse(1, 'units of a paid order count');
      await refund(ctx, a, 101100);
      await refuse(1, 'units of a partly refunded order count');
      await refund(ctx, a, a.total - 101100);
      eq(await ctx.orderStatus(a.order_id), 'refunded', 'status after the full refund');
      await refuse(1, 'units of a refunded order count');
      await cancelOk(ctx, b.order_id, c.key);
      await refuse(6, 'only the units of the cancelled order are free again');
      const d = await ctx.checkoutOk(c, [{ sku: p, qty: 5 }], 'units of a cancelled order do not count');
      await refuse(1, 'limit reached again');
      await send(ctx, ctx.event('charge.failed', d.order_id, d.total), 200, 'charge.failed on a pending order');
      await refuse(6, 'only the units of the failed order are free again');
      await ctx.checkoutOk(c, [{ sku: p, qty: 5 }], 'units of a failed order do not count');
      eq(await ctx.stockOf(p), 71, 'stock after accepted and refused checkouts');
      const other = await ctx.createCustomer();
      await ctx.checkoutOk(other, [{ sku: p, qty: 9 }], 'the units of one customer do not count for another');
    },
  },
  {
    id: 'Z22',
    name: 'limit: it holds when one customer sends many checkouts at the same time',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 208300, stock: 100, max: 7 });
      const c = await ctx.createCustomer();
      const all = await Promise.all(Array.from({ length: 12 }, () => ctx.checkout(c, [{ sku: p, qty: 2 }])));
      eq(tally(all, (r) => r.status === 201), 3, `simultaneous checkouts accepted under the limit (answers: ${codes(all)})`);
      eq(tally(all, (r) => r.status === 409 && r.json?.error === 'LIMIT_EXCEEDED'), 9, `simultaneous checkouts refused with LIMIT_EXCEEDED (answers: ${codes(all)})`);
      eq(await ctx.stockOf(p), 94, 'stock after simultaneous checkouts under a limit');
      await ctx.checkoutOk(c, [{ sku: p, qty: 1 }], 'the last unit under the limit');
      expectError(ctx, await ctx.checkout(c, [{ sku: p, qty: 1 }]), 409, 'LIMIT_EXCEEDED', 'one unit above the limit');
    },
  },
  {
    id: 'Z23',
    name: 'limit: INVALID_CART comes before LIMIT_EXCEEDED, and LIMIT_EXCEEDED before OUT_OF_STOCK',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 466100, stock: 5, max: 3 });
      const scarce = await newProduct(ctx, { price: 129700, stock: 2 });
      const c = await ctx.createCustomer();
      const invalid = [
        ['an unknown sku', [{ sku: p, qty: 4 }, { sku: `${ctx.prefix}-NOPE`, qty: 1 }]],
        ['a qty of 0', [{ sku: p, qty: 4 }, { sku: scarce, qty: 0 }]],
        ['a repeated sku', [{ sku: p, qty: 2 }, { sku: p, qty: 2 }]],
      ];
      for (const [what, items] of invalid) {
        expectError(ctx, await ctx.checkout(c, items), 422, 'INVALID_CART', `cart with ${what} that also passes the limit`);
      }
      expectError(ctx, await ctx.checkout(c, [{ sku: p, qty: 6 }]), 409, 'LIMIT_EXCEEDED', 'one line that passes the limit and the stock');
      for (const items of [
        [{ sku: scarce, qty: 3 }, { sku: p, qty: 4 }],
        [{ sku: p, qty: 4 }, { sku: scarce, qty: 3 }],
      ]) {
        expectError(ctx, await ctx.checkout(c, items), 409, 'LIMIT_EXCEEDED', 'one line passes the stock and another one the limit');
      }
      expectError(ctx, await ctx.checkout(c, [{ sku: p, qty: 3 }, { sku: scarce, qty: 3 }]), 409, 'OUT_OF_STOCK', 'the limit holds but the stock does not');
      eq(await ctx.stockOf(p), 5, 'refused checkouts must not change stock');
      eq(await ctx.stockOf(scarce), 2, 'refused checkouts must not change stock');
    },
  },
  {
    id: 'Z24',
    name: 'limit: a cart refused by one line changes nothing in the other lines',
    fn: async (ctx) => {
      const free = await newProduct(ctx, { price: 312900, stock: 25 });
      const wide = await newProduct(ctx, { price: 95300, stock: 25, max: 8 });
      const tight = await newProduct(ctx, { price: 187100, stock: 25, max: 2 });
      const c = await ctx.createCustomer();
      const before = await books(ctx);
      for (const items of [
        [{ sku: free, qty: 6 }, { sku: wide, qty: 8 }, { sku: tight, qty: 3 }],
        [{ sku: tight, qty: 3 }, { sku: wide, qty: 8 }, { sku: free, qty: 6 }],
      ]) {
        expectError(ctx, await ctx.checkout(c, items), 409, 'LIMIT_EXCEEDED', 'cart with one line above its limit');
        for (const sku of [free, wide, tight]) {
          eq(await ctx.stockOf(sku), 25, 'a cart refused with LIMIT_EXCEEDED must not change the stock of any line');
        }
      }
      await expectBooks(ctx, before, {}, 'a cart refused with LIMIT_EXCEEDED must not touch the ledger');
      // The refused carts left no order behind, so the whole limit of each product is still available.
      await ctx.checkoutOk(c, [{ sku: free, qty: 6 }, { sku: wide, qty: 8 }, { sku: tight, qty: 2 }], 'cart at the limit after refused carts');
      eq(await ctx.stockOf(free), 19, 'stock of the line without a limit');
      eq(await ctx.stockOf(wide), 17, 'stock of the line at its limit');
      eq(await ctx.stockOf(tight), 23, 'stock of the line at its limit');
    },
  },
  {
    id: 'Z25',
    name: 'limit: repeating a checkout that succeeded returns the stored response, also after a cancellation',
    fn: async (ctx) => {
      const p = await newProduct(ctx, { price: 743300, stock: 18, max: 4 });
      const c = await ctx.createCustomer();
      const items = [{ sku: p, qty: 4 }];
      const idemKey = randomUUID();
      const first = await ctx.checkout(c, items, { idemKey });
      ctx.expectStatus(first, 201, 'checkout that reaches the limit');
      const replay = async (what) => {
        const again = await ctx.checkout(c, items, { idemKey });
        ctx.expectStatus(again, 201, `repeated Idempotency-Key ${what}`);
        ok(sameId(again.json?.order_id, first.json?.order_id), `repeated Idempotency-Key ${what}: order_id must be the same`);
        for (const f of ['status', 'subtotal_minor', 'discount_minor', 'total_minor']) {
          eq(again.json?.[f], first.json?.[f], `repeated Idempotency-Key ${what}: ${f}`);
        }
      };
      await replay('with the limit reached');
      expectError(ctx, await ctx.checkout(c, items), 409, 'LIMIT_EXCEEDED', 'the same cart with a new Idempotency-Key');
      eq(await ctx.stockOf(p), 14, 'a repeated Idempotency-Key must not reserve stock again');
      await cancelOk(ctx, first.json.order_id, c.key);
      await replay('after the order was cancelled');
      eq(await ctx.stockOf(p), 18, 'a repeated Idempotency-Key after a cancellation must not reserve stock');
      eq(await ctx.orderStatus(first.json.order_id), 'cancelled', 'a repeated Idempotency-Key must not revive the order');
    },
  },
];
