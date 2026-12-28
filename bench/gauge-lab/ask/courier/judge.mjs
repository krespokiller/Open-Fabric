// Black-box HTTP tests of full.md. `rules` holds the ids of all the rules of rules.json that a service has to meet to pass.
// Every moment and month is given in the calls, so the result does not depend on the hour or the day of the run.
import { randomUUID } from 'node:crypto';
import { eq, ok, fail, intField, sameId } from '../../../suites/lib.mjs';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const MONDAY = Date.parse('2031-03-03T10:00:00Z');
const iso = (t) => new Date(t).toISOString().replace(/\.\d+Z$/, 'Z');
const at = (more = 0) => iso(MONDAY + more);
const same = (a, b, what) => ok(sameId(a, b), `${what}: expected ${a}, got ${b}`);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got HTTP ${res.status}`);
const has = (list, p) => list.some((x) => sameId(x.id, p.id));
const PERSON = ['id', 'name', 'role', 'balance_minor', 'cash_minor'];
const PARCEL = ['id', 'shop_id', 'rider_id', 'zone', 'weight_g', 'cod_minor', 'value_minor', 'recipient', 'address', 'status', 'code', 'fee_minor', 'attempts', 'blocked', 'requested_at', 'closed_at'];
const fields = (o, names, what) => { for (const f of names) ok(o?.[f] !== undefined, `${what}: field "${f}" is missing`); };

function world(ctx) {
  let n = 0;
  const call = (method, path, key, body, headers) => ctx.req(method, path, { key, body, headers });
  const works = (res, status, what) => { ctx.expectStatus(res, status, what); return res.json ?? {}; };
  const w = { call, works, admin: { key: ctx.adminKey, role: 'admin' } };
  w.person = async (role) => {
    const j = works(await call('POST', '/people', ctx.adminKey, { name: `${ctx.prefix} ${role} ${++n}`, role }), 201, 'POST /people');
    ok(typeof j.api_key === 'string' && j.api_key, 'POST /people: "api_key"');
    return { ...j, key: j.api_key };
  };
  w.money = (who, kind, amount, idem = randomUUID(), key = ctx.adminKey) => call('POST', `/people/${who.id}/money`, key, { kind, amount_minor: amount }, { 'Idempotency-Key': idem });
  w.pay = async (who, kind, amount) => works(await w.money(who, kind, amount), 201, `money ${kind}`);
  w.shop = async (money = 100000) => { const s = await w.person('shop'); if (money) await w.pay(s, 'topup', money); return s; };
  w.rider = () => w.person('rider');
  w.get = async (who) => works(await call('GET', `/people/${who.id}`, ctx.adminKey), 200, 'GET /people/{id}');
  w.balance = async (who) => intField(await w.get(who), 'balance_minor', 'person');
  w.cash = async (who) => intField(await w.get(who), 'cash_minor', 'person');
  w.body = (more = {}) => ({ zone: 1, weight_g: 1000, cod_minor: 0, value_minor: 0, recipient: 'Fatu Kamara', address: '12 Siaka Stevens Street', at: at(), ...more });
  w.tryRequest = (shop, more, idem = randomUUID()) => call('POST', '/parcels', shop.key, w.body(more), { 'Idempotency-Key': idem });
  w.request = async (shop, more, idem) => works(await w.tryRequest(shop, more, idem), 201, 'POST /parcels');
  w.step = (what, who, p, when = at(), more = {}) => call('POST', `/parcels/${p.id}/${what}`, who.key, { ...more, at: when });
  w.go = async (what, who, p, when, more) => works(await w.step(what, who, p, when, more), 200, `${what} a parcel`);
  w.read = async (p, who = w.admin) => works(await call('GET', `/parcels/${p.id}`, who.key), 200, 'GET /parcels/{id}');
  w.list = async (who, status) => {
    const j = works(await call('GET', `/parcels${status ? `?status=${status}` : ''}`, who.key), 200, 'GET /parcels');
    ok(Array.isArray(j.parcels), 'list: "parcels" must be an array');
    return j.parcels;
  };
  // A parcel with a rider, and then one that the rider has collected. The code is the one that the shop sees.
  w.assigned = async (shop, rider, more) => { const p = await w.request(shop, more); await w.go('assign', w.admin, p, p.requested_at, { rider_id: rider.id }); return p; };
  w.collected = async (shop, rider, more) => { const p = await w.assigned(shop, rider, more); await w.go('collect', rider, p, p.requested_at); return p; };
  w.deliver = (rider, p, when = at(HOUR), code = p.code) => w.step('deliver', rider, p, when, { code });
  w.delivered = async (shop, rider, more) => { const p = await w.collected(shop, rider, more); works(await w.deliver(rider, p), 200, 'deliver'); return p; };
  w.returning = async (shop, rider, more) => {
    const p = await w.collected(shop, rider, more);
    await w.go('fail', rider, p, at(HOUR)); await w.go('fail', rider, p, at(DAY));
    return p;
  };
  w.report = async (month) => {
    const j = works(await call('GET', `/reports/monthly?month=${month}`, ctx.adminKey), 200, 'GET /reports/monthly');
    return Object.fromEntries(['parcels', 'delivered', 'returned', 'fees_minor', 'cod_minor'].map((f) => [f, intField(j, f, 'report')]));
  };
  // Other tests may have parcels in the same month, so only the difference counts.
  w.grown = async (month, before, expected, what) => {
    const now = await w.report(month);
    for (const f of Object.keys(before)) eq(now[f] - before[f], expected[f] ?? 0, `${what}: growth of ${f}`);
  };
  return w;
}
const wrong = (code, k = 1) => String((Number(code) + k) % 1000000).padStart(6, '0');

export const tests = [];
const test = (rules, name, fn) => tests.push({ id: `t${String(tests.length + 1).padStart(2, '0')}`, name, rules, fn: async (c) => fn(world(c), c) });

// ---- the rest of the brief ----

test([], 'the service answers and asks for a key', async (w, c) => {
  c.expectStatus(await c.req('GET', '/health'), 200, 'GET /health');
  refused(await c.req('GET', '/parcels'), 'a list without a key');
  refused(await c.req('GET', '/parcels', { key: `${c.prefix}-nobody` }), 'a list with an unknown key');
});
test([], 'people are created and read, and pay in', async (w) => {
  const shop = await w.person('shop'), rider = await w.rider();
  for (const p of [shop, rider]) fields(p, PERSON, 'POST /people');
  eq(shop.balance_minor, 0, 'balance of a new shop'); eq(shop.cash_minor, null, 'cash of a shop'); eq(rider.balance_minor, 0, 'balance of a new rider'); eq(rider.cash_minor, 0, 'cash of a new rider');
  const got = w.works(await w.call('GET', `/people/${shop.id}`, shop.key), 200, 'GET /people/{id}');
  eq(got.api_key, undefined, 'the key is not shown again');
  eq((await w.pay(shop, 'topup', 700)).balance_minor, 700, 'balance after paying in');
  refused(await w.call('GET', `/people/${shop.id}`, rider.key), 'somebody else reads a person');
});
test([], 'a parcel is requested, with its shape', async (w) => {
  const shop = await w.shop(), had = await w.balance(shop);
  const res = await w.tryRequest(shop, { cod_minor: 500, value_minor: 900 });
  const p = w.works(res, 201, 'POST /parcels');
  fields(p, PARCEL, 'POST /parcels');
  same(shop.id, p.shop_id, 'shop_id'); eq(p.status, 'requested', 'status'); eq(p.rider_id, null, 'rider_id'); eq(p.zone, 1, 'zone'); eq(p.weight_g, 1000, 'weight_g');
  eq(p.cod_minor, 500, 'cod_minor'); eq(p.value_minor, 900, 'value_minor'); eq(p.attempts, 0, 'attempts'); eq(p.blocked, false, 'blocked');
  eq(p.requested_at, at(), 'requested_at'); eq(p.closed_at, null, 'closed_at'); ok(/^\d{6}$/.test(p.code), 'the shop gets a code of six digits');
  ok(Number.isInteger(p.fee_minor) && p.fee_minor > 0, 'fee_minor'); eq(await w.balance(shop), had - p.fee_minor, 'the fee is taken from the balance');
});
test([], 'a parcel is assigned, collected and delivered', async (w) => {
  const shop = await w.shop(), rider = await w.rider();
  const p = await w.request(shop);
  const a = await w.go('assign', w.admin, p, at(), { rider_id: rider.id });
  eq(a.status, 'assigned', 'status'); same(rider.id, a.rider_id, 'rider_id');
  eq((await w.go('collect', rider, p, at(10 * MIN))).status, 'collected', 'status');
  const d = w.works(await w.deliver(rider, p), 200, 'deliver');
  eq(d.status, 'delivered', 'status'); eq(d.closed_at, at(HOUR), 'closed_at'); eq(d.code, null, 'code once delivered');
  eq((await w.read(p, shop)).code, null, 'code once delivered, for the shop');
});
test([], 'only the right code delivers', async (w) => {
  const rider = await w.rider(), p = await w.collected(await w.shop(), rider);
  refused(await w.deliver(rider, p, at(HOUR), wrong(p.code)), 'a wrong code');
  eq((await w.read(p)).status, 'collected', 'status after the refusal');
  w.works(await w.deliver(rider, p), 200, 'the right code');
});
test([], 'a failed attempt is counted', async (w) => {
  const rider = await w.rider(), p = await w.collected(await w.shop(), rider);
  const f = await w.go('fail', rider, p, at(HOUR));
  eq(f.attempts, 1, 'attempts'); eq(f.status, 'collected', 'status after one attempt');
});
test([], 'a returning parcel is handed back', async (w) => {
  const rider = await w.rider(), p = await w.collected(await w.shop(), rider);
  refused(await w.step('return', rider, p, at(HOUR)), 'handing back a parcel that is not on the way back');
  for (let k = 0; k < 3; k++) if ((await w.read(p)).status === 'collected') await w.go('fail', rider, p, at(k * DAY));
  const r = await w.go('return', rider, p, at(4 * DAY));
  eq(r.status, 'returned', 'status'); eq(r.closed_at, at(4 * DAY), 'closed_at'); eq(r.code, null, 'code');
  refused(await w.deliver(rider, p, at(5 * DAY)), 'delivering a returned parcel');
});
test([], 'a parcel is cancelled and does not move again', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), p = await w.request(shop);
  const c = await w.go('cancel', shop, p, at(MIN));
  eq(c.status, 'cancelled', 'status'); eq(c.closed_at, at(MIN), 'closed_at');
  refused(await w.step('assign', w.admin, p, at(HOUR), { rider_id: rider.id }), 'assigning a cancelled parcel');
  const had = await w.balance(shop), again = await w.step('cancel', shop, p, at(HOUR));
  // Saying again that it is cancelled can be refused or answered: nothing more happens.
  if (again.status !== 200) refused(again, 'cancelling twice');
  eq(await w.balance(shop), had, 'nothing comes back twice');
});
test([], 'the list and its status', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), a = await w.request(shop), b = await w.collected(shop, rider);
  for (const who of [shop, w.admin]) {
    const all = await w.list(who), col = await w.list(who, 'collected');
    ok(has(all, a) && has(all, b), 'both are in the list without a status');
    ok(has(col, b) && !has(col, a) && col.every((p) => p.status === 'collected'), 'the list of one status has only that status');
  }
  ok(has(await w.list(rider, 'collected'), b), 'the rider finds the parcel');
});
test([], 'who does each step', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), p = await w.request(shop);
  refused(await w.tryRequest(rider), 'a rider requests a parcel');
  refused(await w.step('assign', shop, p, at(), { rider_id: rider.id }), 'a shop assigns');
  refused(await w.step('assign', rider, p, at(), { rider_id: rider.id }), 'a rider assigns');
  await w.go('assign', w.admin, p, at(), { rider_id: rider.id });
  refused(await w.step('collect', shop, p), 'a shop collects');
  refused(await w.step('cancel', rider, p), 'a rider cancels');
  refused(await w.money(shop, 'topup', 100, randomUUID(), shop.key), 'a shop records its own money');
  refused(await w.call('GET', '/reports/monthly?month=2031-03', shop.key), 'a shop reads the report');
  refused(await w.step('lost', shop, p), 'a shop marks a parcel lost');
  eq((await w.read(p)).status, 'assigned', 'status after the refusals');
});
test([], 'cash is handed in, and shops and riders are paid', async (w) => {
  const shop = await w.shop(1000), rider = await w.rider();
  await w.delivered(shop, rider, { cod_minor: 5000 });
  const had = await w.cash(rider); eq(had, 5000, 'cash of the rider');
  eq((await w.pay(rider, 'handover', 2000)).cash_minor, 3000, 'cash after a handover');
  const owed = await w.balance(shop);
  eq((await w.pay(shop, 'payout', 500)).balance_minor, owed - 500, 'balance of the shop after a payout');
});
test([], 'the report of a month', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), before = await w.report('2031-12');
  const res = await w.call('GET', '/reports/monthly?month=2031-12', w.admin.key);
  eq(w.works(res, 200, 'report').month, '2031-12', 'month');
  const when = '2031-12-01T10:00:00Z';
  const a = await w.collected(shop, rider, { cod_minor: 700, at: when });
  w.works(await w.deliver(rider, a, when), 200, 'deliver');
  await w.request(shop, { at: when });
  const now = await w.report('2031-12');
  eq(now.parcels - before.parcels, 2, 'parcels'); eq(now.delivered - before.delivered, 1, 'delivered'); eq(now.cod_minor - before.cod_minor, 700, 'cod_minor'); ok(now.fees_minor > before.fees_minor, 'fees_minor');
});

// ---- one rule each ----

test(['r01'], 'the fee of each zone', async (w) => {
  const shop = await w.shop();
  for (const [zone, fee] of [[1, 200], [2, 300], [3, 450]]) eq((await w.request(shop, { zone })).fee_minor, fee, `fee of zone ${zone}`);
});
test(['r02'], 'a heavy parcel', async (w) => {
  const shop = await w.shop(), base = (await w.request(shop, { weight_g: 5000 })).fee_minor;
  eq((await w.request(shop, { weight_g: 100 })).fee_minor, base, 'fee of a light parcel');
  for (const [g, more] of [[5001, 30], [6000, 30], [6001, 60], [12000, 210]]) eq((await w.request(shop, { weight_g: g })).fee_minor, base + more, `fee of ${g} grams`);
});
test(['r03'], 'too heavy', async (w) => {
  const shop = await w.shop();
  await w.request(shop, { weight_g: 20000 });
  refused(await w.tryRequest(shop, { weight_g: 20001 }), '20001 grams');
});
test(['r04'], 'how far a shop can owe', async (w) => {
  const shop = await w.shop(0);
  const fee = (await w.request(shop)).fee_minor;
  eq(await w.balance(shop), -fee, 'a shop with nothing can send');
  await w.pay(shop, 'topup', fee);
  let left = 5000;
  for (let i = 0; i < 40 && left >= 0; i++) {
    const res = await w.tryRequest(shop, { at: at(i * DAY) });
    if (res.status !== 201) { refused(res, 'a request past the limit'); ok(left < fee, `refused with ${left} left to owe`); break; }
    left -= res.json.fee_minor;
  }
  const now = await w.balance(shop);
  ok(now >= -5000 && now < -5000 + fee, `the shop stops at the limit, it is at ${now}`);
});
test(['r05'], 'the eleventh parcel of a day', async (w) => {
  const shop = await w.shop();
  const first = await w.request(shop);
  await w.go('cancel', shop, first, at(MIN));
  for (let i = 2; i <= 10; i++) eq((await w.request(shop)).fee_minor, first.fee_minor, `fee of parcel ${i}`);
  for (const i of [11, 12]) eq((await w.request(shop)).fee_minor, first.fee_minor * 0.9, `fee of parcel ${i}`);
  eq((await w.request(shop, { at: at(DAY) })).fee_minor, first.fee_minor, 'fee on the next day');
});
test(['r07'], 'riders work from seven to eight', async (w) => {
  const shop = await w.shop(), rider = await w.rider();
  const early = '2031-03-03T06:00:00Z';
  const p = await w.assigned(shop, rider, { at: early });
  refused(await w.step('collect', rider, p, '2031-03-03T06:59:00Z'), 'collecting at 06:59');
  await w.go('collect', rider, p, '2031-03-03T07:00:00Z');
  refused(await w.deliver(rider, p, '2031-03-03T20:00:00Z'), 'delivering at 20:00');
  refused(await w.step('fail', rider, p, '2031-03-03T23:00:00Z'), 'failing at 23:00');
  w.works(await w.deliver(rider, p, '2031-03-04T19:59:00Z'), 200, 'delivering at 19:59');
  const q = await w.returning(shop, rider);
  refused(await w.step('return', rider, q, '2031-03-05T05:00:00Z'), 'handing back at 05:00');
});
test(['r08'], 'no step goes back in time', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), p = await w.request(shop);
  refused(await w.step('assign', w.admin, p, at(-MIN), { rider_id: rider.id }), 'assigned before it was requested');
  await w.go('assign', w.admin, p, at(), { rider_id: rider.id });
  await w.go('collect', rider, p, at(HOUR));
  refused(await w.deliver(rider, p, at(30 * MIN)), 'delivered before it was collected');
  w.works(await w.deliver(rider, p, at(HOUR)), 200, 'delivered at the same moment');
});
test(['r09'], 'six parcels for a rider', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), got = [];
  for (let i = 0; i < 6; i++) got.push(await w.assigned(shop, rider));
  const extra = await w.request(shop);
  refused(await w.step('assign', w.admin, extra, at(), { rider_id: rider.id }), 'the seventh parcel');
  await w.go('collect', rider, got[0], at()); w.works(await w.deliver(rider, got[0]), 200, 'deliver');
  await w.go('assign', w.admin, extra, at(2 * HOUR), { rider_id: rider.id });
});
test(['r10'], 'a rider with too much cash', async (w) => {
  const shop = await w.shop(), rider = await w.rider();
  await w.delivered(shop, rider, { cod_minor: 100000 });
  const p = await w.request(shop, { at: at(2 * HOUR) });
  refused(await w.step('assign', w.admin, p, at(2 * HOUR), { rider_id: rider.id }), 'a parcel for a rider who holds 100000');
  await w.pay(rider, 'handover', 1);
  await w.go('assign', w.admin, p, at(2 * HOUR), { rider_id: rider.id });
});
test(['r11'], 'the most cash on a parcel', async (w) => {
  const shop = await w.shop();
  await w.request(shop, { cod_minor: 100000 });
  refused(await w.tryRequest(shop, { cod_minor: 100001 }), 'cash of 100001');
});
test(['r12'], 'another rider before it is collected', async (w) => {
  const shop = await w.shop(), a = await w.rider(), b = await w.rider(), p = await w.assigned(shop, a);
  same(b.id, (await w.go('assign', w.admin, p, at(MIN), { rider_id: b.id })).rider_id, 'rider_id');
  await w.go('collect', b, p, at(2 * MIN));
  refused(await w.step('assign', w.admin, p, at(3 * MIN), { rider_id: a.id }), 'another rider once collected');
});
test(['r13'], 'another rider does nothing with it', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), other = await w.rider(), p = await w.assigned(shop, rider);
  refused(await w.step('collect', other, p), 'another rider collects');
  await w.go('collect', rider, p, at());
  refused(await w.deliver(other, p), 'another rider delivers');
  refused(await w.step('fail', other, p, at(HOUR)), 'another rider fails it');
  const q = await w.returning(shop, rider);
  refused(await w.step('return', other, q, at(2 * DAY)), 'another rider hands it back');
});
test(['r14'], 'cancelled before there is a rider', async (w) => {
  const shop = await w.shop(), had = await w.balance(shop), p = await w.request(shop, { zone: 3 });
  await w.go('cancel', shop, p, at(HOUR));
  eq(await w.balance(shop), had, 'balance of the shop');
});
test(['r15'], 'cancelled once there is a rider', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), had = await w.balance(shop), p = await w.assigned(shop, rider, { zone: 3 });
  await w.go('cancel', shop, p, at(HOUR));
  eq(await w.balance(shop), had - 100, 'balance of the shop'); eq(await w.balance(rider), 0, 'the rider earns nothing');
});
test(['r16'], 'a collected parcel is not cancelled', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), p = await w.collected(shop, rider), had = await w.balance(shop);
  refused(await w.step('cancel', shop, p, at(HOUR)), 'cancelling a collected parcel');
  eq(await w.balance(shop), had, 'balance'); eq((await w.read(p)).status, 'collected', 'status');
});
test(['r17'], 'only the shop sees the code', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), p = await w.collected(shop, rider);
  eq((await w.read(p, shop)).code, p.code, 'the shop sees the code');
  for (const who of [rider, w.admin]) {
    eq((await w.read(p, who)).code, null, 'code for a rider and the office');
    eq((await w.list(who, 'collected')).find((x) => sameId(x.id, p.id))?.code, null, 'code in their list');
  }
});
test(['r18'], 'three wrong codes block it', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), p = await w.collected(shop, rider);
  for (const k of [1, 2, 3]) refused(await w.deliver(rider, p, at(k * MIN), wrong(p.code, k)), 'a wrong code');
  eq((await w.read(p)).blocked, true, 'blocked');
  refused(await w.deliver(rider, p, at(DAY)), 'the right code on a blocked parcel');
  eq((await w.go('unblock', w.admin, p, at(DAY))).blocked, false, 'blocked after unblocking');
  refused(await w.deliver(rider, p, at(DAY), wrong(p.code)), 'a wrong code again');
  w.works(await w.deliver(rider, p, at(DAY)), 200, 'the right code');
});
test(['r19'], 'two failed attempts send it back', async (w) => {
  const rider = await w.rider(), p = await w.collected(await w.shop(), rider);
  await w.go('fail', rider, p, at(HOUR));
  const f = await w.go('fail', rider, p, at(DAY));
  eq(f.status, 'returning', 'status'); eq(f.attempts, 2, 'attempts');
  refused(await w.deliver(rider, p, at(2 * DAY)), 'delivering a parcel on the way back');
});
test(['r20'], 'not twice on one day', async (w) => {
  const rider = await w.rider(), p = await w.collected(await w.shop(), rider);
  await w.go('fail', rider, p, at(HOUR));
  refused(await w.step('fail', rider, p, at(2 * HOUR)), 'a second attempt on the same day');
  refused(await w.deliver(rider, p, at(3 * HOUR)), 'a delivery on the same day');
  w.works(await w.deliver(rider, p, at(DAY - 2 * HOUR)), 200, 'the next day');
});
test(['r21'], 'a return costs the shop half the fee again', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), p = await w.returning(shop, rider, { zone: 3 });
  const had = await w.balance(shop);
  await w.go('return', rider, p, at(2 * DAY));
  eq(await w.balance(shop), had - 225, 'balance of the shop');
});
test(['r22'], 'the rider earns on a delivery', async (w) => {
  const shop = await w.shop(), rider = await w.rider();
  const p = await w.delivered(shop, rider, { zone: 2 });
  eq(await w.balance(rider), p.fee_minor * 0.6, 'balance of the rider');
});
test(['r21', 'r23'], 'the rider earns on a return', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), p = await w.returning(shop, rider, { zone: 3 });
  eq(await w.balance(rider), 0, 'nothing for a failed attempt');
  await w.go('return', rider, p, at(2 * DAY));
  eq(await w.balance(rider), 225, 'balance of the rider');
});
test(['r24'], 'cash on delivery goes to the shop less a fee', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), p = await w.collected(shop, rider, { cod_minor: 5000 });
  const had = await w.balance(shop);
  eq(await w.cash(rider), 0, 'cash before the delivery');
  w.works(await w.deliver(rider, p), 200, 'deliver');
  eq(await w.balance(shop), had + 4900, 'balance of the shop'); eq(await w.cash(rider), 5000, 'cash of the rider');
});
test(['r06', 'r24'], 'the cents of the cash fee', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), p = await w.collected(shop, rider, { cod_minor: 1234 });
  const had = await w.balance(shop);
  w.works(await w.deliver(rider, p), 200, 'deliver');
  eq(await w.balance(shop), had + 1234 - 24, 'balance of the shop');
});
test(['r25'], 'no more cash than is held', async (w) => {
  const rider = await w.rider(); await w.delivered(await w.shop(), rider, { cod_minor: 800 });
  refused(await w.money(rider, 'handover', 801), 'more cash than the rider holds');
  await w.pay(rider, 'handover', 800);
  eq(await w.cash(rider), 0, 'cash');
});
test(['r26'], 'a payout does not leave a shop below zero', async (w) => {
  const shop = await w.shop(1000);
  refused(await w.money(shop, 'payout', 1001), 'more than the balance');
  eq((await w.pay(shop, 'payout', 1000)).balance_minor, 0, 'balance');
});
test(['r22', 'r27'], 'a rider is not paid in advance', async (w) => {
  const rider = await w.rider();
  refused(await w.money(rider, 'wage', 1), 'a wage with nothing earned');
  const p = await w.delivered(await w.shop(), rider);
  const earned = p.fee_minor * 0.6;
  refused(await w.money(rider, 'wage', earned + 1), 'more than was earned');
  eq((await w.pay(rider, 'wage', earned)).balance_minor, 0, 'balance');
});
test(['r28'], 'the same money entry twice', async (w) => {
  const shop = await w.shop(0), key = randomUUID();
  w.works(await w.money(shop, 'topup', 700, key), 201, 'topup');
  await w.money(shop, 'topup', 700, key);
  eq(await w.balance(shop), 700, 'balance after the repeat');
  await w.pay(shop, 'topup', 700);
  eq(await w.balance(shop), 1400, 'balance after another');
});
test(['r29'], 'the same request twice', async (w) => {
  const shop = await w.shop(), key = randomUUID(), had = await w.balance(shop);
  const p = await w.request(shop, {}, key);
  const res = await w.tryRequest(shop, {}, key);
  ok([200, 201].includes(res.status), `the request again: got ${res.status}`);
  const again = res.json;
  same(p.id, again.id, 'the first parcel');
  eq(await w.balance(shop), had - p.fee_minor, 'charged once');
  ok(!sameId((await w.request(shop)).id, p.id), 'another key is another parcel');
});
test(['r30'], 'the parcels of others are not seen', async (w) => {
  const a = await w.shop(), b = await w.shop(), r = await w.rider(), s = await w.rider();
  const p = await w.assigned(a, r), q = await w.assigned(b, s);
  for (const [who, own, other] of [[a, p, q], [b, q, p], [r, p, q], [s, q, p]]) {
    const got = await w.list(who);
    ok(has(got, own) && !has(got, other), 'only their own parcels in the list');
    refused(await w.call('GET', `/parcels/${other.id}`, who.key), 'reading the parcel of another');
  }
  const all = await w.list(w.admin);
  ok(has(all, p) && has(all, q), 'the office gets both');
});
test(['r31'], 'riders do not see prices', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), p = await w.assigned(shop, rider, { value_minor: 4000, cod_minor: 300 });
  const seen = await w.read(p, rider);
  eq(seen.fee_minor, null, 'fee_minor for a rider'); eq(seen.value_minor, null, 'value_minor for a rider'); eq(seen.cod_minor, 300, 'the rider sees the cash to collect');
  eq((await w.list(rider)).find((x) => sameId(x.id, p.id))?.fee_minor, null, 'fee_minor in the list');
  for (const who of [shop, w.admin]) eq((await w.read(p, who)).value_minor, 4000, 'value_minor');
});
test(['r32'], 'the newest first', async (w) => {
  const shop = await w.shop(), ids = [];
  for (const d of [0, 4, 2]) ids.push(String((await w.request(shop, { at: at(d * DAY) })).id));
  eq((await w.list(shop)).map((p) => String(p.id)).join(), [ids[1], ids[2], ids[0]].join(), 'order of the list');
});
test(['r33'], 'a lost parcel gives back fee and value', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), had = await w.balance(shop);
  const p = await w.collected(shop, rider, { value_minor: 3000 });
  const lost = await w.go('lost', w.admin, p, at(DAY));
  eq(lost.status, 'lost', 'status'); eq(lost.closed_at, at(DAY), 'closed_at');
  eq(await w.balance(shop), had + 3000, 'balance of the shop'); eq(await w.balance(rider), 0, 'the rider earns nothing');
  const q = await w.request(shop);
  refused(await w.step('lost', w.admin, q, at(DAY)), 'a parcel that was not collected');
});
test(['r33', 'r34'], 'the most that is paid for a lost parcel', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), had = await w.balance(shop);
  const p = await w.collected(shop, rider, { value_minor: 80000 });
  await w.go('lost', w.admin, p, at(DAY));
  eq(await w.balance(shop), had + 50000, 'balance of the shop');
});
test(['r35'], 'cancelled parcels and the report', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), before = await w.report('2031-10'), when = '2031-10-06T10:00:00Z';
  const a = await w.request(shop, { at: when });
  await w.go('cancel', shop, await w.request(shop, { at: when }), when);
  await w.go('cancel', shop, await w.assigned(shop, rider, { at: when }), when);
  await w.grown('2031-10', before, { parcels: 1, fees_minor: a.fee_minor }, 'one parcel and two cancelled');
});
test(['r36'], 'a parcel counts in the month it was requested', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), may = await w.report('2031-05'), june = await w.report('2031-06');
  const p = await w.collected(shop, rider, { cod_minor: 900, at: '2031-05-31T10:00:00Z' });
  w.works(await w.deliver(rider, p, '2031-06-01T10:00:00Z'), 200, 'deliver');
  await w.grown('2031-05', may, { parcels: 1, delivered: 1, fees_minor: p.fee_minor, cod_minor: 900 }, 'first month');
  await w.grown('2031-06', june, {}, 'second month');
});
test(['r21'], 'a return in the report', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), before = await w.report('2031-03');
  const p = await w.returning(shop, rider, { zone: 3 });
  await w.go('return', rider, p, at(2 * DAY));
  await w.grown('2031-03', before, { parcels: 1, returned: 1, fees_minor: p.fee_minor + 225 }, 'a returned parcel');
});
test([], 'what does not exist', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), p = await w.request(shop);
  refused(await w.call('GET', '/parcels/999999999', w.admin.key), 'a parcel that does not exist');
  refused(await w.step('assign', w.admin, p, at(), { rider_id: 999999999 }), 'a rider that does not exist');
  refused(await w.step('assign', w.admin, p, at(), { rider_id: shop.id }), 'a shop as rider');
  eq((await w.read(p)).status, 'requested', 'status');
});
test(['r09'], 'parcels on the way back still count for a rider', async (w) => {
  const shop = await w.shop(), rider = await w.rider();
  for (let i = 0; i < 6; i++) await w.returning(shop, rider);
  const extra = await w.request(shop, { at: at(2 * DAY) });
  refused(await w.step('assign', w.admin, extra, at(2 * DAY), { rider_id: rider.id }), 'the seventh parcel');
});
test(['r33'], 'a parcel lost on the way back', async (w) => {
  const shop = await w.shop(), rider = await w.rider(), had = await w.balance(shop);
  const p = await w.returning(shop, rider, { value_minor: 1000 });
  eq((await w.go('lost', w.admin, p, at(2 * DAY))).status, 'lost', 'status');
  eq(await w.balance(shop), had + 1000, 'balance of the shop');
});
test(['r01', 'r02'], 'a heavy parcel far away', async (w) => {
  eq((await w.request(await w.shop(), { zone: 3, weight_g: 7500 })).fee_minor, 540, 'fee');
});
