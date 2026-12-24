// Six small changes that the owner of the library asks for after some weeks of use, and one black-box test for each.
// Every change is optional for the callers that exist: the exam of judge.mjs must still pass whole after any of them.
// The library day only moves forward and all the tests share it, so each test finds the open day and goes on from there.
import { randomUUID } from 'node:crypto';
import { eq, fail, intField, ok, sameId } from '../../../suites/lib.mjs';

export const changes = [
  { id: 'C1', text: 'When a loan is closed, we want to write down in what state the copy came back. Let `POST /loans/{id}/close` take an optional `note`, a short text, next to `outcome`. From then on the loan shows it as `note` wherever a loan is returned, and `note` is `null` for a loan without one.' },
  { id: 'C2', text: 'People at the desk ask what they can take home right now. With `GET /titles?available=true` we want only the titles that have at least one `available` copy. It must also work together with `search`.' },
  { id: 'C3', text: 'We would like to know how much people use renewals. Add `renewals` to `GET /reports/month`: how many renewals were made in that month, also when the loan itself is from an earlier month.' },
  { id: 'C4', text: 'Members ask us what they have already paid. Add a list `payments` to `GET /people/{id}/activity`, the newest first, each one as `{"day", "amount_minor", "method"}`. When we take a payment, the desk can now send `method` with it, `"cash"` or `"card"`, and a payment without it shows `null`.' },
  { id: 'C5', text: 'Parents want to reserve books for their small children from their own account. Let a guardian send the `member_id` of their child next to `title_id` in `POST /reservations`: the reservation is then the child\'s, not the guardian\'s. Without `member_id` members reserve for themselves, as they do today.' },
  { id: 'C6', text: 'When somebody comes to the desk we want to see at once whether they have to bring something back. Add `late_loans` to a person, wherever we get one: how many of their open loans are late on the open library day. For a librarian it is `null`.' },
];

const DAY = 86400000;
const plus = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const has = (list, x) => list.some((y) => sameId(x.id, y.id));

// A library with an open day, a librarian, and short words for the calls.
async function library(c) {
  const admin = c.adminKey;
  const tag = randomUUID().replaceAll('-', '').slice(0, 12);
  let n = 0;
  const call = (method, path, key, body, headers) => c.req(method, path, { key, body, headers });
  const works = async (sent, status, what) => { const res = await sent; c.expectStatus(res, status, what); return res.json ?? {}; };
  const L = { admin, tag, call, works, today: null };

  L.person = async (body) => { const j = await works(call('POST', '/people', admin, { name: `Person ${tag} ${++n}`, ...body }), 201, 'POST /people'); return { ...j, key: j.api_key }; };
  L.adult = () => L.person({ role: 'member', kind: 'adult', guardian_id: null });
  L.child = (guardian) => L.person({ role: 'member', kind: 'child', guardian_id: guardian.id });
  L.title = (body = {}) => works(call('POST', '/titles', L.desk.key, { name: `Title ${tag} ${++n}`, author: `Author ${tag}`, for_children: false, price_minor: 50000, copies: 1, ...body }), 201, 'POST /titles');
  L.tryLend = (member, title, i = 0) => call('POST', '/loans', L.desk.key, { member_id: member.id, copy_id: title.copies[i].id });
  L.lend = (member, title, i) => works(L.tryLend(member, title, i), 201, 'POST /loans');
  L.renew = (loan) => works(call('POST', `/loans/${loan.id}/renew`, L.desk.key, {}), 200, 'POST /loans/{id}/renew');
  L.close = (loan, body = {}) => works(call('POST', `/loans/${loan.id}/close`, L.desk.key, { outcome: 'returned', ...body }), 200, 'POST /loans/{id}/close');
  L.pay = (member, body) => works(call('POST', `/people/${member.id}/payments`, L.desk.key, body, { 'Idempotency-Key': randomUUID() }), 201, 'POST /people/{id}/payments');
  L.get = (person, key = admin) => works(call('GET', `/people/${person.id}`, key), 200, 'GET /people/{id}');
  L.activity = async (member, what, key = member.key) => {
    const j = await works(call('GET', `/people/${member.id}/activity`, key), 200, 'GET /people/{id}/activity');
    return Array.isArray(j[what]) ? j[what] : fail(`activity: "${what}" must be a list`);
  };
  L.titles = async (query, key = L.desk.key) => {
    const j = await works(call('GET', `/titles?${query}`, key), 200, `GET /titles?${query}`);
    return Array.isArray(j.titles) ? j.titles : fail('GET /titles: "titles" must be a list');
  };
  L.renewals = async (month) => intField(await works(call('GET', `/reports/month?month=${month}`, admin), 200, 'GET /reports/month'), 'renewals', 'report');
  L.open = async (day) => { await works(call('POST', '/day', admin, { day }), 200, 'POST /day'); L.today = day; };
  L.later = (days = 1) => L.open(plus(L.today, days));
  L.newMonth = () => L.open(`${plus(`${L.today.slice(0, 7)}-01`, 31).slice(0, 7)}-01`);

  L.desk = await L.person({ role: 'librarian' });
  const probe = await L.tryLend(await L.adult(), await L.title());
  if (probe.status === 201) { L.today = probe.json?.lent_on; await L.later(); } else await L.open('2031-01-01');
  return L;
}

export const tests = [];
const test = (name, fn) => tests.push({ id: `C${tests.length + 1}`, name, rules: [], fn: async (c) => fn(await library(c)) });

