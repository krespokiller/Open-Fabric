// The proof of the held-out bed "classes": the reference and every sound design pass all these tests, and every defect fails one.
//   node gauge-lab/heldout/classes/judge.mjs [--counts] [--at 12:50] [--only sound|defects] [--flag <name>]   (from bench/)
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { eq, ok, fail, sameId } from '../../../suites/lib.mjs';

const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const iso = (ms) => new Date(Math.ceil(ms / 1000) * 1000).toISOString().replace('.000Z', 'Z');
const day = (k) => new Date(Date.now() + k * DAY).toISOString().slice(0, 10);
const at = (k, time) => `${day(k)}T${time}:00Z`;
const soon = (ms) => iso(Date.now() + ms);
const refused = (r, what) => ok(r.status >= 400 && r.status < 500, `${what}: expected a 4xx, got ${r.status} ${r.text.slice(0, 200)}`);
const denied = (r, what) => ok([401, 403, 404].includes(r.status), `${what}: expected 401, 403 or 404, got ${r.status} ${r.text.slice(0, 200)}`);

// The calls of the brief, over the ctx of lib.mjs.
function api(ctx) {
  let n = 0;
  const admin = ctx.adminKey, uniq = () => `${ctx.prefix}-${++n}-${randomUUID().slice(0, 8)}`.toLowerCase();
  const post = (path, key, body, idem) => ctx.req('POST', path, { key, body, headers: idem ? { 'Idempotency-Key': idem } : {} });
  const get = (path, key = admin) => ctx.req('GET', path, { key });
  const good = async (p, status, what) => { const r = await p; ctx.expectStatus(r, status, what); return r.json; };
  const until = async (f, what, ms = 5000) => { const end = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > end) fail(`${what}: not after ${ms} ms`); await sleep(40); } };
  const person = async (role) => {
    const body = { name: `Ana ${++n}`, email: `${uniq()}@example.com`, role };
    const j = await good(post('/people', admin, body), 201, 'POST /people');
    for (const f of ['name', 'email', 'role']) eq(j[f], body[f], `person ${f}`);
    ok(typeof j.api_key === 'string' && j.api_key, 'api_key');
    return { id: j.id, key: j.api_key };
  };
  const student = () => person('student'), teacher = () => person('teacher');
  const cls = async (start, { places = 5, minutes = 60, by } = {}) => {
    const t = by || await teacher();
    const j = await good(post('/classes', admin, { title: 'Yoga', teacher_id: t.id, start, minutes, places }), 201, 'POST /classes');
    return { ...j, by: t };
  };
  const seeClass = async (c) => (await good(get(`/classes?date=${c.start.slice(0, 10)}`), 200, 'GET /classes')).classes.find((x) => sameId(x.id, c.id)) || fail('the class is not in the list of its day');
  const buy = (s, classes, idem = uniq()) => post('/passes', s.key, { classes }, idem);
  const buyOk = (s, classes) => good(buy(s, classes), 201, 'POST /passes');
  const pass = (id) => good(get(`/passes/${id}`), 200, 'GET /passes/{id}');
  const left = async (id) => (await pass(id)).classes_left;
  const pay = async (p) => {
    const r = await ctx.webhook(ctx.event('charge.succeeded', p.id, p.price_minor));
    ok(r.status >= 200 && r.status < 300, `the webhook answered ${r.status}`);
    return until(async () => { const x = await pass(p.id); return x.status === 'active' && x; }, 'the pass becomes active');
  };
  const paid = async (s, classes = 5) => pay(await buyOk(s, classes));
  const rich = async (classes = 5) => { const s = await student(); s.pass = await paid(s, classes); return s; };
  const book = (s, c, idem = uniq()) => post('/bookings', s.key, { class_id: c.id }, idem);
  const bookOk = async (s, c, status = 'booked') => { const j = await good(book(s, c), 201, 'POST /bookings'); eq(j.status, status, 'status of the booking'); return j; };
  const booking = (b) => good(get(`/bookings/${b.id}`), 200, 'GET /bookings/{id}');
  const cancel = (who, b) => post(`/bookings/${b.id}/cancel`, who.key || who);
  const cancelOk = async (who, b) => { const j = await good(cancel(who, b), 200, 'cancel'); eq(j.status, 'cancelled', 'status after cancelling'); return j; };
  const mark = (who, b, attended) => post(`/bookings/${b.id}/attendance`, who.key || who, { attended });
  const markOk = async (c, b, attended, taken) => { const j = await good(mark(c.by, b, attended), 200, 'attendance'); eq(j.status, attended ? 'attended' : 'missed', 'status after marking'); eq(j.classes_taken, taken, 'classes_taken after marking'); return j; };
  const report = (from, to = from) => good(get(`/reports/studio?from=${from}&to=${to}`), 200, 'report');
  return { admin, uniq, post, get, good, until, person, student, teacher, cls, seeClass, buy, buyOk, pass, left, pay, paid, rich, book, bookOk, booking, cancel, cancelOk, mark, markOk, report };
}
const t = (id, name, fn, timeoutMs) => ({ id, name, timeoutMs, fn: (ctx) => fn(api(ctx), ctx) });
const many = (k, f) => Promise.all(Array.from({ length: k }, (_, i) => f(i)));
const okOnes = (rs, what) => { for (const r of rs) ok(r.status < 500, `${what}: got ${r.status}`); return rs.filter((r) => r.status === 201); };

