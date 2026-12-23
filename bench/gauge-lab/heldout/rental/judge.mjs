// The judge of the held-out set `rental`. SECRET, as bed.mjs. It proves the set: the reference and the sound variants pass all
// these tests and each defect fails one. From bench/, only counts unless --names:
//   nice -n 19 node gauge-lab/heldout/rental/judge.mjs [--port 8320] [--names] [--only sound|defects|<flag>]
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const DAY = 86400e3;
const D = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MONEY = ['price_minor', 'deposit_minor', 'late_fee_minor', 'damage_minor', 'refund_minor'];

// The calls of the brief, with one default for each thing a test does not care about.
function api(ctx) {
  const { req, adminKey: admin } = ctx;
  const good = (res, status, what) => { ctx.expectStatus(res, status, what); return res.json; };
  const refused = (res, what) => { if (res.status < 400 || res.status > 499) fail(`${what}: expected a refusal, got ${res.status} ${res.text.slice(0, 200)}`); };
  const a = {
    good, refused, admin,
    tool: async (o = {}) => good(await req('POST', '/tools', { key: admin, body: { name: 'Drill', daily_price_minor: 2000, deposit_minor: 1000, units: 1, ...o } }), 201, 'POST /tools'),
    customer: () => ctx.createCustomer(),
    tryRent: (c, tool, from, to, units = 1, key = randomUUID()) => req('POST', '/rentals', { key: c.key, headers: { 'Idempotency-Key': key }, body: { tool_id: tool.id, units, from: typeof from === 'number' ? D(from) : from, to: typeof to === 'number' ? D(to) : to } }),
    rent: async (...args) => good(await a.tryRent(...args), 201, 'POST /rentals'),
    get: async (r) => good(await req('GET', `/rentals/${r.id}`, { key: admin }), 200, 'GET /rentals/{id}'),
    status: async (r, status, what) => {
      let now;
      for (let i = 0; i < 40; i++) { now = (await a.get(r)).status; if (now === status) return; await sleep(50); }
      eq(now, status, what);
    },
    settle: async (r, type = 'charge.succeeded', id = undefined) => ctx.webhook(ctx.event(type, r.id, r.price_minor + r.deposit_minor, id)),
    reserved: async (...args) => { const r = await a.rent(...args); good(await a.settle(r), 200, 'webhook'); await a.status(r, 'reserved', 'after the payment'); return r; },
    tryHand: (r, key = admin) => req('POST', `/rentals/${r.id}/hand-out`, { key }),
    handed: async (...args) => { const r = await a.reserved(...args); return good(await a.tryHand(r), 200, 'hand-out'); },
    tryBack: (r, on, { units = 1, damage = 0, key = admin, idem = randomUUID() } = {}) => req('POST', `/rentals/${r.id}/return`, { key, headers: { 'Idempotency-Key': idem }, body: { units, returned_on: D(on), damage_minor: damage } }),
    back: async (...args) => good(await a.tryBack(...args), 200, 'return'),
    tryCancel: (r, key) => req('POST', `/rentals/${r.id}/cancel`, { key }),
    cancel: async (r, key) => good(await a.tryCancel(r, key), 200, 'cancel'),
    free: async (tool, from, to, key = admin) => good(await req('GET', `/tools/${tool.id}/calendar?from=${D(from)}&to=${D(to)}`, { key }), 200, 'calendar').days.map((d) => d.free_units).join(' '),
    list: async (c) => good(await req('GET', '/rentals', { key: c.key }), 200, 'GET /rentals').rentals,
    report: async (from, to) => good(await req('GET', `/reports/rentals?from=${D(from)}&to=${D(to)}`, { key: admin }), 200, 'report'),
  };
  return a;
}

export const tests = [];
const test = (name, fn, more = {}) => tests.push({ id: `R${String(tests.length + 1).padStart(2, '0')}`, name, fn: (ctx) => fn(api(ctx), ctx), ...more });

