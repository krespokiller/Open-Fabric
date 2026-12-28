// A small service in memory for the parcel lockers: the sound reference of full.md, as in bed.mjs, with one flag for each
// hazard. With a flag on, the service has a fault that a tired developer or a coding agent leaves there.
// `sound` are other designs that are correct too: an exam that fails one of them is wrong.
import http from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

export const flags = [
  // calls at the same moment: what was read is old when it is written
  'door-race', 'five-race', 'credit-race', 'pickup-race', 'return-race', 'extend-race', 'cancel-race', 'leave-race', 'money-old', 'handback-race', 'fee-old', 'wrong-race',
  // the same call again
  'announce-key-race', 'announce-key-state', 'pay-key-race', 'pay-key-last', 'leave-again', 'cancel-again', 'return-again', 'repick-charges',
  // what belongs to others
  'key-looks-like', 'shortcut-first', 'list-all', 'code-shown', 'code-in-error', 'codes-plain', 'keys-plain',
  // what comes in
  'fields-trusted', 'money-loose', 'any-role', 'any-door', 'any-size', 'day-rolls', 'month-any', 'id-500', 'json-500', 'quotes-lost', 'text-cut',
  // the books
  'report-cancelled',
];
export const sound = ['ids-uuid', 'ids-prefix', 'wrong-422', 'all-400', 'hide-404', 'extra-fields', 'again-200', 'again-first-answer', 'slow', 'one-at-a-time', 'busy-503', 'long-kept', 'strict-fields'];

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const SIZES = ['small', 'medium', 'large'];
const PRICE = { small: 125, medium: 225, large: 375 };
const STATUSES = ['announced', 'waiting', 'picked_up', 'returned', 'cancelled'];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };
const need = (cond, message, status = 400) => { if (!cond) refuse(status, message); };
const iso = (ms) => (ms === null ? null : new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z'));
const month = (ms) => new Date(ms).toISOString().slice(0, 7);

// `jitter` is a pair [from, to] of milliseconds: a wait at random before and after the work of every call.
export async function start({ port = 0, adminKey, flags: on = [], jitter = null }) {
  const set = new Set(on), bug = (name) => set.has(name), way = bug;
  const people = new Map(), keys = new Map(), lockers = new Map(), parcels = new Map(), announcements = new Map(), payments = new Map(), firsts = new Map();
  let last = 0, made = 0;
  const nextId = (kind) => (way('ids-uuid') ? randomUUID() : way('ids-prefix') ? `${kind}_${randomBytes(8).toString('hex')}` : ++last);
  // The pause between a check and the write, in the services that have that fault.
  const gap = (name) => (bug(name) ? wait(randomInt(20, 40)) : null);
  const extra = () => (way('extra-fields') ? { created_at: new Date().toISOString(), version: 3, links: { self: '/' } } : {});

  // A moment has to be one that exists: what is read has to be written back the same.
  const moment = (v) => {
    const form = typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v);
    need(form && !Number.isNaN(Date.parse(v)) && (bug('day-rolls') || iso(Date.parse(v)) === v), 'at is wrong');
    return Date.parse(v);
  };
  const text = (v) => {
    need(typeof v === 'string' && v.trim() !== '' && (way('long-kept') || bug('text-cut') || v.length <= 200), 'a text is wrong');
    const kept = bug('text-cut') ? v.slice(0, 200) : v;
    return bug('quotes-lost') ? kept.replaceAll("'", '') : kept;
  };
  const only = (who, ...roles) => need(roles.includes(who.role), 'not allowed', way('hide-404') ? 404 : 403);
  const find = (map, id, what) => {
    if (bug('id-500') && !/^\d{1,9}$/.test(String(id))) throw new TypeError('invalid input syntax for type integer');
    return ((typeof id === 'string' || typeof id === 'number') && map.get(String(id))) || refuse(404, `${what} not found`);
  };

  const personView = (p) => ({ ...extra(), id: p.id, name: p.name, role: p.role, balance_minor: p.balance });
  const view = (p, who) => ({
    ...extra(), id: p.id, locker_id: p.locker.id, door_number: p.door, courier_id: p.courier.id, neighbour_id: p.neighbour.id, size: p.size, status: p.status,
    code: p.status === 'waiting' && who === p.neighbour ? p.code : null, price_minor: p.price, late_fee_minor: p.fee,
    announced_at: iso(p.announcedAt), left_at: iso(p.leftAt), free_until: iso(p.freeUntil), closed_at: iso(p.closedAt),
  });
  const isOpen = (p) => p.status === 'announced' || p.status === 'waiting';
  const notSunday = (ms) => (new Date(ms).getUTCDay() === 0 ? ms + DAY : ms);
  const lateFee = (p, at) => (at <= p.freeUntil ? 0 : Math.min(100 * Math.ceil((at - p.freeUntil) / DAY), 500));
  const hidden = (p, who) => who === p.neighbour && p.leftAt === null;
  const openDoors = (at) => { const hour = new Date(at).getUTCHours(); need(hour >= 6 && hour < 23, 'the lockers are closed', 409); };
  const forward = (p, at) => need(at >= p.lastAt, 'earlier than the previous step', 409);
  const inStatus = (status, wanted) => need(status === wanted, `the parcel is ${status}`, 409);
  const close = (p, status, at) => { p.status = status; p.closedAt = at; p.lastAt = at; };
  const freeDoor = (locker, size) => {
    const taken = new Set([...parcels.values()].filter((p) => p.locker === locker && isOpen(p)).map((p) => p.door));
    for (const s of SIZES.slice(SIZES.indexOf(size))) {
      const i = locker.doors.findIndex((d, at) => d.size === s && !taken.has(at + 1));
      if (i >= 0) return i + 1;
    }
    return null;
  };
  const owner = (p, who) => need(p.courier === who, 'not your parcel', way('hide-404') ? 404 : 403);

  async function announce(who, body, idem) {
    const mark = idem && `${who.id} ${idem}`;
    const before = mark && announcements.get(mark);
    if (before && !(bug('announce-key-state') && before.status !== 'announced')) return { p: before, again: true };
    await gap('announce-key-race');
    const at = moment(body.at);
    need(SIZES.includes(body.size) || bug('any-size'), 'size is wrong');
    const size = SIZES.includes(body.size) ? body.size : 'small';
    const locker = find(lockers, body.locker_id, 'locker');
    const n = find(people, body.neighbour_id, 'neighbour');
    need(n.role === 'neighbour', 'neighbour not found', 404);
    const open = [...parcels.values()].filter((p) => p.neighbour === n && isOpen(p)).length;
    await gap('five-race');
    need(open < 5, 'too many parcels for this neighbour', 409);
    need(n.balance > -1000, 'this neighbour owes too much', 409);
    const count = [...parcels.values()].filter((p) => p.courier === who && month(p.announcedAt) === month(at)).length;
    let price = count >= 9 ? Math.floor((PRICE[size] * 85) / 100) : PRICE[size];
    if (bug('fields-trusted') && Number.isSafeInteger(body.price_minor)) price = body.price_minor;
    const had = who.balance;
    await gap('credit-race');
    need((bug('credit-race') ? had : who.balance) - price >= -2000, 'not enough balance', 409);
    const door = freeDoor(locker, size) ?? refuse(409, 'no free door');
    await gap('door-race');
    who.balance -= price;
    const p = { id: nextId('parcel'), n: ++made, locker, door, courier: who, neighbour: n, size, status: 'announced', code: null, price, fee: 0, announcedAt: at, leftAt: null, freeUntil: null, closedAt: null, lastAt: at, extended: false, wrong: 0, blockedUntil: null };
    parcels.set(String(p.id), p);
    if (mark) announcements.set(mark, p);
    return { p, again: false };
  }

  const steps = {
    async leave(p, who, body) {
      only(who, 'courier');
      owner(p, who);
      const at = moment(body.at), status = p.status;
      if (!(bug('leave-again') && status === 'waiting')) inStatus(status, 'announced');
      forward(p, at);
      openDoors(at);
      need(status === 'waiting' || at <= p.announcedAt + DAY, 'too late to leave it', 409);
      await gap('leave-race');
      p.status = 'waiting';
      p.leftAt = p.lastAt = at;
      p.freeUntil = notSunday(at + 72 * HOUR);
      p.code = bug('codes-plain') ? String(100000 + p.n).padStart(6, '0') : String(randomInt(1000000)).padStart(6, '0');
    },
    async extend(p, who, body) {
      only(who, 'neighbour');
      need(p.neighbour === who && !hidden(p, who), 'not your parcel', way('hide-404') ? 404 : 403);
      const at = moment(body.at), status = p.status, extended = p.extended;
      await gap('extend-race');
      inStatus(status, 'waiting');
      forward(p, at);
      need(!extended, 'already extended', 409);
      need(at <= p.freeUntil, 'too late to extend', 409);
      p.extended = true;
      p.freeUntil = notSunday(p.freeUntil + 48 * HOUR);
      p.lastAt = at;
    },
    async pickup(p, who, body) {
      only(who, 'neighbour');
      need(!hidden(p, who), 'parcel not found', 404);
      need(typeof body.code === 'string' && /^\d{6}$/.test(body.code), 'code is wrong');
      const at = moment(body.at), status = p.status;
      if (status === 'picked_up' && body.code === p.code) {
        if (bug('repick-charges')) p.neighbour.balance -= p.fee;
        return;
      }
      await gap('pickup-race');
      inStatus(status, 'waiting');
      forward(p, at);
      openDoors(at);
      need(p.blockedUntil === null || at >= p.blockedUntil, 'too many wrong codes', 409);
      if (body.code !== p.code) {
        const tries = p.wrong + 1;
        await gap('wrong-race');
        p.wrong = tries;
        if (p.wrong >= 3) { p.wrong = 0; p.blockedUntil = at + 30 * MIN; }
        refuse(409, bug('code-in-error') ? `wrong code, it is ${p.code}` : 'wrong code');
      }
      const fee = lateFee(p, at), rest = p.neighbour.balance - fee;
      p.fee = fee;
      close(p, 'picked_up', at);
      await gap('fee-old');
      p.neighbour.balance = bug('fee-old') ? rest : p.neighbour.balance - fee;
    },
    async return(p, who, body) {
      only(who, 'courier');
      owner(p, who);
      const at = moment(body.at), status = p.status;
      if (status === 'returned' && bug('return-again')) { p.courier.balance += p.price; return; }
      await gap('return-race');
      inStatus(status, 'waiting');
      forward(p, at);
      openDoors(at);
      need(at >= p.freeUntil + 7 * DAY, 'too early to take it back', 409);
      p.fee = 0;
      close(p, 'returned', at);
    },
    async cancel(p, who, body) {
      only(who, 'courier');
      owner(p, who);
      const at = moment(body.at), status = p.status;
      await gap('cancel-race');
      if (!(bug('cancel-again') && status === 'cancelled')) inStatus(status, 'announced');
      forward(p, at);
      p.courier.balance += at > p.announcedAt + HOUR ? Math.ceil(p.price / 2) : p.price;
      close(p, 'cancelled', at);
    },
  };
  const ENDS = { cancel: 'cancelled', return: 'returned' };

  function report(m) {
    need(bug('month-any') || /^\d{4}-(0[1-9]|1[0-2])$/.test(m ?? ''), 'month is wrong');
    const all = [...parcels.values()].filter((p) => month(p.announcedAt) === m && (p.status !== 'cancelled' || bug('report-cancelled')));
    const sum = (field) => all.reduce((n, p) => n + p[field], 0);
    return { ...extra(), month: m, parcels: all.length, picked_up: all.filter((p) => p.status === 'picked_up').length, returned: all.filter((p) => p.status === 'returned').length, prices_minor: sum('price'), late_fees_minor: sum('fee') };
  }

  // The fields that each call knows, for the service that refuses any other.
  const strict = (body, ...known) => { if (way('strict-fields')) need(Object.keys(body).every((f) => known.includes(f)), 'a field is not known'); };

  async function answer(req, raw) {
    const url = new URL(req.url, 'http://service');
    if (url.pathname === '/health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    let who = key === adminKey ? { id: 'admin', role: 'admin' } : keys.get(key);
    if (!who && key && bug('key-looks-like') && key.length > 7) {
      who = key.startsWith(adminKey) || adminKey.startsWith(key) ? { id: 'admin', role: 'admin' } : [...keys].find(([k]) => k.startsWith(key) || key.startsWith(k))?.[1];
    }
    need(who, 'a key is needed', 401);
    let body = {};
    if (raw) { try { body = JSON.parse(raw); } catch (e) { if (bug('json-500')) throw e; refuse(400, 'the body is not JSON'); } }
    need(body && typeof body === 'object' && !Array.isArray(body), 'the body has to be an object');
    let path;
    try { path = url.pathname.split('/').filter(Boolean).map(decodeURIComponent); } catch { refuse(400, 'the path is wrong'); }
    const [a, id, b] = path, route = `${req.method} ${a}${id === undefined ? '' : a === 'reports' ? `/${id}` : '/:id'}${b === undefined ? '' : `/${b}`}`;
    const idem = req.headers['idempotency-key'];

    if (route === 'POST people') {
      only(who, 'admin');
      strict(body, 'name', 'role');
      const name = text(body.name);
      need(['courier', 'neighbour'].includes(body.role) || (bug('any-role') && typeof body.role === 'string'), 'role is wrong');
      let balance = body.role === 'courier' ? 500 : 0;
      if (bug('fields-trusted') && Number.isSafeInteger(body.balance_minor)) balance = body.balance_minor;
      const p = { id: nextId('person'), name, role: body.role, balance };
      const apiKey = bug('keys-plain') ? `key-${p.id}` : randomBytes(24).toString('hex');
      people.set(String(p.id), p);
      keys.set(apiKey, p);
      return [201, { ...personView(p), api_key: apiKey }];
    }
    if (route === 'GET people/:id') {
      need(who.role === 'admin' || String(who.id) === id, 'not allowed', way('hide-404') ? 404 : 403);
      return [200, personView(find(people, id, 'person'))];
    }
    if (route === 'POST people/:id/payments') {
      only(who, 'admin');
      strict(body, 'amount_minor');
      const p = find(people, id, 'person');
      let amount = body.amount_minor;
      if (bug('money-loose')) amount = parseInt(amount, 10);
      need(Number.isSafeInteger(amount) && amount !== 0, 'amount_minor is wrong');
      const mark = idem && `${p.id} ${bug('pay-key-last') ? '' : idem}`;
      const before = mark && payments.get(mark);
      const again = () => [way('again-200') ? 200 : 201, way('again-first-answer') ? before.first : personView(p)];
      if (before && before.idem === idem) return again();
      await gap('pay-key-race');
      const had = p.balance;
      await gap('handback-race');
      need(amount > 0 || (bug('handback-race') ? had : p.balance) + amount >= 0, 'not enough balance', 409);
      const next = p.balance + amount;
      await gap('money-old');
      p.balance = bug('money-old') ? next : p.balance + amount;
      const first = personView(p);
      if (mark) payments.set(mark, { idem, first });
      return [201, first];
    }
    if (route === 'POST lockers') {
      only(who, 'admin');
      strict(body, 'name', 'doors');
      const name = text(body.name);
      need(Array.isArray(body.doors) && body.doors.length >= 1 && body.doors.length <= 1000 && (bug('any-door') || body.doors.every((s) => SIZES.includes(s))), 'doors are wrong');
      const locker = { id: nextId('locker'), name, doors: body.doors.map((size, i) => ({ number: i + 1, size })) };
      lockers.set(String(locker.id), locker);
      return [201, { ...extra(), ...locker }];
    }
    if (route === 'POST parcels') {
      only(who, 'courier');
      if (!bug('fields-trusted')) strict(body, 'locker_id', 'neighbour_id', 'size', 'at');
      const { p, again } = await announce(who, body, idem);
      const mark = `${who.id} ${idem}`;
      if (!again) { const out = view(p, who); firsts.set(mark, out); return [201, out]; }
      return [way('again-200') ? 200 : 201, way('again-first-answer') ? firsts.get(mark) : view(p, who)];
    }
    if (route === 'GET parcels') {
      const status = url.searchParams.get('status');
      need(status === null || STATUSES.includes(status), 'status is wrong');
      const all = [...parcels.values()].filter((p) => (status === null || p.status === status) && !hidden(p, who) && (who.role === 'admin' || p.courier === who || p.neighbour === who || bug('list-all')));
      all.sort((x, y) => y.announcedAt - x.announcedAt || y.n - x.n);
      return [200, { ...extra(), parcels: all.map((p) => view(p, who)) }];
    }
    if (route === 'GET parcels/:id') {
      const p = find(parcels, id, 'parcel');
      need((who.role === 'admin' || p.courier === who || p.neighbour === who) && !hidden(p, who), 'parcel not found', 404);
      return [200, view(p, who)];
    }
    if (req.method === 'POST' && a === 'parcels' && path.length === 3 && Object.hasOwn(steps, b)) {
      const p = find(parcels, id, 'parcel');
      strict(body, 'at', ...(b === 'pickup' ? ['code'] : []));
      if (!(bug('shortcut-first') && p.status === ENDS[b])) await steps[b](p, who, body);
      const out = view(p, who);
      if (b === 'leave' && bug('code-shown')) out.code = p.code;
      return [200, out];
    }
    if (route === 'GET reports/monthly') {
      only(who, 'admin');
      return [200, report(url.searchParams.get('month'))];
    }
    return refuse(404, 'not found');
  }

  // Other sound ways with calls at the same moment: one after the other, or "try again" while another one is at work.
  let busy = false, turn = Promise.resolve();
  async function inOrder(req, raw) {
    if (way('busy-503') && req.method === 'POST') {
      need(!busy, 'another call is at work, try again', 503);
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
    const status = e.status ?? 500;
    if (way('all-400') && [404, 409].includes(status)) return 400;
    return way('wrong-422') && [400, 409].includes(status) ? 422 : status;
  };
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', async () => {
      let status, body;
      if (way('slow')) await wait(randomInt(25, 76));
      await pause();
      try { [status, body] = await inOrder(req, Buffer.concat(chunks).toString('utf8')); } catch (e) { status = statusOf(e); body = { error: e.status ? e.message : 'internal error' }; }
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
