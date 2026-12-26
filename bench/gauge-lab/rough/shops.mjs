// What rough.mjs has to know of each business: how to make ordinary jobs that do not touch each other, how to read what one of
// them leaves, and what each kind of trouble should not change. A job is one call, and `read` gives what the service says about
// it, without ids or names. What it says before the job and after it is learned from one job that nobody disturbs, so a service
// is compared with itself and never with a rule of its brief. There are three types of job in each business: `main` is what
// people order, `side` is a call about money or stock with a key of its own, and `undo` changes several things and has no key.
import { randomUUID } from 'node:crypto';

const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
export class Fail extends Error {}
export const say = (cond, why) => { if (!cond) throw new Fail(why); };
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const dayOf = (ms) => iso(ms).slice(0, 10);
const ms = (day) => Date.parse(`${day}T00:00:00Z`);
const plus = (day, n) => dayOf(ms(day) + n * DAY);
const sunday = (day) => new Date(ms(day)).getUTCDay() === 0;
const yes = (answers) => answers.filter((r) => r.good).length; // to how many it said yes
const monthOf = (day) => day.slice(0, 7);
const range = (n) => Array.from({ length: n }, (_, i) => i);
const same = (a, b) => String(a) === String(b);
const at = (time) => Date.parse(time); // two ways to write one moment are the same moment
const letters = (i) => String.fromCharCode(65 + Math.floor(i / 26)) + String.fromCharCode(65 + (i % 26));
const tag = () => randomUUID().slice(0, 8);
const path = (id) => encodeURIComponent(String(id));
// Open days (not Sunday) from `day` on; with a negative step, backwards.
const openDays = (day, n, step = 1) => { const out = []; for (let d = day; out.length < n; d = plus(d, step)) if (!sunday(d)) out.push(d); return out; };