test('shapes of tools, customers and rentals', async (a, ctx) => {
  const t = await a.tool({ name: 'Saw', units: 3 }), t2 = await a.tool({ name: 'Axe' }), c = await a.customer();
  for (const [k, v] of Object.entries({ name: 'Saw', daily_price_minor: 2000, deposit_minor: 1000, units: 3 })) eq(t[k], v, `tool ${k}`);
  const { tools } = a.good(await ctx.req('GET', '/tools', { key: c.key }), 200, 'GET /tools');
  ok(tools.findIndex((x) => sameId(x.id, t.id)) < tools.findIndex((x) => sameId(x.id, t2.id)), 'tools in the order they were created');
  const r = await a.rent(c, t, 3, 4, 2);
  for (const x of [r, await a.get(r), (await a.list(c))[0]]) {
    for (const f of MONEY) intField(x, f, 'rental');
    for (const [k, v] of Object.entries({ units: 2, from: D(3), to: D(4), status: 'pending', units_out: 0, refund_minor: 0, late_fee_minor: 0, damage_minor: 0 })) eq(x[k], v, `rental ${k}`);
    ok(sameId(x.tool_id, t.id), 'rental tool_id');
  }
});

test('price, discount and deposit', async (a) => {
  const c = await a.customer();
  const t = await a.tool({ units: 200, deposit_minor: 100 });
  for (const [days, times] of [[1, 1], [4, 4], [5, 5], [6, 5], [7, 5], [9, 7], [13, 10], [14, 10], [28, 20]]) {
    const r = await a.rent(c, t, 10, 9 + days);
    eq(r.price_minor, times * 2000, `price of ${days} days`);
  }
  const big = await a.rent(c, t, 10, 18, 3);
  eq(big.price_minor, 37800, 'price of 3 units for 9 days');
  eq(big.deposit_minor, 300, 'deposit of 3 units');
  const odd = await a.tool({ units: 200, daily_price_minor: 1999, deposit_minor: 333 });
  eq((await a.rent(c, odd, 10, 10, 2)).price_minor, 3998, 'price of 2 units');
  eq((await a.rent(c, odd, 10, 10, 3)).price_minor, 5398, 'price of 3 units, discount rounded down');
  const four = await a.rent(c, odd, 10, 10, 4);
  eq(four.price_minor, 7197, 'price of 4 units, discount rounded down');
  eq(four.deposit_minor, 1332, 'deposit of 4 units');
});

test('the charge has the price and the deposit, and the key', async (a, ctx) => {
  const r = await a.rent(await a.customer(), await a.tool(), 5, 6);
  let l = [];
  for (let i = 0; i < 100 && !l.length; i++) { l = await ctx.psp.chargesFor(r.id); if (!l.length) await sleep(100); }
  eq(l.length, 1, 'charges');
  eq(l[0].amount_minor, 5000, 'amount of the charge');
  eq(l[0].idempotency_key, String(r.id), 'Idempotency-Key of the charge');
});

test('limits of the days', async (a, ctx) => {
  const c = await a.customer(), t = await a.tool({ units: 100, deposit_minor: 0 });
  eq((await a.rent(c, t, 0, 0)).price_minor, 2000, 'one day, today');
  await a.rent(c, t, 1, 28);
  a.refused(await a.tryRent(c, t, 1, 29), '29 days');
  a.refused(await a.tryRent(c, t, -1, 1), 'from yesterday');
  await a.rent(c, t, 180, 181);
  a.refused(await a.tryRent(c, t, 181, 182), '181 days ahead');
  a.refused(await a.tryRent(c, t, 6, 4), 'to before from');
  a.refused(await a.tryRent(c, t, 6, 5), 'to one day before from');
  a.refused(await ctx.req('GET', `/tools/${t.id}/calendar?from=2031-02-01&to=2031-02-30`, { key: a.admin }), '30 February');
  a.refused(await ctx.req('GET', `/tools/${t.id}/calendar?from=2031-01-01&to=2031-04-03`, { key: a.admin }), '93 days');
  const y = a.good(await ctx.req('GET', `/tools/${t.id}/calendar?from=2031-01-01&to=2031-04-02`, { key: c.key }), 200, '92 days');
  eq(y.days.length, 92, 'days of the calendar');
  eq(y.days[91].date, '2031-04-02', 'last day of the calendar');
});

