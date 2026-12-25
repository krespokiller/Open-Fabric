// The sound service of bed.mjs again, in memory, now with one flag for each fault that a hurried developer leaves behind.
// `sound` holds flags of other designs that are just as correct.
import http from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';

const what = {
  // At the same moment: it looks, waits a little and then writes.
  b01: 'the places of a session are checked before the wait and not after',
  b02: 'the food is checked before the wait and not after',
  b03: 'the one booked order is checked before the wait and not after',
  b04: 'two cancels at once give the food back twice',
  b05: 'two cancels at once give the place back twice',
  b06: 'two cancels at once give the points back twice',
  b07: 'overlapping sessions are checked before the wait and not after',
  b08: 'the units left in a batch are read, reduced and written in steps',
  b09: 'the places left are a counter that an order reads and writes in steps',
  b10: 'the stock is a counter that a batch reads and writes in steps',
  b11: 'an order refused half way keeps the food that it had taken',
  b12: 'a cancel writes a balance of points that it read before',
  b13: 'the places left are a counter that a cancel reads and writes in steps',
  // The same call again
  b14: 'the last answer to a key replaces the first one',
  b15: 'the key of a batch is looked up before the wait and saved after',
  b16: 'a cancelled order takes its key with it',
  b17: 'a key counts only with the same contents',
  b18: 'the same change twice loses the members of this month',
  // What belongs to others
  b19: 'a household gets all the orders of a session if it asks for one',
  b20: 'the household of an order comes from the body',
  b21: 'the points and the prices of an order come from the body',
  b22: 'an order is cancelled before looking whose it is',
  b23: 'a volunteer can change a household',
  b24: 'everybody can create a session',
  b25: 'everybody can read the report',
  b26: 'reading needs no key',
  b27: 'keys are compared with LIKE',
  b28: 'an id works as a key',
  b29: 'any role is accepted, also admin',
  // What comes in
  b30: 'a line with less than nothing is accepted',
  b31: 'decimals are accepted',
  b32: 'a number that does not fit in 32 bits breaks the service',
  b33: 'a batch, a product or a household with less than nothing is accepted',
  b34: 'days that do not exist roll over to the next month',
  b35: 'a change of a household is saved before it is checked',
  b36: 'an id of another form breaks the service',
  b37: 'a body of another shape breaks the service',
  b38: 'quotes are doubled when a text is saved',
  b39: 'a long text is cut',
  b40: 'a long text breaks the service',
};
export const flags = Object.keys(what);

const other = {
  s01: 'what is wrong in the body gets 422',
  s02: 'what the rules refuse gets 400',
  s03: 'what belongs to another does not exist, 404',
  s04: 'no key gets 403',
  s05: 'ids are uuids',
  s06: 'answers have extra fields',
  s07: 'a key whose first call is still going on gets 409',
  s08: 'every answer takes 50 to 150 ms',
  s09: 'an order that meets another one for the same session is refused',
  s10: 'numbers and texts of any size are welcome',
  s11: 'a key with other contents gets 422',
  s12: 'unknown fields are refused',
  s13: 'a repeated key gets 200 and the order as it is now',
  s14: 'the orders of an unknown session are an empty list, and a household cannot ask for a session',
};
export const sound = Object.keys(other);

const MINUTE = 60000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const monthOf = (ms) => dayOf(ms).slice(0, 7);
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const monthAfter = (m) => { const [y, n] = m.split('-').map(Number); return monthOf(Date.UTC(y, n, 1)); };
const realDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && dayOf(Date.parse(s)) === s;
const isMonth = (s) => typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const pause = (from, to) => new Promise((r) => setTimeout(r, from + Math.random() * (to - from)));
const step = () => pause(8, 20);

class Refused extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refused(status, message); };

