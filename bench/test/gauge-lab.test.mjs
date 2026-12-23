// The contract kit (gauge-lab/kit) against the example of its own guide: a library that lends books. The example has to load, the
// checks that come from it have to pass a sound library, and each fault planted in the library has to be found.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { differences } from '../gauge-lab/kit/cross.mjs';
import { serve } from '../gauge-lab/kit/serve.mjs';
import { exec, emptyState } from '../gauge-lab/kit/model.mjs';
import { copyKit } from '../src/gauge/install.mjs';
import { load, loadAll, plan, advice, assumptions, checksOf, runChecks, connect } from '../gauge-lab/kit/check.mjs';

const KIT = fileURLToPath(new URL('../gauge-lab/kit/', import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
const guide = fs.readFileSync(path.join(KIT, 'GUIDE.md'), 'utf8');
const EXAMPLE = guide.match(/```js\n(import[\s\S]*?)```/)[1];
const write = (name, source) => { const f = path.join(dir, name); fs.writeFileSync(f, source.replaceAll("'./kit/", `'${pathToFileURL(KIT).href}`)); return f; };
const DAY = 86400_000;
const wait = () => new Promise((r) => setTimeout(r, 2));

// A sound library, unless `fault` names one of its faults.
async function library(fault) {
  const members = []; const books = []; const loans = []; const seen = new Map(); let n = 0; let tail = Promise.resolve();
  const lock = (f) => { if (fault === 'race') return f(); const p = tail.then(f); tail = p.catch(() => {}); return p; };
  const no = (status) => { throw Object.assign(new Error('no'), { status }); };
  const id = (v) => (Number.isInteger(v) && v > 0 ? v : no(400));
  const name = (v) => (typeof v === 'string' && v.trim() && !v.includes('\0') ? v : no(400));
  const isDay = (v) => { if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v)) no(400); const t = Date.parse(`${v}T00:00:00Z`); if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== v) no(400); return v; };
  const out = ({ id: i, book_id, until, open }) => ({ id: i, book_id, until, open });
  const server = http.createServer(async (req, res) => {
    let raw = ''; for await (const c of req) raw += c;
    const send = (status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
    try {
      if (req.url === '/health') return send(200, {});
      const key = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
      const me = key === 'adm' ? { role: 'admin' } : members.find((m) => m.api_key === key) || no(401);
      const admin = () => me.role === 'admin' || fault === 'access' || no(403);
      let b = {}; if (raw) { try { b = JSON.parse(raw); } catch { no(400); } }
      if (!b || typeof b !== 'object' || Array.isArray(b)) no(400);
      const at = `${req.method} ${req.url.replace(/\/books\/[^/]+$/, '/books/{id}')}`;
      if (at === 'POST /members') { admin(); if (typeof b.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)) no(400); const m = { id: ++n, role: 'member', email: b.email, name: name(b.name), api_key: `k${n}-${Math.random()}` }; members.push(m); return send(201, { id: m.id, email: m.email, name: m.name, api_key: m.api_key }); }
      if (at === 'POST /books') { admin(); if (!Number.isInteger(b.copies) || b.copies < 1 || b.copies > 50) no(fault === 'crash' ? 500 : 400); const k = { id: ++n, title: name(b.title), copies: b.copies }; books.push(k); return send(201, k); }
      if (at === 'POST /loans') {
        if (me.role !== 'member') no(403);
        id(b.book_id); isDay(b.until);
        return send(...await lock(async () => {
          const k = `${me.id} ${req.headers['idempotency-key']}`; const same = JSON.stringify([b.book_id, b.until]);
          if (req.headers['idempotency-key'] && seen.has(k) && fault !== 'repeat') return seen.get(k).same === same ? [201, seen.get(k).answer] : no(409);
          const book = books.find((x) => x.id === b.book_id) || no(404);
          if (b.until > new Date(Date.now() + (fault === 'limit' ? 31 : 30) * DAY).toISOString().slice(0, 10)) no(409);
          const mine = loans.filter((l) => l.member === me.id && l.open).length; const out_ = loans.filter((l) => l.book_id === book.id && l.open).length;
          await wait();
          if (mine >= 3 || out_ >= book.copies) no(409);
          const l = { id: ++n, book_id: book.id, until: b.until, open: true, member: me.id }; loans.push(l);
          seen.set(k, { same, answer: out(l) });
          return [201, out(l)];
        }));
      }
      if (at === 'GET /books/{id}') { const i = Number(req.url.split('/')[2]); const k = books.find((x) => x.id === i) || no(404); return send(200, { ...k, free: k.copies - (fault === 'count' ? 0 : loans.filter((l) => l.book_id === k.id).length) }); }
      if (at === 'GET /report') { admin(); return send(200, { open_loans: loans.filter((l) => l.open).length }); }
      return send(404, {});
    } catch (e) { return send(e.status || 500, { error: 'no' }); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => { server.close(r); server.closeAllConnections(); }) };
}

