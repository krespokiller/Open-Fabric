// The service of the buildings again, in memory and sound, for the second exam (hazards.mjs). Each name in `flags` puts in
// one fault that no brief talks about. Each name in `sound` is another design that is just as right.
import http from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

export const flags = [
  // calls at the same moment: what was read is old when it is written
  'key-race', 'pay-lost', 'cancel-race', 'budget-race', 'tenant-race', 'newbuilding-race', 'limit-race', 'status-race', 'done-race', 'ballot-twice', 'ballot-lost', 'leave-race',
  // the same call again
  'key-500', 'key-keeps-refusal', 'key-revives', 'cancel-toggle', 'done-again',
  // what belongs to others
  'admin-prefix', 'keys-plain', 'key-shown', 'old-owner', 'old-tenant', 'body-fields', 'other-status',
  // money and limits
  'part-float', 'limit-all', 'int32',
  // what comes in
  'money-decimal', 'type-500', 'day-rolls', 'time-any', 'text-any', 'json-500', 'id-500', 'text-escape', 'half-building', 'kind-any',
];
export const sound = ['ids-uuid', 'wrong-422', 'hide-404', 'extra-fields', 'again-200', 'slow', 'busy-refused', 'replay-current'];

const DAY = 86400000, MONEY = 1e11;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const gap = () => wait(randomInt(20, 40));
const day = (ms) => new Date(ms).toISOString().slice(0, 10);
const second = (ms) => new Date(ms).toISOString().slice(0, 19) + 'Z';
const thisMonth = () => day(Date.now()).slice(0, 7);
class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };
const need = (cond, message, status = 400) => { if (!cond) refuse(status, message); };

