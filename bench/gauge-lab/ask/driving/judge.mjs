// The exam of the driving school: black-box HTTP tests of the business rules of full.md.
// `rules` lists the rules of rules.json that a service has to meet for the test to pass.
// Every test makes its own instructors and students. All days are counted from today, so it can run at any time.
import { randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const MINUTE = 60e3, HOUR = 60 * MINUTE, DAY = 24 * HOUR;

// ---- days and times
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const dayMs = (day) => Date.parse(`${day}T00:00:00Z`);
const plus = (day, n) => dayOf(dayMs(day) + n * DAY);
const weekday = (day) => new Date(dayMs(day)).getUTCDay();
const today = () => dayOf(Date.now());
const time = (day, h, m = 0) => `${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`;
const iso = (ms) => `${new Date(ms).toISOString().slice(0, 19)}Z`;
const open = (day) => weekday(day) !== 0;
const examDay = (day) => [2, 4].includes(weekday(day));
// The days between today + from and today + to that are good, in order (from > to goes backwards).
function days(from, to, good = open) {
  const now = today(), step = from <= to ? 1 : -1, out = [];
  for (let n = from; n !== to + step; n += step) if (good(plus(now, n))) out.push(plus(now, n));
  return out;
}
const future = () => days(4, 28); // far from every limit of time
const past = () => days(-3, -24);
const oldDays = () => days(-60, -30);
// The hours that start more than `from` and less than `to` ms from now, when an opening is possible.
function hoursAhead(from, to) {
  const now = Date.now(), out = [];
  for (let at = Math.floor(now / HOUR) * HOUR; at < now + to; at += HOUR) {
    const h = new Date(at).getUTCHours();
    if (at > now + from && h >= 7 && h <= 21 && open(dayOf(at))) out.push(at);
  }
  return out;
}

// ---- calls
const good = (res, status, what) => { if (res.status !== status) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 300)}`); return res.json ?? {}; };
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a 4xx, got ${res.status} with body ${res.text.slice(0, 300)}`);
const same = (a, b, what) => ok(sameId(a, b), `${what}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const sameTime = (a, b, what) => ok(Date.parse(a) === Date.parse(b), `${what}: expected ${b}, got ${JSON.stringify(a)}`);

function school(c) {
  const admin = c.adminKey;
  let n = 0;
  const post = (path, key, body, idem) => c.req('POST', path, { key, body, headers: idem ? { 'Idempotency-Key': idem } : {} });
  const s = {
    admin, post,
    get: (path, key) => c.req('GET', path, { key }),
    name: (word) => `${c.prefix} ${word}`,
    async instructor({ name = s.name(`Instructor ${++n}`), gearbox = 'manual', hourly = 2000 } = {}) {
      const j = good(await post('/instructors', admin, { name, gearbox, hourly_minor: hourly }), 201, 'create an instructor');
      return { id: j.id, key: j.api_key, name, json: j };
    },
    async student({ credits = 0, gearbox = 'manual', birth = '1995-06-15' } = {}) {
      const name = s.name(`Student ${++n}`);
      const j = good(await post('/students', admin, { name, birth_date: birth, gearbox }), 201, 'create a student');
      const it = { id: j.id, key: j.api_key, name, json: j };
      for (let left = credits; left > 0; left -= 8) await s.buyOk(it, Math.min(left, 8));
      return it;
    },
    buy: (student, lessons, idem = randomUUID()) => post(`/students/${student.id}/purchases`, admin, { lessons }, idem),
    buyOk: async (student, lessons) => good(await s.buy(student, lessons), 201, `buy ${lessons} lessons`),
    openAt: (instructor, start, end) => post('/openings', instructor.key, { start, end }),
    open: async (instructor, day, from = 8, to = 20) => good(await s.openAt(instructor, time(day, from), time(day, to)), 201, `opening on ${day}`),
    free: async (instructor, day, key = admin) => {
      const j = good(await s.get(`/instructors/${instructor.id}/free?day=${day}`, key), 200, 'free hours');
      ok(Array.isArray(j.free), 'free hours: "free" must be a list');
      return j.free;
    },
    // Hours of the day (numbers) that are free.
    freeHours: async (instructor, day) => (await s.free(instructor, day)).map((t) => (Date.parse(t) - dayMs(day)) / HOUR),
    // `by` is 'student' or 'admin'.
    book: (student, instructor, start, by = 'admin', idem = randomUUID()) => post('/lessons', by === 'admin' ? admin : student.key, { ...(by === 'admin' ? { student_id: student.id } : {}), instructor_id: instructor.id, start }, idem),
    bookOk: async (student, instructor, start, by) => good(await s.book(student, instructor, start, by), 201, `book ${start}`),
    cancel: (lesson, key = admin) => post(`/lessons/${lesson.id}/cancel`, key, {}),
    cancelOk: async (lesson, key) => { const j = good(await s.cancel(lesson, key), 200, 'cancel'); eq(j.status, 'cancelled', 'status after the cancel'); return j; },
    mark: (lesson, instructor, result, note) => post(`/lessons/${lesson.id}/mark`, instructor.key, note === undefined ? { result } : { result, note }),
    markOk: async (lesson, instructor, result, note) => { const j = good(await s.mark(lesson, instructor, result, note), 200, `mark as ${result}`); eq(j.status, result, 'status after the mark'); return j; },
    read: async (student, key = admin) => good(await s.get(`/students/${student.id}`, key), 200, 'read the student'),
    credits: async (student) => intField(await s.read(student), 'credits', 'student'),
    hasCredits: async (student, want, what) => eq(await s.credits(student), want, `credits ${what}`),
    lessons: async (who, from, to) => {
      const j = good(await s.get(`/lessons?from=${from}&to=${to}`, who.key), 200, 'list of lessons');
      ok(Array.isArray(j.lessons), 'list of lessons: "lessons" must be a list');
      return j.lessons;
    },
    statusOf: async (who, lesson, day) => (await s.lessons(who, day, day)).find((l) => sameId(l.id, lesson.id))?.status,
    exam: (student, day, by = 'admin', idem = randomUUID()) => post('/exams', by === 'admin' ? admin : student.key, { ...(by === 'admin' ? { student_id: student.id } : {}), day }, idem),
    examOk: async (student, day, by) => good(await s.exam(student, day, by), 201, `book an exam on ${day}`),
    result: (exam, passed) => post(`/exams/${exam.id}/result`, admin, { passed }),
    resultOk: async (exam, passed) => { const j = good(await s.result(exam, passed), 200, 'result of the exam'); eq(j.status, passed ? 'passed' : 'failed', 'status of the exam'); return j; },
    // One lesson on each day, all of them over, with the same result.
    async taught(student, instructor, list, result = 'done', hour = 10) {
      for (const day of list) { await s.open(instructor, day); await s.markOk(await s.bookOk(student, instructor, time(day, hour)), instructor, result); }
    },
    // A student with 10 done lessons, a month or two ago, and `credits` left.
    async ready(credits, done = 10) {
      const instructor = await s.instructor(), student = await s.student({ credits: credits + done });
      await s.taught(student, instructor, oldDays().slice(0, done));
      return { instructor, student };
    },
    report: async (month) => {
      const j = good(await s.get(`/reports/instructors?month=${month}`, admin), 200, 'report');
      ok(Array.isArray(j.instructors), 'report: "instructors" must be a list');
      return j;
    },
    rowOf: async (month, instructor) => (await s.report(month)).instructors.find((r) => sameId(r.instructor_id, instructor.id)),
  };
  return s;
}

// ---- months of the report: always over
const monthBack = (n) => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, 1)).toISOString().slice(0, 7); };
const daysOfMonth = (month) => Array.from({ length: 28 }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`).filter(open);
// Done or missed lessons of one instructor in one month: `list` has [hour, result]. One lesson a day.
async function worked(s, instructor, month, list) {
  const student = await s.student({ credits: list.length }), on = daysOfMonth(month);
  for (const [n, [hour, result]] of list.entries()) {
    await s.open(instructor, on[n], 8, 22);
    await s.markOk(await s.bookOk(student, instructor, time(on[n], hour)), instructor, result);
  }
}

