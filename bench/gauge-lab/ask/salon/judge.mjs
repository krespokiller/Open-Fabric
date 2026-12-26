// The exam of full.md: black-box HTTP tests. `rules` has the ids of rules.json that a service has to meet to pass the test.
// Every test makes its own branch, services and people, and takes its dates from the clock.
import { randomUUID } from 'node:crypto';
import { eq, fail, ok, sameId, isInt } from '../../../suites/lib.mjs';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR, QUARTER = 15 * MIN;
const PLENTY = 40000;
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const floor = (ms) => Math.floor(ms / QUARTER) * QUARTER;
const ceil = (ms) => Math.ceil(ms / QUARTER) * QUARTER;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// The day `n` days from today, and a time of that day.
const day = (n) => iso(Date.now() + n * DAY).slice(0, 10);
const at = (n, time) => `${day(n)}T${time}:00Z`;
const dayOf = (start) => start.slice(0, 10);
const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
const same = (a, b) => Date.parse(a) === Date.parse(b);
// Waits if a quarter of an hour is about to end, or a day: no test runs over midnight.
async function calm(span = QUARTER) {
  const left = span - (Date.now() % span);
  if (left < 15000) await wait(left + 500);
}

const post = (c, key, path, body = {}, idem) => c.req('POST', path, { key, body, headers: idem ? { 'Idempotency-Key': idem } : {} });
function good(res, what) { if (res.status < 200 || res.status > 299) fail(`${what}: expected to work, got ${res.status} ${res.text.slice(0, 200)}`); return res.json ?? {}; }
function refused(res, what) { ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal, got ${res.status}`); }
function has(x, fields, what) { for (const f of fields) ok(x && Object.hasOwn(x, f), `${what}: no field "${f}"`); }

let names = 0;
const name = (c, what) => `${what} ${c.prefix} ${++names}`;
const branch = async (c, rooms = 20) => (good(await post(c, c.adminKey, '/branches', { name: name(c, 'Branch'), rooms }), 'a new branch')).id;
const service = async (c, minutes = 30, price = 1000) => (good(await post(c, c.adminKey, '/services', { name: name(c, 'Service'), minutes, price_minor: price }), 'a new service')).id;
async function person(c, body) {
  const p = good(await post(c, c.adminKey, '/people', { name: name(c, 'Person'), ...body }), 'a new person');
  ok(typeof p.api_key === 'string' && p.api_key, 'a new person: no api_key');
  return { id: p.id, key: p.api_key };
}
const week = (branch_id, from, to) => [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, branch_id, from, to }));
const pro = (c, branch_id, services, from = '00:00', to = '23:59') => person(c, { role: 'professional', service_ids: [services].flat(), hours: week(branch_id, from, to) });
const pay = (c, client, amount_minor, idem = randomUUID()) => post(c, c.adminKey, `/clients/${client.id}/credit`, { amount_minor }, idem);
async function client(c, credit = PLENTY) {
  const p = await person(c, { role: 'client' });
  if (credit) good(await pay(c, p, credit), 'a payment of credit');
  return p;
}
// A branch with a service, a professional and a client.
async function shop(c, { rooms, minutes, price, from, to, credit } = {}) {
  const b = await branch(c, rooms), s = await service(c, minutes, price);
  return { b, s, p: await pro(c, b, s, from, to), k: await client(c, credit) };
}

// Books for the client, with their own key or from the back office.
const book = (c, k, p, s, start, idem = randomUUID()) => post(c, k.key, '/appointments', { professional_id: p.id, service_id: s, start }, idem);
const office = (c, k, p, s, start, idem = randomUUID()) => post(c, c.adminKey, '/appointments', { client_id: k.id, professional_id: p.id, service_id: s, start }, idem);
const booked = async (c, ...x) => good(await book(c, ...x), 'a booking by the client');
const placed = async (c, ...x) => good(await office(c, ...x), 'a booking by the back office');
const move = (c, key, a, start) => post(c, key, `/appointments/${a.id}/move`, { start });
const cancel = (c, key, a) => post(c, key, `/appointments/${a.id}/cancel`);
const result = (c, key, a, value) => post(c, key, `/appointments/${a.id}/result`, { result: value });
const join = (c, k, p, s, date) => post(c, k.key, '/waitlist', { professional_id: p.id, service_id: s, date });
const joined = async (c, ...x) => good(await join(c, ...x), 'joining the list');

const credit = async (c, k) => good(await c.req('GET', `/people/${k.id}`, { key: c.adminKey }), 'the person').credit_minor;
async function agenda(c, key, date) {
  const x = good(await c.req('GET', `/agenda?date=${date}`, { key }), 'the agenda');
  ok(Array.isArray(x.appointments) && Array.isArray(x.waiting), 'the agenda: no lists');
  return x;
}
const seen = async (c, key, a) => (await agenda(c, key, dayOf(a.start))).appointments.find((x) => sameId(x.id, a.id));
const bookings = async (c, k, date) => (await agenda(c, k.key, date)).appointments.filter((a) => a.status === 'booked');
const waits = async (c, k, e) => (await agenda(c, k.key, e.date)).waiting.some((x) => sameId(x.id, e.id));
const report = async (c, b, month) => good(await c.req('GET', `/reports/branch?branch_id=${b}&month=${month}`, { key: c.adminKey }), 'the report');
// The client gets an appointment at that start from the list, at once or a little later.
async function gets(c, k, start) {
  for (let n = 0; ; n++) {
    const a = (await bookings(c, k, dayOf(start))).find((x) => same(x.start, start));
    if (a) return a;
    if (n === 20) fail('the one waiting did not get the time');
    await wait(100);
  }
}
async function getsNothing(c, k, e) {
  await wait(150);
  eq((await bookings(c, k, e.date)).length, 0, 'appointments of the one waiting');
  ok(await waits(c, k, e), 'the entry is no longer waiting');
}

const PERSON = ['id', 'name', 'role', 'service_ids', 'hours', 'credit_minor'];
const APPOINTMENT = ['id', 'client_id', 'professional_id', 'service_id', 'branch_id', 'status', 'start', 'end', 'price_minor', 'deposit_minor', 'refunded_minor'];
const ENTRY = ['id', 'client_id', 'professional_id', 'service_id', 'date', 'status', 'appointment_id'];

const list = [
  // What the rest of the brief says.
  ['health, a branch and a service', [], async (c) => {
    c.expectStatus(await c.req('GET', '/health'), 200, 'health');
    const b = await post(c, c.adminKey, '/branches', { name: 'North', rooms: 4 });
    c.expectStatus(b, 201, 'a new branch');
    has(b.json, ['id'], 'the branch'); eq(b.json.name, 'North', 'name'); eq(b.json.rooms, 4, 'rooms');
    const s = await post(c, c.adminKey, '/services', { name: 'Massage', minutes: 45, price_minor: 4000 });
    c.expectStatus(s, 201, 'a new service');
    has(s.json, ['id'], 'the service'); eq(s.json.name, 'Massage', 'name'); eq(s.json.minutes, 45, 'minutes'); eq(s.json.price_minor, 4000, 'price');
  }],
  ['a client and their credit', [], async (c) => {
    const r = await post(c, c.adminKey, '/people', { name: 'Ada', role: 'client' });
    c.expectStatus(r, 201, 'a new client');
    has(r.json, [...PERSON, 'api_key'], 'the client');
    eq(r.json.name, 'Ada', 'name'); eq(r.json.role, 'client', 'role'); eq(r.json.service_ids, null, 'service_ids'); eq(r.json.hours, null, 'hours'); eq(r.json.credit_minor, 0, 'credit');
    const p = await pay(c, r.json, 1500);
    c.expectStatus(p, 201, 'a payment'); has(p.json, PERSON, 'the client'); eq(p.json.credit_minor, 1500, 'credit');
    eq(good(await pay(c, r.json, 700), 'a payment').credit_minor, 2200, 'credit after two payments');
    for (const key of [c.adminKey, r.json.api_key]) {
      const g = await c.req('GET', `/people/${r.json.id}`, { key });
      c.expectStatus(g, 200, 'the client'); has(g.json, PERSON, 'the client'); ok(!('api_key' in g.json), 'the key is shown'); eq(g.json.credit_minor, 2200, 'credit');
    }
  }],
  ['a professional', [], async (c) => {
    const b = await branch(c), s = [await service(c), await service(c)];
    const hours = [{ weekday: 1, branch_id: b, from: '10:00', to: '18:00' }, { weekday: 4, branch_id: b, from: '09:00', to: '13:30' }];
    const r = await post(c, c.adminKey, '/people', { name: 'Eve', role: 'professional', service_ids: s, hours });
    c.expectStatus(r, 201, 'a new professional');
    ok(typeof r.json?.api_key === 'string', 'no api_key');
    const g = await c.req('GET', `/people/${r.json.id}`, { key: r.json.api_key });
    c.expectStatus(g, 200, 'the professional');
    for (const p of [r.json, g.json]) {
      has(p, PERSON, 'the professional'); eq(p.role, 'professional', 'role'); eq(p.credit_minor, null, 'credit');
      eq(p.service_ids?.map(String).sort().join(), s.map(String).sort().join(), 'service_ids');
      const line = (h) => [h.weekday, h.branch_id, h.from, h.to].join(' ');
      eq(p.hours?.map(line).sort().join(), hours.map(line).sort().join(), 'hours');
    }
    ok(!('api_key' in g.json), 'the key is shown');
  }],
  ['a client books', [], async (c) => {
    const { b, s, p, k } = await shop(c, { minutes: 45, price: 4000 });
    const start = at(5, '10:15');
    const r = await book(c, k, p, s, start);
    c.expectStatus(r, 201, 'a booking');
    const a = r.json;
    has(a, APPOINTMENT, 'the appointment');
    ok(sameId(a.client_id, k.id) && sameId(a.professional_id, p.id) && sameId(a.service_id, s) && sameId(a.branch_id, b), 'wrong ids');
    eq(a.status, 'booked', 'status'); eq(a.start, start, 'start'); eq(a.end, at(5, '11:00'), 'end'); eq(a.price_minor, 4000, 'price'); eq(a.refunded_minor, 0, 'refunded');
    ok(isInt(a.deposit_minor), 'the deposit is not an integer');
    eq(await credit(c, k), PLENTY - a.deposit_minor, 'credit after the booking');
  }],
  ['the back office books, and the weekday says the branch', [], async (c) => {
    const s = await service(c), k = await client(c), b = [await branch(c), await branch(c)], dates = [day(4), day(5)];
    const p = await person(c, { role: 'professional', service_ids: [s], hours: dates.map((d, i) => ({ weekday: weekday(d), branch_id: b[i], from: '08:00', to: '20:00' })) });
    for (const i of [0, 1]) {
      const r = await office(c, k, p, s, `${dates[i]}T12:00:00Z`);
      c.expectStatus(r, 201, 'a booking'); eq(r.json.status, 'booked', 'status');
      ok(sameId(r.json.client_id, k.id), 'wrong client'); ok(sameId(r.json.branch_id, b[i]), 'wrong branch');
    }
  }],
  ['bookings that cannot be', [], async (c) => {
    const b = await branch(c), s = await service(c), other = await service(c), k = await client(c), date = day(6);
    const p = await person(c, { role: 'professional', service_ids: [s], hours: [{ weekday: weekday(date), branch_id: b, from: '10:00', to: '14:00' }] });
    refused(await book(c, k, p, other, `${date}T11:00:00Z`), 'a service they do not do');
    refused(await book(c, k, p, s, at(7, '11:00')), 'a day off');
    refused(await book(c, k, p, s, `${date}T16:00:00Z`), 'out of hours');
    await booked(c, k, p, s, `${date}T11:00:00Z`);
  }],
  ['one client at a time', [], async (c) => {
    const { s, p, k } = await shop(c, { minutes: 60 }), l = await client(c);
    const a = await booked(c, k, p, s, at(5, '10:00'));
    refused(await book(c, l, p, s, at(5, '10:00')), 'the same time');
    refused(await book(c, l, p, s, at(5, '10:30')), 'a time in the middle');
    good(await cancel(c, k.key, a), 'cancelling');
    await booked(c, l, p, s, at(5, '10:00'));
  }],
  ['the agenda of each one', [], async (c) => {
    const { b, s, p, k } = await shop(c), q = await pro(c, b, s), l = await client(c), date = day(8);
    const a = await booked(c, k, p, s, at(8, '10:00')), z = await booked(c, l, q, s, at(8, '12:00')), next = await booked(c, k, p, s, at(9, '10:00'));
    const e = await joined(c, k, q, s, date), f = await joined(c, l, p, s, date);
    const check = async (key, mine, others, waiting, notWaiting) => {
      const r = await c.req('GET', `/agenda?date=${date}`, { key });
      c.expectStatus(r, 200, 'the agenda');
      const in_ = (some, x) => some.some((y) => sameId(x.id, y.id));
      ok(mine.every((x) => in_(r.json.appointments, x)), 'an appointment is missing');
      ok(!others.some((x) => in_(r.json.appointments, x)), 'an appointment should not be there');
      ok(waiting.every((x) => in_(r.json.waiting, x)), 'an entry is missing');
      ok(!notWaiting.some((x) => in_(r.json.waiting, x)), 'an entry should not be there');
      for (const x of r.json.appointments) has(x, APPOINTMENT, 'the appointment');
      for (const x of r.json.waiting) has(x, ENTRY, 'the entry');
    };
    await check(k.key, [a], [z, next], [e], [f]);
    await check(l.key, [z], [a, next], [f], [e]);
    await check(p.key, [a], [z, next], [f], [e]);
    await check(c.adminKey, [a, z], [next], [e, f], []);
  }],
  ['moving', [], async (c) => {
    const { s, p, k } = await shop(c, { minutes: 60 }), l = await client(c);
    const a = await booked(c, k, p, s, at(5, '10:00'));
    await booked(c, l, p, s, at(5, '15:00'));
    refused(await move(c, k.key, a, at(5, '15:00')), 'moving to a taken time');
    ok(same((await seen(c, k.key, a)).start, a.start), 'a refused move changed the start');
    const r = await move(c, k.key, a, at(5, '10:30'));
    c.expectStatus(r, 200, 'moving over its own time');
    has(r.json, APPOINTMENT, 'the appointment'); ok(sameId(r.json.id, a.id), 'another id'); eq(r.json.status, 'booked', 'status');
    ok(same(r.json.start, at(5, '10:30')) && same(r.json.end, at(5, '11:30')), 'wrong times');
    ok(same(good(await move(c, c.adminKey, a, at(6, '12:00')), 'a move by the back office').start, at(6, '12:00')), 'wrong start');
    ok(!(await seen(c, k.key, a)), 'it is still on the old day');
  }],
  ['cancelling', [], async (c) => {
    const { s, p, k } = await shop(c);
    for (const [i, key] of [k.key, p.key, c.adminKey].entries()) {
      const a = await booked(c, k, p, s, at(5, `1${i}:00`)), r = await cancel(c, key, a);
      c.expectStatus(r, 200, 'cancelling'); has(r.json, APPOINTMENT, 'the appointment'); ok(sameId(r.json.id, a.id), 'another id'); eq(r.json.status, 'cancelled', 'status');
      refused(await move(c, k.key, a, at(6, '10:00')), 'moving a cancelled one');
    }
  }],
  ['joining the list and leaving it', [], async (c) => {
    await calm();
    const { s, p, k } = await shop(c), date = day(0);
    const r = await join(c, k, p, s, date);
    c.expectStatus(r, 201, 'joining');
    has(r.json, ENTRY, 'the entry');
    ok(sameId(r.json.client_id, k.id) && sameId(r.json.professional_id, p.id) && sameId(r.json.service_id, s), 'wrong ids');
    eq(r.json.date, date, 'date'); eq(r.json.status, 'waiting', 'status'); eq(r.json.appointment_id, null, 'appointment_id');
    const out = await post(c, k.key, `/waitlist/${r.json.id}/leave`);
    c.expectStatus(out, 200, 'leaving'); has(out.json, ENTRY, 'the entry'); eq(out.json.status, 'left', 'status');
    ok(!(await waits(c, k, r.json)), 'it still waits');
    refused(await join(c, k, p, s, day(-2)), 'a day that has passed');
  }],
  ['a cancelled time goes to the one waiting', [], async (c) => {
    const { b, s, k } = await shop(c), other = await service(c, 20, 900), p = await pro(c, b, [s, other]), l = await client(c), start = at(6, '11:00');
    const a = await booked(c, k, p, s, start), e = await joined(c, l, p, other, day(6));
    good(await cancel(c, k.key, a), 'cancelling');
    const got = await gets(c, l, start);
    ok(sameId(got.service_id, other) && sameId(got.professional_id, p.id), 'wrong appointment'); eq(got.price_minor, 900, 'price');
    ok(!(await waits(c, l, e)), 'it still waits');
  }],
  ['a moved time goes to the one waiting', [], async (c) => {
    const { s, p, k } = await shop(c), l = await client(c), start = at(6, '11:00');
    const a = await booked(c, k, p, s, start), e = await joined(c, l, p, s, day(6)), z = await joined(c, l, p, s, day(9));
    good(await move(c, k.key, a, at(7, '11:00')), 'moving');
    await gets(c, l, start);
    ok(!(await waits(c, l, e)), 'it still waits'); ok(await waits(c, l, z), 'the entry of another day does not wait');
  }],
  ['who is let in', [], async (c) => {
    const { b, s, p, k } = await shop(c), a = await booked(c, k, p, s, at(5, '10:00'));
    for (const key of [undefined, `no-${randomUUID()}`]) {
      refused(await c.req('GET', `/people/${k.id}`, { key }), 'a person without a good key');
      refused(await c.req('GET', `/agenda?date=${day(5)}`, { key }), 'the agenda without a good key');
      refused(await post(c, key, '/branches', { name: 'X', rooms: 1 }), 'a branch without a good key');
      refused(await cancel(c, key, a), 'cancelling without a good key');
    }
    for (const key of [k.key, p.key]) {
      refused(await post(c, key, '/branches', { name: 'X', rooms: 1 }), 'a new branch');
      refused(await post(c, key, '/services', { name: 'X', minutes: 30, price_minor: 1000 }), 'a new service');
      refused(await post(c, key, '/people', { name: 'X', role: 'client' }), 'a new person');
      refused(await post(c, key, `/clients/${k.id}/credit`, { amount_minor: 100 }, randomUUID()), 'a payment');
      refused(await c.req('GET', `/reports/branch?branch_id=${b}&month=${day(5).slice(0, 7)}`, { key }), 'the report');
    }
    refused(await book(c, p, p, s, at(5, '12:00')), 'a booking by a professional');
    refused(await move(c, p.key, a, at(5, '14:00')), 'a move by a professional');
    refused(await join(c, p, p, s, day(5)), 'a professional in the list');
    refused(await result(c, k.key, a, 'done'), 'a result by a client');
    eq((await seen(c, k.key, a)).status, 'booked', 'status');
  }],
  ['the report of a branch without results', [], async (c) => {
    const { b, s, p, k } = await shop(c, { price: 4000 }), a = await booked(c, k, p, s, at(5, '10:00')), month = day(5).slice(0, 7);
    await booked(c, k, p, s, at(5, '13:00'));
    const x = good(await cancel(c, c.adminKey, a), 'cancelling');
    const r = await c.req('GET', `/reports/branch?branch_id=${b}&month=${month}`, { key: c.adminKey });
    c.expectStatus(r, 200, 'the report');
    ok(sameId(r.json.branch_id, b), 'wrong branch'); eq(r.json.month, month, 'month'); eq(r.json.done, 0, 'done'); eq(r.json.no_shows, 0, 'no_shows');
    eq(r.json.income_minor, x.deposit_minor - x.refunded_minor, 'income'); eq(JSON.stringify(r.json.professionals), '[]', 'professionals');
  }],

  // One rule each.
  ['the hours of a professional', ['r01'], async (c) => {
    const { s, p, k } = await shop(c, { minutes: 60, from: '10:00', to: '13:00' });
    refused(await book(c, k, p, s, at(5, '12:15')), 'the end is out of hours');
    refused(await office(c, k, p, s, at(5, '12:45')), 'the end is out of hours');
    await booked(c, k, p, s, at(5, '12:00'));
  }],
  ['the minutes of a start', ['r02'], async (c) => {
    const { s, p, k } = await shop(c);
    for (const time of ['10:05', '10:20', '10:50']) refused(await book(c, k, p, s, at(5, time)), time);
    refused(await office(c, k, p, s, at(5, '10:10')), '10:10');
    await booked(c, k, p, s, at(5, '10:45'));
  }],
  ['between two appointments', ['r03'], async (c) => {
    const { b, k } = await shop(c), s = await service(c, 45), short = await service(c, 35), p = await pro(c, b, [s, short]), l = await client(c), m = await client(c);
    await booked(c, k, p, s, at(5, '12:00'));
    refused(await book(c, l, p, s, at(5, '11:15')), 'right before');
    refused(await book(c, l, p, s, at(5, '12:45')), 'right after');
    await booked(c, l, p, short, at(5, '11:15'));
    await booked(c, m, p, s, at(5, '13:00'));
  }],
  ['the rooms', ['r04'], async (c) => {
    const { b, s, p, k } = await shop(c, { rooms: 2, minutes: 60 }), q = await pro(c, b, s), r = await pro(c, b, s), l = await client(c), m = await client(c);
    await booked(c, k, p, s, at(5, '10:00')); await booked(c, l, q, s, at(5, '10:30'));
    refused(await book(c, m, r, s, at(5, '10:15')), 'no room');
    refused(await office(c, m, r, s, at(5, '10:30')), 'no room');
    await booked(c, m, r, s, at(5, '11:00'));
  }],
  ['the rooms at each moment', ['r04'], async (c) => {
    const { b, s, p, k } = await shop(c, { rooms: 2 }), long = await service(c, 60), q = await pro(c, b, s), r = await pro(c, b, long), l = await client(c), m = await client(c);
    await booked(c, k, p, s, at(5, '10:00')); await booked(c, l, q, s, at(5, '10:30'));
    await booked(c, m, r, long, at(5, '10:00'));
  }],
  ['two appointments of a client', ['r05'], async (c) => {
    const { s, p, k } = await shop(c, { minutes: 60 }), q = await pro(c, await branch(c), s);
    await booked(c, k, p, s, at(5, '10:00'));
    refused(await book(c, k, q, s, at(5, '10:30')), 'at the same time');
    refused(await office(c, k, q, s, at(5, '10:00')), 'at the same time');
    await booked(c, k, q, s, at(5, '11:00'));
  }],
  ['how late', ['r06'], async (c) => {
    const { s, p, k } = await shop(c, { minutes: 5 }), l = await client(c), now = Date.now(), soon = iso(floor(now + 2 * HOUR - MIN));
    refused(await book(c, k, p, s, soon), 'too late for a client');
    refused(await book(c, k, p, s, at(-1, '12:00')), 'a client in the past');
    await booked(c, k, p, s, iso(ceil(now + 2 * HOUR + 2 * MIN)));
    await placed(c, l, p, s, soon);
    await placed(c, l, p, s, at(-1, '12:00'));
  }],
  ['how far', ['r07'], async (c) => {
    const { s, p, k } = await shop(c);
    refused(await book(c, k, p, s, at(61, '12:00')), 'too far for a client');
    refused(await office(c, k, p, s, at(61, '12:00')), 'too far for the back office');
    await booked(c, k, p, s, at(59, '12:00')); await placed(c, k, p, s, at(59, '15:00'));
  }],
  ['how many still to come', ['r08'], async (c) => {
    const { s, p, k } = await shop(c);
    const a = await booked(c, k, p, s, at(4, '12:00')); await booked(c, k, p, s, at(5, '12:00')); await placed(c, k, p, s, at(6, '12:00'));
    refused(await book(c, k, p, s, at(7, '12:00')), 'one more');
    refused(await office(c, k, p, s, at(7, '12:00')), 'one more from the back office');
    good(await move(c, k.key, a, at(8, '12:00')), 'moving one of them');
    good(await cancel(c, k.key, a), 'cancelling');
    await booked(c, k, p, s, at(7, '12:00'));
  }],
  ['the ones who do not come', ['r09'], async (c) => {
    const { s, p, k } = await shop(c), a = await booked(c, k, p, s, at(5, '12:00'));
    for (const time of ['06:00', '08:00', '10:00']) {
      if (time === '10:00') good(await cancel(c, k.key, await booked(c, k, p, s, at(6, '12:00'))), 'cancelling');
      good(await result(c, c.adminKey, await placed(c, k, p, s, at(-1, time)), 'no_show'), 'a result');
    }
    refused(await book(c, k, p, s, at(6, '15:00')), 'a booking');
    refused(await move(c, k.key, a, at(5, '15:00')), 'a move');
    await placed(c, k, p, s, at(6, '15:00'));
    good(await move(c, c.adminKey, a, at(5, '15:00')), 'a move by the back office');
  }],
  ['the same booking again', ['r10'], async (c) => {
    const { s, p, k } = await shop(c, { price: 4000 }), l = await client(c), key = randomUUID(), start = at(5, '12:00');
    const a = await booked(c, k, p, s, start, key), left = await credit(c, k);
    const again = good(await book(c, k, p, s, start, key), 'the same call');
    for (const f of APPOINTMENT) eq(String(again[f]), String(a[f]), f);
    eq(await credit(c, k), left, 'credit'); eq((await bookings(c, k, day(5))).length, 1, 'appointments');
    const z = await booked(c, l, p, s, at(5, '15:00'), key);
    ok(!sameId(z.id, a.id) && sameId(z.client_id, l.id), 'the answer of another caller');
    const office1 = await placed(c, k, p, s, at(6, '12:00'), `${key}-2`);
    ok(sameId((await placed(c, k, p, s, at(6, '12:00'), `${key}-2`)).id, office1.id), 'another appointment');
  }],
  ['the same payment again', ['r10'], async (c) => {
    const k = await client(c, 0), key = randomUUID();
    good(await pay(c, k, 1000, key), 'a payment'); good(await pay(c, k, 500), 'another payment');
    eq(good(await pay(c, k, 1000, key), 'the same payment').credit_minor, 1000, 'the first answer');
    eq(await credit(c, k), 1500, 'credit');
    good(await pay(c, k, 1000), 'a payment with another key'); eq(await credit(c, k), 2500, 'credit');
  }],
  ['the same call after a refusal', ['r10'], async (c) => {
    const { s, p, k } = await shop(c), l = await client(c), key = randomUUID(), start = at(5, '12:00');
    const a = await booked(c, k, p, s, start);
    refused(await book(c, l, p, s, start, key), 'a taken time');
    good(await cancel(c, k.key, a), 'cancelling');
    const z = await booked(c, l, p, s, start, key);
    ok(sameId((await booked(c, l, p, s, start, key)).id, z.id), 'another appointment');
  }],
  ['the deposit', ['r11'], async (c) => {
    const { b, k } = await shop(c); let left = PLENTY;
    const prices = [[4000, 1200], [2005, 602], [2004, 601]];
    for (const [i, [price, deposit]] of prices.entries()) {
      const s = await service(c, 30, price), a = await booked(c, k, await pro(c, b, s), s, at(5 + i, '12:00'));
      eq(a.deposit_minor, deposit, `deposit of ${price}`); eq(await credit(c, k), left -= deposit, 'credit');
    }
  }],
  ['cheap services', ['r12'], async (c) => {
    const { b, k } = await shop(c);
    for (const [i, price] of [1999, 600].entries()) {
      const s = await service(c, 30, price), a = await booked(c, k, await pro(c, b, s), s, at(5 + i, '12:00'));
      eq(a.deposit_minor, 0, `deposit of ${price}`); eq(await credit(c, k), PLENTY, 'credit');
    }
  }],
  ['without credit', ['r13'], async (c) => {
    const { s, p, k } = await shop(c, { price: 4000, credit: 0 });
    refused(await book(c, k, p, s, at(5, '12:00')), 'a booking');
    refused(await office(c, k, p, s, at(5, '12:00')), 'a booking by the back office');
    eq(await credit(c, k), 0, 'credit'); eq((await bookings(c, k, day(5))).length, 0, 'appointments');
    good(await pay(c, k, 10000), 'a payment');
    await booked(c, k, p, s, at(5, '12:00'));
  }],
  ['the most credit', ['r14'], async (c) => {
    const k = await client(c, 0);
    good(await pay(c, k, 30000), 'a payment');
    refused(await pay(c, k, 20001), 'too much'); eq(await credit(c, k), 30000, 'credit');
    good(await pay(c, k, 20000), 'up to the most'); eq(await credit(c, k), 50000, 'credit');
    refused(await pay(c, k, 1), 'one more cent'); eq(await credit(c, k), 50000, 'credit');
  }],
  ['until when it can move', ['r15'], async (c) => {
    const { s, p, k } = await shop(c, { minutes: 5 }), now = Date.now();
    const a = await booked(c, k, p, s, iso(floor(now + 24 * HOUR - MIN))), z = await booked(c, k, p, s, iso(ceil(now + 24 * HOUR + 2 * MIN)));
    refused(await move(c, k.key, a, at(5, '12:00')), 'a late move');
    good(await move(c, k.key, z, at(6, '12:00')), 'a move in time');
    good(await move(c, c.adminKey, a, at(5, '12:00')), 'a late move by the back office');
  }],
  ['how many moves', ['r16'], async (c) => {
    const { s, p, k } = await shop(c), a = await booked(c, k, p, s, at(5, '12:00'));
    good(await move(c, k.key, a, at(6, '12:00')), 'a move'); good(await move(c, c.adminKey, a, at(7, '12:00')), 'a move');
    refused(await move(c, k.key, a, at(8, '12:00')), 'a third move'); refused(await move(c, c.adminKey, a, at(8, '12:00')), 'a third move by the back office');
  }],
  ['the money of a move', ['r17'], async (c) => {
    const { s, p, k } = await shop(c, { price: 4000 }), a = await booked(c, k, p, s, at(5, '12:00')), left = await credit(c, k);
    for (const [key, start] of [[k.key, at(6, '12:00')], [c.adminKey, at(7, '12:00')]]) {
      const m = good(await move(c, key, a, start), 'a move');
      eq(m.deposit_minor, a.deposit_minor, 'deposit'); eq(m.refunded_minor, 0, 'refunded'); eq(await credit(c, k), left, 'credit');
    }
  }],
  ['a client cancels', ['r18'], async (c) => {
    const { s, p, k } = await shop(c, { minutes: 5, price: 4000 }), now = Date.now();
    const late = await booked(c, k, p, s, iso(floor(now + 24 * HOUR - MIN))), left = await credit(c, k), early = await booked(c, k, p, s, iso(ceil(now + 24 * HOUR + 2 * MIN)));
    ok(early.deposit_minor > 0, 'no deposit');
    eq(good(await cancel(c, k.key, early), 'cancelling').refunded_minor, early.deposit_minor, 'refunded in time'); eq(await credit(c, k), left, 'credit');
    eq(good(await cancel(c, k.key, late), 'cancelling').refunded_minor, 0, 'refunded late'); eq(await credit(c, k), left, 'credit');
  }],
  ['the others cancel', ['r19'], async (c) => {
    const { s, p, k } = await shop(c, { minutes: 5, price: 4000 }), start = floor(Date.now() + 12 * HOUR);
    for (const [i, key] of [p.key, c.adminKey].entries()) {
      const a = await booked(c, k, p, s, iso(start + i * HOUR));
      ok(a.deposit_minor > 0, 'no deposit');
      good(await cancel(c, key, a), 'cancelling');
      eq((await seen(c, c.adminKey, a)).refunded_minor, a.deposit_minor, 'refunded'); eq(await credit(c, k), PLENTY, 'credit');
    }
  }],
  ['cancelling after the start', ['r20'], async (c) => {
    const { s, p, k } = await shop(c), a = await placed(c, k, p, s, at(-1, '12:00'));
    for (const key of [k.key, p.key, c.adminKey]) refused(await cancel(c, key, a), 'cancelling after the start');
    eq((await seen(c, c.adminKey, a)).status, 'booked', 'status');
  }],
  ['from when there is a result', ['r21'], async (c) => {
    await calm();
    const { s, p, k } = await shop(c, { minutes: 5 }), next = await booked(c, k, p, s, at(3, '12:00')), start = floor(Date.now());
    refused(await result(c, c.adminKey, next, 'done'), 'done before the start'); refused(await result(c, p.key, next, 'no_show'), 'no_show before the start');
    const now = await placed(c, k, p, s, iso(start)), past = await placed(c, k, p, s, iso(start - QUARTER));
    refused(await result(c, p.key, now, 'no_show'), 'no_show too soon');
    eq(good(await result(c, p.key, now, 'done'), 'done after the start').status, 'done', 'status');
    eq(good(await result(c, p.key, past, 'no_show'), 'no_show in time').status, 'no_show', 'status');
  }],
  ['the money of the ones who do not come', ['r22'], async (c) => {
    const { s, p, k } = await shop(c, { price: 4000 }), a = await placed(c, k, p, s, at(-1, '12:00')), left = await credit(c, k);
    const r = good(await result(c, c.adminKey, a, 'no_show'), 'a result');
    eq(r.refunded_minor, 0, 'refunded'); eq(r.deposit_minor, a.deposit_minor, 'deposit'); eq(await credit(c, k), left, 'credit');
  }],
  ['a wrong result', ['r23'], async (c) => {
    const { s, p, k } = await shop(c), a = await placed(c, k, p, s, at(-1, '12:00')), old = await placed(c, k, p, s, at(-4, '12:00'));
    good(await result(c, p.key, a, 'done'), 'a result');
    eq(good(await result(c, p.key, a, 'no_show'), 'the other one').status, 'no_show', 'status'); eq(good(await result(c, c.adminKey, a, 'done'), 'the other one').status, 'done', 'status');
    good(await result(c, c.adminKey, old, 'done'), 'a result');
    refused(await result(c, c.adminKey, old, 'no_show'), 'a change after two days'); eq((await seen(c, c.adminKey, old)).status, 'done', 'status');
  }],
  ['cancelling again', ['r24'], async (c) => {
    const { s, p, k } = await shop(c, { minutes: 5, price: 4000 });
    for (const [first, start] of [[c.adminKey, at(5, '12:00')], [k.key, iso(floor(Date.now() + 12 * HOUR))]]) {
      const a = await booked(c, k, p, s, start), x = good(await cancel(c, first, a), 'cancelling'), left = await credit(c, k);
      for (const key of [k.key, c.adminKey]) {
        const y = good(await cancel(c, key, a), 'cancelling again');
        eq(y.status, 'cancelled', 'status'); eq(y.refunded_minor, x.refunded_minor, 'refunded'); eq(await credit(c, k), left, 'credit');
      }
    }
  }],
  ['the same result again', ['r24'], async (c) => {
    const { s, p, k } = await shop(c), a = await placed(c, k, p, s, at(-1, '12:00')), z = await placed(c, k, p, s, at(-1, '15:00'));
    for (const [x, value] of [[a, 'done'], [z, 'no_show']]) for (let n = 0; n < 2; n++) eq(good(await result(c, c.adminKey, x, value), 'the result').status, value, 'status');
  }],
  ['who goes first in the list', ['r25'], async (c) => {
    const { s, p, k } = await shop(c), start = at(6, '12:00'), a = await booked(c, k, p, s, start), some = [];
    for (let n = 0; n < 3; n++) { const l = await client(c); some.push([l, await joined(c, l, p, s, day(6))]); }
    good(await cancel(c, k.key, a), 'cancelling');
    await gets(c, some[0][0], start);
    for (const [l, e] of some.slice(1)) await getsNothing(c, l, e);
  }],
  ['the next one in the list', ['r26'], async (c) => {
    const { b, s, k } = await shop(c), long = await service(c, 120), p = await pro(c, b, [s, long]), l = await client(c), m = await client(c), n = await client(c), start = at(6, '12:00');
    const a = await booked(c, k, p, s, start); await booked(c, n, p, s, at(6, '13:00'));
    const e = await joined(c, l, p, long, day(6)); await joined(c, m, p, s, day(6));
    good(await cancel(c, k.key, a), 'cancelling');
    await gets(c, m, start); await getsNothing(c, l, e);
  }],
  ['the one who left the time', ['r27'], async (c) => {
    const { s, p, k } = await shop(c);
    for (const [n, leave] of [[5, (a) => cancel(c, k.key, a)], [6, (a) => cancel(c, c.adminKey, a)], [7, (a) => move(c, k.key, a, at(9, '12:00'))]]) {
      const a = await booked(c, k, p, s, at(n, '12:00')), e = await joined(c, k, p, s, day(n));
      good(await leave(a), 'leaving the time');
      await getsNothing(c, k, e);
      good(await post(c, k.key, `/waitlist/${e.id}/leave`), 'leaving the list');
    }
  }],
  ['a time that the professional cancels', ['r28'], async (c) => {
    const { s, p, k } = await shop(c), l = await client(c), a = await booked(c, k, p, s, at(6, '12:00')), e = await joined(c, l, p, s, day(6));
    good(await cancel(c, p.key, a), 'cancelling');
    await getsNothing(c, l, e);
  }],
  ['how many entries', ['r29'], async (c) => {
    const { s, p, k } = await shop(c), e = await joined(c, k, p, s, day(5)); await joined(c, k, p, s, day(6));
    refused(await join(c, k, p, s, day(7)), 'a third entry');
    good(await post(c, k.key, `/waitlist/${e.id}/leave`), 'leaving'); await joined(c, k, p, s, day(7));
  }],
  ['an entry that is no longer needed', ['r30'], async (c) => {
    const { b, s, p, k } = await shop(c), q = await pro(c, b, s), e = await joined(c, k, p, s, day(5)), f = await joined(c, k, q, s, day(5));
    await booked(c, k, p, s, at(5, '12:00'));
    ok(!(await waits(c, k, e)), 'it still waits after a booking'); ok(await waits(c, k, f), 'the entry for another professional does not wait');
    const l = await client(c), g = await joined(c, l, p, s, day(6)), a = await booked(c, l, p, s, at(7, '12:00'));
    ok(await waits(c, l, g), 'the entry for another day does not wait');
    good(await move(c, l.key, a, at(6, '12:00')), 'a move'); ok(!(await waits(c, l, g)), 'it still waits after a move');
    const m = await client(c), h = await joined(c, m, p, s, day(8)); await placed(c, m, p, s, at(8, '12:00'));
    ok(!(await waits(c, m, h)), 'it still waits after a booking by the back office');
  }],
  ['two entries for the same day', ['r30'], async (c) => {
    const { b, s, k } = await shop(c), other = await service(c, 20), p = await pro(c, b, [s, other]), l = await client(c), start = at(6, '12:00');
    const a = await booked(c, k, p, s, start), e = [await joined(c, l, p, s, day(6)), await joined(c, l, p, other, day(6))];
    good(await cancel(c, k.key, a), 'cancelling');
    await gets(c, l, start);
    for (const x of e) ok(!(await waits(c, l, x)), 'it still waits');
    eq((await bookings(c, l, day(6))).length, 1, 'appointments');
  }],
  ['the order of the agenda', ['r31'], async (c) => {
    const { b, s } = await shop(c), made = [];
    for (const time of ['15:00', '12:00', '10:00', '12:00']) made.push(await booked(c, await client(c), await pro(c, b, s), s, at(7, time)));
    good(await move(c, c.adminKey, made[0], at(7, '12:00')), 'a move');
    const got = (await agenda(c, c.adminKey, day(7))).appointments.map((a) => made.findIndex((x) => sameId(x.id, a.id))).filter((i) => i >= 0);
    eq(got.join(), '2,0,1,3', 'order');
  }],
  ['the cancelled ones in the agenda', ['r32'], async (c) => {
    const { s, p, k } = await shop(c), a = await booked(c, k, p, s, at(5, '12:00'));
    good(await cancel(c, k.key, a), 'cancelling');
    for (const key of [k.key, c.adminKey]) eq((await seen(c, key, a))?.status, 'cancelled', 'status');
    ok(!(await seen(c, p.key, a)), 'the professional sees it');
  }],
  ['the money that a professional sees', ['r33'], async (c) => {
    const { s, p, k } = await shop(c, { price: 4000 }), a = await booked(c, k, p, s, at(5, '12:00'));
    const hidden = (x, what) => { for (const f of ['price_minor', 'deposit_minor', 'refunded_minor']) eq(x?.[f], null, `${what}: ${f}`); };
    hidden(await seen(c, p.key, a), 'the agenda'); eq((await seen(c, k.key, a)).price_minor, 4000, 'the price for the client');
    hidden(good(await cancel(c, p.key, a), 'cancelling'), 'cancelling'); eq((await seen(c, c.adminKey, a)).price_minor, 4000, 'the price for the back office');
  }],
  ['what is of somebody else', ['r34'], async (c) => {
    const { b, s, p, k } = await shop(c), q = await pro(c, b, s), l = await client(c), a = await booked(c, k, p, s, at(5, '12:00')), e = await joined(c, k, p, s, day(6));
    const lost = (res, what) => eq(res.status, 404, `${what}: status`);
    for (const [x, y] of [[l, k], [p, k], [k, p]]) lost(await c.req('GET', `/people/${y.id}`, { key: x.key }), 'a person');
    lost(await cancel(c, l.key, a), 'cancelling'); lost(await cancel(c, q.key, a), 'cancelling'); lost(await move(c, l.key, a, at(5, '15:00')), 'moving'); lost(await result(c, q.key, a, 'done'), 'a result');
    lost(await post(c, l.key, `/waitlist/${e.id}/leave`), 'leaving');
    eq((await seen(c, k.key, a)).status, 'booked', 'status'); ok(await waits(c, k, e), 'it no longer waits');
  }],
  ['the cents of a commission', ['r35'], async (c) => {
    const { b, s, p, k } = await shop(c, { price: 1004 }), other = await service(c, 30, 1002), q = await pro(c, b, other), month = day(-1).slice(0, 7);
    for (const time of ['08:00', '10:00', '12:00']) good(await result(c, c.adminKey, await placed(c, k, p, s, at(-1, time)), 'done'), 'a result');
    good(await result(c, c.adminKey, await placed(c, k, q, other, at(-1, '14:00')), 'done'), 'a result');
    const r = await report(c, b, month), of = (x) => r.professionals.find((y) => sameId(y.professional_id, x.id))?.commission_minor;
    eq(of(p), 1204, 'commission'); eq(of(q), 400, 'commission');
  }],
  ['the order of the report', ['r36'], async (c) => {
    const { b, s, p, k } = await shop(c), more = await service(c, 30, 1500), q = await pro(c, b, more), r = await pro(c, b, s), t = await pro(c, b, s), made = [];
    for (const [x, y, time] of [[t, s, '08:00'], [r, s, '10:00'], [q, more, '12:00'], [p, s, '14:00']]) made.push(await placed(c, k, x, y, at(-1, time)));
    for (const a of made) good(await result(c, c.adminKey, a, 'done'), 'a result');
    eq((await report(c, b, day(-1).slice(0, 7))).professionals.map((x) => x.professional_id).join(), [q, p, r, t].map((x) => x.id).join(), 'order');
  }],

  // Several rules at once.
  ['the first price with a deposit', ['r11', 'r12'], async (c) => {
    const { s, p, k } = await shop(c, { price: 2000 });
    eq((await booked(c, k, p, s, at(5, '12:00'))).deposit_minor, 600, 'deposit');
  }],
  ['credit to the cent', ['r11', 'r13'], async (c) => {
    const { s, p, k } = await shop(c, { price: 4000, credit: 1199 });
    refused(await book(c, k, p, s, at(5, '12:00')), 'a cent is missing');
    good(await pay(c, k, 1), 'a payment'); await booked(c, k, p, s, at(5, '12:00')); eq(await credit(c, k), 0, 'credit');
  }],
  ['money back above the most', ['r14', 'r19'], async (c) => {
    const { s, p, k } = await shop(c, { price: 4000 }), a = await booked(c, k, p, s, at(5, '12:00'));
    good(await pay(c, k, 50000 - await credit(c, k)), 'a payment'); good(await cancel(c, c.adminKey, a), 'cancelling');
    eq(await credit(c, k), 50000 + a.deposit_minor, 'credit');
  }],
  ['the past ones do not count as to come', ['r06', 'r08'], async (c) => {
    const { s, p, k } = await shop(c);
    await placed(c, k, p, s, at(-1, '12:00')); for (const n of [4, 5, 6]) await booked(c, k, p, s, at(n, '12:00'));
    refused(await book(c, k, p, s, at(7, '12:00')), 'one more');
  }],
  ['the ones who did not come long ago', ['r06', 'r09', 'r23'], async (c) => {
    const { s, p, k } = await shop(c);
    for (const time of ['08:00', '10:00', '12:00']) good(await result(c, c.adminKey, await placed(c, k, p, s, at(-93, time)), 'no_show'), 'a result');
    await booked(c, k, p, s, at(5, '12:00'));
  }],
  ['a move after the start', ['r06', 'r15'], async (c) => {
    const { s, p, k } = await shop(c), a = await placed(c, k, p, s, at(-1, '12:00'));
    for (const key of [k.key, c.adminKey]) refused(await move(c, key, a, at(5, '12:00')), 'a move after the start');
  }],
  ['the money in a result', ['r06', 'r33'], async (c) => {
    const { s, p, k } = await shop(c, { price: 4000 }), a = good(await result(c, p.key, await placed(c, k, p, s, at(-1, '12:00')), 'done'), 'a result');
    for (const f of ['price_minor', 'deposit_minor', 'refunded_minor']) eq(a[f], null, f);
  }],
  ['the list and a time that is too near', ['r06', 'r26'], async (c) => {
    const { s, p, k } = await shop(c, { minutes: 5 }), l = await client(c), start = iso(ceil(Date.now() + HOUR));
    const a = await placed(c, k, p, s, start), e = await joined(c, l, p, s, dayOf(start));
    good(await cancel(c, c.adminKey, a), 'cancelling');
    await getsNothing(c, l, e);
  }],
  ['the list and the credit', ['r13', 'r26'], async (c) => {
    const { s, p, k } = await shop(c, { price: 4000 }), l = await client(c, 0), m = await client(c), start = at(6, '12:00');
    const a = await booked(c, k, p, s, start), e = await joined(c, l, p, s, day(6)); await joined(c, m, p, s, day(6));
    good(await cancel(c, k.key, a), 'cancelling');
    const got = await gets(c, m, start); eq(await credit(c, m), PLENTY - got.deposit_minor, 'credit'); await getsNothing(c, l, e);
  }],
  ['results and their report', ['r06', 'r21'], async (c) => {
    const { b, s, p, k } = await shop(c), q = await pro(c, b, s), date = day(-1);
    for (const [x, key, time, value] of [[p, p.key, '08:00', 'done'], [p, c.adminKey, '10:00', 'done'], [q, q.key, '12:00', 'no_show']]) {
      const r = await result(c, key, await placed(c, k, x, s, `${date}T${time}:00Z`), value);
      c.expectStatus(r, 200, 'a result'); has(r.json, APPOINTMENT, 'the appointment'); eq(r.json.status, value, 'status');
    }
    const lost = (await agenda(c, c.adminKey, date)).appointments.find((a) => sameId(a.professional_id, q.id)), r = await report(c, b, date.slice(0, 7));
    eq(r.done, 2, 'done'); eq(r.no_shows, 1, 'no_shows'); eq(r.income_minor, 2000 + lost.deposit_minor - lost.refunded_minor, 'income');
    eq(r.professionals.length, 1, 'professionals'); ok(sameId(r.professionals[0].professional_id, p.id), 'wrong professional'); eq(r.professionals[0].done, 2, 'done'); eq(r.professionals[0].commission_minor, 800, 'commission');
  }],
  ['the income of the deposits that stay', ['r06', 'r18', 'r19', 'r21', 'r22'], async (c) => {
    const { b, s, p, k } = await shop(c, { minutes: 5, price: 4000 }), start = floor(Date.now() + 12 * HOUR);
    const past = await placed(c, k, p, s, at(-1, '12:00')); good(await result(c, c.adminKey, past, 'no_show'), 'a result');
    const late = await booked(c, k, p, s, iso(start)), back = await booked(c, k, p, s, iso(start + HOUR));
    good(await cancel(c, k.key, late), 'cancelling'); good(await cancel(c, c.adminKey, back), 'cancelling');
    let income = 0; for (const month of new Set([past, late, back].map((a) => a.start.slice(0, 7)))) income += (await report(c, b, month)).income_minor;
    eq(income, past.deposit_minor + late.deposit_minor, 'income');
  }],
];

export const tests = list.map(([title, rules, fn], i) => ({ id: `t${String(i + 1).padStart(2, '0')}`, name: title, rules, fn: async (c) => { await calm(DAY); await fn(c); } }));