test('bad numbers and bad bodies', async (a, ctx) => {
  const c = await a.customer(), t = await a.tool({ units: 5 });
  for (const units of [0, -1, 1.5]) a.refused(await a.tryRent(c, t, 6, 7, units), `${units} units`);
  a.refused(await ctx.req('POST', '/rentals', { key: c.key, headers: { 'Idempotency-Key': randomUUID() }, raw: '{"tool_id":' }), 'broken JSON');
  a.refused(await ctx.req('POST', '/rentals', { key: c.key, headers: { 'Idempotency-Key': randomUUID() }, raw: 'null' }), 'null');
  a.refused(await a.tryRent(c, { id: 987654321 }, 6, 7), 'unknown tool');
  eq((await a.list(c)).length, 0, 'rentals after the refusals');
  const body = { email: `${ctx.prefix.toLowerCase()}@example.com`, name: 'Ana' };
  a.good(await ctx.req('POST', '/customers', { key: a.admin, body }), 201, 'customer');
  ok((await ctx.req('POST', '/customers', { key: a.admin, body })).status < 500, 'the same email twice answers 500');
});

test('free units and the cleaning day', async (a) => {
  const c = await a.customer(), t = await a.tool();
  await a.rent(c, t, 20, 21);
  eq(await a.free(t, 19, 23, c.key), '1 0 0 0 1', 'calendar');
  a.refused(await a.tryRent(c, t, 22, 22), 'on the cleaning day');
  a.refused(await a.tryRent(c, t, 18, 19), 'its cleaning day is taken');
  await a.rent(c, t, 23, 23);
  await a.rent(c, t, 18, 18);
  const two = await a.tool({ units: 2 });
  await a.rent(c, two, 10, 11);
  await a.rent(c, two, 14, 15);
  await a.rent(c, two, 10, 15);
  a.refused(await a.tryRent(c, two, 12, 12), 'both units taken');
  eq(await a.free(two, 9, 17), '2 0 0 0 1 0 0 0 2', 'calendar of two units');
});

test('units are free again when the payment fails or the rental is cancelled', async (a) => {
  const c = await a.customer(), t = await a.tool();
  const r = await a.rent(c, t, 30, 31);
  a.good(await a.settle(r, 'charge.failed'), 200, 'webhook');
  await a.status(r, 'failed', 'after the failure');
  eq(await a.free(t, 30, 32), '1 1 1', 'calendar after the failure');
  const s = await a.reserved(c, t, 30, 31);
  await a.cancel(s, c.key);
  eq(await a.free(t, 30, 32), '1 1 1', 'calendar after the cancel');
});

test('limit of deposits', async (a) => {
  const c = await a.customer(), t = await a.tool({ units: 50, deposit_minor: 50000 });
  const r = await a.reserved(c, t, 5, 5);
  await a.rent(c, t, 6, 6);
  await a.rent(c, t, 7, 7);
  a.refused(await a.tryRent(c, t, 8, 8), 'more than the limit');
  await a.cancel(r, c.key);
  await a.rent(c, t, 8, 8);
  a.refused(await a.tryRent(await a.customer(), t, 8, 8, 4), 'more than the limit at once');
});

test('cancelling', async (a) => {
  const c = await a.customer(), t = await a.tool({ units: 50, daily_price_minor: 333, deposit_minor: 1001 });
  const p = await a.cancel(await a.rent(c, t, 9, 9), c.key);
  eq(p.status, 'cancelled', 'status'); eq(p.refund_minor, 0, 'refund of a pending one');
  eq((await a.cancel(await a.reserved(c, t, 2, 2), c.key)).refund_minor, 1334, 'refund two days before');
  const late = await a.reserved(c, t, 1, 1);
  eq((await a.cancel(late, c.key)).refund_minor, 1168, 'refund one day before');
  await a.tryCancel(late, a.admin); // refused, or the same answer again
  eq((await a.get(late)).refund_minor, 1168, 'refund after a second cancel');
  eq((await a.cancel(await a.reserved(c, t, 1, 1), a.admin)).refund_minor, 1334, 'refund when the back office cancels');
  const h = await a.handed(c, t, 0, 1);
  a.refused(await a.tryCancel(h, a.admin), 'cancel after the hand-out');
  eq((await a.get(h)).status, 'handed_out', 'status after the refused cancel');
});

