// The clinic service in memory: a sound reference of full.md. Each flag is the id of a rule of rules.json: with it on, the
// service does what a developer would do who had never been told that rule. Plain Node 22, no packages.
import http from 'node:http';
import { randomUUID } from 'node:crypto';

export const flags = Array.from({ length: 33 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// The rules that most developers would follow without being told. Their flags still break them.
export const natural = ['r02', 'r05', 'r10', 'r18', 'r21', 'r25', 'r26', 'r27', 'r29', 'r30'];

const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');
const dayOf = (ms) => iso(ms).slice(0, 10);
const plus = (day, n) => dayOf(Date.parse(`${day}T00:00:00Z`) + n * DAY);
const same = (a, b) => String(a) === String(b);
class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };
const text = (v) => (typeof v === 'string' && v.trim() ? v : refuse(400, 'text expected'));
const int = (v, min) => (Number.isSafeInteger(v) && v >= min ? v : refuse(400, 'integer expected'));
const day = (v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && dayOf(Date.parse(v)) === v ? v : refuse(400, 'day expected'));
const time = (v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v) && !Number.isNaN(Date.parse(v)) ? Date.parse(v) : refuse(400, 'time expected'));

export async function start({ port = 0, adminKey, flags: wanted = [] }) {
  const set = new Set(wanted);
  for (const f of set) if (!flags.includes(f)) throw new Error(`unknown flag ${f}`);
  const off = (id) => set.has(id); // the service was never told this rule
  const people = [], pets = [], medicines = [], appointments = [], bills = [], first = new Map();
  let last = 0;
  const id = () => ++last;
  const find = (list, x) => list.find((e) => same(e.id, x)) ?? refuse(404, 'not found');

  const length = off('r05') ? 60 * MIN : 30 * MIN;
  const half = (n) => (off('r25') ? Math.floor(n / 2) : Math.floor((n + 1) / 2));
  const vat = (n) => (off('r25') ? Math.floor((n * 21) / 100) : Math.floor((n * 21 + 50) / 100));

  // What the service answers
  const personView = (p) => ({ id: p.id, name: p.name, role: p.role, visit_minor: p.visit });
  const petView = (p) => ({
    id: p.id, owner_id: p.owner, name: p.name, species: p.species,
    vaccines: p.doses.map((d, i) => ({ d, i })).sort((a, b) => (a.d.given_on < b.d.given_on ? 1 : a.d.given_on > b.d.given_on ? -1 : b.i - a.i)).map(({ d }) => ({ ...d })),
  });
  const medicineView = (m) => ({ id: m.id, name: m.name, price_minor: m.price, stock: m.stock, repeat_days: m.repeat });
  const appointmentView = (a, who) => ({
    id: a.id, pet_id: a.pet, vet_id: a.vet, status: a.status, start: iso(a.start), end: iso(a.end), vaccine_id: a.vaccine,
    note: who.role === 'owner' && !off('r04') ? null : a.note, bill_id: a.bill,
  });
  const billView = (b) => {
    const lines = b.lines.map((l) => ({ medicine_id: l.medicine_id, quantity: l.quantity, unit_minor: off('r26') && !l.vaccine ? find(medicines, l.medicine_id).price : l.unit_minor }));
    const net = b.visit + lines.reduce((s, l) => s + l.quantity * l.unit_minor, 0), tax = vat(net);
    const total = net + tax;
    const status = b.paid >= total && (total > 0 || !off('r28')) ? 'paid' : 'open';
    return { id: b.id, owner_id: b.owner, appointment_id: b.appointment, status, visit_minor: b.visit, lines, net_minor: net, vat_minor: tax, total_minor: total, paid_minor: b.paid };
  };
  const addBill = (a, visit, lines = []) => {
    const b = { id: id(), owner: find(pets, a.pet).owner, appointment: a.id, visit, lines, paid: 0 };
    bills.push(b);
    a.bill = b.id;
  };
  const latest = (pet, medicine) => pet.doses.filter((d) => same(d.medicine_id, medicine)).reduce((m, d) => (!m || d.given_on >= m.given_on ? d : m), null);
  const inReach = (a, who) => {
    if (who.role === 'admin') return true;
    if (who.role === 'vet') return off('r03') || a.vet === who.id;
    return off('r02') || find(pets, a.pet).owner === who.id;
  };

  function book(who, b) {
    const pet = find(pets, b.pet_id), now = Date.now();
    if (who.role === 'owner' && pet.owner !== who.id && !off('r02')) refuse(404, 'not found');
    const vet = who.role === 'vet' && (b.vet_id === undefined || b.vet_id === null) ? who : find(people, b.vet_id);
    if (vet.role !== 'vet') refuse(400, 'not a vet');
    if (who.role === 'vet' && vet !== who) refuse(403, 'vets write in their own diary');
    const begin = time(b.start), end = begin + length;
    const vaccine = b.vaccine_id === undefined || b.vaccine_id === null ? null : find(medicines, b.vaccine_id);
    if (vaccine && vaccine.repeat === null) refuse(400, 'not a vaccine');
    if (who.role === 'owner') {
      if (!off('r06') && begin % (30 * MIN)) refuse(400, 'on the hour or at half past');
      if (!off('r07')) {
        const week = new Date(begin).getUTCDay(), from = begin % DAY;
        if (week === 0 || week === 6 || from < 9 * HOUR || from + length > 18 * HOUR) refuse(400, 'the clinic is closed');
      }
      if (off('r08') ? begin <= now : begin < now + 2 * HOUR) refuse(400, 'too late');
      if (!off('r09') && begin > now + 90 * DAY) refuse(400, 'too far ahead');
      if (!off('r12') && appointments.filter((a) => a.status === 'booked' && find(pets, a.pet).owner === who.id).length >= 3) refuse(409, 'too many appointments');
      if (!off('r13') && bills.filter((x) => x.owner === who.id).map(billView).reduce((s, x) => s + x.total_minor - x.paid_minor, 0) > 20000) refuse(409, 'unpaid bills');
    }
    const clash = (a) => a.status !== 'cancelled' && begin < a.end && a.start < end;
    if (!off('r10') && appointments.some((a) => a.vet === vet.id && clash(a))) refuse(409, 'the vet is busy');
    if (!off('r11') && appointments.some((a) => a.pet === pet.id && clash(a))) refuse(409, 'the pet is busy');
    if (vaccine) {
      if (!off('r16') && appointments.some((a) => a.pet === pet.id && a.status === 'booked' && a.vaccine === vaccine.id)) refuse(409, 'already booked');
      const dose = latest(pet, vaccine.id);
      if (!off('r15') && dose && dayOf(begin) < plus(dose.due_on, -14)) refuse(409, 'too early');
      if (!off('r17')) {
        if (vaccine.stock < 1 && !off('r18')) refuse(409, 'no stock');
        vaccine.stock -= 1;
      }
    }
    const a = { id: id(), pet: pet.id, vet: vet.id, status: 'booked', start: begin, end, vaccine: vaccine?.id ?? null, made: vaccine?.price, note: null, bill: null };
    appointments.push(a);
    return appointmentView(a, who);
  }

  function cancel(who, a) {
    if (a.status !== 'booked' && !off('r21')) refuse(409, 'it has ended');
    const now = Date.now();
    if (now >= a.start && !off('r19')) refuse(409, 'it has started');
    if (a.vaccine && a.status === 'booked' && !off('r17')) find(medicines, a.vaccine).stock += 1;
    a.status = 'cancelled';
    if (who.role === 'owner' && a.start - now < 24 * HOUR && !off('r22')) addBill(a, half(find(people, a.vet).visit));
    return appointmentView(a, who);
  }

  function finish(who, a, b) {
    if (a.status !== 'booked' && !off('r21')) refuse(409, 'it has ended');
    if (Date.now() < a.start && !off('r20')) refuse(409, 'it has not started');
    const vet = find(people, a.vet), pet = find(pets, a.pet), vaccine = a.vaccine ? find(medicines, a.vaccine) : null;
    if (b.result === 'missed') {
      if (vaccine && a.status === 'booked' && !off('r17')) vaccine.stock += 1;
      a.status = 'missed';
      if (!off('r23')) addBill(a, vet.visit);
      return appointmentView(a, who);
    }
    if (b.result !== 'done') refuse(400, 'done or missed');
    if (b.note !== undefined && b.note !== null && typeof b.note !== 'string') refuse(400, 'text expected');
    if (b.medicines !== undefined && b.medicines !== null && !Array.isArray(b.medicines)) refuse(400, 'a list expected');
    const used = (b.medicines ?? []).map((l) => ({ medicine: find(medicines, l?.medicine_id), quantity: int(l?.quantity, 1) }));
    if (used.some((l) => l.medicine.repeat !== null)) refuse(400, 'vaccines have an appointment of their own');
    if (new Set(used.map((l) => l.medicine)).size !== used.length) refuse(400, 'the same medicine twice');
    const leave = [...used, ...(vaccine && off('r17') ? [{ medicine: vaccine, quantity: 1 }] : [])];
    if (!off('r18') && leave.some((l) => l.medicine.stock < l.quantity)) refuse(409, 'no stock');
    for (const l of leave) l.medicine.stock -= l.quantity;
    const free = !off('r24') && appointments.some((o) => o !== a && o.pet === a.pet && o.status === 'done' && o.charged && o.start <= a.start && a.start - o.start <= 10 * DAY);
    a.status = 'done';
    a.note = b.note ?? null;
    const fee = free ? 0 : vet.visit;
    a.charged = fee > 0;
    const lines = used.map((l) => ({ medicine_id: l.medicine.id, quantity: l.quantity, unit_minor: l.medicine.price }));
    if (vaccine) {
      const given = dayOf(a.start), booster = !latest(pet, vaccine.id) && !off('r14');
      pet.doses.push({ medicine_id: vaccine.id, given_on: given, due_on: plus(given, booster ? 28 : vaccine.repeat) });
      lines.push({ medicine_id: vaccine.id, quantity: 1, unit_minor: off('r26') ? a.made : vaccine.price, vaccine: true });
    }
    addBill(a, fee, lines);
    return appointmentView(a, who);
  }

  function due(until) {
    const out = [];
    for (const p of pets) {
      for (const d of p.doses) {
        if (d.due_on > until || (!off('r32') && latest(p, d.medicine_id) !== d)) continue;
        out.push({ pet_id: p.id, pet_name: p.name, owner_id: p.owner, medicine_id: d.medicine_id, due_on: d.due_on });
      }
    }
    const by = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
    return out.sort((a, b) => by(a.due_on, b.due_on) || (off('r33') ? 0 : by(a.pet_name, b.pet_name)));
  }

  // [method, path, who, status, what it does, whether a repeated call gets the first answer]
  const routes = [
    ['POST', /^\/people$/, ['admin'], 201, ({ b }) => {
      if (b.role !== 'owner' && b.role !== 'vet') refuse(400, 'owner or vet');
      const p = { id: id(), name: text(b.name), role: b.role, visit: b.role === 'vet' ? int(b.visit_minor, 0) : null, key: randomUUID() };
      people.push(p);
      return { ...personView(p), api_key: p.key };
    }],
    ['POST', /^\/pets$/, ['owner'], 201, ({ who, b }) => {
      const p = { id: id(), owner: who.id, name: text(b.name), species: text(b.species), doses: [] };
      pets.push(p);
      return petView(p);
    }],
    ['GET', /^\/pets\/([^/]+)$/, ['owner', 'vet', 'admin'], 200, ({ who, x }) => {
      const p = find(pets, x);
      if (who.role === 'owner' && p.owner !== who.id && !off('r02')) refuse(404, 'not found');
      return petView(p);
    }],
    ['POST', /^\/medicines$/, ['admin'], 201, ({ b }) => {
      const repeat = b.repeat_days === undefined || b.repeat_days === null ? null : int(b.repeat_days, 1);
      const m = { id: id(), name: text(b.name), price: int(b.price_minor, 0), stock: int(b.stock, 0), repeat };
      medicines.push(m);
      return medicineView(m);
    }],
    ['POST', /^\/medicines\/([^/]+)\/deliveries$/, ['admin'], 201, ({ x, b }) => {
      const m = find(medicines, x), units = int(b.units, 1), price = int(b.price_minor, 0);
      m.stock += units;
      m.price = price;
      return medicineView(m);
    }, true],
    ['GET', /^\/medicines$/, ['owner', 'vet', 'admin'], 200, () => ({ medicines: [...medicines].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)).map(medicineView) })],
    ['POST', /^\/appointments$/, ['owner', 'vet'], 201, ({ who, b }) => book(who, b), true],
    ['GET', /^\/appointments$/, ['owner', 'vet', 'admin'], 200, ({ who, q }) => {
      const d = day(q.get('day'));
      const list = appointments.filter((a) => dayOf(a.start) === d && inReach(a, who) && !(off('r30') && a.status === 'cancelled'));
      list.sort(off('r29') ? (a, b) => b.id - a.id : (a, b) => a.start - b.start || a.id - b.id);
      return { appointments: list.map((a) => appointmentView(a, who)) };
    }],
    ['POST', /^\/appointments\/([^/]+)\/(cancel|finish)$/, ['owner', 'vet'], 200, ({ who, x, action, b }) => {
      if (action === 'finish' && who.role !== 'vet') refuse(403, 'only the vet');
      const a = find(appointments, x);
      if (!inReach(a, who)) refuse(404, 'not found');
      return action === 'cancel' ? cancel(who, a) : finish(who, a, b);
    }],
    ['GET', /^\/vaccines\/due$/, ['vet', 'admin'], 200, ({ q }) => ({ vaccines: due(day(q.get('until'))) })],
    ['GET', /^\/bills$/, ['owner', 'admin'], 200, ({ who }) => {
      const list = bills.filter((b) => who.role === 'admin' || off('r02') || b.owner === who.id).map(billView);
      return { bills: off('r31') ? list : list.reverse() };
    }],
    ['POST', /^\/bills\/([^/]+)\/payments$/, ['admin'], 201, ({ x, b }) => {
      const bill = find(bills, x), amount = int(b.amount_minor, 1);
      if (!off('r27') && amount > billView(bill).total_minor - bill.paid) refuse(409, 'more than what is left');
      bill.paid += amount;
      return billView(bill);
    }, true],
  ];

  // Everything after the body has arrived happens in one go, so two calls never mix.
  function answer(req, url, raw) {
    if (req.method === 'GET' && url.pathname === '/health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    const who = key === undefined ? null : key === adminKey ? { id: 'admin', role: 'admin' } : people.find((p) => p.key === key);
    if (!who) refuse(401, 'who are you');
    for (const [method, path, roles, status, run, repeats] of routes) {
      const m = method === req.method && path.exec(url.pathname);
      if (!m) continue;
      if (!roles.includes(who.role)) refuse(403, 'not for you');
      let b = {};
      if (method === 'POST' && raw) {
        try { b = JSON.parse(raw); } catch { refuse(400, 'JSON expected'); }
        if (b === null || typeof b !== 'object' || Array.isArray(b)) refuse(400, 'an object expected');
      }
      const mark = repeats && !off('r01') && req.headers['idempotency-key'] ? `${who.id} ${url.pathname} ${req.headers['idempotency-key']}` : null;
      const before = mark && first.get(mark);
      if (before) return before.raw === JSON.stringify(b) ? before.answer : refuse(409, 'the key was used with another body');
      const result = [status, run({ who, b, x: m[1], action: m[2], q: url.searchParams })];
      if (mark) first.set(mark, { raw: JSON.stringify(b), answer: result });
      return result;
    }
    return refuse(404, 'not found');
  }

  const server = http.createServer(async (req, res) => {
    let status, body;
    try {
      let raw = '';
      req.setEncoding('utf8');
      for await (const part of req) raw += part;
      [status, body] = answer(req, new URL(req.url, 'http://localhost'), raw);
    } catch (e) {
      [status, body] = [e.status ?? 500, { error: e.message }];
    }
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', resolve));
  return { port: server.address().port, close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }) };
}