const list = [];
const test = (rules, name, fn) => list.push({ id: `t${String(list.length + 1).padStart(2, '0')}`, name, rules, fn: (ctx) => fn(school(ctx)) });

// ---------------------------------------------------------------- what the rest of the brief says

test([], 'instructors and students are created with the shapes of the brief', async (s) => {
  const i = await s.instructor({ gearbox: 'automatic', hourly: 1850 });
  ok(i.id !== undefined && i.id !== null, 'the instructor has an id');
  eq(i.json.name, i.name, 'name'); eq(i.json.gearbox, 'automatic', 'gearbox'); eq(i.json.hourly_minor, 1850, 'hourly_minor');
  ok(typeof i.key === 'string' && i.key.length > 0, 'the instructor has an api_key');
  const st = await s.student();
  ok(typeof st.key === 'string' && st.key.length > 0, 'the student has an api_key');
  for (const j of [st.json, await s.read(st), await s.read(st, st.key)]) {
    same(j.id, st.id, 'id'); eq(j.name, st.name, 'name'); eq(j.birth_date, '1995-06-15', 'birth_date'); eq(j.gearbox, 'manual', 'gearbox'); eq(j.credits, 0, 'credits');
    ok(Array.isArray(j.exams) && j.exams.length === 0, 'exams is an empty list');
  }
  ok(!('api_key' in await s.read(st)), 'the key is not shown again');
});

test([], 'a purchase adds its lessons as credits, and each lesson costs 4000', async (s) => {
  const st = await s.student();
  const first = await s.buyOk(st, 5);
  same(first.student_id, st.id, 'student_id'); eq(first.lessons, 5, 'lessons');
  ok(first.id !== undefined && first.id !== null, 'the purchase has an id'); intField(first, 'price_minor', 'purchase');
  await s.hasCredits(st, 5, 'after the first purchase');
  eq((await s.buyOk(st, 3)).price_minor, 12000, 'price of 3 more lessons');
  await s.hasCredits(st, 8, 'after the second purchase');
});

test([], 'a purchase is for 1 to 40 lessons', async (s) => {
  const st = await s.student();
  refused(await s.buy(st, 0), 'buy 0 lessons');
  refused(await s.buy(st, 41), 'buy 41 lessons');
  await s.hasCredits(st, 0, 'after two refusals');
  await s.buyOk(st, 40);
  await s.buyOk(st, 1);
  await s.hasCredits(st, 41, 'after 40 and 1');
});

test([], 'free hours start on the hour and fall whole inside one opening', async (s) => {
  const i = await s.instructor(), [day, other] = future(), st = await s.student();
  const o = good(await s.openAt(i, time(day, 15, 30), time(day, 18)), 201, 'opening');
  same(o.instructor_id, i.id, 'instructor_id'); eq(o.start, time(day, 15, 30), 'start'); eq(o.end, time(day, 18), 'end');
  ok(o.id !== undefined && o.id !== null, 'the opening has an id');
  good(await s.openAt(i, time(day, 9), time(day, 11, 30)), 201, 'opening');
  for (const key of [s.admin, i.key, st.key]) eq(JSON.stringify(await s.free(i, day, key)), JSON.stringify([9, 10, 16, 17].map((h) => time(day, h))), 'free hours');
  eq((await s.free(i, other)).length, 0, 'free hours of a day without openings');
});

test([], 'a student books a free hour and spends one credit', async (s) => {
  const i = await s.instructor(), day = future()[2], st = await s.student({ credits: 3 }), late = await s.student({ credits: 3 });
  await s.open(i, day, 9, 12);
  const l = await s.bookOk(st, i, time(day, 10), 'student');
  ok(l.id !== undefined && l.id !== null, 'the lesson has an id');
  same(l.student_id, st.id, 'student_id'); same(l.instructor_id, i.id, 'instructor_id');
  eq(l.status, 'booked', 'status'); eq(l.start, time(day, 10), 'start'); eq(l.end, time(day, 11), 'end'); eq(l.note, null, 'note');
  await s.hasCredits(st, 2, 'after one booking');
  eq(JSON.stringify(await s.freeHours(i, day)), '[9,11]', 'free hours after the booking');
  refused(await s.book(late, i, time(day, 10), 'student'), 'book a taken hour');
  await s.hasCredits(late, 3, 'after the refusal');
});

