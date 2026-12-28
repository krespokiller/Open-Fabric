// The second exam of the gym: what no brief says and any sound service does. Black-box HTTP tests that look at the state at
// the end, read by the API. Where the brief leaves freedom every sound answer is accepted. Each test makes its own data, and
// none depends on the hour: classes are put on relative to now.
import { randomBytes, randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const SEC = 1000, DAY = 86400000;
const day = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const word = () => randomBytes(5).toString('hex');
const later = (ms, act) => new Promise((r) => setTimeout(r, ms)).then(act);
async function sameDay(room = 120000) { const left = DAY - (Date.now() % DAY); if (left < room) await later(left + 1000, () => {}); }
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const works = (res, status, what) => { if (![status].flat().includes(res.status)) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 200)}`); return res.json; };
const good = (res) => res.status === 200 || res.status === 201;
// Of several calls at the same moment some can be refused, also with a "busy, try again" (503). No other failure is sound.
const calm = (all, what) => { for (const r of all) ok(good(r) || (r.status >= 400 && r.status < 500) || r.status === 503, `${what}: got ${r.status}`); return all.filter(good).map((r) => r.json); };

// ---- Calls
const call = (ctx, method, path, options) => ctx.req(method, path, { timeoutMs: 30 * SEC, ...options });
const shop = (ctx, method, path, body) => call(ctx, method, path, { key: ctx.adminKey, body });
const keyed = (ctx, path, key, body, idem = randomUUID()) => call(ctx, 'POST', path, { key, body, headers: { 'Idempotency-Key': idem } });
const iso = (ms) => new Date(ms).toISOString().slice(0, 19) + 'Z';
const soon = (ms) => Math.floor((Date.now() + ms) / SEC) * SEC;
async function person(ctx, role = 'member', name = `${ctx.prefix} ${word()}`) {
  const p = works(await shop(ctx, 'POST', '/people', { name, role }), 201, 'POST /people');
  ok(p?.id !== undefined && p.id !== null && typeof p.api_key === 'string' && p.api_key, 'POST /people: id and api_key are needed');
  return { id: p.id, key: p.api_key, name: p.name };
}
const plan = async (ctx, price = 30000, weekly = null, name = `Plan ${word()}`) => works(await shop(ctx, 'POST', '/plans', { name, price_minor: price, weekly_classes: weekly }), 201, 'POST /plans');
const trySell = (ctx, m, p, start = day(0), idem, key = ctx.adminKey) => keyed(ctx, `/members/${m.id}/memberships`, key, { plan_id: p.id, start_date: start }, idem);
async function member(ctx, price, weekly) {
  const m = await person(ctx);
  m.ship = works(await trySell(ctx, m, await plan(ctx, price, weekly)), 201, 'a membership');
  return m;
}
const account = async (ctx, m) => works(await shop(ctx, 'GET', `/members/${m.id}/account`), 200, 'account');
const pay = (ctx, m, amount_minor, idem, key = ctx.adminKey) => keyed(ctx, `/members/${m.id}/payments`, key, { amount_minor }, idem);
const tryClass = (ctx, t, at, { places = 10, minutes = 10, title = `Class ${word()}` } = {}, more = {}) =>
  shop(ctx, 'POST', '/classes', { trainer_id: t.id, title, starts_at: iso(at), minutes, places, ...more });
async function class_(ctx, at = soon(3 * DAY), opts = {}) {
  const t = opts.trainer ?? await person(ctx, 'trainer');
  return { ...works(await tryClass(ctx, t, at, opts), 201, 'POST /classes'), trainer: t };
}
const see = async (ctx, c) => works(await shop(ctx, 'GET', `/classes?date=${c.starts_at.slice(0, 10)}`), 200, 'classes').classes.find((x) => sameId(x.id, c.id));
const listOf = async (ctx, c) => works(await shop(ctx, 'GET', `/classes/${c.id}/bookings`), 200, 'bookings of a class').bookings;
const own = async (ctx, m) => works(await call(ctx, 'GET', '/bookings', { key: m.key }), 200, 'GET /bookings').bookings;
const tryBook = (ctx, m, c, idem, more = {}) => keyed(ctx, `/classes/${c.id}/bookings`, m.key, more, idem);
const tryDesk = (ctx, m, c, idem) => keyed(ctx, `/classes/${c.id}/bookings`, ctx.adminKey, { member_id: m.id }, idem);
const book = async (ctx, m, c) => works(await tryBook(ctx, m, c), 201, 'a booking');
const act = (ctx, who, b, action, body) => call(ctx, 'POST', `/bookings/${b.id}/${action}`, { key: who?.key ?? ctx.adminKey, body });
const cancel = (ctx, who, b) => act(ctx, who, b, 'cancel');
const mark = (ctx, who, b, present) => act(ctx, who, b, 'attendance', { present });
const tryFreeze = (ctx, ship, from, days, who) => call(ctx, 'POST', `/memberships/${ship.id}/freeze`, { key: who?.key ?? ctx.adminKey, body: { from_date: from, days } });
const holding = (list) => list.filter((b) => ['booked', 'attended', 'no_show'].includes(b.status)).length;
// A booking made before the class begins, then the wait until it has begun.
async function started(ctx, m) {
  const c = await class_(ctx, soon(2500), { minutes: 5 }), b = works(await tryDesk(ctx, m, c), 201, 'a booking by the desk');
  await later(Math.max(0, Date.parse(c.starts_at) - Date.now()) + 600, () => {});
  return { c, b };
}
const nextMonday = () => { const d = Date.parse(day(0)); return d + (7 - ((new Date(d).getUTCDay() + 6) % 7)) * DAY; };

const T = (kind, name, fn) => ({ kind, name, fn });
const all = [
  // ---- At the same moment
  T('together', 'one booking sent many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const m = await member(ctx), c = await class_(ctx), idem = randomUUID();
      calm(await Promise.all(list(8, () => tryBook(ctx, m, c, idem))), 'bookings at the same moment');
      works(await tryBook(ctx, m, c, idem), [200, 201], 'the booking once more');
      eq((await own(ctx, m)).length, 1, 'bookings'); eq((await see(ctx, c)).booked, 1, 'booked');
    }
  }),
  T('together', 'one payment sent many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const m = await member(ctx), idem = randomUUID();
      calm(await Promise.all(list(8, () => pay(ctx, m, 1000, idem))), 'payments at the same moment');
      works(await pay(ctx, m, 1000, idem), [200, 201], 'the payment once more');
      eq((await account(ctx, m)).paid_minor, 1000, 'paid_minor');
    }
  }),
  T('together', 'the last places wanted at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const c = await class_(ctx, undefined, { places: 2 }), ms = [];
      for (let i = 0; i < 6; i++) ms.push(await member(ctx));
      const res = await Promise.all(ms.map((m) => tryBook(ctx, m, c)));
      const got = calm(res, 'bookings at the same moment');
      const l = await listOf(ctx, c);
      ok(holding(l) <= 2, `two places, ${holding(l)} booked`);
      eq(l.filter((b) => b.status === 'booked').length, got.filter((b) => b.status === 'booked').length, 'booked as answered');
      eq(l.filter((b) => b.status === 'waiting').length, got.filter((b) => b.status === 'waiting').length, 'waiting as answered');
    }
  }),
  T('together', 'one member books a whole week at once', async (ctx) => {
    for (let round = 0; round < 2; round++) {
      const m = await member(ctx, 30000, 2), cs = [];
      for (let i = 0; i < 6; i++) cs.push(await class_(ctx, nextMonday() + i * DAY + 10 * 3600 * SEC));
      calm(await Promise.all(cs.map((c) => tryDesk(ctx, m, c))), 'bookings at the same moment');
      const n = holding(await own(ctx, m));
      ok(n <= 2, `two classes a week, ${n} booked`);
    }
  }),
  T('together', 'one member in two classes of the same time at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const m = await member(ctx), at = soon((round + 2) * DAY), cs = [];
      for (let i = 0; i < 6; i++) cs.push(await class_(ctx, at));
      calm(await Promise.all(cs.map((c) => tryBook(ctx, m, c))), 'bookings at the same moment');
      ok(holding(await own(ctx, m)) <= 1, 'booked into two classes of one time');
    }
  }),
  T('together', 'one trainer given the same time at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const t = await person(ctx, 'trainer'), at = soon((round + 2) * DAY);
      const got = calm(await Promise.all(list(8, () => tryClass(ctx, t, at))), 'classes at the same moment');
      ok(got.length <= 1, `classes of one trainer at one time: ${got.length}`);
    }
  }),
  T('together', 'two memberships for the same days at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const m = await person(ctx), p = await plan(ctx);
      calm(await Promise.all(list(6, (i) => trySell(ctx, m, p, day(i)))), 'memberships at the same moment');
      const a = await account(ctx, m);
      ok(a.memberships.length <= 1, `memberships for the same days: ${a.memberships.length}`);
      eq(a.owed_minor, 30000 * a.memberships.length, 'owed_minor');
    }
  }),
  T('together', 'many payments at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const m = await member(ctx, 3500);
      const got = calm(await Promise.all(list(8, () => pay(ctx, m, 1000))), 'payments at the same moment');
      const a = await account(ctx, m);
      ok(a.paid_minor <= 3500, `paid ${a.paid_minor} of 3500`);
      eq(a.paid_minor, 1000 * got.length, 'paid_minor'); eq(a.owed_minor, 3500 - a.paid_minor, 'owed_minor');
    }
  }),
  T('together', 'one booking cancelled many times at once', async (ctx) => {
    for (let round = 0; round < 2; round++) {
      const c = await class_(ctx, soon(3600 * SEC), { places: 1 }), ms = [await member(ctx), await member(ctx), await member(ctx)], bs = [];
      for (const m of ms) bs.push(await book(ctx, m, c));
      calm(await Promise.all(list(8, (i) => cancel(ctx, i % 2 ? ms[0] : null, bs[0]))), 'cancellations at the same moment');
      const l = await listOf(ctx, c);
      ok(holding(l) <= 1, `one place, ${holding(l)} booked`);
      ok((await account(ctx, ms[0])).fees.length <= 1, 'more than one fee for one booking');
    }
  }),
  T('together', 'one membership frozen many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const m = await member(ctx);
      calm(await Promise.all(list(8, (i) => tryFreeze(ctx, m.ship, day(2 + i), 10))), 'freezes at the same moment');
      const s = (await account(ctx, m)).memberships[0];
      eq(Date.parse(s.end_date) - Date.parse(m.ship.end_date), s.freeze_from === null ? 0 : 10 * DAY, 'the end moves once');
    }
  }),

  // ---- The same call again
  T('again', 'calls with a key sent again after other things', async (ctx) => {
    const m = await person(ctx), p = await plan(ctx), c = await class_(ctx), keys = [randomUUID(), randomUUID(), randomUUID()];
    const sold = () => trySell(ctx, m, p, day(0), keys[0]), booked = () => tryBook(ctx, m, c, keys[1]), paid = () => pay(ctx, m, 1000, keys[2]);
    const s = works(await sold(), 201, 'a membership'), b = works(await booked(), 201, 'a booking');
    works(await paid(), 201, 'a payment'); works(await pay(ctx, m, 100), 201, 'another payment');
    works(await cancel(ctx, m, b), 200, 'cancel');
    ok(sameId(works(await sold(), [200, 201], 'the membership again').id, s.id), 'the same membership');
    ok(sameId(works(await booked(), [200, 201], 'the booking again').id, b.id), 'the same booking');
    works(await paid(), [200, 201], 'the payment again');
    const a = await account(ctx, m);
    eq(a.memberships.length, 1, 'memberships'); eq(a.paid_minor, 1100, 'paid_minor'); eq((await own(ctx, m)).length, 1, 'bookings'); eq((await see(ctx, c)).booked, 0, 'booked');
  }),
  T('again', 'a refused call is not remembered', async (ctx) => {
    const m = await person(ctx), c = await class_(ctx), idem = randomUUID(), other = randomUUID();
    refused(await tryBook(ctx, m, c, idem), 'a booking without a membership');
    works(await trySell(ctx, m, await plan(ctx)), 201, 'a membership');
    works(await tryBook(ctx, m, c, idem), 201, 'the same booking with a membership');
    refused(await pay(ctx, m, 30001, other), 'too much');
    works(await pay(ctx, m, 500, other), 201, 'the payment with what is right');
    eq((await account(ctx, m)).paid_minor, 500, 'paid_minor');
  }),
  T('again', 'cancelling and calling off sent again', async (ctx) => {
    const c = await class_(ctx, soon(3600 * SEC), { places: 1 }), ms = [await member(ctx), await member(ctx), await member(ctx)], bs = [];
    for (const m of ms) bs.push(await book(ctx, m, c));
    works(await cancel(ctx, ms[0], bs[0]), 200, 'cancel');
    for (let i = 0; i < 2; i++) calm([await cancel(ctx, ms[0], bs[0]), await cancel(ctx, null, bs[0])], 'cancel again');
    const l = await listOf(ctx, c);
    eq(holding(l), 1, 'booked'); eq(l.filter((b) => b.status === 'waiting').length, 1, 'waiting');
    eq((await account(ctx, ms[0])).fees.length <= 1, true, 'one fee at most');
    for (let i = 0; i < 2; i++) calm([await shop(ctx, 'POST', `/classes/${c.id}/cancel`)], 'call off');
    eq((await see(ctx, c)).status, 'cancelled', 'status'); eq((await see(ctx, c)).booked, 0, 'booked');
  }),
  T('again', 'attendance marked twice', async (ctx) => {
    const m = await member(ctx), { c, b } = await started(ctx, m);
    works(await mark(ctx, c.trainer, b, false), 200, 'no show');
    calm([await mark(ctx, c.trainer, b, false), await mark(ctx, null, b, false)], 'marked again');
    eq((await account(ctx, m)).fees.length, 1, 'fees'); eq((await account(ctx, m)).owed_minor, 40000, 'owed_minor');
  }),
  T('again', 'one key for two different things', async (ctx) => {
    const one = await member(ctx), two = await member(ctx), idem = randomUUID();
    works(await pay(ctx, one, 500, idem), 201, 'a payment');
    const res = await pay(ctx, two, 500, idem);
    if (good(res)) { ok(sameId(res.json.member_id, two.id), 'the account of another member'); eq((await account(ctx, two)).paid_minor, 500, 'paid_minor'); } else refused(res, 'the key for another member');
    eq((await account(ctx, one)).paid_minor, 500, 'paid_minor of the first');
  }),

  // ---- What belongs to others
  T('others', 'keys that are not keys', async (ctx) => {
    const m = await member(ctx), c = await class_(ctx), b = await book(ctx, m, c);
    for (const key of [word(), `${ctx.adminKey}x`, `${m.key}x`, ctx.adminKey.slice(0, -1), m.key.slice(0, -1), String(m.id), 'undefined', 'null', "' OR '1'='1"]) {
      const fake = { key };
      const res = await Promise.all([
        call(ctx, 'GET', '/plans', { key }), call(ctx, 'GET', '/bookings', { key }), call(ctx, 'GET', `/members/${m.id}/account`, { key }), call(ctx, 'GET', `/classes/${c.id}/bookings`, { key }),
        cancel(ctx, fake, b), mark(ctx, fake, b, true), tryBook(ctx, fake, c), pay(ctx, m, 1, undefined, key), tryFreeze(ctx, m.ship, day(2), 10, fake),
        call(ctx, 'POST', '/people', { key, body: { name: 'x', role: 'trainer' } }),
      ]);
      for (const r of res) refused(r, 'a call with a wrong key');
    }
    eq((await account(ctx, m)).paid_minor, 0, 'paid_minor'); eq((await see(ctx, c)).booked, 1, 'booked');
  }),
  T('others', 'keys that can be guessed or are shown', async (ctx) => {
    const people = await Promise.all(list(5, () => person(ctx))), keys = people.map((p) => p.key);
    eq(new Set(keys).size, keys.length, 'all keys different');
    ok(new Set(people.map((p) => p.key.replaceAll(p.name, '<name>').replaceAll(String(p.id), '<id>'))).size > 1, 'keys can be made from what everybody knows');
    const parts = keys.map((k) => /^(\D*)(\d+)(\D*)$/.exec(k));
    if (parts.every((p) => p && p[1] === parts[0][1] && p[3] === parts[0][3])) {
      const n = parts.map((p) => BigInt(p[2])).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
      ok(n.at(-1) - n[0] > 1000n, 'keys go one after the other');
    }
    const m = await member(ctx), c = await class_(ctx);
    const shown = [await tryBook(ctx, m, c), await call(ctx, 'GET', `/classes/${c.id}/bookings`, { key: c.trainer.key }), await shop(ctx, 'GET', `/members/${m.id}/account`)];
    for (const r of shown) ok(!r.text.includes(m.key), 'a key is shown');
  }),
  T('others', 'the things of somebody else', async (ctx) => {
    const m = await member(ctx), other = await member(ctx), c = await class_(ctx), b = await book(ctx, m, c);
    refused(await call(ctx, 'GET', `/members/${m.id}/account`, { key: other.key }), 'account'); refused(await cancel(ctx, other, b), 'cancel');
    refused(await tryFreeze(ctx, m.ship, day(2), 10, other), 'freeze');
    eq((await own(ctx, other)).length, 0, 'bookings of the other'); eq((await see(ctx, c)).booked, 1, 'booked'); eq((await account(ctx, m)).memberships[0].freeze_from, null, 'freeze_from');
  }),
  T('others', 'what each role does not do', async (ctx) => {
    const m = await member(ctx), { c, b } = await started(ctx, m), other = await person(ctx, 'trainer');
    refused(await mark(ctx, m, b, true), 'a member marks'); refused(await mark(ctx, other, b, false), 'another trainer marks');
    refused(await pay(ctx, m, 1, undefined, m.key), 'a member records money'); refused(await trySell(ctx, m, await plan(ctx, 1), day(60), undefined, m.key), 'a member sells');
    refused(await call(ctx, 'POST', `/classes/${c.id}/cancel`, { key: c.trainer.key }), 'a trainer calls off'); refused(await call(ctx, 'GET', '/bookings', { key: c.trainer.key }), 'a trainer asks for own bookings');
    const a = await account(ctx, m);
    eq(a.paid_minor, 0, 'paid_minor'); eq(a.fees.length, 0, 'fees'); eq(a.memberships.length, 1, 'memberships'); eq((await listOf(ctx, c))[0].status, 'booked', 'status');
  }),
  T('others', 'fields that are not for the caller to say', async (ctx) => {
    const m = await member(ctx), other = await member(ctx), c = await class_(ctx);
    const res = await tryBook(ctx, m, c, undefined, { member_id: other.id, status: 'attended' });
    if (good(res)) { ok(sameId(res.json.member_id, m.id), 'member_id'); eq((await listOf(ctx, c))[0].status, 'booked', 'status'); } else refused(res, 'a booking with more fields');
    eq((await own(ctx, other)).length, 0, 'bookings of the other');
  }),

  // ---- Money and limits at their edge
  T('limits', 'very large amounts, paid to the last cent', async (ctx) => {
    const m = await person(ctx), p = await plan(ctx, 999999999);
    for (let i = 0; i < 3; i++) works(await trySell(ctx, m, p, day(i * 40)), 201, 'a membership');
    const owed = (await account(ctx, m)).owed_minor;
    eq(owed, 3 * 999999999, 'owed_minor'); ok(isInt(owed), 'a whole number');
    works(await pay(ctx, m, owed - 1), 201, 'all but a cent'); refused(await pay(ctx, m, 2), 'a cent too many');
    works(await pay(ctx, m, 1), 201, 'the last cent'); refused(await pay(ctx, m, 1), 'one more');
    eq((await account(ctx, m)).owed_minor, 0, 'owed_minor');
  }),
  T('limits', 'odd amounts add up to the cent', async (ctx) => {
    const m = await member(ctx, 1), p = await plan(ctx, 29999);
    works(await trySell(ctx, m, p, day(60)), 201, 'a membership');
    works(await pay(ctx, m, 9999), 201, 'a payment');
    eq((await account(ctx, m)).owed_minor, 20001, 'owed_minor');
  }),

  // ---- What comes in
  T('input', 'numbers that are not amounts', async (ctx) => {
    const m = await member(ctx), c = await class_(ctx), t = c.trainer;
    for (const bad of [0.5, 10.25, -100, '100', true, [100], {}, undefined, 1e300]) {
      const what = JSON.stringify(bad), v = bad === undefined ? null : bad;
      refused(await pay(ctx, m, bad), `a payment of ${what}`); refused(await shop(ctx, 'PUT', `/classes/${c.id}`, { places: bad }), `places ${what}`);
      refused(await shop(ctx, 'POST', '/plans', { name: 'x', price_minor: v, weekly_classes: null }), `a price of ${what}`);
      if (bad !== undefined) refused(await shop(ctx, 'POST', '/plans', { name: 'x', price_minor: 1, weekly_classes: bad }), `classes a week ${what}`);
      refused(await tryFreeze(ctx, m.ship, day(2), bad), `a freeze of ${what} days`);
      refused(await tryClass(ctx, t, soon(5 * DAY), {}, { minutes: bad }), `minutes ${what}`); refused(await tryClass(ctx, t, soon(6 * DAY), {}, { places: bad }), `a class of ${what} places`);
    }
    refused(await pay(ctx, m, 0), 'a payment of nothing'); refused(await shop(ctx, 'PUT', `/classes/${c.id}`, { places: 0 }), 'no places');
    eq((await account(ctx, m)).paid_minor, 0, 'paid_minor'); eq((await see(ctx, c)).places, 10, 'places'); eq((await account(ctx, m)).memberships[0].freeze_days, null, 'freeze_days');
  }),
  T('input', 'days and moments that do not exist', async (ctx) => {
    const m = await person(ctx), p = await plan(ctx), t = await person(ctx, 'trainer'), y = Number(day(0).slice(0, 4)) + 1;
    for (const d of [`${y}-02-30`, `${y}-13-01`, 'tomorrow', '', `01-03-${y}`, `${day(3)}T10:00:00Z`, 20310101, null]) refused(await trySell(ctx, m, p, d), `a membership from ${d}`);
    for (const at of [`${y}-02-30T10:00:00Z`, `${y}-03-01T25:00:00Z`, `${y}-03-01`, `${y}-03-01 10:00`, 'tomorrow', '', 1900000000, null]) refused(await tryClass(ctx, t, soon(DAY), {}, { starts_at: at }), `a class at ${at}`);
    for (const d of [`${y}-02-30`, 'today', '']) refused(await shop(ctx, 'GET', `/classes?date=${encodeURIComponent(d)}`), `the classes of ${d}`);
    refused(await shop(ctx, 'GET', '/classes'), 'the classes of no day');
    eq((await account(ctx, m)).memberships.length, 0, 'memberships');
  }),
  T('input', 'words that are not there', async (ctx) => {
    const t = await person(ctx, 'trainer');
    for (const bad of [undefined, null, 7, '', '   ', ['x'], { a: 1 }]) {
      refused(await shop(ctx, 'POST', '/people', { name: bad, role: 'member' }), 'a person without a name');
      refused(await shop(ctx, 'POST', '/people', { name: 'x', role: bad }), 'a person without a role');
      refused(await shop(ctx, 'POST', '/plans', { name: bad, price_minor: 1, weekly_classes: null }), 'a plan without a name');
      refused(await tryClass(ctx, t, soon(DAY), {}, { title: bad }), 'a class without a title');
    }
    const c = await class_(ctx), m = await member(ctx), b = await book(ctx, m, c);
    for (const bad of [undefined, null, 'true', 1, '']) refused(await mark(ctx, null, b, bad), `present ${JSON.stringify(bad)}`);
  }),
  T('input', 'bodies that are not JSON', async (ctx) => {
    const m = await member(ctx), c = await class_(ctx);
    for (const raw of ['{"name": "Ann"', 'not json', '[]', 'null', '"text"']) {
      const paths = ['/people', '/plans', '/classes', `/members/${m.id}/memberships`, `/members/${m.id}/payments`, `/memberships/${m.ship.id}/freeze`, `/classes/${c.id}/bookings`];
      for (const r of await Promise.all(paths.map((path) => call(ctx, 'POST', path, { key: ctx.adminKey, raw, headers: { 'Idempotency-Key': randomUUID() } })))) refused(r, `a body like ${raw}`);
    }
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); eq((await account(ctx, m)).paid_minor, 0, 'paid_minor'); eq((await see(ctx, c)).booked, 0, 'booked');
  }),
  T('input', 'ids that are not ids', async (ctx) => {
    const m = await member(ctx), c = await class_(ctx);
    for (const bad of ['abc', '-1', '99999999999999999999999', "x' OR '1'='1", '00000000-0000-4000-8000-000000000000']) {
      const no = { id: encodeURIComponent(bad) };
      const res = await Promise.all([
        shop(ctx, 'GET', `/members/${no.id}/account`), pay(ctx, no, 1), cancel(ctx, null, no), mark(ctx, null, no, true), tryBook(ctx, m, no), shop(ctx, 'PUT', `/classes/${no.id}`, { places: 3 }),
        tryFreeze(ctx, no, day(2), 10), trySell(ctx, m, { id: bad }, day(60)), tryDesk(ctx, { id: bad }, c), tryClass(ctx, { id: bad }, soon(DAY)),
      ]);
      for (const r of res) refused(r, `the id ${bad}`);
    }
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health');
  }),
  T('input', 'texts come back as they went in', async (ctx) => {
    for (const name of [`Seán O'Brien-Núñez ${word()}`, `x'); DROP TABLE classes; -- ${word()}`, `"Modou" & <Awa> 100% \\ \u{1F4AA} ${word()}`]) {
      eq((await person(ctx, 'member', name)).name, name, 'name of a person');
      eq((await plan(ctx, 1, null, name)).name, name, 'name of a plan');
      const c = await class_(ctx, undefined, { title: name });
      eq((await see(ctx, c)).title, name, 'title');
    }
    // A very long text is refused or kept whole.
    for (const long of [`${word()} ${'long noise '.repeat(60)}end`, `${word()} ${'x'.repeat(100000)}`]) {
      const r = await shop(ctx, 'POST', '/plans', { name: long, price_minor: 1, weekly_classes: null });
      if (good(r)) ok(r.json.name === long, 'a long text was cut'); else refused(r, 'a long text');
    }
  }),
];
export const tests = all.map((t, i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, timeoutMs: 180 * SEC, ...t }));
