// The faults that the inspector found, one test each. All of them fail on the library as it was before the inspection.
import assert from 'node:assert/strict';
import net from 'node:net';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { Pool } from 'pg';
import { bearer, createApp, f, fail, hashToken, once, sql } from '@/lib/chassis';
import { admin, app, call, count, log, NAME, ok, pool, schema, url } from './kit';

const key = { 'idempotency-key': 'k' };
const things = async () => (await pool.query('select qty from things order by id')).rows.map((row) => row.qty);

test('C1. a stored answer is given only to its owner: not to a guest, nor to who shares an id, nor to another partner', async () => {
  let done = 0;
  const balance = app.route({
    public: true,
    handler: ({ request }) => ok({ balance_of: request.headers.get('x-api-key') ?? fail(401, 'unauthenticated', 'No.'), done: ++done }),
  });
  const partner = (name: string, headers = {}) => call(balance, { token: null, headers: { ...key, ...(name && { 'x-api-key': name }), ...headers } });
  assert.equal((await partner('acme')).body.balance_of, 'acme');
  for (const other of ['globex', '', 'acme']) {
    const { status, body } = await partner(other);
    assert.deepEqual([status, body.error.code], [409, 'idempotency_key_used'], other);
  }
  assert.equal(done, 1);
  assert.equal((await pool.query('select count(*)::int as n from chassis_answers where body is not null')).rows[0].n, 0, 'the answer to a guest is not stored');

  // Who says whose the key is gets the first answer again, and the others their own.
  const owned = app.route({ public: true, keyOwner: ({ request }) => request.headers.get('x-api-key'), handler: ({ request }) => ok({ of: request.headers.get('x-api-key'), done: ++done }) });
  const ask = (name: string) => call(owned, { token: null, path: '/owned', headers: { ...key, 'x-api-key': name } });
  assert.deepEqual([(await ask('acme')).body, (await ask('globex')).body, (await ask('acme')).body], [{ of: 'acme', done: 2 }, { of: 'globex', done: 3 }, { of: 'acme', done: 2 }]);

  // Two tables of people with the same serial ids. The balance of the client changes, and it is still the same client.
  let points = 0;
  const two = createApp({ pool, schema, authenticate: async (request) => (bearer(request) === 'one' ? { id: 1, kind: 'client', points: points++ } : { id: 1, kind: 'staff', points }) });
  const statement = two.route({ handler: ({ user }) => ok({ of: user.kind }) });
  const see = (token: string) => call(statement, { token, path: '/statement', headers: key });
  assert.deepEqual([(await see('one')).body, (await see('one')).body], [{ of: 'client' }, { of: 'client' }]);
  assert.equal((await see('two')).status, 422);
});

test('C2. a refused request leaves nothing, also when its queries were sent with Promise.all or forEach', async () => {
  const { rows } = await pool.query('insert into things (qty) values (1), (100), (100) returning id');
  const ids = rows.map((row) => row.id);
  const branch = async (db: Parameters<Parameters<typeof app.transaction>[0]>[0], id: number) => {
    const { qty } = await db.oneOr404<{ qty: number }>`select qty from things where id = ${id}`;
    if (qty < 5) fail(409, 'no_stock', 'Not enough.');
    await db.run`update things set qty = qty - 5 where id = ${id}`;
  };
  const order = app.route({ handler: async ({ db }) => { await Promise.all(ids.map((id) => branch(db, id))); return ok(); } });
  const raw = app.route({
    handler: async ({ db }) => {
      await Promise.all(ids.map(async (id, i) => {
        await db.client.query('select 1');
        if (i === 0) fail(409, 'no_stock', 'Not enough.');
        await db.client.query('update things set qty = 0 where id = $1', [id]);
      }));
      return ok();
    },
  });
  const loose = app.route({ handler: ({ db }) => { ids.forEach((id) => { branch(db, id).catch(() => {}); }); return ok(); } });
  for (const [route, status] of [[order, 409], [raw, 409], [loose, 500]] as const) {
    for (let i = 0; i < 5; i++) {
      assert.equal((await call(route)).status, status);
      await sleep(10);
      assert.deepEqual(await things(), [1, 100, 100]);
    }
  }
  assert.match(log.text, /an `await` is missing/);
});

test('S1. the db of a request that is over is refused, and app.transaction works in its place', async () => {

  const wrong = app.route({ handler: async ({ db, afterCommit }) => { afterCommit(async () => { await db.run`insert into things (qty) values (1)`; }); return ok(); } });
  await call(wrong);
  await sleep(30);
  assert.equal(await count(), 0);
  assert.match(log.text, /its request is over\. In afterCommit use app\.transaction/);
  const right = app.route({ handler: ({ afterCommit }) => { afterCommit(() => app.transaction((db) => db.run`insert into things (qty) values (1)`)); return ok(); } });
  await call(right);
  await sleep(50);
  assert.equal(await count(), 1);
});

