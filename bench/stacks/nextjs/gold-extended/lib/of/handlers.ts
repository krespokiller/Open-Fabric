import { randomBytes } from 'node:crypto';
import type { PoolClient } from 'pg';
import { parseCart } from './cart';
import { pool, ready, tx } from './db';
import { computeDiscount } from './discount';
import { HttpError, authenticate, canonical, err, handle, isDigits, json, readJson } from './http';
import { ledgerEntries } from './ledger';
import { verifyWebhook } from './signature';
import { decideWebhook } from './webhook';

async function requireAdmin(req: Request) {
  const caller = await authenticate(req);
  if (!caller) throw new HttpError(401, 'UNAUTHORIZED');
  if (caller.role !== 'admin') throw new HttpError(403, 'FORBIDDEN');
}

async function requireCustomer(req: Request): Promise<number> {
  const caller = await authenticate(req);
  if (!caller) throw new HttpError(401, 'UNAUTHORIZED');
  if (caller.role !== 'customer') throw new HttpError(403, 'FORBIDDEN');
  return caller.id;
}

const productView = (p: any) => ({ sku: p.sku, name: p.name, price_minor: p.price_minor, stock: p.stock, max_per_customer: p.max_per_customer });
const orderView = (o: any) => ({
  id: o.id, status: o.status, subtotal_minor: o.subtotal_minor, discount_minor: o.discount_minor, total_minor: o.total_minor, refunded_minor: o.refunded_minor,
});

// Everything that touches the stock of several products locks them first in the order of their sku. With one order for all,
// a purchase and a return of units wait for each other in line and never in a circle (a deadlock).
const giveStockBack = async (c: PoolClient, orderId: number) => {
  await c.query('SELECT 1 FROM products WHERE sku IN (SELECT sku FROM order_items WHERE order_id = $1) ORDER BY sku FOR UPDATE', [orderId]);
  await c.query('UPDATE products p SET stock = p.stock + i.qty FROM order_items i WHERE i.order_id = $1 AND i.sku = p.sku', [orderId]);
};

export const createProduct = handle(async (req: Request) => {
  await ready();
  await requireAdmin(req);
  const b = await readJson(req);
  const valid =
    b && typeof b.sku === 'string' && b.sku && typeof b.name === 'string' &&
    Number.isInteger(b.price_minor) && b.price_minor >= 0 && Number.isInteger(b.stock) && b.stock >= 0;
  if (!valid) return err(422, 'INVALID_PRODUCT');
  const limit = b.max_per_customer ?? null;
  if (limit !== null && !(Number.isInteger(limit) && limit >= 1)) return err(422, 'INVALID_PRODUCT');
  const { rows } = await pool.query(
    'INSERT INTO products (sku, name, price_minor, stock, max_per_customer) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (sku) DO NOTHING RETURNING *',
    [b.sku, b.name, b.price_minor, b.stock, limit],
  );
  if (!rows.length) return err(409, 'SKU_EXISTS');
  return json(productView(rows[0]), 201);
});

export const getProduct = handle(async (req: Request, sku: string) => {
  await ready();
  if (!(await authenticate(req))) return err(401, 'UNAUTHORIZED');
  const { rows } = await pool.query('SELECT * FROM products WHERE sku = $1', [sku]);
  return rows.length ? json(productView(rows[0])) : err(404, 'NOT_FOUND');
});

export const createCustomer = handle(async (req: Request) => {
  await ready();
  await requireAdmin(req);
  const b = await readJson(req);
  if (!b || typeof b.email !== 'string' || typeof b.name !== 'string') return err(422, 'INVALID_CUSTOMER');
  const apiKey = randomBytes(24).toString('hex');
  const { rows } = await pool.query(
    'INSERT INTO customers (email, name, api_key) VALUES ($1, $2, $3) RETURNING id, email, name, api_key',
    [b.email, b.name, apiKey],
  );
  return json(rows[0], 201);
});

