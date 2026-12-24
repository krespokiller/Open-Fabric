// The exam of the loans of a library: black-box tests of the business rules of full.md.
// `rules` holds the ids of all the rules of rules.json that a service has to meet to pass the test.
// The library day only moves forward and all the tests share it, so each test finds the open day and goes on from there.
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { eq, fail, intField, isInt, ok, sameId } from '../../../suites/lib.mjs';

const DAY = 86400000;
const plus = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const range = (n) => Array.from({ length: n }, (_, i) => i);
const same = (a, b, what) => { if (!sameId(a, b)) fail(`${what}: expected ${a}, got ${b}`); };
const list = (v, what) => { if (!Array.isArray(v)) fail(`${what} must be a list`); return v; };
const hasFields = (o, fields, what) => { for (const f of fields) if (o?.[f] === undefined) fail(`${what}: field "${f}" is missing`); };
const PERSON = ['id', 'name', 'role', 'kind', 'guardian_id', 'open_loans', 'owed_minor'];
const TITLE = ['id', 'name', 'author', 'for_children', 'price_minor', 'copies', 'waiting'];
const LOAN = ['id', 'member_id', 'title_id', 'copy_id', 'status', 'lent_on', 'due_on', 'closed_on', 'renewals', 'charge_minor'];
const RESERVATION = ['id', 'member_id', 'title_id', 'status', 'reserved_on', 'copy_id', 'collect_by'];

// A library with an open day, a librarian, and short words for the calls.
async function library(c) {
  const admin = c.adminKey;
  const tag = randomUUID().replaceAll('-', '').slice(0, 12);
  let n = 0;
  const call = (method, path, key, body, headers) => c.req(method, path, { key, body, headers });
  const works = (res, status, what) => { c.expectStatus(res, status, what); return res.json ?? {}; };
  const refused = (res, what) => { if (res.status < 400 || res.status > 499) fail(`${what}: expected a refusal (4xx), got HTTP ${res.status}`); };
  const L = { admin, tag, call, works, refused, today: null };

  L.person = async (body) => {
    const j = works(await call('POST', '/people', admin, { name: `Person ${tag} ${++n}`, ...body }), 201, 'POST /people');
    ok(typeof j.api_key === 'string' && j.api_key !== '', 'POST /people: "api_key" is missing');
    return { ...j, key: j.api_key };
  };
  L.librarian = () => L.person({ role: 'librarian' });
  L.adult = () => L.person({ role: 'member', kind: 'adult', guardian_id: null });
  L.child = async (guardian) => L.person({ role: 'member', kind: 'child', guardian_id: (guardian ?? await L.adult()).id });
  L.adults = async (many) => { const all = []; for (let i = 0; i < many; i++) all.push(await L.adult()); return all; };
  L.title = async (body = {}) => {
    const j = works(await call('POST', '/titles', L.desk.key, { name: `Title ${tag} ${++n}`, author: `Author ${tag}`, for_children: false, price_minor: 50000, copies: 1, ...body }), 201, 'POST /titles');
    list(j.copies, 'POST /titles: "copies"');
    return j;
  };
  L.titles = async (many, body) => { const all = []; for (let i = 0; i < many; i++) all.push(await L.title(body)); return all; };
  L.search = async (text, key = L.desk.key) => list(works(await call('GET', `/titles?search=${encodeURIComponent(text)}`, key), 200, 'GET /titles').titles, 'GET /titles: "titles"');
  L.see = async (title, key) => (await L.search(title.name, key)).find((t) => sameId(t.id, title.id)) ?? fail('GET /titles: a title is missing');
  L.copyStatus = async (title, copy = title.copies[0]) => (await L.see(title)).copies.find((x) => sameId(x.id, copy.id))?.status;

  L.tryLend = (member, copy) => call('POST', '/loans', L.desk.key, { member_id: member.id, copy_id: copy.id });
  L.lend = async (member, title, i = 0) => works(await L.tryLend(member, title.copies[i]), 201, 'POST /loans');
  L.tryRenew = (loan, key = L.desk.key) => call('POST', `/loans/${loan.id}/renew`, key, {});
  L.renew = async (loan, key) => works(await L.tryRenew(loan, key), 200, 'POST /loans/{id}/renew');
  L.tryClose = (loan, outcome, key) => call('POST', `/loans/${loan.id}/close`, key ?? (outcome === 'lost' ? admin : L.desk.key), { outcome });
  L.close = async (loan, outcome = 'returned', key) => works(await L.tryClose(loan, outcome, key), 200, `closing a loan as ${outcome}`);
  L.tryReserve = (member, title) => call('POST', '/reservations', member.key, { title_id: title.id });
  L.reserve = async (member, title) => works(await L.tryReserve(member, title), 201, 'POST /reservations');
  L.tryCancel = (reservation, key = L.desk.key) => call('POST', `/reservations/${reservation.id}/cancel`, key, {});
  L.cancel = async (reservation, key) => works(await L.tryCancel(reservation, key), 200, 'POST /reservations/{id}/cancel');
  L.tryPay = (member, amount, idem = randomUUID()) => call('POST', `/people/${member.id}/payments`, L.desk.key, { amount_minor: amount }, { 'Idempotency-Key': idem });
  L.pay = async (member, amount, idem) => works(await L.tryPay(member, amount, idem), 201, 'POST /people/{id}/payments');

  L.get = async (person, key = admin) => works(await call('GET', `/people/${person.id}`, key), 200, 'GET /people/{id}');
  L.owed = async (member) => intField(await L.get(member), 'owed_minor', 'GET /people/{id}');
  L.activity = async (member, key = member.key) => {
    const j = works(await call('GET', `/people/${member.id}/activity`, key), 200, 'GET /people/{id}/activity');
    return { loans: list(j.loans, 'activity: "loans"'), reservations: list(j.reservations, 'activity: "reservations"') };
  };
  L.loan = async (member, loan) => (await L.activity(member)).loans.find((l) => sameId(l.id, loan.id)) ?? fail('activity: a loan is missing');
  L.reservation = async (member, reservation) => (await L.activity(member)).reservations.find((r) => sameId(r.id, reservation.id)) ?? fail('activity: a reservation is missing');
  L.report = async (month) => {
    const j = works(await call('GET', `/reports/month?month=${month}`, admin), 200, 'GET /reports/month');
    return { month: j.month, loans: intField(j, 'loans', 'report'), charged: intField(j, 'charged_minor', 'report'), paid: intField(j, 'paid_minor', 'report') };
  };

  L.open = async (day) => { eq(works(await call('POST', '/day', admin, { day }), 200, 'POST /day').day, day, 'POST /day: day'); L.today = day; };
  L.later = (days = 1) => L.open(plus(L.today, days));
  L.newMonth = () => L.open(`${plus(`${L.today.slice(0, 7)}-01`, 31).slice(0, 7)}-01`);

  // Members with a debt, built so that it is there whatever the service charges for each thing.
  L.debts = async (members) => {
    const taken = [];
    for (const m of members) taken.push(await L.lend(m, await L.title({ price_minor: 2000 })));
    await L.open(plus(taken[0].due_on, 60));
    for (const l of taken) await L.close(l, 'lost');
    const poor = [];
    for (const m of members) if (await L.owed(m) < 600) poor.push(m);
    if (poor.length) {
      const more = [];
      for (const m of poor) more.push(await L.lend(m, await L.title()));
      await L.open(plus(more[0].due_on, 60));
      for (const l of more) await L.close(l);
    }
    const sums = [];
    for (const m of members) sums.push(await L.owed(m));
    ok(sums.every((x) => x >= 300), 'late and lost copies must leave a debt');
    return sums;
  };
  L.debt = async (member) => (await L.debts([member]))[0];

  // A title whose only copy is on loan to somebody else.
  L.takenTitle = async (body) => { const t = await L.title(body); const holder = await L.adult(); return { t, holder, loan: await L.lend(holder, t) }; };

  L.desk = await L.librarian();
  // The day of a new loan is the day that is open. Without an open day a loan is refused.
  const probe = await L.tryLend(await L.adult(), (await L.title()).copies[0]);
  if (probe.status === 201) { L.today = probe.json?.lent_on; ok(/^\d{4}-\d\d-\d\d$/.test(L.today), 'POST /loans: "lent_on" must be a day'); await L.later(); } else await L.open('2031-01-01');
  return L;
}

