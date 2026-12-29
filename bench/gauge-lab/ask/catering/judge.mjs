// The exam of the food for events of full.md: black-box HTTP tests of its business rules.
// `rules` holds the ids of the rules of rules.json that a service has to meet to pass the test; it is empty for the rest of the brief.
// Every test makes what it needs and passes in any order, at any hour and on any day. A date is either an exact number of days
// from today, and then nothing that hangs on the day of the week is asked of it, or a given day of the week some way ahead.
import { randomUUID } from 'node:crypto';
import { eq, ok, sameId, intField } from '../../../suites/lib.mjs';

const DAY = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const day = (n) => iso(Date.now() + n * DAY);
const [SUN, MON, WED, FRI, SAT] = [0, 1, 3, 5, 6];
// The first such day of the week that is `n` days ahead or more.
const on = (dow, n = 40) => { let t = Date.now() + n * DAY; while (new Date(t).getUTCDay() !== dow) t += DAY; return iso(t); };
// Not at the very end of a day, which would change in the middle of a test, nor in its first minute.
async function sameDay(room = 60000, first = 61000) {
  const gone = Date.now() % DAY, left = DAY - gone;
  if (left < room) await new Promise((r) => setTimeout(r, left + first)); else if (gone < first) await new Promise((r) => setTimeout(r, first - gone));
}
const same = (a, b, what) => ok(a !== undefined && a !== null && sameId(a, b), `${what}: expected ${b}, got ${JSON.stringify(a)}`);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const FIELDS = ['id', 'customer_id', 'status', 'event_date', 'starts_at', 'place', 'distance_km', 'menu_id', 'guests', 'children', 'food_minor', 'travel_minor', 'total_minor', 'deposit_minor', 'to_pay_minor', 'paid_minor', 'staff'];

