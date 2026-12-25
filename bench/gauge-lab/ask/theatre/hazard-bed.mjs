// The theatre service of bed.mjs again, in memory and sound, for the second exam (hazards.mjs). Each name in `flags` puts in
// one fault that no brief talks about. Each name in `sound` is another design that is just as right.
import http from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

export const flags = [
  // calls at the same moment: what was read is old when it is written
  'seat-race', 'held-race', 'lonely-race', 'order-show-race', 'pay-race', 'pay-after-cancel', 'cancel-race', 'cancel-old-status',
  'money-old', 'topup-old', 'topup-limit-race', 'show-cancel-race', 'slot-race',
  // the same call again
  'order-key-race', 'order-key-500', 'topup-key-race', 'topup-key-late', 'order-key-held-only', 'order-key-body', 'cancel-again-frees',
  // what belongs to others
  'admin-prefix', 'any-key-reads', 'body-customer', 'body-total', 'usher-acts', 'plan-names', 'shortcut-first', 'codes-plain', 'keys-plain',
  // what comes in
  'cents-decimals', 'type-500', 'row-any', 'day-rolls', 'month-any', 'seats-repeated', 'json-500', 'id-500', 'text-escape', 'text-cut', 'person-any',
];
export const sound = [
  'ids-uuid', 'ids-prefix', 'wrong-422', 'all-400', 'hide-404', 'extra-fields', 'again-201', 'again-busy', 'again-other-422', 'again-first-answer',
  'slow', 'busy-refused', 'long-refused', 'strict-fields',
];

const MIN = 60000, HOUR = 60 * MIN;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const gap = () => wait(randomInt(20, 40));
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const month = (ms) => new Date(ms).toISOString().slice(0, 7);
class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };
const need = (cond, message, status = 400) => { if (!cond) refuse(status, message); };
const text = (v) => typeof v === 'string' && v.trim() !== '';
const whole = (v) => Number.isSafeInteger(v);

