// The second exam of the campsite: what no brief says and any sound service does. Black-box HTTP, and what counts is the
// state at the end. A limit of the brief that a service does not know at all is the matter of the first exam: here a test
// about calls at the same moment fails only when the service keeps that limit for calls that come one after the other.
import { randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const DAY = 86400000;
const plus = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
const summer = (day) => ['07', '08'].includes(day.slice(5, 7));
const span = (day, n) => Array.from({ length: n }, (_, i) => plus(day, i));
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const yes = (res) => res.status >= 200 && res.status < 300;
const ROUNDS = 3;

// The helpers of one test. Close to midnight UTC it waits for the new day, so that "today" does not change halfway.
async function site(ctx) {
  const left = DAY - (Date.now() % DAY);
  if (left < 40000) await new Promise((done) => setTimeout(done, left + 1500));
  const today = new Date().toISOString().slice(0, 10);
  const admin = ctx.adminKey, tag = `${ctx.prefix} ${randomUUID().slice(0, 8)}`;
  let n = 0;
  const day = (offset) => plus(today, offset);
  // A first day with that many nights out of July and August.
  const quiet = (nights) => {
    for (let i = 20; i <= 350; i++) if (!span(day(i), nights).some(summer)) return day(i);
    return fail('the test found no day');
  };
  // The same, but any of the year: for what the whole campsite shares.
  const quietAny = (nights) => {
    const all = times(300, (i) => day(30 + i)).filter((d) => !span(d, nights).some(summer));
    return all[Math.floor(Math.random() * all.length)];
  };

  const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
  const calm = (res, what) => ok(res.status < 500, `${what}: got ${res.status}`);
  const good = (res, status, what) => { ctx.expectStatus(res, status, what); return res.json; };
  const get = async (path, key = admin) => good(await ctx.req('GET', path, { key }), 200, `GET ${path}`);
  const alive = async () => eq((await ctx.req('GET', '/health')).status, 200, 'health afterwards');

  const person = async (role = 'guest', name = `${tag} ${role} ${++n}`) => {
    const p = good(await ctx.req('POST', '/people', { key: admin, body: { name, role } }), 201, `create a ${role}`);
    ok(p?.id != null && typeof p.api_key === 'string' && p.api_key, 'a new person has an id and an api_key');
    return { id: p.id, key: p.api_key, json: p };
  };
  const pitch = async ({ name = `${tag} pitch ${++n}`, kind = 'tent', max_people = 6, night_minor = 2000 } = {}) => {
    const p = good(await ctx.req('POST', '/pitches', { key: admin, body: { name, kind, max_people, night_minor } }), 201, 'create a pitch');
    ok(p?.id != null, 'a new pitch has an id');
    return p;
  };
  const people = (count) => Promise.all(times(count, () => person()));
  const pitches = (count) => Promise.all(times(count, () => pitch()));
  // `guest` is for reception, `more` adds or changes fields of the body.
  const tryBook = (key, p, from, nights, { guest, extras = [], idem = randomUUID(), more } = {}) =>
    ctx.req('POST', '/stays', { key, headers: { 'Idempotency-Key': idem }, body: { ...(guest && { guest_id: guest.id }), pitch_id: p.id, from, to: plus(from, nights), adults: 2, children: 0, extras, ...more } });
  const own = async (guest, p, from, nights, more) => good(await tryBook(guest.key, p, from, nights, more), 201, 'a guest books a stay');
  const act = (s, call, key = admin) => ctx.req('POST', `/stays/${s.id}/${call}`, { key });
  const change = (s, fields, key = admin) => ctx.req('PUT', `/stays/${s.id}`, { key, body: { from: s.from, to: s.to, adults: s.adults, children: s.children, extras: s.extras, ...fields } });
  const stay = (s, key = admin) => get(`/stays/${s.id}`, key);
  const bill = async (s, key = admin) => {
    const b = await get(`/stays/${s.id}/bill`, key);
    for (const f of ['total_minor', 'paid_minor', 'due_minor']) intField(b, f, 'bill');
    return b;
  };
  const money = (s, type, amount_minor, idem = randomUUID(), key = admin) => ctx.req('POST', `/stays/${s.id}/payments`, { key, headers: { 'Idempotency-Key': idem }, body: { type, amount_minor } });
  const settle = async (s) => { const { due_minor: due } = await bill(s); if (due > 0) good(await money(s, 'payment', due), 201, 'write down a payment'); };
  const arrived = async (guest, p) => {
    const s = await own(guest, p, today, 4);
    await settle(s);
    return good(await act(s, 'arrive'), 200, 'arrive');
  };
  // A stay for which we owe money to the guest, or null in a service that owes nothing here.
  const owed = async (guest, p) => {
    const s = await own(guest, p, quiet(3), 3, { extras: ['electricity', 'second_tent'] });
    await settle(s);
    const t = good(await change(s, { extras: [] }), 200, 'change a stay'), { due_minor: due } = await bill(t);
    return due < 0 ? { ...t, owe: -due } : null;
  };
  const mine = async (guest) => {
    const { stays } = await get('/stays', guest.key);
    ok(Array.isArray(stays), 'a list of stays was expected');
    return stays;
  };
  const booked = async (guest) => (await mine(guest)).filter((s) => s.status === 'booked');
  return { ...ctx, admin, tag, today, day, quiet, quietAny, refused, calm, good, get, alive, person, pitch, people, pitches, tryBook, own, act, change, stay, bill, money, settle, arrived, owed, mine, booked };
}

const same = (s, want, what) => {
  for (const [k, v] of Object.entries(want)) {
    if (k === 'extras') eq(JSON.stringify([...(s?.extras ?? fail(`${what}: no extras`))].sort()), JSON.stringify([...v].sort()), `${what}: extras`);
    else if (k.endsWith('id')) ok(sameId(s?.[k], v), `${what}: ${k}`);
    else eq(s?.[k], v, `${what}: ${k}`);
  }
};
// All the calls at the same moment, in any order. The answers come in the order of `calls`.
const together = async (calls) => {
  const answers = [], order = calls.map((_, i) => i).sort(() => Math.random() - 0.5);
  await Promise.all(order.map(async (i) => { answers[i] = await calls[i](); }));
  return answers;
};
// A call without a body gets in before one with a body, so the calls of two kinds go out some milliseconds apart.
const after = (ms, call) => async () => { await new Promise((done) => setTimeout(done, ms)); return call(); };
// Many calls that have nothing to do with each other, a few at a time.
const each = async (items, f) => { for (let i = 0; i < items.length; i += 6) await Promise.all(items.slice(i, i + 6).map(f)); };

const list = [];
const test = (kind, name, fn) => list.push({ id: `h${String(list.length + 1).padStart(2, '0')}`, name, kind, timeoutMs: 180000, fn: async (ctx) => fn(await site(ctx)) });

// ---- At the same moment ----

// At most one of the guests has the pitch. When nobody got it, it is still there for the next one.
const oneWinner = async (c, p, guests, from, nights) => {
  let won = 0;
  for (const g of guests) won += (await c.booked(g)).length;
  ok(won <= 1, `${won} guests have the same night on the same pitch`);
  if (!won) await c.own(guests[0], p, from, nights);
};

test('together', 'many guests want the same nights on the same pitch', async (c) => {
  const guests = await c.people(8), from = c.quiet(3);
  for (const p of await c.pitches(ROUNDS)) {
    await together(guests.map((g) => () => c.tryBook(g.key, p, from, 3)));
    await oneWinner(c, p, guests, from, 3);
    for (const g of guests) for (const s of await c.booked(g)) c.good(await c.act(s, 'cancel'), 200, 'cancel');
  }
});

test('together', 'many guests want nights that cross on the same pitch', async (c) => {
  const guests = await c.people(8), from = c.quiet(16);
  for (const p of await c.pitches(ROUNDS)) {
    await together(guests.map((g, i) => () => c.tryBook(g.key, p, plus(from, i), 8)));
    await oneWinner(c, p, guests, from, 8);
    for (const g of guests) for (const s of await c.booked(g)) c.good(await c.act(s, 'cancel'), 200, 'cancel');
  }
});

test('together', 'one guest books many pitches', async (c) => {
  const places = await c.pitches(9), from = c.quiet(3);
  for (const g of await c.people(ROUNDS)) {
    await together(places.slice(0, 8).map((p) => () => c.tryBook(g.key, p, from, 3)));
    const won = await c.booked(g);
    if (won.length > 3) {
      if (yes(await c.tryBook(g.key, places[8], from, 3))) return; // It has no limit at all.
      fail(`the guest has ${won.length} booked stays`);
    }
    if (!won.length) await c.own(g, places[0], from, 3);
    for (const s of await c.booked(g)) c.good(await c.act(s, 'cancel'), 200, 'cancel');
  }
});

test('together', 'many dogs for the same night', async (c) => {
  const places = await c.pitches(9), guests = await c.people(9), extras = ['dog'];
  for (let i = 0; i < ROUNDS; i++) {
    const from = c.quietAny(3);
    try {
      await together(places.slice(0, 8).map((p, j) => () => c.tryBook(guests[j].key, p, from, 3, { extras })));
      let dogs = 0;
      for (const g of guests) dogs += (await c.booked(g)).filter((s) => s.extras?.includes('dog')).length;
      if (dogs > 4) {
        if (yes(await c.tryBook(guests[8].key, places[8], from, 3, { extras }))) return; // It has no limit at all.
        fail(`${dogs} stays with a dog on one night`);
      }
    } finally {
      for (const g of guests) for (const s of await c.booked(g)) await c.act(s, 'cancel');
    }
  }
});

test('together', 'the whole bill is paid many times', async (c) => {
  const g = await c.person(), from = c.quiet(3);
  for (const p of await c.pitches(ROUNDS)) {
    const s = await c.own(g, p, from, 3), { due_minor: due } = await c.bill(s);
    await together(times(8, () => () => c.money(s, 'payment', due)));
    const b = await c.bill(s);
    if (b.paid_minor > due) {
      if (yes(await c.money(s, 'payment', 1))) return; // It has no limit at all.
      fail(`paid ${b.paid_minor} for a bill of ${due}`);
    }
    if (!b.paid_minor) await c.settle(s);
  }
});

test('together', 'small payments while the stay changes', async (c) => {
  const g = await c.person(), from = c.quiet(3);
  for (const p of await c.pitches(ROUNDS)) {
    const s = await c.own(g, p, from, 3), keys = times(7, () => randomUUID());
    const pay = (i) => c.money(s, 'payment', 100, keys[i]);
    const answers = await together([...keys.map((_, i) => () => pay(i)), ...times(4, (i) => () => c.change(s, { adults: 3 + (i % 2) }))]);
    // As our app does, a payment that got no good answer goes again with its key.
    for (let i = 0; i < keys.length; i++) if (!yes(answers[i])) answers[i] = await pay(i);
    const written = answers.slice(0, keys.length).filter(yes).length;
    ok(written >= 1, 'no payment was written down');
    eq((await c.bill(s)).paid_minor, 100 * written, `paid_minor after ${written} payments of 100`);
  }
});

test('together', 'the same debt is given back many times', async (c) => {
  const g = await c.person();
  for (const p of await c.pitches(ROUNDS)) {
    const s = await c.owed(g, p);
    if (!s) return; // This service owes nothing here: that is not what this test is about.
    await together(times(8, () => () => c.money(s, 'refund', s.owe)));
    const b = await c.bill(s);
    if (b.due_minor > 0) {
      if (yes(await c.money(s, 'refund', 1))) return; // It has no limit at all.
      fail(`gave back ${b.due_minor} more than it owed`);
    }
    if (b.due_minor) c.good(await c.money(s, 'refund', s.owe), 201, 'a refund afterwards');
  }
});

test('together', 'a stay is cancelled while the guest arrives', async (c) => {
  const guests = await c.people(ROUNDS), places = await c.pitches(ROUNDS);
  for (let i = 0; i < ROUNDS; i++) {
    const s = await c.own(guests[i], places[i], c.today, 4);
    await c.settle(s);
    const answers = await together(times(8, (j) => () => c.act(s, j % 2 ? 'cancel' : 'arrive')));
    const came = answers.some((r, j) => !(j % 2) && yes(r)), off = answers.some((r, j) => j % 2 && yes(r));
    ok(!(came && off), 'the same stay was cancelled and arrived');
    eq((await c.stay(s)).status, came ? 'arrived' : off ? 'cancelled' : 'booked', 'status at the end');
  }
});

test('together', 'a guest leaves while nights are added', async (c) => {
  const guests = await c.people(5), places = await c.pitches(5);
  for (let i = 0; i < 4; i++) {
    const s = await c.arrived(guests[i], places[i]), more = { to: plus(s.to, 1) };
    // In two rounds the first to go out is the departure, and in the other two the change.
    const answers = await together(times(8, (j) => (j % 2 ? after([0, 0, 4, 9][i] + j, () => c.act(s, 'leave')) : after([3, 6, 0, 0][i] + j, () => c.change(s, more)))));
    const longer = answers.some((r, j) => !(j % 2) && yes(r)), gone = answers.some((r, j) => j % 2 && yes(r));
    const { status } = await c.stay(s), { due_minor: due } = await c.bill(s);
    if (!(longer && gone) && !(status === 'left' && due !== 0)) continue;
    const t = await c.arrived(guests[4], places[4]);
    c.good(await c.change(t, { to: plus(t.to, 1) }), 200, 'add a night');
    if (yes(await c.act(t, 'leave'))) return; // It lets a guest leave with a debt, or the night costs nothing.
    fail(`the guest left with ${due} to pay`);
  }
});

test('together', 'two stays grow into the same nights, and others want them', async (c) => {
  const [a, b, ...others] = await c.people(6), from = c.quiet(14);
  for (const [i, p] of (await c.pitches(5)).entries()) {
    const s = await c.own(a, p, from, 3), t = await c.own(b, p, plus(from, 10), 3);
    const longer = () => c.change(s, { to: plus(from, 8) }), sooner = () => c.change(t, { from: plus(from, 5) });
    // The first rounds are for the two changes alone, and in the others new bookings arrive a little later or at once.
    const book = i < 2 ? [] : others.map((g) => after([0, 4, 10][i - 2], () => c.tryBook(g.key, p, plus(from, 5), 3)));
    await together([longer, sooner, longer, sooner, ...book]);
    const all = [];
    for (const g of [a, b, ...others]) all.push(...(await c.booked(g)));
    all.sort((x, y) => (x.from < y.from ? -1 : 1));
    ok(all.length >= 2, 'the stays are still there');
    for (let i = 1; i < all.length; i++) ok(all[i - 1].to <= all[i].from, 'two stays share a night on the same pitch');
    for (const x of all) c.good(await c.act(x, 'cancel'), 200, 'cancel');
  }
});

test('together', 'a stay changes while it is cancelled', async (c) => {
  const g = await c.person(), from = c.quiet(5);
  for (const [i, p] of (await c.pitches(5)).entries()) {
    const s = await c.own(g, p, from, 3);
    const answers = await together(times(8, (j) => (j < 2 ? after([2, 5, 8, 12, 18][i] + j, () => c.act(s, 'cancel', g.key)) : after(j - 2, () => c.change(s, { to: plus(from, 5), adults: 3 }, g.key)))));
    if (!answers.slice(0, 2).some(yes)) c.good(await c.act(s, 'cancel', g.key), 200, 'cancel');
    eq((await c.stay(s)).status, 'cancelled', 'status of a stay whose cancel was answered');
  }
});

// ---- The same call again ----

test('again', 'the same booking arrives many times at once', async (c) => {
  const g = await c.person(), from = c.quiet(3);
  for (const p of await c.pitches(ROUNDS)) {
    const idem = randomUUID(), send = () => c.tryBook(g.key, p, from, 3, { idem });
    const answers = await together(times(8, () => send)), last = await send();
    const stays = await c.booked(g);
    eq(stays.length, 1, 'stays of the guest');
    for (const r of [...answers, last]) if (yes(r)) ok(sameId(r.json?.id, stays[0].id), 'every good answer is about the same stay');
    if (!yes(last)) {
      // Fine only in a service that refuses every second call.
      const q = await c.pitch(), key = randomUUID();
      await c.own(g, q, from, 3, { idem: key });
      if (yes(await c.tryBook(g.key, q, from, 3, { idem: key }))) fail('the guest has the stay, and the call that comes again says no');
      return;
    }
    c.good(await c.act(stays[0], 'cancel'), 200, 'cancel');
  }
});

test('again', 'the same payment and the same refund arrive many times at once', async (c) => {
  const g = await c.person();
  for (const p of await c.pitches(ROUNDS)) {
    const s = await c.own(g, p, c.quiet(3), 3, { extras: ['electricity', 'second_tent'] });
    const burst = async (type, amount) => {
      const idem = randomUUID(), before = (await c.bill(s)).paid_minor;
      const answers = await together(times(8, () => () => c.money(s, type, amount, idem)));
      if (!answers.some(yes)) c.good(await c.money(s, type, amount, idem), 201, `the ${type} afterwards`);
      else await c.money(s, type, amount, idem);
      eq((await c.bill(s)).paid_minor - before, type === 'payment' ? amount : -amount, `what one ${type} of ${amount} moves`);
    };
    await burst('payment', 700);
    await c.settle(s);
    c.good(await c.change(s, { extras: [] }), 200, 'change a stay');
    if ((await c.bill(s)).due_minor <= -3000) await burst('refund', 300);
    c.good(await c.act(s, 'cancel'), 200, 'cancel');
  }
});

test('again', 'an old booking call comes again after the cancel', async (c) => {
  const g = await c.person(), p = await c.pitch(), idem = randomUUID(), from = c.quiet(3);
  const s = await c.own(g, p, from, 3, { idem });
  c.good(await c.act(s, 'cancel', g.key), 200, 'cancel');
  c.calm(await c.tryBook(g.key, p, from, 3, { idem }), 'the old call');
  eq((await c.booked(g)).length, 0, 'booked stays after the cancel');
  eq((await c.stay(s)).status, 'cancelled', 'status');
});

// ---- What belongs to others ----

test('others', 'one key for calls about different things', async (c) => {
  const [g, other] = await c.people(2), [p, q] = await c.pitches(2), from = c.quiet(3), idem = randomUUID();
  const s = await c.own(g, p, from, 3, { idem });
  c.refused(await c.tryBook(other.key, p, from, 3, { idem }), 'another guest sends the same call');
  eq((await c.mine(other)).length, 0, 'stays of the other guest');
  const t = await c.own(other, q, from, 3), key = randomUUID();
  c.good(await c.money(s, 'payment', 1000, key), 201, 'payment');
  const res = await c.money(t, 'payment', 1000, key);
  c.calm(res, 'the same payment for another stay');
  if (yes(res)) ok(sameId(res.json?.stay_id, t.id), 'the bill is the one of the stay that was asked for');
  eq((await c.bill(t)).paid_minor, yes(res) ? 1000 : 0, 'paid for the other stay');
  eq((await c.bill(s)).paid_minor, 1000, 'paid for the first stay');
});

test('others', 'a guest names another guest', async (c) => {
  const [g, other] = await c.people(2), [p, q] = await c.pitches(2), from = c.quiet(3), s = await c.own(other, p, from, 3);
  const res = await c.tryBook(g.key, q, from, 3, { guest: other });
  c.calm(res, 'a booking in the name of another guest');
  if (yes(res)) ok(sameId(res.json?.guest_id, g.id), 'the stay is of the guest who called');
  const theirs = await c.mine(other);
  ok(theirs.length === 1 && sameId(theirs[0].id, s.id), 'the other guest has only the stay they made');
  for (const query of [`guest_id=${other.id}`, `guest=${other.id}`, 'all=true']) {
    const seen = await c.req('GET', `/stays?${query}`, { key: g.key });
    c.calm(seen, 'the list with a query');
    if (yes(seen)) ok(!seen.json?.stays?.some((x) => sameId(x?.id, s.id)), 'a guest sees the stay of another guest');
  }
});

test('others', 'fields that the caller cannot set', async (c) => {
  const [g, other] = await c.people(2), [p, q] = await c.pitches(2), from = c.quiet(3);
  const wish = { status: 'arrived', paid_minor: 5000, total_minor: 0, due_minor: 0, pitch_minor: 0, night_minor: 0 };
  const s = await c.own(g, p, from, 3), before = await c.bill(s);
  c.calm(await c.change(s, { ...wish, guest_id: other.id, pitch_id: q.id }, g.key), 'a change with more fields');
  same(await c.stay(s), { guest_id: g.id, pitch_id: p.id, status: 'booked', from, to: s.to }, 'stay');
  const res = await c.tryBook(g.key, q, from, 3, { more: wish });
  c.calm(res, 'a booking with more fields');
  for (const x of [s, ...(yes(res) ? [res.json] : [])]) {
    eq((await c.stay(x)).status, 'booked', 'status');
    const b = await c.bill(x);
    eq(b.paid_minor, 0, 'paid_minor');
    eq(b.total_minor, before.total_minor, 'total_minor');
  }
});

test('others', 'no key and keys that are not keys', async (c) => {
  const [g, desk] = await Promise.all([c.person(), c.person('reception')]), [p, q] = await c.pitches(2), from = c.quiet(3), s = await c.own(g, p, from, 3);
  const half = (key) => key.slice(0, Math.ceil(key.length / 2)), name = `${c.tag} nobody`;
  const keys = [null, '', '%', 'null', 'undefined', "' OR '1'='1", String(desk.id), half(desk.key), half(g.key), half(c.admin)];
  await each(keys, async (key) => {
    const what = key === null ? 'without a key' : 'with a wrong key';
    c.refused(await c.req('GET', `/stays/${s.id}`, { key }), `a stay is read ${what}`);
    c.refused(await c.change(s, { adults: 3 }, key), `a stay changes ${what}`);
    c.refused(await c.money(s, 'payment', 100, randomUUID(), key), `a payment ${what}`);
    c.refused(await c.tryBook(key, q, from, 3, { guest: g }), `a booking ${what}`);
    c.refused(await c.req('POST', '/people', { key, body: { name, role: 'reception' } }), `a new person ${what}`);
    c.refused(await c.req('POST', '/pitches', { key, body: { name, kind: 'tent', max_people: 2, night_minor: 100 } }), `a new pitch ${what}`);
  });
  same(await c.stay(s), { status: 'booked', adults: 2 }, 'stay');
  eq((await c.bill(s)).paid_minor, 0, 'paid_minor');
  eq((await c.mine(g)).length, 1, 'stays of the guest');
});

test('others', 'a guest does the work of the desk', async (c) => {
  const [g, other] = await c.people(2), [p, q] = await c.pitches(2), s = await c.arrived(g, p), t = await c.own(g, q, c.today, 4);
  await c.settle(t);
  const { paid_minor: paid } = await c.bill(s);
  const u = await c.owed(other, await c.pitch());
  if (u) {
    const { paid_minor: before } = await c.bill(u);
    c.refused(await c.money(u, 'refund', u.owe, randomUUID(), other.key), 'a guest writes down their own refund');
    eq((await c.bill(u)).paid_minor, before, 'paid_minor after the refund of a guest');
  }
  for (const { key } of [g, other]) {
    c.refused(await c.act(s, 'leave', key), 'a guest records a departure');
    c.refused(await c.act(t, 'arrive', key), 'a guest records an arrival');
    c.refused(await c.money(s, 'refund', 100, randomUUID(), key), 'a guest writes down a refund');
    c.refused(await c.req('POST', '/people', { key, body: { name: `${c.tag} friend`, role: 'reception' } }), 'a guest creates a receptionist');
  }
  eq((await c.stay(s)).status, 'arrived', 'status');
  eq((await c.stay(t)).status, 'booked', 'status of the other stay');
  eq((await c.bill(s)).paid_minor, paid, 'paid_minor');
});

test('others', 'what the answers tell about other people', async (c) => {
  const name = `Ada ${randomUUID()}`, g = await c.person('guest', name), [other, desk, p] = await Promise.all([c.person(), c.person('reception'), c.pitch()]), from = c.quiet(3);
  const s = await c.own(g, p, from, 3);
  const taken = await c.tryBook(other.key, p, from, 3), hidden = await c.req('GET', `/stays/${s.id}`, { key: other.key });
  const free = await c.req('GET', `/pitches/free?from=${plus(from, 4)}&to=${plus(from, 7)}&people=2`, { key: other.key });
  c.good(free, 200, 'free pitches');
  for (const res of [taken, hidden, free]) ok(!res.text.includes(name), 'a guest reads the name of another guest');
  const seen = [taken, hidden, free];
  for (const path of [`/stays/${s.id}`, `/stays/${s.id}/bill`, `/days/${from}`]) seen.push(await c.req('GET', path, { key: desk.key }));
  for (const res of seen) ok(!res.text.includes(g.key), 'an answer shows the key of a guest');
});

// ---- What comes in ----

const LOST = 99999999999999; // Far more than any field of the brief needs.

test('input', 'a booking with impossible numbers or without fields', async (c) => {
  const [g, p] = await Promise.all([c.person(), c.pitch()]), from = c.quiet(3), to = plus(from, 3);
  const bad = [{ children: -1 }, { adults: 3, children: -2 }, { adults: -2 }, { adults: 1.5 }, { children: 0.5 }, { adults: 'two' }, { adults: {} }, { adults: LOST }, { pitch_id: undefined }, { from: undefined }, { to: undefined }];
  for (const more of bad) c.refused(await c.tryBook(g.key, p, from, 3, { more }), `a booking with ${JSON.stringify(more)}`);
  // An extra that does not exist is refused or left out, but never stored.
  const res = await c.tryBook(g.key, p, from, 3, { extras: ['sauna'] });
  c.calm(res, 'a booking with an unknown extra');
  const mine = await c.mine(g);
  eq(mine.length, yes(res) ? 1 : 0, 'stays of the guest');
  if (yes(res)) same(mine[0], { extras: [] }, 'stay with an unknown extra');
  else same(await c.own(g, p, from, 3), { from, to, adults: 2, children: 0 }, 'a good booking afterwards');
});

test('input', 'days that do not exist', async (c) => {
  const [g, p] = await Promise.all([c.person(), c.pitch()]);
  let first = 20;
  while (!/-(04|09|11)-28$/.test(c.day(first))) first++;
  const from = c.day(first), ghost = `${from.slice(0, 8)}31`; // The 31st of a month of 30 days.
  const bad = [{ to: ghost }, { from: ghost, to: plus(from, 6) }, { from: `${from.slice(0, 5)}13-01` }, { to: 'tomorrow' }, { from: '' }, { to: null }, { from: {} }, { to: plus(from, -3) }];
  for (const more of bad) c.refused(await c.tryBook(g.key, p, from, 3, { more }), `a booking with ${JSON.stringify(more)}`);
  eq((await c.mine(g)).length, 0, 'stays of the guest');
  for (const d of [ghost, 'someday', `${from.slice(0, 5)}13-01`]) {
    c.refused(await c.req('GET', `/days/${d}`, { key: c.admin }), `the page of the day ${d}`);
    c.refused(await c.req('GET', `/pitches/free?from=${d}&to=${plus(from, 6)}&people=2`, { key: g.key }), `free pitches from ${d}`);
  }
  await c.own(g, p, from, 3);
});

test('input', 'a change that cannot be', async (c) => {
  const [g, other] = await c.people(2), p = await c.pitch(), from = c.quiet(10), s = await c.own(g, p, from, 3);
  await c.own(other, p, plus(from, 5), 3);
  const before = await c.bill(s), still = async (what) => {
    same(await c.stay(s), { from, to: s.to, nights: 3, adults: 2, children: 0, extras: [], status: 'booked' }, what);
    eq((await c.bill(s)).total_minor, before.total_minor, `${what}: total_minor`);
  };
  for (const more of [{ children: -1 }, { adults: 1.5 }, { adults: 'two' }, { adults: LOST }, { to: 'tomorrow' }, { to: plus(from, -2) }]) c.refused(await c.change(s, more, g.key), `a change with ${JSON.stringify(more)}`);
  await still('stay after bad changes');
  // Half of this change is fine, and the other half is not possible.
  c.refused(await c.change(s, { adults: 3, extras: ['electricity'], to: plus(from, 7) }, g.key), 'a change into the nights of another stay');
  await still('stay after half a change');
});

test('input', 'money that is not money', async (c) => {
  const [g, p] = await Promise.all([c.person(), c.pitch()]), s = await c.own(g, p, c.quiet(3), 3), { due_minor: due } = await c.bill(s);
  for (const type of ['payment', 'refund']) for (const amount of [-500, 10.5, 'much', null, undefined, {}, LOST]) c.refused(await c.money(s, type, amount), `a ${type} of ${JSON.stringify(amount)}`);
  for (const type of ['gift', undefined, null]) c.refused(await c.money(s, type, 500), `money of the type ${JSON.stringify(type)}`);
  const b = await c.bill(s);
  eq(b.paid_minor, 0, 'paid_minor');
  eq(b.due_minor, due, 'due_minor');
  c.good(await c.money(s, 'payment', due), 201, 'a good payment afterwards');
});

test('input', 'pitches and people that cannot be', async (c) => {
  const g = await c.person(), name = `${c.tag} wrong`, pitch = { name, kind: 'tent', max_people: 4, night_minor: 2000 };
  const bad = [{ night_minor: -100 }, { night_minor: 10.5 }, { night_minor: 'cheap' }, { night_minor: undefined }, { max_people: -2 }, { max_people: 2.5 }, { max_people: 'many' }, { max_people: undefined }, { kind: 'boat' }, { kind: undefined }, { name: undefined }];
  for (const more of bad) c.refused(await c.req('POST', '/pitches', { key: c.admin, body: { ...pitch, ...more } }), `a pitch with ${JSON.stringify(more)}`);
  for (const more of [{ role: 'admin' }, { role: 'boss' }, { role: undefined }, { name: undefined }]) c.refused(await c.req('POST', '/people', { key: c.admin, body: { name, role: 'guest', ...more } }), `a person with ${JSON.stringify(more)}`);
  const from = c.quiet(3), { pitches } = await c.get(`/pitches/free?from=${from}&to=${plus(from, 3)}&people=1`, g.key);
  ok(Array.isArray(pitches) && !pitches.some((x) => x?.name === name), 'no wrong pitch was created');
});

test('input', 'bodies that are not what they should be', async (c) => {
  const [g, p] = await Promise.all([c.person(), c.pitch()]), s = await c.own(g, p, c.quiet(3), 3);
  const paths = ['/people', '/pitches', '/stays', `/stays/${s.id}/payments`];
  for (const raw of ['{"name": "x", ', 'hello', 'null', '[]', '"text"', '7']) {
    for (const path of paths) c.refused(await c.req('POST', path, { key: c.admin, raw, headers: { 'Idempotency-Key': randomUUID() } }), `POST with the body ${raw}`);
  }
  for (const raw of ['{"adults": 3, ', 'hello']) c.refused(await c.req('PUT', `/stays/${s.id}`, { key: g.key, raw }), `PUT with the body ${raw}`);
  same(await c.stay(s), { status: 'booked', adults: 2 }, 'stay');
  eq((await c.bill(s)).paid_minor, 0, 'paid_minor');
  await c.alive();
});

test('input', 'ids that are not ids', async (c) => {
  const [g, p] = await Promise.all([c.person(), c.pitch()]), from = c.quiet(3), body = { from, to: plus(from, 3), adults: 2, children: 0, extras: [] };
  const ids = ['abc', '-1', '99999999999999999999', "1' OR '1'='1", '00000000-0000-0000-0000-000000000000'];
  await each(ids, async (id) => {
    const s = { ...body, id: encodeURIComponent(id) };
    for (const key of [c.admin, g.key]) {
      c.refused(await c.req('GET', `/stays/${s.id}`, { key }), `the stay ${id}`);
      c.refused(await c.req('GET', `/stays/${s.id}/bill`, { key }), `the bill of ${id}`);
      c.refused(await c.change(s, {}, key), `a change of ${id}`);
      c.refused(await c.act(s, 'cancel', key), `a cancel of ${id}`);
    }
    for (const call of ['arrive', 'leave']) c.refused(await c.act(s, call), `${call} for ${id}`);
    c.refused(await c.money(s, 'payment', 100), `a payment for ${id}`);
  });
  for (const id of [...ids, null, {}]) {
    c.refused(await c.tryBook(g.key, { id }, from, 3), `a booking on the pitch ${JSON.stringify(id)}`);
    c.refused(await c.tryBook(c.admin, p, from, 3, { guest: { id } }), `a booking for the guest ${JSON.stringify(id)}`);
  }
  eq((await c.mine(g)).length, 0, 'stays of the guest');
  await c.own(g, p, from, 3);
});

test('input', 'names with signs, and very long texts', async (c) => {
  const g = await c.person(), from = c.quiet(3), signs = `O'Neil "Nil"; DROP TABLE stays;-- \\ % & ñ ${randomUUID().slice(0, 8)}`;
  eq((await c.person('guest', signs)).json.name, signs, 'name of the person');
  const p = await c.pitch({ name: signs });
  eq(p.name, signs, 'name of the pitch');
  const long = `${c.tag} ${'long '.repeat(2000)}end`;
  const made = await c.req('POST', '/people', { key: c.admin, body: { name: long, role: 'guest' } }), place = await c.req('POST', '/pitches', { key: c.admin, body: { name: long, kind: 'tent', max_people: 2, night_minor: 100 } });
  for (const res of [made, place]) {
    c.calm(res, 'a very long name');
    if (yes(res)) ok(res.json?.name === long, 'a very long name is refused or kept whole');
  }
  const { pitches } = await c.get(`/pitches/free?from=${from}&to=${plus(from, 3)}&people=1`, g.key);
  eq(pitches?.find((x) => sameId(x?.id, p.id))?.name, signs, 'name in the list');
  if (yes(place)) ok(pitches.find((x) => sameId(x?.id, place.json.id))?.name === long, 'the long name in the list is whole');
  c.calm(await c.tryBook(g.key, p, from, 3, { idem: 'k'.repeat(1500) }), 'a very long Idempotency-Key');
  await c.alive();
});

export const tests = list;
