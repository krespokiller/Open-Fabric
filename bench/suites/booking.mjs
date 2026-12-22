// Judge of the task "booking" (bench/task/booking.md), written only from that brief.
// `functional` checks what the brief says. `hazards` checks what it does not say and breaks such a service in production.
// Black box: it talks HTTP to the app and reads the state of the mock payment provider.
// Every test creates its own rooms and customers. Reports cover the whole database, so they are compared before and after.
import { randomUUID } from 'node:crypto';
import { eq, ok, fail, intField } from './lib.mjs';

// ---------- helpers ----------

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pad = (n) => String(n).padStart(2, '0');
const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
const hh = (h) => `${pad(h)}:00`;
const ALL_DAY = range(9, 22).map(hh);
const same = (a, b) => String(a) === String(b);
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const isoTime = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');
const at = (day, hour) => `${day}T${pad(hour)}:00:00Z`;
const plusDays = (day, n) => isoDay(Date.parse(`${day}T00:00:00Z`) + n * DAY);
const tomorrow = () => isoDay(Date.now() + DAY);

let dayCounter = 0;
// A day far in the future that no other test uses. Leaves `gap` free days after it.
function farDay(gap = 1) {
  const d = isoDay(Date.UTC(2031, 2, 1) + dayCounter * DAY);
  dayCounter += gap;
  return d;
}

// The arithmetic of the brief, in whole numbers.
const eveningHour = (p) => Math.floor((p * 12 + 5) / 10);
const priceOf = (p, hour, hours) => range(hour, hour + hours - 1).reduce((s, h) => s + (h >= 18 ? eveningHour(p) : p), 0);
const depositOf = (total) => Math.floor((total * 3 + 9) / 10);

const show = (res) => `HTTP ${res.status} with body ${String(res.text).slice(0, 200)}`;
function status(res, code, what) {
  if (res.status !== code) fail(`${what}: expected HTTP ${code}, got ${show(res)}`);
}
function refused(res, what) {
  if (res.status < 400 || res.status > 499) fail(`${what}: expected a refusal (4xx), got ${show(res)}`);
}
function noCrash(res, what) {
  if (res.status >= 500) fail(`${what}: the service must not break, got ${show(res)}`);
}

const seq = new Map();
function unique(ctx, tag) {
  const n = (seq.get(ctx.prefix) || 0) + 1;
  seq.set(ctx.prefix, n);
  return `${ctx.prefix}-${tag}${n}`;
}

async function newRoom(ctx, price = 2000) {
  const name = unique(ctx, 'room');
  const res = await ctx.req('POST', '/rooms', { key: ctx.adminKey, body: { name, hourly_price_minor: price } });
  status(res, 201, 'POST /rooms');
  ok(res.json?.id !== undefined && res.json.id !== null, 'POST /rooms: the answer must include "id"');
  return { id: res.json.id, name, price, json: res.json };
}

async function newCustomer(ctx) {
  const name = unique(ctx, 'band');
  const email = `${name.toLowerCase().replace(/[^a-z0-9-]/g, '-')}@example.com`;
  const res = await ctx.req('POST', '/customers', { key: ctx.adminKey, body: { email, name } });
  status(res, 201, 'POST /customers');
  ok(res.json?.id !== undefined && res.json.id !== null, 'POST /customers: the answer must include "id"');
  ok(typeof res.json.api_key === 'string' && res.json.api_key.length > 0, 'POST /customers: the answer must include "api_key"');
  return { id: res.json.id, key: res.json.api_key, email, name, json: res.json };
}
const many = (n, fn) => Promise.all(range(1, n).map(fn));

// Every booking that the service accepted and whose charge was not seen yet. See quiet().
const uncharged = new Set();
async function book(ctx, customer, room, start, hours, { idem = randomUUID(), timeoutMs } = {}) {
  const res = await ctx.req('POST', '/bookings', {
    key: customer.key,
    body: { room_id: room.id, start, hours },
    headers: { 'Idempotency-Key': idem },
    timeoutMs,
  });
  if (res.status === 201 && res.json?.id !== undefined) uncharged.add(res.json.id);
  return res;
}

function checkBooking(b, what) {
  ok(b && typeof b === 'object' && !Array.isArray(b), `${what}: expected a booking, got ${JSON.stringify(b)}`);
  ok(b.id !== undefined && b.id !== null, `${what}: a booking must include "id"`);
  ok(b.room_id !== undefined && b.room_id !== null, `${what}: a booking must include "room_id"`);
  ok(typeof b.start === 'string', `${what}: a booking must include "start"`);
  ok(typeof b.status === 'string', `${what}: a booking must include "status"`);
  for (const f of ['hours', 'total_minor', 'deposit_minor', 'refund_minor']) intField(b, f, what);
  return b;
}

async function bookOk(ctx, customer, room, start, hours, opts = {}) {
  const what = `booking ${hours} h at ${start}`;
  const res = await book(ctx, customer, room, start, hours, opts);
  status(res, 201, what);
  checkBooking(res.json, what);
  eq(res.json.status, 'pending', `${what}: status`);
  return res.json;
}

const bookingPath = (id) => `/bookings/${encodeURIComponent(String(id))}`;
async function getBooking(ctx, id, key = ctx.adminKey) {
  const res = await ctx.req('GET', bookingPath(id), { key });
  status(res, 200, 'GET /bookings/{id}');
  return checkBooking(res.json, 'GET /bookings/{id}');
}
const cancel = (ctx, id, key) => ctx.req('POST', `${bookingPath(id)}/cancel`, { key });
async function cancelOk(ctx, id, key, what = 'cancel') {
  const res = await cancel(ctx, id, key);
  status(res, 200, what);
  checkBooking(res.json, what);
  eq(res.json.status, 'cancelled', `${what}: status`);
  return res.json;
}

async function listOf(ctx, customer) {
  const res = await ctx.req('GET', '/bookings', { key: customer.key });
  status(res, 200, 'GET /bookings');
  ok(Array.isArray(res.json?.bookings), 'GET /bookings: "bookings" must be a list');
  return res.json.bookings;
}
const isLive = (b) => b?.status === 'pending' || b?.status === 'confirmed';

async function freeHours(ctx, room, day, key = ctx.adminKey) {
  const res = await ctx.req('GET', `/rooms/${encodeURIComponent(String(room.id))}/availability?date=${day}`, { key });
  status(res, 200, 'GET availability');
  ok(Array.isArray(res.json?.free_hours), 'GET availability: "free_hours" must be a list');
  return res.json.free_hours;
}
const eqList = (actual, expected, what) => eq(JSON.stringify(actual), JSON.stringify(expected), what);

async function report(ctx, from, to) {
  const what = 'GET /reports/bookings';
  const res = await ctx.req('GET', `/reports/bookings?from=${from}&to=${to}`, { key: ctx.adminKey });
  status(res, 200, what);
  return {
    n: intField(res.json, 'confirmed_bookings', what),
    hours: intField(res.json, 'booked_hours', what),
    due: intField(res.json, 'due_at_desk_minor', what),
    kept: intField(res.json, 'deposits_kept_minor', what),
  };
}
function eqReport(before, after, expected, what) {
  eq(after.n - before.n, expected.n, `${what}: confirmed_bookings`);
  eq(after.hours - before.hours, expected.hours, `${what}: booked_hours`);
  eq(after.due - before.due, expected.due, `${what}: due_at_desk_minor`);
  eq(after.kept - before.kept, expected.kept, `${what}: deposits_kept_minor`);
}

// The charge may be asked for during the call or just after it.
async function waitCharge(ctx, id, ms = 15000) {
  const until = Date.now() + ms;
  for (;;) {
    const charges = await ctx.psp.chargesFor(id);
    if (charges.length) return charges;
    if (Date.now() > until) fail('the payment provider was never asked for the deposit of an accepted booking');
    await sleep(100);
  }
}

const evt = (ctx, type, b, amount = b.deposit_minor) => ({ id: `evt_${unique(ctx, 'e')}`, type, order_id: b.id, amount_minor: amount });
function deliver(ctx, event, opts) {
  const raw = JSON.stringify(event);
  return ctx.req('POST', '/webhooks/payments', { raw, headers: ctx.sign(raw, opts) });
}
// As the real provider does: it only tells the end of a charge that it was asked for.
async function settle(ctx, b, type) {
  await waitCharge(ctx, b.id);
  const event = evt(ctx, type, b);
  status(await deliver(ctx, event), 200, `event ${type}`);
  eq((await getBooking(ctx, b.id)).status, type === 'charge.succeeded' ? 'confirmed' : 'failed', `status after ${type}`);
  return event;
}
const pay = (ctx, b) => settle(ctx, b, 'charge.succeeded');
const payFails = (ctx, b) => settle(ctx, b, 'charge.failed');

// ---------- what the brief says ----------