test('S2. who fights over a row does not stop the other routes, nor waits for a report; and a name taken is tried once', async () => {
  const { rows: [{ id }] } = await pool.query('insert into things (qty) values (0) returning id');
  const fight = app.route({
    handler: async ({ db }) => {
      const { qty } = await db.oneOr404<{ qty: number }>`select qty from things where id = ${id}`;
      await sleep(20);
      await db.run`update things set qty = ${qty + 1} where id = ${id}`;
      return ok();
    },
  });
  const report = app.route({ handler: async ({ db }) => { await db.run`select pg_sleep(3)`; return ok(); } });
  const other = app.route({ handler: async ({ db }) => ok(await db.rows`select 1 as n`) });
  const slow = call(report, { method: 'GET' });
  let fighting = true;
  let worst = 0;
  const start = performance.now();
  const all = Promise.all(Array.from({ length: 40 }, () => call(fight))).finally(() => { fighting = false; });
  while (fighting) {
    const since = performance.now();
    assert.equal((await call(other)).status, 200);
    worst = Math.max(worst, performance.now() - since);
    await sleep(20);
  }
  assert.ok((await all).every((one) => one.status === 200));
  assert.ok(performance.now() - start < 2800, 'they did not wait for the report');
  assert.ok(worst < 400, `the other route waited ${worst} ms`);
  assert.equal((await slow).status, 200);

  let runs = 0;
  await pool.query("insert into things (name) values ('a')");
  await call(app.route({ handler: async ({ db }) => { runs++; await db.run`insert into things (name) values ('a')`; return ok(); } }));
  assert.equal(runs, 1);
});

test('S3. a handler whose connection was cut while it waits for something outside is answered, and the pool recovers', async () => {
  const few = new Pool({ connectionString: url(NAME), max: 2 });
  const mine = createApp({ pool: few, schema });
  const hangs = mine.route({
    public: true,
    handler: async ({ db }) => { await db.run`set local idle_in_transaction_session_timeout = '200ms'`; await sleep(5000, null, { ref: false }); return ok(); },
  });
  const start = performance.now();
  const hung = await Promise.all([call(hangs), call(hangs)]);
  assert.deepEqual(hung.map((one) => one.status), [503, 503]);
  assert.ok(performance.now() - start < 2000);
  assert.match(log.text, /25P03[^]*hint: the handler waited too long for something outside/);
  assert.equal((await call(mine.route({ public: true, handler: () => ok() }))).status, 200);
  await few.end();
});

test('S4. the same key with another query is another request', async () => {
  const pay = app.route({ query: { account: f.text() }, handler: ({ query }) => ok({ paid: query.account }) });
  const send = (account: string) => call(pay, { headers: key, search: `?account=${account}` });
  assert.deepEqual([(await send('A')).status, (await send('B')).status, (await send('A')).body], [200, 422, { paid: 'A' }]);
});

test('S5. with a key, the bytes that come in and go out are the same bytes, and a 5xx is not remembered', async () => {
  const bytes = Buffer.from(Array.from({ length: 256 }, (_, i) => i));
  let runs = 0;
  const echo = app.route({ handler: async ({ request }) => { runs++; return new Response(await request.arrayBuffer(), { headers: { 'content-type': 'image/png' } }); } });
  const send = async () => {
    const response = await echo(new Request('http://x/echo', { method: 'POST', body: bytes, headers: { ...key, authorization: 'Bearer one' } }));
    return [response.headers.get('content-type'), Buffer.from(await response.arrayBuffer()).toString('hex')];
  };
  for (let i = 0; i < 2; i++) assert.deepEqual(await send(), ['image/png', bytes.toString('hex')]);
  assert.equal(runs, 1);
  let up = false;
  const gateway = app.route({ handler: () => (up ? ok() : Response.json({}, { status: 502 })) });
  assert.equal((await call(gateway, { path: '/gateway', headers: key })).status, 502);
  up = true;
  assert.equal((await call(gateway, { path: '/gateway', headers: key })).status, 200);
});

test('S6. `once` outside a transaction is refused before it takes the key, and inside app.transaction a failure frees it', async () => {
  let fails = true;
  const work = async () => { if (fails) throw new Error('gateway down'); return ok({ done: true }); };
  const hook = (inside: boolean) => app.route({
    public: true, transaction: false,
    handler: ({ db }) => (inside ? app.transaction((tx) => once(tx, 'gateway', 'e1', '', work)) : once(db, 'gateway', 'e1', '', work)),
  });
  assert.equal((await call(hook(false), { token: null })).status, 500);
  assert.match(log.text, /once needs the db of a transaction/);
  assert.equal((await pool.query('select count(*)::int as n from chassis_answers')).rows[0].n, 0);
  assert.equal((await call(hook(true), { token: null })).status, 500);
  fails = false;
  for (let i = 0; i < 2; i++) assert.deepEqual((await call(hook(true), { token: null })).body, { done: true });
});