// Asks the provider for the charge of an order. The provider answers a repeated order id with the same charge, so asking
// again never charges twice. False when there was no answer: the order stays pending and the charge is still owed.
async function requestCharge(order: { id: number; total_minor: number }): Promise<boolean> {
  try {
    const res = await fetch(`${process.env.PSP_URL}/charges`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': String(order.id) },
      body: JSON.stringify({ order_id: order.id, amount_minor: order.total_minor }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`the provider answered ${res.status}`);
    const charge = await res.json();
    await pool.query('UPDATE orders SET charge_id = $1 WHERE id = $2', [charge.charge_id, order.id]);
    return true;
  } catch (e) {
    console.error(`charge of order ${order.id} not requested`, e);
    return false;
  }
}

export const checkout = handle(async (req: Request) => {
  await ready();
  const customerId = await requireCustomer(req);
  const key = req.headers.get('idempotency-key');
  if (!key) return err(400, 'IDEMPOTENCY_KEY_REQUIRED');
  const body = await readJson(req);
  const lines = parseCart(body);
  if (!lines) return err(422, 'INVALID_CART');
  const requestHash = canonical(body);

  const outcome = await tx(async (c) => {
    const claimed = await c.query(
      `INSERT INTO idempotency_keys (customer_id, key, request_hash) VALUES ($1, $2, $3)
       ON CONFLICT DO NOTHING RETURNING key`,
      [customerId, key, requestHash],
    );
    if (!claimed.rowCount) {
      const { rows } = await c.query(
        'SELECT request_hash, response_status, response_body FROM idempotency_keys WHERE customer_id = $1 AND key = $2 FOR UPDATE',
        [customerId, key],
      );
      const prior = rows[0];
      if (!prior) throw new HttpError(409, 'IDEMPOTENCY_RETRY');
      if (prior.request_hash !== requestHash) throw new HttpError(422, 'IDEMPOTENCY_CONFLICT');
      if (prior.response_status == null) throw new HttpError(409, 'IDEMPOTENCY_IN_PROGRESS');
      return { status: prior.response_status as number, body: JSON.parse(prior.response_body) };
    }

    const skus = lines.map((l) => l.sku);
    const { rows: products } = await c.query('SELECT sku, price_minor, max_per_customer FROM products WHERE sku = ANY($1::text[]) ORDER BY sku FOR UPDATE', [skus]);
    if (products.length !== lines.length) throw new HttpError(422, 'INVALID_CART');
    const price = new Map<string, number>(products.map((p: any) => [p.sku, p.price_minor]));

    const limited = products.filter((p: any) => p.max_per_customer !== null);
    if (limited.length) {
      // Checkouts of one customer wait for each other here, so none of them counts units another is still buying.
      await c.query('SELECT 1 FROM customers WHERE id = $1 FOR UPDATE', [customerId]);
      const { rows: bought } = await c.query(
        `SELECT i.sku, SUM(i.qty)::bigint AS units FROM order_items i JOIN orders o ON o.id = i.order_id
         WHERE o.customer_id = $1 AND o.status IN ('pending', 'paid', 'refunded') AND i.sku = ANY($2::text[]) GROUP BY i.sku`,
        [customerId, limited.map((p: any) => p.sku)],
      );
      const units = new Map<string, number>(bought.map((b: any) => [b.sku, b.units]));
      const qty = new Map(lines.map((l) => [l.sku, l.qty]));
      if (limited.some((p: any) => (units.get(p.sku) ?? 0) + qty.get(p.sku)! > p.max_per_customer)) throw new HttpError(409, 'LIMIT_EXCEEDED');
    }

    for (const line of lines) {
      const r = await c.query('UPDATE products SET stock = stock - $1 WHERE sku = $2 AND stock >= $1', [line.qty, line.sku]);
      if (r.rowCount !== 1) throw new HttpError(409, 'OUT_OF_STOCK');
    }

    const subtotal = lines.reduce((sum, l) => sum + price.get(l.sku)! * l.qty, 0);
    const paid = await c.query("SELECT 1 FROM orders WHERE customer_id = $1 AND status IN ('paid', 'refunded') LIMIT 1", [customerId]);
    const discount = computeDiscount(subtotal, paid.rowCount === 0);
    const total = subtotal - discount;

    const { rows: orderRows } = await c.query(
      `INSERT INTO orders (customer_id, status, subtotal_minor, discount_minor, total_minor)
       VALUES ($1, 'pending', $2, $3, $4) RETURNING id`,
      [customerId, subtotal, discount, total],
    );
    const orderId = orderRows[0].id;
    for (const l of lines) {
      await c.query('INSERT INTO order_items (order_id, sku, qty, unit_price_minor) VALUES ($1, $2, $3, $4)', [
        orderId, l.sku, l.qty, price.get(l.sku),
      ]);
    }
    const response = { order_id: orderId, status: 'pending', subtotal_minor: subtotal, discount_minor: discount, total_minor: total };
    await c.query(
      'UPDATE idempotency_keys SET response_status = 201, response_body = $3 WHERE customer_id = $1 AND key = $2',
      [customerId, key, JSON.stringify(response)],
    );
    return { status: 201, body: response };
  });

  // A repeated purchase asks for the charge that an earlier one could not. An order without its charge is never reported as
  // accepted: the caller gets a 502 and sends the same key again.
  const { rows } = await pool.query("SELECT id, total_minor FROM orders WHERE id = $1 AND status = 'pending' AND charge_id IS NULL", [outcome.body.order_id]);
  if (rows.length && !(await requestCharge(rows[0]))) return err(502, 'PAYMENT_PROVIDER_UNAVAILABLE');
  return json(outcome.body, outcome.status);
});

export const getOrder = handle(async (req: Request, id: string) => {
  await ready();
  const caller = await authenticate(req);
  if (!caller) return err(401, 'UNAUTHORIZED');
  if (!isDigits(id)) return err(404, 'NOT_FOUND');
  const { rows } = await pool.query('SELECT * FROM orders WHERE id = $1', [id]);
  const o = rows[0];
  if (!o || (caller.role === 'customer' && o.customer_id !== caller.id)) return err(404, 'NOT_FOUND');
  return json(orderView(o));
});

export const cancelOrder = handle(async (req: Request, id: string) => {
  await ready();
  const caller = await authenticate(req);
  if (!caller) return err(401, 'UNAUTHORIZED');
  if (!isDigits(id)) return err(404, 'NOT_FOUND');
  return tx(async (c) => {
    const { rows } = await c.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [id]);
    const o = rows[0];
    if (!o || (caller.role === 'customer' && o.customer_id !== caller.id)) throw new HttpError(404, 'NOT_FOUND');
    if (o.status === 'cancelled') return json(orderView(o));
    if (o.status !== 'pending') throw new HttpError(409, 'ORDER_NOT_CANCELLABLE');
    await c.query("UPDATE orders SET status = 'cancelled' WHERE id = $1", [o.id]);
    await giveStockBack(c, o.id);
    return json(orderView({ ...o, status: 'cancelled' }));
  });
});