const { k, problems } = await load(write('library.mjs', EXAMPLE));
const p = problems.length ? null : plan(k, { ms: 2500 });
const failures = async (fault) => {
  const app = await library(fault);
  try { return (await runChecks(checksOf(k, p, connect(k, { base: app.base, adminKey: 'adm', webhookSecret: 's', psp: null })), { stopAtFirst: Boolean(fault) })).filter((r) => !r.pass); } finally { await app.close(); }
};

test('the example of the guide is a good contract', () => {
  assert.deepEqual(problems, []);
  assert.deepEqual(advice(k, p), []);
  assert.ok(p.stories.length && p.races.length);
});
test('a sound library passes every check', async () => assert.deepEqual((await failures()).map((f) => `${f.id}: ${f.error}`), []));
for (const fault of ['race', 'repeat', 'limit', 'access', 'count', 'crash']) test(`the checks find the fault "${fault}"`, async () => assert.ok((await failures(fault)).length > 0));

test('what the contract takes for granted is listed', () => assert.ok(assumptions(k, p).some((q) => q.includes('"until"') && q.includes('future'))));
test('an example of the brief that the rules do not give is a problem', async () => {
  const { problems: found } = await load(write('wrong.mjs', EXAMPLE.replace('[[fine(3), 60]]', '[[fine(3), 61]]')), { copies: false });
  assert.match(found.join(), /examples, number 1/);
});
test('a call that never works is reported', async () => {
  const { k: bad } = await load(write('never.mjs', EXAMPLE.replace("const b = s.books.find((y) => y.id === a.book_id) || x.refuse('no such book');", "x.refuse('always');const b = {};")));
  assert.match(advice(bad, plan(bad, { ms: 800 })).join(), /calls\.lend never works/);
});

// Two contracts of one brief, before any service exists.
test('a contract agrees with itself, and shows where another one reads the brief otherwise', async () => {
  const same = await differences(k, k, { ms: 1500 });
  assert.deepEqual(same.kinds, []);
  const { k: other } = await load(write('other.mjs', EXAMPLE.replace('.length >= 3)', '.length >= 4)')), { copies: true });
  const found = await differences(other, k, { ms: 1500 });
  assert.ok(found.kinds.length > 0);
});

// Several contracts together (agree.mjs): only what all the authors say is asked of the service.
test('a rule that only one author reads in the brief is a question, not a demand', async () => {
  const strict = write('strict.mjs', EXAMPLE.replace('.length >= 3)', '.length >= 2)'));
  const run = async (files) => {
    const { k: q } = await loadAll(files);
    const app = await library();
    try { return { q, bad: (await runChecks(checksOf(q, plan(q, { ms: 2000 }), connect(q, { base: app.base, adminKey: 'adm', webhookSecret: 's', psp: null })))).filter((r) => !r.pass) }; } finally { await app.close(); }
  };
  assert.ok((await run([strict])).bad.length > 0, 'alone, the wrong rule rejects a sound library');
  const both = await run([strict, write('plain.mjs', EXAMPLE)]);
  assert.deepEqual(both.bad.map((f) => f.error), []);
  assert.ok([...both.q.doubts.keys()].some((d) => d.includes('POST /loans')));
});
test('several authors who agree still find the faults', async () => {
  const { k: q } = await loadAll([write('one.mjs', EXAMPLE), write('two.mjs', EXAMPLE.replaceAll("'member'", "'reader'").replaceAll('addMember', 'newReader').replaceAll('book_id: books,', 'book_id: books,'))]);
  const plans = plan(q, { ms: 2000 });
  assert.equal(q.doubts, undefined);
  for (const fault of ['limit', 'access', 'count']) {
    const app = await library(fault);
    try { assert.ok((await runChecks(checksOf(q, plans, connect(q, { base: app.base, adminKey: 'adm', webhookSecret: 's', psp: null })), { stopAtFirst: true })).some((r) => !r.pass), fault); } finally { await app.close(); }
  }
});
test('a contract that writes down the people by hand gives them their keys too', async () => {
  const { k: q } = await load(write('hand.mjs', EXAMPLE.replace(/login: 'member',.*\n/, '\n').replace("run: (s, a, x) => ({ id: x.fresh('member'), email: a.email, name: a.name, api_key: x.fresh('key') }),", "run: (s, a, x) => { const p = { id: x.fresh('member'), email: a.email, name: a.name, api_key: x.fresh('key') }; s.$actors.push({ role: 'member', id: p.id, key: p.api_key }); return p; },")), { copies: false });
  assert.ok(q.calls.addMember.byHand);
  assert.deepEqual((await differences(q, q, { ms: 1500 })).kinds, []);
});

