// Gauge for the booking service: black-box HTTP checks that a developer runs while building it.
// It creates its own rooms, customers and days on every run, so it can run many times on the same database.
import { eq, ok, fail, intField } from '../../suites/lib.mjs';
import { randomInt, randomUUID } from 'node:crypto';

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const RUN = randomUUID().slice(0, 8);
const HOURS = Array.from({ length: 14 }, (_, i) => i + 9); // 9 to 22: the hours at which a booking can start
const hhmm = (h) => `${String(h).padStart(2, '0')}:00`;
const list = (hours) => hours.map(hhmm).join(' ');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const same = (a, b) => String(a) === String(b);
const show = (res) => `HTTP ${res.status} ${res.text.slice(0, 200)}`;
const good = (res) => res.status >= 200 && res.status < 300;
const active = (b) => b.status === 'pending' || b.status === 'confirmed';

// ---- days and times (UTC) ----
let cursor = Date.UTC(2031, 0, 1) + randomInt(0, 12000) * DAY;
const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');
const dayOf = (ms) => iso(ms).slice(0, 10);
const at = (day, hour) => iso(day + hour * HOUR);
// A day in the far future that no other test of this run uses, nor the nine days after it.
function newDay() {
  cursor += 10 * DAY;
  return cursor;
}
// The valid start nearest to 48 hours from now, on the late side (less than 48 h) or on the early side (more than 48 h).
function near48(side) {
  const limit = Date.now() + 48 * HOUR + (side === 'late' ? -120_000 : 120_000);
  let t = side === 'late' ? Math.floor(limit / HOUR) * HOUR : Math.ceil(limit / HOUR) * HOUR;
  const step = side === 'late' ? -HOUR : HOUR;
  while (!HOURS.includes(new Date(t).getUTCHours())) t += step;
  return t;
}

// ---- prices, always with integers ----
function priceOf(hourly, startHour, hours) {
  let total = 0;
  for (let h = startHour; h < startHour + hours; h++) total += h < 18 ? hourly : Math.floor((hourly * 12 + 5) / 10);
  return { total, deposit: Math.ceil((total * 3) / 10) };
}

// ---- calls ----
let serial = 0;
function status(res, expected, what) {
  if (res.status !== expected) fail(`${what}: expected HTTP ${expected}, got ${show(res)}`);
}
function refused(res, what) {
  if (res.status >= 500) fail(`${what}: expected a 4xx refusal, but the service broke with ${show(res)}`);
  if (res.status < 400) fail(`${what}: expected a 4xx refusal, but the service accepted it with ${show(res)}`);
}
async function newRoom(ctx, hourly = 2600, name = `Room ${RUN} ${ctx.prefix} ${++serial}`) {
  const res = await ctx.req('POST', '/rooms', { key: ctx.adminKey, body: { name, hourly_price_minor: hourly } });
  status(res, 201, 'POST /rooms as admin');
  ok(res.json?.id !== undefined && res.json?.id !== null, `POST /rooms: the answer must include "id", got ${show(res)}`);
  return { id: res.json.id, name, hourly, json: res.json };
}
async function newCustomer(ctx) {
  const email = `band-${RUN}-${ctx.prefix}-${++serial}@example.com`.toLowerCase();
  const res = await ctx.req('POST', '/customers', { key: ctx.adminKey, body: { email, name: `Band ${serial}` } });
  status(res, 201, 'POST /customers as admin');
  ok(typeof res.json?.api_key === 'string' && res.json.api_key, `POST /customers: the answer must include a text "api_key", got ${show(res)}`);
  return { id: res.json.id, key: res.json.api_key, email, json: res.json };
}
const many = (n, make) => Promise.all(Array.from({ length: n }, (_, i) => make(i)));

const book = (ctx, who, room, start, hours, idem = randomUUID()) =>
  ctx.req('POST', '/bookings', { key: who.key, body: { room_id: room.id, start, hours }, headers: { 'Idempotency-Key': idem } });

function checkBooking(b, what) {
  for (const f of ['id', 'room_id', 'start', 'hours', 'status']) ok(b?.[f] !== undefined && b[f] !== null, `${what}: the booking must include "${f}", got ${JSON.stringify(b)}`);
  for (const f of ['hours', 'total_minor', 'deposit_minor', 'refund_minor']) intField(b, f, what);
}
async function bookOk(ctx, who, room, start, hours, why = '') {
  const what = `booking ${hours} h at ${start}${why ? ` (${why})` : ''}`;
  const res = await book(ctx, who, room, start, hours);
  status(res, 201, what);
  checkBooking(res.json, what);
  eq(res.json.status, 'pending', `${what}: status of the new booking`);
  return res.json;
}
async function read(ctx, id, key = ctx.adminKey) {
  const res = await ctx.req('GET', `/bookings/${encodeURIComponent(String(id))}`, { key });
  status(res, 200, `GET /bookings/${id}`);
  return res.json;
}
async function mine(ctx, who) {
  const res = await ctx.req('GET', '/bookings', { key: who.key });
  status(res, 200, 'GET /bookings as customer');
  ok(Array.isArray(res.json?.bookings), `GET /bookings: expected {"bookings": [...]}, got ${show(res)}`);
  return res.json.bookings;
}
const cancel = (ctx, id, key) => ctx.req('POST', `/bookings/${encodeURIComponent(String(id))}/cancel`, { key });

async function freeHours(ctx, room, day, key = ctx.adminKey) {
  const date = dayOf(day);
  const res = await ctx.req('GET', `/rooms/${encodeURIComponent(String(room.id))}/availability?date=${date}`, { key });
  status(res, 200, `GET availability of ${date}`);
  ok(Array.isArray(res.json?.free_hours), `GET availability: expected {"date", "free_hours": [...]}, got ${show(res)}`);
  eq(res.json.date, date, 'GET availability: "date"');
  return res.json.free_hours.join(' ');
}
async function report(ctx, from, to) {
  const res = await ctx.req('GET', `/reports/bookings?from=${dayOf(from)}&to=${dayOf(to)}`, { key: ctx.adminKey });
  status(res, 200, 'GET /reports/bookings as admin');
  const out = {};
  for (const f of ['confirmed_bookings', 'booked_hours', 'due_at_desk_minor', 'deposits_kept_minor']) out[f] = intField(res.json, f, 'GET /reports/bookings');
  return out;
}

// ---- the payment provider ----
// The charge may be asked for after the answer, so wait for it. After one failure the next waits are short: a service
// that never asks for a charge would otherwise need minutes to be told so by every test.
let patience = 10_000;
async function chargeOf(ctx, b) {
  const [wait, started] = [patience, Date.now()];
  do {
    const [charge] = await ctx.psp.chargesFor(b.id);
    if (charge) {
      patience = 10_000;
      return charge;
    }
    await sleep(100);
  } while (Date.now() - started < wait);
  patience = 1000;
  return fail(`booking ${b.id} was accepted, but ${wait / 1000} s later the payment provider has no charge with that order_id: nobody will pay the deposit`);
}
// The provider sends back the order_id exactly as the service sent it (number or text).
async function eventFor(ctx, b, type = 'charge.succeeded', extra = {}) {
  const charge = await chargeOf(ctx, b);
  return { id: `evt_${RUN}_${ctx.prefix}_${++serial}`, type, order_id: charge.order_id, amount_minor: b.deposit_minor, ...extra };
}
function send(ctx, event, signing = {}) {
  const raw = JSON.stringify(event);
  return ctx.req('POST', '/webhooks/payments', { raw, headers: ctx.sign(raw, signing) });
}
// Events may be processed just after the answer, so wait a little for the status.
async function becomes(ctx, b, expected, what) {
  let now;
  for (let i = 0; i < 30; i++) {
    now = await read(ctx, b.id);
    if (now.status === expected) return now;
    await sleep(100);
  }
  return fail(`${what}: expected the booking to be "${expected}", but it is "${now.status}"`);
}
async function finish(ctx, b, type = 'charge.succeeded') {
  const res = await send(ctx, await eventFor(ctx, b, type));
  ok(good(res), `webhook ${type}, well signed and with the right amount: expected 200, got ${show(res)}`);
  return becomes(ctx, b, type === 'charge.succeeded' ? 'confirmed' : 'failed', `after ${type}`);
}
// Something that must NOT change a booking: give the service a moment, then read it.
async function stays(ctx, b, expected, what) {
  await sleep(150);
  const now = await read(ctx, b.id);
  if (now.status !== expected) fail(`${what}: the booking had to stay "${expected}", but it is "${now.status}"`);
  return now;
}

