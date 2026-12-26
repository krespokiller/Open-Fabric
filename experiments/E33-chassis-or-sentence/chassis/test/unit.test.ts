import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { Pool } from 'pg';
import {
  addDays, bearer, contains, createApp, f, fail, hashPassword, hashToken, instantAt, invalid, localDay, localTime, newToken, once,
  percentOf, sameSecret, sql, verifyPassword, type Step,
} from '@/lib/chassis';
import { admin, app, call, count, log, NAME, ok, pool, schema, url } from './kit';

test('1. somebody else\'s thing: oneOr404 answers as if it did not exist, and an id that cannot exist is a 404', async () => {
  const { rows: [{ id }] } = await pool.query('insert into things (owner) values (1) returning id');
  const get = app.route({
    params: { id: f.int({ min: 1 }) },
    handler: async ({ db, user, params }) => ok(await db.oneOr404`select id from things where id = ${params.id} and owner = ${user.id}`),
  });
  const ask = (token: string, given: unknown) => call(get, { method: 'GET', token, params: { id: String(given) } });
  assert.deepEqual((await ask('one', id)).body, { id });
  const [others, none] = [await ask('two', id), await ask('one', id + 1)];
  assert.equal(others.status, 404);
  assert.deepEqual(others.body, none.body);
  for (const odd of ['abc', '0', '-1', '1.5', '99999999999999999999', '%00']) assert.equal((await ask('one', odd)).status, 404, odd);
});

test('1. a parameter that is not a folder of the route says what to do', async () => {
  const get = app.route({ params: { thingId: f.int() }, handler: () => ok() });
  assert.equal((await call(get, { method: 'GET', params: { id: '1' } })).status, 500);
  assert.match(log.text, /params\.thingId is not in the path.*give: id/);
});

test('2. at the same moment: 60 want the last 5, 5 get them and nobody gets a 5xx', async () => {
  const { rows: [{ id }] } = await pool.query('insert into things (qty) values (5) returning id');
  const buy = app.route({
    handler: async ({ db }) => {
      const thing = await db.oneOr404<{ qty: number }>`select qty from things where id = ${id}`;
      if (thing.qty === 0) fail(409, 'sold_out', 'None left.');
      await db.run`update things set qty = ${thing.qty - 1} where id = ${id}`;
      return ok();
    },
  });
  const all = await Promise.all(Array.from({ length: 60 }, () => call(buy)));
  const statuses = all.map((one) => one.status);
  assert.equal(statuses.filter((s) => s === 200).length, 5);
  assert.equal(statuses.filter((s) => s === 409).length, 55);
  assert.equal((await pool.query('select qty from things')).rows[0].qty, 0);
});

test('2. at the same moment: a rule over many rows (at most 3), and consecutive numbers', async () => {
  const add = app.route({
    handler: async ({ db }) => {
      const { n } = await db.oneOr404<{ n: number }>`select count(*) as n from things`;
      if (n >= 3) fail(409, 'full', 'Full.');
      await db.run`insert into things (qty) values (1)`;
      return ok();
    },
  });
  await Promise.all(Array.from({ length: 30 }, () => call(add)));
  assert.equal(await count(), 3);

  await pool.query('truncate things');
  const numbered = app.route({
    handler: async ({ db }) => ok(await db.first`insert into things (name) values ((select 'n' || count(*) from things)) returning name`),
  });
  const all = await Promise.all(Array.from({ length: 30 }, () => call(numbered)));
  assert.deepEqual(all.map((one) => one.status).filter((s) => s !== 200), []);
  assert.equal(new Set(all.map((one) => one.body.name)).size, 30);
});

test('2. at the same moment: 400 changes to one row, 80 at once, and none is lost nor refused', async () => {
  const { rows: [{ id }] } = await pool.query('insert into things (qty) values (0) returning id');
  const add = app.route({
    transaction: 'serializable',
    handler: async ({ db }) => {
      const { qty } = await db.oneOr404<{ qty: number }>`select qty from things where id = ${id}`;
      await db.run`update things set qty = ${qty + 1} where id = ${id}`;
      return ok();
    },
  });
  // Half of them in a GET: it should not write, but a brief may ask for it.
  await Promise.all(Array.from({ length: 80 }, async (_, i) => {
    for (let n = 0; n < 5; n++) assert.equal((await call(add, { method: i % 2 ? 'GET' : 'POST' })).status, 200);
  }));
  assert.equal((await pool.query('select qty from things')).rows[0].qty, 400);
});

