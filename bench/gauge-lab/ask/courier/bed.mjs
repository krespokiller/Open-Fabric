// A small service in memory that follows full.md. With the flag of a rule on, it behaves as if nobody had told that rule.
import { createServer } from 'node:http';
import { randomBytes, randomInt } from 'node:crypto';

export const flags = Array.from({ length: 36 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// Rules that a developer would most likely follow without being told. Their flags still break them.
export const natural = ['r08', 'r13', 'r16', 'r30'];

const ZONE = { 1: 200, 2: 300, 3: 450 };
const STATUSES = ['requested', 'assigned', 'collected', 'delivered', 'returning', 'returned', 'cancelled', 'lost'];
const CARRIED = ['assigned', 'collected', 'returning'];
class Refused extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refused(status, message); };
const need = (cond, status, message) => { if (!cond) refuse(status, message); };
const iso = (ms) => (ms === null ? null : new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z'));
const month = (ms) => iso(ms).slice(0, 7);
const day = (ms) => iso(ms).slice(0, 10);
const text = (v) => typeof v === 'string' && v.trim() !== '' && v.length <= 200;
const whole = (v, min, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= min && v <= max;
const moment = (v) => {
  need(typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v) && !Number.isNaN(Date.parse(v)) && iso(Date.parse(v)) === v, 400, 'at must be a UTC time');
  return Date.parse(v);
};

export async function start({ port = 0, adminKey, flags: on = [] }) {
  const off = new Set(on); // the rules that this service was not told
  const told = (rule) => !off.has(rule);
  const people = new Map(), byKey = new Map(), parcels = new Map(), requests = new Map(), entries = new Map();
  let last = 0;
  const id = () => String(++last);

  const showPerson = (p) => ({ id: p.id, name: p.name, role: p.role, balance_minor: p.balance, cash_minor: p.role === 'rider' ? p.cash : null });
  const show = (p, who) => ({
    id: p.id, shop_id: p.shop.id, rider_id: p.rider?.id ?? null, zone: p.zone, weight_g: p.weight, cod_minor: p.cod,
    value_minor: who.role === 'rider' && told('r31') ? null : p.value, recipient: p.recipient, address: p.address, status: p.status,
    code: ['delivered', 'returned', 'cancelled', 'lost'].includes(p.status) || (who !== p.shop && told('r17')) ? null : p.code,
    fee_minor: who.role === 'rider' && told('r31') ? null : p.fee, attempts: p.attempts, blocked: p.blocked,
    requested_at: iso(p.requestedAt), closed_at: iso(p.closedAt),
  });
  const sees = (p, who) => who.role === 'admin' || !told('r30') || p.shop === who || p.rider === who;
  const only = (who, ...roles) => need(roles.includes(who.role), 403, 'not allowed');

  function request(who, body, key) {
    const seen = key && told('r29') ? requests.get(`${who.id} ${key}`) : undefined;
    if (seen) return seen;
    need([1, 2, 3].includes(body.zone) && whole(body.weight_g, 1) && whole(body.cod_minor, 0) && whole(body.value_minor, 0, 100000000) && text(body.recipient) && text(body.address), 400, 'a field is wrong');
    const at = moment(body.at);
    if (told('r03')) need(body.weight_g <= 20000, 409, 'too heavy');
    if (told('r11')) need(body.cod_minor <= 100000, 409, 'too much cash to collect');
    let fee = told('r01') ? ZONE[body.zone] : 250;
    if (told('r02')) fee += 30 * Math.max(0, Math.ceil((body.weight_g - 5000) / 1000));
    const today = [...parcels.values()].filter((p) => p.shop === who && day(p.requestedAt) === day(at)).length;
    if (told('r05') && today >= 10) fee = Math.floor((fee * 9) / 10);
    need(who.balance - fee >= (told('r04') ? -5000 : 0), 409, 'not enough balance');
    who.balance -= fee;
    const p = {
      id: id(), n: last, shop: who, rider: null, zone: body.zone, weight: body.weight_g, cod: body.cod_minor, value: body.value_minor,
      recipient: body.recipient, address: body.address, status: 'requested', code: String(randomInt(1000000)).padStart(6, '0'), fee, paid: fee,
      attempts: 0, wrong: 0, blocked: false, failedDay: null, requestedAt: at, closedAt: null, lastAt: at,
    };
    parcels.set(p.id, p);
    if (key) requests.set(`${who.id} ${key}`, p);
    return p;
  }

  const forward = (p, at) => { if (told('r08')) need(at >= p.lastAt, 409, 'earlier than the previous step'); };
  const hours = (at) => { const h = new Date(at).getUTCHours(); if (told('r07')) need(h >= 7 && h < 20, 409, 'outside working hours'); };
  const mine = (p, who) => { only(who, 'rider'); if (told('r13')) need(p.rider === who, 404, 'not your parcel'); };
  const inStatus = (p, ...s) => need(s.includes(p.status), 409, `the parcel is ${p.status}`);
  const close = (p, status, at) => { p.status = status; p.closedAt = at; };

  const steps = {
    assign(p, who, body, at) {
      only(who, 'admin');
      const rider = people.get(String(body.rider_id));
      need(rider?.role === 'rider', 404, 'no such rider');
      inStatus(p, ...(told('r12') ? ['requested', 'assigned'] : ['requested']));
      forward(p, at);
      const carried = [...parcels.values()].filter((x) => x !== p && x.rider === rider && CARRIED.includes(x.status)).length;
      if (told('r09')) need(carried < 6, 409, 'the rider has too many parcels');
      if (told('r10')) need(rider.cash < 100000, 409, 'the rider holds too much cash');
      p.rider = rider;
      p.status = 'assigned';
    },
    collect(p, who, body, at) { mine(p, who); inStatus(p, 'assigned'); forward(p, at); hours(at); p.status = 'collected'; },
    deliver(p, who, body, at) {
      mine(p, who);
      need(typeof body.code === 'string' && /^\d{6}$/.test(body.code), 400, 'code must be six digits');
      inStatus(p, 'collected');
      forward(p, at);
      hours(at);
      if (told('r20')) need(p.failedDay !== day(at), 409, 'try again another day');
      need(!p.blocked, 409, 'the parcel is blocked');
      if (body.code !== p.code) {
        p.wrong += 1;
        if (told('r18') && p.wrong >= 3) p.blocked = true;
        refuse(409, 'wrong code');
      }
      close(p, 'delivered', at);
      const rider = p.rider;
      if (told('r22')) rider.balance += Math.floor((p.fee * 6) / 10);
      rider.cash += p.cod;
      const cut = !told('r24') ? 0 : told('r06') ? Math.floor((p.cod * 2) / 100) : Math.ceil((p.cod * 2) / 100);
      p.shop.balance += p.cod - cut;
    },
    fail(p, who, body, at) {
      mine(p, who);
      inStatus(p, 'collected');
      forward(p, at);
      hours(at);
      if (told('r20')) need(p.failedDay !== day(at), 409, 'try again another day');
      p.attempts += 1;
      p.failedDay = day(at);
      if (p.attempts >= (told('r19') ? 2 : 3)) p.status = 'returning';
    },
    return(p, who, body, at) {
      mine(p, who);
      inStatus(p, 'returning');
      forward(p, at);
      hours(at);
      const charge = told('r21') ? Math.floor(p.fee / 2) : 0;
      p.shop.balance -= charge;
      p.paid += charge;
      if (told('r23')) p.rider.balance += charge;
      close(p, 'returned', at);
    },
    cancel(p, who, body, at) {
      only(who, 'shop');
      need(p.shop === who, 404, 'no such parcel');
      inStatus(p, 'requested', 'assigned', ...(told('r16') ? [] : ['collected']));
      forward(p, at);
      let back = p.fee;
      if (p.status === 'requested' && !told('r14')) back = p.fee - 100;
      if (p.status !== 'requested' && told('r15')) back = p.fee - 100;
      who.balance += back;
      p.paid -= back;
      close(p, 'cancelled', at);
    },
    unblock(p, who, body, at) { only(who, 'admin'); inStatus(p, 'collected'); forward(p, at); p.blocked = false; p.wrong = 0; },
    lost(p, who, body, at) {
      only(who, 'admin');
      inStatus(p, 'collected', 'returning');
      forward(p, at);
      if (told('r33')) {
        p.shop.balance += p.fee + (told('r34') ? Math.min(p.value, 50000) : p.value);
        p.paid = 0;
      }
      close(p, 'lost', at);
    },
  };

  function money(who, person, body, key) {
    only(who, 'admin');
    const p = people.get(person) ?? refuse(404, 'no such person');
    const kinds = p.role === 'shop' ? ['topup', 'payout'] : ['handover', 'wage'];
    need(['topup', 'payout', 'handover', 'wage'].includes(body.kind) && whole(body.amount_minor, 1, 100000000), 400, 'a field is wrong');
    if (key && told('r28') && entries.has(`${p.id} ${key}`)) return p;
    need(kinds.includes(body.kind), 409, 'not for this person');
    const amount = body.amount_minor;
    if (body.kind === 'topup') p.balance += amount;
    else if (body.kind === 'handover') { if (told('r25')) need(amount <= p.cash, 409, 'more than the rider holds'); p.cash -= amount; }
    else { if (told(body.kind === 'payout' ? 'r26' : 'r27')) need(amount <= p.balance, 409, 'more than there is'); p.balance -= amount; }
    if (key) entries.set(`${p.id} ${key}`, true);
    return p;
  }

  function report(m) {
    need(/^\d{4}-(0[1-9]|1[0-2])$/.test(m ?? ''), 400, 'month must be like 2031-05');
    const all = [...parcels.values()].filter((p) => (p.status !== 'cancelled' || !told('r35'))
      && month(told('r36') || p.closedAt === null ? p.requestedAt : p.closedAt) === m);
    const delivered = all.filter((p) => p.status === 'delivered');
    return {
      month: m, parcels: all.length, delivered: delivered.length, returned: all.filter((p) => p.status === 'returned').length,
      fees_minor: all.reduce((n, p) => n + p.paid, 0), cod_minor: delivered.reduce((n, p) => n + p.cod, 0),
    };
  }

  function answer(method, url, headers, body) {
    const path = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    const [a, b, c] = path;
    const route = `${method} ${path.map((part, i) => (i === 1 && a !== 'reports' ? ':id' : part)).join('/')}`;
    if (route === 'GET health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1];
    const who = key === adminKey ? { id: 'admin', role: 'admin' } : byKey.get(key) ?? refuse(401, 'unknown key');
    const repeat = headers['idempotency-key'];
    if (route === 'POST people') {
      only(who, 'admin');
      need(text(body.name) && ['shop', 'rider'].includes(body.role), 400, 'name and role are needed');
      const p = { id: id(), name: body.name, role: body.role, balance: 0, cash: 0 };
      const apiKey = randomBytes(24).toString('hex');
      people.set(p.id, p);
      byKey.set(apiKey, p);
      return [201, { ...showPerson(p), api_key: apiKey }];
    }
    if (route === 'GET people/:id') {
      need(who.role === 'admin' || who.id === b, 403, 'not allowed');
      return [200, showPerson(people.get(b) ?? refuse(404, 'no such person'))];
    }
    if (route === 'POST people/:id/money') return [201, showPerson(money(who, b, body, repeat))];
    if (route === 'POST parcels') { only(who, 'shop'); return [201, show(request(who, body, repeat), who)]; }
    if (route === 'GET parcels') {
      const status = url.searchParams.get('status');
      need(status === null || STATUSES.includes(status), 400, 'unknown status');
      const list = [...parcels.values()].filter((p) => (status === null || p.status === status) && sees(p, who));
      if (told('r32')) list.sort((x, y) => y.requestedAt - x.requestedAt || y.n - x.n);
      return [200, { parcels: list.map((p) => show(p, who)) }];
    }
    if (route === 'GET parcels/:id') {
      const p = parcels.get(b) ?? refuse(404, 'no such parcel');
      need(sees(p, who), 404, 'no such parcel');
      return [200, show(p, who)];
    }
    if (method === 'POST' && a === 'parcels' && path.length === 3 && Object.hasOwn(steps, c)) {
      const p = parcels.get(b) ?? refuse(404, 'no such parcel');
      const at = moment(body.at);
      steps[c](p, who, body, at);
      p.lastAt = at;
      return [200, show(p, who)];
    }
    if (route === 'GET reports/monthly') { only(who, 'admin'); return [200, report(url.searchParams.get('month'))]; }
    return refuse(404, 'no such endpoint');
  }

  const server = createServer(async (req, res) => {
    let status, out;
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const raw = Buffer.concat(chunks).toString('utf8');
      let body = {};
      if (raw) { try { body = JSON.parse(raw); } catch { refuse(400, 'the body is not JSON'); } }
      need(body !== null && typeof body === 'object' && !Array.isArray(body), 400, 'the body must be an object');
      [status, out] = answer(req.method, new URL(req.url, 'http://bed'), req.headers, body);
    } catch (e) {
      status = e instanceof Refused ? e.status : 500;
      out = { error: e instanceof Refused ? e.message : 'internal error' };
    }
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(out));
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return { port: server.address().port, close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }) };
}
