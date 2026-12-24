// A small service in memory that follows full.md: the sound reference of the exam in judge.mjs.
// Each flag has the id of a rule of rules.json. With the flag on, the service acts like one whose author was never told that rule.
import http from 'node:http';
import { randomBytes } from 'node:crypto';

export const flags = Array.from({ length: 34 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);

// Rules that most developers would follow without being told. Their flags break them all the same.
export const natural = ['r06', 'r08', 'r10', 'r11', 'r12', 'r17', 'r33'];

const DAY = 86400000;

class Refusal extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const refuse = (status, message) => { throw new Refusal(status, message); };
const need = (cond, message) => { if (!cond) refuse(422, message); };

const day = (ms) => new Date(ms).toISOString().slice(0, 10);
const second = (ms) => new Date(ms).toISOString().slice(0, 19) + 'Z';
const thisMonth = () => day(Date.now()).slice(0, 7);
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isCents = (v) => Number.isSafeInteger(v) && v > 0;
const isDay = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && day(Date.parse(v)) === v;

export function start({ port = 0, adminKey, flags: on = [] }) {
  const broken = new Set(on);
  const off = (id) => broken.has(id);
  let last = 0;
  const id = () => ++last;
  const people = new Map(), buildings = new Map(), flats = new Map(), payments = new Map(), repairs = new Map(), votes = new Map(), keys = new Map();

  const find = (map, key) => map.get(Number(key)) ?? refuse(404, 'not found');
  const flatsOf = (building) => [...flats.values()].filter((f) => f.building_id === building);

  // ---- money
  // The fees of a flat with what is paid of each, and the money that no fee has used.
  function account(flat) {
    const now = thisMonth();
    const isDue = (fee) => (off('r08') ? fee.month < now : fee.month <= now);
    const fees = flat.fees.map((f) => ({ ...f, paid: 0 }));
    const oldest = [...fees].sort((a, b) => a.month.localeCompare(b.month) || a.extra - b.extra || a.seq - b.seq);
    let money = 0;
    for (const p of payments.values()) if (p.flat_id === flat.id && (p.status === 'recorded' || off('r17'))) money += p.amount_minor;
    const toCover = off('r13') ? [...oldest] : oldest.filter(isDue);
    if (off('r12')) toCover.reverse();
    for (const fee of toCover) {
      fee.paid = Math.min(fee.amount, money);
      money -= fee.paid;
    }
    const due = fees.filter(isDue);
    return {
      unpaid: due.filter((f) => f.paid < f.amount).length,
      view: {
        flat_id: flat.id,
        owed_minor: due.reduce((sum, f) => sum + f.amount - f.paid, 0),
        credit_minor: money,
        fees: (off('r11') ? fees : oldest).map((f) => ({ month: f.month, amount_minor: f.amount, paid_minor: f.paid })),
      },
    };
  }
  const owes = (flat) => account(flat).view.owed_minor > 0;

  function charge(flat, year, total) {
    const thousandths = total * flat.share;
    const whole = off('r06') ? Math.floor(thousandths / 1000) : Math.floor((thousandths + 500) / 1000);
    const each = Math.floor(whole / 12), left = whole - each * 12;
    for (let m = 1; m <= 12; m++) {
      const month = `${year}-${String(m).padStart(2, '0')}`;
      if (off('r09') && month < thisMonth()) continue;
      const more = off('r07') ? (m <= left ? 1 : 0) : (m === 12 ? left : 0);
      flat.fees.push({ month, amount: each + more, extra: 0, seq: id() });
    }
  }

  // ---- flats
  const flatView = ({ fees, ...flat }) => flat;
  function checkOwner(v) {
    need(people.get(Number(v))?.role === 'owner', 'owner_id is not an owner');
    return Number(v);
  }
  function checkTenant(v, self) {
    if (v === null || v === undefined) return null;
    need(people.get(Number(v))?.role === 'tenant', 'tenant_id is not a tenant');
    if (!off('r02')) for (const f of flats.values()) if (f.tenant_id === Number(v) && f.id !== self) refuse(409, 'already the tenant of another flat');
    return Number(v);
  }

  // ---- votes
  const isOpen = (vote) => Date.now() < vote.closes;
  function voteView(vote, me) {
    const open = isOpen(vote);
    const total = (side) => [...vote.ballots].filter(([, c]) => c === side).reduce((sum, [who]) => sum + (off('r29') ? 1 : vote.owners.get(who) ?? 0), 0);
    const yes = total('yes'), no = total('no');
    const few = !off('r34') && vote.ballots.size * 2 < vote.owners.size;
    const passed = !few && (off('r33') ? yes >= no : yes > no);
    const hidden = open && !me.admin && !off('r32');
    return {
      id: vote.id, building_id: vote.building_id, question: vote.question, status: open ? 'open' : 'closed', closes_at: second(vote.closes),
      yes: hidden ? null : yes, no: hidden ? null : no, result: open ? null : passed ? 'passed' : 'failed',
    };
  }

  // ---- repairs
  const repairView = ({ seq, ...repair }) => repair;
  function sees(me, repair) {
    if (me.admin || repair.person_id === me.id) return true;
    const flat = flats.get(repair.flat_id);
    if (repair.place === 'shared') return !off('r25') && flatsOf(flat.building_id).some((f) => f.owner_id === me.id || f.tenant_id === me.id);
    return !off('r26') && flat.owner_id === me.id;
  }

  const admin = (me) => me.admin || refuse(403, 'only the office');

  const routes = [
    ['POST', /^\/people$/, (me, _, b) => {
      admin(me);
      need(isText(b.name), 'name is missing');
      need(b.role === 'owner' || b.role === 'tenant', 'role is owner or tenant');
      const person = { id: id(), name: b.name, role: b.role, api_key: randomBytes(18).toString('hex') };
      people.set(person.id, person);
      return [201, person];
    }],
    ['POST', /^\/buildings$/, (me, _, b) => {
      admin(me);
      need(isText(b.name), 'name is missing');
      need(Array.isArray(b.flats) && b.flats.length > 0, 'flats is missing');
      const list = b.flats.map((f) => {
        need(isText(f?.name), 'a flat has no name');
        need(isCents(f.share) && f.share <= 1000, 'share is wrong');
        return { name: f.name, share: f.share, owner_id: checkOwner(f.owner_id), tenant_id: checkTenant(f.tenant_id) };
      });
      if (!off('r01')) need(list.reduce((sum, f) => sum + f.share, 0) === 1000, 'the shares must add up to 1000');
      const tenants = list.map((f) => f.tenant_id).filter((t) => t !== null);
      if (!off('r02') && new Set(tenants).size < tenants.length) refuse(409, 'the same tenant in two flats');
      const building = { id: id(), name: b.name, years: new Set() };
      buildings.set(building.id, building);
      for (const f of list) {
        const flat = { id: id(), building_id: building.id, ...f, fees: [] };
        flats.set(flat.id, flat);
      }
      return [201, { id: building.id, name: building.name, flats: flatsOf(building.id).map(flatView) }];
    }],
    ['PUT', /^\/flats\/([^/]+)$/, (me, [key], b) => {
      admin(me);
      const flat = find(flats, key);
      const owner = b.owner_id === undefined ? flat.owner_id : checkOwner(b.owner_id);
      const tenant = b.tenant_id === undefined ? flat.tenant_id : checkTenant(b.tenant_id, flat.id);
      if (owner !== flat.owner_id) {
        if (!off('r03') && owes(flat)) refuse(409, 'the flat owes money');
        if (!off('r04') && [...votes.values()].some((v) => v.building_id === flat.building_id && isOpen(v))) refuse(409, 'a vote is open');
      }
      if (flat.tenant_id !== null && tenant !== flat.tenant_id && !off('r05')) {
        for (const r of repairs.values()) if (r.flat_id === flat.id && r.person_id === flat.tenant_id && r.status === 'asked') r.status = 'cancelled';
      }
      flat.owner_id = owner;
      flat.tenant_id = tenant;
      return [200, flatView(flat)];
    }],
    ['POST', /^\/buildings\/([^/]+)\/budgets$/, (me, [key], b) => {
      admin(me);
      const building = find(buildings, key);
      need(Number.isInteger(b.year) && b.year >= 1900 && b.year <= 9999, 'year is wrong');
      need(isCents(b.total_minor), 'total_minor is wrong');
      if (!off('r10') && building.years.has(b.year)) refuse(409, 'that year already has a budget');
      building.years.add(b.year);
      for (const flat of flatsOf(building.id)) charge(flat, b.year, b.total_minor);
      return [201, { id: id(), building_id: building.id, year: b.year, total_minor: b.total_minor }];
    }],
    ['GET', /^\/flats\/([^/]+)\/account$/, (me, [key]) => {
      const flat = find(flats, key);
      if (!me.admin && flat.owner_id !== me.id) refuse(403, 'not your flat');
      return [200, account(flat).view];
    }],
    ['POST', /^\/flats\/([^/]+)\/payments$/, (me, [key], b, headers) => {
      admin(me);
      const flat = find(flats, key);
      need(isCents(b.amount_minor), 'amount_minor is wrong');
      need(isDay(b.date), 'date is wrong');
      const repeat = off('r15') ? undefined : headers['idempotency-key'];
      const data = JSON.stringify([flat.id, b.amount_minor, b.date]);
      const first = repeat && keys.get(repeat);
      if (first) return first.data === data ? [201, first.answer] : refuse(409, 'that key was used with other data');
      if (!off('r14')) need(b.date <= day(Date.now()), 'date is in the future');
      const payment = { id: id(), flat_id: flat.id, status: 'recorded', amount_minor: b.amount_minor, date: b.date };
      payments.set(payment.id, payment);
      if (repeat) keys.set(repeat, { data, answer: { ...payment } });
      return [201, payment];
    }],
    ['POST', /^\/payments\/([^/]+)\/cancel$/, (me, [key]) => {
      admin(me);
      const payment = find(payments, key);
      if (payment.status === 'cancelled') return off('r18') ? refuse(409, 'already cancelled') : [200, payment];
      if (!off('r16') && day(Date.now()) > day(Date.parse(payment.date) + 60 * DAY)) refuse(409, 'too late to cancel');
      payment.status = 'cancelled';
      return [200, payment];
    }],
    ['POST', /^\/repairs$/, (me, _, b) => {
      if (me.admin) refuse(403, 'only owners and tenants');
      const flat = flats.get(Number(b.flat_id)) ?? refuse(404, 'no such flat');
      if (flat.owner_id !== me.id && flat.tenant_id !== me.id) refuse(403, 'not your flat');
      need(b.place === 'flat' || b.place === 'shared', 'place is flat or shared');
      need(isText(b.text), 'text is missing');
      if (b.place === 'shared' && flat.owner_id !== me.id && !off('r22')) refuse(403, 'only owners');
      if (!off('r23') && [...repairs.values()].filter((r) => r.person_id === me.id && r.status === 'asked').length >= 3) refuse(409, 'too many repairs waiting');
      if (b.place === 'flat' && !off('r24') && account(flat).unpaid >= 3) refuse(409, 'the flat has unpaid fees');
      const repair = { id: id(), flat_id: flat.id, person_id: me.id, place: b.place, text: b.text, status: 'asked', note: null, cost_minor: null, created_at: second(Date.now()) };
      repairs.set(repair.id, repair);
      return [201, repairView(repair)];
    }],
    ['GET', /^\/repairs$/, (me) => {
      const list = [...repairs.values()].filter((r) => sees(me, r));
      if (!off('r27')) list.reverse();
      return [200, { repairs: list.map(repairView) }];
    }],
    ['POST', /^\/repairs\/([^/]+)\/status$/, (me, [key], b) => {
      const repair = find(repairs, key);
      if (!me.admin && repair.person_id !== me.id) refuse(sees(me, repair) ? 403 : 404, 'not your repair');
      need(['accepted', 'rejected', 'done', 'cancelled'].includes(b.status), 'status is wrong');
      if (b.status === 'cancelled') {
        if (me.admin) refuse(403, 'only the person who asked for it');
        if (repair.status === 'cancelled' || (repair.status !== 'asked' && !off('r19'))) refuse(409, `it is ${repair.status}`);
        repair.status = 'cancelled';
        return [200, repairView(repair)];
      }
      admin(me);
      if (repair.status !== (b.status === 'done' ? 'accepted' : 'asked')) refuse(409, `it is ${repair.status}`);
      const note = b.note ?? null;
      need(note === null || typeof note === 'string', 'note is wrong');
      if (b.status === 'rejected' && !off('r20')) need(isText(note), 'say why in a note');
      if (b.status === 'done') {
        need(Number.isSafeInteger(b.cost_minor) && b.cost_minor >= 0, 'cost_minor is wrong');
        repair.cost_minor = b.cost_minor;
        if (repair.place === 'flat' && b.cost_minor > 0 && !off('r21')) flats.get(repair.flat_id).fees.push({ month: thisMonth(), amount: b.cost_minor, extra: 1, seq: id() });
      }
      repair.status = b.status;
      if (note !== null) repair.note = note;
      return [200, repairView(repair)];
    }],
    ['POST', /^\/buildings\/([^/]+)\/votes$/, (me, [key], b) => {
      admin(me);
      const building = find(buildings, key);
      need(isText(b.question), 'question is missing');
      const closes = typeof b.closes_at === 'string' ? Date.parse(b.closes_at) : NaN;
      need(closes > Date.now(), 'closes_at is not in the future');
      if (!off('r28')) need(closes - Date.now() <= 30 * DAY, 'at most 30 days');
      // No owner changes while a vote is open, so the owners and shares of this moment are the ones of the whole vote.
      const owners = new Map();
      for (const f of flatsOf(building.id)) owners.set(f.owner_id, (owners.get(f.owner_id) ?? 0) + f.share);
      const vote = { id: id(), building_id: building.id, question: b.question, closes, owners, ballots: new Map() };
      votes.set(vote.id, vote);
      return [201, voteView(vote, me)];
    }],
    ['POST', /^\/votes\/([^/]+)\/ballots$/, (me, [key], b) => {
      const vote = find(votes, key);
      const mine = me.admin ? [] : flatsOf(vote.building_id).filter((f) => f.owner_id === me.id);
      if (!mine.length) refuse(403, 'only the owners of the building');
      need(b.choice === 'yes' || b.choice === 'no', 'choice is yes or no');
      if (!isOpen(vote)) refuse(409, 'the vote is closed');
      if (off('r30') && vote.ballots.has(me.id)) refuse(409, 'you have voted');
      if (!off('r31') && mine.some(owes)) refuse(409, 'you owe money');
      vote.ballots.set(me.id, b.choice);
      return [200, { vote_id: vote.id, choice: b.choice }];
    }],
    ['GET', /^\/votes\/([^/]+)$/, (me, [key]) => {
      const vote = find(votes, key);
      if (!me.admin && !flatsOf(vote.building_id).some((f) => f.owner_id === me.id)) refuse(403, 'only the owners of the building');
      return [200, voteView(vote, me)];
    }],
  ];

  function answer(req, raw) {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    const me = key && key === adminKey ? { admin: true } : [...people.values()].find((p) => p.api_key === key);
    if (!me) refuse(401, 'who are you?');
    for (const [method, shape, run] of routes) {
      const found = method === req.method && shape.exec(path);
      if (!found) continue;
      let body = {};
      if (method !== 'GET' && raw) {
        try { body = JSON.parse(raw); } catch { refuse(400, 'the body is not JSON'); }
        if (typeof body !== 'object' || body === null || Array.isArray(body)) refuse(400, 'the body is not an object');
      }
      return run(me, found.slice(1), body, req.headers);
    }
    return refuse(404, 'not found');
  }

  const server = http.createServer(async (req, res) => {
    let status, body;
    try {
      const parts = [];
      for await (const part of req) parts.push(part);
      [status, body] = answer(req, Buffer.concat(parts).toString('utf8'));
    } catch (e) {
      status = e instanceof Refusal ? e.status : 500;
      body = { error: e instanceof Refusal ? e.message : 'internal error' };
    }
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({
      port: server.address().port,
      close: () => new Promise((done) => { server.close(() => done()); server.closeAllConnections(); }),
    }));
  });
}
