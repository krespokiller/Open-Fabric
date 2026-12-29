// The second exam of the hostel: what no brief says and any sound service does. Black-box HTTP tests that look at the state
// at the end, read by the API. Where full.md leaves freedom every sound answer is accepted. Each test makes its own data.
// Every moment, day and month is given in the calls and is always the same one, so the result does not depend on the run.
// People and rooms are made one after the other: only the calls under test go at the same moment.
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const SEC = 1000, HOUR = 3600 * SEC, DAY = 24 * HOUR;
const MONDAY = Date.UTC(2031, 2, 3, 10);
const at = (ms = 0) => new Date(MONDAY + ms).toISOString().slice(0, 19) + 'Z';
const day = (n) => at(n * DAY).slice(0, 10); // 0 is the Monday on which people book
const TUESDAY = 8; // the arrival of a plain stay, of two nights in the middle of a week
const on = (n, time) => `${day(n)}T${time}:00Z`;
const IN = on(TUESDAY, '15:00'), OUT = on(TUESDAY + 2, '10:00');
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
const sum = (all, of) => all.reduce((n, x) => n + of(x), 0);

// ---- Calls
const call = (ctx, method, path, options) => ctx.req(method, path, { timeoutMs: 30 * SEC, ...options });
const admin = (ctx, method, path, body, headers) => call(ctx, method, path, { key: ctx.adminKey, body, headers });
const keyed = (ctx, path, key, body, idem = randomUUID()) => call(ctx, 'POST', path, { key, body, headers: { 'Idempotency-Key': idem } });
const guestBody = (more = {}) => ({ name: `Guest ${word()}`, role: 'guest', born_on: '2000-05-10', woman: false, ...more });
async function person(ctx, role = 'guest') {
  const p = works(await admin(ctx, 'POST', '/people', role === 'guest' ? guestBody() : { name: `Staff ${word()}`, role }), 201, 'POST /people');
  ok(p?.id !== undefined && p.id !== null && typeof p.api_key === 'string' && p.api_key, 'POST /people: id and api_key are needed');
  return { id: p.id, key: p.api_key, name: p.name };
}
const room = async (ctx, { kind = 'dorm', beds = 8, price = 10000 } = {}) => works(await admin(ctx, 'POST', '/rooms', { name: `Room ${word()}`, kind, women_only: false, beds, price_minor: price }), 201, 'POST /rooms');
const body = (r, { people = 1, from = TUESDAY, nights = 2, when = at() } = {}) => ({ room_id: r.id, people, arrival: day(from), departure: day(from + nights), at: when });
const tryBook = (ctx, g, r, opts, idem) => keyed(ctx, '/bookings', g.key, body(r, opts), idem);
const book = async (ctx, g, r, opts) => works(await tryBook(ctx, g, r, opts), 201, 'POST /bookings');
const see = async (ctx, b) => works(await admin(ctx, 'GET', `/bookings/${b.id}`), 200, 'GET /bookings/{id}');
const bookings = async (ctx, key = ctx.adminKey) => { const l = works(await call(ctx, 'GET', '/bookings', { key }), 200, 'GET /bookings')?.bookings; ok(Array.isArray(l), '"bookings" has to be a list'); return l; };
const ofRoom = async (ctx, r) => (await bookings(ctx)).filter((b) => sameId(b.room_id, r.id));
const step = (ctx, who, b, action, when, more = {}) => call(ctx, 'POST', `/bookings/${b.id}/${action}`, { key: who?.key ?? ctx.adminKey, body: { ...more, at: when } });
const done = async (ctx, who, b, action, when) => works(await step(ctx, who, b, action, when), 200, action);
const pay = (ctx, b, amount_minor, when = at(HOUR), idem) => keyed(ctx, `/bookings/${b.id}/payments`, ctx.adminKey, { amount_minor, at: when }, idem);
const paid = async (ctx, b, amount = b.total_minor, when) => works(await pay(ctx, b, amount, when), 201, 'a payment');
const extra = (ctx, b, kind = 'towel', count = 1, when = on(TUESDAY, '18:00'), idem) => keyed(ctx, `/bookings/${b.id}/extras`, ctx.adminKey, { kind, count, at: when }, idem);
const addRaw = (ctx, b, more) => keyed(ctx, `/bookings/${b.id}/extras`, ctx.adminKey, more);
const whole = async (ctx, r, opts, g) => { const b = await book(ctx, g ?? await person(ctx), r ?? await room(ctx), opts); return paid(ctx, b); };
const inside = async (ctx, r, opts, g) => done(ctx, null, await whole(ctx, r, opts, g), 'check-in', IN);
const free = async (ctx, r, { from = TUESDAY, nights = 2, when = at() } = {}) => { const n = works(await admin(ctx, 'GET', `/availability?arrival=${day(from)}&departure=${day(from + nights)}&at=${when}`), 200, 'GET /availability')?.rooms?.find((x) => sameId(x.room_id, r.id))?.free; ok(isInt(n), 'free has to be an integer'); return n; };
const beds = async (ctx, r, key = ctx.adminKey) => { const l = works(await call(ctx, 'GET', `/rooms/${r.id}/beds`, { key }), 200, 'GET beds')?.beds; ok(Array.isArray(l), '"beds" has to be a list'); return l; };
const count = async (ctx, r, status) => (await beds(ctx, r)).filter((b) => b.status === status).length;
const misses = async (ctx, g) => works(await admin(ctx, 'GET', `/people/${g.id}`), 200, 'GET /people/{id}').no_shows;
const FIGURES = ['arrivals', 'person_nights', 'tax_minor'];
const report = async (ctx, month = '2031-03') => { const r = works(await admin(ctx, 'GET', `/reports/monthly?month=${month}`), 200, 'GET /reports/monthly'); for (const f of FIGURES) ok(isInt(r?.[f]), `report: ${f} has to be an integer`); return r; };