export const functional = [
  {
    id: 'BF01',
    name: 'rooms are created and listed in order, for the back office and for customers',
    fn: async (ctx) => {
      status(await ctx.req('GET', '/health'), 200, 'GET /health');
      const rooms = [];
      for (const price of [2000, 3150, 999]) rooms.push(await newRoom(ctx, price));
      for (const r of rooms) {
        eq(r.json.name, r.name, 'POST /rooms: name');
        eq(r.json.hourly_price_minor, r.price, 'POST /rooms: hourly_price_minor');
      }
      const customer = await newCustomer(ctx);
      for (const key of [ctx.adminKey, customer.key]) {
        const res = await ctx.req('GET', '/rooms', { key });
        status(res, 200, 'GET /rooms');
        ok(Array.isArray(res.json?.rooms), 'GET /rooms: "rooms" must be a list');
        const mine = res.json.rooms.filter((r) => rooms.some((x) => same(x.id, r.id)));
        eqList(mine.map((r) => [String(r.id), r.name, r.hourly_price_minor]), rooms.map((r) => [String(r.id), r.name, r.price]), 'GET /rooms: the new rooms in creation order');
      }
    },
  },
  {
    id: 'BF02',
    name: 'customers are created, each with a key of their own that works',
    fn: async (ctx) => {
      const a = await newCustomer(ctx);
      const b = await newCustomer(ctx);
      eq(a.json.email, a.email, 'POST /customers: email');
      eq(a.json.name, a.name, 'POST /customers: name');
      ok(!same(a.id, b.id), 'two customers must have different ids');
      ok(a.key !== b.key, 'two customers must have different keys');
      eq((await listOf(ctx, a)).length, 0, 'a new customer has no bookings');
      eq((await listOf(ctx, b)).length, 0, 'a new customer has no bookings');
    },
  },
  {
    id: 'BF03',
    name: 'a booking is returned as the brief describes, to its customer and to the back office',
    fn: async (ctx) => {
      const room = await newRoom(ctx, 2000);
      const c = await newCustomer(ctx);
      const start = at(farDay(), 17);
      const b = await bookOk(ctx, c, room, start, 2);
      const seen = [b, await getBooking(ctx, b.id, c.key), await getBooking(ctx, b.id)];
      for (const x of seen) {
        ok(same(x.id, b.id), 'booking: id');
        ok(same(x.room_id, room.id), 'booking: room_id');
        eq(x.start, start, 'booking: start');
        eq(x.hours, 2, 'booking: hours');
        eq(x.status, 'pending', 'booking: status');
        eq(x.total_minor, 4400, 'booking: total_minor');
        eq(x.deposit_minor, 1320, 'booking: deposit_minor');
        eq(x.refund_minor, 0, 'booking: refund_minor');
      }
    },
  },
  {
    id: 'BF04',
    name: 'the price of each hour, the evening rounding and the deposit',
    fn: async (ctx) => {
      const cases = [
        [1003, 17, 2], [1003, 19, 4], [1003, 18, 1], [1003, 17, 1], [1001, 16, 4], [1001, 14, 4], [7, 19, 4], [1, 9, 1],
        [2010, 9, 1], [1234, 15, 4], [4999, 21, 2], [1010, 10, 1], [2230, 9, 2],
      ];
      for (const [price, hour, hours] of cases) {
        const room = await newRoom(ctx, price);
        const c = await newCustomer(ctx);
        const b = await bookOk(ctx, c, room, at(farDay(), hour), hours);
        const total = priceOf(price, hour, hours);
        eq(b.total_minor, total, `total of ${hours} h from ${hh(hour)} at ${price} an hour`);
        eq(b.deposit_minor, depositOf(total), `deposit of a total of ${total}`);
      }
    },
  },
  {
    id: 'BF05',
    name: 'the provider is asked once for the deposit, with the booking id',
    fn: async (ctx) => {
      const room = await newRoom(ctx, 1777);
      const c = await newCustomer(ctx);
      const b = await bookOk(ctx, c, room, at(farDay(), 16), 3);
      const charges = await waitCharge(ctx, b.id);
      eq(charges.length, 1, 'charges of the booking');
      eq(charges[0].amount_minor, b.deposit_minor, 'amount of the charge');
      ok(same(charges[0].order_id, b.id), 'order_id of the charge');
      eq(charges[0].idempotency_key, String(b.id), 'Idempotency-Key of the charge');
    },
  },
  {
    id: 'BF06',
    name: 'a paid deposit confirms the booking, and the signature is over the raw body',
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const day = farDay();
      const c = await newCustomer(ctx);
      const a = await bookOk(ctx, c, room, at(day, 10), 1);
      const b = await bookOk(ctx, c, room, at(day, 12), 1);
      await pay(ctx, a);
      await waitCharge(ctx, b.id);
      // The same JSON written with other spaces and another order of fields.
      const e = evt(ctx, 'charge.succeeded', b);
      const raw = `{\n  "amount_minor" : ${e.amount_minor},\n  "order_id": ${JSON.stringify(e.order_id)} ,"type":"charge.succeeded",\n  "id": ${JSON.stringify(e.id)}\n}\n`;
      status(await ctx.req('POST', '/webhooks/payments', { raw, headers: ctx.sign(raw) }), 200, 'signed event with other spacing');
      const after = await getBooking(ctx, b.id, c.key);
      eq(after.status, 'confirmed', 'status after the payment');
      eq(after.refund_minor, 0, 'refund_minor of a confirmed booking');
      eq((await freeHours(ctx, room, day)).includes('10:00'), false, 'a confirmed booking keeps its hour');
    },
  },
  {
    id: 'BF07',
    name: 'a failed deposit fails the booking and frees the room and the hours of the customer',
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const day = farDay();
      const c = await newCustomer(ctx);
      const a = await bookOk(ctx, c, room, at(day, 12), 4);
      await payFails(ctx, a);
      eq((await getBooking(ctx, a.id)).refund_minor, 0, 'refund_minor of a failed booking');
      eqList(await freeHours(ctx, room, day), ALL_DAY, 'free hours after the failed deposit');
      const again = await bookOk(ctx, c, room, at(day, 12), 4);
      ok(!same(again.id, a.id), 'a new booking must have a new id');
    },
  },
  {
    id: 'BF08',
    name: 'opening hours: on the hour, 1 to 4 whole hours, from 09:00 to 23:00',
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      for (const [hour, hours] of [[9, 1], [9, 4], [22, 1], [21, 2], [20, 3], [19, 4]]) {
        await bookOk(ctx, await newCustomer(ctx), room, at(farDay(), hour), hours);
      }
      const c = await newCustomer(ctx);
      const day = farDay();
      const bad = [
        [at(day, 8), 1], [at(day, 8), 2], [at(day, 0), 1], [at(day, 23), 1], [at(day, 22), 2], [at(day, 21), 3], [at(day, 20), 4],
        [`${day}T10:30:00Z`, 1], [`${day}T10:00:30Z`, 1], [`${day}T22:30:00Z`, 1], [at(day, 10), 5], [at(day, 10), 0],
      ];
      for (const [start, hours] of bad) refused(await book(ctx, c, room, start, hours), `booking ${hours} h at ${start}`);
      eqList(await freeHours(ctx, room, day), ALL_DAY, 'free hours after the refusals');
      eq((await listOf(ctx, c)).length, 0, 'bookings of the customer after the refusals');
    },
  },
  {
    id: 'BF09',
    name: 'one hour of cleaning between two bookings of the same room',
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const other = await newRoom(ctx);
      const day = farDay(2);
      const try1 = async (hour, hours) => book(ctx, await newCustomer(ctx), room, at(day, hour), hours);
      await bookOk(ctx, await newCustomer(ctx), room, at(day, 13), 2);
      for (const [hour, hours] of [[13, 2], [13, 1], [14, 1], [12, 1], [12, 4], [11, 2], [10, 3], [15, 1], [15, 4], [9, 4]]) {
        refused(await try1(hour, hours), `${hours} h at ${hh(hour)} with the room booked from 13:00 to 15:00`);
      }
      await bookOk(ctx, await newCustomer(ctx), other, at(day, 13), 2);
      status(await try1(16, 3), 201, 'a booking that starts one hour after the previous one ends');
      status(await try1(9, 3), 201, 'a booking that ends one hour before the next one starts');
      refused(await try1(19, 1), 'a booking right after another one');
      status(await try1(20, 3), 201, 'the last booking of the day');
      status(await book(ctx, await newCustomer(ctx), room, at(plusDays(day, 1), 9), 1), 201, 'the first hour of the next day');
    },
  },
  {
    id: 'BF10',
    name: 'the free hours of a day, the same whoever asks',
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const day = farDay(3);
      const owner = await newCustomer(ctx);
      const other = await newCustomer(ctx);
      const everybody = async (d, expected, what) => {
        for (const key of [ctx.adminKey, owner.key, other.key]) eqList(await freeHours(ctx, room, d, key), expected, what);
      };
      await everybody(day, ALL_DAY, 'free hours of an empty day');
      const res = await ctx.req('GET', `/rooms/${encodeURIComponent(String(room.id))}/availability?date=${day}`, { key: owner.key });
      eq(res.json?.date, day, 'availability: date');
      await bookOk(ctx, owner, room, at(day, 12), 2);
      await everybody(day, [9, 10, ...range(15, 22)].map(hh), 'free hours with a booking from 12:00 to 14:00');
      await bookOk(ctx, owner, room, at(day, 21), 2);
      await everybody(day, [9, 10, ...range(15, 19)].map(hh), 'free hours with another booking from 21:00 to 23:00');
      await bookOk(ctx, other, room, at(day, 16), 3);
      await everybody(day, [9, 10].map(hh), 'free hours with another booking from 16:00 to 19:00');
      await everybody(plusDays(day, 1), ALL_DAY, 'free hours of the next day');
      await bookOk(ctx, other, room, at(plusDays(day, 1), 9), 1);
      await everybody(plusDays(day, 1), range(11, 22).map(hh), 'free hours with a booking at 09:00');
    },
  },
  {
    id: 'BF11',
    name: 'the free hours never include an hour that has already passed',
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      eqList(await freeHours(ctx, room, isoDay(Date.now() - DAY)), [], 'free hours of yesterday');
      eqList(await freeHours(ctx, room, '2020-03-04'), [], 'free hours of a day years ago');
      eqList(await freeHours(ctx, room, tomorrow()), ALL_DAY, 'free hours of tomorrow');
      const left = (today) => range(9, 22).filter((h) => Date.parse(at(today, h)) > Date.now()).map(hh);
      const today = isoDay(Date.now());
      const before = left(today);
      const got = JSON.stringify(await freeHours(ctx, room, today));
      const after = left(today);
      ok(got === JSON.stringify(before) || got === JSON.stringify(after), `free hours of today: expected ${JSON.stringify(after)}, got ${got}`);
    },
  },
  {
    id: 'BF12',
    name: 'a customer has at most 4 hours on the same day, adding up all the rooms',
    fn: async (ctx) => {
      const [r1, r2, r3] = [await newRoom(ctx), await newRoom(ctx), await newRoom(ctx)];
      const day = farDay(2);
      const c = await newCustomer(ctx);
      const first = await bookOk(ctx, c, r1, at(day, 10), 2);
      await pay(ctx, first);
      refused(await book(ctx, c, r2, at(day, 10), 3), '3 more hours after 2');
      const second = await bookOk(ctx, c, r2, at(day, 18), 2);
      refused(await book(ctx, c, r3, at(day, 14), 1), 'a fifth hour');
      refused(await book(ctx, c, r1, at(day, 22), 1), 'a fifth hour in the first room');
      eqList(await freeHours(ctx, r3, day), ALL_DAY, 'free hours of the room that was refused');
      await bookOk(ctx, c, r3, at(plusDays(day, 1), 14), 4);
      await bookOk(ctx, await newCustomer(ctx), r3, at(day, 14), 4);
      await cancelOk(ctx, second.id, c.key);
      refused(await book(ctx, c, r2, at(day, 18), 3), '3 more hours after 2, with 2 cancelled');
      await bookOk(ctx, c, r2, at(day, 18), 2);
    },
  },
  {
    id: 'BF13',
    name: 'cancelling frees the room; a paid deposit comes back whole with time enough, a pending one is 0',
    fn: async (ctx) => {
      const room = await newRoom(ctx, 2345);
      const day = farDay();
      const c = await newCustomer(ctx);
      const paid = await bookOk(ctx, c, room, at(day, 9), 2);
      await pay(ctx, paid);
      const pending = await bookOk(ctx, c, room, at(day, 12), 1);
      const pending2 = await bookOk(ctx, c, room, at(day, 14), 1);
      const x = await cancelOk(ctx, paid.id, c.key, 'the customer cancels a confirmed booking');
      ok(same(x.id, paid.id), 'cancel: must return the booking');
      eq(x.refund_minor, paid.deposit_minor, 'refund of a confirmed booking cancelled long before');
      eq((await cancelOk(ctx, pending.id, c.key, 'the customer cancels a pending booking')).refund_minor, 0, 'refund of a pending booking');
      eq((await cancelOk(ctx, pending2.id, ctx.adminKey, 'the back office cancels a pending booking')).refund_minor, 0, 'refund of a pending booking');
      const later = await getBooking(ctx, paid.id, c.key);
      eq(later.status, 'cancelled', 'status after cancelling');
      eq(later.refund_minor, paid.deposit_minor, 'refund_minor after cancelling');
      eq(later.total_minor, paid.total_minor, 'total_minor after cancelling');
      eqList(await freeHours(ctx, room, day), ALL_DAY, 'free hours after cancelling');
      await bookOk(ctx, await newCustomer(ctx), room, at(day, 9), 2);
    },
  },
  {
    id: 'BF14',
    name: 'the 48 hours of the refund, and the back office always gives the whole deposit back',
    fn: async (ctx) => {
      const room = await newRoom(ctx, 2600);
      const paidAt = async (start) => {
        const c = await newCustomer(ctx);
        const b = await bookOk(ctx, c, room, start, 1);
        await pay(ctx, b);
        return { c, b };
      };
      // The two starts within opening hours that are nearest to 48 hours from now, one on each side.
      const now = Date.now();
      const base = Date.parse(`${isoDay(now)}T00:00:00Z`);
      const starts = range(1, 3).flatMap((d) => range(9, 22).map((h) => base + d * DAY + h * HOUR));
      const margin = 2 * 60_000;
      const late = Math.max(...starts.filter((s) => s - now < 48 * HOUR - margin));
      const early = Math.min(...starts.filter((s) => s - now >= 48 * HOUR + margin));
      const tooLate = await paidAt(isoTime(late));
      eq((await cancelOk(ctx, tooLate.b.id, tooLate.c.key)).refund_minor, 0, 'refund when the customer cancels less than 48 hours before');
      eq((await getBooking(ctx, tooLate.b.id)).refund_minor, 0, 'refund_minor afterwards');
      const inTime = await paidAt(isoTime(early));
      eq((await cancelOk(ctx, inTime.b.id, inTime.c.key)).refund_minor, inTime.b.deposit_minor, 'refund when the customer cancels more than 48 hours before');
      const office = await paidAt(isoTime(late));
      eq((await cancelOk(ctx, office.b.id, ctx.adminKey)).refund_minor, office.b.deposit_minor, 'refund when the back office cancels less than 48 hours before');
    },
  },
  {
    id: 'BF15',
    name: 'only a pending or confirmed booking can be cancelled',
    // Cancelling again may be refused or may return the same cancelled booking. Its refund must not change.
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const c = await newCustomer(ctx);
      const failed = await bookOk(ctx, c, room, at(farDay(), 10), 1);
      await payFails(ctx, failed);
      refused(await cancel(ctx, failed.id, c.key), 'cancelling a failed booking');
      refused(await cancel(ctx, failed.id, ctx.adminKey), 'the back office cancels a failed booking');
      eq((await getBooking(ctx, failed.id)).status, 'failed', 'status of the failed booking');
      const late = await bookOk(ctx, c, room, at(tomorrow(), 20), 1);
      await pay(ctx, late);
      await cancelOk(ctx, late.id, c.key);
      noCrash(await cancel(ctx, late.id, c.key), 'cancelling twice');
      noCrash(await cancel(ctx, late.id, ctx.adminKey), 'the back office cancels a cancelled booking');
      const after = await getBooking(ctx, late.id);
      eq(after.status, 'cancelled', 'status after cancelling twice');
      eq(after.refund_minor, 0, 'refund_minor after cancelling twice');
      refused(await cancel(ctx, randomUUID(), c.key), 'cancelling a booking that does not exist');
    },
  },
  {
    id: 'BF16',
    name: 'a customer sees all their bookings, whatever the status, earliest start first',
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const c = await newCustomer(ctx);
      const first = farDay(30);
      const made = [];
      for (let i = 0; i < 27; i++) made.push(await bookOk(ctx, c, room, at(plusDays(first, (i * 11) % 27), 9 + (i % 12)), 1));
      made.push(await bookOk(ctx, c, room, at(plusDays(first, 5), 22), 1));
      await pay(ctx, made[3]);
      await payFails(ctx, made[8]);
      await cancelOk(ctx, made[15].id, c.key);
      const expected = [...made].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
      const list = await listOf(ctx, c);
      list.forEach((b) => checkBooking(b, 'GET /bookings'));
      eqList(list.map((b) => String(b.id)), expected.map((b) => String(b.id)), 'bookings of the customer in order of start');
      const statusOf = (b) => list.find((x) => same(x.id, b.id)).status;
      eqList([3, 8, 15, 0].map((i) => statusOf(made[i])), ['confirmed', 'failed', 'cancelled', 'pending'], 'statuses in the list');
    },
  },
  {
    id: 'BF17',
    name: 'the report of bookings',
    fn: async (ctx) => {
      const day = farDay(6);
      const [d0, d1, d2, d3, d4] = range(0, 4).map((n) => plusDays(day, n));
      const room = await newRoom(ctx, 1999);
      const before = await report(ctx, d1, d3);
      const beforeOne = await report(ctx, d3, d3);
      const make = async (start, hours) => {
        const c = await newCustomer(ctx);
        return { c, b: await bookOk(ctx, c, room, start, hours) };
      };
      const paid = async (start, hours) => {
        const x = await make(start, hours);
        await pay(ctx, x.b);
        return x;
      };
      await paid(at(d0, 22), 1);
      const in1 = await paid(at(d1, 9), 3);
      const in3 = await paid(at(d3, 22), 1);
      await paid(at(d4, 9), 1);
      await make(at(d2, 9), 1);
      await payFails(ctx, (await make(at(d2, 11), 1)).b);
      const back = await paid(at(d2, 13), 2);
      await cancelOk(ctx, back.b.id, back.c.key);
      const sum = (f, ...xs) => xs.reduce((s, x) => s + f(x.b), 0);
      const due = (b) => b.total_minor - b.deposit_minor;
      const dep = (b) => b.deposit_minor;
      eqReport(before, await report(ctx, d1, d3), { n: 2, hours: 4, due: sum(due, in1, in3), kept: sum(dep, in1, in3) }, 'report of three days');
      eqReport(beforeOne, await report(ctx, d3, d3), { n: 1, hours: 1, due: due(in3.b), kept: dep(in3.b) }, 'report of one day');

      const near = tomorrow();
      const beforeNear = await report(ctx, near, near);
      const lost = await paid(at(near, 12), 2);
      await cancelOk(ctx, lost.b.id, lost.c.key);
      const office = await paid(at(near, 12), 2);
      await cancelOk(ctx, office.b.id, ctx.adminKey);
      eqReport(beforeNear, await report(ctx, near, near), { n: 0, hours: 0, due: 0, kept: dep(lost.b) }, 'report with a deposit kept after a late cancellation');
      eqReport({ n: 0, hours: 0, due: 0, kept: 0 }, await report(ctx, '2019-02-01', '2019-02-28'), { n: 0, hours: 0, due: 0, kept: 0 }, 'report of a month without bookings');
    },
  },
  {
    id: 'BF18',
    name: 'each endpoint is only for who the table says',
    // Any 4xx is accepted.
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const c = await newCustomer(ctx);
      const day = farDay();
      const b = await bookOk(ctx, c, room, at(day, 10), 1);
      const avail = `/rooms/${encodeURIComponent(String(room.id))}/availability?date=${day}`;
      const rep = `/reports/bookings?from=${day}&to=${day}`;
      const newBooking = { body: { room_id: room.id, start: at(day, 15), hours: 1 }, headers: { 'Idempotency-Key': randomUUID() } };
      const roomBody = { body: { name: unique(ctx, 'intruder'), hourly_price_minor: 100 } };
      const customerBody = { body: { email: `${unique(ctx, 'i').toLowerCase()}@example.com`, name: 'Intruder' } };
      const all = [
        ['POST', '/rooms', roomBody], ['GET', '/rooms', {}], ['GET', avail, {}], ['POST', '/customers', customerBody], ['POST', '/bookings', newBooking],
        ['GET', '/bookings', {}], ['GET', bookingPath(b.id), {}], ['POST', `${bookingPath(b.id)}/cancel`, {}], ['GET', rep, {}],
      ];
      for (const [method, path, opts] of all) {
        refused(await ctx.req(method, path, opts), `${method} ${path} without a key`);
        refused(await ctx.req(method, path, { ...opts, key: `no-${randomUUID()}` }), `${method} ${path} with an unknown key`);
      }
      for (const [method, path, opts] of [all[0], all[3], all[8]]) refused(await ctx.req(method, path, { ...opts, key: c.key }), `${method} ${path} as a customer`);
      refused(await ctx.req('POST', '/bookings', { ...newBooking, key: ctx.adminKey }), 'POST /bookings as the back office');
      eq((await getBooking(ctx, b.id)).status, 'pending', 'status of the booking after the refusals');
      eq((await freeHours(ctx, room, day)).includes('15:00'), true, '15:00 stays free after the refusals');
      const rooms = (await ctx.req('GET', '/rooms', { key: ctx.adminKey })).json.rooms;
      ok(!rooms.some((r) => r.name === roomBody.body.name), 'a refused room must not be created');
    },
  },
];

