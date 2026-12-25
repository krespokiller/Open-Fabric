// The exam of the theatre: black-box HTTP tests of full.md. `rules` holds the ids of the rules that a service has to meet
// for the test to pass. `tests` runs in a few seconds. `slow` holds what can only be seen after a wait of 10 to 20 minutes.
import { randomUUID, randomInt } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR;
export const clock = { wait: (ms) => new Promise((r) => setTimeout(r, ms)) };
const until = async (time) => { const left = time - Date.now(); if (left > 0) await clock.wait(left); };
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const nextSecond = (ms) => Math.ceil(ms / SEC) * SEC;
const month = (ms) => new Date(ms).toISOString().slice(0, 7);
const same = (a, b, what) => eq(JSON.stringify(a), JSON.stringify(b), what);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const works = (res, status, what) => { if (![status].flat().includes(res.status)) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 200)}`); return res.json; };

// ---- People and money
let count = 0;
const admin = (ctx, method, path, body, headers) => ctx.req(method, path, { key: ctx.adminKey, body, headers });
async function person(ctx, body) {
  const p = works(await admin(ctx, 'POST', '/people', { name: `${ctx.prefix} person ${++count}`, ...body }), 201, 'POST /people');
  ok(p?.id !== undefined && p.id !== null && typeof p.api_key === 'string' && p.api_key, 'POST /people: id and api_key are needed');
  return { id: p.id, key: p.api_key, name: p.name, json: p };
}
const usher = (ctx) => person(ctx, { role: 'usher' });
const topUp = (ctx, who, amount, key = randomUUID()) => admin(ctx, 'POST', `/people/${who.id}/top-ups`, { amount_minor: amount }, { 'Idempotency-Key': key });
async function customer(ctx, { friend = false, money = 20000 } = {}) {
  const c = await person(ctx, { role: 'customer', friend });
  if (money) works(await topUp(ctx, c, money), 201, 'top-up');
  return c;
}
async function balance(ctx, who) {
  const p = works(await admin(ctx, 'GET', `/people/${who.id}`), 200, 'GET /people/{id}');
  ok(isInt(p?.balance_minor), 'balance_minor has to be an integer');
  return p.balance_minor;
}

// ---- Performances
// The stage is shared by all the tests, so each far performance takes a day of its own, many years ahead.
let day = randomInt(20000);
const farStart = () => Date.UTC(2036, 0, 1, 12) + (day++ % 21000) * DAY;
const rowsOf = (seats = 12, price = 1000, names = ['A', 'B']) => names.map((row) => ({ row, seats, price_minor: price }));
const create = (ctx, start, { rows = rowsOf(), onSale = Date.now() - 30 * DAY } = {}) =>
  admin(ctx, 'POST', '/performances', { title: `${ctx.prefix} show ${++count}`, starts_at: iso(start), on_sale_at: iso(onSale), rows });
async function far(ctx, options) {
  let res;
  for (let n = 0; n < 3; n++) { res = await create(ctx, farStart(), options); if (res.status === 201) break; }
  return works(res, 201, 'POST /performances');
}
async function list(ctx, key = ctx.adminKey) {
  const all = works(await ctx.req('GET', '/performances', { key }), 200, 'GET /performances')?.performances;
  ok(Array.isArray(all), 'GET /performances: "performances" has to be a list');
  return all;
}
const inList = async (ctx, id, key) => (await list(ctx, key)).find((s) => sameId(s.id, id));
const cancelShow = (ctx, id) => admin(ctx, 'POST', `/performances/${id}/cancel`);
async function plan(ctx, id, key = ctx.adminKey) {
  const seats = works(await ctx.req('GET', `/performances/${id}/seats`, { key }), 200, 'GET /performances/{id}/seats')?.seats;
  ok(Array.isArray(seats), 'the seat plan has to be a list');
  return seats;
}
const statusOf = async (ctx, id, names) => { const all = await plan(ctx, id); return names.map((n) => all.find((s) => s.seat === n)?.status).join(); };

// Performances of the next days: there is room for few, so they are made once for each service and every use takes a row.
const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const near = new Map();
async function nearRow(ctx, ahead) {
  const mark = `${ctx.base} ${ahead}`, all = await list(ctx);
  let show = near.get(mark);
  if (!show || show.used >= LETTERS.length || !all.some((s) => sameId(s.id, show.id) && s.title === show.title && s.status === 'scheduled')) {
    const start = nextSecond(Date.now() + ahead), options = { rows: rowsOf(10, 1001, LETTERS) };
    let res = await create(ctx, start, options);
    if (res.status !== 201) {
      for (const s of all) if (s.status === 'scheduled' && Math.abs(Date.parse(s.starts_at) - start) < 3 * HOUR) await cancelShow(ctx, s.id);
      res = await create(ctx, start, options);
    }
    show = { ...works(res, 201, 'POST /performances'), used: 0, start };
    near.set(mark, show);
  }
  return { id: show.id, start: show.start, row: LETTERS[show.used++] };
}
const UNDER_24H = DAY - 5 * MIN, OVER_24H = DAY + 3.5 * HOUR, UNDER_72H = 3 * DAY - 5 * MIN, OVER_72H = 3 * DAY + 3.5 * HOUR;

// ---- Orders
const order = (ctx, who, show, seats, key = randomUUID()) => ctx.req('POST', '/orders', { key: who.key, body: { performance_id: show.id, seats }, headers: { 'Idempotency-Key': key } });
const hold = async (ctx, who, show, seats) => works(await order(ctx, who, show, seats), 201, `order ${seats}`);
const pay = (ctx, who, o) => ctx.req('POST', `/orders/${o.id}/pay`, { key: who.key });
const drop = (ctx, who, o) => ctx.req('POST', `/orders/${o.id}/cancel`, { key: who.key });
const look = (ctx, o, key = ctx.adminKey) => ctx.req('GET', `/orders/${o.id}`, { key });
const seen = async (ctx, o) => works(await look(ctx, o), 200, 'GET /orders/{id}');
async function buy(ctx, who, show, seats) {
  const o = await hold(ctx, who, show, seats), paid = works(await pay(ctx, who, o), 200, 'pay');
  eq(paid?.status, 'paid', 'status after paying');
  ok(Array.isArray(paid.tickets) && paid.tickets.length === seats.length, 'a paid order has one ticket for each seat');
  return paid;
}
const enter = (ctx, who, show, code) => ctx.req('POST', `/performances/${show.id}/entries`, { key: who.key, body: { code } });

async function sales(ctx, months) {
  const sum = { tickets_sold: 0, tickets_used: 0, income_minor: 0 };
  for (const m of new Set(months)) {
    const r = works(await admin(ctx, 'GET', `/reports/sales?month=${m}`), 200, 'GET /reports/sales');
    for (const f of Object.keys(sum)) { ok(isInt(r?.[f]), `the report needs an integer ${f}`); sum[f] += r[f]; }
  }
  return sum;
}
const less = (a, b) => Object.fromEntries(Object.keys(a).map((f) => [f, a[f] - b[f]]));

// ---- Tonight. Only one performance can be about to start, so everything that needs the door open or a performance that
// has started happens once for each service, in a fixed order, and the tests read what was answered.
const tonights = new Map();
async function tonight(ctx) {
  const known = tonights.get(ctx.base);
  if (known) { // still the same service, with its data?
    const mark = await admin(ctx, 'GET', `/people/${known.mark.id}`);
    if (mark.status === 200 && mark.json?.name === known.mark.name) return known.answers;
  }
  const mark = await usher(ctx), answers = evening(ctx);
  tonights.set(ctx.base, { mark, answers });
  return answers;
}
async function evening(ctx) {
  const w = { usher: await usher(ctx) };
  const other = await usher(ctx), early = await customer(ctx), buyer = await customer(ctx), waiting = await customer(ctx), late = await customer(ctx), away = await customer(ctx);
  // A far performance: its door is closed.
  const x = await far(ctx), kept = await buy(ctx, away, x, ['A1', 'A2']), ended = await buy(ctx, away, x, ['B1', 'B2']);
  works(await drop(ctx, away, ended), 200, 'cancel');
  w.farEarly = await enter(ctx, w.usher, x, kept.tickets[0].code);
  w.farCancelled = await enter(ctx, w.usher, x, ended.tickets[0].code);

  // One that starts in 45 minutes and a moment: the door opens while we wait, and then we cancel it. The real one needs its
  // place, so this part is left out when a cancelled performance keeps its place.
  const probe = await far(ctx);
  works(await cancelShow(ctx, probe.id), 200, 'cancel performance');
  const free = (await create(ctx, Date.parse(probe.starts_at))).status === 201;
  let took = SEC;
  for (const lead of free ? [0.8, 4, 15] : []) {
    const start = nextSecond(Date.now() + 45 * MIN + lead * SEC), opens = start - 45 * MIN, began = Date.now();
    const p = works(await create(ctx, start, { rows: rowsOf(12, 100) }), 201, 'POST /performances');
    const o = await buy(ctx, early, p, ['A1', 'A2', 'A3']);
    const before = await enter(ctx, w.usher, p, o.tickets[0].code);
    took = Date.now() - began;
    const inTime = Date.now() < opens - 100;
    if (inTime) {
      w.nearEarly = before;
      await until(opens + 300);
      w.nearOpen = await enter(ctx, w.usher, p, o.tickets[0].code);
      w.nearOpen2 = await enter(ctx, w.usher, p, o.tickets[1].code);
    }
    works(await cancelShow(ctx, p.id), 200, 'cancel performance');
    if (inTime) { w.nearCancelled = await enter(ctx, w.usher, p, o.tickets[2].code); break; }
  }

  // The one that starts now.
  const start = nextSecond(Date.now() + (free ? Math.max(SEC, 5 * took) : 5 * SEC)), months = [month(Date.now()), month(start)];
  const before = await sales(ctx, months);
  const s = works(await create(ctx, start, { rows: rowsOf(12, 100) }), 201, 'POST /performances');
  w.show = s; w.start = start;
  const o = await buy(ctx, buyer, s, ['A1', 'A2', 'A3', 'A4', 'A5', 'A6']), held = await hold(ctx, waiting, s, ['B1', 'B2']);
  ok(Date.now() < start, 'the service was too slow to sell seats before the start');
  await until(start + 400);
  const code = o.tickets.map((t) => t.code), at = (i, who = w.usher, show = s) => enter(ctx, who, show, code[i]);
  w.buyer = buyer; w.order = o;
  w.listed = Boolean(await inList(ctx, s.id));
  w.first = await at(0);
  w.again = [w.first, await at(0, other)];
  w.together = [await Promise.all([at(1), at(1, other)]), await Promise.all([at(2, other), at(2)])];
  w.after = await seen(ctx, o);
  w.sales = less(await sales(ctx, months), before);
  w.strange = [await enter(ctx, w.usher, s, kept.tickets[1].code), await at(3, w.usher, x)];
  w.own = await at(3);
  w.lateOrder = await order(ctx, late, s, ['B3', 'B4']);
  const money = await balance(ctx, waiting);
  w.latePay = await pay(ctx, waiting, held);
  w.latePaid = money - await balance(ctx, waiting);
  w.spare = code[4];
  w.lateCancel = await cancelShow(ctx, s.id);
  w.stillOn = await seen(ctx, o);
  return w;
}

// ---- The answer for an order that is not there
function strangeId(id) {
  if (/^\d+$/.test(String(id))) return String(Number(id) + 900000);
  if (/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id)) return randomUUID();
  return String(id).replace(/[0-9a-z]{6}$/i, () => randomUUID().slice(0, 6));
}
const plainText = (res, id) => res.text.replaceAll(String(id), 'ID').replace(/\d{4}-\d\d-\d\dT[\d:.]+(Z|[+-]\d\d:?\d\d)?/g, 'TIME').replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f-]{22}/gi, 'UUID').replace(/\d{10,}/g, 'NUMBER');

const T = (rules, name, fn) => ({ rules, name, fn });
const all = [
  // ---- The rest of the brief
  T([], 'people: shapes of an usher and a customer', async (ctx) => {
    works(await ctx.req('GET', '/health'), 200, 'GET /health');
    const u = (await usher(ctx)).json, c = await customer(ctx, { friend: true, money: 0 });
    eq(u.role, 'usher', 'role'); eq(u.friend, null, 'friend of an usher'); eq(u.balance_minor, null, 'balance of an usher');
    eq(c.json.role, 'customer', 'role'); eq(c.json.friend, true, 'friend'); eq(c.json.balance_minor, 0, 'balance');
    const again = works(await ctx.req('GET', `/people/${c.id}`, { key: c.key }), 200, 'GET /people/{id}');
    ok(sameId(again.id, c.id), 'id'); eq(again.name, c.name, 'name'); eq(again.friend, true, 'friend'); eq(again.balance_minor, 0, 'balance');
    ok(!('api_key' in again), 'the key is not shown again');
  }),
  T([], 'people: only that person and the back office look', async (ctx) => {
    const a = await customer(ctx, { money: 0 }), b = await customer(ctx, { money: 0 }), u = await usher(ctx);
    works(await admin(ctx, 'GET', `/people/${a.id}`), 200, 'admin'); works(await ctx.req('GET', `/people/${u.id}`, { key: u.key }), 200, 'the usher');
    refused(await ctx.req('GET', `/people/${a.id}`, { key: b.key }), 'another customer');
    refused(await ctx.req('GET', `/people/${a.id}`, { key: u.key }), 'an usher');
    refused(await ctx.req('GET', `/people/${a.id}`), 'nobody');
  }),
  T([], 'top-ups add to the balance', async (ctx) => {
    const c = await customer(ctx, { money: 0 });
    works(await topUp(ctx, c, 5000), 201, 'top-up');
    const t = works(await topUp(ctx, c, 2300), 201, 'top-up');
    ok(t.id !== undefined && sameId(t.customer_id, c.id), 'id and customer_id'); eq(t.amount_minor, 2300, 'amount_minor'); eq(t.balance_minor, 7300, 'balance_minor');
    eq(await balance(ctx, c), 7300, 'balance');
  }),
  T([], 'a performance and its place in the list', async (ctx) => {
    const start = farStart(), onSale = Date.now() - DAY, c = await customer(ctx);
    const s = works(await create(ctx, start, { onSale }), 201, 'POST /performances');
    eq(Date.parse(s.starts_at), start, 'starts_at'); eq(iso(Date.parse(s.on_sale_at)), iso(onSale), 'on_sale_at'); eq(s.status, 'scheduled', 'status'); eq(s.seats_free, 24, 'seats_free');
    await hold(ctx, c, s, ['A1', 'A2', 'A3']);
    const l = await inList(ctx, s.id, c.key);
    ok(l, 'the performance is in the list'); eq(l.title, s.title, 'title'); eq(l.seats_free, 21, 'seats_free after an order');
  }),
  T([], 'the seat plan: free, held and sold', async (ctx) => {
    const s = await far(ctx, { rows: [{ row: 'A', seats: 6, price_minor: 2500 }, { row: 'B', seats: 6, price_minor: 1500 }] }), a = await customer(ctx), b = await customer(ctx, { friend: true });
    await buy(ctx, a, s, ['A1', 'A2']); await hold(ctx, b, s, ['B1', 'B2']);
    const seats = await plan(ctx, s.id, a.key), get = (n) => seats.find((x) => x.seat === n);
    eq(seats.length, 12, 'number of seats'); eq(get('A2')?.status, 'sold', 'A2'); eq(get('B1')?.status, 'held', 'B1'); eq(get('A6')?.status, 'free', 'A6');
    eq(get('A1').price_minor, 2500, 'price of A1'); eq(get('B1').price_minor, 1500, 'price of B1');
  }),
  T([], 'an order holds seats and shows them', async (ctx) => {
    const s = await far(ctx, { rows: [{ row: 'A', seats: 6, price_minor: 2500 }, { row: 'B', seats: 6, price_minor: 1500 }] }), c = await customer(ctx);
    const o = await hold(ctx, c, s, ['B1', 'A2', 'A1']);
    for (const [who, v] of [['order', o], ['customer', works(await look(ctx, o, c.key), 200, 'customer')], ['admin', await seen(ctx, o)]]) {
      ok(sameId(v.customer_id, c.id) && sameId(v.performance_id, s.id), `${who}: ids`); eq(v.status, 'held', `${who}: status`); same(v.seats, ['B1', 'A2', 'A1'], `${who}: seats`);
      eq(v.total_minor, 6500, `${who}: total_minor`); eq(v.refund_minor, 0, `${who}: refund_minor`); same(v.tickets, [], `${who}: tickets`); ok(!Number.isNaN(Date.parse(v.held_until)), `${who}: held_until`);
    }
    eq(await balance(ctx, c), 20000, 'an order charges nothing yet');
  }),
  T([], 'paying charges the total and gives the tickets', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx), o = await buy(ctx, c, s, ['A3', 'A2', 'A1']);
    same(o.tickets.map((t) => t.seat), ['A3', 'A2', 'A1'], 'seats of the tickets'); ok(o.tickets.every((t) => t.used === false), 'no ticket is used');
    ok(new Set(o.tickets.map((t) => t.code)).size === 3 && o.tickets.every((t) => t.code), 'every code is different');
    eq(o.total_minor, 3000, 'total_minor'); eq(await balance(ctx, c), 17000, 'balance');
    same((await seen(ctx, o)).tickets.map((t) => t.code), o.tickets.map((t) => t.code), 'the codes stay');
  }),
  T([], 'cancelling a held order', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx), o = await hold(ctx, c, s, ['A1', 'A2']);
    const v = works(await drop(ctx, c, o), 200, 'cancel');
    eq(v.status, 'cancelled', 'status'); eq(v.refund_minor, 0, 'refund_minor'); eq(await balance(ctx, c), 20000, 'balance');
    refused(await pay(ctx, c, o), 'paying a cancelled order');
  }),
  T([], 'cancelling a performance ends its orders and its sale', async (ctx) => {
    const s = await far(ctx), a = await customer(ctx), b = await customer(ctx), c = await customer(ctx);
    const o = [await buy(ctx, a, s, ['A1', 'A2']), await hold(ctx, b, s, ['B1', 'B2'])];
    const v = works(await cancelShow(ctx, s.id), 200, 'cancel performance');
    ok(sameId(v.id, s.id), 'id'); eq(v.status, 'cancelled', 'status');
    for (const x of o) eq((await seen(ctx, x)).status, 'cancelled', 'status of its order');
    refused(await order(ctx, c, s, ['A5', 'A6']), 'an order for a cancelled performance');
  }),
  T([], 'who makes each call', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx), u = await usher(ctx), o = await buy(ctx, c, s, ['A1', 'A2']);
    for (const key of [c.key, u.key, undefined]) {
      refused(await ctx.req('POST', '/people', { key, body: { name: 'Nobody', role: 'usher' } }), 'POST /people');
      refused(await ctx.req('POST', `/people/${c.id}/top-ups`, { key, body: { amount_minor: 1000 }, headers: { 'Idempotency-Key': randomUUID() } }), 'top-up');
      refused(await ctx.req('POST', '/performances', { key, body: { title: 'None', starts_at: iso(farStart()), on_sale_at: iso(Date.now() - DAY), rows: rowsOf() } }), 'POST /performances');
      refused(await ctx.req('POST', `/performances/${s.id}/cancel`, { key }), 'cancel performance');
      refused(await ctx.req('GET', '/reports/sales?month=2031-05', { key }), 'report');
    }
    refused(await order(ctx, u, s, ['B1', 'B2']), 'an usher orders'); refused(await order(ctx, { key: ctx.adminKey }, s, ['B1', 'B2']), 'the back office orders');
    refused(await enter(ctx, c, s, o.tickets[0].code), 'a customer at the door'); refused(await look(ctx, o, null), 'nobody looks at an order');
    refused(await ctx.req('GET', '/performances'), 'nobody lists'); refused(await ctx.req('GET', `/performances/${s.id}/seats`), 'nobody sees the seats');
    works(await ctx.req('GET', '/performances', { key: u.key }), 200, 'an usher lists'); await plan(ctx, s.id, u.key);
    works(await look(ctx, o, u.key), 200, 'an usher looks at an order');
    eq(await balance(ctx, c), 18000, 'balance');
  }),
  T([], 'friends pay less', async (ctx) => {
    const s = await far(ctx, { rows: [{ row: 'A', seats: 12, price_minor: 2000 }, { row: 'B', seats: 12, price_minor: 1000 }] }), f = await customer(ctx, { friend: true });
    eq((await hold(ctx, f, s, ['A1', 'A2', 'B1'])).total_minor, 4500, 'total_minor of a friend');
    eq((await plan(ctx, s.id, f.key)).find((x) => x.seat === 'A1')?.price_minor, 2000, 'the plan shows the full price');
  }),
  T([], 'customers wait for the sale', async (ctx) => {
    const soon = await far(ctx, { onSale: Date.now() + 5 * MIN }), later = await far(ctx, { onSale: Date.now() + 60 * DAY }), open = await far(ctx, { onSale: Date.now() - 5 * MIN }), c = await customer(ctx), f = await customer(ctx, { friend: true });
    refused(await order(ctx, c, soon, ['A1', 'A2']), 'before the sale'); refused(await order(ctx, c, later, ['A1', 'A2']), 'long before the sale'); refused(await order(ctx, f, later, ['A1', 'A2']), 'a friend, long before the sale');
    await hold(ctx, c, open, ['A1', 'A2']);
  }),
  T([], 'letting somebody in', async (ctx) => {
    const w = await tonight(ctx), v = [w.first, w.nearOpen, w.nearOpen2].find((r) => r?.status === 200);
    ok(v, 'a good ticket lets somebody in');
    ok(/^A[1-6]$/.test(v.json?.seat), 'seat'); ok(typeof v.json.customer_name === 'string' && v.json.customer_name.length > 3, 'customer_name');
    ok(Math.abs(Date.parse(v.json.entered_at) - Date.now()) < HOUR * 3, 'entered_at');
    if (v === w.first) { eq(v.json.seat, 'A1', 'seat'); eq(v.json.customer_name, w.buyer.name, 'customer_name'); eq(w.after.tickets.find((t) => t.seat === 'A1')?.used, true, 'the ticket is used'); eq(w.after.tickets.find((t) => t.seat === 'A6')?.used, false, 'another ticket is not'); }
  }),
  T([], 'the sales report', async (ctx) => {
    const w = await tonight(ctx), r = works(await admin(ctx, 'GET', '/reports/sales?month=2031-05'), 200, 'report');
    eq(r.month, '2031-05', 'month'); for (const f of ['tickets_sold', 'tickets_used', 'income_minor']) ok(isInt(r[f]), f);
    eq(w.sales.tickets_sold, 6, 'tickets_sold'); eq(w.sales.income_minor, 600, 'income_minor'); eq(w.sales.tickets_used, w.after.tickets.filter((t) => t.used).length, 'tickets_used');
  }),

  // ---- The rules
  T(['r31'], 'the door before its time', async (ctx) => {
    const w = await tonight(ctx);
    refused(w.farEarly, 'a ticket long before the start');
    if (w.nearEarly) { refused(w.nearEarly, 'a ticket a moment too early'); works(w.nearOpen, 200, 'the same ticket when the door is open'); }
  }),
  T(['r01'], 'a performance in the past', async (ctx) => {
    refused(await create(ctx, Date.now() - randomInt(2 * 24, 300 * 24) * HOUR, { onSale: Date.now() - 400 * DAY }), 'a start in the past');
  }),
  T(['r02'], 'performances too close', async (ctx) => {
    const t = farStart(); works(await create(ctx, t), 201, 'POST /performances');
    refused(await create(ctx, t + 3 * HOUR - MIN), 'a bit too soon after'); refused(await create(ctx, t - 3 * HOUR + MIN), 'a bit too close before'); refused(await create(ctx, t), 'at the same time');
    works(await create(ctx, t + 3 * HOUR), 201, 'just far enough');
  }),
  T(['r02'], 'a cancelled performance leaves its place', async (ctx) => {
    const s = await far(ctx), t = Date.parse(s.starts_at); works(await cancelShow(ctx, s.id), 200, 'cancel performance');
    works(await create(ctx, t + HOUR), 201, 'close to a cancelled one');
  }),
  T(['r03'], 'cancelling a performance that has started', async (ctx) => {
    const w = await tonight(ctx); refused(w.lateCancel, 'cancel after the start'); eq(w.stillOn.status, 'paid', 'its order');
  }),
  T(['r04'], 'the order of the list', async (ctx) => {
    const starts = Array.from({ length: 5 }, farStart).sort((a, b) => a - b), made = [];
    for (const i of [3, 1, 4, 0, 2]) made[i] = String(works(await create(ctx, starts[i]), 201, 'POST /performances').id);
    same((await list(ctx)).map((s) => String(s.id)).filter((id) => made.includes(id)), made, 'from the earliest to the latest');
  }),
  T(['r05'], 'a performance that has started leaves the list', async (ctx) => { ok(!(await tonight(ctx)).listed, 'it is not in the list'); }),
  T(['r06'], 'a cancelled performance in the list', async (ctx) => {
    const s = await far(ctx); works(await cancelShow(ctx, s.id), 200, 'cancel performance');
    eq((await inList(ctx, s.id))?.status, 'cancelled', 'its status in the list');
  }),
  T(['r07'], 'the order of the seat plan', async (ctx) => {
    const s = await far(ctx, { rows: [{ row: 'C', seats: 11, price_minor: 900 }, { row: 'A', seats: 12, price_minor: 700 }, { row: 'B', seats: 3, price_minor: 800 }] });
    const names = (row, n) => Array.from({ length: n }, (_, i) => `${row}${i + 1}`), want = [...names('C', 11), ...names('A', 12), ...names('B', 3)];
    same((await plan(ctx, s.id)).map((x) => x.seat), want, 'the plan');
    await hold(ctx, await customer(ctx), s, ['A1', 'A2']); same((await plan(ctx, s.id)).map((x) => x.seat), want, 'the plan after an order');
  }),
  T(['r08'], 'friends order first', async (ctx) => {
    const f = await customer(ctx, { friend: true }), inside = await far(ctx, { onSale: Date.now() + 48 * HOUR - 5 * MIN }), outside = await far(ctx, { onSale: Date.now() + 48 * HOUR + 5 * MIN });
    refused(await order(ctx, f, outside, ['A1', 'A2']), 'a friend, too early'); works(await order(ctx, f, inside, ['A1', 'A2']), 201, 'a friend, in time');
  }),
  T(['r09'], 'after the start nobody orders or pays', async (ctx) => {
    const w = await tonight(ctx); refused(w.lateOrder, 'an order after the start'); refused(w.latePay, 'paying after the start'); eq(w.latePaid, 0, 'money taken');
  }),
  T(['r10'], 'all the seats or none', async (ctx) => {
    const s = await far(ctx), a = await customer(ctx), b = await customer(ctx);
    await hold(ctx, a, s, ['A1', 'A2']); refused(await order(ctx, b, s, ['A2', 'A3', 'A4']), 'an order with a seat that is not free'); eq(await statusOf(ctx, s.id, ['A3', 'A4']), 'free,free', 'the other seats');
    works(await order(ctx, b, s, ['A3', 'A4']), 201, 'an order with free seats only');
  }),
  T(['r11'], 'at most 8 seats', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx), d = await customer(ctx);
    refused(await order(ctx, d, s, ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9']), '9 seats at once');
    await buy(ctx, c, s, ['A1', 'A2', 'A3', 'A4', 'A5']); refused(await order(ctx, c, s, ['B1', 'B2', 'B3', 'B4']), '9 seats in two orders');
    works(await order(ctx, c, s, ['B1', 'B2', 'B3']), 201, '8 seats in two orders');
  }),
  T(['r11'], 'the seats count for each performance', async (ctx) => {
    const s = await far(ctx), other = await far(ctx), c = await customer(ctx);
    await buy(ctx, c, s, ['A1', 'A2', 'A3', 'A4', 'A5', 'A6']); works(await order(ctx, c, other, ['A1', 'A2', 'A3', 'A4']), 201, 'seats of another performance');
  }),
  T(['r12'], 'one held order at a time', async (ctx) => {
    const s = await far(ctx), other = await far(ctx), c = await customer(ctx), o = await hold(ctx, c, s, ['A1', 'A2']);
    refused(await order(ctx, c, other, ['A1', 'A2']), 'a second order, another performance'); refused(await order(ctx, c, s, ['B1', 'B2']), 'a second order, same performance');
    works(await pay(ctx, c, o), 200, 'pay'); works(await order(ctx, c, other, ['A1', 'A2']), 201, 'an order once the first is paid');
  }),
  T(['r13'], 'no seat left alone', async (ctx) => {
    const s = await far(ctx, { rows: rowsOf(6) }), c = await customer(ctx);
    refused(await order(ctx, c, s, ['A2', 'A3']), 'A1 alone at the end'); refused(await order(ctx, c, s, ['A1', 'A2', 'A3', 'A4', 'A5']), 'A6 alone at the end'); refused(await order(ctx, c, s, ['B1', 'B2', 'B4', 'B5', 'B6']), 'B3 alone in the middle');
    works(await order(ctx, c, s, ['A3', 'A4']), 201, 'two and two are left');
  }),
  T(['r13'], 'a seat that was already alone', async (ctx) => {
    const s = await far(ctx, { rows: rowsOf(8) }), [a, b, c, d] = [await customer(ctx), await customer(ctx), await customer(ctx), await customer(ctx)];
    await hold(ctx, a, s, ['A1', 'A2']); const o = await hold(ctx, b, s, ['A3']); await hold(ctx, c, s, ['A4', 'A5']);
    works(await drop(ctx, b, o), 200, 'cancel'); works(await order(ctx, d, s, ['A6', 'A7', 'A8']), 201, 'an order beside a seat that was already alone');
  }),
  T(['r14'], 'how long seats are held', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx), before = Date.now(), o = await hold(ctx, c, s, ['A1', 'A2']), held = Date.parse(o.held_until);
    ok(held >= before + 10 * MIN - 2 * SEC && held <= Date.now() + 10 * MIN + 2 * SEC, 'held_until');
  }),
  T(['r16'], 'the same order sent twice', async (ctx) => {
    const s = await far(ctx), a = await customer(ctx), b = await customer(ctx), key = randomUUID();
    const o = works(await order(ctx, a, s, ['A1', 'A2'], key), 201, 'order'), again = works(await order(ctx, a, s, ['A1', 'A2'], key), [200, 201], 'the same call again');
    ok(sameId(o.id, again.id), 'the same order'); same(again.seats, ['A1', 'A2'], 'seats');
    const other = works(await order(ctx, b, s, ['B1', 'B2'], key), 201, 'the same key from another customer'); ok(!sameId(other.id, o.id) && sameId(other.customer_id, b.id), 'an order of their own');
  }),
  T(['r17'], 'rounding the reduced price', async (ctx) => {
    const s = await far(ctx, { rows: [{ row: 'A', seats: 12, price_minor: 1005 }, { row: 'B', seats: 12, price_minor: 1003 }, { row: 'C', seats: 12, price_minor: 1004 }] });
    eq((await hold(ctx, await customer(ctx, { friend: true }), s, ['A1', 'A2', 'A3'])).total_minor, 2715, 'three seats, half a cent each');
    eq((await hold(ctx, await customer(ctx, { friend: true }), s, ['B1', 'B2', 'B3', 'B4'])).total_minor, 3612, 'four seats, 0.7 each'); eq((await hold(ctx, await customer(ctx, { friend: true }), s, ['C1'])).total_minor, 904, 'one seat');
  }),
  T(['r18'], 'large orders of friends', async (ctx) => {
    const s = await far(ctx);
    eq((await hold(ctx, await customer(ctx, { friend: true }), s, ['A1', 'A2', 'A3', 'A4', 'A5'])).total_minor, 5000, '5 seats'); eq((await hold(ctx, await customer(ctx, { friend: true }), s, ['B1', 'B2', 'B3', 'B4'])).total_minor, 3600, '4 seats');
  }),
  T(['r19'], 'small top-ups', async (ctx) => {
    const c = await customer(ctx, { money: 0 }); refused(await topUp(ctx, c, 499), '499 cents'); eq(await balance(ctx, c), 0, 'balance'); works(await topUp(ctx, c, 500), 201, '500 cents');
  }),
  T(['r20'], 'a full balance', async (ctx) => {
    const c = await customer(ctx, { money: 60000 }); refused(await topUp(ctx, c, 40001), 'one cent too much'); eq(await balance(ctx, c), 60000, 'balance'); works(await topUp(ctx, c, 40000), 201, 'just full');
  }),
  T(['r20'], 'money back on a full balance', async (ctx) => {
    const s = await far(ctx, { rows: rowsOf(12, 5000) }), c = await customer(ctx, { money: 100000 }), o = await buy(ctx, c, s, ['A1', 'A2']);
    works(await topUp(ctx, c, 10000), 201, 'top-up'); const v = works(await drop(ctx, c, o), 200, 'cancel'); eq(await balance(ctx, c), 100000 + v.refund_minor, 'balance'); ok(v.refund_minor > 0, 'money back');
  }),
  T(['r21'], 'the same top-up sent twice', async (ctx) => {
    const c = await customer(ctx, { money: 0 }), d = await customer(ctx, { money: 0 }), key = randomUUID();
    const t = works(await topUp(ctx, c, 3000, key), 201, 'top-up'), again = works(await topUp(ctx, c, 3000, key), [200, 201], 'the same call again');
    ok(sameId(t.id, again.id), 'the same top-up'); eq(again.balance_minor, 3000, 'balance_minor'); eq(await balance(ctx, c), 3000, 'balance');
    works(await topUp(ctx, d, 3000, key), 201, 'the same key for another customer'); eq(await balance(ctx, d), 3000, 'balance of the other');
  }),
  T(['r22'], 'too little money', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx, { money: 1999 }), o = await hold(ctx, c, s, ['A1', 'A2']);
    refused(await pay(ctx, c, o), 'paying without the money'); eq(await balance(ctx, c), 1999, 'balance');
    const v = await seen(ctx, o); eq(v.status, 'held', 'status'); eq(Date.parse(v.held_until), Date.parse(o.held_until), 'held_until'); eq(await statusOf(ctx, s.id, ['A1']), 'held', 'its seat');
  }),
  T(['r23'], 'paying twice', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx), o = await buy(ctx, c, s, ['A1', 'A2']), v = works(await pay(ctx, c, o), 200, 'the second payment');
    eq(v.status, 'paid', 'status'); same(v.tickets.map((t) => t.code), o.tickets.map((t) => t.code), 'codes'); eq(await balance(ctx, c), 18000, 'balance');
  }),
  T(['r24'], 'money back, less than 72 hours before', async (ctx) => {
    const s = await nearRow(ctx, UNDER_72H), c = await customer(ctx), o = await buy(ctx, c, s, [`${s.row}1`]), v = works(await drop(ctx, c, o), 200, 'cancel');
    eq(v.refund_minor, 500, 'refund_minor'); eq(await balance(ctx, c), 20000 - 1001 + 500, 'balance');
  }),
  T(['r24'], 'money back, more than 72 hours before', async (ctx) => {
    const s = await nearRow(ctx, OVER_72H), c = await customer(ctx), o = await buy(ctx, c, s, [`${s.row}1`]), v = works(await drop(ctx, c, o), 200, 'cancel');
    eq(v.refund_minor, 1001, 'refund_minor'); eq(await balance(ctx, c), 20000, 'balance');
  }),
  T(['r25'], 'cancelling in the last day', async (ctx) => {
    const s = await nearRow(ctx, UNDER_24H), c = await customer(ctx), o = await buy(ctx, c, s, [`${s.row}1`, `${s.row}2`]);
    refused(await drop(ctx, c, o), 'cancel a paid order'); eq((await seen(ctx, o)).status, 'paid', 'status'); eq(await balance(ctx, c), 20000 - 2002, 'balance');
    works(await drop(ctx, c, await hold(ctx, c, s, [`${s.row}3`, `${s.row}4`])), 200, 'cancel a held order');
  }),
  T(['r25'], 'cancelling just before the last day', async (ctx) => {
    const s = await nearRow(ctx, OVER_24H), c = await customer(ctx), o = await buy(ctx, c, s, [`${s.row}1`, `${s.row}2`]); eq(works(await drop(ctx, c, o), 200, 'cancel').status, 'cancelled', 'status');
  }),
  T(['r26'], 'the seats of a cancelled order', async (ctx) => {
    const s = await far(ctx), a = await customer(ctx), b = await customer(ctx);
    works(await drop(ctx, a, await buy(ctx, a, s, ['A1', 'A2'])), 200, 'cancel'); works(await drop(ctx, a, await hold(ctx, a, s, ['A3', 'A4'])), 200, 'cancel');
    eq(await statusOf(ctx, s.id, ['A1', 'A2', 'A3', 'A4']), 'free,free,free,free', 'the seats'); works(await order(ctx, b, s, ['A1', 'A2', 'A3', 'A4']), 201, 'another customer orders them');
  }),
  T(['r27'], 'money back when we cancel', async (ctx) => {
    const c = await customer(ctx), d = await customer(ctx); let res;
    for (const h of [12, 8, 16, 19, 5]) { res = await create(ctx, nextSecond(Date.now() + h * HOUR)); if (res.status === 201) break; }
    const s = works(res, 201, 'POST /performances'), o = await buy(ctx, c, s, ['A1', 'A2']), p = await buy(ctx, d, s, ['B1']);
    works(await cancelShow(ctx, s.id), 200, 'cancel performance'); eq((await seen(ctx, o)).refund_minor, 2000, 'refund_minor'); eq((await seen(ctx, p)).refund_minor, 1000, 'refund_minor');
    eq(await balance(ctx, c), 20000, 'balance'); eq(await balance(ctx, d), 20000, 'balance');
  }),
  T(['r28'], 'cancelling an order twice', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx), o = await buy(ctx, c, s, ['A1', 'A2']), first = works(await drop(ctx, c, o), 200, 'cancel'), money = await balance(ctx, c), v = works(await drop(ctx, c, o), 200, 'cancel again');
    eq(v.status, 'cancelled', 'status'); eq(v.refund_minor, first.refund_minor, 'refund_minor'); eq(await balance(ctx, c), money, 'balance');
  }),
  T(['r28'], 'cancelling a performance twice', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx); await buy(ctx, c, s, ['A1', 'A2']); works(await cancelShow(ctx, s.id), 200, 'cancel'); const money = await balance(ctx, c);
    eq(works(await cancelShow(ctx, s.id), 200, 'cancel again').status, 'cancelled', 'status'); eq(await balance(ctx, c), money, 'balance');
  }),
  T(['r29'], 'what an usher sees of an order', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx), u = await usher(ctx), o = await buy(ctx, c, s, ['A1', 'A2']), v = works(await look(ctx, o, u.key), 200, 'an usher looks');
    eq(v.total_minor, null, 'total_minor'); eq(v.refund_minor, null, 'refund_minor'); eq(v.status, 'paid', 'status'); same(v.seats, ['A1', 'A2'], 'seats');
  }),
  T(['r30'], 'an order of somebody else', async (ctx) => {
    const s = await far(ctx), a = await customer(ctx), b = await customer(ctx), o = await hold(ctx, a, s, ['A1', 'A2']), none = { id: strangeId(o.id) };
    for (const [what, call] of [['look', (x) => look(ctx, x, b.key)], ['pay', (x) => pay(ctx, b, x)], ['cancel', (x) => drop(ctx, b, x)]]) {
      const x = await call(o), y = await call(none); refused(x, what); eq(x.status, y.status, `${what}: status`); eq(plainText(x, o.id), plainText(y, none.id), `${what}: body`);
    }
    eq((await seen(ctx, o)).status, 'held', 'status of the order');
  }),
  T(['r33'], 'a ticket lets one person in', async (ctx) => {
    const w = await tonight(ctx), let_in = (l) => l.filter((r) => r.status === 200).length;
    ok(let_in(w.again) < 2, 'the second reading is refused'); for (const pair of w.together) ok(let_in(pair) < 2, 'two readings at the same moment');
  }),
  T(['r34'], 'a ticket for another performance', async (ctx) => {
    const w = await tonight(ctx); for (const r of w.strange) refused(r, 'a ticket for another performance'); if (w.first.status === 200) works(w.own, 200, 'the ticket at its own performance');
  }),
  T(['r35'], 'the tickets of a cancelled order', async (ctx) => {
    const w = await tonight(ctx); refused(w.farCancelled, 'an order that the customer cancelled'); if (w.nearCancelled) refused(w.nearCancelled, 'a performance that we cancelled');
  }),
  T(['r36'], 'a sale for another month', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx), now = [month(Date.now())], before = await sales(ctx, now); await buy(ctx, c, s, ['A1', 'A2']);
    same(less(await sales(ctx, now), before), { tickets_sold: 0, tickets_used: 0, income_minor: 0 }, 'the month of the payment');
  }),
  T(['r36', 'r38'], 'a sale in the month of its performance', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx), m = [month(Date.parse(s.starts_at))], before = await sales(ctx, m); await buy(ctx, c, s, ['A1', 'A2']);
    same(less(await sales(ctx, m), before), { tickets_sold: 2, tickets_used: 0, income_minor: 2000 }, 'the month of the performance');
  }),
  T(['r37'], 'the income with money given back', async (ctx) => {
    const s = await nearRow(ctx, UNDER_72H), x = await far(ctx), a = await customer(ctx), b = await customer(ctx), c = await customer(ctx), months = [month(Date.now()), month(Date.now() + 10 * MIN), month(s.start), month(Date.parse(x.starts_at))], before = await sales(ctx, months);
    const kept = await buy(ctx, a, s, [`${s.row}1`]), back = works(await drop(ctx, b, await buy(ctx, b, s, [`${s.row}2`, `${s.row}3`])), 200, 'cancel'), whole = works(await drop(ctx, c, await buy(ctx, c, x, ['A1', 'A2'])), 200, 'cancel');
    const d = less(await sales(ctx, months), before);
    if (d.tickets_sold === 0) return; // the report leaves these performances out: there is no income to look at
    eq(d.tickets_sold, 1, 'tickets_sold'); eq(d.income_minor, kept.total_minor + back.total_minor - back.refund_minor + whole.total_minor - whole.refund_minor, 'income_minor');
  }),
  T(['r38'], 'performances to come count in the report', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx), months = [month(Date.now()), month(Date.now() + 10 * MIN), month(Date.parse(s.starts_at))], before = await sales(ctx, months); await buy(ctx, c, s, ['A1', 'A2', 'A3']);
    const d = less(await sales(ctx, months), before); eq(d.tickets_sold, 3, 'tickets_sold'); eq(d.income_minor, 3000, 'income_minor');
  }),
];
export const tests = all.map((t, i) => ({ id: `t${String(i + 1).padStart(2, '0')}`, ...t }));

export const slow = [
  { id: 's01', name: 'an order that nobody pays', rules: ['r15'], timeoutMs: 12 * MIN, fn: async (ctx) => {
    const s = await far(ctx), a = await customer(ctx), b = await customer(ctx), o = await hold(ctx, a, s, ['A1', 'A2']);
    await until(Math.max(Date.parse(o.held_until), Date.now() + 10 * MIN) + 3 * SEC);
    eq((await seen(ctx, o)).status, 'expired', 'status'); eq(await statusOf(ctx, s.id, ['A1', 'A2']), 'free,free', 'its seats'); refused(await pay(ctx, a, o), 'pay'); refused(await drop(ctx, a, o), 'cancel');
    eq(await balance(ctx, a), 20000, 'balance'); works(await order(ctx, b, s, ['A1', 'A2']), 201, 'another customer orders them'); works(await order(ctx, a, s, ['B1', 'B2']), 201, 'a new order');
  } },
  { id: 's02', name: 'the door long after the start', rules: ['r32'], timeoutMs: 22 * MIN, fn: async (ctx) => {
    const w = await tonight(ctx); await until(w.start + 20 * MIN + 2 * SEC); refused(await enter(ctx, w.usher, w.show, w.spare), 'a ticket 20 minutes after the start');
  } },
];