// ------------------------------------------------------------------------------------------------ driving
const driving = {
  async open(w) { w.days = openDays(plus(w.today(), 4), 3); w.free = []; },
  async teacher(w, days, from = 7, to = 22) {
    const t = await w.must('POST', '/instructors', w.admin, { name: `T ${tag()}`, gearbox: 'manual', hourly_minor: 1000 });
    await w.many(days, async (d) => w.must('POST', '/openings', t.api_key, { start: `${d}T${String(from).padStart(2, '0')}:00:00Z`, end: `${d}T${to}:00:00Z` }));
    return t;
  },
  async student(w, credits, birth = '2000-03-01') {
    const s = await w.must('POST', '/students', w.admin, { name: `S ${tag()}`, birth_date: birth, gearbox: 'manual' });
    for (let left = credits; left > 0; left -= 40) await w.must('POST', `/students/${path(s.id)}/purchases`, w.admin, { lessons: Math.min(left, 40) }, randomUUID());
    return s;
  },
  async lessons(w, key, from, to = from) { return (await w.get(`/lessons?from=${from}&to=${to}`, key)).lessons; },
  async hours(w, t, day, key) { return (await w.get(`/instructors/${path(t.id)}/free?day=${day}`, key)).free.map(at); },
  async slots(w, n) {
    while (w.free.length < n) { const t = await this.teacher(w, w.days); for (const d of w.days) for (const h of range(5)) w.free.push({ t, day: d, start: `${d}T${String(8 + h).padStart(2, '0')}:00:00Z` }); }
    return w.free.splice(0, n);
  },
  async jobs(w, n, type) {
    if (type === 'side') return w.many(range(n), async () => {
      const s = await this.student(w, 0);
      return { call: { method: 'POST', path: `/students/${path(s.id)}/purchases`, key: w.admin, body: { lessons: 5 }, idem: randomUUID() }, read: async () => (await w.get(`/students/${path(s.id)}`, s.api_key)).credits };
    });
    const slots = await this.slots(w, n);
    return w.many(slots, async ({ t, day, start }) => {
      const s = await this.student(w, 3);
      const read = async () => {
        const [a, b, c] = [await w.get(`/students/${path(s.id)}`, s.api_key), await this.lessons(w, s.api_key, day), await this.hours(w, t, day, s.api_key)];
        return { credits: a.credits, lessons: b.map((l) => l.status), free: c.includes(at(start)) };
      };
      const book = { method: 'POST', path: '/lessons', key: s.api_key, body: { instructor_id: t.id, start }, idem: randomUUID() };
      if (type === 'main') return { call: book, read };
      const l = await w.must('POST', '/lessons', s.api_key, book.body, book.idem);
      return { call: { method: 'POST', path: `/lessons/${path(l.id)}/cancel`, key: s.api_key }, read };
    });
  },
  // One hour that many want, and one student who can pay for one lesson and asks for many.
  async crowd(w, n) {
    const [day] = w.days, t = await this.teacher(w, [day]), start = `${day}T09:00:00Z`;
    const all = await w.many(range(n), () => this.student(w, 1)), one = await this.student(w, 1), slots = await this.slots(w, 6);
    const calls = [...all.map((s) => ({ method: 'POST', path: '/lessons', key: s.api_key, body: { instructor_id: t.id, start }, idem: randomUUID() })),
      ...slots.map((x) => ({ method: 'POST', path: '/lessons', key: one.api_key, body: { instructor_id: x.t.id, start: x.start }, idem: randomUUID() }))];
    return { calls, check: async (answers) => {
      say(yes(answers.slice(0, n)) <= 1 && yes(answers.slice(n)) <= 1, 'it said yes to several who wanted the same');
      const got = (await this.lessons(w, t.api_key, day)).filter((l) => l.status === 'booked').length;
      say(got <= 1, 'one place went to several');
      const credits = (await w.many(all, (s) => w.get(`/students/${path(s.id)}`, s.api_key))).reduce((sum, s) => sum + s.credits, 0);
      say(credits === n - got, 'what was paid is not what was given');
      const mine = (await this.lessons(w, one.api_key, w.days[0], w.days.at(-1))).filter((l) => l.status === 'booked').length, left = (await w.get(`/students/${path(one.id)}`, one.api_key)).credits;
      say(mine <= 1 && left === 1 - mine, 'the same money was spent twice');
    } };
  },
  looks: (w) => [[`/reports/instructors?month=${monthOf(w.days[0])}`, w.admin]],
  refusals: async (w) => { const s = await driving.student(w, 0), [x] = await driving.slots(w, 1); return [
    { method: 'POST', path: '/lessons', key: s.api_key, body: { instructor_id: x.t.id, start: x.start }, idem: randomUUID() },
    { method: 'POST', path: '/exams', key: s.api_key, body: { day: plus(w.today(), 1) }, idem: randomUUID() }, { method: 'POST', path: '/instructors', key: s.api_key, body: {} }]; },
  first: () => range(6).flatMap(() => [
    { call: { method: 'POST', path: '/instructors', body: { name: `T ${tag()}`, gearbox: 'manual', hourly_minor: 1000 } }, own: (j) => `/instructors/${path(j.id)}/free?day=2031-05-10` },
    { call: { method: 'POST', path: '/students', body: { name: `S ${tag()}`, birth_date: '2000-03-01', gearbox: 'manual' } }, own: (j) => `/students/${path(j.id)}` },
    { call: { method: 'GET', path: '/reports/instructors?month=2031-05' } }]),
  // The lessons of one instructor over some months.
  async list(w) {
    const days = openDays(plus(w.today(), -2), 44, -1), t = await this.teacher(w, days), all = await w.many(range(3), () => this.student(w, 88));
    const make = days.flatMap((d) => range(6).map((h) => () => w.must('POST', '/lessons', w.admin, { student_id: all[h % 3].id, instructor_id: t.id, start: `${d}T${String(8 + h).padStart(2, '0')}:00:00Z` }, randomUUID())));
    return { make, enough: 130, read: async () => this.lessons(w, t.api_key, days.at(-1), days[0]) };
  },
  async zone(w) {
    const days = openDays(plus(w.today(), -2), 3, -1), t = await this.teacher(w, days), s = await this.student(w, 8), [d] = days, birth = `${Number(d.slice(0, 4)) - 17}${d.slice(4)}`;
    const hours = days.flatMap((x) => [`${x}T07:00:00Z`, `${x}T21:00:00Z`]);
    for (const start of hours) { const l = await w.must('POST', '/lessons', w.admin, { student_id: s.id, instructor_id: t.id, start }, randomUUID()); say(at(l.start) === at(start), 'a time comes back changed'); await w.must('POST', `/lessons/${path(l.id)}/mark`, t.api_key, { result: 'done' }); }
    for (const x of days) say((await this.lessons(w, t.api_key, x)).length === 2, 'a day has not what happened on it');
    const month = monthOf(d), mine = hours.filter((x) => x.startsWith(month)), row = (await w.get(`/reports/instructors?month=${month}`, w.admin)).instructors.find((x) => same(x.instructor_id, t.id));
    say(row?.done === mine.length, 'a month has not what happened in it');
    say(row.pay_minor === (mine.length / 2) * 2250, 'an hour of the day is taken for another');
    if (!birth.endsWith('02-29')) { const y = await this.student(w, 1, birth); say(y.birth_date === birth, 'a day comes back changed'); await w.must('POST', '/lessons', w.admin, { student_id: y.id, instructor_id: t.id, start: `${d}T12:00:00Z` }, randomUUID()); }
    const next = w.days[1], t2 = await this.teacher(w, [next]), free = await this.hours(w, t2, next, w.admin);
    say(free.length === 15 && free[0] === ms(next) + 7 * HOUR, 'the hours of a day are not those that were given');
  },
  // What `time` asks and can also be asked of days that are past already.
  async peace(w) {
    const [d] = openDays(plus(w.today(), -2), 1, -1), t = await this.teacher(w, [d]), s = await this.student(w, 1);
    say((await this.hours(w, t, d, s.api_key)).length === 0, 'what is past is offered');
    const l = await w.must('POST', '/lessons', w.admin, { student_id: s.id, instructor_id: t.id, start: `${d}T10:00:00Z` }, randomUUID());
    await w.call({ method: 'POST', path: `/lessons/${path(l.id)}/cancel`, key: s.api_key });
    say((await this.lessons(w, s.api_key, d))[0]?.status === 'booked', 'something that had already begun could be undone');
  },
  async time(w, jump) {
    const [d] = w.days, t = await this.teacher(w, [d]), s = await this.student(w, 4), ls = [];
    for (const h of [10, 12]) ls.push(await w.must('POST', '/lessons', s.api_key, { instructor_id: t.id, start: `${d}T${h}:00:00Z` }, randomUUID()));
    await jump(ms(d) + 10.5 * HOUR);
    await w.until(async () => { const free = await this.hours(w, t, d, s.api_key); return free.every((x) => x > ms(d) + 10.5 * HOUR) && free.includes(ms(d) + 15 * HOUR); }, 'what is already past is still offered');
    await w.call({ method: 'POST', path: `/lessons/${path(ls[0].id)}/cancel`, key: s.api_key });
    say((await this.lessons(w, s.api_key, d)).every((l) => l.status === 'booked'), 'something that had already begun could be undone');
    await jump(ms(d) + 13 * HOUR + MIN, true);
    await w.until(async () => (await w.call({ method: 'POST', path: `/lessons/${path(ls[1].id)}/mark`, key: t.api_key, body: { result: 'done' } })).good || (await this.lessons(w, s.api_key, d)).some((l) => l.status === 'done'), 'the time that passed while it was off does not count');
    say((await w.get(`/reports/instructors?month=${monthOf(d)}`, w.admin)).instructors.find((x) => same(x.instructor_id, t.id))?.pay_minor === 1000, 'the report does not have what happened');
  },
};

