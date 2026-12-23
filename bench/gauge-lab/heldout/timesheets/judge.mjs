// Timesheets, held-out exam: the author's own tests, to prove the exam. SECRET for whoever writes a gauge or the kit.
//   node judge.mjs [--port 8310] [--names] [--shuffle] [--only d.x,v.y]
// The reference and every sound variant must pass all the tests; every defect must fail at least one. It prints counts only
// unless --names is given.
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { eq, ok, sameId, makeCtx, runSuite } from '../../../suites/lib.mjs';

const MIN = 60000, DAY = 86400000;
const D = (t) => new Date(t).toISOString().slice(0, 10);
const T = (t) => `${new Date(t).toISOString().slice(0, 19)}Z`;
// Monday of the first whole week of March 2025: weeks 0 to 4 are the month 2025-03, weeks 5 to 8 are 2025-04.
const at = (week, day, hm = '00:00') => Date.parse(`2025-03-03T${hm}:00Z`) + (week * 7 + day) * DAY;
const MAR = '2025-03', APR = '2025-04';

// A small client over ctx: every answer that should work is checked, every refusal is any 4xx.
function api(c) {
  const created = (r, what) => { c.expectStatus(r, 201, what); return r.json; };
  const good = (r, what) => { c.expectStatus(r, 200, what); return r.json; };
  const refused = (r, what) => { ok(r.status >= 400 && r.status < 500, `${what}: should be refused, got ${r.status} ${r.text.slice(0, 200)}`); };
  const worked = (r) => r.status === 200 || r.status === 201;
  const a = {
    created, good, refused, worked,
    manager: async () => { const j = created(await c.req('POST', '/people', { key: c.adminKey, body: { name: 'Manager', role: 'manager' } }), 'new manager'); return { ...j, key: j.api_key }; },
    worker: async (boss, o = {}) => { boss ??= await a.manager(); const j = created(await c.req('POST', '/people', { key: c.adminKey, body: { name: 'Worker', role: 'worker', manager_id: boss.id, hourly_minor: 1500, holiday_days: 10, ...o } }), 'new worker'); return { ...j, key: j.api_key, boss }; },
    body: (start, minutes, brk = 0) => ({ start: T(start), end: T(start + minutes * MIN), break_minutes: brk }),
    post: (w, body, k = randomUUID()) => c.req('POST', '/shifts', { key: w.key, body, headers: { 'Idempotency-Key': k } }),
    shift: async (w, start, minutes, brk = 0) => created(await a.post(w, a.body(start, minutes, brk)), 'new shift'),
    put: (w, s, body) => c.req('PUT', `/shifts/${s.id}`, { key: w.key, body }),
    review: (who, s, body) => c.req('POST', `/shifts/${s.id}/review`, { key: who.key, body }),
    approve: async (w, s) => good(await a.review(w.boss, s, { decision: 'approve' }), 'approve'),
    back: async (w, s, note = 'Which day?') => good(await a.review(w.boss, s, { decision: 'return', note }), 'return'),
    done: async (w, start, minutes, brk = 0) => a.approve(w, await a.shift(w, start, minutes, brk)),
    get: (who, s) => c.req('GET', `/shifts/${s.id}`, { key: who.key ?? c.adminKey }),
    list: async (who, m) => good(await c.req('GET', `/shifts?month=${m}`, { key: who.key }), 'list').shifts,
    postHol: (w, from, to, k = randomUUID()) => c.req('POST', '/holidays', { key: w.key, body: { from: D(from), to: D(to) }, headers: { 'Idempotency-Key': k } }),
    hol: async (w, from, to) => created(await a.postHol(w, from, to), 'new holiday'),
    cancel: (who, x) => c.req('POST', `/holidays/${x.id}/cancel`, { key: who.key }),
    left: async (w) => good(await c.req('GET', `/people/${w.id}`, { key: c.adminKey }), 'person').holidays_left,
    monthRes: (key, w, m) => c.req('GET', `/workers/${w.id}/months/${m}`, { key }),
    month: async (w, m) => good(await a.monthRes(c.adminKey, w, m), 'month'),
    closeRes: (w, m, key = c.adminKey) => c.req('POST', `/workers/${w.id}/months/${m}/close`, { key }),
    close: async (w, m) => good(await a.closeRes(w, m), 'close'),
    report: async (m) => good(await c.req('GET', `/reports/payroll?month=${m}`, { key: c.adminKey }), 'report'),
    // `minutes` of approved work in one week, in shifts of at most 10 hours from Monday
    week: async (w, week, minutes) => { for (let d = 0; minutes > 0; d++, minutes -= 600) { const m = Math.min(600, minutes); await a.done(w, at(week, d, '08:00'), m + 30, 30); } },
  };
  return a;
}
const same = (o, want, what) => { for (const [k, v] of Object.entries(want)) eq(o?.[k], v, `${what}: ${k}`); };
const t = (id, name, fn) => ({ id, name, fn: (ctx) => fn(api(ctx), ctx) });
// The same race a few times over new people: each round must hold.
const rounds = async (n, fn) => { for (let i = 0; i < n; i++) await fn(i); };