test('2. at the same moment: sixty routes that look at one table and write in it, and nobody gets a 5xx', async () => {
  const add = () => app.route({
    handler: async ({ db }) => {
      const { n } = await db.oneOr404<{ n: number }>`select count(*) as n from things where qty = ${Math.floor(Math.random() * 1e6)}`;
      await sleep(5);
      await db.run`insert into things (qty) values (${n})`;
      return ok();
    },
  });
  const all = await Promise.all(Array.from({ length: 60 }, add).flatMap((route) => [call(route), call(route)]));
  assert.deepEqual(all.filter((one) => one.status !== 200), []);
  assert.equal(await count(), 120);
});

test('2. at the same moment: who loses the race for a slot gets the answer of the rule, not that of the constraint', async () => {
  const take = app.route({
    handler: async ({ db }) => {
      if (await db.first`select 1 from slots where span && '[2025-01-01,2025-01-02)'`) fail(409, 'slot_taken', 'Taken.');
      await db.run`insert into slots values ('[2025-01-01,2025-01-02)')`;
      return ok();
    },
  });
  const all = await Promise.all(Array.from({ length: 10 }, () => call(take)));
  assert.equal(all.filter((one) => one.status === 200).length, 1);
  assert.equal(all.filter((one) => one.body.error?.code === 'slot_taken').length, 9);
});

test('2. a race is run again also when the handler hid the error, or turned it into its own', async () => {
  let runs = 0;
  const numbered = app.route({
    handler: async ({ db }) => {
      runs++;
      const { n } = await db.oneOr404<{ n: number }>`select count(*) as n from things`;
      try {
        await db.run`insert into things (name) values (${`n${n}`})`;
      } catch {
        return Response.json({ error: 'mine' }, { status: 409 });
      }
      return ok();
    },
  });
  const all = await Promise.all(Array.from({ length: 10 }, () => call(numbered)));
  assert.deepEqual(all.map((one) => one.status).filter((s) => s !== 200), []);
  assert.ok(runs > 10);
});

test('2. reads see one moment: a sum and its parts agree', async () => {
  await pool.query('insert into things (qty) values (1)');
  const get = app.route({
    handler: async ({ db }) => {
      const a = await db.first`select sum(qty) as s from things`;
      await pool.query('insert into things (qty) values (1)');
      return ok([a, await db.first`select sum(qty) as s from things`]);
    },
  });
  assert.deepEqual((await call(get, { method: 'GET' })).body, [{ s: 1 }, { s: 1 }]);
});

test('3. broken in the middle: nothing stays, whether it was fail(), a bug or the database', async () => {
  const breaks: (() => unknown)[] = [() => fail(409, 'no', 'No.'), () => { throw new TypeError('bug'); }];
  for (const breakIt of breaks) {
    const route = app.route({ handler: async ({ db }) => { await db.run`insert into things (qty) values (1)`; breakIt(); return ok(); } });
    assert.ok((await call(route)).status >= 400);
    assert.equal(await count(), 0);
  }
});

test('3. returning an error keeps what was written (failed attempts are counted)', async () => {
  const route = app.route({ handler: async ({ db }) => { await db.run`insert into things (qty) values (1)`; return Response.json({}, { status: 402 }); } });
  assert.equal((await call(route)).status, 402);
  assert.equal(await count(), 1);
});

test('3. a hidden database error never becomes a 200, and an own error answer is respected', async () => {
  await pool.query("insert into things (name) values ('a')");
  const lying = app.route({ handler: async ({ db }) => { try { await db.run`insert into things (qty) values (-1)`; } catch {} return ok(); } });
  assert.equal((await call(lying)).status, 409);
  const own = app.route({
    handler: async ({ db }) => {
      try { await db.run`insert into things (name) values ('a')`; return ok(); } catch { return Response.json({ mine: true }, { status: 418 }); }
    },
  });
  assert.deepEqual([(await call(own)).status, (await call(own, { headers: { 'idempotency-key': 'k' } })).status], [418, 418]);
});

