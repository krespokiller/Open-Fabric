// The clinic service again, in memory and sound, for the second exam (hazards.mjs). Each name in `flags` puts in one fault
// that no brief talks about. Each name in `sound` is another design that is just as right.
import http from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

export const flags = [
  // calls at the same moment: what was read is old when it is written
  'key-race', 'delivery-lost', 'payment-race', 'vet-pet-race', 'owner-limit-race', 'vaccine-race', 'last-unit-race', 'finish-stock-race', 'finish-twice', 'cancel-twice',
  // the same call again
  'key-500', 'key-keeps-refusal', 'key-moves', 'finish-again', 'cancel-again',
  // what belongs to others
  'admin-prefix', 'keys-plain', 'key-shown', 'other-diary', 'admin-acts', 'body-fields',
  // money and limits
  'vat-per-line', 'stock-strict', 'int32',
  // what comes in
  'money-decimal', 'type-500', 'day-rolls', 'time-any', 'text-any', 'json-500', 'id-500', 'text-escape', 'half-stock',
];
export const sound = ['ids-uuid', 'wrong-422', 'hide-404', 'extra-fields', 'again-201', 'slow', 'busy-refused', 'replay-current'];

const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const gap = () => wait(randomInt(20, 40));
const iso = (ms) => new Date(ms).toISOString().slice(0, 19) + 'Z';
const dayOf = (ms) => iso(ms).slice(0, 10);
const plus = (d, n) => dayOf(Date.parse(d) + n * DAY);
class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };
const need = (cond, message, status = 400) => { if (!cond) refuse(status, message); };
const half = (n) => Math.floor((n + 1) / 2);