export const tests = [
  t('shape', 'people, shifts and holidays have the promised fields', async (a, c) => {
    const m = await a.manager(), w = await a.worker(m);
    same(m, { role: 'manager', manager_id: null, hourly_minor: null, holidays_left: null }, 'manager');
    same(w, { name: 'Worker', role: 'worker', hourly_minor: 1500, holidays_left: 10 }, 'worker');
    ok(sameId(w.manager_id, m.id), 'manager_id');
    for (const key of [c.adminKey, w.key, m.key]) { const p = a.good(await c.req('GET', `/people/${w.id}`, { key }), 'person'); eq(p.holidays_left, 10, 'left'); ok(!('api_key' in p), 'the key is not shown again'); }
    const s = await a.shift(w, at(0, 0, '09:00'), 510, 30);
    same(s, { status: 'sent', break_minutes: 30, worked_minutes: 480, night_minutes: 0, note: null }, 'shift');
    eq(Date.parse(s.start), at(0, 0, '09:00'), 'start'); eq(Date.parse(s.end), at(0, 0, '17:30'), 'end'); ok(sameId(s.worker_id, w.id), 'worker_id');
    for (const who of [w, m, {}]) eq(a.good(await a.get(who, s), 'shift').worked_minutes, 480, 'worked');
    same(await a.hol(w, at(1, 3), at(2, 1)), { status: 'booked', from: D(at(1, 3)), to: D(at(2, 1)), days: 4 }, 'holiday');
    eq(await a.left(w), 6, 'left after booking');
  }),
  t('length', 'at most 12 hours from start to end', async (a) => {
    const w = await a.worker();
    await a.shift(w, at(0, 0, '08:00'), 720, 30);
    a.refused(await a.post(w, a.body(at(0, 1, '08:00'), 721, 60)), '12 h 1 min');
    a.refused(await a.post(w, a.body(at(0, 2, '08:00'), 750, 60)), '12 h 30 min');
  }),
  t('break', 'more than 6 hours needs 30 minutes', async (a) => {
    const w = await a.worker();
    await a.shift(w, at(0, 0, '08:00'), 360, 0);
    await a.shift(w, at(0, 1, '08:00'), 361, 30);
    a.refused(await a.post(w, a.body(at(0, 2, '08:00'), 361, 0)), '6 h 1 min without a break');
    a.refused(await a.post(w, a.body(at(0, 3, '08:00'), 380, 20)), '6 h 20 min with 20');
    a.refused(await a.post(w, a.body(at(0, 4, '08:00'), 480, 29)), '8 h with 29');
  }),
  t('overlap', 'shifts of one worker never overlap', async (a) => {
    const w = await a.worker(), other = await a.worker(w.boss);
    const s = await a.shift(w, at(0, 0, '10:00'), 120);
    for (const [hm, len] of [['10:00', 120], ['09:00', 61], ['11:59', 60], ['10:30', 30], ['09:00', 240]]) a.refused(await a.post(w, a.body(at(0, 0, hm), len)), `overlap ${hm} ${len}`);
    await a.shift(w, at(0, 0, '12:00'), 60); await a.shift(w, at(0, 0, '09:00'), 60);
    await a.shift(other, at(0, 0, '10:00'), 120);
    await a.back(w, s);
    a.refused(await a.post(w, a.body(at(0, 0, '10:30'), 60)), 'overlap with a returned one');
    const far = await a.shift(w, at(0, 1, '10:00'), 120);
    a.refused(await a.put(w, far, a.body(at(0, 0, '11:00'), 60)), 'corrected into another');
    eq(Date.parse(a.good(await a.get(w, far), 'shift').start), at(0, 1, '10:00'), 'unchanged');
    eq(a.good(await a.put(w, far, a.body(at(0, 1, '10:30'), 120)), 'corrected over itself').worked_minutes, 120, 'worked');
  }),
  t('week', 'at most 50 worked hours in a week, Monday to Sunday', async (a) => {
    const w = await a.worker(), s = [];
    for (let d = 0; d < 5; d++) s.push(await a.shift(w, at(0, d, '08:00'), 630, 30));
    a.refused(await a.post(w, a.body(at(0, 6, '10:00'), 1)), 'one minute more on Sunday');
    await a.shift(w, at(-1, 6, '10:00'), 60);
    const next = await a.shift(w, at(1, 0, '10:00'), 60);
    a.refused(await a.put(w, next, a.body(at(0, 5, '10:00'), 60)), 'corrected into a full week');
    a.refused(await a.put(w, s[0], a.body(at(0, 0, '08:00'), 631, 30)), 'corrected to more');
    eq(a.good(await a.put(w, s[0], a.body(at(0, 0, '09:00'), 630, 30)), 'corrected at the limit').worked_minutes, 600, 'worked');
    a.good(await a.put(w, s[1], a.body(at(0, 1, '08:00'), 570, 30)), 'corrected to less');
    await a.shift(w, at(0, 6, '10:00'), 60);
  }),
  t('when', 'after it has ended, however late', async (a) => {
    const w = await a.worker(), now = Math.floor(Date.now() / MIN) * MIN;
    a.refused(await a.post(w, a.body(now + 120 * MIN, 60)), 'a shift that has not started');
    a.refused(await a.post(w, a.body(now - 60 * MIN, 120)), 'a shift that has not ended');
    await a.shift(w, now - 120 * MIN, 60);
    await a.shift(w, at(-40, 0, '10:00'), 60);
  }),
  t('night', 'night is from 22:00 to 06:00 and the break does not reduce it', async (a) => {
    const w = await a.worker();
    for (const [d, hm, len, brk, n] of [[0, '21:00', 600, 30, 480], [2, '01:00', 240, 0, 240], [2, '20:00', 180, 0, 60], [3, '05:00', 120, 0, 60], [4, '06:00', 60, 0, 0], [4, '14:00', 480, 30, 0]]) {
      const s = await a.shift(w, at(0, d, hm), len, brk);
      eq(s.night_minutes, n, `night of ${hm} ${len}`); eq(s.worked_minutes, len - brk, 'worked');
    }
  }),
  t('month', 'a week belongs to the month of its Monday', async (a) => {
    const w = await a.worker();
    await a.done(w, at(4, 0, '10:00'), 60); // 31 March
    await a.done(w, at(4, 6, '20:00'), 120); // Sunday 6 April
    await a.done(w, at(5, 0, '10:00'), 180); // Monday 7 April
    await a.done(w, at(-1, 6, '23:00'), 240); // Sunday 2 March, into Monday
    await a.hol(w, at(4, 2), at(4, 3));
    await a.hol(w, at(4, 4), at(4, 5));
    same(await a.month(w, MAR), { month: MAR, closed: false, worked_minutes: 180, holiday_days: 3 }, 'March');
    same(await a.month(w, APR), { worked_minutes: 180, holiday_days: 0 }, 'April');
    same(await a.month(w, '2025-02'), { worked_minutes: 240, night_minutes: 240 }, 'February');
    const lens = async (m) => (await a.list(w, m)).map((s) => s.worked_minutes).join();
    eq(await lens(MAR), '60,120', 'list of March'); eq(await lens(APR), '180', 'list of April'); eq(await lens('2025-02'), '240', 'list of February');
    const x = await a.worker();
    await a.hol(x, at(4, 3), at(5, 1));
    eq((await a.month(x, MAR)).holiday_days, 2, 'part of a holiday in March'); eq((await a.month(x, APR)).holiday_days, 2, 'part of it in April');
  }),
  t('pay', 'the example of the brief, overtime by week, extras, holidays', async (a) => {
    const w = await a.worker();
    for (let d = 0; d < 4; d++) await a.done(w, at(0, d, '08:00'), 630, 30);
    await a.done(w, at(0, 4, '22:00'), 120);
    await a.hol(w, at(1, 0), at(1, 0));
    same(await a.month(w, MAR), { worked_minutes: 2520, night_minutes: 120, overtime_minutes: 120, holiday_days: 1, pay_minor: 77250 }, 'example');
    await a.done(w, at(2, 0, '08:00'), 60);
    same(await a.month(w, MAR), { overtime_minutes: 120, pay_minor: 78750 }, 'a short week does not hide overtime');
    const x = await a.worker();
    for (let d = 0; d < 4; d++) await a.done(x, at(0, d, '08:00'), 630, 30);
    await a.hol(x, at(0, 4), at(0, 4));
    same(await a.month(x, MAR), { overtime_minutes: 0, pay_minor: 72000 }, 'a holiday is not overtime');
    await a.done(x, at(0, 5, '10:00'), 60); // Saturday
    await a.done(x, at(0, 6, '10:00'), 60); // Sunday
    same(await a.month(x, MAR), { overtime_minutes: 120, pay_minor: 76500 }, 'the weekend is in the week');
    const z = await a.worker();
    await a.done(z, at(0, 6, '08:00'), 630, 30);
    for (let d = 0; d < 4; d++) await a.done(z, at(1, d, '08:00'), 630, 30);
    eq((await a.month(z, MAR)).overtime_minutes, 0, 'Sunday is the end of a week');
  }),
  t('round', 'one rounding, at the end, half a cent up', async (a) => {
    const pay = async (rate, minutes) => { const w = await a.worker(null, { hourly_minor: rate }); let i = 0; for (const m of minutes) await a.done(w, at(0, i++, '10:00'), m); return (await a.month(w, MAR)).pay_minor; };
    eq(await pay(1001, [30]), 501, 'half a cent goes up');
    eq(await pay(1000, [20, 20, 20]), 1000, 'three thirds');
    eq(await pay(1000, [20]), 333, 'a third'); eq(await pay(1000, [40]), 667, 'two thirds');
    eq(await pay(1001, [30, 30]), 1001, 'two halves');
  }),
  t('approvedonly', 'only approved shifts are paid', async (a) => {
    const w = await a.worker(), s = await a.shift(w, at(0, 0, '10:00'), 60);
    same(await a.month(w, MAR), { worked_minutes: 0, pay_minor: 0 }, 'sent');
    await a.approve(w, s);
    same(await a.month(w, MAR), { worked_minutes: 60, pay_minor: 1500 }, 'approved');
    await a.back(w, s);
    same(await a.month(w, MAR), { worked_minutes: 0, pay_minor: 0 }, 'returned');
  }),
  t('review', 'sent, approved, returned, corrected', async (a) => {
    const w = await a.worker(), s = await a.shift(w, at(0, 0, '10:00'), 60);
    a.refused(await a.review(w.boss, s, { decision: 'return' }), 'return without a note');
    same(await a.back(w, s, 'Too long'), { status: 'returned', note: 'Too long' }, 'returned');
    eq(a.good(await a.get(w, s), 'shift').note, 'Too long', 'the worker sees the note');
    a.refused(await a.review(w.boss, s, { decision: 'approve' }), 'approve a returned one');
    const p = a.good(await a.put(w, s, a.body(at(0, 0, '20:00'), 180, 10)), 'correct');
    same(p, { status: 'sent', note: null, worked_minutes: 170, night_minutes: 60, break_minutes: 10 }, 'corrected');
    a.good(await a.put(w, s, a.body(at(0, 0, '20:00'), 120, 0)), 'correct a sent one');
    same(await a.approve(w, s), { status: 'approved', note: null, worked_minutes: 120 }, 'approved');
    a.refused(await a.put(w, s, a.body(at(0, 0, '20:00'), 60)), 'correct an approved one');
    same(a.good(await a.get(w, s), 'shift'), { status: 'approved', worked_minutes: 120 }, 'unchanged');
    same(await a.back(w, s), { status: 'returned' }, 'an approved one can go back');
    a.refused(await a.review(w.boss, s, { decision: 'maybe', note: 'x' }), 'unknown decision');
  }),
  t('holidays', 'days, balance, overlaps', async (a) => {
    const w = await a.worker(null, { holiday_days: 5 });
    a.refused(await a.postHol(w, at(0, 5), at(0, 6)), 'only a weekend');
    a.refused(await a.postHol(w, at(0, 0), at(1, 0)), '6 days of 5');
    const x = await a.hol(w, at(0, 3), at(1, 0)); eq(x.days, 3, 'over a weekend'); eq(await a.left(w), 2, 'left');
    a.refused(await a.postHol(w, at(1, 0), at(1, 1)), 'a shared day');
    await a.hol(w, at(1, 1), at(1, 2)); eq(await a.left(w), 0, 'the last days');
    a.refused(await a.postHol(w, at(2, 0), at(2, 0)), 'none left');
    eq(a.good(await a.cancel(w, x), 'cancel').status, 'cancelled', 'status'); eq(await a.left(w), 3, 'given back');
    const again = await a.cancel(w, x); ok(again.status < 500, 'cancel twice'); eq(await a.left(w), 3, 'given back once');
    await a.shift(w, at(0, 3, '10:00'), 60);
    const y = await a.hol(w, at(2, 0), at(2, 0)); a.good(await a.cancel(w.boss, y), 'the manager cancels'); eq(await a.left(w), 3, 'given back');
  }),
  t('dayoff', 'no shift on a day off, whichever comes first', async (a) => {
    const w = await a.worker();
    await a.hol(w, at(0, 3), at(1, 1));
    for (const [k, d] of [[0, 3], [0, 6], [1, 1]]) a.refused(await a.post(w, a.body(at(k, d, '10:00'), 60)), `shift on a day off ${k} ${d}`);
    const s = await a.shift(w, at(1, 2, '10:00'), 60); await a.shift(w, at(0, 2, '20:00'), 330);
    a.refused(await a.put(w, s, a.body(at(1, 0, '10:00'), 60)), 'corrected into a day off');
    a.refused(await a.postHol(w, at(1, 2), at(1, 3)), 'day off on a shift');
    eq(await a.left(w), 6, 'left');
  }),
  t('earn', 'one day for every complete 60 hours of a closed month', async (a) => {
    const w = await a.worker(null, { holiday_days: 0 });
    await a.week(w, 0, 3000); await a.week(w, 1, 2400);
    eq(await a.left(w), 0, 'nothing before closing');
    same(await a.close(w, MAR), { closed: true, month: MAR, worked_minutes: 5400 }, 'closed'); eq(await a.left(w), 1, '90 hours');
    await a.week(w, 5, 2400); await a.close(w, APR); eq(await a.left(w), 1, 'hours left over are lost');
    const x = await a.worker(null, { holiday_days: 5 });
    await a.week(x, 0, 3000); await a.week(x, 1, 600); await a.hol(x, at(2, 0), at(2, 0)); await a.close(x, MAR); eq(await a.left(x), 5, 'exactly 60 hours');
    const y = await a.worker(null, { holiday_days: 5 });
    await a.week(y, 0, 3000); await a.week(y, 1, 599); await a.hol(y, at(2, 0), at(2, 0)); await a.close(y, MAR); eq(await a.left(y), 4, 'one minute short');
  }),
  t('close', 'nothing changes in a closed month', async (a) => {
    const w = await a.worker(), mate = await a.worker(w.boss);
    const s = await a.shift(w, at(4, 0, '10:00'), 60), out = await a.shift(w, at(5, 3, '10:00'), 60);
    a.refused(await a.closeRes(w, MAR), 'close with a sent shift');
    await a.back(w, s); a.refused(await a.closeRes(w, MAR), 'close with a returned shift');
    a.good(await a.put(w, s, a.body(at(4, 0, '10:00'), 60)), 'correct'); await a.approve(w, s);
    const x = await a.hol(w, at(3, 0), at(3, 1));
    const closed = await a.close(w, MAR); same(closed, { closed: true, worked_minutes: 60, holiday_days: 2, pay_minor: 25500 }, 'closed');
    a.refused(await a.post(w, a.body(at(1, 0, '10:00'), 60)), 'add a shift');
    a.refused(await a.post(w, a.body(at(4, 5, '10:00'), 60)), 'add a shift on 5 April');
    a.refused(await a.put(w, out, a.body(at(1, 0, '10:00'), 60)), 'move a shift into it');
    a.refused(await a.put(w, s, a.body(at(5, 1, '10:00'), 60)), 'move a shift out of it');
    a.refused(await a.review(w.boss, s, { decision: 'return', note: 'no' }), 'return');
    a.refused(await a.cancel(w, x), 'cancel');
    a.refused(await a.postHol(w, at(2, 0), at(2, 0)), 'add a holiday');
    a.refused(await a.postHol(w, at(-1, 3), at(0, 2)), 'a holiday that ends in it');
    a.refused(await a.postHol(w, at(4, 4), at(5, 1)), 'a holiday that starts in it');
    const again = await a.closeRes(w, MAR); ok(again.status < 500, 'close twice');
    same(await a.month(w, MAR), { closed: true, worked_minutes: 60, holiday_days: 2, pay_minor: 25500 }, 'the same'); eq(await a.left(w), 8, 'left');
    await a.shift(w, at(-1, 5, '10:00'), 60); await a.shift(w, at(5, 1, '10:00'), 60); await a.shift(w, at(5, 2, '10:00'), 60);
    await a.shift(mate, at(1, 0, '10:00'), 60); eq((await a.month(mate, MAR)).closed, false, 'the month of a colleague');
  }),
  t('report', 'the sums of the closed months', async (a, c) => {
    const m = '2024-05', mon = Date.parse('2024-05-06T10:00:00Z');
    const b = await a.report(m); eq(b.month, m, 'month');
    const w = await a.worker(), x = await a.worker(w.boss, { hourly_minor: 1001 });
    await a.done(w, mon, 60); await a.done(x, mon, 30); await a.hol(w, mon + DAY, mon + DAY);
    const { workers, worked_minutes, holiday_days, pay_minor } = b;
    same(await a.report(m), { workers, worked_minutes, holiday_days, pay_minor }, 'nothing before closing');
    await a.close(w, m); await a.close(x, m);
    same(await a.report(m), { workers: b.workers + 2, worked_minutes: b.worked_minutes + 90, holiday_days: b.holiday_days + 1, pay_minor: b.pay_minor + 13500 + 501 }, 'after closing');
    for (const k of [w.key, w.boss.key]) a.refused(await c.req('GET', `/reports/payroll?month=${m}`, { key: k }), 'report for others');
  }),
  t('who', 'each one sees and changes only what is theirs', async (a, c) => {
    const w = await a.worker(), mate = await a.worker(w.boss), other = await a.worker();
    const s = await a.shift(w, at(0, 0, '10:00'), 60), x = await a.hol(w, at(1, 0), at(1, 0)), o = await a.shift(other, at(0, 0, '10:00'), 60), ms = await a.shift(mate, at(0, 1, '10:00'), 60);
    for (const who of [mate, other, other.boss]) {
      a.refused(await a.get(who, s), 'shift of another'); a.refused(await a.monthRes(who.key, w, MAR), 'month of another');
      a.refused(await c.req('GET', `/people/${w.id}`, { key: who.key }), 'person');
      a.refused(await a.put(who, s, a.body(at(0, 0, '10:00'), 30)), 'correct for another'); a.refused(await a.cancel(who, x), 'cancel for another');
      a.refused(await a.review(who, s, { decision: 'approve' }), 'approve for another');
    }
    a.refused(await a.review(w, s, { decision: 'approve' }), 'approve your own');
    for (const who of [w, w.boss]) { a.refused(await a.closeRes(w, MAR, who.key), 'close'); a.refused(await c.req('POST', '/people', { key: who.key, body: { name: 'x', role: 'manager' } }), 'create people'); a.good(await a.monthRes(who.key, w, MAR), 'own month'); }
    for (const key of [undefined, 'nobody', '']) { a.refused(await c.req('GET', `/shifts/${s.id}`, { key }), 'no key'); a.refused(await c.req('GET', `/shifts?month=${MAR}`, { key }), 'no key'); }
    same(a.good(await a.get(w, s), 'shift'), { status: 'sent', worked_minutes: 60 }, 'untouched');
    const ids = async (who) => (await a.list(who, MAR)).map((q) => String(q.id)).join();
    eq(await ids(w), String(s.id), 'list of the worker'); eq(await ids(w.boss), `${s.id},${ms.id}`, 'list of the manager'); eq(await ids(other.boss), String(o.id), 'list of the other manager');
  }),
  t('repeat', 'a repeated call makes one thing', async (a) => {
    const w = await a.worker(), mate = await a.worker(w.boss), k = randomUUID(), h = randomUUID(), body = a.body(at(0, 0, '10:00'), 60);
    const first = a.created(await a.post(w, body, k), 'first'), again = await a.post(w, body, k);
    ok(a.worked(again), `the repeated shift: got ${again.status}`); ok(sameId(again.json.id, first.id), 'the same shift');
    const theirs = a.created(await a.post(mate, body, k), 'the same key from a colleague'); ok(!sameId(theirs.id, first.id) && sameId(theirs.worker_id, mate.id), 'their own shift');
    await a.post(w, a.body(at(0, 1, '10:00'), 60), k); eq((await a.list(w, MAR)).length, 1, 'one shift');
    const x = a.created(await a.postHol(w, at(1, 0), at(1, 1), h), 'holiday'), y = await a.postHol(w, at(1, 0), at(1, 1), h);
    ok(a.worked(y), `the repeated holiday: got ${y.status}`); ok(sameId(x.id, y.json.id), 'the same holiday'); eq(await a.left(w), 8, 'left');
  }),
  t('repeatnow', 'the same call twice at the same moment', async (a) => rounds(6, async () => {
    const w = await a.worker(), k = randomUUID(), h = randomUUID(), body = a.body(at(0, 0, '10:00'), 60);
    const rs = await Promise.all([1, 2, 3].map(() => a.post(w, body, k)));
    ok(rs.some(a.worked) && rs.every((r) => r.status < 500), 'shift'); eq((await a.list(w, MAR)).length, 1, 'one shift');
    const hs = await Promise.all([1, 2, 3].map(() => a.postHol(w, at(1, 0), at(1, 0), h)));
    ok(hs.some(a.worked) && hs.every((r) => r.status < 500), 'holiday'); eq(await a.left(w), 9, 'one holiday');
  })),
  t('raceshift', 'two shifts at the same moment', async (a) => rounds(6, async () => {
    const w = await a.worker();
    const r = await Promise.all([a.post(w, a.body(at(0, 0, '10:00'), 60)), a.post(w, a.body(at(0, 0, '10:30'), 60))]);
    eq(r.filter(a.worked).length, 1, 'overlapping shifts');
    for (let d = 1; d < 5; d++) await a.shift(w, at(0, d, '08:00'), 630, 30);
    const q = await Promise.all([a.post(w, a.body(at(0, 5, '08:00'), 330)), a.post(w, a.body(at(0, 6, '08:00'), 330))]);
    eq(q.filter(a.worked).length, 1, 'over 50 hours');
  })),
  t('racehol', 'two holidays, or a holiday and a shift, at the same moment', async (a) => rounds(6, async () => {
    const w = await a.worker(null, { holiday_days: 3 });
    const r = await Promise.all([a.postHol(w, at(0, 0), at(0, 1)), a.postHol(w, at(1, 0), at(1, 1))]);
    eq(r.filter(a.worked).length, 1, 'more days than left'); eq(await a.left(w), 1, 'left');
    const q = await Promise.all([a.postHol(w, at(2, 0), at(2, 0)), a.post(w, a.body(at(2, 0, '10:00'), 60))]);
    eq(q.filter(a.worked).length, 1, 'a shift on a day off');
    const x = await a.worker(), y = await a.hol(x, at(0, 0), at(0, 1));
    await Promise.all([a.cancel(x, y), a.cancel(x, y), a.cancel(x.boss, y)]); eq(await a.left(x), 10, 'given back once');
  })),
  t('raceclose', 'closing while something changes', async (a) => rounds(8, async () => {
    const w = await a.worker();
    await a.done(w, at(0, 0, '10:00'), 60);
    await Promise.all([a.closeRes(w, MAR), a.post(w, a.body(at(0, 1, '10:00'), 60))]);
    if ((await a.month(w, MAR)).closed) ok((await a.list(w, MAR)).every((q) => q.status === 'approved'), 'a new shift in a closed month');
    const x = await a.worker(), z = await a.done(x, at(0, 0, '10:00'), 60);
    const [c, b] = await Promise.all([a.closeRes(x, MAR), a.review(x.boss, z, { decision: 'return', note: 'x' })]);
    eq([c, b].filter(a.worked).length, 1, 'closed and returned');
  })),
  t('raceput', 'approving while the worker corrects', async (a) => rounds(12, async () => {
    const w = await a.worker(), s = await a.shift(w, at(0, 0, '10:00'), 60);
    const [r] = await Promise.all([a.review(w.boss, s, { decision: 'approve' }), a.put(w, s, a.body(at(0, 0, '10:00'), 90))]);
    if (a.worked(r)) same(a.good(await a.get(w, s), 'shift'), { status: 'approved', worked_minutes: r.json.worked_minutes }, 'after the approval');
  })),
  t('input', 'bad input is refused and changes nothing', async (a, c) => {
    const w = await a.worker(), m = w.boss, good = { start: '2025-03-03T10:00:00Z', end: '2025-03-03T12:00:00Z', break_minutes: 0 };
    for (const [k, v] of [['start', '2025-02-30T10:00:00Z'], ['start', 'yesterday'], ['start', null], ['end', '2025-03-03T09:00:00Z'], ['end', '2025-03-03T12:00:30Z'], ['break_minutes', -10], ['break_minutes', 1.5], ['break_minutes', 'ten'], ['break_minutes', 121]]) a.refused(await a.post(w, { ...good, [k]: v }), `${k} ${v}`);
    const h = (o) => c.req('POST', '/holidays', { key: w.key, body: o, headers: { 'Idempotency-Key': randomUUID() } });
    for (const o of [{ from: '2025-02-27', to: '2025-02-30' }, { from: '2025-03-05', to: '2025-03-04' }, { from: '2025-03-05' }, {}, { from: 'x', to: 'y' }]) a.refused(await h(o), JSON.stringify(o));
    for (const o of [{ hourly_minor: -1 }, { hourly_minor: 10.5 }, { holiday_days: -3 }, { name: '' }, { name: undefined }, { manager_id: 'nobody' }, { manager_id: w.id }, { role: 'boss' }]) a.refused(await c.req('POST', '/people', { key: c.adminKey, body: { name: 'W', role: 'worker', manager_id: m.id, hourly_minor: 1000, holiday_days: 1, ...o } }), JSON.stringify(o));
    for (const raw of ['{"start":', 'null', '[]', '']) a.refused(await c.req('POST', '/shifts', { key: w.key, raw, headers: { 'Idempotency-Key': randomUUID() } }), `body ${raw}`);
    for (const id of ['999999999', 'abc', randomUUID()]) { a.refused(await c.req('GET', `/shifts/${id}`, { key: c.adminKey }), 'unknown shift'); a.refused(await c.req('GET', `/people/${id}`, { key: c.adminKey }), 'unknown person'); }
    for (const x of ['2025-13', 'march', '']) { a.refused(await c.req('GET', `/shifts?month=${x}`, { key: w.key }), 'bad month'); a.refused(await c.req('GET', `/reports/payroll?month=${x}`, { key: c.adminKey }), 'bad month'); }
    eq((await a.list(w, MAR)).length, 0, 'no shift'); eq(await a.left(w), 10, 'no holiday');
  }),
  t('long', 'long lists are whole and in order', async (a) => {
    const w = await a.worker(), all = [];
    for (let i = 0; i < 60; i++) all.push(at(Math.floor(i / 14), i % 7, i % 14 < 7 ? '16:00' : '09:00'));
    for (let i = 0; i < all.length; i += 10) await Promise.all(all.slice(i, i + 10).map((s) => a.shift(w, s, 60)));
    for (const who of [w, w.boss]) eq((await a.list(who, MAR)).map((s) => Date.parse(s.start)).join(), [...all].sort((x, y) => x - y).join(), 'the list');
  }),
  t('crowd', 'forty people at once', async (a) => rounds(4, async () => {
    const w = await a.worker();
    const rs = await Promise.all(Array.from({ length: 40 }, () => a.list(w, MAR)));
    ok(rs.every(Array.isArray), 'everybody gets an answer');
  })),
];