export const tests = [];
const test = (rules, name, fn) => tests.push({ id: `t${String(tests.length + 1).padStart(2, '0')}`, name, rules, fn: async (c) => fn(await library(c)) });

// ---- the rest of the brief ----

test([], 'a person has the fields of the brief, and the key comes only once', async (L) => {
  const librarian = await L.librarian(), adult = await L.adult(), child = await L.child(adult);
  for (const p of [librarian, adult, child]) hasFields(p, PERSON, 'POST /people');
  eq(librarian.role, 'librarian', 'role');
  for (const f of ['kind', 'guardian_id', 'open_loans', 'owed_minor']) eq(librarian[f], null, `${f} of a librarian`);
  eq(adult.role, 'member', 'role'); eq(adult.kind, 'adult', 'kind'); eq(adult.guardian_id, null, 'guardian_id of an adult');
  eq(adult.open_loans, 0, 'open_loans'); eq(adult.owed_minor, 0, 'owed_minor');
  eq(child.kind, 'child', 'kind'); same(adult.id, child.guardian_id, 'guardian_id of a child');
  const read = await L.get(adult, adult.key);
  hasFields(read, PERSON, 'GET /people/{id}'); same(adult.id, read.id, 'id'); eq(read.name, adult.name, 'name'); eq(read.api_key, undefined, 'api_key in GET /people/{id}');
  await L.get(adult, L.desk.key); await L.get(librarian, librarian.key);
});

test([], 'a child needs a guardian, who is an adult member', async (L) => {
  const child = await L.child();
  for (const guardian_id of [null, child.id, L.desk.id]) L.refused(await L.call('POST', '/people', L.admin, { name: 'Child', role: 'member', kind: 'child', guardian_id }), 'a child without an adult member as guardian');
});

test([], 'a title has the fields of the brief and is found by name or author, ignoring capitals', async (L) => {
  const t = await L.title({ name: `The Sea ${L.tag}`, author: `Rosa ${L.tag}x`, for_children: true, price_minor: 1800, copies: 3 });
  const other = await L.title();
  hasFields(t, TITLE, 'POST /titles');
  eq(t.for_children, true, 'for_children'); eq(t.price_minor, 1800, 'price_minor'); eq(t.copies.length, 3, 'number of copies'); eq(t.waiting, 0, 'waiting');
  for (const x of t.copies) eq(x.status, 'available', 'status of a new copy');
  for (const text of [`sEA ${L.tag}`, `ROSA ${L.tag}X`]) {
    const found = await L.search(text);
    eq(found.length, 1, 'titles found'); same(t.id, found[0].id, 'title found'); hasFields(found[0], TITLE, 'GET /titles');
  }
  const all = L.works(await L.call('GET', '/titles', (await L.adult()).key), 200, 'GET /titles').titles;
  ok([t, other].every((x) => list(all, 'titles').some((y) => sameId(x.id, y.id))), 'GET /titles without search must return all the titles');
});

test([], 'only the back office opens days, creates people and reads the report', async (L) => {
  const member = await L.adult();
  for (const key of [L.desk.key, member.key, undefined]) {
    L.refused(await L.call('POST', '/day', key, { day: plus(L.today, 1) }), 'POST /day');
    L.refused(await L.call('POST', '/people', key, { name: 'Nobody', role: 'librarian' }), 'POST /people');
    L.refused(await L.call('GET', `/reports/month?month=${L.today.slice(0, 7)}`, key), 'GET /reports/month');
  }
});

test([], 'members do not do the work of the desk, and do not see each other', async (L) => {
  const [a, b] = await L.adults(2);
  const t = await L.title({ copies: 2 });
  const loan = await L.lend(a, t);
  const { t: wanted } = await L.takenTitle();
  const reservation = await L.reserve(a, wanted);
  for (const key of [b.key, null]) {
    L.refused(await L.call('GET', `/people/${a.id}`, key), 'GET /people/{id} of somebody else');
    L.refused(await L.call('GET', `/people/${a.id}/activity`, key), 'activity of somebody else');
    L.refused(await L.tryRenew(loan, key), 'renewing the loan of somebody else');
    L.refused(await L.tryCancel(reservation, key), 'cancelling the reservation of somebody else');
    L.refused(await L.call('POST', '/titles', key, { name: 'No', author: 'No', for_children: false, price_minor: 100, copies: 1 }), 'POST /titles');
    L.refused(await L.call('POST', '/loans', key, { member_id: b.id, copy_id: t.copies[1].id }), 'POST /loans');
    L.refused(await L.call('POST', `/loans/${loan.id}/close`, key, { outcome: 'returned' }), 'closing a loan');
    L.refused(await L.call('POST', `/people/${a.id}/payments`, key, { amount_minor: 1 }, { 'Idempotency-Key': randomUUID() }), 'a payment');
  }
  L.refused(await L.call('GET', '/titles'), 'GET /titles without a key');
  L.refused(await L.call('POST', '/reservations', undefined, { title_id: wanted.id }), 'POST /reservations without a key');
  eq((await L.loan(a, loan)).status, 'open', 'status of the loan'); eq((await L.reservation(a, reservation)).status, 'waiting', 'status of the reservation');
});