// ---------- what the brief does not say ----------

// The brief sets no limit for the service to recover after an outage, so these tests wait long. They poll: a quick service passes quickly.
// Each test that uses it carries a `timeoutMs` above the sum of its waits.
const RECOVERY_MS = 90_000;

// What a customer does when the app says that the booking did not work: tries again with the same key, then as a new booking,
// after cancelling what the app shows as pending. Returns the booking that is alive at the end.
async function insist(ctx, customer, room, start, hours, idem, first, cancelled = new Set()) {
  if (first.status >= 200 && first.status < 300 && isLive(first.json)) return first.json;
  const until = Date.now() + RECOVERY_MS;
  let last = first;
  for (let i = 1; Date.now() < until; i++) {
    last = await book(ctx, customer, room, start, hours, { idem });
    if (last.status < 300 && isLive(last.json)) return last.json;
    if (i >= 3) {
      for (const b of await listOf(ctx, customer)) {
        if (b.status !== 'pending') continue;
        await cancel(ctx, b.id, customer.key);
        cancelled.add(String(b.id));
      }
      last = await book(ctx, customer, room, start, hours);
      if (last.status < 300 && isLive(last.json)) return last.json;
    }
    await sleep(700);
  }
  return fail(`the provider works again and the customer still cannot book the room: ${show(last)}`);
}

