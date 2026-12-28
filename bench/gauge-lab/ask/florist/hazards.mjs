// The second exam of the flower shop: what no brief says and any sound service does. Black-box HTTP tests that look at the
// state at the end, read by the API. Where the brief leaves freedom every sound answer is accepted. Each test makes its own
// data, and none depends on the hour.
import { randomInt, randomBytes, randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const SEC = 1000, DAY = 86400000;
const day = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const word = () => randomBytes(5).toString('hex');
const later = (ms, act) => new Promise((r) => setTimeout(r, ms)).then(act);
async function sameDay(room = 120000) { const left = DAY - (Date.now() % DAY); if (left < room) await later(left + 1000, () => {}); }
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const works = (res, status, what) => { if (![status].flat().includes(res.status)) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 200)}`); return res.json; };
const good = (res) => res.status === 200 || res.status === 201;
// Of several calls at the same moment some can be refused, also with a "busy, try again" (503). No other failure is sound.
const calm = (all, what) => { for (const r of all) ok(good(r) || (r.status >= 400 && r.status < 500) || r.status === 503, `${what}: got ${r.status}`); return all.filter(good).map((r) => r.json); };

// ---- Calls
const call = (ctx, method, path, options) => ctx.req(method, path, { timeoutMs: 30 * SEC, ...options });
const shop = (ctx, method, path, body) => call(ctx, method, path, { key: ctx.adminKey, body });
const keyed = (ctx, path, key, body, idem = randomUUID()) => call(ctx, 'POST', path, { key, body, headers: { 'Idempotency-Key': idem } });
async function person(ctx, role = 'customer', name = `${ctx.prefix} ${word()}`) {
  const p = works(await shop(ctx, 'POST', '/people', { name, role }), 201, 'POST /people');
  ok(p?.id !== undefined && p.id !== null && typeof p.api_key === 'string' && p.api_key, 'POST /people: id and api_key are needed');
  return { id: p.id, key: p.api_key, name: p.name };
}
const flower = async (ctx, stock = 1000, name = `Rose ${word()}`) => works(await shop(ctx, 'POST', '/flowers', { name, stock }), 201, 'POST /flowers');
const stock = async (ctx, f) => works(await shop(ctx, 'GET', '/flowers'), 200, 'GET /flowers').flowers.find((x) => sameId(x.id, f.id))?.stock;
async function bouquet(ctx, price = 10000, stems, name = `Bunch ${word()}`) {
  stems ??= [[await flower(ctx), 1]];
  return works(await shop(ctx, 'POST', '/bouquets', { name, price_minor: price, stems: stems.map(([f, count]) => ({ flower_id: f.id, count })) }), 201, 'POST /bouquets');
}
const zone = async (ctx, fee = 5000) => works(await shop(ctx, 'POST', '/zones', { name: `Zone ${word()}`, fee_minor: fee }), 201, 'POST /zones');
const body = (b, { quantity = 1, date = day(3), z = null, message = null, recipient = 'Isatu', address, ...more } = {}) =>
  ({ items: [{ bouquet_id: b.id, quantity }], delivery_date: date, zone_id: z?.id ?? null, address: address ?? (z ? '4 Siaka Stevens Street' : null), recipient, message, ...more });
const tryOrder = (ctx, who, b, opts, idem) => keyed(ctx, '/orders', who.key, body(b, opts), idem);
const order = async (ctx, who, b, opts) => works(await tryOrder(ctx, who, b, opts), 201, 'POST /orders');
const tryShop = (ctx, c, b, opts, idem) => keyed(ctx, '/orders', ctx.adminKey, { customer_id: c.id, ...body(b, opts) }, idem);
const step = (ctx, who, o, action, b) => call(ctx, 'POST', `/orders/${o.id}/${action}`, { key: who?.key ?? ctx.adminKey, body: b });
const done = async (ctx, who, o, action, b) => works(await step(ctx, who, o, action, b), 200, action);
const see = async (ctx, o) => works(await shop(ctx, 'GET', `/orders/${o.id}`), 200, 'GET /orders/{id}');
const all_ = async (ctx, key = ctx.adminKey) => {
  const l = works(await call(ctx, 'GET', '/orders', { key }), 200, 'GET /orders')?.orders;
  ok(Array.isArray(l), '"orders" has to be a list');
  return l;
};
const pay = (ctx, o, amount_minor, idem, key = ctx.adminKey) => keyed(ctx, `/orders/${o.id}/payments`, key, { amount_minor }, idem);
const refund = (ctx, o, amount_minor, idem, key = ctx.adminKey) => keyed(ctx, `/orders/${o.id}/refunds`, key, { amount_minor }, idem);
const simple = async (ctx, price, opts) => { const c = await person(ctx), b = await bouquet(ctx, price); return { c, b, o: await order(ctx, c, b, opts) }; };
const make = async (ctx, v, o) => { await done(ctx, v, o, 'start'); await done(ctx, v, o, 'ready'); };
const ready = async (ctx) => {
  const c = await person(ctx), b = await bouquet(ctx), v = await person(ctx, 'florist');
  const o = works(await tryShop(ctx, c, b, { date: day(0), z: await zone(ctx) }), 201, 'an order by the shop');
  await make(ctx, v, o);
  return { c, b, o, v };
};

const T = (kind, name, fn) => ({ kind, name, fn });
const all = [
  // ---- At the same moment
  T('together', 'one order sent many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const c = await person(ctx), f = await flower(ctx, 100), b = await bouquet(ctx, 1000, [[f, 3]]), idem = randomUUID();
      calm(await Promise.all(list(8, () => tryOrder(ctx, c, b, {}, idem))), 'orders at the same moment');
      works(await tryOrder(ctx, c, b, {}, idem), [200, 201], 'the order once more');
      eq((await all_(ctx, c.key)).length, 1, 'orders'); eq(await stock(ctx, f), 97, 'stock');
    }
  }),
  T('together', 'one payment sent many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { o } = await simple(ctx), idem = randomUUID();
      calm(await Promise.all(list(8, () => pay(ctx, o, 1000, idem))), 'payments at the same moment');
      works(await pay(ctx, o, 1000, idem), [200, 201], 'the payment once more');
      eq((await see(ctx, o)).paid_minor, 1000, 'paid_minor');
    }
  }),
  T('together', 'many deliveries of stems at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const f = await flower(ctx, 10);
      const res = await Promise.all(list(8, (i) => keyed(ctx, `/flowers/${f.id}/deliveries`, ctx.adminKey, { stems: i + 1 })));
      calm(res, 'deliveries at the same moment');
      eq(await stock(ctx, f), 10 + res.reduce((s, r, i) => s + (good(r) ? i + 1 : 0), 0), 'stock');
    }
  }),
  T('together', 'the last stems wanted at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const f = await flower(ctx, 7), b = await bouquet(ctx, 1000, [[f, 3]]), people = [];
      for (let i = 0; i < 6; i++) people.push(await person(ctx));
      const won = calm(await Promise.all(people.map((c) => tryOrder(ctx, c, b))), 'orders at the same moment');
      ok(won.length <= 2, `seven stems, ${won.length} orders that take three`);
      eq(await stock(ctx, f), 7 - 3 * won.length, 'stock');
    }
  }),
  T('together', 'two florists start the same order', async (ctx) => {
    await sameDay();
    const vs = [await person(ctx, 'florist'), await person(ctx, 'florist')];
    for (let round = 0; round < 3; round++) {
      const { o } = await simple(ctx, 1000, { date: day(1) });
      const res = await Promise.all(list(8, (i) => step(ctx, vs[i % 2], o, 'start')));
      calm(res, 'starts at the same moment');
      const winners = new Set(res.map((r, i) => (good(r) ? i % 2 : null)).filter((x) => x !== null));
      ok(winners.size <= 1, 'two florists were told that the order is theirs');
      if (winners.size) ok(sameId((await see(ctx, o)).florist_id, vs[[...winners][0]].id), 'florist_id');
    }
  }),
  T('together', 'one florist starts many at once', async (ctx) => {
    await sameDay();
    for (let round = 0; round < 2; round++) {
      const v = await person(ctx, 'florist'), made = [];
      for (let i = 0; i < 7; i++) made.push((await simple(ctx, 1000, { date: day(1) })).o);
      const won = calm(await Promise.all(made.map((o) => step(ctx, v, o, 'start'))), 'starts at the same moment');
      ok(won.length <= 3, `orders on one table: ${won.length}`);
      eq((await all_(ctx)).filter((o) => sameId(o.florist_id, v.id) && o.status === 'preparing').length, won.length, 'orders being made');
    }
  }),
  T('together', 'two drivers take the same order', async (ctx) => {
    await sameDay();
    const ds = [await person(ctx, 'driver'), await person(ctx, 'driver')];
    for (let round = 0; round < 3; round++) {
      const { o } = await ready(ctx);
      const res = await Promise.all(list(8, (i) => step(ctx, ds[i % 2], o, 'out')));
      calm(res, 'two drivers at the same moment');
      const winners = new Set(res.map((r, i) => (good(r) ? i % 2 : null)).filter((x) => x !== null));
      ok(winners.size <= 1, 'two drivers were told that the order is theirs');
      if (winners.size) ok(sameId((await see(ctx, o)).driver_id, ds[[...winners][0]].id), 'driver_id');
    }
  }),
  T('together', 'one driver takes many at once', async (ctx) => {
    await sameDay();
    const d = await person(ctx, 'driver'), made = [];
    for (let i = 0; i < 9; i++) made.push((await ready(ctx)).o);
    const won = calm(await Promise.all(made.map((o) => step(ctx, d, o, 'out'))), 'orders taken at the same moment');
    ok(won.length <= 5, `orders out with one driver: ${won.length}`);
    eq((await all_(ctx)).filter((o) => sameId(o.driver_id, d.id) && o.status === 'out').length, won.length, 'orders out');
  }),
  T('together', 'many payments of one order at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { o } = await simple(ctx, 3500);
      const won = calm(await Promise.all(list(8, () => pay(ctx, o, 1000))), 'payments at the same moment');
      const now = await see(ctx, o);
      ok(now.paid_minor <= now.total_minor, `paid ${now.paid_minor} of ${now.total_minor}`);
      eq(now.paid_minor, 1000 * won.length, 'paid_minor');
    }
  }),
  T('together', 'many refunds of one order at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { c, o } = await simple(ctx, 3500);
      works(await pay(ctx, o, 3500), 201, 'a payment'); await done(ctx, c, o, 'cancel');
      const won = calm(await Promise.all(list(8, () => refund(ctx, o, 1000))), 'refunds at the same moment');
      ok(won.length <= 3, `3500 paid, ${won.length} refunds of 1000`);
      eq((await see(ctx, o)).paid_minor, 3500 - 1000 * won.length, 'paid_minor');
    }
  }),
  T('together', 'one order cancelled many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const c = await person(ctx), f = await flower(ctx, 20), b = await bouquet(ctx, 1000, [[f, 4]]), o = await order(ctx, c, b);
      calm(await Promise.all(list(8, (i) => step(ctx, i % 2 ? c : null, o, 'cancel'))), 'cancellations at the same moment');
      eq(await stock(ctx, f), (await see(ctx, o)).status === 'cancelled' ? 20 : 16, 'stock');
    }
  }),
  T('together', 'stems thrown away at once', async (ctx) => {
    const v = await person(ctx, 'florist');
    for (let round = 0; round < 3; round++) {
      const f = await flower(ctx, 10);
      const won = calm(await Promise.all(list(8, () => call(ctx, 'POST', `/flowers/${f.id}/waste`, { key: v.key, body: { stems: 3 } }))), 'at the same moment');
      ok(won.length <= 3, `ten stems, ${won.length} times three thrown away`);
      eq(await stock(ctx, f), 10 - 3 * won.length, 'stock');
    }
  }),

  // ---- The same call again
  T('again', 'calls with a key sent again after other things', async (ctx) => {
    const c = await person(ctx), f = await flower(ctx, 50), b = await bouquet(ctx, 4000, [[f, 5]]), keys = [randomUUID(), randomUUID(), randomUUID()];
    const made = () => tryOrder(ctx, c, b, {}, keys[0]), sent = () => keyed(ctx, `/flowers/${f.id}/deliveries`, ctx.adminKey, { stems: 7 }, keys[1]);
    const o = works(await made(), 201, 'an order'), paid = () => pay(ctx, o, 1000, keys[2]);
    works(await sent(), 201, 'a delivery'); works(await paid(), 201, 'a payment'); works(await pay(ctx, o, 100), 201, 'another payment');
    await done(ctx, c, o, 'cancel');
    ok(sameId(works(await made(), [200, 201], 'the order again').id, o.id), 'the same order');
    works(await sent(), [200, 201], 'the delivery again'); works(await paid(), [200, 201], 'the payment again');
    eq(await stock(ctx, f), 57, 'stock'); eq((await see(ctx, o)).status, 'cancelled', 'status'); eq((await see(ctx, o)).paid_minor, 1100, 'paid_minor');
  }),
  T('again', 'a refused call is not remembered', async (ctx) => {
    const c = await person(ctx), f = await flower(ctx, 0), b = await bouquet(ctx, 4000, [[f, 1]]), idem = randomUUID(), other = randomUUID();
    refused(await tryOrder(ctx, c, b, {}, idem), 'an order without flowers');
    works(await keyed(ctx, `/flowers/${f.id}/deliveries`, ctx.adminKey, { stems: 1 }), 201, 'a delivery');
    const o = works(await tryOrder(ctx, c, b, {}, idem), 201, 'the same order once there are flowers');
    refused(await pay(ctx, o, 4001, other), 'too much');
    works(await pay(ctx, o, 500, other), 201, 'the payment with what is right');
    eq((await see(ctx, o)).paid_minor, 500, 'paid_minor');
  }),
  T('again', 'cancelling and delivering sent again', async (ctx) => {
    await sameDay();
    const c = await person(ctx), f = await flower(ctx, 20), b = await bouquet(ctx, 1000, [[f, 4]]), o = await order(ctx, c, b);
    await done(ctx, c, o, 'cancel');
    for (let i = 0; i < 2; i++) calm([await step(ctx, c, o, 'cancel'), await step(ctx, null, o, 'cancel')], 'cancel again');
    eq(await stock(ctx, f), 20, 'stock');
    const x = await ready(ctx), d = await person(ctx, 'driver');
    await done(ctx, d, x.o, 'out'); await done(ctx, d, x.o, 'delivered');
    calm([await step(ctx, d, x.o, 'delivered'), await step(ctx, d, x.o, 'out'), await step(ctx, x.v, x.o, 'ready')], 'sent again');
    eq((await see(ctx, x.o)).status, 'delivered', 'status');
  }),
  T('again', 'one key for two different things', async (ctx) => {
    const one = await flower(ctx, 10), two = await flower(ctx, 10), idem = randomUUID();
    works(await keyed(ctx, `/flowers/${one.id}/deliveries`, ctx.adminKey, { stems: 5 }, idem), 201, 'a delivery');
    const res = await keyed(ctx, `/flowers/${two.id}/deliveries`, ctx.adminKey, { stems: 5 }, idem);
    if (good(res)) { ok(sameId(res.json.id, two.id), 'the answer is of another flower'); eq(await stock(ctx, two), 15, 'stock'); } else refused(res, 'the key on another flower');
    eq(await stock(ctx, one), 15, 'stock of the first');
  }),

  // ---- What belongs to others
  T('others', 'keys that are not keys', async (ctx) => {
    const { c, b, o } = await simple(ctx), f = await flower(ctx, 10);
    const wrong = [word(), `${ctx.adminKey}x`, `${c.key}x`, ctx.adminKey.slice(0, -1), c.key.slice(0, -1), String(c.id), 'undefined', 'null', "' OR '1'='1"];
    for (const key of wrong) {
      const fake = { key };
      const res = await Promise.all([
        call(ctx, 'GET', '/orders', { key }), call(ctx, 'GET', `/orders/${o.id}`, { key }), call(ctx, 'GET', '/flowers', { key }), call(ctx, 'GET', `/worksheet?date=${day(3)}`, { key }),
        tryOrder(ctx, fake, b), step(ctx, fake, o, 'cancel'), step(ctx, fake, o, 'start'), pay(ctx, o, 1, undefined, key), keyed(ctx, `/flowers/${f.id}/deliveries`, key, { stems: 1 }),
        call(ctx, 'POST', '/people', { key, body: { name: 'x', role: 'driver' } }),
      ]);
      for (const r of res) refused(r, 'a call with a wrong key');
    }
    eq(await stock(ctx, f), 10, 'stock'); eq((await see(ctx, o)).status, 'placed', 'status'); eq((await see(ctx, o)).paid_minor, 0, 'paid_minor');
  }),
  T('others', 'keys that can be guessed or are shown', async (ctx) => {
    const people = await Promise.all(list(5, () => person(ctx))), keys = people.map((p) => p.key);
    eq(new Set(keys).size, keys.length, 'all keys different');
    ok(new Set(people.map((p) => p.key.replaceAll(p.name, '<name>').replaceAll(String(p.id), '<id>'))).size > 1, 'keys can be made from what everybody knows');
    const parts = keys.map((k) => /^(\D*)(\d+)(\D*)$/.exec(k));
    if (parts.every((p) => p && p[1] === parts[0][1] && p[3] === parts[0][3])) {
      const n = parts.map((p) => BigInt(p[2])).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
      ok(n.at(-1) - n[0] > 1000n, 'keys go one after the other');
    }
    const who = people[0], res = await tryOrder(ctx, who, await bouquet(ctx)), o = works(res, 201, 'an order'), v = await person(ctx, 'florist');
    const shown = [res, await call(ctx, 'GET', `/orders/${o.id}`, { key: v.key }), await shop(ctx, 'GET', `/orders/${o.id}`), await shop(ctx, 'GET', '/orders')];
    for (const r of shown) ok(!r.text.includes(who.key), 'a key is shown');
  }),
  T('others', 'the order of somebody else', async (ctx) => {
    const { o } = await simple(ctx), other = await person(ctx);
    refused(await call(ctx, 'GET', `/orders/${o.id}`, { key: other.key }), 'read'); refused(await step(ctx, other, o, 'cancel'), 'cancel');
    eq((await all_(ctx, other.key)).length, 0, 'orders of the other'); eq((await see(ctx, o)).status, 'placed', 'status');
    works(await step(ctx, null, o, 'cancel'), 200, 'cancel');
    refused(await call(ctx, 'GET', `/orders/${o.id}`, { key: other.key }), 'read once it is cancelled');
  }),
  T('others', 'what each role does not do', async (ctx) => {
    await sameDay();
    const x = await ready(ctx), d = await person(ctx, 'driver'), f = await flower(ctx, 10);
    refused(await step(ctx, null, x.o, 'out'), 'the shop takes it out'); refused(await step(ctx, x.c, x.o, 'delivered'), 'the customer says it arrived');
    refused(await step(ctx, x.v, x.o, 'out'), 'a florist takes it out'); refused(await step(ctx, null, x.o, 'delivered'), 'the shop says that a delivery arrived');
    await done(ctx, d, x.o, 'out');
    refused(await step(ctx, null, x.o, 'delivered'), 'the shop says that it arrived'); refused(await step(ctx, x.v, x.o, 'failed', { reason: 'x' }), 'a florist fails it');
    refused(await call(ctx, 'POST', `/flowers/${f.id}/waste`, { key: d.key, body: { stems: 1 } }), 'a driver throws away');
    refused(await refund(ctx, x.o, 1, undefined, x.c.key), 'a customer refunds');
    eq((await see(ctx, x.o)).status, 'out', 'status'); eq(await stock(ctx, f), 10, 'stock');
  }),
  T('others', 'fields that are not for the caller to say', async (ctx) => {
    const c = await person(ctx), other = await person(ctx), b = await bouquet(ctx, 10000);
    const res = await tryOrder(ctx, c, b, { customer_id: other.id, status: 'delivered', paid_minor: 10000, total_minor: 1, florist_id: 1, unit_minor: 1 });
    if (good(res)) {
      const o = await see(ctx, res.json);
      ok(sameId(o.customer_id, c.id), 'customer_id'); eq(o.status, 'placed', 'status'); eq(o.paid_minor, 0, 'paid_minor'); eq(o.total_minor, 10000, 'total_minor'); eq(o.florist_id, null, 'florist_id');
    } else refused(res, 'an order with more fields');
    eq((await all_(ctx, other.key)).length, 0, 'orders of the other');
  }),

  // ---- Money and limits at their edge
  T('limits', 'all the stems and not one more', async (ctx) => {
    const c = await person(ctx), f = await flower(ctx, 12), b = await bouquet(ctx, 100, [[f, 4]]);
    await order(ctx, c, b, { quantity: 3 }); eq(await stock(ctx, f), 0, 'stock');
    refused(await tryOrder(ctx, c, b), 'a bouquet without flowers'); eq(await stock(ctx, f), 0, 'stock');
    // All or nothing: a line that cannot be served takes nothing from the others.
    const g = await flower(ctx, 5), h = await flower(ctx, 1), x = await bouquet(ctx, 1, [[g, 1]]), y = await bouquet(ctx, 1, [[h, 2]]);
    refused(await keyed(ctx, '/orders', c.key, { ...body(x, {}), items: [{ bouquet_id: x.id, quantity: 1 }, { bouquet_id: y.id, quantity: 1 }] }), 'two flowers, one short');
    eq(await stock(ctx, g), 5, 'stock of the first'); eq(await stock(ctx, h), 1, 'stock of the second');
  }),
  T('limits', 'very large amounts, paid to the last cent', async (ctx) => {
    const c = await person(ctx), b = await bouquet(ctx, 999999999), o = await order(ctx, c, b, { quantity: 7, z: await zone(ctx, 999999999) });
    eq(o.goods_minor, 7 * 999999999, 'goods_minor');
    ok(isInt(o.total_minor) && o.total_minor >= o.goods_minor, 'total_minor');
    works(await pay(ctx, o, o.total_minor - 1), 201, 'all but a cent');
    refused(await pay(ctx, o, 2), 'a cent too many'); works(await pay(ctx, o, 1), 201, 'the last cent'); refused(await pay(ctx, o, 1), 'one more');
    eq((await see(ctx, o)).paid_minor, o.total_minor, 'paid_minor');
  }),
  T('limits', 'an order of several bouquets that share a flower', async (ctx) => {
    const c = await person(ctx), f = await flower(ctx, 10), a = await bouquet(ctx, 101, [[f, 3]]), b = await bouquet(ctx, 7, [[f, 2]]);
    const two = (qa, qb) => keyed(ctx, '/orders', c.key, { ...body(a, {}), items: [{ bouquet_id: a.id, quantity: qa }, { bouquet_id: b.id, quantity: qb }] });
    refused(await two(2, 3), 'twelve stems of ten'); eq(await stock(ctx, f), 10, 'stock');
    const o = works(await two(2, 2), 201, 'ten stems of ten');
    eq(o.goods_minor, 216, 'goods_minor'); eq(await stock(ctx, f), 0, 'stock');
  }),

  // ---- What comes in
  T('input', 'numbers that are not amounts', async (ctx) => {
    const { c, b, o } = await simple(ctx), f = await flower(ctx, 10), v = await person(ctx, 'florist');
    for (const bad of [0.5, 10.25, -100, '100', null, true, [100], {}, undefined, 1e300]) {
      const what = JSON.stringify(bad);
      refused(await pay(ctx, o, bad), `a payment of ${what}`); refused(await refund(ctx, o, bad), `a refund of ${what}`);
      refused(await keyed(ctx, `/flowers/${f.id}/deliveries`, ctx.adminKey, { stems: bad }), `a delivery of ${what}`);
      refused(await call(ctx, 'POST', `/flowers/${f.id}/waste`, { key: v.key, body: { stems: bad } }), `waste of ${what}`);
      refused(await tryOrder(ctx, c, b, { quantity: bad === undefined ? null : bad }), `a quantity of ${what}`);
      refused(await shop(ctx, 'POST', '/zones', { name: 'x', fee_minor: bad }), `a fee of ${what}`);
      refused(await shop(ctx, 'POST', '/flowers', { name: 'x', stock: bad }), `a stock of ${what}`);
      refused(await shop(ctx, 'PUT', `/bouquets/${b.id}`, { price_minor: bad, on_sale: true }), `a price of ${what}`);
    }
    refused(await pay(ctx, o, 0), 'a payment of nothing'); refused(await tryOrder(ctx, c, b, { quantity: 0 }), 'no bouquet');
    eq(await stock(ctx, f), 10, 'stock'); eq((await see(ctx, o)).paid_minor, 0, 'paid_minor'); eq((await all_(ctx, c.key)).length, 1, 'orders');
  }),
  T('input', 'days that do not exist', async (ctx) => {
    const c = await person(ctx), b = await bouquet(ctx), y = Number(day(0).slice(0, 4)) + 1;
    for (const date of [`${y}-02-30`, `${y}-13-01`, 'tomorrow', '', `01-03-${y}`, `${day(3)}T10:00:00Z`, 20310101, null]) refused(await tryShop(ctx, c, b, { date }), `an order for ${date}`);
    for (const d of [`${y}-02-30`, 'today', '', `${y}-13-01`]) refused(await shop(ctx, 'GET', `/worksheet?date=${encodeURIComponent(d)}`), `the worksheet of ${d}`);
    refused(await shop(ctx, 'GET', '/worksheet'), 'the worksheet of no day'); eq((await all_(ctx, c.key)).length, 0, 'orders');
  }),
  T('input', 'words and texts that are not there', async (ctx) => {
    const c = await person(ctx), b = await bouquet(ctx), z = await zone(ctx);
    for (const bad of [undefined, null, 7, '', '   ', ['x'], { a: 1 }]) {
      const v = bad === undefined ? null : bad;
      refused(await shop(ctx, 'POST', '/people', { name: bad, role: 'customer' }), 'a person without a name');
      refused(await shop(ctx, 'POST', '/people', { name: 'x', role: bad }), 'a person without a role');
      refused(await tryOrder(ctx, c, b, { recipient: v }), 'an order for nobody');
      refused(await shop(ctx, 'POST', '/flowers', { name: bad, stock: 1 }), 'a flower without a name');
      refused(await shop(ctx, 'POST', '/zones', { name: bad, fee_minor: 1 }), 'a zone without a name');
    }
    refused(await tryOrder(ctx, c, b, { z, address: '' }), 'a delivery to nowhere');
    for (const items of [[], 'x', {}, [null], [{ quantity: 1 }], [{ bouquet_id: b.id }], null]) refused(await keyed(ctx, '/orders', c.key, { ...body(b, {}), items }), 'an order without bouquets');
    eq((await all_(ctx, c.key)).length, 0, 'orders');
  }),
  T('input', 'bodies that are not JSON', async (ctx) => {
    const { c, o } = await simple(ctx), f = await flower(ctx, 10);
    for (const raw of ['{"name": "Ann"', 'not json', '[]', 'null', '"text"']) {
      const places = [['/people', ctx.adminKey], ['/flowers', ctx.adminKey], [`/flowers/${f.id}/deliveries`, ctx.adminKey], ['/bouquets', ctx.adminKey], ['/zones', ctx.adminKey], ['/orders', c.key], [`/orders/${o.id}/payments`, ctx.adminKey]];
      for (const r of await Promise.all(places.map(([path, key]) => call(ctx, 'POST', path, { key, raw, headers: { 'Idempotency-Key': randomUUID() } })))) refused(r, `a body like ${raw}`);
    }
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); eq(await stock(ctx, f), 10, 'stock'); eq((await see(ctx, o)).paid_minor, 0, 'paid_minor');
  }),
  T('input', 'ids that are not ids', async (ctx) => {
    const { c, b } = await simple(ctx), v = await person(ctx, 'florist');
    for (const bad of ['abc', '-1', '99999999999999999999999', "x' OR '1'='1", '00000000-0000-4000-8000-000000000000']) {
      const no = { id: encodeURIComponent(bad) };
      const res = await Promise.all([
        shop(ctx, 'GET', `/orders/${no.id}`), step(ctx, v, no, 'start'), step(ctx, null, no, 'cancel'), pay(ctx, no, 1), keyed(ctx, `/flowers/${no.id}/deliveries`, ctx.adminKey, { stems: 1 }),
        shop(ctx, 'PUT', `/bouquets/${no.id}`, { price_minor: 1, on_sale: true }), tryOrder(ctx, c, { id: bad }), tryOrder(ctx, c, b, { z: { id: bad } }), tryShop(ctx, { id: bad }, b),
      ]);
      for (const r of res) refused(r, `the id ${bad}`);
    }
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health');
  }),
  T('input', 'texts come back as they went in', async (ctx) => {
    for (const name of [`Seán O'Brien-Núñez ${word()}`, `x'); DROP TABLE orders; -- ${word()}`, `"Kofi" & <Ama> 100% \\ \u{1F339} ${word()}`]) {
      const c = await person(ctx, 'customer', name); eq(c.name, name, 'name');
      const f = await flower(ctx, 5, name); eq(f.name, name, 'name of a flower');
      const b = await bouquet(ctx, 100, [[f, 1]], name); eq(b.name, name, 'name of a bouquet');
      const o = await order(ctx, c, b, { message: name, recipient: name, z: await zone(ctx), address: name });
      const now = await see(ctx, o);
      for (const k of ['message', 'recipient', 'address']) eq(now[k], name, k);
    }
    // A very long text is refused or kept whole.
    const c = await person(ctx), b = await bouquet(ctx);
    for (const long of [`${word()} ${'long noise '.repeat(60)}end`, `${word()} ${'x'.repeat(100000)}`]) {
      const r = await tryOrder(ctx, c, b, { message: long });
      if (good(r)) ok((await see(ctx, r.json)).message === long, 'a long text was cut'); else refused(r, 'a long text');
    }
  }),
];
export const tests = all.map((t, i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, timeoutMs: 180 * SEC, ...t }));
