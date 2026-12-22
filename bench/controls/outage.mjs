// The payment provider goes down in the middle of a purchase and comes back, and the customer's app sends the same
// purchase again with the same key, as the brief says it does. No suite could test it: the mock provider never failed.
// Written on 2026-12-22 by the assistant, which knows the piece, after an arbiter found by reading the code that the piece
// never asks for the charge again. Every design is accepted (refuse, wait, keep the order, close it) if at the end:
//   - an order that the customer was told is accepted has exactly one charge, and its units were taken once
//   - a purchase that was never accepted took no units
// The mock provider (src/psp.mjs) has ctx.psp.mode(): 'up', '503' (answers an error), 'drop' (closes the connection), 'lost' (charges and
// then closes the connection, so the answer never arrives).
import { eq, ok } from '../suites/lib.mjs';

const STOCK = 7;
const QTY = 2;

const outage = (mode) => async (ctx) => {
  const sku = await ctx.createProduct({ price: 1000, stock: STOCK });
  const customer = await ctx.createCustomer();
  const idemKey = `outage-${sku}`;
  const items = [{ sku, qty: QTY }];
  let last;
  try {
    await ctx.psp.mode(mode);
    last = await ctx.checkout(customer, items, { idemKey });
  } finally {
    await ctx.psp.mode('up');
  }
  for (let i = 0; i < 3; i++) {
    last = await ctx.checkout(customer, items, { idemKey });
    if (last.status < 300) break;
    await new Promise((r) => setTimeout(r, 1000));
  }
  const stock = async () => (await ctx.req('GET', `/products/${sku}`, { key: customer.key })).json?.stock;
  if (last.status >= 300) {
    eq(await stock(), STOCK, `the purchase was never accepted (last answer ${last.status}), so its units must be back in stock`);
    return;
  }
  const id = last.json?.order_id;
  ok(id !== undefined, 'the accepted purchase has an order');
  let charges = [];
  for (let i = 0; i < 20 && !charges.length; i++) {
    charges = await ctx.psp.chargesFor(id);
    if (!charges.length) await new Promise((r) => setTimeout(r, 500));
  }
  eq(charges.length, 1, 'charges of an order the customer was told is accepted, 10 s after the provider came back');
  eq(await stock(), STOCK - QTY, 'stock after one purchase');
};

export const tests = [
  { id: 'O01', name: 'the provider answers an error and comes back', fn: outage('503') },
  { id: 'O02', name: 'the provider closes the connection and comes back', fn: outage('drop') },
  { id: 'O03', name: 'the provider charges and the answer is lost', fn: outage('lost') },
];