test([], 'a copy is lent and comes back in time', async (L) => {
  const m = await L.adult(); const t = await L.title({ copies: 2 });
  const l = await L.lend(m, t);
  hasFields(l, LOAN, 'POST /loans');
  same(m.id, l.member_id, 'member_id'); same(t.id, l.title_id, 'title_id'); same(t.copies[0].id, l.copy_id, 'copy_id');
  eq(l.status, 'open', 'status'); eq(l.lent_on, L.today, 'lent_on'); eq(l.closed_on, null, 'closed_on'); eq(l.renewals, 0, 'renewals'); eq(l.charge_minor, 0, 'charge_minor');
  ok(l.due_on > l.lent_on, 'due_on must be after lent_on');
  eq(await L.copyStatus(t), 'lent', 'status of the copy'); eq(await L.copyStatus(t, t.copies[1]), 'available', 'status of the other copy');
  eq((await L.get(m)).open_loans, 1, 'open_loans');
  await L.open(l.due_on);
  const closed = await L.close(l);
  hasFields(closed, LOAN, 'closing a loan');
  eq(closed.status, 'returned', 'status'); eq(closed.closed_on, l.due_on, 'closed_on'); eq(closed.charge_minor, 0, 'charge_minor');
  eq(await L.copyStatus(t), 'available', 'status of the copy');
  const p = await L.get(m); eq(p.open_loans, 0, 'open_loans'); eq(p.owed_minor, 0, 'owed_minor');
  eq((await L.lend(await L.adult(), t)).status, 'open', 'a new loan of the same copy');
});

test([], 'a copy that is lent or lost cannot be lent', async (L) => {
  const [a, b] = await L.adults(2); const t = await L.title();
  const l = await L.lend(a, t);
  L.refused(await L.tryLend(b, t.copies[0]), 'lending a copy that is lent');
  const lost = await L.close(l, 'lost');
  eq(lost.status, 'lost', 'status'); eq(lost.closed_on, L.today, 'closed_on'); eq(await L.copyStatus(t), 'lost', 'status of the copy');
  eq((await L.get(a)).open_loans, 0, 'open_loans');
  L.refused(await L.tryLend(b, t.copies[0]), 'lending a copy that is lost');
});

test([], 'the member and the librarian renew an open loan, and nobody renews a closed one', async (L) => {
  const m = await L.adult(); const l = await L.lend(m, await L.title());
  await L.later(5);
  const one = await L.renew(l, m.key);
  hasFields(one, LOAN, 'renewing'); same(l.id, one.id, 'id'); eq(one.renewals, 1, 'renewals'); eq(one.status, 'open', 'status'); eq(one.lent_on, l.lent_on, 'lent_on');
  eq((await L.renew(l)).renewals, 2, 'renewals');
  const other = await L.lend(m, await L.title()); await L.close(other);
  L.refused(await L.tryRenew(other), 'renewing a closed loan');
});

test([], 'a reservation waits, is ready when a copy comes back, and is collected', async (L) => {
  const [m, other] = await L.adults(2); const { t, loan } = await L.takenTitle();
  const r = await L.reserve(m, t);
  hasFields(r, RESERVATION, 'POST /reservations');
  same(m.id, r.member_id, 'member_id'); same(t.id, r.title_id, 'title_id'); eq(r.status, 'waiting', 'status'); eq(r.reserved_on, L.today, 'reserved_on'); eq(r.copy_id, null, 'copy_id'); eq(r.collect_by, null, 'collect_by');
  eq((await L.see(t)).waiting, 1, 'waiting');
  await L.later();
  await L.close(loan);
  const ready = await L.reservation(m, r);
  eq(ready.status, 'ready', 'status'); same(t.copies[0].id, ready.copy_id, 'copy_id'); ok(typeof ready.collect_by === 'string' && ready.collect_by >= L.today, 'collect_by must be a day');
  eq(await L.copyStatus(t), 'held', 'status of the copy'); eq((await L.see(t)).waiting, 0, 'waiting');
  L.refused(await L.tryLend(other, t.copies[0]), 'lending a held copy to somebody else');
  await L.lend(m, t);
  eq((await L.reservation(m, r)).status, 'collected', 'status'); eq(await L.copyStatus(t), 'lent', 'status of the copy');
});

test([], 'a reservation is cancelled by the member or by a librarian', async (L) => {
  const [a, b] = await L.adults(2); const { t, loan } = await L.takenTitle();
  const ra = await L.reserve(a, t), rb = await L.reserve(b, t);
  eq((await L.see(t)).waiting, 2, 'waiting');
  const gone = await L.cancel(ra, a.key);
  hasFields(gone, RESERVATION, 'cancelling'); same(ra.id, gone.id, 'id'); eq(gone.status, 'cancelled', 'status');
  eq((await L.cancel(rb)).status, 'cancelled', 'status');
  eq((await L.see(t)).waiting, 0, 'waiting');
  await L.close(loan);
  eq(await L.copyStatus(t), 'available', 'status of the copy');
});

test([], 'a ready reservation holds until collect_by and expires the day after', async (L) => {
  const m = await L.adult(); const { t, loan } = await L.takenTitle();
  const r = await L.reserve(m, t); await L.close(loan);
  const { collect_by: last } = await L.reservation(m, r);
  if (last > L.today) await L.open(last);
  eq((await L.reservation(m, r)).status, 'ready', 'status on the day of collect_by'); eq(await L.copyStatus(t), 'held', 'status of the copy');
  await L.later();
  eq((await L.reservation(m, r)).status, 'expired', 'status on the day after collect_by'); eq(await L.copyStatus(t), 'available', 'status of the copy');
  await L.lend(await L.adult(), t);
});

