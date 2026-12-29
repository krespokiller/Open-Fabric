// The repair workshop in memory: a sound reference of full.md. A flag that is the id of a rule of rules.json makes it do what a
// developer would do who had never been told that rule; the other names are the faults and variants of hazard-bed.mjs.
import http from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

export const flags = Array.from({ length: 36 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// The rules that most developers would follow without being told.
export const natural = ['r12', 'r13', 'r16', 'r24', 'r36'];

// ---- the frame: http, keys, bodies, fields
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };
const need = (cond, message, status = 409) => { if (!cond) refuse(status, message); };
const DAY = 86400000;
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const plus = (d, n) => dayOf(Date.parse(d) + n * DAY);
const between = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

function frame({ adminKey, on, jitter }) {
  const set = new Set(on);
  const told = (id) => !set.has(id); // false: the service was never told this rule
  const bug = (name) => set.has(name), way = bug;
  // What a check read is old when it is written, in the services that have that fault.
  const loose = [...set].some((x) => /-(race|old)$/.test(x));
  const old = async (name, read) => { const v = read(); if (!bug(name)) return v; await wait(randomInt(20, 40)); return v; };
  const keys = new Map(), marks = new Map();
  let last = 0, line = Promise.resolve(), busy = false;
  const nextId = () => (way('ids-uuid') ? randomUUID() : way('ids-prefix') ? `x_${randomBytes(8).toString('hex')}` : ++last);
  const extra = () => (way('extra-fields') ? { internal_ref: 'x', version: 3 } : {});
  const find = (map, id, status = 404) => {
    if (bug('id-500') && !/^\d{1,9}$/.test(String(id))) throw new TypeError('invalid input syntax');
    need(typeof id === 'string' || typeof id === 'number', 'an id is expected', 400);
    return map.get(String(id)) ?? refuse(status, 'it does not exist');
  };
  const text = (v, max = 200) => {
    if (bug('any-field')) return String(v ?? '');
    need(typeof v === 'string' && v.trim() !== '' && (way('long-kept') || bug('text-cut') || v.length <= max), 'a text is wrong', 400);
    const kept = bug('text-cut') ? v.slice(0, max) : v;
    return bug('quotes-lost') ? kept.replaceAll("'", '') : kept;
  };
  const whole = (v, min, max) => {
    if (bug('type-500') && typeof v !== 'number') throw new TypeError('not a number');
    const n = bug('money-loose') ? parseFloat(v) : v;
    need((bug('money-loose') ? !Number.isNaN(n) : Number.isSafeInteger(n) && n >= min) && n <= max, 'a number is wrong', 400);
    return n;
  };
  const flag = (v) => { need(typeof v === 'boolean' || bug('any-field'), 'true or false is expected', 400); return Boolean(v); };
  const one = (v, ...words) => { need(words.includes(v) || bug('any-word'), `one of ${words.join(', ')} is expected`, 400); return v; };
  const dayIn = (v) => {
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)), 'a day is wrong', 400);
    need(bug('day-rolls') || dayOf(Date.parse(v)) === v, 'there is no such day', 400);
    return dayOf(Date.parse(v));
  };
  const monthIn = (v) => { need(bug('month-any') || (typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)), 'a month is wrong', 400); return v; };
  const strict = (body, ...known) => { if (way('strict-fields')) need(Object.keys(body).every((k) => known.includes(k)), 'a field is not known', 400); };
  // A call that may carry a key: the same one gets what the first made and does nothing new.
  async function once(who, path, idem, rule, act, view) {
    const mark = idem === undefined || !told(rule) ? null : JSON.stringify([who.id, bug('key-anywhere') ? '' : path, idem]);
    const before = () => {
      const m = mark && marks.get(mark);
      if (!m) return null;
      if (m.failed) throw m.failed;
      if (bug('key-500')) throw new Error('duplicate key value violates unique constraint');
      return [way('again-200') ? 200 : 201, way('again-first-answer') ? m.answer : view(m.what)];
    };
    const seen = before();
    if (seen) return seen;
    if (bug('key-race')) await wait(randomInt(20, 40));
    try {
      const what = await act();
      const answer = view(what);
      if (mark) marks.set(mark, { what, answer });
      return [201, answer];
    } catch (e) {
      if (bug('key-keeps-refusal') && mark && e instanceof Refusal) marks.set(mark, { failed: e });
      throw e;
    }
  }
  const newKey = () => (bug('keys-plain') ? `key-${1000 + keys.size}` : randomBytes(24).toString('hex'));

  function handler(route) {
    async function reply(method, target, headers, raw) {
      const url = new URL(target, 'http://localhost');
      if (url.pathname === '/health') return [200, { status: 'ok' }];
      const key = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1];
      let who = key === adminKey ? { id: 'admin', role: 'admin' } : keys.get(key);
      if (!who && key?.length > 7 && bug('key-looks-like')) who = key.startsWith(adminKey) || adminKey.startsWith(key) ? { id: 'admin', role: 'admin' } : [...keys].find(([k]) => k.startsWith(key) || key.startsWith(k))?.[1];
      need(who, 'a key is needed', 401);
      let body = {};
      if (method !== 'GET' && raw) { try { body = JSON.parse(raw); } catch (e) { if (bug('json-500')) throw e; refuse(400, 'the body is not JSON'); } }
      need(body && typeof body === 'object' && !Array.isArray(body), 'the body has to be an object', 400);
      const [root, id, action] = url.pathname.split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return refuse(400, 'the address is wrong'); } });
      const only = (...roles) => need(roles.includes(who.role), 'not allowed', way('hide-404') ? 404 : 403);
      const call = `${method} ${[root, id !== undefined && (root === 'reports' ? id : '*'), action].filter(Boolean).join('/')}`;
      return route({ call, who, body, id, only, query: url.searchParams, path: url.pathname, idem: headers['idempotency-key'] });
    }
    // The sound way is one call after the other. The services with a fault of two at once let them in together.
    async function inOrder(...args) {
      if (way('busy-503') && args[0] === 'POST') {
        need(!busy, 'another call is at work, try again', 503);
        busy = true;
        try { await wait(8); return await reply(...args); } finally { busy = false; }
      }
      if (loose) return reply(...args);
      const mine = line.then(() => reply(...args));
      line = mine.catch(() => {});
      return mine;
    }
    const pause = async () => { if (way('slow')) await wait(randomInt(25, 76)); if (jitter) await wait(randomInt(jitter[0], jitter[1] + 1)); };
    return async (...args) => {
      await pause();
      let out;
      try { out = await inOrder(...args); } catch (e) {
        const status = e.status ?? 500;
        out = [way('all-400') && [404, 409].includes(status) ? 400 : way('wrong-422') && [400, 409].includes(status) ? 422 : status, { error: e.status ? e.message : 'internal error' }];
      }
      await pause();
      return out;
    };
  }
  return { told, bug, way, old, keys, nextId, extra, find, text, whole, flag, one, dayIn, monthIn, strict, once, newKey, handler };
}