// ------------------------------------------------------------------------------------------------ library
const library = {
  async open(w, day = w.today()) { w.desk = await w.must('POST', '/people', w.admin, { name: `L ${tag()}`, role: 'librarian' }); w.day = day; await w.must('POST', '/day', w.admin, { day }); },
  member: (w) => w.must('POST', '/people', w.admin, { name: `M ${tag()}`, role: 'member', kind: 'adult', guardian_id: null }),
  async title(w, copies, price = 1800) { const name = `Title ${tag()}${tag()}`; return { ...(await w.must('POST', '/titles', w.admin, { name, author: 'Author', for_children: false, price_minor: price, copies })), name }; },
  lend: (w, m, copy) => w.must('POST', '/loans', w.desk.api_key, { member_id: m.id, copy_id: copy.id }),
  copies: async (w, t) => (await w.get(`/titles?search=${path(t.name)}`, w.desk.api_key)).titles.find((x) => same(x.id, t.id)).copies,
  person: (w, m) => w.get(`/people/${path(m.id)}`, w.desk.api_key),
  async debtor(w, price) { const m = await this.member(w), t = await this.title(w, 1, price), l = await this.lend(w, m, t.copies[0]); await w.must('POST', `/loans/${path(l.id)}/close`, w.admin, { outcome: 'lost' }); return m; },
  async jobs(w, n, type) {
    if (type === 'side') return w.many(range(n), async () => { const m = await this.debtor(w, 1800); return { call: { method: 'POST', path: `/people/${path(m.id)}/payments`, key: w.desk.api_key, body: { amount_minor: 300 }, idem: randomUUID() }, read: async () => (await this.person(w, m)).owed_minor }; });
    return w.many(range(n), async () => {
      const m = await this.member(w), t = await this.title(w, 1), [copy] = t.copies;
      const read = async () => {
        const p = await this.person(w, m), a = await w.get(`/people/${path(m.id)}/activity`, m.api_key), c = await this.copies(w, t);
        return { open: p.open_loans, owed: p.owed_minor, loans: a.loans.map((l) => [l.status, l.charge_minor]), copy: c.map((x) => x.status) };
      };
      if (type === 'main') return { call: { method: 'POST', path: '/loans', key: w.desk.api_key, body: { member_id: m.id, copy_id: copy.id } }, read };
      const l = await this.lend(w, m, copy);
      return { call: { method: 'POST', path: `/loans/${path(l.id)}/close`, key: w.admin, body: { outcome: 'lost' } }, read };
    });
  },
  async crowd(w, n) {
    const t = await this.title(w, 1), all = await w.many(range(n), () => this.member(w)), full = await this.member(w), titles = await w.many(range(10), () => this.title(w, 1)), debtor = await this.debtor(w, 500);
    for (const x of titles.slice(0, 4)) await this.lend(w, full, x.copies[0]);
    const lend = (m, c) => ({ method: 'POST', path: '/loans', key: w.desk.api_key, body: { member_id: m.id, copy_id: c.id } });
    const calls = [...all.map((m) => lend(m, t.copies[0])), ...titles.slice(4).map((x) => lend(full, x.copies[0])),
      ...range(6).map(() => ({ method: 'POST', path: `/people/${path(debtor.id)}/payments`, key: w.desk.api_key, body: { amount_minor: 500 }, idem: randomUUID() }))];
    return { calls, check: async (answers) => {
      say(yes(answers.slice(0, n)) <= 1 && yes(answers.slice(n, -6)) <= 1, 'it said yes to several who wanted the same');
      say((await w.many(all, (m) => this.person(w, m))).reduce((sum, p) => sum + p.open_loans, 0) <= 1, 'one thing went to several');
      say((await this.person(w, full)).open_loans <= 5, 'somebody got more than the limit');
      const left = (await this.person(w, debtor)).owed_minor, paid = yes(answers.slice(-6));
      say(paid <= 1 && left === 500 - 500 * paid, 'the same debt was paid twice');
    } };
  },
  looks: (w) => [['/titles', w.desk.api_key], [`/reports/month?month=${monthOf(w.day)}`, w.admin]],
  refusals: async (w) => { const m = await library.member(w); return [{ method: 'POST', path: '/loans', key: w.desk.api_key, body: { member_id: m.id, copy_id: 'nothing' } }, { method: 'POST', path: `/people/${path(m.id)}/payments`, key: w.desk.api_key, body: { amount_minor: 500 }, idem: randomUUID() }, { method: 'POST', path: '/titles', key: m.api_key, body: {} }]; },
  first: () => range(6).flatMap(() => [
    { call: { method: 'POST', path: '/people', body: { name: `M ${tag()}`, role: 'member', kind: 'adult', guardian_id: null } }, own: (j) => `/people/${path(j.id)}` },
    { call: { method: 'POST', path: '/titles', body: { name: `Title ${tag()}`, author: 'Author', for_children: false, price_minor: 1800, copies: 2 } } }, { call: { method: 'GET', path: '/titles' } }]),
  // The whole catalogue.
  async list(w) { const make = range(520).map(() => () => this.title(w, 1)); return { make, enough: 130, read: async () => (await w.get('/titles', w.desk.api_key)).titles }; },
  days: ['2031-05-01', '2031-05-22', '2031-05-31'],
  async zone(w) {
    const [d, due] = this.days, [m, m2] = [await this.member(w), await this.member(w)], t = await this.title(w, 1), l = await this.lend(w, m, t.copies[0]);
    say(l.lent_on === d && l.due_on === due, 'a day comes back changed');
    const r = await w.must('POST', '/reservations', m2.api_key, { title_id: t.id });
    say(r.reserved_on === d, 'a day comes back changed');
    const month = async (x) => (await w.get(`/reports/month?month=${x}`, w.admin));
    say((await month('2031-05')).loans === 1 && (await month('2031-04')).loans === 0, 'a month has not what happened in it');
    say((await w.must('POST', '/day', w.admin, { day: due })).day === due, 'a day comes back changed');
    const back = await w.must('POST', `/loans/${path(l.id)}/close`, w.admin, { outcome: 'returned' });
    say(back.charge_minor === 0 && back.closed_on === due, 'a day more or less was counted');
    const mine = (await w.get(`/people/${path(m2.id)}/activity`, m2.api_key)).reservations[0];
    say(mine.status === 'ready' && mine.collect_by === plus(due, 3), 'a day more or less was counted');
  },
  async time(w, jump) {
    const [m, m2] = [await this.member(w), await this.member(w)], t = await this.title(w, 1), t2 = await this.title(w, 1), l = await this.lend(w, m, t.copies[0]), l2 = await this.lend(w, m, t2.copies[0]);
    await w.must('POST', '/reservations', m2.api_key, { title_id: t2.id });
    await w.must('POST', `/loans/${path(l2.id)}/close`, w.admin, { outcome: 'returned' });
    const state = async () => { const a = await w.get(`/people/${path(m.id)}/activity`, m.api_key), b = await w.get(`/people/${path(m2.id)}/activity`, m2.api_key); return JSON.stringify([a.loans.map((x) => [x.status, x.due_on, x.charge_minor]), b.reservations.map((x) => [x.status, x.collect_by]), (await this.person(w, m)).owed_minor, (await this.person(w, m2)).owed_minor]); };
    const was = await state();
    await jump(w.now() + 40 * DAY);
    say(await state() === was, 'the clock changed what only a new day of the desk can change');
    await jump(w.now() + 40 * DAY, true);
    say(await state() === was, 'the clock changed what only a new day of the desk can change');
    const back = await w.must('POST', `/loans/${path(l.id)}/close`, w.admin, { outcome: 'returned' });
    say(back.charge_minor === 0 && back.closed_on === w.day, 'the clock changed what only a new day of the desk can change');
  },
};