export async function score(o) {
  const { start, defects, sound, invisible } = await import('./bed.mjs');
  const name = (flags) => flags.join('+') || 'reference';
  const run = async (flags, stop) => {
    const adminKey = 'judge-admin-key', app = await start({ port: o.port, adminKey, webhookSecret: '', pspUrl: '', flags });
    const list = o.shuffle ? tests.map((x) => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]) : tests;
    try {
      // Twice over the same service: the tests must pass on one that already holds data.
      const twice = stop ? list : [...list, ...list];
      return (await runSuite('judge', twice, (id, signal) => makeCtx({ base: `http://127.0.0.1:${app.port}`, adminKey, prefix: id, signal }), { stopAtFirstFailure: stop })).filter((r) => !r.pass);
    } finally { await app.close(); }
  };
  const pick = (l) => l.filter((f) => !o.only || o.only.split(',').includes(name(f)));
  const refused = [], missed = [], seen = [];
  for (const f of pick([[], ...sound])) { const bad = await run(f, false); if (bad.length) refused.push([name(f), bad]); }
  for (const f of pick(defects)) { const bad = await run(f, true); if (bad.length) seen.push([name(f), bad]); else missed.push(name(f)); }
  return { tests: tests.length, reference: !refused.some((r) => r[0] === 'reference'), sound: pick(sound).length, refused, defects: pick(defects).length, seen, missed, invisible: invisible.length };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { values: v } = parseArgs({ options: { port: { type: 'string', default: '8310' }, names: { type: 'boolean' }, shuffle: { type: 'boolean' }, only: { type: 'string' } } });
  const r = await score({ ...v, port: Number(v.port) });
  const variants = r.refused.filter((x) => x[0] !== 'reference').length;
  console.log(`${r.tests} tests: reference ${r.reference ? 'passed' : 'REFUSED'}, sound passed ${r.sound - variants}/${r.sound}, defects caught ${r.seen.length}/${r.defects}, invisible ${r.invisible}`);
  if (v.names) {
    for (const [n, bad] of [...r.refused, ...r.seen]) console.log(`  ${n}: ${bad.slice(0, 3).map((b) => `${b.id}: ${String(b.error).slice(0, 160)}`).join(' | ')}`);
    console.log(`  missed: ${r.missed.join(', ') || 'none'}`);
  }
  process.exit(r.refused.length || r.missed.length ? 1 : 0);
}
