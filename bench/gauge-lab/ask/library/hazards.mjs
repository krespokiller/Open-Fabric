// The second exam of the loans of a library: what nobody writes in a brief and any sound service in production does.
// It asks for no rule by itself. Where full.md leaves freedom, every sound answer passes, and what counts is the state at the
// end, read by the API. A charge is compared with what the service itself says that the loan costs, never with a number of ours.
// The library day only moves forward and all the tests share it, so each test finds the open day and goes on from there.
import { randomBytes, randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

const DAY = 86400000;
const plus = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const range = (n) => Array.from({ length: n }, (_, i) => i);
const list = (v, what) => { if (!Array.isArray(v)) fail(`${what} must be a list`); return v; };
const atOnce = (calls) => Promise.all(calls);
const sorted = (ids) => ids.map(String).sort().join();

// A library with an open day, a librarian, and short words for the calls.
async function library(c) {
  const admin = c.adminKey;
  const tag = randomUUID().replaceAll('-', '').slice(0, 12);
  let n = 0;
  const call = (method, path, key, body, headers) => c.req(method, path, { key, body, headers });
  const works = (res, status, what) => { c.expectStatus(res, status, what); return res.json ?? {}; };
  const refused = (res, what) => { if (res.status < 400 || res.status > 499) fail(`${what}: expected a refusal (4xx), got HTTP ${res.status}`); };
  // A call may work or be refused, but the service does not break. 503 is a service that asks to try again.
  const sane = (all, what) => { for (const r of [all].flat()) if (r.status >= 500 && r.status !== 503) fail(`${what}: the service broke with HTTP ${r.status}`); return all; };
  const done = (all) => all.filter((r) => r.status >= 200 && r.status < 300);
  const L = { admin, tag, call, works, refused, sane, done, raw: c.req, today: null };

  L.person = async (body) => {
    const j = works(await call('POST', '/people', admin, { name: `Person ${tag} ${++n}`, ...body }), 201, 'POST /people');
    ok(typeof j.api_key === 'string' && j.api_key !== '', 'POST /people: "api_key" is missing');
    return { ...j, key: j.api_key };
  };
  L.librarian = () => L.person({ role: 'librarian' });
  L.adult = () => L.person({ role: 'member', kind: 'adult', guardian_id: null });
  L.child = async (guardian) => L.person({ role: 'member', kind: 'child', guardian_id: guardian.id });
  L.adults = async (many) => { const all = []; for (let i = 0; i < many; i++) all.push(await L.adult()); return all; };
  L.title = async (body = {}) => {
    const j = works(await call('POST', '/titles', L.desk.key, { name: `Title ${tag} ${++n}`, author: `Author ${tag}`, for_children: true, price_minor: 900, copies: 1, ...body }), 201, 'POST /titles');
    list(j.copies, 'POST /titles: "copies"');
    return j;
  };
  L.search = async (text, key = L.desk.key) => list(works(await call('GET', `/titles?search=${encodeURIComponent(text)}`, key), 200, 'GET /titles').titles, 'GET /titles: "titles"');
  L.see = async (title) => (await L.search(title.name)).find((t) => sameId(t.id, title.id)) ?? fail('GET /titles: a title is missing');

  L.tryLend = (member, copy, key = L.desk.key) => call('POST', '/loans', key, { member_id: member.id, copy_id: copy.id });
  L.lend = async (member, title, i = 0) => works(await L.tryLend(member, title.copies[i]), 201, 'POST /loans');
  L.tryRenew = (loan, key = L.desk.key) => call('POST', `/loans/${loan.id}/renew`, key, {});
  L.tryClose = (loan, outcome = 'returned', key = undefined) => call('POST', `/loans/${loan.id}/close`, key ?? (outcome === 'lost' ? admin : L.desk.key), { outcome });
  L.close = async (loan, outcome) => works(await L.tryClose(loan, outcome), 200, 'POST /loans/{id}/close');
  L.tryReserve = (member, title) => call('POST', '/reservations', member.key, { title_id: title.id });
  L.reserve = async (member, title) => works(await L.tryReserve(member, title), 201, 'POST /reservations');
  L.tryCancel = (reservation, key = L.desk.key) => call('POST', `/reservations/${reservation.id}/cancel`, key, {});
  L.tryPay = (member, amount, idem = randomUUID(), key = L.desk.key) => call('POST', `/people/${member.id}/payments`, key, { amount_minor: amount }, { 'Idempotency-Key': idem });
  L.pay = async (member, amount, idem) => works(await L.tryPay(member, amount, idem), 201, 'POST /people/{id}/payments');

  L.get = async (person, key = admin) => works(await call('GET', `/people/${person.id}`, key), 200, 'GET /people/{id}');
  L.owed = async (member) => intField(await L.get(member), 'owed_minor', 'GET /people/{id}');
  L.activity = async (member, key = member.key) => {
    const j = works(await call('GET', `/people/${member.id}/activity`, key), 200, 'GET /people/{id}/activity');
    return { loans: list(j.loans, 'activity: "loans"'), reservations: list(j.reservations, 'activity: "reservations"') };
  };
  L.loan = async (member, loan) => (await L.activity(member)).loans.find((l) => sameId(l.id, loan.id)) ?? fail('activity: a loan is missing');
  L.reservation = async (member, reservation) => (await L.activity(member)).reservations.find((r) => sameId(r.id, reservation.id)) ?? fail('activity: a reservation is missing');
  L.report = async (month = L.today.slice(0, 7)) => {
    const j = works(await call('GET', `/reports/month?month=${month}`, admin), 200, 'GET /reports/month');
    return { loans: intField(j, 'loans', 'report'), charged: intField(j, 'charged_minor', 'report'), paid: intField(j, 'paid_minor', 'report') };
  };

  L.open = async (day) => { works(await call('POST', '/day', admin, { day }), 200, 'POST /day'); L.today = day; };
  // The open day is the one that a new loan gets.
  L.dayNow = async () => (await L.lend(await L.adult(), await L.title())).lent_on;

  // A title whose only copy is on loan to somebody else.
  L.takenTitle = async (body) => { const t = await L.title(body); const holder = await L.adult(); return { t, holder, loan: await L.lend(holder, t) }; };
  // A title whose only copy is held for the first of these members, while the others wait in their order.
  L.heldTitle = async (members) => {
    const { t, holder, loan } = await L.takenTitle(); const r = [];
    for (const m of members) r.push(await L.reserve(m, t));
    await L.close(loan);
    r[0] = await L.reservation(members[0], r[0]);
    eq(r[0].status, 'ready', 'status of the first reservation when the copy comes back');
    return { t, holder, loan, r };
  };
  // A member who owes something for a copy that was lost.
  L.debtor = async () => {
    const m = await L.adult(); await L.close(await L.lend(m, await L.title()), 'lost');
    const debt = await L.owed(m); ok(debt >= 200, 'a lost copy must leave a debt');
    return { m, debt };
  };

  // The books of a title agree: each copy is with one loan, with one reservation, on the shelf or lost, and no copy is on the
  // shelf while somebody waits for it. `members` are all those who have to do with the title.
  L.agree = async (title, members) => {
    const { copies } = await L.see(title); const open = [], ready = [], waits = [];
    for (const m of members) {
      const a = await L.activity(m);
      const mine = a.loans.filter((l) => l.status === 'open');
      eq((await L.get(m)).open_loans, mine.length, 'open_loans of a member and the loans in the activity');
      open.push(...mine.filter((l) => sameId(l.title_id, title.id)));
      for (const r of a.reservations) if (sameId(r.title_id, title.id)) (r.status === 'ready' ? ready : r.status === 'waiting' ? waits : []).push(r);
    }
    const are = (status) => copies.filter((x) => x.status === status);
    eq(sorted(open.map((l) => l.copy_id)), sorted(are('lent').map((x) => x.id)), 'copies of the open loans, and copies that are lent');
    eq(sorted(ready.map((r) => r.copy_id)), sorted(are('held').map((x) => x.id)), 'copies of the ready reservations, and copies that are held');
    if (are('available').length && waits.length) fail('a copy is on the shelf while a member waits for the title');
    return { copies, open, ready, waits, count: (status) => are(status).length };
  };

  L.desk = await L.librarian();
  // The day of a new loan is the day that is open. Without an open day a loan is refused.
  const probe = await L.tryLend(await L.adult(), (await L.title()).copies[0]);
  if (probe.status === 201) { L.today = probe.json?.lent_on; ok(/^\d{4}-\d\d-\d\d$/.test(L.today), 'POST /loans: "lent_on" must be a day'); await L.open(plus(L.today, 1)); } else await L.open('2031-01-01');
  return L;
}

export const tests = [];
const test = (kind, name, fn) => tests.push({ id: `h${String(tests.length + 1).padStart(2, '0')}`, name, kind, timeoutMs: 180000, fn: async (c) => fn(await library(c)) });

// ---- calls at the same moment ----

test('together', 'several copies of a title come back at the same moment while members wait', async (L) => {
  for (let round = 0; round < 3; round++) {
    const holders = await L.adults(6), waiters = await L.adults(4); const t = await L.title({ copies: 6 });
    const loans = []; for (const [i, m] of holders.entries()) loans.push(await L.lend(m, t, i));
    for (const m of waiters) await L.reserve(m, t);
    const back = L.done(L.sane(await atOnce(loans.map((l) => L.tryClose(l))), 'closing loans at the same moment')).length;
    ok(back >= 1, 'at least one of the copies must come back');
    const now = await L.agree(t, [...holders, ...waiters]);
    eq(now.ready.length, Math.min(back, 4), 'members who got a copy'); eq(now.count('available'), Math.max(0, back - 4), 'copies on the shelf');
  }
});

test('together', 'a ready reservation is cancelled many times at the same moment and the copy goes to one member', async (L) => {
  for (let round = 0; round < 3; round++) {
    const m = await L.adults(4); const { t, r, holder } = await L.heldTitle(m);
    const all = L.sane(await atOnce(range(8).map((i) => L.tryCancel(r[0], i % 2 ? m[0].key : L.desk.key))), 'cancelling at the same moment');
    ok(L.done(all).length >= 1, 'the reservation must be cancelled');
    const now = await L.agree(t, [holder, ...m]);
    eq((await L.reservation(m[0], r[0])).status, 'cancelled', 'status of the reservation'); eq(now.ready.length, 1, 'members who have the copy at the desk'); eq(now.waits.length, 2, 'members who still wait');
  }
});

test('together', 'a held copy is collected and its reservation cancelled at the same moment', async (L) => {
  for (let round = 0; round < 5; round++) {
    const m = await L.adults(2); const { t, r, holder } = await L.heldTitle(m);
    const cancels = (i) => (i + round) % 2;
    const all = L.sane(await atOnce(range(6).map((i) => (cancels(i) ? L.tryCancel(r[0], m[0].key) : L.tryLend(m[0], t.copies[0])))), 'collecting and cancelling at the same moment');
    const now = await L.agree(t, [holder, ...m]); const { status } = await L.reservation(m[0], r[0]);
    eq(now.open.length + now.ready.length, 1, 'members who have the only copy');
    if (now.open.length) eq(status, 'collected', 'status of the reservation of the member who has the copy');
    else eq(status, L.done(all.filter((_, i) => cancels(i))).length ? 'cancelled' : 'ready', 'status of the reservation of the member who does not have the copy');
  }
});

test('together', 'a copy comes back at the moment when members reserve the title', async (L) => {
  for (let round = 0; round < 5; round++) {
    const m = await L.adults(7); const { t, loan, holder } = await L.takenTitle();
    const calls = m.map((x) => () => L.tryReserve(x, t)); calls.splice(round % 4, 0, () => L.tryClose(loan));
    const all = L.sane(await atOnce(calls.map((go) => go())), 'reserving and closing at the same moment');
    const now = await L.agree(t, [holder, ...m]);
    eq(now.ready.length + now.waits.length, L.done(all).length - (now.open.length ? 0 : 1), 'reservations that were made');
  }
});

test('together', 'a loan is closed as lost many times at the same moment and is charged once', async (L) => {
  for (let round = 0; round < 3; round++) {
    const m = await L.adult(); const t = await L.title({ price_minor: 700 + round }); const l = await L.lend(m, t); const before = await L.report();
    const all = L.sane(await atOnce(range(8).map(() => L.tryClose(l, 'lost'))), 'closing as lost at the same moment');
    ok(L.done(all).length >= 1, 'the loan must be closed');
    const now = await L.loan(m, l); eq(now.status, 'lost', 'status'); eq(await L.owed(m), now.charge_minor, 'owed_minor and the charge of the only loan');
    eq((await L.report()).charged - before.charged, now.charge_minor, 'charged_minor of the month');
  }
});

test('together', 'a lost copy turns up and is given back once', async (L) => {
  for (let round = 0; round < 3; round++) {
    const m = await L.adults(3); const t = await L.title({ price_minor: 800 }); const l = await L.lend(m[0], t);
    await L.close(l, 'lost'); const lost = await L.loan(m[0], l);
    for (const x of m.slice(1)) await L.reserve(x, t);
    const owed = await L.owed(m[0]); const before = await L.report();
    L.sane(await atOnce(range(8).map(() => L.tryClose(l))), 'closing a lost loan as returned at the same moment');
    const more = (await L.loan(m[0], l)).charge_minor - lost.charge_minor;
    eq(await L.owed(m[0]) - owed, more, 'what owed_minor changed, and what the charge of the loan changed'); eq((await L.report()).charged - before.charged, more, 'charged_minor of the month');
    ok((await L.agree(t, m)).ready.length <= 1, 'one copy is for one member');
  }
});

test('together', 'closes and payments of one member at the same moment all count', async (L) => {
  for (let round = 0; round < 3; round++) {
    const m = await L.adult(); const loans = [];
    for (let i = 0; i < 5; i++) loans.push(await L.lend(m, await L.title({ price_minor: 110 + 20 * i })));
    await L.close(loans[0], 'lost'); await L.close(loans[1], 'lost');
    const debt = await L.owed(m); ok(debt >= 50, 'lost copies must leave a debt'); const before = await L.report();
    const closes = loans.slice(2).map((l) => () => L.tryClose(l, 'lost')), pays = range(5).map(() => () => L.tryPay(m, 10));
    const all = L.sane(await atOnce([pays[0], closes[0], pays[1], closes[1], pays[2], closes[2], pays[3], pays[4]].map((go) => go())), 'closing and paying at the same moment');
    const paid = 10 * all.filter((r) => r.status === 201).length;
    const charged = (await L.activity(m)).loans.filter((l) => l.status === 'lost' && loans.slice(2).some((x) => sameId(x.id, l.id))).reduce((sum, l) => sum + l.charge_minor, 0);
    eq(await L.owed(m), debt + charged - paid, 'owed_minor after the charges and the payments');
    const after = await L.report(); eq(after.charged - before.charged, charged, 'charged_minor of the month'); eq(after.paid - before.paid, paid, 'paid_minor of the month');
  }
});

test('together', 'the same day is opened many times at the same moment and a reservation expires once', async (L) => {
  for (let round = 0; round < 3; round++) {
    const m = await L.adults(3), other = await L.adult(); const { t, r, holder } = await L.heldTitle(m);
    const day = plus(r[0].collect_by, 1);
    const all = L.sane(await atOnce(range(8).map(() => L.call('POST', '/day', L.admin, { day }))), 'opening a day at the same moment');
    ok(L.done(all).length >= 1, 'the day must be open'); L.today = day;
    const now = await L.agree(t, [holder, ...m]);
    eq((await L.reservation(m[0], r[0])).status, 'expired', 'status of the reservation'); ok(now.ready.length <= 1, 'one copy is for one member');
    // What it costs when only one call opens the day.
    const alone = await L.heldTitle([other]); await L.open(plus(alone.r[0].collect_by, 1));
    eq(await L.owed(m[0]), await L.owed(other), 'what an expired reservation costs');
  }
});

test('together', 'several days are opened at the same moment and the library does not go back', async (L) => {
  for (let round = 0; round < 4; round++) {
    const days = range(8).map((i) => plus(L.today, 8 - i));
    const all = L.sane(await atOnce(days.map((day) => L.call('POST', '/day', L.admin, { day }))), 'opening days at the same moment');
    const opened = days.filter((_, i) => all[i].status === 200).sort(); ok(opened.length >= 1, 'one of the days must be open');
    const now = await L.dayNow(); L.today = opened.at(-1);
    eq(now, L.today, 'the open day, and the last of the days that were opened');
  }
});

test('together', 'a loan is renewed and closed at the same moment and does not open again', async (L) => {
  for (let round = 0; round < 5; round++) {
    const m = await L.adult(); const t = await L.title(); const l = await L.lend(m, t);
    const all = L.sane(await atOnce(range(8).map((i) => (i % 4 === 2 ? L.tryClose(l) : L.tryRenew(l, m.key)))), 'renewing and closing at the same moment');
    const closed = L.done([all[2], all[6]]).length; const now = await L.loan(m, l);
    if (closed) eq(now.status, 'returned', 'status of a loan that was closed');
    eq((await L.agree(t, [m])).open.length, closed ? 0 : 1, 'open loans of the title');
  }
});

// ---- the same call again ----

test('again', 'the same loan is sent again and is one loan', async (L) => {
  for (const together of [false, true, true, true]) {
    const m = await L.adult(); const t = await L.title({ copies: 2 }); const before = await L.report();
    const send = () => L.tryLend(m, t.copies[0]);
    const all = together ? await atOnce(range(8).map(send)) : [await send(), await send(), await send()];
    ok(L.done(L.sane(all, 'the same loan again')).length >= 1, 'the loan must be made');
    eq((await L.activity(m)).loans.length, 1, 'loans of the member'); eq((await L.agree(t, [m])).count('available'), 1, 'copies on the shelf');
    eq((await L.report()).loans - before.loans, 1, 'loans of the month');
  }
});

test('again', 'a payment of the whole debt is sent again and gets the same answer', async (L) => {
  const { m, debt } = await L.debtor(); const key = randomUUID();
  eq((await L.pay(m, debt, key)).owed_minor, 0, 'owed_minor after paying all');
  for (let i = 0; i < 2; i++) eq((await L.pay(m, debt, key)).owed_minor, 0, 'owed_minor in the answer to the same payment');
  for (let round = 0; round < 2; round++) {
    const one = await L.debtor(); const same = randomUUID(); const before = await L.report();
    const all = L.sane(await atOnce(range(6).map(() => L.tryPay(one.m, one.debt, same))), 'the same payment at the same moment');
    ok(L.done(all).length >= 1, 'the payment must work'); eq((await L.pay(one.m, one.debt, same)).owed_minor, 0, 'owed_minor in the answer to the same payment');
    eq(await L.owed(one.m), 0, 'owed_minor'); eq((await L.report()).paid - before.paid, one.debt, 'paid_minor of the month');
  }
});

test('again', 'the cancel of a ready reservation is sent again and nobody loses a place', async (L) => {
  const m = await L.adults(3); const { t, r, holder } = await L.heldTitle(m);
  L.works(await L.tryCancel(r[0], m[0].key), 200, 'POST /reservations/{id}/cancel');
  const first = await L.agree(t, [holder, ...m]);
  const check = async () => {
    const now = await L.agree(t, [holder, ...m]);
    eq(sorted(now.ready.map((x) => x.id)), sorted(first.ready.map((x) => x.id)), 'ready reservations'); eq(sorted(now.waits.map((x) => x.id)), sorted(first.waits.map((x) => x.id)), 'waiting reservations');
    eq(await L.owed(m[0]), 0, 'owed_minor');
  };
  for (let i = 0; i < 2; i++) L.sane(await L.tryCancel(r[0], m[0].key), 'the same cancel again');
  await check();
  L.sane(await atOnce(range(6).map(() => L.tryCancel(r[0], m[0].key))), 'the same cancel again'); await check();
});

test('again', 'a return is sent again when the copy is already with somebody else', async (L) => {
  const m = await L.adults(2); const { t, holder, loan } = await L.takenTitle();
  await L.close(loan); const l = await L.lend(m[0], t); await L.reserve(m[1], t);
  const check = async () => { const now = await L.agree(t, [holder, ...m]); eq(sorted(now.open.map((x) => x.id)), String(l.id), 'the open loan of the copy'); eq(now.waits.length, 1, 'members who wait'); };
  for (let i = 0; i < 2; i++) L.sane(await L.tryClose(loan), 'the same return again');
  await check();
  L.sane(await atOnce(range(6).map(() => L.tryClose(loan))), 'the same return again'); await check();
});

// ---- what belongs to others ----

test('others', 'a wrong key opens nothing', async (L) => {
  const m = await L.adult(); const t = await L.title();
  const wrong = [randomUUID(), `${m.key}x`, `${L.desk.key}x`, `${L.admin}x`, m.key.slice(0, -1), L.desk.key.slice(0, -1), String(m.id), 'undefined', 'null', "' OR '1'='1"];
  for (const key of wrong) {
    L.refused(await L.call('GET', `/people/${m.id}`, key), 'GET /people/{id} with a wrong key');
    L.refused(await L.call('GET', '/titles?search=x', key), 'GET /titles with a wrong key');
    L.refused(await L.tryLend(m, t.copies[0], key), 'POST /loans with a wrong key');
    L.refused(await L.call('POST', '/people', key, { name: 'Nobody', role: 'librarian' }), 'POST /people with a wrong key');
  }
  L.refused(await L.raw('GET', `/people/${m.id}`, { headers: { Authorization: 'Bearer' } }), 'GET /people/{id} with an empty key');
  eq((await L.get(m)).open_loans, 0, 'open_loans');
});

test('others', 'members do not reach the family of another, their guardian or the staff', async (L) => {
  const [g, h] = await L.adults(2); const child = await L.child(g), brother = await L.child(g), stranger = await L.child(h);
  const { t } = await L.takenTitle(), { t: other } = await L.takenTitle();
  const things = []; for (const p of [child, g]) things.push([p, await L.lend(p, await L.title()), await L.reserve(p, p === g ? other : t)]);
  for (const [p, loan, reservation] of things) {
    for (const who of p === g ? [child, h] : [h, brother, stranger]) {
      L.refused(await L.call('GET', `/people/${p.id}`, who.key), 'GET /people/{id} of somebody else'); L.refused(await L.call('GET', `/people/${p.id}/activity`, who.key), 'activity of somebody else');
      L.refused(await L.tryRenew(loan, who.key), 'renewing the loan of somebody else'); L.refused(await L.tryCancel(reservation, who.key), 'cancelling the reservation of somebody else');
    }
    eq((await L.loan(p, loan)).renewals, 0, 'renewals'); eq((await L.reservation(p, reservation)).status, 'waiting', 'status of the reservation');
  }
  L.refused(await L.call('GET', `/people/${L.desk.id}`, g.key), 'a member who asks for a librarian');
});

test('others', 'members do not do the work of the desk for themselves or for their children', async (L) => {
  const { m, debt } = await L.debtor(); const child = await L.child(m); const free = await L.title();
  for (const p of [m, child]) {
    const loan = await L.lend(p, await L.title());
    for (const outcome of ['returned', 'lost']) L.refused(await L.tryClose(loan, outcome, m.key), 'a member who closes a loan');
    L.refused(await L.tryLend(p, free.copies[0], m.key), 'a member who lends a copy');
    eq((await L.loan(p, loan)).status, 'open', 'status of the loan'); eq((await L.get(p)).open_loans, 1, 'open_loans');
  }
  L.refused(await L.tryPay(m, 100, randomUUID(), m.key), 'a member who writes a payment'); eq(await L.owed(m), debt, 'owed_minor');
});

test('others', 'what a member adds to a call does not touch another member or the rules', async (L) => {
  const [a, b, x] = await L.adults(3); const { t, holder } = await L.takenTitle();
  L.sane(await L.call('POST', '/reservations', a.key, { title_id: t.id, member_id: b.id, status: 'ready', copy_id: t.copies[0].id }), 'a reservation that names another member');
  eq((await L.activity(b)).reservations.length, 0, 'reservations of the member who was named'); eq((await L.agree(t, [holder, a, b])).ready.length, 0, 'ready reservations of a title on loan');
  const one = await L.lend(x, await L.title()), two = await L.lend(x, await L.title());
  const usual = L.works(await L.tryRenew(one, x.key), 200, 'POST /loans/{id}/renew');
  const res = L.sane(await L.call('POST', `/loans/${two.id}/renew`, x.key, { due_on: plus(L.today, 900), renewals: -5 }), 'a renewal with a day in it');
  const now = await L.loan(x, two); const renewed = res.status === 200;
  eq(now.due_on, renewed ? usual.due_on : two.due_on, 'due_on of the loan'); eq(now.renewals, renewed ? 1 : 0, 'renewals');
});

test('others', 'the key of a person is not shown again', async (L) => {
  const m = await L.adult(), child = await L.child(m); const { t } = await L.takenTitle(); const texts = [];
  const take = async (call) => { const r = await call; L.sane(r, 'a call'); texts.push(r.text); return r.json; };
  for (const p of [m, child]) {
    const loan = await take(L.tryLend(p, (await L.title()).copies[0])); await take(L.tryRenew(loan)); await take(L.tryReserve(p, t)); await take(L.tryClose(loan, 'lost')); await take(L.tryPay(p, 10));
    for (const key of [L.admin, L.desk.key, m.key]) { await take(L.call('GET', `/people/${p.id}`, key)); await take(L.call('GET', `/people/${p.id}/activity`, key)); }
  }
  await take(L.call('GET', `/people/${L.desk.id}`, L.admin)); await take(L.call('GET', `/titles?search=${L.tag}`, m.key));
  for (const text of texts) for (const p of [m, child, L.desk]) ok(!text.includes(p.key), 'an answer shows the key of a person');
});

test('others', 'a member sees only their own things in a list', async (L) => {
  const [a, b, x, y] = await L.adults(4); const t = await L.title({ copies: 2 });
  const loan = await L.lend(a, t, 0); await L.lend(b, t, 1); const reservation = await L.reserve(x, t); await L.reserve(y, t);
  const of = async (m) => { const { loans, reservations } = await L.activity(m); return `${sorted(loans.map((l) => l.id))}/${sorted(reservations.map((r) => r.id))}`; };
  eq(await of(a), `${loan.id}/`, 'loans and reservations of a member with a loan'); eq(await of(x), `/${reservation.id}`, 'loans and reservations of a member who waits');
  const { text } = await L.call('GET', `/titles?search=${encodeURIComponent(t.name)}`, y.key);
  for (const p of [a, b, x]) ok(!text.includes(p.name), 'the list of titles tells a member who has or wants a title');
});

// ---- what comes in ----

test('input', 'a body that cannot be read is refused and the service goes on', async (L) => {
  const { m, debt } = await L.debtor(); const { t, holder, loan } = await L.takenTitle();
  const paths = [['/people', L.admin], ['/titles', L.desk.key], ['/day', L.admin], ['/loans', L.desk.key], ['/reservations', m.key], [`/people/${m.id}/payments`, L.desk.key], [`/loans/${loan.id}/close`, L.desk.key]];
  for (const [path, key] of paths) for (const raw of ['{"name": "Ann", ', 'hello', '[]', 'null', '7']) L.refused(await L.raw('POST', path, { key, raw, headers: { 'Idempotency-Key': randomUUID() } }), `a body that is ${raw}`);
  eq(await L.owed(m), debt, 'owed_minor'); eq((await L.agree(t, [holder, m])).open.length, 1, 'open loans'); eq(await L.dayNow(), L.today, 'the open day');
});

test('input', 'a payment that is not a number of cents changes nothing', async (L) => {
  const { m, debt } = await L.debtor(); const before = await L.report();
  for (const amount of [-50, 10.5, '12abc', null, undefined, {}, 1e21]) { L.refused(await L.tryPay(m, amount), `a payment of ${JSON.stringify(amount)}`); eq(await L.owed(m), debt, 'owed_minor'); }
  eq((await L.report()).paid, before.paid, 'paid_minor of the month');
});

test('input', 'a title with numbers out of any sense is not made', async (L) => {
  const author = `Nobody ${L.tag}`; const send = (body) => L.call('POST', '/titles', L.desk.key, { name: `Odd ${L.tag}`, author, for_children: false, price_minor: 1800, copies: 2, ...body });
  for (const body of [{ price_minor: -1800 }, { price_minor: 12.5 }, { price_minor: 'cheap' }, { price_minor: undefined }, { price_minor: 1e21 }, { copies: -1 }, { copies: 1.5 }, { copies: 'two' }, { name: undefined }, { name: null }]) L.refused(await send(body), `a title with ${JSON.stringify(body)}`);
  eq((await L.search(author)).length, 0, 'titles that were refused');
  // A very high price is taken as it is or refused.
  const high = L.sane(await send({ price_minor: 3000000000 }), 'a title with a very high price');
  if (high.status === 201) eq((await L.search(author))[0]?.price_minor, 3000000000, 'price_minor'); else eq((await L.search(author)).length, 0, 'titles that were refused');
});

test('input', 'a person with an unknown role and a loan with an unknown outcome are refused', async (L) => {
  const g = await L.adult(); const { t, holder, loan } = await L.takenTitle();
  for (const body of [{ role: 'boss' }, { role: 'admin' }, { role: undefined }, { role: 'member', kind: 'robot', guardian_id: null }, { role: 'member', kind: 'child', guardian_id: 'nobody' }, { role: 'librarian', name: undefined }, { role: 'member', kind: 'adult', guardian_id: null, name: null }]) {
    L.refused(await L.call('POST', '/people', L.admin, { name: `Odd ${L.tag}`, ...body }), `a person with ${JSON.stringify(body)}`);
  }
  for (const outcome of ['burnt', 'open', {}]) L.refused(await L.call('POST', `/loans/${loan.id}/close`, L.admin, { outcome }), `closing a loan as ${JSON.stringify(outcome)}`);
  eq((await L.agree(t, [holder, g])).open.length, 1, 'open loans'); eq(await L.owed(holder), 0, 'owed_minor');
});

test('input', 'a day that does not exist is not opened', async (L) => {
  const year = Number(L.today.slice(0, 4)) + 1;
  for (const day of [`${year}-02-30`, `${year}-04-31`, `${year}-13-01`, `${year}-00-10`, '', null, undefined, {}, 'tomorrow']) {
    const res = await L.call('POST', '/day', L.admin, { day });
    if (res.status < 400) await L.call('POST', '/day', L.admin, { day: `${year + 1}-01-01` }); // back to a day that exists, for the tests that follow
    L.refused(res, `opening the day ${JSON.stringify(day)}`);
  }
  eq(await L.dayNow(), L.today, 'the open day');
  for (const month of [`${year}-13`, 'may', "' OR '1'='1"]) L.sane(await L.call('GET', `/reports/month?month=${encodeURIComponent(month)}`, L.admin), 'the report of a month that does not exist');
});

test('input', 'an id that is not an id is refused and changes nothing', async (L) => {
  const { m, debt } = await L.debtor(); const { t, holder } = await L.takenTitle(); const free = await L.title();
  const odd = ['abc', '0', '-1', '99999999999999999999999', randomUUID(), "1' OR '1'='1"];
  for (const id of odd.map(encodeURIComponent)) {
    for (const path of [`/people/${id}`, `/people/${id}/activity`]) L.refused(await L.call('GET', path, L.admin), 'GET of an id that nobody has');
    L.refused(await L.tryPay({ id }, 10), 'a payment of an id that nobody has'); L.refused(await L.tryRenew({ id }), 'renewing an id that nobody has');
    L.refused(await L.tryClose({ id }, 'returned'), 'closing an id that nobody has'); L.refused(await L.tryCancel({ id }), 'cancelling an id that nobody has');
  }
  for (const id of [...odd, null, undefined, {}, 1e30]) {
    L.refused(await L.tryLend({ id }, free.copies[0]), 'a loan to an id that nobody has'); L.refused(await L.tryLend(m, { id }), 'a loan of an id that no copy has'); L.refused(await L.tryReserve(m, { id }), 'a reservation of an id that no title has');
  }
  L.refused(await L.tryLend(L.desk, free.copies[0]), 'a loan to a librarian, who is not a member');
  eq((await L.agree(free, [m])).count('available'), 1, 'copies on the shelf'); eq((await L.agree(t, [holder, m])).waits.length, 0, 'reservations'); eq(await L.owed(m), debt, 'owed_minor');
});

test('input', 'quotes and signs of SQL come back as they went in', async (L) => {
  const odd = `O'Hara "Mike" ${L.tag}'; DROP TABLE people; -- 100% & ñ 李`;
  const p = await L.person({ role: 'member', kind: 'adult', guardian_id: null, name: odd });
  eq(p.name, odd, 'name in POST /people'); eq((await L.get(p)).name, odd, 'name in GET /people/{id}');
  const t = await L.title({ name: odd, author: `D'Arc ${L.tag}` }); eq(t.name, odd, 'name in POST /titles');
  for (const text of [odd, `D'Arc ${L.tag}`]) { const found = await L.search(text); eq(found.length, 1, 'titles found'); eq(found[0].name, odd, 'name in GET /titles'); eq(found[0].author, `D'Arc ${L.tag}`, 'author in GET /titles'); }
  await L.lend(p, t); eq((await L.agree(t, [p])).open.length, 1, 'open loans');
});

test('input', 'a very long text is refused or kept whole', async (L) => {
  const long = `${L.tag} ${randomBytes(10000).toString('hex')} end`;
  const person = L.sane(await L.call('POST', '/people', L.admin, { name: long, role: 'member', kind: 'adult', guardian_id: null }), 'a person with a very long name');
  if (person.status === 201) ok((await L.get(person.json)).name === long, 'the very long name of a person was cut'); else L.refused(person, 'a person with a very long name');
  const title = L.sane(await L.call('POST', '/titles', L.desk.key, { name: long, author: 'Long', for_children: false, price_minor: 100, copies: 1 }), 'a title with a very long name');
  const found = await L.search(L.tag);
  const kept = found.filter((t) => t.author === 'Long');
  if (title.status === 201) ok(kept.length === 1 && kept[0].name === long, 'the very long name of a title was cut'); else { L.refused(title, 'a title with a very long name'); eq(kept.length, 0, 'titles that were refused'); }
});