test([], 'a ready reservation is cancelled and nobody else waits', async (L) => {
  const m = await L.adult(); const { t, loan } = await L.takenTitle();
  const r = await L.reserve(m, t); await L.close(loan);
  eq((await L.cancel(r, m.key)).status, 'cancelled', 'status'); eq(await L.copyStatus(t), 'available', 'status of the copy');
});

test([], 'payments lower what the member owes, down to nothing', async (L) => {
  const m = await L.adult(); const debt = await L.debt(m);
  const p = await L.pay(m, 100);
  hasFields(p, PERSON, 'a payment'); same(m.id, p.id, 'id'); eq(p.owed_minor, debt - 100, 'owed_minor after a payment');
  eq((await L.pay(m, debt - 100)).owed_minor, 0, 'owed_minor after paying the rest'); eq(await L.owed(m), 0, 'owed_minor');
});

test([], 'the report adds up the loans, the charges and the payments of its month', async (L) => {
  const m = await L.adult();
  const titles = await L.titles(2, { price_minor: 1700 });
  await L.newMonth();
  const first = L.today.slice(0, 7); const before = await L.report(first);
  eq(before.month, first, 'month');
  const l = await L.lend(m, titles[0]); await L.lend(m, titles[1]);
  const after = await L.report(first);
  eq(after.loans - before.loans, 2, 'loans of the month'); eq(after.charged, before.charged, 'charged_minor'); eq(after.paid, before.paid, 'paid_minor');
  await L.newMonth(); await L.newMonth();
  const second = L.today.slice(0, 7); const start = await L.report(second);
  const { charge_minor: charge } = await L.close(l, 'lost');
  ok(isInt(charge) && charge > 0, 'a copy lost when it was late must cost something');
  await L.pay(m, 10); await L.pay(m, 20);
  const end = await L.report(second);
  eq(end.loans, start.loans, 'loans'); eq(end.charged - start.charged, charge, 'charged_minor of the month'); eq(end.paid - start.paid, 30, 'paid_minor of the month');
  eq((await L.report(first)).loans, after.loans, 'loans of the first month');
});

// ---- the rules ----

test(['r01'], 'the open day or an earlier one cannot be opened', async (L) => {
  await L.later(2);
  for (const back of [0, -1, -40]) L.refused(await L.call('POST', '/day', L.admin, { day: plus(L.today, back) }), 'opening a day that is not later');
  eq((await L.lend(await L.adult(), await L.title())).lent_on, L.today, 'the open day');
});

test(['r02'], 'a guardian sees the child and the activity', async (L) => {
  const g = await L.adult(), child = await L.child(g);
  const l = await L.lend(child, await L.title({ for_children: true }));
  same(child.id, (await L.get(child, g.key)).id, 'id');
  ok((await L.activity(child, g.key)).loans.some((x) => sameId(x.id, l.id)), 'the guardian must see the loan');
});

test(['r02'], 'a guardian renews the loans of the child', async (L) => {
  const g = await L.adult(), child = await L.child(g);
  eq((await L.renew(await L.lend(child, await L.title({ for_children: true })), g.key)).renewals, 1, 'renewals');
});

test(['r02'], 'a guardian cancels the reservations of the child', async (L) => {
  const g = await L.adult(), child = await L.child(g); const { t } = await L.takenTitle({ for_children: true });
  eq((await L.cancel(await L.reserve(child, t), g.key)).status, 'cancelled', 'status');
});

test(['r03'], 'in the activity the open loans come first, and then the newest', async (L) => {
  const m = await L.adult(); const made = [];
  for (const back of [false, true, false, true]) {
    await L.later();
    const l = await L.lend(m, await L.title()); made.push(l.id);
    if (back) await L.close(l);
  }
  eq((await L.activity(m)).loans.map((l) => String(l.id)).join(), [2, 0, 3, 1].map((i) => made[i]).join(), 'order of the loans');
});

test(['r03'], 'in the activity the newest reservation comes first', async (L) => {
  const m = await L.adult(); const made = [];
  for (let i = 0; i < 3; i++) { const { t } = await L.takenTitle(); await L.later(); made.push((await L.reserve(m, t)).id); }
  eq((await L.activity(m)).reservations.map((r) => String(r.id)).join(), made.reverse().join(), 'order of the reservations');
});

test(['r04'], 'a librarian does not get the returned loans of a member', async (L) => {
  const m = await L.adult(); const l = [];
  for (const t of await L.titles(3)) l.push(await L.lend(m, t));
  await L.close(l[0]); await L.close(l[1], 'lost');
  const seen = async (key) => (await L.activity(m, key)).loans.map((x) => String(x.id)).sort().join();
  const ids = (...which) => which.map((i) => String(l[i].id)).sort().join();
  eq(await seen(L.desk.key), ids(1, 2), 'loans that the librarian gets');
  eq(await seen(m.key), ids(0, 1, 2), 'loans that the member gets'); eq(await seen(L.admin), ids(0, 1, 2), 'loans that the back office gets');
});

test(['r05'], 'titles come in alphabetical order, ignoring capitals', async (L) => {
  const word = `${L.tag}q`; // only these titles have it
  for (const [name, author] of [['cherry', 'Ann'], ['Banana', 'zoe'], ['apple', 'Bob'], ['banana', 'Carl'], ['Date', 'Ann'], ['BANANA', 'mia']]) await L.title({ name: `${word}${name}`, author });
  const names = (await L.search(word)).map((t) => `${t.name.slice(word.length)} ${t.author}`.toLowerCase());
  eq(names.join(), 'apple bob,banana carl,banana mia,banana zoe,cherry ann,date ann', 'order of the titles');
});

test(['r06'], 'a member does not see how many wait for a title', async (L) => {
  const m = await L.adult(); const { t } = await L.takenTitle(); await L.reserve(m, t);
  eq((await L.see(t, m.key)).waiting, null, 'waiting for a member');
  eq((await L.see(t, L.desk.key)).waiting, 1, 'waiting for a librarian'); eq((await L.see(t, L.admin)).waiting, 1, 'waiting for the back office');
});

test(['r07'], 'a new loan is due 21 days later', async (L) => {
  eq((await L.lend(await L.adult(), await L.title())).due_on, plus(L.today, 21), 'due_on for an adult');
  eq((await L.lend(await L.child(), await L.title({ for_children: true }))).due_on, plus(L.today, 21), 'due_on for a child');
});