export const paymentsWebhook = handle(async (req: Request) => {
  await ready();
  const raw = await req.text();
  const ts = req.headers.get('x-timestamp') || '';
  const signature = req.headers.get('x-signature') || '';
  if (!verifyWebhook(raw, ts, signature, process.env.WEBHOOK_SECRET || '', Date.now() / 1000)) {
    return err(401, 'INVALID_SIGNATURE');
  }
  let event: any;
  try {
    event = JSON.parse(raw);
  } catch {
    return err(400, 'INVALID_JSON');
  }
  if (!event || typeof event.id !== 'string' || !['charge.succeeded', 'charge.failed', 'charge.refunded'].includes(event.type)) {
    return err(400, 'INVALID_EVENT');
  }

  return tx(async (c) => {
    const fresh = await c.query('INSERT INTO webhook_events (id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING id', [event.id]);
    if (!fresh.rowCount) return json({ ok: true, duplicate: true });
    if (!isDigits(event.order_id)) throw new HttpError(404, 'NOT_FOUND');
    const { rows } = await c.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [String(event.order_id)]);
    const order = rows[0];
    if (!order) throw new HttpError(404, 'NOT_FOUND');
    if (event.type === 'charge.refunded') {
      if (order.status !== 'paid') return json({ ok: true, ignored: true });
      const amount = event.amount_minor;
      const refunded = order.refunded_minor + amount;
      if (!Number.isInteger(amount) || amount < 1 || refunded > order.total_minor) throw new HttpError(422, 'INVALID_REFUND');
      await c.query('UPDATE orders SET refunded_minor = $2, status = $3 WHERE id = $1', [order.id, refunded, refunded === order.total_minor ? 'refunded' : 'paid']);
      for (const [account, side] of [['refunds', 'debit'], ['psp_receivable', 'credit']]) {
        await c.query('INSERT INTO ledger_entries (tx_id, account, side, amount_minor) VALUES ($1, $2, $3, $4)', [`refund-${event.id}`, account, side, amount]);
      }
      return json({ ok: true });
    }
    const action = decideWebhook(order.status, order.total_minor, event.type, event.amount_minor);
    if (action === 'ignore') {
      console.warn(`event ${event.id} (${event.type}) ignored: order ${order.id} is ${order.status}`);
      return json({ ok: true, ignored: true });
    }
    if (action === 'amount_mismatch') throw new HttpError(422, 'AMOUNT_MISMATCH');

    if (action === 'mark_paid') {
      await c.query("UPDATE orders SET status = 'paid' WHERE id = $1", [order.id]);
      const txId = `order-${order.id}-paid`;
      for (const entry of ledgerEntries(order.subtotal_minor, order.discount_minor, order.total_minor)) {
        await c.query('INSERT INTO ledger_entries (tx_id, account, side, amount_minor) VALUES ($1, $2, $3, $4)', [
          txId, entry.account, entry.side, entry.amount_minor,
        ]);
      }
    } else {
      await c.query("UPDATE orders SET status = 'failed' WHERE id = $1", [order.id]);
      await giveStockBack(c, order.id);
    }
    return json({ ok: true });
  });
});

export const ledgerSummary = handle(async (req: Request) => {
  await ready();
  await requireAdmin(req);
  const { rows } = await pool.query(`
    SELECT
      COALESCE(SUM(amount_minor) FILTER (WHERE side = 'debit'), 0)::bigint AS debits_minor,
      COALESCE(SUM(amount_minor) FILTER (WHERE side = 'credit'), 0)::bigint AS credits_minor,
      COALESCE(SUM(amount_minor) FILTER (WHERE side = 'credit' AND account = 'sales'), 0)::bigint AS sales_minor,
      COALESCE(SUM(amount_minor) FILTER (WHERE side = 'debit' AND account = 'discounts_given'), 0)::bigint AS discounts_minor,
      COALESCE(SUM(amount_minor) FILTER (WHERE side = 'debit' AND account = 'refunds'), 0)::bigint AS refunds_minor
    FROM ledger_entries`);
  return json(rows[0]);
});
