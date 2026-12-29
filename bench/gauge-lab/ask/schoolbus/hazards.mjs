// The second exam of the school bus: what no brief says and any sound service does. Black-box HTTP tests that look at the state
// at the end, read by the API. Where the brief leaves freedom every sound answer is accepted. Each test makes its own data.
// Every moment is given in the calls, so the result does not depend on the hour or the day of the run.
// People are made one after the other: only the calls under test go at the same moment.
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const SEC = 1000;
const [MON, TUE, WED] = ['2031-03-03', '2031-03-04', '2031-03-05'];
const at = (date, time = '06:30') => `${date}T${time}:00Z`;
const LATER = '2031-06-02T09:00:00Z';
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const word = () => randomBytes(5).toString('hex');
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const works = (res, status, what) => { if (![status].flat().includes(res.status)) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 200)}`); return res.json; };
const good = (res) => res.status === 200 || res.status === 201;
// Of several calls at the same moment some can be refused, also with a "busy, try again" (503). No other failure is sound.
const calm = (all, what) => { for (const r of all) ok(good(r) || (r.status >= 400 && r.status < 500) || r.status === 503, `${what}: got ${r.status}`); return all.filter(good).map((r) => r.json); };
const mix = (all) => { const a = [...all]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const together = (calls) => Promise.all(mix(calls).map((f) => f()));
async function several(n, make) { const all = []; for (let i = 0; i < n; i++) all.push(await make(i)); return all; }

// ---- Calls
const call = (ctx, method, path, options) => ctx.req(method, path, { timeoutMs: 30 * SEC, ...options });
const office = (ctx, method, path, body) => call(ctx, method, path, { key: ctx.adminKey, body });
const keyed = (ctx, path, key, body, idem = randomUUID()) => call(ctx, 'POST', path, { key, body, headers: { 'Idempotency-Key': idem } });
async function person(ctx, role, name = `${ctx.prefix} ${word()}`) {
  const p = works(await office(ctx, 'POST', '/people', { name, role }), 201, 'POST /people');
  ok(p?.id !== undefined && p.id !== null && typeof p.api_key === 'string' && p.api_key, 'POST /people: id and api_key are needed');
  return { id: p.id, key: p.api_key, name: p.name };
}
const family = (ctx) => person(ctx, 'family');
const routeBody = (driver, seats = 10) => ({ name: `Route ${word()}`, driver_id: driver.id, seats, stops: [{ name: `Stop ${word()}`, distance_km: 3 }] });
async function route(ctx, seats, driver) {
  driver ??= await person(ctx, 'driver');
  const r = works(await office(ctx, 'POST', '/routes', routeBody(driver, seats)), 201, 'POST /routes'); ok(Array.isArray(r?.stops) && r.stops.length === 1, 'a route has its stops');
  return { ...r, driver };
}
const childBody = (f, r, more = {}) => ({ family_id: f.id, name: `Child ${word()}`, birth_date: '2022-06-15', stop_id: r.stops[0].id, service: 'both', starts_on: '2031-01-07', ...more });
const tryChild = (ctx, f, r, more, idem) => keyed(ctx, '/children', ctx.adminKey, childBody(f, r, more), idem);
const child = async (ctx, f, r, more) => works(await tryChild(ctx, f, r, more), 201, 'POST /children');
const kid = async (ctx, c) => works(await office(ctx, 'GET', `/children/${c.id}`), 200, 'GET /children/{id}');
const kids = async (ctx, key = ctx.adminKey) => { const l = works(await call(ctx, 'GET', '/children', { key }), 200, 'GET /children')?.children; ok(Array.isArray(l), '"children" has to be a list'); return l; };
// A route with its driver, a family and its child.
const set = async (ctx, more, seats) => { const r = await route(ctx, seats), f = await family(ctx); return { r, f, d: r.driver, c: await child(ctx, f, r, more) }; };
const addReceiver = (ctx, f, c, more = {}) => call(ctx, 'POST', `/children/${c.id}/receivers`, { key: f.key, body: { name: `Aunt ${word()}`, document: `ID ${word()}`, ...more } });
const check = (ctx, c, r, key = ctx.adminKey) => call(ctx, 'POST', `/children/${c.id}/receivers/${r.id}/check`, { key });
const drop = (ctx, f, c, r) => call(ctx, 'DELETE', `/children/${c.id}/receivers/${r.id}`, { key: f.key });
async function receiver(ctx, f, c, checked = true) {
  const name = `Aunt ${word()}`, r = works(await addReceiver(ctx, f, c, { name }), 201, 'POST receivers').receivers?.find((x) => x.name === name);
  ok(r, 'the receiver is on the list'); if (checked) works(await check(ctx, c, r), 200, 'checking a receiver');
  return r;
}
const absent = (ctx, who, c, date, when = at('2031-01-02')) => call(ctx, 'POST', `/children/${c.id}/absences`, { key: who.key, body: { date, at: when } });
const tryTrip = (ctx, d, r, direction = 'morning', when = at(MON, direction === 'morning' ? '06:30' : '13:30'), idem) => keyed(ctx, '/trips', d.key, { route_id: r.id, direction, at: when }, idem);
const trip = async (ctx, d, r, direction, when) => works(await tryTrip(ctx, d, r, direction, when), 201, 'POST /trips');
const step = (ctx, d, t, what, c, more = {}) => call(ctx, 'POST', `/trips/${t.id}/${what}`, { key: d.key, body: { ...(c ? { child_id: c.id } : {}), ...(what === 'deliver' ? { receiver_id: null } : {}), at: t.started_at, ...more } });
const done = async (ctx, d, t, what, c, more) => works(await step(ctx, d, t, what, c, more), 200, `${what} on a trip`);
const see = async (ctx, t) => works(await office(ctx, 'GET', `/trips/${t.id}`), 200, 'GET /trips/{id}');
const on = async (ctx, t, c) => (await see(ctx, t)).children.find((x) => sameId(x.child_id, c.id));
const trips = async (ctx, date = MON, key = ctx.adminKey) => { const l = works(await call(ctx, 'GET', `/trips?date=${date}`, { key }), 200, 'GET /trips')?.trips; ok(Array.isArray(l), '"trips" has to be a list'); return l; };
const rides = async (ctx, c, date = MON) => works(await office(ctx, 'GET', `/children/${c.id}/rides?date=${date}`), 200, 'GET rides').rides;
// A trip of the afternoon with the children already on board.
const home = async (ctx, d, r, some, date = MON) => { const t = await trip(ctx, d, r, 'afternoon', at(date, '13:30')); for (const c of some) await done(ctx, d, t, 'board', c); return t; };
const tryCharge = (ctx, f, month = '2031-03', when = LATER, key = ctx.adminKey) => call(ctx, 'POST', `/people/${f.id}/charges`, { key, body: { month, at: when } });
const charge = async (ctx, f, month) => works(await tryCharge(ctx, f, month), 201, 'POST charges');
const charges = async (ctx, key = ctx.adminKey) => { const l = works(await call(ctx, 'GET', '/charges', { key }), 200, 'GET /charges')?.charges; ok(Array.isArray(l), '"charges" has to be a list'); return l; };
const again = async (ctx, c) => (await charges(ctx)).find((x) => sameId(x.id, c.id));
const pay = (ctx, c, amount_minor, idem, key = ctx.adminKey) => keyed(ctx, `/charges/${c.id}/payments`, key, { amount_minor }, idem);
const late = (ctx, c, key = ctx.adminKey) => call(ctx, 'POST', `/charges/${c.id}/late`, { key, body: { at: LATER } });
const owed = async (ctx, f) => { const v = works(await office(ctx, 'GET', `/people/${f.id}`), 200, 'GET /people/{id}')?.owed_minor; ok(isInt(v), 'owed_minor has to be an integer'); return v; };
async function report(ctx, month) {
  const r = works(await office(ctx, 'GET', `/reports/monthly?month=${month}`), 200, 'GET /reports/monthly');
  for (const f of ['trips', 'returned', 'charged_minor', 'paid_minor']) ok(isInt(r?.[f]), `report: ${f} has to be an integer`);
  return r;
}

const T = (kind, name, fn) => ({ kind, name, fn });
const all = [
  // ---- At the same moment
  T('together', 'one child registered many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const r = await route(ctx), f = await family(ctx), idem = randomUUID(), b = childBody(f, r), send = () => keyed(ctx, '/children', ctx.adminKey, b, idem);
      const won = calm(await together(list(8, () => send)), 'the same child at the same moment'), c = works(await send(), [200, 201], 'the child once more');
      for (const x of won) ok(sameId(x.id, c.id), 'every answer is the same child'); eq((await kids(ctx, f.key)).length, 1, 'children of the family');
    }
  }),
  T('together', 'one trip started many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { r, d } = await set(ctx), idem = randomUUID(), send = () => tryTrip(ctx, d, r, 'morning', at(MON), idem);
      calm(await together(list(8, () => send)), 'the same trip at the same moment'); const t = works(await send(), [200, 201], 'the trip once more'), mine = await trips(ctx, MON, d.key);
      eq(mine.length, 1, 'trips of the driver'); ok(sameId(mine[0].id, t.id), 'the same trip');
    }
  }),
  T('together', 'one payment sent many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { f } = await set(ctx), v = await charge(ctx, f), idem = randomUUID();
      calm(await together(list(8, () => () => pay(ctx, v, 1000, idem))), 'the same payment at the same moment'); works(await pay(ctx, v, 1000, idem), [200, 201], 'the payment once more'); eq((await again(ctx, v)).paid_minor, 1000, 'paid_minor');
    }
  }),
  T('together', 'the last seats of a route', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { r } = await set(ctx, {}, 3), fs = await several(6, () => family(ctx));
      const won = calm(await together(fs.map((f) => () => tryChild(ctx, f, r))), 'children at the same moment');
      ok(won.length >= 1 && won.length <= 2, `two seats left and ${won.length} children`); eq((await kids(ctx)).filter((c) => sameId(c.route_id, r.id)).length, 1 + won.length, 'children of the route');
    }
  }),
  T('together', 'the same trip from two phones', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { r, d } = await set(ctx), won = calm(await together(list(6, () => () => tryTrip(ctx, d, r))), 'starts at the same moment');
      eq(won.length, 1, 'trips that started'); eq((await trips(ctx)).filter((t) => sameId(t.route_id, r.id)).length, 1, 'trips of the route');
    }
  }),
  T('together', 'one driver starts trips of several routes', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const d = await person(ctx, 'driver'), rs = await several(5, () => route(ctx, 10, d)), won = calm(await together(rs.map((r) => () => tryTrip(ctx, d, r))), 'starts at the same moment');
      eq(won.length, 1, 'trips that started'); eq((await trips(ctx, MON, d.key)).filter((t) => t.status === 'open').length, 1, 'open trips of the driver');
    }
  }),
  T('together', 'several children get on at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { r, d, f, c } = await set(ctx), some = [c, ...await several(5, () => child(ctx, f, r))], t = await trip(ctx, d, r), res = await Promise.all(some.map((x) => step(ctx, d, t, 'board', x)));
      calm(res, 'children at the same moment'); const v = await see(ctx, t);
      for (const [i, x] of some.entries()) { const y = v.children.find((z) => sameId(z.child_id, x.id)); eq(y.status, good(res[i]) ? 'on_board' : 'waiting', 'status of a child'); eq(y.boarded_at, good(res[i]) ? t.started_at : null, 'boarded_at'); }
    }
  }),
  T('together', 'on board and missed at the same moment', async (ctx) => {
    for (let round = 0; round < 5; round++) {
      const { r, d, c } = await set(ctx), t = await trip(ctx, d, r), won = calm(await together([...list(2, () => () => step(ctx, d, t, 'board', c)), ...list(2, () => () => step(ctx, d, t, 'missed', c))]), 'on board and missed at the same moment');
      const x = await on(ctx, t, c); eq(new Set(won.map((v) => v.children[0].status)).size, 1, 'only one of the two is true'); eq(x.status, won[0].children[0].status, 'status'); eq(x.boarded_at, x.status === 'on_board' ? t.started_at : null, `boarded_at of a child who is ${x.status}`);
    }
  }),
  T('together', 'handed over and taken back at the same moment', async (ctx) => {
    for (let round = 0; round < 5; round++) {
      const { r, d, f, c } = await set(ctx), who = await receiver(ctx, f, c), t = await home(ctx, d, r, [c]);
      calm(await together([...list(3, () => () => step(ctx, d, t, 'deliver', c, { receiver_id: who.id })), ...list(3, () => () => step(ctx, d, t, 'return', c))]), 'handed over and taken back at the same moment');
      const x = await on(ctx, t, c), plain = (await charge(ctx, f, '2031-04')).amount_minor, v = await charge(ctx, f); ok(['delivered', 'returned'].includes(x.status), `the child ends one way, and is ${x.status}`);
      if (x.status === 'delivered') ok(sameId(x.receiver_id, who.id), 'who took the child'); else eq(x.receiver_id, null, 'nobody took the child'); eq(v.amount_minor - plain, x.status === 'returned' ? 2500 : 0, `what is charged for a child who was ${x.status}`);
    }
  }),
  T('together', 'one month charged many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { f } = await set(ctx); ok(calm(await together(list(8, () => () => tryCharge(ctx, f))), 'charges at the same moment').length >= 1, 'the month is charged');
      const mine = await charges(ctx, f.key); eq(mine.length, 1, 'charges of the family'); eq(await owed(ctx, f), mine[0].amount_minor, 'owed_minor');
    }
  }),
  T('together', 'more money at once than there is to pay', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { f } = await set(ctx), v = await charge(ctx, f), part = Math.floor(v.amount_minor * 0.3), won = calm(await together(list(8, () => () => pay(ctx, v, part))), 'payments at the same moment');
      ok(won.length >= 1 && won.length <= 3, `${won.length} payments of almost a third`); eq((await again(ctx, v)).paid_minor, part * won.length, 'paid_minor'); eq(await owed(ctx, f), v.amount_minor - part * won.length, 'owed_minor');
    }
  }),
  T('together', 'the fee for paying late, many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { f } = await set(ctx), v = await charge(ctx, f); ok(calm(await together(list(8, () => () => late(ctx, v))), 'late at the same moment').length >= 1, 'it is added');
      eq((await again(ctx, v)).late_minor, (v.amount_minor * 5) / 100, 'late_minor');
    }
  }),
  T('together', 'money comes in while the late fee is added', async (ctx) => {
    for (let round = 0; round < 5; round++) {
      const { f } = await set(ctx), v = await charge(ctx, f), res = await Promise.all([late(ctx, v), pay(ctx, v, 5000), pay(ctx, v, 3000), pay(ctx, v, 2000)]); calm(res, 'a payment and the late fee at the same moment');
      const paid = [0, 5000, 3000, 2000].reduce((n, x, i) => n + (good(res[i]) ? x : 0), 0), x = await again(ctx, v); eq(x.paid_minor, paid, 'paid_minor');
      if (good(res[0])) ok(x.late_minor >= ((v.amount_minor - 10000) * 5) / 100 && x.late_minor <= (v.amount_minor * 5) / 100, `late_minor: ${x.late_minor}`); eq(await owed(ctx, f), x.amount_minor + x.late_minor - paid, 'owed_minor');
    }
  }),
  T('together', 'many people for one child at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { f, c } = await set(ctx), won = calm(await together(list(8, () => () => addReceiver(ctx, f, c))), 'receivers at the same moment');
      ok(won.length >= 1 && won.length <= 4, `receivers of one child: ${won.length}`); eq((await kid(ctx, c)).receivers.length, won.length, 'receivers');
    }
  }),

  // ---- Again
  T('again', 'calls with the same text when things have moved on', async (ctx) => {
    const { r, d, f } = await set(ctx), [a, b] = [randomUUID(), randomUUID()], body = childBody(f, r), first = works(await keyed(ctx, '/children', ctx.adminKey, body, a), 201, 'POST /children'); await child(ctx, f, r);
    works(await addReceiver(ctx, f, first), 201, 'a receiver'); ok(sameId(works(await keyed(ctx, '/children', ctx.adminKey, body, a), [200, 201], 'the child again').id, first.id), 'the first child'); eq((await kids(ctx, f.key)).length, 3, 'children');
    const t = works(await tryTrip(ctx, d, r, 'morning', at(MON), b), 201, 'POST /trips'); for (const x of t.children) await done(ctx, d, t, 'missed', { id: x.child_id }); await done(ctx, d, t, 'close');
    ok(sameId(works(await tryTrip(ctx, d, r, 'morning', at(MON), b), [200, 201], 'the trip again').id, t.id), 'the first trip'); eq((await see(ctx, t)).status, 'closed', 'status'); eq((await trips(ctx, MON, d.key)).length, 1, 'trips');
    const o = await route(ctx), u = works(await tryTrip(ctx, o.driver, o, 'morning', at(MON), b), 201, 'another driver with the same text'); ok(!sameId(u.id, t.id), 'the text of another driver is another trip');
  }),
  T('again', 'old payments that come again later', async (ctx) => {
    const { f } = await set(ctx), v = await charge(ctx, f), w = await charge(ctx, f, '2031-04'), key = randomUUID(); works(await pay(ctx, v, 4000, key), 201, 'a payment'); works(await pay(ctx, v, 1000), 201, 'another payment');
    for (let i = 0; i < 2; i++) await pay(ctx, v, 4000, key); eq((await again(ctx, v)).paid_minor, 5000, 'paid_minor'); works(await late(ctx, v), 200, 'late'); await pay(ctx, v, 4000, key); eq((await again(ctx, v)).paid_minor, 5000, 'paid_minor'); eq((await again(ctx, w)).paid_minor, 0, 'paid_minor of another month');
  }),
  T('again', 'steps sent again later', async (ctx) => {
    const { r, d, f, c } = await set(ctx), b = await child(ctx, f, r), a = await receiver(ctx, f, c), z = await receiver(ctx, f, c), t = await home(ctx, d, r, [c, b]), when = at(MON, '14:00'), later = at(MON, '14:30');
    await done(ctx, d, t, 'deliver', c, { receiver_id: a.id, at: when }); await done(ctx, d, t, 'return', b, { at: when });
    for (let i = 0; i < 2; i++) { await step(ctx, d, t, 'deliver', c, { receiver_id: z.id, at: later }); await step(ctx, d, t, 'return', b, { at: later }); await step(ctx, d, t, 'board', c, { at: later }); await step(ctx, d, t, 'missed', b, { at: later }); await step(ctx, d, t, 'return', c, { at: later }); }
    const x = await on(ctx, t, c), y = await on(ctx, t, b); eq(x.status, 'delivered', 'status'); ok(sameId(x.receiver_id, a.id), 'who took the child'); eq(x.left_at, when, 'left_at'); eq(y.status, 'returned', 'status'); eq(y.left_at, when, 'left_at');
    const plain = (await charge(ctx, f, '2031-04')).amount_minor; eq((await charge(ctx, f)).amount_minor - plain, 2500, 'it is charged once');
  }),
  T('again', 'an absence advised again', async (ctx) => {
    const { f, c } = await set(ctx); for (const n of [3, 4, 5, 6, 7, 11]) works(await absent(ctx, f, c, `2031-03-${String(n).padStart(2, '0')}`), 201, 'an absence');
    calm(await together(list(8, () => () => absent(ctx, f, c, '2031-03-10'))), 'the same absence at the same moment'); works(await absent(ctx, f, c, '2031-03-10'), [200, 201], 'the absence once more');
    for (let i = 0; i < 2; i++) works(await absent(ctx, f, c, '2031-03-11'), [200, 201], 'the same absence again'); works(await absent(ctx, { key: ctx.adminKey }, c, '2031-03-10'), [200, 201], 'the same absence by the office');
    eq((await charge(ctx, f)).amount_minor, (await charge(ctx, f, '2031-04')).amount_minor, 'a month with 7 days away');
  }),
  T('again', 'a call that was refused, sent again', async (ctx) => {
    const { r, d, f } = await set(ctx, {}, 2), v = await charge(ctx, f), [a, b] = [randomUUID(), randomUUID()], t = await trip(ctx, d, r), second = await route(ctx, 10, d);
    refused(await pay(ctx, v, v.amount_minor + 1, a), 'too much money'); works(await pay(ctx, v, v.amount_minor, a), 201, 'the right amount with the same text'); eq((await again(ctx, v)).paid_minor, v.amount_minor, 'paid_minor');
    refused(await tryTrip(ctx, d, second, 'morning', at(MON), b), 'a trip while another is open'); await done(ctx, d, t, 'missed', { id: t.children[0].child_id }); await done(ctx, d, t, 'close'); works(await tryTrip(ctx, d, second, 'morning', at(MON), b), 201, 'the same trip with the same text');
  }),

  // ---- What belongs to others
  T('others', 'keys that are not keys', async (ctx) => {
    const { r, d, f, c } = await set(ctx), who = await receiver(ctx, f, c), t = await home(ctx, d, r, [c]), v = await charge(ctx, f);
    for (const key of [word(), `${ctx.adminKey}x`, `${f.key}x`, ctx.adminKey.slice(0, -1), f.key.slice(0, -1), d.key.slice(0, -1), String(f.id), 'undefined', 'null', "' OR '1'='1"]) {
      const res = [
        await call(ctx, 'GET', `/people/${f.id}`, { key }), await call(ctx, 'GET', '/children', { key }), await call(ctx, 'GET', `/children/${c.id}`, { key }), await call(ctx, 'GET', '/routes', { key }), await call(ctx, 'GET', `/trips/${t.id}`, { key }), await call(ctx, 'GET', '/charges', { key }),
        await step(ctx, { key }, t, 'deliver', c, { receiver_id: who.id }), await pay(ctx, v, 100, undefined, key), await addReceiver(ctx, { key }, c), await drop(ctx, { key }, c, who), await absent(ctx, { key }, c, TUE), await call(ctx, 'POST', '/people', { key, body: { name: 'x', role: 'driver' } }),
      ];
      for (const x of res) refused(x, 'a call with a wrong key');
    }
    eq((await on(ctx, t, c)).status, 'on_board', 'status of the child'); eq((await kid(ctx, c)).receivers.length, 1, 'receivers'); eq((await again(ctx, v)).paid_minor, 0, 'paid_minor');
  }),
  T('others', 'the child and the money of another family', async (ctx) => {
    const { r, d, f, c } = await set(ctx), t = await family(ctx), who = await receiver(ctx, f, c, false), v = await charge(ctx, f), mine = await child(ctx, t, r), m = await trip(ctx, d, r);
    const res = [
      await call(ctx, 'GET', `/children/${c.id}`, { key: t.key }), await call(ctx, 'GET', `/children/${c.id}/rides?date=${MON}`, { key: t.key }), await call(ctx, 'POST', `/children/${c.id}/alone`, { key: t.key, body: { alone: true } }), await addReceiver(ctx, t, c), await drop(ctx, t, c, who), await absent(ctx, t, c, TUE),
      await call(ctx, 'GET', `/people/${f.id}`, { key: t.key }), await call(ctx, 'GET', `/trips/${m.id}`, { key: t.key }), await pay(ctx, v, 100, undefined, t.key), await late(ctx, v, t.key), await drop(ctx, t, mine, who),
    ];
    for (const x of res) refused(x, 'a call about the child or the money of another family');
    eq((await kids(ctx, t.key)).map((x) => String(x.id)).join(), String(mine.id), 'children that the other family sees'); eq((await charges(ctx, t.key)).length, 0, 'charges that the other family sees');
    const x = await kid(ctx, c); eq(x.alone, false, 'alone'); eq(x.receivers.length, 1, 'receivers'); for (const y of m.children) await done(ctx, d, m, 'missed', { id: y.child_id }); await done(ctx, d, m, 'close'); ok((await trip(ctx, d, r, 'morning', at(TUE))).children.some((y) => sameId(y.child_id, c.id)), 'nobody else says that the child is not coming');
  }),
  T('others', 'a family does not check its own people', async (ctx) => {
    const { r, d, f, c } = await set(ctx), a = await receiver(ctx, f, c, false), made = await addReceiver(ctx, f, c, { checked: true }), t = await home(ctx, d, r, [c]); refused(await check(ctx, c, a, f.key), 'the family checks a document'); refused(await check(ctx, c, a, d.key), 'the driver checks a document');
    if (!good(made)) refused(made, 'a receiver with more fields'); const v = await kid(ctx, c); ok(v.receivers.every((x) => x.checked === false), 'nobody is checked'); for (const x of v.receivers) refused(await step(ctx, d, t, 'deliver', c, { receiver_id: x.id }), 'handed to somebody not checked'); eq((await on(ctx, t, c)).status, 'on_board', 'status of the child');
  }),
  T('others', 'somebody who was taken off the list', async (ctx) => {
    const { r, d, f, c } = await set(ctx), a = await receiver(ctx, f, c), b = await receiver(ctx, f, c), t = await home(ctx, d, r, [c]); works(await drop(ctx, f, c, a), 200, 'one is taken off during the trip');
    refused(await step(ctx, d, t, 'deliver', c, { receiver_id: a.id }), 'handed to somebody taken off'); eq((await on(ctx, t, c)).status, 'on_board', 'status of the child'); await done(ctx, d, t, 'deliver', c, { receiver_id: b.id }); works(await drop(ctx, f, c, b), 200, 'the other is taken off later'); ok(sameId((await rides(ctx, c))[0].receiver_id, b.id), 'who took the child is still known');
  }),
  T('others', 'the people of one child by the address of another', async (ctx) => {
    const { r, f, c } = await set(ctx), b = await child(ctx, f, r), x = await set(ctx), a = await receiver(ctx, f, c, false), z = await receiver(ctx, x.f, x.c, false);
    refused(await check(ctx, b, a), 'checking a receiver of another child'); refused(await drop(ctx, f, b, z), 'taking off a receiver of another family'); refused(await drop(ctx, f, c, z), 'taking off a receiver of another family');
    eq((await kid(ctx, c)).receivers[0]?.checked, false, 'checked'); eq((await kid(ctx, x.c)).receivers.length, 1, 'receivers of the other');
  }),
  T('others', 'a driver who no longer has the route', async (ctx) => {
    const { r, d, f, c } = await set(ctx), next = await person(ctx, 'driver'); works(await call(ctx, 'GET', `/children/${c.id}`, { key: d.key }), 200, 'the driver reads the child'); refused(await office(ctx, 'POST', `/routes/${r.id}/driver`, { driver_id: f.id }), 'a family as a driver');
    works(await office(ctx, 'POST', `/routes/${r.id}/driver`, { driver_id: next.id }), 200, 'another driver'); refused(await call(ctx, 'GET', `/children/${c.id}`, { key: d.key }), 'the first driver reads the child'); eq((await kids(ctx, d.key)).length, 0, 'children of the first driver'); eq((await kids(ctx, next.key)).length, 1, 'children of the new driver'); refused(await tryTrip(ctx, d, r), 'the first driver starts a trip');
  }),
  T('others', 'keys that can be guessed or read', async (ctx) => {
    const people = await several(8, () => family(ctx)); eq(new Set(people.map((p) => p.key)).size, people.length, 'keys: all different');
    // Made only of what everybody knows: with the id and the name taken out, all are the same text.
    ok(new Set(people.map((p) => p.key.replaceAll(String(p.id), '<id>').replaceAll(p.name, '<name>'))).size > 1, 'the keys can be made from the ids');
    for (const key of [ctx.adminKey, people[0].key]) ok(!(await call(ctx, 'GET', `/people/${people[0].id}`, { key })).text.includes(people[0].key), 'the key is shown again');
  }),

  // ---- What comes in
  T('input', 'what is added to a call', async (ctx) => {
    const r = await route(ctx), f = await family(ctx), res = await tryChild(ctx, f, r, { alone: true, receivers: [{ name: 'Anybody', document: 'None', checked: true }] });
    if (good(res)) { const v = await kid(ctx, res.json); eq(v.alone, false, 'alone'); eq(v.receivers.length, 0, 'receivers'); } else refused(res, 'a child with more fields');
    const made = await office(ctx, 'POST', '/people', { name: `Ann ${word()}`, role: 'family', owed_minor: -5000 }); if (good(made)) eq(await owed(ctx, made.json), 0, 'nobody begins with money'); else refused(made, 'a person with more fields');
  }),
  T('input', 'money that is not money', async (ctx) => {
    const { f } = await set(ctx), v = await charge(ctx, f); for (const amount of [undefined, null, 'lots', '1000', '', 1000.5, 0, -100, 1e30, {}, [1000], true]) refused(await pay(ctx, v, amount), `an amount of ${JSON.stringify(amount)}`);
    eq((await again(ctx, v)).paid_minor, 0, 'paid_minor'); eq(await owed(ctx, f), v.amount_minor, 'owed_minor'); works(await pay(ctx, v, 1000), 201, 'a payment'); eq((await again(ctx, v)).paid_minor, 1000, 'paid_minor');
  }),
  T('input', 'children, routes and people that make no sense', async (ctx) => {
    const { r, d, f, c } = await set(ctx), bad = { name: [undefined, null, '', '   ', 5, {}], birth_date: [undefined, null, '', 'long ago', 2022], service: [undefined, null, 'night', 'Both', 1], starts_on: [undefined, null, 'tomorrow'], stop_id: [undefined, null, 'abc', {}, -1], family_id: [undefined, null, 'abc', {}, -1] };
    for (const [k, values] of Object.entries(bad)) for (const v of values) refused(await tryChild(ctx, f, r, { [k]: v }), `${k} ${JSON.stringify(v)}`); eq((await kids(ctx, f.key)).length, 1, 'children');
    for (const more of [{ seats: 0 }, { seats: '10' }, { seats: 2.5 }, { seats: null }, { stops: [] }, { stops: null }, { stops: 'near' }, { stops: [{ name: 'A' }] }, { stops: [{ name: '', distance_km: 3 }] }, { stops: [{ name: 'A', distance_km: '3' }] }, { stops: [{ name: 'A', distance_km: -1 }] }, { stops: [null] }]) refused(await office(ctx, 'POST', '/routes', { ...routeBody(d), ...more }), `a route with ${JSON.stringify(more)}`);
    for (const b of [{ name: 'Ann' }, { role: 'driver' }, { name: null, role: 'driver' }, { name: '  ', role: 'driver' }, { name: 'Ann', role: 'admin' }]) refused(await office(ctx, 'POST', '/people', b), `a person ${JSON.stringify(b)}`);
    for (const alone of [undefined, null, 'yes', 'false', 1, {}]) refused(await call(ctx, 'POST', `/children/${c.id}/alone`, { key: f.key, body: { alone } }), `alone: ${JSON.stringify(alone)}`); eq((await kid(ctx, c)).alone, false, 'alone');
    for (const more of [{ name: '' }, { name: null }, { document: undefined }, { document: '  ' }]) refused(await addReceiver(ctx, f, c, more), `a receiver with ${JSON.stringify(more)}`); eq((await kid(ctx, c)).receivers.length, 0, 'receivers');
  }),
  T('input', 'a receiver that is nobody is not going alone', async (ctx) => {
    const { r, d, f, c } = await set(ctx, { birth_date: '2017-05-20' }); works(await call(ctx, 'POST', `/children/${c.id}/alone`, { key: f.key, body: { alone: true } }), 200, 'alone'); const t = await home(ctx, d, r, [c]);
    for (const receiver_id of [undefined, 'abc', '', -1, 999999999, {}, [], false]) refused(await step(ctx, d, t, 'deliver', c, { receiver_id }), `handed to ${JSON.stringify(receiver_id)}`); eq((await on(ctx, t, c)).status, 'on_board', 'status of the child'); await done(ctx, d, t, 'deliver', c);
  }),
  T('input', 'days, times and months that do not exist', async (ctx) => {
    const { r, d, f, c } = await set(ctx), times = ['2031-02-30T06:30:00Z', '2031-04-31T06:30:00Z', '2031-13-03T06:30:00Z', '2031-03-03T27:00:00Z', '2031-03-03', 'today', '', null, {}, 1930000000000], days = ['2031-02-30', '2031-04-31', '2031-13-01', '03-03-2031', 'soon', '', null, 20310303];
    for (const when of times) { refused(await tryTrip(ctx, d, r, 'morning', when), `a trip at ${JSON.stringify(when)}`); refused(await absent(ctx, f, c, '2031-05-12', when), `an absence advised at ${JSON.stringify(when)}`); refused(await tryCharge(ctx, f, '2031-01', when), `a charge at ${JSON.stringify(when)}`); }
    for (const day of days) { refused(await absent(ctx, f, c, day), `an absence on ${JSON.stringify(day)}`); refused(await tryChild(ctx, f, r, { birth_date: day }), `born on ${JSON.stringify(day)}`); refused(await tryChild(ctx, f, r, { starts_on: day }), `starting on ${JSON.stringify(day)}`); refused(await office(ctx, 'POST', '/closed-days', { date: day }), `closed on ${JSON.stringify(day)}`); }
    for (const month of ['2031-13', '2031-00', 'soon', '', "2031-03' OR '1'='1"]) { refused(await tryCharge(ctx, f, month), `a charge for ${month}`); refused(await office(ctx, 'GET', `/reports/monthly?month=${encodeURIComponent(month)}`), `the report of ${month}`); }
    for (const date of ['2031-02-30', 'soon', '']) { refused(await office(ctx, 'GET', `/trips?date=${date}`), `the trips of ${date}`); refused(await office(ctx, 'GET', `/children/${c.id}/rides?date=${date}`), `the rides of ${date}`); }
    eq(await owed(ctx, f), 0, 'owed_minor'); eq((await kids(ctx, f.key)).length, 1, 'children'); const t = await trip(ctx, d, r); for (const when of times) refused(await step(ctx, d, t, 'board', c, { at: when }), `on board at ${JSON.stringify(when)}`); eq((await on(ctx, t, c)).status, 'waiting', 'status of the child');
  }),
  T('input', 'bodies that are not JSON and ids that are not ids', async (ctx) => {
    const { r, d, f, c } = await set(ctx), t = await trip(ctx, d, r), v = await charge(ctx, f), mark = () => ({ 'Idempotency-Key': randomUUID() });
    for (const raw of ['{"name": "Ann", "role": "driver"', 'not json', '[]', 'null', '"text"']) for (const [path, key] of [['/people', ctx.adminKey], ['/routes', ctx.adminKey], ['/children', ctx.adminKey], [`/children/${c.id}/receivers`, f.key], ['/trips', d.key], [`/trips/${t.id}/board`, d.key], [`/charges/${v.id}/payments`, ctx.adminKey]]) refused(await call(ctx, 'POST', path, { key, raw, headers: mark() }), `a body like ${raw}`);
    for (const id of ['abc', '-1', '99999999999999999999999', "x' OR '1'='1", '00000000-0000-4000-8000-000000000000'].map(encodeURIComponent)) {
      const x = { id, started_at: at(MON) };
      const res = [
        await office(ctx, 'GET', `/people/${id}`), await office(ctx, 'GET', `/children/${id}`), await office(ctx, 'GET', `/trips/${id}`), await office(ctx, 'GET', `/children/${id}/rides?date=${MON}`), await office(ctx, 'POST', `/routes/${id}/driver`, { driver_id: d.id }), await addReceiver(ctx, f, x), await check(ctx, c, x), await drop(ctx, f, c, x),
        await absent(ctx, f, x, WED), await step(ctx, d, x, 'board', c), await step(ctx, d, x, 'close'), await tryCharge(ctx, x), await late(ctx, x), await pay(ctx, x, 100),
      ];
      for (const y of res) refused(y, `the id ${id}`);
    }
    for (const id of [undefined, null, 'abc', -1, {}, 1e30]) { refused(await step(ctx, d, t, 'board', { id }), 'a child that is not an id'); refused(await tryTrip(ctx, d, { id }, 'afternoon'), 'a route that is not an id'); refused(await office(ctx, 'POST', `/routes/${r.id}/driver`, { driver_id: id }), 'a driver that is not an id'); }
    refused(await tryTrip(ctx, d, r, 'evening'), 'a direction that does not exist'); works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); eq((await on(ctx, t, c)).status, 'waiting', 'status of the child'); await done(ctx, d, t, 'board', c);
  }),
  T('input', 'texts come back as they went in', async (ctx) => {
    for (const text of [`Seán O'Brien-Núñez ${word()}`, `x'); DROP TABLE children; -- ${word()}`, `"Ma Kadi" & <Sons> 100% \\ \u{1F68C} ${word()}`]) {
      const f = await person(ctx, 'family', text), r = await route(ctx), c = await child(ctx, f, r, { name: text }); eq(f.name, text, 'name'); eq(works(await office(ctx, 'GET', `/people/${f.id}`), 200, 'GET /people/{id}').name, text, 'name, read again'); works(await addReceiver(ctx, f, c, { name: text, document: text }), 201, 'a receiver');
      const v = await kid(ctx, c); eq(v.name, text, 'name of the child'); eq(v.receivers[0].name, text, 'name of the receiver'); eq(v.receivers[0].document, text, 'document'); eq((await trip(ctx, r.driver, r)).children[0].name, text, 'name on the list');
    }
    // A very long text is refused or kept whole.
    for (const long of [`${word()} ${'long name '.repeat(40)}end`, `${word()} ${'x'.repeat(100000)}`]) { const p = await office(ctx, 'POST', '/people', { name: long, role: 'driver' }); if (good(p)) ok(works(await office(ctx, 'GET', `/people/${p.json.id}`), 200, 'GET /people/{id}').name === long, 'a long name was cut'); else refused(p, 'a long name'); }
  }),

  // ---- The books
  T('books', 'trips, charges and the month agree at the end', async (ctx) => {
    const month = '2031-10', day = '2031-10-06', before = await report(ctx, month), { r, d, f, c } = await set(ctx), b = await child(ctx, f, r), who = await receiver(ctx, f, b);
    const m = await trip(ctx, d, r, 'morning', at(day)); await done(ctx, d, m, 'board', c); await done(ctx, d, m, 'missed', b); await done(ctx, d, m, 'deliver', c); await done(ctx, d, m, 'close');
    const t = await home(ctx, d, r, [c, b], day); await done(ctx, d, t, 'return', c); await done(ctx, d, t, 'deliver', b, { receiver_id: who.id }); await done(ctx, d, t, 'close'); eq((await rides(ctx, c, day)).map((x) => x.status).sort().join(), 'delivered,returned', 'rides of the first child'); eq((await rides(ctx, b, day)).map((x) => x.status).sort().join(), 'delivered,missed', 'rides of the second child');
    const v = works(await tryCharge(ctx, f, month, '2031-11-03T09:00:00Z'), 201, 'POST charges'); eq(v.amount_minor, 30000 + 24000 + 2500, 'amount_minor'); works(await pay(ctx, v, 16500), 201, 'a payment'); const w = works(await call(ctx, 'POST', `/charges/${v.id}/late`, { key: ctx.adminKey, body: { at: '2031-11-12T09:00:00Z' } }), 200, 'late'); eq(w.late_minor, 2000, 'late_minor'); eq(await owed(ctx, f), 42000, 'owed_minor');
    works(await pay(ctx, v, 42000), 201, 'the rest'); refused(await pay(ctx, v, 1), 'one cent more'); eq(await owed(ctx, f), 0, 'owed_minor'); const after = await report(ctx, month);
    for (const [k, more] of Object.entries({ trips: 2, returned: 1, charged_minor: 58500, paid_minor: 58500 })) eq(after[k] - before[k], more, `growth of ${k}`);
  }),
];
export const tests = all.map((t, i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, timeoutMs: 180 * SEC, ...t }));