test('3. a query without await is a 500 that says so, and leaves nothing', async () => {
  const route = app.route({ handler: async ({ db }) => { void db.run`insert into things (qty) values (1)`.catch(() => {}); return ok(); } });
  assert.equal((await call(route)).status, 500);
  assert.match(log.text, /an `await` is missing/);
});

test('4. twice: the same key gives the same answer and does the work once, also at the same moment', async () => {
  const route = app.route({
    body: { qty: f.int() },
    handler: async ({ db, body }) =>
      Response.json(await db.first`insert into things (qty) values (${body.qty}) returning id`, { status: 201, headers: { location: '/things/1' } }),
  });
  const send = (key: string, qty = 1, token = 'one') => call(route, { body: { qty }, token, headers: { 'idempotency-key': key } });
  const all = await Promise.all(Array.from({ length: 20 }, () => send('k1')));
  assert.equal(await count(), 1);
  for (const one of all) assert.deepEqual([one.status, one.body, one.headers.get('location')], [201, all[0].body, '/things/1']);
  assert.equal((await send('k1', 2)).body.error.code, 'idempotency_key_reused');
  assert.equal((await send('k2')).status, 201);
  assert.equal((await send('k1', 1, 'two')).status, 201, 'the key of another person is another key');
  assert.equal(await count(), 3);
  assert.equal((await send('x'.repeat(5000))).status, 201);
});

test('4. twice: what failed is not remembered, a 204 is, and the route can ask for the key or ignore it', async () => {
  let broken = true;
  const flaky = app.route({ handler: async ({ db }) => { await db.run`insert into things (qty) values (1)`; if (broken) throw new Error('x'); return new Response(null, { status: 204 }); } });
  const headers = { 'idempotency-key': 'k' };
  assert.equal((await call(flaky, { headers })).status, 500);
  broken = false;
  assert.deepEqual([(await call(flaky, { headers })).status, (await call(flaky, { headers })).status, await count()], [204, 204, 1]);
  assert.equal((await call(app.route({ idempotency: 'required', handler: () => ok() }))).body.error.code, 'idempotency_key_required');
  let runs = 0;
  const off = app.route({ idempotency: 'off', handler: () => ok(runs++) });
  await call(off, { headers });
  await call(off, { headers });
  assert.equal(runs, 2);
});

test('4. twice: `once` by hand, for the event of a webhook', async () => {
  const hook = app.route({
    public: true,
    body: { event_id: f.text(), qty: f.int() },
    handler: ({ db, body }) => once(db, 'provider', body.event_id, '', async () => { await db.run`insert into things (qty) values (${body.qty})`; return ok(); }),
  });
  for (const qty of [1, 2]) assert.equal((await call(hook, { body: { event_id: 'e1', qty }, token: null })).status, 200);
  assert.equal(await count(), 1);
});

