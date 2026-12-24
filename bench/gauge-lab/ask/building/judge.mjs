// The exam of the service of full.md: black-box HTTP tests of its business rules.
// `rules` holds the ids of the rules of rules.json that a service has to meet to pass the test; it is empty for the rest of the brief.
// Every test creates what it needs and passes in any order, on any day and at any hour.
import { randomUUID } from 'node:crypto';
import { eq, ok, isInt, intField, sameId } from '../../../suites/lib.mjs';

const DAY = 86400000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (ms) => { while (Date.now() < ms) await sleep(Math.min(ms - Date.now() + 5, 1000)); };

const dayFrom = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const today = () => dayFrom(0);
const month = () => today().slice(0, 7);
const year = () => Number(today().slice(0, 4));
const stamp = (ms) => new Date(Math.floor(ms / 1000) * 1000).toISOString().slice(0, 19) + 'Z';
const months = (y) => Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`);

// The tests that look at the date do not start in the last seconds of a day (UTC), so that the day is the same until they end.
async function sameDay(room = 20000) {
  const left = DAY - (Date.now() % DAY);
  if (left < room) await until(Date.now() + left + 1000);
}

// ---- answers
function refused(res, what) {
  ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status} with body ${res.text.slice(0, 200)}`);
}
function same(actual, expected, what) {
  ok(actual !== undefined && actual !== null && sameId(actual, expected), `${what}: expected ${expected}, got ${JSON.stringify(actual)}`);
}
const sum = (list, field) => list.reduce((total, x) => total + x[field], 0);
const byMonth = (fees) => [...fees].sort((a, b) => a.month.localeCompare(b.month));

// ---- the calls
function kit(c) {
  let n = 0;
  const name = (what) => `${c.prefix} ${what} ${++n}`;
  const office = c.adminKey;
  const good = async (status, method, path, key, body, headers) => {
    const res = await c.req(method, path, { key, body, headers });
    c.expectStatus(res, status, `${method} ${path}`);
    ok(res.json !== null && typeof res.json === 'object', `${method} ${path}: the answer is not JSON`);
    return res.json;
  };
  const person = async (role) => {
    const p = await good(201, 'POST', '/people', office, { name: name(role), role });
    ok(p.id !== undefined && p.id !== null && typeof p.api_key === 'string' && p.api_key !== '', 'POST /people: "id" or "api_key" is missing');
    return { id: p.id, key: p.api_key };
  };
  const flatsBody = (flats) => ({ name: name('building'), flats: flats.map(([share, owner, tenant], i) => ({ name: `${i + 1}A`, share, owner_id: owner.id, tenant_id: tenant?.id ?? null })) });
  const tryBuilding = (...flats) => c.req('POST', '/buildings', { key: office, body: flatsBody(flats) });
  // Flats are [share, owner, tenant]. They come back in the order in which they were asked for.
  const building = async (...flats) => {
    const b = await good(201, 'POST', '/buildings', office, flatsBody(flats));
    ok(Array.isArray(b.flats) && b.flats.length === flats.length, 'POST /buildings: "flats" does not hold all the flats');
    return { id: b.id, flats: flats.map((_, i) => b.flats.find((f) => f.name === `${i + 1}A`) ?? b.flats[i]) };
  };
  const tryBudget = (b, y, total) => c.req('POST', `/buildings/${b.id}/budgets`, { key: office, body: { year: y, total_minor: total } });
  const budget = async (b, y, total) => {
    const res = await tryBudget(b, y, total);
    c.expectStatus(res, 201, 'POST /buildings/{id}/budgets');
    return res.json;
  };
  const account = async (flat, key = office) => {
    const a = await good(200, 'GET', `/flats/${flat.id}/account`, key);
    intField(a, 'owed_minor', 'account');
    intField(a, 'credit_minor', 'account');
    ok(Array.isArray(a.fees), 'account: "fees" is not a list');
    for (const f of a.fees) ok(/^\d{4}-\d\d$/.test(f?.month) && isInt(f.amount_minor) && isInt(f.paid_minor), `account: a fee is not {"month", "amount_minor", "paid_minor"}: ${JSON.stringify(f)}`);
    return a;
  };
  const tryPay = (flat, amount, date = today(), key = randomUUID()) =>
    c.req('POST', `/flats/${flat.id}/payments`, { key: office, body: { amount_minor: amount, date }, headers: { 'Idempotency-Key': key } });
  const pay = async (...args) => {
    const res = await tryPay(...args);
    c.expectStatus(res, 201, 'POST /flats/{id}/payments');
    return res.json;
  };
  const tryCancel = (payment) => c.req('POST', `/payments/${payment.id}/cancel`, { key: office });
  const tryPut = (flat, owner, tenant) => c.req('PUT', `/flats/${flat.id}`, { key: office, body: { owner_id: owner.id, tenant_id: tenant?.id ?? null } });
  const put = async (...args) => {
    const res = await tryPut(...args);
    c.expectStatus(res, 200, 'PUT /flats/{id}');
    return res.json;
  };
  const tryAsk = (who, flat, place = 'flat') => c.req('POST', '/repairs', { key: who.key, body: { flat_id: flat.id, place, text: name('repair') } });
  const ask = async (...args) => {
    const res = await tryAsk(...args);
    c.expectStatus(res, 201, 'POST /repairs');
    return res.json;
  };
  const tryMove = (repair, body, key = office) => c.req('POST', `/repairs/${repair.id}/status`, { key, body });
  const move = async (...args) => {
    const res = await tryMove(...args);
    c.expectStatus(res, 200, `POST /repairs/{id}/status`);
    return res.json;
  };
  const finish = async (repair, cost) => {
    await move(repair, { status: 'accepted' });
    return move(repair, { status: 'done', cost_minor: cost });
  };
  const list = async (key = office) => {
    const j = await good(200, 'GET', '/repairs', key);
    ok(Array.isArray(j.repairs), 'GET /repairs: "repairs" is not a list');
    return j.repairs;
  };
  const inList = async (repair, key = office) => (await list(key)).find((r) => sameId(r.id, repair.id));
  const tryVote = (b, closes) => c.req('POST', `/buildings/${b.id}/votes`, { key: office, body: { question: name('question'), closes_at: stamp(closes) } });
  const vote = async (b, closes = Date.now() + 10 * DAY) => {
    const res = await tryVote(b, closes);
    c.expectStatus(res, 201, 'POST /buildings/{id}/votes');
    return res.json;
  };
  const tryBallot = (v, who, choice) => c.req('POST', `/votes/${v.id}/ballots`, { key: who.key, body: { choice } });
  const ballot = async (...args) => {
    const res = await tryBallot(...args);
    c.expectStatus(res, 200, 'POST /votes/{id}/ballots');
    return res.json;
  };
  const seeVote = (v, key = office) => good(200, 'GET', `/votes/${v.id}`, key);
  // Leaves every flat of the building with due fees that nobody paid: the budget of last year and the one of this year, so that
  // a flat owes money even in a service that reads the months of only one of them in another way. A service that refuses
  // the first is not judged here.
  const owing = async (b, total = 1200000) => {
    await tryBudget(b, year() - 1, total);
    await budget(b, year(), total);
  };
  return { office, good, name, person, tryBuilding, building, tryBudget, budget, account, tryPay, pay, tryCancel, tryPut, put, tryAsk, ask, tryMove, move, finish, list, inList, tryVote, vote, tryBallot, ballot, seeVote, owing };
}