// Runs a table of bad requests and reports all the wrong answers together.
async function badCases(cases, { allowSuccess = false } = {}) {
  const wrong = [];
  for (const [what, call] of cases) {
    const res = await call();
    if (res.status >= 500 || (!allowSuccess && res.status < 400)) wrong.push(`${what} -> HTTP ${res.status}`);
  }
  if (wrong.length) fail(`${wrong.length} of ${cases.length} bad requests were not answered as they should (${allowSuccess ? 'never a 5xx' : 'a 4xx, never a 2xx or a 5xx'}): ${wrong.join('; ')}`);
}

export const tests = [
  // ---------------------------------------------------------------- main flows and business rules
  {
    id: 'C01',
    name: 'Back office creates rooms and customers, and everybody sees the rooms in the order they were created',
    fn: async (ctx) => {
      status(await ctx.req('GET', '/health'), 200, 'GET /health');
      const rooms = [];
      for (const [name, price] of [[`Zeta ${RUN} ${ctx.prefix}`, 3100], [`Sótano Ñu ${RUN} ${ctx.prefix}`, 1750], [`Alfa ${RUN} ${ctx.prefix}`, 2425]]) {
        const room = await newRoom(ctx, price, name);
        eq(room.json.name, name, 'POST /rooms: "name"');
        eq(room.json.hourly_price_minor, price, 'POST /rooms: "hourly_price_minor"');
        rooms.push(room);
      }
      const c = await newCustomer(ctx);
      ok(c.id !== undefined && c.id !== null, 'POST /customers: the answer must include "id"');
      eq(c.json.email, c.email, 'POST /customers: "email"');
      ok(typeof c.json.name === 'string', 'POST /customers: the answer must include "name"');
      for (const [who, key] of [['admin', ctx.adminKey], ['a customer', c.key]]) {
        const res = await ctx.req('GET', '/rooms', { key });
        status(res, 200, `GET /rooms as ${who}`);
        ok(Array.isArray(res.json?.rooms), `GET /rooms: expected {"rooms": [...]}, got ${show(res)}`);
        const seen = res.json.rooms.filter((r) => rooms.some((x) => same(x.id, r.id)));
        eq(seen.map((r) => r.name).join(', '), rooms.map((r) => r.name).join(', '), `GET /rooms as ${who}: the three new rooms, in the order they were created`);
        eq(seen.map((r) => r.hourly_price_minor).join(', '), rooms.map((r) => r.hourly).join(', '), `GET /rooms as ${who}: their prices`);
      }
    },
  },
  {
    id: 'C02',
    name: 'A booking is held as pending, the provider is asked for the deposit, and the paid deposit confirms it',
    fn: async (ctx) => {
      const [room, c, day] = [await newRoom(ctx, 2000), await newCustomer(ctx), newDay()];
      const b = await bookOk(ctx, c, room, at(day, 17), 2);
      ok(same(b.room_id, room.id), `POST /bookings: "room_id" must be ${room.id}, got ${b.room_id}`);
      eq(b.start, at(day, 17), 'POST /bookings: "start", written as in the brief');
      eq(b.hours, 2, 'POST /bookings: "hours"');
      eq(b.total_minor, 4400, 'POST /bookings: "total_minor" of the example in the brief');
      eq(b.deposit_minor, 1320, 'POST /bookings: "deposit_minor" of the example in the brief');
      eq(b.refund_minor, 0, 'POST /bookings: "refund_minor"');
      const charge = await chargeOf(ctx, b);
      eq(charge.amount_minor, b.deposit_minor, 'charge asked to the provider: "amount_minor" must be the deposit');
      eq(charge.idempotency_key, String(b.id), 'charge asked to the provider: Idempotency-Key header must be the booking id');
      await finish(ctx, b);
      for (const [who, key] of [['the customer', c.key], ['admin', ctx.adminKey]]) {
        const now = await read(ctx, b.id, key);
        checkBooking(now, `GET /bookings/{id} as ${who}`);
        for (const f of ['start', 'hours', 'total_minor', 'deposit_minor', 'refund_minor']) eq(now[f], b[f], `GET /bookings/{id} as ${who}, once confirmed: "${f}"`);
        eq(now.status, 'confirmed', `GET /bookings/{id} as ${who}: "status"`);
      }
      eq((await ctx.psp.chargesFor(b.id)).length, 1, 'number of charges at the provider for one booking');
    },
  },
  {
    id: 'C03',
    name: 'Prices: each hour from 18:00 costs 20% more, rounded hour by hour, and the deposit is 30% rounded up',
    fn: async (ctx) => {
      // Prices that show a rounding of the sum in place of each hour, a deposit rounded to the nearest cent, and a
      // deposit with one cent too many when the 30% is exact.
      const c = await newCustomer(ctx);
      const room = {};
      for (const [hourly, hour, hours] of [[1003, 16, 4], [1003, 18, 3], [1003, 17, 1], [1003, 18, 1], [1777, 19, 4], [2351, 15, 3], [2351, 22, 1], [1690, 9, 1], [2270, 9, 4], [3430, 14, 2], [1, 18, 4]]) {
        room[hourly] ??= await newRoom(ctx, hourly);
        const b = await bookOk(ctx, c, room[hourly], at(newDay(), hour), hours);
        const { total, deposit } = priceOf(hourly, hour, hours);
        const what = `${hours} h from ${hhmm(hour)} in a room of ${hourly} an hour`;
        eq(b.total_minor, total, `${what}: "total_minor"`);
        eq(b.deposit_minor, deposit, `${what}, total ${total}: "deposit_minor" (30%, rounded up only when there is a fraction of a cent)`);
      }
    },
  },
  {
    id: 'C04',
    name: 'When the charge fails, the booking is failed and both the room and the hours of the customer are free again',
    fn: async (ctx) => {
      const [room, other, a, b, day] = [await newRoom(ctx), await newRoom(ctx), await newCustomer(ctx), await newCustomer(ctx), newDay()];
      const first = await bookOk(ctx, a, room, at(day, 10), 4);
      eq(await freeHours(ctx, room, day), list(HOURS.filter((h) => h >= 15)), 'free hours while a booking from 10:00 to 14:00 is pending');
      await finish(ctx, first, 'charge.failed');
      eq(await freeHours(ctx, room, day), list(HOURS), 'free hours after the charge of the only booking failed');
      await bookOk(ctx, a, other, at(day, 10), 4, 'the same customer, whose first 4 hours of that day failed and do not count');
      await bookOk(ctx, b, room, at(day, 10), 4, 'another customer, in the room of the failed booking');
    },
  },
  {
    id: 'C05',
    name: 'Availability counts the bookings and one hour of cleaning after each, and agrees with what can be booked',
    fn: async (ctx) => {
      const [room, a, b, c, day] = [await newRoom(ctx), await newCustomer(ctx), await newCustomer(ctx), await newCustomer(ctx), newDay()];
      eq(await freeHours(ctx, room, day), list(HOURS), 'free hours of a day without bookings');
      await bookOk(ctx, a, room, at(day, 12), 2);
      const after = list(HOURS.filter((h) => h <= 10 || h >= 15));
      for (const [who, key] of [['admin', ctx.adminKey], ['the customer who booked', a.key], ['another customer', b.key]]) {
        eq(await freeHours(ctx, room, day, key), after, `free hours as ${who}, with one booking from 12:00 to 14:00 (example of the brief)`);
      }
      for (const [hour, hours, why] of [[12, 2, 'the same hours'], [13, 1, 'inside the booking'], [11, 1, 'it ends at 12:00 and leaves no hour to clean'], [10, 2, 'it ends at 12:00 and leaves no hour to clean'], [11, 4, 'it covers the booking'], [14, 1, 'the room is being cleaned']]) {
        refused(await book(ctx, b, room, at(day, hour), hours), `with a booking from 12:00 to 14:00, booking ${hours} h at ${hhmm(hour)} (${why})`);
      }
      await bookOk(ctx, b, room, at(day, 9), 2, 'it ends at 11:00 and leaves one hour to clean before 12:00');
      await bookOk(ctx, b, room, at(day, 15), 1, 'one hour after the end of the booking of 12:00 to 14:00');
      await bookOk(ctx, c, room, at(day, 19), 4, 'until closing time');
      eq(await freeHours(ctx, room, day), '17:00', 'free hours with bookings 09-11, 12-14, 15-16 and 19-23');
      eq(await freeHours(ctx, room, day + DAY), list(HOURS), 'free hours of the next day: the cleaning after 23:00 does not touch it');
      eq(await freeHours(ctx, await newRoom(ctx), day), list(HOURS), 'free hours of another room on the same day');
    },
  },
  {
    id: 'C06',
    name: 'Bookings start on the hour, last 1 to 4 whole hours and stay between 09:00 and 23:00',
    fn: async (ctx) => {
      const [room, c, day] = [await newRoom(ctx), await newCustomer(ctx), newDay()];
      const t = (text) => `${dayOf(day)}T${text}Z`;
      await badCases([
        ['start 08:00', () => book(ctx, c, room, t('08:00:00'), 2)],
        ['start 00:00', () => book(ctx, c, room, t('00:00:00'), 1)],
        ['start 23:00', () => book(ctx, c, room, t('23:00:00'), 1)],
        ['22:00 for 2 h (ends after closing)', () => book(ctx, c, room, t('22:00:00'), 2)],
        ['20:00 for 4 h (ends after closing)', () => book(ctx, c, room, t('20:00:00'), 4)],
        ['start 10:30', () => book(ctx, c, room, t('10:30:00'), 1)],
        ['start 10:00:15', () => book(ctx, c, room, t('10:00:15'), 1)],
        ['0 hours', () => book(ctx, c, room, t('10:00:00'), 0)],
        ['5 hours', () => book(ctx, c, room, t('10:00:00'), 5)],
        ['-1 hours', () => book(ctx, c, room, t('10:00:00'), -1)],
        ['1.5 hours', () => book(ctx, c, room, t('10:00:00'), 1.5)],
      ]);
      eq(await freeHours(ctx, room, day), list(HOURS), 'free hours after only refused bookings: nothing may be held');
      await bookOk(ctx, c, room, at(day, 9), 1, 'the first hour of the day');
      await bookOk(ctx, c, room, at(day, 22), 1, 'the last hour of the day');
      await bookOk(ctx, c, room, at(day + DAY, 19), 4, 'until 23:00');
      await bookOk(ctx, await newCustomer(ctx), room, at(day + 2 * DAY, 9), 3, 'at opening time, the day after a booking that ended at 23:00');
    },
  },
  {
    id: 'C07',
    name: 'A customer can hold at most 4 hours on the same day, adding up all the rooms; cancelled hours do not count',
    fn: async (ctx) => {
      const [r1, r2, r3, c, day] = [await newRoom(ctx), await newRoom(ctx), await newRoom(ctx), await newCustomer(ctx), newDay()];
      const first = await bookOk(ctx, c, r1, at(day, 9), 2);
      await finish(ctx, first);
      refused(await book(ctx, c, r2, at(day, 18), 3), 'with 2 confirmed hours, booking 3 more on the same day in another room (5 in total)');
      await bookOk(ctx, c, r2, at(day, 18), 2, 'exactly 4 hours on the day');
      refused(await book(ctx, c, r3, at(day, 13), 1), 'with 4 hours booked (2 confirmed and 2 pending), booking 1 more on the same day');
      await bookOk(ctx, c, r3, at(day + DAY, 13), 4, 'the next day has its own 4 hours');
      await bookOk(ctx, await newCustomer(ctx), r3, at(day, 13), 1, 'the limit is for each customer');
      status(await cancel(ctx, first.id, c.key), 200, 'POST /bookings/{id}/cancel');
      await bookOk(ctx, c, r1, at(day, 9), 2, 'after cancelling 2 of the 4 hours of that day');
    },
  },
  {
    id: 'C08',
    name: 'GET /bookings gives a customer all their bookings, whatever their status, earliest start first',
    fn: async (ctx) => {
      const [room, c, other, day] = [await newRoom(ctx), await newCustomer(ctx), await newCustomer(ctx), newDay()];
      eq((await mine(ctx, c)).length, 0, 'number of bookings of a new customer');
      const third = await bookOk(ctx, c, room, at(day + 2 * DAY, 9), 1);
      const first = await bookOk(ctx, c, room, at(day, 20), 1);
      const fourth = await bookOk(ctx, c, room, at(day + 2 * DAY, 12), 1);
      const second = await bookOk(ctx, c, room, at(day + DAY, 11), 1);
      await bookOk(ctx, other, room, at(day, 12), 1);
      await finish(ctx, first);
      await finish(ctx, second, 'charge.failed');
      status(await cancel(ctx, third.id, c.key), 200, 'POST /bookings/{id}/cancel');
      const got = await mine(ctx, c);
      for (const b of got) checkBooking(b, 'GET /bookings');
      const text = (rows) => rows.map((b) => `${b.start} ${b.status}`).join(', ');
      eq(text(got), text([{ ...first, status: 'confirmed' }, { ...second, status: 'failed' }, { ...third, status: 'cancelled' }, { ...fourth, status: 'pending' }]), 'GET /bookings: start and status of the bookings of this customer, in order');
    },
  },
  {
    id: 'C09',
    name: 'Refunds: whole deposit 48 hours or more before, nothing later, always whole when the back office cancels',
    fn: async (ctx) => {
      const room = await newRoom(ctx, 2310);
      const cases = [
        ['the customer cancels a confirmed booking far in advance', newDay() + 11 * HOUR, true, 'customer', true],
        ['the customer cancels a confirmed booking a little more than 48 hours before', near48('early'), true, 'customer', true],
        ['the customer cancels a confirmed booking less than 48 hours before', near48('late'), true, 'customer', false],
        ['the back office cancels a confirmed booking less than 48 hours before', near48('late'), true, 'admin', true],
        ['the customer cancels a pending booking (nothing was paid)', newDay() + 11 * HOUR, false, 'customer', false],
        ['the back office cancels a pending booking (nothing was paid)', newDay() + 11 * HOUR, false, 'admin', false],
      ];
      for (const [what, start, paid, by, refund] of cases) {
        const c = await newCustomer(ctx);
        let b = await bookOk(ctx, c, room, iso(start), 1);
        if (paid) b = await finish(ctx, b);
        eq(b.refund_minor, 0, '"refund_minor" before cancelling');
        const res = await cancel(ctx, b.id, by === 'admin' ? ctx.adminKey : c.key);
        const where = `${what}; it is now ${iso(Date.now())} and it starts at ${iso(start)}`;
        status(res, 200, where);
        checkBooking(res.json, where);
        eq(res.json.status, 'cancelled', `${where}: "status"`);
        eq(res.json.refund_minor, refund ? b.deposit_minor : 0, `${where}: "refund_minor" (deposit ${b.deposit_minor})`);
        eq((await read(ctx, b.id)).refund_minor, res.json.refund_minor, `${where}: "refund_minor" when read again`);
        const free = await freeHours(ctx, room, start - (start % DAY));
        ok(free.includes(iso(start).slice(11, 16)), `${where}: the room must be free again at that hour, but the free hours are ${free}`);
      }
    },
  },
  {
    id: 'C10',
    name: 'The report counts confirmed bookings of the days asked, both included, and the deposits that we keep',
    fn: async (ctx) => {
      // Compares before and after, so bookings of earlier runs do not matter.
      const [room, day] = [await newRoom(ctx, 1930), newDay() + 2 * DAY];
      const last = day + 2 * DAY;
      const lateStart = near48('late');
      const lateDay = lateStart - (lateStart % DAY);
      const before = await report(ctx, day, last);
      const lateBefore = await report(ctx, lateDay, lateDay);
      const make = async (start, hours, type) => {
        const c = await newCustomer(ctx);
        const b = await bookOk(ctx, c, room, iso(start), hours);
        if (type) await finish(ctx, b, type);
        return { ...b, c };
      };
      const [x, y, z, late] = await Promise.all([
        make(day + 9 * HOUR, 2, 'charge.succeeded'),
        make(last + 22 * HOUR, 1, 'charge.succeeded'),
        make(day + DAY + 17 * HOUR, 4, 'charge.succeeded'),
        make(lateStart, 1, 'charge.succeeded'),
        make(day - DAY + 22 * HOUR, 1, 'charge.succeeded'),
        make(last + DAY + 9 * HOUR, 1, 'charge.succeeded'),
        make(day + DAY + 9 * HOUR, 1, null),
        make(day + DAY + 12 * HOUR, 3, 'charge.failed'),
      ]);
      status(await cancel(ctx, z.id, z.c.key), 200, 'POST /bookings/{id}/cancel far in advance');
      status(await cancel(ctx, late.id, late.c.key), 200, 'POST /bookings/{id}/cancel less than 48 h before');

      const now = await report(ctx, day, last);
      const what = 'report of three days, on top of what it said before (2 confirmed bookings, 1 pending, 1 failed, 1 cancelled with its refund, and 1 confirmed the day before and the day after)';
      const grew = (a, b, f) => b[f] - a[f];
      eq(grew(before, now, 'confirmed_bookings'), 2, `${what}: "confirmed_bookings"`);
      eq(grew(before, now, 'booked_hours'), 3, `${what}: "booked_hours"`);
      eq(grew(before, now, 'due_at_desk_minor'), x.total_minor - x.deposit_minor + y.total_minor - y.deposit_minor, `${what}: "due_at_desk_minor"`);
      eq(grew(before, now, 'deposits_kept_minor'), x.deposit_minor + y.deposit_minor, `${what}: "deposits_kept_minor"`);
      const lateNow = await report(ctx, lateDay, lateDay);
      const lateWhat = 'report of one day, on top of what it said before, after a paid booking was cancelled too late for a refund';
      eq(grew(lateBefore, lateNow, 'deposits_kept_minor'), late.deposit_minor, `${lateWhat}: "deposits_kept_minor" (we keep that deposit)`);
      eq(grew(lateBefore, lateNow, 'confirmed_bookings'), 0, `${lateWhat}: "confirmed_bookings"`);
      eq(grew(lateBefore, lateNow, 'due_at_desk_minor'), 0, `${lateWhat}: "due_at_desk_minor"`);
    },
  },

  // ---------------------------------------------------------------- hazards
  {
    // Accepts: exactly one winner, whoever it is, and any 4xx for the others.
    // Otherwise two bands arrive at the same room at the same time, both with a paid deposit.
    id: 'C11',
    name: 'Several customers book the same room at the same moment: only one gets it, also when the hours only overlap or touch the cleaning',
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const bands = await many(12, () => newCustomer(ctx));
      const patterns = [
        ['the same hour', [[10, 1]]],
        ['hours that overlap but start at different times', [[10, 4], [11, 3], [12, 2], [13, 1]]],
        ['hours that only collide because of the cleaning', [[12, 1], [13, 1]]],
      ];
      for (let round = 0; round < 9; round++) {
        const [what, slots] = patterns[round % 3];
        const day = newDay();
        const answers = await Promise.all(bands.map((c, i) => {
          const [hour, hours] = slots[i % slots.length];
          return book(ctx, c, room, at(day, hour), hours);
        }));
        const won = answers.filter(good);
        const broken = answers.find((r) => r.status >= 500);
        ok(won.length <= 1, `12 customers asked at once for ${what} of one room: ${won.length} of them got a booking (${won.map((r) => `${r.json?.start} for ${r.json?.hours} h`).join(', ')}). Only one can use the room`);
        ok(!broken, `12 customers asked at once for ${what} of one room: those who do not get it must see a 4xx, but one got ${broken && show(broken)}`);
        eq(won.length, 1, `12 customers asked at once for ${what} of a free room: number of bookings made`);
      }
    },
  },
  {
    // Accepts: any subset of the requests that adds up to 4 hours or less, with at least one accepted.
    // Otherwise a customer who taps twice, or a script, takes the whole day and the rule protects nobody.
    id: 'C12',
    name: 'A customer who books several rooms at the same moment still cannot pass 4 hours in one day',
    fn: async (ctx) => {
      const [rooms, c] = [await many(8, () => newRoom(ctx)), await newCustomer(ctx)];
      for (let round = 0; round < 6; round++) {
        const day = newDay();
        const answers = await Promise.all(rooms.map((room) => book(ctx, c, room, at(day, 10), 2)));
        const hours = answers.filter(good).length * 2;
        const broken = answers.find((r) => r.status >= 500);
        ok(hours <= 4, `one customer sent 8 bookings of 2 hours at once, same day, different rooms: ${hours} hours were accepted, and the limit is 4`);
        ok(!broken, `one customer sent 8 bookings at once: the ones over the limit must get a 4xx, but one got ${broken && show(broken)}`);
        ok(hours > 0, 'one customer sent 8 bookings of 2 hours at once: none was accepted, although the first ones fit in the limit');
      }
    },
  },
  {
    // Same key and body: any 2xx with the same booking. Same key with another body: a 4xx, or the original booking.
    // Same key from another customer: their own booking, or a 4xx, never the booking of the first one.
    // Otherwise a customer whose phone lost the answer sees "taken" for the room they have just booked, or books twice.
    id: 'C13',
    name: 'Repeating a booking with the same Idempotency-Key returns the same booking and never makes another',
    fn: async (ctx) => {
      const [room, a, b, day, idem] = [await newRoom(ctx), await newCustomer(ctx), await newCustomer(ctx), newDay(), randomUUID()];
      const first = await book(ctx, a, room, at(day, 10), 1, idem);
      status(first, 201, 'POST /bookings');
      const again = await book(ctx, a, room, at(day, 10), 1, idem);
      ok(good(again), `the same booking sent again with the same Idempotency-Key: expected the original booking, got ${show(again)}`);
      ok(same(again.json?.id, first.json.id), `the same booking sent again with the same Idempotency-Key: expected booking ${first.json.id}, got ${again.json?.id}`);
      await finish(ctx, first.json);
      const later = await book(ctx, a, room, at(day, 10), 1, idem);
      ok(good(later) && same(later.json?.id, first.json.id), `the same booking sent again once it is confirmed: expected booking ${first.json.id}, got ${show(later)}`);

      const other = await book(ctx, a, room, at(day, 15), 2, idem);
      ok(other.status < 500, `the same Idempotency-Key with other hours: expected a 4xx or the original booking, got ${show(other)}`);
      ok(!good(other) || same(other.json?.id, first.json.id), `the same Idempotency-Key with other hours made a second booking: ${show(other)}`);
      eq((await mine(ctx, a)).length, 1, 'number of bookings of the customer after repeating one Idempotency-Key four times');
      eq((await ctx.psp.chargesFor(first.json.id)).length, 1, 'number of charges at the provider after repeating the booking');

      const stranger = await book(ctx, b, room, at(day, 19), 1, idem);
      const twin = await book(ctx, b, room, at(day, 10), 1, idem);
      for (const res of [stranger, twin]) {
        ok(res.status < 500, `another customer who uses the same Idempotency-Key: got ${show(res)}`);
        ok(!same(res.json?.id, first.json.id), 'another customer who uses the same Idempotency-Key received the booking of the first customer: keys must belong to each customer');
      }
      if (good(stranger)) eq(stranger.json?.start, at(day, 19), 'another customer who uses the same Idempotency-Key: "start" of their own booking');
    },
  },
  {
    // Accepts: for the copies, the same booking or a 4xx such as "in progress"; afterwards a retry must return it.
    // Otherwise a double tap on "Book" crashes, books twice or charges twice.
    id: 'C14',
    name: 'The same booking sent 10 times at the same moment with one Idempotency-Key makes one booking and one charge',
    fn: async (ctx) => {
      const [room, c] = [await newRoom(ctx), await newCustomer(ctx)];
      for (let round = 0; round < 5; round++) {
        const [start, idem] = [at(newDay(), 11), randomUUID()];
        const answers = await many(10, () => book(ctx, c, room, start, 2, idem));
        const broken = answers.find((r) => r.status >= 500);
        ok(!broken, `10 copies of one booking at once, same Idempotency-Key: no copy may break the service, but one got ${broken && show(broken)}`);
        const ids = new Set(answers.filter(good).map((r) => String(r.json?.id)));
        eq(ids.size, 1, '10 copies of one booking at once, same Idempotency-Key: number of different bookings returned');
        const [id] = ids;
        const retry = await book(ctx, c, room, start, 2, idem);
        ok(good(retry) && same(retry.json?.id, id), `a retry after the 10 copies: expected booking ${id}, got ${show(retry)}`);
        eq((await mine(ctx, c)).filter((b) => b.start === start && active(b)).length, 1, 'bookings of the customer at that hour after the 10 copies');
        await chargeOf(ctx, retry.json);
        await sleep(50);
        eq((await ctx.psp.chargesFor(id)).length, 1, 'charges at the provider after the 10 copies');
      }
    },
  },
  {
    // Accepts: any 4xx. Otherwise anybody who finds the URL confirms bookings without paying.
    id: 'C15',
    name: 'Provider calls without a valid signature are refused and change nothing',
    fn: async (ctx) => {
      const [room, c] = [await newRoom(ctx), await newCustomer(ctx)];
      const b = await bookOk(ctx, c, room, at(newDay(), 10), 1);
      const event = await eventFor(ctx, b);
      const raw = JSON.stringify(event);
      const valid = ctx.sign(raw);
      const post = (headers, body = raw) => () => ctx.req('POST', '/webhooks/payments', { raw: body, headers });
      const now = Math.floor(Date.now() / 1000);
      const failed = JSON.stringify({ ...event, type: 'charge.failed' });
      await badCases([
        ['no signature headers', post({})],
        ['no X-Signature', post({ 'X-Timestamp': valid['X-Timestamp'] })],
        ['no X-Timestamp', post({ 'X-Signature': valid['X-Signature'] })],
        ['signed with another secret', post(ctx.sign(raw, { secret: 'not-the-secret' }))],
        ['signed with an empty secret', post(ctx.sign(raw, { secret: '' }))],
        ['body changed after signing', post(valid, failed)],
        ['timestamp changed after signing', post({ ...valid, 'X-Timestamp': String(now - 7) })],
        ['signature cut short', post({ ...valid, 'X-Signature': valid['X-Signature'].slice(0, 20) })],
        ['signature that is not hexadecimal', post({ ...valid, 'X-Signature': `sha256=${'z'.repeat(64)}` })],
        ['empty signature', post({ ...valid, 'X-Signature': 'sha256=' })],
        ['the api_key of a customer in place of a signature', () => ctx.req('POST', '/webhooks/payments', { raw, key: c.key })],
      ]);
      await stays(ctx, b, 'pending', 'after only forged provider calls');
      await finish(ctx, b);
    },
  },
  {
    // The time is signed so that a captured call cannot be used later. Any window is accepted: the test only uses a
    // call signed one day ago, and one signed a minute ago that must work. Otherwise old captured calls stay good for ever.
    id: 'C16',
    name: 'A provider call signed a day ago is refused, and one signed a minute ago is accepted',
    fn: async (ctx) => {
      const [room, c] = [await newRoom(ctx), await newCustomer(ctx)];
      const b = await bookOk(ctx, c, room, at(newDay(), 10), 1);
      const now = Math.floor(Date.now() / 1000);
      refused(await send(ctx, await eventFor(ctx, b), { ts: now - 86400 }), 'provider call with a valid signature whose X-Timestamp is one day old (a replay)');
      await stays(ctx, b, 'pending', 'after a provider call signed one day ago');
      const res = await send(ctx, await eventFor(ctx, b), { ts: now - 60 });
      ok(good(res), `provider call signed 60 seconds ago (a normal delay): expected 200, got ${show(res)}`);
      await becomes(ctx, b, 'confirmed', 'after a provider call signed 60 seconds ago');
    },
  },
  {
    // Accepts: any answer that is not a 5xx, and any status except "confirmed" after a wrong amount.
    // Otherwise a booking is confirmed for one cent, or a strange event breaks the webhook.
    id: 'C17',
    name: 'Provider events with a wrong amount, an unknown type or an unknown booking confirm nothing and break nothing',
    fn: async (ctx) => {
      const [room, c, day] = [await newRoom(ctx), await newCustomer(ctx), newDay()];
      let hour = 9;
      for (const [what, amount] of [['1 cent', () => 1], ['the total in place of the deposit', (b) => b.total_minor], ['one cent less than the deposit', (b) => b.deposit_minor - 1], ['no amount', () => undefined]]) {
        const b = await bookOk(ctx, c, room, at(day, hour), 1);
        hour += 2;
        const res = await send(ctx, await eventFor(ctx, b, 'charge.succeeded', { amount_minor: amount(b) }));
        ok(res.status < 500, `charge.succeeded with ${what}: the service broke with ${show(res)}`);
        await sleep(150);
        const now = await read(ctx, b.id);
        ok(now.status !== 'confirmed', `charge.succeeded with ${what} (the deposit is ${b.deposit_minor}) confirmed the booking: the amount paid must be compared with the deposit`);
      }
      const b = await bookOk(ctx, c, room, at(day + DAY, 10), 1);
      const strange = async (extra) => send(ctx, await eventFor(ctx, b, 'charge.succeeded', extra));
      const signedText = (raw) => ctx.req('POST', '/webhooks/payments', { raw, headers: ctx.sign(raw) });
      await badCases([
        ['a type we do not know (charge.updated)', () => strange({ type: 'charge.updated' })],
        ['no type', () => strange({ type: undefined })],
        ['a booking that does not exist (number)', () => strange({ order_id: 987654321 })],
        ['a booking that does not exist (text)', () => strange({ order_id: 'no-such-booking' })],
        ['no order_id', () => strange({ order_id: undefined })],
        ['order_id that is an object', () => strange({ order_id: { a: 1 } })],
        ['signed text that is not JSON', () => signedText('{"id": ')],
        ['signed JSON that is not an object', () => signedText('null')],
      ], { allowSuccess: true });
      await stays(ctx, b, 'pending', 'after an unknown event type and events of other bookings');
      await finish(ctx, b);
    },
  },
  {
    // Accepts: any 2xx for a repeated event, any answer below 500 for one that arrives late, and only looks at the booking.
    // Providers repeat events and deliver them out of order. Otherwise a paid band loses the room, or a cancelled booking comes back.
    id: 'C18',
    name: 'Repeated and contradictory provider events do not change a booking that is already settled',
    fn: async (ctx) => {
      const [room, c, day] = [await newRoom(ctx), await newCustomer(ctx), newDay()];
      const paid = await bookOk(ctx, c, room, at(day, 10), 2);
      const event = await eventFor(ctx, paid);
      const copies = await many(8, () => send(ctx, event));
      const broken = copies.find((r) => r.status >= 500);
      ok(!broken, `the same event delivered 8 times at once: no copy may break the service, but one got ${broken && show(broken)}`);
      ok(copies.some(good), `the same event delivered 8 times at once: at least one had to be accepted, got ${show(copies[0])}`);
      await becomes(ctx, paid, 'confirmed', 'after the same charge.succeeded delivered 8 times at once');
      const again = await send(ctx, event);
      ok(good(again), `an event that was already processed, delivered again: expected a 2xx (if not, the provider keeps sending it), got ${show(again)}`);

      const contradiction = await send(ctx, await eventFor(ctx, paid, 'charge.failed'));
      ok(contradiction.status < 500, `charge.failed for a booking already paid: the service broke with ${show(contradiction)}`);
      await stays(ctx, paid, 'confirmed', 'charge.failed that arrives after charge.succeeded (the deposit is paid)');
      refused(await book(ctx, await newCustomer(ctx), room, at(day, 10), 2), 'booking the room of a paid booking after a late charge.failed');

      const res = await cancel(ctx, paid.id, c.key);
      status(res, 200, 'POST /bookings/{id}/cancel');
      await send(ctx, event);
      await send(ctx, await eventFor(ctx, paid));
      const now = await stays(ctx, paid, 'cancelled', 'charge.succeeded delivered again after the booking was cancelled');
      eq(now.refund_minor, paid.deposit_minor, '"refund_minor" of the cancelled booking after the repeated events');
      eq(await freeHours(ctx, room, day), list(HOURS), 'free hours after the cancelled booking received repeated events');
    },
  },
  {
    // The brief does not say what to do with that money, so the test accepts any answer below 500 and any status but
    // "confirmed" for the old booking. Otherwise two bands have a confirmed booking of the same room and hour.
    id: 'C19',
    name: 'A payment that arrives for a cancelled or failed booking never takes back a room that is already sold to another',
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      for (const how of ['cancelled', 'failed']) {
        const [a, b, day] = [await newCustomer(ctx), await newCustomer(ctx), newDay()];
        const old = await bookOk(ctx, a, room, at(day, 18), 2);
        const late = await eventFor(ctx, old);
        if (how === 'cancelled') status(await cancel(ctx, old.id, a.key), 200, 'cancelling a pending booking');
        else await finish(ctx, old, 'charge.failed');
        const sold = await finish(ctx, await bookOk(ctx, b, room, at(day, 18), 2, `the room of a ${how} booking`));
        const res = await send(ctx, late);
        ok(res.status < 500, `charge.succeeded for a ${how} booking: the service broke with ${show(res)}`);
        await sleep(150);
        const now = await read(ctx, old.id);
        ok(now.status !== 'confirmed', `charge.succeeded arrived for a booking that was ${how}, when the room was already sold to another customer: now both bookings are confirmed for the same hours`);
        eq((await read(ctx, sold.id)).status, 'confirmed', `status of the second booking after the late payment of the ${how} one`);
      }
    },
  },
  {
    // Accepts: the cancellation wins, with refund 0 or the whole deposit according to which arrived first, or it is
    // refused with a 4xx. Otherwise the customer is told "cancelled" and the booking stays alive, or the refund is lost.
    id: 'C20',
    name: 'A cancellation and the payment event at the same moment: if the cancellation was accepted, the booking stays cancelled',
    fn: async (ctx) => {
      const [room, c] = [await newRoom(ctx), await newCustomer(ctx)];
      const pairs = await many(24, async (i) => {
        const b = await bookOk(ctx, c, room, at(newDay(), 10), 1);
        return { b, event: await eventFor(ctx, b), gap: (i % 8) - 4 };
      });
      for (let i = 0; i < pairs.length; i += 8) {
        await Promise.all(pairs.slice(i, i + 8).map(async (p) => {
          [p.res] = await Promise.all([
            sleep(Math.max(0, p.gap)).then(() => cancel(ctx, p.b.id, c.key)),
            sleep(Math.max(0, -p.gap)).then(() => send(ctx, p.event)),
          ]);
        }));
      }
      await sleep(150);
      for (const { b, res } of pairs) {
        ok(res.status < 500, `cancelling at the same moment as charge.succeeded arrives: the service broke with ${show(res)}`);
        if (!good(res)) continue;
        const now = await read(ctx, b.id);
        eq(now.status, 'cancelled', 'a cancellation answered 200 at the same moment as charge.succeeded arrived: status of the booking afterwards');
        ok(now.refund_minor === 0 || now.refund_minor === b.deposit_minor, `a cancellation at the same moment as charge.succeeded: "refund_minor" must be 0 or the deposit (${b.deposit_minor}), got ${now.refund_minor}`);
        if (res.json?.refund_minor) eq(now.refund_minor, res.json.refund_minor, 'a cancellation at the same moment as charge.succeeded: "refund_minor" read later, when the answer of the cancellation promised the deposit');
      }
    },
  },
  {
    // Accepts both designs. If the booking was accepted (201) while the provider was down, the service must ask for the
    // charge by itself later, or close the booking as failed. If it was refused, the customer who tries again must be
    // able to book. In both, one charge at most for each booking. Waits up to 45 s, but only when the service needs it.
    // Otherwise rooms stay held for ever by bookings that nobody will ever be asked to pay.
    id: 'C21',
    name: 'Provider down for a moment (error, cut connection, lost answer): every booking ends with one charge or lets the room go',
    fn: async (ctx) => {
      const cases = [];
      for (const [mode, what] of [['503', 'the provider answered 503'], ['drop', 'the provider closed the connection'], ['lost', 'the provider made the charge but its answer was lost']]) {
        cases.push({ mode, what, room: await newRoom(ctx), c: await newCustomer(ctx), start: at(newDay(), 10), idem: randomUUID() });
      }
      const quit = { room: await newRoom(ctx), c: await newCustomer(ctx), start: at(newDay(), 10) };
      try {
        for (const k of cases) {
          await ctx.psp.mode(k.mode);
          k.res = await book(ctx, k.c, k.room, k.start, 2, k.idem);
        }
        await ctx.psp.mode('503');
        const res = await book(ctx, quit.c, quit.room, quit.start, 2);
        if (good(res) && good(await cancel(ctx, res.json?.id, quit.c.key))) quit.id = res.json.id;
        await sleep(300);
      } finally {
        await ctx.psp.mode('up');
      }
      for (const k of cases) {
        k.accepted = good(k.res) && active(k.res.json ?? {});
        if (k.accepted) continue;
        // The customer was told no, and tries again: first the same request, then a new one.
        let res = await book(ctx, k.c, k.room, k.start, 2, k.idem);
        if (!good(res) || !active(res.json ?? {})) res = await book(ctx, k.c, k.room, k.start, 2);
        const held = (await mine(ctx, k.c)).some((b) => b.start === k.start && active(b));
        ok(held, `${k.what} and the booking was refused (HTTP ${k.res.status}). With the provider working again, the customer tried again and still cannot book: ${show(res)}`);
      }
      const deadline = Date.now() + 45_000;
      let waiting = cases;
      while (waiting.length) {
        const still = [];
        for (const k of waiting) {
          const alive = (await mine(ctx, k.c)).filter((b) => b.start === k.start && active(b));
          ok(alive.length <= 1, `${k.what}: the customer ended with ${alive.length} live bookings of the same room and hour`);
          if (!alive.length) continue; // closed: nothing is held
          const charges = await ctx.psp.chargesFor(alive[0].id);
          ok(charges.length <= 1, `${k.what}: the provider has ${charges.length} charges for one booking. Repeat the call with the same Idempotency-Key, the booking id`);
          if (!charges.length) { still.push(k); continue; }
          eq(charges[0].amount_minor, alive[0].deposit_minor, `${k.what}: amount of the charge made afterwards`);
          k.live = alive[0];
        }
        waiting = still;
        if (!waiting.length) break;
        ok(Date.now() < deadline, `${waiting.map((k) => k.what).join('; ')}: the booking is "pending" and holds the room, but 45 s after the provider came back nobody has asked for its charge. Try again by itself, or do not accept the booking`);
        await sleep(500);
      }
      for (const k of cases) {
        if (!k.live) continue;
        await finish(ctx, k.live);
        eq((await ctx.psp.chargesFor(k.live.id)).length, 1, `${k.what}: charges at the provider for the booking, once it is confirmed`);
      }
      if (quit.id !== undefined) {
        eq((await ctx.psp.chargesFor(quit.id)).length, 0, 'a booking made with the provider down and cancelled before it came back: charges made for it later');
      }
    },
  },
  {
    // Accepts: any order and up to 20 s for each answer. Otherwise the first busy evening stops the service:
    // typical causes are a pool of connections that waits for itself, or a transaction open during the call to the provider.
    id: 'C22',
    name: '40 customers book 40 different rooms at the same moment, then their 40 payments arrive together: all are attended',
    fn: async (ctx) => {
      const day = newDay();
      const rooms = [];
      const bands = [];
      for (let i = 0; i < 4; i++) {
        rooms.push(...await many(10, () => newRoom(ctx)));
        bands.push(...await many(10, () => newCustomer(ctx)));
      }
      const answers = await many(40, (i) => book(ctx, bands[i], rooms[i], at(day, 18), 2));
      const bad = answers.filter((r) => r.status !== 201);
      ok(!bad.length, `40 bookings of 40 different free rooms at once: all must get 201, but ${bad.length} did not, for example ${bad.length && show(bad[0])}`);
      const events = await many(40, (i) => eventFor(ctx, answers[i].json));
      const hooks = await many(40, (i) => send(ctx, events[i]));
      const badHooks = hooks.filter((r) => !good(r));
      ok(!badHooks.length, `40 provider events at once: all must get 200, but ${badHooks.length} did not, for example ${badHooks.length && show(badHooks[0])}`);
      for (const r of answers) await becomes(ctx, r.json, 'confirmed', 'after 40 charge.succeeded at once');
    },
  },
  {
    // Accepts: 403, 404 or any other 4xx. Otherwise a customer reads or cancels the bookings of the others by trying ids.
    id: 'C23',
    name: 'A customer cannot read or cancel the booking of another customer',
    fn: async (ctx) => {
      const [room, a, b, day] = [await newRoom(ctx), await newCustomer(ctx), await newCustomer(ctx), newDay()];
      const x = await bookOk(ctx, a, room, at(day, 10), 1);
      await finish(ctx, x);
      const path = `/bookings/${encodeURIComponent(String(x.id))}`;
      refused(await ctx.req('GET', path, { key: b.key }), 'GET /bookings/{id} of another customer');
      refused(await cancel(ctx, x.id, b.key), 'cancelling the booking of another customer');
      refused(await ctx.req('GET', path), 'GET /bookings/{id} without a key');
      refused(await cancel(ctx, x.id), 'cancelling a booking without a key');
      eq((await mine(ctx, b)).length, 0, 'GET /bookings of a customer who has none (another customer has one)');
      const now = await read(ctx, x.id, a.key);
      eq(now.status, 'confirmed', 'status of the booking after another customer tried to cancel it');
    },
  },
  {
    // Accepts: 401, 403 or any other 4xx. Otherwise customers create rooms at their price, or read what the business earns.
    id: 'C24',
    name: 'Back office calls refuse customers, and every call refuses a missing or invented key',
    fn: async (ctx) => {
      const [room, c, day] = [await newRoom(ctx), await newCustomer(ctx), newDay()];
      const name = `Intruder ${RUN} ${ctx.prefix}`;
      const calls = [
        ['POST /rooms', (key) => ctx.req('POST', '/rooms', { key, body: { name, hourly_price_minor: 1 } }), 'admin'],
        ['POST /customers', (key) => ctx.req('POST', '/customers', { key, body: { email: `intruder-${RUN}-${++serial}@example.com`, name } }), 'admin'],
        ['GET /reports/bookings', (key) => ctx.req('GET', `/reports/bookings?from=${dayOf(day)}&to=${dayOf(day)}`, { key }), 'admin'],
        ['GET /rooms', (key) => ctx.req('GET', '/rooms', { key })],
        ['GET availability', (key) => ctx.req('GET', `/rooms/${encodeURIComponent(String(room.id))}/availability?date=${dayOf(day)}`, { key })],
        ['GET /bookings', (key) => ctx.req('GET', '/bookings', { key })],
        ['POST /bookings', (key) => book(ctx, { key }, room, at(day, 10), 1)],
      ];
      const cases = [];
      for (const [what, call, who] of calls) {
        if (who === 'admin') cases.push([`${what} with the key of a customer`, () => call(c.key)]);
        cases.push([`${what} without a key`, () => call(undefined)]);
        cases.push([`${what} with an invented key`, () => call(`invented-${RUN}`)]);
      }
      await badCases(cases);
      const rooms = await ctx.req('GET', '/rooms', { key: ctx.adminKey });
      status(rooms, 200, 'GET /rooms as admin');
      ok(!rooms.json?.rooms?.some((r) => r.name === name), 'a room was created by a call that was refused');
      eq(await freeHours(ctx, room, day), list(HOURS), 'free hours after bookings without a valid key');
    },
  },
  {
    // Accepts: any 4xx. Otherwise a bad request becomes a wrong booking (30 February booked as 2 March) or an alarm at night.
    id: 'C25',
    name: 'Invalid bookings of every kind get a 4xx and hold nothing',
    fn: async (ctx) => {
      const [room, c] = [await newRoom(ctx), await newCustomer(ctx)];
      const year = new Date(newDay()).getUTCFullYear();
      const day = Date.UTC(year, 5, 10);
      const start = at(day, 10);
      const post = (body, raw) => () => ctx.req('POST', '/bookings', { key: c.key, body, raw, headers: { 'Idempotency-Key': randomUUID() } });
      const valid = { room_id: room.id, start, hours: 1 };
      await badCases([
        ['malformed JSON', post(undefined, '{"room_id": 1, ')],
        ['empty body', post(undefined, '')],
        ['a body that is null', post(undefined, 'null')],
        ['a body that is a list', post([valid])],
        ['no room_id', post({ start, hours: 1 })],
        ['room_id null', post({ ...valid, room_id: null })],
        ['room_id that is an object', post({ ...valid, room_id: { id: room.id } })],
        ['room_id of a room that does not exist (number)', post({ ...valid, room_id: 987654321 })],
        ['room_id of a room that does not exist (text)', post({ ...valid, room_id: 'no-such-room' })],
        ['room_id that is a huge number', post({ ...valid, room_id: 1e30 })],
        ['room_id with a NUL character', post({ ...valid, room_id: 'a\u0000b' })],
        ['no start', post({ room_id: room.id, hours: 1 })],
        ['start null', post({ ...valid, start: null })],
        ['start that is a number', post({ ...valid, start: 12345 })],
        ['start that is not a time', post({ ...valid, start: 'tomorrow at ten' })],
        ['start on 30 February', post({ ...valid, start: `${year}-02-30T10:00:00Z` })],
        ['start in month 13', post({ ...valid, start: `${year}-13-01T10:00:00Z` })],
        ['start with a NUL character', post({ ...valid, start: `${start}\u0000` })],
        ['no hours', post({ room_id: room.id, start })],
        ['hours null', post({ ...valid, hours: null })],
        ['hours that is a word', post({ ...valid, hours: 'two' })],
        ['hours that is a list', post({ ...valid, hours: [2] })],
        ['hours that is true', post({ ...valid, hours: true })],
        ['hours that is a huge number', post({ ...valid, hours: 1e30 })],
      ]);
      eq((await mine(ctx, c)).length, 0, 'number of bookings of the customer after only invalid ones');
      eq(await freeHours(ctx, room, day), list(HOURS), 'free hours after only invalid bookings');
      eq(await freeHours(ctx, room, Date.UTC(year, 2, 2)), list(HOURS), 'free hours of 2 March after a booking on 30 February');
      await bookOk(ctx, c, room, start, 1, 'a valid one, after the invalid ones');
    },
  },
  {
    // Clear mistakes: any 4xx. Doubtful values (very long or NUL texts, a repeated email, from after to, an enormous
    // price): any answer except a 5xx. Otherwise a typing mistake of the back office creates a room that pays the customer.
    id: 'C26',
    name: 'Invalid rooms, customers, dates and ids get a 4xx, never a 5xx, and store nothing',
    fn: async (ctx) => {
      const key = ctx.adminKey;
      const [room, c] = [await newRoom(ctx), await newCustomer(ctx)];
      const name = `Wrong ${RUN} ${ctx.prefix}`;
      const email = () => `wrong-${RUN}-${++serial}@example.com`;
      const makeRoom = (body, raw) => () => ctx.req('POST', '/rooms', { key, body, raw });
      const makeCustomer = (body, raw) => () => ctx.req('POST', '/customers', { key, body, raw });
      const get = (path) => () => ctx.req('GET', path, { key });
      const availability = `/rooms/${encodeURIComponent(String(room.id))}/availability`;
      await badCases([
        ['room without a price', makeRoom({ name })],
        ['room with a negative price', makeRoom({ name, hourly_price_minor: -100 })],
        ['room with a price of 10.5 cents', makeRoom({ name, hourly_price_minor: 10.5 })],
        ['room whose price is a word', makeRoom({ name, hourly_price_minor: 'cheap' })],
        ['room whose price is null', makeRoom({ name, hourly_price_minor: null })],
        ['room with a price of 1e30', makeRoom({ name, hourly_price_minor: 1e30 })],
        ['room without a name', makeRoom({ hourly_price_minor: 1000 })],
        ['room whose name is an object', makeRoom({ name: { a: 1 }, hourly_price_minor: 1000 })],
        ['room with malformed JSON', makeRoom(undefined, '{"name": "x"')],
        ['room with a body that is null', makeRoom(undefined, 'null')],
        ['customer without an email', makeCustomer({ name })],
        ['customer whose email is a number', makeCustomer({ email: 5, name })],
        ['customer without a name', makeCustomer({ email: email() })],
        ['customer with malformed JSON', makeCustomer(undefined, 'hello')],
        ['availability without a date', get(availability)],
        ['availability of 30 February', get(`${availability}?date=2031-02-30`)],
        ['availability of "tomorrow"', get(`${availability}?date=tomorrow`)],
        ['availability of a room that does not exist (number)', get('/rooms/987654321/availability?date=2031-05-10')],
        ['availability of a room that does not exist (text)', get('/rooms/no-such-room/availability?date=2031-05-10')],
        ['booking id that does not exist (number)', get('/bookings/987654321')],
        ['booking id that does not exist (text)', get('/bookings/no-such-booking')],
        ['booking id that is a huge number', get('/bookings/99999999999999999999999999')],
        ['cancelling a booking that does not exist', () => cancel(ctx, 987654321, key)],
        ['report without dates', get('/reports/bookings')],
        ['report without "to"', get('/reports/bookings?from=2031-05-01')],
        ['report from 31 February', get('/reports/bookings?from=2031-02-31&to=2031-05-31')],
        ['report from "monday"', get('/reports/bookings?from=monday&to=2031-05-31')],
      ]);
      const rooms = await ctx.req('GET', '/rooms', { key });
      status(rooms, 200, 'GET /rooms as admin');
      const stored = rooms.json?.rooms?.find((r) => r.name === name);
      ok(!stored, `a room that was refused is in GET /rooms: ${JSON.stringify(stored)}`);
      await badCases([
        ['room with a name of 20000 characters', makeRoom({ name: `${name} ${'x'.repeat(20000)}`, hourly_price_minor: 1000 })],
        ['room with a NUL character in the name', makeRoom({ name: `${name}\u0000`, hourly_price_minor: 1000 })],
        ['customer with a name of 20000 characters', makeCustomer({ email: email(), name: 'x'.repeat(20000) })],
        ['customer with a NUL character in the name', makeCustomer({ email: email(), name: 'a\u0000b' })],
        ['customer with an email that already exists', makeCustomer({ email: c.email, name: 'Again' })],
        ['report whose "from" is after "to"', get('/reports/bookings?from=2031-05-31&to=2031-05-01')],
      ], { allowSuccess: true });
      const dear = await ctx.req('POST', '/rooms', { key, body: { name: `Dear ${name}`, hourly_price_minor: 3_000_000_000 } });
      ok(dear.status < 500, `a room of 3000000000 cents an hour: refuse it with a 4xx or make it work, but the service broke with ${show(dear)}`);
      if (good(dear)) {
        const b = await book(ctx, c, { id: dear.json?.id }, at(newDay(), 10), 1);
        status(b, 201, 'booking a room of 3000000000 cents an hour that was accepted');
        eq(b.json?.total_minor, 3_000_000_000, 'total of 1 hour in a room of 3000000000 cents an hour');
      }
    },
  },
  {
    // The brief says "can still start". Accepts: an empty list or a 4xx for a day that has passed. The hour that starts
    // within one minute of now is not judged. Otherwise customers pay for hours that have already gone.
    id: 'C27',
    name: 'Hours that have already passed are neither offered nor sold',
    fn: async (ctx) => {
      const [room, c] = [await newRoom(ctx), await newCustomer(ctx)];
      const now = Date.now();
      const today = now - (now % DAY);
      const free = await freeHours(ctx, room, today);
      for (const h of HOURS) {
        const start = today + h * HOUR;
        if (start < now - 60_000) ok(!free.includes(hhmm(h)), `it is ${iso(now)} and the free hours of today still offer ${hhmm(h)}: ${free}`);
        if (start > now + 60_000) ok(free.includes(hhmm(h)), `it is ${iso(now)}, the room has no bookings, and the free hours of today do not offer ${hhmm(h)}: ${free || 'none'}`);
      }
      const old = await ctx.req('GET', `/rooms/${encodeURIComponent(String(room.id))}/availability?date=${dayOf(today - DAY)}`, { key: c.key });
      ok(old.status < 500, `availability of yesterday: got ${show(old)}`);
      if (good(old)) eq((old.json?.free_hours ?? []).join(' '), '', 'free hours of yesterday: nothing can start then');
      const past = [['yesterday at 10:00', today - DAY + 10 * HOUR], ['a day of 2020', Date.UTC(2020, 4, 10, 10)]];
      const gone = HOURS.filter((h) => today + h * HOUR < now - 60_000).pop();
      if (gone) past.push([`today at ${hhmm(gone)}, when it is ${iso(now)}`, today + gone * HOUR]);
      for (const [what, start] of past) refused(await book(ctx, c, room, iso(start), 1), `booking a start that has already passed (${what})`);
      eq((await mine(ctx, c)).length, 0, 'number of bookings of the customer after only bookings in the past');
    },
  },
  {
    // Accepts: a 4xx, or a 200 that returns the booking as it was. Otherwise a second tap changes how much money we give
    // back, or a failed booking becomes cancelled and the accounts of the day change.
    id: 'C28',
    name: 'Cancelling again, or cancelling a failed booking, changes neither the status nor the refund',
    fn: async (ctx) => {
      const [room, c, day] = [await newRoom(ctx), await newCustomer(ctx), newDay()];
      const early = await finish(ctx, await bookOk(ctx, c, room, at(day, 10), 1));
      status(await cancel(ctx, early.id, c.key), 200, 'POST /bookings/{id}/cancel');
      const twice = await cancel(ctx, early.id, c.key);
      ok(twice.status < 500, `cancelling a cancelled booking: the service broke with ${show(twice)}`);
      eq((await stays(ctx, early, 'cancelled', 'after cancelling twice')).refund_minor, early.deposit_minor, '"refund_minor" after cancelling twice');

      const late = await finish(ctx, await bookOk(ctx, c, room, iso(near48('late')), 1));
      status(await cancel(ctx, late.id, c.key), 200, 'POST /bookings/{id}/cancel less than 48 h before');
      await cancel(ctx, late.id, ctx.adminKey);
      eq((await stays(ctx, late, 'cancelled', 'after the back office cancels it again')).refund_minor, 0, '"refund_minor" of a booking that the customer cancelled too late, after the back office cancels it again (only pending or confirmed bookings can be cancelled)');

      const pending = await bookOk(ctx, c, room, at(day, 13), 1);
      status(await cancel(ctx, pending.id, c.key), 200, 'POST /bookings/{id}/cancel of a pending booking');
      await cancel(ctx, pending.id, ctx.adminKey);
      eq((await stays(ctx, pending, 'cancelled', 'after cancelling twice')).refund_minor, 0, '"refund_minor" of a booking cancelled before it was paid, after the back office cancels it again');

      const failed = await finish(ctx, await bookOk(ctx, c, room, at(day, 16), 1), 'charge.failed');
      const res = await cancel(ctx, failed.id, c.key);
      ok(res.status < 500, `cancelling a failed booking: the service broke with ${show(res)}`);
      const after = await stays(ctx, failed, 'failed', 'after cancelling a failed booking');
      eq(after.refund_minor, 0, '"refund_minor" of a failed booking after cancelling it');
    },
  },
];
