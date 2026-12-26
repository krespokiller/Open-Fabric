// The second exam of full.md: what nobody writes in a brief and any sound service does. Black-box HTTP tests.
// Every test makes its own branch, services and people, takes its dates from the clock, and looks at the state at the end.
// Where the brief leaves freedom, every sound answer passes: a call that loses a race may get any refusal.
import { randomUUID } from 'node:crypto';
import { eq, fail, ok, sameId } from '../../../suites/lib.mjs';

const MIN = 60000, DAY = 24 * 60 * MIN;
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// The day of the clock stays the same for a whole test, also if it runs over midnight.
let today = Date.now();
const day = (n) => iso(today + n * DAY).slice(0, 10);
const dayOf = (start) => start.slice(0, 10);
const two = (n) => String(n).padStart(2, '0');
const at = (n, hour, minute = 0) => `${day(n)}T${two(hour)}:${two(minute)}:00Z`;
const some = (from, to) => from + Math.floor(Math.random() * (to - from + 1));
const same = (a, b) => Date.parse(a) === Date.parse(b);
const times = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => f(i)));
const get = (c, key, path) => c.req('GET', path, { key, timeoutMs: 30000 });
const post = (c, key, path, body = {}, idem) => c.req('POST', path, { key, body, timeoutMs: 30000, headers: idem ? { 'Idempotency-Key': idem } : {} });
const worked = (res) => res.status >= 200 && res.status <= 299;
function good(res, what) { if (!worked(res)) fail(`${what}: expected to work, got ${res.status} ${res.text.slice(0, 200)}`); return res.json ?? {}; }
function refused(res, what) { ok(res.status >= 400 && res.status < 500, `${what}: expected a 4xx, got ${res.status}`); return res; }
// Of several calls at the same moment, between `least` and `most` work, and the others are refused.
function winners(all, least, most, what) {
  const won = all.filter(worked);
  for (const r of all) ok(worked(r) || r.status >= 400, `${what}: got ${r.status}`);
  ok(won.length >= least && won.length <= most, `${what}: ${won.length} calls worked, expected ${least === most ? most : `${least} to ${most}`}`);
  return won.map((r) => r.json ?? {});
}

const name = (what) => `${what} ${randomUUID().slice(0, 8)}`;
const branch = async (c, rooms = 30) => good(await post(c, c.adminKey, '/branches', { name: name('Branch'), rooms }), 'a new branch').id;
const service = async (c, minutes = 30, price = 4000) => good(await post(c, c.adminKey, '/services', { name: name('Service'), minutes, price_minor: price }), 'a new service').id;
async function person(c, body) {
  const p = good(await post(c, c.adminKey, '/people', { name: name('Person'), ...body }), 'a new person');
  ok(typeof p.api_key === 'string' && p.api_key, 'a new person: no api_key');
  return { id: p.id, key: p.api_key };
}
const week = (branch_id) => [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, branch_id, from: '00:00', to: '23:59' }));
const pro = (c, b, ...services) => person(c, { role: 'professional', service_ids: services, hours: week(b) });
const pay = (c, k, amount_minor, idem = randomUUID()) => post(c, c.adminKey, `/clients/${k.id}/credit`, { amount_minor }, idem);
async function client(c, credit = 20000) {
  const k = await person(c, { role: 'client' });
  if (credit) good(await pay(c, k, credit), 'a payment of credit');
  return k;
}
async function shop(c, { rooms, minutes, price, credit } = {}) {
  const b = await branch(c, rooms), s = await service(c, minutes, price);
  return { b, s, p: await pro(c, b, s), k: await client(c, credit) };
}

const book = (c, k, p, s, start, idem = randomUUID()) => post(c, k.key, '/appointments', { professional_id: p.id, service_id: s, start }, idem);
const office = (c, k, p, s, start, idem = randomUUID()) => post(c, c.adminKey, '/appointments', { client_id: k.id, professional_id: p.id, service_id: s, start }, idem);
const booked = async (c, ...x) => good(await book(c, ...x), 'a booking');
const placed = async (c, ...x) => good(await office(c, ...x), 'a booking by the back office');
const move = (c, key, a, start) => post(c, key, `/appointments/${a.id}/move`, { start });
const cancel = (c, key, a) => post(c, key, `/appointments/${a.id}/cancel`);
const result = (c, key, a, value) => post(c, key, `/appointments/${a.id}/result`, { result: value });
const join = (c, k, p, s, date) => post(c, k.key, '/waitlist', { professional_id: p.id, service_id: s, date });
const joined = async (c, ...x) => good(await join(c, ...x), 'joining the list');
const leave = (c, k, e) => post(c, k.key, `/waitlist/${e.id}/leave`);

