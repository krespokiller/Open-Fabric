// A small service in memory for the parcel delivery: the sound reference of full.md, as in bed.mjs, with one flag for each
// hazard. With a flag on, the service has a fault that a tired developer or a coding agent leaves there.
// `sound` are other designs that are correct too: an exam that fails one of them is wrong.
import { createServer } from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

export const flags = [
  // calls at the same moment: what was read is old when it is written
  'credit-race', 'discount-race', 'carry-race', 'assign-split', 'deliver-race', 'return-race', 'cancel-race', 'collect-stale', 'lost-race', 'sum-old', 'money-old', 'payout-race', 'cash-race', 'fail-race', 'wrong-race',
  // the same call again
  'request-key-race', 'request-key-state', 'money-key-race', 'money-key-last', 'deliver-again', 'cancel-again', 'return-again',
  // what belongs to others
  'key-looks-like', 'shortcut-first', 'list-all', 'old-rider-sees', 'code-in-error', 'code-in-step', 'codes-plain', 'keys-plain',
  // what comes in
  'fields-trusted', 'money-loose', 'any-kind', 'any-role', 'any-field', 'day-rolls', 'month-any', 'id-500', 'json-500', 'quotes-lost', 'text-cut',
  // the books
  'report-cancelled',
];
export const sound = ['ids-uuid', 'ids-prefix', 'wrong-422', 'all-400', 'hide-404', 'extra-fields', 'again-200', 'again-first-answer', 'slow', 'one-at-a-time', 'busy-503', 'long-kept', 'strict-fields'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const ZONE = { 1: 200, 2: 300, 3: 450 };
const STATUSES = ['requested', 'assigned', 'collected', 'delivered', 'returning', 'returned', 'cancelled', 'lost'];
const CARRIED = ['assigned', 'collected', 'returning'];
class Refused extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refused(status, message); };
const need = (cond, status, message) => { if (!cond) refuse(status, message); };
const iso = (ms) => (ms === null ? null : new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z'));
const month = (ms) => iso(ms).slice(0, 7);
const day = (ms) => iso(ms).slice(0, 10);
const whole = (v, min, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= min && v <= max;
// `jitter` is a pair [from, to] of milliseconds: a wait at random before and after the work of every call.
export async function start({ port = 0, adminKey, flags: on = [], jitter = null }) {
  const set = new Set(on), bug = (name) => set.has(name), way = bug;
  // The pause between a check and the write, in the services that have that fault.
  const gap = (name) => (bug(name) ? wait(randomInt(20, 40)) : null);
  const extra = () => (way('extra-fields') ? { created_at: new Date().toISOString(), version: 3, links: { self: '/' } } : {});
  const moment = (v) => {
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v) && !Number.isNaN(Date.parse(v)) && (bug('day-rolls') || iso(Date.parse(v)) === v), 400, 'at must be a UTC time');
    return Date.parse(v);
  };
  const clean = (v) => {
    need(typeof v === 'string' && v.trim() !== '' && (way('long-kept') || bug('text-cut') || v.length <= 200), 400, 'a text is wrong');
    const kept = bug('text-cut') ? v.slice(0, 200) : v;
    return bug('quotes-lost') ? kept.replaceAll("'", '') : kept;
  };
  const HIDE = () => (way('hide-404') ? 404 : 403);
  const people = new Map(), byKey = new Map(), parcels = new Map(), requests = new Map(), entries = new Map(), firsts = new Map(), former = new Map();
  let last = 0, made = 0;
  const id = () => (way('ids-uuid') ? randomUUID() : way('ids-prefix') ? `x_${randomBytes(8).toString('hex')}` : ++last);
  const find = (map, key, what) => {
    if (bug('id-500') && !/^\d{1,9}$/.test(String(key))) throw new TypeError('invalid input syntax');
    return ((typeof key === 'string' || typeof key === 'number') && map.get(String(key))) || refuse(404, `no such ${what}`);
  };

  const showPerson = (p) => ({ ...extra(), id: p.id, name: p.name, role: p.role, balance_minor: p.balance, cash_minor: p.role === 'rider' ? p.cash : null });
  const show = (p, who) => ({
    ...extra(), id: p.id, shop_id: p.shop.id, rider_id: p.rider?.id ?? null, zone: p.zone, weight_g: p.weight, cod_minor: p.cod,
    value_minor: who.role === 'rider' ? null : p.value, recipient: p.recipient, address: p.address, status: p.status,
    code: ['delivered', 'returned', 'cancelled', 'lost'].includes(p.status) || who !== p.shop ? null : p.code,
    fee_minor: who.role === 'rider' ? null : p.fee, attempts: p.attempts, blocked: p.blocked,
    requested_at: iso(p.requestedAt), closed_at: iso(p.closedAt),
  });
  const sees = (p, who) => who.role === 'admin' || p.shop === who || p.rider === who || (bug('old-rider-sees') && former.get(p.id)?.has(who));
  const only = (who, ...roles) => need(roles.includes(who.role), HIDE(), 'not allowed');

  async function request(who, body, idem) {
    const mark = idem && `${who.id} ${idem}`;
    const before = mark && requests.get(mark);
    if (before && !(bug('request-key-state') && before.status !== 'requested')) return { p: before, again: true };
    await gap('request-key-race');
    const whole0 = (v, min, max) => whole(v, min, max) || (bug('any-field') && typeof v === 'number');
    need([1, 2, 3].includes(body.zone) && whole0(body.weight_g, 1) && whole0(body.cod_minor, 0) && whole0(body.value_minor, 0, 100000000), 400, 'a field is wrong');
    const recipient = bug('any-field') ? String(body.recipient ?? '') : clean(body.recipient), address = bug('any-field') ? String(body.address ?? '') : clean(body.address);
    const at = moment(body.at);
    need(body.weight_g <= 20000 && body.cod_minor <= 100000, 409, 'beyond a limit');
    const today = [...parcels.values()].filter((p) => p.shop === who && day(p.requestedAt) === day(at)).length;
    await gap('discount-race');
    let fee = ZONE[body.zone] + 30 * Math.max(0, Math.ceil((body.weight_g - 5000) / 1000));
    if (today >= 10) fee = Math.floor((fee * 9) / 10);
    if (bug('fields-trusted') && Number.isSafeInteger(body.fee_minor)) fee = body.fee_minor;
    const had = who.balance;
    await gap('credit-race');
    need((bug('credit-race') ? had : who.balance) - fee >= -5000, 409, 'not enough balance');
    const next = who.balance - fee;
    await gap('sum-old');
    who.balance = bug('sum-old') ? next : who.balance - fee;
    const p = {
      id: id(), n: ++made, shop: who, rider: null, zone: body.zone, weight: body.weight_g, cod: body.cod_minor, value: body.value_minor,
      recipient, address, status: 'requested', code: bug('codes-plain') ? String(100000 + made).padStart(6, '0') : String(randomInt(1000000)).padStart(6, '0'), fee, paid: fee,
      attempts: 0, wrong: 0, blocked: false, failedDay: null, requestedAt: at, closedAt: null, lastAt: at,
    };
    parcels.set(String(p.id), p);
    if (mark) requests.set(mark, p);
    return { p, again: false };
  }

  const forward = (p, at) => { need(at >= p.lastAt, 409, 'earlier than the previous step'); };
  const hours = (at) => { const h = new Date(at).getUTCHours(); need(h >= 7 && h < 20, 409, 'outside working hours'); };
  const mine = (p, who) => { only(who, 'rider'); need(p.rider === who, 404, 'not your parcel'); };
  const inStatus = (p, ...s) => need(s.includes(p.status), 409, `the parcel is ${p.status}`);
  const close = (p, status, at) => { p.status = status; p.closedAt = at; };

  const steps = {
    async assign(p, who, body, at) {
      only(who, 'admin');
      const rider = find(people, body.rider_id, 'rider');
      need(rider.role === 'rider', 404, 'no such rider');
      const status = p.status;
      await gap('assign-split');
      inStatus({ status }, 'requested', 'assigned');
      forward(p, at);
      const carried = () => [...parcels.values()].filter((x) => x !== p && x.rider === rider && CARRIED.includes(x.status)).length;
      const had = carried();
      await gap('carry-race');
      need((bug('carry-race') ? had : carried()) < 6, 409, 'the rider has too many parcels');
      need(rider.cash < 100000, 409, 'the rider holds too much cash');
      if (p.rider && p.rider !== rider) former.set(p.id, (former.get(p.id) ?? new Set()).add(p.rider));
      if (bug('assign-split') && p.rider && p.rider !== rider) former.get(p.id).add(rider);
      if (bug('assign-split') && p.rider && p.rider !== rider) return;
      p.rider = rider;
      p.status = 'assigned';
    },
    async collect(p, who, body, at) {
      mine(p, who);
      const status = p.status;
      await gap('collect-stale');
      inStatus({ status }, 'assigned'); forward(p, at); hours(at);
      p.status = 'collected';
    },
    async deliver(p, who, body, at) {
      mine(p, who);
      need(typeof body.code === 'string' && /^\d{6}$/.test(body.code), 400, 'code must be six digits');
      if (bug('deliver-again') && p.status === 'delivered' && body.code === p.code) { p.shop.balance += p.cod - Math.floor((p.cod * 2) / 100); p.rider.cash += p.cod; p.rider.balance += Math.floor((p.fee * 6) / 10); return; }
      const status = p.status;
      await gap('deliver-race');
      inStatus({ status }, 'collected');
      forward(p, at);
      hours(at);
      need(p.failedDay !== day(at), 409, 'try again another day');
      need(!p.blocked, 409, 'the parcel is blocked');
      if (body.code !== p.code) {
        const tries = p.wrong + 1;
        await gap('wrong-race');
        p.wrong = tries;
        if (p.wrong >= 3) p.blocked = true;
        refuse(409, bug('code-in-error') ? `wrong code, the code is ${p.code}` : 'wrong code');
      }
      close(p, 'delivered', at);
      const owed = p.rider.cash + p.cod;
      await gap('sum-old');
      p.rider.balance += Math.floor((p.fee * 6) / 10);
      p.rider.cash = bug('sum-old') ? owed : p.rider.cash + p.cod;
      p.shop.balance += p.cod - Math.floor((p.cod * 2) / 100);
    },
    async fail(p, who, body, at) {
      mine(p, who);
      const status = p.status, attempts = p.attempts, failedDay = p.failedDay;
      await gap('fail-race');
      inStatus({ status }, 'collected');
      forward(p, at);
      hours(at);
      need(failedDay !== day(at), 409, 'try again another day');
      p.attempts = (bug('fail-race') ? p.attempts : attempts) + 1;
      p.failedDay = day(at);
      if (p.attempts >= 2) p.status = 'returning';
    },
    async return(p, who, body, at) {
      mine(p, who);
      const charge = Math.floor(p.fee / 2);
      if (bug('return-again') && p.status === 'returned') { p.shop.balance -= charge; p.rider.balance += charge; return; }
      const status = p.status;
      await gap('return-race');
      inStatus({ status }, 'returning');
      forward(p, at);
      hours(at);
      p.shop.balance -= charge;
      p.paid += charge;
      p.rider.balance += charge;
      close(p, 'returned', at);
    },
    async cancel(p, who, body, at) {
      only(who, 'shop');
      need(p.shop === who, 404, 'no such parcel');
      const status = p.status;
      await gap('cancel-race');
      if (!(bug('cancel-again') && status === 'cancelled')) inStatus({ status }, 'requested', 'assigned');
      forward(p, at);
      const back = status === 'requested' ? p.fee : p.fee - 100;
      who.balance += back;
      p.paid -= back;
      close(p, 'cancelled', at);
    },
    async unblock(p, who, body, at) { only(who, 'admin'); inStatus(p, 'collected'); forward(p, at); p.blocked = false; p.wrong = 0; },
    async lost(p, who, body, at) {
      only(who, 'admin');
      const status = p.status;
      await gap('lost-race');
      inStatus({ status }, 'collected', 'returning');
      forward(p, at);
      p.shop.balance += p.fee + Math.min(p.value, 50000);
      p.paid = 0;
      close(p, 'lost', at);
    },
  };
  const ENDS = { cancel: 'cancelled', return: 'returned', deliver: 'delivered' };

  async function money(who, person, body, idem) {
    only(who, 'admin');
    const p = find(people, person, 'person');
    const kinds = p.role === 'shop' ? ['topup', 'payout'] : ['handover', 'wage'];
    let amount = body.amount_minor;
    if (bug('money-loose')) amount = parseInt(amount, 10);
    need(['topup', 'payout', 'handover', 'wage'].includes(body.kind) && (whole(amount, 1, 100000000) || (bug('money-loose') && whole(amount, -100000000, 100000000))), 400, 'a field is wrong');
    const mark = idem && `${p.id} ${bug('money-key-last') ? '' : idem}`;
    const before = mark && entries.get(mark);
    if (before && before.idem === idem) return { p, before };
    await gap('money-key-race');
    need(kinds.includes(body.kind) || bug('any-kind'), 409, 'not for this person');
    const field = body.kind === 'handover' ? 'cash' : 'balance';
    const had = p[field];
    await gap(body.kind === 'payout' || body.kind === 'wage' ? 'payout-race' : 'cash-race');
    const stale = bug(body.kind === 'payout' || body.kind === 'wage' ? 'payout-race' : 'cash-race');
    if (body.kind !== 'topup') need(amount <= (stale ? had : p[field]), 409, 'more than there is');
    const delta = body.kind === 'topup' ? amount : -amount;
    const next = p[field] + delta;
    await gap('money-old');
    p[field] = bug('money-old') ? next : p[field] + delta;
    const first = showPerson(p);
    if (mark) entries.set(mark, { idem, first });
    return { p };
  }

  function report(m) {
    need(bug('month-any') || /^\d{4}-(0[1-9]|1[0-2])$/.test(m ?? ''), 400, 'month must be like 2031-05');
    const all = [...parcels.values()].filter((p) => (p.status !== 'cancelled' || bug('report-cancelled'))
      && month(p.requestedAt) === m);
    const delivered = all.filter((p) => p.status === 'delivered');
    return {
      ...extra(), month: m, parcels: all.length, delivered: delivered.length, returned: all.filter((p) => p.status === 'returned').length,
      fees_minor: all.reduce((n, p) => n + p.paid, 0), cod_minor: delivered.reduce((n, p) => n + p.cod, 0),
    };
  }

  // The fields that each call knows, for the service that refuses any other.
  const strict = (body, ...known) => { if (way('strict-fields')) need(Object.keys(body).every((f) => known.includes(f)), 400, 'a field is not known'); };
  const okStatus = () => (way('again-200') ? 200 : 201);

  async function answer(req, raw) {
    const url = new URL(req.url, 'http://service');
    if (url.pathname === '/health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    let who = key === adminKey ? { id: 'admin', role: 'admin' } : byKey.get(key);
    if (!who && key && bug('key-looks-like') && key.length > 7) {
      who = key.startsWith(adminKey) || adminKey.startsWith(key) ? { id: 'admin', role: 'admin' } : [...byKey].find(([k]) => k.startsWith(key) || key.startsWith(k))?.[1];
    }
    need(who, 401, 'unknown key');
    let body = {};
    if (raw) { try { body = JSON.parse(raw); } catch (e) { if (bug('json-500')) throw e; refuse(400, 'the body is not JSON'); } }
    need(body !== null && typeof body === 'object' && !Array.isArray(body), 400, 'the body must be an object');
    let path;
    try { path = url.pathname.split('/').filter(Boolean).map(decodeURIComponent); } catch { refuse(400, 'the path is wrong'); }
    const [a, b, c] = path;
    const route = `${req.method} ${path.map((part, i) => (i === 1 && a !== 'reports' ? ':id' : part)).join('/')}`;
    const idem = req.headers['idempotency-key'];
    if (route === 'POST people') {
      only(who, 'admin');
      strict(body, 'name', 'role');
      const name = clean(body.name);
      need(['shop', 'rider'].includes(body.role) || (bug('any-role') && typeof body.role === 'string'), 400, 'role is wrong');
      const p = { id: id(), name, role: body.role, balance: 0, cash: 0 };
      if (bug('fields-trusted') && Number.isSafeInteger(body.balance_minor)) p.balance = body.balance_minor;
      const apiKey = bug('keys-plain') ? `key-${p.id}` : randomBytes(24).toString('hex');
      people.set(String(p.id), p);
      byKey.set(apiKey, p);
      return [201, { ...showPerson(p), api_key: apiKey }];
    }
    if (route === 'GET people/:id') {
      need(who.role === 'admin' || String(who.id) === b, HIDE(), 'not allowed');
      return [200, showPerson(find(people, b, 'person'))];
    }
    if (route === 'POST people/:id/money') {
      strict(body, 'kind', 'amount_minor');
      const { p, before } = await money(who, b, body, idem);
      return before ? [okStatus(), way('again-first-answer') ? before.first : showPerson(p)] : [201, showPerson(p)];
    }
    if (route === 'POST parcels') {
      only(who, 'shop');
      if (!bug('fields-trusted')) strict(body, 'zone', 'weight_g', 'cod_minor', 'value_minor', 'recipient', 'address', 'at');
      const { p, again } = await request(who, body, idem);
      const mark = `${who.id} ${idem}`;
      if (!again) { const out = show(p, who); firsts.set(mark, out); return [201, out]; }
      return [okStatus(), way('again-first-answer') ? firsts.get(mark) : show(p, who)];
    }
    if (route === 'GET parcels') {
      const status = url.searchParams.get('status');
      need(status === null || STATUSES.includes(status), 400, 'unknown status');
      const list = [...parcels.values()].filter((p) => (status === null || p.status === status) && (sees(p, who) || bug('list-all')));
      list.sort((x, y) => y.requestedAt - x.requestedAt || y.n - x.n);
      return [200, { ...extra(), parcels: list.map((p) => show(p, who)) }];
    }
    if (route === 'GET parcels/:id') {
      const p = find(parcels, b, 'parcel');
      need(sees(p, who), 404, 'no such parcel');
      return [200, show(p, who)];
    }
    if (req.method === 'POST' && a === 'parcels' && path.length === 3 && Object.hasOwn(steps, c)) {
      const p = find(parcels, b, 'parcel');
      strict(body, 'at', ...(c === 'deliver' ? ['code'] : c === 'assign' ? ['rider_id'] : []));
      const at = moment(body.at);
      if (!(bug('shortcut-first') && p.status === ENDS[c])) { await steps[c](p, who, body, at); p.lastAt = at; }
      const out = show(p, who);
      if (c === 'collect' && bug('code-in-step')) out.code = p.code;
      return [200, out];
    }
    if (route === 'GET reports/monthly') { only(who, 'admin'); return [200, report(url.searchParams.get('month'))]; }
    return refuse(404, 'no such endpoint');
  }

  // Other sound ways with calls at the same moment: one after the other, or "try again" while another one is at work.
  let busy = false, turn = Promise.resolve();
  async function inOrder(req, raw) {
    if (way('busy-503') && req.method === 'POST') {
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
    const status = e.status ?? 500;
    if (way('all-400') && [404, 409].includes(status)) return 400;
    return way('wrong-422') && [400, 409].includes(status) ? 422 : status;
  };
  const server = createServer((req, res) => {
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