async function listen({ port, handle }) {
  const server = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', async () => {
      const [status, body] = await handle(req.method, req.url, req.headers, Buffer.concat(parts).toString('utf8'));
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    });
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return { port: server.address().port, close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }) };
}

// ---- the workshop
const OPEN = ['received', 'quoted', 'accepted', 'repairing'], WAITING = ['ready', 'declined', 'given_up'], OVER = ['delivered', 'abandoned'];
const RATE = { phone: 15000, appliance: 10000 }, LOOK = { phone: 5000, appliance: 8000 }, GUARANTEE = { phone: 90, appliance: 180 }; // the rate is of half an hour
const MOST = 1000000000;

export async function start({ port = 0, adminKey, flags: on = [], jitter = null }) {
  const f = frame({ adminKey, on, jitter });
  const { told, bug, way, old, keys, nextId, extra, find, text, whole, flag, one, dayIn, monthIn, strict, once, newKey } = f;
  const people = new Map(), parts = new Map(), repairs = new Map();
  let made = 0;

  const personView = (p) => ({ ...extra(), id: p.id, name: p.name, role: p.role, phone: p.phone });
  const partView = (p) => ({ ...extra(), id: p.id, name: p.name, price_minor: p.price, stock: p.stock });
  const price = (l) => (told('r06') ? l.unit : l.part.price);
  const partsOf = (r) => (r.first && told('r24') ? 0 : r.parts.reduce((n, l) => n + l.quantity * price(l), 0));
  function workOf(r, minutes) {
    if (r.first && told('r24')) return 0;
    const half = told('r02') ? RATE[r.kind] : 12500;
    let n = Math.floor(told('r03') ? Math.ceil(minutes / 30) * half : (minutes * half) / 30);
    if (r.urgent && told('r04')) n = Math.floor((n * 3) / 2);
    if (r.loyal && told('r05')) n = Math.floor((n * 9) / 10);
    return n;
  }
  const money = (r) => ({ checkup: r.checkup, labour: r.labour, parts: r.priced ? partsOf(r) : 0 });
  const total = (r) => { const m = money(r); return m.checkup + m.labour + m.parts; };
  const storage = (r, day) => {
    if (!r.readyOn || ((r.outcome === 'given_up' || r.first) && told('r20'))) return 0;
    const days = Math.max(0, between(r.readyOn, r.deliveredOn && r.deliveredOn < day ? r.deliveredOn : day) - 30) * 500;
    return !told('r18') ? 0 : told('r19') ? Math.min(20000, days) : days;
  };
  const bill = (r, day) => {
    const t = total(r), s = storage(r, day);
    return { ...extra(), repair_id: r.id, on: day, total_minor: t, storage_minor: s, due_minor: t + s, paid_minor: r.paid, left_minor: t + s - r.paid };
  };
  const view = (r, who) => {
    const m = money(r), sees = told('r29') ? who === r.technician : true;
    return {
      ...extra(), id: r.id, customer_id: r.customer.id, technician_id: r.technician?.id ?? null, kind: r.kind, item: r.item, problem: r.problem, urgent: r.urgent, wet: r.wet,
      unlock_code: sees && !(OVER.includes(r.status) && told('r30')) ? r.unlock : null, status: r.status, outcome: r.outcome, minutes: r.minutes,
      parts: r.parts.map((l) => ({ part_id: l.part.id, quantity: l.quantity, unit_minor: price(l) })), quoted_minor: r.quoted, checkup_minor: m.checkup, labour_minor: m.labour, parts_minor: m.parts,
      total_minor: m.checkup + m.labour + m.parts, paid_minor: r.paid, received_on: r.receivedOn, quoted_on: r.quotedOn, ready_on: r.readyOn, delivered_on: r.deliveredOn, guarantee_until: r.until, guarantee_of: r.first?.id ?? null,
    };
  };
  const sees = (r, who) => who.role === 'admin' || r.customer === who || r.technician === who || !told('r36') || (bug('old-one-sees') && r.former.has(who));
  const seen = (id, who) => { const r = find(repairs, id); need(sees(r, who), 'it does not exist', 404); return r; };
  const onBench = (t, but) => [...repairs.values()].filter((r) => r !== but && r.technician === t && OPEN.includes(r.status)).length;
  const inStatus = (r, status, ...list) => need(list.includes(status), `the repair is ${r.status}`);
  const later = (r, day) => need(day >= r.lastOn || !told('r13'), 'it is earlier than the step before');
  const mine = (r, who) => need(r.technician === who || !told('r12'), 'the repair is of another technician', 404);
  const record = (more) => {
    const r = {
      id: nextId(), n: ++made, technician: null, former: new Set(), status: 'received', outcome: null, minutes: null, parts: [], priced: false, taken: false, loyal: false, quoted: null, checkup: 0, labour: 0,
      paid: 0, readyOn: null, quotedOn: null, deliveredOn: null, until: null, first: null, urgent: false, wet: false, lastOn: more.receivedOn, ...more,
    };
    repairs.set(String(r.id), r);
    return r;
  };
  const code = (v) => (v === null || v === undefined ? null : text(v, 100));

  const steps = {
    async assign(r, who, body, day) {
      const t = find(people, body.technician_id);
      need(t.role === 'technician', 'there is no such technician', 404);
      const status = await old('assign-race', () => r.status);
      inStatus(r, status, 'received', ...(told('r11') || !r.technician ? ['quoted', 'accepted'] : []));
      need(told('r11') || !r.technician, 'it has a technician');
      later(r, day);
      const has = await old('bench-race', () => onBench(t, r));
      need(has < 5 || !told('r10'), 'the technician has too many repairs');
      if (r.technician && r.technician !== t) r.former.add(r.technician);
      r.technician = t;
    },
    async quote(r, who, body, day) {
      mine(r, who);
      const minutes = whole(body.minutes, 1, 100000);
      need(Array.isArray(body.parts) && body.parts.length <= 50, 'parts has to be a list', 400);
      const lines = [];
      for (const l of body.parts) {
        need(l && typeof l === 'object', 'a line of parts is wrong', 400);
        const quantity = whole(l.quantity, 1, 1000);
        if (bug('part-unknown') && !parts.has(String(l.part_id))) continue;
        const part = find(parts, l.part_id);
        lines.push({ part, quantity, unit: part.price });
      }
      const status = await old('quote-race', () => r.status);
      inStatus(r, status, 'received', 'quoted');
      later(r, day);
      r.loyal = [...repairs.values()].filter((x) => x.customer === r.customer && x.outcome === 'repaired' && x.status === 'delivered' && !x.first).length >= 3;
      Object.assign(r, { minutes, parts: lines, priced: true, quotedOn: day });
      r.labour = workOf(r, minutes);
      if (bug('int32') && total(r) > 2147483647) throw new RangeError('integer out of range');
      r.quoted = total(r);
      r.status = r.first && told('r25') && !way('claim-stays-quoted') ? 'accepted' : 'quoted';
    },
    async accept(r, who, body, day) {
      const status = await old('answer-race', () => r.status);
      inStatus(r, status, 'quoted');
      need(!r.first || !way('claim-stays-quoted'), 'it needs no yes');
      later(r, day);
      need(between(r.quotedOn, day) <= 15 || !told('r07'), 'the quote is too old');
      r.status = 'accepted';
    },
    async decline(r, who, body, day) {
      const status = await old('answer-race', () => r.status);
      inStatus(r, status, 'quoted');
      later(r, day);
      Object.assign(r, { status: 'declined', outcome: 'declined', readyOn: day, labour: 0, priced: false, checkup: told('r01') && !r.first ? LOOK[r.kind] : 0 });
    },
    async start(r, who, body, day) {
      mine(r, who);
      if (bug('start-again') && r.status === 'repairing') { for (const l of r.parts) l.part.stock -= l.quantity; return; }
      const status = await old('start-race', () => r.status);
      inStatus(r, status, 'accepted', ...(r.first && way('claim-stays-quoted') ? ['quoted'] : []));
      later(r, day);
      need(total(r) < 100000 || r.paid * 2 >= total(r) || !told('r08'), 'half has to be paid first');
      const wanted = new Map();
      for (const l of r.parts) wanted.set(l.part, (bug('parts-by-line') ? 0 : wanted.get(l.part) ?? 0) + l.quantity);
      if (bug('half-stock')) for (const l of r.parts) { need(l.part.stock >= l.quantity, 'a part is missing'); l.part.stock -= l.quantity; }
      else if (told('r09')) {
        const had = await old('stock-race', () => new Map([...wanted].map(([p]) => [p, p.stock])));
        need([...wanted].every(([p, n]) => (bug('stock-race') ? had.get(p) : p.stock) >= n), 'a part is missing');
        const left = await old('stock-old', () => new Map([...wanted].map(([p]) => [p, p.stock])));
        for (const l of r.parts) { if (bug('stock-old')) { left.set(l.part, left.get(l.part) - l.quantity); l.part.stock = left.get(l.part); } else l.part.stock -= l.quantity; }
      }
      r.taken = told('r09');
      r.status = 'repairing';
    },
    async finish(r, who, body, day) {
      mine(r, who);
      const minutes = whole(body.minutes, 1, 100000);
      const status = await old('finish-race', () => r.status);
      inStatus(r, status, 'repairing');
      later(r, day);
      r.minutes = minutes;
      r.labour = workOf(r, minutes);
      if (told('r14')) r.labour = Math.max(0, Math.min(r.labour, Math.floor((r.quoted * 11) / 10) - partsOf(r)));
      Object.assign(r, { status: 'ready', outcome: 'repaired', readyOn: day });
    },
    async 'give-up'(r, who, body, day) {
      mine(r, who);
      const status = await old('finish-race', () => r.status);
      inStatus(r, status, ...OPEN, ...(bug('give-up-again') ? ['given_up'] : []));
      later(r, day);
      if (told('r15')) { if (r.taken) for (const l of r.parts) l.part.stock += l.quantity; }
      if (!bug('give-up-again') && !bug('finish-race')) r.taken = false;
      Object.assign(r, { status: 'given_up', outcome: 'given_up', readyOn: day });
      if (told('r15')) Object.assign(r, { labour: 0, priced: false });
    },
    async deliver(r, who, body, day) {
      if (bug('deliver-again') && r.status === 'delivered') { r.deliveredOn = day; if (r.until) r.until = plus(day, GUARANTEE[r.kind]); return; }
      const status = await old('end-race', () => r.status);
      inStatus(r, status, ...WAITING);
      later(r, day);
      const left = bill(r, day).left_minor;
      need((bug('debt-only') ? left <= 0 : left === 0) || !told('r17'), left > 0 ? 'there is something left to pay' : 'there is money to give back');
      Object.assign(r, { status: 'delivered', deliveredOn: day });
      if (r.outcome === 'repaired' && !(r.wet && told('r23')) && !(r.first && told('r27'))) r.until = plus(day, told('r22') ? GUARANTEE[r.kind] : 30);
    },
    async abandon(r, who, body, day) {
      const status = await old('end-race', () => r.status);
      inStatus(r, status, ...WAITING);
      later(r, day);
      need(between(r.readyOn, day) >= 120 || !told('r21'), 'it is too soon');
      r.status = 'abandoned';
    },
  };
  const DOES = { assign: ['admin'], quote: ['technician'], accept: ['customer', 'admin'], decline: ['customer', 'admin'], start: ['technician'], finish: ['technician'], 'give-up': ['technician'], deliver: ['admin'], abandon: ['admin'] };
  const FIELDS = { assign: ['technician_id'], quote: ['minutes', 'parts'], finish: ['minutes'] };

  async function pay(r, body) {
    strict(body, 'kind', 'amount_minor', 'on');
    const kind = one(body.kind, 'payment', 'refund'), amount = whole(body.amount_minor, 1, 1000 * MOST), day = dayIn(body.on);
    need(!['received', 'quoted', 'abandoned'].includes(r.status), 'nothing can be paid now');
    later(r, day);
    const left = await old('pay-race', () => bill(r, day).left_minor);
    if (kind === 'payment') need(amount <= left || !told('r16'), 'it is more than what is left to pay');
    else need(amount <= -left || bug('refund-any'), 'it is more than what there is to give back');
    const had = await old('paid-old', () => r.paid);
    r.paid = (bug('paid-old') ? had : r.paid) + (kind === 'payment' ? amount : -amount);
    r.lastOn = day;
    return { r, day };
  }

  async function claim(r, body) {
    strict(body, 'problem', 'unlock_code', 'on');
    const problem = text(body.problem, 1000), unlock = code(body.unlock_code), day = dayIn(body.on);
    need(r.status === 'delivered' && r.until, 'it has no guarantee');
    later(r, day);
    need(day <= r.until || bug('claim-late'), 'the guarantee is over');
    const open = await old('claim-race', () => [...repairs.values()].some((x) => x.first === r && !OVER.includes(x.status)));
    need(!open || !told('r28'), 'there is one open already');
    return record({ customer: r.customer, technician: told('r26') ? r.technician : null, kind: r.kind, item: r.item, problem, unlock, receivedOn: day, first: r });
  }

  const ofMonth = (day, m) => day !== null && day.slice(0, 7) === m;
  function report(m) {
    const all = [...repairs.values()].filter((r) => !r.first || !told('r35')), over = all.filter((r) => r.status === 'delivered' && ofMonth(r.deliveredOn, m));
    const sum = (of) => over.reduce((n, r) => n + of(r), 0), count = (o) => over.filter((r) => r.outcome === o).length;
    return {
      ...extra(), month: m, received: all.filter((r) => ofMonth(r.receivedOn, m)).length, repaired: count('repaired'), declined: count('declined'), given_up: count('given_up'),
      labour_minor: sum((r) => (bug('report-quoted') && r.outcome === 'repaired' ? r.quoted - money(r).parts : r.labour)), parts_minor: sum((r) => money(r).parts), checkups_minor: sum((r) => r.checkup), storage_minor: sum((r) => storage(r, r.deliveredOn)),
    };
  }

  async function route({ call, who, body, id, only, query, path, idem }) {
    switch (call) {
      case 'POST people': {
        only('admin'); strict(body, 'name', 'role', 'phone');
        const p = { id: nextId(), name: text(body.name), role: one(body.role, 'customer', 'technician'), phone: text(body.phone, 40) };
        const key = newKey();
        people.set(String(p.id), p); keys.set(key, p);
        return [201, { ...personView(p), api_key: key }];
      }
      case 'GET people/*': {
        need(who.role === 'admin' || String(who.id) === id, 'not allowed', way('hide-404') ? 404 : 403);
        return [200, { ...personView(find(people, id)), ...(bug('key-shown') ? { api_key: [...keys].find(([, p]) => String(p.id) === id)[0] } : {}) }];
      }
      case 'GET people/*/earnings': {
        only('admin', 'technician');
        need(who.role === 'admin' || String(who.id) === id, 'not allowed', way('hide-404') ? 404 : 403);
        const m = monthIn(query.get('month')), t = find(people, id);
        need(t.role === 'technician', 'there is no such technician', 404);
        const done = [...repairs.values()].filter((r) => r.technician === t && r.outcome === 'repaired' && !r.first && r.status === 'delivered' && ofMonth(r.deliveredOn, m));
        return [200, { ...extra(), technician_id: t.id, month: m, repairs: done.length, earned_minor: told('r31') ? done.reduce((n, r) => n + Math.floor((r.labour * 3) / 10), 0) : 0 }];
      }
      case 'POST parts': {
        only('admin'); strict(body, 'name', 'price_minor', 'stock');
        const p = { id: nextId(), name: text(body.name), price: whole(body.price_minor, 0, MOST), stock: whole(body.stock, 0, 1000000) };
        parts.set(String(p.id), p);
        return [201, partView(p)];
      }
      case 'PUT parts/*': only('admin'); strict(body, 'price_minor'); { const p = find(parts, id); p.price = whole(body.price_minor, 0, MOST); return [200, partView(p)]; }
      case 'POST parts/*/arrivals': {
        only('admin'); strict(body, 'count');
        const p = find(parts, id);
        return once(who, path, idem, 'arrival-key', async () => { const n = whole(body.count, 1, 1000000), had = await old('stock-old', () => p.stock); p.stock = (bug('stock-old') ? had : p.stock) + n; return p; }, partView);
      }
      case 'GET parts': only('admin', 'technician'); return [200, { ...extra(), parts: [...parts.values()].map(partView) }];
      case 'POST repairs': {
        only('admin'); if (!bug('fields-trusted')) strict(body, 'customer_id', 'kind', 'item', 'problem', 'urgent', 'wet', 'unlock_code', 'on');
        return once(who, path, idem, 'r34', () => {
          const customer = find(people, body.customer_id);
          need(customer.role === 'customer', 'there is no such customer', 404);
          const r = record({ customer, kind: one(body.kind, 'phone', 'appliance'), item: text(body.item), problem: text(body.problem, 1000), urgent: flag(body.urgent), wet: flag(body.wet), unlock: code(body.unlock_code), receivedOn: dayIn(body.on) });
          if (bug('fields-trusted')) { if (Number.isSafeInteger(body.paid_minor)) r.paid = body.paid_minor; if (typeof body.status === 'string') r.status = body.status; }
          return r;
        }, (r) => view(r, who));
      }
      case 'GET repairs': {
        const status = query.get('status');
        need(status === null || [...OPEN, ...WAITING, ...OVER].includes(status), 'there is no such status', 400);
        const all = [...repairs.values()].filter((r) => (status === null || r.status === status) && (sees(r, who) || bug('list-all')));
        if (told('r32')) all.sort((a, b) => Number(b.urgent) - Number(a.urgent) || a.receivedOn.localeCompare(b.receivedOn) || a.n - b.n);
        return [200, { ...extra(), repairs: all.map((r) => (bug('code-in-list') ? { ...view(r, who), unlock_code: r.unlock } : view(r, who))) }];
      }
      case 'GET repairs/*': return [200, view(seen(id, who), who)];
      case 'GET repairs/*/bill': only('admin', 'customer'); { const r = bug('bill-any') ? find(repairs, id) : seen(id, who); return [200, bill(r, dayIn(query.get('on')))]; }
      case 'POST repairs/*/payments': only('admin'); { const r = seen(id, who); return once(who, path, idem, 'r33', () => pay(r, body), (x) => bill(x.r, x.day)); }
      case 'POST repairs/*/claim': only('customer', 'admin'); { const r = seen(id, who); return once(who, path, idem, 'claim-key', () => claim(r, body), (x) => view(x, who)); }
      case 'GET reports/monthly': only('admin'); return [200, report(monthIn(query.get('month')))];
      default: {
        const step = /^POST repairs\/\*\/(.+)$/.exec(call)?.[1];
        need(step && Object.hasOwn(steps, step), 'there is no such call', 404);
        only(...DOES[step]);
        const r = DOES[step].includes('technician') || bug('answer-any') ? find(repairs, id) : seen(id, who);
        strict(body, 'on', ...(FIELDS[step] ?? []));
        const day = dayIn(body.on);
        await steps[step](r, who, body, day);
        r.lastOn = day;
        const out = view(r, who);
        if (bug('code-in-step') && step === 'accept') out.unlock_code = r.unlock;
        return [200, out];
      }
    }
  }
  return listen({ port, handle: f.handler(route) });
}
