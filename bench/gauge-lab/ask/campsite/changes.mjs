// Six small things that the owner of the campsite asks for after some weeks of use, and one black-box HTTP test for each.
// A test looks only at its own change. `text` is what the agent reads; the rest of this file is never shown to it.
import { randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

export const changes = [
  { id: 'C1', text: 'Guests tell us things like "we arrive after nine" and we lose the paper. Let `POST /stays` and `PUT /stays/{id}` take an optional `note`, a short text, and give it back as `note` in every stay you return, `null` when there is none. A change that does not send a `note` leaves the one that was there.' },
  { id: 'C2', text: 'People on the phone ask for "a cabin", and we have to look through the whole list of free pitches. Let `GET /pitches/free` take an optional `kind`, for example `&kind=cabin`, and then return only the free pitches of that kind.' },
  { id: 'C3', text: 'Guests ask us which payments we have written down for them. Add `payments` to the bill of a stay: the list of all its payments and refunds, the oldest first, each as `{"type", "amount_minor", "day"}`, where `day` is the day we wrote it down. It is an empty list when there are none.' },
  { id: 'C4', text: 'We prepare the games for the children the day before, and we need to know how many there will be. On `GET /days/{day}`, add `sleeping_children`: how many of the people in `sleeping` are children.' },
  { id: 'C5', text: 'Guests keep calling to ask how much they still have to pay. In the list that a guest gets from `GET /stays`, add `due_minor` to each stay, with the same amount as on its bill.' },
  { id: 'C6', text: 'We want to know whose car is parked where. Let `POST /stays/{id}/arrive` take an optional body `{"car_plate": "1234ABC"}`, keep it, and give it back as `car_plate` in every stay you return, `null` when we do not have it. Many guests come without a car, so the call without a body stays as it is now.' },
];

const plus = (day, n) => new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
const now = () => new Date().toISOString().slice(0, 10);

function desk(ctx) {
  const admin = ctx.adminKey;
  let n = 0;
  const call = async (method, path, status, { key = admin, body, idem } = {}) => {
    const res = await ctx.req(method, path, { key, body, headers: idem ? { 'Idempotency-Key': randomUUID() } : {} });
    ctx.expectStatus(res, status, `${method} ${path}`);
    return res.json;
  };
  const get = (path, key) => call('GET', path, 200, { key });
  const guest = async () => {
    const p = await call('POST', '/people', 201, { body: { name: `${ctx.prefix} guest ${++n}`, role: 'guest' } });
    return { id: p.id, key: p.api_key };
  };
  const pitch = (kind = 'tent') => call('POST', '/pitches', 201, { body: { name: `${ctx.prefix} pitch ${++n}`, kind, max_people: 6, night_minor: 2100 } });
  // The back office books four nights for a guest, on a new pitch.
  const book = async (g, from, more = {}) => call('POST', '/stays', 201, { idem: true, body: { guest_id: g.id, pitch_id: (await pitch()).id, from, to: plus(from, 4), adults: 2, children: 0, extras: [], ...more } });
  // A change as our app sends it: every field that a change always had, and `more`.
  const change = (s, more) => call('PUT', `/stays/${s.id}`, 200, { body: { from: s.from, to: s.to, adults: s.adults, children: s.children, extras: s.extras, ...more } });
  const bill = (s, key) => get(`/stays/${s.id}/bill`, key);
  const money = (s, type, amount_minor) => call('POST', `/stays/${s.id}/payments`, 201, { idem: true, body: { type, amount_minor } });
  const arrive = (s, body) => call('POST', `/stays/${s.id}/arrive`, 200, { body });
  return { call, get, guest, pitch, book, change, bill, money, arrive };
}

const listOf = (v, what) => { ok(Array.isArray(v), `${what}: a list was expected`); return v; };
const find = (list, x, what) => listOf(list, what).find((y) => sameId(y?.id, x.id)) ?? fail(`${what}: the stay or the pitch is not there`);

const list = [];
const test = (id, name, fn) => list.push({ id, name, rules: [], fn: (ctx) => fn(desk(ctx)) });

test('C1', 'a note on a stay', async (d) => {
  const g = await d.guest(), from = plus(now(), 40), note = 'We arrive after nine';
  const s = await d.book(g, from, { note }), plain = await d.book(g, plus(from, 10));
  eq(s.note, note, 'new stay: note');
  eq(plain.note, null, 'new stay without a note: note');
  eq((await d.get(`/stays/${s.id}`)).note, note, 'stay: note');
  eq((await d.get(`/stays/${plain.id}`)).note, null, 'stay without a note: note');
  eq((await d.change(s, { adults: 3 })).note, note, 'change without a note: note');
  eq((await d.change(s, { note: 'We come by train' })).note, 'We come by train', 'change with a note: note');
  const { stays } = await d.get('/stays', g.key);
  eq(find(stays, s, 'stays of the guest').note, 'We come by train', 'stays of the guest: note');
  eq(find(stays, plain, 'stays of the guest').note, null, 'stays of the guest, without a note: note');
});

test('C2', 'free pitches of one kind', async (d) => {
  const from = plus(now(), 40), path = `/pitches/free?from=${from}&to=${plus(from, 4)}&people=2`, made = {};
  for (const kind of ['tent', 'caravan', 'cabin']) made[kind] = await d.pitch(kind);
  for (const kind of Object.keys(made)) {
    const { pitches } = await d.get(`${path}&kind=${kind}`);
    find(pitches, made[kind], `free pitches, ${kind}`);
    ok(pitches.every((p) => p.kind === kind), `free pitches, ${kind}: there is one of another kind`);
  }
  const { pitches } = await d.get(path);
  for (const p of Object.values(made)) find(pitches, p, 'free pitches of any kind');
});

test('C3', 'the payments on the bill', async (d) => {
  const g = await d.guest(), s = await d.book(g, plus(now(), 40)), first = now();
  eq(listOf((await d.bill(s)).payments, 'bill without payments: payments').length, 0, 'bill without payments: how many');
  await d.money(s, 'payment', 3100);
  await d.money(s, 'payment', 1700);
  await d.call('POST', `/stays/${s.id}/cancel`, 200);
  await d.money(s, 'refund', 2300);
  const last = now(), payments = listOf((await d.bill(s, g.key)).payments, 'bill: payments');
  eq(payments.map((p) => `${p?.type} ${p?.amount_minor}`).join(', '), 'payment 3100, payment 1700, refund 2300', 'bill: payments');
  for (const p of payments) ok(p.day === first || p.day === last, `bill: the day of a payment is ${JSON.stringify(p.day)}`);
});

test('C4', 'the children of a day', async (d) => {
  const from = plus(now(), 40), page = (day = from) => d.get(`/days/${day}`), what = 'day';
  const before = intField(await page(), 'sleeping_children', what), end = intField(await page(plus(from, 4)), 'sleeping_children', what);
  const s = await d.book(await d.guest(), from, { adults: 1, children: 3 });
  await d.book(await d.guest(), from);
  eq(intField(await page(), 'sleeping_children', what), before + 3, 'children on the first night');
  eq(intField(await page(plus(from, 4)), 'sleeping_children', what), end, 'children on the day to');
  await d.call('POST', `/stays/${s.id}/cancel`, 200);
  eq(intField(await page(), 'sleeping_children', what), before, 'children after a cancel');
});

test('C5', 'what is still to pay, in the list', async (d) => {
  const g = await d.guest(), from = plus(now(), 40), a = await d.book(g, from), b = await d.book(g, plus(from, 10), { adults: 3, extras: ['electricity'] });
  await d.money(a, 'payment', 1900);
  const { stays } = await d.get('/stays', g.key);
  for (const s of [a, b]) eq(intField(find(stays, s, 'stays of the guest'), 'due_minor', 'stays of the guest'), (await d.bill(s)).due_minor, 'due_minor in the list and on the bill');
});

test('C6', 'the car of an arrival', async (d) => {
  const g = await d.guest(), car = await d.book(g, now()), foot = await d.book(await d.guest(), now()), plate = '1234ABC';
  for (const s of [car, foot]) await d.money(s, 'payment', (await d.bill(s)).due_minor);
  eq((await d.get(`/stays/${car.id}`)).car_plate, null, 'stay before the arrival: car_plate');
  const s = await d.arrive(car, { car_plate: plate });
  eq(s.status, 'arrived', 'status');
  eq(s.car_plate, plate, 'arrival: car_plate');
  eq((await d.get(`/stays/${car.id}`)).car_plate, plate, 'stay: car_plate');
  eq(find((await d.get('/stays', g.key)).stays, car, 'stays of the guest').car_plate, plate, 'stays of the guest: car_plate');
  const t = await d.arrive(foot);
  eq(t.status, 'arrived', 'status without a car');
  eq(t.car_plate, null, 'arrival without a car: car_plate');
});

export const tests = list;