// A moment for a vote to close: near, on a whole second, with at least 5 s to send the ballots.
const soon = () => Math.ceil(Date.now() / 1000) * 1000 + 5000;
async function closed(k, v, key) {
  await until(Date.parse(v.closes_at) + 300);
  const seen = await k.seeVote(v, key);
  eq(seen.status, 'closed', 'status after closes_at');
  return seen;
}

const list = [];
const test = (name, rules, fn) => list.push({ id: `t${String(list.length + 1).padStart(2, '0')}`, name, rules, fn: (c) => fn(kit(c), c) });

// ------------------------------------------------------------ the rest of the brief

test('health, and a person as it is returned', [], async (k, c) => {
  c.expectStatus(await c.req('GET', '/health'), 200, 'GET /health');
  const keys = new Set();
  for (const role of ['owner', 'tenant']) {
    const name = k.name('person');
    const p = await k.good(201, 'POST', '/people', k.office, { name, role });
    ok(p.id !== undefined && p.id !== null, 'the person has no id');
    eq(p.name, name, 'name');
    eq(p.role, role, 'role');
    ok(typeof p.api_key === 'string' && p.api_key !== '', 'the person has no api_key');
    keys.add(p.api_key);
  }
  eq(keys.size, 2, 'different api keys');
  refused(await c.req('POST', '/people', { key: k.office, body: { name: k.name('person'), role: 'visitor' } }), 'a role that does not exist');
});

test('a building with its flats, as it is returned', [], async (k) => {
  const owner = await k.person('owner'), other = await k.person('owner'), tenant = await k.person('tenant');
  const name = k.name('building');
  const b = await k.good(201, 'POST', '/buildings', k.office, { name, flats: [
    { name: '1A', share: 625, owner_id: owner.id, tenant_id: null }, { name: '2B', share: 125, owner_id: owner.id, tenant_id: tenant.id }, { name: '3C', share: 250, owner_id: other.id, tenant_id: null },
  ] });
  ok(b.id !== undefined && b.id !== null, 'the building has no id');
  eq(b.name, name, 'name');
  eq(b.flats?.length, 3, 'number of flats');
  for (const [flat, share, who, rents] of [['1A', 625, owner, null], ['2B', 125, owner, tenant], ['3C', 250, other, null]]) {
    const f = b.flats.find((x) => x.name === flat);
    ok(f && f.id !== undefined && f.id !== null, `flat ${flat} is missing or has no id`);
    same(f.building_id, b.id, 'building_id');
    eq(f.share, share, 'share');
    same(f.owner_id, who.id, 'owner_id');
    if (rents) same(f.tenant_id, rents.id, 'tenant_id'); else eq(f.tenant_id, null, 'tenant_id');
  }
});

test('changing who owns and who rents a flat', [], async (k) => {
  const [a, b] = [await k.person('owner'), await k.person('owner')], tenant = await k.person('tenant');
  const { id, flats: [flat] } = await k.building([1000, a]);
  let f = await k.put(flat, a, tenant);
  same(f.id, flat.id, 'id');
  same(f.building_id, id, 'building_id');
  eq(f.name, '1A', 'name');
  eq(f.share, 1000, 'share');
  same(f.owner_id, a.id, 'owner_id');
  same(f.tenant_id, tenant.id, 'tenant_id');
  f = await k.put(flat, b, tenant);
  same(f.owner_id, b.id, 'owner_id after the change');
  same(f.tenant_id, tenant.id, 'tenant_id after the change of owner');
  f = await k.put(flat, b, null);
  eq(f.tenant_id, null, 'tenant_id when nobody rents it');
  await k.account(flat, b.key);
});

test('a budget, and the twelve fees of each flat', [], async (k) => {
  const o = await k.person('owner'), y = year() + 2;
  const b = await k.building([125, o], [875, o]);
  const j = await k.budget(b, y, 1200000);
  ok(j?.id !== undefined && j.id !== null, 'the budget has no id');
  same(j.building_id, b.id, 'building_id');
  eq(j.year, y, 'year');
  eq(j.total_minor, 1200000, 'total_minor');
  for (const [flat, amount] of [[b.flats[0], 12500], [b.flats[1], 87500]]) {
    const a = await k.account(flat, o.key);
    same(a.flat_id, flat.id, 'flat_id');
    eq(a.owed_minor, 0, 'owed_minor when no fee is due yet');
    eq(a.credit_minor, 0, 'credit_minor when nobody paid');
    eq(byMonth(a.fees).map((f) => f.month).join(), months(y).join(), 'the months of the fees');
    ok(a.fees.every((f) => f.amount_minor === amount && f.paid_minor === 0), `every fee is ${amount} with nothing paid`);
  }
});