test('5. what arrives: every kind of wrong body is a 400 that says which field, and never a 500', async () => {
  let got: any;
  const route = app.route({
    body: {
      name: f.text({ max: 5 }), qty: f.int({ min: 1 }), price: f.number({ decimals: 2 }), kind: f.oneOf('a', 'b'), mail: f.email(), day: f.date(),
      at: f.instant(), hour: f.time(), on: f.bool(), lines: f.list(f.object({ n: f.int() }), { min: 1, max: 2 }), note: f.optional(f.nullable(f.text())),
      size: f.optional(f.int(), 7), code: f.optional(f.matching(/^[A-Z]{2}-\d$/, 'must look like AB-1')),
      even: f.optional(f.custom((v) => (Number(v) % 2 === 0 ? Number(v) : invalid('must be even')))),
    },
    handler: ({ body }) => { got = body; return ok(); },
  });
  const good = { name: ' ñandú ', qty: 1, price: 1.15, kind: 'a', mail: 'Ana@X.es', day: '2024-02-29', at: '2025-01-01T10:00:00+02:00', hour: '09:30', on: false, lines: [{ n: 1 }] };
  assert.equal((await call(route, { body: { ...good, admin: true, __proto__: { x: 1 } } })).status, 200);
  assert.deepEqual({ ...got, at: got.at.toISOString() }, { ...good, name: 'ñandú', mail: 'ana@x.es', at: '2025-01-01T08:00:00.000Z', size: 7 });
  assert.equal((await call(route, { body: { ...good, note: null } })).status, 200);
  assert.equal(got.note, null);

  const wrong: Record<string, unknown[]> = {
    name: ['', '   ', 'sixsix', 5, null, 'a\0', '\ud800', ['a']],
    qty: [0, 1.5, '1', null, true, 3e9, -1], price: [1.155, '1', null], kind: ['c', '', 1, 'toString'],
    mail: ['x', 'a@b', 'a b@c.d', `${'x'.repeat(300)}@x.es`], day: ['2025-02-29', '2025-13-01', '1/2/2025', '2025-01-01T00:00:00Z', 20250101],
    at: ['2025-01-01T10:00:00', '2025-02-30T10:00:00Z', '2025-01-01T25:00:00Z', '2025-01-01', 1735689600], hour: ['24:00', '9:30', '09:60'],
    on: ['true', 0], lines: [[], {}, [{ n: 1 }, { n: 1 }, { n: 1 }], 'x'], note: [5], code: ['ab-1'], even: [3],
  };
  for (const [name, values] of Object.entries(wrong)) {
    for (const value of values) {
      const { status, body } = await call(route, { body: { ...good, [name]: value } });
      assert.deepEqual([status, Object.keys(body.error.fields)], [400, [name]], `${name} = ${JSON.stringify(value)}`);
    }
  }
  const { body: { error } } = await call(route, { body: { ...good, qty: undefined, lines: [{ n: 1 }, { n: 'x' }] } });
  assert.deepEqual(error.fields, { qty: 'is required', 'lines.1.n': 'must be a number' });
  assert.equal(error.message, 'qty is required.');
  for (const body of ['{', 'null', '[]', '5', '"x"', '']) assert.equal((await call(route, { body })).status, 400, body);
});

test('5. the address: numbers and booleans come as text, a repeated name is a list, a "+" of a zone survives', async () => {
  const get = app.route({
    query: { n: f.optional(f.int({ min: 1, max: 100 }), 50), on: f.optional(f.bool()), tag: f.optional(f.list(f.text())), at: f.optional(f.instant()) },
    handler: ({ query }) => ok(query),
  });
  const ask = (search: string) => call(get, { method: 'GET', search });
  assert.deepEqual((await ask('?n=5&on=true&tag=a&other=1&at=')).body, { n: 5, on: true, tag: ['a'] });
  assert.deepEqual((await ask('?tag=a&tag=b&at=2025-01-01T10:00:00+02:00')).body, { n: 50, tag: ['a', 'b'], at: '2025-01-01T08:00:00.000Z' });
  for (const bad of ['?n=0', '?n=1e2', '?n=1&n=2', '?n=abc', '?on=1']) assert.equal((await ask(bad)).status, 400, bad);
});

test('5. a value that slipped through and that the database cannot store is a 400', async () => {
  const route = app.route({ handler: async ({ db, request }) => { await db.run`insert into things (qty) values (${await request.text()})`; return ok(); } });
  for (const body of ['abc', '99999999999']) assert.equal((await call(route, { body })).status, 400);
});

test('6. who: closed unless it says public; 401 before anything else, then 403', async () => {
  const route = app.route({ allow: (user) => user.admin, body: { x: f.int() }, handler: () => ok() });
  assert.equal((await call(route, { token: null, body: '{' })).status, 401);
  assert.equal((await call(route, { token: 'nobody', body: '{' })).status, 401);
  assert.equal((await call(route, { token: 'two', body: '{' })).status, 403);
  assert.equal((await call(route, { token: 'one', body: { x: 1 } })).status, 200);
  const open = app.route({ public: true, handler: ({ user }) => ok(user?.id ?? null) });
  assert.deepEqual([(await call(open, { token: null })).body, (await call(open, { token: 'two' })).body], [null, 2]);
});