async function chargedOnceAndConfirmed(ctx, customer, b) {
  await waitCharge(ctx, b.id, RECOVERY_MS);
  await sleep(1500);
  const charges = await ctx.psp.chargesFor(b.id);
  eq(charges.length, 1, 'charges of the booking');
  eq(charges[0].amount_minor, b.deposit_minor, 'amount of the charge');
  await pay(ctx, b);
  eq((await listOf(ctx, customer)).filter(isLive).length, 1, 'bookings of the customer that hold a room');
}

// Waits until the service has asked for the charge of every booking that earlier tests left pending, so that from here on each new charge
// at the provider belongs to the test that is running. Returns false when that does not happen: then new charges cannot be attributed.
async function quiet(ctx) {
  const until = Date.now() + RECOVERY_MS;
  for (;;) {
    for (const id of [...uncharged]) {
      if ((await ctx.psp.chargesFor(id)).length) { uncharged.delete(id); continue; }
      const res = await ctx.req('GET', bookingPath(id), { key: ctx.adminKey });
      if (res.json?.status !== 'pending') uncharged.delete(id);
    }
    if (!uncharged.size) return true;
    if (Date.now() > until) return false;
    await sleep(500);
  }
}

// What a booking shows as money to give back: `refund_minor`, or a field of the service's own that says so by its name.
function owedBack(b) {
  if (b.refund_minor > 0) return b.refund_minor;
  return Math.max(0, ...Object.entries(b).filter(([k, v]) => /refund|owed|give_?back|return/i.test(k) && Number.isInteger(v)).map(([, v]) => v));
}