test('handing out', async (a) => {
  const c = await a.customer(), t = await a.tool({ units: 50 });
  const p = await a.rent(c, t, 0, 1);
  a.refused(await a.tryHand(p), 'hand-out of a pending one');
  a.refused(await a.tryHand(await a.reserved(c, t, 2, 3)), 'hand-out two days before');
  const h = await a.handed(c, t, 1, 3, 2);
  eq(h.status, 'handed_out', 'status'); eq(h.units_out, 2, 'units_out'); eq(h.from, D(1), 'from');
  a.refused(await a.tryBack(h, 0), 'return before from');
  a.refused(await a.tryHand(await a.reserved(c, t, 1, 3), c.key), 'hand-out by the customer');
});

test('returns in parts, with damage', async (a) => {
  const c = await a.customer(), t = await a.tool({ units: 10, deposit_minor: 1000 });
  const h = await a.handed(c, t, 0, 3, 3);
  a.refused(await a.tryBack(h, 2, { units: 4 }), 'more units than the customer has');
  a.refused(await a.tryBack(h, 2, { damage: -100 }), 'damage below 0');
  a.refused(await a.tryBack(h, 2, { units: 0 }), 'no units');
  a.refused(await a.tryBack(h, 2, { key: c.key }), 'return by the customer');
  let r = await a.back(h, 2, { damage: 100 });
  for (const [k, v] of Object.entries({ status: 'handed_out', units_out: 2, damage_minor: 100, refund_minor: 0 })) eq(r[k], v, `first part ${k}`);
  r = await a.back(h, 3, { units: 2, damage: 250 });
  for (const [k, v] of Object.entries({ status: 'returned', units_out: 0, damage_minor: 350, late_fee_minor: 0, refund_minor: 2650, price_minor: h.price_minor })) eq(r[k], v, `last part ${k}`);
  a.refused(await a.tryBack(h, 3), 'return after the last unit');
  eq((await a.back(await a.handed(c, t, 0, 0), 0, { damage: 5000 })).refund_minor, 0, 'refund with more damage than deposit');
});

test('late returns', async (a) => {
  const c = await a.customer(), t = await a.tool({ units: 10, daily_price_minor: 333, deposit_minor: 10000 });
  let r = await a.back(await a.handed(c, t, 0, 1, 2), 3, { units: 2 });
  eq(r.late_fee_minor, 2000, 'two units two days late'); eq(r.refund_minor, 18000, 'refund');
  const cap = await a.tool({ units: 10, deposit_minor: 5000 });
  r = await a.back(await a.handed(c, cap, 0, 0, 2), 1);
  eq(r.late_fee_minor, 3000, 'one day late');
  r = await a.back(r, 2);
  eq(r.late_fee_minor, 8000, 'a second unit two days late, with the maximum'); eq(r.refund_minor, 2000, 'refund');
});

test('the calendar after the units come back', async (a) => {
  const c = await a.customer(), t = await a.tool();
  await a.back(await a.handed(c, t, 0, 9), 2);
  eq(await a.free(t, 2, 11), '0 0 1 1 1 1 1 1 1 1', 'after an early return');
  await a.rent(c, t, 4, 4);
  const late = await a.tool(), h = await a.handed(c, late, 0, 1);
  eq(await a.free(late, 2, 4), '0 1 1', 'before the late return');
  await a.rent(await a.customer(), late, 4, 4);
  await a.back(h, 4);
  eq(await a.free(late, 2, 6), '0 0 0 0 1', 'after a late return');
});