test('who reads an account', [], async (k, c) => {
  const [a, b] = [await k.person('owner'), await k.person('owner')], tenant = await k.person('tenant');
  const { flats: [flat] } = await k.building([600, a, tenant], [400, b]);
  await k.account(flat);
  await k.account(flat, a.key);
  for (const [who, key] of [['the tenant', tenant.key], ['the owner of another flat', b.key], ['nobody', undefined], ['a key that does not exist', `${c.prefix}-none`]]) {
    refused(await c.req('GET', `/flats/${flat.id}/account`, { key }), `the account read by ${who}`);
  }
});

test('a payment as it is returned, recorded and cancelled', [], async (k) => {
  const o = await k.person('owner');
  const { flats: [flat] } = await k.building([1000, o]);
  const date = dayFrom(-3);
  const p = await k.pay(flat, 12500, date);
  const check = (x, status) => {
    same(x.flat_id, flat.id, 'flat_id');
    eq(x.status, status, 'status');
    eq(x.amount_minor, 12500, 'amount_minor');
    eq(x.date, date, 'date');
  };
  ok(p.id !== undefined && p.id !== null, 'the payment has no id');
  check(p, 'recorded');
  const j = await k.good(200, 'POST', `/payments/${p.id}/cancel`, k.office);
  same(j.id, p.id, 'id');
  check(j, 'cancelled');
});

test('no money is lost: what the fees used and the credit add up to the payments', [], async (k) => {
  const o = await k.person('owner');
  const b = await k.building([500, o], [500, o]);
  const [flat, other] = b.flats;
  await k.pay(flat, 30000);
  eq((await k.account(flat)).credit_minor, 30000, 'credit_minor of a flat without fees');
  await k.budget(b, year(), 1200000);
  await k.budget(b, year() + 1, 1200000);
  await k.pay(flat, 45000);
  const a = await k.account(flat, o.key);
  ok(a.fees.every((f) => f.paid_minor >= 0 && f.paid_minor <= f.amount_minor), 'no fee is paid more than its amount');
  eq(sum(a.fees, 'paid_minor') + a.credit_minor, 75000, 'paid plus credit');
  const n = await k.account(other);
  eq(sum(n.fees, 'paid_minor') + n.credit_minor, 0, 'paid plus credit of the flat that paid nothing');
});

test('a repair as it is returned, and who asks for it', [], async (k) => {
  const [a, b] = [await k.person('owner'), await k.person('owner')], tenant = await k.person('tenant'), out = await k.person('tenant');
  const { flats: [flat] } = await k.building([500, a, tenant], [500, b]);
  for (const [who, place] of [[a, 'shared'], [tenant, 'flat']]) {
    const text = k.name('repair');
    const r = await k.good(201, 'POST', '/repairs', who.key, { flat_id: flat.id, place, text });
    ok(r.id !== undefined && r.id !== null, 'the repair has no id');
    same(r.flat_id, flat.id, 'flat_id');
    same(r.person_id, who.id, 'person_id');
    eq(r.place, place, 'place');
    eq(r.text, text, 'text');
    eq(r.status, 'asked', 'status');
    eq(r.note, null, 'note');
    eq(r.cost_minor, null, 'cost_minor');
    ok(typeof r.created_at === 'string' && Math.abs(Date.parse(r.created_at) - Date.now()) < 120000, `created_at is not the time of the request: ${r.created_at}`);
  }
  refused(await k.tryAsk(b, flat), 'a repair in the flat of another owner');
  refused(await k.tryAsk(out, flat), 'a repair asked for by a tenant of no flat');
});

test('the life of a repair, with its notes and its cost', [], async (k) => {
  const o = await k.person('owner');
  const { flats: [flat] } = await k.building([1000, o]);
  const r = await k.ask(o, flat);
  refused(await k.tryMove(r, { status: 'done', cost_minor: 8000 }), 'from asked to done');
  let j = await k.move(r, { status: 'accepted', note: 'The plumber comes on Monday' });
  same(j.id, r.id, 'id');
  eq(j.status, 'accepted', 'status');
  eq(j.note, 'The plumber comes on Monday', 'note');
  eq(j.cost_minor, null, 'cost_minor before it is done');
  j = await k.move(r, { status: 'done', cost_minor: 8000, note: 'New tap' });
  eq(j.status, 'done', 'status');
  eq(j.note, 'New tap', 'the last note');
  eq(j.cost_minor, 8000, 'cost_minor');
  const seen = await k.inList(r, o.key);
  ok(seen, 'the person who asked does not see the repair');
  eq(seen.status, 'done', 'status in the list');
  eq(seen.cost_minor, 8000, 'cost_minor in the list');
  const no = await k.ask(o, flat);
  j = await k.move(no, { status: 'rejected', note: 'It is not broken' });
  eq(j.status, 'rejected', 'status');
  eq(j.note, 'It is not broken', 'note');
  refused(await k.tryMove(no, { status: 'done', cost_minor: 8000 }), 'from rejected to done');
});

test('who changes the status of a repair', [], async (k) => {
  const o = await k.person('owner'), tenant = await k.person('tenant');
  const { flats: [flat] } = await k.building([1000, o, tenant]);
  const r = await k.ask(tenant, flat);
  refused(await k.tryMove(r, { status: 'accepted' }, tenant.key), 'accepted by the person who asked');
  refused(await k.tryMove(r, { status: 'cancelled' }, o.key), 'cancelled by another person');
  refused(await k.tryMove(r, { status: 'cancelled' }), 'cancelled by the office');
  eq((await k.inList(r)).status, 'asked', 'status after the refusals');
  eq((await k.move(r, { status: 'cancelled' }, tenant.key)).status, 'cancelled', 'status after the person cancels it');
});

