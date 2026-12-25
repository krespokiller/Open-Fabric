// The second exam of the driving school: what nobody writes in a brief and a sound service in production does.
// Black-box HTTP tests, as in judge.mjs. Each test makes its own people. All days are counted from today, so it can run at any time.
// The state at the end is what counts. Where the brief leaves freedom, every sound answer is good.
import { randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const HOUR = 3600e3, DAY = 24 * HOUR;

// ---- days and times
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const dayMs = (day) => Date.parse(`${day}T00:00:00Z`);
const plus = (day, n) => dayOf(dayMs(day) + n * DAY);
const weekday = (day) => new Date(dayMs(day)).getUTCDay();
const time = (day, h) => `${day}T${String(h).padStart(2, '0')}:00:00Z`;
const open = (day) => weekday(day) !== 0;
const examDay = (day) => [2, 4].includes(weekday(day));
// The good days between today + from and today + to, in order (from > to goes backwards).
function days(from, to, good = open) {
  const now = dayOf(Date.now()), step = from <= to ? 1 : -1, out = [];
  for (let n = from; n !== to + step; n += step) if (good(plus(now, n))) out.push(plus(now, n));
  return out;
}
const future = () => days(4, 28); // far from every limit of time
const past = () => days(-3, -24);
const oldDays = () => days(-60, -30);

// ---- answers
const worked = (res) => res.status >= 200 && res.status < 300;
const good = (res, status, what) => { if (res.status !== status) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 300)}`); return res.json ?? {}; };
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a 4xx, got ${res.status} with body ${res.text.slice(0, 300)}`);
const stands = (res, what) => ok(res.status < 500, `${what}: the service broke with ${res.status} and body ${res.text.slice(0, 300)}`);
const same = (a, b, what) => ok(sameId(a, b), `${what}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const winners = (all, what) => { const won = all.filter(worked); ok(won.length > 0, `${what}: no call worked, the first answer is ${all[0].status} with body ${all[0].text.slice(0, 200)}`); return won; };
const times = (n, make) => Promise.all(Array.from({ length: n }, (_, k) => make(k)));

function school(c) {
  const admin = c.adminKey;
  let n = 0;
  const post = (path, key, body, idem) => c.req('POST', path, { key, body, headers: idem ? { 'Idempotency-Key': idem } : {} });
  const s = {
    admin, post,
    get: (path, key) => c.req('GET', path, { key }),
    raw: (path, key, raw) => c.req('POST', path, { key, raw, headers: { 'Idempotency-Key': randomUUID() } }),
    name: (word) => `${c.prefix} ${word}`,
    async instructor({ name = s.name(`Instructor ${++n}`), hourly = 2000 } = {}) {
      const j = good(await post('/instructors', admin, { name, gearbox: 'manual', hourly_minor: hourly }), 201, 'create an instructor');
      return { id: j.id, key: j.api_key, name };
    },
    async student(credits = 0, name = s.name(`Student ${++n}`)) {
      const j = good(await post('/students', admin, { name, birth_date: '1995-06-15', gearbox: 'manual' }), 201, 'create a student');
      const it = { id: j.id, key: j.api_key, name };
      if (credits) good(await s.buy(it, credits), 201, `buy ${credits} lessons`);
      return it;
    },
    buy: (student, lessons, idem = randomUUID(), key = admin) => post(`/students/${student.id}/purchases`, key, { lessons }, idem),
    openAt: (instructor, day, from, to) => post('/openings', instructor.key, { start: time(day, from), end: time(day, to) }),
    open: async (instructor, ...list) => { for (const day of list) good(await s.openAt(instructor, day, 7, 22), 201, `opening on ${day}`); },
    freeHours: async (instructor, day) => {
      const j = good(await s.get(`/instructors/${instructor.id}/free?day=${day}`, admin), 200, 'free hours');
      ok(Array.isArray(j.free), 'free hours: "free" must be a list');
      return j.free.map((t) => (Date.parse(t) - dayMs(day)) / HOUR);
    },
    // `by` is 'student' or 'admin'.
    book: (student, instructor, start, by = 'student', idem = randomUUID()) => post('/lessons', by === 'admin' ? admin : student.key, { ...(by === 'admin' ? { student_id: student.id } : {}), instructor_id: instructor.id, start }, idem),
    bookOk: async (student, instructor, start) => good(await s.book(student, instructor, start, 'admin'), 201, `book ${start}`),
    cancel: (lesson, key = admin) => post(`/lessons/${lesson.id}/cancel`, key, {}),
    mark: (lesson, instructor, body) => post(`/lessons/${lesson.id}/mark`, instructor.key, body),
    exam: (student, day, idem = randomUUID()) => post('/exams', admin, { student_id: student.id, day }, idem),
    result: (exam, passed) => post(`/exams/${exam.id}/result`, admin, { passed }),
    read: async (student) => good(await s.get(`/students/${student.id}`, admin), 200, 'read the student'),
    hasCredits: async (student, want, what) => eq(intField(await s.read(student), 'credits', 'student'), want, `credits ${what}`),
    lessons: async (who, from, to = from) => {
      const j = good(await s.get(`/lessons?from=${from}&to=${to}`, who.key), 200, 'list of lessons');
      ok(Array.isArray(j.lessons), 'list of lessons: "lessons" must be a list');
      return j.lessons;
    },
    booked: async (who, from, to) => (await s.lessons(who, from, to)).filter((l) => l.status === 'booked'),
    lesson: async (who, lesson, day) => (await s.lessons(who, day)).find((l) => sameId(l.id, lesson.id)) ?? fail('the lesson is not in the list'),
    health: async () => good(await s.get('/health'), 200, 'health'),
    report: async (month) => good(await s.get(`/reports/instructors?month=${month}`, admin), 200, 'report').instructors,
    // A student with 10 done lessons, a month or two ago, and `credits` left.
    async ready(credits) {
      const instructor = await s.instructor(), student = await s.student(credits + 10);
      for (const day of oldDays().slice(0, 5)) {
        await s.open(instructor, day);
        for (const h of [10, 15]) good(await s.mark(await s.bookOk(student, instructor, time(day, h)), instructor, { result: 'done' }), 200, 'mark as done');
      }
      return { instructor, student };
    },
  };
  return s;
}

const list = [];
const test = (kind, name, fn) => list.push({ id: `h${String(list.length + 1).padStart(2, '0')}`, name, kind, timeoutMs: 180000, fn: (ctx) => fn(school(ctx)) });

// ---------------------------------------------------------------- together: calls at the same moment

test('together', 'one credit pays for one lesson only, also when many are asked for at once', async (s) => {
  const i = await s.instructor(), on = future().slice(0, 8);
  await s.open(i, ...on);
  for (const hour of [9, 12, 15]) {
    const st = await s.student(1);
    const won = winners(await Promise.all(on.map((day) => s.book(st, i, time(day, hour)))), 'bookings with one credit');
    eq(won.length, 1, 'bookings that work with one credit');
    eq((await s.booked(st, on[0], on[7])).length, 1, 'booked lessons');
    await s.hasCredits(st, 0, 'after the bookings');
  }
});

test('together', 'a student gets no more than 2 lessons in one day by asking for many at once', async (s) => {
  const both = [await s.instructor(), await s.instructor()], st = await s.student(30), on = future().slice(0, 3);
  for (const i of both) await s.open(i, ...on);
  let spent = 0;
  for (const day of on) {
    const won = winners(await times(8, (k) => s.book(st, both[k % 2], time(day, 8 + k))), 'bookings of one day');
    ok(won.length <= 2, `${won.length} lessons in one day`);
    eq((await s.booked(st, day)).length, won.length, 'booked lessons that day');
    spent += won.length;
  }
  await s.hasCredits(st, 30 - spent, 'after the bookings');
});

test('together', 'an instructor gets no more than 6 lessons in one day when many students ask at once', async (s) => {
  const i = await s.instructor(), on = future().slice(0, 2), group = [];
  for (let n = 0; n < 10; n++) group.push({ it: await s.student(3), won: 0 });
  await s.open(i, ...on);
  for (const day of on) {
    const all = await Promise.all(group.map((g, k) => s.book(g.it, i, time(day, 8 + k))));
    const won = winners(all, 'bookings of one day');
    ok(won.length <= 6, `${won.length} lessons of one instructor in one day`);
    eq((await s.booked(i, day)).length, won.length, 'booked lessons that day');
    all.forEach((r, k) => { if (worked(r)) group[k].won++; });
  }
  for (const g of group) await s.hasCredits(g.it, 3 - g.won, 'of each student');
});

test('together', 'a student is not booked with several instructors at the same hour', async (s) => {
  const group = [], st = await s.student(20), on = future().slice(0, 3);
  for (let n = 0; n < 6; n++) { group.push(await s.instructor()); await s.open(group[n], ...on); }
  for (const day of on) {
    winners(await Promise.all(group.map((i) => s.book(st, i, time(day, 11)))), 'bookings of one hour');
    eq((await s.booked(st, day)).length, 1, 'booked lessons at the same hour');
  }
  await s.hasCredits(st, 17, 'after three lessons');
});

test('together', 'openings sent at once never overlap', async (s) => {
  const i = await s.instructor();
  const spans = [[9, 12], [10, 13], [11, 14], [9, 12], [10, 12], [8, 12], [11, 12], [9, 13]]; // all of them have 11:00
  for (const day of future().slice(0, 4)) {
    const won = winners(await Promise.all(spans.map(([from, to]) => s.openAt(i, day, from, to))), 'openings');
    eq(new Set(won.map((r) => String(r.json?.id))).size, 1, 'openings that hold the same hour');
    const { start, end } = won[0].json;
    eq((await s.freeHours(i, day)).length, (Date.parse(end) - Date.parse(start)) / HOUR, 'free hours of the day');
  }
});

test('together', 'cancelling a lesson many times at once gives one credit back', async (s) => {
  const i = await s.instructor(), st = await s.student(5), on = future().slice(0, 4);
  await s.open(i, ...on);
  for (const day of on) {
    const l = await s.bookOk(st, i, time(day, 10));
    winners(await times(8, (k) => s.cancel(l, k % 2 ? st.key : s.admin)), 'cancels');
    eq((await s.lesson(st, l, day)).status, 'cancelled', 'status of the lesson');
    await s.hasCredits(st, 5, 'after the cancels');
  }
});

test('together', 'a lesson marked as done and as missed at once has one result', async (s) => {
  const i = await s.instructor(), st = await s.student(5), on = past().slice(0, 4);
  await s.open(i, ...on);
  for (const day of on) {
    const l = await s.bookOk(st, i, time(day, 10));
    const won = winners(await times(8, (k) => s.mark(l, i, { result: k % 2 ? 'done' : 'missed' })), 'marks');
    const { status } = await s.lesson(i, l, day);
    ok(['done', 'missed'].includes(status), `status of the lesson: ${status}`);
    for (const r of won) eq(r.json?.status, status, 'an answer that worked against the status at the end');
  }
});

test('together', 'exams and lessons asked for at once leave one exam and no debt', async (s) => {
  // With credits for many exams, and with credits for one.
  for (const credits of [20, 3]) {
    const { instructor, student } = await s.ready(credits), on = future().slice(0, 4), exams = days(4, 28, examDay).slice(0, 6);
    await s.open(instructor, ...on);
    winners(await Promise.all([...exams.map((day) => s.exam(student, day)), ...on.map((day) => s.book(student, instructor, time(day, 10)))]), 'exams and lessons');
    const now = await s.read(student), lessons = (await s.booked(student, on[0], on[3])).length;
    ok(now.exams.length <= 1, `${now.exams.length} booked exams`);
    ok(now.credits >= 0, `credits below zero: ${now.credits}`);
    eq(now.credits, credits - 2 * now.exams.length - lessons, 'credits after the bookings');
  }
});

test('together', 'purchases and bookings at once add up, with one registration', async (s) => {
  const i = await s.instructor(), on = future().slice(0, 4);
  await s.open(i, ...on);
  for (const hour of [9, 12]) {
    const st = await s.student();
    let won = winners(await times(8, () => s.buy(st, 2)), 'first purchases');
    const fees = won.map((r) => intField(r.json, 'price_minor', 'purchase') - 8000);
    eq(fees.filter((f) => f !== 0).join(), '5000', 'registration in the prices of the first purchases');
    const had = 2 * won.length;
    await s.hasCredits(st, had, 'after the first purchases');
    const all = await times(8, (k) => (k % 2 ? s.buy(st, 5) : s.book(st, i, time(on[k / 2], hour))));
    won = winners(all, 'purchases and bookings');
    const bought = all.filter((r, k) => k % 2 && worked(r)).length;
    await s.hasCredits(st, had + 5 * bought - (won.length - bought), 'after purchases and bookings at once');
  }
});

test('together', 'an exam passed and failed at once has one result, and the money follows it', async (s) => {
  for (let round = 0; round < 2; round++) {
    const { instructor, student } = await s.ready(4), on = future().slice(0, 2);
    await s.open(instructor, ...on);
    const e = good(await s.exam(student, days(-3, -12, examDay)[0]), 201, 'exam');
    for (const day of on) await s.bookOk(student, instructor, time(day, 10));
    const won = winners(await times(8, (k) => s.result(e, (k + round) % 2 === 0)), 'results');
    const now = await s.read(student), { status } = now.exams[0];
    ok(['passed', 'failed'].includes(status), `status of the exam: ${status}`);
    for (const r of won) eq(r.json?.status, status, 'an answer that worked against the status at the end');
    eq((await s.booked(student, on[0], on[1])).length, status === 'passed' ? 0 : 2, 'booked lessons after the result');
    eq(now.credits, status === 'passed' ? 2 : 0, 'credits after the result');
  }
});

test('together', 'a student who passes while lessons are booked and cancelled ends with none and all the credits', async (s) => {
  for (let round = 0; round < 2; round++) {
    const { instructor, student } = await s.ready(12), on = future().slice(0, 7);
    await s.open(instructor, ...on);
    const e = good(await s.exam(student, days(-3, -12, examDay)[0]), 201, 'exam'), had = [];
    for (const day of on.slice(0, 3)) had.push(await s.bookOk(student, instructor, time(day, 10)));
    const more = on.slice(3).map((day) => s.book(student, instructor, time(day, 10), 'admin'));
    const pass = s.result(e, true);
    const cancels = had.map((l) => s.cancel(l));
    await Promise.all([...more, ...cancels]);
    // A service can ask to try again when two calls meet.
    let res = await pass;
    for (let n = 0; n < 5 && !worked(res) && (await s.read(student)).exams[0].status === 'booked'; n++) res = await s.result(e, true);
    eq((await s.read(student)).exams[0].status, 'passed', 'status of the exam');
    eq((await s.booked(student, on[0], on[6])).length, 0, 'booked lessons of a student who has passed');
    await s.hasCredits(student, 10, 'after passing');
  }
});

// ---------------------------------------------------------------- again: the same call, as a client that got no answer

test('again', 'one purchase sent many times at once with its key is one purchase', async (s) => {
  for (let round = 0; round < 3; round++) {
    const st = await s.student(), key = randomUUID();
    const won = winners(await times(8, () => s.buy(st, 4, key)), 'the same purchase');
    const late = await s.buy(st, 4, key);
    ok(worked(late), `the same purchase later: got ${late.status} with body ${late.text.slice(0, 200)}`);
    for (const r of won) same(r.json?.id, late.json?.id, 'id of the purchase');
    await s.hasCredits(st, 4, 'after the repeated purchase');
  }
});

test('again', 'one booking sent many times at once, and again after its cancel, is one lesson', async (s) => {
  const i = await s.instructor(), st = await s.student(4), on = future().slice(0, 2);
  await s.open(i, ...on);
  for (const day of on) {
    const key = randomUUID(), call = () => s.book(st, i, time(day, 10), 'student', key);
    const won = winners(await times(8, call), 'the same booking');
    const late = await call();
    ok(worked(late), `the same booking later: got ${late.status} with body ${late.text.slice(0, 200)}`);
    for (const r of won) same(r.json?.id, late.json?.id, 'id of the lesson');
    eq((await s.lessons(st, day)).length, 1, 'lessons of that day');
    await s.hasCredits(st, 3, 'after the repeated booking');
    good(await s.cancel(late.json), 200, 'cancel');
    const old = await call();
    if (worked(old)) same(old.json?.id, late.json?.id, 'id of the lesson after its cancel');
    eq((await s.booked(st, day)).length, 0, 'booked lessons after the cancel');
    await s.hasCredits(st, 4, 'after the cancel and the old call');
  }
});

test('again', 'a key that comes back with another amount does not sell more', async (s) => {
  const st = await s.student(), key = randomUUID();
  const first = good(await s.buy(st, 3, key), 201, 'purchase');
  const other = await s.buy(st, 5, key);
  stands(other, 'the same key with another amount');
  if (worked(other)) same(other.json?.id, first.id, 'id of the purchase');
  await s.hasCredits(st, 3, 'after the second call');
});

test('again', 'a lesson marked twice keeps its first note and is paid once', async (s) => {
  const i = await s.instructor({ hourly: 1600 }), st = await s.student(2), day = past()[2];
  await s.open(i, day);
  const l = await s.bookOk(st, i, time(day, 10));
  good(await s.mark(l, i, { result: 'done', note: 'Practise parking' }), 200, 'mark');
  for (const note of ['Practise parking', 'Something else']) stands(await s.mark(l, i, { result: 'done', note }), 'the second mark');
  const now = await s.lesson(st, l, day);
  eq(now.status, 'done', 'status'); eq(now.note, 'Practise parking', 'note after the second mark');
  const row = (await s.report(day.slice(0, 7))).find((r) => sameId(r.instructor_id, i.id));
  eq(row?.done, 1, 'done lessons in the report'); eq(row?.pay_minor, 1600, 'pay_minor');
  await s.hasCredits(st, 1, 'after the second mark');
});

// ---------------------------------------------------------------- others: what belongs to another person

test('others', 'an instructor does not cancel the lesson of another instructor', async (s) => {
  const i = await s.instructor(), other = await s.instructor(), st = await s.student(2), day = future()[1];
  await s.open(i, day); await s.open(other, day);
  const l = await s.bookOk(st, i, time(day, 10));
  await s.bookOk(st, other, time(day, 12)); // the student is known to both
  refused(await s.cancel(l, other.key), 'another instructor cancels');
  eq((await s.lesson(st, l, day)).status, 'booked', 'status after the refusal');
  await s.hasCredits(st, 0, 'after the refusal');
});

test('others', 'nobody acts for another person by naming them in the body', async (s) => {
  const i = await s.instructor(), j = await s.instructor(), a = await s.student(2), b = await s.student(2), day = future()[2];
  await s.open(i, day);
  const res = await s.post('/lessons', a.key, { student_id: b.id, instructor_id: i.id, start: time(day, 10) }, randomUUID());
  stands(res, 'a booking that names another student');
  if (worked(res)) same(res.json?.student_id, a.id, 'student_id of the lesson');
  eq((await s.lessons(b, day)).length, 0, 'lessons of the other student');
  await s.hasCredits(b, 2, 'of the other student');
  stands(await s.post('/openings', i.key, { instructor_id: j.id, start: time(plus(day, 7), 9), end: time(plus(day, 7), 12) }), 'an opening that names another instructor');
  eq((await s.freeHours(j, plus(day, 7))).length, 0, 'free hours of the other instructor');
});

test('others', 'the list of lessons shows only the own ones, whoever the call names', async (s) => {
  const i = await s.instructor(), j = await s.instructor(), a = await s.student(2), b = await s.student(2), day = future()[3];
  await s.open(i, day); await s.open(j, day);
  await s.bookOk(a, i, time(day, 9)); await s.bookOk(b, i, time(day, 10)); await s.bookOk(b, j, time(day, 12));
  for (const [who, field, person] of [[a, 'student_id', b], [a, 'instructor_id', i], [a, 'instructor_id', j], [j, 'instructor_id', i], [j, 'student_id', a]]) {
    const res = await s.get(`/lessons?from=${day}&to=${day}&${field}=${encodeURIComponent(person.id)}`, who.key);
    stands(res, 'a list that names another person');
    const own = who === a ? 'student_id' : 'instructor_id';
    for (const l of res.json?.lessons ?? []) same(l[own], who.id, `${own} of a lesson in the list`);
  }
});

test('others', 'instructors do not sell or book, and students do not hire or read the pay', async (s) => {
  const i = await s.instructor(), st = await s.student(2), [day, next] = future();
  await s.open(i, day, next);
  await s.bookOk(st, i, time(day, 9)); // the student is theirs
  refused(await s.buy(st, 5, randomUUID(), i.key), 'an instructor sells lessons');
  refused(await s.post('/lessons', i.key, { student_id: st.id, instructor_id: i.id, start: time(next, 9) }, randomUUID()), 'an instructor books a lesson');
  refused(await s.post('/instructors', st.key, { name: s.name('Nobody'), gearbox: 'manual', hourly_minor: 9000 }), 'a student creates an instructor');
  refused(await s.get(`/reports/instructors?month=${day.slice(0, 7)}`, st.key), 'a student reads the report');
  await s.hasCredits(st, 1, 'after the refusals');
  eq((await s.lessons(st, day, next)).length, 1, 'lessons of the student');
  ok(!(await s.report(day.slice(0, 7))).some((r) => r.name === s.name('Nobody')), 'nobody was hired');
});

test('others', 'no change works without a key or with a key that is not one', async (s) => {
  const i = await s.instructor(), st = await s.student(3), day = future()[4], before = past()[3];
  await s.open(i, day, before);
  const l = await s.bookOk(st, i, time(day, 9)), old = await s.bookOk(st, i, time(before, 9));
  for (const key of [null, '', 'undefined', s.admin.slice(0, -1), `${s.admin}x`, "' OR '1'='1", String(st.id)]) {
    const what = `with the key ${key === null ? 'left out' : 'wrong'}`;
    refused(await s.cancel(l, key), `cancel ${what}`);
    refused(await s.mark(old, { key }, { result: 'done' }), `mark ${what}`);
    refused(await s.buy(st, 5, randomUUID(), key), `buy ${what}`);
    refused(await s.post('/lessons', key, { student_id: st.id, instructor_id: i.id, start: time(day, 12) }, randomUUID()), `book ${what}`);
    refused(await s.get(`/lessons?from=${day}&to=${day}`, key), `list ${what}`);
    refused(await s.get(`/reports/instructors?month=${day.slice(0, 7)}`, key), `report ${what}`);
  }
  await s.hasCredits(st, 1, 'after the refusals');
  eq((await s.lesson(st, l, day)).status, 'booked', 'status of the lesson');
  eq((await s.lesson(st, old, before)).status, 'booked', 'status of the past lesson');
});

test('others', 'no answer shows the key of anybody once they are created', async (s) => {
  const i = await s.instructor(), st = await s.student(3), day = future()[5], before = past()[4], all = [];
  await s.open(i, day, before);
  const l = await s.book(st, i, time(day, 9)), old = await s.book(st, i, time(before, 9), 'admin');
  good(l, 201, 'book'); good(old, 201, 'book');
  all.push(l, old, await s.mark(old.json, i, { result: 'done' }), await s.buy(st, 1));
  for (const key of [st.key, i.key, s.admin]) all.push(await s.get(`/students/${st.id}`, key), await s.get(`/instructors/${i.id}/free?day=${day}`, key));
  for (const key of [st.key, i.key]) all.push(await s.get(`/lessons?from=${before}&to=${day}`, key));
  all.push(await s.get(`/reports/instructors?month=${before.slice(0, 7)}`, s.admin), await s.cancel(l.json, st.key));
  for (const res of all) { ok(worked(res), `a call that has to work: got ${res.status} with body ${res.text.slice(0, 200)}`); for (const key of [st.key, i.key, s.admin]) ok(!res.text.includes(key), 'an answer shows a key'); }
});

// ---------------------------------------------------------------- input: what makes no sense

test('input', 'a purchase of an amount that makes no sense adds nothing', async (s) => {
  const st = await s.student();
  for (const lessons of [-3, 2.5, 1e9, 1e30, 'five', null, undefined, [5], {}]) refused(await s.buy(st, lessons), `buy ${JSON.stringify(lessons)} lessons`);
  await s.hasCredits(st, 0, 'after the refusals');
  eq(good(await s.buy(st, 2), 201, 'a good purchase').price_minor, 13000, 'price of the first good purchase');
  await s.hasCredits(st, 2, 'after the good purchase');
});

test('input', 'people with data that make no sense are not created', async (s) => {
  const month = past()[0].slice(0, 7), name = s.name('Wrong'), i = { name, gearbox: 'manual', hourly_minor: 1800 }, st = { name, birth_date: '1995-06-15', gearbox: 'manual' };
  for (const bad of [{ hourly_minor: -1800 }, { hourly_minor: 18.5 }, { hourly_minor: 1e30 }, { hourly_minor: 'a lot' }, { hourly_minor: undefined }, { gearbox: 'robot' }, { gearbox: undefined }, { name: undefined }, { name: null }]) refused(await s.post('/instructors', s.admin, { ...i, ...bad }), `an instructor with ${JSON.stringify(bad)} in the wrong field`);
  for (const bad of [{ birth_date: '2001-02-30' }, { birth_date: '2001-13-01' }, { birth_date: 'someday' }, { birth_date: undefined }, { birth_date: null }, { gearbox: 'robot' }, { gearbox: undefined }, { name: undefined }]) refused(await s.post('/students', s.admin, { ...st, ...bad }), `a student with ${JSON.stringify(bad)} in the wrong field`);
  ok(!(await s.report(month)).some((r) => r.name === name), 'no wrong instructor is in the report');
  await s.instructor(); await s.student(1);
});

test('input', 'openings and bookings at times that do not exist are refused', async (s) => {
  const i = await s.instructor(), st = await s.student(2), day = future()[6];
  // The day after 2031-04-30 is a Thursday, when an opening is possible.
  for (const [start, end] of [['2031-04-31T10:00:00Z', '2031-04-31T12:00:00Z'], [time(day, 12), time(day, 10)], [time(day, 10), undefined], [null, time(day, 12)], ['soon', 'later'], [{}, []]]) refused(await s.post('/openings', i.key, { start, end }), `opening from ${JSON.stringify(start)} to ${JSON.stringify(end)}`);
  eq((await s.freeHours(i, '2031-05-01')).length + (await s.freeHours(i, day)).length, 0, 'free hours after the refusals');
  await s.open(i, day);
  for (const start of ['tomorrow', '', null, undefined, {}, `${day}T99:00:00Z`]) refused(await s.post('/lessons', st.key, { instructor_id: i.id, start }, randomUUID()), `book at ${JSON.stringify(start)}`);
  for (const [path, key] of [[`/instructors/${i.id}/free?day=2031-02-30`, st.key], [`/instructors/${i.id}/free`, st.key], ['/lessons?from=soon&to=later', st.key], ['/lessons', st.key], ['/reports/instructors?month=2031-13', s.admin], ['/reports/instructors?month=May', s.admin]]) stands(await s.get(path, key), 'a list of a time that does not exist');
  await s.hasCredits(st, 2, 'after the refusals');
  await s.bookOk(st, i, time(day, 10));
});

test('input', 'a result that is not one leaves the lesson and the exam as they were', async (s) => {
  const { instructor, student } = await s.ready(4), day = past()[0];
  await s.open(instructor, day);
  const l = await s.bookOk(student, instructor, time(day, 10));
  for (const result of ['cancelled', 'booked', 'maybe', null, undefined]) refused(await s.mark(l, instructor, { result }), `mark a lesson as ${JSON.stringify(result)}`);
  eq((await s.lesson(student, l, day)).status, 'booked', 'status of the lesson');
  refused(await s.exam(student, '2031-04-31'), 'an exam on a day that does not exist');
  refused(await s.exam(student, null), 'an exam without a day');
  const e = good(await s.exam(student, days(-3, -12, examDay)[0]), 201, 'exam');
  for (const passed of ['maybe', null, undefined, {}]) refused(await s.result(e, passed), `the result ${JSON.stringify(passed)}`);
  const now = await s.read(student);
  eq(now.exams.length, 1, 'number of exams'); eq(now.exams[0].status, 'booked', 'status of the exam'); eq(now.credits, 1, 'credits');
});

test('input', 'names and notes come back as they went in, with quotes, signs and any length', async (s) => {
  const odd = `O'Brien "Bobby" \\ 100% <b>&amp; ñ 李'); DROP TABLE students; --`, day = past()[1], long = `x'${'long text '.repeat(2000)}end`;
  const name = s.name(odd), i = await s.instructor({ name }), st = await s.student(4, name);
  await s.open(i, day);
  eq((await s.read(st)).name, name, 'name of the student');
  eq((await s.report(day.slice(0, 7))).find((r) => sameId(r.instructor_id, i.id))?.name, name, 'name of the instructor');
  const a = await s.bookOk(st, i, time(day, 10)), b = await s.bookOk(st, i, time(day, 12));
  good(await s.mark(a, i, { result: 'done', note: odd }), 200, 'mark with a note');
  eq((await s.lesson(st, a, day)).note, odd, 'note of the lesson');
  // A long text is stored whole or refused, never cut.
  const res = await s.mark(b, i, { result: 'done', note: long }), now = await s.lesson(st, b, day);
  if (worked(res)) ok(now.note === long, 'a long note was stored in part');
  else { refused(res, 'a long note'); eq(now.status, 'booked', 'status after a refused note'); }
  const made = await s.post('/students', s.admin, { name: long, birth_date: '1995-06-15', gearbox: 'manual' });
  if (worked(made)) ok((await s.read(made.json)).name === long, 'a long name was stored in part');
  else refused(made, 'a long name');
});

