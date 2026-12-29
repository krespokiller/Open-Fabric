// The second exam of the shared office: what no brief says and any sound service does. Black-box HTTP tests that look at the
// state at the end, read by the API. Where full.md leaves freedom every sound answer is accepted. Each test makes its own data.
// The service counts with its own clock, so the days are chosen from today in a way that their kind is always the same: `mid(n)`
// is n days after the second Monday of next month, from Monday to Friday for 0 to 4, and all of 0 to 13 are in that month.
// Days close to today are used only where any day of the week and of the month does.
// Members and rooms are made one after the other: only the calls under test go at the same moment.
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const SEC = 1000, DAY = 86400000;
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const day = (n = 0) => isoDay(Date.now() + n * DAY);
const month = (k = 0) => { const now = new Date(); return isoDay(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + k, 1)).slice(0, 7); };
const mid = (n = 0) => { const start = Date.parse(`${month(1)}-01`), toMonday = (8 - new Date(start).getUTCDay()) % 7; return isoDay(start + (toMonday + 7 + n) * DAY); };
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const word = () => randomBytes(5).toString('hex');
const mail = () => `guest-${word()}@example.org`;
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const works = (res, status, what) => { if (![status].flat().includes(res.status)) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 200)}`); return res.json; };
const good = (res) => res.status === 200 || res.status === 201;
// Of several calls at the same moment some can be refused, also with a "busy, try again" (503). No other failure is sound.
const calm = (all, what) => { for (const r of all) ok(good(r) || (r.status >= 400 && r.status < 500) || r.status === 503, `${what}: got ${r.status}`); return all.filter(good).map((r) => r.json); };
const mix = (all) => { const a = [...all]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// All at the same moment, with each answer in the place of its call.
const together = async (calls) => { const got = []; await Promise.all(mix(calls.map((f, i) => [f, i])).map(async ([f, i]) => { got[i] = await f(); })); return got; };
async function several(n, make) { const all = []; for (let i = 0; i < n; i++) all.push(await make(i)); return all; }
const sum = (all, of) => all.reduce((n, x) => n + of(x), 0);

// ---- Calls
const call = (ctx, method, path, options) => ctx.req(method, path, { timeoutMs: 30 * SEC, ...options });
const mark = (key = randomUUID()) => ({ 'Idempotency-Key': key });
const admin = (ctx, method, path, body, headers) => call(ctx, method, path, { key: ctx.adminKey, body, headers });
const newMember = (ctx, plan, { desk = null, name = `${ctx.prefix} ${word()}`, start = `${month()}-01` } = {}) => admin(ctx, 'POST', '/members', { name, email: `member-${word()}@example.org`, plan, desk_id: desk?.id ?? null, start });
async function member(ctx, plan = 'day', opts) {
  const m = works(await newMember(ctx, plan, opts), 201, 'POST /members');
  ok(m?.id !== undefined && m.id !== null && typeof m.api_key === 'string' && m.api_key, 'POST /members: id and api_key are needed');
  return { id: m.id, key: m.api_key, name: m.name };
}
const desk = async (ctx) => works(await admin(ctx, 'POST', '/desks', { name: `${ctx.prefix} ${word()}` }), 201, 'POST /desks');
const room = async (ctx, hour = 1000) => works(await admin(ctx, 'POST', '/rooms', { name: `${ctx.prefix} ${word()}`, seats: 6, hour_minor: hour }), 201, 'POST /rooms');
const post = (ctx, m, path, body, key) => call(ctx, 'POST', path, { key: m.key, body, headers: mark(key) });
const bookDesk = (ctx, m, d, date, key) => post(ctx, m, '/desk-bookings', { desk_id: d.id, date }, key);
const roomBody = (r, date, hours = '10:00-11:00', title = 'A meeting') => ({ room_id: r.id, title, people: 1, start: `${date}T${hours.slice(0, 5)}:00Z`, end: `${date}T${hours.slice(6)}:00Z` });
const bookRoom = (ctx, m, r, date, hours, key) => post(ctx, m, '/room-bookings', roomBody(r, date, hours), key);
const visit = (ctx, m, date, email = mail(), key = undefined) => post(ctx, m, '/visits', { name: 'Awa Sarr', email, date }, key);
const made = async (promise, what) => works(await promise, 201, what);
const cancel = (ctx, m, what, b) => call(ctx, 'POST', `/${what}/${b.id}/cancel`, { key: m.key });
const arrive = (ctx, v, code = v.code) => admin(ctx, 'POST', `/visits/${v.id}/arrive`, { code });
const pay = (ctx, m, amount, key, when = month(1)) => admin(ctx, 'POST', `/members/${m.id}/payments`, { month: when, amount_minor: amount }, mark(key));
const read = async (ctx, what, b, key = ctx.adminKey) => works(await call(ctx, 'GET', `/${what}/${b.id}`, { key }), 200, `GET /${what}/{id}`);
async function lists(ctx, what, key = ctx.adminKey) {
  const all = works(await call(ctx, 'GET', `/${what}`, { key }), 200, `GET /${what}`)?.[what === 'visits' ? 'visits' : 'bookings'];
  ok(Array.isArray(all), `GET /${what}: a list was expected`);
  return all;
}
const alive = async (ctx, what, m) => (await lists(ctx, what, m.key)).filter((b) => b.status !== 'cancelled');
async function bill(ctx, m, when = month(1)) {
  const b = works(await admin(ctx, 'GET', `/members/${m.id}/bill?month=${when}`), 200, 'GET /members/{id}/bill');
  for (const f of ['membership_minor', 'desks_minor', 'rooms_minor', 'visits_minor', 'total_minor', 'paid_minor', 'left_minor']) ok(isInt(b?.[f]), `bill: ${f} has to be an integer`);
  return b;
}
const minutes = (b) => (Date.parse(b.end) - Date.parse(b.start)) / 60000;

const T = (kind, name, fn) => ({ kind, name, fn });
const all = [
  // ---- At the same moment
  T('together', 'one desk for many members', async (ctx) => {
    const some = await several(6, () => member(ctx));
    for (let round = 0; round < 3; round++) {
      const d = await desk(ctx), won = calm(await together(some.map((m) => () => bookDesk(ctx, m, d, mid(round)))), 'bookings at the same moment'); ok(won.length <= 1, `one desk for ${won.length} members`);
      eq((await lists(ctx, 'desk-bookings')).filter((b) => sameId(b.desk_id, d.id)).length, won.length, 'bookings of the desk');
    }
  }),
  T('together', 'many desks for one member', async (ctx) => {
    const m = await member(ctx), some = await several(6, () => desk(ctx));
    for (let round = 0; round < 3; round++) { const won = calm(await together(some.map((d) => () => bookDesk(ctx, m, d, mid(round)))), 'bookings at the same moment'); ok(won.length <= 1, `${won.length} desks for one member on one day`); eq((await lists(ctx, 'desk-bookings', m.key)).filter((b) => b.date === mid(round)).length, won.length, 'bookings of the member'); }
  }),
  T('together', 'the last included day', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const m = await member(ctx, 'flex'), d = await desk(ctx); for (let i = 0; i < 7; i++) await made(bookDesk(ctx, m, d, mid(i)), 'a desk');
      const won = calm(await together(list(6, (i) => () => bookDesk(ctx, m, d, mid(7 + i)))), 'bookings at the same moment'), all = await lists(ctx, 'desk-bookings', m.key);
      eq(all.length, 7 + won.length, 'bookings'); eq(all.filter((b) => b.included).length, Math.min(8, 7 + won.length), 'included days'); eq((await bill(ctx, m)).desks_minor, 1800 * Math.max(0, won.length - 1), 'desks_minor');
    }
  }),
  T('together', 'one room for many members', async (ctx) => {
    const some = await several(6, () => member(ctx)), hours = ['10:00-12:00', '11:00-13:00', '10:30-11:30', '11:00-12:00', '10:00-14:00', '11:30-13:30'];
    for (let round = 0; round < 3; round++) {
      const r = await room(ctx), won = calm(await together(some.map((m, i) => () => bookRoom(ctx, m, r, mid(round), hours[i]))), 'bookings at the same moment');
      const seen = works(await admin(ctx, 'GET', `/rooms/${r.id}/calendar?date=${mid(round)}`), 200, 'calendar').bookings; eq(seen.length, won.length, 'bookings in the calendar'); for (let i = 1; i < seen.length; i++) ok(seen[i].start >= seen[i - 1].end, 'two bookings overlap');
    }
  }),
  T('together', 'many rooms for one member', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const m = await member(ctx), rooms = await several(8, () => room(ctx)), won = calm(await together(rooms.map((r, i) => () => bookRoom(ctx, m, r, mid(i % 5)))), 'bookings at the same moment'); ok(won.length <= 4, `${won.length} bookings waiting`); eq((await alive(ctx, 'room-bookings', m)).length, won.length, 'bookings of the member');
    }
  }),
  T('together', 'the included hours of rooms', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const m = await member(ctx, 'flex'), r = await room(ctx, 1000); calm(await together(list(4, (i) => () => bookRoom(ctx, m, r, mid(i), '10:00-12:00'))), 'bookings at the same moment');
      const all = await alive(ctx, 'room-bookings', m); eq(sum(all, (b) => b.included_minutes), Math.min(180, sum(all, minutes)), 'included minutes'); for (const b of all) eq(b.price_minor, ((minutes(b) - b.included_minutes) * 1000) / 60, 'price_minor'); eq((await bill(ctx, m)).rooms_minor, sum(all, (b) => b.price_minor), 'rooms_minor');
    }
  }),
  T('together', 'many visits on one day', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const m = await member(ctx, 'flex'), won = calm(await together(list(9, () => () => visit(ctx, m, mid()))), 'visits at the same moment'); ok(won.length <= 5, `${won.length} visits on one day`); const all = await alive(ctx, 'visits', m); eq(all.length, won.length, 'visits of the member'); eq(all.filter((v) => v.price_minor === 0).length, Math.min(2, won.length), 'free visits');
    }
  }),
  T('together', 'one person invited by many', async (ctx) => {
    const some = await several(7, () => member(ctx, 'flex'));
    for (let round = 0; round < 3; round++) { const email = mail(), won = calm(await together(some.map((m, i) => () => visit(ctx, m, mid(i), email))), 'visits at the same moment'); ok(won.length <= 3, `${won.length} visits of one person`); eq((await lists(ctx, 'visits')).filter((v) => v.email === email).length, won.length, 'visits of the person'); }
  }),
  T('together', 'payments that add up to too much', async (ctx) => {
    for (let round = 0; round < 3; round++) { const m = await member(ctx, 'flex'), won = calm(await together(list(8, () => () => pay(ctx, m, 25000))), 'payments at the same moment'); ok(won.length <= 2, `more was paid than was owed: ${won.length} times 25000 of 60000`); const b = await bill(ctx, m); eq(b.paid_minor, 25000 * won.length, 'paid_minor'); eq(b.left_minor, 60000 - 25000 * won.length, 'left_minor'); }
  }),
  T('together', 'small payments at the same moment', async (ctx) => {
    for (let round = 0; round < 3; round++) { const m = await member(ctx, 'flex'), res = await together(list(8, (i) => () => pay(ctx, m, 100 * (i + 1)))); calm(res, 'payments at the same moment'); eq((await bill(ctx, m)).paid_minor, sum(res.map((r, i) => (good(r) ? 100 * (i + 1) : 0)), (n) => n), 'paid_minor'); }
  }),
  T('together', 'a desk given to a resident while somebody books it', async (ctx) => {
    const some = await several(3, () => member(ctx));
    for (let round = 0; round < 5; round++) {
      const d = await desk(ctx), res = await together([() => newMember(ctx, 'resident', { desk: d }), ...some.map((m) => () => bookDesk(ctx, m, d, mid(round)))]); calm(res, 'a resident and bookings'); ok(res.filter(good).length <= 1, 'the desk is of a resident and of somebody else');
    }
  }),
  T('together', 'one desk for two residents', async (ctx) => {
    for (let round = 0; round < 4; round++) { const d = await desk(ctx), won = calm(await together(list(4, () => () => newMember(ctx, 'resident', { desk: d }))), 'residents at the same moment'); ok(won.length <= 1, `${won.length} residents with one desk`); }
  }),
  T('together', 'a visitor comes while the visit is cancelled', async (ctx) => {
    for (let round = 0; round < 5; round++) {
      const m = await member(ctx, 'flex'), v = await made(visit(ctx, m, day()), 'a visit'), [a, b] = await together([() => arrive(ctx, v), () => cancel(ctx, m, 'visits', v)]); calm([a, b], 'arrive and cancel'); ok(!(good(a) && good(b)), 'the visitor came and the visit was cancelled'); eq((await read(ctx, 'visits', v)).status, good(a) ? 'arrived' : good(b) ? 'cancelled' : 'expected', 'status');
    }
  }),

  // ---- Again
  T('again', 'the same booking, many times at once', async (ctx) => {
    const m = await member(ctx, 'flex'), r = await room(ctx), d = await desk(ctx);
    for (let round = 0; round < 3; round++) {
      const guest = mail(), calls = { 'desk-bookings': (k) => bookDesk(ctx, m, d, mid(round), k), 'room-bookings': (k) => bookRoom(ctx, m, r, mid(round), '10:00-11:00', k), visits: (k) => visit(ctx, m, mid(round), guest, k) };
      for (const [what, send] of Object.entries(calls)) { const key = randomUUID(), won = calm(await together(list(6, () => () => send(key))), 'the same call at the same moment'), b = works(await send(key), [200, 201], 'the same call once more'); for (const x of won) ok(sameId(x.id, b.id), `${what}: every answer is the same one`); eq((await lists(ctx, what, m.key)).length, round + 1, what); }
    }
  }),
  T('again', 'the same booking when it has been cancelled', async (ctx) => {
    const m = await member(ctx), d = await desk(ctx), key = randomUUID(), b = await made(bookDesk(ctx, m, d, mid(), key), 'a desk'); works(await cancel(ctx, m, 'desk-bookings', b), 200, 'cancel'); ok(sameId(works(await bookDesk(ctx, m, d, mid(), key), [200, 201], 'the same call again').id, b.id), 'the first booking');
    eq((await lists(ctx, 'desk-bookings', m.key)).length, 1, 'bookings'); eq((await read(ctx, 'desk-bookings', b)).status, 'cancelled', 'status'); eq((await bill(ctx, m)).desks_minor, 0, 'desks_minor');
  }),
  T('again', 'the same payment, many times at once and later', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const m = await member(ctx, 'flex'), key = randomUUID(); ok(calm(await together(list(8, () => () => pay(ctx, m, 5000, key))), 'the same payment at the same moment').length >= 1, 'the payment counts'); works(await pay(ctx, m, 5000, key), [200, 201], 'the same payment once more'); eq((await bill(ctx, m)).paid_minor, 5000, 'paid_minor');
      works(await pay(ctx, m, 55000), 201, 'the rest'); await pay(ctx, m, 5000, key); eq((await bill(ctx, m)).paid_minor, 60000, 'paid_minor after the old call came again');
    }
  }),
  T('again', 'the same text for something else, and after a no', async (ctx) => {
    const m = await member(ctx, 'flex'), n = await member(ctx, 'flex'), key = randomUUID(), d = await desk(ctx), later = randomUUID(); works(await pay(ctx, m, 3000, key), 201, 'a payment'); works(await pay(ctx, n, 3000, key), 201, 'the same text for another member'); eq((await bill(ctx, n)).paid_minor, 3000, 'paid_minor of the other');
    const b = await made(bookDesk(ctx, m, d, mid()), 'a desk'); refused(await bookDesk(ctx, n, d, mid(), later), 'a desk that is taken'); works(await cancel(ctx, m, 'desk-bookings', b), 200, 'cancel'); const c = works(await bookDesk(ctx, n, d, mid(), later), 201, 'the same call when it can be done'); ok(sameId(c.member_id, n.id), 'member_id');
  }),
  T('again', 'cancelled again later', async (ctx) => {
    const m = await member(ctx, 'flex'), r = await room(ctx, 1000), d = await desk(ctx), a = await made(bookRoom(ctx, m, r, mid(), '10:00-13:00'), 'a room'); for (let i = 0; i < 4; i++) await cancel(ctx, m, 'room-bookings', a);
    const b = await made(bookRoom(ctx, m, r, mid(1), '10:00-14:00'), 'a room'); eq(b.included_minutes, 180, 'the hours come back once'); eq((await made(bookRoom(ctx, m, r, mid(2)), 'a room')).included_minutes, 0, 'and no more than once');
    const some = await several(8, (i) => made(bookDesk(ctx, m, d, mid(i)), 'a desk')); for (let i = 0; i < 4; i++) await cancel(ctx, m, 'desk-bookings', some[0]); eq((await made(bookDesk(ctx, m, d, mid(8)), 'a desk')).included, true, 'the day comes back'); eq((await made(bookDesk(ctx, m, d, mid(9)), 'a desk')).included, false, 'and no more than once');
    const n = await member(ctx), late = await made(bookDesk(ctx, n, d, day()), 'a desk today'); for (let i = 0; i < 3; i++) await cancel(ctx, n, 'desk-bookings', late); eq((await bill(ctx, n, month())).desks_minor, 2500, 'what is charged for a desk cancelled on its day');
  }),

  // ---- What belongs to others
  T('others', 'keys that are not keys', async (ctx) => {
    const m = await member(ctx, 'flex'), d = await desk(ctx), b = await made(bookDesk(ctx, m, d, mid()), 'a desk');
    for (const key of [word(), `${ctx.adminKey}x`, `${m.key}x`, ctx.adminKey.slice(0, -1), m.key.slice(0, -1), String(m.id), 'undefined', 'null', "' OR '1'='1"]) {
      for (const path of [`/members/${m.id}`, `/members/${m.id}/bill?month=${month(1)}`, `/desk-bookings/${b.id}`, '/desk-bookings', '/rooms', '/desks', `/reports/monthly?month=${month(1)}`]) refused(await call(ctx, 'GET', path, { key }), 'reading with a wrong key');
      refused(await cancel(ctx, { key }, 'desk-bookings', b), 'cancelling with a wrong key'); refused(await bookDesk(ctx, { key }, d, mid(1)), 'booking with a wrong key'); refused(await call(ctx, 'POST', `/members/${m.id}/suspend`, { key }), 'suspending with a wrong key'); refused(await call(ctx, 'POST', '/desks', { key, body: { name: 'x' } }), 'a desk with a wrong key');
    }
    eq((await read(ctx, 'desk-bookings', b)).status, 'booked', 'status'); eq((await lists(ctx, 'desk-bookings', m.key)).length, 1, 'bookings');
  }),
  T('others', 'what is of another member, also when it is over', async (ctx) => {
    const m = await member(ctx, 'flex'), n = await member(ctx, 'flex'), some = [];
    for (const i of [0, 1]) some.push(['desk-bookings', await made(bookDesk(ctx, m, await desk(ctx), mid(i)), 'a desk')], ['room-bookings', await made(bookRoom(ctx, m, await room(ctx), mid(i)), 'a room')], ['visits', await made(visit(ctx, m, mid(i)), 'a visit')]); for (const [what, b] of some.slice(3)) works(await cancel(ctx, m, what, b), 200, 'cancel');
    for (const [what, b] of some) { const before = (await read(ctx, what, b)).status; refused(await call(ctx, 'GET', `/${what}/${b.id}`, { key: n.key }), `reading ${what} of another`); refused(await cancel(ctx, n, what, b), `cancelling ${what} of another`); eq((await read(ctx, what, b)).status, before, 'status'); }
    for (const what of ['desk-bookings', 'room-bookings', 'visits']) eq((await lists(ctx, what, n.key)).length, 0, `${what} in the list of somebody with none`);
    for (const path of [`/members/${m.id}`, `/members/${m.id}/bill?month=${month(1)}`]) refused(await call(ctx, 'GET', path, { key: n.key }), 'reading another member'); refused(await call(ctx, 'POST', `/members/${m.id}/leave`, { key: n.key, body: { month: month(1) } }), 'leaving for another'); eq((await read(ctx, 'members', m)).last_month, null, 'last_month');
  }),
  T('others', 'what the calendar does not tell', async (ctx) => {
    const m = await member(ctx), n = await member(ctx), r = await room(ctx), secret = `Secret ${word()}`; await made(post(ctx, m, '/room-bookings', roomBody(r, mid(), '10:00-12:00', secret)), 'a room');
    const got = [await call(ctx, 'GET', `/rooms/${r.id}/calendar?date=${mid()}`, { key: n.key }), await bookRoom(ctx, n, r, mid(), '11:00-12:00'), await call(ctx, 'GET', '/room-bookings', { key: n.key }), await call(ctx, 'GET', '/rooms', { key: n.key })]; eq(got[0].json?.bookings?.length, 1, 'bookings in the calendar'); refused(got[1], 'a room that is taken');
    for (const a of got) { ok(!a.text.includes(secret), 'an answer to somebody else has the title'); ok(!a.text.includes(m.name), 'an answer to somebody else has the name'); }
  }),
  T('others', 'the code of a visit is told to nobody else', async (ctx) => {
    const m = await member(ctx, 'flex'), n = await member(ctx, 'flex'), v = await made(visit(ctx, m, day()), 'a visit'), wrong = String((Number(v.code) + 7) % 1000000).padStart(6, '0');
    const got = [await arrive(ctx, v, wrong), await admin(ctx, 'GET', `/visits/${v.id}`), await admin(ctx, 'GET', '/visits'), await call(ctx, 'GET', `/visits/${v.id}`, { key: n.key }), await call(ctx, 'GET', '/visits', { key: n.key }), await arrive(ctx, v)]; refused(got[0], 'a wrong code'); works(got[5], 200, 'arrive');
    for (const a of got) { ok(!a.text.includes(`"${v.code}"`), 'an answer to somebody else has the code'); ok(!new RegExp(`(is|was|code|expected) ${v.code}(?!\\d)`).test(a.text), 'a message tells the code'); }
  }),
  T('others', 'codes and keys that can be guessed', async (ctx) => {
    const some = await several(8, () => member(ctx, 'flex')), codes = []; for (const m of some) { const v = await made(visit(ctx, m, mid()), 'a visit'); ok(/^\d{6}$/.test(v.code), 'a code of six digits'); codes.push(Number(v.code)); }
    ok(new Set(codes).size >= 7, 'the codes are the same for many visits'); ok(!codes.slice(1).map((x, i) => x - codes[i]).every((g) => Math.abs(g) <= 1000), 'the codes go one after the other');
    const keys = some.map((m) => m.key); eq(new Set(keys).size, keys.length, 'keys: all different'); ok(new Set(some.map((m) => m.key.replaceAll(String(m.id), '<id>').replaceAll(m.name, '<name>'))).size > 1, 'the keys can be made from the ids'); ok(new Set(keys.map((k) => k.replace(/\d{1,9}$/, ''))).size > 1, 'the keys go one after the other');
    for (const r of [await admin(ctx, 'GET', `/members/${some[0].id}`), await call(ctx, 'GET', `/members/${some[0].id}`, { key: keys[0] })]) ok(!r.text.includes(keys[0]), 'the key is shown again');
  }),

  // ---- What comes in
  T('input', 'what a member adds to a booking', async (ctx) => {
    const m = await member(ctx), n = await member(ctx), r = await room(ctx, 2000), res = await post(ctx, m, '/room-bookings', { ...roomBody(r, mid()), id: 1, member_id: n.id, price_minor: 1, charged_minor: 1, included_minutes: 60, status: 'cancelled' });
    if (good(res)) { const b = await read(ctx, 'room-bookings', res.json); ok(sameId(b.member_id, m.id), 'the booking is of the one who calls'); eq(b.price_minor, 2000, 'the service sets the price'); eq(b.charged_minor, 2000, 'charged_minor'); eq(b.status, 'booked', 'status'); eq(b.included_minutes, 0, 'included_minutes'); } else refused(res, 'a booking with more fields');
    eq((await lists(ctx, 'room-bookings', n.key)).length, 0, 'bookings of the other');
  }),
  T('input', 'money that is not money', async (ctx) => {
    const m = await member(ctx, 'flex'), send = (b) => admin(ctx, 'POST', `/members/${m.id}/payments`, b, mark()); for (const amount_minor of [undefined, null, 'lots', '1000', '', 1000.5, 0, -100, 1e30, {}, [1000], true]) refused(await send({ month: month(1), amount_minor }), `an amount of ${JSON.stringify(amount_minor)}`);
    for (const when of [undefined, null, 5, 'soon', '2031-13']) refused(await send({ month: when, amount_minor: 100 }), `a month ${JSON.stringify(when)}`); eq((await bill(ctx, m)).paid_minor, 0, 'paid_minor');
    for (const hour_minor of ['100', -1, 1.5, null]) refused(await admin(ctx, 'POST', '/rooms', { name: 'A room', seats: 4, hour_minor }), `an hour at ${JSON.stringify(hour_minor)}`); for (const seats of ['4', 0, -1, 1.5, null]) refused(await admin(ctx, 'POST', '/rooms', { name: 'A room', seats, hour_minor: 100 }), `${JSON.stringify(seats)} seats`); works(await pay(ctx, m, 1000), 201, 'a payment'); eq((await bill(ctx, m)).paid_minor, 1000, 'paid_minor');
  }),
  T('input', 'members and bookings that make no sense', async (ctx) => {
    const fine = { name: 'Awa', email: 'awa@example.org', plan: 'day', desk_id: null, start: day() }, bad = { name: [undefined, null, '', '   ', 5], email: [undefined, null, '', 'not a mail', 5], plan: [undefined, null, 'boss', 'Flex', 5], start: [undefined, null, 5] }; for (const [f, values] of Object.entries(bad)) for (const v of values) refused(await admin(ctx, 'POST', '/members', { ...fine, [f]: v }), `${f} ${JSON.stringify(v)}`);
    refused(await newMember(ctx, 'resident'), 'a resident without a desk'); const m = await member(ctx, 'flex'), r = await room(ctx), body = roomBody(r, mid());
    for (const [f, values] of Object.entries({ title: [undefined, null, '', '  ', 5], people: [undefined, null, 0, -1, 1.5, '2'], room_id: [undefined, null, {}, 'abc'] })) for (const v of values) refused(await post(ctx, m, '/room-bookings', { ...body, [f]: v }), `${f} ${JSON.stringify(v)}`); refused(await post(ctx, m, '/room-bookings', { ...body, start: body.end, end: body.start }), 'a booking that ends before it starts'); refused(await post(ctx, m, '/room-bookings', { ...body, end: body.start }), 'a booking of no time');
    for (const email of [undefined, null, '', 'not a mail', 5]) refused(await post(ctx, m, '/visits', { name: 'Awa', email, date: mid() }), `email ${JSON.stringify(email)}`); refused(await post(ctx, m, '/visits', { name: '  ', email: mail(), date: mid() }), 'a visitor without a name'); eq((await lists(ctx, 'room-bookings', m.key)).length, 0, 'bookings'); eq((await lists(ctx, 'visits', m.key)).length, 0, 'visits');
  }),
  T('input', 'days, times and months that do not exist', async (ctx) => {
    const m = await member(ctx, 'flex'), d = await desk(ctx), r = await room(ctx), m1 = month(1), y = m1.slice(0, 4), fine = roomBody(r, mid()), none = `${m1}-32`;
    // Only the first day of a member can be any day at all: a day that would roll over to another is tried there, or it would depend on the month.
    for (const start of ['2031-02-30', '2031-04-31', '2031-13-01', none, 'soon', '']) refused(await newMember(ctx, 'day', { start }), `a member from ${start}`);
    for (const date of [none, `${y}-13-01`, `${m1}-9`, 'tomorrow', '', null, {}, 1930000000000, fine.start]) { refused(await bookDesk(ctx, m, d, date), `a desk on ${date}`); refused(await visit(ctx, m, date), `a visit on ${date}`); }
    for (const start of [`${none}T10:00:00Z`, `${mid()}T25:00:00Z`, `${mid()}T10:60:00Z`, mid(), 'soon', '', null, 1930000000000]) refused(await post(ctx, m, '/room-bookings', { ...fine, start }), `a room from ${start}`);
    for (const when of [`${y}-13`, `${y}-00`, 'soon', '', "2031-03' OR '1'='1"]) { refused(await admin(ctx, 'GET', `/members/${m.id}/bill?month=${encodeURIComponent(when)}`), `the bill of ${when}`); refused(await admin(ctx, 'GET', `/reports/monthly?month=${encodeURIComponent(when)}`), `the report of ${when}`); refused(await admin(ctx, 'POST', `/members/${m.id}/leave`, { month: when }), `leaving in ${when}`); }
    for (const what of ['desk-bookings', 'room-bookings', 'visits']) eq((await lists(ctx, what, m.key)).length, 0, what); eq((await read(ctx, 'members', m)).last_month, null, 'last_month');
  }),
  T('input', 'bodies that are not JSON and ids that are not ids', async (ctx) => {
    const m = await member(ctx, 'flex'), v = await made(visit(ctx, m, day()), 'a visit');
    for (const raw of ['{"name": "Ann", "plan": "day"', 'not json', '[]', 'null', '"text"']) for (const [path, key] of [['/members', ctx.adminKey], [`/members/${m.id}/payments`, ctx.adminKey], ['/desk-bookings', m.key], ['/room-bookings', m.key], ['/visits', m.key], [`/visits/${v.id}/arrive`, ctx.adminKey]]) refused(await call(ctx, 'POST', path, { key, raw, headers: mark() }), `a body like ${raw}`);
    for (const id of ['abc', '-1', '99999999999999999999999', "x' OR '1'='1", '00000000-0000-4000-8000-000000000000'].map(encodeURIComponent)) {
      for (const path of [`/members/${id}`, `/members/${id}/bill?month=${month(1)}`, `/desk-bookings/${id}`, `/room-bookings/${id}`, `/visits/${id}`, `/rooms/${id}/calendar?date=${mid()}`]) refused(await admin(ctx, 'GET', path), `the id ${id}`);
      for (const what of ['desk-bookings', 'room-bookings', 'visits']) refused(await cancel(ctx, m, what, { id }), `the id ${id}`); refused(await arrive(ctx, { id }, '000000'), `the id ${id}`); refused(await pay(ctx, { id }, 100), `the id ${id}`);
    }
    for (const desk_id of [null, 'abc', -1, {}, 1e30]) refused(await bookDesk(ctx, m, { id: desk_id }, mid()), 'a desk that is not an id'); for (const code of [undefined, null, 5, {}, '', 'abcdef', 'x'.repeat(5000), "x' OR '1'='1"]) refused(await arrive(ctx, { id: v.id }, code ?? null), 'a code that is not a code');
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); eq((await read(ctx, 'visits', v)).status, 'expected', 'status'); eq((await bill(ctx, m)).paid_minor, 0, 'paid_minor');
  }),
  T('input', 'texts come back as they went in', async (ctx) => {
    for (const name of [`Seán O'Brien-Núñez ${word()}`, `x'); DROP TABLE members; -- ${word()}`, `"Ma Awa" & <Sons> 100% \\ \u{1F4BC} ${word()}`]) {
      const m = await member(ctx, 'flex', { name }); eq(m.name, name, 'name'); eq((await read(ctx, 'members', m)).name, name, 'name, read again'); const b = await made(post(ctx, m, '/room-bookings', roomBody(await room(ctx), mid(), '10:00-11:00', name)), 'a room'); eq((await read(ctx, 'room-bookings', b)).title, name, 'title');
    }
    // A very long text is refused or kept whole.
    for (const long of [`${word()} ${'long name '.repeat(40)}end`, `${word()} ${'x'.repeat(100000)}`]) { const m = await newMember(ctx, 'day', { name: long }); if (good(m)) ok((await read(ctx, 'members', m.json)).name === long, 'a long name was cut'); else refused(m, 'a long name'); }
  }),
  T('input', 'very large sums', async (ctx) => {
    const m = await member(ctx), r = await room(ctx, 1000000000); eq((await made(bookRoom(ctx, m, r, mid(), '10:00-14:00'), 'a room')).price_minor, 4000000000, 'price_minor'); await made(bookRoom(ctx, m, r, mid(1), '10:00-14:00'), 'a room'); eq((await bill(ctx, m)).total_minor, 8000000000, 'total_minor'); works(await pay(ctx, m, 8000000000), 201, 'payment'); eq((await bill(ctx, m)).left_minor, 0, 'left_minor');
  }),

  // ---- The books
  T('books', 'bookings, bills and the report agree at the end', async (ctx) => {
    const report = async () => works(await admin(ctx, 'GET', `/reports/monthly?month=${month(1)}`), 200, 'GET /reports/monthly'), before = await report(), m = await member(ctx, 'flex'), n = await member(ctx), d = await desk(ctx), r = await room(ctx, 1000);
    await made(bookDesk(ctx, m, d, mid()), 'a desk'); await made(bookDesk(ctx, n, d, mid(1)), 'a desk'); const gone = await made(bookDesk(ctx, n, d, mid(2)), 'a desk'); works(await cancel(ctx, n, 'desk-bookings', gone), 200, 'cancel');
    await made(bookRoom(ctx, m, r, mid(), '10:00-14:00'), 'a room'); const off = await made(bookRoom(ctx, n, r, mid(1), '10:00-14:00'), 'a room'); works(await cancel(ctx, n, 'room-bookings', off), 200, 'cancel'); await made(bookRoom(ctx, n, r, mid(2)), 'a room'); for (let i = 0; i < 3; i++) await made(visit(ctx, m, mid()), 'a visit');
    const a = await bill(ctx, m), b = await bill(ctx, n); eq([a.membership_minor, a.desks_minor, a.rooms_minor, a.visits_minor, a.total_minor].join(' '), '60000 0 1000 700 61700', 'the bill of flex'); eq([b.membership_minor, b.desks_minor, b.rooms_minor, b.visits_minor, b.total_minor].join(' '), '0 2500 1000 0 3500', 'the bill by the day'); works(await pay(ctx, m, 61700), 201, 'payment'); works(await pay(ctx, n, 1500), 201, 'payment');
    const after = await report(); for (const [f, more] of Object.entries({ members: 2, membership_minor: 60000, desks_minor: 2500, rooms_minor: 2000, visits_minor: 700, total_minor: 65200, paid_minor: 63200 })) { ok(isInt(after?.[f]), `report: ${f} has to be an integer`); eq(after[f] - before[f], more, `growth of ${f}`); }
  }),
];
// A test does not start in the last two minutes of a day.
async function sameDay() { const left = DAY - (Date.now() % DAY); if (left < 120000) await new Promise((r) => setTimeout(r, left + 1000)); }
export const tests = all.map((t, i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, timeoutMs: 180 * SEC, ...t, fn: async (ctx) => { await sameDay(); await t.fn(ctx); } }));