test('the list of repairs: the office, the person who asked, and the others', [], async (k, c) => {
  const [a, b, out] = [await k.person('owner'), await k.person('owner'), await k.person('owner')], tenant = await k.person('tenant');
  const { flats: [flat] } = await k.building([500, a, tenant], [500, b]);
  await k.building([1000, out]);
  const inside = await k.ask(a, flat), shared = await k.ask(a, flat, 'shared');
  for (const r of [inside, shared]) {
    ok(await k.inList(r), 'the office does not see a repair');
    ok(await k.inList(r, a.key), 'the person who asked does not see the repair');
    ok(!(await k.inList(r, out.key)), 'an owner of another building sees the repair');
  }
  ok(!(await k.inList(inside, b.key)), 'the owner of another flat sees a repair inside this one');
  ok(!(await k.inList(inside, tenant.key)), 'the tenant sees a repair inside the flat that the owner asked for');
  refused(await c.req('GET', '/repairs'), 'the list without a key');
});

test('a vote as it is returned, and who sees it', [], async (k, c) => {
  const o = await k.person('owner'), out = await k.person('owner');
  const b = await k.building([1000, o]);
  await k.building([1000, out]);
  const closes = stamp(Date.now() + 5 * DAY), question = k.name('question');
  const v = await k.good(201, 'POST', `/buildings/${b.id}/votes`, k.office, { question, closes_at: closes });
  ok(v.id !== undefined && v.id !== null, 'the vote has no id');
  for (const x of [v, await k.seeVote(v), await k.seeVote(v, o.key)]) {
    same(x.id, v.id, 'id');
    same(x.building_id, b.id, 'building_id');
    eq(x.question, question, 'question');
    eq(x.status, 'open', 'status');
    eq(Date.parse(x.closes_at), Date.parse(closes), 'closes_at');
    eq(x.result, null, 'result while the vote is open');
    ok('yes' in x && 'no' in x, '"yes" or "no" is missing');
  }
  refused(await c.req('GET', `/votes/${v.id}`, { key: out.key }), 'a vote seen by an owner of another building');
  refused(await k.tryVote(b, Date.now() - DAY), 'a vote that closes in the past');
});

test('who votes, and with what', [], async (k, c) => {
  const o = await k.person('owner'), out = await k.person('owner'), tenant = await k.person('tenant');
  const b = await k.building([1000, o, tenant]);
  await k.building([1000, out]);
  const v = await k.vote(b);
  refused(await k.tryBallot(v, out, 'yes'), 'the ballot of an owner of another building');
  refused(await k.tryBallot(v, tenant, 'yes'), 'the ballot of a tenant');
  refused(await k.tryBallot(v, { key: k.office }, 'yes'), 'the ballot of the office');
  refused(await k.tryBallot(v, o, 'maybe'), 'a choice that does not exist');
  const j = await k.ballot(v, o, 'yes');
  same(j.vote_id, v.id, 'vote_id');
  eq(j.choice, 'yes', 'choice');
  const seen = await k.seeVote(v);
  ok(seen.yes > 0, 'the office does not see the ballot in "yes"');
  eq(seen.no, 0, 'no');
});

test('a vote closes by itself, with its result', [], async (k) => {
  const [a, b, d] = [await k.person('owner'), await k.person('owner'), await k.person('owner')];
  const home = await k.building([400, a], [400, b], [200, d]);
  const at = soon();
  const won = await k.vote(home, at), lost = await k.vote(home, at);
  for (const [who, one, two] of [[a, 'yes', 'no'], [b, 'yes', 'no'], [d, 'no', 'yes']]) {
    await k.ballot(won, who, one);
    await k.ballot(lost, who, two);
  }
  eq((await k.seeVote(won)).result, null, 'result while the vote is open');
  eq((await closed(k, won)).result, 'passed', 'result when yes won');
  eq((await closed(k, lost)).result, 'failed', 'result when no won');
  eq((await closed(k, won, a.key)).result, 'passed', 'result for an owner');
  refused(await k.tryBallot(won, a, 'yes'), 'a ballot after the vote is closed');
});

test('what only the office does', [], async (k, c) => {
  const o = await k.person('owner'), tenant = await k.person('tenant');
  const b = await k.building([1000, o, tenant]);
  const [flat] = b.flats;
  const p = await k.pay(flat, 5000);
  const calls = [
    ['POST', '/people', { name: k.name('person'), role: 'owner' }],
    ['POST', '/buildings', { name: k.name('building'), flats: [{ name: '1A', share: 1000, owner_id: o.id, tenant_id: null }] }],
    ['PUT', `/flats/${flat.id}`, { owner_id: o.id, tenant_id: null }],
    ['POST', `/buildings/${b.id}/budgets`, { year: year() + 2, total_minor: 1200000 }],
    ['POST', `/flats/${flat.id}/payments`, { amount_minor: 5000, date: today() }],
    ['POST', `/payments/${p.id}/cancel`, undefined],
    ['POST', `/buildings/${b.id}/votes`, { question: k.name('question'), closes_at: stamp(Date.now() + 5 * DAY) }],
  ];
  for (const [method, path, body] of calls) {
    for (const [who, key] of [['an owner', o.key], ['a tenant', tenant.key], ['nobody', undefined]]) {
      refused(await c.req(method, path, { key, body, headers: { 'Idempotency-Key': randomUUID() } }), `${method} ${path} by ${who}`);
    }
  }
  const a = await k.account(flat);
  eq(a.credit_minor, 5000, 'credit_minor after the refusals');
  eq(a.fees.length, 0, 'fees after the refusals');
});

// ------------------------------------------------------------ one rule each

test('shares that add up to more or less than the whole', ['r01'], async (k) => {
  const o = await k.person('owner');
  refused(await k.tryBuilding([500, o], [499, o]), 'shares that add up to 999');
  refused(await k.tryBuilding([500, o], [501, o]), 'shares that add up to 1001');
  await k.building([333, o], [333, o], [334, o]);
});