test('6. passwords and tokens: only their trace is stored, and no user takes as long as a wrong password', async () => {
  const stored = await hashPassword('secreto');
  assert.ok(!stored.includes('secreto') && stored !== (await hashPassword('secreto')));
  assert.deepEqual([await verifyPassword('secreto', stored), await verifyPassword('otra', stored), await verifyPassword('', undefined)], [true, false, false]);
  const clock = async (value: string | undefined) => { const start = performance.now(); await verifyPassword('otra', value); return performance.now() - start; };
  assert.ok((await clock(undefined)) > (await clock(stored)) / 4);
  const { token, hash } = newToken();
  assert.ok(token.length >= 40 && hash === hashToken(token) && hash !== token);
  assert.deepEqual([sameSecret('a', 'a'), sameSecret('a', 'b'), sameSecret('', undefined), sameSecret('', '')], [true, false, false, false]);
  const header = (authorization: string) => bearer(new Request('http://x', { headers: { authorization } }));
  assert.deepEqual([header('Bearer abc'), header('bearer abc'), header('Basic abc'), header('Bearer'), header('Bearer a b')], ['abc', 'abc', null, null, null]);
});

test('7. money: sums and counts are numbers, and percentages round exactly', async () => {
  await pool.query('insert into things (big, dec, qty) values (10, 1.10, 1), (5, 2.20, 2)');
  const get = app.route({ handler: async ({ db }) => ok(await db.first`select sum(big) as a, sum(qty) as b, count(*) as c, sum(dec) as d, max(big) as e from things`) });
  assert.deepEqual((await call(get, { method: 'GET' })).body, { a: 15, b: 3, c: 2, d: 3.3, e: 10 });
  const huge = app.route({ handler: async ({ db }) => ok(await db.first`select 9007199254740993 as n`) });
  assert.equal((await call(huge)).status, 500);
  assert.deepEqual([percentOf(1050, 5), percentOf(1000, 21), percentOf(-1050, 5), percentOf(115, 100), percentOf(999, 5.2), percentOf(50, 1), percentOf(49, 1)], [53, 210, -53, 115, 52, 1, 0]);
  assert.throws(() => percentOf(1.5, 10), /whole cents/);
});

test('8. time: a date is not moved, a day belongs to its zone, and the change of hour is that of PostgreSQL', async () => {
  const route = app.route({ handler: async ({ db }) => ok(await db.first`insert into things (day, at) values (${'2025-03-30'}, ${new Date('2025-03-30T01:00:00Z')}) returning day, at`) });
  assert.deepEqual((await call(route)).body, { day: '2025-03-30', at: '2025-03-30T01:00:00.000Z' });
  assert.equal(localDay(new Date('2025-06-30T22:30:00Z'), 'Europe/Madrid'), '2025-07-01');
  assert.equal(localTime(new Date('2025-06-30T22:05:00Z'), 'Europe/Madrid'), '00:05');
  assert.deepEqual([addDays('2024-02-28', 1), addDays('2025-01-01', -1), addDays('2025-03-30', 1)], ['2024-02-29', '2024-12-31', '2025-03-31']);
  assert.throws(() => instantAt('2025-1-1', '9', 'UTC'), /is not a day/);
  assert.throws(() => instantAt('2025-01-01', '9', 'UTC'), /is not a time/);
  assert.throws(() => addDays('2026-02-30', 1), /is not a day/);
  for (const zone of ['Europe/Madrid', 'America/New_York', 'Asia/Kolkata', 'Australia/Lord_Howe', 'America/Santiago']) {
    const { rows } = await pool.query(
      `select to_char(t, 'YYYY-MM-DD') as day, to_char(t, 'HH24:MI') as hour, t at time zone $1 as at
       from generate_series('2025-01-01'::timestamp, '2026-01-01', '30 minutes') t
       where extract(day from t) = 1 or (t - '2 days'::interval) at time zone $1 <> t at time zone $1 - '2 days'::interval
         or (t + '2 days'::interval) at time zone $1 <> t at time zone $1 + '2 days'::interval`, [zone]);
    assert.ok(rows.length > 500);
    for (const { day, hour, at } of rows) assert.equal(instantAt(day, hour, zone).getTime(), at.getTime(), `${zone} ${day} ${hour}`);
  }
});