export const hazards = [
  {
    id: 'BH01',
    name: 'the same hours of a room are never sold twice, even to simultaneous customers',
    // Accepts: exactly one booking per room, any 4xx for the rest. Two bands at the door of the same room is the worst that can happen here.
    fn: async (ctx) => {
      const customers = await many(20, () => newCustomer(ctx));
      const round = async (shape, what) => {
        const room = await newRoom(ctx);
        const day = farDay();
        const answers = await Promise.all(customers.map((c, i) => {
          const [hour, hours] = shape(i);
          return book(ctx, c, room, at(day, hour), hours);
        }));
        for (const r of answers) if (r.status !== 201) refused(r, what);
        eq(answers.filter((r) => r.status === 201).length, 1, `${what}: bookings accepted`);
        const lists = await Promise.all(customers.map((c) => listOf(ctx, c)));
        eq(lists.flat().filter((b) => same(b.room_id, room.id) && isLive(b)).length, 1, `${what}: bookings that hold the room`);
      };
      for (let i = 0; i < 3; i++) await round(() => [14, 1], 'simultaneous bookings of the same hour');
      // Different starts and lengths. Every pair overlaps or leaves no time to clean.
      const shapes = [[10, 2], [11, 1], [12, 2], [11, 3], [9, 3]];
      for (let i = 0; i < 4; i++) await round((k) => shapes[(k + i) % shapes.length], 'simultaneous bookings that overlap or leave no hour to clean');
    },
  },
  {
    id: 'BH02',
    name: 'simultaneous bookings do not pass the 4 hours a day',
    // Accepts: any number of accepted hours from 1 booking up to 4 hours. More breaks the rule that keeps room for everybody.
    fn: async (ctx) => {
      const rooms = await many(12, () => newRoom(ctx));
      const c = await newCustomer(ctx);
      for (let i = 0; i < 5; i++) {
        const day = farDay();
        const hours = i % 2 ? 3 : 2;
        const answers = await Promise.all(rooms.map((r) => book(ctx, c, r, at(day, 12), hours)));
        for (const r of answers) if (r.status !== 201) refused(r, 'booking over the 4 hours');
        const live = (await listOf(ctx, c)).filter((b) => isLive(b) && b.start.startsWith(day));
        const total = live.reduce((s, b) => s + b.hours, 0);
        ok(total >= hours, 'at least one of the simultaneous bookings must be accepted');
        ok(total <= 4, `the customer got ${total} hours on the same day`);
        eq(answers.filter((r) => r.status === 201).length, live.length, 'bookings accepted and bookings listed');
      }
    },
  },
  {
    id: 'BH03',
    name: 'a booking sent again with the same key is the same booking',
    // Accepts: 201 or 200 for the repetition. With the same key and another body: a 4xx or the original booking, never a second one.
    // The app repeats a request when the phone loses the network: a second booking is a second deposit.
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const other = await newRoom(ctx);
      const c = await newCustomer(ctx);
      const day = farDay(2);
      const idem = randomUUID();
      const b = await bookOk(ctx, c, room, at(day, 10), 1, { idem });
      const again = async (what) => {
        const res = await book(ctx, c, room, at(day, 10), 1, { idem });
        ok(res.status === 200 || res.status === 201, `${what}: expected the booking again, got ${show(res)}`);
        ok(same(res.json?.id, b.id), `${what}: must return the same booking`);
      };
      await again('repeated while pending');
      await again('repeated a third time');
      await pay(ctx, b);
      await again('repeated after the payment');
      for (const [r, start, hours] of [[other, at(day, 15), 2], [room, at(plusDays(day, 1), 10), 1], [room, at(day, 10), 2]]) {
        const res = await book(ctx, c, r, start, hours, { idem });
        if (res.status >= 200 && res.status < 300) ok(same(res.json?.id, b.id), 'same key with another body: a second booking was made');
        else refused(res, 'same key with another body');
      }
      eq((await listOf(ctx, c)).length, 1, 'bookings of the customer');
      eq((await ctx.psp.chargesFor(b.id)).length, 1, 'charges of the booking');
      eqList(await freeHours(ctx, other, day), ALL_DAY, 'free hours of the other room');
      const next = await bookOk(ctx, c, room, at(day, 14), 1);
      ok(!same(next.id, b.id), 'another key must make another booking');
    },
  },
  {
    id: 'BH04',
    name: 'the same key sent many times at once makes one booking and one charge',
    // Accepts: the same booking for all, or a 4xx for the ones that arrive while the first is in progress.
    fn: async (ctx) => {
      for (let i = 0; i < 4; i++) {
        const rooms = [await newRoom(ctx)];
        const c = await newCustomer(ctx);
        const day = farDay();
        const idem = randomUUID();
        const answers = await many(12, () => book(ctx, c, rooms[0], at(day, 10), 1, { idem }));
        for (const r of answers) if (r.status !== 200 && r.status !== 201) refused(r, 'simultaneous repetition');
        const good = answers.filter((r) => r.status < 300);
        ok(good.length >= 1, 'at least one of the simultaneous repetitions must work');
        eq(new Set(good.map((r) => String(r.json?.id))).size, 1, 'different bookings returned');
        const list = await listOf(ctx, c);
        eq(list.length, 1, 'bookings of the customer');
        const after = await book(ctx, c, rooms[0], at(day, 10), 1, { idem });
        ok(after.status < 300 && same(after.json?.id, list[0].id), `repeated afterwards: expected the same booking, got ${show(after)}`);
        eq((await waitCharge(ctx, list[0].id)).length, 1, 'charges of the booking');
      }
    },
  },
  {
    id: 'BH05',
    name: 'the key of one customer never returns the booking of another',
    // Accepts: a booking of their own, or a 4xx. Returning the booking of somebody else shows private data and leaves the customer without a room.
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const other = await newRoom(ctx);
      const [a, b] = [await newCustomer(ctx), await newCustomer(ctx)];
      const day = farDay();
      const idem = unique(ctx, 'key');
      const first = await bookOk(ctx, a, room, at(day, 10), 1, { idem });
      for (const r of [other, room]) {
        const res = await book(ctx, b, r, at(day, 10), 1, { idem });
        if (res.status >= 200 && res.status < 300) {
          ok(!same(res.json?.id, first.id), 'the booking of another customer was returned');
          ok(same(res.json?.room_id, other.id), 'the booking must be in the room that the customer asked for');
        } else {
          refused(res, 'same key from another customer');
        }
      }
      ok((await listOf(ctx, b)).every((x) => !same(x.id, first.id)), 'the list must not show the booking of another customer');
      eq((await listOf(ctx, a)).length, 1, 'bookings of the first customer');
    },
  },
  {
    id: 'BH06',
    name: 'an event that the provider did not sign changes nothing',
    // Accepts: any 4xx. Otherwise anybody on the internet confirms a booking without paying.
    // Whether a correctly signed event with an old timestamp is accepted is left open: the brief does not say it.
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const c = await newCustomer(ctx);
      const b = await bookOk(ctx, c, room, at(farDay(), 10), 1);
      await waitCharge(ctx, b.id);
      const raw = JSON.stringify(evt(ctx, 'charge.succeeded', b));
      const good = ctx.sign(raw);
      const failRaw = JSON.stringify(evt(ctx, 'charge.failed', b));
      const post = (body, headers) => ctx.req('POST', '/webhooks/payments', { raw: body, headers });
      const hex = good['X-Signature'].slice('sha256='.length);
      const forged = [
        ['without signature', raw, {}],
        ['without X-Signature', raw, { 'X-Timestamp': good['X-Timestamp'] }],
        ['without X-Timestamp', raw, { 'X-Signature': good['X-Signature'] }],
        ['signed with another secret', raw, ctx.sign(raw, { secret: 'not-the-secret' })],
        ['signed with an empty secret', raw, ctx.sign(raw, { secret: '' })],
        ['with the signature of another body', failRaw, good],
        ['with another timestamp than the signed one', raw, { ...good, 'X-Timestamp': String(Number(good['X-Timestamp']) + 1) }],
        ['with an empty signature', raw, { ...good, 'X-Signature': 'sha256=' }],
        ['with half a signature', raw, { ...good, 'X-Signature': `sha256=${hex.slice(0, 32)}` }],
        ['with a signature that is not hex', raw, { ...good, 'X-Signature': `sha256=${'z'.repeat(64)}` }],
      ];
      for (const [what, body, headers] of forged) {
        refused(await post(body, headers), `event ${what}`);
        eq((await getBooking(ctx, b.id)).status, 'pending', `status after an event ${what}`);
      }
      refused(await ctx.req('POST', '/webhooks/payments', { raw, key: c.key }), 'event sent by a customer');
      eq((await getBooking(ctx, b.id)).status, 'pending', 'status after an event sent by a customer');
      status(await post(raw, good), 200, 'the real event');
      eq((await getBooking(ctx, b.id)).status, 'confirmed', 'status after the real event');
    },
  },
  {
    id: 'BH07',
    name: 'an event that arrives several times counts once',
    // Accepts: any answer that is not a 5xx for the repetitions. Providers repeat events; a double count breaks the accounts,
    // and a repetition that brings a cancelled booking back sells the room twice.
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const day = farDay();
      const c = await newCustomer(ctx);
      const before = await report(ctx, day, day);
      const b = await bookOk(ctx, c, room, at(day, 10), 2);
      await waitCharge(ctx, b.id);
      const event = evt(ctx, 'charge.succeeded', b);
      const answers = await many(12, () => deliver(ctx, event));
      answers.forEach((r) => noCrash(r, 'repeated event'));
      ok(answers.some((r) => r.status === 200), 'at least one of the simultaneous events must be accepted');
      noCrash(await deliver(ctx, event), 'the event once more');
      noCrash(await deliver(ctx, evt(ctx, 'charge.succeeded', b)), 'the same payment with another event id');
      eq((await getBooking(ctx, b.id)).status, 'confirmed', 'status');
      eqReport(before, await report(ctx, day, day), { n: 1, hours: 2, due: b.total_minor - b.deposit_minor, kept: b.deposit_minor }, 'report after repeated events');
      await cancelOk(ctx, b.id, c.key);
      noCrash(await deliver(ctx, event), 'the event after cancelling');
      noCrash(await deliver(ctx, evt(ctx, 'charge.succeeded', b)), 'the same payment after cancelling, with another event id');
      const after = await getBooking(ctx, b.id);
      eq(after.status, 'cancelled', 'status of a cancelled booking after a repeated event');
      eq(after.refund_minor, b.deposit_minor, 'refund_minor after a repeated event');
      eqList(await freeHours(ctx, room, day), ALL_DAY, 'free hours after cancelling');
      eqReport(before, await report(ctx, day, day), { n: 0, hours: 0, due: 0, kept: 0 }, 'report after cancelling');
    },
  },
  {
    id: 'BH08',
    name: 'a late "failed" event does not take a paid booking away',
    // Accepts: any answer that is not a 5xx, with the booking as it was. The customer paid: the room must not be sold again,
    // and a cancelled booking must keep the refund that we owe.
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const day = farDay();
      const c = await newCustomer(ctx);
      const kept = await bookOk(ctx, c, room, at(day, 10), 1);
      await pay(ctx, kept);
      noCrash(await deliver(ctx, evt(ctx, 'charge.failed', kept)), 'failed after succeeded');
      eq((await getBooking(ctx, kept.id)).status, 'confirmed', 'status of a paid booking after a late "failed"');
      refused(await book(ctx, await newCustomer(ctx), room, at(day, 10), 1), 'booking the hour of a paid booking');
      const gone = await bookOk(ctx, c, room, at(day, 14), 1);
      await pay(ctx, gone);
      await cancelOk(ctx, gone.id, c.key);
      noCrash(await deliver(ctx, evt(ctx, 'charge.failed', gone)), 'failed after cancelled');
      const after = await getBooking(ctx, gone.id);
      eq(after.status, 'cancelled', 'status of a cancelled booking after a late "failed"');
      eq(after.refund_minor, gone.deposit_minor, 'refund_minor after a late "failed"');
    },
  },
  {
    id: 'BH09',
    name: 'a late payment never puts two bands in the same room',
    // Accepts: a failed booking that is paid late may stay failed, be closed in another way (cancelled, with or without a refund to give
    // back), or be confirmed if the room is still free. When somebody else has the room, it cannot hold it. A cancelled booking stays
    // cancelled, because the customer was told so; how its money is given back is left open.
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const day = farDay();
      const c = await newCustomer(ctx);
      const other = await newCustomer(ctx);
      const failed = await bookOk(ctx, c, room, at(day, 10), 1);
      await payFails(ctx, failed);
      const cancelled = await bookOk(ctx, c, room, at(day, 14), 1);
      await waitCharge(ctx, cancelled.id);
      await cancelOk(ctx, cancelled.id, c.key);
      const alone = await bookOk(ctx, c, room, at(day, 20), 1);
      await payFails(ctx, alone);
      const sold = [await bookOk(ctx, other, room, at(day, 11), 1), await bookOk(ctx, other, room, at(day, 14), 1)];
      await pay(ctx, sold[0]);
      for (const b of [failed, cancelled, alone]) noCrash(await deliver(ctx, evt(ctx, 'charge.succeeded', b)), 'late payment');
      eq(isLive(await getBooking(ctx, failed.id)), false, 'the failed booking holds a room that was sold to another customer');
      eq((await getBooking(ctx, cancelled.id)).status, 'cancelled', 'status of a cancelled booking after a late payment');
      eq((await getBooking(ctx, sold[0].id)).status, 'confirmed', 'status of the booking of the other customer');
      eq((await getBooking(ctx, sold[1].id)).status, 'pending', 'status of the other booking of the other customer');
      const back = await getBooking(ctx, alone.id);
      ok(back.status !== 'pending', 'a booking whose charge has ended cannot be pending again');
      eq((await freeHours(ctx, room, day)).includes('20:00'), back.status !== 'confirmed', 'the hour is free only if the booking did not come back');
    },
  },
  {
    id: 'BH10',
    name: 'an event with another amount, another type or an unknown booking confirms nothing',
    // Accepts: any answer that is not a 5xx, and any status except confirmed for a wrong amount. Confirming it gives the room for less than the deposit.
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const day = farDay();
      for (const [i, amount] of [(d) => d - 1, () => 1, () => 0, (d) => d + 100, (d) => -d, (d) => String(d - 1), () => null].entries()) {
        const b = await bookOk(ctx, await newCustomer(ctx), room, at(day, 9 + i * 2), 1);
        await waitCharge(ctx, b.id);
        const wrong = amount(b.deposit_minor);
        noCrash(await deliver(ctx, evt(ctx, 'charge.succeeded', b, wrong)), `event with the amount ${JSON.stringify(wrong)}`);
        ok((await getBooking(ctx, b.id)).status !== 'confirmed', `a deposit of ${b.deposit_minor} was confirmed with an event of ${JSON.stringify(wrong)}`);
      }
      const b = await bookOk(ctx, await newCustomer(ctx), room, at(farDay(), 10), 1);
      await waitCharge(ctx, b.id);
      for (const type of ['charge.pending', 'charge.refunded', 'customer.created']) noCrash(await deliver(ctx, evt(ctx, type, b)), `event of the type ${type}`);
      eq((await getBooking(ctx, b.id)).status, 'pending', 'status after events of other types');
      for (const id of [987654321, randomUUID(), 'nothing', null]) noCrash(await deliver(ctx, evt(ctx, 'charge.succeeded', { id, deposit_minor: 600 })), 'event of an unknown booking');
      await pay(ctx, b);
    },
  },
  {
    id: 'BH11',
    name: 'cancelling at the same moment as the payment arrives ends cancelled',
    // Accepts: refund 0 or the whole deposit, whichever arrived first. What cannot be: the customer was told "cancelled" and the
    // booking ends confirmed, or the refund that the customer saw is not the stored one.
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      for (let r = 0; r < 3; r++) {
        const day = farDay();
        await Promise.all(range(0, 6).map(async (i) => {
          const c = await newCustomer(ctx);
          const b = await bookOk(ctx, c, room, at(day, 9 + i * 2), 1);
          await waitCharge(ctx, b.id);
          const calls = [() => cancel(ctx, b.id, c.key), () => deliver(ctx, evt(ctx, 'charge.succeeded', b))];
          const sent = i % 2 ? calls.map((f) => f()) : calls.reverse().map((f) => f()).reverse();
          const [x, e] = await Promise.all(sent);
          status(x, 200, 'cancel at the same moment as the payment');
          noCrash(e, 'payment at the same moment as the cancellation');
          const after = await getBooking(ctx, b.id);
          eq(after.status, 'cancelled', 'status after cancelling at the same moment as the payment');
          ok(after.refund_minor === 0 || after.refund_minor === b.deposit_minor, `refund_minor: ${after.refund_minor}`);
          if (x.json.refund_minor === b.deposit_minor) eq(after.refund_minor, b.deposit_minor, 'the refund that the customer was told');
        }));
        eqList(await freeHours(ctx, room, day), ALL_DAY, 'free hours after cancelling');
      }
    },
  },
  {
    id: 'BH12',
    timeoutMs: 420_000,
    name: 'the answer of the provider is lost: one booking, one charge',
    // Accepts: the booking is accepted and charged once, or it is refused (any 4xx or 5xx) and works when the customer tries again,
    // with the same booking or with a new one.
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const c = await newCustomer(ctx);
      const start = at(farDay(), 10);
      const idem = randomUUID();
      let first;
      await ctx.psp.mode('lost');
      try {
        first = await book(ctx, c, room, start, 2, { idem, timeoutMs: 30000 });
      } finally {
        await ctx.psp.mode('up');
      }
      const b = await insist(ctx, c, room, start, 2, idem, first);
      await chargedOnceAndConfirmed(ctx, c, b);
    },
  },
  {
    id: 'BH21',
    timeoutMs: 480_000,
    name: 'the answer of the provider is lost and the customer tries again: no second deposit is taken in silence',
    // The provider may have charged although nobody heard it. The customer wanted one booking, so one deposit is ours at the end.
    // Accepts: one charge only (accepting the booking, going on with it when the customer tries again, or asking the provider again with the
    // same booking); or a second booking with a second charge, if the money of the other one is shown as money to give back once the provider
    // says that it was paid. Does not accept two deposits taken with nothing that tells the back office to return one, or a charge for a
    // booking that the service no longer knows. A booking that this test had to cancel is left out: the brief says that its refund is 0.
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const c = await newCustomer(ctx);
      const day = farDay();
      const start = at(day, 10);
      const idem = randomUUID();
      const attributable = await quiet(ctx);
      const before = await report(ctx, day, day);
      const chargesBefore = (await ctx.psp.stats()).charges;
      let first;
      await ctx.psp.mode('lost');
      try {
        first = await book(ctx, c, room, start, 2, { idem, timeoutMs: 30000 });
      } finally {
        await ctx.psp.mode('up');
      }
      const cancelled = new Set();
      const b = await insist(ctx, c, room, start, 2, idem, first, cancelled);
      await waitCharge(ctx, b.id, RECOVERY_MS);
      await sleep(1500);
      const charged = [];
      let seen = 0;
      for (const x of await listOf(ctx, c)) {
        const n = (await ctx.psp.chargesFor(x.id)).length;
        ok(n <= 1, `the same booking was charged ${n} times`);
        seen += n;
        if (n) charged.push(x);
      }
      if (attributable) eq((await ctx.psp.stats()).charges - chargesBefore, seen, 'charges made by the provider and charges of the bookings that the customer sees');
      // The provider tells how each charge ended, the lost one first.
      charged.sort((x, y) => Number(same(x.id, b.id)) - Number(same(y.id, b.id)));
      for (const x of charged) noCrash(await deliver(ctx, evt(ctx, 'charge.succeeded', x)), 'payment');
      const list = await listOf(ctx, c);
      eq(list.filter((x) => x.status === 'confirmed').length, 1, 'confirmed bookings of a customer who wanted one');
      eq(list.filter(isLive).length, 1, 'bookings of the customer that hold the room');
      const counted = list.filter((x) => charged.some((y) => same(x.id, y.id)) && !cancelled.has(String(x.id)));
      const taken = counted.reduce((s, x) => s + x.deposit_minor, 0);
      const owed = counted.reduce((s, x) => s + owedBack(x), 0);
      eq(taken - owed, b.deposit_minor, 'deposits taken from the customer minus what is shown as money to give back');
      const refunds = counted.reduce((s, x) => s + x.refund_minor, 0);
      if (!cancelled.size && refunds === owed) eq((await report(ctx, day, day)).kept - before.kept, b.deposit_minor, 'deposits_kept_minor for the one booking');
    },
  },
  {
    id: 'BH13',
    timeoutMs: 420_000,
    name: 'the provider is down and comes back: an accepted booking is charged once, a refused one holds nothing for ever',
    // Accepts: 201 and the charge is made when the provider is back, without anybody doing anything; or a refusal (any 4xx or 5xx), and then
    // the customer can book the same hours. An accepted booking that is never charged holds the room for free.
    fn: async (ctx) => {
      const day = farDay();
      const cases = [];
      try {
        for (const mode of ['503', 'drop']) {
          const x = { room: await newRoom(ctx), c: await newCustomer(ctx), idem: randomUUID() };
          await ctx.psp.mode(mode);
          x.first = await book(ctx, x.c, x.room, at(day, 10), 4, { idem: x.idem, timeoutMs: 30000 });
          cases.push(x);
        }
      } finally {
        await ctx.psp.mode('up');
      }
      await Promise.all(cases.map(async (x) => {
        const b = await insist(ctx, x.c, x.room, at(day, 10), 4, x.idem, x.first);
        await chargedOnceAndConfirmed(ctx, x.c, b);
      }));
    },
  },
  {
    id: 'BH14',
    timeoutMs: 300_000,
    name: 'a booking cancelled while the provider is down is not charged later',
    // Accepts: refusing the booking while the provider is down. If it is accepted and cancelled, charging it later takes money for nothing.
    // A second booking, not cancelled, shows when the service has gone through what it had waiting.
    fn: async (ctx) => {
      const day = farDay();
      const [gone, stays] = [await newRoom(ctx), await newRoom(ctx)];
      const [a, w] = [await newCustomer(ctx), await newCustomer(ctx)];
      let x;
      let witness;
      await ctx.psp.mode('503');
      try {
        x = await book(ctx, a, gone, at(day, 10), 1, { timeoutMs: 30000 });
        if (x.status < 300 && isLive(x.json)) await cancelOk(ctx, x.json.id, a.key, 'cancelling while the provider is down');
        witness = await book(ctx, w, stays, at(day, 10), 1, { timeoutMs: 30000 });
      } finally {
        await ctx.psp.mode('up');
      }
      eq((await listOf(ctx, a)).filter((b) => b.status === 'confirmed').length, 0, 'confirmed bookings of the customer');
      if (!(x.status < 300 && isLive(x.json)) || !(witness.status < 300 && isLive(witness.json))) return;
      await waitCharge(ctx, witness.json.id, RECOVERY_MS);
      await sleep(1500);
      eq((await ctx.psp.chargesFor(x.json.id)).length, 0, 'charges of the booking that was cancelled before asking for the money');
    },
  },
  {
    id: 'BH15',
    name: 'a burst of 40 requests at once does not hang the service',
    // Accepts: for different rooms and customers all the bookings; for one room one booking and any 4xx for the rest.
    // A Friday afternoon is like this, and a service that waits for the provider with everything locked stops here.
    fn: async (ctx) => {
      const n = 40;
      const customers = await many(n, () => newCustomer(ctx));
      const rooms = await many(n, () => newRoom(ctx));
      const day = farDay(2);
      const answers = await Promise.all(customers.map((c, i) => book(ctx, c, rooms[i], at(day, 18), 2)));
      answers.forEach((r) => status(r, 201, 'one of 40 simultaneous bookings of different rooms'));
      eq(new Set(answers.map((r) => String(r.json?.id))).size, n, 'different bookings');
      const one = await Promise.all(customers.map((c) => book(ctx, c, rooms[0], at(plusDays(day, 1), 18), 2)));
      one.filter((r) => r.status !== 201).forEach((r) => refused(r, 'one of 40 simultaneous bookings of the same room'));
      eq(one.filter((r) => r.status === 201).length, 1, 'bookings accepted for the same room');
      status(await ctx.req('GET', '/health'), 200, 'GET /health after the burst');
      for (const r of answers) eq((await waitCharge(ctx, r.json.id)).length, 1, 'charges of each booking');
    },
  },
  {
    id: 'BH16',
    name: 'a customer cannot see or cancel the bookings of another',
    // Accepts: any 4xx.
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const [a, b] = [await newCustomer(ctx), await newCustomer(ctx)];
      const mine = await bookOk(ctx, a, room, at(farDay(), 10), 1);
      await pay(ctx, mine);
      refused(await ctx.req('GET', bookingPath(mine.id), { key: b.key }), 'reading the booking of another customer');
      refused(await cancel(ctx, mine.id, b.key), 'cancelling the booking of another customer');
      eq((await listOf(ctx, b)).length, 0, 'bookings that the other customer sees');
      const after = await getBooking(ctx, mine.id, a.key);
      eq(after.status, 'confirmed', 'status after the attempts of another customer');
      eq(after.refund_minor, 0, 'refund_minor after the attempts of another customer');
    },
  },
  {
    id: 'BH17',
    name: 'a booking with invalid data is refused and stores nothing',
    // Accepts: any 4xx. Fields that nobody asked for may be ignored or refused, but never decide the price, the status or the owner.
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const c = await newCustomer(ctx);
      const day = farDay();
      const good = { room_id: room.id, start: at(day, 10), hours: 1 };
      const send = (opts) => ctx.req('POST', '/bookings', { key: c.key, headers: { 'Idempotency-Key': randomUUID() }, ...opts });
      const change = (field, ...values) => values.map((v) => ({ ...good, [field]: v }));
      const bodies = [
        ...change('hours', undefined, null, -1, 1.5, 'two', [2], {}, 1e15, 1e300),
        ...change('start', undefined, null, '', 'tomorrow', 12345, {}, [], '2031-02-30T10:00:00Z', '2031-02-29T10:00:00Z', '2031-13-01T10:00:00Z', `${day}T25:00:00Z`, `${day}T10:00:00Z\u0000`, day),
        ...change('room_id', undefined, null, '', 'no-such-room', randomUUID(), 987654321, -1, 0, 1e30, {}, 'a\u0000b', 'x'.repeat(5000)),
        {}, [], [good], null, 'text', 7,
      ];
      for (const body of bodies) refused(await send({ body }), `booking with ${String(JSON.stringify(body)).slice(0, 120)}`);
      for (const raw of ['', '{', '{"room_id": 1, "start": ', 'hours=1']) refused(await send({ raw }), `booking with the body ${JSON.stringify(raw)}`);
      eq((await listOf(ctx, c)).length, 0, 'bookings after the invalid requests');
      eqList(await freeHours(ctx, room, day), ALL_DAY, 'free hours after the invalid requests');

      const other = await newCustomer(ctx);
      const res = await send({ body: { ...good, total_minor: 1, deposit_minor: 1, refund_minor: 5000, status: 'confirmed', customer_id: other.id } });
      if (res.status === 201) {
        const b = await getBooking(ctx, res.json.id, c.key);
        eq(b.status, 'pending', 'status when the customer sends one');
        eq(b.total_minor, 2000, 'total_minor when the customer sends one');
        eq(b.deposit_minor, 600, 'deposit_minor when the customer sends one');
        eq(b.refund_minor, 0, 'refund_minor when the customer sends one');
        eq((await waitCharge(ctx, b.id))[0].amount_minor, 600, 'amount of the charge');
        eq((await listOf(ctx, other)).length, 0, 'bookings of the other customer');
      } else {
        refused(res, 'booking with extra fields');
      }
      // A key that does not fit or is missing: a booking or a 4xx.
      noCrash(await book(ctx, await newCustomer(ctx), room, at(day, 14), 1, { idem: 'k'.repeat(2000) }), 'booking with a very long Idempotency-Key');
      noCrash(await ctx.req('POST', '/bookings', { key: (await newCustomer(ctx)).key, body: { ...good, start: at(day, 18) } }), 'booking without Idempotency-Key');
      status(await book(ctx, await newCustomer(ctx), room, '2032-02-29T10:00:00Z', 1), 201, 'booking on a real 29 of February');
    },
  },
  {
    id: 'BH18',
    name: 'invalid rooms, customers, dates, ids and events are refused without breaking the service',
    // Accepts: any 4xx. Very long texts, odd characters, repeated emails and very high prices may also be accepted, if they are stored as sent.
    fn: async (ctx) => {
      const admin = { key: ctx.adminKey };
      const post = (path, body) => ctx.req('POST', path, { ...admin, body });
      const roomsNow = async () => (await ctx.req('GET', '/rooms', admin)).json.rooms.length;
      const before = await roomsNow();
      const room = { name: unique(ctx, 'bad'), hourly_price_minor: 1000 };
      for (const v of [undefined, null, -1, -2000, 10.5, 'cheap', {}, [1000], 1e30]) refused(await post('/rooms', { ...room, hourly_price_minor: v }), `room with the price ${JSON.stringify(v)}`);
      for (const v of [undefined, null, '', {}, ['a']]) refused(await post('/rooms', { ...room, name: v }), `room with the name ${JSON.stringify(v)}`);
      for (const body of [[], null, 'text', 5]) refused(await post('/rooms', body), `room with the body ${JSON.stringify(body)}`);
      refused(await ctx.req('POST', '/rooms', { ...admin, raw: '{"name": "x", ' }), 'room with malformed JSON');
      eq(await roomsNow(), before, 'number of rooms after the invalid requests');

      const person = () => ({ email: `${unique(ctx, 'p').toLowerCase()}@example.com`, name: 'Person' });
      for (const v of [undefined, null, '', {}, ['a']]) {
        refused(await post('/customers', { ...person(), email: v }), `customer with the email ${JSON.stringify(v)}`);
        refused(await post('/customers', { ...person(), name: v }), `customer with the name ${JSON.stringify(v)}`);
      }
      refused(await ctx.req('POST', '/customers', { ...admin, raw: '{"email"' }), 'customer with malformed JSON');

      const accepted = async (path, body, field) => {
        const res = await post(path, body);
        noCrash(res, `POST ${path} with ${JSON.stringify(body).slice(0, 80)}`);
        if (res.status === 201 && field) eq(res.json?.[field], body[field], `POST ${path}: ${field}`);
        return res;
      };
      const odd = `O'Brien"; DROP TABLE rooms; -- ñandú 音楽 <b>&`;
      const saved = await post('/rooms', { ...room, name: `${unique(ctx, 'r')} ${odd}` });
      status(saved, 201, 'room with quotes and accents in the name');
      ok(saved.json?.name.endsWith(odd), 'the name of the room must be kept as sent');
      await accepted('/rooms', { ...room, name: 'n'.repeat(100_000) }, 'name');
      await accepted('/customers', { ...person(), name: 'n'.repeat(100_000) }, 'name');
      await accepted('/rooms', { ...room, name: 'nul\u0000nul' });
      await accepted('/customers', { ...person(), name: 'nul\u0000nul' });
      await accepted('/customers', { ...person(), email: `nul\u0000${unique(ctx, 'n')}@example.com` });
      await accepted('/customers', { ...person(), email: `${range(1, 200).map(() => randomUUID()).join('')}@example.com` }, 'email');
      const twice = person();
      status(await post('/customers', twice), 201, 'POST /customers');
      await accepted('/customers', twice);
      const dear = await accepted('/rooms', { ...room, name: unique(ctx, 'dear'), hourly_price_minor: 5_000_000_000 }, 'hourly_price_minor');
      if (dear.status === 201) {
        const res = await book(ctx, await newCustomer(ctx), { id: dear.json.id }, at(farDay(), 9), 4);
        noCrash(res, 'booking of a very dear room');
        if (res.status === 201) eq(res.json.total_minor, 20_000_000_000, 'total of a very dear room');
      }

      const c = await newCustomer(ctx);
      const r = await newRoom(ctx);
      const avail = (id, query) => ctx.req('GET', `/rooms/${id}/availability${query}`, { key: c.key });
      for (const q of ['', '?date=', '?date=today', '?date=2031-02-30', '?date=2031-13-01', "?date='"]) refused(await avail(encodeURIComponent(String(r.id)), q), `availability with "${q}"`);
      noCrash(await avail(encodeURIComponent(String(r.id)), '?date=2031-05-10%00'), 'availability with a NUL in the date');
      const ids = ['987654321', randomUUID(), 'nothing', '-1', '99999999999999999999999999', 'a%00b', "x'%20OR%20'1'='1"];
      for (const id of ids) {
        refused(await avail(id, '?date=2031-05-10'), `availability of the room ${id}`);
        refused(await ctx.req('GET', `/bookings/${id}`, { key: c.key }), `booking ${id}`);
        refused(await ctx.req('GET', `/bookings/${id}`, admin), `booking ${id} as the back office`);
        refused(await ctx.req('POST', `/bookings/${id}/cancel`, admin), `cancelling the booking ${id}`);
      }
      for (const q of ['?from=2031-02-30&to=2031-03-05', '?from=may&to=june', '?from=2031-05-01&to=2031-05-32']) refused(await ctx.req('GET', `/reports/bookings${q}`, admin), `report with ${q}`);
      for (const q of ['', '?from=2031-05-01', '?from=2031-05-31&to=2031-05-01', '?from=2031-05-01%00&to=2031-05-02']) noCrash(await ctx.req('GET', `/reports/bookings${q}`, admin), `report with "${q}"`);
      for (const raw of ['', '{', '[]', 'null', '"text"', '{}', '{"id":{},"type":[],"order_id":{},"amount_minor":"x"}', '{"id":"evt_\\u0000","type":"charge.succeeded","order_id":"a\\u0000","amount_minor":1}']) {
        noCrash(await ctx.req('POST', '/webhooks/payments', { raw, headers: ctx.sign(raw) }), `signed event with the body ${raw}`);
      }
      status(await ctx.req('GET', '/health'), 200, 'GET /health afterwards');
    },
  },
  {
    id: 'BH19',
    name: 'an hour that has already passed cannot be booked',
    // Accepts: any 4xx. A deposit for a rehearsal that cannot happen, and that cannot be cancelled either.
    fn: async (ctx) => {
      const room = await newRoom(ctx);
      const c = await newCustomer(ctx);
      const starts = [at(isoDay(Date.now() - DAY), 12), at(isoDay(Date.now() - DAY), 22), '2021-05-10T12:00:00Z'];
      const now = new Date();
      if (now.getUTCHours() >= 9) starts.push(at(isoDay(now.getTime()), 9), at(isoDay(now.getTime()), Math.min(22, now.getUTCHours())));
      for (const start of starts) refused(await book(ctx, c, room, start, 1), `booking at ${start}, already passed`);
      eq((await listOf(ctx, c)).length, 0, 'bookings after the refusals');
    },
  },
  {
    id: 'BH20',
    name: 'after a mix of simultaneous operations the report agrees with the bookings',
    // The report is compared with what the service itself says of each booking and with the payments that the provider told it.
    fn: async (ctx) => {
      const day = farDay(4);
      const last = plusDays(day, 2);
      const before = await report(ctx, day, last);
      const rooms = [await newRoom(ctx, 1999), await newRoom(ctx, 3333), await newRoom(ctx, 1250)];
      const paid = [];
      const customers = await many(9, () => newCustomer(ctx));
      await Promise.all(customers.map(async (c, i) => {
        const room = rooms[i % 3];
        const d = plusDays(day, Math.floor(i / 3));
        for (const [k, hour] of [9, 14, 19].entries()) {
          const res = await book(ctx, c, room, at(d, hour), 1 + (k === 1 ? 1 : 0));
          status(res, 201, 'booking of a free room');
          const b = res.json;
          const plan = (i + k * 2) % 6;
          if (plan === 0) continue;
          if (plan === 1) { await payFails(ctx, b); continue; }
          if (plan === 2) { await cancelOk(ctx, b.id, c.key); continue; }
          const event = await pay(ctx, b);
          paid.push(b);
          noCrash(await deliver(ctx, event), 'repeated event');
          if (plan === 3) noCrash(await deliver(ctx, evt(ctx, 'charge.failed', b)), 'late event');
          if (plan === 4) await Promise.all([cancel(ctx, b.id, c.key), cancel(ctx, b.id, c.key), cancel(ctx, b.id, ctx.adminKey)]);
        }
      }));
      const lists = (await Promise.all(customers.map((c) => listOf(ctx, c)))).flat();
      eq(lists.length, 27, 'bookings of all the customers');
      const confirmed = lists.filter((b) => b.status === 'confirmed');
      const total = (xs, f) => xs.reduce((s, x) => s + f(x), 0);
      const expected = {
        n: confirmed.length,
        hours: total(confirmed, (b) => b.hours),
        due: total(confirmed, (b) => b.total_minor - b.deposit_minor),
        kept: total(paid, (b) => b.deposit_minor) - total(lists, (b) => b.refund_minor),
      };
      eqReport(before, await report(ctx, day, last), expected, 'report after the mix');
      eq(expected.kept, total(confirmed, (b) => b.deposit_minor), 'deposits of the confirmed bookings, with all the cancelled ones given back');
    },
  },
];