test('one tenant in two flats', ['r02'], async (k) => {
  const o = await k.person('owner'), [t, u] = [await k.person('tenant'), await k.person('tenant')];
  const { flats: [first, second] } = await k.building([500, o, t], [500, o]);
  refused(await k.tryPut(second, o, t), 'the tenant of a flat put in a second one');
  refused(await k.tryBuilding([1000, o, t]), 'a new building with the tenant of another flat');
  refused(await k.tryBuilding([500, o, u], [500, o, u]), 'a new building with the same tenant twice');
  await k.put(first, o, null);
  same((await k.put(second, o, t)).tenant_id, t.id, 'tenant_id after moving to the second flat');
});

test('the owner changes while the flat owes', ['r03'], async (k) => {
  await sameDay();
  const [a, b] = [await k.person('owner'), await k.person('owner')], t = await k.person('tenant');
  const home = await k.building([1000, a]);
  const [flat] = home.flats;
  await k.owing(home);
  refused(await k.tryPut(flat, b, null), 'a change of owner while the flat owes money');
  same((await k.put(flat, a, t)).tenant_id, t.id, 'a new tenant while the flat owes money');
  await k.pay(flat, (await k.account(flat)).owed_minor);
  same((await k.put(flat, b, t)).owner_id, b.id, 'owner_id once the flat owes nothing');
});

test('the owner changes while a vote is open', ['r04'], async (k) => {
  const [a, b] = [await k.person('owner'), await k.person('owner')], t = await k.person('tenant');
  const home = await k.building([1000, a]);
  const [flat] = home.flats;
  const v = await k.vote(home, soon());
  refused(await k.tryPut(flat, b, null), 'a change of owner while a vote is open');
  same((await k.put(flat, a, t)).tenant_id, t.id, 'a new tenant while a vote is open');
  await closed(k, v);
  same((await k.put(flat, b, t)).owner_id, b.id, 'owner_id once the vote is closed');
});

test('the repairs of a tenant who leaves', ['r05'], async (k) => {
  const o = await k.person('owner'), [t, u] = [await k.person('tenant'), await k.person('tenant')];
  const { flats: [flat, other] } = await k.building([500, o, t], [500, o, u]);
  const asked = await k.ask(t, flat), accepted = await k.ask(t, flat), byOwner = await k.ask(o, flat), next = await k.ask(u, other);
  await k.move(accepted, { status: 'accepted' });
  await k.put(flat, o, null);
  const status = async (r) => (await k.inList(r))?.status;
  eq(await status(asked), 'cancelled', 'the repair in asked');
  eq(await status(accepted), 'accepted', 'the repair in accepted');
  eq(await status(byOwner), 'asked', 'the repair that the owner asked for');
  eq(await status(next), 'asked', 'the repair of the tenant of another flat');
  await k.put(other, o, t);
  eq(await status(next), 'cancelled', 'the repair in asked of a tenant replaced by another');
});

test('the part of a flat for the year, in whole cents', ['r06'], async (k) => {
  const o = await k.person('owner'), y = year() + 2;
  // The part of the first flat is always near 1200, which is twelve times 100, so no cents are left over.
  for (const [share, total, what] of [[500, 2399, '1199.5'], [200, 6002, '1200.4'], [200, 5998, '1199.6']]) {
    const b = await k.building([share, o], [1000 - share, o]);
    await k.budget(b, y, total);
    const { fees } = await k.account(b.flats[0]);
    eq(sum(fees, 'amount_minor'), 1200, `the fees of a year whose part is ${what} cents`);
  }
});

test('the cents left over in the twelve fees', ['r07'], async (k) => {
  const o = await k.person('owner'), y = year() + 2;
  for (const [total, each, december] of [[12007, 1000, 1007], [12011, 1000, 1011]]) {
    const b = await k.building([1000, o]);
    await k.budget(b, y, total);
    const fees = byMonth((await k.account(b.flats[0])).fees);
    eq(fees.map((f) => f.amount_minor).join(), [...Array(11).fill(each), december].join(), `the fees of ${total}`);
  }
});

test('the day from which a fee is due', ['r08'], async (k) => {
  await sameDay();
  const o = await k.person('owner');
  const b = await k.building([1000, o]);
  await k.budget(b, year(), 1200000);
  await k.budget(b, year() + 1, 1200000);
  const a = await k.account(b.flats[0]);
  ok(a.fees.some((f) => f.month === month()), 'the fee of this month is missing');
  eq(a.owed_minor, sum(a.fees.filter((f) => f.month <= month()), 'amount_minor'), 'owed_minor is the fees up to this month');
});

test('a budget entered after its year', ['r09'], async (k) => {
  await sameDay();
  const o = await k.person('owner'), y = year() - 1;
  const b = await k.building([1000, o]);
  await k.budget(b, y, 1200000);
  const a = await k.account(b.flats[0]);
  eq(byMonth(a.fees).map((f) => f.month).join(), months(y).join(), 'the months of the fees');
  eq(a.owed_minor, 1200000, 'owed_minor');
});

test('two budgets for one year', ['r10'], async (k) => {
  const o = await k.person('owner'), y = year() + 2;
  const [b, other] = [await k.building([1000, o]), await k.building([1000, o])];
  await k.budget(b, y, 1200000);
  refused(await k.tryBudget(b, y, 2400000), 'a second budget for the same building and year');
  const { fees } = await k.account(b.flats[0]);
  eq(fees.length, 12, 'number of fees after the refusal');
  eq(sum(fees, 'amount_minor'), 1200000, 'the fees after the refusal');
  await k.budget(b, y + 1, 1200000);
  await k.budget(other, y, 1200000);
});

test('the order of the fees', ['r11'], async (k) => {
  const o = await k.person('owner'), y = year() + 2;
  const b = await k.building([1000, o]);
  for (const x of [y + 1, y, y + 2]) await k.budget(b, x, 1200000);
  eq((await k.account(b.flats[0])).fees.map((f) => f.month).join(), [y, y + 1, y + 2].flatMap(months).join(), 'the months of the fees');
});