export function start({ port, adminKey, flags: on = [], wait = null }) {
  const set = new Set(on);
  const has = (...ids) => ids.some((id) => set.has(id));
  const need = (cond, message) => { if (!cond) refuse(has('s01') ? 422 : 400, message); };
  const rule = (message) => refuse(has('s02') ? 400 : 409, message);
  const notYours = () => refuse(has('s03') ? 404 : 403, 'not yours');
  const people = [], products = [], batches = [], sessions = [], orders = [];
  const answers = new Map(), busy = new Set();
  let last = 0;
  const id = () => { last++; return has('s05') ? randomUUID() : last; };

  const find = (list, value, name) => {
    if (has('b36') && !/^\d{1,9}$/.test(String(value))) throw new Error('invalid input syntax for type integer');
    return list.find((x) => String(x.id) === String(value)) ?? refuse(404, `${name} not found`);
  };
  const number = (v, min, lowFlag, most = 1e9) => {
    if (has('b32') && typeof v === 'number' && Math.abs(v) > 2147483647) throw new Error('integer out of range');
    if (typeof v !== 'number' || (!has('b31') && !Number.isInteger(v))) return false;
    return (has(lowFlag) || v >= min) && (has('s10') || v <= most);
  };
  const text = (v) => {
    if (has('b40') && v.length > 255) throw new Error('value too long for type character varying(255)');
    need(has('s10') || v.length <= 20000, 'the text is too long');
    if (has('b39')) v = v.slice(0, 255);
    return has('b38') ? v.replaceAll("'", "''") : v;
  };
  // With b34, 2031-02-30 becomes 2031-03-02.
  const day = (v) => {
    if (has('b34') && typeof v === 'string') {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
      if (m) return dayOf(Date.UTC(m[1], m[2] - 1, m[3]));
    }
    need(realDay(v), 'not a day');
    return v;
  };
  const time = (v) => {
    const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?Z)$/.exec(typeof v === 'string' ? v : '');
    need(m, 'not a time');
    const ms = Date.parse(`${day(m[1])}T${m[2]}`);
    need(!Number.isNaN(ms), 'not a time');
    return ms;
  };
  const known = (b, ...fields) => { if (has('s12')) need(Object.keys(b).every((f) => fields.includes(f)), 'unknown field'); };

  // Points. `bonus` is what a fault gave away.
  const pointsOfMonth = (h, month) => 40 + 10 * h.history.filter((x) => x.from <= month).at(-1).members;
  const left = (h, month) => pointsOfMonth(h, month) + h.bonus - orders.filter((o) => o.household === h && o.month === month && !o.refunded).reduce((n, o) => n + o.points, 0);

  // Food
  const fresh = (b, on) => b.best_before >= on;
  const giveBack = (o) => {
    for (const { batch, quantity } of o.taken) { batch.left += quantity; batch.product.count += quantity; }
    o.taken = [];
  };
  const available = (p) => (has('b10') ? p.count : batches.filter((b) => b.product === p && fresh(b, dayOf(Date.now()))).reduce((n, b) => n + b.left, 0));
  const settle = () => {
    for (const o of orders) if (o.status === 'booked' && Date.now() >= o.session.ends + HOUR) { o.status = 'missed'; giveBack(o); }
  };
  const placesLeft = (s) => (has('b09', 'b13') ? s.count : s.places + s.extra - orders.filter((o) => o.session === s && !o.freed).length);
  const contribution = (h, value) => {
    if (h.members >= 6) return 0;
    const c = Math.floor(value / 10);
    return Math.min(c - (c % 10), 500);
  };

  async function cancel(o) {
    if (has('b04', 'b05', 'b06')) {
      const { taken } = o;
      await step();
      if (o.status === 'cancelled') {
        if (has('b04')) for (const { batch, quantity } of taken) batch.left += quantity;
        if (has('b05')) o.session.extra++;
        if (has('b06')) o.household.bonus += o.points;
        return;
      }
    }
    o.status = 'cancelled';
    giveBack(o);
    o.freed = true;
    if (o.session.starts - Date.now() >= 12 * HOUR) o.refunded = true;
    if (has('b16')) for (const [at, a] of answers) if (a.id === o.id) answers.delete(at);
    if (has('b13')) {
      const n = o.session.count;
      await step();
      o.session.count = n + 1;
    } else o.session.count++;
    if (has('b12')) {
      const balance = left(o.household, o.month);
      await step();
      o.household.bonus += balance - left(o.household, o.month);
    }
  }

  const more = () => (has('s06') ? { created_at: iso(Date.now()), links: { self: '/' }, version: 1 } : {});
  const show = {
    person: (h, who) => (h.role !== 'household' ? { id: h.id, name: h.name, role: h.role, ...more() } : {
      id: h.id, name: h.name, role: h.role, members: h.members, valid_until: h.valid_until,
      note: who === h ? null : h.note, points_left: Math.max(0, left(h, monthOf(Date.now()))), ...more(),
    }),
    product: (p) => ({ id: p.id, name: p.name, points: p.points, value_minor: p.value_minor, available: available(p), ...more() }),
    batch: (b) => ({ id: b.id, product_id: b.product.id, quantity: b.quantity, best_before: b.best_before, ...more() }),
    session: (s) => ({ id: s.id, starts_at: iso(s.starts), ends_at: iso(s.ends), places: s.places, places_left: placesLeft(s), ...more() }),
    order: (o) => ({
      id: o.id, household_id: o.household.id, session_id: o.session.id, status: o.status,
      items: o.items.map((i) => ({ product_id: i.product.id, quantity: i.quantity })),
      points: o.points, value_minor: o.value_minor, contribution_minor: o.contribution_minor, ...more(),
    }),
  };

  const household = (b) => {
    need(number(b.members, 1, 'b33'), 'members');
    const valid_until = day(b.valid_until);
    need(b.note === undefined || b.note === null || typeof b.note === 'string', 'note');
    return { members: b.members, valid_until, note: b.note ? text(b.note) : b.note ?? null };
  };

  // The same person who sends a key again gets the first answer.
  async function once(who, kind, key, body, make) {
    if (key === undefined) return make();
    const same = JSON.stringify(body);
    const at = `${kind} ${who.id} ${key}${has('b17') ? same : ''}`;
    const replay = async (a) => {
      if (has('s07') && a.pending) refuse(409, 'the first call is still going on');
      if (has('s11') && a.same !== same) refuse(422, 'this key came with other contents');
      const first = await a.answer;
      const o = has('s13') && kind === 'order' && orders.find((x) => x.id === first.id);
      return o ? { again: show.order(o) } : has('s13') ? { again: first } : first;
    };
    if (answers.has(at)) return replay(answers.get(at));
    if (has('b14') || (has('b15') && kind === 'batch')) {
      await step();
      try {
        const out = await make();
        answers.set(at, { id: out.id, same, answer: Promise.resolve(out) });
        return out;
      } catch (e) {
        if (has('b14')) { const answer = Promise.reject(e); answer.catch(() => {}); answers.set(at, { same, answer }); }
        throw e;
      }
    }
    const a = { same, pending: true };
    a.answer = (async () => { if (has('s07')) await step(); return make(); })();
    answers.set(at, a);
    try {
      const out = await a.answer;
      a.id = out.id;
      a.pending = false;
      return out;
    } catch (e) {
      answers.delete(at);
      throw e;
    }
  }

  async function book(h, b) {
    known(b, 'session_id', 'items');
    if (has('b20') && b.household_id !== undefined) h = find(people, b.household_id, 'household');
    need(Array.isArray(b.items) && b.items.length > 0, 'items');
    const s = find(sessions, b.session_id, 'session');
    const items = [];
    for (const line of b.items) {
      need(line && typeof line === 'object', 'item');
      known(line, 'product_id', 'quantity');
      need(number(line.quantity, 1, 'b30'), 'quantity');
      const product = find(products, line.product_id, 'product');
      const same = items.find((i) => i.product === product);
      if (same) same.quantity += line.quantity; else items.push({ product, quantity: line.quantity });
    }
    if (items.some((i) => i.quantity > 5)) rule('too many units of one product');
    const day = dayOf(s.starts), month = monthOf(s.starts);
    const given = has('b21') ? b : {};
    const sum = (field) => items.reduce((n, i) => n + i.quantity * i.product[field], 0);
    const points = given.points ?? sum('points'), value = given.value_minor ?? sum('value_minor');

    const setAside = (item) => {
      const plan = [];
      let wanted = item.quantity;
      const usable = batches.filter((x) => x.product === item.product && fresh(x, day));
      usable.sort((x, y) => byText(x.best_before, y.best_before) || x.seq - y.seq);
      for (const batch of usable) {
        const quantity = Math.min(wanted, batch.left);
        if (quantity > 0) { plan.push({ batch, quantity }); wanted -= quantity; }
      }
      if (wanted > 0) rule('not enough food');
      return plan;
    };
    const take = (plan) => { for (const { batch, quantity } of plan) { batch.left -= quantity; batch.product.count -= quantity; } };
    const check = (skip) => {
      const now = Date.now();
      if (now < s.starts - 14 * DAY) rule('the session is not open yet');
      if (now > s.starts - 24 * HOUR) rule('too late to order');
      if (day > h.valid_until) rule('the household is not valid on that day');
      if (skip !== 'b03' && orders.some((o) => o.household === h && o.status === 'booked')) rule('there is a booked order');
      if (orders.filter((o) => o.household === h && o.status === 'missed' && o.session.starts >= now - 60 * DAY).length >= 2) rule('too many missed orders');
      if (skip !== 'b01' && placesLeft(s) < 1) rule('the session is full');
      if (points > left(h, month)) rule('not enough points');
      return skip === 'b02' ? null : items.flatMap(setAside);
    };

    let plan = check();
    const late = ['b01', 'b02', 'b03'].find((f) => has(f));
    if (late) { await step(); plan = check(late) ?? plan; }
    if (has('s09')) {
      if (busy.has(s)) refuse(409, 'try again');
      busy.add(s);
      try { await step(); plan = check(); } finally { busy.delete(s); }
    }
    if (has('b11')) {
      plan = [];
      for (const item of items) { await step(); const part = setAside(item); take(part); plan.push(...part); }
      const all = plan;
      try { check('b02'); } catch (e) { giveBack({ taken: all }); throw e; }
    }
    const o = { id: id(), household: h, session: s, status: 'booked', items, points, value_minor: value, contribution_minor: given.contribution_minor ?? contribution(h, value), month, taken: plan, freed: false, refunded: false };
    orders.push(o);
    if (has('b09')) {
      const n = s.count;
      await step();
      s.count = n - 1;
    } else s.count--;
    if (has('b08')) {
      const read = plan.map(({ batch }) => batch.left);
      await step();
      plan.forEach(({ batch, quantity }, i) => { batch.left = read[i] - quantity; });
    } else if (!has('b11')) take(plan);
    return show.order(o);
  }

  const routes = [
    ['POST', /^\/people$/, ['admin'], 201, ({ body: b }) => {
      known(b, 'name', 'role', 'members', 'valid_until', 'note');
      need(typeof b.name === 'string' && b.name.trim(), 'name');
      need(['volunteer', 'household'].includes(b.role) || (has('b29') && typeof b.role === 'string'), 'role');
      const person = { name: text(b.name), role: b.role, key: randomBytes(18).toString('hex') };
      if (b.role === 'household') {
        Object.assign(person, household(b), { bonus: 0 });
        person.history = [{ from: '0000-00', members: person.members }];
      }
      person.id = id();
      people.push(person);
      return { ...show.person(person), api_key: person.key };
    }],
    ['GET', /^\/households\/([^/]+)$/, ['household', 'volunteer', 'admin'], 200, ({ who, at }) => {
      if (who.role === 'household' && String(who.id) !== at) notYours();
      return show.person(find(people.filter((p) => p.role === 'household'), at, 'household'), who);
    }],
    ['PUT', /^\/households\/([^/]+)$/, has('b23') ? ['admin', 'volunteer'] : ['admin'], 200, async ({ at, body: b }) => {
      known(b, 'members', 'valid_until', 'note');
      const h = find(people.filter((p) => p.role === 'household'), at, 'household');
      if (has('b35') && typeof b.note === 'string') h.note = b.note;
      const next = household({ members: h.members, valid_until: h.valid_until, note: h.note, ...b });
      const changed = next.members !== h.members;
      if (has('b18')) await step();
      if (changed) {
        const from = monthAfter(monthOf(Date.now()));
        if (has('b18')) h.history = [{ from: '0000-00', members: h.members }, { from, members: next.members }];
        else h.history = [...h.history.filter((x) => x.from < from), { from, members: next.members }];
      }
      Object.assign(h, next);
      return show.person(h);
    }],
    ['POST', /^\/products$/, ['admin'], 201, ({ body: b }) => {
      known(b, 'name', 'points', 'value_minor');
      need(typeof b.name === 'string' && b.name.trim(), 'name');
      need(number(b.points, 0, 'b33'), 'points');
      need(number(b.value_minor, 0, 'b33'), 'value_minor');
      const p = { name: text(b.name), points: b.points, value_minor: b.value_minor, count: 0, id: id(), seq: last };
      products.push(p);
      return show.product(p);
    }],
    ['GET', /^\/products$/, ['household', 'volunteer', 'admin'], 200, () => {
      const list = [...products].sort((a, b) => byText(a.name.toLowerCase(), b.name.toLowerCase()) || a.seq - b.seq);
      return { products: list.map(show.product) };
    }],
    ['POST', /^\/batches$/, ['volunteer'], 201, ({ who, body: b, idem }) => once(who, 'batch', idem, b, async () => {
      known(b, 'product_id', 'quantity', 'best_before');
      need(number(b.quantity, 1, 'b33'), 'quantity');
      const best_before = day(b.best_before);
      const product = find(products, b.product_id, 'product');
      if (best_before < dayOf(Date.now() + 3 * DAY)) rule('best_before is too close');
      if (has('b10')) {
        const n = product.count;
        await step();
        product.count = n + b.quantity;
      } else product.count += b.quantity;
      const batch = { id: id(), seq: last, product, quantity: b.quantity, left: b.quantity, best_before };
      batches.push(batch);
      return show.batch(batch);
    })],
    ['POST', /^\/sessions$/, has('b24') ? ['admin', 'volunteer', 'household'] : ['admin'], 201, async ({ body: b }) => {
      known(b, 'starts_at', 'ends_at', 'places');
      const starts = time(b.starts_at), ends = time(b.ends_at);
      need(number(b.places, 1, 'b33'), 'places');
      need(starts > Date.now(), 'the start is not in the future');
      need(ends > starts && dayOf(ends) === dayOf(starts), 'the end');
      if (sessions.some((s) => starts < s.ends && s.starts < ends)) rule('overlaps another session');
      if (has('b07')) await step();
      const s = { id: id(), starts, ends, places: b.places, count: b.places, extra: 0 };
      sessions.push(s);
      return show.session(s);
    }],
    ['GET', /^\/sessions$/, ['household', 'volunteer', 'admin'], 200, () => ({ sessions: [...sessions].sort((a, b) => a.starts - b.starts).map(show.session) })],
    ['POST', /^\/orders$/, ['household'], 201, ({ who, body, idem }) => once(who, 'order', idem, body, () => book(who, body))],
    ['GET', /^\/orders$/, ['household', 'volunteer'], 200, ({ who, query }) => {
      const wanted = query.get('session_id');
      if (who.role === 'household') {
        if (has('s14') && wanted) refuse(400, 'a household cannot ask for a session');
        if (!has('b19') || !wanted) return { orders: orders.filter((o) => o.household === who).map(show.order) };
      }
      need(wanted, 'session_id');
      if (has('s14') && !sessions.some((s) => String(s.id) === wanted)) return { orders: [] };
      const s = find(sessions, wanted, 'session');
      return { orders: orders.filter((o) => o.session === s && o.status !== 'cancelled').map(show.order) };
    }],
    ['POST', /^\/orders\/([^/]+)\/cancel$/, ['household', 'volunteer'], 200, async ({ who, at }) => {
      const o = find(orders, at, 'order');
      const mine = who.role !== 'household' || o.household === who;
      if (!mine && !has('b22')) notYours();
      if (o.status !== 'cancelled') {
        if (o.status !== 'booked') rule(`the order is ${o.status}`);
        if (Date.now() >= o.session.starts) rule('the session has started');
        await cancel(o);
      }
      if (!mine) notYours();
      return show.order(o);
    }],
    ['POST', /^\/orders\/([^/]+)\/collect$/, ['volunteer'], 200, ({ at }) => {
      const o = find(orders, at, 'order');
      if (o.status !== 'booked') rule(`the order is ${o.status}`);
      if (Date.now() < o.session.starts) rule('the session has not started');
      o.status = 'collected';
      return show.order(o);
    }],
    ['GET', /^\/reports\/monthly$/, has('b25') ? ['admin', 'volunteer', 'household'] : ['admin'], 200, ({ query }) => {
      const month = query.get('month');
      need(isMonth(month), 'month');
      const mine = orders.filter((o) => o.month === month);
      const done = mine.filter((o) => o.status === 'collected');
      const sum = (field) => done.reduce((n, o) => n + o[field], 0);
      return {
        month, households: new Set(done.map((o) => o.household)).size, orders: done.length,
        missed: mine.filter((o) => o.status === 'missed').length, value_minor: sum('value_minor'), contribution_minor: sum('contribution_minor'),
      };
    }],
  ];

  const like = (value, pattern) => new RegExp(`^${pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replaceAll('%', '.*')}$`).test(value);
  const caller = (key) => {
    if (key === adminKey) return { id: 'admin', role: 'admin' };
    return people.find((p) => p.key === key || (has('b27') && key && like(p.key, key)) || (has('b28') && String(p.id) === key));
  };

  async function handle(method, url, headers, raw) {
    const { pathname, searchParams: query } = new URL(url, 'http://localhost');
    if (method === 'GET' && pathname === '/health') return [200, { status: 'ok' }];
    const route = routes.find((r) => r[0] === method && r[1].test(pathname));
    if (!route) refuse(404, 'no such endpoint');
    const [, pattern, roles, status, run] = route;
    const key = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1];
    const who = (key && caller(key)) || (has('b26') && method === 'GET' ? { id: 'nobody', role: roles.includes('volunteer') ? 'volunteer' : 'admin' } : null);
    if (!who) refuse(has('s04') ? 403 : 401, 'who are you');
    if (!roles.includes(who.role)) refuse(403, 'not for you');
    let body = {};
    if (method !== 'GET' && raw) { try { body = JSON.parse(raw); } catch { refuse(has('s01') ? 422 : 400, 'not JSON'); } }
    if (has('b37') && (body === null || ('items' in Object(body) && !Array.isArray(body.items)))) throw new TypeError('cannot read properties of null');
    need(body && typeof body === 'object' && !Array.isArray(body), 'body');
    settle();
    const out = await run({ who, body, query, at: decodeURIComponent(pattern.exec(pathname)[1] ?? ''), idem: headers['idempotency-key'] });
    return out.again ? [200, out.again] : [status, out];
  }

  const slow = has('s08') ? [50, 150] : wait;
  const server = http.createServer(async (req, res) => {
    let status, out;
    try {
      let raw = '';
      req.setEncoding('utf8');
      for await (const part of req) raw += part;
      if (slow) await pause(...slow);
      [status, out] = await handle(req.method, req.url, req.headers, raw);
    } catch (e) {
      [status, out] = [e.status ?? 500, { error: e.message }];
    }
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(out));
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({
      port: server.address().port,
      close: () => new Promise((done) => { server.close(() => done()); server.closeAllConnections(); }),
    }));
  });
}