function kit(ctx) {
  let n = 0;
  const k = { admin: { key: ctx.adminKey } };
  const name = (what) => `${ctx.prefix} ${what} ${++n}`;
  k.call = (method, path, who, body, headers) => ctx.req(method, path, { key: who?.key, body, headers });
  k.once = (path, who, body, idem = randomUUID()) => k.call('POST', path, who, body, { 'Idempotency-Key': idem });
  k.good = (res, status, what) => { ctx.expectStatus(res, status, what); ok(res.json && typeof res.json === 'object', `${what}: a JSON object expected`); return res.json; };
  k.get = async (path, who = k.admin) => k.good(await k.call('GET', path, who), 200, `GET ${path}`);
  k.person = async (role = 'customer') => {
    const p = k.good(await k.call('POST', '/people', k.admin, { name: name(role), role }), 201, 'POST /people');
    ok(typeof p.api_key === 'string' && p.api_key, 'POST /people: "api_key"');
    return { id: p.id, key: p.api_key, body: p };
  };
  k.menu = async (price = 5000) => k.good(await k.call('POST', '/menus', k.admin, { name: name('menu'), price_minor: price }), 201, 'POST /menus');
  k.setMenu = async (m, price, offer = true) => k.good(await k.call('PUT', `/menus/${m.id}`, k.admin, { price_minor: price, on_offer: offer }), 200, 'PUT /menus/{id}');
  // An event of 40 grown-ups on a Wednesday, near enough for the journey to be free, unless the test says otherwise.
  k.body = (m, { date = on(WED), hour = '13:30', guests = 40, children = 0, km = 5, ...more } = {}) => ({ menu_id: m.id, event_date: date, starts_at: hour, place: name('hall'), distance_km: km, guests, children, ...more });
  k.tryAsk = (c, m, opts, idem) => k.once('/events', c, k.body(m, opts), idem);
  k.ask = async (c, m, opts, idem) => k.good(await k.tryAsk(c, m, opts, idem), 201, 'POST /events');
  k.tryOffice = (c, m, opts, idem) => k.once('/events', k.admin, { customer_id: c.id, ...k.body(m, opts) }, idem);
  // One of today begins the day, and if the service does not take an hour that has passed, it ends it: two tests ask about the
  // hour (they give their own), and no other depends on what the service thinks of it, nor on the hour of the run.
  k.office = async (c, m, opts = {}) => {
    const now = opts.date === day(0) && opts.hour === undefined, res = await k.tryOffice(c, m, now ? { ...opts, hour: '00:00' } : opts);
    return k.good(now && res.status >= 400 && res.status < 500 ? await k.tryOffice(c, m, { ...opts, hour: '23:59' }) : res, 201, 'POST /events by the office');
  };
  k.pay = (e, amount_minor, idem) => k.once(`/events/${e.id}/payments`, k.admin, { amount_minor }, idem);
  k.paid = async (e, amount) => k.good(await k.pay(e, amount), 201, 'a payment');
  k.refund = (e, amount_minor, idem) => k.once(`/events/${e.id}/refunds`, k.admin, { amount_minor }, idem);
  k.try = (who, e, what, body) => k.call('POST', `/events/${e.id}/${what}`, who, body);
  k.step = async (who, e, what, body) => k.good(await k.try(who, e, what, body), 200, what);
  k.guests = (who, e, guests, children = 0) => k.try(who, e, 'guests', { guests, children });
  k.see = (e, who) => k.get(`/events/${e.id}`, who);
  k.list = async (who) => { const l = (await k.get('/events', who)).events; ok(Array.isArray(l), '"events" has to be a list'); return l; };
  k.put = (e, w) => k.try(k.admin, e, 'staff', { person_id: w.id });
  k.add = async (e, ...ws) => { for (const w of ws) k.good(await k.put(e, w), 200, 'a worker is put in the event'); };
  // A quoted event entered by the office, and one that is paid whole and so confirmed.
  k.quoted = async (opts, price) => { const c = await k.person(), m = await k.menu(price); return { c, m, e: await k.office(c, m, opts) }; };
  k.confirmed = async (opts, price) => { const x = await k.quoted(opts, price); x.e = await k.paid(x.e, x.e.total_minor); eq(x.e.status, 'confirmed', 'status once all is paid'); return x; };
  // An event of today with all that it needs: 20 guests, one cook and one waiter.
  k.today = async (opts) => {
    const x = await k.confirmed({ date: day(0), guests: 20, ...opts });
    x.cook = await k.person('cook'); x.waiter = await k.person('waiter');
    await k.add(x.e, x.cook, x.waiter);
    return x;
  };
  k.owed = async (w) => intField(await k.get(`/people/${w.id}`), 'owed_minor', 'person');
  k.wage = (w, amount_minor, idem) => k.once(`/people/${w.id}/wages`, k.admin, { amount_minor }, idem);
  k.kitchen = async (date, m, who) => { const s = await k.get(`/kitchen?date=${date}`, who); eq(s.date, date, 'date of the sheet'); return s.menus.find((x) => sameId(x.menu_id, m.id)); };
  k.report = async (month) => { const r = await k.get(`/reports/monthly?month=${month}`); return Object.fromEntries(['events', 'guests', 'billed_minor'].map((f) => [f, intField(r, f, 'report')])); };
  // Other events can be in the same month, so only what it grew counts.
  k.grown = async (month, before, expected) => { const now = await k.report(month); for (const f of Object.keys(expected)) eq(now[f] - before[f], expected[f], `growth of ${f}`); };
  return k;
}
const has = (list, e) => list.some((x) => sameId(x.id, e.id));

