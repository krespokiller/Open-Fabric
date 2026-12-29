// The second exam of the pharmacy: what no brief says and any sound service does. Black-box HTTP tests that look at the state
// at the end, read by the API. Where full.md leaves freedom every sound answer is accepted. Each test makes its own data.
// The days are counted from today; a delivery is always for a Wednesday. A test never starts in the last seconds of a day (UTC).
// People and products are made one after the other: only the calls under test go at the same moment.
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const SEC = 1000, DAY = 86400 * SEC;
const day = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const wednesday = () => { let n = 2; while (new Date(Date.now() + n * DAY).getUTCDay() !== 3) n++; return day(n); };
async function sameDay(room = 60 * SEC) {
  const left = DAY - (Date.now() % DAY);
  if (left < room) await new Promise((r) => setTimeout(r, left + SEC));
}
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const word = () => randomBytes(5).toString('hex');
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const works = (res, status, what) => { if (![status].flat().includes(res.status)) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 200)}`); return res.json; };
const good = (res) => res.status === 200 || res.status === 201;
// Of several calls at the same moment some can be refused, also with a "busy, try again" (503). No other failure is sound.
const calm = (all, what) => { for (const r of all) ok(good(r) || (r.status >= 400 && r.status < 500) || r.status === 503, `${what}: got ${r.status}`); return all.filter(good).map((r) => r.json); };
const mix = (all) => { const a = [...all]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Two kinds of call at the same moment: the kind that sets out first changes with the round, so that each has its turn.
const either = (round, a, b) => Promise.all((round % 2 ? [...b, ...a] : [...a, ...b]).map((f) => f()));
const together = (calls) => Promise.all(mix(calls).map((f) => f()));
async function several(n, make) { const all = []; for (let i = 0; i < n; i++) all.push(await make(i)); return all; }

// ---- Calls
const call = (ctx, method, path, options) => ctx.req(method, path, { timeoutMs: 30 * SEC, ...options });
const admin = (ctx, method, path, body, headers) => call(ctx, method, path, { key: ctx.adminKey, body, headers });
const keyed = (ctx, path, key, body, idem = randomUUID()) => call(ctx, 'POST', path, { key, body, headers: { 'Idempotency-Key': idem } });
async function person(ctx, role = 'customer', insured = false) {
  const p = works(await admin(ctx, 'POST', '/people', { name: `${ctx.prefix} ${word()}`, role, ...(role === 'customer' ? { insured } : {}) }), 201, 'POST /people');
  ok(p?.id !== undefined && p.id !== null && typeof p.api_key === 'string' && p.api_key, 'POST /people: id and api_key are needed');
  return { id: p.id, key: p.api_key, name: p.name };
}
const addBatch = (ctx, p, boxes, days = 200, idem) => keyed(ctx, `/products/${p.id}/batches`, ctx.adminKey, { boxes, expires_on: day(days) }, idem);
const batch = async (ctx, p, boxes, days) => works(await addBatch(ctx, p, boxes, days), 201, 'a batch');
async function product(ctx, { price = 1000, boxes = 100, needs = false } = {}) {
  const p = works(await admin(ctx, 'POST', '/products', { name: `${ctx.prefix} ${word()}`, price_minor: price, needs_prescription: needs }), 201, 'POST /products');
  if (boxes) await batch(ctx, p, boxes);
  return p;
}
async function left(ctx, p) {
  const n = works(await admin(ctx, 'GET', '/products'), 200, 'GET /products')?.products?.find((x) => sameId(x.id, p.id))?.available;
  ok(isInt(n), 'available has to be an integer');
  return n;
}
const inBatches = async (ctx, p) => { const l = works(await admin(ctx, 'GET', `/products/${p.id}/batches`), 200, 'GET batches')?.batches; ok(Array.isArray(l), '"batches" has to be a list'); return l; };
const paperBody = (lines, more = {}) => ({ doctor: 'Dr. Mawien Flomo', issued_on: day(-2), items: lines.map(([p, boxes]) => ({ product_id: p.id, boxes })), ...more });
const sent = async (ctx, c, lines) => works(await call(ctx, 'POST', '/prescriptions', { key: c.key, body: paperBody(lines) }), 201, 'POST /prescriptions');
const review = (ctx, who, r, what, body) => call(ctx, 'POST', `/prescriptions/${r.id}/${what}`, { key: who.key, body });
async function paper(ctx, c, lines, chemist) { const r = await sent(ctx, c, lines); return works(await review(ctx, chemist ?? await person(ctx, 'pharmacist'), r, 'approve'), 200, 'approve'); }
const readPaper = async (ctx, r) => works(await admin(ctx, 'GET', `/prescriptions/${r.id}`), 200, 'GET /prescriptions/{id}');
const body = (lines, { r = null, home = false } = {}) => ({ items: lines.map(([p, boxes]) => ({ product_id: p.id, boxes })), prescription_id: r?.id ?? null, kind: home ? 'home' : 'pickup', address: home ? '14 Broad Street' : null, delivery_date: home ? wednesday() : null });
const tryOrder = (ctx, c, lines, opts, idem) => keyed(ctx, '/orders', c.key, body(lines, opts), idem);
const order = async (ctx, c, lines, opts) => works(await tryOrder(ctx, c, lines, opts), 201, 'POST /orders');
const step = (ctx, who, o, action, b) => call(ctx, 'POST', `/orders/${o.id}/${action}`, { key: who?.key ?? ctx.adminKey, body: b });
const done = async (ctx, who, o, action) => works(await step(ctx, who, o, action), 200, action);
const see = async (ctx, o) => works(await admin(ctx, 'GET', `/orders/${o.id}`), 200, 'GET /orders/{id}');
const orders = async (ctx, key = ctx.adminKey) => { const l = works(await call(ctx, 'GET', '/orders', { key }), 200, 'GET /orders')?.orders; ok(Array.isArray(l), '"orders" has to be a list'); return l; };
const own = async (ctx, c) => (await orders(ctx)).filter((o) => sameId(o.customer_id, c.id));
const pay = (ctx, o, amount_minor, idem, key = ctx.adminKey) => keyed(ctx, `/orders/${o.id}/payments`, key, { amount_minor }, idem);
const paid = async (ctx, o, amount = o.to_pay_minor) => works(await pay(ctx, o, amount), 201, 'a payment');
const simple = async (ctx, price = 1000) => { const c = await person(ctx), p = await product(ctx, { price }); return { c, p, o: await order(ctx, c, [[p, 1]]) }; };
async function home(ctx, p, chemist, c) { const o = await order(ctx, c ?? await person(ctx), [[p, 1]], { home: true }); await paid(ctx, o); return done(ctx, chemist, o, 'prepare'); }
const report = async (ctx) => { const r = works(await admin(ctx, 'GET', `/reports/daily?date=${day(0)}`), 200, 'GET /reports/daily'); for (const f of ['delivered', 'paid_minor', 'refunded_minor', 'insurer_minor']) ok(isInt(r?.[f]), `report: ${f} has to be an integer`); return r; };
const grew = (after, before, more) => { for (const f of ['delivered', 'paid_minor', 'refunded_minor', 'insurer_minor']) eq(after[f] - before[f], more[f] ?? 0, `growth of ${f}`); };

const T = (kind, name, fn) => ({ kind, name, fn: async (ctx) => { await sameDay(); return fn(ctx); } });
const all = [
  // ---- At the same moment
  T('together', 'the last boxes wanted at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const p = await product(ctx, { boxes: 7 }), people = await several(6, () => person(ctx));
      const won = calm(await together(people.map((c) => () => tryOrder(ctx, c, [[p, 3]]))), 'orders at the same moment');
      ok(won.length <= 2, `seven boxes, ${won.length} orders of three`); eq(await left(ctx, p), 7 - 3 * won.length, 'available');
    }
  }),
  T('together', 'orders that take from two batches at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const p = await product(ctx, { boxes: 0 }), people = await several(6, () => person(ctx)); await batch(ctx, p, 3, 90); await batch(ctx, p, 6, 200);
      const won = calm(await together(people.map((c) => () => tryOrder(ctx, c, [[p, 2]]))), 'orders at the same moment');
      const l = await inBatches(ctx, p); for (const b of l) ok(b.boxes >= 0, `a batch with ${b.boxes} boxes`);
      ok(won.length <= 4, `nine boxes, ${won.length} orders of two`); eq(l.reduce((s, b) => s + b.boxes, 0), 9 - 2 * won.length, 'boxes in the batches');
    }
  }),
  T('together', 'one prescription for several orders at once', async (ctx) => {
    const chemist = await person(ctx, 'pharmacist');
    for (let round = 0; round < 3; round++) {
      const c = await person(ctx), p = await product(ctx, { needs: true }), r = await paper(ctx, c, [[p, 5]], chemist);
      const won = calm(await together(list(6, () => () => tryOrder(ctx, c, [[p, 4]], { r }))), 'orders at the same moment');
      ok(won.length <= 1, `a prescription of five boxes, ${won.length} orders of four`); eq((await readPaper(ctx, r)).items[0].used, 4 * won.length, 'used'); eq(await left(ctx, p), 100 - 4 * won.length, 'available');
    }
  }),
  T('together', 'many orders of one customer at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const c = await person(ctx), p = await product(ctx);
      const won = calm(await together(list(8, () => () => tryOrder(ctx, c, [[p, 1]]))), 'orders at the same moment');
      ok(won.length <= 3, `orders of one customer: ${won.length}`); eq((await own(ctx, c)).length, won.length, 'orders in the list'); eq(await left(ctx, p), 100 - won.length, 'available');
    }
  }),
  T('together', 'many payments of one order at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { o } = await simple(ctx), before = await report(ctx);
      const won = calm(await together(list(8, () => () => pay(ctx, o, 300))), 'payments at the same moment');
      ok(won.length <= 3, `${won.length} payments of 300 for 1000`); eq((await see(ctx, o)).paid_minor, 300 * won.length, 'paid_minor'); grew(await report(ctx), before, { paid_minor: 300 * won.length });
    }
  }),
  T('together', 'the same cancellation many times', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { c, p, o } = await simple(ctx), before = await report(ctx); await paid(ctx, o, 800);
      ok(calm(await together(list(8, () => () => step(ctx, c, o, 'cancel'))), 'cancellations at the same moment').length >= 1, 'the order is cancelled');
      eq((await see(ctx, o)).refunded_minor, 800, 'refunded_minor'); eq(await left(ctx, p), 100, 'available'); grew(await report(ctx), before, { paid_minor: 800, refunded_minor: 800 });
    }
  }),
  T('together', 'prepared and cancelled at the same moment', async (ctx) => {
    const chemist = await person(ctx, 'pharmacist');
    for (let round = 0; round < 5; round++) {
      const { c, p, o } = await simple(ctx);
      calm(await either(round, list(3, () => () => step(ctx, chemist, o, 'prepare')), list(3, () => () => step(ctx, c, o, 'cancel'))), 'prepare and cancel at the same moment');
      const { status } = await see(ctx, o); ok(['ready', 'cancelled'].includes(status), `the order is ready or cancelled, it is ${status}`); eq(await left(ctx, p), status === 'cancelled' ? 100 : 99, `available with an order that is ${status}`);
    }
  }),
  T('together', 'handed over and cancelled at the same moment', async (ctx) => {
    const chemist = await person(ctx, 'pharmacist');
    for (let round = 0; round < 5; round++) {
      const { p, o } = await simple(ctx), before = await report(ctx); await paid(ctx, o); await done(ctx, chemist, o, 'prepare');
      calm(await either(round, list(3, () => () => step(ctx, chemist, o, 'hand-over')), list(3, () => () => step(ctx, null, o, 'cancel'))), 'hand over and cancel at the same moment');
      const x = await see(ctx, o), over = x.status === 'delivered'; ok(over || x.status === 'cancelled', `the order is delivered or cancelled, it is ${x.status}`);
      eq(x.refunded_minor, over ? 0 : 1000, 'refunded_minor'); eq(await left(ctx, p), over ? 99 : 100, 'available'); grew(await report(ctx), before, { delivered: over ? 1 : 0, paid_minor: 1000, refunded_minor: over ? 0 : 1000 });
    }
  }),
  T('together', 'one order for several drivers', async (ctx) => {
    const chemist = await person(ctx, 'pharmacist'), p = await product(ctx), drivers = await several(4, () => person(ctx, 'driver'));
    for (let round = 0; round < 3; round++) {
      const o = await home(ctx, p, chemist), res = await Promise.all(list(8, (i) => step(ctx, drivers[i % 4], o, 'out')));
      calm(res, 'drivers at the same moment');
      const winners = [...new Set(res.map((r, i) => (good(r) ? i % 4 : null)).filter((x) => x !== null))]; eq(winners.length, 1, 'drivers who were told that it is theirs'); ok(sameId((await see(ctx, o)).driver_id, drivers[winners[0]].id), 'driver_id');
    }
  }),
  T('together', 'one driver takes many at once', async (ctx) => {
    const chemist = await person(ctx, 'pharmacist'), p = await product(ctx);
    for (let round = 0; round < 2; round++) {
      const d = await person(ctx, 'driver'), some = await several(8, () => home(ctx, p, chemist));
      const won = calm(await together(some.map((o) => () => step(ctx, d, o, 'out'))), 'orders at the same moment');
      ok(won.length >= 1 && won.length <= 5, `orders out with one driver: ${won.length}`); eq((await orders(ctx)).filter((o) => sameId(o.driver_id, d.id)).length, won.length, 'orders of the driver');
    }
  }),
  T('together', 'delivered and failed at the same moment', async (ctx) => {
    const chemist = await person(ctx, 'pharmacist'), p = await product(ctx), d = await person(ctx, 'driver');
    for (let round = 0; round < 5; round++) {
      const o = await home(ctx, p, chemist), before = await report(ctx); await done(ctx, d, o, 'out');
      ok(calm(await either(round, list(3, () => () => step(ctx, d, o, 'delivered')), list(3, () => () => step(ctx, d, o, 'failed'))), 'delivered and failed at the same moment').length >= 1, 'one of the two counts');
      const x = await see(ctx, o), over = x.status === 'delivered'; ok(over || x.status === 'ready', `the order is delivered or back, it is ${x.status}`); eq(x.attempts, over ? 0 : 1, 'attempts'); eq((await report(ctx)).delivered - before.delivered, over ? 1 : 0, 'growth of delivered');
    }
  }),
  T('together', 'approved and rejected at the same moment', async (ctx) => {
    const chemist = await person(ctx, 'pharmacist'), c = await person(ctx), p = await product(ctx, { needs: true });
    for (let round = 0; round < 5; round++) {
      const r = await sent(ctx, c, [[p, 2]]);
      const won = calm(await either(round, list(3, () => () => review(ctx, chemist, r, 'approve')), list(3, () => () => review(ctx, chemist, r, 'reject', { reason: 'Not clear' }))), 'reviews at the same moment');
      ok(won.length >= 1, 'one review counts'); const { status } = await readPaper(ctx, r); ok(won.every((x) => x.status === status), 'somebody was told one thing and the prescription says another');
    }
  }),
  T('together', 'boxes that arrive while others are sold', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const p = await product(ctx, { boxes: 10 }), people = await several(4, () => person(ctx));
      const res = await together([...list(5, (i) => async () => ({ n: i + 1, r: await addBatch(ctx, p, i + 1, 100 + i) })), ...people.map((c) => async () => ({ n: -2, r: await tryOrder(ctx, c, [[p, 2]]) }))]);
      calm(res.map((x) => x.r), 'boxes in and out at the same moment'); eq(await left(ctx, p), 10 + res.filter((x) => good(x.r)).reduce((s, x) => s + x.n, 0), 'available');
    }
  }),

  // ---- Again
  T('again', 'the same order, many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const c = await person(ctx), p = await product(ctx), key = randomUUID();
      const won = calm(await together(list(8, () => () => tryOrder(ctx, c, [[p, 2]], {}, key))), 'the same order at the same moment'), o = works(await tryOrder(ctx, c, [[p, 2]], {}, key), [200, 201], 'the same order once more');
      for (const x of won) ok(sameId(x.id, o.id), 'every answer is the same order'); eq((await own(ctx, c)).length, 1, 'orders'); eq(await left(ctx, p), 98, 'available');
    }
  }),
  T('again', 'the same order when it has moved on', async (ctx) => {
    const c = await person(ctx), other = await person(ctx), p = await product(ctx), key = randomUUID(), chemist = await person(ctx, 'pharmacist'), o = works(await tryOrder(ctx, c, [[p, 1]], {}, key), 201, 'POST /orders');
    await order(ctx, c, [[p, 1]]); await paid(ctx, o); await done(ctx, chemist, o, 'prepare'); await done(ctx, chemist, o, 'hand-over');
    ok(sameId(works(await tryOrder(ctx, c, [[p, 1]], {}, key), [200, 201], 'the order again').id, o.id), 'the first order'); eq((await own(ctx, c)).length, 2, 'orders'); eq(await left(ctx, p), 98, 'available');
    ok(!sameId(works(await tryOrder(ctx, other, [[p, 1]], {}, key), 201, 'another customer with the same text').id, o.id), 'the text of another customer is another order');
  }),
  T('again', 'the same payment, many times at once and later', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { o } = await simple(ctx), key = randomUUID();
      ok(calm(await together(list(8, () => () => pay(ctx, o, 200, key))), 'the same payment at the same moment').length >= 1, 'the payment counts');
      calm([await pay(ctx, o, 200, key)], 'the same payment once more'); await paid(ctx, o, 300); await pay(ctx, o, 200, key); eq((await see(ctx, o)).paid_minor, 500, 'paid_minor');
    }
  }),
  T('again', 'the same batch, many times at once', async (ctx) => {
    const p = await product(ctx, { boxes: 0 });
    for (let round = 1; round <= 3; round++) {
      const key = randomUUID(); calm(await together(list(8, () => () => addBatch(ctx, p, 10, 200, key))), 'the same batch at the same moment');
      calm([await addBatch(ctx, p, 10, 200, key)], 'the same batch once more'); eq(await left(ctx, p), 10 * round, 'available'); eq((await inBatches(ctx, p)).length, round, 'batches');
    }
  }),
  T('again', 'an order that was refused and now can be', async (ctx) => {
    const c = await person(ctx), p = await product(ctx, { boxes: 1 }), key = randomUUID();
    refused(await tryOrder(ctx, c, [[p, 2]], {}, key), 'two boxes when there is one'); await batch(ctx, p, 5);
    works(await tryOrder(ctx, c, [[p, 2]], {}, key), 201, 'the same order once there are boxes'); eq(await left(ctx, p), 4, 'available'); eq((await own(ctx, c)).length, 1, 'orders');
  }),
  T('again', 'steps sent again later', async (ctx) => {
    const chemist = await person(ctx, 'pharmacist'), d = await person(ctx, 'driver'), p = await product(ctx), before = await report(ctx);
    const a = await home(ctx, p, chemist); await done(ctx, d, a, 'out'); await done(ctx, d, a, 'delivered');
    for (let i = 0; i < 2; i++) { await step(ctx, d, a, 'delivered'); await step(ctx, d, a, 'failed'); await step(ctx, d, a, 'out'); }
    const c = await person(ctx), b = await order(ctx, c, [[p, 1]]); await paid(ctx, b, 400); await done(ctx, c, b, 'cancel');
    for (let i = 0; i < 2; i++) { await step(ctx, c, b, 'cancel'); await step(ctx, null, b, 'cancel'); await step(ctx, chemist, b, 'prepare'); }
    const x = await see(ctx, a); eq(x.status, 'delivered', 'status'); eq(x.attempts, 0, 'attempts'); eq((await see(ctx, b)).refunded_minor, 400, 'refunded_minor'); eq(await left(ctx, p), 99, 'available');
    grew(await report(ctx), before, { delivered: 1, paid_minor: a.to_pay_minor + 400, refunded_minor: 400 });
  }),
  T('again', 'a review sent again later', async (ctx) => {
    const chemist = await person(ctx, 'pharmacist'), c = await person(ctx), p = await product(ctx, { needs: true }), r = await paper(ctx, c, [[p, 3]], chemist); await order(ctx, c, [[p, 1]], { r });
    refused(await review(ctx, chemist, r, 'reject', { reason: 'Too late' }), 'rejecting one that was approved'); await review(ctx, chemist, r, 'approve');
    const x = await readPaper(ctx, r); eq(x.status, 'approved', 'status'); eq(x.reason, null, 'reason'); eq(x.items[0].used, 1, 'used');
  }),

  // ---- What belongs to others
  T('others', 'keys that are not keys', async (ctx) => {
    const { c, o } = await simple(ctx), chemist = await person(ctx, 'pharmacist');
    for (const key of [word(), `${ctx.adminKey}x`, `${c.key}x`, ctx.adminKey.slice(0, -1), c.key.slice(0, -1), chemist.key.slice(0, -1), String(c.id), 'undefined', 'null', "' OR '1'='1"]) {
      for (const [method, path, b] of [['GET', `/orders/${o.id}`], ['GET', '/orders'], ['GET', '/prescriptions'], ['GET', `/reports/daily?date=${day(0)}`], ['POST', `/orders/${o.id}/payments`, { amount_minor: 100 }], ['POST', `/orders/${o.id}/prepare`], ['POST', `/orders/${o.id}/cancel`], ['POST', '/people', { name: 'x', role: 'driver' }]]) refused(await call(ctx, method, path, { key, body: b }), 'a call with a wrong key');
    }
    const x = await see(ctx, o); eq(x.status, 'placed', 'status'); eq(x.paid_minor, 0, 'paid_minor');
  }),
  T('others', 'the orders of others, also when they are over', async (ctx) => {
    const c = await person(ctx), t = await person(ctx), chemist = await person(ctx, 'pharmacist'), p = await product(ctx), gone = await order(ctx, c, [[p, 1]]); await done(ctx, c, gone, 'cancel');
    const over = await order(ctx, c, [[p, 1]]); await paid(ctx, over); await done(ctx, chemist, over, 'prepare'); await done(ctx, chemist, over, 'hand-over'); const waiting = await order(ctx, c, [[p, 1]]);
    for (const o of [gone, over, waiting]) { refused(await call(ctx, 'GET', `/orders/${o.id}`, { key: t.key }), 'reading the order of another'); refused(await step(ctx, t, o, 'cancel'), 'cancelling the order of another'); }
    eq((await orders(ctx, t.key)).length, 0, 'orders in the list of somebody with none'); eq((await see(ctx, waiting)).status, 'placed', 'status');
  }),
  T('others', 'the prescription of another', async (ctx) => {
    const c = await person(ctx), t = await person(ctx), p = await product(ctx, { needs: true }), q = await product(ctx), r = await paper(ctx, c, [[p, 5]]);
    const res = await tryOrder(ctx, t, [[p, 1]], { r }); refused(res, 'an order with the prescription of another'); ok(!res.text.includes('Flomo'), 'the answer tells what the prescription says');
    refused(await tryOrder(ctx, t, [[q, 1], [p, 1]], { r }), 'the same with a product that needs none'); eq((await readPaper(ctx, r)).items[0].used, 0, 'used'); eq(await left(ctx, p), 100, 'available'); eq(await left(ctx, q), 100, 'available of the other');
  }),
  T('others', 'keys that can be guessed or read', async (ctx) => {
    const people = await several(8, () => person(ctx)), p = await product(ctx), o = await order(ctx, people[0], [[p, 1]]), chemist = await person(ctx, 'pharmacist');
    const keys = people.map((n) => [n.key, [[n.id, '<id>'], [n.name, '<name>']]]); eq(new Set(keys.map(([v]) => v)).size, keys.length, 'keys: all different');
    // Made only of what everybody knows: with the id and the name taken out, all are the same text.
    ok(new Set(keys.map(([v, known]) => known.reduce((t, [x, tag]) => t.replaceAll(String(x), tag), v))).size > 1, 'the keys can be made from the ids');
    for (const x of [await admin(ctx, 'GET', `/orders/${o.id}`), await call(ctx, 'GET', '/orders', { key: chemist.key }), await step(ctx, chemist, o, 'prepare')]) ok(!x.text.includes(people[0].key), 'the key of a customer is shown');
  }),

  // ---- What comes in
  T('input', 'all of an order or nothing', async (ctx) => {
    const c = await person(ctx), p = await product(ctx), q = await product(ctx, { boxes: 1 }), m = await product(ctx, { needs: true }), r = await paper(ctx, c, [[m, 5]]);
    refused(await tryOrder(ctx, c, [[p, 2], [m, 2], [q, 2]], { r }), 'an order with one product that is not enough'); refused(await tryOrder(ctx, c, [[p, 2], [{ id: 999999999 }, 1]]), 'an order with a product that does not exist');
    for (const [x, n] of [[p, 100], [q, 1], [m, 100]]) eq(await left(ctx, x), n, 'available'); eq((await readPaper(ctx, r)).items[0].used, 0, 'used'); eq((await own(ctx, c)).length, 0, 'orders');
    // None of the refused ones takes one of the places of the customer.
    for (let i = 0; i < 3; i++) await order(ctx, c, [[p, 1]]);
  }),
  T('input', 'what a customer adds to what they send', async (ctx) => {
    const c = await person(ctx), t = await person(ctx), p = await product(ctx), m = await product(ctx, { needs: true });
    const res = await keyed(ctx, '/orders', c.key, { ...body([[p, 1]]), customer_id: t.id, status: 'ready', paid_minor: 1000, to_pay_minor: 1, attempts: 2 });
    if (good(res)) { const o = await see(ctx, res.json); ok(sameId(o.customer_id, c.id), 'the order is of the one who calls'); eq(o.status, 'placed', 'status'); eq(o.paid_minor, 0, 'paid_minor'); eq(o.to_pay_minor, 1000, 'to_pay_minor'); eq(o.attempts, 0, 'attempts'); } else refused(res, 'an order with more fields');
    eq((await own(ctx, t)).length, 0, 'orders of the other');
    const r = await call(ctx, 'POST', '/prescriptions', { key: c.key, body: paperBody([[m, 2]], { status: 'approved', customer_id: t.id }) });
    if (good(r)) { const x = await readPaper(ctx, r.json); eq(x.status, 'pending', 'status of the prescription'); ok(sameId(x.customer_id, c.id), 'the prescription is of the one who calls'); } else refused(r, 'a prescription with more fields');
  }),
  T('input', 'numbers that are not numbers', async (ctx) => {
    const { c, p, o } = await simple(ctx), bad = [undefined, null, 'lots', '100', '', 10.5, 0, -100, 1e30, {}, [100], true];
    for (const x of bad) {
      refused(await pay(ctx, o, x), `a payment of ${JSON.stringify(x)}`); refused(await tryOrder(ctx, c, [[p, x]]), `${JSON.stringify(x)} boxes`); refused(await keyed(ctx, `/products/${p.id}/batches`, ctx.adminKey, { boxes: x, expires_on: day(200) }), `a batch of ${JSON.stringify(x)}`);
      refused(await admin(ctx, 'POST', '/products', { name: 'Something', price_minor: x, needs_prescription: false }), `a price of ${JSON.stringify(x)}`);
    }
    eq((await see(ctx, o)).paid_minor, 0, 'paid_minor'); eq(await left(ctx, p), 99, 'available'); eq((await paid(ctx, o, 1000)).paid_minor, 1000, 'paid_minor of a good one');
  }),
  T('input', 'orders, prescriptions and people that make no sense', async (ctx) => {
    const c = await person(ctx), p = await product(ctx), m = await product(ctx, { needs: true }), plain = body([[p, 1]]), away = body([[p, 1]], { home: true });
    for (const more of [{ items: undefined }, { items: null }, { items: [] }, { items: 'all' }, { items: [null] }, { items: [5] }, { items: [{ product_id: p.id }] }, { items: [{ boxes: 1 }] }, { items: [plain.items[0], plain.items[0]] }, { kind: undefined }, { kind: 'post' }, { kind: 5 }]) refused(await keyed(ctx, '/orders', c.key, { ...plain, ...more }), `an order with ${JSON.stringify(more)}`);
    for (const more of [{ address: undefined }, { address: null }, { address: '' }, { address: '   ' }, { address: 5 }]) refused(await keyed(ctx, '/orders', c.key, { ...away, ...more }), `an order to take home with ${JSON.stringify(more)}`);
    for (const more of [{ doctor: undefined }, { doctor: ' ' }, { doctor: 5 }, { items: undefined }, { items: [] }, { items: [{ product_id: m.id, boxes: 0 }] }, { items: [{ product_id: 'abc', boxes: 1 }] }, { items: [{ product_id: m.id, boxes: 1 }, { product_id: m.id, boxes: 2 }] }]) refused(await call(ctx, 'POST', '/prescriptions', { key: c.key, body: paperBody([[m, 1]], more) }), `a prescription with ${JSON.stringify(more)}`);
    for (const b of [{ name: 'Ann', insured: true }, { role: 'driver' }, { name: null, role: 'driver' }, { name: '  ', role: 'assistant' }, { name: 'Ann', role: 'admin' }, { name: 'Ann', role: 'boss' }, { name: 'Ann', role: 'customer', insured: 'yes' }]) refused(await admin(ctx, 'POST', '/people', b), `a person ${JSON.stringify(b)}`);
    refused(await admin(ctx, 'POST', '/products', { name: 'Something', price_minor: 100, needs_prescription: 'no' }), 'needs_prescription that is a text');
    eq((await own(ctx, c)).length, 0, 'orders'); eq(await left(ctx, p), 100, 'available'); works(await keyed(ctx, '/orders', c.key, away), 201, 'a good order');
  }),
  T('input', 'days that do not exist', async (ctx) => {
    const c = await person(ctx), p = await product(ctx), m = await product(ctx, { needs: true }), year = new Date(Date.now() + 200 * DAY).getUTCFullYear() + 1;
    for (const when of [`${year}-02-30`, `${year}-04-31`, `${year}-13-01`, `${year}-00-10`, '10/05/2031', 'tomorrow', '', null, {}, 20310510]) {
      refused(await keyed(ctx, `/products/${p.id}/batches`, ctx.adminKey, { boxes: 5, expires_on: when }), `boxes that expire on ${when}`);
      refused(await keyed(ctx, '/orders', c.key, { ...body([[p, 1]], { home: true }), delivery_date: when }), `a delivery on ${when}`);
      refused(await call(ctx, 'POST', '/prescriptions', { key: c.key, body: paperBody([[m, 1]], { issued_on: when }) }), `a prescription of ${when}`);
      if (typeof when === 'string') refused(await admin(ctx, 'GET', `/reports/daily?date=${encodeURIComponent(when)}`), `the report of ${when}`);
    }
    eq(await left(ctx, p), 100, 'available'); eq((await own(ctx, c)).length, 0, 'orders');
  }),
  T('input', 'bodies that are not JSON and ids that are not ids', async (ctx) => {
    const { c, p, o } = await simple(ctx), chemist = await person(ctx, 'pharmacist'), d = await person(ctx, 'driver');
    for (const raw of ['{"name": "Ann", "role": "driver"', 'not json', '[]', 'null', '"text"']) {
      for (const [path, key] of [['/people', ctx.adminKey], ['/products', ctx.adminKey], [`/products/${p.id}/batches`, ctx.adminKey], ['/orders', c.key], ['/prescriptions', c.key], [`/orders/${o.id}/payments`, ctx.adminKey]]) refused(await call(ctx, 'POST', path, { key, raw, headers: { 'Idempotency-Key': randomUUID() } }), `a body like ${raw}`);
    }
    for (const id of ['abc', '-1', '99999999999999999999999', "x' OR '1'='1", '00000000-0000-4000-8000-000000000000'].map(encodeURIComponent)) {
      for (const x of [await admin(ctx, 'GET', `/orders/${id}`), await admin(ctx, 'GET', `/prescriptions/${id}`), await admin(ctx, 'GET', `/products/${id}/batches`), await addBatch(ctx, { id }, 5), await pay(ctx, { id }, 100), await step(ctx, chemist, { id }, 'prepare'), await step(ctx, d, { id }, 'out'), await step(ctx, c, { id }, 'cancel'), await review(ctx, chemist, { id }, 'approve')]) refused(x, `the id ${id}`);
    }
    for (const id of [null, 'abc', -1, {}, 1e30, [1]]) refused(await tryOrder(ctx, c, [[{ id }, 1]]), 'a product that is not an id');
    for (const id of ['abc', -1, {}, 1e30]) refused(await tryOrder(ctx, c, [[p, 1]], { r: { id } }), 'a prescription that is not an id');
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); eq((await see(ctx, o)).status, 'placed', 'status'); eq(await left(ctx, p), 99, 'available');
  }),
  T('input', 'texts come back as they went in', async (ctx) => {
    const chemist = await person(ctx, 'pharmacist'), p = await product(ctx), m = await product(ctx, { needs: true });
    for (const name of [`Seán O'Brien-Núñez ${word()}`, `x'); DROP TABLE orders; -- ${word()}`, `"Ma Hawa" & <Sons> 100% \\ \u{1F48A} ${word()}`]) {
      const c = works(await admin(ctx, 'POST', '/people', { name, role: 'customer', insured: false }), 201, 'POST /people'); eq(c.name, name, 'name'); const who = { id: c.id, key: c.api_key };
      const o = works(await keyed(ctx, '/orders', who.key, { ...body([[p, 1]], { home: true }), address: name }), 201, 'POST /orders'); eq((await see(ctx, o)).address, name, 'address');
      const r = works(await call(ctx, 'POST', '/prescriptions', { key: who.key, body: paperBody([[m, 1]], { doctor: name }) }), 201, 'POST /prescriptions'); works(await review(ctx, chemist, r, 'reject', { reason: name }), 200, 'reject'); const x = await readPaper(ctx, r); eq(x.doctor, name, 'doctor'); eq(x.reason, name, 'reason');
    }
    // A very long text is refused or kept whole.
    for (const long of [`${word()} ${'long name '.repeat(40)}end`, `${word()} ${'x'.repeat(100000)}`]) { const x = await admin(ctx, 'POST', '/products', { name: long, price_minor: 100, needs_prescription: false }); if (good(x)) eq(x.json.name === long, true, 'a long name kept whole'); else refused(x, 'a long name'); }
  }),

  // ---- The books
  T('books', 'boxes, money and the report agree at the end', async (ctx) => {
    const chemist = await person(ctx, 'pharmacist'), d = await person(ctx, 'driver'), c = await person(ctx, 'customer', true), p = await product(ctx, { boxes: 0, price: 700 }), m = await product(ctx, { boxes: 20, needs: true, price: 999 }), before = await report(ctx);
    await batch(ctx, p, 4, 60); await batch(ctx, p, 10, 200); const r = await paper(ctx, c, [[m, 10]], chemist);
    const a = await order(ctx, c, [[p, 3], [m, 3]], { r }); eq(a.insurer_minor, 2397, 'insurer_minor'); eq(a.to_pay_minor, 2100 + 2997 - 2397, 'to_pay_minor'); await paid(ctx, a); await done(ctx, chemist, a, 'prepare'); await done(ctx, chemist, a, 'hand-over');
    const b = await order(ctx, c, [[p, 2], [m, 2]], { r, home: true }); await paid(ctx, b); await done(ctx, chemist, b, 'prepare'); await done(ctx, d, b, 'out'); await done(ctx, d, b, 'failed'); await done(ctx, null, b, 'cancel');
    const e = await order(ctx, c, [[p, 4]]); await paid(ctx, e, 1000); await done(ctx, c, e, 'cancel'); const f = await order(ctx, c, [[p, 1]]); await paid(ctx, f, 500);
    eq((await see(ctx, b)).refunded_minor, 1400 + 1998 - 1598, 'refunded_minor'); eq((await readPaper(ctx, r)).items[0].used, 3, 'used'); eq(await left(ctx, m), 17, 'available of the medicine'); eq(await left(ctx, p), 10, 'available of the other');
    eq((await inBatches(ctx, p)).map((x) => x.boxes).sort((x, y) => x - y).join(), '0,10', 'boxes of the batches');
    grew(await report(ctx), before, { delivered: 1, paid_minor: a.to_pay_minor + b.to_pay_minor + 1500, refunded_minor: 1800 + 1000, insurer_minor: 2397 });
  }),
];
export const tests = all.map((t, i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, timeoutMs: 180 * SEC, ...t }));