test('8. inside the database a day is that of UTC, wherever the server is', async () => {
  await admin.query(`alter database ${NAME} set timezone = 'Pacific/Auckland'`);
  const elsewhere = new Pool({ connectionString: url(NAME), max: 1 });
  try {
    const other = createApp({ pool: elsewhere, schema });
    const { body } = await call(other.route({ public: true, handler: async ({ db }) => ok(await db.first`select '2025-01-01T20:00:00Z'::timestamptz::date as day`) }));
    assert.equal(body.day, '2025-01-01');
  } finally {
    await elsewhere.end();
    await admin.query(`alter database ${NAME} reset timezone`);
  }
});

test('9. starts: on an empty base, eight at the same time, again, with one more step, and refuses a changed step', async () => {
  const name = `${NAME}_boot`;
  await admin.query(`create database ${name}`);
  const pools = Array.from({ length: 8 }, () => new Pool({ connectionString: url(name), max: 2 }));
  try {
    const first = 'create table a (n integer); insert into a values (1)';
    const start = (i: number, steps: Step[]) => call(createApp({ pool: pools[i], schema: steps }).route({ public: true, handler: async ({ db }) => ok(await db.rows`select n from a order by n`) }));
    for (const { status, body } of await Promise.all(pools.map((_, i) => start(i, [first])))) assert.deepEqual([status, body], [200, [{ n: 1 }]]);
    const more: Step[] = [first, async (db) => { await db.run`insert into a values (2)`; }];
    for (let i = 0; i < 2; i++) assert.deepEqual((await start(i, more)).body, [{ n: 1 }, { n: 2 }]);
    assert.equal((await start(2, ['create table a (n bigint)'])).status, 500);
    assert.match(log.text, /schema\[0\] is not the one.*new step at the end/);
    assert.equal((await start(3, [...more, 'insert into a values (3); insert into nothing values (1)'])).status, 500);
    assert.match(log.text, /schema\[2\] failed.*nothing/);
    assert.deepEqual((await start(4, more)).body, [{ n: 1 }, { n: 2 }]);
  } finally {
    await Promise.all(pools.map((one) => one.end()));
    await admin.query(`drop database ${name} with (force)`);
  }
});

test('9. starts before its database: 503 meanwhile, and works as soon as it is there', async () => {
  const name = `${NAME}_late`;
  const late = new Pool({ connectionString: url(name), max: 2 });
  const nowhere = new Pool({ connectionString: 'postgres://postgres@127.0.0.1:1/x' });
  const route = createApp({ pool: late, schema: ['create table a (n integer)'] }).route({ public: true, handler: () => ok() });
  try {
    assert.equal((await call(createApp({ pool: nowhere, schema: [] }).route({ public: true, handler: () => ok() }))).status, 503);
    assert.ok((await call(route)).status >= 500);
    await admin.query(`create database ${name}`);
    assert.equal((await call(route)).status, 200);
  } finally {
    await late.end();
    await admin.query(`drop database if exists ${name} with (force)`);
  }
});

test('10. a value never becomes SQL, pieces are put together, and a % is a %', async () => {
  const nasty = "x'; drop table things; --";
  await pool.query("insert into things (name, qty) values ($1, 1), ('50% off', 2), ('500 off', 3)", [nasty]);
  const get = app.route({
    query: { name: f.optional(f.text()), search: f.optional(f.text()), max: f.optional(f.int()) },
    handler: async ({ db, query }) => {
      const byName = query.name ? sql`and name = ${query.name}` : sql``;
      const bySearch = query.search ? sql`and name ilike ${contains(query.search)}` : sql``;
      return ok((await db.rows<{ qty: number }>`select qty from things where qty <= ${query.max ?? 9} ${byName} ${bySearch} order by id`).map((row) => row.qty));
    },
  });
  const ask = async (values: Record<string, string>) => (await call(get, { method: 'GET', search: `?${new URLSearchParams(values)}` })).body;
  assert.deepEqual([await ask({ name: nasty }), await ask({ search: '0%' }), await ask({ search: 'OFF', max: '2' }), await ask({ search: '_' })], [[1], [2], [2], []]);
});