const credit = async (c, k) => good(await get(c, c.adminKey, `/people/${k.id}`), 'the person').credit_minor;
async function agenda(c, key, date) {
  const x = good(await get(c, key, `/agenda?date=${date}`), 'the agenda');
  ok(Array.isArray(x.appointments) && Array.isArray(x.waiting), 'the agenda: no lists');
  return x;
}
const ofPro = async (c, p, date) => (await agenda(c, c.adminKey, date)).appointments.filter((a) => sameId(a.professional_id, p.id));
const ofClient = async (c, k, date) => (await agenda(c, c.adminKey, date)).appointments.filter((a) => sameId(a.client_id, k.id));
const live = (list) => list.filter((a) => a.status === 'booked');
const waits = async (c, k, date) => (await agenda(c, c.adminKey, date)).waiting.filter((e) => sameId(e.client_id, k.id));
// The list may give a time at once or a little later.
async function given(c, k, date) {
  for (let n = 0; ; n++) {
    const list = live(await ofClient(c, k, date));
    if (list.length) return list;
    if (n === 40) fail('the one waiting did not get the time');
    await wait(100);
  }
}
const LATER = 400;
// The first day from today that is not in the calendar, like April 31.
function ghost() {
  const now = new Date();
  for (let m = now.getUTCMonth(); ; m++) {
    const last = new Date(Date.UTC(now.getUTCFullYear(), m + 1, 0));
    if (last.getUTCDate() < 31) return `${iso(last.getTime()).slice(0, 8)}${last.getUTCDate() + 1}`;
  }
}