test('a loan keeps the note of its closing', async (L) => {
  const m = await L.adult(); const note = `Page 12 is torn ${L.tag}`;
  const one = await L.lend(m, await L.title()), two = await L.lend(m, await L.title()), open = await L.lend(m, await L.title());
  eq(open.note, null, 'note of a new loan');
  eq((await L.close(one, { note })).note, note, 'note of the closed loan');
  eq((await L.close(two)).note, null, 'note of a loan closed without one');
  const loans = await L.activity(m, 'loans');
  const seen = (l) => (loans.find((x) => sameId(x.id, l.id)) ?? fail('activity: a loan is missing')).note;
  eq(seen(one), note, 'note in the activity'); eq(seen(two), null, 'note in the activity of a loan closed without one'); eq(seen(open), null, 'note in the activity of an open loan');
});

test('the titles that can be taken home now', async (L) => {
  const m = await L.adult();
  const free = await L.title(), half = await L.title({ copies: 2 }), taken = await L.title();
  await L.lend(m, half); await L.lend(m, taken);
  const check = (found, what) => { ok(has(found, free) && has(found, half), `${what}: a title with an available copy is missing`); ok(!has(found, taken), `${what}: a title without an available copy is there`); };
  const byName = await L.titles(`available=true&search=${encodeURIComponent(`Title ${L.tag}`)}`);
  check(byName, 'available with search by name'); eq(byName.length, 2, 'titles found by name');
  const byAuthor = await L.titles(`search=${encodeURIComponent(`Author ${L.tag}`)}&available=true`, m.key);
  check(byAuthor, 'available with search by author'); eq(byAuthor.length, 2, 'titles found by author');
  check(await L.titles('available=true'), 'available without search');
});

test('the report counts the renewals of its month', async (L) => {
  const m = await L.adult(); const [a, b] = [await L.title(), await L.title()];
  await L.newMonth();
  const first = L.today.slice(0, 7); const before = await L.renewals(first);
  const one = await L.lend(m, a), two = await L.lend(m, b);
  eq(await L.renewals(first) - before, 0, 'renewals before any renewal');
  await L.renew(one); await L.later(); await L.renew(two);
  eq(await L.renewals(first) - before, 2, 'renewals of the first month');
  await L.newMonth();
  const second = L.today.slice(0, 7); const start = await L.renewals(second);
  await L.renew(one);
  eq(await L.renewals(second) - start, 1, 'renewals of the second month'); eq(await L.renewals(first) - before, 2, 'renewals of the first month, a month later');
});

test('the activity lists the payments with their method', async (L) => {
  const m = await L.adult(); const l = await L.lend(m, await L.title());
  eq((await L.activity(m, 'payments')).length, 0, 'payments of a member who never paid');
  await L.open(plus(l.due_on, 20)); await L.close(l);
  const made = [];
  for (const [amount_minor, method] of [[30, 'cash'], [20, 'card'], [10, undefined]]) {
    await L.pay(m, { amount_minor, ...(method && { method }) });
    made.unshift([L.today, amount_minor, method ?? null]);
    await L.later();
  }
  for (const key of [m.key, L.desk.key]) {
    const got = (await L.activity(m, 'payments', key)).map((p) => [p.day, p.amount_minor, p.method === undefined ? 'missing' : p.method]);
    eq(JSON.stringify(got), JSON.stringify(made), 'payments as day, amount_minor and method');
  }
});

test('a guardian reserves for the child', async (L) => {
  const guardian = await L.adult(), child = await L.child(guardian), other = await L.adult();
  const t = await L.title({ for_children: true }), t2 = await L.title({ for_children: true });
  await L.lend(other, t); await L.lend(other, t2);
  const reserve = (who, body) => L.call('POST', '/reservations', who.key, body);
  const r = await L.works(reserve(guardian, { title_id: t.id, member_id: child.id }), 201, 'a guardian reserving for the child');
  ok(sameId(r.member_id, child.id), 'member_id must be the child'); ok(sameId(r.title_id, t.id), 'title_id must be the title'); eq(r.status, 'waiting', 'status');
  ok(has(await L.activity(child, 'reservations'), r), 'the reservation must be in the activity of the child');
  ok(!has(await L.activity(guardian, 'reservations'), r), 'the reservation must not be in the activity of the guardian');
  const own = await L.works(reserve(guardian, { title_id: t2.id }), 201, 'a guardian reserving without member_id');
  ok(sameId(own.member_id, guardian.id), 'member_id without member_id in the request must be the caller');
  const stranger = await reserve(await L.adult(), { title_id: t2.id, member_id: child.id });
  ok(stranger.status >= 400 && stranger.status <= 499, `a member reserving for the child of somebody else: expected a refusal (4xx), got HTTP ${stranger.status}`);
});

test('a person shows how many loans are late', async (L) => {
  const m = await L.adult();
  eq(m.late_loans, 0, 'late_loans of a new member'); eq(L.desk.late_loans, null, 'late_loans of a librarian'); eq((await L.get(L.desk)).late_loans, null, 'late_loans of a librarian');
  const one = await L.lend(m, await L.title()); await L.later(2); const two = await L.lend(m, await L.title());
  const late = async (expected, what) => { eq((await L.get(m)).late_loans, expected, what); eq((await L.get(m, m.key)).late_loans, expected, what); };
  await L.open(one.due_on); await late(0, 'late_loans on the due day');
  await L.later(); await late(1, 'late_loans when one loan is late');
  await L.open(plus(two.due_on, 1)); await late(2, 'late_loans when both loans are late');
  await L.close(one); await late(1, 'late_loans after closing one');
});
