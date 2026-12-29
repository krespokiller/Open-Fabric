// The second exam of the repair workshop: what no brief says and any sound service does. Black-box HTTP tests that look at the
// state at the end, read by the API. Where full.md leaves freedom every sound answer is accepted. Each test makes its own data.
// Every day is given in the calls, so the result does not depend on the hour or the day of the run.
// People and things are made one after the other: only the calls under test go at the same moment.
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const SEC = 1000, DAY = 86400000;
const day = (n = 0) => new Date(Date.UTC(2031, 2, 3) + n * DAY).toISOString().slice(0, 10);
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const word = () => randomBytes(5).toString('hex');
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const works = (res, status, what) => { if (![status].flat().includes(res.status)) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 200)}`); return res.json; };
const good = (res) => res.status === 200 || res.status === 201;
// Of several calls at the same moment some can be refused, also with a "busy, try again" (503). No other failure is sound.
const calm = (all, what) => { for (const r of all) ok(good(r) || (r.status >= 400 && r.status < 500) || r.status === 503, `${what}: got ${r.status}`); return all.filter(good).map((r) => r.json); };
const mix = (all) => { const a = [...all]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const together = (calls) => Promise.all(mix(calls).map((f) => f()));
// The same, with each answer in the place of its call.
const both = async (calls) => { const got = []; await Promise.all(mix(calls.map((f, i) => [f, i])).map(async ([f, i]) => { got[i] = await f(); })); return got; };
async function several(n, make) { const all = []; for (let i = 0; i < n; i++) all.push(await make(i)); return all; }
const sum = (all, of) => all.reduce((n, x) => n + of(x), 0);

// ---- Calls
const call = (ctx, method, path, options) => ctx.req(method, path, { timeoutMs: 30 * SEC, ...options });
const mark = (key = randomUUID()) => ({ 'Idempotency-Key': key });
const admin = (ctx, method, path, body, headers) => call(ctx, method, path, { key: ctx.adminKey, body, headers });
async function person(ctx, role, name = `${ctx.prefix} ${word()}`) {
  const p = works(await admin(ctx, 'POST', '/people', { name, role, phone: `+220 ${word()}` }), 201, 'POST /people');
  ok(p?.id !== undefined && p.id !== null && typeof p.api_key === 'string' && p.api_key, 'POST /people: id and api_key are needed');
  return { id: p.id, key: p.api_key, name: p.name };
}
const customer = (ctx) => person(ctx, 'customer');
const tech = (ctx) => person(ctx, 'technician');
const two = async (ctx) => ({ c: await customer(ctx), t: await tech(ctx) });
const part = async (ctx, stock = 100, price = 1000) => works(await admin(ctx, 'POST', '/parts', { name: `${ctx.prefix} ${word()}`, price_minor: price, stock }), 201, 'POST /parts');
const stock = async (ctx, p) => works(await admin(ctx, 'GET', '/parts'), 200, 'GET /parts').parts.find((x) => sameId(x.id, p.id))?.stock;
const arrive = (ctx, p, count, key) => admin(ctx, 'POST', `/parts/${p.id}/arrivals`, { count }, mark(key));
const body = (c, more = {}) => ({ customer_id: c.id, kind: 'phone', item: 'A phone', problem: 'It does not turn on', urgent: false, wet: false, unlock_code: null, on: day(), ...more });
const receive = (ctx, c, more, key) => admin(ctx, 'POST', '/repairs', body(c, more), mark(key));
const received = async (ctx, c, more) => works(await receive(ctx, c, more), 201, 'POST /repairs');
const step = (ctx, what, who, r, on = day(), more = {}) => call(ctx, 'POST', `/repairs/${r.id}/${what}`, { key: who.key ?? ctx.adminKey, body: { ...more, on } });
const go = async (ctx, what, who, r, on, more) => works(await step(ctx, what, who, r, on, more), 200, what);
const office = {};
const assign = (ctx, r, t, on) => step(ctx, 'assign', office, r, on, { technician_id: t.id });
const quote = (ctx, r, t, parts = [], minutes = 30, on = day()) => step(ctx, 'quote', t, r, on, { minutes, parts: parts.map(([p, quantity]) => ({ part_id: p.id, quantity })) });
async function assigned(ctx, x, more) { const r = await received(ctx, x.c, more); works(await assign(ctx, r, x.t), 200, 'assign'); return r; }
async function quoted(ctx, x, { parts, minutes, ...more } = {}) { const r = await assigned(ctx, x, more); return works(await quote(ctx, r, x.t, parts, minutes), 200, 'quote'); }
async function accepted(ctx, x, more) { const r = await quoted(ctx, x, more); return go(ctx, 'accept', x.c, r); }
async function started(ctx, x, more) { const r = await accepted(ctx, x, more); return go(ctx, 'start', x.t, r); }
async function ready(ctx, x, more) { const r = await started(ctx, x, more); return go(ctx, 'finish', x.t, r, day(), { minutes: more?.minutes ?? 30 }); }
const pay = (ctx, r, amount, { kind = 'payment', on = day(), key } = {}) => admin(ctx, 'POST', `/repairs/${r.id}/payments`, { kind, amount_minor: amount, on }, mark(key));
const paid = async (ctx, r, amount, more) => works(await pay(ctx, r, amount, more), 201, 'payment');
async function done(ctx, x, more) { const r = await ready(ctx, x, more); await paid(ctx, r, r.total_minor); return go(ctx, 'deliver', office, r); }
const claim = (ctx, who, r, on = day(1), key = randomUUID()) => call(ctx, 'POST', `/repairs/${r.id}/claim`, { key: who.key ?? ctx.adminKey, body: { problem: 'It fails again', unlock_code: null, on }, headers: mark(key) });
const read = async (ctx, r, key = ctx.adminKey) => works(await call(ctx, 'GET', `/repairs/${r.id}`, { key }), 200, 'GET /repairs/{id}');
async function repairs(ctx, key = ctx.adminKey) {
  const all = works(await call(ctx, 'GET', '/repairs', { key }), 200, 'GET /repairs')?.repairs;
  ok(Array.isArray(all), 'GET /repairs: "repairs" has to be a list');
  return all;
}
const of = async (ctx, c) => (await repairs(ctx)).filter((r) => sameId(r.customer_id, c.id));
const bill = async (ctx, r, on = day()) => works(await admin(ctx, 'GET', `/repairs/${r.id}/bill?on=${on}`), 200, 'GET /repairs/{id}/bill');
const REPORT = ['received', 'repaired', 'declined', 'given_up', 'labour_minor', 'parts_minor', 'checkups_minor', 'storage_minor'];
async function report(ctx, month = '2031-03') {
  const r = works(await admin(ctx, 'GET', `/reports/monthly?month=${month}`), 200, 'GET /reports/monthly');
  for (const f of REPORT) ok(isInt(r?.[f]), `report: ${f} has to be an integer`);
  return r;
}

const T = (kind, name, fn) => ({ kind, name, fn });
const all = [
  // ---- At the same moment
  T('together', 'many repairs for one technician', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const x = await two(ctx), some = await several(9, () => received(ctx, x.c));
      const won = calm(await together(some.map((r) => () => assign(ctx, r, x.t))), 'given out at the same moment');
      ok(won.length >= 1 && won.length <= 5, `repairs of one technician: ${won.length}`); eq((await repairs(ctx, x.t.key)).length, won.length, 'repairs in the list of the technician');
    }
  }),
  T('together', 'started and given to another at the same moment', async (ctx) => {
    for (let round = 0; round < 5; round++) {
      const x = await two(ctx), u = await tech(ctx), r = await accepted(ctx, x);
      const [a, b] = await both([() => step(ctx, 'start', x.t, r), () => assign(ctx, r, u)]); calm([a, b], 'start and assign');
      const v = await read(ctx, r); ok(!(good(a) && good(b)), 'started by one and given to another');
      if (good(a)) { eq(v.status, 'repairing', 'status'); ok(sameId(v.technician_id, x.t.id), 'the one who started has it'); } else if (good(b)) { eq(v.status, 'accepted', 'status'); ok(sameId(v.technician_id, u.id), 'the other has it'); }
    }
  }),
  T('together', 'a yes while the quote is made again', async (ctx) => {
    for (let round = 0; round < 6; round++) {
      const x = await two(ctx), p = await part(ctx), r = await quoted(ctx, x), dear = r.quoted_minor + 3000;
      const [yes, again] = await both([() => step(ctx, 'accept', x.c, r), () => quote(ctx, r, x.t, [[p, 3]])]); calm([yes, again], 'a yes and a quote');
      const v = await read(ctx, r); if (good(yes)) eq(v.status, 'accepted', 'status after the yes'); eq(good(yes) ? v.total_minor : v.quoted_minor, good(again) ? dear : r.quoted_minor, 'the total');
      // Whoever said yes got the total they said yes to.
      if (good(yes)) eq(yes.json.total_minor, v.total_minor, 'the total that was accepted');
    }
  }),
  T('together', 'yes and no at the same moment', async (ctx) => {
    for (let round = 0; round < 5; round++) {
      const x = await two(ctx), r = await quoted(ctx, x);
      const res = await both([() => step(ctx, 'accept', x.c, r), () => step(ctx, 'decline', office, r), () => step(ctx, 'accept', office, r), () => step(ctx, 'decline', x.c, r)]); calm(res, 'yes and no');
      const yes = good(res[0]) || good(res[2]), no = good(res[1]) || good(res[3]), v = await read(ctx, r); ok(!(yes && no), 'yes and no at once');
      eq(v.status, yes ? 'accepted' : no ? 'declined' : 'quoted', 'status'); if (no) eq(v.total_minor, 5000, 'total_minor');
    }
  }),
  T('together', 'the same start many times', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const x = await two(ctx), p = await part(ctx, 50), r = await accepted(ctx, x, { parts: [[p, 2]] });
      ok(calm(await together(list(8, () => () => step(ctx, 'start', x.t, r))), 'starts at the same moment').length >= 1, 'it starts'); eq((await read(ctx, r)).status, 'repairing', 'status'); eq(await stock(ctx, p), 48, 'the parts are taken once');
    }
  }),
  T('together', 'the last parts for many repairs', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const x = await two(ctx), p = await part(ctx, 5), some = await several(5, () => accepted(ctx, x, { parts: [[p, 2]] }));
      const won = calm(await together(some.map((r) => () => step(ctx, 'start', x.t, r))), 'starts at the same moment'); ok(won.length <= 2, `more parts than there were: ${won.length} times 2 of 5`);
      eq(await stock(ctx, p), 5 - 2 * won.length, 'stock'); eq((await of(ctx, x.c)).filter((r) => r.status === 'repairing').length, won.length, 'repairs that started');
    }
  }),
  T('together', 'parts arrive while others are taken', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const x = await two(ctx), p = await part(ctx, 50), some = await several(4, () => accepted(ctx, x, { parts: [[p, 3]] }));
      const res = await both([...some.map((r) => () => step(ctx, 'start', x.t, r)), ...list(5, (i) => () => arrive(ctx, p, i + 1))]); calm(res, 'arrivals and starts');
      eq(await stock(ctx, p), 50 - 3 * res.slice(0, 4).filter(good).length + sum(res.slice(4).map((r, i) => (good(r) ? i + 1 : 0)), (n) => n), 'stock');
    }
  }),
  T('together', 'finished and given up at the same moment', async (ctx) => {
    for (let round = 0; round < 5; round++) {
      const x = await two(ctx), p = await part(ctx, 10), r = await started(ctx, x, { parts: [[p, 4]] });
      calm(await together([...list(3, () => () => step(ctx, 'finish', x.t, r, day(), { minutes: 30 })), ...list(3, () => () => step(ctx, 'give-up', x.t, r))]), 'finish and give up');
      const v = await read(ctx, r); ok(['ready', 'given_up'].includes(v.status), `it ends one way, it is ${v.status}`); eq(v.outcome, v.status === 'ready' ? 'repaired' : 'given_up', 'outcome');
      eq(await stock(ctx, p), v.status === 'ready' ? 6 : 10, `stock of a repair that is ${v.status}`); eq(v.total_minor, v.status === 'ready' ? r.total_minor : 0, 'total_minor');
    }
  }),
  T('together', 'handed back and kept at the same moment', async (ctx) => {
    for (let round = 0; round < 5; round++) {
      const x = await two(ctx), r = await assigned(ctx, x); await go(ctx, 'give-up', x.t, r);
      const [a, b] = await both([() => step(ctx, 'deliver', office, r, day(130)), () => step(ctx, 'abandon', office, r, day(130))]); calm([a, b], 'deliver and abandon'); ok(!(good(a) && good(b)), 'handed back and kept at once');
      const v = await read(ctx, r); eq(v.status, good(a) ? 'delivered' : good(b) ? 'abandoned' : 'given_up', 'status'); eq(v.delivered_on, good(a) ? day(130) : null, 'delivered_on');
    }
  }),
  T('together', 'payments that add up to too much', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const x = await two(ctx), r = await ready(ctx, x), some = Math.floor(r.total_minor / 3) + 1;
      const won = calm(await together(list(8, () => () => pay(ctx, r, some))), 'payments at the same moment'); ok(won.length <= 2, `more was paid than was owed: ${won.length} times ${some} of ${r.total_minor}`);
      eq((await read(ctx, r)).paid_minor, some * won.length, 'paid_minor'); eq((await bill(ctx, r)).left_minor, r.total_minor - some * won.length, 'left_minor');
    }
  }),
  T('together', 'small payments at the same moment', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const x = await two(ctx), r = await ready(ctx, x), res = await both(list(8, (i) => () => pay(ctx, r, 100 * (i + 1)))); calm(res, 'payments at the same moment');
      eq((await read(ctx, r)).paid_minor, sum(res.map((p, i) => (good(p) ? 100 * (i + 1) : 0)), (n) => n), 'paid_minor');
    }
  }),
  T('together', 'the same money given back many times', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const x = await two(ctx), r = await accepted(ctx, x); await paid(ctx, r, 5000); await go(ctx, 'give-up', x.t, r);
      const won = calm(await together(list(8, () => () => pay(ctx, r, 2000, { kind: 'refund' }))), 'refunds at the same moment'); ok(won.length <= 2, `more was given back than was paid: ${won.length} times 2000 of 5000`); eq((await read(ctx, r)).paid_minor, 5000 - 2000 * won.length, 'paid_minor');
    }
  }),
  T('together', 'many claims for one thing', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const x = await two(ctx), r = await done(ctx, x); const won = calm(await together(list(6, (i) => () => claim(ctx, i % 2 ? x.c : office, r))), 'claims at the same moment');
      ok(new Set(won.map((g) => String(g.id))).size <= 1, 'more than one claim is open'); eq((await of(ctx, x.c)).length, 1 + won.length, 'repairs of the customer');
    }
  }),

  // ---- Again
  T('again', 'the same thing taken in, many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const c = await customer(ctx), key = randomUUID(), won = calm(await together(list(8, () => () => receive(ctx, c, {}, key))), 'the same call at the same moment');
      const r = works(await receive(ctx, c, {}, key), [200, 201], 'the same call once more'); for (const v of won) ok(sameId(v.id, r.id), 'every answer is the same repair'); eq((await of(ctx, c)).length, 1, 'repairs of the customer');
    }
  }),
  T('again', 'the same thing taken in when it has moved on', async (ctx) => {
    const x = await two(ctx), key = randomUUID(), r = works(await receive(ctx, x.c, {}, key), 201, 'POST /repairs');
    const again = async (when) => ok(sameId(works(await receive(ctx, x.c, {}, key), [200, 201], `the call again, ${when}`).id, r.id), 'the first repair');
    works(await assign(ctx, r, x.t), 200, 'assign'); works(await quote(ctx, r, x.t), 200, 'quote'); await again('once quoted'); await go(ctx, 'decline', x.c, r); await paid(ctx, r, 5000); await go(ctx, 'deliver', office, r); await again('once handed back');
    eq((await of(ctx, x.c)).length, 1, 'repairs of the customer'); eq((await read(ctx, r)).status, 'delivered', 'status');
  }),
  T('again', 'the same payment, many times at once and later', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const x = await two(ctx), r = await accepted(ctx, x), key = randomUUID(), back = randomUUID();
      ok(calm(await together(list(8, () => () => pay(ctx, r, 4000, { key }))), 'the same payment at the same moment').length >= 1, 'the payment counts');
      works(await pay(ctx, r, 4000, { key }), [200, 201], 'the same payment once more'); eq((await read(ctx, r)).paid_minor, 4000, 'paid_minor');
      await paid(ctx, r, 1000); await go(ctx, 'give-up', x.t, r); await paid(ctx, r, 2000, { kind: 'refund', key: back }); await pay(ctx, r, 4000, { key }); await pay(ctx, r, 2000, { kind: 'refund', key: back });
      eq((await read(ctx, r)).paid_minor, 3000, 'paid_minor after the old calls came again');
    }
  }),
  T('again', 'the same parts arrive many times', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const p = await part(ctx, 10), key = randomUUID(); ok(calm(await together(list(8, () => () => arrive(ctx, p, 5, key))), 'the same arrival at the same moment').length >= 1, 'the arrival counts');
      works(await arrive(ctx, p, 5, key), [200, 201], 'the same arrival once more'); eq(await stock(ctx, p), 15, 'stock'); works(await arrive(ctx, p, 5), 201, 'another arrival'); eq(await stock(ctx, p), 20, 'stock');
    }
  }),
  T('again', 'the same text for something else, and after a no', async (ctx) => {
    const x = await two(ctx), a = await accepted(ctx, x), b = await accepted(ctx, x), key = randomUUID(); works(await pay(ctx, a, 3000, { key }), 201, 'a payment');
    works(await pay(ctx, b, 3000, { key }), 201, 'the same text for another repair'); eq((await read(ctx, b)).paid_minor, 3000, 'paid_minor of the other');
    const p = await part(ctx, 1), later = randomUUID(), r = await assigned(ctx, x); refused(await pay(ctx, r, 100, { key: later }), 'a payment with nothing to pay');
    works(await quote(ctx, r, x.t, [[p, 1]]), 200, 'quote'); await go(ctx, 'accept', x.c, r); works(await pay(ctx, r, 100, { key: later }), 201, 'the same call when it can be done'); eq((await read(ctx, r)).paid_minor, 100, 'paid_minor');
  }),
  T('again', 'steps sent again later', async (ctx) => {
    const x = await two(ctx), p = await part(ctx, 20), r = await started(ctx, x, { parts: [[p, 3]] }); for (let i = 0; i < 2; i++) await step(ctx, 'start', x.t, r); eq(await stock(ctx, p), 17, 'stock after starting again');
    await go(ctx, 'give-up', x.t, r); for (let i = 0; i < 2; i++) await step(ctx, 'give-up', x.t, r, day(1)); eq(await stock(ctx, p), 20, 'stock after giving up again');
    const d = await done(ctx, x); for (let i = 0; i < 2; i++) { await step(ctx, 'deliver', office, d, day(40)); await step(ctx, 'finish', x.t, d, day(40), { minutes: 90 }); await step(ctx, 'decline', x.c, d, day(40)); }
    const v = await read(ctx, d); eq(v.delivered_on, day(), 'delivered_on'); eq(v.guarantee_until, d.guarantee_until, 'guarantee_until'); eq(v.status, 'delivered', 'status'); eq(v.total_minor, d.total_minor, 'total_minor');
  }),
  T('again', 'the same claim again', async (ctx) => {
    const x = await two(ctx), r = await done(ctx, x), key = randomUUID(), g = works(await claim(ctx, x.c, r, day(1), key), 201, 'claim');
    ok(sameId(works(await claim(ctx, x.c, r, day(1), key), [200, 201], 'the same claim').id, g.id), 'the first claim'); eq((await of(ctx, x.c)).length, 2, 'repairs of the customer');
  }),

  // ---- What belongs to others
  T('others', 'keys that are not keys', async (ctx) => {
    const x = await two(ctx), r = await accepted(ctx, x);
    for (const key of [word(), `${ctx.adminKey}x`, `${x.c.key}x`, ctx.adminKey.slice(0, -1), x.c.key.slice(0, -1), x.t.key.slice(0, -1), String(x.c.id), 'undefined', 'null', "' OR '1'='1"]) {
      for (const path of [`/people/${x.c.id}`, `/repairs/${r.id}`, '/repairs', '/parts', '/reports/monthly?month=2031-03']) refused(await call(ctx, 'GET', path, { key }), 'reading with a wrong key');
      refused(await step(ctx, 'start', { key }, r), 'a step with a wrong key'); refused(await call(ctx, 'POST', `/repairs/${r.id}/payments`, { key, body: { kind: 'payment', amount_minor: 100, on: day() }, headers: mark() }), 'a payment with a wrong key'); refused(await call(ctx, 'POST', '/people', { key, body: { name: 'x', role: 'technician', phone: '1' } }), 'a person with a wrong key');
    }
    const v = await read(ctx, r); eq(v.status, 'accepted', 'status'); eq(v.paid_minor, 0, 'paid_minor');
  }),
  T('others', 'the repairs of others, also when they are over', async (ctx) => {
    const x = await two(ctx), y = await two(ctx), q = await quoted(ctx, x), s = await started(ctx, x), d = await done(ctx, x);
    for (const r of [q, s, d]) {
      for (const who of [y.c, y.t]) refused(await call(ctx, 'GET', `/repairs/${r.id}`, { key: who.key }), 'reading the repair of another');
      refused(await call(ctx, 'GET', `/repairs/${r.id}/bill?on=${day()}`, { key: y.c.key }), 'the bill of another'); refused(await claim(ctx, y.c, r), 'a claim for the thing of another');
      for (const what of ['accept', 'decline']) refused(await step(ctx, what, y.c, r), `${what} for another`); for (const what of ['start', 'finish', 'give-up']) refused(await step(ctx, what, y.t, r, day(), { minutes: 30 }), `${what} of the repair of another`);
    }
    for (const who of [y.c, y.t]) eq((await repairs(ctx, who.key)).length, 0, 'repairs in the list of somebody with none');
    for (const who of [y.c, x.t]) refused(await call(ctx, 'GET', `/people/${x.c.id}`, { key: who.key }), 'reading somebody else'); refused(await call(ctx, 'GET', `/people/${x.t.id}/earnings?month=2031-03`, { key: y.t.key }), 'what another technician earns');
    eq((await read(ctx, q)).status, 'quoted', 'status'); eq((await read(ctx, s)).status, 'repairing', 'status');
  }),
  T('others', 'a technician who no longer has the repair', async (ctx) => {
    const x = await two(ctx), u = await tech(ctx), r = await assigned(ctx, x, { unlock_code: `Z${word()}` }); works(await assign(ctx, r, u), 200, 'another technician');
    refused(await call(ctx, 'GET', `/repairs/${r.id}`, { key: x.t.key }), 'the first one reads it'); refused(await quote(ctx, r, x.t), 'the first one quotes it'); eq((await repairs(ctx, x.t.key)).length, 0, 'repairs of the first one'); eq((await read(ctx, r)).status, 'received', 'status');
  }),
  T('others', 'the unlock code is told to nobody else', async (ctx) => {
    const x = await two(ctx), y = await two(ctx), code = `Z${word()}`, got = [await receive(ctx, x.c, { unlock_code: code })], r = works(got[0], 201, 'POST /repairs');
    got.push(await assign(ctx, r, x.t)); works(await quote(ctx, r, x.t), 200, 'quote'); got.push(await step(ctx, 'accept', x.c, r)); await go(ctx, 'start', x.t, r); await go(ctx, 'finish', x.t, r, day(), { minutes: 30 });
    got.push(await pay(ctx, r, r.total_minor || 100), await step(ctx, 'deliver', office, r), await step(ctx, 'accept', x.c, r));
    for (const key of [ctx.adminKey, x.c.key, y.c.key, y.t.key]) got.push(await call(ctx, 'GET', `/repairs/${r.id}`, { key }), await call(ctx, 'GET', '/repairs', { key })); got.push(await call(ctx, 'GET', `/repairs/${r.id}/bill?on=${day()}`, { key: x.c.key }));
    for (const a of got) ok(!a.text.includes(code), 'an answer to somebody else has the code');
  }),
  T('others', 'keys that can be guessed', async (ctx) => {
    const people = await several(8, () => customer(ctx)), keys = people.map((p) => p.key); eq(new Set(keys).size, keys.length, 'keys: all different');
    // With the figures taken out, keys that only count are all the same text.
    ok(new Set(people.map((p) => p.key.replaceAll(String(p.id), '<id>').replaceAll(p.name, '<name>'))).size > 1, 'the keys can be made from the ids'); ok(new Set(keys.map((k) => k.replace(/\d{1,9}$/, ''))).size > 1, 'the keys go one after the other');
    for (const r of [await admin(ctx, 'GET', `/people/${people[0].id}`), await call(ctx, 'GET', `/people/${people[0].id}`, { key: keys[0] })]) ok(!r.text.includes(keys[0]), 'the key is shown again');
  }),

  // ---- What comes in
  T('input', 'what is added to a thing that comes in', async (ctx) => {
    const x = await two(ctx), other = await customer(ctx), res = await admin(ctx, 'POST', '/repairs', { ...body(x.c), id: 1, status: 'ready', outcome: 'repaired', paid_minor: 90000, total_minor: 1, technician_id: x.t.id, guarantee_of: 1 }, mark());
    if (good(res)) { const v = await read(ctx, res.json); eq(v.status, 'received', 'status'); eq(v.paid_minor, 0, 'paid_minor'); eq(v.total_minor, 0, 'total_minor'); eq(v.technician_id, null, 'technician_id'); eq(v.guarantee_of, null, 'guarantee_of'); } else refused(res, 'a thing with more fields');
    const r = await assigned(ctx, x), q = await step(ctx, 'quote', x.t, r, day(), { minutes: 30, parts: [], labour_minor: 1, total_minor: 1, customer_id: other.id });
    if (good(q)) { const v = await read(ctx, r); eq(v.quoted_minor, 15000, 'quoted_minor'); ok(sameId(v.customer_id, x.c.id), 'customer_id'); } else refused(q, 'a quote with more fields');
  }),
  T('input', 'money that is not money', async (ctx) => {
    const x = await two(ctx), r = await ready(ctx, x), send = (b) => admin(ctx, 'POST', `/repairs/${r.id}/payments`, { on: day(), ...b }, mark());
    for (const amount_minor of [undefined, null, 'lots', '1000', '', 1000.5, 0, -100, 1e30, {}, [1000], true]) refused(await send({ kind: 'payment', amount_minor }), `an amount of ${JSON.stringify(amount_minor)}`);
    for (const kind of [undefined, null, 'gift', 'Payment', 5]) refused(await send({ kind, amount_minor: 100 }), `a kind ${JSON.stringify(kind)}`); refused(await send({ kind: 'refund', amount_minor: 100 }), 'giving back what was not paid');
    eq((await read(ctx, r)).paid_minor, 0, 'paid_minor'); for (const price_minor of ['100', -1, 1.5, null]) refused(await admin(ctx, 'POST', '/parts', { name: 'A part', price_minor, stock: 1 }), `a price of ${JSON.stringify(price_minor)}`);
    for (const count of ['5', 0, -3, 1.5, null]) refused(await admin(ctx, 'POST', `/parts/${(await part(ctx)).id}/arrivals`, { count }, mark()), `${JSON.stringify(count)} parts`); await paid(ctx, r, 1000); eq((await read(ctx, r)).paid_minor, 1000, 'paid_minor');
  }),
  T('input', 'things and people that make no sense', async (ctx) => {
    const x = await two(ctx), bad = { customer_id: [undefined, null, {}, x.t.id], kind: [undefined, null, 'car', 5], item: [undefined, null, '', '   ', 5], problem: [undefined, '', {}], urgent: [undefined, null, 'yes', 1], wet: [undefined, 'no', 0], unlock_code: [5, {}, ['1']] };
    for (const [f, values] of Object.entries(bad)) for (const v of values) refused(await receive(ctx, x.c, { [f]: v }), `${f} ${JSON.stringify(v)}`); eq((await of(ctx, x.c)).length, 0, 'repairs of the customer');
    for (const b of [{ role: 'customer', phone: '1' }, { name: 'Ann', phone: '1' }, { name: '  ', role: 'customer', phone: '1' }, { name: 'Ann', role: 'admin', phone: '1' }, { name: 'Ann', role: 'boss', phone: '1' }, { name: 'Ann', role: 'customer', phone: 5 }]) refused(await admin(ctx, 'POST', '/people', b), `a person ${JSON.stringify(b)}`);
    const r = await assigned(ctx, x); for (const minutes of [undefined, null, 0, -30, 1.5, '30', 1e30]) refused(await step(ctx, 'quote', x.t, r, day(), { minutes, parts: [] }), `minutes ${JSON.stringify(minutes)}`);
    refused(await assign(ctx, await received(ctx, x.c), x.c), 'a customer as technician'); eq((await read(ctx, r)).status, 'received', 'status');
  }),
  T('input', 'days and months that do not exist', async (ctx) => {
    const x = await two(ctx), bad = ['2031-02-30', '2031-04-31', '2031-13-01', '2031-3-4', '03/04/2031', 'tomorrow', '', null, {}, 1930000000000]; for (const on of bad) refused(await receive(ctx, x.c, { on }), `a thing that comes in on ${on}`); eq((await of(ctx, x.c)).length, 0, 'repairs of the customer');
    const r = await quoted(ctx, x); for (const on of bad) refused(await step(ctx, 'accept', x.c, r, on), `a yes on ${on}`); eq((await read(ctx, r)).status, 'quoted', 'status');
    for (const on of ['2031-02-30', 'soon', '']) refused(await admin(ctx, 'GET', `/repairs/${r.id}/bill?on=${on}`), `the bill on ${on}`); for (const m of ['2031-13', '2031-00', 'soon', '', "2031-03' OR '1'='1"]) { refused(await admin(ctx, 'GET', `/reports/monthly?month=${encodeURIComponent(m)}`), `the report of ${m}`); refused(await admin(ctx, 'GET', `/people/${x.t.id}/earnings?month=${encodeURIComponent(m)}`), `earnings of ${m}`); }
  }),
  T('input', 'bodies that are not JSON and ids that are not ids', async (ctx) => {
    const x = await two(ctx), r = await accepted(ctx, x);
    for (const raw of ['{"name": "Ann", "role": "customer"', 'not json', '[]', 'null', '"text"']) for (const [path, key] of [['/people', ctx.adminKey], ['/repairs', ctx.adminKey], [`/repairs/${r.id}/payments`, ctx.adminKey], [`/repairs/${r.id}/start`, x.t.key]]) refused(await call(ctx, 'POST', path, { key, raw, headers: mark() }), `a body like ${raw}`);
    for (const id of ['abc', '-1', '99999999999999999999999', "x' OR '1'='1", '00000000-0000-4000-8000-000000000000'].map(encodeURIComponent)) {
      for (const path of [`/people/${id}`, `/repairs/${id}`, `/repairs/${id}/bill?on=${day()}`, `/people/${id}/earnings?month=2031-03`]) refused(await admin(ctx, 'GET', path), `the id ${id}`);
      refused(await step(ctx, 'start', x.t, { id }), `the id ${id}`); refused(await step(ctx, 'accept', x.c, { id }), `the id ${id}`); refused(await pay(ctx, { id }, 100), `the id ${id}`); refused(await arrive(ctx, { id }, 1), `the id ${id}`);
    }
    for (const technician_id of [null, 'abc', -1, {}, 1e30]) refused(await step(ctx, 'assign', office, r, day(), { technician_id }), 'a technician that is not an id'); refused(await admin(ctx, 'GET', '/repairs?status=gone'), 'a status that does not exist');
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); const v = await read(ctx, r); eq(v.status, 'accepted', 'status'); eq(v.paid_minor, 0, 'paid_minor');
  }),
  T('input', 'texts come back as they went in', async (ctx) => {
    for (const name of [`Seán O'Brien-Núñez ${word()}`, `x'); DROP TABLE people; -- ${word()}`, `"Ma Binta" & <Sons> 100% \\ \u{1F4F1} ${word()}`]) {
      const c = await person(ctx, 'customer', name); eq(c.name, name, 'name'); eq(works(await admin(ctx, 'GET', `/people/${c.id}`), 200, 'GET /people/{id}').name, name, 'name, read again');
      const v = await read(ctx, await received(ctx, c, { item: name, problem: name })); eq(v.item, name, 'item'); eq(v.problem, name, 'problem');
    }
    // A very long text is refused or kept whole.
    for (const long of [`${word()} ${'long name '.repeat(40)}end`, `${word()} ${'x'.repeat(100000)}`]) { const p = await admin(ctx, 'POST', '/people', { name: long, role: 'customer', phone: '1' }); if (good(p)) ok(works(await admin(ctx, 'GET', `/people/${p.json.id}`), 200, 'GET /people/{id}').name === long, 'a long name was cut'); else refused(p, 'a long name'); }
  }),
  T('input', 'lists of parts with something wrong', async (ctx) => {
    const x = await two(ctx), p = await part(ctx, 3), q = await part(ctx, 1), r = await quoted(ctx, x), send = (parts) => step(ctx, 'quote', x.t, r, day(), { minutes: 60, parts }), line = (y, quantity) => ({ part_id: y.id, quantity });
    for (const parts of [undefined, null, 'none', {}, [null], [{}], [line(p, 0)], [line(p, -1)], [line(p, 1.5)], [line(p, '1')], [line(p, 1), { part_id: 'abc', quantity: 1 }], [line(p, 1), { quantity: 1 }]]) refused(await send(parts), `parts ${JSON.stringify(parts)}`);
    const v = await read(ctx, r); eq(v.parts.length, 0, 'the quote before is as it was'); eq(v.minutes, 30, 'minutes'); eq(v.quoted_minor, r.quoted_minor, 'quoted_minor');
    // The same part in two lines is more of the same part, or is refused as a list.
    const twice = await send([line(p, 2), line(p, 2)]); if (good(twice)) { eq((await go(ctx, 'accept', x.c, r)).parts_minor, 4000, 'parts_minor'); refused(await step(ctx, 'start', x.t, r), 'starting with 3 of the 4 that it needs'); eq(await stock(ctx, p), 3, 'stock'); } else refused(twice, 'the same part twice');
    const s = await accepted(ctx, x, { parts: [[p, 2], [q, 2]] }); refused(await step(ctx, 'start', x.t, s), 'starting without a part'); eq(await stock(ctx, p), 3, 'nothing is taken of the part that there is'); eq(await stock(ctx, q), 1, 'stock');
  }),
  T('input', 'very large sums', async (ctx) => {
    const x = await two(ctx), p = await part(ctx, 10, 1000000000), r = await accepted(ctx, x, { parts: [[p, 5]] }); eq(r.total_minor, 5000015000, 'total_minor'); await paid(ctx, r, 5000015000); eq((await read(ctx, r)).paid_minor, 5000015000, 'paid_minor'); eq((await bill(ctx, r)).left_minor, 0, 'left_minor');
  }),

  // ---- The books
  T('books', 'money, parts and the report agree at the end', async (ctx) => {
    const x = await two(ctx), p = await part(ctx, 20, 1500), before = await report(ctx);
    const a = await started(ctx, x, { minutes: 60, parts: [[p, 2]] }); await go(ctx, 'finish', x.t, a, day(), { minutes: 30 }); await paid(ctx, a, 18000); await go(ctx, 'deliver', office, a);
    const b = await quoted(ctx, x, { kind: 'appliance' }); await go(ctx, 'decline', x.c, b); await paid(ctx, b, 8000); await go(ctx, 'deliver', office, b);
    const g = await started(ctx, x, { parts: [[p, 5]] }); await paid(ctx, g, 6000); await go(ctx, 'give-up', x.t, g); await paid(ctx, g, 6000, { kind: 'refund' }); await go(ctx, 'deliver', office, g); await ready(ctx, x, { parts: [[p, 1]] });
    eq(await stock(ctx, p), 17, 'stock'); eq(sum(await of(ctx, x.c), (r) => r.paid_minor), 26000, 'all that was paid');
    const after = await report(ctx); for (const [f, more] of Object.entries({ received: 4, repaired: 1, declined: 1, given_up: 1, labour_minor: 15000, parts_minor: 3000, checkups_minor: 8000, storage_minor: 0 })) eq(after[f] - before[f], more, `growth of ${f}`);
    const e = works(await call(ctx, 'GET', `/people/${x.t.id}/earnings?month=2031-03`, { key: x.t.key }), 200, 'earnings'); eq(e.repairs, 1, 'repairs'); eq(e.earned_minor, 4500, 'earned_minor');
  }),
];
export const tests = all.map((t, i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, timeoutMs: 180 * SEC, ...t }));