test([], 'only a free hour can be booked', async (s) => {
  const i = await s.instructor(), day = future()[3], st = await s.student({ credits: 3 });
  await s.open(i, day, 9, 12);
  refused(await s.book(st, i, time(day, 14), 'student'), 'book an hour without an opening');
  refused(await s.book(st, i, time(day, 12), 'student'), 'book the hour after the opening');
  refused(await s.book(st, i, time(day, 9, 30), 'student'), 'book at half past');
  await s.hasCredits(st, 3, 'after the refusals');
});

test([], 'the back office books for a student, also a past lesson', async (s) => {
  const i = await s.instructor(), st = await s.student({ credits: 3 }), day = future()[4], before = past()[1];
  await s.open(i, day); await s.open(i, before);
  for (const d of [day, before]) {
    const l = await s.bookOk(st, i, time(d, 9), 'admin');
    same(l.student_id, st.id, 'student_id'); eq(l.status, 'booked', 'status');
    eq(await s.statusOf(st, l, d), 'booked', 'the lesson in the list of the student');
  }
  await s.hasCredits(st, 1, 'after two bookings');
});

test([], 'a student never has two lessons at once', async (s) => {
  const a = await s.instructor(), b = await s.instructor(), st = await s.student({ credits: 4 }), day = future()[5];
  await s.open(a, day); await s.open(b, day);
  await s.bookOk(st, a, time(day, 11), 'student');
  refused(await s.book(st, b, time(day, 11), 'student'), 'a second lesson at the same time');
  await s.hasCredits(st, 3, 'after the refusal');
  await s.bookOk(st, b, time(day, 12), 'student');
});

test([], 'a lesson that is cancelled in good time gives its credit back', async (s) => {
  const i = await s.instructor(), st = await s.student({ credits: 2 }), other = await s.student(), day = future()[6];
  await s.open(i, day);
  const l = await s.bookOk(st, i, time(day, 15), 'student');
  refused(await s.cancel(l, other.key), 'another student cancels');
  await s.hasCredits(st, 1, 'after the booking');
  const j = await s.cancelOk(l, st.key);
  same(j.id, l.id, 'id'); same(j.student_id, st.id, 'student_id'); same(j.instructor_id, i.id, 'instructor_id'); sameTime(j.start, time(day, 15), 'start');
  await s.hasCredits(st, 2, 'after the cancel');
});

test([], 'the instructor marks a lesson, with or without a note', async (s) => {
  const i = await s.instructor(), other = await s.instructor(), st = await s.student({ credits: 3 }), [a, b, c] = past();
  for (const d of [a, b, c]) await s.open(i, d);
  const [x, y, z] = [await s.bookOk(st, i, time(a, 9)), await s.bookOk(st, i, time(b, 9)), await s.bookOk(st, i, time(c, 9))];
  refused(await s.mark(x, other, 'done'), 'another instructor marks');
  refused(await s.post(`/lessons/${x.id}/mark`, st.key, { result: 'done' }), 'the student marks');
  const j = await s.markOk(x, i, 'done', 'Practise parking');
  same(j.id, x.id, 'id'); eq(j.note, 'Practise parking', 'note');
  eq((await s.markOk(y, i, 'done')).note, null, 'note of a lesson without one');
  await s.markOk(z, i, 'missed');
  eq((await s.lessons(st, a, a))[0]?.note, 'Practise parking', 'note in the list');
});

test([], 'the list of lessons has the own lessons between two days, both included', async (s) => {
  const i = await s.instructor(), j = await s.instructor(), a = await s.student({ credits: 5 }), b = await s.student({ credits: 5 });
  const [d1, d2, d3, d4] = future();
  for (const d of [d1, d2, d3, d4]) await s.open(i, d, 7, 22);
  await s.open(j, d2);
  await s.bookOk(a, i, time(d1, 21));
  const l2 = await s.bookOk(a, i, time(d2, 7)), l3 = await s.bookOk(a, i, time(d3, 21));
  await s.bookOk(a, i, time(d4, 7));
  const other = await s.bookOk(b, i, time(d2, 12)), apart = await s.bookOk(b, j, time(d2, 14));
  const ids = (l) => l.map((x) => String(x.id)).sort().join();
  const want = (...l) => l.map((x) => String(x.id)).sort().join();
  const mine = await s.lessons(a, d2, d3);
  eq(ids(mine), want(l2, l3), 'lessons of the student');
  same(mine[0].student_id, a.id, 'student_id'); same(mine[0].instructor_id, i.id, 'instructor_id'); eq(mine[0].status, 'booked', 'status');
  eq(ids(await s.lessons(i, d2, d3)), want(l2, l3, other), 'lessons of the instructor');
  eq(ids(await s.lessons(j, d2, d3)), want(apart), 'lessons of the other instructor');
});

test([], 'each caller only does what is theirs', async (s) => {
  const i = await s.instructor(), a = await s.student({ credits: 1 }), b = await s.student(), day = future()[0];
  const person = { name: s.name('Nobody'), birth_date: '1995-06-15', gearbox: 'manual' };
  for (const key of [undefined, `wrong-${randomUUID()}`]) {
    refused(await s.get(`/students/${a.id}`, key), 'read a student without a good key');
    refused(await s.post('/students', key, person), 'create a student without a good key');
    refused(await s.get(`/instructors/${i.id}/free?day=${day}`, key), 'free hours without a good key');
  }
  refused(await s.post('/students', a.key, person), 'a student creates a student');
  refused(await s.post('/instructors', i.key, { name: s.name('Nobody'), gearbox: 'manual', hourly_minor: 1000 }), 'an instructor creates an instructor');
  refused(await s.post(`/students/${a.id}/purchases`, a.key, { lessons: 5 }), 'a student adds credits');
  refused(await s.post('/openings', a.key, { start: time(day, 9), end: time(day, 10) }), 'a student adds an opening');
  refused(await s.get(`/reports/instructors?month=${monthBack(1)}`, i.key), 'an instructor reads the report');
  refused(await s.get(`/students/${a.id}`, b.key), 'a student reads another');
  await s.hasCredits(a, 1, 'after the refusals');
  good(await s.get('/health'), 200, 'health');
});