test('which fees a payment covers', ['r12'], async (k) => {
  await sameDay();
  const o = await k.person('owner');
  const b = await k.building([1000, o]);
  const [flat] = b.flats;
  await k.finish(await k.ask(o, flat), 777);
  await k.owing(b, 600000);
  // The oldest first and, inside a month, the monthly one before the one of the repair.
  const order = (fees) => byMonth(fees).sort((x, y) => x.month.localeCompare(y.month) || (x.amount_minor === 777) - (y.amount_minor === 777));
  const [first, second] = order((await k.account(flat)).fees);
  let money = first.amount_minor + (second?.month <= month() ? Math.floor(second.amount_minor / 2) : 0);
  await k.pay(flat, money);
  const a = await k.account(flat);
  for (const f of order(a.fees)) {
    const paid = Math.min(money, f.amount_minor);
    eq(f.paid_minor, paid, `paid_minor of the fee of ${f.month}`);
    money -= paid;
  }
});

test('money left over', ['r13'], async (k) => {
  await sameDay();
  const o = await k.person('owner');
  const b = await k.building([1000, o]);
  const [flat] = b.flats;
  await k.budget(b, year() + 2, 1200000);
  await k.pay(flat, 30000);
  let a = await k.account(flat);
  eq(a.credit_minor, 30000, 'credit_minor when no fee is due');
  eq(sum(a.fees, 'paid_minor'), 0, 'paid of the fees that are not due');
  eq(a.owed_minor, 0, 'owed_minor when no fee is due');
  await k.owing(b);
  a = await k.account(flat);
  eq(a.credit_minor, 0, 'credit_minor once there are fees due');
  eq(sum(a.fees, 'paid_minor'), 30000, 'paid of the fees that are due');
  await k.pay(flat, a.owed_minor + 4000);
  a = await k.account(flat);
  eq(a.owed_minor, 0, 'owed_minor after paying more than what was owed');
  eq(a.credit_minor, 4000, 'credit_minor after paying more than what was owed');
});

test('the date of a payment', ['r14'], async (k) => {
  await sameDay();
  const o = await k.person('owner');
  const { flats: [flat] } = await k.building([1000, o]);
  refused(await k.tryPay(flat, 1000, dayFrom(1)), 'a payment with the date of tomorrow');
  refused(await k.tryPay(flat, 1000, dayFrom(40)), 'a payment with a date in 40 days');
  await k.pay(flat, 2000, today());
  await k.pay(flat, 4000, dayFrom(-90));
  eq((await k.account(flat)).credit_minor, 6000, 'credit_minor');
});

test('a payment sent twice', ['r15'], async (k) => {
  await sameDay();
  const o = await k.person('owner');
  const { flats: [flat, other] } = await k.building([500, o], [500, o]);
  const key = randomUUID();
  const first = await k.pay(flat, 5000, today(), key);
  const again = await k.tryPay(flat, 5000, today(), key);
  ok(again.status === 200 || again.status === 201, `the repeated payment: expected the first answer, got ${again.status}`);
  same(again.json?.id, first.id, 'id of the repeated payment');
  eq((await k.account(flat)).credit_minor, 5000, 'credit_minor after the repeated payment');
  refused(await k.tryPay(flat, 6000, today(), key), 'the same key with another amount');
  refused(await k.tryPay(other, 5000, today(), key), 'the same key with another flat');
  eq((await k.account(flat)).credit_minor, 5000, 'credit_minor after the refusals');
  const next = await k.pay(flat, 5000);
  ok(!sameId(next.id, first.id), 'an equal payment with another key is another payment');
  eq((await k.account(flat)).credit_minor, 10000, 'credit_minor after the payment with another key');
});

test('until when a payment is cancelled', ['r16'], async (k) => {
  await sameDay();
  const o = await k.person('owner');
  const { flats: [flat] } = await k.building([1000, o]);
  const inTime = await k.pay(flat, 1000, dayFrom(-60)), late = await k.pay(flat, 2000, dayFrom(-61)), older = await k.pay(flat, 4000, dayFrom(-200));
  refused(await k.tryCancel(late), 'cancelling 61 days after the date');
  refused(await k.tryCancel(older), 'cancelling 200 days after the date');
  const res = await k.tryCancel(inTime);
  eq(res.status, 200, 'cancelling 60 days after the date');
  eq(res.json?.status, 'cancelled', 'status');
});

test('the account after a payment is cancelled', ['r17'], async (k) => {
  await sameDay();
  const o = await k.person('owner');
  const b = await k.building([500, o], [500, o]);
  // Two equal flats. The second one never gets the payment that the first one loses.
  const [flat, twin] = b.flats;
  await k.owing(b);
  const lost = await k.pay(flat, 70000);
  await k.pay(flat, 10000);
  await k.pay(twin, 10000);
  eq((await k.tryCancel(lost)).status, 200, 'cancelling the payment');
  const [a, t] = [await k.account(flat), await k.account(twin)];
  eq(a.owed_minor, t.owed_minor, 'owed_minor');
  eq(a.credit_minor, t.credit_minor, 'credit_minor');
  const lines = (x) => x.fees.map((f) => `${f.month} ${f.paid_minor}/${f.amount_minor}`).join();
  eq(lines(a), lines(t), 'the fees');
});

test('cancelling a payment again', ['r18'], async (k) => {
  const o = await k.person('owner');
  const { flats: [flat] } = await k.building([1000, o]);
  await k.pay(flat, 3000);
  const p = await k.pay(flat, 1000);
  eq((await k.tryCancel(p)).status, 200, 'cancelling the payment');
  const before = await k.account(flat);
  const again = await k.tryCancel(p);
  eq(again.status, 200, 'cancelling it again');
  same(again.json?.id, p.id, 'id');
  eq(again.json?.status, 'cancelled', 'status');
  eq(again.json?.amount_minor, 1000, 'amount_minor');
  const after = await k.account(flat);
  eq(after.credit_minor, before.credit_minor, 'credit_minor after cancelling it again');
});