// The service keeps the data of the checks before. A list of everybody's rows has to be read by what names each row.
test('a contract passes its own checks on a service that is never reset', async () => {
  const source = EXAMPLE.replace('  calls: {', `  calls: {
    shelf: { who: 'admin', call: 'GET /shelf', run: (s) => ({ shelf: s.books.map((b) => ({ book_id: b.id, copies: b.copies })) }) },
    addGift: { who: 'admin', call: 'POST /items', status: 201, body: { kind: oneOf('gift'), title: text() }, run: (s, a, x) => ({ id: x.fresh('item'), kind: 'gift' }) },
    addToy: { who: 'admin', call: 'POST /items', status: 201, body: { kind: oneOf('toy') }, run: (s, a, x) => ({ id: x.fresh('item'), kind: 'toy' }) },`).replace(/import \{(.*?)\} from/, (all, names) => (names.includes('oneOf') ? all : `import {${names}, oneOf } from`));
  const { k: q, problems: bad } = await load(write('shelf.mjs', source), { copies: false });
  assert.deepEqual(bad, []);
  const app = await serve(q, { adminKey: 'adm', webhookSecret: 's' });
  try { assert.deepEqual((await runChecks(checksOf(q, plan(q, { ms: 2000 }), connect(q, { base: `http://127.0.0.1:${app.port}`, adminKey: 'adm', webhookSecret: 's', psp: null, hurry: true })))).filter((r) => !r.pass).map((r) => r.error), []); } finally { await app.close(); }
});

// Questions and their answers.
const lend = async (answers, line = "x.unsure('a day that has passed')") => {
  const source = EXAMPLE.replace("if (a.until > isoDay(x.now + 30 * DAY))", `if (a.until < isoDay(x.now)) ${line};\n        if (a.until > isoDay(x.now + 30 * DAY))`).replace('export default {', `export default {\n  answers: ${JSON.stringify(answers)},`);
  const { k: q } = await load(write(`answers-${Math.random()}.mjs`, source), { copies: false });
  const now = Date.UTC(2031, 0, 10);
  let state = emptyState(q);
  const go = (step) => { const a = exec(q, state, step, now); state = a.state; return a; };
  const member = go({ tag: 1, call: 'addMember', me: 'admin', args: { email: 'a@example.com', name: 'A' } }).value.id;
  const book = go({ tag: 2, call: 'addBook', me: 'admin', args: { title: 'T', copies: 1 } }).value.id;
  return go({ tag: 3, call: 'lend', me: member, args: { book_id: book, until: '2031-01-09' } }).kind;
};
test('a question stays open until it is answered, for one call or for all', async () => {
  assert.equal(await lend({}), 'unsure');
  assert.equal(await lend({ 'a day that has passed': 'refuse' }), 'refused');
  assert.equal(await lend({ 'POST /loans: a day that has passed': 'nothing' }), 'ignored');
  assert.equal(await lend({ 'POST /books: a day that has passed': 'refuse' }), 'unsure');
  assert.equal(await lend({ 'a day that has passed': 'normal' }), 'ok');
});
test('a refusal that the client does not ask for is a question again', async () => {
  const line = "x.refuse('a day that has passed')";
  assert.equal(await lend({}, line), 'refused');
  assert.equal(await lend({ 'a day that has passed': 'open' }, line), 'unsure');
});