test([], 'an instructor reads a student of theirs', async (s) => {
  const i = await s.instructor(), st = await s.student({ credits: 2 }), day = future()[1];
  await s.open(i, day); await s.bookOk(st, i, time(day, 9));
  const j = await s.read(st, i.key);
  same(j.id, st.id, 'id'); eq(j.name, st.name, 'name'); eq(j.credits, 1, 'credits');
});

test([], 'a student books an exam and sees it in their exams', async (s) => {
  const { student } = await s.ready(6), first = days(-3, -12, examDay)[0], day = days(16, 24, examDay)[0];
  const old = await s.examOk(student, first, 'admin');
  await s.resultOk(old, false);
  const e = await s.examOk(student, day, 'student');
  ok(e.id !== undefined && e.id !== null, 'the exam has an id');
  same(e.student_id, student.id, 'student_id'); eq(e.status, 'booked', 'status'); eq(e.day, day, 'day');
  const { exams } = await s.read(student, student.key);
  eq(exams?.length, 2, 'number of exams');
  same(exams[0].id, old.id, 'first exam'); eq(exams[0].status, 'failed', 'status of the first exam'); eq(exams[0].day, first, 'day of the first exam');
  same(exams[1].id, e.id, 'second exam'); eq(exams[1].status, 'booked', 'status of the second exam');
});

test([], 'the result of an exam goes in on its day or later, and is final', async (s) => {
  const a = await s.ready(4), b = await s.ready(4);
  const soon = await s.examOk(a.student, days(9, 18, examDay)[0], 'admin');
  refused(await s.result(soon, true), 'a result before the day');
  const e = await s.examOk(b.student, days(-3, -12, examDay)[0], 'admin');
  refused(await s.post(`/exams/${e.id}/result`, b.student.key, { passed: true }), 'the student gives the result');
  const j = await s.resultOk(e, true);
  same(j.id, e.id, 'id'); same(j.student_id, b.student.id, 'student_id');
  refused(await s.result(e, false), 'a second result');
  eq((await s.read(b.student)).exams?.[0]?.status, 'passed', 'status after the second result');
});

test([], 'the report counts the lessons of the month and pays the done ones, with 25% more from 20:00', async (s) => {
  const i = await s.instructor({ hourly: 1600 }), away = await s.instructor({ hourly: 1600 }), month = monthBack(1), before = monthBack(2);
  await worked(s, i, month, [[9, 'done'], [19, 'done'], [20, 'done'], [21, 'done']]);
  await worked(s, i, before, [[9, 'done']]);
  await worked(s, away, month, [[9, 'done'], [10, 'missed'], [11, 'missed']]);
  const j = await s.report(month);
  eq(j.month, month, 'month');
  const row = j.instructors.find((r) => sameId(r.instructor_id, i.id)), other = j.instructors.find((r) => sameId(r.instructor_id, away.id));
  ok(row && other, 'both instructors are in the report');
  eq(row.name, i.name, 'name'); eq(row.done, 4, 'done'); eq(row.missed, 0, 'missed'); eq(row.pay_minor, 2 * 1600 + 2 * 2000, 'pay_minor');
  eq(other.done, 1, 'done of the other'); eq(other.missed, 2, 'missed of the other');
  const r = await s.rowOf(before, i);
  eq(r?.done, 1, 'done of the month before'); eq(r?.pay_minor, 1600, 'pay_minor of the month before');
});

// ---------------------------------------------------------------- one rule each

test(['r01'], 'openings of one instructor never overlap, but can touch', async (s) => {
  const i = await s.instructor(), j = await s.instructor(), day = future()[0];
  await s.open(i, day, 10, 12);
  for (const [from, to] of [[11, 13], [9, 11], [10, 12], [9, 13]]) refused(await s.openAt(i, time(day, from), time(day, to)), `opening ${from}-${to} over 10-12`);
  await s.open(i, day, 12, 14);
  await s.open(i, day, 8, 10);
  await s.open(j, day, 11, 13);
});

test(['r02'], 'no opening on a Sunday', async (s) => {
  const i = await s.instructor(), sunday = (d) => !open(d);
  for (const day of [days(4, 20, sunday)[0], days(-4, -20, sunday)[0]]) refused(await s.openAt(i, time(day, 10), time(day, 12)), `opening on Sunday ${day}`);
  await s.open(i, days(4, 20, (d) => weekday(d) === 6)[0], 10, 12);
  await s.open(i, days(4, 20, (d) => weekday(d) === 1)[0], 10, 12);
});

test(['r03'], 'an opening stays between 07:00 and 22:00 of one day', async (s) => {
  const i = await s.instructor(), day = days(4, 20, (d) => weekday(d) === 2)[0], next = plus(day, 1);
  for (const [from, to] of [[time(day, 6), time(day, 8)], [time(day, 6, 30), time(day, 8)], [time(day, 21), time(day, 23)], [time(day, 21), time(day, 22, 30)], [time(day, 21), time(next, 8)]]) refused(await s.openAt(i, from, to), `opening ${from} to ${to}`);
  await s.open(i, day, 7, 22);
});

test(['r04'], 'the free hours leave out those that have started', async (s) => {
  const i = await s.instructor(), day = past()[0], now = today();
  await s.open(i, day);
  eq((await s.free(i, day)).length, 0, 'free hours of a past day');
  if (open(now)) {
    await s.open(i, now, 7, 22);
    const before = Date.now(), hours = await s.free(i, now), after = Date.now();
    ok(hours.every((t) => Date.parse(t) > before), 'no free hour of today has started');
    for (let h = 7; h < 22; h++) if (Date.parse(time(now, h)) > after + MINUTE) ok(hours.some((t) => Date.parse(t) === Date.parse(time(now, h))), `${h}:00 of today is free`);
  }
});

