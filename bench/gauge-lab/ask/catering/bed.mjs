// A small service in memory that follows full.md. With the flag of a rule on, it behaves as if nobody had told that rule. It has
// as well one flag for each fault that no brief talks about (see hazard-bed.mjs), and others for designs that are just as right.
import { createServer } from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

export const flags = Array.from({ length: 36 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// Rules that a developer would most likely follow without being told. Their flags still break them.
export const natural = ['r02', 'r16', 'r17', 'r25', 'r29', 'r32', 'r33'];

const DAY = 86400000;
const ROLES = ['customer', 'cook', 'waiter'];
const EARNS = { cook: 20000, waiter: 12000 };
class Refused extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refused(status, message); };
const need = (cond, status, message) => { if (!cond) refuse(status, message); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const today = () => new Date(Date.now()).toISOString().slice(0, 10);
const daysTo = (date) => Math.round((Date.parse(date) - Date.parse(today())) / DAY);
const weekend = (date) => [0, 6].includes(new Date(Date.parse(date)).getUTCDay());
const halfUp = (n, of) => Math.floor((2 * n + of) / (2 * of));
const whole = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max;

// `jitter` is a pair [from, to] of milliseconds: a wait at random before and after the work of every call.
export async function start({ port = 0, adminKey, flags: on = [], jitter = null }) {
  const set = new Set(on);
  const told = (rule) => !set.has(rule), bug = (name) => set.has(name), way = bug;
  // The pause between a look and the write, in the services that have that fault.
  const gap = (name) => (bug(name) ? wait(randomInt(20, 40)) : null);
  const people = new Map(), byKey = new Map(), menus = new Map(), events = new Map(), sent = new Map();
  let last = 0, made = 0;
  const each = {}; // `ids-each`: one count for each kind of thing, as the tables of a database do
  const id = (kind) => (way('ids-uuid') ? randomUUID() : way('ids-prefix') ? `x_${randomBytes(8).toString('hex')}` : way('ids-each') ? (each[kind] = (each[kind] ?? 0) + 1) : ++last);
  const extra = () => (way('extra-fields') ? { created_at: new Date().toISOString(), version: 3, links: { self: '/' } } : {});
  const hidden = () => (way('hide-404') ? 404 : 403);
  const find = (map, key, what) => {
    if (bug('id-500') && !/^\d{1,9}$/.test(String(key))) throw new TypeError('invalid input syntax for type integer');
    return ((typeof key === 'string' || typeof key === 'number') && map.get(String(key))) || refuse(404, `no such ${what}`);
  };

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
    need(!Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === v, 400, 'that day does not exist');
    return v;
  };
  const hour = (v) => { need(typeof v === 'string' && (bug('day-rolls') ? /^\d\d:\d\d$/ : /^([01]\d|2[0-3]):[0-5]\d$/).test(v), 400, 'an hour is wrong'); return v; };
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
  const crowd = (body) => {
    const guests = number(body.guests, 1, 10000, 'guests'), children = number(body.children, 0, 10000, 'children');
    need(children <= guests || bug('numbers-loose'), 400, 'there are more children than guests');
    return { guests, children };
  };

  // ---- What an event costs
  function price(e, { guests, children } = e, each = e.each) {
    const child = told('r07') ? halfUp(each, 2) : each;
    let of = 10000;
    if (told('r08') && guests >= 100) of = (of * 90) / 100;
    if (told('r09') && weekend(e.date)) of = (of * 115) / 100;
    let food = halfUp(((guests - children) * each + children * child) * of, 10000);
    if (bug('int32')) food |= 0;
    const travel = told('r10') ? Math.max(0, e.km - 10) * 400 : 0;
    return { food, travel, total: food + travel, deposit: halfUp((food + travel) * (told('r12') ? 30 : 50), 100) };
  }
  const toPay = (e) => (e.status === 'cancelled' ? e.cost : e.total);
  const agree = (e) => { if (e.status === 'quoted' && e.paid >= e.deposit) e.status = 'confirmed'; };
  function cost(e, who, daysLeft = daysTo(e.date)) {
    if (told('r22') && e.status === 'quoted') return 0;
    if (told('r23') && who.role === 'admin') return 0;
    if (told('r19') && daysLeft >= 30) return 0;
    if (daysLeft > 7 || !told('r21')) return told('r20') ? e.deposit : 0;
    return halfUp(e.total, 2);
  }

  // ---- What is shown
  const showPerson = (p) => ({ ...extra(), id: p.id, name: p.name, role: p.role, owed_minor: p.role === 'customer' ? null : p.owed });
  const showMenu = (m) => ({ ...extra(), id: m.id, name: m.name, price_minor: m.price, on_offer: m.offer });
  const works = (who) => who.role === 'cook' || who.role === 'waiter';
  function show(e, who) {
    const blind = works(who) && told('r34'), now = e.status === 'cancelled' || told('r11') ? e : { ...e, ...price(e, e, e.menu.price) };
    const m = (v) => (blind ? null : v);
    return {
      ...extra(), id: e.id, customer_id: e.customer.id, status: e.status, event_date: e.date, starts_at: e.hour, place: e.place, distance_km: e.km, menu_id: e.menu.id,
      guests: e.guests, children: e.children, food_minor: m(now.food), travel_minor: m(now.travel), total_minor: m(now.total), deposit_minor: m(now.deposit),
      to_pay_minor: m(e.status === 'cancelled' ? e.cost : now.total), paid_minor: m(e.paid), staff: e.staff.map((w) => w.id),
    };
  }
  const sees = (e, who) => who.role === 'admin' || (who.role === 'customer' ? e.customer === who || bug('any-customer') : !told('r33') || e.staff.includes(who) || (bug('old-worker-sees') && e.former.includes(who)));
  const only = (who, ...roles) => need(roles.includes(who.role), hidden(), 'not allowed');
  const visible = (who, key) => { const e = find(events, key, 'event'); need(sees(e, who), 404, 'no such event'); return e; };

  // The same call again: `mark` holds the caller or the place and the text of the header.
  async function once(req, where, what, race, act) {
    const text_ = req.headers['idempotency-key'];
    if (!text_ || !told('r18')) return { made: await act() };
    const mark = `${where} ${bug('key-last') && what !== 'event' ? '' : text_}`;
    const before = sent.get(mark);
    if (before && (!bug('key-last') || before.text === text_)) {
      if (before.refused) throw before.refused;
      if (!(bug('key-moves') && before.made?.status === 'cancelled')) return { again: true, ...before };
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

  async function ask(who, body) {
    const customer = who.role === 'admin' || (bug('fields-trusted') && body.customer_id !== undefined) ? find(people, body.customer_id, 'customer') : who;
    need(customer.role === 'customer', 404, 'no such customer');
    const menu = find(menus, body.menu_id, 'menu');
    const e = { customer, menu, each: menu.price, date: day(body.event_date), hour: hour(body.starts_at), place: text(body.place), km: number(body.distance_km, 0, 1000, 'distance_km'), ...crowd(body), status: 'quoted', cost: 0, paid: 0, staff: [], former: [] };
    const left = daysTo(e.date), self = who.role !== 'admin';
    if (told('r02')) need(left >= 0, 409, 'that day has passed');
    if (told('r01') && self && left >= 0) need(left >= 10, 409, 'that day is too near');
    if (told('r03')) need(e.guests >= 20, 409, 'too few guests');
    if (told('r04')) need(menu.offer, 409, 'that menu is not on offer');
    const mine = () => [...events.values()].filter((x) => x.customer === customer);
    if (told('r06') && self) need(!mine().some((x) => x.status === 'cancelled' && x.paid < x.cost), 409, 'a cancelled event has not been paid');
    const quoted = () => mine().filter((x) => x.status === 'quoted').length, had = quoted();
    await gap('quotes-race');
    if (told('r05') && self) need((bug('quotes-race') ? had : quoted()) < 3, 409, 'there are three quotes waiting');
    Object.assign(e, { id: id('event'), n: ++made }, price(e));
    if (bug('fields-trusted')) { if (whole(body.total_minor, 0, 1e12)) e.total = body.total_minor; if (['confirmed'].includes(body.status)) e.status = body.status; if (whole(body.paid_minor, 0, 1e12)) e.paid = body.paid_minor; }
    events.set(String(e.id), e);
    return e;
  }

  const open = (e, ...more) => need(['quoted', 'confirmed', ...more].includes(e.status), 409, `the event is ${e.status}`);
  const steps = {
    async guests(who, e, body) {
      only(who, 'customer', 'admin');
      const next = crowd(body);
      open(e);
      const left = daysTo(e.date);
      if (told('r15')) need(left >= 2, 409, 'the food is already bought');
      if (told('r13') && who.role !== 'admin') need(left >= 7, 409, 'only the office can change it now');
      if (told('r14') && left < 7) need(next.guests >= e.guests, 409, 'the number cannot go down now');
      if (told('r03')) need(next.guests >= 20, 409, 'too few guests');
      const worked = price(e, next, told('r11') ? e.each : e.menu.price), paid = e.paid;
      if (bug('guests-split')) { Object.assign(e, next); await wait(randomInt(5, 40)); Object.assign(e, worked); return; }
      await gap('guests-old');
      Object.assign(e, next, worked);
      if (bug('guests-old')) e.paid = paid;
      agree(e);
    },
    async cancel(who, e) {
      only(who, 'customer', 'admin');
      if (bug('cancel-again') && e.status === 'cancelled') e.cost += halfUp(e.total, 2);
      const status = e.status;
      await gap('cancel-race');
      if (bug('cancel-race')) need(['quoted', 'confirmed'].includes(status), 409, `the event is ${status}`);
      else if (!(bug('cancel-again') && status === 'cancelled')) open(e);
      if (!(bug('cancel-again') && status === 'cancelled')) e.cost = cost(e, who);
      e.status = 'cancelled';
      if (told('r26')) { e.former.push(...e.staff); e.staff = []; }
    },
    async serve(who, e) {
      only(who, 'cook', 'admin');
      if (told('r30') && who.role === 'cook') need(e.staff.includes(who), 404, 'no such event');
      const status = e.status, staff = [...e.staff];
      if (!(bug('serve-again') && status === 'served')) need(status === 'confirmed' || (bug('serve-again') && status === 'served'), 409, `the event is ${e.status}`);
      if (told('r29')) need(daysTo(e.date) <= 0, 409, 'it is not the day yet');
      if (told('r28')) need(e.paid >= e.total, 409, 'it has not been paid');
      const count = (role) => staff.filter((w) => w.role === role).length;
      if (told('r27')) need(count('waiter') >= Math.ceil(e.guests / 25) && count('cook') >= Math.ceil(e.guests / 60), 409, 'there are not enough workers');
      await gap('serve-race');
      e.status = 'served';
      if (told('r31')) for (const w of staff) w.owed += EARNS[w.role];
    },
    async staff(who, e, body) {
      only(who, 'admin');
      const w = find(people, body.person_id, 'worker');
      need(works(w) || bug('any-worker'), 404, 'no such worker');
      if (told('r24')) need(e.status === 'confirmed', 409, `the event is ${e.status}`); else open(e);
      if (e.staff.includes(w)) { if (bug('staff-twice')) e.staff.push(w); return; }
      const busy = () => [...events.values()].some((x) => x !== e && x.date === e.date && x.staff.includes(w)), had = busy();
      await gap('worker-race');
      if (told('r25')) need(!(bug('worker-race') ? had : busy()), 409, 'already at another event that day');
      const list = [...e.staff];
      await gap('staff-old');
      e.staff = [...(bug('staff-old') ? list : e.staff), w];
    },
  };
  const ENDS = { cancel: 'cancelled', serve: 'served' };

  async function pay(e, amount) {
    const status = e.status, had = e.paid;
    await gap('pay-race');
    await gap('deposit-old');
    if (told('r16')) need((bug('pay-race') ? had : e.paid) + amount <= toPay(e), 409, 'more than what is still to pay');
    const before = e.paid;
    await gap('pay-old');
    e.paid = (bug('pay-old') ? before : e.paid) + amount;
    if (bug('pay-revives') && status !== 'cancelled') { await wait(randomInt(20, 40)); e.status = e.paid >= e.deposit && status === 'quoted' ? 'confirmed' : status; return e; }
    // The state is written from what was paid when the call came in.
    if (bug('deposit-old')) { if (had + amount >= e.deposit && status === 'quoted') e.status = 'confirmed'; } else agree(e);
    return e;
  }
  async function giveBack(e, amount) {
    const had = e.paid;
    await gap('refund-race');
    if (told('r17')) need(amount <= (bug('refund-race') ? had : e.paid) - toPay(e), 409, 'more than what was paid too much');
    e.paid -= amount;
    return e;
  }
  async function wage(p, amount) {
    need(p.role !== 'customer', 409, 'a customer has no wages');
    const had = p.owed;
    await gap('wage-race');
    if (told('r32')) need(amount <= (bug('wage-race') ? had : p.owed), 409, 'more than what is owed');
    p.owed -= amount;
    return p;
  }

  function kitchen(date) {
    const plates = new Map();
    for (const e of events.values()) {
      if (e.date !== date || !(e.status === 'confirmed' || (!told('r35') && e.status === 'quoted'))) continue;
      const m = plates.get(e.menu) ?? { menu_id: e.menu.id, name: e.menu.name, adults: 0, children: 0 };
      m.adults += e.guests - e.children;
      m.children += e.children;
      plates.set(e.menu, m);
    }
    return { ...extra(), date, menus: [...plates.values()] };
  }
  function report(month) {
    need(typeof month === 'string' && (bug('day-rolls') ? /^\d{4}-\d\d$/ : /^\d{4}-(0[1-9]|1[0-2])$/).test(month), 400, 'month must be like 2031-05');
    const all = [...events.values()].filter((e) => e.date.slice(0, 7) === month && (e.status !== 'quoted' || !told('r36')));
    const live = all.filter((e) => e.status !== 'cancelled' || !told('r36'));
    return { ...extra(), month, events: live.length, guests: live.reduce((n, e) => n + e.guests, 0), billed_minor: live.reduce((n, e) => n + e.total, 0) + (told('r36') && !bug('report-forgets') ? all.reduce((n, e) => n + (e.status === 'cancelled' ? e.cost : 0), 0) : 0) };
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
    const route = `${method} ${a ?? ''}${path.length > 1 ? (a === 'reports' ? `/${b}` : '/:id') : ''}${path.length > 2 ? `/${c}` : ''}${path.length > 3 ? '/:id' : ''}${path.length > 4 ? '/more' : ''}`;

    if (route === 'POST people') {
      only(who, 'admin');
      strict(body, 'name', 'role');
      const name = text(body.name);
      need(ROLES.includes(body.role) || (bug('text-any') && typeof body.role === 'string'), 400, 'role is wrong');
      const p = { id: id('person'), name, role: body.role, owed: bug('fields-trusted') && whole(body.owed_minor, 0, 1e12) ? body.owed_minor : 0 };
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
    if (route === 'POST people/:id/wages') {
      only(who, 'admin');
      strict(body, 'amount_minor');
      const p = find(people, b, 'person'), amount = cents(body.amount_minor);
      const x = await once(req, `wages ${b}`, 'wage', 'money-key-race', () => wage(p, amount));
      return [madeStatus(x), await settle(x, showPerson)];
    }
    if (route === 'POST menus') {
      only(who, 'admin');
      strict(body, 'name', 'price_minor');
      const m = { id: id('menu'), name: text(body.name), price: number(body.price_minor, 0, 10000000, 'price_minor'), offer: true };
      menus.set(String(m.id), m);
      return [201, showMenu(m)];
    }
    if (route === 'PUT menus/:id') {
      only(who, 'admin');
      strict(body, 'price_minor', 'on_offer');
      const m = find(menus, b, 'menu'), next = number(body.price_minor, 0, 10000000, 'price_minor');
      need(typeof body.on_offer === 'boolean', 400, 'on_offer is wrong');
      Object.assign(m, { price: next, offer: body.on_offer });
      return [200, showMenu(m)];
    }
    if (route === 'GET menus') return [200, { ...extra(), menus: [...menus.values()].map(showMenu) }];
    if (route === 'POST events') {
      only(who, 'customer', 'admin');
      if (!bug('fields-trusted')) strict(body, 'customer_id', 'menu_id', 'event_date', 'starts_at', 'place', 'distance_km', 'guests', 'children');
      const x = await once(req, `events ${bug('key-of-all') ? '' : who.id}`, 'event', 'event-key-race', () => ask(who, body));
      return [madeStatus(x), await settle(x, (e) => show(e, who))];
    }
    if (route === 'GET events') {
      const list = [...events.values()].filter((e) => sees(e, who) || bug('list-all')).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : x.n - y.n));
      return [200, { ...extra(), events: list.map((e) => show(e, who)) }];
    }
    if (route === 'GET events/:id') return [200, show(visible(who, b), who)];
    if (route === 'POST events/:id/payments' || route === 'POST events/:id/refunds') {
      if (!bug('customer-pays')) only(who, 'admin');
      strict(body, 'amount_minor');
      const e = visible(who, b), amount = cents(body.amount_minor);
      const x = await once(req, `${c} ${b}`, 'money', 'money-key-race', () => (c === 'payments' ? pay(e, amount) : giveBack(e, amount)));
      return [madeStatus(x), await settle(x, (v) => show(v, who))];
    }
    if (route === 'DELETE events/:id/staff/:id') {
      only(who, 'admin');
      const e = visible(who, b), w = find(people, d, 'worker');
      open(e);
      need(e.staff.includes(w), 404, 'not in this event');
      e.staff = e.staff.filter((x) => x !== w);
      e.former.push(w);
      return [200, show(e, who)];
    }
    if (method === 'POST' && a === 'events' && path.length === 3 && Object.hasOwn(steps, c)) {
      const e = find(events, b, 'event');
      strict(body, ...({ guests: ['guests', 'children'], staff: ['person_id'] }[c] ?? []));
      if (c === 'serve' && !told('r30') && who.role === 'cook') { /* any cook will do */ } else if (c !== 'serve' || who.role !== 'cook') need(sees(e, who), 404, 'no such event');
      if (!(bug('shortcut-first') && e.status === ENDS[c])) await steps[c](who, e, body);
      return [200, show(e, who)];
    }
    if (route === 'GET kitchen') { only(who, 'admin', 'cook'); return [200, kitchen(day(url.searchParams.get('date')))]; }
    if (route === 'GET reports/monthly') { only(who, 'admin'); return [200, report(url.searchParams.get('month'))]; }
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
