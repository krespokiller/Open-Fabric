// A small service in memory that follows full.md. With the flag of a rule on, it behaves as if nobody had told that rule. It has
// as well one flag for each fault that no brief talks about (see hazard-bed.mjs), and others for designs that are just as right.
import { createServer } from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

export const flags = Array.from({ length: 36 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// Rules that a developer would most likely follow without being told. Their flags still break them.
export const natural = ['r10', 'r13', 'r15', 'r22', 'r25', 'r35', 'r36'];

const SERVICES = ['both', 'morning', 'afternoon'];
const WAYS = ['morning', 'afternoon'];
class Refused extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refused(status, message); };
const need = (cond, status, message) => { if (!cond) refuse(status, message); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const iso = (ms) => (ms === null ? null : new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z'));
const dayOf = (ms) => iso(ms).slice(0, 10);
const nextMonth = (month, day = 1) => { const [y, m] = month.split('-').map(Number); return Date.UTC(y, m, day); };
const halfUp = (n, of) => Math.floor((2 * n + of) / (2 * of));
const whole = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max;
// Whole years on a day: born on the 29th of February, the birthday of a common year is the 1st of March.
const age = (birth, on) => Number(on.slice(0, 4)) - Number(birth.slice(0, 4)) - (on.slice(5) < birth.slice(5) ? 1 : 0);

// `jitter` is a pair [from, to] of milliseconds: a wait at random before and after the work of every call.
export async function start({ port = 0, adminKey, flags: on = [], jitter = null }) {
  const set = new Set(on);
  const told = (rule) => !set.has(rule), bug = (name) => set.has(name), way = bug;
  // The pause between a look and the write, in the services that have that fault.
  const gap = (name) => (bug(name) ? wait(randomInt(20, 40)) : null);
  const people = new Map(), byKey = new Map(), routes = new Map(), stops = new Map(), children = new Map(), receivers = new Map(), trips = new Map(), charges = new Map(), sent = new Map(), closed = new Set();
  let last = 0;
  const each = {}; // `ids-each`: one count for each kind of thing, as the tables of a database do
  const id = (kind) => (way('ids-uuid') ? randomUUID() : way('ids-prefix') ? `x_${randomBytes(8).toString('hex')}` : way('ids-each') ? (each[kind] = (each[kind] ?? 0) + 1) : ++last);
  const extra = () => (way('extra-fields') ? { created_at: new Date().toISOString(), version: 3, links: { self: '/' } } : {});
  const hidden = () => (way('hide-404') ? 404 : 403);
  const find = (map, key, what) => {
    if (bug('id-500') && !/^\d{1,9}$/.test(String(key))) throw new TypeError('invalid input syntax for type integer');
    return ((typeof key === 'string' || typeof key === 'number') && map.get(String(key))) || refuse(404, `no such ${what}`);
  };
  const values = (map) => [...map.values()];

  // ---- What comes in
  const text = (v) => {
    if (bug('text-any')) return String(v ?? '');
    need(typeof v === 'string' && v.trim() !== '' && (way('long-kept') || bug('text-cut') || v.length <= 200), 400, 'a text is wrong');
    const kept = bug('text-cut') ? v.slice(0, 200) : v;
    return bug('quotes-lost') ? kept.replaceAll("'", '') : kept;
  };
  const day = (v) => {
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v), 400, 'a day is wrong');
    if (bug('day-rolls')) { const [y, m, d] = v.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10); }
    const t = Date.parse(v);
    need(!Number.isNaN(t) && dayOf(t) === v, 400, 'that day does not exist');
    return v;
  };
  const moment = (v) => {
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v), 400, 'at must be a UTC time');
    if (bug('day-rolls')) return Date.UTC(...v.match(/\d+/g).map((x, i) => Number(x) - (i === 1 ? 1 : 0)));
    const t = Date.parse(v);
    need(!Number.isNaN(t) && iso(t) === v, 400, 'that time does not exist');
    return t;
  };
  const monthOf = (v) => { need(typeof v === 'string' && (bug('day-rolls') ? /^\d{4}-\d\d$/ : /^\d{4}-(0[1-9]|1[0-2])$/).test(v), 400, 'month must be like 2031-05'); return v; };
  const number = (v, min, max, what) => {
    if (bug('numbers-loose')) { const n = typeof v === 'string' ? parseInt(v, 10) : v; need(typeof n === 'number' && !Number.isNaN(n) && n <= max, 400, `${what} is wrong`); return n; }
    need(whole(v, min, max), 400, `${what} is wrong`);
    return v;
  };
  const cents = (v) => {
    if (bug('money-loose')) { const n = parseInt(v, 10); need(Number.isSafeInteger(n) && n <= 1e12, 400, 'the amount is wrong'); return n; }
    need(whole(v, 1, 1000000000000), 400, 'the amount is wrong');
    return v;
  };
  const oneOf = (list, v, what) => { need(list.includes(v) || (bug('text-any') && typeof v === 'string'), 400, `${what} is wrong`); return v; };

  // ---- What is shown
  const left = (c) => c.amount + c.late - c.paid;
  const ofFamily = (f) => values(charges).filter((c) => c.family === f);
  const showPerson = (p) => ({ ...extra(), id: p.id, name: p.name, role: p.role, owed_minor: p.role === 'family' ? p.begins + ofFamily(p).reduce((n, c) => n + left(c), 0) : null });
  const showRoute = (r) => ({ ...extra(), id: r.id, name: r.name, driver_id: r.driver.id, seats: r.seats, stops: r.stops.map((s) => ({ id: s.id, name: s.name, distance_km: s.km })) });
  const showChild = (c) => ({ ...extra(), id: c.id, family_id: c.family.id, name: c.name, birth_date: c.birth, route_id: c.stop.route.id, stop_id: c.stop.id, service: c.service, starts_on: c.starts, alone: c.alone, receivers: c.receivers.map((r) => ({ id: r.id, name: r.name, document: r.document, checked: r.checked })) });
  const showRide = (x) => ({ status: x.status, boarded_at: iso(x.boarded), left_at: iso(x.left), receiver_id: x.receiver });
  const showTrip = (t) => ({ ...extra(), id: t.id, route_id: t.route.id, driver_id: t.driver.id, date: t.date, direction: t.way, status: t.status, started_at: iso(t.started), closed_at: iso(t.closed), children: t.list.map((x) => ({ child_id: x.child.id, name: x.child.name, stop_id: x.stop.id, ...showRide(x) })) });
  const showCharge = (c) => ({ ...extra(), id: c.id, family_id: c.family.id, month: c.month, amount_minor: c.amount, late_minor: c.late, paid_minor: c.paid, children: c.lines.map((l) => ({ child_id: l.child.id, amount_minor: l.amount })) });
  const seesChild = (c, who) => who.role === 'admin' || !told('r35') || (who.role === 'family' ? c.family === who || bug('any-family') : c.stop.route.driver === who || (bug('old-driver-sees') && c.stop.route.former.has(who)));
  const seesTrip = (t, who) => who.role === 'admin' || t.driver === who || !told('r36');
  const only = (who, ...roles) => need(roles.includes(who.role), hidden(), 'not allowed');
  const myChild = (who, key) => { const c = find(children, key, 'child'); need(seesChild(c, who), 404, 'no such child'); return c; };

  // The same call again: `where` is the address, and the caller is always the only one who can make it there.
  async function once(req, where, race, act) {
    const text_ = req.headers['idempotency-key'];
    if (!text_ || !told('r14')) return { made: await act() };
    const mark = `${where} ${bug('key-last') ? '' : text_}`, before = sent.get(mark);
    if (before && (!bug('key-last') || before.text === text_)) {
      if (before.refused) throw before.refused;
      if (!(bug('key-moves') && before.made?.status === 'closed')) return { again: true, ...before };
    }
    await gap(race);
    const keep = (more) => { const x = { text: text_, ...more }; sent.set(mark, x); return x; };
    if (bug('key-keeps-refusal')) { try { return keep({ made: await act() }); } catch (refused) { keep({ refused }); throw refused; } }
    // The place is taken before the work, as a unique index does; a refused call gives it back.
    const x = keep({ made: null });
    x.work = act();
    try { x.made = await x.work; } catch (e) { sent.delete(mark); throw e; }
    return x;
  }

  // ---- Children
  const uses = (c, w) => c.service === 'both' || c.service === w;
  async function register(body) {
    const family = find(people, body.family_id, 'family'), stop = find(stops, body.stop_id, 'stop');
    need(family.role === 'family', 404, 'no such family');
    const c = { family, stop, name: text(body.name), birth: day(body.birth_date), service: oneOf(SERVICES, body.service, 'service'), starts: day(body.starts_on), alone: false, receivers: [], absent: [] };
    const taken = (w) => values(children).filter((x) => x.stop.route === stop.route && uses(x, w)).length, had = WAYS.map(taken);
    await gap('seat-race');
    if (told('r15')) WAYS.forEach((w, i) => { if (uses(c, w)) need((bug('seat-race') ? had[i] : taken(w)) < stop.route.seats, 409, `there is no seat left in the ${w}`); });
    if (bug('fields-trusted')) { if (body.alone === true) c.alone = true; if (Array.isArray(body.receivers)) for (const r of body.receivers) { const x = { id: id('receiver'), child: c, name: String(r?.name), document: String(r?.document), checked: r?.checked === true }; c.receivers.push(x); receivers.set(String(x.id), x); } }
    c.id = id('child');
    children.set(String(c.id), c);
    return c;
  }
  async function addReceiver(c, body) {
    const r = { id: id('receiver'), child: c, name: text(body.name), document: text(body.document), checked: bug('fields-trusted') && body.checked === true };
    const had = c.receivers.length;
    await gap('receiver-race');
    if (told('r33')) need((bug('receiver-race') ? had : c.receivers.length) < 4, 409, 'there are four already');
    const old = [...c.receivers];
    await gap('receivers-old');
    c.receivers = [...(bug('receivers-old') ? old : c.receivers), r];
    receivers.set(String(r.id), r);
  }
  async function absence(c, body) {
    const date = day(body.date), at = moment(body.at);
    if (told('r24')) need(at < Date.parse(`${date}T06:00:00Z`), 409, 'it is too late for that day');
    const had = c.absent.includes(date);
    await gap('absence-race');
    if (bug('absence-again') || !(bug('absence-race') ? had : c.absent.includes(date))) c.absent.push(date);
    return { child_id: c.id, date, again: had };
  }

  // ---- Trips
  async function startTrip(who, body) {
    const route = find(routes, body.route_id, 'route'), w = oneOf(WAYS, body.direction, 'direction'), at = moment(body.at), date = dayOf(at);
    if (told('r20')) need(route.driver === who, 404, 'not your route');
    const week = new Date(at).getUTCDay();
    if (told('r16')) need(week >= 1 && week <= 5, 409, 'the bus does not run on that day');
    if (told('r17')) need(!closed.has(date), 409, 'there is no school on that day');
    if (told('r18')) need(at - Date.parse(date) >= 6 * 3600000, 409, 'it is too early');
    const made = () => values(trips).some((t) => t.route === route && t.date === date && t.way === w), open = () => values(trips).some((t) => t.driver === who && t.status === 'open');
    const had = made(), busy = open();
    await gap('trip-race');
    await gap('driver-race');
    if (told('r19')) need(!(bug('trip-race') ? had : made()), 409, 'that trip was already made');
    if (told('r21')) need(!(bug('driver-race') || bug('trip-race') ? busy : open()), 409, 'another trip is open');
    const missed = (c) => values(trips).some((t) => t.date === date && t.way === 'morning' && t.list.some((x) => x.child === c && x.status === 'missed'));
    const list = values(children).filter((c) => c.stop.route === route && uses(c, w)
      && (!told('r23') || c.starts <= date) && (!told('r25') || !c.absent.includes(date)) && (told('r26') || w === 'morning' || !missed(c))
      && (!told('r27') || ofFamily(c.family).filter((x) => left(x) > 0).length < 2));
    if (told('r28')) { const place = (c) => route.stops.indexOf(c.stop) * (w === 'morning' ? 1 : -1); list.sort((x, y) => place(x) - place(y)); }
    const t = { id: id('trip'), route, driver: who, date, way: w, status: 'open', started: at, closed: null, lastAt: at, returns: 0, list: list.map((child) => ({ child, stop: child.stop, status: 'waiting', boarded: null, left: null, receiver: null })) };
    trips.set(String(t.id), t);
    return t;
  }
  const FROM = { board: 'waiting', missed: 'waiting', deliver: 'on_board', return: 'on_board' }, TO = { board: 'on_board', missed: 'missed', deliver: 'delivered', return: 'returned' };
  function mayTake(t, x, key) {
    const c = x.child;
    if (t.way === 'morning') return null;
    if (key === null || (bug('receiver-loose') && !receivers.has(String(key)))) {
      if (told('r31')) need(c.alone, 409, 'the family does not allow this child to go alone');
      if (told('r32')) need(age(c.birth, t.date) >= 12, 409, 'this child is too young to go alone');
      return null;
    }
    const r = find(receivers, key, 'receiver');
    if (told('r29')) need(c.receivers.includes(r) || (bug('removed-takes') && r.child === c), 409, 'not on the list of this child');
    if (told('r30')) need(r.checked, 409, 'the document of this person has not been checked');
    return r.id;
  }
  async function step(t, what, body, at) {
    if (what === 'close') {
      need(t.status === 'open', 409, 'the trip is closed');
      if (told('r22')) need(at >= t.lastAt, 409, 'earlier than the previous step');
      if (told('r34')) need(!t.list.some((x) => x.status === 'waiting' || x.status === 'on_board'), 409, 'there are children waiting or on board');
      Object.assign(t, { status: 'closed', closed: at, lastAt: at });
      return;
    }
    const x = t.list.find((y) => sameId(y.child.id, body.child_id)) ?? refuse(404, 'this child is not on the list');
    if (what === 'deliver') need(body.receiver_id === null || ['string', 'number'].includes(typeof body.receiver_id) || t.way === 'morning', 400, 'receiver_id is needed');
    const status = x.status;
    if (bug('deliver-again') && what === 'deliver' && status === 'delivered') { Object.assign(x, { left: at, receiver: mayTake(t, x, body.receiver_id) }); return; }
    if (bug('return-again') && what === 'return' && status === 'returned') { t.returns += 1; return; }
    need(t.status === 'open', 409, 'the trip is closed');
    if (told('r22')) need(at >= t.lastAt, 409, 'earlier than the previous step');
    await gap('step-race');
    need((bug('step-race') ? status : x.status) === FROM[what], 409, `the child is ${x.status}`);
    if (what === 'return') need(t.way === 'afternoon', 409, 'only in the afternoon');
    const receiver = what === 'deliver' ? mayTake(t, x, body.receiver_id) : null;
    const before = bug('list-old') ? structuredClone(t.list.map(({ status: s, boarded, left: l, receiver: r }) => ({ status: s, boarded, left: l, receiver: r }))) : null;
    await gap('list-old');
    if (before) t.list.forEach((y, i) => Object.assign(y, before[i]));
    x.status = TO[what];
    if (what === 'board') x.boarded = at;
    if (what === 'deliver' || what === 'return') x.left = at;
    x.receiver = receiver;
    if (what === 'return') t.returns += 1;
    t.lastAt = Math.max(at, t.lastAt);
  }
  const sameId = (a, b) => (typeof b === 'string' || typeof b === 'number') && String(a) === String(b);

  // ---- Money
  const returnsOf = (family, month) => values(trips).filter((t) => t.date.startsWith(month)).reduce((n, t) => n + t.list.filter((x) => x.status === 'returned' && x.child.family === family).length + (bug('return-again') && t.list.some((x) => x.child.family === family && x.status === 'returned') ? t.returns - t.list.filter((x) => x.status === 'returned').length : 0), 0);
  async function charge(family, body) {
    need(family.role === 'family', 409, 'only families are charged');
    const month = monthOf(body.month), at = moment(body.at);
    if (told('r08')) need(at >= nextMonth(month), 409, 'the month is not over');
    if (told('r09')) need(!month.endsWith('-08'), 409, 'August is not charged');
    const made = () => ofFamily(family).some((c) => c.month === month), had = made();
    await gap('charge-race');
    if (told('r10')) need(!(bug('charge-race') ? had : made()), 409, 'that month was already charged');
    const lines = values(children).filter((c) => c.family === family && c.starts < dayOf(nextMonth(month))).map((child) => {
      const { km } = child.stop, full = !told('r01') ? 40000 : km <= 5 ? 30000 : km <= 10 ? 40000 : 55000;
      return { child, amount: told('r03') && child.service !== 'both' ? (full * 60) / 100 : full };
    });
    need(lines.length > 0, 409, 'there is no child to charge');
    const dearest = lines.reduce((a, b) => (b.amount > a.amount ? b : a));
    for (const l of lines) {
      if (told('r04') && l !== dearest) l.amount = (l.amount * 80) / 100;
      const late = told('r05') && l.child.starts >= `${month}-16`, away = told('r06') && l.child.absent.filter((d) => d.startsWith(month)).length >= 8;
      if (late || away) l.amount = halfUp(l.amount, 2);
    }
    const c = { id: id('charge'), family, month, lines, amount: lines.reduce((n, l) => n + l.amount, 0) + (told('r07') ? 2500 * returnsOf(family, month) : 0), late: 0, added: false, paid: 0 };
    charges.set(String(c.id), c);
    return c;
  }
  async function addLate(c, at) {
    if (told('r11')) need(at >= nextMonth(c.month, 11), 409, 'it is not late yet');
    const had = c.added, paid = c.paid;
    await gap('late-race');
    if (told('r12')) need(!(bug('late-race') ? had : c.added), 409, 'it was already added');
    need(left(c) > 0, 409, 'there is nothing unpaid');
    const more = halfUp(left(c) * 5, 100);
    await gap('late-old');
    c.late += more;
    c.added = true;
    if (bug('late-old')) c.paid = paid;
  }
  async function pay(c, amount) {
    const had = left(c);
    await gap('pay-race');
    if (told('r13')) need(amount <= (bug('pay-race') ? had : left(c)), 409, 'more than what is unpaid');
    const before = c.paid;
    await gap('pay-old');
    c.paid = (bug('pay-old') ? before : c.paid) + amount;
    return c;
  }
  function report(month) {
    const mine = values(trips).filter((t) => t.date.startsWith(month)), money = values(charges).filter((c) => c.month === month);
    const sum = (list, of) => list.reduce((n, x) => n + of(x), 0);
    return { ...extra(), month, trips: mine.length, returned: sum(mine, (t) => t.list.filter((x) => x.status === 'returned').length), charged_minor: sum(money, (c) => c.amount + (bug('report-forgets') ? 0 : c.late)), paid_minor: sum(money, (c) => c.paid) };
  }

  const strict = (body, ...known) => { if (way('strict-fields')) need(Object.keys(body).every((f) => known.includes(f)), 400, 'a field is not known'); };
  const madeStatus = (x) => (x.again && way('again-200') ? 200 : 201);
  const settle = async (x, view) => {
    if (x.work) await x.work;
    if (x.again && !x.made) refuse(409, 'the first one is still at work');
    if (way('again-first-answer')) return (x.first ??= view(x.made));
    return view(x.made);
  };

  async function answer(req, raw) {
    const url = new URL(req.url, 'http://service');
    if (url.pathname === '/health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    let who = key === adminKey ? { id: 'office', role: 'admin' } : byKey.get(key);
    if (!who && key && bug('key-looks-like') && key.length > 7) {
      who = key.startsWith(adminKey) || adminKey.startsWith(key) ? { id: 'office', role: 'admin' } : [...byKey].find(([k]) => k.startsWith(key) || key.startsWith(k))?.[1];
    }
    need(who, 401, 'unknown key');
    let body = {};
    if (raw) { try { body = JSON.parse(raw); } catch (e) { if (bug('json-500')) throw e; refuse(400, 'the body is not JSON'); } }
    if (body === null && bug('json-500')) throw new TypeError('null has no fields');
    need(body !== null && typeof body === 'object' && !Array.isArray(body), 400, 'the body must be an object');
    let path;
    try { path = url.pathname.split('/').filter(Boolean).map(decodeURIComponent); } catch { refuse(400, 'the address is wrong'); }
    const [a, b, c, d] = path, { method } = req;
    const route = `${method} ${a ?? ''}${path.length > 1 ? (a === 'reports' ? `/${b}` : '/:id') : ''}${path.length > 2 ? `/${c}` : ''}${path.length > 3 ? '/:id' : ''}${path.slice(4).map((x) => `/${x}`).join('')}`;

    if (route === 'POST people') {
      only(who, 'admin');
      strict(body, 'name', 'role');
      const p = { id: id('person'), name: text(body.name), role: oneOf(['family', 'driver'], body.role, 'role'), begins: bug('fields-trusted') && whole(body.owed_minor, -1e12, 1e12) ? body.owed_minor : 0 };
      const apiKey = bug('keys-plain') ? `key-${p.id}` : randomBytes(24).toString('hex');
      people.set(String(p.id), p);
      byKey.set(apiKey, p);
      p.key = apiKey;
      return [201, { ...showPerson(p), api_key: apiKey }];
    }
    if (route === 'GET people/:id') {
      need(who.role === 'admin' || String(who.id) === b, hidden(), 'not allowed');
      const p = find(people, b, 'person');
      return [200, { ...showPerson(p), ...(bug('key-shown') ? { api_key: p.key } : {}) }];
    }
    if (route === 'POST people/:id/charges') { only(who, 'admin'); strict(body, 'month', 'at'); return [201, showCharge(await charge(find(people, b, 'family'), body))]; }
    if (route === 'POST routes') {
      only(who, 'admin');
      strict(body, 'name', 'driver_id', 'seats', 'stops');
      const driver = find(people, body.driver_id, 'driver');
      need(driver.role === 'driver', 404, 'no such driver');
      const r = { name: text(body.name), driver, former: new Set(), seats: number(body.seats, 1, 1000, 'seats') };
      need(Array.isArray(body.stops) && body.stops.length >= 1 && body.stops.length <= 50 && body.stops.every((s) => s && typeof s === 'object'), 400, 'stops is wrong');
      r.stops = body.stops.map((s) => ({ route: r, name: text(s.name), km: number(s.distance_km, 0, 1000, 'distance_km') }));
      if (told('r02')) need(r.stops.every((s) => s.km <= 25), 409, 'a stop is too far');
      r.id = id('route');
      for (const s of r.stops) { s.id = id('stop'); stops.set(String(s.id), s); }
      routes.set(String(r.id), r);
      return [201, showRoute(r)];
    }
    if (route === 'GET routes') return [200, { ...extra(), routes: values(routes).map(showRoute) }];
    if (route === 'POST routes/:id/driver') {
      only(who, 'admin');
      strict(body, 'driver_id');
      const r = find(routes, b, 'route'), next = find(people, body.driver_id, 'driver');
      need(next.role === 'driver' || bug('any-driver'), 404, 'no such driver');
      r.former.add(r.driver);
      r.driver = next;
      return [200, showRoute(r)];
    }
    if (route === 'POST closed-days') { only(who, 'admin'); strict(body, 'date'); const date = day(body.date); closed.add(date); return [201, { ...extra(), date }]; }
    if (route === 'POST children') {
      only(who, 'admin');
      if (!bug('fields-trusted')) strict(body, 'family_id', 'name', 'birth_date', 'stop_id', 'service', 'starts_on');
      const x = await once(req, 'children', 'child-key-race', () => register(body));
      return [madeStatus(x), await settle(x, showChild)];
    }
    if (route === 'GET children') return [200, { ...extra(), children: values(children).filter((x) => seesChild(x, who) || bug('list-all')).map(showChild) }];
    if (route === 'GET children/:id') return [200, showChild(myChild(who, b))];
    if (route === 'POST children/:id/alone') {
      only(who, 'family');
      strict(body, 'alone');
      const x = myChild(who, b);
      need(typeof body.alone === 'boolean' || bug('alone-loose'), 400, 'alone must be true or false');
      x.alone = Boolean(body.alone);
      return [200, showChild(x)];
    }
    if (route === 'POST children/:id/receivers') { only(who, 'family'); if (!bug('fields-trusted')) strict(body, 'name', 'document'); const x = myChild(who, b); await addReceiver(x, body); return [201, showChild(x)]; }
    if (route === 'DELETE children/:id/receivers/:id' || route === 'POST children/:id/receivers/:id/check') {
      only(who, ...(method === 'DELETE' ? ['family'] : bug('family-checks') ? ['admin', 'family'] : ['admin']));
      const x = myChild(who, b), r = find(receivers, d, 'receiver');
      need(x.receivers.includes(r) || (bug('receiver-any-path') && r.child.receivers.includes(r)), 404, 'not on the list of this child');
      if (method === 'DELETE') r.child.receivers = r.child.receivers.filter((y) => y !== r); else r.checked = true;
      return [200, showChild(x)];
    }
    if (route === 'POST children/:id/absences') {
      only(who, 'family', 'admin');
      strict(body, 'date', 'at');
      const { again, ...out } = await absence(myChild(who, b), body);
      return [again && way('again-200') ? 200 : 201, { ...extra(), ...out }];
    }
    if (route === 'GET children/:id/rides') {
      only(who, 'family', 'admin');
      const x = myChild(who, b), date = day(url.searchParams.get('date'));
      return [200, { ...extra(), rides: values(trips).filter((t) => t.date === date).flatMap((t) => t.list.filter((y) => y.child === x).map((y) => ({ trip_id: t.id, direction: t.way, ...showRide(y) }))) }];
    }
    if (route === 'POST trips') { only(who, 'driver'); strict(body, 'route_id', 'direction', 'at'); const x = await once(req, `trips ${who.id}`, 'trip-key-race', () => startTrip(who, body)); return [madeStatus(x), await settle(x, showTrip)]; }
    if (route === 'GET trips') { only(who, 'driver', 'admin'); const date = day(url.searchParams.get('date')); return [200, { ...extra(), trips: values(trips).filter((t) => t.date === date && seesTrip(t, who)).map(showTrip) }]; }
    if (route === 'GET trips/:id') { only(who, 'driver', 'admin'); const t = find(trips, b, 'trip'); need(seesTrip(t, who), 404, 'no such trip'); return [200, showTrip(t)]; }
    if (method === 'POST' && a === 'trips' && path.length === 3 && [...Object.keys(FROM), 'close'].includes(c)) {
      only(who, 'driver');
      strict(body, 'at', ...(c === 'close' ? [] : ['child_id']), ...(c === 'deliver' ? ['receiver_id'] : []));
      const t = find(trips, b, 'trip');
      if (told('r20')) need(t.driver === who, 404, 'no such trip');
      await step(t, c, body, moment(body.at));
      return [200, showTrip(t)];
    }
    if (route === 'GET charges') { only(who, 'family', 'admin'); return [200, { ...extra(), charges: values(charges).filter((x) => who.role === 'admin' || x.family === who || bug('charges-all')).map(showCharge) }]; }
    if (route === 'POST charges/:id/late') { only(who, 'admin'); strict(body, 'at'); const x = find(charges, b, 'charge'); await addLate(x, moment(body.at)); return [200, showCharge(x)]; }
    if (route === 'POST charges/:id/payments') {
      only(who, 'admin');
      strict(body, 'amount_minor');
      const x = find(charges, b, 'charge'), amount = cents(body.amount_minor), done = await once(req, `payments ${b}`, 'pay-key-race', () => pay(x, amount));
      return [madeStatus(done), await settle(done, showCharge)];
    }
    if (route === 'GET reports/monthly') { only(who, 'admin'); return [200, report(monthOf(url.searchParams.get('month')))]; }
    return refuse(404, 'no such address');
  }

  // Other sound ways with calls at the same moment: one after the other, or "try again" while another one is at work.
  let busy = false, turn = Promise.resolve();
  async function inOrder(req, raw) {
    if (way('busy-503') && req.method !== 'GET') {
      need(!busy, 503, 'another call is at work, try again');
      busy = true;
      try { await wait(8); return await answer(req, raw); } finally { busy = false; }
    }
    if (!way('one-at-a-time')) return answer(req, raw);
    const mine = turn.then(async () => { await wait(2); return answer(req, raw); });
    turn = mine.catch(() => {});
    return mine;
  }
  const pause = async () => { if (jitter) await wait(randomInt(jitter[0], jitter[1] + 1)); };
  const statusOf = (e) => {
    const status = e instanceof Refused ? e.status : 500;
    if (way('all-400') && [404, 409].includes(status)) return 400;
    return way('wrong-422') && [400, 409].includes(status) ? 422 : status;
  };
  const server = createServer((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', async () => {
      let status, body;
      if (way('slow')) await wait(randomInt(25, 76));
      await pause();
      try { [status, body] = await inOrder(req, Buffer.concat(chunks).toString('utf8')); } catch (e) { status = statusOf(e); body = { error: e instanceof Refused ? e.message : 'internal error' }; }
      const out = JSON.stringify(body);
      if (way('slow')) await wait(randomInt(25, 76));
      await pause();
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(out);
    });
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return { port: server.address().port, close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }) };
}
