// The exam of the clinic service: black-box HTTP tests of the business rules of full.md.
// `rules` holds the ids of all the rules of rules.json that a service has to meet for the test to pass.
// Every test creates its own people, pets and medicines, so the order does not matter and other data does not disturb.
// Two habits keep the rules apart: vaccines repeat after 28 days wherever the interval is not the subject, and vets write the
// appointments, past or future, wherever the subject is not a limit of the owners.
import { randomUUID } from 'node:crypto';
import { eq, ok, sameId } from '../../../suites/lib.mjs';

const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
const iso = (ms) => `${new Date(ms).toISOString().slice(0, 19)}Z`;
const dayOf = (ms) => iso(ms).slice(0, 10);
const inOffice = (ms) => {
  const week = new Date(ms).getUTCDay(), from = ms % DAY;
  return week >= 1 && week <= 5 && from >= 9 * HOUR && from <= 17 * HOUR;
};
const marks = (from, to) => {
  const out = [];
  for (let t = Math.ceil(from / (30 * MIN)) * 30 * MIN; t <= to; t += 30 * MIN) out.push(t);
  return out;
};
const tooSoon = (now) => marks(now + 4 * MIN, now + 2 * HOUR - 4 * MIN);

// The rules that this exam cannot tell apart from others at the moment `now`: the test of r08 needs a time in office hours
// that is less than 2 hours away. On weekdays from 07:05 to 16:55 UTC the answer is always an empty list.
export const blindAt = (now = Date.now()) => (tooSoon(now).some(inOffice) ? [] : ['r08']);