const list = [
  ['many clients want the same time', 'together', async (c) => {
    const { s, p } = await shop(c, { minutes: 60 }), people = await times(8, () => client(c)), hour = some(8, 18), first = some(3, 20);
    // In the first round all want the same start, in the second one starts that overlap.
    for (const [n, start] of [[first, () => at(first, hour)], [first + 1, (i) => at(first + 1, hour, 15 * (i % 4))]]) {
      const before = await Promise.all(people.map((k) => credit(c, k)));
      const [won] = winners(await times(8, (i) => book(c, people[i], p, s, start(i))), 1, 1, 'the same time');
      const there = live(await ofPro(c, p, day(n)));
      eq(there.length, 1, 'appointments at that time'); ok(sameId(there[0].id, won.id), 'another appointment');
      for (const [i, k] of people.entries()) eq(await credit(c, k), before[i] - (sameId(k.id, won.client_id) ? won.deposit_minor : 0), 'credit of a client');
    }
  }],
  ['the last rooms', 'together', async (c) => {
    const s = await service(c, 45, 1000), b = await branch(c, 2), pros = await times(8, () => pro(c, b, s)), people = await times(8, () => client(c, 0)), hour = some(8, 18), first = some(3, 20);
    for (const n of [first, first + 1]) {
      winners(await times(8, (i) => book(c, people[i], pros[i], s, at(n, hour))), 1, 2, 'the last rooms');
      const there = live((await agenda(c, c.adminKey, day(n))).appointments).filter((a) => sameId(a.branch_id, b));
      ok(there.length >= 1 && there.length <= 2, `${there.length} appointments in 2 rooms`);
    }
  }],
  ['a client in two places', 'together', async (c) => {
    const s = await service(c, 60, 1000), b = [await branch(c), await branch(c)], pros = await times(8, (i) => pro(c, b[i % 2], s)), k = await client(c, 0), hour = some(8, 18), first = some(3, 20);
    for (const n of [first, first + 1]) {
      winners(await times(8, (i) => (i % 3 ? book : office)(c, k, pros[i], s, at(n, hour, 15 * (i % 4)))), 1, 1, 'two at the same time');
      eq(live(await ofClient(c, k, day(n))).length, 1, 'appointments of the client');
    }
  }],
  ['how many a client has', 'together', async (c) => {
    const { s, p } = await shop(c, { price: 1000 }), first = some(3, 20), hour = some(8, 18);
    for (const had of [0, 2]) {
      const k = await client(c, 0), when = (i) => at(first + i, hour + (had ? 2 : 0));
      for (let i = 0; i < had; i++) await booked(c, k, p, s, when(i));
      winners(await times(8, (i) => (i % 3 ? book : office)(c, k, p, s, when(had + i))), 1, 3 - had, 'bookings');
      let n = 0; for (let i = 0; i < had + 8; i++) n += live(await ofClient(c, k, dayOf(when(i)))).length;
      ok(n <= 3, `${n} appointments still to come`);
    }
  }],
  ['credit for only one', 'together', async (c) => {
    const { s, p, k } = await shop(c), first = some(3, 20), hour = some(8, 18), { deposit_minor: deposit } = await booked(c, k, p, s, at(first, hour + 4));
    ok(deposit > 0, 'no deposit');
    for (const round of [0, 1]) {
      const l = await client(c, deposit + Math.floor(deposit / 2)), had = await credit(c, l), when = (i) => at(first + i, hour + 2 * round);
      winners(await times(8, (i) => (i % 3 ? book : office)(c, l, p, s, when(i))), 1, 1, 'bookings');
      let n = 0; for (let i = 0; i < 8; i++) n += live(await ofClient(c, l, dayOf(when(i)))).length;
      eq(n, 1, 'appointments'); eq(await credit(c, l), had - deposit, 'credit');
    }
  }],
  ['many payments', 'together', async (c) => {
    const { s, p, k } = await shop(c), first = some(3, 20), hour = some(8, 18), sums = Array.from({ length: 8 }, () => some(100, 900));
    const all = await times(10, (i) => (i < 8 ? pay(c, k, sums[i]) : book(c, k, p, s, at(first + i, hour))));
    winners(all, 1, 10, 'payments and bookings');
    let total = 20000; for (const [i, r] of all.entries()) if (worked(r)) total += i < 8 ? sums[i] : -r.json.deposit_minor;
    eq(await credit(c, k), total, 'credit');
    const l = await client(c, 45000), won = winners(await times(8, () => pay(c, l, 2000)), 1, 2, 'payments near the most');
    eq(await credit(c, l), 45000 + 2000 * won.length, 'credit near the most');
  }],
  ['many cancel the same', 'together', async (c) => {
    const { s, p, k } = await shop(c), first = some(3, 20);
    for (const n of [first, first + 1]) {
      const a = await booked(c, k, p, s, at(n, some(8, 18)));
      winners(await times(8, (i) => cancel(c, i % 2 ? c.adminKey : k.key, a)), 1, 8, 'cancelling');
      const [x] = await ofClient(c, k, day(n));
      eq(x.status, 'cancelled', 'status'); eq(x.refunded_minor, a.deposit_minor, 'refunded'); eq(await credit(c, k), 20000, 'credit');
    }
  }],
  ['many moves', 'together', async (c) => {
    const { b, s, p, k } = await shop(c), n = some(3, 20), a = await booked(c, k, p, s, at(n, 12)), when = (i) => at(n + 1, 8 + i);
    let won = winners(await times(8, (i) => move(c, i % 2 ? c.adminKey : k.key, a, when(i))), 1, 2, 'moves');
    const [x, ...more] = [...await ofClient(c, k, day(n)), ...await ofClient(c, k, day(n + 1))];
    eq(more.length, 0, 'more appointments'); ok(won.some((y) => same(y.start, x.start)), 'the start is of no move that worked');
    let moves = won.length; for (const i of [8, 9]) if (worked(await move(c, c.adminKey, a, when(i)))) moves++;
    ok(moves <= 2, `${moves} moves worked`);
    // Many appointments that move to the same free time.
    const q = await pro(c, b, s), people = await times(8, () => client(c)), made = [];
    for (const [i, k] of people.entries()) made.push(await booked(c, k, q, s, at(n, 6 + i)));
    const [first] = winners(await times(8, (i) => move(c, people[i].key, made[i], at(n + 1, 12))), 1, 1, 'moves to the same time');
    const there = live(await ofPro(c, q, day(n + 1)));
    eq(there.length, 1, 'appointments at that time'); ok(sameId(there[0].id, first.id), 'another appointment');
    eq(live(await ofPro(c, q, day(n))).length, 7, 'appointments that did not move');
  }],
  ['one waiting and many free times', 'together', async (c) => {
    const { b, s } = await shop(c), people = await times(6, () => client(c)), first = some(3, 20);
    for (const n of [first, first + 1]) {
      const p = await pro(c, b, s), l = await client(c), made = [];
      for (const [i, k] of people.entries()) made.push(await booked(c, k, p, s, at(n, 8 + 2 * i)));
      await joined(c, l, p, s, day(n));
      winners(await times(6, (i) => cancel(c, people[i].key, made[i])), 1, 6, 'cancelling');
      await given(c, l, day(n)); await wait(LATER);
      const got = live(await ofClient(c, l, day(n)));
      eq(got.length, 1, 'appointments from one entry'); eq(await credit(c, l), 20000 - got[0].deposit_minor, 'credit'); eq((await waits(c, l, day(n))).length, 0, 'entries still waiting');
    }
  }],
  ['leaving the list when a time is free', 'together', async (c) => {
    const { b, s } = await shop(c, { price: 1000 }), n = some(3, 20), hour = some(8, 14);
    const sets = await times(6, async () => ({ p: await pro(c, b, s), k: await client(c, 0), l: await client(c, 0) }));
    for (const x of sets) { x.a = await booked(c, x.k, x.p, s, at(n, hour)); x.e = await joined(c, x.l, x.p, s, day(n)); }
    const all = await Promise.all(sets.flatMap((x) => [cancel(c, x.k.key, x.a), leave(c, x.l, x.e)]));
    await wait(LATER);
    for (const [i, x] of sets.entries()) {
      const free = all[2 * i], left = all[2 * i + 1];
      if (worked(left) && left.json?.status === 'left') {
        eq(live(await ofClient(c, x.l, day(n))).length, 0, 'appointments of one who left the list');
        eq((await waits(c, x.l, day(n))).length, 0, 'entries of one who left the list');
      } else if (worked(free)) eq((await given(c, x.l, day(n))).length, 1, 'appointments of one who could not leave');
    }
  }],
  ['a move and a cancel', 'together', async (c) => {
    const { s, p, k } = await shop(c), first = some(3, 20);
    for (const n of [first, first + 2, first + 4]) {
      const a = await booked(c, k, p, s, at(n, 12));
      const all = await times(8, (i) => (i % 2 ? cancel(c, i % 4 === 1 ? k.key : c.adminKey, a) : move(c, i % 4 ? k.key : c.adminKey, a, at(n + 1, 8 + i))));
      winners(all, 1, 8, 'moves and cancels');
      const gone = all.some((r, i) => i % 2 && worked(r)), mine = [...await ofClient(c, k, day(n)), ...await ofClient(c, k, day(n + 1))];
      eq(mine.length, 1, 'appointments');
      eq(mine[0].status, gone ? 'cancelled' : 'booked', 'status'); eq(mine[0].refunded_minor, gone ? a.deposit_minor : 0, 'refunded');
      if (!gone) good(await cancel(c, k.key, a), 'cancelling');
      eq(await credit(c, k), 20000, 'credit');
    }
  }],
  ['how many entries a client has', 'together', async (c) => {
    const { s, p } = await shop(c, { price: 1000 }), first = some(3, 20);
    for (const had of [0, 1]) {
      const k = await client(c, 0);
      if (had) await joined(c, k, p, s, day(first + 8));
      winners(await times(8, (i) => join(c, k, p, s, day(first + i))), 1, 2 - had, 'joining');
      let n = 0; for (let i = 0; i <= 8; i++) n += (await waits(c, k, day(first + i))).length;
      ok(n <= 2, `${n} entries waiting`);
    }
  }],

  ['the same payment, many times', 'again', async (c) => {
    const k = await client(c, 0); let total = 0;
    for (let round = 0; round < 3; round++) {
      const key = randomUUID(), amount = some(1000, 3000);
      winners(await times(8, () => pay(c, k, amount, key)), 1, 8, 'the same payment');
      total += amount; eq(await credit(c, k), total, 'credit');
      await pay(c, k, amount, key); eq(await credit(c, k), total, 'credit after one more');
    }
  }],
  ['the same booking, many times', 'again', async (c) => {
    const { s, p } = await shop(c), first = some(3, 20);
    for (const n of [first, first + 1]) {
      const k = await client(c), key = randomUUID(), start = at(n, some(8, 18));
      const [a, ...more] = winners(await times(8, () => book(c, k, p, s, start, key)), 1, 8, 'the same booking');
      for (const x of more) ok(sameId(x.id, a.id), 'another appointment in the answer');
      const check = async (left) => { eq((await ofClient(c, k, day(n))).length, 1, 'appointments'); eq(await credit(c, k), left, 'credit'); };
      await check(20000 - a.deposit_minor);
      ok(sameId(good(await book(c, k, p, s, start, key), 'the same booking later').id, a.id), 'another appointment in a later answer');
      await check(20000 - a.deposit_minor);
      // A very late copy does not book again what the client has cancelled since.
      good(await cancel(c, k.key, a), 'cancelling'); await check(20000);
      ok(sameId(good(await book(c, k, p, s, start, key), 'the same booking after a cancel').id, a.id), 'another appointment after a cancel');
      await check(20000); eq((await ofClient(c, k, day(n)))[0].status, 'cancelled', 'status');
    }
  }],
  ['the same cancel, later', 'again', async (c) => {
    const { s, p, k } = await shop(c), l = await client(c), m = await client(c), n = some(3, 20), a = await booked(c, k, p, s, at(n, 12));
    good(await cancel(c, k.key, a), 'cancelling'); await wait(LATER);
    await joined(c, l, p, s, day(n));
    const check = async () => {
      await wait(LATER);
      eq((await ofClient(c, l, day(n))).length, 0, 'appointments of one who waits'); eq((await waits(c, l, day(n))).length, 1, 'entries');
      eq(await credit(c, k), 20000, 'credit');
    };
    await cancel(c, k.key, a); await check();
    await times(6, (i) => cancel(c, i % 2 ? c.adminKey : k.key, a)); await check();
    const z = await booked(c, m, p, s, at(n, 12));
    await cancel(c, k.key, a);
    eq((await ofClient(c, m, day(n))).find((x) => sameId(x.id, z.id))?.status, 'booked', 'status of the next one at that time'); await check();
  }],
  ['the same result, many times', 'again', async (c) => {
    const { b, s, p, k } = await shop(c), a = await placed(c, k, p, s, at(-1, some(6, 20)));
    winners(await times(6, (i) => result(c, i % 2 ? c.adminKey : p.key, a, 'no_show')), 1, 6, 'a result');
    const left = await credit(c, k);
    for (const key of [p.key, c.adminKey]) await result(c, key, a, 'no_show');
    eq(await credit(c, k), left, 'credit');
    eq(good(await get(c, c.adminKey, `/reports/branch?branch_id=${b}&month=${dayOf(a.start).slice(0, 7)}`), 'the report').no_shows, 1, 'no_shows');
    await booked(c, k, p, s, at(some(3, 20), 12));
  }],

  ['in the name of another', 'others', async (c) => {
    const { s, p, k } = await shop(c), l = await client(c), n = some(3, 20), date = day(n);
    const r = await post(c, l.key, '/appointments', { client_id: k.id, professional_id: p.id, service_id: s, start: at(n, 12) }, randomUUID());
    if (worked(r)) ok(sameId(r.json?.client_id, l.id), 'a booking for another client'); else refused(r, 'a booking for another client');
    const e = await post(c, l.key, '/waitlist', { client_id: k.id, professional_id: p.id, service_id: s, date });
    if (worked(e)) ok(sameId(e.json?.client_id, l.id), 'an entry for another client'); else refused(e, 'an entry for another client');
    eq((await ofClient(c, k, date)).length, 0, 'appointments of the other'); eq((await waits(c, k, date)).length, 0, 'entries of the other'); eq(await credit(c, k), 20000, 'credit of the other');
    // More fields in the question do not open the agenda of another.
    const a = await booked(c, k, p, s, at(n, 15));
    for (const ask of [`client_id=${k.id}`, `professional_id=${p.id}`]) {
      const x = await get(c, l.key, `/agenda?date=${date}&${ask}`);
      if (worked(x)) ok(!x.json.appointments.some((y) => sameId(y.id, a.id)), 'the agenda of another'); else refused(x, 'the agenda of another');
    }
  }],
  ['keys that are almost good', 'others', async (c) => {
    const { p, k } = await shop(c), wrong = ['', String(k.id), k.key.slice(0, -1), k.key.slice(0, 4), `${k.key}x`, c.adminKey.slice(0, -1), `${c.adminKey}x`, 'null', 'undefined', '%', "' OR '1'='1", "x' OR 1=1 --"];
    for (const key of wrong) {
      const what = `key ${wrong.indexOf(key) + 1}`;
      refused(await get(c, key, `/people/${k.id}`), `${what}: a person`); refused(await get(c, key, `/agenda?date=${day(3)}`), `${what}: the agenda`);
      refused(await post(c, key, `/clients/${k.id}/credit`, { amount_minor: 700 }, randomUUID()), `${what}: a payment`);
    }
    eq(await credit(c, k), 20000, 'credit'); good(await get(c, p.key, `/people/${p.id}`), 'a good key');
  }],
  ['without a key', 'others', async (c) => {
    const { b, s, p, k } = await shop(c), n = some(3, 20), a = await booked(c, k, p, s, at(n, 12)), z = await placed(c, k, p, s, at(-1, 12)), e = await joined(c, k, p, s, day(n + 1)), left = await credit(c, k);
    for (const key of [undefined, randomUUID()]) {
      const calls = [
        ['/services', { name: name('Service'), minutes: 30, price_minor: 1000 }], ['/people', { name: name('Person'), role: 'client' }], [`/clients/${k.id}/credit`, { amount_minor: 900 }],
        ['/appointments', { client_id: k.id, professional_id: p.id, service_id: s, start: at(n, 15) }], [`/appointments/${a.id}/move`, { start: at(n, 17) }], [`/appointments/${z.id}/result`, { result: 'done' }],
        ['/waitlist', { client_id: k.id, professional_id: p.id, service_id: s, date: day(n + 2) }], [`/waitlist/${e.id}/leave`, {}],
      ];
      for (const [path, body] of calls) refused(await post(c, key, path, body, randomUUID()), path.replace(/\d+|[0-9a-f-]{36}/g, 'id'));
      refused(await get(c, key, `/reports/branch?branch_id=${b}&month=${day(n).slice(0, 7)}`), 'the report');
    }
    const mine = await ofClient(c, k, day(n));
    eq(mine.length, 1, 'appointments'); ok(same(mine[0].start, a.start), 'the start changed'); eq(await credit(c, k), left, 'credit');
    eq((await ofClient(c, k, day(-1)))[0].status, 'booked', 'status'); eq((await waits(c, k, day(n + 1))).length, 1, 'entries');
  }],
  ['keys in the answers', 'others', async (c) => {
    const { b, s, p, k } = await shop(c), n = some(3, 20), idem = randomUUID(), a = await booked(c, k, p, s, at(n, 12)), z = await placed(c, k, p, s, at(-1, 12));
    const answers = [
      await pay(c, k, 500, idem), await pay(c, k, 500, idem), await get(c, p.key, `/people/${p.id}`), await book(c, k, p, s, at(n, 15)), await join(c, k, p, s, day(n + 1)),
      await result(c, p.key, z, 'done'), await move(c, k.key, a, at(n, 17)), await get(c, k.key, `/agenda?date=${day(n)}`), await get(c, p.key, `/agenda?date=${day(n)}`), await get(c, c.adminKey, `/agenda?date=${day(n + 1)}`),
      await get(c, c.adminKey, `/reports/branch?branch_id=${b}&month=${day(-1).slice(0, 7)}`), await cancel(c, p.key, a),
    ];
    for (const [i, r] of answers.entries()) for (const key of [k.key, p.key, c.adminKey]) ok(!r.text.includes(key), `answer ${i + 1} shows a key`);
  }],
  ['a client who says the price', 'others', async (c) => {
    const { s, p, k } = await shop(c), n = some(3, 20), normal = await booked(c, k, p, s, at(n, 12)), left = await credit(c, k);
    const r = await post(c, k.key, '/appointments', { professional_id: p.id, service_id: s, start: at(n + 1, 12), price_minor: 1, deposit_minor: 0, refunded_minor: 5000, status: 'done' }, randomUUID());
    if (!worked(r)) { refused(r, 'a booking with a price'); eq(await credit(c, k), left, 'credit'); return; }
    const [a] = await ofClient(c, k, day(n + 1));
    for (const f of ['price_minor', 'deposit_minor', 'refunded_minor', 'status']) eq(a[f], normal[f], f);
    eq(await credit(c, k), left - normal.deposit_minor, 'credit');
  }],

  ['payments that make no sense', 'input', async (c) => {
    const k = await client(c);
    for (const x of [-500, 10.5, 'ten', null, undefined, [], {}, 1e30, -1e30]) {
      refused(await pay(c, k, x), `amount ${JSON.stringify(x)}`); eq(await credit(c, k), 20000, `credit after ${JSON.stringify(x)}`);
    }
    good(await pay(c, k, 100), 'a good payment'); eq(await credit(c, k), 20100, 'credit');
  }],
  ['new things that make no sense', 'input', async (c) => {
    const b = await branch(c), s = await service(c), line = { weekday: 1, branch_id: b, from: '10:00', to: '18:00' };
    const B = { name: name('North'), rooms: 4 }, S = { name: name('Massage'), minutes: 30, price_minor: 1000 }, P = { name: name('Eve'), role: 'professional', service_ids: [s], hours: [line] };
    const wrong = [
      ...[-1, 2.5, 'many', null, undefined].map((rooms) => ['/branches', { ...B, rooms }]), ['/branches', { rooms: 4 }],
      ...[-30, 22.5, 'long', null, undefined].map((minutes) => ['/services', { ...S, minutes }]), ...[-1, 99.5, 'cheap', undefined].map((price_minor) => ['/services', { ...S, price_minor }]), ['/services', { minutes: 30, price_minor: 1000 }],
      ['/people', { role: 'client' }], ['/people', { name: 'Eve' }], ['/people', { name: 'Eve', role: 'queen' }],
      ...['always', [{ ...line, weekday: 8 }], [{ ...line, weekday: 'Monday' }], [{ ...line, from: '25:00', to: '26:00' }], [{ ...line, to: 'late' }], [{ ...line, branch_id: 987654321 }], [line, { ...line, from: '08:00', to: '09:00' }]].map((hours) => ['/people', { ...P, hours }]),
      ['/people', { ...P, service_ids: [987654321] }], ['/people', { ...P, service_ids: 'all' }],
    ];
    for (const [path, body] of wrong) refused(await post(c, c.adminKey, path, body), `${path} ${JSON.stringify(body).slice(0, 120)}`);
    for (const [path, body] of [['/branches', B], ['/services', S], ['/people', P]]) good(await post(c, c.adminKey, path, body), path);
  }],
  ['times and days that do not exist', 'input', async (c) => {
    const { s, p, k } = await shop(c), n = some(3, 20), a = await booked(c, k, p, s, at(n, 12)), left = await credit(c, k), none = ghost();
    for (const start of [undefined, null, '', 'tomorrow', {}, `${none}T12:00:00Z`, `${day(n)}T25:00:00Z`, `${day(n)}T14:75:00Z`]) {
      refused(await office(c, k, p, s, start), `a booking at ${JSON.stringify(start)}`); refused(await move(c, c.adminKey, a, start), `a move to ${JSON.stringify(start)}`);
    }
    const mine = await ofClient(c, k, day(n));
    eq(mine.length, 1, 'appointments'); ok(same(mine[0].start, a.start), 'the start changed'); eq(await credit(c, k), left, 'credit');
    for (const date of [undefined, null, 'someday', none, {}]) refused(await join(c, k, p, s, date), `an entry for ${JSON.stringify(date)}`);
    // Reading a day that does not exist can be refused or give nothing.
    for (const date of ['someday', '2031-02-30', '2031-13-01']) {
      const r = await get(c, c.adminKey, `/agenda?date=${date}`);
      if (worked(r)) eq((r.json?.appointments ?? []).length + (r.json?.waiting ?? []).length, 0, `things on ${date}`); else refused(r, `the agenda of ${date}`);
    }
    for (const m of [n + 1, n + 2]) good(await move(c, k.key, a, at(m, 12)), 'a good move');
  }],
  ['ids that are not ids', 'input', async (c) => {
    const { b, s, p, k } = await shop(c, { price: 1000 }), n = some(3, 20), start = at(n, 12), date = day(n);
    const odd = ['abc', '-1', '1.5', '99999999999999999999999', randomUUID(), "1' OR '1'='1", '1; DROP TABLE people'];
    for (const id of odd.map(encodeURIComponent)) {
      refused(await get(c, c.adminKey, `/people/${id}`), `a person ${id}`); refused(await pay(c, { id }, 500), `a payment to ${id}`);
      refused(await cancel(c, k.key, { id }), `cancelling ${id}`); refused(await move(c, c.adminKey, { id }, start), `moving ${id}`); refused(await result(c, p.key, { id }, 'done'), `a result of ${id}`); refused(await leave(c, k, { id }), `leaving ${id}`);
      const r = await get(c, c.adminKey, `/reports/branch?branch_id=${id}&month=${date.slice(0, 7)}`); ok(r.status < 500, `the report of ${id}: got ${r.status}`);
    }
    const whole = { client_id: k.id, professional_id: p.id, service_id: s, start };
    for (const field of ['client_id', 'professional_id', 'service_id']) for (const id of [undefined, null, {}, 'abc', -1, 1e30, "1' OR '1'='1", ...(field === 'client_id' ? [p.id] : field === 'professional_id' ? [k.id] : [])]) {
      refused(await post(c, c.adminKey, '/appointments', { ...whole, [field]: id }, randomUUID()), `a booking with ${field} ${JSON.stringify(id)}`);
      if (field !== 'client_id') refused(await post(c, k.key, '/waitlist', { professional_id: p.id, service_id: s, date, [field]: id }), `an entry with ${field} ${JSON.stringify(id)}`);
    }
    refused(await pay(c, p, 500), 'a payment to a professional'); eq(await credit(c, p), null, 'credit of a professional'); eq(await credit(c, k), 20000, 'credit');
    eq((await ofPro(c, p, date)).length, 0, 'appointments'); eq((await waits(c, k, date)).length, 0, 'entries');
    await placed(c, k, p, s, start); ok(sameId((await ofPro(c, p, date))[0].branch_id, b), 'wrong branch');
  }],
  ['bodies that are not JSON', 'input', async (c) => {
    const { s, p, k } = await shop(c), n = some(3, 20), a = await booked(c, k, p, s, at(n, 12)), left = await credit(c, k);
    for (const raw of ['{"name": "North", ', 'name=North&rooms=4', '', '[]', '"North"', '7', 'null']) {
      for (const [key, path] of [[c.adminKey, '/branches'], [c.adminKey, '/services'], [c.adminKey, '/people'], [c.adminKey, `/clients/${k.id}/credit`], [k.key, '/appointments'], [k.key, `/appointments/${a.id}/move`], [k.key, '/waitlist']]) {
        refused(await c.req('POST', path, { key, raw, timeoutMs: 30000, headers: { 'Idempotency-Key': randomUUID() } }), `${path.split('/').at(-1)} with ${raw || 'nothing'}`);
      }
    }
    eq(await credit(c, k), left, 'credit'); ok(same((await ofClient(c, k, day(n)))[0].start, a.start), 'the start changed');
    good(await move(c, k.key, a, at(n, 15)), 'a good move');
  }],
  ['odd texts and long texts', 'input', async (c) => {
    const texts = [`O'Neil "Zo\u00eb"); DROP TABLE people;-- \\ %s ${'$'}1 {{x}} <b>&amp;</b> \u6c34 \u{1F484} ${randomUUID()}`, `${"it's ".repeat(4000)}end`];
    for (const [i, text] of texts.entries()) {
      for (const [path, body] of [['/branches', { rooms: 3 }], ['/services', { minutes: 30, price_minor: 1000 }], ['/people', { role: 'client' }]]) {
        const r = await post(c, c.adminKey, path, { ...body, name: text });
        // Too long can be refused. What is taken comes back whole.
        if (i && !worked(r)) { refused(r, `${path} with a long name`); continue; }
        ok(good(r, `${path} with an odd name`).name === text, `${path}: another name in the answer`);
        if (path === '/people') ok(good(await get(c, c.adminKey, `/people/${r.json.id}`), 'the person').name === text, 'another name later');
      }
    }
    const { s, p, k } = await shop(c); await booked(c, k, p, s, at(some(3, 20), 12));
  }],
  ['results that do not exist', 'input', async (c) => {
    const { s, p, k } = await shop(c), a = await placed(c, k, p, s, at(-1, some(6, 20))), left = await credit(c, k);
    for (const key of [p.key, c.adminKey]) for (const value of ['cancelled', 'booked', 'late', '', null, undefined, {}, 7]) {
      refused(await result(c, key, a, value), `the result ${JSON.stringify(value)}`); eq((await ofClient(c, k, dayOf(a.start)))[0].status, 'booked', 'status');
    }
    eq(await credit(c, k), left, 'credit'); eq(good(await result(c, p.key, a, 'done'), 'a good result').status, 'done', 'status');
  }],
];

export const tests = list.map(([title, kind, fn], i) => ({ id: `h${two(i + 1)}`, name: title, kind, timeoutMs: 180000, fn: async (c) => { today = Date.now(); await fn(c); } }));