test('S7. the pattern of usage.md to change only what came can also empty a field', async () => {
  const { readFile } = await import('node:fs/promises');
  assert.match(await readFile(new URL('../usage.md', import.meta.url), 'utf8'), /\$\{body\.note === undefined \? sql`note` : body\.note\}/);
  await pool.query("insert into things (name) values ('old')");
  const patch = app.route({
    body: { name: f.optional(f.nullable(f.text())) },
    handler: async ({ db, body }) => ok(await db.first`update things set name = ${body.name === undefined ? sql`name` : body.name} returning name`),
  });
  assert.deepEqual([(await call(patch, { body: {} })).body, (await call(patch, { body: { name: null } })).body], [{ name: 'old' }, { name: null }]);
});

test('S8. a route cannot be open and closed at once, nor open without saying it', () => {
  const both = { public: true, allow: () => false, handler: () => ok() };
  assert.throws(() => app.route(both as never), /take one of the two away/);
  assert.throws(() => createApp({ pool, schema }).route({ handler: () => ok() } as never), /has no `authenticate`/);
});

test('S9. app.transaction inside a handler is refused at once, and nothing of it stays', async () => {
  const nested = app.route({
    handler: async ({ db }) => {
      await db.run`insert into things (qty) values (1)`;
      await app.transaction((tx) => tx.run`insert into things (qty) values (2)`);
      return ok();
    },
  });
  const start = performance.now();
  const all = await Promise.all(Array.from({ length: 12 }, () => call(nested)));
  assert.ok(all.every((one) => one.status === 500) && performance.now() - start < 2000);
  assert.match(log.text, /app\.transaction inside a handler that already has one/);
  assert.equal(await count(), 0);
});

test('S10. outside a transaction, in authenticate and in the steps, it is also UTC and no wait is without end', async () => {
  const name = `${NAME}_zone`;
  await admin.query(`create database ${name}`);
  await admin.query(`alter database ${name} set timezone = 'Pacific/Kiritimati'`);
  const far = new Pool({ connectionString: url(name), max: 3 });
  const look = "select '2026-01-01T12:00:00Z'::timestamptz::date as day, current_setting('statement_timeout') as s, current_setting('lock_timeout') as l";
  try {
    let who: unknown;
    const mine = createApp({
      pool: far,
      schema: ['create table a (day date)', async (db) => { await db.run`insert into a values ('2026-01-01T12:00:00Z'::timestamptz)`; }],
      authenticate: async (_, db) => { who = (await db.client.query(look)).rows[0]; return { id: 1 }; },
    });
    const { body } = await call(mine.route({ transaction: false, handler: async ({ db }) => ok([(await db.client.query(look)).rows[0], await db.first`select day from a`]) }));
    const right = { day: '2026-01-01', s: '10s', l: '5s' };
    assert.deepEqual([who, ...body], [right, right, { day: '2026-01-01' }]);
  } finally {
    await far.end();
    await admin.query(`drop database ${name} with (force)`);
  }
});

test('S10. a network that swallows what is sent ends in a 503', async () => {
  let open = true;
  const pipes: net.Socket[] = [];
  const target = new URL(url(NAME));
  const real = { port: Number(target.port), host: target.hostname };
  const proxy = net.createServer((from) => {
    const to = net.connect(real);
    pipes.push(from, to);
    for (const [a, b] of [[from, to], [to, from]]) a.on('data', (data) => { if (open) b.write(data); }).on('error', () => {});
  });
  await new Promise<void>((resolve) => proxy.listen(0, '127.0.0.1', resolve));
  target.port = String((proxy.address() as net.AddressInfo).port);
  const far = new Pool({ connectionString: target.href, max: 1 });
  const get = createApp({ pool: far, schema }).route({ public: true, handler: async ({ db }) => ok(await db.rows`select 1 as n`) });
  try {
    assert.equal((await call(get)).status, 200);
    assert.equal(far.options.query_timeout, 20_000);
    await far.query('select 1');
    far.options.query_timeout = 300; // of the connections to come: this one is thrown away
    (await far.connect()).release(true);
    assert.equal((await call(get)).status, 200);
    open = false;
    assert.equal(await Promise.race([call(get).then((one) => one.status), sleep(3000, 'still waiting', { ref: false })]), 503);
  } finally {
    pipes.forEach((pipe) => pipe.destroy());
    proxy.close();
    await far.end();
  }
});

