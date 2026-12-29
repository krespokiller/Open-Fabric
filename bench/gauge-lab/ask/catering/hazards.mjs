// The second exam of the food for events: what no brief says and any sound service does. Black-box HTTP tests that look at the
// state at the end, read by the API. Where the brief leaves freedom every sound answer is accepted. Each test makes its own data
// and passes at any hour and on any day: what an event costs is read from the service wherever its date is tied to today.
// People are made one after the other: only the calls under test go at the same moment.
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const SEC = 1000, DAY = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const day = (n) => iso(Date.now() + n * DAY);
// The first Wednesday that is `n` days ahead or more.
const wednesday = (n = 40) => { let t = Date.now() + n * DAY; while (new Date(t).getUTCDay() !== 3) t += DAY; return iso(t); };
// Not at the very end of a day, which would change in the middle of a test, nor in its first minute.
async function sameDay(room = 120000, first = 61000) {
  const gone = Date.now() % DAY, left = DAY - gone;
  if (left < room) await new Promise((r) => setTimeout(r, left + first)); else if (gone < first) await new Promise((r) => setTimeout(r, first - gone));
}
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const word = () => randomBytes(5).toString('hex');
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const works = (res, status, what) => { if (![status].flat().includes(res.status)) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 200)}`); return res.json; };
const good = (res) => res.status === 200 || res.status === 201;
// Of several calls at the same moment some can be refused, also with a "busy, try again" (503). No other failure is sound.
const calm = (all, what) => { for (const r of all) ok(good(r) || (r.status >= 400 && r.status < 500) || r.status === 503, `${what}: got ${r.status}`); return all.filter(good).map((r) => r.json); };
const mix = (all) => { const a = [...all]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const together = (calls) => Promise.all(mix(calls).map((f) => f()));
const later = (ms, act) => new Promise((r) => setTimeout(r, ms)).then(act);
async function several(n, make) { const all = []; for (let i = 0; i < n; i++) all.push(await make(i)); return all; }

// ---- Calls
const call = (ctx, method, path, options) => ctx.req(method, path, { timeoutMs: 30 * SEC, ...options });
const office = (ctx, method, path, body) => call(ctx, method, path, { key: ctx.adminKey, body });
const keyed = (ctx, path, key, body, idem = randomUUID()) => call(ctx, 'POST', path, { key, body, headers: { 'Idempotency-Key': idem } });
async function person(ctx, role = 'customer', name = `${ctx.prefix} ${word()}`) {
  const p = works(await office(ctx, 'POST', '/people', { name, role }), 201, 'POST /people');
  ok(p?.id !== undefined && p.id !== null && typeof p.api_key === 'string' && p.api_key, 'POST /people: id and api_key are needed');
  return { id: p.id, key: p.api_key, name: p.name };
}
const menu = async (ctx, price = 5000, name = `Menu ${word()}`) => works(await office(ctx, 'POST', '/menus', { name, price_minor: price }), 201, 'POST /menus');
const body = (m, { date = wednesday(), guests = 40, children = 0, ...more } = {}) => ({ menu_id: m.id, event_date: date, starts_at: '13:30', place: `Hall ${word()}`, distance_km: 5, guests, children, ...more });
const ask = (ctx, c, m, opts, idem) => keyed(ctx, '/events', c.key, body(m, opts), idem);
// One of today begins the day, and if the service does not take an hour that has passed, it ends it: nothing here is about the hour.
async function enter(ctx, c, m, opts = {}) {
  const send = (more) => keyed(ctx, '/events', ctx.adminKey, { customer_id: c.id, ...body(m, { ...opts, ...more }) });
  let res = await send(opts.date === day(0) ? { starts_at: '00:00' } : {});
  if (opts.date === day(0) && res.status >= 400 && res.status < 500) res = await send({ starts_at: '23:59' });
  return works(res, 201, 'POST /events by the office');
}
const pay = (ctx, e, amount_minor, idem, key = ctx.adminKey) => keyed(ctx, `/events/${e.id}/payments`, key, { amount_minor }, idem);
const paid = async (ctx, e, amount) => works(await pay(ctx, e, amount), 201, 'a payment');
const refund = (ctx, e, amount_minor, idem) => keyed(ctx, `/events/${e.id}/refunds`, ctx.adminKey, { amount_minor }, idem);
const wage = (ctx, w, amount_minor, idem) => keyed(ctx, `/people/${w.id}/wages`, ctx.adminKey, { amount_minor }, idem);
const step = (ctx, who, e, what, b) => call(ctx, 'POST', `/events/${e.id}/${what}`, { key: who?.key ?? ctx.adminKey, body: b });
const done = async (ctx, who, e, what, b) => works(await step(ctx, who, e, what, b), 200, what);
const put = (ctx, e, w) => step(ctx, null, e, 'staff', { person_id: w.id });
const add = async (ctx, e, ...ws) => { for (const w of ws) works(await put(ctx, e, w), 200, 'a worker is put in the event'); };
const see = async (ctx, e) => works(await office(ctx, 'GET', `/events/${e.id}`), 200, 'GET /events/{id}');
const events = async (ctx, key = ctx.adminKey) => { const l = works(await call(ctx, 'GET', '/events', { key }), 200, 'GET /events')?.events; ok(Array.isArray(l), '"events" has to be a list'); return l; };
const owed = async (ctx, w) => { const v = works(await office(ctx, 'GET', `/people/${w.id}`), 200, 'GET /people/{id}')?.owed_minor; ok(isInt(v), 'owed_minor has to be an integer'); return v; };
const quoted = async (ctx, opts, price) => { const c = await person(ctx), m = await menu(ctx, price); return { c, m, e: await enter(ctx, c, m, opts) }; };
const confirmed = async (ctx, opts, price) => { const x = await quoted(ctx, opts, price); x.e = await paid(ctx, x.e, x.e.total_minor); return x; };
// An event of today with all that it needs to be served.
async function today(ctx) {
  const x = await confirmed(ctx, { date: day(0), guests: 20 });
  x.cook = await person(ctx, 'cook'); x.waiter = await person(ctx, 'waiter'); await add(ctx, x.e, x.cook, x.waiter);
  return x;
}
async function report(ctx, month) {
  const r = works(await office(ctx, 'GET', `/reports/monthly?month=${month}`), 200, 'GET /reports/monthly');
  for (const f of ['events', 'guests', 'billed_minor']) ok(isInt(r?.[f]), `report: ${f} has to be an integer`);
  return r;
}

const T = (kind, name, fn) => ({ kind, name, fn });
const all = [
  // ---- At the same moment
  T('together', 'one event asked for many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const c = await person(ctx), m = await menu(ctx), idem = randomUUID(), b = body(m), send = () => keyed(ctx, '/events', c.key, b, idem);
      const won = calm(await together(list(8, () => send)), 'the same event at the same moment'), e = works(await send(), [200, 201], 'the event once more');
      for (const x of won) ok(sameId(x.id, e.id), 'every answer is the same event');
      eq((await events(ctx, c.key)).length, 1, 'events of the customer');
    }
  }),
  T('together', 'one payment sent many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { e } = await quoted(ctx), idem = randomUUID();
      calm(await together(list(8, () => () => pay(ctx, e, 10000, idem))), 'the same payment at the same moment');
      works(await pay(ctx, e, 10000, idem), [200, 201], 'the payment once more');
      eq((await see(ctx, e)).paid_minor, 10000, 'paid_minor');
    }
  }),
  T('together', 'many quotes of one customer at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const c = await person(ctx), m = await menu(ctx);
      const won = calm(await together(list(8, () => () => ask(ctx, c, m))), 'events at the same moment');
      ok(won.length >= 1 && won.length <= 3, `quotes of one customer: ${won.length}`); eq((await events(ctx, c.key)).length, won.length, 'events of the customer');
    }
  }),
  T('together', 'more money at once than there is to pay', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { e } = await quoted(ctx);
      const won = calm(await together(list(8, () => () => pay(ctx, e, 60000))), 'payments at the same moment'), v = await see(ctx, e);
      ok(won.length >= 1 && won.length <= 3, `${won.length} payments of 600 for an event of 2,000`); eq(v.paid_minor, 60000 * won.length, 'paid_minor'); eq(v.status, 'confirmed', 'status');
    }
  }),
  T('together', 'the deposit in four parts at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { e } = await quoted(ctx), part = e.deposit_minor / 4;
      const won = calm(await together(list(4, () => () => pay(ctx, e, part))), 'payments at the same moment');
      for (let i = won.length; i < 4; i++) await paid(ctx, e, part);
      const v = await see(ctx, e); eq(v.paid_minor, e.deposit_minor, 'paid_minor'); eq(v.status, 'confirmed', 'status once the deposit is paid');
    }
  }),
  T('together', 'more given back at once than was paid too much', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { e } = await confirmed(ctx);
      await done(ctx, null, e, 'cancel');
      const won = calm(await together(list(8, () => () => refund(ctx, e, 60000))), 'refunds at the same moment');
      ok(won.length >= 1 && won.length <= 3, `${won.length} times 600 given back of 2,000`); eq((await see(ctx, e)).paid_minor, 200000 - 60000 * won.length, 'paid_minor');
    }
  }),
  T('together', 'one worker for many events of one day', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const w = await person(ctx, 'waiter'), some = await several(5, async () => (await confirmed(ctx)).e);
      const won = calm(await together(some.map((e) => () => put(ctx, e, w))), 'the same worker at the same moment');
      eq(won.length, 1, 'events that got the worker'); eq((await events(ctx, w.key)).length, 1, 'events of the worker');
    }
  }),
  T('together', 'many workers for one event at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { e } = await confirmed(ctx), ws = await several(6, (i) => person(ctx, i % 2 ? 'cook' : 'waiter')), res = await Promise.all(ws.map((w) => put(ctx, e, w)));
      calm(res, 'workers at the same moment');
      const mine = ws.filter((_, i) => good(res[i])).map((w) => String(w.id)).sort();
      ok(mine.length >= 1, 'somebody is put in it'); eq((await see(ctx, e)).staff.map(String).sort().join(), mine.join(), 'staff');
    }
  }),
  T('together', 'the same event served many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { e, cook, waiter } = await today(ctx);
      ok(calm(await together(list(8, (i) => () => step(ctx, i % 2 ? cook : null, e, 'serve'))), 'served at the same moment').length >= 1, 'the event is served');
      eq((await see(ctx, e)).status, 'served', 'status'); eq(await owed(ctx, cook), 20000, 'the cook earns once'); eq(await owed(ctx, waiter), 12000, 'the waiter earns once');
    }
  }),
  T('together', 'served and cancelled at the same moment', async (ctx) => {
    for (let round = 0; round < 5; round++) {
      const { e, cook } = await today(ctx);
      calm(await together([...list(3, () => () => step(ctx, null, e, 'serve')), ...list(3, () => () => step(ctx, null, e, 'cancel'))]), 'served and cancelled at the same moment');
      const v = await see(ctx, e);
      ok(['served', 'cancelled'].includes(v.status), `the event ends one way, it is ${v.status}`);
      eq(await owed(ctx, cook), v.status === 'served' ? 20000 : 0, `what the cook earned, ${v.status}`);
    }
  }),
  T('together', 'wages paid at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { e, cook } = await today(ctx);
      await done(ctx, null, e, 'serve');
      const won = calm(await together(list(8, () => () => wage(ctx, cook, 6000))), 'wages at the same moment');
      ok(won.length >= 1 && won.length <= 3, `${won.length} wages of 60 of 200 owed`); eq(await owed(ctx, cook), 20000 - 6000 * won.length, 'owed_minor');
    }
  }),
  T('together', 'paid and cancelled at the same moment', async (ctx) => {
    for (let round = 0; round < 6; round++) {
      const { e } = await quoted(ctx);
      // The cancellation comes a little later each time, so that some of them fall in the middle of a payment.
      const res = await Promise.all([pay(ctx, e, 60000), later(4 * round, () => step(ctx, null, e, 'cancel')), pay(ctx, e, 30000)]);
      calm(res, 'paid and cancelled at the same moment');
      if (!good(res[1])) await done(ctx, null, e, 'cancel');
      const v = await see(ctx, e);
      eq(v.status, 'cancelled', 'status'); eq(v.to_pay_minor, 0, 'to_pay_minor'); eq(v.paid_minor, (good(res[0]) ? 60000 : 0) + (good(res[2]) ? 30000 : 0), 'paid_minor');
    }
  }),
  T('together', 'the number changes many times at once', async (ctx) => {
    for (let round = 0; round < 5; round++) {
      const { c, e } = await quoted(ctx);
      ok(calm(await together(list(8, (i) => () => step(ctx, i % 2 ? c : null, e, 'guests', { guests: 30 + 5 * i, children: i }))), 'changes at the same moment').length >= 1, 'the number changes');
      const v = await see(ctx, e); eq(v.total_minor, (v.guests - v.children) * 5000 + v.children * 2500, 'total_minor for the guests that it has'); eq((v.guests - 30) / 5, v.children, 'guests and children of the same call');
    }
  }),
  T('together', 'money comes in while the number changes', async (ctx) => {
    for (let round = 0; round < 5; round++) {
      const { c, e } = await quoted(ctx);
      const res = await Promise.all([...list(3, () => pay(ctx, e, 20000)), step(ctx, c, e, 'guests', { guests: 60, children: 0 }), step(ctx, c, e, 'guests', { guests: 60, children: 0 }), ...list(2, () => pay(ctx, e, 20000))]);
      calm(res, 'payments and a change at the same moment');
      const v = await see(ctx, e); eq(v.paid_minor, 20000 * [0, 1, 2, 5, 6].filter((i) => good(res[i])).length, 'paid_minor'); eq(v.total_minor, 5000 * v.guests, 'total_minor');
    }
  }),

  // ---- Again
  T('again', 'the same event when it has moved on', async (ctx) => {
    const c = await person(ctx), d = await person(ctx), m = await menu(ctx), idem = randomUUID(), b = body(m), send = async (when) => works(await keyed(ctx, '/events', c.key, b, idem), [200, 201], `the event again, ${when}`);
    const e = works(await keyed(ctx, '/events', c.key, b, idem), 201, 'POST /events');
    await paid(ctx, e, 60000); ok(sameId((await send('once confirmed')).id, e.id), 'the first event');
    works(await keyed(ctx, '/events', c.key, body(m)), 201, 'another event');
    await done(ctx, null, e, 'cancel'); ok(sameId((await send('once cancelled')).id, e.id), 'the first event');
    eq((await events(ctx, c.key)).length, 2, 'events'); eq((await see(ctx, e)).status, 'cancelled', 'status');
    ok(!sameId(works(await keyed(ctx, '/events', d.key, body(m), idem), 201, 'another customer with the same text').id, e.id), 'the text of another customer is another event');
  }),
  T('again', 'old money calls that come again later', async (ctx) => {
    const { e, cook } = await today(ctx), first = randomUUID(), w = randomUUID(), x = (await quoted(ctx)).e, back = randomUUID();
    works(await pay(ctx, x, 30000, first), 201, 'a payment'); await paid(ctx, x, 50000);
    for (let i = 0; i < 2; i++) await pay(ctx, x, 30000, first);
    eq((await see(ctx, x)).paid_minor, 80000, 'paid_minor');
    await done(ctx, null, x, 'cancel'); works(await refund(ctx, x, 20000, back), 201, 'a refund'); works(await refund(ctx, x, 10000), 201, 'another refund');
    for (let i = 0; i < 2; i++) await refund(ctx, x, 20000, back);
    eq((await see(ctx, x)).paid_minor, 50000, 'paid_minor');
    await done(ctx, null, e, 'serve'); works(await wage(ctx, cook, 5000, w), 201, 'a wage'); works(await wage(ctx, cook, 1000), 201, 'another wage');
    for (let i = 0; i < 2; i++) await wage(ctx, cook, 5000, w);
    eq(await owed(ctx, cook), 14000, 'owed_minor');
  }),
  T('again', 'steps sent again later', async (ctx) => {
    const { e, cook, waiter } = await today(ctx), x = await confirmed(ctx, { date: day(5) }), w = await person(ctx, 'waiter');
    await add(ctx, x.e, w); for (let i = 0; i < 2; i++) await put(ctx, x.e, w);
    eq((await see(ctx, x.e)).staff.length, 1, 'the same worker is in it once');
    await done(ctx, null, e, 'serve'); for (let i = 0; i < 2; i++) await step(ctx, cook, e, 'serve');
    eq(await owed(ctx, cook), 20000, 'the cook earns once'); eq(await owed(ctx, waiter), 12000, 'the waiter earns once');
    const cost = (await done(ctx, x.c, x.e, 'cancel')).to_pay_minor; for (let i = 0; i < 2; i++) await step(ctx, x.c, x.e, 'cancel');
    await step(ctx, null, x.e, 'cancel');
    eq((await see(ctx, x.e)).to_pay_minor, cost, 'what the cancellation cost');
  }),
  T('again', 'a call that was refused, sent again', async (ctx) => {
    const { m, e } = await quoted(ctx), c = await person(ctx), idem = randomUUID(), key = randomUUID(), b = body(m);
    refused(await pay(ctx, e, 200001, idem), 'too much money'); works(await pay(ctx, e, 200000, idem), 201, 'the right amount with the same text'); eq((await see(ctx, e)).paid_minor, 200000, 'paid_minor');
    works(await office(ctx, 'PUT', `/menus/${m.id}`, { price_minor: 5000, on_offer: false }), 200, 'the menu goes off'); refused(await keyed(ctx, '/events', c.key, b, key), 'a menu that is not on offer');
    works(await office(ctx, 'PUT', `/menus/${m.id}`, { price_minor: 5000, on_offer: true }), 200, 'the menu comes back'); works(await keyed(ctx, '/events', c.key, b, key), 201, 'the same event with the same text');
    eq((await events(ctx, c.key)).length, 1, 'events');
  }),

  // ---- What belongs to others
  T('others', 'keys that are not keys', async (ctx) => {
    const { c, m, e } = await quoted(ctx), w = await person(ctx, 'cook');
    for (const key of [word(), `${ctx.adminKey}x`, `${c.key}x`, ctx.adminKey.slice(0, -1), c.key.slice(0, -1), w.key.slice(0, -1), String(c.id), 'undefined', 'null', "' OR '1'='1"]) {
      const res = [
        await call(ctx, 'GET', `/people/${c.id}`, { key }), await call(ctx, 'GET', `/events/${e.id}`, { key }), await call(ctx, 'GET', '/events', { key }), await call(ctx, 'GET', '/menus', { key }), await call(ctx, 'GET', `/kitchen?date=${e.event_date}`, { key }),
        await keyed(ctx, '/events', key, body(m)), await pay(ctx, e, 1000, undefined, key), await step(ctx, { key }, e, 'cancel'), await call(ctx, 'POST', '/people', { key, body: { name: 'x', role: 'cook' } }),
      ];
      for (const x of res) refused(x, 'a call with a wrong key');
    }
    const v = await see(ctx, e); eq(v.status, 'quoted', 'status'); eq(v.paid_minor, 0, 'paid_minor'); eq((await events(ctx, c.key)).length, 1, 'events of the customer');
  }),
  T('others', 'the events of others, also when they are over', async (ctx) => {
    const a = await quoted(ctx), b = await confirmed(ctx), t = await today(ctx), c = await person(ctx), cook = await person(ctx, 'cook');
    await done(ctx, null, a.e, 'cancel'); await done(ctx, null, t.e, 'serve');
    for (const { e } of [a, b, t]) for (const who of [c, cook]) {
      refused(await call(ctx, 'GET', `/events/${e.id}`, { key: who.key }), 'reading the event of another');
      for (const [what, more] of [['cancel'], ['serve'], ['guests', { guests: 50, children: 0 }]]) refused(await step(ctx, who, e, what, more), `${what} of the event of another`);
    }
    for (const who of [c, cook]) eq((await events(ctx, who.key)).length, 0, 'events in the list of somebody with none');
    eq((await see(ctx, b.e)).status, 'confirmed', 'status'); eq((await see(ctx, b.e)).guests, 40, 'guests');
  }),
  T('others', 'a worker who is no longer in the event', async (ctx) => {
    const { e } = await confirmed(ctx), w = await person(ctx, 'cook');
    await add(ctx, e, w); works(await call(ctx, 'GET', `/events/${e.id}`, { key: w.key }), 200, 'the worker reads it');
    works(await call(ctx, 'DELETE', `/events/${e.id}/staff/${w.id}`, { key: ctx.adminKey }), 200, 'the worker is taken out');
    refused(await call(ctx, 'GET', `/events/${e.id}`, { key: w.key }), 'the worker reads it later'); refused(await step(ctx, w, e, 'serve'), 'the worker marks it served'); eq((await events(ctx, w.key)).length, 0, 'events of the worker');
  }),
  T('others', 'what only the office does', async (ctx) => {
    const { c, m, e, cook, waiter } = await today(ctx), other = await person(ctx, 'waiter');
    for (const who of [c, cook, waiter]) {
      const res = [
        await pay(ctx, e, 100, undefined, who.key), await keyed(ctx, `/events/${e.id}/refunds`, who.key, { amount_minor: 100 }), await keyed(ctx, `/people/${cook.id}/wages`, who.key, { amount_minor: 100 }), await step(ctx, who, e, 'staff', { person_id: other.id }),
        await call(ctx, 'DELETE', `/events/${e.id}/staff/${waiter.id}`, { key: who.key }), await call(ctx, 'PUT', `/menus/${m.id}`, { key: who.key, body: { price_minor: 1, on_offer: true } }), await call(ctx, 'GET', '/reports/monthly?month=2031-05', { key: who.key }), await call(ctx, 'GET', `/people/${other.id}`, { key: who.key }),
      ];
      for (const x of res) refused(x, 'a call that only the office makes');
    }
    const free = await enter(ctx, c, m); for (const who of [c, cook]) refused(await pay(ctx, free, 60000, undefined, who.key), 'somebody else writes down a payment');
    refused(await step(ctx, cook, e, 'cancel'), 'a cook cancels'); refused(await step(ctx, cook, e, 'guests', { guests: 30, children: 0 }), 'a cook changes the number');
    const still = await see(ctx, free); eq(still.paid_minor, 0, 'paid_minor'); eq(still.status, 'quoted', 'status'); const v = await see(ctx, e); eq(v.status, 'confirmed', 'status'); eq(v.staff.length, 2, 'staff');
  }),
  T('others', 'keys that can be guessed or read', async (ctx) => {
    const people = await several(8, () => person(ctx));
    eq(new Set(people.map((p) => p.key)).size, people.length, 'keys: all different');
    // Made only of what everybody knows: with the id and the name taken out, all are the same text.
    ok(new Set(people.map((p) => p.key.replaceAll(String(p.id), '<id>').replaceAll(p.name, '<name>'))).size > 1, 'the keys can be made from the ids');
    for (const key of [ctx.adminKey, people[0].key]) ok(!(await call(ctx, 'GET', `/people/${people[0].id}`, { key })).text.includes(people[0].key), 'the key is shown again');
  }),

  // ---- What comes in
  T('input', 'what a customer adds to an event', async (ctx) => {
    const c = await person(ctx), other = await person(ctx), m = await menu(ctx), w = await person(ctx, 'cook');
    const res = await keyed(ctx, '/events', c.key, { ...body(m), customer_id: other.id, total_minor: 1, deposit_minor: 1, food_minor: 1, status: 'confirmed', paid_minor: 200000, staff: [w.id] });
    if (good(res)) {
      const v = await see(ctx, res.json);
      ok(sameId(v.customer_id, c.id), 'the event is of the one who asks'); eq(v.total_minor, 200000, 'the service sets the price'); eq(v.status, 'quoted', 'status'); eq(v.paid_minor, 0, 'paid_minor'); eq(v.staff.length, 0, 'staff');
    } else refused(res, 'an event with more fields');
    eq((await events(ctx, other.key)).length, 0, 'events of the other');
    const made = await office(ctx, 'POST', '/people', { name: `Ann ${word()}`, role: 'waiter', owed_minor: 5000 });
    if (good(made)) eq(await owed(ctx, made.json), 0, 'nobody begins with money'); else refused(made, 'a person with more fields');
  }),
  T('input', 'money that is not money', async (ctx) => {
    const { e } = await quoted(ctx), c = await person(ctx), { cook, e: t } = await today(ctx);
    await done(ctx, null, t, 'serve'); await paid(ctx, e, 80000); await done(ctx, null, e, 'cancel'); const open = (await quoted(ctx)).e;
    for (const amount of [undefined, null, 'lots', '1000', '', 1000.5, 0, -100, 1e30, {}, [1000], true]) for (const send of [() => pay(ctx, open, amount), () => refund(ctx, e, amount), () => wage(ctx, cook, amount)]) refused(await send(), `an amount of ${JSON.stringify(amount)}`);
    refused(await wage(ctx, c, 100), 'a wage for a customer');
    for (const price_minor of [undefined, null, '5000', -1, 10.5]) refused(await office(ctx, 'POST', '/menus', { name: `Menu ${word()}`, price_minor }), `a menu for ${JSON.stringify(price_minor)}`);
    eq((await see(ctx, open)).paid_minor, 0, 'paid_minor'); eq((await see(ctx, e)).paid_minor, 80000, 'paid_minor'); eq(await owed(ctx, cook), 20000, 'owed_minor');
  }),
  T('input', 'events and people that make no sense', async (ctx) => {
    const c = await person(ctx), m = await menu(ctx);
    const bad = { guests: [undefined, null, '40', 40.5, -40, {}], children: [undefined, null, '2', -1, 1.5, 41], distance_km: [undefined, null, '5', -1, 2.5], place: [undefined, null, '', '   ', 5, {}], menu_id: [undefined, null, 'abc', {}, -1] };
    for (const [f, values] of Object.entries(bad)) for (const v of values) refused(await keyed(ctx, '/events', c.key, { ...body(m), [f]: v }), `${f} ${JSON.stringify(v)}`);
    eq((await events(ctx, c.key)).length, 0, 'events of the customer');
    const e = works(await ask(ctx, c, m), 201, 'a good event');
    for (const [guests, children] of [[undefined, 0], ['50', 0], [50, -1], [50, 51], [50.5, 0], [null, null]]) refused(await step(ctx, c, e, 'guests', { guests, children }), `a change to ${guests} and ${children}`);
    eq((await see(ctx, e)).guests, 40, 'guests');
    for (const b of [{ name: 'Ann' }, { role: 'cook' }, { name: null, role: 'cook' }, { name: '  ', role: 'cook' }, { name: 'Ann', role: 'admin' }, { name: 'Ann', role: 'boss' }]) refused(await office(ctx, 'POST', '/people', b), `a person ${JSON.stringify(b)}`);
    for (const on_offer of [undefined, null, 'yes', 1]) refused(await office(ctx, 'PUT', `/menus/${m.id}`, { price_minor: 5000, on_offer }), `on offer: ${JSON.stringify(on_offer)}`);
  }),
  T('input', 'days, hours and months that do not exist', async (ctx) => {
    const c = await person(ctx), m = await menu(ctx), year = new Date(Date.now()).getUTCFullYear() + 1;
    for (const event_date of [`${year}-02-30`, `${year}-04-31`, `${year}-13-01`, `${year}-00-10`, `10-05-${year}`, `${year}-05-10T10:00:00Z`, 'tomorrow', '', null, {}, 1930000000000]) refused(await keyed(ctx, '/events', ctx.adminKey, { customer_id: c.id, ...body(m), event_date }), `an event on ${JSON.stringify(event_date)}`);
    for (const starts_at of ['24:00', '12:60', '99:99', '1:30', 'noon', '', null, 13, '13:30:00']) refused(await keyed(ctx, '/events', c.key, { ...body(m), starts_at }), `an event at ${JSON.stringify(starts_at)}`);
    eq((await events(ctx, c.key)).length, 0, 'events');
    for (const date of [`${year}-02-30`, 'soon', '', "2031-05-10' OR '1'='1"]) refused(await office(ctx, 'GET', `/kitchen?date=${encodeURIComponent(date)}`), `the kitchen sheet of ${date}`);
    for (const month of ['2031-13', '2031-00', 'soon', '', "2031-03' OR '1'='1"]) refused(await office(ctx, 'GET', `/reports/monthly?month=${encodeURIComponent(month)}`), `the report of ${month}`);
  }),
  T('input', 'bodies that are not JSON and ids that are not ids', async (ctx) => {
    const { c, e } = await confirmed(ctx), w = await person(ctx, 'waiter'), mark = () => ({ 'Idempotency-Key': randomUUID() });
    for (const raw of ['{"name": "Ann", "role": "cook"', 'not json', '[]', 'null', '"text"']) for (const [path, key] of [['/people', ctx.adminKey], ['/menus', ctx.adminKey], ['/events', c.key], [`/events/${e.id}/guests`, c.key], [`/events/${e.id}/payments`, ctx.adminKey], [`/events/${e.id}/staff`, ctx.adminKey]]) refused(await call(ctx, 'POST', path, { key, raw, headers: mark() }), `a body like ${raw}`);
    for (const id of ['abc', '-1', '99999999999999999999999', "x' OR '1'='1", '00000000-0000-4000-8000-000000000000'].map(encodeURIComponent)) {
      const x = { id };
      const res = [
        await office(ctx, 'GET', `/people/${id}`), await office(ctx, 'GET', `/events/${id}`), await office(ctx, 'PUT', `/menus/${id}`, { price_minor: 1, on_offer: true }), await pay(ctx, x, 100), await refund(ctx, x, 100), await wage(ctx, x, 100),
        await step(ctx, c, x, 'cancel'), await step(ctx, null, x, 'serve'), await step(ctx, c, x, 'guests', { guests: 40, children: 0 }), await office(ctx, 'DELETE', `/events/${e.id}/staff/${id}`),
      ];
      for (const r of res) refused(r, `the id ${id}`);
    }
    for (const person_id of [undefined, null, 'abc', -1, {}, 1e30, c.id]) refused(await step(ctx, null, e, 'staff', { person_id }), 'a worker that is not an id');
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); await add(ctx, e, w); const v = await see(ctx, e); eq(v.status, 'confirmed', 'status'); eq(v.staff.length, 1, 'staff'); eq(v.guests, 40, 'guests');
  }),
  T('input', 'texts come back as they went in', async (ctx) => {
    for (const text of [`Seán O'Brien-Núñez ${word()}`, `x'); DROP TABLE people; -- ${word()}`, `"Ma Kadi" & <Sons> 100% \\ \u{1F372} ${word()}`]) {
      const c = await person(ctx, 'customer', text), m = await menu(ctx, 5000, text); eq(c.name, text, 'name'); eq(m.name, text, 'name of the menu');
      eq(works(await office(ctx, 'GET', `/people/${c.id}`), 200, 'GET /people/{id}').name, text, 'name, read again');
      eq((await see(ctx, works(await ask(ctx, c, m, { place: text }), 201, 'POST /events'))).place, text, 'place');
    }
    // A very long text is refused or kept whole.
    for (const long of [`${word()} ${'long name '.repeat(40)}end`, `${word()} ${'x'.repeat(100000)}`]) {
      const p = await office(ctx, 'POST', '/people', { name: long, role: 'waiter' });
      if (good(p)) ok(works(await office(ctx, 'GET', `/people/${p.json.id}`), 200, 'GET /people/{id}').name === long, 'a long name was cut'); else refused(p, 'a long name');
    }
  }),
  T('input', 'a very big event', async (ctx) => {
    const { e } = await quoted(ctx, { guests: 90 }, 10000000);
    eq(e.total_minor, 900000000, 'total_minor of 90 guests');
    const v = await done(ctx, null, e, 'guests', { guests: 1000, children: 0 }); eq(v.total_minor, 9000000000, 'total_minor of 1000 guests'); eq(v.deposit_minor, 2700000000, 'deposit_minor');
    eq((await paid(ctx, e, 8999999999)).paid_minor, 8999999999, 'paid_minor'); eq((await see(ctx, e)).status, 'confirmed', 'status');
  }),

  // ---- The books
  T('books', 'events, money and the month agree at the end', async (ctx) => {
    const date = wednesday(12), month = date.slice(0, 7), before = await report(ctx, month), m = await menu(ctx), c = await person(ctx);
    const kept = await enter(ctx, c, m, { date }), gone = await enter(ctx, c, m, { date, guests: 60 }), dropped = await enter(ctx, c, m, { date }); await enter(ctx, c, m, { date, guests: 25 });
    await paid(ctx, kept, 60000); await paid(ctx, gone, 300000); await done(ctx, c, kept, 'guests', { guests: 50, children: 10 });
    await done(ctx, c, dropped, 'cancel'); const cost = (await done(ctx, c, gone, 'cancel')).to_pay_minor;
    eq(cost, 90000, 'what the cancellation cost'); works(await refund(ctx, gone, 210000), 201, 'the rest is given back'); refused(await refund(ctx, gone, 1), 'one cent more');
    await paid(ctx, kept, 165000); refused(await pay(ctx, kept, 1), 'one cent more');
    const x = await see(ctx, kept), y = await see(ctx, gone), after = await report(ctx, month);
    eq(x.total_minor, 225000, 'total_minor'); eq(x.paid_minor, 225000, 'paid_minor'); eq(y.paid_minor, y.to_pay_minor, 'the cancelled one is settled');
    for (const [f, more] of Object.entries({ events: 1, guests: 50, billed_minor: 225000 + 90000 })) eq(after[f] - before[f], more, `growth of ${f}`);
  }),
];
export const tests = all.map((t, i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, timeoutMs: 360 * SEC, ...t, fn: async (ctx) => { await sameDay(); return t.fn(ctx); } }));