// `jitter` is a pair [from, to] of milliseconds: a wait at random before and after the work of every call.
export async function start({ port, adminKey, flags: on = [], jitter = null }) {
  const set = new Set(on), bug = (name) => set.has(name), way = bug;
  const people = new Map(), keys = new Map(), shows = new Map(), orders = new Map(), codes = new Map();
  const topUps = new Map(), sent = new Map(), working = new Set(), locks = new Set();
  let last = 0;
  const nextId = (kind) => (way('ids-uuid') ? randomUUID() : way('ids-prefix') ? `${kind}_${randomBytes(8).toString('hex')}` : ++last);
  const newCode = (o, seat) => (bug('codes-plain') ? `${o.id}-${seat}` : way('ids-prefix') ? randomBytes(5).toString('hex').slice(0, 8).toUpperCase() : randomBytes(9).toString('hex'));
  const extra = () => (way('extra-fields') ? { created_at: new Date().toISOString(), version: 3, links: { self: '/' } } : {});

  const personView = (p) => ({ ...extra(), id: p.id, name: p.name, role: p.role, friend: p.role === 'customer' ? p.friend : null, balance_minor: p.role === 'customer' ? p.balance : null });
  const showView = (s) => ({ ...extra(), id: s.id, title: s.title, starts_at: iso(s.starts), on_sale_at: iso(s.onSale), status: s.status, seats_free: [...s.seats.values()].filter((x) => x.status === 'free').length });
  const orderView = (o, who) => {
    const blind = who.role === 'usher';
    return { ...extra(), id: o.id, customer_id: o.customer.id, performance_id: o.show.id, status: o.status, seats: o.seats, total_minor: blind ? null : o.total, held_until: iso(o.until), refund_minor: blind ? null : o.refund, tickets: o.tickets.map(({ seat, code, used }) => ({ seat, code, used })) };
  };
  const release = (o) => { for (const n of o.seats) Object.assign(o.show.seats.get(n), { status: 'free', order: null }); };
  const expire = (now) => { for (const o of orders.values()) if (o.status === 'held' && now >= o.until) { o.status = 'expired'; release(o); } };
  const share = (o, now) => (o.show.starts - now >= 72 * HOUR ? o.total : Math.floor(o.total / 2));
  const endOrder = (o, refund, wasPaid = o.status === 'paid') => {
    if (wasPaid) { o.refund = refund; o.customer.balance += refund; }
    o.status = 'cancelled';
    release(o);
  };
  const find = (map, id, what) => {
    if (bug('id-500') && !/^\d{1,9}$/.test(String(id))) throw new TypeError('invalid input syntax for type integer');
    return map.get(String(id)) ?? refuse(404, `${what} not found`);
  };
  const ownOrder = (id, who, done) => {
    const o = find(orders, id, 'order');
    if (bug('shortcut-first') && o.status === done) return o;
    if (who.role === 'customer' && o.customer !== who) refuse(404, 'order not found');
    return o;
  };
  const lonely = (show, wanted) => {
    const free = (seat, taken) => seat && seat.status === 'free' && !taken.has(seat.name);
    const alone = (seat, taken) => free(seat, taken) && ![seat.number - 1, seat.number + 1].some((n) => free(show.seats.get(seat.row + n), taken));
    const none = new Set(), after = new Set(wanted);
    return [...show.seats.values()].some((seat) => alone(seat, after) && !alone(seat, none));
  };
  // A time has to be a day that exists: what is read has to be written back the same.
  const when = (v) => {
    const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)(?:\.\d+)?Z$/.exec(typeof v === 'string' ? v : '');
    need(m, 'a time is wrong');
    const [y, mo, d, h, mi, s] = m.slice(1).map(Number), t = Date.UTC(y, mo - 1, d, h, mi, s);
    need(bug('day-rolls') || iso(t) === `${v.slice(0, 19)}Z`, 'a time does not exist');
    return t;
  };
  const words = (v) => {
    need(!way('long-refused') || v.length <= 200, 'a text is too long');
    if (bug('text-cut')) return v.slice(0, 255);
    return bug('text-escape') ? v.replaceAll('&', '&amp;').replaceAll("'", '&#39;').replaceAll('"', '&quot;').replaceAll('<', '&lt;') : v;
  };
  const only = (body, names) => need(!way('strict-fields') || Object.keys(body).every((k) => names.includes(k)), 'there is an unknown field');
  const again = () => (way('again-201') ? 201 : 200);
  // The design that refuses a second change while another one is at work on the same thing.
  async function alone(things, work) {
    if (!way('busy-refused')) return work();
    const mine = things.map(String);
    need(!mine.some((x) => locks.has(x)), 'busy, try again', randomInt(2) ? 409 : 503);
    for (const x of mine) locks.add(x);
    try { await wait(randomInt(3, 12)); return await work(); } finally { for (const x of mine) locks.delete(x); }
  }
  // The design that refuses a repeated call while the first one is still at work.
  async function once(mark, work) {
    if (!way('again-busy') || !mark) return work();
    need(!working.has(mark), 'the first call is still at work', 409);
    working.add(mark);
    try { await wait(randomInt(3, 12)); return await work(); } finally { working.delete(mark); }
  }

  const routes = [
    ['POST', /^\/people$/, ['admin'], ({ body }) => {
      only(body, ['name', 'role', 'friend']);
      need(text(body.name) && (['usher', 'customer'].includes(body.role) || (bug('person-any') && text(body.role))), 'name and role are needed');
      need(bug('person-any') || body.friend === undefined || typeof body.friend === 'boolean', 'friend has to be true or false');
      const p = { id: nextId('per'), name: words(body.name), role: body.role, friend: Boolean(body.friend), balance: 0 };
      const key = bug('keys-plain') ? `key-${1000 + people.size}` : randomBytes(18).toString('hex');
      people.set(String(p.id), p); keys.set(key, p);
      return [201, { ...personView(p), api_key: key }];
    }],
    ['GET', /^\/people\/([^/]+)$/, ['admin', 'customer', 'usher'], ({ id, who }) => {
      need(who.role === 'admin' || String(who.id) === id, 'not allowed', way('hide-404') ? 404 : 403);
      return [200, personView(find(people, id, 'person'))];
    }],
    ['POST', /^\/people\/([^/]+)\/top-ups$/, ['admin'], ({ id, body, idem }) => {
      only(body, ['amount_minor']);
      const p = find(people, id, 'person'), amount = body.amount_minor, mark = idem && `${p.id} ${idem}`;
      need(p.role === 'customer', 'only customers have a balance');
      if (bug('type-500') && typeof amount !== 'number') throw new TypeError('amount is not a number');
      const known = () => {
        const done = mark && topUps.get(mark);
        need(!done || !way('again-other-422') || done.amount_minor === amount, 'the key was used for another amount', 422);
        return done;
      };
      const fits = () => need(p.balance + amount <= 100000, 'the balance would be too high', 409);
      return once(mark, () => alone([p.id], async () => {
        if (bug('topup-key-late') && whole(amount)) fits();
        if (known()) return [again(), topUps.get(mark)];
        need((bug('cents-decimals') ? typeof amount === 'number' : whole(amount)) && amount >= 500, 'the amount is wrong');
        fits();
        const old = p.balance;
        if (bug('topup-key-race') || bug('topup-limit-race') || bug('topup-old')) await gap();
        if (!bug('topup-key-race') && known()) return [again(), topUps.get(mark)];
        if (bug('topup-old')) p.balance = old + amount;
        else { if (!bug('topup-limit-race')) fits(); p.balance += amount; }
        const done = { ...extra(), id: nextId('top'), customer_id: p.id, amount_minor: amount, balance_minor: p.balance };
        if (mark) topUps.set(mark, done);
        return [201, done];
      }));
    }],
    ['POST', /^\/performances$/, ['admin'], ({ body }) => {
      only(body, ['title', 'starts_at', 'on_sale_at', 'rows']);
      need(text(body.title), 'title is needed');
      const starts = when(body.starts_at), onSale = when(body.on_sale_at), any = bug('row-any');
      need(Array.isArray(body.rows) && body.rows.length, 'rows are needed');
      need(body.rows.every((r) => text(r?.row) && (any ? r.seats > 0 : whole(r.seats) && r.seats > 0 && r.seats <= 1000) && (any ? typeof r.price_minor === 'number' : whole(r.price_minor) && r.price_minor >= 0)), 'a row is wrong');
      need(new Set(body.rows.map((r) => r.row)).size === body.rows.length, 'a row is repeated');
      need(starts > Date.now(), 'it has to start in the future');
      const place = () => need(![...shows.values()].some((s) => s.status === 'scheduled' && Math.abs(s.starts - starts) < 3 * HOUR), 'too close to another performance', 409);
      return alone(['stage'], async () => {
        place();
        if (bug('slot-race')) await gap();
        const seats = new Map();
        for (const r of body.rows) for (let n = 1; n <= r.seats; n++) seats.set(r.row + n, { name: r.row + n, row: r.row, number: n, price: r.price_minor, status: 'free', order: null });
        const s = { id: nextId('show'), title: words(body.title), starts, onSale, status: 'scheduled', seats };
        shows.set(String(s.id), s);
        return [201, showView(s)];
      });
    }],
    ['GET', /^\/performances$/, ['admin', 'customer', 'usher'], ({ now }) => {
      const list = [...shows.values()].filter((s) => s.starts > now).sort((a, b) => a.starts - b.starts);
      return [200, { ...extra(), performances: list.map(showView) }];
    }],
    ['GET', /^\/performances\/([^/]+)\/seats$/, ['admin', 'customer', 'usher'], ({ id }) => {
      const list = [...find(shows, id, 'performance').seats.values()];
      return [200, { seats: list.map((x) => ({ ...(way('extra-fields') ? { row: x.row, number: x.number } : {}), ...(bug('plan-names') ? { customer_name: x.order?.customer.name ?? null } : {}), seat: x.name, status: x.status, price_minor: x.price })) }];
    }],
    ['POST', /^\/performances\/([^/]+)\/cancel$/, ['admin'], ({ id }) => {
      const s = find(shows, id, 'performance');
      return alone([s.id], async () => {
        if (s.status === 'cancelled') return [200, showView(s)];
        need(s.starts > Date.now(), 'it has already started', 409);
        const live = [...orders.values()].filter((o) => o.show === s && ['held', 'paid'].includes(o.status)).map((o) => [o, o.status === 'paid']);
        if (bug('show-cancel-race')) await gap();
        s.status = 'cancelled';
        for (const [o, paid] of live) endOrder(o, o.total, paid);
        return [200, showView(s)];
      });
    }],
    ['POST', /^\/orders$/, ['customer'], ({ who, body, idem }) => {
      only(body, ['performance_id', 'seats']);
      const mark = idem && `${who.id} ${idem}`, asked = JSON.stringify([String(body.performance_id), body.seats]);
      const known = () => {
        const done = mark && sent.get(mark);
        if (!done || (bug('order-key-held-only') && done.order.status !== 'held') || (bug('order-key-body') && done.asked !== asked)) return null;
        need(!way('again-other-422') || done.asked === asked, 'the key was used for another order', 422);
        return [again(), way('again-first-answer') ? done.answer : orderView(done.order, who)];
      };
      return once(mark, () => alone([who.id, body.performance_id], async () => {
        const first = known();
        if (first) return first;
        need(Array.isArray(body.seats) && body.seats.length && (bug('seats-repeated') || new Set(body.seats).size === body.seats.length), 'seats are needed, none repeated');
        const s = find(shows, body.performance_id, 'performance'), wanted = body.seats;
        need(wanted.every((n) => typeof n === 'string' && s.seats.has(n)), 'there is no such seat');
        const mine = () => [...orders.values()].filter((o) => o.customer === who);
        const checks = {
          show: () => need(s.status === 'scheduled', 'the performance is cancelled', 409),
          time: () => { const now = Date.now(); need(now >= s.onSale - (who.friend ? 48 * HOUR : 0), 'not on sale yet', 409); need(now < s.starts, 'it has already started', 409); },
          held: () => need(!mine().some((o) => o.status === 'held'), 'there is an order to pay first', 409),
          seats: () => need(wanted.every((n) => s.seats.get(n).status === 'free'), 'a seat is not free', 409),
          limit: () => need(mine().filter((o) => o.show === s && ['held', 'paid'].includes(o.status)).reduce((n, o) => n + o.seats.length, 0) + wanted.length <= 8, 'too many seats', 409),
          lonely: () => need(!lonely(s, wanted), 'it leaves a seat alone', 409),
        };
        for (const check of Object.values(checks)) check();
        // The faults: some of the checks are not done again after a small wait.
        const skipped = { 'seat-race': ['seats'], 'held-race': ['held'], 'lonely-race': ['lonely'], 'order-show-race': ['show'], 'order-key-race': ['key', 'held', 'seats'], 'order-key-500': [] };
        const bad = Object.keys(skipped).filter(bug), skip = bad.flatMap((b) => skipped[b]);
        if (bad.length) {
          await gap();
          const done = !skip.includes('key') && known();
          if (done && bug('order-key-500')) throw new Error('duplicate key value violates unique constraint');
          if (done) return done;
          for (const [name, check] of Object.entries(checks)) if (!skip.includes(name)) check();
        }
        const prices = wanted.map((n) => s.seats.get(n).price), less = who.friend && wanted.length <= 4;
        const total = prices.reduce((sum, p) => sum + (less ? Math.floor((p * 9 + 5) / 10) : p), 0);
        const owner = bug('body-customer') ? people.get(String(body.customer_id)) ?? who : who;
        const o = { id: nextId('ord'), customer: owner, show: s, status: 'held', seats: [...wanted], total: bug('body-total') ? body.total_minor ?? total : total, until: Date.now() + 10 * MIN, refund: 0, tickets: [], paidAt: null };
        for (const n of wanted) Object.assign(s.seats.get(n), { status: 'held', order: o });
        orders.set(String(o.id), o);
        const answer = structuredClone(orderView(o, who));
        if (mark) sent.set(mark, { order: o, asked, answer });
        return [201, answer];
      }));
    }],
    ['GET', /^\/orders\/([^/]+)$/, ['admin', 'customer', 'usher'], ({ id, who }) => [200, orderView(ownOrder(id, who), who)]],
    ['POST', /^\/orders\/([^/]+)\/pay$/, bug('usher-acts') ? ['customer', 'usher'] : ['customer'], ({ id, who }) => {
      const o = ownOrder(id, who, 'paid'), payer = o.customer;
      return alone([payer.id, o.show.id], async () => {
        const ready = () => { need(o.status === 'held', `the order is ${o.status}`, 409); need(Date.now() < o.show.starts, 'it has already started', 409); need(payer.balance >= o.total, 'the balance is too low', 409); };
        if (o.status === 'paid') return [200, orderView(o, who)];
        ready();
        const old = payer.balance;
        if (bug('pay-race') || bug('pay-after-cancel') || bug('money-old')) {
          await gap();
          if (o.status === 'paid' && !bug('pay-race')) return [200, orderView(o, who)];
          if (!(bug('pay-race') && o.status === 'paid') && !(bug('pay-after-cancel') && o.status === 'cancelled')) ready();
        }
        payer.balance = (bug('money-old') ? old : payer.balance) - o.total;
        o.status = 'paid'; o.paidAt = Date.now();
        for (const n of o.seats) {
          const t = { seat: n, code: newCode(o, n), used: false, order: o };
          Object.assign(o.show.seats.get(n), { status: 'sold', order: o });
          o.tickets.push(t); codes.set(t.code, t);
        }
        return [200, orderView(o, who)];
      });
    }],
    ['POST', /^\/orders\/([^/]+)\/cancel$/, bug('usher-acts') ? ['customer', 'usher'] : ['customer'], ({ id, who }) => {
      const o = ownOrder(id, who, 'cancelled');
      return alone([o.customer.id, o.show.id], async () => {
        if (o.status === 'cancelled') { if (bug('cancel-again-frees')) release(o); return [200, orderView(o, who)]; }
        const now = Date.now(), open = () => { need(['held', 'paid'].includes(o.status), `the order is ${o.status}`, 409); need(o.status === 'held' || o.show.starts - now >= 24 * HOUR, 'too late to cancel', 409); };
        open();
        const was = o.status, old = o.customer.balance;
        const blind = (bug('cancel-race') && was === 'paid') || (bug('cancel-old-status') && was === 'held');
        if (blind || bug('money-old')) await gap();
        if (blind) { endOrder(o, share(o, now), was === 'paid'); return [200, orderView(o, who)]; }
        if (o.status === 'cancelled') return [200, orderView(o, who)];
        open();
        endOrder(o, share(o, now));
        if (bug('money-old') && was === 'paid') o.customer.balance = old + o.refund;
        return [200, orderView(o, who)];
      });
    }],
    ['POST', /^\/performances\/([^/]+)\/entries$/, ['usher'], ({ id, body, now }) => {
      only(body, ['code']);
      const s = find(shows, id, 'performance');
      need(text(body.code), 'code is needed');
      const t = codes.get(body.code) ?? refuse(404, 'no such ticket');
      need(t.order.show === s, 'the ticket is for another performance', 409);
      need(t.order.status === 'paid', 'the order is cancelled', 409);
      need(now >= s.starts - 45 * MIN, 'the door is not open yet', 409);
      need(now < s.starts + 20 * MIN, 'the door is closed', 409);
      need(!t.used, 'the ticket was already used', 409);
      t.used = true;
      return [200, { ...extra(), seat: t.seat, customer_name: t.order.customer.name, entered_at: iso(now) }];
    }],
    ['GET', /^\/reports\/sales$/, ['admin'], ({ query }) => {
      const m = query.get('month');
      need(bug('month-any') || /^\d{4}-(0[1-9]|1[0-2])$/.test(m ?? ''), 'month is wrong');
      const all = [...orders.values()].filter((o) => o.paidAt !== null && month(o.show.starts) === m);
      const tickets = all.filter((o) => o.status === 'paid').flatMap((o) => o.tickets);
      return [200, { ...extra(), month: m, tickets_sold: tickets.length, tickets_used: tickets.filter((t) => t.used).length, income_minor: all.reduce((n, o) => n + o.total - o.refund, 0) }];
    }],
  ];

  function answer(req, raw) {
    const url = new URL(req.url, 'http://service');
    if (url.pathname === '/health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    let who = key === adminKey || (bug('admin-prefix') && key?.startsWith(adminKey)) ? { role: 'admin' } : keys.get(key);
    if (!who && key && bug('any-key-reads') && req.method === 'GET') who = { role: 'usher' };
    need(who, 'a key is needed', 401);
    for (const [method, path, roles, act] of routes) {
      const hit = method === req.method && path.exec(url.pathname);
      if (!hit) continue;
      need(roles.includes(who.role), 'not allowed', way('hide-404') ? 404 : 403);
      let body = {};
      if (raw) { try { body = JSON.parse(raw); } catch (e) { if (bug('json-500')) throw e; refuse(400, 'the body is not JSON'); } }
      need(body && typeof body === 'object' && !Array.isArray(body), 'the body has to be an object');
      const now = Date.now();
      expire(now);
      let id;
      try { id = hit[1] === undefined ? undefined : decodeURIComponent(hit[1]); } catch { refuse(400, 'the id is wrong'); }
      return act({ id, who, body, now, query: url.searchParams, idem: req.headers['idempotency-key'] });
    }
    return refuse(404, 'not found');
  }

  const pause = async () => { if (jitter) await wait(randomInt(jitter[0], jitter[1] + 1)); };
  const statusOf = (e) => {
    const status = e.status ?? 500;
    if (way('all-400') && [404, 409, 422].includes(status)) return 400;
    return way('wrong-422') && [400, 409].includes(status) ? 422 : status;
  };
  const server = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', async () => {
      let status, body;
      if (way('slow')) await wait(randomInt(25, 76));
      await pause();
      try { [status, body] = await answer(req, Buffer.concat(parts).toString('utf8')); } catch (e) { status = statusOf(e); body = { error: e.message }; }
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