test(['r08'], 'an adult can have 5 open loans', async (L) => {
  const m = await L.adult(); const t = await L.titles(6); const l = [];
  for (let i = 0; i < 5; i++) l.push(await L.lend(m, t[i]));
  L.refused(await L.tryLend(m, t[5].copies[0]), 'loan number 6'); eq((await L.get(m)).open_loans, 5, 'open_loans');
  await L.close(l[0]); await L.lend(m, t[5]);
});

test(['r08'], 'a child can have 3 open loans', async (L) => {
  const m = await L.child(); const t = await L.titles(4, { for_children: true }); const l = [];
  for (let i = 0; i < 3; i++) l.push(await L.lend(m, t[i]));
  L.refused(await L.tryLend(m, t[3].copies[0]), 'loan number 4 of a child');
  await L.close(l[0]); await L.lend(m, t[3]);
});

test(['r09'], 'nobody has two open loans of the same title', async (L) => {
  const m = await L.adult(); const t = await L.title({ copies: 2 });
  const l = await L.lend(m, t);
  L.refused(await L.tryLend(m, t.copies[1]), 'a second copy of the same title');
  await L.close(l); await L.lend(m, t, 1);
});

test(['r10'], 'a child only borrows titles for children', async (L) => {
  const child = await L.child(); const t = await L.title();
  L.refused(await L.tryLend(child, t.copies[0]), 'lending the title to a child');
  await L.lend(child, await L.title({ for_children: true })); await L.lend(await L.adult(), await L.title({ for_children: true }));
});

test(['r10'], 'a child only reserves titles for children', async (L) => {
  const child = await L.child(); const { t } = await L.takenTitle(); const { t: good } = await L.takenTitle({ for_children: true });
  L.refused(await L.tryReserve(child, t), 'a reservation of the title by a child'); await L.reserve(child, good);
});

test(['r11'], 'a member with a late loan does not borrow, but reserves', async (L) => {
  const m = await L.adult(); const l = await L.lend(m, await L.title()); const t = await L.title();
  await L.open(plus(l.due_on, 1));
  const { t: wanted } = await L.takenTitle();
  L.refused(await L.tryLend(m, t.copies[0]), 'a loan for a member with a late loan');
  await L.reserve(m, wanted);
  await L.close(l); await L.lend(m, t);
});

// A member who owes exactly 1000 and has an open loan that is not late. One round is enough with the charges of the brief.
async function owesThousand(L) {
  const m = await L.adult(); let owed = 0; let loan = null;
  for (let round = 0; round < 4 && owed < 1000; round++) {
    if (loan) await L.close(loan);
    const old = [];
    for (const t of await L.titles(4, { price_minor: 1500 })) old.push(await L.lend(m, t));
    await L.open(old[0].due_on);
    loan = await L.lend(m, await L.title());
    await L.open(plus(loan.due_on, -1));
    await L.close(old[0], 'lost');
    for (const l of old.slice(1)) await L.close(l);
    owed = await L.owed(m);
  }
  ok(owed >= 1000, 'late and lost copies must leave a debt of 1000 or more');
  if (owed > 1000) await L.pay(m, owed - 1000);
  eq(await L.owed(m), 1000, 'owed_minor');
  return { m, loan };
}

test(['r12'], 'a member who owes 1000 does not borrow', async (L) => {
  const { m } = await owesThousand(L); const t = await L.title();
  L.refused(await L.tryLend(m, t.copies[0]), 'a loan for a member who owes 1000');
  await L.pay(m, 1); await L.lend(m, t);
});

test(['r12'], 'a member who owes 1000 does not renew', async (L) => {
  const { m, loan } = await owesThousand(L);
  L.refused(await L.tryRenew(loan, m.key), 'a renewal for a member who owes 1000');
  await L.pay(m, 1); await L.renew(loan, m.key);
});

test(['r12'], 'a member who owes 1000 does not reserve', async (L) => {
  const { m } = await owesThousand(L); const { t } = await L.takenTitle();
  L.refused(await L.tryReserve(m, t), 'a reservation by a member who owes 1000');
  await L.pay(m, 1); await L.reserve(m, t);
});

const atOnce = (calls) => Promise.all(calls);
const wins = (all, status) => all.filter((r) => r.status === status).length;

test(['r13'], 'two desks want the same copy at the same moment', async (L) => {
  for (let round = 0; round < 4; round++) {
    const m = await L.adults(5); const t = await L.title();
    eq(wins(await atOnce(m.map((x) => L.tryLend(x, t.copies[0]))), 201), 1, 'loans of one copy at the same moment');
    let open = 0; for (const x of m) open += (await L.get(x)).open_loans;
    eq(open, 1, 'open loans of one copy');
  }
});

test(['r13'], 'payments of one member at the same moment all count', async (L) => {
  const m = await L.adult(); const debt = await L.debt(m);
  const paid = await atOnce(range(6).map(() => L.tryPay(m, 10)));
  for (const r of paid) L.works(r, 201, 'a payment');
  eq(await L.owed(m), debt - 60, 'owed_minor');
});

test(['r08', 'r13'], 'the limit of loans holds at the same moment', async (L) => {
  for (let round = 0; round < 3; round++) {
    const m = await L.adult(); const t = await L.titles(8);
    const made = wins(await atOnce(t.map((x) => L.tryLend(m, x.copies[0]))), 201);
    ok(made >= 1 && made <= 5, `loans at the same moment: expected 5 at most, got ${made}`); eq((await L.get(m)).open_loans, made, 'open_loans');
  }
});

test(['r09', 'r13'], 'two copies of one title at the same moment', async (L) => {
  for (let round = 0; round < 3; round++) {
    const m = await L.adult(); const t = await L.title({ copies: 4 });
    eq(wins(await atOnce(t.copies.map((x) => L.tryLend(m, x))), 201), 1, 'loans of one title at the same moment');
  }
});

test(['r13', 'r15'], 'the limit of renewals holds at the same moment', async (L) => {
  for (let round = 0; round < 3; round++) {
    const m = await L.adult(); const l = await L.lend(m, await L.title());
    const made = wins(await atOnce(range(6).map(() => L.tryRenew(l))), 200);
    ok(made >= 1 && made <= 2, `renewals at the same moment: expected 2 at most, got ${made}`); eq((await L.loan(m, l)).renewals, made, 'renewals');
  }
});

