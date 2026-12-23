// The contract kit (gauge-lab/kit) against the example of its own guide: a library that lends books. The example has to load, the
// checks that come from it have to pass a sound library, and each fault planted in the library has to be found.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { load, plan, advice, assumptions, checksOf, runChecks, connect } from '../gauge-lab/kit/check.mjs';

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
