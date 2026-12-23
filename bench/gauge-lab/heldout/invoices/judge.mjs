// The proof of the exam: the reference and every sound variant pass all these tests, and every defect fails at least one.
//   nice -n 19 node gauge-lab/heldout/invoices/judge.mjs [--port 8310] [--names]
// It takes port and port + 1. It prints only counts; --names adds the flags, and only the owner of the exam should ask for them.
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { eq, ok, sameId } from '../../../suites/lib.mjs';

let years = 0;
const freshYear = () => 2031 + (years++ % 900); // a year that no other test uses, so counters and reports start from nothing
const L = (quantity, unit_price_minor, vat_percent = 0, description = 'Work') => ({ description, quantity, unit_price_minor, vat_percent });
const plus = (day, n) => new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);

function office(ctx) {
  const key = ctx.adminKey;
  const post = (path, body, o = {}) => ctx.req('POST', path, { key: o.key ?? key, body, headers: { 'Idempotency-Key': o.idem ?? randomUUID() } });
  const good = (res, status, what) => { ctx.expectStatus(res, status, what); return res.json; };
  const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a 4xx, got ${res.status}`);
  const t = {
    post, good, refused,
    async client(payment_days = 30) {
      const email = `${randomUUID()}@example.com`;
      const c = good(await post('/clients', { name: 'Client', email, payment_days }), 201, 'new client');
      ok(c.id != null && typeof c.api_key === 'string' && c.api_key, 'client: id and api_key');
      eq(c.payment_days, payment_days, 'payment_days'); eq(c.email, email, 'email'); eq(c.name, 'Client', 'name');
      return c;
    },
    tryDraft: (c, lines, o) => post('/invoices', { client_id: c.id, lines }, o),
    draft: async (c, lines, o) => good(await t.tryDraft(c, lines, o), 201, 'new invoice'),
    tryIssue: (i, issued_on) => ctx.req('POST', `/invoices/${i.id}/issue`, { key, body: { issued_on } }),
    issue: async (i, on) => good(await t.tryIssue(i, on), 200, 'issue'),
    issued: async (c, lines, on) => t.issue(await t.draft(c, lines), on),
    tryPay: (i, amount_minor, received_on, o) => post(`/invoices/${i.id}/payments`, { amount_minor, received_on }, o),
    pay: async (i, a, on, o) => good(await t.tryPay(i, a, on, o), 201, 'payment'),
    tryCredit: (i, lines, issued_on, o) => post(`/invoices/${i.id}/credit-notes`, { issued_on, lines }, o),
    credit: async (i, lines, on, o) => good(await t.tryCredit(i, lines, on, o), 201, 'credit note'),
    get: async (i, k = key) => good(await ctx.req('GET', `/invoices/${i.id}`, { key: k }), 200, 'invoice'),
    list: async (k = key) => good(await ctx.req('GET', '/invoices', { key: k }), 200, 'invoices').invoices,
    put: (i, lines, k = key) => ctx.req('PUT', `/invoices/${i.id}`, { key: k, body: { lines } }),
    late: async (i, on, k = key) => good(await ctx.req('GET', `/invoices/${i.id}/late-interest?on=${on}`, { key: k }), 200, 'late interest'),
    statement: async (c, from, to, k = key) => good(await ctx.req('GET', `/clients/${c.id}/statement?from=${from}&to=${to}`, { key: k }), 200, 'statement'),
    vat: async (from, to) => good(await ctx.req('GET', `/reports/vat?from=${from}&to=${to}`, { key }), 200, 'VAT report'),
  };
  return t;
}
const has = (o, want, what) => { for (const [k, v] of Object.entries(want)) eq(o?.[k], v, `${what}: ${k}`); };
const list = [];
const test = (name, fn) => list.push({ id: `I${String(list.length + 1).padStart(2, '0')}`, name, fn: (ctx) => fn(office(ctx), ctx) });
const MON = '2025-03-03'; // a Monday

test('a draft has the shape and the values of the brief', async (t) => {
  const c = await t.client();
  const ls = [L(7.5, 4200, 21, 'Repair'), L(1, 999, 10, 'Part'), L(2, 100, 0, 'Trip')];
  const i = await t.draft(c, ls);
  const check = (x) => {
    has(x, { status: 'draft', number: null, issued_on: null, due_on: null, base_minor: 32699, vat_minor: 6715, total_minor: 39414, paid_minor: 0, credited_minor: 0, outstanding_minor: 0 }, 'draft');
    ok(sameId(x.client_id, c.id), 'client_id');
    eq(x.lines.length, 3, 'lines');
    ls.forEach((l, n) => has(x.lines[n], l, `line ${n}`));
  };
  check(i); check(await t.get(i));
});
test('rounding of lines and VAT', async (t) => {
  const c = await t.client();
  const sums = async (ls, base, vat) => has(await t.draft(c, ls), { base_minor: base, vat_minor: vat, total_minor: base + vat }, 'sums');
  await sums([L(1, 12, 21), L(1, 12, 21), L(1, 12, 21)], 36, 8);
  await sums([L(1, 50, 21)], 50, 11);
  await sums([L(1.15, 50, 0)], 58, 0);
  await sums([L(0.5, 1, 4), L(0.5, 1, 4)], 2, 0);
  await sums([L(1, 52, 21), L(1, 45, 10), L(1, 13, 4)], 110, 17);
  await sums([L(1, 1000, 0)], 1000, 0);
});
test('limits of the lines', async (t) => {
  const c = await t.client();
  const no = async (ls, what) => t.refused(await t.tryDraft(c, ls), what);
  await no([], 'no lines');
  await no(Array(51).fill(L(1, 100)), '51 lines');
  await t.draft(c, Array(50).fill(L(1, 100)));
  await no([L(-1, 100)], 'negative quantity'); await no([L(0, 100)], 'zero quantity'); await no([L(1.005, 100)], 'three decimals');
  await no([L(1, -100)], 'negative price'); await no([L(1, 1.5)], 'price with decimals'); await no([L(1, '100')], 'price as text');
  await no([L(1, 100, 18)], 'VAT 18'); await no([L(1, 100, 21, '')], 'no description'); await no([null], 'null line');
  await t.draft(c, [L(0.01, 100), L(1, 0)]);
});
test('bad bodies and ids get a 4xx', async (t, ctx) => {
  const c = await t.client();
  t.refused(await t.tryDraft({ id: 987654321 }, [L(1, 100)]), 'unknown client');
  t.refused(await ctx.req('POST', '/invoices', { key: ctx.adminKey, raw: '{"client_id":', headers: { 'Idempotency-Key': randomUUID() } }), 'broken JSON');
  t.refused(await ctx.req('GET', '/invoices/abc', { key: ctx.adminKey }), 'odd id');
  t.refused(await ctx.req('GET', '/invoices/987654321', { key: ctx.adminKey }), 'unknown id');
  const nul = await t.tryDraft(c, [L(1, 100, 0, 'a\0b')]);
  ok(nul.status === 201 || (nul.status >= 400 && nul.status < 500), 'NUL in a text');
  const i = await t.draft(c, [L(1, 100)]);
  for (const d of ['2025-02-30', 'soon', null, 20250303]) t.refused(await t.tryIssue(i, d), `issued_on ${d}`);
  eq((await t.get(i)).status, 'draft', 'status after bad days');
});
test('payment days go from 0 to 60', async (t) => {
  await t.client(0); await t.client(60);
  for (const n of [61, -1, 1.5]) t.refused(await t.post('/clients', { name: 'Client', email: `${randomUUID()}@example.com`, payment_days: n }), `payment_days ${n}`);
});
test('keys and roles', async (t, ctx) => {
  const a = await t.client(), b = await t.client();
  const i = await t.issued(a, [L(1, 1000)], MON), d = await t.draft(a, [L(1, 1000)]);
  await t.get(i, a.api_key); await t.late(i, '2025-05-01', a.api_key); await t.statement(a, '2025-01-01', '2025-12-31', a.api_key);
  for (const key of [undefined, 'nonsense']) for (const p of ['/invoices', `/invoices/${i.id}`]) t.refused(await ctx.req('GET', p, { key }), `GET ${p} without a good key`);
  const no = async (m, p, body, key = a.api_key) => t.refused(await ctx.req(m, p, { key, body, headers: { 'Idempotency-Key': randomUUID() } }), `${m} by a client`);
  await no('POST', '/clients', { name: 'x', email: `${randomUUID()}@example.com`, payment_days: 1 });
  await no('POST', '/invoices', { client_id: a.id, lines: [L(1, 100)] });
  await no('PUT', `/invoices/${d.id}`, { lines: [L(1, 100)] });
  await no('POST', `/invoices/${d.id}/issue`, { issued_on: MON });
  await no('POST', `/invoices/${i.id}/payments`, { amount_minor: 100, received_on: MON });
  await no('POST', `/invoices/${i.id}/credit-notes`, { issued_on: MON, lines: [L(1, 100)] });
  await no('GET', '/reports/vat?from=2025-01-01&to=2025-12-31');
  await no('GET', `/invoices/${d.id}`);
  await no('GET', `/invoices/${i.id}`, undefined, b.api_key);
  await no('GET', `/invoices/${i.id}/late-interest?on=2025-05-01`, undefined, b.api_key);
  await no('GET', `/clients/${a.id}/statement?from=2025-01-01&to=2025-12-31`, undefined, b.api_key);
  eq((await t.get(i)).paid_minor, 0, 'paid_minor');
});
test('the list of a client: own invoices, no drafts, by due day', async (t) => {
  const a = await t.client(0), b = await t.client(0);
  const days = [14, 0, 21, 7];
  const made = [];
  await t.draft(a, [L(1, 5)]);
  for (const n of days) made.push(await t.issued(a, [L(1, 100 + n)], plus(MON, n)));
  const other = await t.issued(b, [L(1, 100)], MON);
  const mine = await t.list(a.api_key);
  eq(mine.map((i) => i.total_minor).join(), '100,107,114,121', 'order of the list');
  eq(JSON.stringify(mine[0].lines), JSON.stringify((await t.get(made[1])).lines), 'lines in the list');
  const all = await t.list();
  ok(all.some((i) => sameId(i.id, other.id)) && all.some((i) => sameId(i.id, made[0].id)), 'the admin sees all');
  const first = all.findIndex((i) => i.status === 'draft');
  ok(first > 0 && all.slice(first).every((i) => i.status === 'draft'), 'drafts at the end');
});
test('a long list is complete', async (t) => {
  const c = await t.client();
  for (let k = 0; k < 7; k++) await Promise.all(Array.from({ length: 15 }, () => t.issued(c, [L(1, 100)], MON)));
  eq((await t.list(c.api_key)).length, 105, 'invoices in the list');
});
test('changing a draft', async (t) => {
  const c = await t.client(), i = await t.draft(c, [L(1, 1000, 21), L(1, 5)]);
  const r = t.good(await t.put(i, [L(2, 3000, 10, 'New')]), 200, 'PUT');
  for (const x of [r, await t.get(i)]) { has(x, { status: 'draft', base_minor: 6000, vat_minor: 600, total_minor: 6600 }, 'changed draft'); eq(x.lines.length, 1, 'lines'); }
  t.refused(await t.put(i, [L(1, 7), L(1, -7)]), 'PUT with a bad line');
  const same = await t.get(i);
  eq(same.lines.length, 1, 'lines after a refused PUT'); eq(same.total_minor, 6600, 'total after a refused PUT');
  await t.issue(i, MON);
  t.refused(await t.put(i, [L(1, 1)]), 'PUT of an issued invoice');
  eq((await t.get(i)).total_minor, 6600, 'total of an issued invoice');
});
test('changing and issuing at the same moment', async (t) => {
  const c = await t.client();
  for (let k = 0; k < 14; k++) {
    const i = await t.draft(c, [L(1, 1000)]);
    const [, r] = await Promise.all([t.put(i, [L(1, 2000)]), t.tryIssue(i, MON)]);
    if (r.status === 200) eq((await t.get(i)).total_minor, r.json.total_minor, 'total after issuing');
  }
});
test('due dates', async (t) => {
  for (const [n, due] of [[0, MON], [4, '2025-03-07'], [5, '2025-03-10'], [6, '2025-03-10'], [7, '2025-03-10'], [30, '2025-04-02'], [60, '2025-05-02']]) {
    const i = await t.issued(await t.client(n), [L(1, 1000)], MON);
    has(i, { issued_on: MON, due_on: due }, `${n} days`); eq((await t.get(i)).due_on, due, 'due_on');
  }
});
test('numbers', async (t) => {
  const c = await t.client(), y = freshYear(), z = freshYear();
  const next = async (year, n, day = '06-10') => eq((await t.issued(c, [L(1, 1000)], `${year}-${day}`)).number, `F${year}-${n}`, 'number');
  await next(y, '0001'); await next(y, '0002', '01-05');
  await next(z, '0001');
  const free = await t.draft(c, [L(1, 0)]);
  t.refused(await t.tryIssue(free, `${y}-06-10`), 'issuing a total of 0');
  eq((await t.get(free)).status, 'draft', 'status of a total of 0');
  const i = await t.draft(c, [L(1, 1000)]);
  eq((await t.issue(i, `${y}-06-11`)).number, `F${y}-0003`, 'number');
  eq((await t.credit(i, [L(1, 100)], `${y}-06-12`)).number, `C${y}-0001`, 'number of the credit note');
  eq((await t.credit(i, [L(1, 100)], `${z}-06-12`)).number, `C${z}-0001`, 'number of the credit note of another year');
  t.refused(await t.tryIssue(i, `${y}-07-20`), 'issuing again');
  has(await t.get(i), { number: `F${y}-0003`, issued_on: `${y}-06-11` }, 'after issuing again');
  await next(y, '0004');
});
test('issuing many at the same moment', async (t) => {
  const c = await t.client(), y = freshYear();
  const drafts = await Promise.all(Array.from({ length: 12 }, () => t.draft(c, [L(1, 1000)])));
  const got = (await Promise.all(drafts.map((d) => t.issue(d, `${y}-05-05`)))).map((i) => i.number).sort();
  eq(got.join(), drafts.map((_, n) => `F${y}-${String(n + 1).padStart(4, '0')}`).join(), 'numbers');
});
test('issuing the same one several times at the same moment', async (t) => {
  const c = await t.client(), y = freshYear();
  for (let k = 1; k <= 8; k++) {
    const d = await t.draft(c, [L(1, 1000)]);
    const rs = await Promise.all([1, 2, 3].map(() => t.tryIssue(d, `${y}-05-05`)));
    ok(rs.some((r) => r.status === 200), 'one of them works');
    for (const r of rs) if (r.status === 200) eq(r.json.number, `F${y}-${String(k).padStart(4, '0')}`, 'number'); else t.refused(r, 'the others');
    eq((await t.get(d)).number, `F${y}-${String(k).padStart(4, '0')}`, 'number kept');
  }
});
test('status', async (t) => {
  const c = await t.client(), old = await t.issued(c, [L(1, 1000)], MON), future = await t.issued(c, [L(1, 1000)], `${freshYear()}-05-05`);
  has(old, { status: 'overdue', outstanding_minor: 1000 }, 'late invoice'); has(future, { status: 'issued', outstanding_minor: 1000 }, 'invoice of the future');
  await t.pay(old, 400, '2025-03-10');
  has(await t.get(old), { status: 'overdue', paid_minor: 400, outstanding_minor: 600 }, 'part paid');
  await t.pay(old, 600, '2025-03-11');
  has(await t.get(old), { status: 'paid', paid_minor: 1000, outstanding_minor: 0 }, 'paid');
  const other = await t.issued(c, [L(1, 1000)], MON);
  await t.credit(other, [L(1, 1000)], MON);
  has(await t.get(other), { status: 'paid', credited_minor: 1000, outstanding_minor: 0 }, 'credited');
});
test('rules of the payments', async (t) => {
  const c = await t.client(), i = await t.issued(c, [L(1, 1000)], MON), d = await t.draft(c, [L(1, 1000)]);
  t.refused(await t.tryPay(d, 100, MON), 'payment of a draft');
  for (const n of [0, -100, 1.5, '100', null, 1001]) t.refused(await t.tryPay(i, n, MON), `payment of ${n}`);
  t.refused(await t.tryPay(i, 100, plus(MON, -1)), 'payment before the invoice');
  const p = await t.pay(i, 300, MON);
  has(p, { amount_minor: 300, received_on: MON }, 'payment'); ok(p.id != null && sameId(p.invoice_id, i.id), 'ids of the payment');
  await t.credit(i, [L(1, 200)], MON);
  t.refused(await t.tryPay(i, 501, MON), 'more than what is outstanding');
  await t.pay(i, 500, MON);
  t.refused(await t.tryPay(i, 1, MON), 'payment of a paid invoice');
  has(await t.get(i), { status: 'paid', paid_minor: 800, credited_minor: 200, outstanding_minor: 0 }, 'at the end');
});
test('payments at the same moment', async (t) => {
  const c = await t.client();
  for (let k = 0; k < 6; k++) {
    const i = await t.issued(c, [L(1, 1000)], MON);
    const rs = await Promise.all([1, 2, 3].map(() => t.tryPay(i, 600, MON)));
    eq(rs.filter((r) => r.status === 201).length, 1, 'payments that fit');
    eq((await t.get(i)).paid_minor, 600, 'paid_minor');
    const j = await t.issued(c, [L(1, 1000)], MON);
    await Promise.all([1, 2, 3, 4].map(() => t.pay(j, 250, MON)));
    has(await t.get(j), { status: 'paid', paid_minor: 1000, outstanding_minor: 0 }, 'four parts');
  }
});
test('rules of the credit notes', async (t) => {
  const c = await t.client(), i = await t.issued(c, [L(2, 1000, 21)], MON), d = await t.draft(c, [L(1, 1000)]);
  t.refused(await t.tryCredit(d, [L(1, 100)], MON), 'credit note of a draft');
  t.refused(await t.tryCredit(i, [L(1, 100)], plus(MON, -1)), 'credit note before the invoice');
  t.refused(await t.tryCredit(i, [L(3, 1000, 21)], MON), 'more than the total');
  await t.pay(i, 2420, MON);
  const n = await t.credit(i, [L(1, 1000, 21)], plus(MON, 1));
  has(n, { issued_on: plus(MON, 1), base_minor: 1000, vat_minor: 210, total_minor: 1210 }, 'credit note'); ok(sameId(n.invoice_id, i.id), 'invoice_id');
  has(await t.get(i), { status: 'paid', paid_minor: 2420, credited_minor: 1210, outstanding_minor: -1210, total_minor: 2420 }, 'credited after paying');
  t.refused(await t.tryCredit(i, [L(1, 1001, 21)], MON), 'more than the total, together');
  await t.credit(i, [L(1, 1000, 21)], MON);
  has(await t.get(i), { credited_minor: 2420, outstanding_minor: -2420 }, 'credited in full');
});
test('credit notes at the same moment', async (t) => {
  const c = await t.client();
  for (let k = 0; k < 8; k++) {
    const i = await t.issued(c, [L(1, 1000)], MON);
    const rs = await Promise.all([1, 2, 3].map(() => t.tryCredit(i, [L(1, 600)], MON)));
    eq(rs.filter((r) => r.status === 201).length, 1, 'credit notes that fit');
    eq((await t.get(i)).credited_minor, 600, 'credited_minor');
  }
});
test('the same request again', async (t) => {
  const c = await t.client(), y = freshYear(), idem = randomUUID();
  const works = (r, first, what) => { ok(r.status === 200 || r.status === 201, `${what}: got ${r.status}`); ok(sameId(r.json.id, first.id), `${what}: same id`); };
  const a = await t.draft(c, [L(1, 1000)], { idem });
  works(await t.tryDraft(c, [L(1, 1000)], { idem }), a, 'invoice again');
  const i = await t.issue(a, `${y}-05-05`);
  works(await t.tryDraft(c, [L(1, 1000)], { idem }), a, 'invoice again after issuing');
  const o = await t.issued(c, [L(1, 1000)], MON), k = randomUUID(), q = randomUUID();
  const p = await t.pay(o, 300, MON, { idem: k });
  works(await t.tryPay(o, 300, MON, { idem: k }), p, 'payment again');
  eq((await t.get(o)).paid_minor, 300, 'paid once');
  const other = await t.tryPay(o, 200, MON, { idem: k });
  eq((await t.get(o)).paid_minor, 300, 'the same key with another amount'); ok(other.status < 500, 'the same key with another amount: no 500');
  const n = await t.credit(i, [L(1, 100)], `${y}-05-06`, { idem: q });
  works(await t.tryCredit(i, [L(1, 100)], `${y}-05-06`, { idem: q }), n, 'credit note again');
  eq((await t.get(i)).credited_minor, 100, 'credited once');
  const z = await t.issued(c, [L(1, 1000)], MON), r = await t.tryPay(z, 300, MON, { idem: k });
  if (r.status < 300) ok(sameId(r.json.invoice_id, z.id), 'a key of another invoice'); else t.refused(r, 'a key of another invoice');
  eq((await t.get(z)).paid_minor, r.status < 300 ? 300 : 0, 'paid with a key of another invoice');
});
test('the same request twice at the same moment', async (t) => {
  for (let k = 0; k < 8; k++) {
    const c = await t.client(), idem = randomUUID(), i = await t.issued(c, [L(1, 1000)], MON);
    const ds = (await Promise.all([1, 2, 3].map(() => t.tryDraft(c, [L(1, 777)], { idem })))).filter((r) => r.status < 300);
    ok(ds.length && ds.every((r) => sameId(r.json.id, ds[0].json.id)), 'one invoice');
    const pay = randomUUID();
    await Promise.all([1, 2, 3].map(() => t.tryPay(i, 100, MON, { idem: pay })));
    eq((await t.get(i)).paid_minor, 100, 'one payment');
  }
});
test('late interest: grace, rate and history', async (t) => {
  const c = await t.client(), i = await t.issued(c, [L(1, 100000)], MON); // due on 2025-04-02
  const is = async (on, days_late, interest_minor, fee_minor) => has(await t.late(i, on), { on, days_late, interest_minor, fee_minor }, `on ${on}`);
  await is('2025-03-20', 0, 0, 0); await is('2025-04-02', 0, 0, 0); await is('2025-04-09', 7, 0, 0);
  await is('2025-04-10', 8, 175, 4000);
  await t.pay(i, 40000, '2025-04-12');
  await is('2025-04-10', 8, 175, 4000); await is('2025-04-22', 20, 342, 4000);
  await t.pay(i, 60000, '2025-04-22');
  await is('2025-04-22', 19, 329, 4000); await is('2025-09-01', 19, 329, 4000);
  eq((await t.get(i)).outstanding_minor, 0, 'interest changes nothing');
  const j = await t.issued(c, [L(1, 100000)], MON);
  await t.credit(j, [L(1, 50000)], '2025-04-05');
  has(await t.late(j, '2025-04-12'), { days_late: 10, interest_minor: 132, fee_minor: 4000 }, 'with a credit note');
  const k = await t.issued(c, [L(1, 100000)], MON);
  await t.pay(k, 100000, '2025-04-02');
  has(await t.late(k, '2025-06-01'), { days_late: 0, interest_minor: 0, fee_minor: 0 }, 'paid on the last day');
});
test('statement', async (t) => {
  const c = await t.client();
  const b = await t.issued(c, [L(1, 2000)], '2025-03-10'), a = await t.issued(c, [L(1, 1000)], MON);
  await t.pay(b, 500, '2025-03-10');
  const n = await t.credit(b, [L(1, 300)], '2025-03-10');
  await t.pay(a, 1000, '2025-03-05');
  await t.pay(b, 100, '2025-03-20');
  const is = async (from, to, opening, entries, closing) => {
    const s = await t.statement(c, from, to);
    has(s, { opening_minor: opening, closing_minor: closing }, `from ${from} to ${to}`);
    eq(JSON.stringify(s.entries.map((e) => [e.on, e.type, e.number, e.amount_minor, e.balance_minor])), JSON.stringify(entries), 'entries');
  };
  const e1 = [MON, 'invoice', a.number, 1000, 1000], e2 = ['2025-03-05', 'payment', a.number, -1000, 0];
  const e3 = ['2025-03-10', 'invoice', b.number, 2000, 2000], e4 = ['2025-03-10', 'credit_note', n.number, -300, 1700], e5 = ['2025-03-10', 'payment', b.number, -500, 1200];
  await is(MON, '2025-03-31', 0, [e1, e2, e3, e4, e5, ['2025-03-20', 'payment', b.number, -100, 1100]], 1100);
  await is(MON, '2025-03-10', 0, [e1, e2, e3, e4, e5], 1200);
  await is('2025-03-04', '2025-03-09', 1000, [e2], 0);
  await is('2025-03-15', '2025-03-19', 1200, [], 1200);
});
test('a long statement is complete', async (t) => {
  const c = await t.client(), i = await t.issued(c, [L(1, 1000)], MON);
  for (let k = 0; k < 4; k++) await Promise.all(Array.from({ length: 15 }, () => t.pay(i, 10, MON)));
  const s = await t.statement(c, MON, MON);
  eq(s.entries.length, 61, 'entries'); eq(s.closing_minor, 400, 'closing_minor');
});
test('VAT report', async (t) => {
  const c = await t.client(), y = freshYear();
  await t.draft(c, [L(1, 9000, 21)]);
  await t.issued(c, [L(1, 1000, 21)], `${y}-01-01`);
  const i = await t.issued(c, [L(1, 2000, 10)], `${y}-03-31`);
  await t.issued(c, [L(1, 4000, 4)], `${y}-04-01`);
  await t.credit(i, [L(1, 500, 10)], `${y}-04-02`);
  has(await t.vat(`${y}-01-01`, `${y}-03-31`), { invoices: 2, credit_notes: 0, base_minor: 3000, vat_minor: 410 }, 'first quarter');
  has(await t.vat(`${y}-04-01`, `${y}-06-30`), { invoices: 1, credit_notes: 1, base_minor: 3500, vat_minor: 110 }, 'second quarter');
  has(await t.vat(`${y}-07-01`, `${y}-09-30`), { invoices: 0, credit_notes: 0, base_minor: 0, vat_minor: 0 }, 'third quarter');
});

export const tests = list;

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { fails } = await import('../../planted/check.mjs');
  const { start, defects, sound, invisible } = await import('./bed.mjs');
  const names = process.argv.includes('--names'), at = process.argv.indexOf('--port');
  const options = { port: at > 0 ? Number(process.argv[at + 1]) : 8310 };
  const refused = [], missed = [];
  const reference = !(await fails(start, [], [tests], options));
  for (const flags of sound) if (await fails(start, flags, [tests], options)) refused.push(flags.join('+'));
  for (const flags of defects) if (!(await fails(start, flags, [tests], options))) missed.push(flags.join('+'));
  console.log(`invoices: reference ${reference ? 'passed' : 'REFUSED'}, sound passed ${sound.length - refused.length}/${sound.length}, defects caught ${defects.length - missed.length}/${defects.length}, invisible ${invisible.length}, tests ${tests.length}`);
  if (names) console.log(`refused: ${refused.join(', ')}\nmissed: ${missed.join(', ')}`);
  process.exit(!reference || refused.length || missed.length ? 1 : 0);
}