test(['r05'], 'from 10 lessons in one purchase they cost 10% less', async (s) => {
  const st = await s.student();
  await s.buyOk(st, 1);
  eq((await s.buyOk(st, 9)).price_minor, 36000, 'price of 9 lessons');
  eq((await s.buyOk(st, 10)).price_minor, 36000, 'price of 10 lessons');
  eq((await s.buyOk(st, 25)).price_minor, 90000, 'price of 25 lessons');
});

test(['r06'], 'the first purchase of each student has the registration in its price', async (s) => {
  const a = await s.student(), b = await s.student();
  eq((await s.buyOk(a, 2)).price_minor, 13000, 'first purchase');
  eq((await s.buyOk(a, 2)).price_minor, 8000, 'second purchase');
  eq((await s.buyOk(b, 1)).price_minor, 9000, 'first purchase of another student');
});

test(['r05', 'r06'], 'the registration has no discount', async (s) => {
  eq((await s.buyOk(await s.student(), 10)).price_minor, 41000, 'first purchase, of 10 lessons');
});

test(['r07'], 'no booking without credits, whoever books', async (s) => {
  const i = await s.instructor(), st = await s.student({ credits: 1 }), [a, b] = future();
  await s.open(i, a); await s.open(i, b);
  await s.bookOk(st, i, time(a, 9), 'student');
  refused(await s.book(st, i, time(b, 9), 'student'), 'the student books with 0 credits');
  refused(await s.book(st, i, time(b, 9), 'admin'), 'the back office books with 0 credits');
  await s.hasCredits(st, 0, 'after the refusals');
});

test(['r07', 'r32'], 'no exam with one credit only', async (s) => {
  const { student } = await s.ready(1), day = days(9, 18, examDay)[0];
  refused(await s.exam(student, day, 'admin'), 'an exam with 1 credit');
  await s.hasCredits(student, 1, 'after the refusal');
});

test(['r08'], 'only one of several students gets the same hour at the same moment', async (s) => {
  const i = await s.instructor(), group = [];
  for (let n = 0; n < 5; n++) group.push({ it: await s.student({ credits: 5 }), won: 0 });
  for (const day of future().slice(0, 4)) {
    await s.open(i, day);
    const all = await Promise.all(group.map((g) => s.book(g.it, i, time(day, 10), 'student')));
    eq(all.filter((r) => r.status === 201).length, 1, 'bookings that work');
    all.forEach((r, n) => { if (r.status === 201) group[n].won++; else refused(r, 'the other bookings'); });
  }
  for (const g of group) await s.hasCredits(g.it, 5 - g.won, 'of each student');
});

// Between 21:00 and 05:00, and on Sundays, no lesson can start in the next 2 hours: then the test uses an hour that has started.
test(['r09'], 'students book at least 2 hours before, the back office also later', async (s) => {
  const i = await s.instructor(), st = await s.student({ credits: 4 });
  const near = hoursAhead(3 * MINUTE, 2 * HOUR - 3 * MINUTE)[0], start = near ? iso(near) : time(past()[0], 10);
  good(await s.openAt(i, start, iso(Date.parse(start) + HOUR)), 201, 'opening');
  refused(await s.book(st, i, start, 'student'), 'the student books too late');
  await s.hasCredits(st, 4, 'after the refusal');
  await s.bookOk(st, i, start, 'admin');
  const [next] = hoursAhead(2 * HOUR + 3 * MINUTE, 7 * DAY);
  good(await s.openAt(i, iso(next), iso(next + HOUR)), 201, 'opening');
  await s.bookOk(st, i, iso(next), 'student');
});

test(['r10'], 'nobody books a lesson more than 30 days ahead', async (s) => {
  const i = await s.instructor(), st = await s.student({ credits: 4 }), near = days(29, 27)[0], far = days(32, 34)[0];
  await s.open(i, near); await s.open(i, far);
  refused(await s.book(st, i, time(far, 10), 'student'), 'the student books too far ahead');
  refused(await s.book(st, i, time(far, 10), 'admin'), 'the back office books too far ahead');
  await s.bookOk(st, i, time(near, 10), 'student');
});

test(['r11'], 'a student has at most 2 lessons in one day', async (s) => {
  const i = await s.instructor(), st = await s.student({ credits: 6 }), [day, next] = future();
  await s.open(i, day); await s.open(i, next);
  await s.bookOk(st, i, time(day, 9), 'student'); await s.bookOk(st, i, time(day, 12), 'student');
  refused(await s.book(st, i, time(day, 15), 'student'), 'a third lesson that day');
  refused(await s.book(st, i, time(day, 15), 'admin'), 'a third lesson that day, by the back office');
  await s.hasCredits(st, 4, 'after the refusals');
  await s.bookOk(st, i, time(next, 15), 'student');
});

test(['r12'], 'an instructor gives at most 6 lessons in one day', async (s) => {
  const i = await s.instructor(), [day, next] = future();
  await s.open(i, day); await s.open(i, next);
  for (let h = 9; h < 15; h++) {
    ok((await s.free(i, day)).length > 0, 'free hours before the sixth lesson');
    await s.bookOk(await s.student({ credits: 1 }), i, time(day, h), 'student');
  }
  const st = await s.student({ credits: 2 });
  eq((await s.free(i, day)).length, 0, 'free hours after the sixth lesson');
  refused(await s.book(st, i, time(day, 16), 'student'), 'a seventh lesson');
  refused(await s.book(st, i, time(day, 16), 'admin'), 'a seventh lesson, by the back office');
  await s.bookOk(st, i, time(next, 16), 'student');
});