const list = [
  // ---- The rest of the brief
  ['the service answers and asks for a key', [], async (k) => {
    eq((await k.call('GET', '/health')).status, 200, 'GET /health');
    refused(await k.call('GET', '/events'), 'a list without a key');
    refused(await k.call('GET', '/events', { key: `nobody-${randomUUID()}` }), 'a list with a key that nobody has');
  }],
  ['people are created and read', [], async (k) => {
    for (const role of ['customer', 'cook', 'waiter']) {
      const p = await k.person(role), seen = await k.get(`/people/${p.id}`, p);
      same(seen.id, p.id, 'id'); eq(seen.role, role, 'role'); eq(seen.name, p.body.name, 'name'); eq(seen.owed_minor, role === 'customer' ? null : 0, 'owed_minor'); eq(seen.api_key, undefined, 'the key is not shown again');
    }
    refused(await k.call('POST', '/people', k.admin, { name: 'Somebody', role: 'singer' }), 'a role that does not exist');
    const a = await k.person(), b = await k.person();
    refused(await k.call('GET', `/people/${a.id}`, b), 'somebody else reads a person');
  }],
  ['menus are created, changed and listed', [], async (k) => {
    const m = await k.menu(4500), c = await k.person('waiter');
    eq(m.price_minor, 4500, 'price_minor'); eq(m.on_offer, true, 'on_offer');
    const next = await k.setMenu(m, 4800, false);
    eq(next.price_minor, 4800, 'price_minor'); eq(next.on_offer, false, 'on_offer');
    const seen = (await k.get('/menus', c)).menus.find((x) => sameId(x.id, m.id));
    eq(seen?.price_minor, 4800, 'price_minor in the list'); eq(seen?.name, m.name, 'name');
  }],
  ['an event as it is returned', [], async (k) => {
    const c = await k.person(), m = await k.menu(5000), date = on(WED), e = await k.ask(c, m, { date });
    for (const f of FIELDS) ok(e[f] !== undefined, `field "${f}" is missing`);
    same(e.customer_id, c.id, 'customer_id'); same(e.menu_id, m.id, 'menu_id'); eq(e.status, 'quoted', 'status'); eq(e.event_date, date, 'event_date'); eq(e.starts_at, '13:30', 'starts_at');
    eq(e.distance_km, 5, 'distance_km'); eq(e.guests, 40, 'guests'); eq(e.children, 0, 'children'); eq(e.food_minor, 200000, 'food_minor'); eq(e.travel_minor, 0, 'travel_minor'); eq(e.total_minor, 200000, 'total_minor');
    eq(e.to_pay_minor, 200000, 'to_pay_minor'); eq(e.paid_minor, 0, 'paid_minor'); ok(Array.isArray(e.staff) && e.staff.length === 0, 'staff is an empty list');
    eq((await k.see(e, c)).place, e.place, 'place as the customer reads it');
  }],
  ['the office asks for a customer', [], async (k) => {
    const c = await k.person(), m = await k.menu(), e = await k.office(c, m);
    same(e.customer_id, c.id, 'customer_id'); ok(has(await k.list(c), e), 'the customer finds the event');
  }],
  ['the number of guests changes and the price follows', [], async (k) => {
    const { c, e } = await k.quoted();
    const v = k.good(await k.guests(c, e, 60), 200, 'guests');
    eq(v.guests, 60, 'guests'); eq(v.total_minor, 300000, 'total_minor'); eq(v.to_pay_minor, 300000, 'to_pay_minor'); eq((await k.see(e)).total_minor, 300000, 'total_minor, read again');
    eq(k.good(await k.guests(k.admin, e, 30), 200, 'guests by the office').total_minor, 150000, 'total_minor');
  }],
  ['money is paid in parts', [], async (k) => {
    const { e } = await k.quoted();
    eq((await k.paid(e, 150000)).paid_minor, 150000, 'paid_minor');
    const v = await k.paid(e, 50000);
    eq(v.paid_minor, 200000, 'paid_minor'); eq(v.to_pay_minor, 200000, 'to_pay_minor'); eq(v.status, 'confirmed', 'status');
  }],
  ['a confirmed event stays confirmed when it grows', [], async (k) => {
    const { e } = await k.confirmed();
    eq(k.good(await k.guests(k.admin, e, 90), 200, 'guests').status, 'confirmed', 'status'); eq((await k.see(e)).paid_minor, 200000, 'paid_minor');
  }],
  ['a cancelled event does not move again', [], async (k) => {
    const { c, e } = await k.quoted();
    eq((await k.step(c, e, 'cancel')).status, 'cancelled', 'status');
    refused(await k.guests(k.admin, e, 50), 'more guests in a cancelled event');
    const again = await k.try(c, e, 'cancel');
    if (again.status !== 200) refused(again, 'cancelling twice');
    const v = await k.see(e); eq(v.status, 'cancelled', 'status'); eq(v.to_pay_minor, 0, 'to_pay_minor');
  }],
  ['workers are put in and taken out', [], async (k) => {
    const { e } = await k.confirmed(), a = await k.person('waiter'), b = await k.person('cook'), c = await k.person();
    await k.add(e, a, b);
    eq((await k.see(e)).staff.map(String).sort().join(), [a.id, b.id].map(String).sort().join(), 'staff');
    const v = k.good(await k.call('DELETE', `/events/${e.id}/staff/${a.id}`, k.admin), 200, 'taking a worker out');
    eq(v.staff.map(String).join(), String(b.id), 'staff');
    refused(await k.put(e, c), 'a customer as a worker');
  }],
  ['an event is served', [], async (k) => {
    // Its hour has not come yet.
    const { e } = await k.today({ hour: '23:59' });
    eq((await k.step(k.admin, e, 'serve')).status, 'served', 'status');
    refused(await k.try(k.admin, e, 'cancel'), 'cancelling an event that was served');
    refused(await k.guests(k.admin, e, 30), 'more guests in an event that was served');
    eq((await k.see(e)).status, 'served', 'status');
  }],
  ['an event that was only quoted is not served', [], async (k) => {
    // Its hour has already passed.
    const { e } = await k.quoted({ date: day(0), hour: '00:00', guests: 20 });
    refused(await k.try(k.admin, e, 'serve'), 'serving a quote'); eq((await k.see(e)).status, 'quoted', 'status');
  }],
  ['who does what', [], async (k) => {
    const { c, m, e } = await k.quoted(), w = await k.person('waiter');
    refused(await k.once('/events', w, k.body(m)), 'a waiter asks for an event'); refused(await k.call('POST', '/menus', c, { name: 'Mine', price_minor: 1 }), 'a customer makes a menu');
    refused(await k.call('PUT', `/menus/${m.id}`, c, { price_minor: 1, on_offer: true }), 'a customer changes a price'); refused(await k.once(`/events/${e.id}/payments`, c, { amount_minor: 1000 }), 'a customer writes down a payment');
    refused(await k.call('POST', '/people', c, { name: 'Friend', role: 'customer' }), 'a customer creates a person'); refused(await k.call('GET', '/reports/monthly?month=2031-05', c), 'a customer reads the report');
    refused(await k.call('GET', '/kitchen?date=2031-05-10', c), 'a customer reads the kitchen sheet'); refused(await k.try(c, e, 'serve'), 'a customer marks it served');
    eq((await k.see(e)).paid_minor, 0, 'paid_minor');
  }],
  ['the events of others are not seen', [], async (k) => {
    const m = await k.menu(), a = await k.person(), b = await k.person(), x = await k.office(a, m), y = await k.office(b, m);
    for (const [who, own, other] of [[a, x, y], [b, y, x]]) {
      const got = await k.list(who);
      ok(has(got, own) && !has(got, other), 'only their own events in the list'); refused(await k.call('GET', `/events/${other.id}`, who), 'reading the event of another');
      refused(await k.guests(who, other, 50), 'changing the event of another'); refused(await k.try(who, other, 'cancel'), 'cancelling the event of another');
    }
    const all = await k.list(k.admin); ok(has(all, x) && has(all, y), 'the office gets both'); eq((await k.see(x)).status, 'quoted', 'status');
  }],
  ['the list goes from the earliest day', [], async (k) => {
    const c = await k.person(), m = await k.menu(), made = {};
    for (const n of [60, 45, 75]) made[n] = await k.office(c, m, { date: day(n) });
    eq((await k.list(c)).map((e) => String(e.id)).join(), [45, 60, 75].map((n) => String(made[n].id)).join(), 'order of the list');
  }],
  ['the month', [], async (k) => {
    const date = on(WED), month = date.slice(0, 7), before = await k.report(month), res = await k.get(`/reports/monthly?month=${month}`);
    eq(res.month, month, 'month');
    await k.confirmed({ date, guests: 30 });
    await k.grown(month, before, { events: 1, guests: 30, billed_minor: 150000 });
  }],
  ['what does not exist', [], async (k) => {
    const c = await k.person(), m = await k.menu();
    refused(await k.call('GET', '/events/999999999', k.admin), 'an event that does not exist'); refused(await k.call('GET', '/people/999999999', k.admin), 'a person that does not exist');
    refused(await k.tryAsk(c, { id: 999999999 }), 'a menu that does not exist'); refused(await k.tryOffice({ id: 999999999 }, m), 'a customer that does not exist'); eq((await k.list(c)).length, 0, 'events');
  }],

  // ---- One rule each
  ['how soon a customer can ask', ['r01'], async (k) => {
    const c = await k.person(), m = await k.menu();
    refused(await k.tryAsk(c, m, { date: day(9) }), 'a customer, 9 days ahead'); refused(await k.tryAsk(c, m, { date: day(1) }), 'a customer, for tomorrow');
    await k.ask(c, m, { date: day(10) });
    await k.office(c, m, { date: day(9) }); await k.office(c, m, { date: day(0) });
  }],
  ['a day that has passed', ['r02'], async (k) => {
    const c = await k.person(), m = await k.menu();
    for (const n of [-1, -30]) { refused(await k.tryOffice(c, m, { date: day(n) }), 'the office, for a day that has passed'); refused(await k.tryAsk(c, m, { date: day(n) }), 'a customer, for a day that has passed'); }
    eq((await k.list(c)).length, 0, 'events');
  }],
  ['the smallest event', ['r03'], async (k) => {
    const c = await k.person(), m = await k.menu();
    refused(await k.tryAsk(c, m, { guests: 19 }), '19 guests'); refused(await k.tryOffice(c, m, { guests: 19 }), '19 guests by the office');
    const e = await k.ask(c, m, { guests: 20, children: 6 });
    refused(await k.guests(c, e, 19), 'down to 19'); eq((await k.see(e)).guests, 20, 'guests');
  }],
  ['a menu that is not on offer', ['r04'], async (k) => {
    const c = await k.person(), m = await k.menu();
    await k.setMenu(m, 5000, false);
    refused(await k.tryAsk(c, m), 'a customer'); refused(await k.tryOffice(c, m), 'the office');
    await k.setMenu(m, 5000, true); await k.ask(c, m);
  }],
  ['three quotes at once', ['r05'], async (k) => {
    const c = await k.person(), m = await k.menu(), got = [];
    for (let i = 0; i < 3; i++) got.push(await k.ask(c, m));
    refused(await k.tryAsk(c, m), 'a fourth quote');
    await k.office(c, m);
    await k.paid(got[0], got[0].total_minor); await k.step(c, got[1], 'cancel');
    await k.ask(c, m);
  }],
  ['somebody who owes for a cancelled event', ['r06'], async (k) => {
    const { c, m, e } = await k.quoted({ date: day(5) });
    await k.paid(e, e.deposit_minor);
    k.good(await k.guests(k.admin, e, 80), 200, 'twice as many guests');
    const x = await k.step(c, e, 'cancel'), owes = x.to_pay_minor - x.paid_minor;
    ok(owes > 0, 'the cancellation costs more than what was paid');
    refused(await k.tryAsk(c, m), 'a customer who owes');
    await k.office(c, m);
    await k.paid(e, owes);
    await k.ask(c, m);
  }],
  ['children pay half', ['r07'], async (k) => {
    const c = await k.person(), m = await k.menu(5000), e = await k.ask(c, m, { guests: 40, children: 10 });
    eq(e.food_minor, 30 * 5000 + 10 * 2500, 'food_minor');
    eq(k.good(await k.guests(c, e, 40, 40), 200, 'guests').food_minor, 100000, 'food_minor, all children');
  }],
  ['half a cent goes up', ['r07'], async (k) => {
    const c = await k.person(), m = await k.menu(4001);
    eq((await k.ask(c, m, { guests: 20, children: 10 })).food_minor, 10 * 4001 + 10 * 2001, 'food_minor');
  }],
  ['a big event costs less', ['r08'], async (k) => {
    const c = await k.person(), m = await k.menu(5000), e = await k.ask(c, m, { guests: 99 });
    eq(e.food_minor, 495000, 'food_minor for 99');
    eq(k.good(await k.guests(c, e, 100), 200, 'guests').food_minor, 450000, 'food_minor for 100');
    eq((await k.ask(c, m, { guests: 200 })).food_minor, 900000, 'food_minor for 200');
  }],
  ['children count for the big event', ['r07', 'r08'], async (k) => {
    eq((await k.ask(await k.person(), await k.menu(5000), { guests: 100, children: 20 })).food_minor, ((80 * 5000 + 20 * 2500) * 9) / 10, 'food_minor');
  }],
  ['the weekend', ['r09'], async (k) => {
    const c = await k.person(), m = await k.menu(5000);
    for (const [dow, food] of [[SAT, 230000], [SUN, 230000], [FRI, 200000], [MON, 200000]]) eq((await k.office(c, m, { date: on(dow) })).food_minor, food, `food_minor on day ${dow} of the week`);
  }],
  ['a big event on a weekend', ['r08', 'r09'], async (k) => {
    eq((await k.ask(await k.person(), await k.menu(5000), { date: on(SAT), guests: 100 })).food_minor, 517500, 'food_minor');
  }],
  ['the journey', ['r10'], async (k) => {
    const c = await k.person(), m = await k.menu(5000);
    for (const [km, fee] of [[0, 0], [10, 0], [11, 400], [35, 10000]]) {
      const e = await k.office(c, m, { km });
      eq(e.travel_minor, fee, `travel_minor for ${km} kilometres`); eq(e.total_minor, 200000 + fee, 'total_minor');
    }
  }],
  ['an event keeps the price of its menu', ['r11'], async (k) => {
    const { c, m, e } = await k.quoted();
    await k.setMenu(m, 9000);
    eq((await k.see(e)).total_minor, 200000, 'total_minor after the price changed');
    eq(k.good(await k.guests(c, e, 50), 200, 'guests').total_minor, 250000, 'total_minor with more guests');
    eq((await k.ask(c, m)).total_minor, 360000, 'total_minor of a new event');
  }],
  ['the deposit confirms', ['r12'], async (k) => {
    const { e } = await k.quoted();
    eq(e.deposit_minor, 60000, 'deposit_minor');
    eq((await k.paid(e, 59999)).status, 'quoted', 'status with less than the deposit');
    eq((await k.paid(e, 1)).status, 'confirmed', 'status with the deposit');
  }],
  ['the deposit is of all of it', ['r10', 'r12'], async (k) => {
    eq((await k.ask(await k.person(), await k.menu(4001), { guests: 21, km: 15 })).deposit_minor, 25806, 'deposit_minor');
  }],
  ['until when the customer changes the number', ['r13'], async (k) => {
    const near = await k.confirmed({ date: day(6) }), far = await k.confirmed({ date: day(7) });
    eq(k.good(await k.guests(far.c, far.e, 45), 200, 'a customer with 7 days to go').guests, 45, 'guests');
    refused(await k.guests(near.c, near.e, 45), 'a customer with 6 days to go'); eq((await k.see(near.e)).guests, 40, 'guests');
    k.good(await k.guests(k.admin, near.e, 45), 200, 'the office with 6 days to go');
  }],
  ['the number does not go down at the end', ['r14'], async (k) => {
    const near = await k.confirmed({ date: day(6) }), far = await k.confirmed({ date: day(7) });
    refused(await k.guests(k.admin, near.e, 39), 'fewer guests with 6 days to go'); eq((await k.see(near.e)).guests, 40, 'guests');
    eq(k.good(await k.guests(k.admin, far.e, 39), 200, 'fewer guests with 7 days to go').guests, 39, 'guests');
  }],
  ['nobody changes the number the day before', ['r15'], async (k) => {
    for (const n of [1, 0]) { const { e } = await k.confirmed({ date: day(n) }); refused(await k.guests(k.admin, e, 45), `the office with ${n} days to go`); eq((await k.see(e)).guests, 40, 'guests'); }
    const { e } = await k.confirmed({ date: day(2) });
    k.good(await k.guests(k.admin, e, 45), 200, 'the office with 2 days to go');
  }],
  ['no payment beyond what is to pay', ['r16'], async (k) => {
    const { e } = await k.quoted();
    refused(await k.pay(e, 200001), 'more than the total'); await k.paid(e, 120000);
    refused(await k.pay(e, 80001), 'more than the rest'); eq((await k.see(e)).paid_minor, 120000, 'paid_minor'); eq((await k.paid(e, 80000)).paid_minor, 200000, 'paid_minor');
    const gone = await k.quoted(); await k.step(gone.c, gone.e, 'cancel'); refused(await k.pay(gone.e, 1000), 'a payment for a cancelled event that cost nothing');
  }],
  ['nothing is given back beyond what was paid too much', ['r17'], async (k) => {
    const { e } = await k.confirmed();
    refused(await k.refund(e, 1), 'giving back when nothing was paid too much');
    k.good(await k.guests(k.admin, e, 30), 200, 'fewer guests');
    refused(await k.refund(e, 50001), 'more than was paid too much');
    eq(k.good(await k.refund(e, 50000), 201, 'a refund').paid_minor, 150000, 'paid_minor');
  }],
  ['the same call twice', ['r18'], async (k) => {
    const c = await k.person(), m = await k.menu(), [a, b, r] = [randomUUID(), randomUUID(), randomUUID()], body = k.body(m);
    const e = k.good(await k.once('/events', c, body, a), 201, 'POST /events'), res = await k.once('/events', c, body, a);
    ok([200, 201].includes(res.status), `the event again: got ${res.status}`); same(res.json?.id, e.id, 'the first event'); eq((await k.list(c)).length, 1, 'events');
    k.good(await k.pay(e, 90000, b), 201, 'a payment'); await k.pay(e, 90000, b); eq((await k.see(e)).paid_minor, 90000, 'paid_minor');
    await k.step(k.admin, e, 'cancel');
    k.good(await k.refund(e, 40000, r), 201, 'a refund'); await k.refund(e, 40000, r); eq((await k.see(e)).paid_minor, 50000, 'paid_minor');
    k.good(await k.refund(e, 40000), 201, 'another refund'); eq((await k.see(e)).paid_minor, 10000, 'paid_minor');
  }],
  ['cancelled in good time', ['r19'], async (k) => {
    const { c, e } = await k.confirmed({ date: day(30) }), v = await k.step(c, e, 'cancel');
    eq(v.to_pay_minor, 0, 'to_pay_minor'); eq(v.paid_minor, e.total_minor, 'paid_minor');
    k.good(await k.refund(e, e.total_minor), 201, 'all of it is given back');
  }],
  ['cancelled within the month', ['r20'], async (k) => {
    for (const n of [29, 8]) { const { c, e } = await k.confirmed({ date: day(n) }); eq((await k.step(c, e, 'cancel')).to_pay_minor, e.deposit_minor, `to_pay_minor with ${n} days to go`); }
  }],
  ['cancelled in the last week', ['r21'], async (k) => {
    for (const n of [7, 1, 0]) { const { c, e } = await k.confirmed({ date: day(n) }); eq((await k.step(c, e, 'cancel')).to_pay_minor, e.total_minor / 2, `to_pay_minor with ${n} days to go`); }
  }],
  ['a quote is cancelled for nothing', ['r22'], async (k) => {
    for (const n of [15, 3]) {
      const { c, e } = await k.quoted({ date: day(n) });
      await k.paid(e, 1000);
      eq((await k.step(c, e, 'cancel')).to_pay_minor, 0, `to_pay_minor with ${n} days to go`); eq(k.good(await k.refund(e, 1000), 201, 'a refund').paid_minor, 0, 'paid_minor');
    }
  }],
  ['the office cancels', ['r23'], async (k) => {
    for (const n of [15, 3]) { const { e } = await k.confirmed({ date: day(n) }); eq((await k.step(k.admin, e, 'cancel')).to_pay_minor, 0, `to_pay_minor with ${n} days to go`); }
  }],
  ['workers only once it is confirmed', ['r24'], async (k) => {
    const { e } = await k.quoted(), w = await k.person('waiter');
    refused(await k.put(e, w), 'a worker in a quote'); eq((await k.see(e)).staff.length, 0, 'staff');
    await k.paid(e, e.total_minor); await k.add(e, w);
  }],
  ['one event a day for each worker', ['r25'], async (k) => {
    const a = await k.confirmed(), b = await k.confirmed(), c = await k.confirmed({ date: on(FRI) }), w = await k.person('waiter');
    await k.add(a.e, w);
    refused(await k.put(b.e, w), 'a second event on the same day'); eq((await k.see(b.e)).staff.length, 0, 'staff');
    await k.add(c.e, w);
  }],
  ['the workers of a cancelled event are free', ['r26'], async (k) => {
    const a = await k.confirmed(), b = await k.confirmed(), w = await k.person('cook');
    await k.add(a.e, w); eq((await k.step(k.admin, a.e, 'cancel')).staff.length, 0, 'staff of the cancelled event');
    await k.add(b.e, w);
  }],
  ['how many waiters it needs', ['r27'], async (k) => {
    const { e } = await k.confirmed({ date: day(0), guests: 26 });
    await k.add(e, await k.person('cook'), await k.person('waiter'));
    refused(await k.try(k.admin, e, 'serve'), '26 guests with one waiter'); eq((await k.see(e)).status, 'confirmed', 'status');
    await k.add(e, await k.person('waiter')); await k.step(k.admin, e, 'serve');
  }],
  ['how many cooks it needs', ['r27'], async (k) => {
    const { e } = await k.confirmed({ date: day(0), guests: 61 });
    await k.add(e, await k.person('cook')); for (let i = 0; i < 3; i++) await k.add(e, await k.person('waiter'));
    refused(await k.try(k.admin, e, 'serve'), '61 guests with one cook');
    await k.add(e, await k.person('cook')); await k.step(k.admin, e, 'serve');
  }],
  ['twenty-five guests and sixty', ['r27'], async (k) => {
    const x = await k.today({ guests: 25 }); await k.step(k.admin, x.e, 'serve');
    const y = await k.today({ guests: 60 }); await k.add(y.e, await k.person('waiter'), await k.person('waiter')); await k.step(k.admin, y.e, 'serve');
  }],
  ['it is paid before it is served', ['r28'], async (k) => {
    const { e } = await k.quoted({ date: day(0), guests: 20 });
    eq((await k.paid(e, e.total_minor - 1)).status, 'confirmed', 'status');
    await k.add(e, await k.person('cook'), await k.person('waiter'));
    refused(await k.try(k.admin, e, 'serve'), 'serving with one cent to pay');
    await k.paid(e, 1); await k.step(k.admin, e, 'serve');
  }],
  ['not before its day', ['r29'], async (k) => {
    const { e, cook } = await k.today({ date: day(1) });
    refused(await k.try(k.admin, e, 'serve'), 'the office, the day before'); refused(await k.try(cook, e, 'serve'), 'the cook, the day before'); eq((await k.see(e)).status, 'confirmed', 'status');
  }],
  ['which cook says that it was served', ['r30'], async (k) => {
    const { e, cook, waiter } = await k.today(), other = await k.person('cook');
    refused(await k.try(other, e, 'serve'), 'a cook who is not in it'); refused(await k.try(waiter, e, 'serve'), 'a waiter'); eq((await k.see(e)).status, 'confirmed', 'status');
    eq((await k.step(cook, e, 'serve')).status, 'served', 'status');
  }],
  ['what the workers earn', ['r31'], async (k) => {
    const { e, cook, waiter } = await k.today(), out = await k.person('waiter');
    eq(await k.owed(cook), 0, 'the cook before'); await k.step(k.admin, e, 'serve');
    eq(await k.owed(cook), 20000, 'the cook'); eq(await k.owed(waiter), 12000, 'the waiter'); eq(await k.owed(out), 0, 'a waiter who was not in it');
  }],
  ['a worker is not paid in advance', ['r32'], async (k) => {
    const { e, cook } = await k.today();
    refused(await k.wage(cook, 1), 'a wage with nothing earned'); await k.step(k.admin, e, 'serve');
    const owed = await k.owed(cook);
    refused(await k.wage(cook, owed + 1), 'more than was earned'); if (owed > 0) eq(k.good(await k.wage(cook, owed), 201, 'a wage').owed_minor, 0, 'owed_minor');
  }],
  ['workers see their own events', ['r33'], async (k) => {
    const a = await k.confirmed(), b = await k.confirmed(), cook = await k.person('cook'), waiter = await k.person('waiter');
    await k.add(a.e, cook); await k.add(b.e, waiter);
    for (const [who, own, other] of [[cook, a.e, b.e], [waiter, b.e, a.e]]) {
      const got = await k.list(who); ok(has(got, own) && !has(got, other), 'only their events in the list'); refused(await k.call('GET', `/events/${other.id}`, who), 'reading an event of others');
      eq((await k.see(own, who)).guests, 40, 'guests');
    }
  }],
  ['workers see no money', ['r34'], async (k) => {
    const { e, c } = await k.confirmed(), cook = await k.person('cook'), waiter = await k.person('waiter');
    await k.add(e, cook, waiter);
    for (const who of [cook, waiter]) for (const v of [await k.see(e, who), (await k.list(who)).find((x) => sameId(x.id, e.id))]) for (const f of FIELDS.filter((x) => x.endsWith('_minor'))) eq(v?.[f], null, `${f} for a worker`);
    eq((await k.see(e, c)).total_minor, 200000, 'total_minor for the customer');
  }],
  ['the kitchen sheet', ['r35'], async (k) => {
    const date = on(WED), c = await k.person(), m = await k.menu(), cook = await k.person('cook');
    const first = await k.office(c, m, { date, guests: 40, children: 10 }), second = await k.office(c, m, { date, guests: 25 }), third = await k.office(c, m, { date, guests: 90 });
    await k.paid(first, first.total_minor); await k.paid(second, second.total_minor);
    for (const who of [k.admin, cook]) { const s = await k.kitchen(date, m, who); eq(s?.adults, 55, 'adults'); eq(s?.children, 10, 'children'); eq(s?.name, m.name, 'name'); }
    await k.step(k.admin, first, 'cancel'); await k.step(k.admin, third, 'cancel');
    const s = await k.kitchen(date, m); eq(s?.adults, 25, 'adults'); eq(s?.children, 0, 'children');
  }],
  ['what the month counts', ['r36'], async (k) => {
    const date = on(WED, 12), month = date.slice(0, 7), before = await k.report(month);
    const kept = await k.confirmed({ date, guests: 30 }), gone = await k.confirmed({ date }); await k.quoted({ date, guests: 50 });
    const cost = (await k.step(gone.c, gone.e, 'cancel')).to_pay_minor;
    await k.grown(month, before, { events: 1, guests: 30, billed_minor: kept.e.total_minor + cost });
  }],
  ['what was served counts in the month', ['r36'], async (k) => {
    const month = day(0).slice(0, 7), before = await k.report(month), { e } = await k.today();
    await k.step(k.admin, e, 'serve'); await k.grown(month, before, { events: 1, guests: 20, billed_minor: e.total_minor });
  }],
];
export const tests = list.map(([name, rules, fn], i) => ({ id: `t${String(i + 1).padStart(2, '0')}`, name, rules, timeoutMs: 210000, fn: async (ctx) => { await sameDay(); return fn(kit(ctx), ctx); } }));
