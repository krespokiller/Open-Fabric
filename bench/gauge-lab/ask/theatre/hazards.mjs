// The second exam of the theatre: what no brief says and any sound service does. Black-box HTTP tests that look at the state
// at the end, read by the API. Where the brief leaves freedom every sound answer is accepted. Each test makes its own data.
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR;
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const word = () => randomBytes(5).toString('hex');
const same = (a, b, what) => eq(JSON.stringify(a), JSON.stringify(b), what);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const works = (res, status, what) => { if (![status].flat().includes(res.status)) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 200)}`); return res.json; };
const good = (res) => res.status === 200 || res.status === 201;
// Of several calls at the same moment some can be refused, also with a "busy, try again" (503). No other failure is sound.
const calm = (all, what) => { for (const r of all) ok(good(r) || (r.status >= 400 && r.status < 500) || r.status === 503, `${what}: got ${r.status}`); return all.filter(good).map((r) => r.json); };
const mix = (all) => { const a = [...all]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Some calls go a few milliseconds later, to meet the others while they are at work.
const later = (ms, act) => new Promise((r) => setTimeout(r, ms)).then(act);

// ---- Calls
const call = (ctx, method, path, options) => ctx.req(method, path, { timeoutMs: 30 * SEC, ...options });
const admin = (ctx, method, path, body, headers) => call(ctx, method, path, { key: ctx.adminKey, body, headers });
async function person(ctx, body) {
  const p = works(await admin(ctx, 'POST', '/people', { name: `${ctx.prefix} ${word()}`, ...body }), 201, 'POST /people');
  ok(p?.id !== undefined && p.id !== null && typeof p.api_key === 'string' && p.api_key, 'POST /people: id and api_key are needed');
  return { id: p.id, key: p.api_key, name: p.name, json: p };
}
const usher = (ctx) => person(ctx, { role: 'usher' });
const topUp = (ctx, who, amount, key = randomUUID()) => admin(ctx, 'POST', `/people/${who.id}/top-ups`, { amount_minor: amount }, { 'Idempotency-Key': key });
async function customer(ctx, { friend = false, money = 20000, ...rest } = {}) {
  const c = await person(ctx, { role: 'customer', friend, ...rest });
  if (money) works(await topUp(ctx, c, money), 201, 'top-up');
  return c;
}
const crowd = (ctx, n, options) => Promise.all(list(n, () => customer(ctx, options)));
async function balance(ctx, who) {
  const p = works(await admin(ctx, 'GET', `/people/${who.id}`), 200, 'GET /people/{id}');
  ok(isInt(p?.balance_minor), 'balance_minor has to be an integer');
  return p.balance_minor;
}
const balances = (ctx, people) => Promise.all(people.map((c) => balance(ctx, c)));

// The stage is shared by everybody: each performance takes an evening at random, many years ahead.
const evening = () => Date.UTC(2036, 0, 1, 18) + randomInt(20000) * DAY + randomInt(300) * MIN;
const rowsOf = (seats = 12, names = ['A', 'B'], price = 1000) => names.map((row) => ({ row, seats, price_minor: price }));
const show = (start, more = {}) => ({ title: `Show ${word()}`, starts_at: iso(start), on_sale_at: iso(Date.now() - 30 * DAY), rows: rowsOf(), ...more });
const create = (ctx, body) => admin(ctx, 'POST', '/performances', body);
async function far(ctx, more) {
  let res;
  for (let n = 0; n < 6; n++) { res = await create(ctx, show(evening(), more)); if (res.status === 201) break; }
  return works(res, 201, 'POST /performances');
}
async function shows(ctx, key = ctx.adminKey) {
  const all = works(await call(ctx, 'GET', '/performances', { key }), 200, 'GET /performances')?.performances;
  ok(Array.isArray(all), 'GET /performances: "performances" has to be a list');
  return all;
}
// An evening with nothing near it, for the tests that look at what is refused.
async function freeEvening(ctx) {
  const taken = (await shows(ctx)).map((s) => Date.parse(s.starts_at));
  for (;;) { const start = evening(); if (!taken.some((t) => Math.abs(t - start) < 8 * HOUR)) return start; }
}
const cancelShow = (ctx, s) => admin(ctx, 'POST', `/performances/${s.id}/cancel`);
async function plan(ctx, s) {
  const seats = works(await admin(ctx, 'GET', `/performances/${s.id}/seats`), 200, 'GET /performances/{id}/seats')?.seats;
  ok(Array.isArray(seats), 'the seat plan has to be a list');
  return seats;
}
const taken = async (ctx, s) => (await plan(ctx, s)).filter((x) => x.status !== 'free').map((x) => x.seat).sort();
const statusOf = async (ctx, s, names) => { const all = await plan(ctx, s); return names.map((n) => all.find((x) => x.seat === n)?.status).join(); };

const order = (ctx, who, s, seats, key = randomUUID()) => call(ctx, 'POST', '/orders', { key: who.key, body: { performance_id: s.id, seats }, headers: { 'Idempotency-Key': key } });
const hold = async (ctx, who, s, seats) => works(await order(ctx, who, s, seats), 201, `order ${seats}`);
const pay = (ctx, who, o) => call(ctx, 'POST', `/orders/${o.id}/pay`, { key: who.key });
const drop = (ctx, who, o) => call(ctx, 'POST', `/orders/${o.id}/cancel`, { key: who.key });
const seen = async (ctx, o) => works(await admin(ctx, 'GET', `/orders/${o.id}`), 200, 'GET /orders/{id}');
const states = async (ctx, orders) => (await Promise.all(orders.map((o) => seen(ctx, o)))).map((o) => o.status);
async function buy(ctx, who, s, seats) {
  const paid = works(await pay(ctx, who, await hold(ctx, who, s, seats)), 200, 'pay');
  eq(paid?.status, 'paid', 'status after paying');
  ok(Array.isArray(paid.tickets) && paid.tickets.length === seats.length, 'a paid order has one ticket for each seat');
  return paid;
}

const T = (kind, name, fn) => ({ kind, name, fn });
const all = [
  // ---- At the same moment
  T('together', 'the same seats for many customers', async (ctx) => {
    const s = await far(ctx, { rows: rowsOf(12, ['A', 'B', 'C']) }), people = await crowd(ctx, 8);
    // The same two seats for all; then orders that share one seat with the next one, some of them in the other direction.
    const chain = [['B1', 'B2', 'B3'], ['B5', 'B4', 'B3'], ['B5', 'B6', 'B7'], ['B9', 'B8', 'B7'], ['B9', 'B10', 'B11', 'B12'], ['B3', 'B2', 'B1'], ['B7', 'B6', 'B5'], ['B12', 'B11', 'B10', 'B9']];
    for (const wanted of [list(8, () => ['A1', 'A2']), chain, list(8, () => ['C12', 'C11'])]) {
      const won = calm(await Promise.all(people.map((c, i) => order(ctx, c, s, wanted[i]))), 'orders at the same moment');
      const row = wanted[0][0][0], sold = won.flatMap((o) => o.seats).sort();
      eq(new Set(sold).size, sold.length, 'no seat is in two orders');
      same((await taken(ctx, s)).filter((n) => n[0] === row), sold, 'the seats held are the seats of the orders');
      if (!won.length) works(await order(ctx, people[0], s, wanted[0]), 201, 'an order after all were refused');
      for (const o of won) works(await drop(ctx, people.find((c) => sameId(c.id, o.customer_id)), o), 200, 'cancel');
      if (!won.length) return;
    }
  }),
  T('together', 'many orders of one customer', async (ctx) => {
    const names = ['A', 'B', 'C', 'D'], two = [await far(ctx, { rows: rowsOf(6, names) }), await far(ctx, { rows: rowsOf(6, names) })];
    for (let round = 0; round < 3; round++) {
      const c = await customer(ctx), seats = (row) => [`${row}${2 * round + 1}`, `${row}${2 * round + 2}`];
      const before = (await taken(ctx, two[0])).length + (await taken(ctx, two[1])).length;
      const won = calm(await Promise.all(names.flatMap((row) => two.map((s) => order(ctx, c, s, seats(row))))), 'orders at the same moment');
      ok(won.length <= 1, `one held order at a time: ${won.length} were made`);
      eq((await taken(ctx, two[0])).length + (await taken(ctx, two[1])).length - before, 2 * won.length, 'seats held');
      if (!won.length) works(await order(ctx, c, two[0], seats('A')), 201, 'an order after all were refused');
    }
  }),
  T('together', 'neighbours that leave a seat alone', async (ctx) => {
    const names = ['A', 'B', 'C', 'D'];
    for (let round = 0; round < 3; round++) {
      const s = await far(ctx, { rows: rowsOf(7, names) }), people = await crowd(ctx, 8, { money: 0 });
      calm(await Promise.all(people.map((c, i) => order(ctx, c, s, i % 2 ? [`${names[i >> 1]}4`, `${names[i >> 1]}5`] : [`${names[i >> 1]}1`, `${names[i >> 1]}2`]))), 'orders at the same moment');
      const now = await taken(ctx, s);
      for (const row of names) ok(!(now.includes(`${row}2`) && now.includes(`${row}4`)), 'a free seat was left alone');
    }
  }),
  T('together', 'the same payment many times', async (ctx) => {
    const s = await far(ctx, { rows: rowsOf(3, ['A', 'B', 'C']) });
    for (const row of ['A', 'B', 'C']) {
      const c = await customer(ctx), o = await hold(ctx, c, s, [`${row}1`, `${row}2`, `${row}3`]);
      const paid = calm(await Promise.all(list(8, () => pay(ctx, c, o))), 'payments at the same moment');
      works(await pay(ctx, c, o), 200, 'the payment once more');
      eq(await balance(ctx, c), 17000, 'balance');
      const v = await seen(ctx, o), codes = v.tickets.map((t) => t.code);
      eq(v.status, 'paid', 'status'); same(v.tickets.map((t) => t.seat), v.seats, 'one ticket for each seat');
      for (const p of paid) same(p.tickets.map((t) => t.code), codes, 'the codes given to the customer are the ones that count');
    }
  }),
  T('together', 'the same cancellation many times', async (ctx) => {
    const s = await far(ctx);
    for (let round = 0; round < 3; round++) {
      const c = await customer(ctx), o = await buy(ctx, c, s, ['A1', 'A2', 'A3']);
      calm(await Promise.all(list(8, () => drop(ctx, c, o))), 'cancellations at the same moment');
      const v = works(await drop(ctx, c, o), 200, 'the cancellation once more');
      eq(v.status, 'cancelled', 'status'); eq(v.refund_minor, 3000, 'refund_minor'); eq(await balance(ctx, c), 20000, 'balance');
    }
  }),
  T('together', 'paying and cancelling the same order', async (ctx) => {
    const s = await far(ctx, { rows: rowsOf(2, ['A', 'B', 'C', 'D', 'E', 'F']) });
    for (const [i, row] of ['A', 'B', 'C', 'D', 'E', 'F'].entries()) {
      const c = await customer(ctx), seats = [`${row}1`, `${row}2`], o = await hold(ctx, c, s, seats);
      const lag = [0, 4, 12][i >> 1], pays = (ms) => list(4, () => later(ms, () => pay(ctx, c, o))), drops = (ms) => list(4, () => later(ms, () => drop(ctx, c, o)));
      const res = await Promise.all(i % 2 ? [...pays(0), ...drops(lag)] : [...drops(0), ...pays(lag)]), done = calm(res, 'paying and cancelling at the same moment');
      const v = await seen(ctx, o), money = await balance(ctx, c), places = await statusOf(ctx, s, seats);
      if (done.some((x) => x.status === 'cancelled')) eq(v.status, 'cancelled', 'an order that was cancelled stays so');
      if (v.status === 'paid') { eq(money, 18000, 'balance of a paid order'); eq(places, 'sold,sold', 'its seats'); eq(v.tickets.length, 2, 'its tickets'); }
      else { eq(money, 20000, `balance of an order that is ${v.status}`); eq(places, v.status === 'held' ? 'held,held' : 'free,free', 'its seats'); }
    }
  }),
  T('together', 'top-ups up to the limit', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const c = await customer(ctx, { money: 60000 }), done = calm(await Promise.all(list(10, () => topUp(ctx, c, 10000))), 'top-ups at the same moment');
      ok(done.length <= 4, `the limit of the balance: ${done.length} top-ups of 10000 on 60000`); eq(await balance(ctx, c), 60000 + 10000 * done.length, 'balance');
    }
  }),
  T('together', 'money in and out', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx), o = await hold(ctx, c, s, ['A1', 'A2', 'A3']);
    let money = 20000;
    // While the order is paid, and then while it is cancelled, the counter adds money. Nothing of it can be lost.
    for (const [what, act, change] of [['pay', pay, -3000], ['cancel', drop, 3000]]) {
      const ins = list(7, () => ({ amount: randomInt(500, 2000), key: randomUUID() }));
      const calls = mix([() => act(ctx, c, o), ...ins.map((t) => () => topUp(ctx, c, t.amount, t.key))]);
      const res = await Promise.all(calls.map((f) => f())); calm(res, `top-ups and ${what} at the same moment`);
      for (const [i, r] of res.entries()) if (!good(r)) works(await calls[i](), [200, 201], 'a refused call, sent again alone');
      money += change + ins.reduce((n, t) => n + t.amount, 0);
      eq(await balance(ctx, c), money, `balance after ${what} and the top-ups`);
    }
  }),
  T('together', 'a performance cancelled while it is being sold', async (ctx) => {
    for (const lag of [0, 3, 8, 16]) {
      const s = await far(ctx), payers = await crowd(ctx, 4), buyers = await crowd(ctx, 4), held = [];
      for (const [i, c] of payers.entries()) held.push(await hold(ctx, c, s, [`A${2 * i + 1}`, `A${2 * i + 2}`]));
      const stop = list(2, () => () => later(lag, () => cancelShow(ctx, s)));
      const sale = [...payers.map((c, i) => () => pay(ctx, c, held[i])), ...buyers.map((c, i) => () => order(ctx, c, s, [`B${2 * i + 1}`, `B${2 * i + 2}`]))];
      const res = await Promise.all(mix([...sale, ...stop]).map((f) => f())); calm(res, 'selling and cancelling at the same moment');
      eq(works(await cancelShow(ctx, s), 200, 'cancel performance')?.status, 'cancelled', 'status');
      const orders = [...held, ...res.filter((r) => r.status === 201).map((r) => r.json)];
      ok((await states(ctx, orders)).every((x) => x === 'cancelled'), 'an order of the cancelled performance is not cancelled');
      for (const money of await balances(ctx, [...payers, ...buyers])) eq(money, 20000, 'balance');
    }
  }),
  T('together', 'a performance cancelled many times, and its orders too', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const s = await far(ctx), people = await crowd(ctx, 5), orders = [];
      for (const [i, c] of people.entries()) orders.push(await buy(ctx, c, s, [`A${2 * i + 1}`, `A${2 * i + 2}`]));
      works(await drop(ctx, people[4], orders[4]), 200, 'cancel'); // this one already has its money back
      calm(await Promise.all(mix([...list(5, () => () => cancelShow(ctx, s)), ...[0, 1, 2].map((i) => () => drop(ctx, people[i], orders[i]))]).map((f) => f())), 'cancelling at the same moment');
      eq(works(await cancelShow(ctx, s), 200, 'cancel performance')?.status, 'cancelled', 'status');
      ok((await states(ctx, orders)).every((x) => x === 'cancelled'), 'an order of the cancelled performance is not cancelled');
      for (const money of await balances(ctx, people)) eq(money, 20000, 'the money comes back once');
    }
  }),
  T('together', 'the same evening for many performances', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const start = await freeEvening(ctx), bodies = list(8, (i) => show(start + (round ? i * 20 * MIN : 0)));
      const won = calm(await Promise.all(bodies.map((b) => create(ctx, b))), 'performances at the same moment');
      ok(won.length <= 1, `performances less than 3 hours apart: ${won.length}`);
      eq((await shows(ctx)).filter((s) => s.status === 'scheduled' && bodies.some((b) => b.title === s.title)).length, won.length, 'performances in the list');
      if (!won.length) works(await create(ctx, bodies[0]), 201, 'a performance after all were refused');
    }
  }),

  // ---- Again
  T('again', 'the same new order, many times at once', async (ctx) => {
    const s = await far(ctx, { rows: rowsOf(6, ['A', 'B', 'C']) });
    for (const row of ['A', 'B', 'C']) {
      const c = await customer(ctx), key = randomUUID(), seats = [`${row}1`, `${row}2`], before = (await taken(ctx, s)).length;
      const done = calm(await Promise.all(list(8, () => order(ctx, c, s, seats, key))), 'the same order at the same moment');
      const o = works(await order(ctx, c, s, seats, key), [200, 201], 'the same order once more');
      for (const x of done) ok(sameId(x.id, o.id), 'every answer is the same order');
      eq((await taken(ctx, s)).length - before, 2, 'seats held'); eq((await seen(ctx, o)).status, 'held', 'status');
      works(await drop(ctx, c, o), 200, 'cancel'); eq(await statusOf(ctx, s, seats), 'free,free', 'the seats after cancelling');
      works(await order(ctx, c, s, seats), 201, 'no other order was left held');
    }
  }),
  T('again', 'the same top-up, many times at once and later', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const c = await customer(ctx, { money: 0 }), key = randomUUID(), big = randomUUID();
      const done = calm(await Promise.all(list(8, () => topUp(ctx, c, 5000, key))), 'the same top-up at the same moment');
      const t = works(await topUp(ctx, c, 5000, key), [200, 201], 'the same top-up once more');
      for (const x of done) ok(sameId(x.id, t.id), 'every answer is the same top-up');
      eq(await balance(ctx, c), 5000, 'balance');
      const first = works(await topUp(ctx, c, 60000, big), 201, 'a large top-up'); works(await topUp(ctx, c, 10000), 201, 'another top-up');
      const late = works(await topUp(ctx, c, 60000, big), [200, 201], 'the large top-up, sent again later');
      ok(sameId(late.id, first.id), 'it is the first one'); eq(await balance(ctx, c), 75000, 'balance');
    }
  }),
  T('again', 'the call of an order that is already paid or cancelled', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx), key = randomUUID(), send = (seats = ['A1', 'A2']) => order(ctx, c, s, seats, key);
    const o = works(await send(), 201, 'order'); works(await pay(ctx, c, o), 200, 'pay');
    ok(sameId(works(await send(), [200, 201], 'the call again, once paid').id, o.id), 'the order already made');
    // The same key with other seats: the first order or a refusal, never a second order.
    const other = await send(['B1', 'B2']); if (good(other)) ok(sameId(other.json.id, o.id), 'the same key does not make a second order'); else refused(other, 'the same key with other seats');
    same(await taken(ctx, s), ['A1', 'A2'], 'seats taken'); eq(await balance(ctx, c), 18000, 'balance');
    works(await drop(ctx, c, o), 200, 'cancel');
    ok(sameId(works(await send(), [200, 201], 'the call again, once cancelled').id, o.id), 'the order already made');
    same(await taken(ctx, s), [], 'seats taken'); eq((await seen(ctx, o)).status, 'cancelled', 'status'); eq(await balance(ctx, c), 20000, 'balance');
  }),
  T('again', 'a late second cancellation', async (ctx) => {
    const s = await far(ctx), [a, b, c] = await crowd(ctx, 3), seats = ['A1', 'A2'];
    const bought = await buy(ctx, a, s, seats); works(await drop(ctx, a, bought), 200, 'cancel');
    const next = await hold(ctx, b, s, seats); // the seats are of somebody else now
    await drop(ctx, a, bought);
    eq(await statusOf(ctx, s, seats), 'held,held', 'seats of the next customer'); refused(await order(ctx, c, s, seats), 'a third customer');
    works(await pay(ctx, b, next), 200, 'the next customer pays'); await drop(ctx, a, bought);
    eq(await statusOf(ctx, s, seats), 'sold,sold', 'seats of the next customer'); refused(await order(ctx, c, s, seats), 'a third customer');
    eq(await balance(ctx, a), 20000, 'balance'); eq((await seen(ctx, next)).status, 'paid', 'the order of the next customer');
  }),

  // ---- What belongs to others
  T('others', 'keys that are not keys', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx), o = await hold(ctx, c, s, ['A1', 'A2']);
    const wrong = [word(), `${ctx.adminKey}x`, `${c.key}x`, ctx.adminKey.slice(0, -1), c.key.slice(0, -1), String(c.id), 'undefined', 'null', "' OR '1'='1"];
    for (const key of wrong) {
      const all = await Promise.all([
        call(ctx, 'GET', `/people/${c.id}`, { key }), call(ctx, 'GET', `/orders/${o.id}`, { key }), call(ctx, 'GET', '/performances', { key }), call(ctx, 'GET', `/performances/${s.id}/seats`, { key }),
        topUpWith(ctx, c, key), call(ctx, 'POST', `/orders/${o.id}/pay`, { key }), call(ctx, 'POST', `/orders/${o.id}/cancel`, { key }), call(ctx, 'POST', `/performances/${s.id}/cancel`, { key }),
      ]);
      for (const r of all) refused(r, 'a call with a wrong key');
    }
    eq((await seen(ctx, o)).status, 'held', 'status of the order'); eq(await balance(ctx, c), 20000, 'balance');
  }),
  T('others', 'an order in the name of another', async (ctx) => {
    const s = await far(ctx), [a, b] = await crowd(ctx, 2);
    const res = await call(ctx, 'POST', '/orders', { key: b.key, headers: { 'Idempotency-Key': randomUUID() }, body: { performance_id: s.id, seats: ['A1', 'A2'], customer_id: a.id, total_minor: 1, status: 'paid' } });
    if (good(res)) {
      const v = await seen(ctx, res.json);
      ok(sameId(v.customer_id, b.id), 'the order is of the one who calls'); eq(v.total_minor, 2000, 'the service sets the price'); eq(v.status, 'held', 'status');
      works(await pay(ctx, b, v), 200, 'pay'); eq(await balance(ctx, b), 18000, 'balance of the one who calls');
    } else refused(res, 'an order in the name of another');
    eq(await balance(ctx, a), 20000, 'balance of the other');
  }),
  T('others', 'only the customer pays and cancels', async (ctx) => {
    const s = await far(ctx), [a, b] = await crowd(ctx, 2), u = await usher(ctx), held = await hold(ctx, a, s, ['A1', 'A2']), paid = await buy(ctx, b, s, ['B1', 'B2']);
    for (const who of [u, { key: ctx.adminKey }]) { refused(await pay(ctx, who, held), 'pay'); refused(await drop(ctx, who, held), 'cancel a held order'); refused(await drop(ctx, who, paid), 'cancel a paid order'); }
    eq((await seen(ctx, held)).status, 'held', 'status'); eq((await seen(ctx, paid)).status, 'paid', 'status');
    eq(await balance(ctx, a), 20000, 'balance'); eq(await balance(ctx, b), 18000, 'balance');
  }),
  T('others', 'orders of another that are already closed', async (ctx) => {
    const s = await far(ctx), [a, b, c] = await crowd(ctx, 3), paid = await buy(ctx, a, s, ['A1', 'A2']), gone = await buy(ctx, b, s, ['B1', 'B2']);
    works(await drop(ctx, b, gone), 200, 'cancel');
    for (const [what, o] of [['a paid order', paid], ['a cancelled order', gone]]) for (const act of [pay, drop]) {
      const r = await act(ctx, c, o); refused(r, what); for (const t of o.tickets) ok(!r.text.includes(t.code), 'the answer has a ticket of another');
    }
    eq((await seen(ctx, paid)).status, 'paid', 'status'); eq(await balance(ctx, a), 18000, 'balance'); eq(await balance(ctx, c), 20000, 'balance');
  }),
  T('others', 'what the public lists show', async (ctx) => {
    const s = await far(ctx), name = `Visitor ${word()}`, a = await customer(ctx, { name }), b = await customer(ctx), u = await usher(ctx), o = await buy(ctx, a, s, ['A1', 'A2']);
    const open = [await call(ctx, 'GET', `/performances/${s.id}/seats`, { key: b.key }), await call(ctx, 'GET', '/performances', { key: b.key })];
    for (const r of open) { works(r, 200, 'a list'); for (const x of [name, ...o.tickets.map((t) => t.code)]) ok(!r.text.includes(x), 'a customer sees the name or a ticket of another'); }
    for (const r of [...open, await call(ctx, 'GET', `/orders/${o.id}`, { key: u.key }), await call(ctx, 'GET', `/people/${a.id}`, { key: a.key })]) ok(!r.text.includes(a.key), 'a key is shown');
  }),
  T('others', 'codes and keys that can be guessed', async (ctx) => {
    const s = await far(ctx), people = await crowd(ctx, 4), codes = [];
    for (const [i, c] of people.entries()) { const o = await buy(ctx, c, s, [`A${2 * i + 1}`, `A${2 * i + 2}`]); for (const t of o.tickets) codes.push([String(t.code), [[o.id, '<order>'], [s.id, '<show>'], [c.id, '<person>'], [t.seat, '<seat>']]]); }
    for (const [what, all] of [['ticket codes', codes], ['keys', people.map((c) => [c.key, [[c.id, '<person>'], [c.name, '<name>']]])]]) {
      eq(new Set(all.map(([v]) => v)).size, all.length, `${what}: all different`);
      // Made only of what everybody knows: with the ids and the seat taken out, all are the same text.
      const bare = all.map(([v, known]) => known.map(([x, tag]) => [String(x), tag]).sort((x, y) => y[0].length - x[0].length).reduce((t, [x, tag]) => t.replaceAll(x, tag), v));
      ok(new Set(bare).size > 1, `${what} can be made from the ids`);
      // Or a counter: the same text around numbers that are close together.
      const parts = all.map(([v]) => /^(\D*)(\d+)(\D*)$/.exec(v));
      if (parts.every((p) => p && p[1] === parts[0][1] && p[3] === parts[0][3])) {
        const numbers = parts.map((p) => BigInt(p[2])).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
        ok(numbers.at(-1) - numbers[0] > 1000n, `${what} go one after the other`);
      }
    }
  }),

  // ---- What comes in
  T('input', 'top-ups that are not money', async (ctx) => {
    const c = await customer(ctx, { money: 5000 }), u = await usher(ctx), send = (who, body) => admin(ctx, 'POST', `/people/${who.id}/top-ups`, body, { 'Idempotency-Key': randomUUID() });
    for (const body of [{}, ...[null, 'lots', '', 1000.5, -5000, 1e30, {}, [1000]].map((v) => ({ amount_minor: v }))]) refused(await send(c, body), `a top-up of ${JSON.stringify(body)}`);
    refused(await send(u, { amount_minor: 1000 }), 'a top-up for an usher');
    eq(await balance(ctx, c), 5000, 'balance'); works(await topUp(ctx, c, 1000), 201, 'a good top-up'); eq(await balance(ctx, c), 6000, 'balance');
  }),
  T('input', 'performances with wrong rows', async (ctx) => {
    const start = await freeEvening(ctx), body = show(start), row = { row: 'A', seats: 10, price_minor: 1000 }, without = (f) => { const { [f]: _, ...rest } = row; return rest; };
    const rows = [undefined, 'A', [null], [without('row')], [without('seats')], [without('price_minor')], [row, { ...row, seats: 5 }], ...[-3, 2.5, 'many'].map((seats) => [{ ...row, seats }]), ...[-1000, 10.5, 'free'].map((price_minor) => [{ ...row, price_minor }])];
    for (const v of rows) refused(await create(ctx, { ...body, rows: v }), `rows ${JSON.stringify(v)}`);
    refused(await create(ctx, { ...body, title: undefined }), 'no title');
    ok(!(await shows(ctx)).some((s) => s.title === body.title), 'nothing was created'); works(await create(ctx, body), 201, 'a good performance');
  }),
  T('input', 'days and months that do not exist', async (ctx) => {
    const y = randomInt(2036, 2090), title = `Show ${word()}`, sale = '2026-01-10T10:00:00Z';
    for (const t of [`${y}-02-30T18:30:00Z`, `${y}-06-31T19:30:00Z`, `${y}-13-10T18:30:00Z`, `${y}-06-10T27:00:00Z`, 'tomorrow', '', null, undefined]) refused(await create(ctx, show(0, { title, starts_at: t, on_sale_at: sale })), `starts_at ${t}`);
    const start = iso(await freeEvening(ctx));
    for (const t of ['2026-02-30T10:00:00Z', 'soon']) refused(await create(ctx, show(0, { title, starts_at: start, on_sale_at: t })), `on_sale_at ${t}`);
    ok(!(await shows(ctx)).some((s) => s.title === title), 'nothing was created');
    for (const m of ['2031-13', '2031-00', 'soon', "2031-05' OR '1'='1"]) refused(await admin(ctx, 'GET', `/reports/sales?month=${encodeURIComponent(m)}`), `the report of ${m}`);
  }),
  T('input', 'orders that make no sense', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx), send = (body) => call(ctx, 'POST', '/orders', { key: c.key, body, headers: { 'Idempotency-Key': randomUUID() } });
    for (const seats of [undefined, null, [], 'A1', {}, ['A1', 'A1'], ['Z1'], ['A0'], ['A99'], ['A1', null], [{}], ["A1' OR '1'='1"]]) refused(await send({ performance_id: s.id, seats }), `seats ${JSON.stringify(seats)}`);
    for (const id of [undefined, null, 'x', -1, 1e30, {}, randomUUID()]) refused(await send({ performance_id: id, seats: ['A1', 'A2'] }), `performance ${JSON.stringify(id)}`);
    same(await taken(ctx, s), [], 'seats taken'); eq((await hold(ctx, c, s, ['A1', 'A2'])).total_minor, 2000, 'a good order');
  }),
  T('input', 'bodies that are not JSON and ids that are not ids', async (ctx) => {
    const s = await far(ctx), c = await customer(ctx), u = await usher(ctx), o = await buy(ctx, c, s, ['A1', 'A2']), mark = () => ({ 'Idempotency-Key': randomUUID() });
    for (const raw of ['{"name": "Ann", "role": "usher"', 'not json', '[]', 'null', '"text"']) {
      const places = [['/people', ctx.adminKey], [`/people/${c.id}/top-ups`, ctx.adminKey], ['/performances', ctx.adminKey], ['/orders', c.key], [`/performances/${s.id}/entries`, u.key]];
      for (const r of await Promise.all(places.map(([path, key]) => call(ctx, 'POST', path, { key, raw, headers: mark() })))) refused(r, `a body like ${raw}`);
    }
    for (const id of ['abc', '-1', '99999999999999999999999', "x' OR '1'='1", '00000000-0000-4000-8000-000000000000'].map(encodeURIComponent)) {
      const all = await Promise.all([
        admin(ctx, 'GET', `/people/${id}`), admin(ctx, 'GET', `/orders/${id}`), admin(ctx, 'GET', `/performances/${id}/seats`), admin(ctx, 'POST', `/performances/${id}/cancel`), admin(ctx, 'POST', `/people/${id}/top-ups`, { amount_minor: 1000 }, mark()),
        pay(ctx, c, { id }), drop(ctx, c, { id }), call(ctx, 'POST', `/performances/${id}/entries`, { key: u.key, body: { code: o.tickets[0].code } }),
      ]);
      for (const r of all) refused(r, `the id ${id}`);
    }
    for (const code of [undefined, null, {}, [], 5, 'x'.repeat(5000), "x' OR '1'='1"]) refused(await call(ctx, 'POST', `/performances/${s.id}/entries`, { key: u.key, body: { code } }), 'a code that is not a code');
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); eq(await balance(ctx, c), 18000, 'balance'); ok((await seen(ctx, o)).tickets.every((t) => t.used === false), 'no ticket is used');
  }),
  T('input', 'texts come back as they went in', async (ctx) => {
    for (const name of [`Seán O'Brien-Núñez ${word()}`, `x'); DROP TABLE people; -- ${word()}`, `"Kiss me" & <Kate> 100% \\ \u{1F3AD} ${word()}`]) {
      const c = await person(ctx, { role: 'customer', friend: false, name }); eq(c.name, name, 'name'); eq(works(await admin(ctx, 'GET', `/people/${c.id}`), 200, 'GET /people/{id}').name, name, 'name, read again');
      const s = await far(ctx, { title: name }); eq(s.title, name, 'title'); eq((await shows(ctx)).find((x) => sameId(x.id, s.id))?.title, name, 'title in the list');
    }
    // A very long text is refused or kept whole.
    for (const long of [`${word()} ${'long name '.repeat(40)}end`, `${word()} ${'x'.repeat(100000)}`]) {
      const p = await admin(ctx, 'POST', '/people', { name: long, role: 'usher' });
      if (good(p)) ok(works(await admin(ctx, 'GET', `/people/${p.json.id}`), 200, 'GET /people/{id}').name === long, 'a long name was cut'); else refused(p, 'a long name');
    }
  }),
  T('input', 'people that cannot be', async (ctx) => {
    for (const body of [{ name: 'Ann' }, { role: 'usher' }, { name: null, role: 'usher' }, { name: {}, role: 'usher' }, { name: 'Ann', role: 'admin' }, { name: 'Ann', role: 'boss' }, { name: 'Ann', role: null }]) refused(await admin(ctx, 'POST', '/people', body), `a person ${JSON.stringify(body)}`);
    // A friend pays less: a text that says no cannot make one. And nobody starts with money.
    for (const more of [{ friend: 'false' }, { friend: false, balance_minor: 50000 }]) {
      const r = await admin(ctx, 'POST', '/people', { name: `Ann ${word()}`, role: 'customer', ...more });
      if (!good(r)) { refused(r, 'a customer with a wrong field'); continue; }
      const p = works(await admin(ctx, 'GET', `/people/${r.json.id}`), 200, 'GET /people/{id}'); eq(p.friend, false, 'friend'); eq(p.balance_minor, 0, 'balance');
    }
  }),
];
const topUpWith = (ctx, who, key) => call(ctx, 'POST', `/people/${who.id}/top-ups`, { key, body: { amount_minor: 1000 }, headers: { 'Idempotency-Key': randomUUID() } });
export const tests = all.map((t, i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, timeoutMs: 180 * SEC, ...t }));