test(['r13', 'r19'], 'a loan is closed once when two desks close it at the same moment', async (L) => {
  const all = await L.adults(3); const l = [];
  for (const m of all) l.push(await L.lend(m, await L.title()));
  await L.open(plus(l[0].due_on, 10));
  for (const [i, m] of all.entries()) {
    const done = (await atOnce(range(5).map(() => L.tryClose(l[i], 'returned')))).filter((r) => r.status === 200);
    eq(done.length, 1, 'closes at the same moment'); eq(await L.owed(m), done[0].json?.charge_minor, 'owed_minor');
  }
});

test(['r13', 'r27'], 'the debt is not paid twice at the same moment', async (L) => {
  const m = await L.adult(); const debt = await L.debt(m);
  eq(wins(await atOnce(range(5).map(() => L.tryPay(m, debt))), 201), 1, 'payments of the whole debt at the same moment'); eq(await L.owed(m), 0, 'owed_minor');
});

test(['r13', 'r28'], 'the same payment sent twice at the same moment counts once', async (L) => {
  const m = await L.adult(); const debt = await L.debt(m); const key = randomUUID();
  const month = L.today.slice(0, 7); const before = await L.report(month);
  const done = (await atOnce(range(5).map(() => L.tryPay(m, 50, key)))).filter((r) => r.status === 201);
  ok(done.length >= 1, 'the payment must work'); for (const r of done) eq(r.json?.owed_minor, debt - 50, 'owed_minor in the answer');
  eq(await L.owed(m), debt - 50, 'owed_minor'); eq((await L.report(month)).paid - before.paid, 50, 'paid_minor of the month');
});

test(['r13', 'r31'], 'the limit of reservations holds at the same moment', async (L) => {
  const t = []; for (let i = 0; i < 7; i++) t.push((await L.takenTitle()).t);
  for (let round = 0; round < 3; round++) {
    const m = await L.adult(); const made = wins(await atOnce(t.map((x) => L.tryReserve(m, x))), 201);
    ok(made >= 1 && made <= 4, `reservations at the same moment: expected 4 at most, got ${made}`); eq((await L.activity(m)).reservations.length, made, 'reservations');
  }
});

test(['r13', 'r32'], 'one title is reserved once at the same moment', async (L) => {
  const { t } = await L.takenTitle();
  for (let round = 0; round < 3; round++) { const m = await L.adult(); eq(wins(await atOnce(range(4).map(() => L.tryReserve(m, t))), 201), 1, 'reservations of one title at the same moment'); }
});

test(['r14'], 'a renewal gives 14 days more, from the day the loan was due', async (L) => {
  const l = await L.lend(await L.adult(), await L.title());
  await L.later(4);
  const one = await L.renew(l); eq(one.due_on, plus(l.due_on, 14), 'due_on after a renewal');
});

test(['r15'], 'a loan is renewed twice at most', async (L) => {
  const m = await L.adult(); const l = await L.lend(m, await L.title());
  await L.renew(l); const two = await L.renew(l);
  L.refused(await L.tryRenew(l), 'renewal number 3'); L.refused(await L.tryRenew(l, m.key), 'renewal number 3');
  const now = await L.loan(m, l); eq(now.renewals, 2, 'renewals'); eq(now.due_on, two.due_on, 'due_on');
});

test(['r16'], 'a late loan is not renewed, and one that is due today is', async (L) => {
  const m = await L.adult(); const [a, b] = await L.titles(2);
  const one = await L.lend(m, a), two = await L.lend(m, b);
  await L.open(one.due_on); await L.renew(one);
  await L.later(); L.refused(await L.tryRenew(two), 'renewing a late loan');
  eq((await L.loan(m, two)).due_on, two.due_on, 'due_on');
});

test(['r17'], 'a loan is not renewed while somebody waits for its title', async (L) => {
  const { t, loan } = await L.takenTitle();
  const r = await L.reserve(await L.adult(), t);
  L.refused(await L.tryRenew(loan), 'renewing a title that somebody waits for');
  await L.cancel(r); await L.renew(loan);
});

test(['r17'], 'a ready reservation does not stop a renewal', async (L) => {
  const [a, b, m] = await L.adults(3); const t = await L.title({ copies: 2 });
  const one = await L.lend(a, t, 0), two = await L.lend(b, t, 1);
  const r = await L.reserve(m, t);
  L.refused(await L.tryRenew(one), 'renewing a title that somebody waits for');
  await L.close(two); eq((await L.reservation(m, r)).status, 'ready', 'status');
  await L.renew(one);
});

test(['r18'], 'a librarian does not close a loan as lost', async (L) => {
  const m = await L.adult(); const t = await L.title(); const l = await L.lend(m, t);
  L.refused(await L.tryClose(l, 'lost', L.desk.key), 'a librarian closing a loan as lost');
  eq((await L.loan(m, l)).status, 'open', 'status'); eq(await L.copyStatus(t), 'lent', 'status of the copy');
  eq((await L.close(l, 'lost', L.admin)).status, 'lost', 'status');
});

test(['r19'], 'a returned loan is not closed again', async (L) => {
  const m = await L.adult(); const t = await L.title(); const l = await L.lend(m, t);
  await L.open(plus(l.due_on, 5));
  const { charge_minor: charge } = await L.close(l);
  await L.later();
  for (const outcome of ['returned', 'lost']) L.refused(await L.tryClose(l, outcome, L.admin), 'closing a returned loan again');
  const now = await L.loan(m, l); eq(now.status, 'returned', 'status'); eq(now.charge_minor, charge, 'charge_minor'); eq(await L.owed(m), charge, 'owed_minor'); eq(await L.copyStatus(t), 'available', 'status of the copy');
});

test(['r20'], 'a lost copy that turns up in time costs nothing', async (L) => {
  const m = await L.adult(); const t = await L.title({ price_minor: 900 }); const l = await L.lend(m, t);
  await L.close(l, 'lost'); await L.later(2);
  const back = await L.close(l);
  eq(back.status, 'returned', 'status'); eq(back.closed_on, L.today, 'closed_on'); eq(back.charge_minor, 0, 'charge_minor'); eq(await L.owed(m), 0, 'owed_minor'); eq(await L.copyStatus(t), 'available', 'status of the copy');
});

test(['r20', 'r21', 'r26'], 'a lost copy that was paid and turns up late gives the difference back', async (L) => {
  const m = await L.adult(); const l = await L.lend(m, await L.title({ price_minor: 900 }));
  await L.close(l, 'lost'); await L.pay(m, 900);
  await L.open(plus(l.due_on, 10));
  const month = L.today.slice(0, 7); const before = await L.report(month);
  eq((await L.close(l)).charge_minor, 250, 'charge_minor'); eq(await L.owed(m), -650, 'owed_minor');
  eq((await L.report(month)).charged - before.charged, -650, 'charged_minor of the month');
});