test('11. what the database refuses is a 409 with its own name, and the log says how to name it', async () => {
  const insert = (query: 'name' | 'qty' | 'owner') => app.route({
    handler: async ({ db }) => {
      if (query === 'name') await db.run`insert into things (name) values ('a')`;
      if (query === 'qty') await db.run`insert into things (qty) values (-1)`;
      if (query === 'owner') await db.run`insert into things (owner) values (77)`;
      return ok();
    },
  });
  assert.equal((await call(insert('name'))).status, 200);
  const taken = await call(insert('name'));
  assert.deepEqual([taken.status, taken.body.error], [409, { code: 'name_taken', message: 'That name is taken.' }]);
  assert.equal(log.text, '');
  for (const kind of ['qty', 'owner'] as const) assert.equal((await call(insert(kind))).body.error.code, 'conflict');
  assert.match(log.text, /qty_not_negative\n {2}hint: give this constraint its own answer in createApp/);
  const slot = app.route({ handler: async ({ db }) => { await db.run`insert into slots values ('[2025-01-01,2025-01-02)')`; return ok(); } });
  assert.deepEqual((await Promise.all([call(slot), call(slot), call(slot)])).map((one) => one.status).sort(), [200, 409, 409]);
});

test('12. errors: one shape, nothing of the inside goes out, the log has the rest under the same number', async () => {
  const route = app.route({ handler: async ({ db }) => ok(await db.rows`select secret_column from things`) });
  const { status, body } = await call(route);
  assert.equal(status, 500);
  assert.ok(!JSON.stringify(body).includes('secret_column'));
  const ref = /\((\w{8})\)/.exec(body.error.message)![1];
  assert.ok(log.text.includes(`[${ref}] POST /x`) && log.text.includes('secret_column'));
  const untyped = app.route({ handler: async ({ db }) => ok(await db.rows`select 1 where ${null} is null`) });
  assert.equal((await call(untyped)).status, 500);
  assert.match(log.text, /hint: say the type of the value: \$\{value\}::text/);
});

test('12. the brief decides the shape of the errors, with one function', async () => {
  const own = createApp({ pool, schema, onFail: ({ code, status }) => Response.json({ problem: code }, { status: code === 'invalid_input' ? 422 : status }) });
  const { status, body } = await call(own.route({ public: true, body: { x: f.int() }, handler: () => ok() }), { body: {} });
  assert.deepEqual([status, body], [422, { problem: 'invalid_input' }]);
});

test('13. the connection dies in the middle: 503, the process lives and the next request works', async () => {
  const dies = app.route({
    handler: async ({ db }) => {
      const { pid } = await db.oneOr404<{ pid: number }>`select pg_backend_pid() as pid`;
      await admin.query('select pg_terminate_backend($1)', [pid]);
      await sleep(50);
      await db.run`select 1`;
      return ok();
    },
  });
  assert.equal((await call(dies)).status, 503);
  await admin.query('select pg_terminate_backend(pid) from pg_stat_activity where datname = $1', [NAME]); // the idle ones
  await sleep(50);
  assert.match(log.text, /idle connection to the database dropped/);
  assert.equal((await call(app.route({ handler: async ({ db }) => ok(await db.rows`select 1`) }))).status, 200);
});