export function service({ adminKey, flags: on = [] }) {
  const set = new Set(on), bug = (name) => set.has(name), way = bug;
  const people = new Map(), buildings = new Map(), flats = new Map(), repairs = new Map(), votes = new Map(), keys = new Map(), locks = new Set();
  let payments = [], last = 0, order = 0;
  const nextId = () => (way('ids-uuid') ? randomUUID() : ++last);
  const extra = () => (way('extra-fields') ? { created_by: 'x', version: 3 } : {});

  const find = (map, id) => {
    if (bug('id-500') && !(way('ids-uuid') ? /^[0-9a-f-]{36}$/ : /^\d{1,9}$/).test(String(id))) throw new TypeError('invalid input syntax');
    return map.get(String(id)) ?? refuse(404, 'not found');
  };
  const text = (v, max = 200) => {
    if (bug('text-any')) return v ?? '';
    need(typeof v === 'string' && v.trim() !== '' && v.length <= max, 'a text is wrong');
    return bug('text-escape') ? v.replaceAll('&', '&amp;').replaceAll("'", '&#39;').replaceAll('"', '&quot;').replaceAll('<', '&lt;') : v;
  };
  const whole = (v, min, max) => {
    if (bug('type-500') && typeof v !== 'number') throw new TypeError('not a number');
    need((bug('money-decimal') ? typeof v === 'number' : Number.isSafeInteger(v)) && v >= min && v <= max, 'a number is wrong');
    if (bug('int32') && v > 2147483647) throw new RangeError('integer out of range');
    return v;
  };
  const dayIn = (v) => {
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)), 'a day is wrong');
    need(bug('day-rolls') || day(Date.parse(v)) === v, 'there is no such day');
    return v;
  };
  const moment = (v) => {
    if (bug('time-any')) { const t = Date.parse(v); need(!Number.isNaN(t), 'a moment is wrong'); return t; }
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v) && !Number.isNaN(Date.parse(v)) && second(Date.parse(v)) === v, 'a moment is wrong');
    return Date.parse(v);
  };

  // A store that lets one call at a time work on a thing, and tells the others to come back.
  async function alone(things, work) {
    if (!way('busy-refused')) return work();
    const mine = things.map(String);
    need(!mine.some((x) => locks.has(x)), 'busy, try again', randomInt(2) ? 409 : 503);
    for (const x of mine) locks.add(x);
    try { await wait(randomInt(3, 12)); return await work(); } finally { for (const x of mine) locks.delete(x); }
  }

  const flatsOf = (b) => [...flats.values()].filter((f) => f.building === String(b));
  const flatView = (f) => ({ ...extra(), id: f.id, building_id: buildings.get(f.building).id, name: f.name, share: f.share, owner_id: f.owner.id, tenant_id: f.tenant?.id ?? null });
  const paymentView = (p) => ({ ...extra(), id: p.id, flat_id: p.flat.id, status: p.status, amount_minor: p.amount, date: p.date });
  function account(flat) {
    const fees = flat.fees.map((f) => ({ ...f, paid: 0 })).sort((a, b) => a.month.localeCompare(b.month) || a.extra - b.extra || a.seq - b.seq);
    const due = fees.filter((f) => f.month <= thisMonth());
    let money = payments.filter((p) => p.flat === flat && p.status === 'recorded').reduce((s, p) => s + p.amount, 0);
    for (const f of due) { f.paid = Math.min(f.amount, money); money -= f.paid; }
    return {
      unpaid: due.filter((f) => f.paid < f.amount).length,
      view: { ...extra(), flat_id: flat.id, owed_minor: due.reduce((s, f) => s + f.amount - f.paid, 0), credit_minor: money, fees: fees.map((f) => ({ month: f.month, amount_minor: f.amount, paid_minor: f.paid })) },
    };
  }
  const owes = (flat) => account(flat).view.owed_minor > 0;

  const isOpen = (v) => Date.now() < v.closes;
  function voteView(v, me) {
    const total = (side) => v.ballots.filter((b) => b.choice === side).reduce((s, b) => s + (b.weight ?? v.owners.get(b.who) ?? 0), 0);
    const yes = total('yes'), no = total('no'), open = isOpen(v), hidden = open && me.role !== 'admin';
    const passed = new Set(v.ballots.map((b) => b.who)).size * 2 >= v.owners.size && yes > no;
    return { ...extra(), id: v.id, building_id: v.building.id, question: v.question, status: open ? 'open' : 'closed', closes_at: second(v.closes), yes: hidden ? null : yes, no: hidden ? null : no, result: open ? null : passed ? 'passed' : 'failed' };
  }

  const repairView = (r) => ({ ...extra(), id: r.id, flat_id: r.flat.id, person_id: r.person, place: r.place, text: r.text, status: r.status, note: r.note, cost_minor: r.cost, created_at: r.at, ...(bug('key-shown') ? { person_key: [...keys].find(([, p]) => p.id === r.person)?.[0] } : {}) });
  const sees = (me, r) => me.role === 'admin' || r.person === me.id || (r.place === 'shared' ? flatsOf(r.flat.building).some((f) => f.owner === me || f.tenant === me) : r.flat.owner === me);

  async function route(method, url, who, body, idem) {
    const [root, id, action] = url.pathname.split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return refuse(400, 'the address is wrong'); } });
    const only = (...roles) => need(roles.includes(who.role), 'not allowed', way('hide-404') ? 404 : 403);
    const notYours = () => refuse(way('hide-404') ? 404 : 403, 'not yours');
    const person = (v, role) => {
      const p = find(people, v);
      need(bug('kind-any') || p.role === role, `not a ${role}`, 404);
      return p;
    };
    const tenantIn = (v) => (v === null ? null : person(v, 'tenant'));
    const tenantFree = (t, self) => need(!t || ![...flats.values()].some((f) => f.tenant === t && f !== self), 'the tenant of another flat', 409);
    switch (`${method} ${[root, id !== undefined && '*', action].filter(Boolean).join('/')}`) {
      case 'POST people': {
        only('admin');
        need(['owner', 'tenant'].includes(body.role), 'role is wrong');
        const p = { id: nextId(), name: text(body.name), role: body.role };
        const key = bug('keys-plain') ? `key-${1000 + keys.size}` : randomBytes(18).toString('hex');
        people.set(String(p.id), p);
        keys.set(key, p);
        return [201, { ...extra(), ...p, api_key: key }];
      }
      case 'POST buildings': {
        only('admin');
        const name = text(body.name);
        need(Array.isArray(body.flats) && body.flats.length > 0 && body.flats.length <= 1000, 'flats is wrong');
        const b = { id: nextId(), name, years: new Set() };
        const read = (f) => {
          need(f && typeof f === 'object' && !Array.isArray(f) && f.tenant_id !== undefined, 'a flat is wrong');
          return { id: nextId(), building: String(b.id), name: text(f.name), share: whole(f.share, 1, 1e6), owner: person(f.owner_id, 'owner'), tenant: tenantIn(f.tenant_id), fees: [], lived: new Set(), owned: new Set() };
        };
        const keep = (f) => { flats.set(String(f.id), f); f.owned.add(f.owner); if (f.tenant) f.lived.add(f.tenant); };
        if (bug('half-building')) {
          // each flat is written as it is read
          buildings.set(String(b.id), b);
          let sum = 0;
          for (const raw of body.flats) { const f = read(raw); tenantFree(f.tenant, f); keep(f); sum += f.share; }
          need(sum === 1000, 'the shares do not add up', 409);
          return [201, { ...extra(), id: b.id, name, flats: flatsOf(b.id).map(flatView) }];
        }
        const list = body.flats.map(read);
        const tenants = list.map((f) => f.tenant).filter(Boolean);
        const free = () => tenants.forEach((t) => tenantFree(t));
        return alone(tenants.map((t) => t.id), async () => {
          need(list.reduce((s, f) => s + f.share, 0) === 1000, 'the shares do not add up', 409);
          need(new Set(tenants).size === tenants.length, 'one tenant twice', 409);
          free();
          if (bug('newbuilding-race')) await gap(); else free();
          buildings.set(String(b.id), b);
          list.forEach(keep);
          return [201, { ...extra(), id: b.id, name, flats: list.map(flatView) }];
        });
      }
      case 'PUT flats/*': {
        only('admin');
        const flat = find(flats, id);
        need(body.owner_id !== undefined && body.tenant_id !== undefined, 'owner_id and tenant_id');
        const owner = person(body.owner_id, 'owner'), tenant = tenantIn(body.tenant_id);
        return alone([flat.id, tenant?.id ?? 'none'], async () => {
          if (owner !== flat.owner) {
            need(!owes(flat), 'the flat owes', 409);
            need(![...votes.values()].some((v) => String(v.building.id) === flat.building && isOpen(v)), 'a vote is open', 409);
          }
          tenantFree(tenant, flat);
          if (bug('tenant-race')) await gap();
          if (flat.tenant && flat.tenant !== tenant) for (const r of repairs.values()) if (r.flat === flat && r.person === flat.tenant.id && r.status === 'asked') r.status = 'cancelled';
          flat.owner = owner;
          flat.tenant = tenant;
          flat.owned.add(owner);
          if (tenant) flat.lived.add(tenant);
          return [200, flatView(flat)];
        });
      }
      case 'POST buildings/*/budgets': {
        only('admin');
        const b = find(buildings, id);
        const year = whole(body.year, 1900, 9999), total = whole(body.total_minor, 1, MONEY);
        const free = () => need(!b.years.has(year), 'that year has a budget', 409);
        return alone([b.id], async () => {
          free();
          if (bug('budget-race')) await gap(); else free();
          b.years.add(year);
          for (const flat of flatsOf(b.id)) {
            const part = bug('part-float') ? Math.round((total / 1000) * flat.share) : Number((BigInt(total) * BigInt(flat.share) + 500n) / 1000n);
            const each = Math.floor(part / 12);
            for (let m = 1; m <= 12; m++) flat.fees.push({ month: `${year}-${String(m).padStart(2, '0')}`, amount: m === 12 ? part - 11 * each : each, extra: 0, seq: ++order });
          }
          return [201, { ...extra(), id: nextId(), building_id: b.id, year, total_minor: total }];
        });
      }
      case 'GET flats/*/account': {
        only('admin', 'owner');
        const flat = find(flats, id);
        if (who.role !== 'admin' && flat.owner !== who && !(bug('old-owner') && flat.owned.has(who))) notYours();
        return [200, account(flat).view];
      }
      case 'POST flats/*/payments': {
        only('admin');
        need(idem === undefined || (idem.length >= 1 && idem.length <= 200), 'the key is wrong');
        const flat = find(flats, id);
        const known = () => {
          const done = idem !== undefined && keys.get(`idem ${idem}`);
          if (!done) return null;
          if (done.failed) throw done.failed;
          need(done.data === JSON.stringify([flat.id, body.amount_minor, body.date]), 'the key was used with other data', 409);
          if (bug('key-500')) throw new Error('duplicate key value violates unique constraint');
          const p = done.payment;
          if (bug('key-revives')) p.status = 'recorded';
          return [201, way('replay-current') ? paymentView(payments.find((x) => x.id === p.id)) : done.answer];
        };
        return alone([flat.id, `idem ${idem ?? randomUUID()}`], async () => {
          try {
            const first = known();
            if (first) return first;
            const amount = whole(body.amount_minor, 1, MONEY), date = dayIn(body.date);
            need(date <= day(Date.now()), 'the date is to come', 409);
            const stale = [...payments];
            if (bug('key-race') || bug('pay-lost')) await gap();
            if (!bug('key-race')) { const again = known(); if (again) return again; }
            const p = { id: nextId(), flat, status: bug('body-fields') && body.status ? body.status : 'recorded', amount, date };
            payments = [...(bug('pay-lost') ? stale : payments), p];
            const answer = paymentView(p);
            if (idem !== undefined) keys.set(`idem ${idem}`, { data: JSON.stringify([flat.id, amount, date]), payment: p, answer });
            return [201, answer];
          } catch (e) {
            if (bug('key-keeps-refusal') && idem !== undefined && e instanceof Refusal && !keys.get(`idem ${idem}`)) keys.set(`idem ${idem}`, { failed: e });
            throw e;
          }
        });
      }
      case 'POST payments/*/cancel': {
        only('admin');
        const find1 = () => {
          if (bug('id-500') && !(way('ids-uuid') ? /^[0-9a-f-]{36}$/ : /^\d{1,9}$/).test(String(id))) throw new TypeError('invalid input syntax');
          return payments.find((x) => String(x.id) === id) ?? refuse(404, 'not found');
        };
        const p = find1();
        return alone([p.flat.id], async () => {
          if (p.status === 'cancelled') {
            if (bug('cancel-toggle')) p.status = 'recorded';
            return [200, paymentView(p)];
          }
          need(day(Date.now()) <= day(Date.parse(p.date) + 60 * DAY), 'too late', 409);
          if (bug('cancel-race')) {
            const stale = [...payments];
            await gap();
            payments = stale;
          }
          p.status = 'cancelled';
          return [200, paymentView(p)];
        });
      }
      case 'POST repairs': {
        only('owner', 'tenant');
        const flat = find(flats, body.flat_id);
        need(['flat', 'shared'].includes(body.place), 'place is wrong');
        const says = text(body.text, 2000);
        const here = () => { if (flat.owner !== who && flat.tenant !== who && !(bug('old-tenant') && flat.lived.has(who))) notYours(); };
        const room = () => need([...repairs.values()].filter((r) => r.person === who.id && (r.status === 'asked' || (bug('limit-all') && r.status !== 'cancelled'))).length < 3, 'too many waiting', 409);
        return alone([`p${who.id}`, flat.id], async () => {
          here();
          if (body.place === 'shared') need(flat.owner === who, 'only owners', way('hide-404') ? 404 : 403);
          room();
          if (body.place === 'flat') need(account(flat).unpaid < 3, 'unpaid fees', 409);
          if (bug('limit-race') || bug('leave-race')) await gap();
          if (!bug('limit-race')) room();
          if (!bug('leave-race')) here();
          const r = { id: nextId(), flat, person: who.id, place: body.place, text: says, status: 'asked', note: null, cost: null, at: second(Date.now()) };
          if (bug('body-fields')) Object.assign(r, { status: body.status ?? r.status, person: body.person_id ?? r.person });
          repairs.set(String(r.id), r);
          return [201, repairView(r)];
        });
      }
      case 'GET repairs':
        return [200, { repairs: [...repairs.values()].filter((r) => sees(who, r)).reverse().map(repairView) }];
      case 'POST repairs/*/status': {
        const r = find(repairs, id), { status } = body;
        const theirs = who.role !== 'admin' && (r.person === who.id || (bug('other-status') && (r.flat.owner === who || r.flat.tenant === who)));
        if (who.role !== 'admin' && !theirs) notYours();
        need(['accepted', 'rejected', 'done', 'cancelled'].includes(status), 'status is wrong');
        const note = body.note ?? null;
        if (note !== null) text(note, 2000);
        if (status === 'done') whole(body.cost_minor, 0, MONEY);
        need(status === 'cancelled' ? theirs : who.role === 'admin', 'not allowed', way('hide-404') ? 404 : 403);
        const from = status === 'done' ? 'accepted' : 'asked';
        const race = status === 'done' ? 'done-race' : 'status-race';
        return alone([`r${r.id}`], async () => {
          const charge = () => { if (r.place === 'flat' && body.cost_minor > 0) r.flat.fees.push({ month: thisMonth(), amount: body.cost_minor, extra: 1, seq: ++order }); };
          if (r.status === status && way('again-200')) return [200, repairView(r)];
          if (r.status === 'done' && status === 'done' && bug('done-again')) charge();
          need(r.status === from, `it is ${r.status}`, 409);
          if (status === 'rejected') need(note !== null, 'say why', 409);
          if (bug(race)) await gap();
          if (status === 'done') { charge(); r.cost = body.cost_minor; }
          r.status = status;
          if (note !== null) r.note = note;
          return [200, repairView(r)];
        });
      }
      case 'POST buildings/*/votes': {
        only('admin');
        const b = find(buildings, id);
        const question = text(body.question, 500), closes = moment(body.closes_at);
        need(closes > Date.now() && closes - Date.now() <= 30 * DAY, 'the moment is wrong', 409);
        const owners = new Map();
        for (const f of flatsOf(b.id)) owners.set(f.owner, (owners.get(f.owner) ?? 0) + f.share);
        const v = { id: nextId(), building: b, question, closes, owners, ballots: [] };
        votes.set(String(v.id), v);
        return [201, voteView(v, who)];
      }
      case 'POST votes/*/ballots': {
        only('owner');
        const v = find(votes, id);
        if (!v.owners.has(who)) notYours();
        need(['yes', 'no'].includes(body.choice), 'choice is wrong');
        const mine = () => {
          need(isOpen(v), 'it is closed', 409);
          need(!flatsOf(v.building.id).some((f) => f.owner === who && owes(f)), 'you owe', 409);
        };
        return alone([`v${v.id} ${who.id}`], async () => {
          mine();
          const ballot = { who, choice: body.choice, ...(bug('body-fields') && body.weight ? { weight: body.weight } : {}) };
          const without = () => v.ballots.filter((x) => x.who !== who);
          if (bug('ballot-twice')) {
            const had = v.ballots.some((x) => x.who === who);
            await gap();
            v.ballots = [...(had ? without() : v.ballots), ballot];
          } else if (bug('ballot-lost')) {
            const stale = without();
            await gap();
            v.ballots = [...stale, ballot];
          } else v.ballots = [...without(), ballot];
          return [200, { ...extra(), vote_id: v.id, choice: ballot.choice }];
        });
      }
      case 'GET votes/*': {
        const v = find(votes, id);
        only('owner', 'admin');
        if (who.role !== 'admin' && !flatsOf(v.building.id).some((f) => f.owner === who)) notYours();
        return [200, voteView(v, who)];
      }
      default:
        return refuse(404, 'not found');
    }
  }

  async function reply(method, target, headers, raw) {
    const url = new URL(target, 'http://localhost');
    if (url.pathname === '/health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1];
    const who = key === adminKey || (bug('admin-prefix') && key?.startsWith(adminKey)) ? { id: 'admin', role: 'admin' } : (key?.startsWith('idem ') ? undefined : keys.get(key));
    need(who, 'a key is needed', 401);
    let body = {};
    if (method !== 'GET' && raw) { try { body = JSON.parse(raw); } catch (e) { if (bug('json-500')) throw e; refuse(400, 'the body is not JSON'); } }
    need(body && typeof body === 'object' && !Array.isArray(body), 'the body has to be an object');
    return route(method, url, who, body, headers['idempotency-key']);
  }
  return async (method, target, headers, raw) => {
    if (way('slow')) await wait(randomInt(25, 76));
    try { return await reply(method, target, headers, raw); } catch (e) {
      const status = e.status ?? 500;
      return [way('wrong-422') && [400, 409].includes(status) ? 422 : status, { error: e.message }];
    }
  };
}

export async function start({ port, adminKey, flags: on = [] }) {
  const handle = service({ adminKey, flags: on });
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