test('S11. a formatter may move the spaces of a step, its text is not stored, and the refusal names the way out', async () => {
  const name = `${NAME}_steps`;
  await admin.query(`create database ${name}`);
  const own = new Pool({ connectionString: url(name), max: 2 });
  const start = (step: string) => call(createApp({ pool: own, schema: [step] }).route({ public: true, handler: () => ok() }));
  try {
    assert.equal((await start("create table a (t text); insert into a values ('SECRET')")).status, 200);
    assert.equal((await start("create table a (t text);\n   insert into a values ('SECRET')\n")).status, 200);
    assert.ok(!JSON.stringify((await own.query('select * from chassis_steps')).rows).includes('SECRET'));
    assert.equal((await start("create table a (t text); insert into a values ('OTHER')")).status, 500);
    assert.match(log.text, /depends on the environment, make it a function/);
  } finally {
    await own.end();
    await admin.query(`drop database ${name} with (force)`);
  }
});

test('S12. a GET that says that it writes has the same protection as a POST', async () => {
  const ifNone = app.route({
    transaction: 'serializable',
    handler: async ({ db }) => {
      const { n } = await db.oneOr404<{ n: number }>`select count(*) as n from things`;
      await sleep(20);
      if (n === 0) await db.run`insert into things (qty) values (1)`;
      return ok();
    },
  });
  const all = await Promise.all(Array.from({ length: 8 }, () => call(ifNone, { method: 'GET' })));
  assert.deepEqual([all.map((one) => one.status), await count()], [Array(8).fill(200), 1]);
});

test('minor. M1 quoted parameter, M3 /g, M4 time, M6 limit without body, M10 key without transaction, M12 types, M13 enum, M14 long id, M16 nobody', async () => {
  const handler = async ({ request }: { request: Request }) => ok((await request.text()).length);
  assert.equal((await call(app.route({ handler: async ({ db }) => ok(await db.rows`select 1 where 'a' ilike '%${'a'}%'`) }))).status, 500);
  assert.match(log.text, /08P01[^]*hint: a \$\{value\} inside quotes is text/);
  const zip = app.route({ body: { zip: f.matching(/^\d{5}$/g, 'must be five digits') }, handler: () => ok() });
  for (let i = 0; i < 4; i++) assert.equal((await call(zip, { body: { zip: '28001' } })).status, 200);
  const times = app.route({ handler: async ({ db }) => ok(await db.first`select '18:00'::time as a, '18:00:30'::time as b`) });
  assert.deepEqual((await call(times)).body, { a: '18:00', b: '18:00:30' });
  assert.equal((await call(app.route({ maxBodyBytes: 1000, handler }), { body: 'x'.repeat(1001) })).status, 413);
  assert.equal((await call(app.route({ handler }), { body: 'x'.repeat(1024 * 1024 + 1) })).status, 413);
  assert.equal((await call(app.route({ transaction: false, handler }), { headers: key })).body.error.code, 'idempotency_key_refused');
  const raw = app.route({ handler: async ({ db }) => ok([(await db.client.query('select count(*) as n from things where qty = $1', [1])).rows, await db.first`select array_agg(big) as a, array_agg(day) as d from (values (5::bigint, date '2026-01-01'), (null, null)) x (big, day)`]) });
  assert.deepEqual((await call(raw)).body, [[{ n: 0 }], { a: [5, null], d: ['2026-01-01', null] }]);
  const long = Array.from({ length: 9000 }, (_, i) => hashToken(`${i}`)[0]).join('');
  assert.equal((await call(app.route({ handler: ({ db }) => once(db, 's', long, '', async () => ok()) }))).status, 200);
  const strict = createApp({ pool, schema, authenticate: (request, db) => db.oneOr404<{ id: number }>`select id from people where token_hash = ${bearer(request)}` });
  assert.deepEqual([(await call(strict.route({ handler: () => ok() }))).status, (await call(strict.route({ public: true, handler: () => ok() }))).status], [401, 200]);

  const name = `${NAME}_enum`;
  await admin.query(`create database ${name}`);
  const own = new Pool({ connectionString: url(name), max: 2 });
  const steps = ["create type state as enum ('new'); create table t (s state)", "alter type state add value 'paid'", "insert into t values ('paid')"];
  try {
    for (const n of [1, 3]) assert.equal((await call(createApp({ pool: own, schema: steps.slice(0, n) }).route({ public: true, handler: () => ok() }))).status, 200);
  } finally {
    await own.end();
    await admin.query(`drop database ${name} with (force)`);
  }
});
