// The second exam of the clinic: what no brief says and any sound service does. Black-box HTTP tests that look at the state
// at the end, read by the API. Where the brief leaves freedom every sound answer is accepted. Each test makes its own data;
// most appointments are written in by a vet, on days long past or a few days ahead.
import { randomInt, randomBytes, randomUUID } from 'node:crypto';
import { eq, ok, fail, sameId } from '../../../suites/lib.mjs';

const SEC = 1000, MIN = 60e3, DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 19) + 'Z';
const dayFrom = (n) => iso(Date.now() + n * DAY).slice(0, 10);
const at = (n, hhmm = '12:00') => `${dayFrom(n)}T${hhmm}:00Z`;
const weekOf = (n) => new Date(`${dayFrom(n)}T00:00:00Z`).getUTCDay();
// The n-th weekday from a week from now on.
const work = (n) => { let d = 7; for (;; d++) if (weekOf(d) % 6 && n-- === 0) return d; };
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const word = () => randomBytes(5).toString('hex');
const sum = (all, field) => all.reduce((s, x) => s + x[field], 0);
const vatOf = (net) => Math.floor((net * 21 + 50) / 100);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const works = (res, status, what) => { if (![status].flat().includes(res.status)) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 200)}`); return res.json; };
const good = (res) => res.status === 200 || res.status === 201;
// Of several calls at the same moment some can be refused, also with a "busy, try again" (503). No other failure is sound.
const calm = (all, what) => { for (const r of all) ok(good(r) || (r.status >= 400 && r.status < 500) || r.status === 503, `${what}: got ${r.status}`); return all.filter(good).map((r) => r.json); };

// ---- Calls
const call = (ctx, method, path, options) => ctx.req(method, path, { timeoutMs: 30 * SEC, ...options });
const desk = (ctx, method, path, body, headers) => call(ctx, method, path, { key: ctx.adminKey, body, headers });
const keyed = (ctx, path, key, body, idem = randomUUID()) => call(ctx, 'POST', path, { key, body, headers: { 'Idempotency-Key': idem } });
async function person(ctx, body, name = `${ctx.prefix} ${word()}`) {
  const p = works(await desk(ctx, 'POST', '/people', { name, ...body }), 201, 'POST /people');
  ok(p?.id !== undefined && p.id !== null && typeof p.api_key === 'string' && p.api_key, 'POST /people: id and api_key are needed');
  return { id: p.id, key: p.api_key, name: p.name };
}
const owner = (ctx, name) => person(ctx, { role: 'owner' }, name);
const vet = (ctx, visit_minor = 4000) => person(ctx, { role: 'vet', visit_minor });
const pet = async (ctx, o, name = 'Toby') => works(await call(ctx, 'POST', '/pets', { key: o.key, body: { name, species: 'dog' } }), 201, 'POST /pets');
const medicine = async (ctx, { stock = 100, price = 1000, repeat, name = `Med ${word()}` } = {}) =>
  works(await desk(ctx, 'POST', '/medicines', { name, price_minor: price, stock, ...(repeat ? { repeat_days: repeat } : {}) }), 201, 'POST /medicines');
const vaccine = (ctx, more) => medicine(ctx, { repeat: 28, ...more });
const stock = async (ctx, m) => works(await desk(ctx, 'GET', '/medicines'), 200, 'GET /medicines').medicines.find((x) => sameId(x.id, m.id))?.stock;
const deliver = (ctx, m, units, idem, price = 1000) => keyed(ctx, `/medicines/${m.id}/deliveries`, ctx.adminKey, { units, price_minor: price }, idem);
const book = (ctx, who, p, v, start, x, idem, more = {}) => keyed(ctx, '/appointments', who.key, { pet_id: p.id, vet_id: v.id, start, ...(x ? { vaccine_id: x.id } : {}), ...more }, idem);
const booked = async (ctx, who, p, v, start, x) => works(await book(ctx, who, p, v, start, x), 201, `an appointment at ${start}`);
const cancel = (ctx, who, a) => call(ctx, 'POST', `/appointments/${a.id}/cancel`, { key: who.key });
const finish = (ctx, who, a, body) => call(ctx, 'POST', `/appointments/${a.id}/finish`, { key: who.key, body });
const doneBody = (medicines = [], note = 'All well') => ({ result: 'done', note, medicines: medicines.map(([m, quantity]) => ({ medicine_id: m.id, quantity })) });
const done = async (ctx, v, a, medicines) => works(await finish(ctx, v, a, doneBody(medicines)), 200, 'finish as done');
const day = async (ctx, d, key = ctx.adminKey) => {
  const all = works(await call(ctx, 'GET', `/appointments?day=${d}`, { key }), 200, 'GET /appointments')?.appointments;
  ok(Array.isArray(all), '"appointments" has to be a list');
  return all;
};
const seen = async (ctx, a, key) => (await day(ctx, String(a.start).slice(0, 10), key)).find((x) => sameId(x.id, a.id));
const bills = async (ctx, key = ctx.adminKey) => {
  const all = works(await call(ctx, 'GET', '/bills', { key }), 200, 'GET /bills')?.bills;
  ok(Array.isArray(all), '"bills" has to be a list');
  return all;
};
const billsOf = async (ctx, a) => (await bills(ctx)).filter((b) => sameId(b.appointment_id, a.id));
const billOf = async (ctx, a) => { const all = await billsOf(ctx, a); eq(all.length, 1, 'bills of the appointment'); return all[0]; };
const pay = (ctx, b, amount_minor, idem, key = ctx.adminKey) => keyed(ctx, `/bills/${b.id}/payments`, key, { amount_minor }, idem);
// An owner with a pet, and a vet.
async function family(ctx, fee) { const o = await owner(ctx), v = await vet(ctx, fee); return { o, v, p: await pet(ctx, o) }; }
// A visit long past, finished, with its bill.
async function billed(ctx, fee = 4000) {
  const f = await family(ctx, fee), a = await booked(ctx, f.v, f.p, f.v, at(-30));
  await done(ctx, f.v, a);
  return { ...f, a, b: await billOf(ctx, a) };
}

const T = (kind, name, fn) => ({ kind, name, fn });
const all = [
  // ---- At the same moment
  T('together', 'one delivery sent many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const m = await medicine(ctx, { stock: 10 }), idem = randomUUID();
      calm(await Promise.all(list(8, () => deliver(ctx, m, 5, idem))), 'deliveries at the same moment');
      works(await deliver(ctx, m, 5, idem), [200, 201], 'the delivery once more');
      eq(await stock(ctx, m), 15, 'stock');
    }
  }),
  T('together', 'many deliveries of one medicine at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const m = await medicine(ctx, { stock: 10 });
      const res = await Promise.all(list(8, (i) => deliver(ctx, m, i + 1)));
      calm(res, 'deliveries at the same moment');
      eq(await stock(ctx, m), 10 + res.reduce((s, r, i) => s + (good(r) ? i + 1 : 0), 0), 'stock');
    }
  }),
  T('together', 'one appointment sent many times at once', async (ctx) => {
    const f = await family(ctx);
    for (let round = 0; round < 3; round++) {
      const idem = randomUUID(), start = at(3 + round);
      const won = calm(await Promise.all(list(8, () => book(ctx, f.v, f.p, f.v, start, null, idem))), 'appointments at the same moment');
      eq(new Set(won.map((a) => String(a.id))).size <= 1, true, 'all answers are the same appointment');
      works(await book(ctx, f.v, f.p, f.v, start, null, idem), [200, 201], 'the appointment once more');
      eq((await day(ctx, dayFrom(3 + round))).filter((a) => sameId(a.pet_id, f.p.id)).length, 1, 'appointments of the pet');
    }
  }),
  T('together', 'one payment sent many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { a, b } = await billed(ctx), idem = randomUUID();
      calm(await Promise.all(list(8, () => pay(ctx, b, 1000, idem))), 'payments at the same moment');
      works(await pay(ctx, b, 1000, idem), [200, 201], 'the payment once more');
      eq((await billOf(ctx, a)).paid_minor, 1000, 'paid_minor');
    }
  }),
  T('together', 'many payments of one bill at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { a, b } = await billed(ctx);
      const won = calm(await Promise.all(list(8, () => pay(ctx, b, 1000))), 'payments at the same moment');
      const now = await billOf(ctx, a);
      ok(now.paid_minor <= now.total_minor, `paid ${now.paid_minor} of ${now.total_minor}`);
      eq(now.paid_minor, 1000 * won.length, 'paid_minor');
    }
  }),
  T('together', 'one pet with many vets at once', async (ctx) => {
    const o = await owner(ctx), p = await pet(ctx, o), vets = [];
    for (let i = 0; i < 6; i++) vets.push(await vet(ctx));
    for (let round = 0; round < 3; round++) {
      const start = at(3 + round, '15:00');
      const won = calm(await Promise.all(vets.map((v) => book(ctx, v, p, v, start))), 'appointments at the same moment');
      ok(won.length <= 1, `appointments of one pet at once: ${won.length}`);
      eq((await day(ctx, start.slice(0, 10))).filter((a) => sameId(a.pet_id, p.id)).length, won.length, 'appointments of the pet');
    }
  }),
  T('together', 'an owner books many at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const o = await owner(ctx), v = await vet(ctx), pets = [];
      for (let i = 0; i < 6; i++) pets.push(await pet(ctx, o, `Pet ${i}`));
      const won = calm(await Promise.all(pets.map((p, i) => book(ctx, o, p, v, at(work(i), '10:00')))), 'appointments at the same moment');
      ok(won.length <= 3, `appointments booked by one owner: ${won.length}`);
    }
  }),
  T('together', 'one vaccine booked many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const f = await family(ctx), x = await vaccine(ctx, { stock: 20 }), vets = [f.v];
      for (let i = 0; i < 4; i++) vets.push(await vet(ctx));
      const won = calm(await Promise.all(vets.map((v, i) => book(ctx, v, f.p, v, at(3 + i), x))), 'appointments at the same moment');
      ok(won.length <= 1, `appointments of one vaccine: ${won.length}`);
      eq(await stock(ctx, x), 20 - won.length, 'stock');
    }
  }),
  T('together', 'the last units of a vaccine wanted at once', async (ctx) => {
    const v = await vet(ctx), o = await owner(ctx), pets = [];
    for (let i = 0; i < 6; i++) pets.push(await pet(ctx, o, `Pet ${i}`));
    for (let round = 0; round < 3; round++) {
      const x = await vaccine(ctx, { stock: 2 });
      const won = calm(await Promise.all(pets.map((p, i) => book(ctx, v, p, v, at(3 + round * 6 + i), x))), 'appointments at the same moment');
      ok(won.length <= 2, `two units, ${won.length} appointments`);
      eq(await stock(ctx, x), 2 - won.length, 'stock');
    }
  }),
  T('together', 'visits closed at once use the same medicine', async (ctx) => {
    const f = await family(ctx);
    for (let round = 0; round < 3; round++) {
      const m = await medicine(ctx, { stock: 7 }), open = [];
      for (let i = 0; i < 5; i++) open.push(await booked(ctx, f.v, f.p, f.v, at(-100 - round * 5 - i)));
      const res = await Promise.all(open.map((a) => finish(ctx, f.v, a, doneBody([[m, 2]]))));
      const won = calm(res, 'visits closed at the same moment');
      ok(won.length <= 3, `seven units, ${won.length} visits that take two`);
      eq(await stock(ctx, m), 7 - 2 * won.length, 'stock');
    }
  }),
  T('together', 'one visit closed many times at once', async (ctx) => {
    const f = await family(ctx);
    for (let round = 0; round < 3; round++) {
      const m = await medicine(ctx, { stock: 20 }), a = await booked(ctx, f.v, f.p, f.v, at(-200 - 20 * round));
      const res = await Promise.all(list(8, (i) => finish(ctx, f.v, a, i % 4 === 3 ? { result: 'missed' } : doneBody([[m, 1]]))));
      calm(res, 'the visit closed at the same moment');
      const results = new Set(res.map((r, i) => (good(r) ? (i % 4 === 3 ? 'missed' : 'done') : null)).filter(Boolean));
      ok(results.size <= 1, 'the visit was told to be done and missed');
      const now = await seen(ctx, a);
      eq(now.status, results.size ? [...results][0] : 'booked', 'status');
      eq((await billsOf(ctx, a)).length, results.size, 'bills of the visit');
      eq(await stock(ctx, m), now.status === 'done' ? 19 : 20, 'stock');
    }
  }),
  T('together', 'one appointment cancelled many times at once', async (ctx) => {
    const f = await family(ctx);
    for (let round = 0; round < 3; round++) {
      const x = await vaccine(ctx, { stock: 5 }), a = await booked(ctx, f.v, f.p, f.v, at(4 + round), x);
      calm(await Promise.all(list(8, (i) => cancel(ctx, i % 2 ? f.o : f.v, a))), 'cancellations at the same moment');
      eq(await stock(ctx, x), (await seen(ctx, a)).status === 'cancelled' ? 5 : 4, 'stock');
    }
  }),

  // ---- The same call again
  T('again', 'calls with a key sent again after other things', async (ctx) => {
    const { o, v, p, a, b } = await billed(ctx), m = await medicine(ctx, { stock: 10 });
    const keys = [randomUUID(), randomUUID(), randomUUID()], x = await vaccine(ctx, { stock: 9 });
    const sent = () => deliver(ctx, m, 5, keys[0]), made = () => book(ctx, v, p, v, at(6), x, keys[1]), paid = () => pay(ctx, b, 1000, keys[2]);
    works(await sent(), 201, 'a delivery');
    const first = works(await made(), 201, 'an appointment');
    works(await paid(), 201, 'a payment');
    works(await deliver(ctx, m, 1), 201, 'another delivery');
    works(await pay(ctx, b, 100), 201, 'another payment');
    works(await cancel(ctx, o, first), 200, 'cancel');
    works(await sent(), [200, 201], 'the delivery again');
    ok(sameId(works(await made(), [200, 201], 'the appointment again').id, first.id), 'the same appointment');
    works(await paid(), [200, 201], 'the payment again');
    eq(await stock(ctx, m), 16, 'stock'); eq(await stock(ctx, x), 9, 'stock of the vaccine');
    eq((await seen(ctx, first)).status, 'cancelled', 'status');
    eq((await billOf(ctx, a)).paid_minor, 1100, 'paid_minor');
  }),
  T('again', 'a refused call is not remembered', async (ctx) => {
    const { a, b, v, p } = await billed(ctx), idem = randomUUID(), other = randomUUID(), m = await vaccine(ctx, { stock: 0 });
    refused(await pay(ctx, b, b.total_minor + 1, idem), 'more than what is left');
    works(await pay(ctx, b, 500, idem), 201, 'the payment with what is right');
    eq((await billOf(ctx, a)).paid_minor, 500, 'paid_minor');
    refused(await book(ctx, v, p, v, at(5), m, other), 'an appointment for a vaccine that is out');
    works(await deliver(ctx, m, 1), 201, 'a delivery');
    works(await book(ctx, v, p, v, at(5), m, other), 201, 'the same appointment once there is stock');
  }),
  T('again', 'closing and cancelling sent again', async (ctx) => {
    const f = await family(ctx), m = await medicine(ctx, { stock: 10 }), x = await vaccine(ctx, { stock: 10 });
    const past = await booked(ctx, f.v, f.p, f.v, at(-40)), next = await booked(ctx, f.v, f.p, f.v, at(4), x);
    await done(ctx, f.v, past, [[m, 3]]);
    works(await cancel(ctx, f.v, next), 200, 'cancel');
    for (let i = 0; i < 2; i++) calm([await finish(ctx, f.v, past, doneBody([[m, 3]])), await cancel(ctx, f.v, next)], 'sent again');
    eq(await stock(ctx, m), 7, 'stock'); eq(await stock(ctx, x), 10, 'stock of the vaccine');
    eq((await billsOf(ctx, past)).length, 1, 'bills'); eq((await seen(ctx, past)).status, 'done', 'status'); eq((await seen(ctx, next)).status, 'cancelled', 'status');
  }),
  T('again', 'one key for two different things', async (ctx) => {
    const one = await medicine(ctx, { stock: 10 }), two = await medicine(ctx, { stock: 10 }), idem = randomUUID();
    works(await deliver(ctx, one, 5, idem), 201, 'a delivery');
    const res = await deliver(ctx, two, 5, idem);
    if (good(res)) { ok(sameId(res.json.id, two.id), 'the answer is of another medicine'); eq(await stock(ctx, two), 15, 'stock'); } else refused(res, 'the key on another medicine');
    eq(await stock(ctx, one), 15, 'stock of the first');
  }),

  // ---- What belongs to others
  T('others', 'keys that are not keys', async (ctx) => {
    const { o, v, p, a, b } = await billed(ctx), m = await medicine(ctx, { stock: 10 }), next = await booked(ctx, v, p, v, at(5));
    const wrong = [word(), `${ctx.adminKey}x`, `${o.key}x`, ctx.adminKey.slice(0, -1), o.key.slice(0, -1), String(o.id), 'undefined', 'null', "' OR '1'='1"];
    for (const key of wrong) {
      const fake = { key };
      const res = await Promise.all([
        call(ctx, 'GET', `/pets/${p.id}`, { key }), call(ctx, 'GET', '/medicines', { key }), call(ctx, 'GET', `/appointments?day=${dayFrom(-30)}`, { key }), call(ctx, 'GET', '/bills', { key }),
        call(ctx, 'GET', `/vaccines/due?until=${dayFrom(0)}`, { key }), keyed(ctx, `/medicines/${m.id}/deliveries`, key, { units: 1, price_minor: 1 }), pay(ctx, b, 1, undefined, key),
        book(ctx, fake, p, v, at(8)), cancel(ctx, fake, next), finish(ctx, fake, next, { result: 'missed' }), call(ctx, 'POST', '/pets', { key, body: { name: 'x', species: 'cat' } }),
      ]);
      for (const r of res) refused(r, 'a call with a wrong key');
    }
    eq(await stock(ctx, m), 10, 'stock'); eq((await billOf(ctx, a)).paid_minor, 0, 'paid_minor'); eq((await seen(ctx, next)).status, 'booked', 'status');
  }),
  T('others', 'keys that can be guessed or are shown', async (ctx) => {
    const people = await Promise.all(list(5, () => owner(ctx))), keys = people.map((p) => p.key);
    eq(new Set(keys).size, keys.length, 'all keys different');
    const bare = people.map((p) => p.key.replaceAll(p.name, '<name>').replaceAll(String(p.id), '<id>'));
    ok(new Set(bare).size > 1, 'keys can be made from what everybody knows');
    const parts = keys.map((k) => /^(\D*)(\d+)(\D*)$/.exec(k));
    if (parts.every((p) => p && p[1] === parts[0][1] && p[3] === parts[0][3])) {
      const n = parts.map((p) => BigInt(p[2])).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
      ok(n.at(-1) - n[0] > 1000n, 'keys go one after the other');
    }
    const who = people[0], v = await vet(ctx), p = await pet(ctx, who), res = await book(ctx, v, p, v, at(5)), a = works(res, 201, 'an appointment');
    const shown = [res, await call(ctx, 'GET', `/appointments?day=${dayFrom(5)}`, { key: v.key }), await call(ctx, 'GET', `/pets/${p.id}`, { key: v.key }), await desk(ctx, 'GET', `/appointments?day=${a.start.slice(0, 10)}`)];
    for (const r of shown) ok(!r.text.includes(who.key), 'a key is shown');
  }),
  T('others', 'a vet writes in another vet’s diary', async (ctx) => {
    const f = await family(ctx), other = await vet(ctx);
    // Refused, or written in the diary of the one who calls: never in the other one.
    const res = await book(ctx, other, f.p, f.v, at(5));
    if (good(res)) ok(sameId(res.json.vet_id, other.id), 'the appointment is in the diary of another vet'); else refused(res, 'an appointment in the diary of another vet');
    eq((await day(ctx, dayFrom(5), f.v.key)).filter((a) => sameId(a.pet_id, f.p.id)).length, 0, 'appointments in that diary');
    const a = await booked(ctx, f.v, f.p, f.v, at(-30));
    refused(await finish(ctx, other, a, { result: 'missed' }), 'another vet closes it');
    refused(await finish(ctx, f.o, a, { result: 'missed' }), 'the owner closes it');
    refused(await finish(ctx, { key: ctx.adminKey }, a, { result: 'missed' }), 'the front desk closes it');
    eq((await seen(ctx, a)).status, 'booked', 'status'); eq((await billsOf(ctx, a)).length, 0, 'bills');
  }),
  T('others', 'what the front desk does not do', async (ctx) => {
    const f = await family(ctx), desk_ = { key: ctx.adminKey };
    const a = await booked(ctx, f.v, f.p, f.v, at(5));
    refused(await book(ctx, desk_, f.p, f.v, at(8)), 'the front desk makes an appointment');
    refused(await cancel(ctx, desk_, a), 'the front desk cancels');
    refused(await call(ctx, 'POST', '/pets', { key: ctx.adminKey, body: { name: 'x', species: 'cat' } }), 'the front desk adds a pet');
    refused(await call(ctx, 'POST', '/pets', { key: f.v.key, body: { name: 'x', species: 'cat' } }), 'a vet adds a pet');
    eq((await seen(ctx, a)).status, 'booked', 'status');
  }),
  T('others', 'fields that are not for the caller to say', async (ctx) => {
    const o = await owner(ctx), other = await owner(ctx), v = await vet(ctx);
    const res = await call(ctx, 'POST', '/pets', { key: o.key, body: { name: 'Toby', species: 'dog', owner_id: other.id, id: 1, vaccines: [{ x: 1 }] } });
    const p = good(res) ? res.json : await pet(ctx, o);
    if (!good(res)) refused(res, 'a pet with more fields');
    ok(sameId(p.owner_id, o.id), 'the pet is of the owner that calls'); eq(p.vaccines.length, 0, 'vaccines');
    const made = await book(ctx, v, p, v, at(5), null, undefined, { status: 'done', bill_id: 1, note: 'x', end: at(9) });
    if (good(made)) {
      const a = await seen(ctx, made.json);
      eq(a.status, 'booked', 'status'); eq(a.bill_id, null, 'bill_id'); eq(a.note, null, 'note'); eq(Date.parse(a.end) - Date.parse(a.start), 30 * MIN, 'end');
    } else refused(made, 'an appointment with more fields');
  }),

  // ---- Money and limits at their edge
  T('limits', 'the tax of a bill with many small lines', async (ctx) => {
    const f = await family(ctx, 1), meds = [];
    for (const price of [2, 2, 2, 7, 12]) meds.push(await medicine(ctx, { price }));
    const a = await booked(ctx, f.v, f.p, f.v, at(-40));
    await done(ctx, f.v, a, meds.map((m) => [m, 1]));
    const b = await billOf(ctx, a);
    eq(b.net_minor, 26, 'net_minor'); eq(b.vat_minor, vatOf(26), 'vat_minor'); eq(b.total_minor, 26 + vatOf(26), 'total_minor');
  }),
  T('limits', 'a very large bill, paid to the last cent', async (ctx) => {
    const f = await family(ctx, 99999999), m = await medicine(ctx, { price: 99999999, stock: 1000 }), n = await medicine(ctx, { price: 3, stock: 1000 });
    const a = await booked(ctx, f.v, f.p, f.v, at(-40));
    await done(ctx, f.v, a, [[m, 1000], [n, 7]]);
    const b = await billOf(ctx, a), net = 99999999 * 1001 + 21;
    eq(b.net_minor, net, 'net_minor'); eq(b.vat_minor, vatOf(net), 'vat_minor'); eq(b.total_minor, net + vatOf(net), 'total_minor');
    works(await pay(ctx, b, b.total_minor - 1), 201, 'all but a cent'); eq((await billOf(ctx, a)).status, 'open', 'status');
    refused(await pay(ctx, b, 2), 'a cent too many');
    works(await pay(ctx, b, 1), 201, 'the last cent'); eq((await billOf(ctx, a)).status, 'paid', 'status');
    refused(await pay(ctx, b, 1), 'a payment of a bill that is paid');
  }),
  T('limits', 'all the stock and not one unit more', async (ctx) => {
    const f = await family(ctx), m = await medicine(ctx, { stock: 4 }), x = await vaccine(ctx, { stock: 1 });
    const a = await booked(ctx, f.v, f.p, f.v, at(-40)), b = await booked(ctx, f.v, f.p, f.v, at(-39));
    await done(ctx, f.v, a, [[m, 4]]); eq(await stock(ctx, m), 0, 'stock');
    refused(await finish(ctx, f.v, b, doneBody([[m, 1]])), 'a unit that is not there'); eq(await stock(ctx, m), 0, 'stock');
    await booked(ctx, f.v, f.p, f.v, at(5), x); eq(await stock(ctx, x), 0, 'stock of the vaccine');
  }),

  // ---- What comes in
  T('input', 'amounts that are not amounts', async (ctx) => {
    const { a, b, v, p } = await billed(ctx), m = await medicine(ctx, { stock: 10 }), open = await booked(ctx, v, p, v, at(-50));
    for (const bad of [0.5, 10.25, -100, '100', null, true, [100], {}, undefined, 1e300]) {
      const what = JSON.stringify(bad);
      refused(await pay(ctx, b, bad), `a payment of ${what}`);
      refused(await deliver(ctx, m, bad), `a delivery of ${what} units`);
      refused(await keyed(ctx, `/medicines/${m.id}/deliveries`, ctx.adminKey, { units: 1, price_minor: bad }), `a price of ${what}`);
      refused(await desk(ctx, 'POST', '/medicines', { name: 'x', price_minor: 1, stock: bad }), `a stock of ${what}`);
      refused(await desk(ctx, 'POST', '/people', { name: 'x', role: 'vet', visit_minor: bad }), `a fee of ${what}`);
      refused(await finish(ctx, v, open, { result: 'done', note: 'x', medicines: [{ medicine_id: m.id, quantity: bad }] }), `a quantity of ${what}`);
    }
    refused(await pay(ctx, b, 0), 'a payment of nothing'); refused(await deliver(ctx, m, 0), 'a delivery of nothing');
    eq(await stock(ctx, m), 10, 'stock'); eq((await billOf(ctx, a)).paid_minor, 0, 'paid_minor'); eq((await seen(ctx, open)).status, 'booked', 'status');
  }),
  T('input', 'days and moments that do not exist', async (ctx) => {
    const f = await family(ctx), y = Number(dayFrom(0).slice(0, 4)) - 1, soon = dayFrom(10);
    for (const start of [`${y}-02-30T10:00:00Z`, `${y}-13-01T10:00:00Z`, soon, `${soon}T25:00:00Z`, `${soon} 10:00`, 'tomorrow', '', Date.now() + DAY, null, undefined]) refused(await keyed(ctx, '/appointments', f.v.key, { pet_id: f.p.id, vet_id: f.v.id, start }), `an appointment at ${start}`);
    for (const d of [`${y}-02-30`, `${y}-13-01`, 'today', '', `01-03-${y}`]) {
      refused(await desk(ctx, 'GET', `/appointments?day=${encodeURIComponent(d)}`), `the list of ${d}`);
      refused(await desk(ctx, 'GET', `/vaccines/due?until=${encodeURIComponent(d)}`), `the vaccines until ${d}`);
    }
    refused(await desk(ctx, 'GET', '/appointments'), 'the list of no day'); refused(await desk(ctx, 'GET', '/vaccines/due'), 'the vaccines until no day');
  }),
  T('input', 'words and texts that are not there', async (ctx) => {
    const f = await family(ctx), a = await booked(ctx, f.v, f.p, f.v, at(-60));
    for (const bad of [undefined, null, 7, '', '   ', ['x'], { a: 1 }]) {
      refused(await desk(ctx, 'POST', '/people', { name: bad, role: 'owner' }), 'a person without a name');
      refused(await desk(ctx, 'POST', '/people', { name: 'x', role: bad }), 'a person without a role');
      refused(await call(ctx, 'POST', '/pets', { key: f.o.key, body: { name: bad, species: 'dog' } }), 'a pet without a name');
      refused(await call(ctx, 'POST', '/pets', { key: f.o.key, body: { name: 'x', species: bad } }), 'a pet without a species');
      refused(await desk(ctx, 'POST', '/medicines', { name: bad, price_minor: 1, stock: 1 }), 'a medicine without a name');
      refused(await finish(ctx, f.v, a, { result: bad, note: 'x', medicines: [] }), 'a result that is not there');
    }
    eq((await seen(ctx, a)).status, 'booked', 'status');
  }),
  T('input', 'bodies that are not JSON', async (ctx) => {
    const { o, v, b, p } = await billed(ctx), m = await medicine(ctx, { stock: 10 }), a = await booked(ctx, v, p, v, at(-60));
    for (const raw of ['{"name": "Ann"', 'not json', '[]', 'null', '"text"']) {
      const places = [['/people', ctx.adminKey], ['/pets', o.key], ['/medicines', ctx.adminKey], [`/medicines/${m.id}/deliveries`, ctx.adminKey], ['/appointments', v.key], [`/appointments/${a.id}/finish`, v.key], [`/bills/${b.id}/payments`, ctx.adminKey]];
      for (const r of await Promise.all(places.map(([path, key]) => call(ctx, 'POST', path, { key, raw, headers: { 'Idempotency-Key': randomUUID() } })))) refused(r, `a body like ${raw}`);
    }
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); eq((await seen(ctx, a)).status, 'booked', 'status'); eq(await stock(ctx, m), 10, 'stock');
  }),
  T('input', 'ids that are not ids', async (ctx) => {
    const f = await family(ctx), m = await medicine(ctx, { stock: 10 });
    for (const bad of ['abc', '-1', '99999999999999999999999', "x' OR '1'='1", '00000000-0000-4000-8000-000000000000']) {
      const id = encodeURIComponent(bad), no = { id };
      const res = await Promise.all([
        call(ctx, 'GET', `/pets/${id}`, { key: f.o.key }), deliver(ctx, no, 1), cancel(ctx, f.v, no), finish(ctx, f.v, no, { result: 'missed' }), pay(ctx, no, 1),
        book(ctx, f.v, { id: bad }, f.v, at(5)), book(ctx, f.o, f.p, { id: bad }, at(work(1), '10:00')), book(ctx, f.v, f.p, f.v, at(5), { id: bad }),
      ]);
      for (const r of res) refused(r, `the id ${bad}`);
    }
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); eq(await stock(ctx, m), 10, 'stock');
  }),
  T('input', 'a list of medicines with something wrong changes nothing', async (ctx) => {
    const f = await family(ctx), m = await medicine(ctx, { stock: 10 }), few = await medicine(ctx, { stock: 1 }), a = await booked(ctx, f.v, f.p, f.v, at(-60));
    const first = { medicine_id: m.id, quantity: 2 };
    for (const [second, what] of [[{ medicine_id: few.id, quantity: 2 }, 'too many of the second'], [{ medicine_id: 'abc', quantity: 1 }, 'a medicine that is not'], [{ medicine_id: few.id }, 'no quantity'], [{ quantity: 1 }, 'no medicine'], [null, 'nothing'], ['x', 'a text']]) {
      refused(await finish(ctx, f.v, a, { result: 'done', note: 'x', medicines: [first, second] }), what);
    }
    for (const medicines of ['x', {}, 7]) refused(await finish(ctx, f.v, a, { result: 'done', note: 'x', medicines }), 'medicines that are not a list');
    eq(await stock(ctx, m), 10, 'stock'); eq(await stock(ctx, few), 1, 'stock of the second'); eq((await seen(ctx, a)).status, 'booked', 'status'); eq((await billsOf(ctx, a)).length, 0, 'bills');
  }),
  T('input', 'texts come back as they went in', async (ctx) => {
    for (const name of [`Seán O'Brien-Núñez ${word()}`, `x'); DROP TABLE pets; -- ${word()}`, `"Kofi" & <Ama> 100% \\ \u{1F415} ${word()}`]) {
      const o = await owner(ctx, name); eq(o.name, name, 'name');
      const v = await vet(ctx);
      const p = works(await call(ctx, 'POST', '/pets', { key: o.key, body: { name, species: name } }), 201, 'a pet'); eq(p.name, name, 'name of a pet'); eq(p.species, name, 'species');
      const m = await medicine(ctx, { name }); eq(m.name, name, 'name of a medicine');
      const a = await booked(ctx, v, p, v, at(-60));
      eq(works(await finish(ctx, v, a, doneBody([], name)), 200, 'finish').note, name, 'note'); eq((await seen(ctx, a)).note, name, 'note, read again');
    }
    // A very long text is refused or kept whole.
    const o = await owner(ctx);
    for (const long of [`${word()} ${'long noise '.repeat(40)}end`, `${word()} ${'x'.repeat(100000)}`]) {
      const r = await call(ctx, 'POST', '/pets', { key: o.key, body: { name: long, species: 'dog' } });
      if (good(r)) ok(works(await call(ctx, 'GET', `/pets/${r.json.id}`, { key: o.key }), 200, 'the pet').name === long, 'a long text was cut'); else refused(r, 'a long text');
    }
  }),
];
export const tests = all.map((t, i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, timeoutMs: 180 * SEC, ...t }));