const T = (kind, name, fn) => ({ kind, name, fn });
const all = [
  // ---- At the same moment
  T('together', 'the last beds of a dorm wanted at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const r = await room(ctx, { beds: 5 }), people = await several(6, () => person(ctx)), won = calm(await together(people.map((g) => () => tryBook(ctx, g, r, { people: 2 }))), 'bookings at the same moment');
      ok(won.length <= 2, `five beds, ${won.length} bookings of two`); eq(await free(ctx, r), 5 - 2 * won.length, 'free'); eq((await ofRoom(ctx, r)).length, won.length, 'bookings of the room');
    }
  }),
  T('together', 'a private room wanted at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const r = await room(ctx, { kind: 'private', beds: 4 }), people = await several(6, () => person(ctx)), won = calm(await together(people.map((g, i) => () => tryBook(ctx, g, r, { from: TUESDAY + (i % 2), nights: 2 }))), 'bookings at the same moment');
      ok(won.length <= 1, `a private room for ${won.length} bookings`); eq((await ofRoom(ctx, r)).length, won.length, 'bookings of the room');
    }
  }),
  T('together', 'stays that share only some nights', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const r = await room(ctx, { beds: 3 }), g = await person(ctx), spans = [[7, 2], [8, 2], [9, 2], [7, 4], [8, 1], [9, 1], [8, 3], [10, 1]];
      calm(await together(spans.map(([from, nights]) => () => tryBook(ctx, g, r, { from, nights }))), 'bookings at the same moment'); const got = await ofRoom(ctx, r);
      for (let d = 7; d < 12; d++) { const there = got.filter((b) => b.arrival <= day(d) && day(d) < b.departure).length; ok(there <= 3, `${there} people in three beds`); eq(await free(ctx, r, { from: d, nights: 1 }), 3 - there, `free on ${day(d)}`); }
    }
  }),
  T('together', 'many payments of one booking at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const b = await book(ctx, await person(ctx), await room(ctx)), won = calm(await together(list(8, () => () => pay(ctx, b, 6000))), 'payments at the same moment');
      ok(6000 * won.length <= b.total_minor, `${won.length} payments of 6000 for ${b.total_minor}`); const x = await see(ctx, b); eq(x.paid_minor, 6000 * won.length, 'paid_minor'); eq(x.status, won.length >= 2 ? 'confirmed' : 'pending', 'status');
    }
  }),
  T('together', 'extras and payments at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const b = await inside(ctx), when = on(TUESDAY, '18:00'); works(await extra(ctx, b, 'laundry', 2), 201, 'an extra');
      const res = await together([...list(6, (i) => async () => ({ extra: 1000 * (i + 1), r: await extra(ctx, b, 'towel', i + 1) })), ...list(4, () => async () => ({ paid: 500, r: await pay(ctx, b, 500, when) }))]); calm(res.map((x) => x.r), 'extras and payments at the same moment');
      const ok2 = res.filter((x) => good(x.r)), x = await see(ctx, b); eq(x.extras_minor, 8000 + sum(ok2, (y) => y.extra ?? 0), 'extras_minor'); eq(x.paid_minor, b.total_minor + sum(ok2, (y) => y.paid ?? 0), 'paid_minor'); eq(x.total_minor, b.total_minor + x.extras_minor, 'total_minor');
    }
  }),
  T('together', 'the same check-in many times', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const r = await room(ctx), b = await whole(ctx, r, { people: 2 }); ok(calm(await together(list(8, () => () => step(ctx, null, b, 'check-in', IN))), 'check-ins at the same moment').length >= 1, 'they are in');
      const x = await see(ctx, b), taken = (await beds(ctx, r)).filter((y) => y.status === 'taken'); eq(x.status, 'in_house', 'status'); eq(taken.length, 2, 'beds that are taken'); eq(taken.map((y) => y.number).sort().join(), [...(x.beds ?? [])].sort().join(), 'the beds of the booking');
    }
  }),
  T('together', 'several bookings check in at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const r = await room(ctx, { beds: 6 }), some = await several(6, () => whole(ctx, r)), won = calm(await together(some.map((b) => () => step(ctx, null, b, 'check-in', IN))), 'check-ins at the same moment');
      ok(won.length >= 1, 'somebody is in'); const given = won.flatMap((b) => b.beds ?? []); eq(given.length, won.length, 'beds that were given'); eq(new Set(given).size, given.length, 'nobody shares a bed'); eq(await count(ctx, r, 'taken'), won.length, 'beds that are taken');
      for (const x of await beds(ctx, r)) if (x.status === 'taken') ok((won.find((b) => sameId(b.id, x.booking_id))?.beds ?? []).includes(x.number), 'the bed and the booking say the same');
    }
  }),
  T('together', 'the same cancellation many times', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const r = await room(ctx), g = await person(ctx), b = await whole(ctx, r, { people: 2 }, g); ok(calm(await together(list(8, () => () => step(ctx, g, b, 'cancel', at(2 * HOUR)))), 'cancellations at the same moment').length >= 1, 'the booking is cancelled');
      const x = await see(ctx, b); eq(x.status, 'cancelled', 'status'); eq(x.refunded_minor, b.total_minor, 'refunded_minor'); eq(await free(ctx, r, { when: at(2 * HOUR) }), 8, 'free');
    }
  }),
  T('together', 'checked in and cancelled at the same moment', async (ctx) => {
    for (let round = 0; round < 5; round++) {
      const r = await room(ctx), g = await person(ctx), b = await whole(ctx, r, {}, g); calm(await either(round, list(3, () => () => step(ctx, null, b, 'check-in', IN)), list(3, () => () => step(ctx, g, b, 'cancel', IN))), 'check-in and cancellation at the same moment');
      const x = await see(ctx, b), here = x.status === 'in_house'; ok(here || x.status === 'cancelled', `they are in or it is cancelled, it is ${x.status}`); eq(x.refunded_minor, here ? 0 : b.total_minor - 10000, 'refunded_minor'); eq(await count(ctx, r, 'taken'), here ? 1 : 0, 'beds that are taken'); eq(await free(ctx, r, { when: IN }), here ? 7 : 8, 'free');
    }
  }),
  T('together', 'the same no-show many times', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const g = await person(ctx), b = await whole(ctx, undefined, {}, g); ok(calm(await together(list(8, () => () => step(ctx, null, b, 'no-show', on(TUESDAY + 1, '12:00')))), 'no-shows at the same moment').length >= 1, 'it is marked'); eq(await misses(ctx, g), 1, 'no_shows'); eq((await see(ctx, b)).refunded_minor, b.total_minor - 10000, 'refunded_minor');
    }
  }),
  T('together', 'arriving and marked as a no-show at the same moment', async (ctx) => {
    for (let round = 0; round < 5; round++) {
      const g = await person(ctx), r = await room(ctx), b = await whole(ctx, r, {}, g), when = on(TUESDAY + 1, '12:00'); calm(await either(round, list(3, () => () => step(ctx, null, b, 'check-in', when)), list(3, () => () => step(ctx, null, b, 'no-show', when))), 'check-in and no-show at the same moment');
      const x = await see(ctx, b), here = x.status === 'in_house'; ok(here || x.status === 'no_show', `they are in or they did not come, it is ${x.status}`); eq(await misses(ctx, g), here ? 0 : 1, 'no_shows'); eq(await count(ctx, r, 'taken'), here ? 1 : 0, 'beds that are taken'); eq(x.refunded_minor, here ? 0 : b.total_minor - 10000, 'refunded_minor');
    }
  }),
  T('together', 'leaving while something is added', async (ctx) => {
    for (let round = 0; round < 5; round++) {
      const b = await inside(ctx); calm(await either(round, list(3, () => () => step(ctx, null, b, 'check-out', OUT)), list(3, () => () => extra(ctx, b, 'breakfast', 1, OUT))), 'check-out and extras at the same moment');
      const x = await see(ctx, b); if (x.status === 'checked_out') eq(x.paid_minor, x.total_minor, 'who has left owes nothing'); else eq(x.status, 'in_house', 'status');
    }
  }),

  // ---- Again
  T('again', 'the same booking, many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const g = await person(ctx), r = await room(ctx), key = randomUUID(), won = calm(await together(list(8, () => () => tryBook(ctx, g, r, {}, key))), 'the same booking at the same moment'), b = works(await tryBook(ctx, g, r, {}, key), [200, 201], 'the same booking once more');
      for (const x of won) ok(sameId(x.id, b.id), 'every answer is the same booking'); eq((await ofRoom(ctx, r)).length, 1, 'bookings of the room'); eq(await free(ctx, r), 7, 'free');
    }
  }),
  T('again', 'the same booking when it has moved on', async (ctx) => {
    const g = await person(ctx), other = await person(ctx), r = await room(ctx), key = randomUUID(), b = works(await tryBook(ctx, g, r, {}, key), 201, 'POST /bookings'); await book(ctx, g, r); await paid(ctx, b); await done(ctx, null, b, 'check-in', IN); await done(ctx, null, b, 'check-out', OUT);
    ok(sameId(works(await tryBook(ctx, g, r, {}, key), [200, 201], 'the booking again').id, b.id), 'the first booking'); eq((await ofRoom(ctx, r)).length, 2, 'bookings of the room'); ok(!sameId(works(await tryBook(ctx, other, r, {}, key), 201, 'another guest with the same text').id, b.id), 'the text of another guest is another booking');
  }),
  T('again', 'the same payment, many times at once and later', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const b = await book(ctx, await person(ctx), await room(ctx)), key = randomUUID(); ok(calm(await together(list(8, () => () => pay(ctx, b, 2000, at(HOUR), key))), 'the same payment at the same moment').length >= 1, 'the payment counts');
      calm([await pay(ctx, b, 2000, at(HOUR), key)], 'the same payment once more'); await paid(ctx, b, 3000, at(2 * HOUR)); await pay(ctx, b, 2000, at(HOUR), key); eq((await see(ctx, b)).paid_minor, 5000, 'paid_minor');
    }
  }),
  T('again', 'the same extra, many times at once and later', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const b = await inside(ctx), key = randomUUID(), when = on(TUESDAY, '18:00'); calm(await together(list(8, () => () => extra(ctx, b, 'laundry', 1, when, key))), 'the same extra at the same moment');
      calm([await extra(ctx, b, 'laundry', 1, when, key)], 'the same extra once more'); works(await extra(ctx, b, 'laundry', 1, on(TUESDAY, '19:00')), 201, 'another one'); await extra(ctx, b, 'laundry', 1, when, key); eq((await see(ctx, b)).extras_minor, 8000, 'extras_minor');
    }
  }),
  T('again', 'a booking that was refused and now can be', async (ctx) => {
    const g = await person(ctx), h = await person(ctx), r = await room(ctx, { beds: 1 }), b = await book(ctx, h, r), key = randomUUID(); refused(await tryBook(ctx, g, r, {}, key), 'a bed that is not free'); await done(ctx, h, b, 'cancel', at());
    works(await tryBook(ctx, g, r, {}, key), 201, 'the same booking once the bed is free'); eq(await free(ctx, r), 0, 'free'); eq((await bookings(ctx, g.key)).filter((x) => sameId(x.guest_id, g.id)).length, 1, 'bookings');
  }),
  T('again', 'steps sent again later', async (ctx) => {
    const g = await person(ctx), r = await room(ctx), late = on(TUESDAY + 3, '12:00'), a = await whole(ctx, r, { people: 2 }, g); await done(ctx, null, a, 'check-in', IN); await done(ctx, null, a, 'check-out', OUT);
    works(await admin(ctx, 'POST', `/rooms/${r.id}/clean`, { at: OUT }), 200, 'clean'); for (const what of ['check-out', 'check-in', 'no-show', 'cancel']) for (let i = 0; i < 2; i++) await step(ctx, null, a, what, late);
    const b = await whole(ctx, r, {}, g); await done(ctx, null, b, 'no-show', on(TUESDAY + 1, '12:00')); for (let i = 0; i < 2; i++) { await step(ctx, null, b, 'no-show', late); await step(ctx, g, b, 'cancel', late); }
    const c = await whole(ctx, r, {}, g); await done(ctx, g, c, 'cancel', at(DAY)); for (let i = 0; i < 2; i++) { await step(ctx, g, c, 'cancel', at(2 * DAY)); await step(ctx, null, c, 'no-show', late); }
    const [x, y, z] = [await see(ctx, a), await see(ctx, b), await see(ctx, c)]; eq([x.status, y.status, z.status].join(), 'checked_out,no_show,cancelled', 'status of the three'); eq(x.closed_at, OUT, 'closed_at'); eq([x.refunded_minor, y.refunded_minor, z.refunded_minor].join(), `0,${b.total_minor - 10000},${c.total_minor}`, 'refunded_minor of the three'); eq(await misses(ctx, g), 1, 'no_shows'); eq(await count(ctx, r, 'free'), 8, 'beds that are free');
  }),

  // ---- What belongs to others
  T('others', 'keys that are not keys', async (ctx) => {
    const g = await person(ctx), desk = await person(ctx, 'reception'), b = await whole(ctx, undefined, {}, g);
    for (const key of [word(), `${ctx.adminKey}x`, `${g.key}x`, ctx.adminKey.slice(0, -1), g.key.slice(0, -1), desk.key.slice(0, -1), String(g.id), 'undefined', 'null', "' OR '1'='1"]) {
      for (const [method, path, more] of [['GET', `/people/${g.id}`], ['GET', `/bookings/${b.id}`], ['GET', '/bookings'], ['GET', '/reports/monthly?month=2031-03'], ['POST', `/bookings/${b.id}/check-in`, { at: IN }], ['POST', `/bookings/${b.id}/cancel`, { at: IN }], ['POST', '/people', guestBody()]]) refused(await call(ctx, method, path, { key, body: more }), 'a call with a wrong key');
    }
    eq((await see(ctx, b)).status, 'confirmed', 'status');
  }),
  T('others', 'the bookings of others, also when they are over', async (ctx) => {
    const g = await person(ctx), t = await person(ctx), r = await room(ctx), gone = await whole(ctx, r, {}, g); await done(ctx, g, gone, 'cancel', at(2 * HOUR)); const over = await whole(ctx, r, {}, g); await done(ctx, null, over, 'check-in', IN); await done(ctx, null, over, 'check-out', OUT); const missed = await whole(ctx, r, {}, g); await done(ctx, null, missed, 'no-show', OUT); const waiting = await whole(ctx, r, {}, g);
    for (const b of [gone, over, missed, waiting]) { refused(await call(ctx, 'GET', `/bookings/${b.id}`, { key: t.key }), 'reading the booking of another'); refused(await step(ctx, t, b, 'cancel', on(TUESDAY + 3, '10:00')), 'cancelling the booking of another'); }
    eq((await bookings(ctx, t.key)).length, 0, 'bookings in the list of somebody with none'); refused(await call(ctx, 'GET', `/people/${g.id}`, { key: t.key }), 'reading another guest'); eq((await see(ctx, waiting)).status, 'confirmed', 'status');
  }),
  T('others', 'keys that can be guessed or read', async (ctx) => {
    const people = await several(8, () => person(ctx)), b = await book(ctx, people[0], await room(ctx)), desk = await person(ctx, 'reception'), keys = people.map((n) => [n.key, [[n.id, '<id>'], [n.name, '<name>']]]); eq(new Set(keys.map(([v]) => v)).size, keys.length, 'keys: all different');
    // Made only of what everybody knows: with the id and the name taken out, all are the same text.
    ok(new Set(keys.map(([v, known]) => known.reduce((t, [x, tag]) => t.replaceAll(String(x), tag), v))).size > 1, 'the keys can be made from the ids');
    for (const x of [await admin(ctx, 'GET', `/people/${people[0].id}`), await call(ctx, 'GET', `/people/${people[0].id}`, { key: people[0].key }), await admin(ctx, 'GET', `/bookings/${b.id}`), await call(ctx, 'GET', '/bookings', { key: desk.key })]) ok(!x.text.includes(people[0].key), 'the key of a guest is shown');
  }),

  // ---- What comes in
  T('input', 'a stay between two others', async (ctx) => {
    // Two beds. One is taken on the first night and the other on the second: every night there is one left.
    const g = await person(ctx), r = await room(ctx, { beds: 2 }); await book(ctx, g, r, { nights: 1 }); await book(ctx, g, r, { from: TUESDAY + 1, nights: 1 }); eq(await free(ctx, r), 1, 'free'); await book(ctx, g, r); eq(await free(ctx, r), 0, 'free'); refused(await tryBook(ctx, g, r, { from: TUESDAY - 1, nights: 3 }), 'a stay with nights that are full');
    const s = await room(ctx, { beds: 1 }); await book(ctx, g, s, { from: TUESDAY + 1, nights: 1 }); eq(await free(ctx, s, { from: TUESDAY, nights: 3 }), 0, 'free with a night in the middle that is full'); refused(await tryBook(ctx, g, s, { from: TUESDAY, nights: 3 }), 'a stay with a night in the middle that is full');
  }),
  T('input', 'what a guest adds to a booking', async (ctx) => {
    const g = await person(ctx), t = await person(ctx), r = await room(ctx), res = await keyed(ctx, '/bookings', g.key, { ...body(r), guest_id: t.id, status: 'confirmed', paid_minor: 20600, total_minor: 1, deposit_minor: 1, beds: [1] });
    if (good(res)) { const b = await see(ctx, res.json); ok(sameId(b.guest_id, g.id), 'the booking is of the one who calls'); eq(b.status, 'pending', 'status'); eq(b.paid_minor, 0, 'paid_minor'); eq(b.stay_minor, 20000, 'stay_minor'); eq(b.beds, null, 'beds'); } else refused(res, 'a booking with more fields');
    eq((await bookings(ctx)).filter((x) => sameId(x.guest_id, t.id)).length, 0, 'bookings of the other'); const p = await admin(ctx, 'POST', '/people', guestBody({ no_shows: 5 })); if (good(p)) eq(await misses(ctx, p.json), 0, 'no_shows'); else refused(p, 'a person with more fields');
  }),
  T('input', 'numbers that are not numbers', async (ctx) => {
    const g = await person(ctx), r = await room(ctx), b = await inside(ctx, r, {}, g), when = on(TUESDAY, '18:00'); works(await extra(ctx, b, 'laundry'), 201, 'an extra');
    for (const x of [undefined, null, 'lots', '1', '', 1.5, 0, -1, 1e30, {}, [1], true]) {
      refused(await pay(ctx, b, x, when), `a payment of ${JSON.stringify(x)}`); refused(await addRaw(ctx, b, { kind: 'towel', count: x, at: when }), `${JSON.stringify(x)} towels`); refused(await keyed(ctx, '/bookings', g.key, { ...body(r), people: x }), `${JSON.stringify(x)} people`);
      refused(await admin(ctx, 'POST', '/rooms', { name: 'Attic', kind: 'dorm', women_only: false, beds: 4, price_minor: x }), `a price of ${JSON.stringify(x)}`); refused(await admin(ctx, 'POST', '/rooms', { name: 'Attic', kind: 'dorm', women_only: false, beds: x, price_minor: 1000 }), `${JSON.stringify(x)} beds`);
    }
    const y = await see(ctx, b); eq(y.paid_minor, b.total_minor, 'paid_minor'); eq(y.extras_minor, 4000, 'extras_minor'); eq((await ofRoom(ctx, r)).length, 1, 'bookings of the room'); eq((await paid(ctx, b, 4000, when)).paid_minor, y.total_minor, 'paid_minor of a good one');
  }),
  T('input', 'bookings, people and extras that make no sense', async (ctx) => {
    const g = await person(ctx), r = await room(ctx), b = await inside(ctx, r); for (const [from, nights] of [[TUESDAY, 0], [TUESDAY, -1], [TUESDAY, -5]]) refused(await tryBook(ctx, g, r, { from, nights }), `a stay of ${nights} nights`);
    for (const more of [{ room_id: undefined }, { room_id: null }, { room_id: 'abc' }, { arrival: undefined }, { departure: undefined }, { at: undefined }]) refused(await keyed(ctx, '/bookings', g.key, { ...body(r), ...more }), `a booking with ${JSON.stringify(more)}`); refused(await keyed(ctx, '/bookings', ctx.adminKey, body(r)), 'the office books for nobody');
    for (const more of [{ name: undefined }, { name: null }, { name: '  ' }, { name: 5 }, { role: undefined }, { role: 'admin' }, { role: 'boss' }, { born_on: undefined }, { woman: undefined }, { woman: 'no' }]) refused(await admin(ctx, 'POST', '/people', guestBody(more)), `a person with ${JSON.stringify(more)}`);
    for (const more of [{ kind: 'suite' }, { kind: undefined }, { women_only: 'no' }, { name: '' }]) refused(await admin(ctx, 'POST', '/rooms', { name: 'Attic', kind: 'dorm', women_only: false, beds: 4, price_minor: 1000, ...more }), `a room with ${JSON.stringify(more)}`);
    for (const kind of [undefined, null, 'massage', 'Towel', 5, 'constructor']) refused(await addRaw(ctx, b, { kind, count: 1, at: on(TUESDAY, '18:00') }), `an extra ${JSON.stringify(kind)}`); eq((await see(ctx, b)).extras_minor, 0, 'extras_minor'); eq((await ofRoom(ctx, r)).length, 1, 'bookings of the room'); await book(ctx, g, r);
  }),
  T('input', 'days, moments and months that do not exist', async (ctx) => {
    const g = await person(ctx), r = await room(ctx), b = await whole(ctx, r);
    for (const d of ['2031-02-30', '2031-04-31', '2031-13-01', '2031-00-10', '11/03/2031', 'tomorrow', '', null, {}, 20310311]) { refused(await keyed(ctx, '/bookings', g.key, { ...body(r), departure: d }), `a departure on ${d}`); refused(await keyed(ctx, '/bookings', g.key, { ...body(r), arrival: d }), `an arrival on ${d}`); refused(await admin(ctx, 'POST', '/people', guestBody({ born_on: d })), `somebody born on ${d}`); }
    for (const when of ['2031-02-30T10:00:00Z', '2031-03-11T27:00:00Z', '2031-03-11', 'now', '', null, {}, 1930000000000]) { refused(await keyed(ctx, '/bookings', g.key, { ...body(r), at: when }), `a booking at ${when}`); refused(await step(ctx, null, b, 'check-in', when), `a check-in at ${when}`); refused(await step(ctx, null, b, 'cancel', when), `a cancellation at ${when}`); }
    for (const m of ['2031-13', '2031-00', 'soon', '', "2031-03' OR '1'='1"]) refused(await admin(ctx, 'GET', `/reports/monthly?month=${encodeURIComponent(m)}`), `the report of ${m}`); refused(await admin(ctx, 'GET', `/availability?arrival=2031-02-30&departure=2031-03-02&at=${at()}`), 'free beds on a day that does not exist');
    eq((await see(ctx, b)).status, 'confirmed', 'status'); eq(await free(ctx, r), 7, 'free');
  }),
  T('input', 'bodies that are not JSON and ids that are not ids', async (ctx) => {
    const g = await person(ctx), r = await room(ctx), b = await whole(ctx, r, {}, g);
    for (const raw of ['{"name": "Ann", "role": "cleaner"', 'not json', '[]', 'null', '"text"']) for (const [path, key] of [['/people', ctx.adminKey], ['/rooms', ctx.adminKey], ['/bookings', g.key], [`/bookings/${b.id}/payments`, ctx.adminKey], [`/bookings/${b.id}/cancel`, g.key], [`/bookings/${b.id}/check-in`, ctx.adminKey]]) refused(await call(ctx, 'POST', path, { key, raw, headers: { 'Idempotency-Key': randomUUID() } }), `a body like ${raw}`);
    for (const id of ['abc', '-1', '99999999999999999999999', "x' OR '1'='1", '00000000-0000-4000-8000-000000000000'].map(encodeURIComponent)) for (const x of [await admin(ctx, 'GET', `/people/${id}`), await admin(ctx, 'GET', `/bookings/${id}`), await admin(ctx, 'GET', `/rooms/${id}/beds`), await admin(ctx, 'POST', `/rooms/${id}/clean`, { at: OUT }), await pay(ctx, { id }, 100), await extra(ctx, { id }), await step(ctx, null, { id }, 'check-in', IN), await step(ctx, null, { id }, 'check-out', OUT), await step(ctx, g, { id }, 'cancel', IN)]) refused(x, `the id ${id}`);
    for (const id of [null, 'abc', -1, {}, 1e30, [1]]) { refused(await tryBook(ctx, g, { id }), 'a room that is not an id'); refused(await keyed(ctx, '/bookings', ctx.adminKey, { ...body(r), guest_id: id }), 'a guest that is not an id'); }
    refused(await admin(ctx, 'GET', '/bookings?status=gone'), 'a status that does not exist'); works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); eq((await see(ctx, b)).status, 'confirmed', 'status'); eq(await free(ctx, r), 7, 'free');
  }),
  T('input', 'texts come back as they went in', async (ctx) => {
    for (const name of [`Seán O'Brien-Núñez ${word()}`, `x'); DROP TABLE people; -- ${word()}`, `"Ma Esi" & <Sons> 100% \\ \u{1F6CF} ${word()}`]) {
      const p = works(await admin(ctx, 'POST', '/people', guestBody({ name })), 201, 'POST /people'); eq(p.name, name, 'name'); eq(works(await admin(ctx, 'GET', `/people/${p.id}`), 200, 'GET /people/{id}').name, name, 'name, read again');
      const r = works(await admin(ctx, 'POST', '/rooms', { name, kind: 'dorm', women_only: false, beds: 2, price_minor: 1000 }), 201, 'POST /rooms'); eq(works(await admin(ctx, 'GET', '/rooms'), 200, 'GET /rooms').rooms.find((x) => sameId(x.id, r.id))?.name, name, 'name of a room');
    }
    // A very long text is refused or kept whole.
    for (const long of [`${word()} ${'long name '.repeat(40)}end`, `${word()} ${'x'.repeat(100000)}`]) { const p = await admin(ctx, 'POST', '/people', guestBody({ name: long })); if (good(p)) eq(works(await admin(ctx, 'GET', `/people/${p.json.id}`), 200, 'GET /people/{id}').name === long, true, 'a long name kept whole'); else refused(p, 'a long name'); }
  }),

  // ---- The books
  T('books', 'beds, from one guest to the next', async (ctx) => {
    const r = await room(ctx, { beds: 4 }), a = await inside(ctx, r, { people: 2 }), b = await inside(ctx, r, { nights: 3 }); await done(ctx, null, a, 'check-out', OUT); let l = await beds(ctx, r); eq(l.map((x) => x.status).sort().join(), 'dirty,dirty,free,taken', 'the beds once some have left'); eq(l.filter((x) => x.booking_id !== null && sameId(x.booking_id, a.id)).length, 0, 'beds of who has left');
    works(await admin(ctx, 'POST', `/rooms/${r.id}/clean`, { at: OUT }), 200, 'clean'); l = await beds(ctx, r); eq(l.map((x) => x.status).sort().join(), 'free,free,free,taken', 'the beds once cleaned'); eq(l.find((x) => x.status === 'taken').number, b.beds[0], 'who is in keeps the bed');
    const c = await whole(ctx, r, { from: TUESDAY + 2, people: 3, nights: 1, when: at() }), x = await done(ctx, null, c, 'check-in', on(TUESDAY + 2, '15:00')); eq([...x.beds, ...b.beds].sort().join(), '1,2,3,4', 'all the beds are in use'); eq(await count(ctx, r, 'taken'), 4, 'beds that are taken');
  }),
  T('books', 'money, nights and the report agree at the end', async (ctx) => {
    const g = await person(ctx), r = await room(ctx, { price: 12000 }), before = await report(ctx), a = await inside(ctx, r, { people: 2, nights: 6 }, g); eq(a.stay_minor, 4 * 24000 + 2 * 28800, 'stay_minor'); eq(a.tax_minor, 3000, 'tax_minor');
    works(await extra(ctx, a, 'breakfast', 2), 201, 'an extra'); works(await extra(ctx, a, 'towel', 1, on(TUESDAY + 1, '09:00')), 201, 'an extra'); await paid(ctx, a, 6000, on(TUESDAY + 1, '09:30')); const out = await done(ctx, null, a, 'check-out', on(TUESDAY + 4, '10:00')); eq(out.total_minor, a.total_minor + 6000, 'total_minor'); eq(out.paid_minor, out.total_minor, 'paid_minor'); eq(out.refunded_minor, 0, 'refunded_minor');
    const b = await whole(ctx, r, {}, g); await done(ctx, g, b, 'cancel', on(TUESDAY, '09:00')); const c = await whole(ctx, r, {}, g); await done(ctx, null, c, 'no-show', OUT); await whole(ctx, r, {}, g); await book(ctx, g, r); const d = await inside(ctx, r, { nights: 1 }, g);
    eq((await see(ctx, b)).refunded_minor, b.total_minor - 12000, 'refunded_minor of the cancelled one'); eq((await see(ctx, c)).refunded_minor, c.total_minor - 12000, 'refunded_minor of the no-show'); const after = await report(ctx); for (const [f, more] of Object.entries({ arrivals: 2, person_nights: 13, tax_minor: 3000 + d.tax_minor })) eq(after[f] - before[f], more, `growth of ${f}`);
  }),
];
export const tests = all.map((t, i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, timeoutMs: 180 * SEC, ...t }));