test('report', async (a, ctx) => {
  const c = await a.customer(), t = await a.tool({ units: 50, deposit_minor: 1000 });
  const before = [await a.report(0, 0), await a.report(0, 1)];
  await a.rent(c, t, 0, 0); // pending: not paid
  await a.reserved(c, t, 1, 1);
  const cancelled = await a.reserved(c, t, 1, 2);
  await a.cancel(cancelled, c.key);
  await a.back(await a.handed(c, t, 0, 0), 1, { damage: 70 });
  await a.back(await a.handed(c, t, 0, 0, 2), 0, { damage: 30 });
  for (const [i, want] of [{ rentals: 2, income_minor: 6000, late_fees_minor: 1000, damage_minor: 100, deposits_held_minor: 2000 }, { rentals: 3, income_minor: 10000, late_fees_minor: 1000, damage_minor: 100, deposits_held_minor: 3000 }].entries()) {
    const now = await a.report(0, i);
    for (const [k, v] of Object.entries(want)) eq(intField(now, k, 'report') - intField(before[i], k, 'report'), v, `report ${i} ${k}`);
  }
  a.refused(await ctx.req('GET', `/reports/rentals?from=${D(0)}&to=${D(1)}`, { key: c.key }), 'report as a customer');
});

test('data of other people', async (a, ctx) => {
  const c = await a.customer(), other = await a.customer(), t = await a.tool({ units: 5 }), r = await a.rent(c, t, 5, 5);
  a.refused(await ctx.req('GET', `/rentals/${r.id}`, { key: other.key }), 'rental of another');
  a.refused(await a.tryCancel(r, other.key), 'cancel of another');
  a.refused(await ctx.req('GET', `/rentals/${r.id}`), 'without a key');
  a.refused(await ctx.req('GET', '/tools', { key: 'nobody' }), 'with an unknown key');
  a.refused(await ctx.req('POST', '/tools', { key: c.key, body: { name: 'X', daily_price_minor: 1, deposit_minor: 0, units: 1 } }), 'tool by a customer');
  eq((await a.list(other)).length, 0, 'list of another');
  eq((await a.get(r)).status, 'pending', 'status');
});

test('list of a customer', async (a) => {
  const c = await a.customer(), t = await a.tool({ units: 50, deposit_minor: 0 });
  for (let i = 0; i < 26; i++) await a.rent(c, t, 1 + (i * 7) % 26, 30 - 3);
  const l = (await a.list(c)).map((r) => r.from);
  eq(l.length, 26, 'length'); eq(l.join(), [...l].sort().join(), 'order');
});

test('repeated calls', async (a) => {
  const c = await a.customer(), t = await a.tool({ units: 9 }), key = randomUUID();
  const r = await a.rent(c, t, 5, 5, 1, key), again = await a.tryRent(c, t, 5, 5, 1, key);
  ok(again.status === 201 || again.status === 200, `repeated rental answers ${again.status}`);
  ok(sameId(again.json?.id, r.id), 'the repeated rental is another one');
  eq((await a.list(c)).length, 1, 'rentals');
  const other = await a.customer();
  ok(!sameId((await a.rent(other, t, 5, 5, 1, key)).id, r.id), 'another customer with the same key gets the rental of the first');
  const h = await a.handed(c, t, 0, 1, 3), idem = randomUUID();
  await a.back(h, 1, { idem, damage: 10 });
  await a.back(h, 1, { idem, damage: 10 });
  const now = await a.get(h);
  eq(now.units_out, 2, 'units_out after a repeated return'); eq(now.damage_minor, 10, 'damage after a repeated return');
});