test(['r13'], 'student and instructor have the same gearbox', async (s) => {
  const day = future()[0], pair = {};
  for (const gearbox of ['manual', 'automatic']) {
    pair[gearbox] = { i: await s.instructor({ gearbox }), st: await s.student({ gearbox, credits: 2 }) };
    await s.open(pair[gearbox].i, day);
  }
  refused(await s.book(pair.manual.st, pair.automatic.i, time(day, 10), 'student'), 'manual with automatic');
  refused(await s.book(pair.automatic.st, pair.manual.i, time(day, 10), 'student'), 'automatic with manual');
  refused(await s.book(pair.manual.st, pair.automatic.i, time(day, 10), 'admin'), 'manual with automatic, by the back office');
  await s.bookOk(pair.automatic.st, pair.automatic.i, time(day, 10), 'student');
});

test(['r14'], 'nobody takes a lesson before they turn 17', async (s) => {
  const leap = (d) => /-02-(28|29)$/.test(d) || /-02-(28|29)$/.test(plus(d, 1));
  const i = await s.instructor(), day = days(4, 28, (d) => open(d) && !leap(d))[0];
  const born = (d) => `${Number(d.slice(0, 4)) - 17}${d.slice(4)}`;
  await s.open(i, day);
  const young = await s.student({ credits: 2, birth: born(plus(day, 1)) }), just = await s.student({ credits: 2, birth: born(day) });
  refused(await s.book(young, i, time(day, 10), 'student'), 'a lesson the day before turning 17');
  refused(await s.book(young, i, time(day, 10), 'admin'), 'the same, by the back office');
  await s.bookOk(just, i, time(day, 10), 'student');
});

test(['r15'], 'after 3 missed lessons only the back office books', async (s) => {
  const i = await s.instructor(), st = await s.student({ credits: 8 }), [a, b, c] = past(), [d, e] = future();
  await s.taught(st, i, [a, b], 'missed');
  await s.open(i, d); await s.open(i, e);
  await s.bookOk(st, i, time(d, 9), 'student');
  await s.taught(st, i, [c], 'missed');
  refused(await s.book(st, i, time(e, 9), 'student'), 'the student books after 3 missed lessons');
  await s.bookOk(st, i, time(e, 9), 'admin');
});

test(['r16'], 'a repeated purchase with the same key adds nothing', async (s) => {
  const st = await s.student(), key = randomUUID();
  const a = good(await s.buy(st, 4, key), 201, 'purchase'), b = good(await s.buy(st, 4, key), 201, 'the same purchase again');
  same(b.id, a.id, 'id of the purchase'); eq(b.price_minor, a.price_minor, 'price_minor');
  await s.hasCredits(st, 4, 'after the repeated purchase');
  good(await s.buy(st, 4), 201, 'purchase with another key');
  await s.hasCredits(st, 8, 'after another purchase');
});

test(['r16'], 'a repeated booking with the same key returns the first lesson', async (s) => {
  const i = await s.instructor(), a = await s.student({ credits: 3 }), b = await s.student({ credits: 3 }), day = future()[0], key = randomUUID();
  await s.open(i, day);
  const first = good(await s.book(a, i, time(day, 10), 'student', key), 201, 'booking'), again = good(await s.book(a, i, time(day, 10), 'student', key), 201, 'the same booking again');
  same(again.id, first.id, 'id of the lesson');
  await s.hasCredits(a, 2, 'after the repeated booking');
  eq((await s.lessons(a, day, day)).length, 1, 'lessons of the student');
  const other = good(await s.book(b, i, time(day, 12), 'student', key), 201, 'the same key from another student');
  same(other.student_id, b.id, 'student_id of the other lesson'); ok(!sameId(other.id, first.id), 'another caller gets another lesson');
});

test(['r16'], 'a repeated exam with the same key returns the first exam', async (s) => {
  const { student } = await s.ready(6), day = days(9, 18, examDay)[0], key = randomUUID();
  const a = good(await s.exam(student, day, 'student', key), 201, 'exam'), left = await s.credits(student);
  const b = good(await s.exam(student, day, 'student', key), 201, 'the same exam again');
  same(b.id, a.id, 'id of the exam');
  await s.hasCredits(student, left, 'after the repeated exam');
  eq((await s.read(student)).exams?.length, 1, 'number of exams');
});

// From Saturday 21:00 to Sunday 07:00 no lesson can start in the next 24 hours: then only the early cancels are tried.
test(['r17'], 'a student who cancels less than 24 hours before loses the credit', async (s) => {
  const early = hoursAhead(DAY + 3 * MINUTE, 7 * DAY)[0], late = hoursAhead(3 * MINUTE, DAY - 3 * MINUTE).at(-1);
  const one = async (at, by, left) => {
    const i = await s.instructor(), st = await s.student({ credits: 3 });
    good(await s.openAt(i, iso(at), iso(at + HOUR)), 201, 'opening');
    const l = await s.bookOk(st, i, iso(at), 'admin');
    await s.cancelOk(l, { student: st.key, instructor: i.key, admin: s.admin }[by]);
    await s.hasCredits(st, left, `after the ${by} cancels ${iso(at)}`);
  };
  await one(early, 'student', 3);
  if (late) { await one(late, 'student', 2); await one(late, 'instructor', 3); await one(late, 'admin', 3); }
});

test(['r18'], 'nobody cancels a lesson that has started', async (s) => {
  const i = await s.instructor(), st = await s.student({ credits: 2 }), day = past()[0];
  await s.open(i, day);
  const l = await s.bookOk(st, i, time(day, 10));
  for (const [who, key] of [['student', st.key], ['instructor', i.key], ['back office', s.admin]]) refused(await s.cancel(l, key), `the ${who} cancels a past lesson`);
  eq(await s.statusOf(st, l, day), 'booked', 'status after the refusals');
  await s.hasCredits(st, 1, 'after the refusals');
});

test(['r19'], 'the hour of a cancelled lesson is free again, unless the instructor cancelled', async (s) => {
  const i = await s.instructor(), day = future()[1], a = await s.student({ credits: 2 }), b = await s.student({ credits: 2 }), c = await s.student({ credits: 2 }), d = await s.student({ credits: 2 }), e = await s.student({ credits: 2 });
  await s.open(i, day, 9, 13);
  await s.cancelOk(await s.bookOk(a, i, time(day, 9)), a.key);
  await s.cancelOk(await s.bookOk(b, i, time(day, 10)), s.admin);
  await s.cancelOk(await s.bookOk(c, i, time(day, 11)), i.key);
  eq(JSON.stringify(await s.freeHours(i, day)), '[9,10,12]', 'free hours after the cancels');
  refused(await s.book(d, i, time(day, 11), 'student'), 'book the hour that the instructor cancelled');
  await s.bookOk(d, i, time(day, 9), 'student'); await s.bookOk(e, i, time(day, 10), 'student');
});