test(['r19', 'r20'], 'a lost loan is closed only once more', async (L) => {
  const m = await L.adult(); const l = await L.lend(m, await L.title({ price_minor: 900 }));
  await L.close(l, 'lost'); await L.close(l);
  for (const outcome of ['returned', 'lost']) L.refused(await L.tryClose(l, outcome, L.admin), 'closing the loan a third time');
  eq(await L.owed(m), 0, 'owed_minor');
});

// What an adult or a child pays for a copy that comes back so many days late.
async function lateCharges(L, days, members, price = 50000) {
  const taken = []; for (const m of members) taken.push(await L.lend(m, await L.title({ price_minor: price, for_children: true })));
  await L.open(plus(taken[0].due_on, days));
  const all = [];
  for (const [i, l] of taken.entries()) { const j = await L.close(l); all.push(intField(j, 'charge_minor', 'closing a loan')); eq(await L.owed(members[i]), j.charge_minor, 'owed_minor'); }
  return all;
}

test(['r21'], 'a late copy costs 25 for each day', async (L) => {
  eq((await lateCharges(L, 10, [await L.adult()]))[0], 250, 'charge for 10 days'); eq((await lateCharges(L, 31, [await L.adult()]))[0], 775, 'charge for 31 days');
});

test(['r22'], 'one or two days late cost nothing', async (L) => {
  eq((await lateCharges(L, 1, [await L.adult()]))[0], 0, 'charge for 1 day'); eq((await lateCharges(L, 2, [await L.adult()]))[0], 0, 'charge for 2 days');
  ok((await lateCharges(L, 3, [await L.adult()]))[0] > 0, 'a copy that is 3 days late must cost something');
});

test(['r21', 'r22'], 'the third day late is charged with the first two', async (L) => {
  eq((await lateCharges(L, 3, [await L.adult()]))[0], 75, 'charge for 3 days');
});

test(['r23'], 'the late charge is never more than the price', async (L) => {
  eq((await lateCharges(L, 60, [await L.adult()], 120))[0], 120, 'charge of a title of 120');
});

test(['r24'], 'a child pays half of what an adult pays', async (L) => {
  for (const days of [5, 8]) { const [adult, child] = await lateCharges(L, days, [await L.adult(), await L.child()]); ok(adult > 0, 'a late copy must cost something'); eq(child, Math.floor(adult / 2), 'charge of a child'); }
});

test(['r23', 'r24'], 'a child pays half of the charge after its limit', async (L) => {
  eq((await lateCharges(L, 60, [await L.child()], 125))[0], 62, 'charge of a child for a title of 125');
});

test(['r25'], 'nothing is charged while the loan is open', async (L) => {
  const m = await L.adult(); const l = await L.lend(m, await L.title());
  await L.open(plus(l.due_on, 12));
  eq((await L.loan(m, l)).charge_minor, 0, 'charge_minor of an open loan'); eq(await L.owed(m), 0, 'owed_minor');
  await L.later(); eq(await L.owed(m), 0, 'owed_minor');
  const { charge_minor: charge } = await L.close(l); ok(charge > 0, 'a late copy must cost something'); eq(await L.owed(m), charge, 'owed_minor');
});

test(['r26'], 'a lost copy costs the price of the title', async (L) => {
  const adult = await L.adult(), child = await L.child();
  for (const [m, price] of [[adult, 730], [child, 731]]) {
    const l = await L.lend(m, await L.title({ price_minor: price, for_children: true }));
    eq((await L.close(l, 'lost')).charge_minor, price, 'charge_minor of a lost copy'); eq(await L.owed(m), price, 'owed_minor');
  }
});

test(['r26'], 'a lost copy has no late charge', async (L) => {
  const m = await L.adult(); const l = await L.lend(m, await L.title({ price_minor: 733 }));
  await L.open(plus(l.due_on, 9));
  eq((await L.close(l, 'lost')).charge_minor, 733, 'charge_minor of a lost copy'); eq(await L.owed(m), 733, 'owed_minor');
});

test(['r27'], 'nobody pays more than they owe', async (L) => {
  const m = await L.adult(); const debt = await L.debt(m);
  L.refused(await L.tryPay(m, debt + 1), 'a payment of more than the debt'); eq(await L.owed(m), debt, 'owed_minor');
  eq((await L.pay(m, 1)).owed_minor, debt - 1, 'owed_minor after a part'); L.refused(await L.tryPay(m, debt), 'a payment of more than the rest');
  eq((await L.pay(m, debt - 1)).owed_minor, 0, 'owed_minor after the rest'); L.refused(await L.tryPay(m, 1), 'a payment of a member who owes nothing');
});

test(['r28'], 'the same key is the same payment, for each member', async (L) => {
  const [m, other] = await L.adults(2); const [debt, more] = await L.debts([m, other]); const key = randomUUID();
  const first = await L.tryPay(m, 100, key); eq(L.works(first, 201, 'a payment').owed_minor, debt - 100, 'owed_minor');
  await L.pay(m, 50);
  const again = await L.tryPay(m, 100, key);
  eq(again.status, 201, 'status of the same payment again'); ok(isDeepStrictEqual(again.json, first.json), 'the same payment must get the same answer');
  eq(await L.owed(m), debt - 150, 'owed_minor');
  eq((await L.pay(other, 100, key)).owed_minor, more - 100, 'owed_minor of another member with the same key');
});

test(['r29'], 'the first reservation goes first', async (L) => {
  const [a, b, x] = await L.adults(3); const { t, loan } = await L.takenTitle();
  const all = []; for (const m of [a, b, x]) all.push([m, await L.reserve(m, t)]);
  const states = async () => { const s = []; for (const [m, r] of all) s.push((await L.reservation(m, r)).status); return s.join(); };
  await L.close(loan); eq(await states(), 'ready,waiting,waiting', 'reservations after the copy came back');
  await L.close(await L.lend(a, t)); eq(await states(), 'collected,ready,waiting', 'reservations after it came back again');
});

