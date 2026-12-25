// A small service in memory for the driving school: the same sound reference of full.md as bed.mjs, for hazards.mjs.
// `flags`: with the flag on, the service has a fault that a tired developer or a coding agent leaves there.
// `sound`: with the flag on, the service has another design, different and correct.
import { createServer } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';

export const flags = [
  // looks first and writes later, with something in between
  'race-credits', 'race-student-day', 'race-instructor-day', 'race-same-start', 'race-opening', 'race-cancel', 'race-mark', 'race-exam',
  'race-exam-credits', 'race-registration', 'race-result', 'race-pass-refund', 'race-pass-booking', 'lost-purchase', 'lost-booking',
  // the same call again
  'again-purchase', 'again-last-answer', 'again-cancelled', 'again-other-body', 'again-mark',
  // whose the thing is
  'any-instructor-cancels', 'body-names-student', 'body-names-instructor', 'query-names-person', 'instructor-sells', 'instructor-books',
  'student-reads-report', 'no-key-cancels', 'part-of-key', 'key-shown', 'key-in-report',
  // what comes in
  'loose-lessons', 'loose-hourly', 'day-rolls-over', 'end-before-start', 'long-text-cut', 'text-escaped', 'bad-json-500', 'bad-id-500', 'any-result',
];
export const sound = [
  'uuid-ids', 'codes-404', 'codes-400', 'codes-422', 'codes-403', 'extra-fields', 'repeat-busy', 'repeat-other-refused', 'same-result-again',
  'slow', 'one-by-one', 'busy-refused', 'names-refused', 'any-length',
];