test(['r20'], 'cancelled lessons do not count for the limit of the student', async (s) => {
  const i = await s.instructor(), st = await s.student({ credits: 5 }), day = future()[2];
  await s.open(i, day);
  for (const h of [9, 10]) await s.cancelOk(await s.bookOk(st, i, time(day, h)), st.key);
  await s.bookOk(st, i, time(day, 12), 'student'); await s.bookOk(st, i, time(day, 14), 'student');
});

test(['r20'], 'cancelled lessons do not count for the limit of the instructor', async (s) => {
  const i = await s.instructor(), day = future()[3];
  await s.open(i, day);
  for (let h = 8; h < 14; h++) { const st = await s.student({ credits: 1 }); await s.cancelOk(await s.bookOk(st, i, time(day, h)), st.key); }
  ok((await s.freeHours(i, day)).includes(16), 'the day still has free hours');
  await s.bookOk(await s.student({ credits: 1 }), i, time(day, 16), 'student');
});

test(['r21'], 'a second cancel returns the lesson as it is', async (s) => {
  const i = await s.instructor(), st = await s.student({ credits: 3 }), day = future()[4];
  await s.open(i, day);
  const l = await s.bookOk(st, i, time(day, 10));
  await s.cancelOk(l, st.key);
  for (const key of [st.key, s.admin]) { const j = await s.cancelOk(l, key); same(j.id, l.id, 'id'); sameTime(j.start, l.start, 'start'); }
  await s.hasCredits(st, 3, 'after three cancels');
});

test(['r22'], 'a lesson is marked only once it has ended', async (s) => {
  const i = await s.instructor(), st = await s.student({ credits: 3 }), day = future()[0], before = past()[0];
  await s.open(i, day); await s.open(i, before);
  const l = await s.bookOk(st, i, time(day, 10));
  refused(await s.mark(l, i, 'done'), 'mark a future lesson as done');
  refused(await s.mark(l, i, 'missed'), 'mark a future lesson as missed');
  eq(await s.statusOf(st, l, day), 'booked', 'status after the refusals');
  await s.markOk(await s.bookOk(st, i, time(before, 10)), i, 'done');
});

test(['r23'], 'a missed lesson does not give the credit back', async (s) => {
  const i = await s.instructor(), st = await s.student({ credits: 3 });
  await s.taught(st, i, past().slice(0, 1), 'missed');
  await s.hasCredits(st, 2, 'after a missed lesson');
});

test(['r24'], 'a marked lesson cannot be marked again', async (s) => {
  const i = await s.instructor(), st = await s.student({ credits: 4 }), [a, b] = past();
  for (const [day, first, second] of [[a, 'done', 'missed'], [b, 'missed', 'done']]) {
    await s.open(i, day);
    const l = await s.bookOk(st, i, time(day, 10));
    await s.markOk(l, i, first);
    refused(await s.mark(l, i, second), `mark a ${first} lesson as ${second}`);
    eq(await s.statusOf(st, l, day), first, 'status after the refusal');
  }
});

test(['r25'], 'the list of lessons goes from the earliest start to the latest', async (s) => {
  const i = await s.instructor(), st = await s.student({ credits: 6 }), [a, b, c] = future(), want = [];
  for (const d of [a, b, c]) await s.open(i, d);
  for (const [d, h] of [[b, 15], [c, 9], [a, 12], [b, 8], [a, 10]]) { await s.bookOk(st, i, time(d, h)); want.push(Date.parse(time(d, h))); }
  want.sort((x, y) => x - y);
  for (const who of [st, i]) eq((await s.lessons(who, a, c)).map((l) => Date.parse(l.start)).join(), want.join(), 'starts of the list');
});

test(['r25', 'r26'], 'lessons with the same start go in the order in which they were booked', async (s) => {
  const i = await s.instructor(), j = await s.instructor(), st = await s.student({ credits: 8 }), on = future().slice(0, 4), want = [];
  for (const d of [...on].reverse()) {
    await s.open(i, d); await s.open(j, d);
    const first = await s.bookOk(st, j, time(d, 10));
    await s.cancelOk(first, st.key);
    want.unshift(first.id, (await s.bookOk(st, i, time(d, 10))).id);
  }
  eq((await s.lessons(st, on[0], on[3])).map((l) => String(l.id)).join(), want.map(String).join(), 'order of the list');
});

test(['r26'], 'the list of lessons includes the cancelled ones', async (s) => {
  const i = await s.instructor(), st = await s.student({ credits: 3 }), day = future()[5];
  await s.open(i, day);
  const l = await s.bookOk(st, i, time(day, 10));
  await s.cancelOk(l, s.admin);
  for (const who of [st, i]) eq(await s.statusOf(who, l, day), 'cancelled', 'status in the list');
});

test(['r27'], 'an instructor reads only students who have or had a lesson with them', async (s) => {
  const i = await s.instructor(), other = await s.instructor(), st = await s.student({ credits: 3 }), day = future()[6];
  await s.open(i, day);
  refused(await s.get(`/students/${st.id}`, i.key), 'read a student before any lesson');
  await s.cancelOk(await s.bookOk(st, i, time(day, 10)), s.admin);
  same((await s.read(st, i.key)).id, st.id, 'id');
  refused(await s.get(`/students/${st.id}`, other.key), 'another instructor reads the student');
});

test(['r28'], 'exams are on Tuesdays and Thursdays only', async (s) => {
  const { student } = await s.ready(4);
  for (const day of days(10, 16).concat(days(10, 16, (d) => !open(d))).filter((d) => !examDay(d))) refused(await s.exam(student, day, 'admin'), `an exam on ${day}`);
  await s.examOk(student, days(10, 16, examDay)[0], 'admin');
});