// ------------------------------------------------------------------------------------------------ foodbank
const foodbank = {
  async open(w) { w.desk = await w.must('POST', '/people', w.admin, { name: `V ${tag()}`, role: 'volunteer' }); w.sessionDay = plus(w.today(), 5); w.main = await this.session(w, w.sessionDay, 500); w.far = plus(w.today(), 200); },
  session: (w, day, places, from = '08:00', to = '12:00') => w.must('POST', '/sessions', w.admin, { starts_at: `${day}T${from}:00Z`, ends_at: `${day}T${to}:00Z`, places }),
  household: (w, valid = plus(w.today(), 300)) => w.must('POST', '/people', w.admin, { name: `H ${tag()}`, role: 'household', members: 4, valid_until: valid, note: 'Ground floor' }),
  async product(w, stock) { const p = await w.must('POST', '/products', w.admin, { name: `P ${tag()}`, points: 3, value_minor: 250 }); if (stock) await w.must('POST', '/batches', w.desk.api_key, { product_id: p.id, quantity: stock, best_before: w.far }, randomUUID()); return p; },
  available: async (w, p) => (await w.get('/products', w.desk.api_key)).products.find((x) => same(x.id, p.id)).available,
  order: (s, h, p, quantity) => ({ method: 'POST', path: '/orders', key: h.api_key, body: { session_id: s.id, items: [{ product_id: p.id, quantity }] }, idem: randomUUID() }),
  async jobs(w, n, type) {
    if (type === 'side') return w.many(range(n), async () => { const p = await this.product(w, 0); return { call: { method: 'POST', path: '/batches', key: w.desk.api_key, body: { product_id: p.id, quantity: 40, best_before: w.far }, idem: randomUUID() }, read: () => this.available(w, p) }; });
    return w.many(range(n), async () => {
      const h = await this.household(w), p = await this.product(w, 10), call = this.order(w.main, h, p, 2);
      const read = async () => { const [a, b, c] = [await w.get('/orders', h.api_key), await w.get(`/households/${path(h.id)}`, h.api_key), await this.available(w, p)]; return { orders: a.orders.map((o) => [o.status, o.points]), points: b.points_left, available: c }; };
      if (type === 'main') return { call, read };
      const o = await w.must('POST', '/orders', h.api_key, call.body, call.idem);
      return { call: { method: 'POST', path: `/orders/${path(o.id)}/cancel`, key: h.api_key }, read };
    });
  },
  async crowd(w, n) {
    w.crowds = (w.crowds ?? 0) + 1;
    const s = await this.session(w, plus(w.sessionDay, 2 * w.crowds - 1), 1), s2 = await this.session(w, plus(w.sessionDay, 2 * w.crowds), 50), p = await this.product(w, 200), few = await this.product(w, 5);
    const all = await w.many(range(n), () => this.household(w)), others = await w.many(range(n), () => this.household(w));
    return { calls: [...all.map((h) => this.order(s, h, p, 1)), ...others.map((h) => this.order(s2, h, few, 5))], check: async (answers) => {
      say(yes(answers.slice(0, n)) <= 1 && yes(answers.slice(n)) <= 1, 'it said yes to several who wanted the same');
      const got = (await w.get(`/orders?session_id=${path(s.id)}`, w.desk.api_key)).orders.length, sold = (await w.get(`/orders?session_id=${path(s2.id)}`, w.desk.api_key)).orders.length;
      say(got <= 1, 'one place went to several');
      say(sold <= 1, 'the same food was promised twice');
      say(await this.available(w, p) === 200 - got && await this.available(w, few) === 5 - 5 * sold, 'the shelves do not have what the orders say');
    } };
  },
  looks: (w) => [['/products', w.desk.api_key], ['/sessions', w.desk.api_key], [`/reports/monthly?month=${monthOf(w.sessionDay)}`, w.admin]],
  refusals: async (w) => { const h = await foodbank.household(w), p = await foodbank.product(w, 1); return [foodbank.order(w.main, h, p, 4), { method: 'POST', path: '/batches', key: w.desk.api_key, body: { product_id: p.id, quantity: 4, best_before: w.today() }, idem: randomUUID() }, { method: 'POST', path: '/products', key: h.api_key, body: {} }]; },
  first: () => range(6).flatMap(() => [
    { call: { method: 'POST', path: '/people', body: { name: `H ${tag()}`, role: 'household', members: 4, valid_until: '2040-01-01', note: 'x' } }, own: (j) => `/households/${path(j.id)}` },
    { call: { method: 'POST', path: '/products', body: { name: `P ${tag()}`, points: 3, value_minor: 250 } } }, { call: { method: 'GET', path: '/products' } }]),
  // The sessions of some years.
  async list(w) { const make = range(260).map((i) => () => this.session(w, plus(w.sessionDay, 3 + Math.floor(i / 8)), 10, `${String(6 + 2 * (i % 8)).padStart(2, '0')}:00`, `${String(7 + 2 * (i % 8)).padStart(2, '0')}:00`)); return { make, enough: 130, read: async () => (await w.get('/sessions', w.desk.api_key)).sessions }; },
  async zone(w) {
    const today = w.today(), day = plus(today, 6), s = await this.session(w, day, 10, '00:30', '23:30'), h = await this.household(w, day), p = await this.product(w, 0), first = plus(today, 3);
    say(at(s.starts_at) === ms(day) + 30 * MIN && at(s.ends_at) === ms(day) + 23.5 * HOUR, 'a time comes back changed');
    say(h.valid_until === day, 'a day comes back changed');
    const b = await w.must('POST', '/batches', w.desk.api_key, { product_id: p.id, quantity: 3, best_before: first }, randomUUID());
    say(b.best_before === first && await this.available(w, p) === 3, 'a day comes back changed');
    await w.call({ method: 'POST', path: '/batches', key: w.desk.api_key, body: { product_id: p.id, quantity: 5, best_before: plus(today, 2) }, idem: randomUUID() });
    say(await this.available(w, p) === 3, 'today is not the day in UTC');
    await w.must('POST', '/batches', w.desk.api_key, { product_id: p.id, quantity: 2, best_before: day }, randomUUID());
    await w.must('POST', '/orders', h.api_key, { session_id: s.id, items: [{ product_id: p.id, quantity: 2 }] }, randomUUID());
    say(await this.available(w, p) === 3, 'the shelves do not have what the orders say');
  },
  async time(w, jump) {
    const d1 = plus(w.today(), 3), d2 = plus(w.today(), 7), d3 = plus(w.today(), 12), p = await this.product(w, 10), [s1, s2, s3] = [await this.session(w, d1, 5), await this.session(w, d2, 5), await this.session(w, d3, 5)], [h, h2] = [await this.household(w), await this.household(w)];
    const status = async (x) => (await w.get('/orders', x.api_key)).orders.map((o) => o.status).join();
    const send = (x, s, n = 3) => w.must('POST', '/orders', x.api_key, this.order(s, x, p, n).body, randomUUID());
    await send(h, s1); const o2 = await send(h2, s1, 1);
    await jump(ms(d1) + 12.5 * HOUR);
    say(await status(h) === 'booked', 'something ended before its time');
    await w.must('POST', `/orders/${path(o2.id)}/collect`, w.desk.api_key);
    await jump(ms(d1) + 13 * HOUR + MIN);
    await w.until(async () => await status(h) === 'missed' && await this.available(w, p) === 9, 'nothing happened when its time came');
    say(await status(h2) === 'collected', 'something that was finished changed by itself');
    await send(h, s2);
    await jump(ms(d2) + 13 * HOUR + MIN, true);
    await w.until(async () => await status(h) === 'missed,missed' && await this.available(w, p) === 9, 'the time that passed while it was off does not count');
    const months = await w.many([...new Set([d1, d2].map(monthOf))], (m) => w.get(`/reports/monthly?month=${m}`, w.admin));
    say(months.reduce((n, m) => n + m.missed, 0) === 2 && months.reduce((n, m) => n + m.orders, 0) === 1, 'the report does not have what happened');
    await w.call(this.order(s3, h, p, 1));
    say(await status(h) === 'missed,missed', 'what happened while it was off has no effect');
  },
};