test('13. a connection goes back clean, and every wait has an end', async () => {
  const limits = app.route({ handler: async ({ db }) => ok((await db.client.query("select name, setting from pg_settings where name in ('lock_timeout', 'statement_timeout', 'idle_in_transaction_session_timeout') order by name")).rows.map((row) => row.setting)) });
  assert.deepEqual((await call(limits)).body, ['15000', '5000', '10000']);
  assert.ok(pool.options.connectionTimeoutMillis);
  const slow = app.route({ handler: async ({ db }) => { await db.run`set local statement_timeout = '50ms'`; await db.run`select pg_sleep(1)`; return ok(); } });
  assert.equal((await call(slow)).status, 503);
  const { rows } = await admin.query("select count(*)::int as n from pg_locks l join pg_database d on d.oid = l.database where d.datname = $1 and locktype = 'advisory'", [NAME]);
  assert.equal(rows[0].n, 0);
  assert.equal(pool.idleCount, pool.totalCount);
});

test('14. what goes out is not kept by a cache, unless the route says so', async () => {
  assert.equal((await call(app.route({ handler: () => ok() }))).headers.get('cache-control'), 'no-store');
  assert.equal((await call(app.route({ handler: () => new Response('{}', { headers: { 'cache-control': 'max-age=60' } }) }))).headers.get('cache-control'), 'max-age=60');
});

test('15. the world outside: after the commit and only then, once, and its failure does not change the answer', async () => {
  const sent: string[] = [];
  let tries = 0;
  const route = app.route({
    body: { fails: f.bool() },
    handler: async ({ db, body, afterCommit }) => {
      afterCommit(async () => { sent.push(`mail with ${await count()}`); throw new Error('mail server down'); });
      await db.run`insert into things (qty) values (1)`;
      if (++tries === 1) throw Object.assign(new Error('clash'), { code: '40001' });
      if (body.fails) fail(409, 'no', 'No.');
      return ok();
    },
  });
  assert.equal((await call(route, { body: { fails: false } })).status, 200);
  await sleep(50);
  assert.deepEqual([sent, tries], [['mail with 1'], 2]);
  assert.match(log.text, /afterCommit.*mail server down/);
  assert.equal((await call(route, { body: { fails: true } })).status, 409);
  await sleep(50);
  assert.equal(sent.length, 1);
});

test('15. stepping past the transaction: each query by itself, and one of your own around what goes together', async () => {
  const route = app.route({
    transaction: false,
    handler: async ({ db }) => {
      await db.run`insert into things (qty) values (1)`;
      await app.transaction(async (tx) => { await tx.run`insert into things (qty) values (2)`; throw new Error('x'); }).catch(() => {});
      return fail(409, 'no', 'No.');
    },
  });
  assert.equal((await call(route)).status, 409);
  assert.equal(await count(), 1);
  assert.throws(() => app.route({ transaction: false, idempotency: 'required', handler: () => ok() }), /idempotency needs the transaction/);
});

test('16. size: a body over the limit is a 413 that does not hang, and the handler can still read the request, each time that it runs', async () => {
  let left = 50;
  const long = new ReadableStream({ pull(controller) { if (left-- > 0) controller.enqueue(new Uint8Array(100_000)); else controller.close(); } });
  let runs = 0;
  const handler = async ({ request }: { request: Request }) => {
    const text = await request.text();
    if (++runs % 2) throw Object.assign(new Error('clash'), { code: '40001' });
    return ok(text);
  };
  const route = app.route({ public: true, body: { x: f.optional(f.text()) }, handler });
  assert.equal((await route(new Request('http://x', { method: 'POST', body: long, duplex: 'half' } as RequestInit))).status, 413);
  assert.ok(left > 30, 'it stops reading at the limit');
  assert.equal((await call(route, { body: '{"x": "ñ"}' })).body, '{"x": "ñ"}');
  assert.equal((await call(app.route({ handler }), { body: 'raw' })).body, 'raw');
  const small = app.route({ body: {}, maxBodyBytes: 10, handler: () => ok() });
  assert.equal((await call(small, { body: '{"x":"aaaaaaaaaa"}' })).status, 413);
});

test('Promise.all inside a handler works on its one connection', async () => {
  const route = app.route({ handler: async ({ db }) => ok(await Promise.all([db.first`select 1 as n`, db.first`select 2 as n`])) });
  assert.deepEqual((await call(route)).body, [{ n: 1 }, { n: 2 }]);
});