test('a loop that never ends is a broken rule, and the plan goes on', async () => {
  const { countLoops } = await import('../gauge-lab/kit/mutants.mjs');
  const run = (code) => { globalThis.$lap = (() => { const was = globalThis.$lap; let n = 0; return () => { if (++n > 50) throw new Error('stop'); return Boolean(was) || true; }; })(); return new Function(countLoops(code))(); };
  const real = globalThis.$lap;
  try {
    assert.equal(run('let n = 0; for (let i = 0; i < 9; i++) { let j = 0; while (j < 2) j++; n += j; } for (const x of [1, 2]) n += x; return n; // for (;;)'), 21);
    assert.throws(() => run("for (let d = '2031'; d <= 'tomorrow'; d = '2032');"), /stop/);
    assert.throws(() => run('for (;;) {}'), /stop/);
  } finally { globalThis.$lap = real; }
});

test('the count of loops starts again at each call, also when the contract brings its own copy of the kit', async () => {
  const { exec } = await import('../gauge-lab/kit/model.mjs');
  await import('../gauge-lab/kit/model.mjs?copy');
  const k = { calls: { sum: { who: ['admin'], run: () => { let n = 0; while (globalThis.$lap() && n < 60_000) n++; return { n }; } } }, raw: { state: {} }, fresh: {} };
  for (let i = 0; i < 5; i++) assert.equal(exec(k, { $actors: [], $charges: [], $done: {} }, { tag: i, call: 'sum', me: 'admin', args: {} }, 0).kind, 'ok');
});

test('a call with a list of rows: two authors who wrote it in two ways agree, and a service that adds up badly is caught', async () => {
  const shop = (lines, more = '') => `import { int, dec, text, ref, rows } from './kit/model.mjs';
const products = ref((s) => s.products.map((p) => p.id));
const total = (s, lines) => lines.reduce((n, l) => n + Math.floor((Math.round(l.quantity * 100) * s.products.find((p) => p.id === l.product_id).price_minor + 50) / 100), 0);
export default {
  state: () => ({ products: [], orders: [] }),
  calls: {
    addProduct: { who: 'admin', call: 'POST /products', status: 201, body: { name: text(), price_minor: int(1) }, run: (s, a, x) => { const p = { id: x.fresh('product'), name: a.name, price_minor: a.price_minor }; s.products.push(p); return p; } },
    order: { who: 'admin', call: 'POST /orders', status: 201, idempotent: true, body: { lines: ${lines} },
      run: (s, a, x) => { ${more} for (const l of a.lines) if (!s.products.some((p) => p.id === l.product_id)) x.refuse('no such product'); const o = { id: x.fresh('order'), lines: a.lines, total_minor: total(s, a.lines) }; s.orders.push(o); return o; } },
    show: { who: 'admin', call: 'GET /orders/{id}', path: { id: ref((s) => s.orders.map((o) => o.id)) }, run: (s, a, x) => s.orders.find((o) => o.id === a.id) || x.refuse('no such order') },
  },
};`;
  const typed = write('rows-1.mjs', shop('rows({ product_id: products, quantity: dec(0.01) }, 1, 5)'));
  const free = write('rows-2.mjs', shop('ref((s) => s.products.map((p) => [{ product_id: p.id, quantity: 2 }]))', "if (!Array.isArray(a.lines) || a.lines.length < 1 || a.lines.length > 5) x.refuse('1 to 5 lines'); for (const l of a.lines) if (!l || typeof l.quantity !== 'number' || l.quantity < 0.01 || Math.abs(l.quantity * 100 - Math.round(l.quantity * 100)) > 1e-6) x.refuse('a quantity');"));
  const { k, problems } = await loadAll([typed, free]);
  assert.deepEqual(problems, []);
  const p = plan(k, { ms: 3000 });
  assert.deepEqual([...(k.doubts?.keys() || [])].filter((d) => d.includes('/orders') && !d.includes('too big')), []);
  const bad = async (file) => {
    const { k: s } = await load(file, { copies: false });
    const app = await serve(s, { adminKey: 'adm', webhookSecret: 's' });
    try { return (await runChecks(checksOf(k, p, connect(k, { base: `http://127.0.0.1:${app.port}`, adminKey: 'adm', webhookSecret: 's', hurry: true })))).filter((r) => !r.pass); } finally { await app.close?.(); }
  };
  assert.deepEqual((await bad(typed)).map((r) => r.error.slice(-300)), []);
  assert.notEqual((await bad(write('rows-3.mjs', shop('rows({ product_id: products, quantity: dec(0.01) }, 1, 5)').replace('+ 50) / 100', '+ 49) / 100')))).length, 0);
  assert.notEqual((await bad(write('rows-4.mjs', shop('rows({ product_id: products, quantity: dec(0) }, 1, 6)')))).length, 0);
});