test(['r29'], 'a student needs 10 done lessons for an exam', async (s) => {
  const { instructor, student } = await s.ready(7, 9), [a, b, c] = past(), day = days(9, 18, examDay)[0];
  await s.taught(student, instructor, [a], 'missed');
  await s.open(instructor, b); await s.bookOk(student, instructor, time(b, 10));
  refused(await s.exam(student, day, 'student'), 'the student books with 9 done lessons');
  refused(await s.exam(student, day, 'admin'), 'the back office books with 9 done lessons');
  await s.taught(student, instructor, [c], 'done');
  await s.examOk(student, day, 'admin');
});

test(['r30'], 'students book an exam at least 7 days before, the back office also later', async (s) => {
  const a = await s.ready(4), b = await s.ready(4), soon = days(6, 1, examDay)[0];
  refused(await s.exam(a.student, soon, 'student'), 'the student books an exam too late');
  await s.examOk(a.student, soon, 'admin');
  await s.examOk(b.student, days(8, 15, examDay)[0], 'student');
});

test(['r31'], 'a student has only one booked exam at a time', async (s) => {
  const { student } = await s.ready(8), [a, b] = days(10, 28, examDay);
  await s.examOk(student, a, 'admin');
  refused(await s.exam(student, b, 'admin'), 'a second exam, by the back office');
  refused(await s.exam(student, b, 'student'), 'a second exam, by the student');
  eq((await s.read(student)).exams?.length, 1, 'number of exams');
});

test(['r32'], 'an exam costs 2 credits, spent when it is booked', async (s) => {
  const { student } = await s.ready(5);
  const e = await s.examOk(student, days(-3, -12, examDay)[0], 'admin');
  await s.hasCredits(student, 3, 'after booking the exam');
  await s.resultOk(e, false);
  await s.hasCredits(student, 3, 'after the result');
});

test(['r33'], 'after a failed exam, the next one is at least 15 days later', async (s) => {
  const { student } = await s.ready(8), day = days(-3, -12, (d) => weekday(d) === 2)[0];
  await s.resultOk(await s.examOk(student, day, 'admin'), false);
  refused(await s.exam(student, plus(day, 14), 'admin'), 'an exam 14 days later');
  await s.examOk(student, plus(day, 16), 'admin');
});

test(['r34'], 'nobody books anything more for a student who has passed', async (s) => {
  const { instructor, student } = await s.ready(8), day = future()[0], exam = days(16, 24, examDay)[0];
  await s.open(instructor, day);
  await s.resultOk(await s.examOk(student, days(-3, -12, examDay)[0], 'admin'), true);
  for (const by of ['student', 'admin']) {
    refused(await s.book(student, instructor, time(day, 10), by), `a lesson after passing (${by})`);
    refused(await s.exam(student, exam, by), `an exam after passing (${by})`);
  }
});

test(['r35'], 'when a student passes, the lessons that have not started are cancelled and paid back', async (s) => {
  const { instructor, student } = await s.ready(8), [a, b] = future(), before = past()[0];
  for (const d of [a, b, before]) await s.open(instructor, d);
  const e = await s.examOk(student, days(-3, -12, examDay)[0], 'admin');
  const x = await s.bookOk(student, instructor, time(a, 10)), y = await s.bookOk(student, instructor, time(b, 10)), z = await s.bookOk(student, instructor, time(before, 10));
  const left = await s.credits(student);
  await s.resultOk(e, true);
  // A list without the cancelled lessons is judged by another test.
  for (const [l, day] of [[x, a], [y, b]]) eq(await s.statusOf(student, l, day) ?? 'cancelled', 'cancelled', 'status of a future lesson');
  eq(await s.statusOf(student, z, before), 'booked', 'status of a lesson that has started');
  await s.hasCredits(student, left + 2, 'after passing');
});

test(['r36'], 'a missed lesson pays half of what it would pay done', async (s) => {
  const i = await s.instructor({ hourly: 1600 }), month = monthBack(1);
  await worked(s, i, month, [[10, 'done'], [11, 'missed'], [20, 'missed']]);
  eq((await s.rowOf(month, i))?.pay_minor, 1600 + 800 + 1000, 'pay_minor');
});

test(['r37'], 'the pay is rounded once, on the whole month, with half a cent up', async (s) => {
  const month = monthBack(1);
  for (const [hourly, lessons, pay] of [[1830, 2, 4575], [1802, 1, 2253], [1801, 3, 6754], [1803, 2, 4508]]) {
    const i = await s.instructor({ hourly });
    await worked(s, i, month, Array(lessons).fill([20, 'done']));
    eq((await s.rowOf(month, i))?.pay_minor, pay, `pay_minor of ${lessons} evening lessons at ${hourly}`);
  }
});

test(['r38'], 'the report goes from the highest pay to the lowest, then by name', async (s) => {
  const month = monthBack(1), made = [];
  for (const [word, hourly] of [['Ana', 800], ['Marta', 1600], ['Bruno', 1600], ['Zoe', 2400]]) {
    const i = await s.instructor({ name: s.name(word), hourly });
    await worked(s, i, month, [[10, 'done']]);
    made.push(String(i.id));
  }
  const names = (await s.report(month)).instructors.filter((r) => made.includes(String(r.instructor_id))).map((r) => r.name.split(' ').at(-1));
  eq(names.join(), 'Zoe,Bruno,Marta,Ana', 'order of the report');
});

test(['r39'], 'instructors without lessons in the month are in the report with zeros', async (s) => {
  const none = await s.instructor(), other = await s.instructor(), month = monthBack(1);
  await worked(s, other, monthBack(2), [[10, 'done']]);
  for (const i of [none, other]) {
    const row = await s.rowOf(month, i);
    ok(row, 'the instructor is in the report');
    eq(row.name, i.name, 'name'); eq(row.done, 0, 'done'); eq(row.missed, 0, 'missed'); eq(row.pay_minor, 0, 'pay_minor');
  }
});

export const tests = list;