// What the tests use to talk to the service. The days count from today, taken once per test.
function clinic(ctx) {
  const admin = ctx.adminKey, now = Date.now(), today = Math.floor(now / DAY) * DAY;
  const c = { admin, now };
  c.day = (n) => dayOf(today + n * DAY);
  c.at = (n, hhmm = '12:00') => `${c.day(n)}T${hhmm}:00Z`;
  c.week = (n) => new Date(today + n * DAY).getUTCDay();
  // the n-th weekday, from a week from now on
  c.work = (n) => { let d = 7; for (;; d++) if (c.week(d) % 6 && n-- === 0) return d; };
  c.next = (from, week) => { let d = from; while (c.week(d) !== week) d++; return d; };

  c.call = (method, path, key, body, headers) => ctx.req(method, path, { key, body, headers });
  c.once = (path, key, body, idem = randomUUID()) => c.call('POST', path, key, body, { 'Idempotency-Key': idem });
  c.good = (res, status, what) => { ctx.expectStatus(res, status, what); ok(res.json && typeof res.json === 'object', `${what}: a JSON object expected`); return res.json; };
  c.refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: a refusal (4xx) expected, got ${res.status}`);
  c.get = async (path, key = admin) => c.good(await c.call('GET', path, key), 200, `GET ${path}`);

  const person = async (body) => { const p = c.good(await c.call('POST', '/people', admin, body), 201, 'POST /people'); ok(p.api_key, 'api_key expected'); return { id: p.id, key: p.api_key, body: p }; };
  c.owner = (name = 'Olga') => person({ name, role: 'owner' });
  c.vet = (visit_minor = 4000, name = 'Vera') => person({ name, role: 'vet', visit_minor });
  c.pet = async (owner, name = 'Toby') => c.good(await c.call('POST', '/pets', owner.key, { name, species: 'dog' }), 201, 'POST /pets');
  c.medicine = async ({ name = `${ctx.prefix} pills`, price = 1000, stock = 40, repeat } = {}) =>
    c.good(await c.call('POST', '/medicines', admin, { name, price_minor: price, stock, ...(repeat ? { repeat_days: repeat } : {}) }), 201, 'POST /medicines');
  c.vaccine = (o = {}) => c.medicine({ name: `${ctx.prefix} vaccine`, repeat: 28, ...o });
  c.deliver = (m, units, price_minor, idem) => c.once(`/medicines/${m.id}/deliveries`, admin, { units, price_minor }, idem);
  c.medicines = async (key) => { const l = (await c.get('/medicines', key)).medicines; ok(Array.isArray(l), 'a list of medicines expected'); return l; };
  c.stock = async (m) => (await c.medicines()).find((x) => sameId(x.id, m.id))?.stock;

  c.book = (who, pet, vet, start, vaccine, idem) => c.once('/appointments', who.key, { pet_id: pet.id, vet_id: vet.id, start, ...(vaccine ? { vaccine_id: vaccine.id } : {}) }, idem);
  c.booked = async (who, pet, vet, start, vaccine) => c.good(await c.book(who, pet, vet, start, vaccine), 201, `an appointment at ${start}`);
  c.cancel = (who, a) => c.call('POST', `/appointments/${a.id}/cancel`, who.key);
  c.cancelled = async (who, a) => c.good(await c.cancel(who, a), 200, 'cancel');
  c.finish = (vet, a, body) => c.call('POST', `/appointments/${a.id}/finish`, vet.key, body);
  c.done = async (vet, a, medicines = [], note = 'All well') =>
    c.good(await c.finish(vet, a, { result: 'done', note, medicines: medicines.map(([m, quantity]) => ({ medicine_id: m.id, quantity })) }), 200, 'finish as done');
  c.missed = async (vet, a) => c.good(await c.finish(vet, a, { result: 'missed' }), 200, 'finish as missed');
  // a visit that a vet wrote in and finished, from its start to its bill
  c.visit = async (vet, pet, n, { medicines, vaccine, time } = {}) => {
    const a = await c.booked(vet, pet, vet, c.at(n, time), vaccine);
    await c.done(vet, a, medicines);
    return a;
  };
  c.list = async (n, key = admin) => { const l = (await c.get(`/appointments?day=${typeof n === 'string' ? n : c.day(n)}`, key)).appointments; ok(Array.isArray(l), 'a list of appointments expected'); return l; };
  c.seen = async (a, key) => (await c.list(String(a.start).slice(0, 10), key)).find((x) => sameId(x.id, a.id));
  c.status = async (a, status, what) => eq((await c.seen(a))?.status, status, what);
  c.bills = async (key = admin) => { const l = (await c.get('/bills', key)).bills; ok(Array.isArray(l), 'a list of bills expected'); return l; };
  c.billsOf = async (a, key) => (await c.bills(key)).filter((b) => sameId(b.appointment_id, a.id));
  c.bill = async (a, key) => { const l = await c.billsOf(a, key); eq(l.length, 1, 'bills of the appointment'); return l[0]; };
  c.noBill = async (a, what) => eq((await c.billsOf(a)).length, 0, what);
  c.pay = (bill, amount_minor, idem) => c.once(`/bills/${bill.id}/payments`, admin, { amount_minor }, idem);
  c.due = async (until, key = admin) => { const l = (await c.get(`/vaccines/due?until=${until}`, key)).vaccines; ok(Array.isArray(l), 'a list of vaccines expected'); return l; };
  return c;
}

const fields = (o, names, what) => { for (const n of names) ok(o && n in o, `${what}: field "${n}" expected`); };
const amounts = (bill, visit, net, vat, total) => {
  eq(bill.visit_minor, visit, 'visit_minor');
  eq(bill.net_minor, net, 'net_minor');
  eq(bill.vat_minor, vat, 'vat_minor');
  eq(bill.total_minor, total, 'total_minor');
};
const noLines = (bill) => ok(Array.isArray(bill.lines) && bill.lines.length === 0, 'a bill without lines expected');
const line = (bill, m) => (bill.lines ?? []).find((l) => sameId(l.medicine_id, m.id));

const list = [
  // ---- The rest of the brief
  ['the service answers and creates people', [], async (c) => {
    eq((await c.call('GET', '/health')).status, 200, 'GET /health');
    const o = await c.owner('Olga'), v = await c.vet(4000, 'Vera');
    for (const p of [o, v]) fields(p.body, ['id', 'name', 'role', 'visit_minor', 'api_key'], 'person');
    eq(o.body.name, 'Olga', 'name'); eq(o.body.role, 'owner', 'role'); eq(o.body.visit_minor, null, 'visit_minor of an owner');
    eq(v.body.role, 'vet', 'role'); eq(v.body.visit_minor, 4000, 'visit_minor of a vet');
  }],
  ['an owner registers a pet, and the clinic sees it too', [], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o, 'Luna');
    for (const x of [p, await c.get(`/pets/${p.id}`, o.key), await c.get(`/pets/${p.id}`, v.key), await c.get(`/pets/${p.id}`)]) {
      fields(x, ['id', 'owner_id', 'name', 'species', 'vaccines'], 'pet');
      ok(sameId(x.id, p.id) && sameId(x.owner_id, o.id), 'ids of the pet and the owner');
      eq(x.name, 'Luna', 'name'); eq(x.species, 'dog', 'species');
      ok(Array.isArray(x.vaccines) && x.vaccines.length === 0, 'no vaccines expected');
    }
  }],
  ['medicines are created and listed by name', [], async (c, ctx) => {
    const o = await c.owner(), v = await c.vet();
    const made = [];
    for (const [n, repeat] of [['Bravo', 365], ['Charlie'], ['Alpha']]) made.push(await c.medicine({ name: `${ctx.prefix} ${n}`, price: 1250, stock: 7, repeat }));
    fields(made[1], ['id', 'name', 'price_minor', 'stock', 'repeat_days'], 'medicine');
    eq(made[0].price_minor, 1250, 'price_minor'); eq(made[0].stock, 7, 'stock');
    eq(made[0].repeat_days, 365, 'repeat_days of a vaccine'); eq(made[1].repeat_days, null, 'repeat_days of another medicine');
    for (const key of [o.key, v.key, c.admin]) {
      const names = (await c.medicines(key)).filter((m) => made.some((x) => sameId(x.id, m.id))).map((m) => m.name.split(' ').pop());
      eq(names.join(), 'Alpha,Bravo,Charlie', 'the medicines by name');
    }
  }],
  ['a delivery adds units and sets the price', [], async (c) => {
    const m = await c.medicine({ price: 1250, stock: 40 });
    const r = c.good(await c.deliver(m, 20, 1300), 201, 'a delivery');
    ok(sameId(r.id, m.id), 'the medicine expected'); eq(r.stock, 60, 'stock'); eq(r.price_minor, 1300, 'price_minor');
    const seen = (await c.medicines()).find((x) => sameId(x.id, m.id));
    eq(seen?.stock, 60, 'stock in the list'); eq(seen?.price_minor, 1300, 'price in the list');
  }],
  ['an owner makes an ordinary appointment', [], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), start = c.at(c.work(1), '10:00');
    const a = await c.booked(o, p, v, start);
    fields(a, ['id', 'pet_id', 'vet_id', 'status', 'start', 'end', 'vaccine_id', 'note', 'bill_id'], 'appointment');
    ok(sameId(a.pet_id, p.id) && sameId(a.vet_id, v.id), 'ids of the pet and the vet');
    eq(a.status, 'booked', 'status'); eq(a.start, start, 'start');
    ok(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(a.end), 'end is a time like 2031-05-10T18:30:00Z');
    eq(a.vaccine_id, null, 'vaccine_id'); eq(a.note, null, 'note'); eq(a.bill_id, null, 'bill_id');
  }],
  ['a vet writes in emergencies at any time of any day', [], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o);
    const sunday = c.next(-13, 0);
    for (const start of [c.at(sunday, '03:17'), c.at(-20, '22:40'), iso(Math.floor(c.now / MIN) * MIN + 40 * MIN)]) {
      const a = await c.booked(v, p, v, start);
      eq(a.status, 'booked', 'status'); eq(Date.parse(a.start), Date.parse(start), 'start');
    }
  }],
  ['the list of a day has the appointments that start on it', [], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o);
    const a = await c.booked(v, p, v, c.at(-8, '00:00')), b = await c.booked(v, p, v, c.at(-8, '22:50')), other = await c.booked(v, p, v, c.at(-7, '00:00'));
    for (const key of [o.key, v.key, c.admin]) {
      const l = await c.list(-8, key), has = (x) => l.some((y) => sameId(y.id, x.id));
      ok(has(a) && has(b), 'the appointments of the day expected');
      ok(!has(other), 'the appointment of the next day is not of this day');
    }
  }],
  ['a done visit has its note and its bill, and the medicines leave the stock', [], async (c) => {
    const o = await c.owner(), v = await c.vet(4000), p = await c.pet(o), m = await c.medicine({ price: 1250, stock: 10 });
    const a = await c.booked(v, p, v, c.at(-3));
    const r = await c.done(v, a, [[m, 2]], 'Ear infection');
    ok(sameId(r.id, a.id), 'the appointment expected'); eq(r.status, 'done', 'status'); eq(r.note, 'Ear infection', 'note for the vet');
    const b = await c.bill(a);
    ok(sameId(r.bill_id, b.id), 'bill_id of the appointment');
    fields(b, ['id', 'owner_id', 'appointment_id', 'status', 'visit_minor', 'lines', 'net_minor', 'vat_minor', 'total_minor', 'paid_minor'], 'bill');
    ok(sameId(b.owner_id, o.id), 'owner_id'); eq(b.status, 'open', 'status of the bill'); eq(b.paid_minor, 0, 'paid_minor');
    amounts(b, 4000, 6500, 1365, 7865);
    eq(b.lines.length, 1, 'lines'); eq(line(b, m)?.quantity, 2, 'quantity'); eq(line(b, m)?.unit_minor, 1250, 'unit_minor');
    eq(await c.stock(m), 8, 'stock');
    eq((await c.bill(a, o.key)).total_minor, 7865, 'the bill as the owner sees it');
  }],
  ['a vaccine is noted down and charged when the visit is done', [], async (c) => {
    const o = await c.owner(), v = await c.vet(4000), p = await c.pet(o), m = await c.vaccine({ price: 2000, stock: 5 });
    const a = await c.booked(v, p, v, c.at(-4), m);
    ok(sameId(a.vaccine_id, m.id), 'vaccine_id');
    eq((await c.get(`/pets/${p.id}`)).vaccines.length, 0, 'doses before the visit');
    await c.done(v, a);
    const doses = (await c.get(`/pets/${p.id}`, o.key)).vaccines;
    eq(doses.length, 1, 'doses'); ok(sameId(doses[0].medicine_id, m.id), 'medicine_id');
    eq(doses[0].given_on, c.day(-4), 'given_on'); eq(doses[0].due_on, c.day(24), 'due_on');
    const b = await c.bill(a);
    eq(b.lines.length, 1, 'lines'); eq(line(b, m)?.quantity, 1, 'quantity'); eq(line(b, m)?.unit_minor, 2000, 'unit_minor');
    amounts(b, 4000, 6000, 1260, 7260);
    eq(await c.stock(m), 4, 'stock');
  }],
  ['the doses of a pet go from the newest to the oldest', [], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), m = await c.vaccine();
    for (const n of [-90, -60, -30]) await c.visit(v, p, n, { vaccine: m });
    eq((await c.get(`/pets/${p.id}`)).vaccines.map((d) => d.given_on).join(), [-30, -60, -90].map(c.day).join(), 'given_on');
  }],
  ['a bill is paid in parts', [], async (c) => {
    const o = await c.owner(), v = await c.vet(4000), p = await c.pet(o);
    const b = await c.bill(await c.visit(v, p, -3));
    const one = c.good(await c.pay(b, 3000), 201, 'a payment');
    ok(sameId(one.id, b.id), 'the bill expected'); eq(one.paid_minor, 3000, 'paid_minor'); eq(one.status, 'open', 'status');
    const two = c.good(await c.pay(b, 1840), 201, 'the last payment');
    eq(two.paid_minor, 4840, 'paid_minor'); eq(two.status, 'paid', 'status');
  }],
  ['each call is only for the people that the table names', [], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), m = await c.medicine({ stock: 5 });
    const a = await c.booked(v, p, v, c.at(-3)), done = await c.visit(v, p, -30), b = await c.bill(done);
    c.refused(await c.call('GET', '/medicines'), 'a call without a key');
    c.refused(await c.call('GET', '/medicines', randomUUID()), 'a call with an unknown key');
    for (const who of [o, v]) {
      c.refused(await c.call('POST', '/people', who.key, { name: 'Eve', role: 'owner' }), 'POST /people');
      c.refused(await c.call('POST', '/medicines', who.key, { name: 'Tea', price_minor: 100, stock: 1 }), 'POST /medicines');
      c.refused(await c.once(`/medicines/${m.id}/deliveries`, who.key, { units: 1, price_minor: 100 }), 'a delivery');
      c.refused(await c.once(`/bills/${b.id}/payments`, who.key, { amount_minor: 100 }), 'a payment');
    }
    c.refused(await c.finish(o, a, { result: 'missed' }), 'an owner who finishes');
    c.refused(await c.call('GET', `/vaccines/due?until=${c.day(0)}`, o.key), 'the vaccines due for an owner');
    c.refused(await c.call('GET', '/bills', v.key), 'the bills for a vet');
    eq(await c.stock(m), 5, 'stock'); eq((await c.bill(done)).paid_minor, 0, 'paid_minor'); await c.status(a, 'booked', 'status');
  }],
  ['the vaccines due until a day', [], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o, 'Nala'), m = await c.vaccine();
    await c.visit(v, p, -10, { vaccine: m });
    const mine = async (n, key) => (await c.due(c.day(n), key)).filter((x) => sameId(x.pet_id, p.id));
    eq((await mine(17)).length, 0, 'doses due until the day before');
    for (const key of [v.key, c.admin]) {
      const l = await mine(18, key);
      eq(l.length, 1, 'doses due until the day itself');
      eq(l[0].pet_name, 'Nala', 'pet_name'); ok(sameId(l[0].owner_id, o.id) && sameId(l[0].medicine_id, m.id), 'ids of the owner and the medicine'); eq(l[0].due_on, c.day(18), 'due_on');
    }
    eq((await mine(60)).length, 1, 'doses due until a later day');
  }],
  ['an appointment is cancelled in time', [], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o);
    for (const [who, n] of [[o, 5], [v, 6]]) {
      const a = await c.booked(v, p, v, c.at(n)), r = await c.cancelled(who, a);
      ok(sameId(r.id, a.id), 'the appointment expected'); eq(r.status, 'cancelled', 'status'); eq(r.bill_id, null, 'bill_id');
    }
  }],
  ['the medicines of a visit have no vaccines and no medicine twice', [], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), m = await c.medicine({ stock: 9 }), x = await c.vaccine({ stock: 9 });
    const a = await c.booked(v, p, v, c.at(-3));
    const list = (...ms) => ({ result: 'done', note: 'x', medicines: ms.map((y) => ({ medicine_id: y.id, quantity: 1 })) });
    c.refused(await c.finish(v, a, list(m, x)), 'a vaccine in the list');
    c.refused(await c.finish(v, a, list(m, m)), 'the same medicine twice');
    eq(await c.stock(m), 9, 'stock of the medicine'); eq(await c.stock(x), 9, 'stock of the vaccine');
    eq((await c.done(v, a, [[m, 1]])).status, 'done', 'status');
  }],

  // ---- One rule each
  ['a repeated delivery does nothing new', ['r01'], async (c) => {
    const m = await c.medicine({ stock: 10 }), key = randomUUID();
    eq(c.good(await c.deliver(m, 5, 1000, key), 201, 'a delivery').stock, 15, 'stock');
    const again = await c.deliver(m, 5, 1000, key);
    ok(again.status === 200 || again.status === 201, 'the first answer expected'); eq(again.json?.stock, 15, 'stock in the repeated answer');
    c.refused(await c.deliver(m, 6, 1000, key), 'the same key with a different body');
    eq(await c.stock(m), 15, 'stock at the end');
  }],
  ['a repeated appointment does nothing new', ['r01'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), key = randomUUID();
    const a = c.good(await c.book(v, p, v, c.at(-3), null, key), 201, 'an appointment');
    const again = await c.book(v, p, v, c.at(-3), null, key);
    ok(again.status === 200 || again.status === 201, 'the first answer expected'); ok(sameId(again.json?.id, a.id), 'the same appointment expected');
    c.refused(await c.book(v, p, v, c.at(-4), null, key), 'the same key with a different body');
    eq((await c.list(-3)).filter((x) => sameId(x.pet_id, p.id)).length, 1, 'appointments of the pet');
  }],
  ['a repeated payment does nothing new', ['r01'], async (c) => {
    const o = await c.owner(), v = await c.vet(4000), p = await c.pet(o), a = await c.visit(v, p, -3), b = await c.bill(a), key = randomUUID();
    c.good(await c.pay(b, 1000, key), 201, 'a payment');
    const again = await c.pay(b, 1000, key);
    ok(again.status === 200 || again.status === 201, 'the first answer expected'); eq(again.json?.paid_minor, 1000, 'paid_minor in the repeated answer');
    c.refused(await c.pay(b, 1001, key), 'the same key with a different body');
    eq((await c.bill(a)).paid_minor, 1000, 'paid_minor at the end');
  }],
  ['an owner does not reach the pets of others', ['r02'], async (c) => {
    const o = await c.owner(), other = await c.owner(), v = await c.vet(), p = await c.pet(o);
    await c.get(`/pets/${p.id}`, o.key);
    c.refused(await c.call('GET', `/pets/${p.id}`, other.key), 'the pet of another owner');
    c.refused(await c.book(other, p, v, c.at(c.work(2), '10:00')), 'an appointment for the pet of another owner');
  }],
  ['an owner does not reach the appointments of others', ['r02'], async (c) => {
    const o = await c.owner(), other = await c.owner(), v = await c.vet(), p = await c.pet(o), a = await c.booked(v, p, v, c.at(5));
    ok(await c.seen(a, o.key), 'the owner sees the appointment');
    ok(!(await c.seen(a, other.key)), 'another owner does not see it');
    c.refused(await c.cancel(other, a), 'another owner who cancels');
    await c.status(a, 'booked', 'status');
  }],
  ['an owner does not reach the bills of others', ['r02'], async (c) => {
    const o = await c.owner(), other = await c.owner(), v = await c.vet(), p = await c.pet(o), a = await c.visit(v, p, -3);
    eq((await c.billsOf(a, o.key)).length, 1, 'bills for the owner');
    eq((await c.billsOf(a, other.key)).length, 0, 'bills for another owner');
  }],
  ['a vet only reaches their own diary', ['r03'], async (c) => {
    const o = await c.owner(), v = await c.vet(), other = await c.vet(), p = await c.pet(o);
    const past = await c.booked(v, p, v, c.at(-3)), future = await c.booked(v, p, v, c.at(5));
    ok(await c.seen(past, v.key), 'the vet sees the appointment');
    ok(!(await c.seen(past, other.key)), 'another vet does not see it');
    c.refused(await c.cancel(other, future), 'another vet who cancels');
    c.refused(await c.finish(other, past, { result: 'done', note: 'x', medicines: [] }), 'another vet who finishes');
    await c.status(past, 'booked', 'status'); await c.status(future, 'booked', 'status');
  }],
  ['the note is not for the owner', ['r04'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), a = await c.booked(v, p, v, c.at(-3));
    await c.done(v, a, [], 'Bites');
    eq((await c.seen(a))?.note, 'Bites', 'note for the desk'); eq((await c.seen(a, v.key))?.note, 'Bites', 'note for the vet');
    const seen = await c.seen(a, o.key);
    ok(seen, 'the owner sees the appointment'); eq(seen.note, null, 'note for the owner');
  }],
  ['an appointment lasts 30 minutes', ['r05'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o);
    for (const a of [await c.booked(o, p, v, c.at(c.work(1), '11:00')), await c.booked(v, p, v, c.at(-3, '20:10'))]) eq(Date.parse(a.end) - Date.parse(a.start), 30 * MIN, 'milliseconds from start to end');
  }],
  ['an owner starts on the hour or at half past', ['r06'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o);
    for (const t of ['10:15', '11:10', '12:45']) c.refused(await c.book(o, p, v, c.at(c.work(1), t)), `an owner at ${t}`);
    await c.booked(o, p, v, c.at(c.work(2), '10:30')); await c.booked(o, p, v, c.at(c.work(3), '11:00'));
  }],
  ['owners book in office hours', ['r07'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), w = c.work(1);
    for (const start of [c.at(c.next(7, 6), '10:00'), c.at(c.next(7, 0), '10:00'), c.at(w, '08:00'), c.at(w, '08:30'), c.at(w, '18:00'), c.at(w, '20:00')]) c.refused(await c.book(o, p, v, start), `an owner at ${start}`);
    await c.booked(o, p, v, c.at(w, '09:00')); await c.booked(o, p, v, c.at(c.work(2), '16:30'));
  }],
  ['owners book at least 2 hours before', ['r08'], async (c) => {
    // See blindAt: outside office hours the refusal can also come from another rule.
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o);
    const near = tooSoon(c.now), at = near.filter(inOffice).pop() ?? near.pop();
    c.refused(await c.book(o, p, v, iso(at)), 'an owner less than 2 hours before');
    const enough = marks(c.now + 2 * HOUR + 2 * MIN, c.now + 3 * HOUR).find(inOffice);
    await c.booked(o, p, v, enough ? iso(enough) : c.at(c.work(1), '10:00'));
  }],
  ['owners book at most 90 days ahead', ['r09'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o);
    const weekday = (n, step) => { while (c.week(n) % 6 === 0) n += step; return n; };
    c.refused(await c.book(o, p, v, c.at(weekday(92, 1), '10:00')), 'an owner more than 90 days ahead');
    await c.booked(o, p, v, c.at(weekday(89, -1), '10:00'));
  }],
  ['the appointments of a vet do not overlap', ['r10'], async (c) => {
    const o = await c.owner(), o2 = await c.owner(), v = await c.vet(), p = await c.pet(o), q = await c.pet(o2);
    const a = await c.booked(v, p, v, c.at(5, '12:00'));
    for (const t of ['12:00', '11:50', '12:10']) c.refused(await c.book(v, q, v, c.at(5, t)), `the same vet at ${t}`);
    await c.cancelled(v, a);
    await c.booked(v, q, v, c.at(5, '12:00'));
  }],
  ['when two people book at once, one gets it', ['r10'], async (c) => {
    const v = await c.vet(), rivals = [];
    for (let i = 0; i < 3; i++) { const o = await c.owner(); rivals.push([o, await c.pet(o)]); }
    for (let i = 1; i <= 3; i++) {
      const n = c.work(i), all = await Promise.all(rivals.map(([o, p]) => c.book(o, p, v, c.at(n, '10:00'))));
      eq(all.filter((r) => r.status === 201).length, 1, 'appointments made at the same moment');
      for (const r of all) if (r.status !== 201) c.refused(r, 'the others');
      eq((await c.list(n)).filter((a) => sameId(a.vet_id, v.id)).length, 1, 'appointments in the diary');
    }
  }],
  ['a pet is not in two appointments at once', ['r11'], async (c) => {
    const o = await c.owner(), v = await c.vet(), v2 = await c.vet(), p = await c.pet(o);
    const a = await c.booked(v, p, v, c.at(5, '12:00'));
    for (const t of ['12:00', '11:50', '12:10']) c.refused(await c.book(v2, p, v2, c.at(5, t)), `the same pet at ${t}`);
    await c.cancelled(v, a);
    await c.booked(v2, p, v2, c.at(5, '12:00'));
  }],
  ['an owner has at most 3 appointments booked', ['r12'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), q = await c.pet(o, 'Rex');
    const a = await c.booked(o, p, v, c.at(c.work(1), '10:00'));
    await c.booked(o, p, v, c.at(c.work(2), '10:00')); await c.booked(o, q, v, c.at(c.work(3), '10:00'));
    c.refused(await c.book(o, q, v, c.at(c.work(4), '10:00')), 'the fourth appointment');
    await c.cancelled(o, a);
    await c.booked(o, q, v, c.at(c.work(4), '10:00'));
  }],
  ['an owner who owes more than 20000 does not book', ['r13'], async (c) => {
    const o = await c.owner(), v = await c.vet(10000), p = await c.pet(o), q = await c.pet(o, 'Rex'), w = c.at(c.work(1), '10:00');
    const b = await c.bill(await c.visit(v, p, -40)); await c.visit(v, q, -20);
    c.refused(await c.book(o, p, v, w), 'an owner who owes 24200');
    await c.booked(v, p, v, c.at(-3));
    c.good(await c.pay(b, 4100), 201, 'a payment');
    c.refused(await c.book(o, p, v, w), 'an owner who owes 20100');
    c.good(await c.pay(b, 100), 201, 'a payment');
    await c.booked(o, p, v, w);
  }],
  ['the first dose of a vaccine needs a booster', ['r14'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), x = await c.vaccine({ repeat: 365 }), y = await c.vaccine({ repeat: 200 });
    const due = async (m) => (await c.get(`/pets/${p.id}`)).vaccines.filter((d) => sameId(d.medicine_id, m.id)).map((d) => d.due_on).join();
    await c.visit(v, p, -60, { vaccine: x });
    eq(await due(x), c.day(-32), 'due_on of the first dose');
    await c.visit(v, p, -30, { vaccine: x });
    eq(await due(x), [335, -32].map(c.day).join(), 'due_on of the second dose and the first');
    await c.visit(v, p, -15, { vaccine: y });
    eq(await due(y), c.day(13), 'due_on of the first dose of another vaccine');
  }],
  ['a vaccine is not given long before it is due', ['r15'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), m = await c.vaccine();
    await c.visit(v, p, -5, { vaccine: m }); // due on day 23
    for (const n of [3, 8]) c.refused(await c.book(v, p, v, c.at(n), m), `the vaccine ${23 - n} days before it is due`);
    await c.booked(v, p, v, c.at(9), m);
  }],
  ['a pet has one appointment booked for the same vaccine', ['r16'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), m = await c.vaccine(), other = await c.vaccine();
    const a = await c.booked(v, p, v, c.at(5), m);
    c.refused(await c.book(v, p, v, c.at(8), m), 'the same vaccine again');
    await c.booked(v, p, v, c.at(8), other);
    await c.cancelled(v, a);
    await c.booked(v, p, v, c.at(9), m);
  }],
  ['a vaccine leaves the stock when the appointment is made', ['r17'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), m = await c.vaccine({ stock: 10 });
    const a = await c.booked(v, p, v, c.at(5), m);
    eq(await c.stock(m), 9, 'stock when it is booked');
    await c.cancelled(v, a);
    eq(await c.stock(m), 10, 'stock when it is cancelled');
    const b = await c.booked(v, p, v, c.at(-3), m);
    eq(await c.stock(m), 9, 'stock when it is booked again');
    await c.missed(v, b);
    eq(await c.stock(m), 10, 'stock when it is missed');
  }],
  ['without enough units nothing changes', ['r18'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), m = await c.medicine({ stock: 10 }), few = await c.medicine({ stock: 3 });
    const a = await c.booked(v, p, v, c.at(-3));
    c.refused(await c.finish(v, a, { result: 'done', note: 'x', medicines: [{ medicine_id: m.id, quantity: 2 }, { medicine_id: few.id, quantity: 4 }] }), 'more units than there are');
    eq(await c.stock(m), 10, 'stock of the first'); eq(await c.stock(few), 3, 'stock of the second');
    await c.status(a, 'booked', 'status'); await c.noBill(a, 'bills');
    await c.done(v, a, [[m, 2], [few, 3]]);
    eq(await c.stock(few), 0, 'stock at the end');
  }],
  ['an appointment is not cancelled from its start on', ['r19'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o);
    const late = await c.booked(v, p, v, iso(Math.floor(c.now / MIN) * MIN - 5 * MIN)), old = await c.booked(v, p, v, c.at(-3)), soon = await c.booked(v, p, v, iso(Math.floor(c.now / MIN) * MIN + 75 * MIN));
    c.refused(await c.cancel(v, late), 'the vet, 5 minutes late'); c.refused(await c.cancel(o, old), 'the owner, days late');
    await c.status(late, 'booked', 'status'); await c.status(old, 'booked', 'status');
    eq((await c.cancelled(v, soon)).status, 'cancelled', 'status of the one that has not started');
  }],
  ['an appointment is not finished before its start', ['r20'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), a = await c.booked(v, p, v, c.at(5));
    c.refused(await c.finish(v, a, { result: 'done', note: 'x', medicines: [] }), 'done before the start');
    c.refused(await c.finish(v, a, { result: 'missed' }), 'missed before the start');
    await c.status(a, 'booked', 'status');
  }],
  ['an appointment that has ended does not change', ['r21'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o);
    const done = await c.visit(v, p, -3), missed = await c.booked(v, p, v, c.at(-4)), cancelled = await c.booked(v, p, v, c.at(5));
    await c.missed(v, missed); await c.cancelled(v, cancelled);
    const before = (await c.billsOf(done)).length;
    c.refused(await c.finish(v, done, { result: 'missed' }), 'missed after done'); c.refused(await c.finish(v, done, { result: 'done', note: 'x', medicines: [] }), 'done after done');
    c.refused(await c.finish(v, missed, { result: 'done', note: 'x', medicines: [] }), 'done after missed');
    c.refused(await c.cancel(v, cancelled), 'cancelled after cancelled');
    await c.status(done, 'done', 'status'); await c.status(missed, 'missed', 'status');
    eq((await c.billsOf(done)).length, before, 'bills of the done one');
  }],
  ['an owner pays half the fee for cancelling late', ['r22'], async (c) => {
    const o = await c.owner(), v = await c.vet(4000), p = await c.pet(o), hours = (h) => iso(Math.floor(c.now / MIN) * MIN + h * HOUR);
    const late = await c.booked(v, p, v, hours(23)), early = await c.booked(v, p, v, hours(25)), byVet = await c.booked(v, p, v, hours(5));
    for (const [who, a] of [[o, late], [o, early], [v, byVet]]) await c.cancelled(who, a);
    const b = await c.bill(late);
    amounts(b, 2000, 2000, 420, 2420); noLines(b); eq(b.status, 'open', 'status'); ok(sameId(b.owner_id, o.id), 'owner_id');
    await c.noBill(early, 'bills with 25 hours'); await c.noBill(byVet, 'bills when the vet cancels');
  }],
  ['a missed appointment is billed', ['r23'], async (c) => {
    const o = await c.owner(), v = await c.vet(4000), p = await c.pet(o), a = await c.booked(v, p, v, c.at(-3));
    eq((await c.missed(v, a)).status, 'missed', 'status');
    const b = await c.bill(a);
    amounts(b, 4000, 4000, 840, 4840); noLines(b); ok(sameId(b.owner_id, o.id), 'owner_id');
  }],
  ['a second visit within 10 days has no fee', ['r24'], async (c) => {
    const o = await c.owner(), v = await c.vet(4000), v2 = await c.vet(5000), p = await c.pet(o), q = await c.pet(o, 'Rex'), m = await c.medicine({ price: 1000 });
    const visit = async (vet, pet, n) => c.bill(await c.visit(vet, pet, n, { medicines: [[m, 1]] }));
    amounts(await visit(v, p, -60), 4000, 5000, 1050, 6050);
    amounts(await visit(v2, p, -50), 0, 1000, 210, 1210); // exactly 10 days, another vet
    amounts(await visit(v2, p, -45), 5000, 6000, 1260, 7260); // 15 days after the one with a fee
    amounts(await visit(v, q, -44), 4000, 5000, 1050, 6050); // another pet
    amounts(await visit(v, p, -34), 4000, 5000, 1050, 6050); // 11 days
  }],
  ['half a cent goes up', ['r25'], async (c) => {
    const o = await c.owner();
    for (const [fee, vat] of [[50, 11], [4013, 843], [4010, 842]]) {
      const v = await c.vet(fee), p = await c.pet(o);
      amounts(await c.bill(await c.visit(v, p, -3)), fee, fee, vat, fee + vat);
    }
  }],
  ['medicines cost what they cost when the visit is finished', ['r26'], async (c) => {
    const o = await c.owner(), v = await c.vet(4000), p = await c.pet(o), m = await c.medicine({ price: 1000 }), x = await c.vaccine({ price: 2000 });
    const a = await c.booked(v, p, v, c.at(-3), x);
    c.good(await c.deliver(m, 1, 1500), 201, 'a delivery'); c.good(await c.deliver(x, 1, 2500), 201, 'a delivery');
    await c.done(v, a, [[m, 1]]);
    const b = await c.bill(a);
    eq(line(b, m)?.unit_minor, 1500, 'price of the medicine'); eq(line(b, x)?.unit_minor, 2500, 'price of the vaccine');
    amounts(b, 4000, 8000, 1680, 9680);
  }],
  ['later prices do not change a bill', ['r26'], async (c) => {
    const o = await c.owner(), v = await c.vet(4000), p = await c.pet(o), m = await c.medicine({ price: 1000 });
    const a = await c.visit(v, p, -3, { medicines: [[m, 1]] });
    c.good(await c.deliver(m, 1, 3000), 201, 'a delivery');
    const b = await c.bill(a);
    eq(line(b, m)?.unit_minor, 1000, 'price in the bill'); amounts(b, 4000, 5000, 1050, 6050);
  }],
  ['a payment is never more than what is left', ['r27'], async (c) => {
    const o = await c.owner(), v = await c.vet(4000), p = await c.pet(o), a = await c.visit(v, p, -3), b = await c.bill(a);
    c.refused(await c.pay(b, 4841), 'more than the total');
    c.good(await c.pay(b, 4000), 201, 'a payment');
    c.refused(await c.pay(b, 841), 'more than what is left');
    eq((await c.bill(a)).paid_minor, 4000, 'paid_minor');
    eq(c.good(await c.pay(b, 840), 201, 'the last payment').status, 'paid', 'status');
  }],
  ['a bill of 0 is paid', ['r28'], async (c) => {
    const o = await c.owner(), p = await c.pet(o);
    const free = await c.call('POST', '/people', c.admin, { name: 'Vera', role: 'vet', visit_minor: 0 });
    let a;
    if (free.status === 201) a = await c.visit({ id: free.json.id, key: free.json.api_key }, p, -3);
    else { const v = await c.vet(4000); await c.visit(v, p, -8); a = await c.visit(v, p, -3); } // a service may want vets with a fee
    const b = await c.bill(a);
    eq(b.total_minor, 0, 'total_minor'); eq(b.status, 'paid', 'status');
  }],
  ['the appointments of a day go by start, then as they were made', ['r29'], async (c) => {
    const o = await c.owner(), o2 = await c.owner(), pets = [await c.pet(o), await c.pet(o), await c.pet(o2), await c.pet(o2)], vets = [await c.vet(), await c.vet(), await c.vet()];
    const made = [];
    for (const [v, p, t] of [[0, 0, '15:00'], [1, 1, '12:00'], [0, 2, '12:00'], [2, 3, '12:00'], [2, 0, '08:20']]) made.push(await c.booked(vets[v], pets[p], vets[v], c.at(-6, t)));
    const order = (await c.list(-6)).map((a) => made.findIndex((x) => sameId(x.id, a.id))).filter((i) => i >= 0);
    eq(order.join(), '4,1,2,3,0', 'the order, by the turn in which they were made');
  }],
  ['cancelled appointments stay in the list', ['r30'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), a = await c.booked(v, p, v, c.at(5));
    await c.cancelled(v, a);
    for (const key of [c.admin, v.key, o.key]) eq((await c.seen(a, key))?.status, 'cancelled', 'status in the list');
  }],
  ['bills go from the newest to the oldest', ['r31'], async (c) => {
    const o = await c.owner(), v = await c.vet(), made = [];
    for (const n of [-9, -6, -3]) made.push(await c.visit(v, await c.pet(o), n));
    for (const key of [c.admin, o.key]) eq((await c.bills(key)).map((b) => made.findIndex((a) => sameId(a.id, b.appointment_id))).filter((i) => i >= 0).join(), '2,1,0', 'the order, by the turn in which they were made');
  }],
  ['only the latest dose is due', ['r32'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), m = await c.vaccine();
    for (const n of [-100, -70]) await c.visit(v, p, n, { vaccine: m }); // due on days -72 and -42
    const mine = async (n) => (await c.due(c.day(n))).filter((x) => sameId(x.pet_id, p.id)).map((x) => x.due_on).join();
    eq(await mine(0), c.day(-42), 'due_on until today'); eq(await mine(-60), '', 'due_on until a day before the latest is due');
  }],
  ['the vaccines due go by day, then by the name of the pet', ['r33'], async (c) => {
    const o = await c.owner(), v = await c.vet(), m = await c.vaccine(), pets = [];
    for (const [name, n, time] of [['Zeta', -10, '10:00'], ['Milo', -10, '11:00'], ['Alfa', -10, '12:00'], ['Nora', -12, '12:00'], ['Bimba', -8, '12:00']]) {
      const p = await c.pet(o, name);
      pets.push(p); await c.visit(v, p, n, { vaccine: m, time });
    }
    eq((await c.due(c.day(30))).filter((x) => pets.some((p) => sameId(p.id, x.pet_id))).map((x) => x.pet_name).join(), 'Nora,Alfa,Milo,Zeta,Bimba', 'the pets in order');
  }],

  // ---- Where two rules meet
  ['the last appointment of the day ends at 18:00', ['r05', 'r07'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), w = c.work(1);
    c.refused(await c.book(o, p, v, c.at(w, '18:00')), 'an owner at 18:00');
    await c.booked(o, p, v, c.at(w, '17:30'));
  }],
  ['an appointment starts when another ends', ['r05', 'r10'], async (c) => {
    const o = await c.owner(), o2 = await c.owner(), v = await c.vet(), p = await c.pet(o), q = await c.pet(o2);
    await c.booked(v, p, v, c.at(5, '12:00'));
    c.refused(await c.book(v, q, v, c.at(5, '12:29')), 'a minute before the end');
    await c.booked(v, q, v, c.at(5, '12:30')); await c.booked(v, q, v, c.at(5, '11:30'));
  }],
  ['the last unit of a vaccine is for one appointment', ['r17', 'r18'], async (c) => {
    const o = await c.owner(), v = await c.vet(), p = await c.pet(o), q = await c.pet(o, 'Rex'), m = await c.vaccine({ stock: 1 });
    const a = await c.booked(v, p, v, c.at(5), m);
    c.refused(await c.book(v, q, v, c.at(6), m), 'a vaccine without stock');
    eq(await c.stock(m), 0, 'stock');
    await c.cancelled(v, a);
    await c.booked(v, q, v, c.at(6), m);
  }],
  ['half a fee is rounded before the VAT', ['r22', 'r25'], async (c) => {
    const o = await c.owner(), v = await c.vet(99), p = await c.pet(o), a = await c.booked(v, p, v, iso(Math.floor(c.now / MIN) * MIN + 5 * HOUR));
    await c.cancelled(o, a);
    amounts(await c.bill(a), 50, 50, 11, 61);
  }],
  ['a second visit without medicines is paid', ['r24', 'r28'], async (c) => {
    const o = await c.owner(), v = await c.vet(4000), p = await c.pet(o);
    await c.visit(v, p, -8);
    const b = await c.bill(await c.visit(v, p, -3));
    amounts(b, 0, 0, 0, 0); eq(b.status, 'paid', 'status');
  }],
];

export const tests = list.map(([name, rules, run], i) => ({ id: `t${String(i + 1).padStart(2, '0')}`, name, rules, fn: (ctx) => run(clinic(ctx), ctx) }));