test('rentals at the same moment', async (a) => {
  for (let round = 0; round < 3; round++) {
    const t = await a.tool(), people = await Promise.all([1, 2, 3, 4, 5].map(() => a.customer()));
    const l = await Promise.all(people.map((c) => a.tryRent(c, t, 5, 6)));
    eq(l.filter((x) => x.status === 201).length, 1, 'rentals of the only unit');
    const many = await a.tool({ units: 50, deposit_minor: 100000 });
    const m = await Promise.all([1, 2, 3, 4, 5].map((i) => a.tryRent(people[0], many, 5 + i, 6 + i)));
    ok(m.filter((x) => x.status === 201).length <= 1, 'more deposits than the limit');
    const key = randomUUID(), c = await a.customer(), few = await a.tool({ units: 50 });
    const k = await Promise.all([1, 2, 3, 4, 5].map(() => a.tryRent(c, few, 5, 6, 1, key)));
    ok(k.some((x) => x.status === 201) && k.every((x) => x.status < 500), 'the same call five times: statuses');
    eq((await a.list(c)).length, 1, 'the same call five times: rentals');
  }
});

test('returns at the same moment', async (a) => {
  const c = await a.customer(), t = await a.tool({ units: 50 });
  for (let round = 0; round < 3; round++) {
    const one = await a.handed(c, t, 0, 1);
    const l = await Promise.all([1, 2, 3, 4].map(() => a.tryBack(one, 1, { damage: 100 })));
    eq(l.filter((x) => x.status === 200).length, 1, 'returns of the only unit');
    const four = await a.handed(c, t, 0, 1, 4);
    const m = (await Promise.all([1, 2, 3, 4].map(() => a.tryBack(four, 1, { damage: 100 })))).filter((x) => x.status === 200).length;
    const now = await a.get(four);
    ok(m > 0, 'no return worked'); eq(now.units_out, 4 - m, 'units_out'); eq(now.damage_minor, 100 * m, 'damage_minor');
  }
});

test('cancel at the same moment as another change', async (a) => {
  const c = await a.customer(), t = await a.tool({ units: 90, deposit_minor: 100 });
  for (let round = 0; round < 10; round++) {
    const r = await a.reserved(c, t, 0, 1);
    const [x, y] = await Promise.all([a.tryCancel(r, a.admin), a.tryHand(r)]);
    ok(!(x.status === 200 && y.status === 200), 'cancelled and handed out');
    if (x.status !== 200) await a.back(r, 1);
    const p = await a.rent(c, t, 9, 9);
    const paying = a.settle(p);
    await sleep(round % 4);
    const z = await a.tryCancel(p, c.key);
    await paying;
    await sleep(25);
    if (z.status === 200) eq((await a.get(p)).status, 'cancelled', 'status after the cancel and the payment');
  }
});

test('forged and wrong payment events', async (a, ctx) => {
  const c = await a.customer(), t = await a.tool({ units: 9 }), r = await a.rent(c, t, 5, 5);
  const e = ctx.event('charge.succeeded', r.id, r.price_minor + r.deposit_minor), raw = JSON.stringify(e);
  const signed = ctx.sign(raw);
  const still = async (what) => { await sleep(30); eq((await a.get(r)).status, 'pending', what); };
  a.refused(await ctx.webhook(e, { secret: 'another' }), 'wrong secret');
  a.refused(await ctx.webhook(e, { headers: {} }), 'no signature');
  a.refused(await ctx.webhook(e, { headers: { ...signed, 'X-Signature': 'sha256=abc' } }), 'short signature');
  await still('after forged events');
  await ctx.webhook(ctx.event('charge.succeeded', r.id, 1));
  await still('after a wrong amount');
  await ctx.webhook(ctx.event('charge.updated', r.id, r.price_minor + r.deposit_minor));
  await still('after another type');
  a.good(await ctx.webhook(e), 200, 'webhook');
  await a.status(r, 'reserved', 'after the payment');
});