// ------------------------------------------------------------------------------------------------ laundry
let phones = 0;
const laundry = {
  async open(w) {
    [w.desk, w.desk2] = [await w.must('POST', '/staff', w.admin, { name: 'Ana' }), await w.must('POST', '/staff', w.admin, { name: 'Berta' })];
    await w.must('PUT', '/services/coat', w.admin, { name: 'Coat', price_minor: 2000, offered: true });
    await w.must('PUT', '/services/sock', w.admin, { name: 'Sock', price_minor: 50, offered: true });
    w.days = openDays(plus(w.today(), 4), 12); w.turn = 0;
  },
  async customer(w, money) {
    const c = await w.must('POST', '/customers', w.desk.api_key, { name: `C ${tag()}`, phone: `6${String(Date.now()).slice(-7)}${String(++phones).padStart(4, '0')}` });
    if (money) await w.must('POST', `/customers/${path(c.id)}/top-ups`, w.desk.api_key, { amount_minor: money }, randomUUID());
    return c;
  },
  balance: async (w, c) => (await w.get(`/customers/${path(c.id)}`, c.api_key)).balance_minor,
  order: (c, day, code = 'coat', quantity = 1) => ({ method: 'POST', path: '/orders', key: c.api_key, body: { drop_off: day, express: false, lines: [{ code, quantity }] }, idem: randomUUID() }),
  async jobs(w, n, type) {
    if (type === 'side') return w.many(range(n), async () => { const c = await this.customer(w, 0); return { call: { method: 'POST', path: `/customers/${path(c.id)}/top-ups`, key: w.desk.api_key, body: { amount_minor: 5000 }, idem: randomUUID() }, read: () => this.balance(w, c) }; });
    return w.many(range(n), async () => {
      const c = await this.customer(w, 5000), day = w.days[w.turn++ % 3], call = this.order(c, day);
      let id = null;
      const read = async () => { const list = (await w.get(`/orders?drop_off=${day}`, c.api_key)).orders.map((o) => [o.status, o.charged_minor]), money = await this.balance(w, c), o = id === null ? null : await w.get(`/orders/${path(id)}`, c.api_key); return { list, money, order: o && [o.status, o.charged_minor] }; };
      if (type === 'main') return { call, read };
      ({ id } = await w.must('POST', '/orders', c.api_key, call.body, call.idem));
      return { call: { method: 'POST', path: `/orders/${path(id)}/cancel`, key: c.api_key }, read };
    });
  },
  async crowd(w, n) {
    const [day, other] = w.days.splice(3, 2), rich = await this.customer(w, 10000), all = await w.many(range(n), () => this.customer(w, 2000)), one = await this.customer(w, 2000);
    for (const q of [40, 40, 19]) await w.must('POST', '/orders', rich.api_key, this.order(rich, day, 'sock', q).body, randomUUID());
    return { calls: [...all.map((c) => this.order(c, day, 'sock')), ...range(6).map(() => this.order(one, other))], check: async (answers) => {
      say(yes(answers.slice(0, n)) <= 1 && yes(answers.slice(n)) <= 1, 'it said yes to several who wanted the same');
      const got = (await w.get(`/orders?drop_off=${day}`, w.desk.api_key)).orders.length - 3;
      say(got <= 1, 'one place went to several');
      say((await w.many(all, (c) => this.balance(w, c))).reduce((a, b) => a + b, 0) === 2000 * n - 1500 * got, 'what was paid is not what was given');
      const mine = (await w.get(`/orders?drop_off=${other}`, one.api_key)).orders.length;
      say(mine <= 1 && await this.balance(w, one) === 2000 - 2000 * mine, 'the same money was spent twice');
    } };
  },
  looks: (w) => [['/services', w.desk.api_key], ...w.days.slice(0, 3).map((d) => [`/orders?drop_off=${d}`, w.desk.api_key]), [`/reports/sales?month=${monthOf(w.days[0])}`, w.admin]],
  refusals: async (w) => { const c = await laundry.customer(w, 0); return [laundry.order(c, w.days[0]), { method: 'POST', path: `/customers/${path(c.id)}/top-ups`, key: w.desk.api_key, body: { amount_minor: 1 }, idem: randomUUID() }, { method: 'POST', path: '/staff', key: c.api_key, body: {} }]; },
  first: () => range(6).flatMap((i) => [
    { call: { method: 'POST', path: '/staff', body: { name: `S ${tag()}` } }, own: () => '/services' },
    { call: { method: 'PUT', path: `/services/first-${i}`, body: { name: `S ${tag()}`, price_minor: 100, offered: true } } }, { call: { method: 'GET', path: '/services' } }]),
  // The orders of a full day.
  async list(w) { const day = w.days[4], all = await w.many(range(10), () => this.customer(w, 20000)), make = range(99).map((i) => () => w.must('POST', '/orders', all[i % 10].api_key, this.order(all[i % 10], day, 'sock').body, randomUUID())); return { make, enough: 60, read: async () => (await w.get(`/orders?drop_off=${day}`, w.desk.api_key)).orders }; },
  async zone(w) {
    const today = w.today(), c = await this.customer(w, 20000), far = plus(today, 30), third = (day) => openDays(plus(day, 1), 3).at(-1);
    for (const day of [today, far].filter((x) => !sunday(x))) { const o = await w.must('POST', '/orders', c.api_key, this.order(c, day).body, randomUUID()); say(o.drop_off === day && o.ready_by === third(day), 'a day comes back changed'); }
    for (const day of [plus(today, -1), plus(today, 31)].filter((x) => !sunday(x))) { await w.call(this.order(c, day)); say((await w.get(`/orders?drop_off=${day}`, c.api_key)).orders.length === 0, 'today is not the day in UTC'); }
    const [day] = w.days, o = await w.must('POST', '/orders', c.api_key, this.order(c, day).body, randomUUID()), next = new Date(ms(day)); next.setUTCMonth(next.getUTCMonth() + 1, 1);
    // Ready in the last days of a month and collected on the first open day of the next one.
    const [end] = openDays(dayOf(next.getTime()), 1), first = (await w.must('POST', `/orders/${path(o.id)}/receive`, w.desk.api_key, { day, lines: [{ code: 'coat', quantity: 1 }] }));
    say(first.ready_by === third(day), 'a day comes back changed');
    await w.must('POST', `/orders/${path(o.id)}/progress`, w.desk2.api_key, { status: 'ready', day });
    await w.must('POST', `/orders/${path(o.id)}/progress`, w.desk2.api_key, { status: 'collected', day: end });
    const month = async (x) => (await w.get(`/reports/sales?month=${monthOf(x)}`, w.admin)).orders;
    say(await month(end) === 1 && await month(day) === 0, 'a month has not what happened in it');
  },
  // What `time` asks and can also be asked today, unless it is Sunday.
  async peace(w) {
    const c = await this.customer(w, 5000), today = w.today(), [past] = openDays(plus(today, -1), 1, -1);
    await w.call(this.order(c, past));
    say(await this.balance(w, c) === 5000, 'a day that is past is offered');
    if (sunday(today)) return;
    const o = await w.must('POST', '/orders', c.api_key, this.order(c, today).body, randomUUID());
    say((await w.must('POST', `/orders/${path(o.id)}/cancel`, c.api_key)).charged_minor === 1000, 'the day does not count');
  },
  async time(w, jump) {
    const [d1] = openDays(plus(w.today(), 2), 1), [d2] = openDays(plus(d1, 2), 1), [d3] = openDays(plus(d2, 3), 1), c = await this.customer(w, 10000), send = async (d) => { const o = await w.must('POST', '/orders', c.api_key, this.order(c, d).body, randomUUID()); return o; };
    const [o1, o2, o3] = [await send(d1), await send(d2), await send(d3)], money = await this.balance(w, c), cancel = (o) => w.must('POST', `/orders/${path(o.id)}/cancel`, c.api_key);
    await jump(ms(d1) + 12 * HOUR);
    say((await cancel(o1)).charged_minor === 1000 && await this.balance(w, c) === money + 1000, 'the day changed and the service did not see it');
    say((await cancel(o2)).charged_minor === 0 && await this.balance(w, c) === money + 3000, 'something ended before its time');
    await jump(ms(d3) + 12 * HOUR, true);
    say((await cancel(o3)).charged_minor === 1000 && await this.balance(w, c) === money + 4000, 'the time that passed while it was off does not count');
    const [late] = openDays(plus(d3, -1), 1, -1);
    await w.call(this.order(c, late));
    say(await this.balance(w, c) === money + 4000, 'a day that is past is still offered');
  },
};

