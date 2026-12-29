// The exam of the repair workshop of full.md: black-box HTTP tests of its business rules.
// `rules` holds the ids of the rules of rules.json that a service has to meet to pass the test; it is empty for the rest of the brief.
// Every day and month is given in the calls, so the result does not depend on the hour or the day of the run.
import { randomUUID } from 'node:crypto';
import { eq, ok, intField, sameId } from '../../../suites/lib.mjs';

const DAY = 86400000;
const day = (n = 0, from = '2031-03-03') => new Date(Date.parse(from) + n * DAY).toISOString().slice(0, 10);
const same = (a, b, what) => ok(a !== undefined && a !== null && sameId(a, b), `${what}: expected ${b}, got ${JSON.stringify(a)}`);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got HTTP ${res.status}`);
const has = (list, r) => list.some((x) => sameId(x.id, r.id));
const fields = (o, names, what) => { for (const f of names) ok(o?.[f] !== undefined, `${what}: field "${f}" is missing`); };
const REPAIR = ['id', 'customer_id', 'technician_id', 'kind', 'item', 'problem', 'urgent', 'wet', 'unlock_code', 'status', 'outcome', 'minutes', 'parts', 'quoted_minor', 'checkup_minor', 'labour_minor', 'parts_minor', 'total_minor', 'paid_minor', 'received_on', 'quoted_on', 'ready_on', 'delivered_on', 'guarantee_until', 'guarantee_of'];
const BILL = ['total_minor', 'storage_minor', 'due_minor', 'paid_minor', 'left_minor'];
const REPORT = ['received', 'repaired', 'declined', 'given_up', 'labour_minor', 'parts_minor', 'checkups_minor', 'storage_minor'];

function kit(ctx) {
  let n = 0;
  const w = { admin: { key: ctx.adminKey } };
  const name = (what) => `${ctx.prefix} ${what} ${++n}`;
  w.call = (method, path, who, body, headers) => ctx.req(method, path, { key: who?.key, body, headers });
  w.once = (path, who, body, idem = randomUUID()) => w.call('POST', path, who, body, { 'Idempotency-Key': idem });
  w.good = (res, status, what) => { ctx.expectStatus(res, status, what); ok(res.json && typeof res.json === 'object', `${what}: a JSON object expected`); return res.json; };
  w.get = async (path, who = w.admin) => w.good(await w.call('GET', path, who), 200, `GET ${path}`);
  w.person = async (role) => {
    const p = w.good(await w.call('POST', '/people', w.admin, { name: name(role), role, phone: `+220 ${ctx.prefix} ${n}` }), 201, 'POST /people');
    ok(typeof p.api_key === 'string' && p.api_key, 'api_key expected');
    return { id: p.id, key: p.api_key, body: p };
  };
  w.customer = () => w.person('customer');
  w.tech = () => w.person('technician');
  w.part = async (price = 4000, stock = 100) => w.good(await w.call('POST', '/parts', w.admin, { name: name('part'), price_minor: price, stock }), 201, 'POST /parts');
  w.stock = async (p) => (await w.get('/parts')).parts.find((x) => sameId(x.id, p.id))?.stock;
  // The plainest thing that can come in: a dry phone, without hurry and without a code.
  w.body = (customer, more = {}) => ({ customer_id: customer.id, kind: 'phone', item: 'A phone', problem: 'It does not turn on', urgent: false, wet: false, unlock_code: null, on: day(), ...more });
  w.tryReceive = (customer, more, idem) => w.once('/repairs', w.admin, w.body(customer, more), idem);
  w.receive = async (customer, more) => w.good(await w.tryReceive(customer, more), 201, 'POST /repairs');
  w.try = (who, r, step, on = day(), more = {}) => w.call('POST', `/repairs/${r.id}/${step}`, who, { ...more, on });
  w.step = async (who, r, step, on, more) => w.good(await w.try(who, r, step, on, more), 200, step);
  w.see = (r, who) => w.get(`/repairs/${r.id}`, who);
  w.status = async (r, status, what = 'status') => eq((await w.see(r)).status, status, what);
  w.bill = async (r, on, who) => { const b = await w.get(`/repairs/${r.id}/bill?on=${on}`, who); for (const f of BILL) intField(b, f, 'bill'); return b; };
  w.pay = (r, amount_minor, on = day(), kind = 'payment', idem = undefined) => w.once(`/repairs/${r.id}/payments`, w.admin, { kind, amount_minor, on }, idem);
  w.paid = async (r, amount, on, kind) => w.good(await w.pay(r, amount, on, kind), 201, kind ?? 'payment');
  w.settle = async (r, on = day()) => { const { left_minor: left } = await w.bill(r, on); if (left > 0) await w.paid(r, left, on); };
  w.lines = (parts) => parts.map(([p, quantity]) => ({ part_id: p.id, quantity }));
  w.tryQuote = (tech, r, minutes = 30, parts = [], on = r.received_on) => w.try(tech, r, 'quote', on, { minutes, parts: w.lines(parts) });
  // `make` takes a thing in and gives it to a technician. The others go one step further each, all on the day it came in.
  w.assigned = async (x, more) => { const r = await w.receive(x.c, more); await w.step(w.admin, r, 'assign', r.received_on, { technician_id: x.t.id }); return r; };
  w.quoted = async (x, { minutes = 30, parts = [], ...more } = {}) => { const r = await w.assigned(x, more); return w.good(await w.tryQuote(x.t, r, minutes, parts), 200, 'quote'); };
  w.accepted = async (x, more) => { const r = await w.quoted(x, more); return w.step(x.c, r, 'accept', r.received_on); };
  w.started = async (x, more) => { const r = await w.accepted(x, more); return w.step(x.t, r, 'start', r.received_on); };
  w.ready = async (x, more) => { const r = await w.started(x, more); return w.step(x.t, r, 'finish', r.received_on, { minutes: more?.minutes ?? 30 }); };
  w.deliver = async (r, on = r.ready_on) => { await w.settle(r, on); return w.step(w.admin, r, 'deliver', on); };
  w.done = async (x, more) => w.deliver(await w.ready(x, more));
  w.two = async () => ({ c: await w.customer(), t: await w.tech() });
  w.claim = (who, r, on, more = {}, idem = undefined) => w.once(`/repairs/${r.id}/claim`, who, { problem: 'It fails again', unlock_code: null, on, ...more }, idem);
  w.claimed = async (who, r, on, more) => w.good(await w.claim(who, r, on, more), 201, 'claim');
  w.list = async (who, status) => { const l = (await w.get(`/repairs${status ? `?status=${status}` : ''}`, who)).repairs; ok(Array.isArray(l), 'a list of repairs expected'); return l; };
  w.earned = async (t, month, who = w.admin) => { const e = await w.get(`/people/${t.id}/earnings?month=${month}`, who); return { repairs: intField(e, 'repairs', 'earnings'), earned: intField(e, 'earned_minor', 'earnings') }; };
  w.report = async (month) => { const r = await w.get(`/reports/monthly?month=${month}`); return Object.fromEntries(REPORT.map((f) => [f, intField(r, f, 'report')])); };
  // Other tests may have repairs in the same month, so only the difference counts.
  w.grown = async (month, before, expected, what) => { const now = await w.report(month); for (const f of REPORT) eq(now[f] - before[f], expected[f] ?? 0, `${what}: growth of ${f}`); };
  return w;
}

const list = [
  // ---- The rest of the brief
  ['the service answers and asks for a key', [], async (w) => {
    eq((await w.call('GET', '/health')).status, 200, 'GET /health');
    refused(await w.call('GET', '/repairs'), 'a list without a key');
    refused(await w.call('GET', '/repairs', { key: 'nobody-has-this-key' }), 'a list with an unknown key');
  }],
  ['people are created and read', [], async (w) => {
    const c = await w.customer(), t = await w.tech();
    for (const p of [c, t]) fields(p.body, ['id', 'name', 'role', 'phone'], 'POST /people');
    eq(c.body.role, 'customer', 'role'); eq(t.body.role, 'technician', 'role');
    const got = await w.get(`/people/${c.id}`, c); same(got.id, c.id, 'id'); eq(got.api_key, undefined, 'the key is not shown again');
    refused(await w.call('GET', `/people/${c.id}`, t), 'somebody else reads a person');
  }],
  ['parts, their price and what arrives', [], async (w) => {
    const p = await w.part(4000, 3), t = await w.tech();
    fields(p, ['id', 'name', 'price_minor', 'stock'], 'POST /parts'); eq(p.stock, 3, 'stock'); eq(p.price_minor, 4000, 'price_minor');
    eq(w.good(await w.once(`/parts/${p.id}/arrivals`, w.admin, { count: 5 }), 201, 'arrivals').stock, 8, 'stock after five more');
    eq(w.good(await w.call('PUT', `/parts/${p.id}`, w.admin, { price_minor: 4500 }), 200, 'PUT /parts/{id}').price_minor, 4500, 'the new price');
    ok(has((await w.get('/parts', t)).parts, p), 'the technician finds the part');
  }],
  ['a thing is taken in, with its shape', [], async (w) => {
    const c = await w.customer(), r = await w.receive(c, { item: 'A blue phone', problem: 'The glass is broken' });
    fields(r, REPAIR, 'POST /repairs');
    same(r.customer_id, c.id, 'customer_id'); eq(r.status, 'received', 'status'); eq(r.kind, 'phone', 'kind'); eq(r.item, 'A blue phone', 'item'); eq(r.problem, 'The glass is broken', 'problem');
    eq(r.received_on, day(), 'received_on'); eq(r.total_minor, 0, 'total_minor'); eq(r.paid_minor, 0, 'paid_minor'); eq(r.urgent, false, 'urgent'); eq(r.wet, false, 'wet');
    for (const f of ['technician_id', 'outcome', 'minutes', 'quoted_on', 'ready_on', 'delivered_on', 'guarantee_until', 'guarantee_of']) eq(r[f], null, f);
    ok(Array.isArray(r.parts) && r.parts.length === 0, 'parts is an empty list');
  }],
  ['a repair from the counter to the counter', [], async (w) => {
    const x = await w.two(), r = await w.receive(x.c);
    same((await w.step(w.admin, r, 'assign', day(), { technician_id: x.t.id })).technician_id, x.t.id, 'technician_id');
    const q = w.good(await w.tryQuote(x.t, r, 30, [], day(1)), 200, 'quote'); eq(q.status, 'quoted', 'status'); eq(q.quoted_on, day(1), 'quoted_on'); eq(q.minutes, 30, 'minutes'); eq(q.quoted_minor, q.total_minor, 'quoted_minor');
    eq((await w.step(x.c, r, 'accept', day(2))).status, 'accepted', 'status');
    eq((await w.step(x.t, r, 'start', day(3))).status, 'repairing', 'status');
    const f = await w.step(x.t, r, 'finish', day(4), { minutes: 30 }); eq(f.status, 'ready', 'status'); eq(f.outcome, 'repaired', 'outcome'); eq(f.ready_on, day(4), 'ready_on'); eq(f.total_minor, q.total_minor, 'total_minor');
    await w.paid(r, f.total_minor, day(5));
    const d = await w.step(w.admin, r, 'deliver', day(5)); eq(d.status, 'delivered', 'status'); eq(d.outcome, 'repaired', 'outcome'); eq(d.delivered_on, day(5), 'delivered_on'); eq(d.paid_minor, f.total_minor, 'paid_minor');
  }],
  ['the total is the sum of its parts', [], async (w) => {
    const x = await w.two(), a = await w.part(1500), b = await w.part(700), q = await w.quoted(x, { parts: [[a, 2], [b, 3]] });
    eq(q.parts_minor, 5100, 'parts_minor'); eq(q.total_minor, q.labour_minor + 5100, 'total_minor'); eq(q.checkup_minor, 0, 'checkup_minor'); ok(q.labour_minor > 0, 'labour_minor');
    eq(q.parts.length, 2, 'lines of parts'); const l = q.parts.find((y) => sameId(y.part_id, a.id)); eq(l?.quantity, 2, 'quantity'); eq(l?.unit_minor, 1500, 'unit_minor');
  }],
  ['the customer says no and takes the thing', [], async (w) => {
    const x = await w.two(), q = await w.quoted(x), d = await w.step(x.c, q, 'decline', day(1));
    eq(d.status, 'declined', 'status'); eq(d.outcome, 'declined', 'outcome'); eq(d.ready_on, day(1), 'ready_on');
    refused(await w.try(x.t, q, 'start', day(1)), 'starting what was declined');
    const e = await w.deliver(d, day(2)); eq(e.status, 'delivered', 'status'); eq(e.outcome, 'declined', 'outcome'); eq(e.guarantee_until, null, 'guarantee_until');
  }],
  ['the counter answers for the customer', [], async (w) => {
    const x = await w.two(), a = await w.quoted(x), b = await w.quoted(x);
    eq((await w.step(w.admin, a, 'accept')).status, 'accepted', 'status'); eq((await w.step(w.admin, b, 'decline')).status, 'declined', 'status');
  }],
  ['the last quote is the one that counts', [], async (w) => {
    const x = await w.two(), p = await w.part(3000), q = await w.quoted(x, { parts: [[p, 5]] });
    const again = w.good(await w.tryQuote(x.t, q, 30, [[p, 1]], day(1)), 200, 'another quote'); eq(again.total_minor, q.total_minor - 12000, 'total_minor'); eq(again.quoted_on, day(1), 'quoted_on');
    await w.step(x.c, q, 'accept', day(1));
    refused(await w.tryQuote(x.t, q, 300, [], day(1)), 'a quote after the yes');
    eq((await w.see(q)).total_minor, again.total_minor, 'total_minor after the refusal');
  }],
  ['steps in their order', [], async (w) => {
    const x = await w.two(), r = await w.assigned(x);
    refused(await w.try(x.c, r, 'accept'), 'a yes without a quote'); refused(await w.try(x.t, r, 'start'), 'starting without a quote');
    w.good(await w.tryQuote(x.t, r), 200, 'quote');
    refused(await w.try(x.t, r, 'start'), 'starting without a yes'); refused(await w.try(x.t, r, 'finish', day(), { minutes: 30 }), 'finishing what has not started'); refused(await w.try(w.admin, r, 'deliver'), 'handing back what is not ready');
    await w.status(r, 'quoted');
  }],
  ['what it really took is what is charged', [], async (w) => {
    const x = await w.two(), r = await w.started(x, { minutes: 120 });
    const f = await w.step(x.t, r, 'finish', day(), { minutes: 60 }); eq(f.minutes, 60, 'minutes'); eq(f.labour_minor * 2, r.labour_minor, 'labour_minor'); eq(f.quoted_minor, r.quoted_minor, 'quoted_minor');
  }],
  ['the bill of a repair', [], async (w) => {
    const x = await w.two(), r = await w.ready(x), b = await w.bill(r, day(1), x.c);
    fields(b, ['repair_id', 'on', ...BILL], 'bill'); same(b.repair_id, r.id, 'repair_id'); eq(b.on, day(1), 'on'); eq(b.total_minor, r.total_minor, 'total_minor'); eq(b.storage_minor, 0, 'storage_minor'); eq(b.left_minor, r.total_minor, 'left_minor');
    const p = await w.paid(r, 1000, day(1)); eq(p.paid_minor, 1000, 'paid_minor'); eq(p.left_minor, r.total_minor - 1000, 'left_minor'); eq((await w.see(r)).paid_minor, 1000, 'paid_minor of the repair');
  }],
  ['money is given back when too much was paid', [], async (w) => {
    const x = await w.two(), r = await w.accepted(x, { minutes: 60 }); await w.paid(r, r.total_minor);
    await w.step(x.t, r, 'start'); const f = await w.step(x.t, r, 'finish', day(), { minutes: 30 }), more = r.total_minor - f.total_minor;
    eq((await w.bill(r, day())).left_minor, -more, 'left_minor');
    refused(await w.pay(r, more + 1, day(), 'refund'), 'giving back too much');
    eq((await w.paid(r, more, day(), 'refund')).left_minor, 0, 'left_minor'); await w.step(w.admin, r, 'deliver');
  }],
  ['who does each step', [], async (w) => {
    const x = await w.two(), r = await w.receive(x.c);
    refused(await w.once('/repairs', x.c, w.body(x.c)), 'a customer takes a thing in'); refused(await w.once('/repairs', x.t, w.body(x.c)), 'a technician takes a thing in');
    refused(await w.try(x.t, r, 'assign', day(), { technician_id: x.t.id }), 'a technician gives a repair out');
    await w.step(w.admin, r, 'assign', day(), { technician_id: x.t.id });
    refused(await w.tryQuote(x.c, r), 'a customer quotes'); refused(await w.tryQuote(w.admin, r), 'the counter quotes');
    w.good(await w.tryQuote(x.t, r), 200, 'quote'); refused(await w.try(x.t, r, 'accept'), 'the technician says yes');
    await w.step(x.c, r, 'accept'); refused(await w.once(`/repairs/${r.id}/payments`, x.c, { kind: 'payment', amount_minor: 100, on: day() }), 'a customer writes a payment down');
    refused(await w.call('GET', '/reports/monthly?month=2031-03', x.t), 'a technician reads the report'); refused(await w.call('GET', '/parts', x.c), 'a customer reads the parts');
    refused(await w.call('POST', '/parts', x.t, { name: 'x', price_minor: 1, stock: 1 }), 'a technician adds a part');
    await w.status(r, 'accepted');
  }],
  ['lists and their status', [], async (w) => {
    const x = await w.two(), a = await w.receive(x.c), b = await w.quoted(x);
    for (const who of [x.c, w.admin]) {
      const all = await w.list(who), q = await w.list(who, 'quoted');
      ok(has(all, a) && has(all, b), 'both are in the list'); ok(has(q, b) && !has(q, a) && q.every((r) => r.status === 'quoted'), 'the list of one status has only that status');
    }
    ok(has(await w.list(x.t), b), 'the technician finds the repair');
  }],
  ['a claim is a new repair of the same thing', [], async (w) => {
    const x = await w.two(), r = await w.done(x, { item: 'A red phone' }), g = await w.claimed(x.c, r, day(10));
    fields(g, REPAIR, 'claim'); ok(!sameId(g.id, r.id), 'a new repair'); same(g.guarantee_of, r.id, 'guarantee_of'); same(g.customer_id, x.c.id, 'customer_id'); eq(g.item, 'A red phone', 'item'); eq(g.kind, 'phone', 'kind');
    eq(g.status, 'received', 'status'); eq(g.received_on, day(10), 'received_on'); eq(g.problem, 'It fails again', 'problem'); await w.status(r, 'delivered', 'status of the first');
  }],
  ['the report of a month', [], async (w) => {
    const m = '2031-11', on = '2031-11-05', x = await w.two(), p = await w.part(2500), before = await w.report(m);
    const r = await w.done(x, { on, parts: [[p, 2]] }), n = await w.quoted(x, { on }), no = await w.step(x.c, n, 'decline', on); await w.deliver(no, on);
    const out = await w.started(x, { on }); await w.deliver(await w.step(x.t, out, 'give-up', on), on);
    await w.grown(m, before, { received: 3, repaired: 1, declined: 1, given_up: 1, labour_minor: r.labour_minor, parts_minor: 5000, checkups_minor: no.total_minor }, 'a month');
  }],

  // ---- One rule each
  ['what looking at a thing costs', ['r01'], async (w) => {
    const x = await w.two();
    for (const [kind, fee] of [['phone', 5000], ['appliance', 8000]]) {
      const q = await w.quoted(x, { kind }); eq(q.checkup_minor, 0, 'checkup_minor before the answer');
      const d = await w.step(x.c, q, 'decline'); eq(d.checkup_minor, fee, `looking at a ${kind}`); eq(d.total_minor, fee, 'total_minor'); eq(d.labour_minor, 0, 'labour_minor'); eq(d.parts_minor, 0, 'parts_minor');
      eq((await w.accepted(x, { kind })).checkup_minor, 0, 'checkup_minor after a yes');
    }
  }],
  ['the price of an hour', ['r02'], async (w) => {
    const x = await w.two();
    eq((await w.quoted(x, { minutes: 60 })).labour_minor, 30000, 'an hour on a phone'); eq((await w.quoted(x, { kind: 'appliance', minutes: 60 })).labour_minor, 20000, 'an hour on an appliance');
  }],
  ['each started half hour', ['r03'], async (w) => {
    const x = await w.two(), r = await w.assigned(x), half = w.good(await w.tryQuote(x.t, r, 30), 200, 'quote').labour_minor;
    for (const [minutes, halves] of [[1, 1], [29, 1], [31, 2], [60, 2], [61, 3], [90, 3]]) eq(w.good(await w.tryQuote(x.t, r, minutes), 200, 'quote').labour_minor, half * halves, `work of ${minutes} minutes`);
  }],
  ['an urgent repair', ['r04'], async (w) => {
    const x = await w.two(), p = await w.part(1000), calm = await w.quoted(x, { minutes: 60, parts: [[p, 1]] }), fast = await w.quoted(x, { minutes: 60, parts: [[p, 1]], urgent: true });
    eq(fast.labour_minor, calm.labour_minor * 1.5, 'labour_minor'); eq(fast.parts_minor, 1000, 'parts_minor'); eq(fast.urgent, true, 'urgent');
  }],
  ['a customer who comes back', ['r05'], async (w) => {
    const x = await w.two(), p = await w.part(1000); let first;
    for (let i = 0; i < 3; i++) { const r = await w.done(x); first ??= r.labour_minor; eq(r.labour_minor, first, `work of repair ${i + 1}`); }
    const q = await w.quoted(x, { parts: [[p, 1]] }); eq(q.labour_minor, first * 0.9, 'work of the fourth'); eq(q.parts_minor, 1000, 'parts of the fourth');
    eq((await w.quoted({ c: await w.customer(), t: x.t })).labour_minor, first, 'work for somebody new');
  }],
  ['which things count for the discount', ['r05'], async (w) => {
    const x = await w.two(), a = await w.done(x); await w.done(x);
    await w.deliver(await w.step(x.c, await w.quoted(x), 'decline')); const third = await w.ready(x);
    eq((await w.quoted(x)).labour_minor, a.labour_minor, 'two handed back, one declined and one still here');
    await w.deliver(third); eq((await w.quoted(x)).labour_minor, a.labour_minor * 0.9, 'three handed back');
  }],
  ['the price of a part changes', ['r06'], async (w) => {
    const x = await w.two(), p = await w.part(2000), r = await w.quoted(x, { parts: [[p, 2]] });
    w.good(await w.call('PUT', `/parts/${p.id}`, w.admin, { price_minor: 9000 }), 200, 'PUT /parts/{id}');
    eq((await w.see(r)).parts_minor, 4000, 'parts_minor once quoted');
    await w.step(x.c, r, 'accept'); await w.step(x.t, r, 'start'); const f = await w.step(x.t, r, 'finish', day(), { minutes: 30 });
    eq(f.parts_minor, 4000, 'parts_minor once finished'); eq(f.total_minor, r.total_minor, 'total_minor');
    eq((await w.quoted(x, { parts: [[p, 1]] })).parts_minor, 9000, 'parts_minor of a new quote');
  }],
  ['how long a quote is good', ['r07'], async (w) => {
    const x = await w.two(), a = await w.quoted(x), b = await w.quoted(x);
    await w.step(x.c, a, 'accept', day(15)); refused(await w.try(x.c, b, 'accept', day(16)), 'a yes on day 16'); refused(await w.try(w.admin, b, 'accept', day(16)), 'a yes at the counter on day 16'); await w.status(b, 'quoted');
    w.good(await w.tryQuote(x.t, b, 30, [], day(20)), 200, 'a new quote'); await w.step(x.c, b, 'accept', day(30));
  }],
  ['a no after the quote ran out', [], async (w) => {
    const x = await w.two(), q = await w.quoted(x); eq((await w.step(x.c, q, 'decline', day(40))).status, 'declined', 'status');
  }],
  ['half in advance', ['r08'], async (w) => {
    const x = await w.two(), p = await w.part(100000), r = await w.quoted(x, { parts: [[p, 1]] }), half = Math.ceil(r.total_minor / 2);
    await w.step(x.c, r, 'accept'); refused(await w.try(x.t, r, 'start'), 'starting with nothing paid');
    await w.paid(r, half - 1); refused(await w.try(x.t, r, 'start'), 'starting with less than half'); await w.status(r, 'accepted');
    await w.paid(r, 1); await w.step(x.t, r, 'start');
  }],
  ['from how much half is asked', ['r08'], async (w) => {
    const x = await w.two(), r = await w.assigned(x), work = w.good(await w.tryQuote(x.t, r), 200, 'quote').labour_minor, less = await w.part(99999 - work), just = await w.part(100000 - work);
    const a = await w.accepted(x, { parts: [[less, 1]] }); await w.step(x.t, a, 'start');
    const b = await w.accepted(x, { parts: [[just, 1]] }); refused(await w.try(x.t, b, 'start'), 'starting a repair of just the limit'); await w.paid(b, 50000); await w.step(x.t, b, 'start');
  }],
  ['parts leave the stock at the start', ['r09'], async (w) => {
    const x = await w.two(), p = await w.part(100, 5), r = await w.accepted(x, { parts: [[p, 3]] }); eq(await w.stock(p), 5, 'stock before the start');
    await w.step(x.t, r, 'start'); eq(await w.stock(p), 2, 'stock after the start');
    await w.step(x.t, r, 'finish', day(), { minutes: 30 }); eq(await w.stock(p), 2, 'stock once finished');
  }],
  ['a part is missing', ['r09'], async (w) => {
    const x = await w.two(), p = await w.part(100, 5), q = await w.part(100, 1), r = await w.accepted(x, { parts: [[p, 1], [q, 2]] });
    refused(await w.try(x.t, r, 'start'), 'starting without a part'); await w.status(r, 'accepted'); eq(await w.stock(p), 5, 'nothing is taken'); eq(await w.stock(q), 1, 'nothing is taken');
    w.good(await w.once(`/parts/${q.id}/arrivals`, w.admin, { count: 1 }), 201, 'arrivals'); await w.step(x.t, r, 'start'); eq(await w.stock(q), 0, 'stock');
  }],
  ['five repairs for a technician', ['r10'], async (w) => {
    const x = await w.two(), got = [await w.started(x), await w.accepted(x), await w.quoted(x), await w.assigned(x), await w.assigned(x)], more = await w.receive(x.c);
    refused(await w.try(w.admin, more, 'assign', day(), { technician_id: x.t.id }), 'the sixth repair');
    await w.step(x.t, got[0], 'finish', day(), { minutes: 30 }); await w.step(w.admin, more, 'assign', day(), { technician_id: x.t.id });
  }],
  ['what no longer counts for a technician', ['r10'], async (w) => {
    const x = await w.two(); for (let i = 0; i < 4; i++) await w.assigned(x);
    const a = await w.quoted(x); await w.step(x.c, a, 'decline'); const b = await w.assigned(x); await w.step(x.t, b, 'give-up'); await w.assigned(x);
    refused(await w.try(w.admin, await w.receive(x.c), 'assign', day(), { technician_id: x.t.id }), 'the sixth repair');
  }],
  ['another technician', ['r11'], async (w) => {
    const x = await w.two(), u = await w.tech(), r = await w.accepted(x);
    same((await w.step(w.admin, r, 'assign', day(), { technician_id: u.id })).technician_id, u.id, 'technician_id'); await w.status(r, 'accepted');
    await w.step(u, r, 'start'); refused(await w.try(w.admin, r, 'assign', day(), { technician_id: x.t.id }), 'changing the technician once started');
  }],
  ['only the technician who has it', ['r12'], async (w) => {
    const x = await w.two(), u = await w.tech(), r = await w.assigned(x);
    refused(await w.tryQuote(u, r), 'another quotes'); w.good(await w.tryQuote(x.t, r), 200, 'quote'); await w.step(x.c, r, 'accept');
    refused(await w.try(u, r, 'start'), 'another starts'); await w.step(x.t, r, 'start'); refused(await w.try(u, r, 'finish', day(), { minutes: 30 }), 'another finishes'); refused(await w.try(u, r, 'give-up'), 'another gives up'); await w.status(r, 'repairing');
  }],
  ['no step goes back in time', ['r13'], async (w) => {
    const x = await w.two(), r = await w.receive(x.c, { on: day(5) });
    refused(await w.try(w.admin, r, 'assign', day(4), { technician_id: x.t.id }), 'given out before it came in'); await w.step(w.admin, r, 'assign', day(6), { technician_id: x.t.id });
    refused(await w.tryQuote(x.t, r, 30, [], day(5)), 'quoted before it was given out'); w.good(await w.tryQuote(x.t, r, 30, [], day(6)), 200, 'quoted on the same day');
    await w.step(x.c, r, 'accept', day(8)); refused(await w.pay(r, 100, day(7)), 'paid before the yes'); await w.paid(r, 100, day(9)); refused(await w.try(x.t, r, 'start', day(8)), 'started before the payment');
  }],
  ['it takes much longer than quoted', ['r14'], async (w) => {
    const x = await w.two(), p = await w.part(5000), r = await w.started(x, { minutes: 60, parts: [[p, 1]] }), f = await w.step(x.t, r, 'finish', day(), { minutes: 300 });
    eq(f.total_minor, Math.floor((r.quoted_minor * 11) / 10), 'total_minor'); eq(f.parts_minor, 5000, 'parts_minor'); eq(f.labour_minor, f.total_minor - 5000, 'labour_minor'); eq(f.minutes, 300, 'minutes');
  }],
  ['it takes a little longer than quoted', ['r14'], async (w) => {
    const x = await w.two(), r = await w.started(x, { minutes: 330 }); await w.step(x.t, r, 'finish', day(), { minutes: 360 }); const f = await w.see(r);
    eq(f.labour_minor * 11, r.labour_minor * 12, 'one half hour more is under the limit');
  }],
  ['it cannot be repaired', ['r15'], async (w) => {
    const x = await w.two(), p = await w.part(500, 4), r = await w.accepted(x, { parts: [[p, 3]] }); await w.paid(r, 2000); await w.step(x.t, r, 'start');
    const g = await w.step(x.t, r, 'give-up', day(1)); eq(g.status, 'given_up', 'status'); eq(g.outcome, 'given_up', 'outcome'); eq(g.ready_on, day(1), 'ready_on'); eq(g.total_minor, 0, 'total_minor');
    eq(await w.stock(p), 4, 'the parts go back'); eq((await w.bill(r, day(1))).left_minor, -2000, 'left_minor');
    await w.paid(r, 2000, day(1), 'refund'); await w.step(w.admin, r, 'deliver', day(1));
  }],
  ['giving up before the start', ['r15'], async (w) => {
    const x = await w.two(), p = await w.part(500, 4), r = await w.accepted(x, { parts: [[p, 3]] }); eq((await w.step(x.t, r, 'give-up')).total_minor, 0, 'total_minor'); eq(await w.stock(p), 4, 'stock');
    eq((await w.step(x.t, await w.assigned(x), 'give-up')).status, 'given_up', 'giving up without a quote');
  }],
  ['paying too much', ['r16'], async (w) => {
    const x = await w.two(), r = await w.ready(x); refused(await w.pay(r, r.total_minor + 1), 'more than the total'); await w.paid(r, r.total_minor - 100); refused(await w.pay(r, 101), 'more than what is left'); eq((await w.see(r)).paid_minor, r.total_minor - 100, 'paid_minor'); await w.paid(r, 100);
  }],
  ['nothing leaves without paying', ['r17'], async (w) => {
    const x = await w.two(), r = await w.ready(x); refused(await w.try(w.admin, r, 'deliver'), 'handing back with nothing paid'); await w.paid(r, r.total_minor - 1); refused(await w.try(w.admin, r, 'deliver'), 'handing back with a cent to pay'); await w.status(r, 'ready');
    await w.paid(r, 1); await w.step(w.admin, r, 'deliver');
  }],
  ['nothing leaves with money to give back', ['r17'], async (w) => {
    const x = await w.two(), r = await w.accepted(x, { minutes: 60 }); await w.paid(r, r.total_minor); await w.step(x.t, r, 'start'); const f = await w.step(x.t, r, 'finish', day(), { minutes: 30 });
    refused(await w.try(w.admin, r, 'deliver'), 'handing back while we owe money'); await w.paid(r, r.total_minor - f.total_minor, day(), 'refund'); await w.step(w.admin, r, 'deliver');
  }],
  ['days of storage', ['r18'], async (w) => {
    const x = await w.two(), r = await w.ready(x); for (const [n, fee] of [[0, 0], [30, 0], [31, 500], [40, 5000]]) eq((await w.bill(r, day(n))).storage_minor, fee, `storage on day ${n}`);
    await w.paid(r, r.total_minor, day(33)); refused(await w.try(w.admin, r, 'deliver', day(33)), 'handing back without paying the storage'); eq((await w.paid(r, 1500, day(33))).left_minor, 0, 'left_minor'); await w.step(w.admin, r, 'deliver', day(33));
    eq((await w.bill(r, day(60))).storage_minor, 1500, 'storage once handed back');
  }],
  ['storage of what was declined', ['r18'], async (w) => {
    const x = await w.two(), d = await w.step(x.c, await w.quoted(x), 'decline', day(2)); eq((await w.bill(d, day(32))).storage_minor, 0, 'storage on day 30'); eq((await w.bill(d, day(34))).storage_minor, 1000, 'storage on day 32');
  }],
  ['the most that storage costs', ['r18', 'r19'], async (w) => {
    const r = await w.ready(await w.two()); for (const n of [70, 71, 119]) eq((await w.bill(r, day(n))).storage_minor, 20000, `storage on day ${n}`);
  }],
  ['storage stops growing', ['r19'], async (w) => {
    const r = await w.ready(await w.two()); eq((await w.bill(r, day(115))).storage_minor, (await w.bill(r, day(71))).storage_minor, 'storage of two late days');
  }],
  ['what pays no storage', ['r20'], async (w) => {
    const x = await w.two(), g = await w.step(x.t, await w.assigned(x), 'give-up'); eq((await w.bill(g, day(60))).storage_minor, 0, 'storage of what was given up'); await w.step(w.admin, g, 'deliver', day(60));
    const r = await w.done(x), c = await w.claimed(x.c, r, day(1)); w.good(await w.tryQuote(x.t, c), 200, 'quote'); if ((await w.see(c)).status === 'quoted') await w.step(x.c, c, 'accept', day(1));
    await w.step(x.t, c, 'start', day(1)); await w.step(x.t, c, 'finish', day(1), { minutes: 30 }); eq((await w.bill(c, day(61))).storage_minor, 0, 'storage under guarantee');
  }],
  ['when a thing is kept', ['r21'], async (w) => {
    const x = await w.two(), r = await w.ready(x), d = await w.step(x.c, await w.quoted(x), 'decline'); refused(await w.try(w.admin, r, 'abandon', day(119)), 'keeping it on day 119');
    eq((await w.step(w.admin, r, 'abandon', day(120))).status, 'abandoned', 'status'); refused(await w.try(w.admin, r, 'deliver', day(121)), 'handing back what was kept'); eq((await w.step(w.admin, d, 'abandon', day(130))).status, 'abandoned', 'status');
  }],
  ['how long the guarantee lasts', ['r22'], async (w) => {
    const x = await w.two();
    for (const [kind, n] of [['phone', 90], ['appliance', 180]]) {
      const a = await w.done(x, { kind }), b = await w.done(x, { kind }); eq(a.guarantee_until, day(n), `guarantee of a ${kind}`);
      refused(await w.claim(x.c, a, day(n + 1)), 'a claim one day late'); await w.claimed(x.c, b, day(n));
    }
  }],
  ['what has no guarantee', ['r23'], async (w) => {
    const x = await w.two(), r = await w.done(x, { wet: true }); eq(r.guarantee_until, null, 'guarantee_until'); refused(await w.claim(x.c, r, day(1)), 'a claim for what came in wet');
  }],
  ['only what was repaired has a guarantee', [], async (w) => {
    const x = await w.two(), g = await w.deliver(await w.step(x.t, await w.assigned(x), 'give-up')); eq(g.guarantee_until, null, 'guarantee_until'); refused(await w.claim(x.c, g, day(1)), 'a claim for what was given up'); refused(await w.claim(x.c, await w.ready(x), day(1)), 'a claim for what is still here');
  }],
  ['a repair under guarantee is free', ['r24'], async (w) => {
    const x = await w.two(), p = await w.part(3000), r = await w.done(x), c = await w.claimed(x.c, r, day(1)); const q = w.good(await w.tryQuote(x.t, c, 90, [[p, 1]]), 200, 'quote');
    for (const f of ['labour_minor', 'parts_minor', 'total_minor']) eq(q[f], 0, f); if (q.status === 'quoted') await w.step(x.c, c, 'accept', day(1));
    await w.step(x.t, c, 'start', day(1)); eq(await w.stock(p), 99, 'the part leaves the stock'); eq((await w.step(x.t, c, 'finish', day(1), { minutes: 200 })).total_minor, 0, 'total_minor'); eq((await w.step(w.admin, c, 'deliver', day(1))).status, 'delivered', 'status');
  }],
  ['a repair under guarantee needs no yes', ['r25'], async (w) => {
    const x = await w.two(), c = await w.claimed(w.admin, await w.done(x), day(1)); eq(w.good(await w.tryQuote(x.t, c), 200, 'quote').status, 'accepted', 'status'); await w.step(x.t, c, 'start', day(1));
  }],
  ['who does the repair under guarantee', ['r26'], async (w) => {
    const x = await w.two(), r = await w.done(x); for (let i = 0; i < 5; i++) await w.assigned(x);
    const c = await w.claimed(x.c, r, day(1)); same(c.technician_id, x.t.id, 'technician_id'); w.good(await w.tryQuote(x.t, c), 200, 'quote');
  }],
  ['the guarantee does not begin again', ['r25', 'r26', 'r27'], async (w) => {
    const x = await w.two(), r = await w.done(x), c = await w.claimed(x.c, r, day(80)); w.good(await w.tryQuote(x.t, c), 200, 'quote'); await w.step(x.t, c, 'start', day(80)); await w.step(x.t, c, 'finish', day(80), { minutes: 30 });
    eq((await w.step(w.admin, c, 'deliver', day(80))).guarantee_until, null, 'guarantee_until of the second'); refused(await w.claim(x.c, c, day(81)), 'a claim on the second'); eq((await w.see(r)).guarantee_until, day(90), 'guarantee_until of the first'); await w.claimed(x.c, r, day(90));
  }],
  ['the second repair gives no guarantee', ['r27'], async (w) => {
    const x = await w.two(), r = await w.done(x), c = await w.claimed(x.c, r, day(1)); if (!c.technician_id) await w.step(w.admin, c, 'assign', day(1), { technician_id: x.t.id });
    w.good(await w.tryQuote(x.t, c), 200, 'quote'); if ((await w.see(c)).status === 'quoted') await w.step(x.c, c, 'accept', day(1)); await w.step(x.t, c, 'start', day(1)); await w.step(x.t, c, 'finish', day(1), { minutes: 30 });
    eq((await w.deliver(await w.see(c), day(1))).guarantee_until, null, 'guarantee_until');
  }],
  ['one claim at a time', ['r28'], async (w) => {
    const x = await w.two(), r = await w.done(x), c = await w.claimed(x.c, r, day(1)); refused(await w.claim(x.c, r, day(2)), 'a claim while there is one open'); refused(await w.claim(w.admin, r, day(2)), 'a claim at the counter while there is one open');
    if (!c.technician_id) await w.step(w.admin, c, 'assign', day(2), { technician_id: x.t.id }); await w.step(x.t, c, 'give-up', day(2)); refused(await w.claim(x.c, r, day(3)), 'a claim while the thing is here'); await w.deliver(await w.see(c), day(3)); await w.claimed(x.c, r, day(4));
  }],
  ['who sees the unlock code', ['r29'], async (w) => {
    const x = await w.two(), u = await w.tech(), r = await w.receive(x.c, { unlock_code: 'K7-4182' }); eq(r.unlock_code, null, 'the counter, on taking it in');
    await w.step(w.admin, r, 'assign', day(), { technician_id: x.t.id }); eq((await w.see(r, x.t)).unlock_code, 'K7-4182', 'the technician who has it'); eq((await w.list(x.t)).find((y) => sameId(y.id, r.id))?.unlock_code, 'K7-4182', 'the technician, in the list');
    for (const who of [x.c, w.admin]) { eq((await w.see(r, who)).unlock_code, null, 'the others'); eq((await w.list(who)).find((y) => sameId(y.id, r.id))?.unlock_code, null, 'the others, in the list'); }
    await w.step(w.admin, r, 'assign', day(), { technician_id: u.id }); eq((await w.see(r, u)).unlock_code, 'K7-4182', 'the technician who has it now');
  }],
  ['the unlock code is erased', ['r30'], async (w) => {
    const x = await w.two(), r = await w.ready(x, { unlock_code: '1234 up' }); eq((await w.see(r, x.t)).unlock_code, '1234 up', 'while it is here'); await w.deliver(r); eq((await w.see(r, x.t)).unlock_code, null, 'once handed back');
    const k = await w.ready(x, { unlock_code: '9-9-9' }); await w.step(w.admin, k, 'abandon', day(200)); eq((await w.see(k, x.t)).unlock_code, null, 'once kept');
  }],
  ['what a technician earns', ['r31'], async (w) => {
    const x = await w.two(), p = await w.part(9000), r = await w.ready(x, { minutes: 90, parts: [[p, 1]], on: '2031-05-20' }), m = '2031-06';
    eq((await w.earned(x.t, '2031-05')).earned, 0, 'before it is handed back'); await w.deliver(r, '2031-06-02'); const e = await w.earned(x.t, m, x.t); eq(e.earned, Math.floor(r.labour_minor * 0.3), 'earned_minor'); eq(e.repairs, 1, 'repairs'); eq((await w.earned(x.t, '2031-05')).earned, 0, 'the month in which it was made');
    await w.deliver(await w.step(x.c, await w.quoted(x, { on: '2031-06-03' }), 'decline', '2031-06-03')); eq((await w.earned(x.t, m)).earned, e.earned, 'what was declined adds nothing');
  }],
  ['the order of the lists', ['r32'], async (w) => {
    const c = await w.customer(), a = await w.receive(c, { on: day(3) }), b = await w.receive(c, { on: day(1) }), u = await w.receive(c, { on: day(4), urgent: true }), v = await w.receive(c, { on: day(2), urgent: true });
    eq((await w.list(c)).map((r) => [a, b, u, v].findIndex((y) => sameId(y.id, r.id))).join(' '), '3 2 1 0', 'order');
  }],
  ['the same payment twice', ['r33'], async (w) => {
    const r = await w.accepted(await w.two(), { minutes: 60 }), idem = randomUUID();
    w.good(await w.pay(r, 4000, day(), 'payment', idem), 201, 'payment'); const again = await w.pay(r, 4000, day(), 'payment', idem); ok([200, 201].includes(again.status), `the same payment again: got ${again.status}`);
    eq((await w.see(r)).paid_minor, 4000, 'paid_minor'); await w.paid(r, 4000); eq((await w.see(r)).paid_minor, 8000, 'another payment of the same amount');
  }],
  ['the same thing taken in twice', ['r34'], async (w) => {
    const c = await w.customer(), idem = randomUUID(), a = w.good(await w.tryReceive(c, {}, idem), 201, 'POST /repairs'), res = await w.tryReceive(c, {}, idem);
    ok([200, 201].includes(res.status), `the same call again: got ${res.status}`); same(res.json?.id, a.id, 'id'); eq((await w.list(c)).length, 1, 'repairs of the customer'); await w.receive(c); eq((await w.list(c)).length, 2, 'repairs after another one');
  }],
  ['guarantees in the report', ['r35'], async (w) => {
    const x = await w.two(), r = await w.done(x, { on: '2031-08-04' }), before = await w.report('2031-08'), c = await w.claimed(x.c, r, '2031-08-10'); if (!c.technician_id) await w.step(w.admin, c, 'assign', '2031-08-10', { technician_id: x.t.id });
    await w.step(x.t, c, 'give-up', '2031-08-11'); await w.deliver(await w.see(c), '2031-08-12'); await w.grown('2031-08', before, {}, 'a repair under guarantee');
  }],
  ['in which month each thing counts', [], async (w) => {
    const x = await w.two(), before = [await w.report('2031-09'), await w.report('2031-10')], r = await w.ready(x, { on: '2031-09-20' }); await w.deliver(r, '2031-10-25');
    await w.grown('2031-09', before[0], { received: 1 }, 'the month it came in'); await w.grown('2031-10', before[1], { repaired: 1, labour_minor: r.labour_minor, storage_minor: (await w.bill(r, '2031-10-25')).storage_minor }, 'the month it was handed back');
  }],
  ['each one sees their own', ['r36'], async (w) => {
    const x = await w.two(), y = await w.two(), r = await w.quoted(x); for (const who of [y.c, y.t]) { refused(await w.call('GET', `/repairs/${r.id}`, who), 'reading the repair of another'); ok(!has(await w.list(who), r), 'the repair of another in a list'); }
    refused(await w.call('GET', `/repairs/${r.id}/bill?on=${day()}`, y.c), 'the bill of another'); refused(await w.try(y.c, r, 'accept'), 'saying yes for another'); await w.status(r, 'quoted');
  }],
];
export const tests = list.map(([name, rules, fn], i) => ({ id: `t${String(i + 1).padStart(2, '0')}`, name, rules, fn: (ctx) => fn(kit(ctx)) }));