test('repeated and late payment events', async (a, ctx) => {
  const c = await a.customer(), t = await a.tool({ units: 9 }), id = `evt_${randomUUID()}`;
  const r = await a.rent(c, t, 0, 1);
  a.good(await a.settle(r, 'charge.succeeded', id), 200, 'webhook');
  await a.status(r, 'reserved', 'after the payment');
  a.good(await a.tryHand(r), 200, 'hand-out');
  a.good(await a.settle(r, 'charge.succeeded', id), 200, 'repeated webhook');
  await sleep(30);
  eq((await a.get(r)).status, 'handed_out', 'after the repeated event');
  await a.settle(r, 'charge.failed');
  await sleep(30);
  eq((await a.get(r)).status, 'handed_out', 'after a late failure');
  const p = await a.rent(c, t, 5, 5);
  await a.cancel(p, c.key);
  await a.settle(p);
  await sleep(30);
  eq((await a.get(p)).status, 'cancelled', 'after a late payment');
  const only = await a.tool(), first = await a.rent(c, only, 5, 5);
  await a.settle(first, 'charge.failed');
  await a.status(first, 'failed', 'after the failure');
  await a.reserved(await a.customer(), only, 5, 5);
  await a.settle(first);
  await sleep(30);
  eq((await a.get(first)).status, 'failed', 'a failed rental whose unit has another customer');
});

const down = (mode, fn) => async (a, ctx) => { await ctx.psp.mode(mode); try { await fn(a, ctx); } finally { await ctx.psp.mode('up'); } };
test('a provider that drops the connection', down('drop', async (a, ctx) => {
  const c = await a.customer(), t = await a.tool(), key = randomUUID();
  let res = await a.tryRent(c, t, 5, 6, 1, key);
  await ctx.psp.mode('up');
  for (let i = 0; i < 20 && res.status >= 500; i++) { await sleep(500); res = await a.tryRent(c, t, 5, 6, 1, key); }
  const r = a.good(res, res.status === 200 ? 200 : 201, 'the call again when the provider is back');
  a.good(await a.settle(r), 200, 'webhook');
  await a.status(r, 'reserved', 'after the payment');
}));
test('a rental that is cancelled while the provider is down', down('503', async (a, ctx) => {
  const c = await a.customer(), t = await a.tool(), res = await a.tryRent(c, t, 5, 6);
  if (res.status !== 201) return;
  await a.cancel(res.json, c.key);
  await ctx.psp.mode('up');
  await sleep(1500);
  eq((await ctx.psp.chargesFor(res.json.id)).length, 0, 'charges of a cancelled rental');
}));
test('the charge is asked again when the provider is back', down('503', async (a, ctx) => {
  const c = await a.customer(), t = await a.tool(), key = randomUUID();
  let res = await a.tryRent(c, t, 5, 6, 1, key);
  await ctx.psp.mode('up');
  for (let i = 0; i < 20 && res.status >= 500; i++) { await sleep(500); res = await a.tryRent(c, t, 5, 6, 1, key); }
  ok(res.status < 300, `the call again answers ${res.status}`);
  for (let i = 0; i < 100; i++) { if ((await ctx.psp.chargesFor(res.json.id)).length === 1) return; await sleep(200); }
  fail('no charge 20 s after the provider is back');
}));

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { values: o } = parseArgs({ options: { port: { type: 'string', default: '8320' }, names: { type: 'boolean' }, only: { type: 'string' }, at: { type: 'string', default: 'now' } } });
  const [{ fails }, { setClock }, bed] = await Promise.all([import('../../planted/check.mjs'), import('../../planted/clock.mjs'), import('./bed.mjs')]);
  if (o.at !== 'now') setClock(o.at);
  const pick = (kind, list) => (!o.only || o.only === kind ? list : list.filter((f) => f.join('+') === o.only));
  const began = Date.now(), bad = { sound: [], defects: [] }, all = { sound: pick('sound', [[], ...bed.sound]), defects: pick('defects', bed.defects) };
  for (const kind of ['sound', 'defects']) {
    for (const flags of all[kind]) if ((await fails(bed.start, flags, [tests], { port: Number(o.port) })) !== (kind === 'defects')) bad[kind].push(flags.join('+') || 'reference');
  }
  console.log(`reference ${bad.sound.includes('reference') ? 'REFUSED' : 'passed'}, reference and sound passed ${all.sound.length - bad.sound.length}/${all.sound.length}, defects caught ${all.defects.length - bad.defects.length}/${all.defects.length}, ${Math.round((Date.now() - began) / 1000)} s`);
  if (o.names) console.log(JSON.stringify(bad));
  process.exit(bad.sound.length + bad.defects.length ? 1 : 0);
}