test('a number that goes on for everybody may start anywhere, and then goes up one by one', async () => {
  const { compare } = await import('../gauge-lab/kit/service.mjs');
  const names = () => Object.assign(new Map(), { counted: new Set(['number']), past: new Map() });
  const n = names();
  assert.equal(compare({ number: 'F2031-0001' }, { number: 'F2031-0007' }, n), null);
  assert.equal(compare({ number: 'F2031-0002' }, { number: 'F2031-0008' }, n), null);
  assert.equal(compare({ number: 'C2031-0001' }, { number: 'C2031-0003' }, n), null);
  assert.match(compare({ number: 'F2031-0003' }, { number: 'F2031-0010' }, n), /number 9 of the count/);
  assert.match(compare({ number: 'F2031-0003' }, { number: 'F2031-0008' }, n), /number 9 of the count/);
  for (const bad of ['F2032-0001', 'F2031-1', 'F2031-00001', null, 7]) assert.ok(compare({ number: 'F2031-0001' }, { number: bad }, names()), String(bad));
  assert.equal(compare({ number: 'F2031-9999' }, { number: 'F2031-10003' }, names()), null);
  assert.ok(compare({ total: 1 }, { total: 2 }, names()));
});

test('a percentage of everything is checked too, although the service holds what other checks made; and a limit to the second is not a false alarm', async () => {
  const club = (more = {}) => `import { int, text, ref, time } from './kit/model.mjs';
const H = 3600_000;
export default {
  state: () => ({ trips: [], seats: [] }),
  calls: {
    trip: { who: 'admin', call: 'POST /trips', status: 201, body: { name: text(), places: int(1, 40), start: time((s, now) => [now + 12 * H, now + 30 * H, now + 40 * H]) },
      run: (s, a, x) => { const start = Date.parse(a.start); if (start <= x.now) x.unsure('a trip in the past'); const t = { id: x.fresh('trip'), name: a.name, places: a.places, start }; s.trips.push(t); return { id: t.id, name: t.name, places: t.places }; } },
    seat: { who: 'admin', call: 'POST /seats', status: 201, body: { trip_id: ref((s) => s.trips.map((t) => t.id)) },
      run: (s, a, x) => { const t = s.trips.find((y) => y.id === a.trip_id) || x.refuse('no such trip'); if (s.seats.filter((y) => y.trip_id === t.id).length >= t.places) x.refuse('it is full'); const b = { id: x.fresh('seat'), trip_id: t.id, early: t.start - x.now >= 12 * H }; s.seats.push(b); return b; } },
    report: { who: 'admin', call: 'GET /report', run: (s) => { const all = s.trips.reduce((n, t) => n + t.places, 0); return { trips: s.trips.length, percent: all ? ${more.round || 'Math.round'}(100 * s.seats.length / all) : 0 }; } },
  },
};`;
  const { k, problems } = await loadAll([write('part-1.mjs', club())]);
  assert.deepEqual(problems, []);
  const p = plan(k, { ms: 3000 });
  assert.deepEqual([...k.calls.report.loose], ['percent']);
  const bad = async (file) => {
    const { k: s } = await load(file, { copies: false });
    const app = await serve(s, { adminKey: 'adm', webhookSecret: 's' });
    try { return (await runChecks(checksOf(k, p, connect(k, { base: `http://127.0.0.1:${app.port}`, adminKey: 'adm', webhookSecret: 's', hurry: true })))).filter((r) => !r.pass); } finally { await app.close(); }
  };
  assert.deepEqual((await bad(write('part-2.mjs', club()))).map((r) => r.error.slice(-300)), []);
  const wrong = await bad(write('part-3.mjs', club({ round: 'Math.floor' })));
  assert.ok(wrong.some((r) => /percent/.test(r.error)), JSON.stringify(wrong));
});

test('the tool runs in the folder of an author, with nothing else of the repository', async () => {
  const { spawnSync } = await import('node:child_process');
  const at = path.join(dir, 'author'); copyKit(path.join(at, 'kit'));
  fs.writeFileSync(path.join(at, 'contract.mjs'), EXAMPLE);
  const r = spawnSync('node', ['--no-warnings', 'kit/cli.mjs', 'check', 'contract.mjs', '--seconds', '1'], { cwd: at, encoding: 'utf8' });
  assert.match(r.stdout, /checks for the service/, r.stderr);
});