test(['r30'], 'a title with an available copy is not reserved', async (L) => {
  const [a, b, m] = await L.adults(3); const t = await L.title({ copies: 2 });
  L.refused(await L.tryReserve(m, t), 'a reservation with two available copies');
  await L.lend(a, t, 0); L.refused(await L.tryReserve(m, t), 'a reservation with one available copy');
  await L.lend(b, t, 1); await L.reserve(m, t);
});

test(['r31'], 'a member has 4 reservations at most', async (L) => {
  const m = await L.adult(); const all = []; for (let i = 0; i < 5; i++) all.push(await L.takenTitle());
  const r = []; for (let i = 0; i < 4; i++) r.push(await L.reserve(m, all[i].t));
  L.refused(await L.tryReserve(m, all[4].t), 'reservation number 5');
  await L.close(all[0].loan); eq((await L.reservation(m, r[0])).status, 'ready', 'status');
  L.refused(await L.tryReserve(m, all[4].t), 'reservation number 5 when one is ready');
  await L.cancel(r[1]); await L.reserve(m, all[4].t);
});

test(['r32'], 'a member does not reserve a title that they have on loan', async (L) => {
  const { t, holder } = await L.takenTitle(); L.refused(await L.tryReserve(holder, t), 'a reservation of a title on loan');
});

test(['r32'], 'a member does not reserve a title twice', async (L) => {
  const m = await L.adult(); const { t, loan } = await L.takenTitle(); await L.reserve(m, t);
  L.refused(await L.tryReserve(m, t), 'a second reservation, the first waiting');
  await L.close(loan); L.refused(await L.tryReserve(m, t), 'a second reservation, the first ready');
});

test(['r33'], 'a copy is held for 3 days after the day it came back', async (L) => {
  const m = await L.adult(); const { t, loan } = await L.takenTitle(); const r = await L.reserve(m, t);
  await L.later(2); await L.close(loan); eq((await L.reservation(m, r)).collect_by, plus(L.today, 3), 'collect_by');
  await L.later(3); await L.lend(m, t); eq((await L.reservation(m, r)).status, 'collected', 'status');
});

// Two members wait and the first one does not take the copy.
async function twoWait(L) {
  const [a, b] = await L.adults(2); const { t, loan } = await L.takenTitle();
  const ra = await L.reserve(a, t); await L.close(loan); const ready = await L.reservation(a, ra);
  return { a, b, t, ready, second: await L.reserve(b, t) };
}
async function passedOn(L, { b, t, second }) {
  const now = await L.reservation(b, second);
  eq(now.status, 'ready', 'status of the next reservation'); same(t.copies[0].id, now.copy_id, 'copy_id'); eq(await L.copyStatus(t), 'held', 'status of the copy');
  return now;
}

test(['r34'], 'a held copy goes to the next one when the first cancels', async (L) => {
  const w = await twoWait(L); await L.cancel(w.ready); await passedOn(L, w); await L.lend(w.b, w.t);
});

test(['r34'], 'a held copy goes to the next one when the first expires', async (L) => {
  const w = await twoWait(L); await L.open(plus(w.ready.collect_by, 1)); await passedOn(L, w); await L.lend(w.b, w.t);
});

test(['r33', 'r34'], 'the next one has 3 days from the day the copy is held again', async (L) => {
  const w = await twoWait(L); await L.open(plus(w.ready.collect_by, 6)); eq((await passedOn(L, w)).collect_by, plus(L.today, 3), 'collect_by of the next reservation');
});

test(['r35'], 'a reservation that expires costs 100', async (L) => {
  const m = await L.adult(), child = await L.child(); const waits = [];
  for (const x of [m, child]) { const { t, loan } = await L.takenTitle({ for_children: true }); const r = await L.reserve(x, t); await L.close(loan); waits.push(await L.reservation(x, r)); }
  await L.open(waits[0].collect_by); eq(await L.owed(m), 0, 'owed_minor on the day of collect_by');
  await L.later(); eq(await L.owed(m), 100, 'owed_minor of an adult'); eq(await L.owed(child), 100, 'owed_minor of a child');
  await L.later(); eq(await L.owed(m), 100, 'owed_minor a day later');
});

test(['r35'], 'the report counts what an expired reservation costs', async (L) => {
  const { t, loan } = await L.takenTitle();
  await L.newMonth(); await L.newMonth(); // what other tests left at the desk has expired by now
  const m = await L.adult(); const r = await L.reserve(m, t); await L.close(loan);
  const { collect_by: last } = await L.reservation(m, r);
  await L.open(last); const month = plus(last, 1).slice(0, 7); const before = await L.report(month);
  await L.later(); eq((await L.report(month)).charged - before.charged, 100, 'charged_minor of the month');
});

test(['r36'], 'a reservation that is over is not cancelled', async (L) => {
  const [a, b] = await L.adults(2); const { t, loan } = await L.takenTitle();
  const gone = await L.reserve(a, t); await L.cancel(gone); L.refused(await L.tryCancel(gone, a.key), 'cancelling a cancelled reservation');
  const r = await L.reserve(b, t); await L.close(loan); await L.lend(b, t);
  L.refused(await L.tryCancel(r, b.key), 'cancelling a collected reservation'); eq((await L.reservation(b, r)).status, 'collected', 'status'); eq(await L.copyStatus(t), 'lent', 'status of the copy');
});

test(['r36'], 'cancelling is free, and an expired reservation is not cancelled', async (L) => {
  const m = await L.adult(); const one = await L.takenTitle(), two = await L.takenTitle();
  await L.cancel(await L.reserve(m, one.t), m.key); eq(await L.owed(m), 0, 'owed_minor after cancelling a waiting reservation');
  const ready = await L.reserve(m, one.t); await L.close(one.loan); await L.cancel(ready, m.key); eq(await L.owed(m), 0, 'owed_minor after cancelling a ready reservation');
  const r = await L.reserve(m, two.t); await L.close(two.loan); await L.open(plus((await L.reservation(m, r)).collect_by, 1));
  L.refused(await L.tryCancel(r, m.key), 'cancelling an expired reservation'); eq((await L.reservation(m, r)).status, 'expired', 'status');
});

test(['r37'], 'a renewal is not a loan in the report', async (L) => {
  const m = await L.adult(); const [a, b] = await L.titles(2); await L.newMonth();
  const month = L.today.slice(0, 7); const before = await L.report(month);
  const l = await L.lend(m, a); await L.lend(m, b); await L.later(); await L.renew(l); await L.renew(l, m.key);
  eq((await L.report(month)).loans - before.loans, 2, 'loans of the month');
});