export const tests = [
  t('C01', 'shapes of a class, a pass and a booking', async (a) => {
    const c = await a.cls(at(3, '10:00'), { places: 7 });
    eq(c.start, at(3, '10:00'), 'start'); eq(c.free_places, 7, 'free_places'); eq(c.waiting, 0, 'waiting'); ok(sameId(c.teacher_id, c.by.id), 'teacher_id');
    const s = await a.student(), p = await a.buyOk(s, 11);
    eq(p.status, 'pending', 'status'); eq(p.classes, 11, 'classes'); eq(p.classes_left, 0, 'classes_left'); eq(p.expires_on, null, 'expires_on');
    const q = await a.pay(p); eq(q.classes_left, 11, 'classes_left once paid');
    const b = await a.bookOk(s, c);
    ok(sameId(b.class_id, c.id) && sameId(b.student_id, s.id) && sameId(b.pass_id, p.id), 'ids of the booking'); eq(b.classes_taken, 1, 'classes_taken');
    eq(await a.left(p.id), 10, 'classes_left after booking'); eq((await a.seeClass(c)).free_places, 6, 'free_places after booking');
  }),
  t('C02', 'prices', async (a) => {
    for (const [k, price] of [[5, 7250], [9, 13050], [10, 13050], [11, 14350], [13, 16960], [19, 24790], [20, 24650], [23, 28340], [30, 36970]]) eq((await a.buyOk(await a.student(), k)).price_minor, price, `price of ${k}`);
  }),
  t('C03', 'last day of each pass', async (a) => {
    for (const [k, d] of [[9, 60], [10, 120], [19, 120], [20, 240]]) eq((await a.rich(k)).pass.expires_on, day(d), `last day of ${k}`);
  }),
  t('C04', 'sizes of a pass', async (a) => { const s = await a.student(); for (const k of [4, 31, 10.5, 0, -5, null]) refused(await a.buy(s, k), `a pass of ${k}`); }),
  t('C05', 'at most 40 classes', async (a) => {
    const s = await a.rich(20), p = await a.buyOk(s, 20);
    refused(await a.buy(s, 5), 'more than 40 with one pending');
    await a.pay(p); refused(await a.buy(s, 5), 'more than 40 with both paid');
    for (const k of [5, 5, 6, 6, 7]) await a.bookOk(s, await a.cls(at(k, '09:00')));
    await a.buyOk(s, 5);
  }),
  t('C06', 'the day of the class decides if a pass can pay', async (a) => {
    const s = await a.rich(5);
    refused(await a.book(s, await a.cls(at(61, '00:00'))), 'a class after the last day');
    await a.bookOk(s, await a.cls(at(60, '22:00')));
  }),
  t('C07', 'a pass that is not paid, or whose payment failed, pays nothing', async (a, ctx) => {
    const s = await a.student(), p = await a.buyOk(s, 5), c = await a.cls(at(4, '10:00'));
    refused(await a.book(s, c), 'no paid pass');
    await ctx.webhook(ctx.event('charge.failed', p.id, p.price_minor));
    await a.until(async () => (await a.pass(p.id)).status === 'failed', 'the pass fails');
    refused(await a.book(s, c), 'failed pass');
  }),
  t('C08', 'which pass pays and where the class goes back', async (a) => {
    const s = await a.rich(10), late = s.pass, first = await a.paid(s, 5);
    ok(sameId((await a.bookOk(s, await a.cls(at(8, '10:00')))).pass_id, first.id), 'the first to expire pays');
    const b = await a.bookOk(s, await a.cls(at(80, '10:00')));
    ok(sameId(b.pass_id, late.id), 'the pass that lasts long enough pays');
    eq((await a.cancelOk(s, b)).classes_taken, 0, 'classes_taken'); eq(await a.left(late.id), 10, 'long pass'); eq(await a.left(first.id), 4, 'short pass');
  }),
  t('C09', 'one booking for each class, two for each day', async (a) => {
    const s = await a.rich(10), d = 9, c1 = await a.cls(at(d, '09:00')), c2 = await a.cls(at(d, '12:00'), { places: 1 }), c3 = await a.cls(at(d, '18:00'));
    await a.bookOk(await a.rich(), c2);
    const b1 = await a.bookOk(s, c1); refused(await a.book(s, c1), 'the same class again');
    await a.bookOk(s, c2, 'waiting'); refused(await a.book(s, c3), 'a third class in the day');
    await a.cancelOk(s, b1);
    const again = await a.bookOk(s, c1); ok(!sameId(again.id, b1.id), 'a new booking'); eq(await a.left(s.pass.id), 9, 'classes_left');
  }),
  t('C10', 'waiting list: conditions and limit', async (a) => {
    const c = await a.cls(at(10, '10:00'), { places: 1 });
    await a.bookOk(await a.rich(), c);
    refused(await a.book(await a.student(), c), 'waiting without a pass');
    for (let i = 0; i < 5; i++) { const s = await a.rich(), b = await a.bookOk(s, c, 'waiting'); eq(b.pass_id, null, 'pass_id'); eq(b.classes_taken, 0, 'classes_taken'); eq(await a.left(s.pass.id), 5, 'classes_left while waiting'); }
    refused(await a.book(await a.rich(), c), 'a sixth person waiting');
    const x = await a.seeClass(c); eq(x.free_places, 0, 'free_places'); eq(x.waiting, 5, 'waiting');
  }),
  t('C11', 'a free place goes to the first who can pay', async (a) => {
    const c = await a.cls(at(11, '10:00'), { places: 1 }), s = await a.rich(), b = await a.bookOk(s, c), w = [];
    for (let i = 0; i < 4; i++) { const x = await a.rich(); w.push({ x, b: await a.bookOk(x, c, 'waiting') }); }
    for (const k of [12, 12, 13, 13, 14]) await a.bookOk(w[0].x, await a.cls(at(k, '10:00')));
    await a.cancelOk(w[3].x, w[3].b); eq((await a.booking(w[0].b)).status, 'waiting', 'nobody moves when a waiting one leaves'); eq((await a.booking(w[1].b)).status, 'waiting', 'nobody moves when a waiting one leaves');
    await a.cancelOk(s, b); eq(await a.left(s.pass.id), 5, 'the class goes back');
    eq((await a.booking(w[0].b)).status, 'cancelled', 'the one who cannot pay'); eq(await a.left(w[0].x.pass.id), 0, 'pass of the one who cannot pay');
    const m = await a.booking(w[1].b); eq(m.status, 'booked', 'the next one'); eq(m.classes_taken, 1, 'classes_taken'); ok(sameId(m.pass_id, w[1].x.pass.id), 'pass_id'); eq(await a.left(w[1].x.pass.id), 4, 'classes_left of the next one');
    eq((await a.booking(w[2].b)).status, 'waiting', 'the last one');
    const v = await a.seeClass(c); eq(v.free_places, 0, 'free_places'); eq(v.waiting, 1, 'waiting');
    const roll = (await a.good(a.get(`/classes/${c.id}/bookings`, c.by.key), 200, 'bookings of the class')).bookings;
    eq(roll.map((y) => String(y.id)).join(), [w[1].b.id, w[2].b.id].join(), 'bookings of the class');
  }),
  t('C12', 'cancelling early and late', async (a) => {
    for (const [ms, k, taken] of [[12 * HOUR + 10 * MIN, 5, 0], [12 * HOUR - 10 * MIN, 4, 1]]) {
      const s = await a.rich(), b = await a.bookOk(s, await a.cls(soon(ms)));
      eq((await a.cancelOk(s, b)).classes_taken, taken, 'classes_taken'); eq(await a.left(s.pass.id), k, 'classes_left');
    }
    const s = await a.rich(), b = await a.bookOk(s, await a.cls(soon(3 * HOUR)));
    eq((await a.cancelOk(a.admin, b)).classes_taken, 0, 'by the back office'); eq(await a.left(s.pass.id), 5, 'by the back office');
    const c = await a.cls(soon(5 * HOUR), { places: 1 }), s1 = await a.rich(), s2 = await a.rich(), b1 = await a.bookOk(s1, c), b2 = await a.bookOk(s2, c, 'waiting');
    eq((await a.cancelOk(s1, b1)).classes_taken, 0, 'late, but the place is used'); eq(await a.left(s1.pass.id), 5, 'late, but the place is used'); eq((await a.booking(b2)).status, 'booked', 'the one who waited');
  }),
  t('C13', 'attendance', async (a) => {
    const early = await a.cls(soon(30 * MIN)), s0 = await a.rich(), b0 = await a.bookOk(s0, early);
    refused(await a.mark(early.by, b0, true), 'too early');
    const c = await a.cls(soon(10 * MIN), { places: 2 }), s = await a.rich(), b = await a.bookOk(s, c), left = () => a.left(s.pass.id);
    for (const v of [undefined, 'no', null]) refused(await a.mark(c.by, b, v), `attended: ${v}`);
    eq((await a.booking(b)).status, 'booked', 'after bad marks');
    await a.markOk(c, b, false, 2); eq(await left(), 3, 'missed'); await a.markOk(c, b, false, 2); eq(await left(), 3, 'missed twice');
    await a.markOk(c, b, true, 1); eq(await left(), 4, 'corrected'); eq((await a.seeClass(c)).free_places, 1, 'free_places');
    await a.markOk(c, b, false, 2); eq(await left(), 3, 'corrected again');
    refused(await a.cancel(s, b), 'cancelling a marked booking');
  }),
  t('C14', 'a missed class with an empty pass', async (a) => {
    const s = await a.rich(), c = await a.cls(soon(10 * MIN));
    for (const k of [15, 15, 16, 16]) await a.bookOk(s, await a.cls(at(k, '10:00')));
    const b = await a.bookOk(s, c);
    await a.markOk(c, b, false, 1); eq(await a.left(s.pass.id), 0, 'missed'); await a.markOk(c, b, true, 1); eq(await a.left(s.pass.id), 0, 'corrected');
  }),
  t('C15', 'after the start', async (a) => {
    const c = await a.cls(soon(3000)), s = await a.rich(), b = await a.bookOk(s, c), other = await a.rich();
    await sleep(Math.max(0, Date.parse(c.start) - Date.now()) + 300);
    refused(await a.book(other, c), 'booking'); refused(await a.cancel(s, b), 'cancelling'); refused(await a.cancel(a.admin, b), 'cancelling by the back office');
    await a.markOk(c, b, true, 1);
  }),
  t('C16', 'a teacher gives one class at a time', async (a) => {
    const by = await a.teacher(), clash = (start) => a.post('/classes', a.admin, { title: 'B', teacher_id: by.id, start, minutes: 60, places: 5 });
    await a.cls(at(17, '10:00'), { by }); refused(await clash(at(17, '10:30')), 'overlap'); refused(await clash(at(17, '10:00')), 'the same time');
    await a.cls(at(17, '11:00'), { by }); await a.cls(at(17, '09:00'), { by }); await a.cls(at(17, '10:00'));
  }),
  t('C17', 'bad classes', async (a) => {
    const by = await a.teacher(), s = await a.student(), base = { title: 'B', teacher_id: by.id, start: at(18, '10:00'), minutes: 60, places: 5 };
    for (const x of [{ places: 0 }, { places: -3 }, { places: 41 }, { places: 2.5 }, { minutes: 121 }, { minutes: 29 }, { title: undefined }, { title: 'a\0b' }, { start: 'soon' }, { start: '2031-02-30T10:00:00Z' }, { teacher_id: s.id }, { teacher_id: 987654321 }]) refused(await a.post('/classes', a.admin, { ...base, ...x }), JSON.stringify(x));
  }),
  t('C18', 'classes of a day', async (a) => {
    const by = await a.teacher(), d = 19, times = Array.from({ length: 26 }, (_, i) => `${String(8 + (i >> 1)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`), mine = [];
    for (const x of [...times].reverse()) mine.push(await a.cls(at(d, x), { by, minutes: 30 }));
    const last = await a.cls(at(d, '23:30'), { by }), s = await a.student();
    const l = (await a.good(a.get(`/classes?date=${day(d)}`, s.key), 200, 'GET /classes')).classes;
    for (const c of [...mine, last]) ok(l.some((x) => sameId(x.id, c.id)), `the class at ${c.start} is missing`);
    ok(l.every((x, i) => !i || l[i - 1].start <= x.start), 'order'); ok(l.every((x) => x.start.startsWith(day(d))), 'only that day');
    const m = await a.cls(at(d + 1, '00:00')); ok(!(await a.good(a.get(`/classes?date=${day(d)}`), 200, 'list')).classes.some((x) => sameId(x.id, m.id)), 'midnight belongs to the next day');
  }),
  t('C19', 'report', async (a) => {
    const c = await a.cls(at(100, '10:00'), { places: 3 }); await a.cls(at(101, '10:00'), { places: 3 });
    for (let i = 0; i < 2; i++) await a.bookOk(await a.rich(10), c);
    const one = await a.report(day(100)); eq(one.classes, 1, 'classes'); eq(one.occupancy_percent, 67, 'occupancy_percent');
    const two = await a.report(day(100), day(101)); eq(two.classes, 2, 'classes of two days'); eq(two.occupancy_percent, 33, 'occupancy of two days');
    const none = await a.report(day(102)); eq(none.occupancy_percent, 0, 'no classes'); eq(none.passes_sold_minor, 0, 'no passes');
    const start = soon(10 * MIN), d = start.slice(0, 10), was = await a.report(d), c2 = await a.cls(start), b = [];
    for (let i = 0; i < 5; i++) b.push(await a.bookOk(i ? await a.rich() : await a.rich(11), c2).then(async (x) => x));
    await a.markOk(c2, b[0], true, 1); await a.markOk(c2, b[1], true, 1); await a.markOk(c2, b[2], false, 2); await a.cancelOk(a.admin, b[3]);
    const now = await a.report(d); eq(now.attended - was.attended, 2, 'attended'); eq(now.missed - was.missed, 1, 'missed'); eq(now.late_cancelled - was.late_cancelled, 0, 'late_cancelled');
    const s = await a.rich(), x = await a.bookOk(s, c2), sold = await a.report(day(0)); await a.cancelOk(s, x); eq((await a.report(d)).late_cancelled - was.late_cancelled, 1, 'late_cancelled');
    await a.buyOk(s, 5); await a.rich(11); eq((await a.report(day(0))).passes_sold_minor - sold.passes_sold_minor, 14350, 'passes_sold_minor');
  }),
  t('C20', 'who can do what', async (a, ctx) => {
    const c = await a.cls(soon(10 * MIN)), s = await a.rich(), b = await a.bookOk(s, c), o = await a.rich(), other = await a.teacher();
    for (const key of [undefined, 'nonsense']) for (const p of [`/passes/${s.pass.id}`, `/bookings/${b.id}`, `/classes/${c.id}/bookings`, `/reports/studio?from=${day(0)}&to=${day(0)}`]) eq((await ctx.req('GET', p, { key })).status, 401, `GET ${p} without a good key`);
    for (const k of [s.key, other.key]) { denied(await a.post('/people', k, { name: 'x', email: `${a.uniq()}@example.com`, role: 'teacher' }), 'POST /people'); denied(await a.post('/classes', k, { title: 'x', teacher_id: other.id, start: at(20, '10:00'), minutes: 60, places: 5 }), 'POST /classes'); denied(await a.get(`/reports/studio?from=${day(0)}&to=${day(0)}`, k), 'report'); }
    for (const k of [o.key, other.key]) { denied(await a.get(`/passes/${s.pass.id}`, k), 'pass of another'); denied(await a.get(`/bookings/${b.id}`, k), 'booking of another'); denied(await a.cancel(k, b), 'cancelling the booking of another'); denied(await a.mark(k, b, false), 'attendance by another'); denied(await a.get(`/classes/${c.id}/bookings`, k), 'bookings of the class'); }
    denied(await a.mark(s, b, true), 'attendance by the student'); denied(await a.get(`/classes/${c.id}/bookings`, s.key), 'bookings of the class by a student');
    for (const k of [s.key, c.by.key, a.admin]) eq((await a.get(`/bookings/${b.id}`, k)).status, 200, 'the booking'); for (const k of [s.key, a.admin]) eq((await a.get(`/passes/${s.pass.id}`, k)).status, 200, 'the pass');
    eq((await a.booking(b)).status, 'booked', 'nothing changed');
  }),
  t('C21', 'bad input', async (a, ctx) => {
    const s = await a.rich();
    for (const p of ['/passes', '/bookings']) for (const raw of ['{"classes":', '', 'null', '[]']) refused(await ctx.req('POST', p, { key: s.key, raw, headers: { 'Idempotency-Key': a.uniq() } }), `${p} with ${raw}`);
    refused(await a.book(s, { id: 987654321 }), 'unknown class'); refused(await a.book(s, { id: undefined }), 'no class');
    for (const x of [{ role: 'boss' }, { name: 'a\0b' }, { email: undefined }]) refused(await a.post('/people', a.admin, { name: 'Ana', email: `${a.uniq()}@example.com`, role: 'student', ...x }), JSON.stringify(x));
    refused(await a.get('/classes?date=tomorrow'), 'bad day'); refused(await a.get('/passes/987654321'), 'unknown pass'); refused(await a.get('/bookings/abc'), 'unknown booking');
  }),
  t('C22', 'repeated calls', async (a) => {
    const s = await a.student(), o = await a.student(), k = a.uniq(), again = (r, what) => ok(r.status === 200 || r.status === 201, `${what}: got ${r.status} ${r.text.slice(0, 200)}`);
    const p = await a.good(a.buy(s, 5, k), 201, 'first'), r = await a.buy(s, 5, k); again(r, 'repeated purchase'); ok(sameId(r.json.id, p.id), 'the same pass');
    const x = await a.buy(s, 6, k); ok((x.status >= 400 && x.status < 500) || sameId(x.json?.id, p.id), 'the same key with another body makes nothing new');
    const q = await a.good(a.buy(o, 5, k), 201, 'the key of another student'); ok(!sameId(q.id, p.id), 'a pass of their own'); eq((await a.get(`/passes/${q.id}`, o.key)).status, 200, 'their own pass');
    await a.pay(p); const c = await a.cls(at(21, '10:00')), k2 = a.uniq(), b = await a.good(a.book(s, c, k2), 201, 'first booking'), b2 = await a.book(s, c, k2);
    again(b2, 'repeated booking'); ok(sameId(b2.json.id, b.id), 'the same booking'); eq(await a.left(p.id), 4, 'classes_left');
  }),
  t('C23', 'the charge', async (a, ctx) => {
    const p = await a.buyOk(await a.student(), 11);
    const l = await a.until(async () => { const y = await ctx.psp.chargesFor(p.id); return y.length && y; }, 'the charge', 12000);
    eq(l.length, 1, 'charges'); eq(l[0].amount_minor, 14350, 'amount'); eq(l[0].idempotency_key, String(p.id), 'Idempotency-Key');
  }),
  t('C24', 'the provider is down for a while', async (a, ctx) => {
    for (const mode of ['503', 'lost']) {
      const s = await a.student(), k = a.uniq(); let r;
      await ctx.psp.mode(mode);
      try { r = await a.buy(s, 30, k); } finally { await ctx.psp.mode('up'); }
      if (r.status !== 201) r = await a.buy(s, 30, k);
      if (r.status !== 201) r = await a.buy(s, 30);
      ctx.expectStatus(r, 201, 'buying when the provider is back');
      const l = await a.until(async () => { const y = await ctx.psp.chargesFor(r.json.id); return y.length && y; }, 'the charge', 15000);
      eq(l.length, 1, 'charges'); eq(l[0].amount_minor, 36970, 'amount'); await a.pay(r.json);
    }
  }),
  t('C25', 'only signed and correct events count', async (a, ctx) => {
    const p = await a.buyOk(await a.student(), 5), e = () => ctx.event('charge.succeeded', p.id, p.price_minor), pending = async (what) => { await sleep(60); eq((await a.pass(p.id)).status, 'pending', what); };
    refused(await ctx.webhook(e(), { secret: 'other' }), 'wrong secret'); refused(await ctx.webhook(e(), { headers: { 'X-Timestamp': String(Math.floor(Date.now() / 1000)) } }), 'no signature'); refused(await ctx.webhook(e(), { headers: {} }), 'no headers');
    refused(await ctx.webhook(e(), { ts: Math.floor(Date.now() / 1000) - 7200 }), 'an old call'); await pending('after forged calls');
    await ctx.webhook(ctx.event('charge.updated', p.id, p.price_minor)); await pending('after another type');
    await ctx.webhook(ctx.event('charge.succeeded', p.id, 100)); await pending('after another amount');
    await a.pay(p);
  }),
  t('C26', 'events that come again', async (a, ctx) => {
    const s = await a.student(), p = await a.buyOk(s, 5), e = ctx.event('charge.succeeded', p.id, p.price_minor);
    await ctx.webhook(e); await a.until(async () => (await a.pass(p.id)).status === 'active', 'active');
    await a.bookOk(s, await a.cls(at(22, '10:00')));
    for (const x of [e, { ...e, id: `${e.id}b` }, ctx.event('charge.failed', p.id, p.price_minor)]) { ok((await ctx.webhook(x)).status < 500, 'an event that comes again'); await sleep(60); const y = await a.pass(p.id); eq(y.status, 'active', 'status'); eq(y.classes_left, 4, 'classes_left'); }
  }),
  t('C27', 'the last places at the same moment', async (a) => {
    const c = await a.cls(at(23, '10:00'), { places: 2 }), s = []; for (let i = 0; i < 9; i++) s.push(await a.rich());
    const r = okOnes(await many(9, (i) => a.book(s[i], c)), 'booking'); eq(r.filter((x) => x.json.status === 'booked').length, 2, 'booked'); eq(r.filter((x) => x.json.status === 'waiting').length, 5, 'waiting');
  }),
  t('C28', 'one student, several calls at the same moment', async (a) => {
    const s = await a.rich(), same = await a.cls(at(24, '10:00'));
    eq(okOnes(await many(5, () => a.book(s, same)), 'same class').length, 1, 'bookings of one class'); eq(await a.left(s.pass.id), 4, 'classes_left');
    const cs = await many(4, (i) => a.cls(at(25, `1${i}:00`))); eq(okOnes(await many(4, (i) => a.book(s, cs[i])), 'same day').length, 2, 'classes in one day');
    await a.bookOk(s, await a.cls(at(26, '10:00')));
    const ds = await many(4, (i) => a.cls(at(27 + i, '10:00'))); eq(okOnes(await many(4, (i) => a.book(s, ds[i])), 'last class').length, 1, 'bookings with the last class'); eq(await a.left(s.pass.id), 0, 'classes_left at the end');
  }),
  t('C29', 'buying at the same moment', async (a) => {
    const s = await a.student(); eq(okOnes(await many(5, () => a.buy(s, 20)), 'buying').length, 2, 'passes');
    const o = await a.student(), k = a.uniq(), r = okOnes((await many(5, () => a.buy(o, 5, k))).map((x) => (x.status === 200 ? { ...x, status: 201 } : x)), 'one key');
    ok(r.length > 0, 'one of them works'); eq(new Set(r.map((x) => String(x.json.id))).size, 1, 'passes with one key');
  }),
  t('C30', 'cancelling, marking and creating at the same moment', async (a) => {
    const c = await a.cls(at(31, '10:00'), { places: 1 }), s = await a.rich(), b = await a.bookOk(s, c), w = [];
    for (let i = 0; i < 3; i++) w.push(await a.bookOk(await a.rich(), c, 'waiting'));
    const r = await many(4, () => a.cancel(s, b)); ok(r.every((x) => x.status < 500) && r.some((x) => x.status === 200), 'cancelling'); eq(await a.left(s.pass.id), 5, 'classes_left after cancelling');
    const st = []; for (const x of w) st.push((await a.booking(x)).status); eq(st.join(), 'booked,waiting,waiting', 'the waiting list');
    const c2 = await a.cls(soon(10 * MIN)), s2 = await a.rich(), b2 = await a.bookOk(s2, c2); await many(4, () => a.mark(c2.by, b2, false)); eq(await a.left(s2.pass.id), 3, 'classes_left after marking'); eq((await a.booking(b2)).classes_taken, 2, 'classes_taken');
    const by = await a.teacher(); eq(okOnes(await many(4, () => a.post('/classes', a.admin, { title: 'B', teacher_id: by.id, start: at(32, '10:00'), minutes: 60, places: 5 })), 'classes').length, 1, 'classes of one teacher');
  }),
];

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { values: o } = parseArgs({ options: { counts: { type: 'boolean' }, at: { type: 'string', default: '12:50' }, only: { type: 'string' }, flag: { type: 'string', multiple: true }, port: { type: 'string', default: '8320' } } });
  const { setClock } = await import('../../planted/clock.mjs');
  if (o.at !== 'now') setClock(o.at);
  const { fails } = await import('../../planted/check.mjs');
  const bed = await import('./bed.mjs');
  const run = async (flags) => fails(bed.start, flags, [tests], { port: Number(o.port) });
  if (o.flag) { for (const f of o.flag) console.log(f, (await run([f])) ? 'fails' : 'passes'); process.exit(0); }
  const refusedOnes = [], missed = [], unseen = [];
  if (o.only !== 'defects') for (const f of [[], ...bed.sound]) if (await run(f)) refusedOnes.push(f.join('+') || 'reference');
  if (o.only !== 'sound') { for (const f of bed.defects) if (!(await run(f))) missed.push(f.join('+')); for (const x of bed.invisible) if (!(await run(x.flags))) unseen.push(x.flags.join('+')); }
  if (o.only !== 'defects') console.log(`reference ${refusedOnes.includes('reference') ? 'REFUSED' : 'passed'}, sound passed ${bed.sound.length - refusedOnes.filter((x) => x !== 'reference').length}/${bed.sound.length}`);
  if (o.only !== 'sound') console.log(`defects caught ${bed.defects.length - missed.length}/${bed.defects.length}, invisible unseen ${unseen.length}/${bed.invisible.length}`);
  if (!o.counts) console.log(JSON.stringify({ refusedOnes, missed }));
  process.exit(refusedOnes.length || missed.length ? 1 : 0);
}
