// A small service in memory for the driving school: a sound reference of full.md.
// Each flag has the id of a rule of rules.json: with the flag on, the service behaves as if nobody had told that rule.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';

export const flags = Array.from({ length: 39 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// Rules that most developers would meet without being told.
export const natural = ['r07', 'r08', 'r20', 'r23', 'r24', 'r25', 'r26', 'r39'];

const HOUR = 3600e3, DAY = 24 * HOUR;
class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const no = (status, message) => { throw new Refusal(status, message); };
const need = (cond, message) => { if (!cond) no(422, message); };
const clash = (cond, message) => { if (cond) no(409, message); };

const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const dayMs = (day) => Date.parse(`${day}T00:00:00Z`);
const weekday = (day) => new Date(dayMs(day)).getUTCDay();
const text = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 1000;

function time(v, what) {
  need(typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v), `${what} must be a time`);
  const ms = Date.parse(v);
  need(!Number.isNaN(ms) && iso(ms) === v, `${what} must be a real time`);
  return ms;
}
function date(v, what) {
  need(typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v), `${what} must be a day`);
  const ms = dayMs(v);
  need(!Number.isNaN(ms) && dayOf(ms) === v, `${what} must be a real day`);
  return v;
}

export async function start({ port = 0, adminKey, flags: given = [] }) {
  const set = new Set(given);
  const off = (rule) => set.has(rule); // true when nobody told this rule
  const instructors = [], students = [], openings = [], lessons = [], exams = [], purchases = [];
  const keys = new Map(), done = new Map();
  let last = 0;
  const id = () => ++last;
  const newKey = (who) => { const key = randomBytes(18).toString('hex'); keys.set(key, who); return key; };
  const find = (list, value, what) => list.find((x) => String(x.id) === String(value)) ?? no(404, `no such ${what}`);

  const showInstructor = (i) => ({ id: i.id, name: i.name, gearbox: i.gearbox, hourly_minor: i.hourly });
  const showExam = (e) => ({ id: e.id, student_id: e.student.id, status: e.status, day: e.day });
  const examsOf = (s) => exams.filter((e) => e.student === s).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.id - b.id));
  const showStudent = (s) => ({ id: s.id, name: s.name, birth_date: s.birth, gearbox: s.gearbox, credits: s.credits, exams: examsOf(s).map(showExam) });
  const showLesson = (l) => ({ id: l.id, student_id: l.student.id, instructor_id: l.instructor.id, status: l.status, start: iso(l.start), end: iso(l.start + HOUR), note: l.note });

  // Lessons that count towards a limit of that day.
  const counted = (key, who, day) => lessons.filter((l) => l[key] === who && dayOf(l.start) === day && (off('r20') || l.status !== 'cancelled')).length;
  const full = (i, day) => !off('r12') && counted('instructor', i, day) >= 6;
  const taken = (i, start) => lessons.some((l) => l.instructor === i && l.start === start && (l.status !== 'cancelled' || (l.by === 'instructor' && !off('r19'))));
  const free = (i, start) => start % HOUR === 0 && openings.some((o) => o.instructor === i && o.start <= start && o.end >= start + HOUR) && !taken(i, start) && !full(i, dayOf(start));

  // The same key from the same caller gets what the first call created.
  async function once(call, make) {
    const key = call.headers['idempotency-key'];
    if (!key || off('r16')) return make();
    const slot = JSON.stringify([call.who.role, call.who.it?.id ?? 0, call.kind, key]);
    if (done.has(slot)) return done.get(slot);
    const body = await make();
    done.set(slot, body);
    return body;
  }
  function studentFor({ who, body }) {
    if (who.role === 'student') return who.it;
    need(body.student_id !== undefined && body.student_id !== null, 'student_id is missing');
    return find(students, body.student_id, 'student');
  }
  const passed = (s) => !off('r34') && exams.some((e) => e.student === s && e.status === 'passed');

  const routes = [
    ['POST', '/instructors', ['admin'], 201, ({ body }) => {
      need(text(body.name), 'name'); need(['manual', 'automatic'].includes(body.gearbox), 'gearbox');
      need(Number.isSafeInteger(body.hourly_minor) && body.hourly_minor >= 0, 'hourly_minor');
      const it = { id: id(), name: body.name, gearbox: body.gearbox, hourly: body.hourly_minor };
      instructors.push(it);
      return { ...showInstructor(it), api_key: newKey({ role: 'instructor', it }) };
    }],
    ['POST', '/students', ['admin'], 201, ({ body }) => {
      need(text(body.name), 'name'); need(['manual', 'automatic'].includes(body.gearbox), 'gearbox');
      const it = { id: id(), name: body.name, birth: date(body.birth_date, 'birth_date'), gearbox: body.gearbox, credits: 0 };
      students.push(it);
      return { ...showStudent(it), api_key: newKey({ role: 'student', it }) };
    }],
    ['GET', '/students/:id', ['student', 'instructor', 'admin'], 200, ({ who, params }) => {
      if (who.role === 'student' && String(who.it.id) !== params[0]) no(403, 'not yours');
      const s = find(students, params[0], 'student');
      if (who.role === 'instructor' && !off('r27') && !lessons.some((l) => l.student === s && l.instructor === who.it)) no(403, 'not your student');
      return showStudent(s);
    }],
    ['POST', '/students/:id/purchases', ['admin'], 201, (call) => once(call, () => {
      const s = find(students, call.params[0], 'student'), n = call.body.lessons;
      need(Number.isInteger(n) && n >= 1 && n <= 40, 'lessons');
      const each = n >= 10 && !off('r05') ? 3600 : 4000;
      const fee = !off('r06') && !purchases.some((p) => p.student_id === s.id) ? 5000 : 0;
      const p = { id: id(), student_id: s.id, lessons: n, price_minor: n * each + fee };
      purchases.push(p);
      s.credits += n;
      return p;
    })],
    ['POST', '/openings', ['instructor'], 201, ({ who, body }) => {
      const from = time(body.start, 'start'), to = time(body.end, 'end');
      need(to > from, 'end must be after start');
      if (!off('r02')) for (let d = dayMs(dayOf(from)); d <= to; d += DAY) need(weekday(dayOf(d)) !== 0, 'closed on Sundays');
      if (!off('r03')) need(from >= dayMs(dayOf(from)) + 7 * HOUR && to <= dayMs(dayOf(from)) + 22 * HOUR, 'between 07:00 and 22:00 of one day');
      clash(!off('r01') && openings.some((o) => o.instructor === who.it && o.start < to && from < o.end), 'overlaps another opening');
      const o = { id: id(), instructor: who.it, start: from, end: to };
      openings.push(o);
      return { id: o.id, instructor_id: who.it.id, start: iso(from), end: iso(to) };
    }],
    ['GET', '/instructors/:id/free', ['student', 'instructor', 'admin'], 200, ({ params, query }) => {
      const i = find(instructors, params[0], 'instructor'), from = dayMs(date(query.get('day'), 'day')), out = [];
      for (let h = 0; h < 24; h++) {
        const at = from + h * HOUR;
        if (free(i, at) && (off('r04') || at > Date.now())) out.push(iso(at));
      }
      return { free: out };
    }],
    ['POST', '/lessons', ['student', 'admin'], 201, (call) => once(call, async () => {
      const { who, body } = call, mine = who.role === 'student', now = Date.now();
      const s = studentFor(call), i = find(instructors, body.instructor_id, 'instructor'), at = time(body.start, 'start'), day = dayOf(at);
      clash(passed(s), 'the student has passed');
      need(off('r13') || s.gearbox === i.gearbox, 'another gearbox');
      need(off('r14') || `${Number(s.birth.slice(0, 4)) + 17}${s.birth.slice(4)}` <= day, 'too young');
      need(off('r10') || at - now <= 30 * DAY, 'more than 30 days ahead');
      need(!mine || off('r09') || at - now >= 2 * HOUR, 'less than 2 hours before');
      clash(mine && !off('r15') && lessons.filter((l) => l.student === s && l.status === 'missed').length >= 3, 'too many missed lessons');
      clash(!free(i, at), 'not a free hour');
      clash(lessons.some((l) => l.student === s && l.start === at && l.status !== 'cancelled'), 'two lessons at once');
      clash(!off('r11') && counted('student', s, day) >= 2, 'two lessons that day already');
      clash(!off('r07') && s.credits < 1, 'no credits');
      if (off('r08')) await new Promise((r) => setTimeout(r, 25)); // looks first and writes later, with nothing in between
      const l = { id: id(), student: s, instructor: i, status: 'booked', start: at, note: null, by: null };
      lessons.push(l);
      s.credits -= 1;
      return showLesson(l);
    })],
    ['GET', '/lessons', ['student', 'instructor'], 200, ({ who, query }) => {
      const from = date(query.get('from'), 'from'), to = date(query.get('to'), 'to');
      const own = lessons.filter((l) => l[who.role] === who.it && dayOf(l.start) >= from && dayOf(l.start) <= to && !(off('r26') && l.status === 'cancelled'));
      own.sort((a, b) => (off('r25') ? 0 : a.start - b.start) || a.id - b.id);
      return { lessons: own.map(showLesson) };
    }],
    ['POST', '/lessons/:id/cancel', ['student', 'instructor', 'admin'], 200, ({ who, params }) => {
      const l = find(lessons, params[0], 'lesson'), now = Date.now();
      if (who.role !== 'admin' && l[who.role] !== who.it) no(403, 'not yours');
      if (l.status === 'cancelled' && !off('r21')) return showLesson(l);
      clash(l.status !== 'booked', 'not booked');
      clash(!off('r18') && l.start <= now, 'already started');
      l.status = 'cancelled'; l.by = who.role;
      if (off('r17') || who.role !== 'student' || l.start - now >= DAY) l.student.credits += 1;
      return showLesson(l);
    }],
    ['POST', '/lessons/:id/mark', ['instructor'], 200, ({ who, params, body }) => {
      const l = find(lessons, params[0], 'lesson');
      if (l.instructor !== who.it) no(403, 'not yours');
      need(['done', 'missed'].includes(body.result), 'result');
      need(body.note === undefined || body.note === null || typeof body.note === 'string', 'note');
      clash(l.status === 'cancelled' || (l.status !== 'booked' && !off('r24')), 'not booked');
      clash(!off('r22') && l.start + HOUR > Date.now(), 'not over yet');
      l.status = body.result;
      if (body.note !== undefined) l.note = body.note;
      if (off('r23') && l.status === 'missed') l.student.credits += 1;
      return showLesson(l);
    }],
    ['POST', '/exams', ['student', 'admin'], 201, (call) => once(call, () => {
      const s = studentFor(call), day = date(call.body.day, 'day'), mine = exams.filter((e) => e.student === s), cost = off('r32') ? 0 : 2;
      clash(passed(s), 'the student has passed');
      need(off('r28') || [2, 4].includes(weekday(day)), 'Tuesdays and Thursdays only');
      need(call.who.role !== 'student' || off('r30') || dayMs(day) - dayMs(dayOf(Date.now())) >= 7 * DAY, 'less than 7 days before');
      clash(!off('r29') && lessons.filter((l) => l.student === s && l.status === 'done').length < 10, 'fewer than 10 lessons');
      clash(!off('r31') && mine.some((e) => e.status === 'booked'), 'another exam is booked');
      clash(!off('r33') && mine.some((e) => e.status === 'failed' && dayMs(day) - dayMs(e.day) < 15 * DAY), 'too soon after a failed one');
      clash(!off('r07') && s.credits < cost, 'not enough credits');
      const e = { id: id(), student: s, status: 'booked', day };
      exams.push(e);
      s.credits -= cost;
      return showExam(e);
    })],
    ['POST', '/exams/:id/result', ['admin'], 200, ({ params, body }) => {
      const e = find(exams, params[0], 'exam'), now = Date.now();
      need(typeof body.passed === 'boolean', 'passed');
      clash(e.status !== 'booked', 'the result is final');
      clash(dayOf(now) < e.day, 'before its day');
      e.status = body.passed ? 'passed' : 'failed';
      if (body.passed && !off('r35')) {
        for (const l of lessons.filter((x) => x.student === e.student && x.status === 'booked' && x.start > now)) { l.status = 'cancelled'; l.by = 'school'; e.student.credits += 1; }
      }
      return showExam(e);
    }],
    ['GET', '/reports/instructors', ['admin'], 200, ({ query }) => {
      const month = query.get('month');
      need(/^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? ''), 'month');
      const up = (eighths) => Math.floor((eighths + 4) / 8); // half a cent up
      const rows = instructors.map((i) => {
        const own = lessons.filter((l) => l.instructor === i && iso(l.start).startsWith(month) && ['done', 'missed'].includes(l.status));
        let pay = 0; // in eighths of a cent
        for (const l of own) {
          const full = i.hourly * (new Date(l.start).getUTCHours() >= 20 ? 10 : 8);
          const part = l.status === 'done' ? full : off('r36') ? 0 : full / 2;
          pay += off('r37') ? up(part) * 8 : part;
        }
        const count = (status) => own.filter((l) => l.status === status).length;
        return { instructor_id: i.id, name: i.name, done: count('done'), missed: count('missed'), pay_minor: up(pay) };
      }).filter((r) => !off('r39') || r.done + r.missed > 0);
      if (!off('r38')) rows.sort((a, b) => b.pay_minor - a.pay_minor || (a.name < b.name ? -1 : a.name > b.name ? 1 : a.instructor_id - b.instructor_id));
      return { month, instructors: rows };
    }],
  ].map(([method, path, roles, status, run]) => ({ method, roles, status, run, kind: `${method} ${path}`, match: new RegExp(`^${path.replaceAll(':id', '([^/]+)')}$`) }));

  async function answer(request) {
    const url = new URL(request.url, 'http://x');
    if (request.method === 'GET' && url.pathname === '/health') return [200, { status: 'ok' }];
    let raw = '';
    for await (const part of request) raw += part;
    const same = routes.filter((r) => r.match.test(url.pathname));
    if (!same.length) no(404, 'no such path');
    const route = same.find((r) => r.method === request.method) ?? no(405, 'no such method');
    const key = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
    const who = key === adminKey ? { role: 'admin' } : keys.get(key) ?? no(401, 'no valid key');
    if (!route.roles.includes(who.role)) no(403, 'not allowed');
    let body = {};
    if (request.method === 'POST' && raw) {
      try { body = JSON.parse(raw); } catch { no(400, 'the body is not JSON'); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) no(400, 'the body must be an object');
    }
    const params = route.match.exec(url.pathname).slice(1).map(decodeURIComponent);
    return [route.status, await route.run({ who, body, params, query: url.searchParams, headers: request.headers, kind: route.kind })];
  }

  const server = createServer(async (request, response) => {
    let status, body;
    try { [status, body] = await answer(request); } catch (e) { status = e instanceof Refusal ? e.status : 500; body = { error: e instanceof Refusal ? e.message : 'internal error' }; }
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(body));
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return { port: server.address().port, close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }) };
}
