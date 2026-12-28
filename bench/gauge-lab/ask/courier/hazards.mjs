// The second exam of the parcel delivery: what no brief says and any sound service does. Black-box HTTP tests that look at the
// state at the end, read by the API. Where full.md leaves freedom every sound answer is accepted. Each test makes its own data.
// Every moment is given in the calls, so the result does not depend on the hour of the run.
// People are made one after the other: only the calls under test go at the same moment.
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR;
const MONDAY = Date.UTC(2031, 2, 3, 10);
const at = (ms = 0) => new Date(MONDAY + ms).toISOString().replace(/\.\d+Z$/, 'Z');
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const word = () => randomBytes(5).toString('hex');
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const works = (res, status, what) => { if (![status].flat().includes(res.status)) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 200)}`); return res.json; };
const good = (res) => res.status === 200 || res.status === 201;
// Of several calls at the same moment some can be refused, also with a "busy, try again" (503). No other failure is sound.
const calm = (all, what) => { for (const r of all) ok(good(r) || (r.status >= 400 && r.status < 500) || r.status === 503, `${what}: got ${r.status}`); return all.filter(good).map((r) => r.json); };
const mix = (all) => { const a = [...all]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const together = (calls) => Promise.all(mix(calls).map((f) => f()));
const inTurn = async (calls) => { const got = []; for (const f of calls) got.push(await f()); return got; };
async function several(n, make) { const all = []; for (let i = 0; i < n; i++) all.push(await make(i)); return all; }
const sum = (all, of) => all.reduce((n, x) => n + of(x), 0);

// ---- Calls
const call = (ctx, method, path, options) => ctx.req(method, path, { timeoutMs: 30 * SEC, ...options });
const admin = (ctx, method, path, body, headers) => call(ctx, method, path, { key: ctx.adminKey, body, headers });
const money = (ctx, who, kind, amount, key = randomUUID()) => admin(ctx, 'POST', `/people/${who.id}/money`, { kind, amount_minor: amount }, { 'Idempotency-Key': key });
const paid = async (ctx, who, kind, amount) => works(await money(ctx, who, kind, amount), 201, `money ${kind}`);
async function person(ctx, role, name = `${ctx.prefix} ${word()}`) {
  const p = works(await admin(ctx, 'POST', '/people', { name, role }), 201, 'POST /people');
  ok(p?.id !== undefined && p.id !== null && typeof p.api_key === 'string' && p.api_key, 'POST /people: id and api_key are needed');
  return { id: p.id, key: p.api_key, name: p.name };
}
const rider = (ctx) => person(ctx, 'rider');
async function shop(ctx, amount = 100000) { const s = await person(ctx, 'shop'); if (amount) await paid(ctx, s, 'topup', amount); return s; }
async function get(ctx, who) {
  const p = works(await admin(ctx, 'GET', `/people/${who.id}`), 200, 'GET /people/{id}');
  ok(isInt(p?.balance_minor), 'balance_minor has to be an integer');
  return p;
}
const balance = async (ctx, who) => (await get(ctx, who)).balance_minor;
const cash = async (ctx, who) => (await get(ctx, who)).cash_minor;
const body = (more = {}) => ({ zone: 1, weight_g: 1000, cod_minor: 0, value_minor: 0, recipient: 'Fatu Kamara', address: '12 Siaka Stevens Street', at: at(), ...more });
const request = (ctx, s, more, key = randomUUID()) => call(ctx, 'POST', '/parcels', { key: s.key, body: body(more), headers: { 'Idempotency-Key': key } });
const requested = async (ctx, s, more) => works(await request(ctx, s, more), 201, 'POST /parcels');
const step = (ctx, what, who, p, when = at(), more = {}) => call(ctx, 'POST', `/parcels/${p.id}/${what}`, { key: who.key ?? ctx.adminKey, body: { ...more, at: when } });
const go = async (ctx, what, who, p, when, more) => works(await step(ctx, what, who, p, when, more), 200, `${what} a parcel`);
const office = {};
const assign = (ctx, p, r, when = at()) => step(ctx, 'assign', office, p, when, { rider_id: r.id });
const read = async (ctx, p, key = ctx.adminKey) => works(await call(ctx, 'GET', `/parcels/${p.id}`, { key }), 200, 'GET /parcels/{id}');
async function parcels(ctx, key = ctx.adminKey) {
  const all = works(await call(ctx, 'GET', '/parcels', { key }), 200, 'GET /parcels')?.parcels;
  ok(Array.isArray(all), 'GET /parcels: "parcels" has to be a list');
  return all;
}
const of = async (ctx, s) => (await parcels(ctx)).filter((p) => sameId(p.shop_id, s.id));
async function assigned(ctx, s, r, more) { const p = await requested(ctx, s, more); works(await assign(ctx, p, r, p.requested_at), 200, 'assign'); return p; }
async function collected(ctx, s, r, more) { const p = await assigned(ctx, s, r, more); await go(ctx, 'collect', r, p, p.requested_at); return p; }
async function returning(ctx, s, r, more) { const p = await collected(ctx, s, r, more); await go(ctx, 'fail', r, p, at(HOUR)); await go(ctx, 'fail', r, p, at(DAY)); return p; }
const deliver = (ctx, r, p, when = at(HOUR), code = p.code) => step(ctx, 'deliver', r, p, when, { code });
const wrongCode = (code, k = 1) => String((Number(code) + k) % 1000000).padStart(6, '0');
async function report(ctx, month = '2031-03') {
  const r = works(await admin(ctx, 'GET', `/reports/monthly?month=${month}`), 200, 'GET /reports/monthly');
  for (const f of ['parcels', 'delivered', 'returned', 'fees_minor', 'cod_minor']) ok(isInt(r?.[f]), `report: ${f} has to be an integer`);
  return r;
}

const T = (kind, name, fn) => ({ kind, name, fn });
const all = [
  // ---- At the same moment
  T('together', 'many requests with little money', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const s = await shop(ctx, 0);
      for (let i = 0; i < 9; i++) await requested(ctx, s, { zone: 3, at: at(-(i + 1) * DAY) });
      const had = await balance(ctx, s);
      const won = calm(await together(list(8, () => () => request(ctx, s, { zone: 3 }))), 'requests at the same moment');
      const now = await balance(ctx, s);
      ok(now >= -5000, `the shop owes more than the limit: ${now}`);
      eq(now, had - sum(won, (p) => p.fee_minor), 'balance and the fees');
      eq((await of(ctx, s)).length, 9 + won.length, 'parcels of the shop');
    }
  }),
  T('together', 'many requests of one shop on one day', async (ctx) => {
    for (let round = 0; round < 2; round++) {
      const s = await shop(ctx), had = await balance(ctx, s);
      for (let i = 0; i < 8; i++) await requested(ctx, s);
      calm(await together(list(8, () => () => request(ctx, s))), 'requests at the same moment');
      const mine = await of(ctx, s);
      eq(mine.filter((p) => p.fee_minor === 180).length, Math.max(0, mine.length - 10), 'parcels with a discount');
      eq(await balance(ctx, s), had - sum(mine, (p) => p.fee_minor), 'balance and the fees');
    }
  }),
  T('together', 'many parcels for one rider', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const s = await shop(ctx), r = await rider(ctx), some = await several(10, () => requested(ctx, s));
      const won = calm(await together(some.map((p) => () => assign(ctx, p, r))), 'assignments at the same moment');
      ok(won.length >= 1 && won.length <= 6, `parcels of one rider: ${won.length}`);
      eq((await parcels(ctx, r.key)).length, won.length, 'parcels in the list of the rider');
    }
  }),
  T('together', 'one parcel for many riders', async (ctx) => {
    const s = await shop(ctx), riders = await several(6, () => rider(ctx));
    for (let round = 0; round < 3; round++) {
      const p = await requested(ctx, s);
      ok(calm(await together(riders.map((r) => () => assign(ctx, p, r))), 'assignments at the same moment').length >= 1, 'somebody gets it');
      const v = await read(ctx, p);
      const has = [];
      for (const r of riders) if ((await parcels(ctx, r.key)).some((x) => sameId(x.id, p.id))) has.push(r);
      eq(has.length, 1, 'riders who have it'); ok(sameId(has[0].id, v.rider_id), 'the rider of the parcel');
    }
  }),
  T('together', 'the same delivery many times', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const s = await shop(ctx), r = await rider(ctx), p = await collected(ctx, s, r, { cod_minor: 5000 }), had = await balance(ctx, s);
      ok(calm(await together(list(8, () => () => deliver(ctx, r, p))), 'deliveries at the same moment').length >= 1, 'the parcel is delivered');
      eq(await balance(ctx, s), had + 4900, 'the shop is credited once'); eq(await cash(ctx, r), 5000, 'cash of the rider'); eq(await balance(ctx, r), 120, 'the rider earns once');
    }
  }),
  T('together', 'the same hand back many times', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const s = await shop(ctx), r = await rider(ctx), p = await returning(ctx, s, r), had = await balance(ctx, s);
      ok(calm(await together(list(8, () => () => step(ctx, 'return', r, p, at(2 * DAY)))), 'hand backs at the same moment').length >= 1, 'the parcel is handed back');
      eq(await balance(ctx, s), had - 100, 'the return is charged once'); eq(await balance(ctx, r), 100, 'the rider earns once');
    }
  }),
  T('together', 'the same cancellation many times', async (ctx) => {
    const s = await shop(ctx), r = await rider(ctx);
    for (let round = 0; round < 3; round++) {
      const had = await balance(ctx, s), p = await assigned(ctx, s, r);
      ok(calm(await together(list(8, () => () => step(ctx, 'cancel', s, p, at(10 * MIN)))), 'cancellations at the same moment').length >= 1, 'the parcel is cancelled');
      eq((await read(ctx, p)).status, 'cancelled', 'status'); eq(await balance(ctx, s), had - 100, 'the money comes back once');
    }
  }),
  T('together', 'collected and cancelled at the same moment', async (ctx) => {
    const s = await shop(ctx);
    for (let round = 0; round < 5; round++) {
      const r = await rider(ctx), had = await balance(ctx, s), p = await assigned(ctx, s, r);
      calm(await together([...list(3, () => () => step(ctx, 'collect', r, p, at(10 * MIN))), ...list(3, () => () => step(ctx, 'cancel', s, p, at(10 * MIN)))]), 'collect and cancel at the same moment');
      const v = await read(ctx, p);
      ok(['collected', 'cancelled'].includes(v.status), `the parcel is collected or cancelled, it is ${v.status}`);
      eq(await balance(ctx, s), v.status === 'collected' ? had - 200 : had - 100, `balance of a parcel that is ${v.status}`);
    }
  }),
  T('together', 'delivered and marked lost at the same moment', async (ctx) => {
    for (let round = 0; round < 5; round++) {
      const s = await shop(ctx), r = await rider(ctx), p = await collected(ctx, s, r, { cod_minor: 1000, value_minor: 700 }), had = await balance(ctx, s);
      calm(await together([...list(3, () => () => deliver(ctx, r, p)), ...list(3, () => () => step(ctx, 'lost', office, p, at(HOUR)))]), 'delivery and loss at the same moment');
      const v = await read(ctx, p);
      ok(['delivered', 'lost'].includes(v.status), `the parcel ends one way, it is ${v.status}`);
      eq(await balance(ctx, s), v.status === 'delivered' ? had + 980 : had + 900, `balance of the shop, ${v.status}`);
      eq(await cash(ctx, r), v.status === 'delivered' ? 1000 : 0, 'cash of the rider'); eq(await balance(ctx, r), v.status === 'delivered' ? 120 : 0, 'what the rider earned');
    }
  }),
  T('together', 'several deliveries of one rider at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const s = await shop(ctx), r = await rider(ctx), some = await several(5, () => collected(ctx, s, r, { cod_minor: 1000 })), had = await balance(ctx, s);
      const done = calm(await together(some.map((p) => () => deliver(ctx, r, p))), 'deliveries at the same moment');
      eq(await cash(ctx, r), 1000 * done.length, 'cash of the rider'); eq(await balance(ctx, r), 120 * done.length, 'what the rider earned'); eq(await balance(ctx, s), had + 980 * done.length, 'balance of the shop');
    }
  }),
  T('together', 'money in while it is spent', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const s = await shop(ctx), had = await balance(ctx, s);
      const res = await together([
        ...list(6, () => async () => { const amount = randomInt(100, 900); return { amount, r: await money(ctx, s, 'topup', amount) }; }),
        ...list(4, () => async () => ({ amount: null, r: await request(ctx, s) })),
      ]);
      calm(res.map((x) => x.r), 'payments and requests at the same moment');
      eq(await balance(ctx, s), had + sum(res.filter((x) => good(x.r)), (x) => x.amount ?? -x.r.json.fee_minor), 'balance');
    }
  }),
  T('together', 'payouts at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const s = await shop(ctx, 1000);
      const done = calm(await together(list(8, () => () => money(ctx, s, 'payout', 300))), 'payouts at the same moment');
      ok(done.length <= 3, `more was paid out than there was: ${done.length} times 300 of 1000`);
      eq(await balance(ctx, s), 1000 - 300 * done.length, 'balance');
    }
  }),
  T('together', 'cash handed in and wages paid at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const s = await shop(ctx), r = await rider(ctx), p = await collected(ctx, s, r, { zone: 2, cod_minor: 1000 });
      works(await deliver(ctx, r, p), 200, 'deliver');
      const hand = calm(await together(list(8, () => () => money(ctx, r, 'handover', 300))), 'handovers at the same moment');
      const wage = calm(await together(list(8, () => () => money(ctx, r, 'wage', 50))), 'wages at the same moment');
      ok(hand.length <= 3 && wage.length <= 3, 'more than there was');
      eq(await cash(ctx, r), 1000 - 300 * hand.length, 'cash'); eq(await balance(ctx, r), 180 - 50 * wage.length, 'what the rider is owed');
    }
  }),
  T('together', 'the same failed attempt many times', async (ctx) => {
    const s = await shop(ctx);
    for (let round = 0; round < 3; round++) {
      const r = await rider(ctx), p = await collected(ctx, s, r);
      ok(calm(await together(list(8, () => () => step(ctx, 'fail', r, p, at(HOUR)))), 'failed attempts at the same moment').length >= 1, 'the attempt is recorded');
      const v = await read(ctx, p);
      eq(v.attempts, 1, 'attempts'); eq(v.status, 'collected', 'status');
    }
  }),
  T('together', 'wrong codes at the same moment', async (ctx) => {
    const s = await shop(ctx);
    for (let round = 0; round < 3; round++) {
      const r = await rider(ctx), p = await collected(ctx, s, r);
      const res = await together(list(8, (i) => () => deliver(ctx, r, p, at(HOUR), wrongCode(p.code, i + 1))));
      eq(calm(res, 'wrong codes at the same moment').length, 0, 'wrong codes that work');
      // Those that were told to try again do not count as tries.
      for (let tried = res.filter((x) => x.status !== 503).length; tried < 3; tried++) refused(await deliver(ctx, r, p, at(HOUR), wrongCode(p.code, 9)), 'a wrong code');
      refused(await deliver(ctx, r, p), 'the right code after many wrong ones');
      eq((await read(ctx, p)).status, 'collected', 'status');
    }
  }),

  // ---- Again
  T('again', 'the same request, many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const s = await shop(ctx), key = randomUUID(), had = await balance(ctx, s);
      const done = calm(await together(list(8, () => () => request(ctx, s, {}, key))), 'the same request at the same moment');
      const p = works(await request(ctx, s, {}, key), [200, 201], 'the same request once more');
      for (const x of done) ok(sameId(x.id, p.id), 'every answer is the same parcel');
      eq((await of(ctx, s)).length, 1, 'parcels of the shop'); eq(await balance(ctx, s), had - 200, 'balance');
    }
  }),
  T('again', 'the same request when the parcel has moved on', async (ctx) => {
    const s = await shop(ctx), other = await shop(ctx), r = await rider(ctx), key = randomUUID(), had = await balance(ctx, s);
    const send = async (when) => works(await request(ctx, s, {}, key), [200, 201], `the request again, ${when}`);
    const p = works(await request(ctx, s, {}, key), 201, 'POST /parcels');
    works(await assign(ctx, p, r), 200, 'assign'); await go(ctx, 'collect', r, p, at()); ok(sameId((await send('once collected')).id, p.id), 'the first parcel');
    works(await deliver(ctx, r, p), 200, 'deliver'); ok(sameId((await send('once delivered')).id, p.id), 'the first parcel');
    eq((await of(ctx, s)).length, 1, 'parcels of the shop'); eq(await balance(ctx, s), had - 200, 'balance');
    const q = works(await request(ctx, other, {}, key), 201, 'another shop with the same text');
    ok(!sameId(q.id, p.id), 'the text of another shop is another parcel');
  }),
  T('again', 'the same money, many times at once and later', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const s = await shop(ctx, 0), key = randomUUID(), out = randomUUID();
      ok(calm(await together(list(8, () => () => money(ctx, s, 'topup', 5000, key))), 'the same entry at the same moment').length >= 1, 'the entry counts');
      works(await money(ctx, s, 'topup', 5000, key), [200, 201], 'the same entry once more'); eq(await balance(ctx, s), 5000, 'balance');
      works(await money(ctx, s, 'payout', 4000, out), 201, 'a payout'); await paid(ctx, s, 'topup', 700);
      await money(ctx, s, 'topup', 5000, key); await money(ctx, s, 'payout', 4000, out);
      eq(await balance(ctx, s), 1700, 'balance after the old calls came again');
    }
  }),
  T('again', 'steps sent again later', async (ctx) => {
    const s = await shop(ctx), r = await rider(ctx);
    const p = await collected(ctx, s, r, { cod_minor: 1000 });
    works(await deliver(ctx, r, p), 200, 'deliver');
    const had = await balance(ctx, s), q = await returning(ctx, s, r);
    for (let i = 0; i < 2; i++) await deliver(ctx, r, p, at(2 * DAY));
    eq(await cash(ctx, r), 1000, 'cash of the rider'); eq(await balance(ctx, r), 120, 'what the rider earned');
    await go(ctx, 'return', r, q, at(2 * DAY));
    for (let i = 0; i < 2; i++) { await step(ctx, 'return', r, q, at(3 * DAY)); await step(ctx, 'fail', r, q, at(3 * DAY)); }
    const g = await assigned(ctx, s, r); await go(ctx, 'cancel', s, g, at(MIN));
    for (let i = 0; i < 2; i++) await step(ctx, 'cancel', s, g, at(HOUR));
    eq(await balance(ctx, s), had - 200 - 100 - 100, 'balance of the shop'); eq(await balance(ctx, r), 220, 'what the rider earned');
    eq((await read(ctx, q)).closed_at, at(2 * DAY), 'closed_at');
  }),

  // ---- What belongs to others
  T('others', 'keys that are not keys', async (ctx) => {
    const s = await shop(ctx), r = await rider(ctx), p = await collected(ctx, s, r), had = await balance(ctx, s);
    const wrong = [word(), `${ctx.adminKey}x`, `${s.key}x`, ctx.adminKey.slice(0, -1), s.key.slice(0, -1), r.key.slice(0, -1), String(s.id), 'undefined', 'null', "' OR '1'='1"];
    for (const key of wrong) {
      const res = await inTurn([
        () => call(ctx, 'GET', `/people/${s.id}`, { key }), () => call(ctx, 'GET', `/parcels/${p.id}`, { key }), () => call(ctx, 'GET', '/parcels', { key }), () => call(ctx, 'GET', '/reports/monthly?month=2031-03', { key }),
        () => call(ctx, 'POST', `/people/${s.id}/money`, { key, body: { kind: 'topup', amount_minor: 1000 }, headers: { 'Idempotency-Key': randomUUID() } }),
        () => call(ctx, 'POST', '/people', { key, body: { name: 'x', role: 'rider' } }), () => deliver(ctx, { key }, p), () => step(ctx, 'lost', { key }, p, at(HOUR)),
      ]);
      for (const x of res) refused(x, 'a call with a wrong key');
    }
    eq((await read(ctx, p)).status, 'collected', 'status'); eq(await balance(ctx, s), had, 'balance');
  }),
  T('others', 'the parcels of others, also when they are over', async (ctx) => {
    const s = await shop(ctx), t = await shop(ctx), r = await rider(ctx), q = await rider(ctx);
    const gone = await requested(ctx, s); await go(ctx, 'cancel', s, gone, at(MIN));
    const done = await collected(ctx, s, r); works(await deliver(ctx, r, done), 200, 'deliver');
    const back = await returning(ctx, s, r), waiting = await assigned(ctx, s, r), had = await balance(ctx, s);
    for (const p of [gone, done, back, waiting]) {
      for (const who of [t, q]) refused(await call(ctx, 'GET', `/parcels/${p.id}`, { key: who.key }), 'reading the parcel of another');
      refused(await step(ctx, 'cancel', t, p, at(2 * DAY)), 'cancelling the parcel of another shop');
      for (const what of ['collect', 'fail', 'return']) refused(await step(ctx, what, q, p, at(2 * DAY)), `${what} of the parcel of another rider`);
      refused(await deliver(ctx, q, p, at(2 * DAY), '000000'), 'delivering the parcel of another rider');
    }
    for (const who of [t, q]) eq((await parcels(ctx, who.key)).length, 0, 'parcels in the list of somebody with none');
    eq((await read(ctx, waiting)).status, 'assigned', 'status'); eq(await balance(ctx, s), had, 'balance');
  }),
  T('others', 'a rider who no longer has the parcel', async (ctx) => {
    const s = await shop(ctx), a = await rider(ctx), b = await rider(ctx), p = await assigned(ctx, s, a);
    works(await assign(ctx, p, b, at(MIN)), 200, 'another rider');
    refused(await call(ctx, 'GET', `/parcels/${p.id}`, { key: a.key }), 'the first rider reads it');
    refused(await step(ctx, 'collect', a, p, at(HOUR)), 'the first rider collects it');
    eq((await parcels(ctx, a.key)).length, 0, 'parcels of the first rider'); eq((await read(ctx, p)).status, 'assigned', 'status');
  }),
  T('others', 'the code is shown to nobody else', async (ctx) => {
    const s = await shop(ctx), t = await shop(ctx), r = await rider(ctx), p = await assigned(ctx, s, r), key = randomUUID();
    const { code } = p;
    const answers = [await step(ctx, 'collect', r, p, at())];
    for (const who of [r.key, ctx.adminKey, t.key]) answers.push(await call(ctx, 'GET', `/parcels/${p.id}`, { key: who }), await call(ctx, 'GET', '/parcels', { key: who }));
    answers.push(await deliver(ctx, r, p, at(HOUR), wrongCode(code)), await step(ctx, 'cancel', s, p, at(HOUR)), await step(ctx, 'fail', r, p, at(HOUR)), await step(ctx, 'unblock', office, p, at(HOUR)));
    for (const x of answers.slice(0, -3)) ok(!x.text.includes(`"${code}"`), 'an answer to somebody else has the code');
    for (const x of [answers.at(-2), answers.at(-1)]) ok(!x.text.includes(`"${code}"`), 'an answer to somebody else has the code');
    for (const x of answers) ok(!new RegExp(`(is|was|code) ${code}(?!\\d)`).test(x.text), 'a message tells the code');
  }),
  T('others', 'codes and keys that can be guessed', async (ctx) => {
    const s = await shop(ctx), some = await several(8, () => requested(ctx, s)), people = await several(8, () => shop(ctx, 0));
    const codes = some.map((p) => { ok(/^\d{6}$/.test(p.code), 'a code of six digits'); return Number(p.code); });
    ok(new Set(codes).size >= 7, 'the codes are the same for many parcels');
    const gaps = codes.slice(1).map((x, i) => x - codes[i]);
    ok(!gaps.every((g) => Math.abs(g) <= 1000), 'the codes go one after the other');
    const keys = people.map((n) => [n.key, [[n.id, '<id>'], [n.name, '<name>']]]);
    eq(new Set(keys.map(([v]) => v)).size, keys.length, 'keys: all different');
    // Made only of what everybody knows: with the id and the name taken out, all are the same text.
    const bare = keys.map(([v, known]) => known.reduce((t, [x, tag]) => t.replaceAll(String(x), tag), v));
    ok(new Set(bare).size > 1, 'the keys can be made from the ids');
    for (const r of [await admin(ctx, 'GET', `/people/${people[0].id}`), await call(ctx, 'GET', `/people/${people[0].id}`, { key: people[0].key })]) ok(!r.text.includes(people[0].key), 'the key is shown again');
  }),

  // ---- What comes in
  T('input', 'what a shop adds to a request', async (ctx) => {
    const s = await shop(ctx), other = await shop(ctx), r = await rider(ctx), had = await balance(ctx, s), otherHad = await balance(ctx, other);
    const res = await call(ctx, 'POST', '/parcels', { key: s.key, headers: { 'Idempotency-Key': randomUUID() }, body: { ...body(), shop_id: other.id, fee_minor: 1, status: 'delivered', rider_id: r.id, code: '111111', attempts: 2 } });
    if (good(res)) {
      const v = await read(ctx, res.json);
      ok(sameId(v.shop_id, s.id), 'the parcel is of the one who calls'); eq(v.fee_minor, 200, 'the service sets the fee'); eq(v.status, 'requested', 'status'); eq(v.rider_id, null, 'no rider yet'); eq(v.attempts, 0, 'attempts');
      eq(await balance(ctx, s), had - 200, 'balance of the one who calls');
    } else { refused(res, 'a request with more fields'); eq(await balance(ctx, s), had, 'balance'); }
    eq(await balance(ctx, other), otherHad, 'balance of the other');
    const made = await admin(ctx, 'POST', '/people', { name: `Ann ${word()}`, role: 'rider', balance_minor: 5000, cash_minor: -5000 });
    if (good(made)) { eq(await balance(ctx, made.json), 0, 'nobody sets their first balance'); eq(await cash(ctx, made.json), 0, 'cash'); } else refused(made, 'a person with more fields');
  }),
  T('input', 'money that is not money', async (ctx) => {
    const s = await shop(ctx, 5000), r = await rider(ctx);
    const send = (b, who = s) => admin(ctx, 'POST', `/people/${who.id}/money`, b, { 'Idempotency-Key': randomUUID() });
    for (const amount_minor of [null, 'lots', '1000', '', 1000.5, 0, -100, 1e30, {}, [1000], true]) refused(await send({ kind: 'topup', amount_minor }), `an amount of ${JSON.stringify(amount_minor)}`);
    refused(await send({ kind: 'payout', amount_minor: -100 }), 'a payout below zero');
    for (const kind of [undefined, null, 'gift', 'Topup', 5]) refused(await send({ kind, amount_minor: 100 }), `a kind ${JSON.stringify(kind)}`);
    for (const kind of ['handover', 'wage']) refused(await send({ kind, amount_minor: 100 }), `${kind} of a shop`);
    for (const kind of ['topup', 'payout']) refused(await send({ kind, amount_minor: 100 }, r), `${kind} of a rider`);
    eq(await balance(ctx, s), 5000, 'balance'); eq(await balance(ctx, r), 0, 'balance of the rider'); eq(await cash(ctx, r), 0, 'cash');
    await paid(ctx, s, 'topup', 1000); eq(await balance(ctx, s), 6000, 'balance');
  }),
  T('input', 'parcels and people that make no sense', async (ctx) => {
    const s = await shop(ctx), had = await balance(ctx, s);
    const send = (more) => call(ctx, 'POST', '/parcels', { key: s.key, body: { ...body(), ...more }, headers: { 'Idempotency-Key': randomUUID() } });
    const bad = { zone: [undefined, null, 0, 4, '1', 1.5], weight_g: [undefined, 0, -5, 10.5, '100'], cod_minor: [undefined, -1, 0.5, '0'], value_minor: [undefined, -1, 'x', 1e30], recipient: [undefined, null, '', '   ', 5], address: [undefined, '', {}] };
    for (const [f, values] of Object.entries(bad)) for (const v of values) refused(await send({ [f]: v }), `${f} ${JSON.stringify(v)}`);
    eq(await balance(ctx, s), had, 'balance'); eq((await of(ctx, s)).length, 0, 'parcels of the shop');
    works(await send({}), 201, 'a good parcel');
    for (const b of [{ name: 'Ann' }, { role: 'rider' }, { name: null, role: 'rider' }, { name: '  ', role: 'shop' }, { name: 'Ann', role: 'admin' }, { name: 'Ann', role: 'boss' }]) refused(await admin(ctx, 'POST', '/people', b), `a person ${JSON.stringify(b)}`);
  }),
  T('input', 'moments and months that do not exist', async (ctx) => {
    const s = await shop(ctx), r = await rider(ctx), had = await balance(ctx, s);
    const bad = ['2031-02-30T10:00:00Z', '2031-04-31T10:00:00Z', '2031-13-01T10:00:00Z', '2031-03-10T27:00:00Z', '2031-03-04', 'tomorrow', '', null, {}, 1930000000000];
    for (const when of bad) refused(await request(ctx, s, { at: when }), `a request at ${when}`);
    eq(await balance(ctx, s), had, 'balance');
    const p = await assigned(ctx, s, r);
    for (const when of bad) refused(await step(ctx, 'collect', r, p, when), `collect at ${when}`);
    eq((await read(ctx, p)).status, 'assigned', 'status');
    await go(ctx, 'collect', r, p, at());
    for (const code of [undefined, null, 5, {}, [], '', 'abcdef', 'x'.repeat(5000), "x' OR '1'='1"]) refused(await step(ctx, 'deliver', r, p, at(HOUR), { code }), 'a code that is not a code');
    eq((await read(ctx, p)).status, 'collected', 'status');
    for (const month of ['2031-13', '2031-00', 'soon', '', "2031-03' OR '1'='1"]) refused(await admin(ctx, 'GET', `/reports/monthly?month=${encodeURIComponent(month)}`), `the report of ${month}`);
  }),
  T('input', 'bodies that are not JSON and ids that are not ids', async (ctx) => {
    const s = await shop(ctx), r = await rider(ctx), p = await collected(ctx, s, r), had = await balance(ctx, s), mark = () => ({ 'Idempotency-Key': randomUUID() });
    for (const raw of ['{"name": "Ann", "role": "rider"', 'not json', '[]', 'null', '"text"']) {
      const places = [['/people', ctx.adminKey], [`/people/${s.id}/money`, ctx.adminKey], ['/parcels', s.key], [`/parcels/${p.id}/deliver`, r.key], [`/parcels/${p.id}/lost`, ctx.adminKey]];
      for (const [path, key] of places) refused(await call(ctx, 'POST', path, { key, raw, headers: mark() }), `a body like ${raw}`);
    }
    for (const id of ['abc', '-1', '99999999999999999999999', "x' OR '1'='1", '00000000-0000-4000-8000-000000000000'].map(encodeURIComponent)) {
      const res = await inTurn([
        () => admin(ctx, 'GET', `/people/${id}`), () => admin(ctx, 'GET', `/parcels/${id}`), () => admin(ctx, 'POST', `/people/${id}/money`, { kind: 'topup', amount_minor: 100 }, mark()),
        () => step(ctx, 'collect', r, { id }), () => step(ctx, 'cancel', s, { id }), () => step(ctx, 'lost', office, { id }), () => deliver(ctx, r, { id }, at(), '000000'),
      ]);
      for (const x of res) refused(x, `the id ${id}`);
    }
    for (const rider_id of [null, 'abc', -1, {}, 1e30]) refused(await step(ctx, 'assign', office, p, at(), { rider_id }), 'a rider that is not an id');
    refused(await call(ctx, 'GET', '/parcels?status=gone', { key: s.key }), 'a status that does not exist');
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); eq(await balance(ctx, s), had, 'balance'); eq((await read(ctx, p)).status, 'collected', 'status');
  }),
  T('input', 'texts come back as they went in', async (ctx) => {
    for (const name of [`Seán O'Brien-Núñez ${word()}`, `x'); DROP TABLE people; -- ${word()}`, `"Ma Kadi" & <Sons> 100% \\ \u{1F4E6} ${word()}`]) {
      const s = await person(ctx, 'shop', name); eq(s.name, name, 'name'); eq((await get(ctx, s)).name, name, 'name, read again');
      await paid(ctx, s, 'topup', 1000);
      const p = await requested(ctx, s, { recipient: name, address: name }), v = await read(ctx, p);
      eq(v.recipient, name, 'recipient'); eq(v.address, name, 'address');
    }
    // A very long text is refused or kept whole.
    for (const long of [`${word()} ${'long name '.repeat(40)}end`, `${word()} ${'x'.repeat(100000)}`]) {
      const p = await admin(ctx, 'POST', '/people', { name: long, role: 'rider' });
      if (good(p)) ok((await get(ctx, p.json)).name === long, 'a long name was cut'); else refused(p, 'a long name');
    }
  }),

  // ---- The books
  T('books', 'money, parcels and the report agree at the end', async (ctx) => {
    const s = await shop(ctx, 10000), r = await rider(ctx), before = await report(ctx);
    const early = await requested(ctx, s); await go(ctx, 'cancel', s, early, at(MIN));
    const late = await assigned(ctx, s, r); await go(ctx, 'cancel', s, late, at(MIN));
    const done = await collected(ctx, s, r, { zone: 2, cod_minor: 2000 }); works(await deliver(ctx, r, done), 200, 'deliver');
    const back = await returning(ctx, s, r, { zone: 3 }); await go(ctx, 'return', r, back, at(2 * DAY));
    const lost = await collected(ctx, s, r, { value_minor: 500 }); await go(ctx, 'lost', office, lost, at(HOUR));
    const stays = await assigned(ctx, s, r);
    eq(await balance(ctx, s), 10000 - 100 - 300 + 1960 - 450 - 225 + 500 - 200, 'balance of the shop');
    eq(await balance(ctx, r), 180 + 225, 'what the rider earned'); eq(await cash(ctx, r), 2000, 'cash of the rider');
    await paid(ctx, r, 'handover', 2000); await paid(ctx, r, 'wage', 405);
    eq(await balance(ctx, r), 0, 'the rider is paid'); eq(await cash(ctx, r), 0, 'no cash left');
    const after = await report(ctx);
    for (const [f, more] of Object.entries({ parcels: 4, delivered: 1, returned: 1, fees_minor: 300 + 675 + stays.fee_minor, cod_minor: 2000 })) eq(after[f] - before[f], more, `growth of ${f}`);
  }),
];
export const tests = all.map((t, i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, timeoutMs: 180 * SEC, ...t }));