// ------------------------------------------------------------------------------------------------ campsite
const summer = (day) => ['07', '08'].includes(day.slice(5, 7));
const quiet = (day, nights) => { for (let d = day; ; d = plus(d, 1)) if (!range(nights).some((i) => summer(plus(d, i)))) return d; };
const campsite = {
  async open(w) { w.desk = await w.must('POST', '/people', w.admin, { name: `R ${tag()}`, role: 'reception' }); w.from = quiet(plus(w.today(), 30), 5); w.to = plus(w.from, 3); },
  guest: (w) => w.must('POST', '/people', w.desk.api_key, { name: `G ${tag()}`, role: 'guest' }),
  pitch: (w) => w.must('POST', '/pitches', w.admin, { name: `P ${tag()}`, kind: 'tent', max_people: 6, night_minor: 2400 }),
  stay: (g, p, from, to) => ({ method: 'POST', path: '/stays', key: g.api_key, body: { pitch_id: p.id, from, to, adults: 2, children: 0, extras: [] }, idem: randomUUID() }),
  free: async (w, from, to) => (await w.get(`/pitches/free?from=${from}&to=${to}&people=1`, w.desk.api_key)).pitches,
  bill: (w, s) => w.get(`/stays/${path(s.id)}/bill`, w.desk.api_key),
  pay: (w, s, amount) => ({ method: 'POST', path: `/stays/${path(s.id)}/payments`, key: w.desk.api_key, body: { type: 'payment', amount_minor: amount }, idem: randomUUID() }),
  send: (w, c) => w.must(c.method, c.path, c.key, c.body, c.idem),
  async jobs(w, n, type) {
    return w.many(range(n), async () => {
      const [g, p] = [await this.guest(w), await this.pitch(w)], call = this.stay(g, p, w.from, w.to);
      if (type === 'side') { const s = await this.send(w, call); return { call: this.pay(w, s, 1000), read: async () => (await this.bill(w, s)).paid_minor }; }
      let id = null;
      const read = async () => { const a = (await w.get('/stays', g.api_key)).stays.map((s) => s.status), b = (await this.free(w, w.from, w.to)).some((x) => same(x.id, p.id)); return { stays: a, free: b, stay: id === null ? null : (await w.get(`/stays/${path(id)}`, g.api_key)).status }; };
      if (type === 'main') return { call, read };
      ({ id } = await this.send(w, call));
      return { call: { method: 'POST', path: `/stays/${path(id)}/cancel`, key: g.api_key }, read };
    });
  },
  async crowd(w, n) {
    const p = await this.pitch(w), all = await w.many(range(n), () => this.guest(w)), one = await this.guest(w), pitches = await w.many(range(8), () => this.pitch(w)), [g, q] = [await this.guest(w), await this.pitch(w)], s = await this.send(w, this.stay(g, q, w.from, w.to)), { due_minor: due } = await this.bill(w, s);
    return { calls: [...all.map((x) => this.stay(x, p, w.from, w.to)), ...pitches.map((x) => this.stay(one, x, w.from, w.to)), ...range(6).map(() => this.pay(w, s, due))], check: async (answers) => {
      say(yes(answers.slice(0, n)) <= 1 && yes(answers.slice(n, -6)) <= 3 && yes(answers.slice(-6)) <= 1, 'it said yes to several who wanted the same');
      say((await w.many(all, async (x) => (await w.get('/stays', x.api_key)).stays.length)).reduce((a, b) => a + b, 0) <= 1, 'one place went to several');
      say((await w.get('/stays', one.api_key)).stays.length <= 3, 'somebody got more than the limit');
      say((await this.bill(w, s)).paid_minor <= due, 'the same bill was paid twice');
    } };
  },
  looks: (w) => [[`/days/${w.from}`, w.desk.api_key], [`/pitches/free?from=${w.from}&to=${w.to}&people=2`, w.desk.api_key]],
  refusals: async (w) => { const [g, p] = [await campsite.guest(w), await campsite.pitch(w)]; return [campsite.stay(g, p, w.to, w.from), { method: 'POST', path: '/people', key: g.api_key, body: {} }, { method: 'POST', path: '/stays/nothing/arrive', key: w.desk.api_key }]; },
  first: () => range(6).flatMap(() => [
    { call: { method: 'POST', path: '/people', body: { name: `G ${tag()}`, role: 'guest' } }, own: () => '/stays' },
    { call: { method: 'POST', path: '/pitches', body: { name: `P ${tag()}`, kind: 'tent', max_people: 6, night_minor: 2400 } } }, { call: { method: 'GET', path: '/pitches/free?from=2031-05-10&to=2031-05-14&people=4' } }]),
  // A full campsite, where everybody comes on the same day.
  async list(w) { const make = range(66).map(() => async () => { const [g, p] = [await this.guest(w), await this.pitch(w)]; return this.send(w, this.stay(g, p, w.from, w.to)); }); return { make, enough: 60, read: async () => (await w.get(`/days/${w.from}`, w.desk.api_key)).arrivals }; },
  async zone(w) {
    const today = w.today(), g = await this.guest(w), stay = async (from, nights, pay) => { const p = await this.pitch(w), s = await this.send(w, this.stay(g, p, from, plus(from, nights))); say(s.from === from && s.to === plus(from, nights) && s.nights === nights, 'a day comes back changed'); if (pay) await this.send(w, this.pay(w, s, (await this.bill(w, s)).total_minor)); return s; };
    const s = await stay(today, 3, true), day = await w.get(`/days/${today}`, w.desk.api_key);
    say(day.day === today && day.arrivals.length === 1 && day.sleeping === 2, 'a day has not what happens on it');
    say((await w.get(`/days/${plus(today, 3)}`, w.desk.api_key)).sleeping === 0, 'a day has not what happens on it');
    await w.must('POST', `/stays/${path(s.id)}/arrive`, w.desk.api_key);
    const p = await this.pitch(w), count = async () => (await w.get('/stays', g.api_key)).stays.length;
    await w.call(this.stay(g, p, plus(today, -1), plus(today, 3)));
    say(await count() === 1, 'today is not the day in UTC');
    // Two nights on one side of the limit of a season and one on the other.
    const year = Number(today.slice(0, 4)), edge = [year, year + 1].flatMap((y) => [[`${y}-06-29`, 7920], [`${y}-08-30`, 8640]]).find(([d]) => d >= plus(today, 1) && d <= plus(today, 360));
    const x = await stay(edge[0], 3);
    say((await this.bill(w, x)).pitch_minor === edge[1], 'a night is taken for another');
  },
  // What `time` asks and can also be asked of a stay that is near.
  async peace(w) {
    const g = await this.guest(w), from = plus(w.today(), 1), s = await this.send(w, this.stay(g, await this.pitch(w), from, plus(from, 3)));
    await w.call({ method: 'PUT', path: `/stays/${path(s.id)}`, key: g.api_key, body: { from, to: plus(from, 4), adults: 2, children: 0, extras: [] } });
    say((await w.get(`/stays/${path(s.id)}`, g.api_key)).nights === 3, 'the day does not count');
    await w.must('POST', `/stays/${path(s.id)}/cancel`, g.api_key);
    say((await this.bill(w, s)).total_minor === 2400, 'the day does not count');
  },
  async time(w, jump) {
    const today = w.today(), near = quiet(plus(today, 2), 3), late = quiet(plus(near, 20), 8), g = await this.guest(w), g2 = await this.guest(w), g3 = await this.guest(w), make = async (who, from) => this.send(w, this.stay(who, await this.pitch(w), from, plus(from, 3)));
    const cancel = (s, who) => w.must('POST', `/stays/${path(s.id)}/cancel`, who.api_key), s1 = await make(g, late), s2 = await make(g2, late), s3 = await make(g3, near), arrive = `/stays/${path(s3.id)}/arrive`;
    await cancel(s1, g);
    say((await this.bill(w, s1)).total_minor === 0, 'a free change was charged');
    await this.send(w, this.pay(w, s3, (await this.bill(w, s3)).total_minor));
    await w.call({ method: 'POST', path: arrive, key: w.desk.api_key });
    say((await w.get(`/stays/${path(s3.id)}`, g3.api_key)).status === 'booked', 'something happened before its time');
    await jump(ms(near) + 12 * HOUR);
    await w.must('POST', arrive, w.desk.api_key);
    await jump(ms(late) - 2 * DAY + 12 * HOUR, true);
    say((await this.bill(w, s1)).total_minor === 0, 'time changed the price of something already over');
    await w.call({ method: 'PUT', path: `/stays/${path(s2.id)}`, key: g2.api_key, body: { from: late, to: plus(late, 4), adults: 2, children: 0, extras: [] } });
    say((await w.get(`/stays/${path(s2.id)}`, g2.api_key)).nights === 3, 'the time that passed while it was off does not count');
    await cancel(s2, g2);
    say((await this.bill(w, s2)).total_minor === 2400, 'the time that passed while it was off does not count');
  },
};