test('until when a repair is cancelled', ['r19'], async (k) => {
  const o = await k.person('owner');
  const { flats: [flat] } = await k.building([1000, o]);
  const [accepted, rejected, asked] = [await k.ask(o, flat), await k.ask(o, flat), await k.ask(o, flat)];
  await k.move(accepted, { status: 'accepted' });
  await k.move(rejected, { status: 'rejected', note: 'It is not broken' });
  refused(await k.tryMove(accepted, { status: 'cancelled' }, o.key), 'cancelling a repair in accepted');
  refused(await k.tryMove(rejected, { status: 'cancelled' }, o.key), 'cancelling a repair in rejected');
  eq((await k.inList(accepted))?.status, 'accepted', 'status after the refusal');
  eq((await k.move(asked, { status: 'cancelled' }, o.key)).status, 'cancelled', 'status of the one in asked');
});

test('a repair rejected without saying why', ['r20'], async (k) => {
  const o = await k.person('owner');
  const { flats: [flat] } = await k.building([1000, o]);
  const r = await k.ask(o, flat);
  refused(await k.tryMove(r, { status: 'rejected' }), 'rejecting without a note');
  eq((await k.inList(r))?.status, 'asked', 'status after the refusal');
  const j = await k.move(r, { status: 'rejected', note: 'It is not broken' });
  eq(j.status, 'rejected', 'status');
  eq(j.note, 'It is not broken', 'note');
});

test('who pays for a repair', ['r21'], async (k) => {
  await sameDay();
  const o = await k.person('owner');
  const b = await k.building([500, o], [500, o]);
  const [flat, other] = b.flats;
  const inside = await k.ask(o, flat), shared = await k.ask(o, flat, 'shared');
  await k.budget(b, year(), 1200000);
  await k.finish(shared, 9001);
  await k.finish(inside, 8001);
  const { fees } = await k.account(flat);
  const mine = fees.filter((f) => f.amount_minor !== 50000);
  eq(mine.length, 1, 'number of fees that are not monthly');
  eq(mine[0].amount_minor, 8001, 'amount_minor');
  eq(mine[0].month, month(), 'month');
  ok(fees.indexOf(mine[0]) > fees.findIndex((f) => f.month === month() && f.amount_minor === 50000), 'the fee of the repair is not after the monthly one');
  ok((await k.account(other)).fees.every((f) => f.amount_minor === 50000), 'the other flat pays for a repair');
});

test('who asks for a repair in the shared parts', ['r22'], async (k) => {
  const o = await k.person('owner'), t = await k.person('tenant');
  const { flats: [flat] } = await k.building([1000, o, t]);
  refused(await k.tryAsk(t, flat, 'shared'), 'a shared repair asked for by a tenant');
  eq((await k.ask(t, flat)).place, 'flat', 'place of the repair of the tenant');
  eq((await k.ask(o, flat, 'shared')).place, 'shared', 'place of the repair of the owner');
});

test('how many repairs one person has waiting', ['r23'], async (k) => {
  const o = await k.person('owner'), t = await k.person('tenant');
  const { flats: [flat, other] } = await k.building([500, o, t], [500, o]);
  const first = await k.ask(o, flat);
  await k.ask(o, other);
  await k.ask(o, other);
  refused(await k.tryAsk(o, flat), 'the fourth repair waiting');
  await k.ask(t, flat);
  await k.move(first, { status: 'accepted' });
  await k.ask(o, flat);
  refused(await k.tryAsk(o, other), 'the fourth repair waiting, after one was accepted');
});

test('repairs in a flat with unpaid fees', ['r24'], async (k) => {
  await sameDay();
  const o = await k.person('owner');
  const b = await k.building([1000, o]);
  const [flat] = b.flats;
  // Three fees come from repairs and many more from a late budget, so there are three due fees even if one of the two charges nothing.
  await k.finish(await k.ask(o, flat), 1000);
  await k.finish(await k.ask(o, flat), 1000);
  await k.finish(await k.ask(o, flat), 1000);
  await k.owing(b);
  refused(await k.tryAsk(o, flat), 'a repair inside a flat with three or more due fees');
  eq((await k.ask(o, flat, 'shared')).status, 'asked', 'status of a shared repair');
});

test('who sees the repairs of the shared parts', ['r25'], async (k) => {
  const [a, b] = [await k.person('owner'), await k.person('owner')], [t, u] = [await k.person('tenant'), await k.person('tenant')];
  const { flats: [flat] } = await k.building([500, a, t], [500, b, u]);
  const r = await k.ask(a, flat, 'shared');
  for (const [who, p] of [['the tenant of the same flat', t], ['the owner of another flat', b], ['the tenant of another flat', u]]) {
    ok(await k.inList(r, p.key), `${who} does not see the shared repair`);
  }
});

test('the owner sees the repairs inside the flat', ['r26'], async (k) => {
  const [a, b] = [await k.person('owner'), await k.person('owner')], t = await k.person('tenant');
  const { flats: [flat] } = await k.building([1000, a, t]);
  const r = await k.ask(t, flat);
  ok(await k.inList(r, a.key), 'the owner does not see the repair of the tenant');
  await k.put(flat, b, t);
  ok(await k.inList(r, b.key), 'the new owner does not see the repair of the tenant');
  ok(!(await k.inList(r, a.key)), 'the old owner still sees the repair of the tenant');
});

test('the order of the repairs', ['r27'], async (k) => {
  const o = await k.person('owner');
  const { flats: [flat] } = await k.building([1000, o]);
  const asked = [];
  for (let i = 0; i < 3; i++) {
    if (i) await sleep(1100);
    asked.unshift(String((await k.ask(o, flat)).id));
  }
  eq((await k.list(o.key)).map((r) => String(r.id)).join(), asked.join(), 'the list of the owner');
  eq((await k.list()).map((r) => String(r.id)).filter((id) => asked.includes(id)).join(), asked.join(), 'the list of the office');
});

test('how long a vote lasts', ['r28'], async (k) => {
  const o = await k.person('owner');
  const b = await k.building([1000, o]);
  refused(await k.tryVote(b, Date.now() + 30 * DAY + 3600000), 'a vote of 30 days and one hour');
  refused(await k.tryVote(b, Date.now() + 90 * DAY), 'a vote of 90 days');
  eq((await k.vote(b, Date.now() + 30 * DAY)).status, 'open', 'status of a vote of 30 days');
});