const HOUR = 3600e3, DAY = 24 * HOUR;
class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const no = (status, message) => { throw new Refusal(status, message); };
const need = (cond, message) => { if (!cond) no(422, message); };
const clash = (cond, message) => { if (cond) no(409, message); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const dayMs = (day) => Date.parse(`${day}T00:00:00Z`);
const weekday = (day) => new Date(dayMs(day)).getUTCDay();

// `delay` is [from, to]: a wait at random in every answer, in ms.
export async function start({ port = 0, adminKey, flags: given = [], delay = null }) {
  const set = new Set(given);
  const on = (flag) => set.has(flag);
  const instructors = [], students = [], openings = [], lessons = [], exams = [], purchases = [];
  const keys = new Map(), done = new Map(), busy = new Set();
  if (on('slow')) delay = [50, 150];
  const pause = (...list) => (list.some(on) ? wait(25) : null);
  let last = 0;
  const ids = () => { last += 1; return { id: on('uuid-ids') ? randomUUID() : last, seq: last }; };
  const newKey = (who) => { const key = randomBytes(18).toString('hex'); keys.set(key, who); return key; };
  function find(list, value, what) {
    if (on('bad-id-500') && !(/^\d+$/.test(String(value)) && Number(value) < 2 ** 31)) throw new Error('invalid input syntax for type integer');
    if (!['string', 'number'].includes(typeof value)) no(422, `${what} must be an id`);
    return list.find((x) => String(x.id) === String(value)) ?? no(404, `no such ${what}`);
  }

  function words(v, what) {
    need(typeof v === 'string' && v.trim().length > 0, what);
    if (on('long-text-cut')) return v.slice(0, 255);
    need(on('any-length') || v.length <= 1000, `${what} is too long`);
    return on('text-escaped') ? v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll("'", '&#39;') : v;
  }
  function time(v, what) {
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v), `${what} must be a time`);
    const [y, mo, d, h, mi, s] = v.match(/\d+/g).map(Number), ms = Date.UTC(y, mo - 1, d, h, mi, s);
    need(on('day-rolls-over') || iso(ms) === v, `${what} must be a real time`);
    return ms;
  }
  function date(v, what) {
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v), `${what} must be a day`);
    const [y, mo, d] = v.split('-').map(Number), day = dayOf(Date.UTC(y, mo - 1, d));
    need(on('day-rolls-over') || day === v, `${what} must be a real day`);
    return day;
  }

  const more = (o) => (on('extra-fields') ? { ...o, created_at: '2030-01-01T00:00:00Z', version: 3, links: { self: '/x' } } : o);
  const showInstructor = (i) => more({ id: i.id, name: i.name, gearbox: i.gearbox, hourly_minor: i.hourly });
  const showExam = (e) => more({ id: e.id, student_id: e.student.id, status: e.status, day: e.day });
  const examsOf = (s) => exams.filter((e) => e.student === s).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.seq - b.seq));
  const showStudent = (s) => more({ id: s.id, name: s.name, birth_date: s.birth, gearbox: s.gearbox, credits: s.credits, exams: examsOf(s).map(showExam) });
  const showLesson = (l) => more({ id: l.id, student_id: l.student.id, instructor_id: l.instructor.id, status: l.status, start: iso(l.start), end: iso(l.start + HOUR), note: l.note });

  const counted = (key, who, day) => lessons.filter((l) => l[key] === who && dayOf(l.start) === day && l.status !== 'cancelled').length;
  const full = (i, day) => counted('instructor', i, day) >= 6;
  const inOpening = (i, start) => start % HOUR === 0 && openings.some((o) => o.instructor === i && o.start <= start && o.end >= start + HOUR);
  const taken = (i, start) => lessons.some((l) => l.instructor === i && l.start === start && (l.status !== 'cancelled' || l.by === 'instructor'));
  const free = (i, start) => inOpening(i, start) && !taken(i, start) && !full(i, dayOf(start));

  // The same key from the same caller gets what the first call created, also when both come at the same moment.
  async function once(call, make) {
    const key = call.headers['idempotency-key'];
    if (!key) return make();
    const slot = JSON.stringify([call.who.role, call.who.it?.id ?? 0, call.kind, key, ...(on('again-other-body') ? [call.body] : [])]);
    const sent = JSON.stringify([call.params, call.body]);
    if (on('again-purchase') && call.kind.includes('purchases')) { // looks for the key, and stores it at the end
      if (done.has(slot)) return done.get(slot).answer;
      await wait(25);
      const answer = await make();
      done.set(slot, { answer });
      return answer;
    }
    if (on('again-last-answer') && call.kind.endsWith('/lessons')) { // stores the answer of the last one, a refusal too
      const before = done.get(slot);
      if (before) return before.answer ?? no(409, before.refusal);
      await wait(25);
      try { const answer = await make(); done.set(slot, { answer }); return answer; } catch (e) { done.set(slot, { refusal: e.message }); throw e; }
    }
    const before = done.get(slot);
    const forgotten = on('again-cancelled') && before && lessons.some((l) => l.status === 'cancelled' && l.id === before.value?.id);
    if (before && !forgotten) {
      if (on('repeat-other-refused') && before.sent !== sent) no(422, 'the key was used for another call');
      if (on('repeat-busy') && !before.value) no(409, 'the first call is still at work');
      return before.answer;
    }
    const entry = { sent, value: null, answer: null };
    entry.answer = (async () => { if (on('repeat-busy')) await wait(5); return make(); })();
    done.set(slot, entry);
    try { entry.value = await entry.answer; return entry.value; } catch (e) { done.delete(slot); throw e; }
  }
  function studentFor({ who, body }) {
    if (who.role === 'student') {
      if (on('body-names-student') && body.student_id !== undefined) return find(students, body.student_id, 'student');
      if (on('names-refused') && body.student_id !== undefined && String(body.student_id) !== String(who.it.id)) no(403, 'not you');
      return who.it;
    }
    need(body.student_id !== undefined && body.student_id !== null, 'student_id is missing');
    return find(students, body.student_id, 'student');
  }
  const passed = (s) => exams.some((e) => e.student === s && e.status === 'passed');

  const routes = [
    ['POST', '/instructors', ['admin'], 201, ({ body }) => {
      const name = words(body.name, 'name');
      need(['manual', 'automatic'].includes(body.gearbox), 'gearbox');
      need(on('loose-hourly') ? typeof body.hourly_minor === 'number' : Number.isSafeInteger(body.hourly_minor) && body.hourly_minor >= 0, 'hourly_minor');
      const it = { ...ids(), name, gearbox: body.gearbox, hourly: body.hourly_minor };
      instructors.push(it);
      it.key = newKey({ role: 'instructor', it });
      return { ...showInstructor(it), api_key: it.key };
    }],
    ['POST', '/students', ['admin'], 201, ({ body }) => {
      const name = words(body.name, 'name');
      need(['manual', 'automatic'].includes(body.gearbox), 'gearbox');
      const it = { ...ids(), name, birth: date(body.birth_date, 'birth_date'), gearbox: body.gearbox, credits: 0 };
      students.push(it);
      it.key = newKey({ role: 'student', it });
      return { ...showStudent(it), api_key: it.key };
    }],
    ['GET', '/students/:id', ['student', 'instructor', 'admin'], 200, ({ who, params }) => {
      if (who.role === 'student' && String(who.it.id) !== params[0]) no(403, 'not yours');
      const s = find(students, params[0], 'student');
      if (who.role === 'instructor' && !lessons.some((l) => l.student === s && l.instructor === who.it)) no(403, 'not your student');
      return on('key-shown') && who.role === 'instructor' ? { ...showStudent(s), api_key: s.key } : showStudent(s);
    }],
    ['POST', '/students/:id/purchases', on('instructor-sells') ? ['admin', 'instructor'] : ['admin'], 201, (call) => once(call, async () => {
      const s = find(students, call.params[0], 'student'), n = call.body.lessons;
      need(on('loose-lessons') ? Number(n) <= 40 : Number.isInteger(n) && n >= 1 && n <= 40, 'lessons');
      let fee = purchases.some((p) => p.student === s) ? 0 : 5000;
      const had = s.credits;
      await pause('race-registration', 'lost-purchase');
      if (!on('race-registration')) fee = purchases.some((p) => p.student === s) ? 0 : 5000;
      const p = { ...ids(), student: s, lessons: n, price: n * (n >= 10 ? 3600 : 4000) + fee };
      purchases.push(p);
      s.credits = (on('lost-purchase') ? had : s.credits) + n;
      return more({ id: p.id, student_id: s.id, lessons: n, price_minor: p.price });
    })],
    ['POST', '/openings', ['instructor'], 201, async ({ who, body }) => {
      const from = time(body.start, 'start'), to = time(body.end, 'end');
      let i = who.it;
      if (body.instructor_id !== undefined) {
        if (on('body-names-instructor')) i = find(instructors, body.instructor_id, 'instructor');
        if (on('names-refused') && String(body.instructor_id) !== String(i.id)) no(403, 'not you');
      }
      need(on('end-before-start') || to > from, 'end must be after start');
      for (let d = dayMs(dayOf(from)); d <= to; d += DAY) need(weekday(dayOf(d)) !== 0, 'closed on Sundays');
      need(from >= dayMs(dayOf(from)) + 7 * HOUR && to <= dayMs(dayOf(from)) + 22 * HOUR, 'between 07:00 and 22:00 of one day');
      clash(openings.some((o) => o.instructor === i && o.start < to && from < o.end), 'overlaps another opening');
      await pause('race-opening');
      const o = { ...ids(), instructor: i, start: from, end: to };
      openings.push(o);
      return more({ id: o.id, instructor_id: i.id, start: iso(from), end: iso(to) });
    }],
    ['GET', '/instructors/:id/free', ['student', 'instructor', 'admin'], 200, ({ params, query }) => {
      const i = find(instructors, params[0], 'instructor'), from = dayMs(date(query.get('day'), 'day')), out = [];
      for (let h = 0; h < 24; h++) if (free(i, from + h * HOUR) && from + h * HOUR > Date.now()) out.push(iso(from + h * HOUR));
      return more({ free: out });
    }],
    ['POST', '/lessons', on('instructor-books') ? ['student', 'admin', 'instructor'] : ['student', 'admin'], 201, (call) => once(call, async () => {
      const { who, body } = call, mine = who.role === 'student', now = Date.now();
      const s = studentFor(call), i = find(instructors, body.instructor_id, 'instructor'), at = time(body.start, 'start'), day = dayOf(at);
      need(s.gearbox === i.gearbox, 'another gearbox');
      need(`${Number(s.birth.slice(0, 4)) + 17}${s.birth.slice(4)}` <= day, 'too young');
      need(at - now <= 30 * DAY, 'more than 30 days ahead');
      need(!mine || at - now >= 2 * HOUR, 'less than 2 hours before');
      clash(!inOpening(i, at), 'not a free hour');
      // What another call can change in the meantime. `again`: the second look, just before writing.
      const look = (again) => {
        const skip = (flag) => again && on(flag);
        clash(!skip('race-pass-booking') && passed(s), 'the student has passed');
        clash(mine && lessons.filter((l) => l.student === s && l.status === 'missed').length >= 3, 'too many missed lessons');
        clash(taken(i, at), 'not a free hour');
        clash(!skip('race-instructor-day') && full(i, day), 'the day of the instructor is full');
        clash(!skip('race-same-start') && lessons.some((l) => l.student === s && l.start === at && l.status !== 'cancelled'), 'two lessons at once');
        clash(!skip('race-student-day') && counted('student', s, day) >= 2, 'two lessons that day already');
        clash(!skip('race-credits') && s.credits < 1, 'no credits');
      };
      look(false);
      const had = s.credits;
      await pause('race-pass-booking', 'race-instructor-day', 'race-same-start', 'race-student-day', 'race-credits', 'lost-booking');
      look(true);
      const l = { ...ids(), student: s, instructor: i, status: 'booked', start: at, note: null, by: null };
      lessons.push(l);
      s.credits = (on('lost-booking') ? had : s.credits) - 1;
      return showLesson(l);
    })],
    ['GET', '/lessons', ['student', 'instructor'], 200, ({ who, query }) => {
      const from = date(query.get('from'), 'from'), to = date(query.get('to'), 'to');
      let mine = (l) => l[who.role] === who.it;
      if (on('query-names-person')) for (const role of ['student', 'instructor']) if (query.get(`${role}_id`)) mine = (l) => String(l[role].id) === query.get(`${role}_id`);
      const own = lessons.filter((l) => mine(l) && dayOf(l.start) >= from && dayOf(l.start) <= to).sort((a, b) => a.start - b.start || a.seq - b.seq);
      return more({ lessons: own.map(showLesson) });
    }],
    ['POST', '/lessons/:id/cancel', ['student', 'instructor', 'admin'], 200, async ({ who, params }) => {
      const l = find(lessons, params[0], 'lesson'), now = Date.now();
      if (who.role !== 'admin' && l[who.role] !== who.it && !(on('any-instructor-cancels') && who.role === 'instructor')) no(403, 'not yours');
      if (l.status === 'cancelled') return showLesson(l);
      clash(l.status !== 'booked', 'not booked');
      clash(l.start <= now, 'already started');
      await pause('race-cancel');
      l.status = 'cancelled'; l.by = who.role;
      if (who.role !== 'student' || l.start - now >= DAY) l.student.credits += 1;
      return showLesson(l);
    }],
    ['POST', '/lessons/:id/mark', ['instructor'], 200, async ({ who, params, body }) => {
      const l = find(lessons, params[0], 'lesson');
      if (l.instructor !== who.it) no(403, 'not yours');
      need(['done', 'missed'].includes(body.result) || (on('any-result') && body.result), 'result');
      const note = body.note === undefined || body.note === null ? null : words(body.note, 'note');
      if (on('same-result-again') && l.status === body.result) return showLesson(l);
      clash(l.status !== 'booked' && !(on('again-mark') && l.status === body.result), 'not booked');
      clash(l.start + HOUR > Date.now(), 'not over yet');
      await pause('race-mark');
      l.status = body.result; l.note = note;
      return showLesson(l);
    }],
    ['POST', '/exams', ['student', 'admin'], 201, (call) => once(call, async () => {
      const s = studentFor(call), day = date(call.body.day, 'day');
      need([2, 4].includes(weekday(day)), 'Tuesdays and Thursdays only');
      need(call.who.role !== 'student' || dayMs(day) - dayMs(dayOf(Date.now())) >= 7 * DAY, 'less than 7 days before');
      clash(lessons.filter((l) => l.student === s && l.status === 'done').length < 10, 'fewer than 10 lessons');
      const look = (again) => {
        const mine = exams.filter((e) => e.student === s);
        clash(passed(s), 'the student has passed');
        clash(!(again && on('race-exam')) && mine.some((e) => e.status === 'booked'), 'another exam is booked');
        clash(mine.some((e) => e.status === 'failed' && dayMs(day) - dayMs(e.day) < 15 * DAY), 'too soon after a failed one');
        clash(!(again && on('race-exam-credits')) && s.credits < 2, 'not enough credits');
      };
      look(false);
      await pause('race-exam', 'race-exam-credits');
      look(true);
      const e = { ...ids(), student: s, status: 'booked', day };
      exams.push(e);
      s.credits -= 2;
      return showExam(e);
    })],
    ['POST', '/exams/:id/result', ['admin'], 200, async ({ params, body }) => {
      const e = find(exams, params[0], 'exam'), now = Date.now();
      need(on('any-result') || typeof body.passed === 'boolean', 'passed');
      const status = body.passed ? 'passed' : 'failed';
      if (on('same-result-again') && e.status === status) return showExam(e);
      clash(e.status !== 'booked', 'the result is final');
      clash(dayOf(now) < e.day, 'before its day');
      await pause('race-result');
      e.status = status;
      if (status === 'passed') {
        const ahead = lessons.filter((x) => x.student === e.student && x.status === 'booked' && x.start > now);
        await pause('race-pass-refund');
        for (const l of ahead) { l.status = 'cancelled'; l.by = 'school'; e.student.credits += 1; }
      }
      return showExam(e);
    }],
    ['GET', '/reports/instructors', on('student-reads-report') ? ['admin', 'student'] : ['admin'], 200, ({ query }) => {
      const month = query.get('month');
      need(/^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? ''), 'month');
      const rows = instructors.map((i) => {
        const own = lessons.filter((l) => l.instructor === i && iso(l.start).startsWith(month) && ['done', 'missed'].includes(l.status));
        let pay = 0; // in eighths of a cent
        for (const l of own) { const whole = i.hourly * (new Date(l.start).getUTCHours() >= 20 ? 10 : 8); pay += l.status === 'done' ? whole : whole / 2; }
        const count = (status) => own.filter((l) => l.status === status).length;
        return more({ instructor_id: i.id, name: i.name, done: count('done'), missed: count('missed'), pay_minor: Math.floor((pay + 4) / 8), ...(on('key-in-report') ? { api_key: i.key } : {}) });
      });
      rows.sort((a, b) => b.pay_minor - a.pay_minor || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      return more({ month, instructors: rows });
    }],
  ].map(([method, path, roles, status, run]) => ({ method, roles, status, run, kind: `${method} ${path}`, match: new RegExp(`^${path.replaceAll(':id', '([^/]+)')}$`) }));

  // Sound designs of the writes: all in one line, or a refusal while another write is at work on the same data.
  let line = Promise.resolve();
  function oneByOne(job) {
    const turn = line.then(async () => { await wait(1); return job(); });
    line = turn.catch(() => {});
    return turn;
  }
  async function orBusy(job) {
    clash(busy.size > 0, 'other changes are at work, try again');
    busy.add(1);
    try { await wait(3); return await job(); } finally { busy.clear(); }
  }

  async function answer(request) {
    const url = new URL(request.url, 'http://x');
    if (request.method === 'GET' && url.pathname === '/health') return [200, { status: 'ok' }];
    let raw = '';
    request.setEncoding('utf8');
    for await (const part of request) raw += part;
    const same = routes.filter((r) => r.match.test(url.pathname));
    if (!same.length) no(404, 'no such path');
    const route = same.find((r) => r.method === request.method) ?? no(405, 'no such method');
    const key = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
    const admin = key === adminKey || (on('part-of-key') && key && adminKey.startsWith(key)) || (on('no-key-cancels') && !key && route.kind.endsWith('/cancel'));
    const who = admin ? { role: 'admin' } : keys.get(key) ?? no(401, 'no valid key');
    if (!route.roles.includes(who.role)) no(403, 'not allowed');
    let body = {};
    if (request.method === 'POST' && raw) {
      try { body = JSON.parse(raw); } catch (e) { if (on('bad-json-500')) throw e; no(400, 'the body is not JSON'); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) no(400, 'the body must be an object');
    }
    const params = route.match.exec(url.pathname).slice(1).map(decodeURIComponent);
    const job = () => route.run({ who, body, params, query: url.searchParams, headers: request.headers, kind: route.kind });
    if (request.method === 'POST' && on('one-by-one')) return [route.status, await oneByOne(job)];
    if (request.method === 'POST' && on('busy-refused')) return [route.status, await orBusy(job)];
    return [route.status, await job()];
  }
  const code = (status) => {
    if (status === 401 && on('codes-403')) return 403;
    if (status === 403 && on('codes-404')) return 404;
    if (status === 422 && on('codes-400')) return 400;
    if (status === 409 && on('codes-422')) return 422;
    return status;
  };

  const server = createServer(async (request, response) => {
    let status, body;
    const some = () => wait((delay[0] + Math.random() * (delay[1] - delay[0])) / 2);
    if (delay) await some(); // half before the work, so that calls also change their order, and half after it
    try { [status, body] = await answer(request); } catch (e) { status = e instanceof Refusal ? code(e.status) : 500; body = { error: e instanceof Refusal ? e.message : 'internal error' }; }
    if (delay) await some();
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(body));
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return { port: server.address().port, close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }) };
}