export function service({ adminKey, flags: on = [] }) {
  const set = new Set(on), bug = (name) => set.has(name), way = bug;
  const keys = new Map(), pets = new Map(), medicines = new Map(), appointments = new Map(), bills = new Map(), people = new Map(), marks = new Map(), locks = new Set();
  let last = 0, order = 0;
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
    if (bug('int32') && v > 20000000) throw new RangeError('integer out of range');
    return v;
  };
  const dayIn = (v) => {
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)), 'a day is wrong');
    need(bug('day-rolls') || dayOf(Date.parse(v)) === v, 'there is no such day');
    return v;
  };
  const moment = (v) => {
    if (bug('time-any')) { const t = Date.parse(v); need(!Number.isNaN(t), 'a moment is wrong'); return t; }
    need(typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v) && !Number.isNaN(Date.parse(v)) && iso(Date.parse(v)) === v, 'a moment is wrong');
    return Date.parse(v);
  };

  async function alone(things, work) {
    if (!way('busy-refused')) return work();
    const mine = things.map(String);
    need(!mine.some((x) => locks.has(x)), 'busy, try again', randomInt(2) ? 409 : 503);
    for (const x of mine) locks.add(x);
    try { await wait(randomInt(3, 12)); return await work(); } finally { for (const x of mine) locks.delete(x); }
  }
  // A call that carries a key: the first answer for the same key, and nothing new.
  async function once(who, path, body, idem, things, view, act) {
    need(idem === undefined || (idem.length >= 1 && idem.length <= 200), 'the key is wrong');
    const name = idem === undefined ? null : JSON.stringify([who.id, idem]), data = JSON.stringify([bug('key-moves') ? '' : path, body]);
    const known = () => {
      const done = name && marks.get(name);
      if (!done) return null;
      if (done.failed) throw done.failed;
      need(done.data === data, 'the key was used for another call', 409);
      if (bug('key-500')) throw new Error('duplicate key value violates unique constraint');
      return [201, way('replay-current') ? view(done.id) : done.answer];
    };
    return alone([...things, name ?? randomUUID()], async () => {
      try {
        const first = known();
        if (first) return first;
        if (bug('key-race')) await gap();
        else { const again = known(); if (again) return again; }
        const [answer, id] = await act();
        if (name) marks.set(name, { data, answer, id });
        return [201, answer];
      } catch (e) {
        if (bug('key-keeps-refusal') && name && e instanceof Refusal && !marks.get(name)) marks.set(name, { failed: e });
        throw e;
      }
    });
  }

  const medicineView = (m) => ({ ...extra(), id: m.id, name: m.name, price_minor: m.price, stock: m.stock, repeat_days: m.repeat });
  const petView = (p) => ({ ...extra(), id: p.id, owner_id: p.owner.id, name: p.name, species: p.species, vaccines: [...p.doses].sort((a, b) => b.given_on.localeCompare(a.given_on)) });
  const appointmentView = (a, who) => ({
    ...extra(), id: a.id, pet_id: a.pet.id, vet_id: a.vet.id, status: a.status, start: iso(a.start), end: iso(a.start + 30 * MIN), vaccine_id: a.vaccine?.id ?? null,
    note: who.role === 'owner' ? null : a.note, bill_id: a.bill, ...(bug('key-shown') ? { owner_key: [...keys].find(([, p]) => p === a.pet.owner)?.[0] } : {}),
  });
  const billView = (b) => {
    const net = b.visit + b.lines.reduce((s, l) => s + l.quantity * l.unit_minor, 0);
    const vat = bug('vat-per-line') ? [b.visit, ...b.lines.map((l) => l.quantity * l.unit_minor)].reduce((s, n) => s + Math.floor((n * 21 + 50) / 100), 0) : Math.floor((net * 21 + 50) / 100);
    return { ...extra(), id: b.id, owner_id: b.owner.id, appointment_id: b.appointment, status: b.paid >= net + vat ? 'paid' : 'open', visit_minor: b.visit, lines: b.lines, net_minor: net, vat_minor: vat, total_minor: net + vat, paid_minor: b.paid };
  };
  const addBill = (a, visit, lines = []) => {
    const b = { id: nextId(), owner: a.pet.owner, appointment: a.id, visit, lines, paid: 0, seq: ++order };
    bills.set(String(b.id), b);
    a.bill = b.id;
  };
  const reach = (a, who) => who.role === 'admin' || (who.role === 'vet' ? a.vet === who || bug('other-diary') : a.pet.owner === who);
  const latest = (pet, m) => pet.doses.filter((d) => d.medicine === m).at(-1);

  async function book(who, body) {
    const pet = find(pets, body.pet_id);
    if (who.role === 'owner') need(pet.owner === who, 'not found', 404);
    const vet = find(people, body.vet_id);
    need(vet.role === 'vet', 'not a vet', 404);
    if (who.role === 'vet') need(vet === who || bug('other-diary'), 'vets write in their own diary', 403);
    const start = moment(body.start), now = Date.now(), end = start + 30 * MIN;
    const vaccine = body.vaccine_id === undefined || body.vaccine_id === null ? null : find(medicines, body.vaccine_id);
    need(!vaccine || vaccine.repeat !== null, 'not a vaccine', 409);
    const mine = () => [...appointments.values()];
    const clash = () => need(!mine().some((a) => a.status !== 'cancelled' && (a.vet === vet || a.pet === pet) && start < a.start + 30 * MIN && a.start < end), 'taken', 409);
    const limit = () => need(who.role !== 'owner' || mine().filter((a) => a.status === 'booked' && a.pet.owner === who).length < 3, 'too many', 409);
    const booked = () => need(!vaccine || !mine().some((a) => a.status === 'booked' && a.pet === pet && a.vaccine === vaccine), 'that vaccine is booked', 409);
    const units = () => need(!vaccine || vaccine.stock >= (bug('stock-strict') ? 2 : 1), 'no stock', 409);
    if (who.role === 'owner') {
      const week = new Date(start).getUTCDay(), from = start % DAY;
      need(start % (30 * MIN) === 0 && week % 6 && from >= 9 * HOUR && from <= 17.5 * HOUR && start >= now + 2 * HOUR && start <= now + 90 * DAY, 'not a time for owners', 409);
      need([...bills.values()].filter((b) => b.owner === who).map(billView).reduce((s, b) => s + b.total_minor - b.paid_minor, 0) <= 20000, 'unpaid bills', 409);
    }
    const dose = vaccine && latest(pet, vaccine);
    need(!dose || dayOf(start) >= plus(dose.due_on, -14), 'too early', 409);
    return alone([`v${vet.id}`, `p${pet.id}`, `o${pet.owner.id}`, vaccine?.id ?? 'none'], async () => {
      clash(); limit(); booked(); units();
      if (bug('vet-pet-race') || bug('owner-limit-race') || bug('vaccine-race') || bug('last-unit-race')) await gap();
      if (!bug('vet-pet-race')) clash();
      if (!bug('owner-limit-race')) limit();
      if (!bug('vaccine-race')) booked();
      if (!bug('last-unit-race')) units();
      if (vaccine) vaccine.stock -= 1;
      const a = { id: nextId(), pet, vet, start, status: 'booked', vaccine, note: null, bill: null, seq: ++order, charged: false };
      appointments.set(String(a.id), a);
      return [bug('body-fields') && body.status ? { ...appointmentView(a, who), status: (a.status = body.status) } : appointmentView(a, who), a.id];
    });
  }

  async function cancel(who, a) {
    return alone([a.id], async () => {
      if (a.status === 'cancelled' && bug('cancel-again')) { if (a.vaccine) a.vaccine.stock += 1; return [200, appointmentView(a, who)]; }
      need(a.status === 'booked', 'it has ended', 409);
      const now = Date.now();
      need(now < a.start, 'it has started', 409);
      if (bug('cancel-twice')) await gap();
      if (a.vaccine) a.vaccine.stock += 1;
      a.status = 'cancelled';
      if (who.role === 'owner' && a.start - now < 24 * HOUR) addBill(a, half(a.vet.visit));
      return [200, appointmentView(a, who)];
    });
  }

  async function finish(who, a, body) {
    need(['done', 'missed'].includes(body.result), 'done or missed');
    const note = body.note ?? null;
    if (body.result === 'done') {
      if (note !== null) text(note, 2000);
      need(Array.isArray(body.medicines) && body.medicines.length <= 100, 'a list expected');
    }
    const used = body.result === 'done' ? body.medicines.map((l) => {
      need(l && typeof l === 'object', 'a line is wrong');
      return { medicine: find(medicines, l.medicine_id), quantity: whole(l.quantity, 1, 1e6) };
    }) : [];
    need(used.every((l) => l.medicine.repeat === null), 'a vaccine', 409);
    need(new Set(used.map((l) => l.medicine)).size === used.length, 'twice the same medicine');
    return alone([a.id, ...used.map((l) => l.medicine.id)], async () => {
      if (a.status === 'done' && body.result === 'done' && bug('finish-again')) { addBill(a, a.vet.visit); return [200, appointmentView(a, who)]; }
      need(a.status === 'booked', 'it has ended', 409);
      need(Date.now() >= a.start, 'it has not started', 409);
      const enough = (l, stock = l.medicine.stock) => need(stock - l.quantity >= (bug('stock-strict') ? 1 : 0), 'no stock', 409);
      if (bug('half-stock')) for (const l of used) { enough(l); l.medicine.stock -= l.quantity; }
      else used.forEach((l) => enough(l));
      const seen = used.map((l) => l.medicine.stock);
      if (bug('finish-twice') || bug('finish-stock-race')) await gap();
      if (!bug('finish-twice')) need(a.status === 'booked', 'it has ended', 409);
      if (!bug('half-stock')) {
        if (!bug('finish-stock-race')) used.forEach((l) => enough(l));
        used.forEach((l, i) => { l.medicine.stock = (bug('finish-stock-race') ? seen[i] : l.medicine.stock) - l.quantity; });
      }
      const vet = a.vet;
      if (body.result === 'missed') {
        if (a.vaccine) a.vaccine.stock += 1;
        a.status = 'missed';
        addBill(a, vet.visit);
        return [200, appointmentView(a, who)];
      }
      const free = [...appointments.values()].some((o) => o !== a && o.pet === a.pet && o.status === 'done' && o.charged && o.start <= a.start && a.start - o.start <= 10 * DAY);
      a.status = 'done';
      a.note = note;
      a.charged = !free && vet.visit > 0;
      const lines = used.map((l) => ({ medicine_id: l.medicine.id, quantity: l.quantity, unit_minor: l.medicine.price }));
      if (a.vaccine) {
        const given = dayOf(a.start), first = !latest(a.pet, a.vaccine);
        a.pet.doses.push({ medicine_id: a.vaccine.id, given_on: given, due_on: plus(given, first ? 28 : a.vaccine.repeat), medicine: a.vaccine });
        lines.push({ medicine_id: a.vaccine.id, quantity: 1, unit_minor: a.vaccine.price });
      }
      addBill(a, free ? 0 : vet.visit, lines);
      return [200, appointmentView(a, who)];
    });
  }

  async function route(method, url, who, body, idem) {
    const [root, id, action] = url.pathname.split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return refuse(400, 'the address is wrong'); } });
    const only = (...roles) => need(roles.includes(who.role) || (bug('admin-acts') && who.role === 'admin'), 'not allowed', way('hide-404') ? 404 : 403);
    const path = url.pathname;
    switch (`${method} ${[root, id !== undefined && id !== 'due' && '*', id === 'due' && 'due', action].filter(Boolean).join('/')}`) {
      case 'POST people': {
        only('admin');
        need(['owner', 'vet'].includes(body.role), 'role is wrong');
        const p = { id: nextId(), name: text(body.name), role: body.role, visit: body.role === 'vet' ? whole(body.visit_minor, 0, 1e8) : null };
        const key = bug('keys-plain') ? `key-${1000 + keys.size}` : randomBytes(18).toString('hex');
        people.set(String(p.id), p);
        keys.set(key, p);
        return [201, { ...extra(), id: p.id, name: p.name, role: p.role, visit_minor: p.visit, api_key: key }];
      }
      case 'POST pets': {
        only('owner');
        const p = { id: nextId(), owner: bug('body-fields') && body.owner_id ? find(people, body.owner_id) : who, name: text(body.name), species: text(body.species), doses: [] };
        pets.set(String(p.id), p);
        return [201, petView(p)];
      }
      case 'GET pets/*': {
        const p = find(pets, id);
        need(who.role !== 'owner' || p.owner === who, 'not found', 404);
        return [200, petView(p)];
      }
      case 'POST medicines': {
        only('admin');
        const repeat = body.repeat_days === undefined || body.repeat_days === null ? null : whole(body.repeat_days, 1, 36500);
        const m = { id: nextId(), name: text(body.name), price: whole(body.price_minor, 0, 1e8), stock: whole(body.stock, 0, 1e6), repeat };
        medicines.set(String(m.id), m);
        return [201, medicineView(m)];
      }
      case 'POST medicines/*/deliveries': {
        only('admin');
        return once(who, path, body, idem, [], (i) => medicineView(medicines.get(String(i))), async () => {
          const m = find(medicines, id), units = whole(body.units, 1, 1e6), price = whole(body.price_minor, 0, 1e8);
          const seen = m.stock;
          if (bug('delivery-lost')) await gap();
          m.stock = (bug('delivery-lost') ? seen : m.stock) + units;
          m.price = price;
          return [medicineView(m), m.id];
        });
      }
      case 'GET medicines':
        return [200, { medicines: [...medicines.values()].sort((a, b) => a.name.localeCompare(b.name)).map(medicineView) }];
      case 'POST appointments':
        only('owner', 'vet');
        return once(who, path, body, idem, [], (i) => appointmentView(appointments.get(String(i)), who), () => book(who.role === 'admin' ? { ...who, role: 'admin' } : who, body));
      case 'GET appointments': {
        const d = dayIn(url.searchParams.get('day'));
        return [200, { appointments: [...appointments.values()].filter((a) => dayOf(a.start) === d && reach(a, who)).sort((a, b) => a.start - b.start || a.seq - b.seq).map((a) => appointmentView(a, who)) }];
      }
      case 'POST appointments/*/cancel': {
        only('owner', 'vet');
        const a = find(appointments, id);
        need(reach(a, who), 'not found', 404);
        return cancel(who, a);
      }
      case 'POST appointments/*/finish': {
        only('vet');
        const a = find(appointments, id);
        need(reach(a, who), 'not found', 404);
        return finish(who, a, body);
      }
      case 'GET vaccines/due': {
        only('vet', 'admin');
        const until = dayIn(url.searchParams.get('until'));
        const out = [];
        for (const p of pets.values()) for (const d of p.doses) if (d.due_on <= until && latest(p, d.medicine) === d) out.push({ pet_id: p.id, pet_name: p.name, owner_id: p.owner.id, medicine_id: d.medicine_id, due_on: d.due_on });
        return [200, { vaccines: out.sort((a, b) => a.due_on.localeCompare(b.due_on) || a.pet_name.localeCompare(b.pet_name)) }];
      }
      case 'GET bills':
        only('owner', 'admin');
        return [200, { bills: [...bills.values()].filter((b) => who.role === 'admin' || b.owner === who).sort((a, b) => b.seq - a.seq).map(billView) }];
      case 'POST bills/*/payments': {
        only('admin');
        return once(who, path, body, idem, [`b${id}`], (i) => billView(bills.get(String(i))), async () => {
          const b = find(bills, id), amount = whole(body.amount_minor, 1, 1e15);
          const left = () => need(amount <= billView(b).total_minor - b.paid, 'more than what is left', 409);
          left();
          if (bug('payment-race')) await gap(); else left();
          b.paid += amount;
          return [billView(b), b.id];
        });
      }
      default:
        return refuse(404, 'not found');
    }
  }

  async function reply(method, target, headers, raw) {
    const url = new URL(target, 'http://localhost');
    if (url.pathname === '/health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1];
    const who = key === adminKey || (bug('admin-prefix') && key?.startsWith(adminKey)) ? { id: 'admin', role: 'admin' } : keys.get(key);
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