// ------------------------------------------------------------------------------------------------ theatre
const theatre = {
  async open(w) { w.day = plus(w.today(), 10); w.free = []; w.shows = 0; },
  customer: async (w, money) => { const c = await w.must('POST', '/people', w.admin, { name: `C ${tag()}`, role: 'customer', friend: false }); if (money) await w.must('POST', `/people/${path(c.id)}/top-ups`, w.admin, { amount_minor: money }, randomUUID()); return c; },
  show: (w, starts, rows) => w.must('POST', '/performances', w.admin, { title: `Show ${tag()}`, starts_at: iso(starts), on_sale_at: iso(Math.floor((w.now() - DAY) / 1000) * 1000), rows }),
  rows: (n, seats = 2) => range(n).map((i) => ({ row: letters(i), seats, price_minor: 2500 })),
  next: (w) => ms(w.day) + 8 * HOUR + 4 * HOUR * w.shows++,
  seats: async (w, s, names) => { const all = (await w.get(`/performances/${path(s.id)}/seats`, w.admin)).seats; return names ? names.map((n) => all.find((x) => x.seat === n)?.status) : all; },
  balance: async (w, c) => (await w.get(`/people/${path(c.id)}`, c.api_key)).balance_minor,
  order: (c, s, seats) => ({ method: 'POST', path: '/orders', key: c.api_key, body: { performance_id: s.id, seats }, idem: randomUUID() }),
  async jobs(w, n, type) {
    if (type === 'side') return w.many(range(n), async () => { const c = await this.customer(w, 0); return { call: { method: 'POST', path: `/people/${path(c.id)}/top-ups`, key: w.admin, body: { amount_minor: 5000 }, idem: randomUUID() }, read: () => this.balance(w, c) }; });
    while (w.free.length < n) { const rows = this.rows(40), s = w.last = await this.show(w, this.next(w), rows); w.free.push(...rows.map((r) => ({ s, seats: [`${r.row}1`, `${r.row}2`] }))); }
    return w.many(w.free.splice(0, n), async ({ s, seats }) => {
      const c = await this.customer(w, type === 'main' ? 0 : 5000), call = this.order(c, s, seats);
      if (type === 'main') return { call, read: () => this.seats(w, s, seats) };
      const o = await w.must('POST', '/orders', c.api_key, call.body, call.idem);
      const read = async () => { const x = await w.get(`/orders/${path(o.id)}`, c.api_key); return { status: x.status, tickets: x.tickets.length, seats: await this.seats(w, s, seats), money: await this.balance(w, c) }; };
      return { call: { method: 'POST', path: `/orders/${path(o.id)}/pay`, key: c.api_key }, read };
    });
  },
  async crowd(w, n) {
    const s = await this.show(w, this.next(w), this.rows(1)), all = await w.many(range(n), () => this.customer(w, 0)), rich = await this.customer(w, 90000);
    return { calls: [...all.map((c) => this.order(c, s, ['AA1', 'AA2'])), ...range(6).map(() => ({ method: 'POST', path: `/people/${path(rich.id)}/top-ups`, key: w.admin, body: { amount_minor: 10000 }, idem: randomUUID() }))], check: async (answers) => {
      say(yes(answers.slice(0, n)) <= 1, 'one place went to several');
      const paid = yes(answers.slice(n));
      say(paid <= 1 && await this.balance(w, rich) === 90000 + 10000 * paid, 'money was counted wrong');
    } };
  },
  looks: (w) => [['/performances', w.admin], ...(w.last ? [[`/performances/${path(w.last.id)}/seats`, w.admin]] : []), [`/reports/sales?month=${monthOf(w.day)}`, w.admin]],
  refusals: async (w) => { const c = await theatre.customer(w, 0), s = await theatre.show(w, theatre.next(w), theatre.rows(1, 5)); return [theatre.order(c, s, ['ZZ9']), { method: 'POST', path: `/people/${path(c.id)}/top-ups`, key: w.admin, body: { amount_minor: 1 }, idem: randomUUID() }, { method: 'POST', path: '/people', key: c.api_key, body: {} }]; },
  first: () => range(6).flatMap(() => [
    { call: { method: 'POST', path: '/people', body: { name: `C ${tag()}`, role: 'customer', friend: false } }, own: (j) => `/people/${path(j.id)}` },
    { call: { method: 'POST', path: '/people', body: { name: `U ${tag()}`, role: 'usher' } }, own: () => '/performances' }, { call: { method: 'GET', path: '/performances' } }]),
  // The programme of a season.
  async list(w) { const make = range(130).map((i) => () => this.show(w, ms(plus(w.day, 2 + Math.floor(i / 4))) + (8 + 4 * (i % 4)) * HOUR, this.rows(1, 4))); return { make, enough: 110, read: async () => (await w.get('/performances', w.admin)).performances }; },
  async zone(w) {
    const d = new Date(ms(w.day)), first = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1), last = dayOf(first - DAY); // the last day of the month
    const [a, b] = [first - 30 * MIN, first + 6 * HOUR], [s, t] = [await this.show(w, a, this.rows(1)), await this.show(w, b, this.rows(1, 4))], c = await this.customer(w, 20000);
    say(at(s.starts_at) === a && at(t.starts_at) === b, 'a time comes back changed');
    for (const [x, seats] of [[s, ['AA1', 'AA2']], [t, ['AA1', 'AA2', 'AA3', 'AA4']]]) { const o = await w.must('POST', '/orders', c.api_key, this.order(c, x, seats).body, randomUUID()), left = at(o.held_until) - w.now(); say(left > 5 * MIN && left < 15 * MIN, 'a time is hours away from where it should be'); say((await w.must('POST', `/orders/${path(o.id)}/pay`, c.api_key)).status === 'paid', 'an order could not be paid in time'); }
    const month = async (x) => (await w.get(`/reports/sales?month=${monthOf(x)}`, w.admin)).tickets_sold;
    say(await month(last) === 2 && await month(dayOf(first)) === 4, 'a month has not what happened in it');
  },
  async time(w, jump) {
    const starts = ms(w.day) + 20 * HOUR, s = await this.show(w, starts, this.rows(4)), usher = await w.must('POST', '/people', w.admin, { name: 'Usher', role: 'usher' }), [c1, c2, c3] = [await this.customer(w, 5000), await this.customer(w, 5000), await this.customer(w, 5000)];
    const send = async (c, row) => w.must('POST', '/orders', c.api_key, this.order(c, s, [`${row}1`, `${row}2`]).body, randomUUID()), status = async (o, c) => (await w.get(`/orders/${path(o.id)}`, c.api_key)).status, pay = (o, c) => ({ method: 'POST', path: `/orders/${path(o.id)}/pay`, key: c.api_key });
    const o1 = await send(c1, 'AA'), o3 = await send(c3, 'AB'), paid = await w.must('POST', pay(o3, c3).path, c3.api_key);
    await jump(w.now() + 11 * MIN);
    await w.until(async () => await status(o1, c1) === 'expired' && (await this.seats(w, s, ['AA1', 'AA2'])).join() === 'free,free', 'nothing happened when its time came');
    await w.call(pay(o1, c1));
    say(await this.balance(w, c1) === 5000, 'something that was over could still be paid');
    const o2 = await send(c2, 'AA');
    say(await status(o3, c3) === 'paid', 'something that was finished changed by itself');
    await jump(w.now() + 11 * MIN, true);
    await w.until(async () => await status(o2, c2) === 'expired' && (await this.seats(w, s, ['AA1', 'AA2'])).join() === 'free,free', 'the time that passed while it was off does not count');
    await jump(starts - 30 * MIN, true);
    await w.until(async () => (await w.call({ method: 'POST', path: `/performances/${path(s.id)}/entries`, key: usher.api_key, body: { code: paid.tickets[0].code } })).good || (await w.get(`/orders/${path(o3.id)}`, c3.api_key)).tickets[0].used, 'the time that passed while it was off does not count');
  },
};

export const shops = { driving, library, foodbank, laundry, campsite, theatre };