test('input', 'a body that is not JSON is refused and changes nothing', async (s) => {
  const i = await s.instructor(), st = await s.student(2), day = future()[7];
  await s.open(i, day);
  for (const raw of ['{"lessons": 5', 'lessons=5', '[]', '"5"', 'null', '']) {
    refused(await s.raw(`/students/${st.id}/purchases`, s.admin, raw), `a purchase with the body ${raw}`);
    refused(await s.raw('/lessons', st.key, raw), `a booking with the body ${raw}`);
  }
  await s.health();
  await s.hasCredits(st, 2, 'after the refusals');
  await s.bookOk(st, i, time(day, 10));
});

test('input', 'ids that are not ids are refused and change nothing', async (s) => {
  const i = await s.instructor(), st = await s.student(2), day = future()[8];
  await s.open(i, day);
  for (const id of ['abc', '-1', '99999999999999999999', "1' OR '1'='1", randomUUID()]) {
    const at = encodeURIComponent(id);
    refused(await s.get(`/students/${at}`, s.admin), `read the student ${id}`);
    refused(await s.buy({ id: at }, 5), `buy for the student ${id}`);
    refused(await s.cancel({ id: at }), `cancel the lesson ${id}`);
    refused(await s.mark({ id: at }, i, { result: 'done' }), `mark the lesson ${id}`);
    refused(await s.result({ id: at }, true), `result of the exam ${id}`);
    stands(await s.get(`/instructors/${at}/free?day=${day}`, st.key), `free hours of the instructor ${id}`);
    refused(await s.book(st, { id }, time(day, 10)), `book with the instructor ${id}`);
    refused(await s.book({ id }, i, time(day, 10), 'admin'), `book for the student ${id}`);
  }
  refused(await s.book(st, {}, time(day, 10)), 'book without an instructor');
  refused(await s.book({}, i, time(day, 10), 'admin'), 'the back office books without a student');
  await s.hasCredits(st, 2, 'after the refusals');
  eq((await s.lessons(i, day)).length, 0, 'lessons of the instructor');
});

export const tests = list;