test('what a ballot weighs', ['r29'], async (k) => {
  const [a, b, d] = [await k.person('owner'), await k.person('owner'), await k.person('owner')];
  const home = await k.building([200, a], [350, b], [250, a], [150, d], [50, d]);
  const v = await k.vote(home);
  await k.ballot(v, a, 'yes');
  await k.ballot(v, b, 'no');
  let seen = await k.seeVote(v);
  eq(seen.yes, 450, 'yes');
  eq(seen.no, 350, 'no');
  await k.ballot(v, d, 'yes');
  seen = await k.seeVote(v);
  eq(seen.yes, 650, 'yes after the third ballot');
  eq(seen.no, 350, 'no after the third ballot');
});

test('voting again', ['r30'], async (k) => {
  const o = await k.person('owner');
  const v = await k.vote(await k.building([1000, o]));
  await k.ballot(v, o, 'yes');
  eq((await k.ballot(v, o, 'no')).choice, 'no', 'the new choice');
  const seen = await k.seeVote(v);
  eq(seen.yes, 0, 'yes after the change');
  ok(seen.no > 0, 'the new choice is not in "no"');
});

test('voting with money owed', ['r31'], async (k) => {
  await sameDay();
  const o = await k.person('owner');
  const home = await k.building([500, o], [500, o]), free = await k.building([1000, o]);
  const [v, w] = [await k.vote(home), await k.vote(free)];
  await k.owing(home);
  refused(await k.tryBallot(v, o, 'yes'), 'the ballot of an owner whose flats owe money');
  await k.ballot(w, o, 'yes');
  await k.pay(home.flats[0], (await k.account(home.flats[0])).owed_minor);
  refused(await k.tryBallot(v, o, 'yes'), 'the ballot of an owner with one flat that owes money');
  await k.pay(home.flats[1], (await k.account(home.flats[1])).owed_minor);
  await k.ballot(v, o, 'yes');
});

test('who sees how a vote goes', ['r32'], async (k) => {
  const [a, b] = [await k.person('owner'), await k.person('owner')];
  const v = await k.vote(await k.building([500, a], [500, b]), soon());
  await k.ballot(v, a, 'yes');
  await k.ballot(v, b, 'yes');
  const office = await k.seeVote(v), mine = await k.seeVote(v, a.key);
  ok(office.yes > 0 && office.no === 0, 'the office does not see the totals of an open vote');
  eq(mine.yes, null, 'yes for an owner while the vote is open');
  eq(mine.no, null, 'no for an owner while the vote is open');
  const end = await closed(k, v, a.key);
  eq(end.yes, office.yes, 'yes for an owner once the vote is closed');
  eq(end.no, 0, 'no for an owner once the vote is closed');
});

test('both sides with the same total', ['r33'], async (k) => {
  const [a, b] = [await k.person('owner'), await k.person('owner')];
  const v = await k.vote(await k.building([500, a], [500, b]), soon());
  await k.ballot(v, a, 'yes');
  await k.ballot(v, b, 'no');
  const end = await closed(k, v);
  eq(end.yes, end.no, 'the two totals');
  eq(end.result, 'failed', 'result');
});

test('how many owners have to vote', ['r34'], async (k) => {
  const [a, b, d] = [await k.person('owner'), await k.person('owner'), await k.person('owner')];
  const three = await k.building([600, a], [200, b], [200, d]);
  const half = await k.building([600, a], [100, b], [100, b], [200, b]);
  const at = soon();
  const [few, enough, nobody] = [await k.vote(three, at), await k.vote(half, at), await k.vote(three, at)];
  await k.ballot(few, a, 'yes');
  await k.ballot(enough, a, 'yes');
  eq((await closed(k, few)).result, 'failed', 'result with one owner of three');
  eq((await closed(k, enough)).result, 'passed', 'result with one owner of two');
  eq((await closed(k, nobody)).result, 'failed', 'result when nobody voted');
});

// ------------------------------------------------------------ several rules together

test('half a cent and the cents left over', ['r06', 'r07'], async (k) => {
  const o = await k.person('owner');
  const b = await k.building([500, o], [500, o]);
  await k.budget(b, year() + 2, 2401);
  for (const flat of b.flats) {
    const fees = byMonth((await k.account(flat)).fees);
    eq(fees.map((f) => f.amount_minor).join(), [...Array(11).fill(100), 101].join(), 'the fees of a part of 1200.5 cents');
  }
});

test('this year entered today', ['r08', 'r09'], async (k) => {
  await sameDay();
  const o = await k.person('owner');
  const b = await k.building([125, o], [875, o]);
  await k.budget(b, year(), 1200000);
  const a = await k.account(b.flats[0], o.key);
  eq(a.fees.length, 12, 'number of fees');
  eq(a.owed_minor, 12500 * Number(month().slice(5)), 'owed_minor');
});

test('ten months and a part', ['r09', 'r12'], async (k) => {
  await sameDay();
  const o = await k.person('owner');
  const b = await k.building([125, o], [875, o]);
  await k.budget(b, year() - 1, 1200000);
  await k.pay(b.flats[0], 130000);
  const a = await k.account(b.flats[0], o.key);
  eq(a.owed_minor, 20000, 'owed_minor');
  eq(a.credit_minor, 0, 'credit_minor');
  eq(byMonth(a.fees).map((f) => f.paid_minor).join(), [...Array(10).fill(12500), 5000, 0].join(), 'paid_minor of the fees');
});

test('a repair to pay now', ['r08', 'r21'], async (k) => {
  await sameDay();
  const o = await k.person('owner');
  const { flats: [flat] } = await k.building([1000, o]);
  await k.finish(await k.ask(o, flat), 8000);
  eq((await k.account(flat)).owed_minor, 8000, 'owed_minor once the repair is done');
  await k.pay(flat, 8000);
  const a = await k.account(flat);
  eq(a.owed_minor, 0, 'owed_minor once it is paid');
  eq(a.credit_minor, 0, 'credit_minor once it is paid');
});

export const tests = list;
