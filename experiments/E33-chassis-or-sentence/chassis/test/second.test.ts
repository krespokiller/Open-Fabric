// The six faults of the first version, those that the second inspection found in the repair (S1 to S6, M), and those of the third look (R1 to R4). Each test fails on what was there before.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mock, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { Pool } from 'pg';
import { bearer, createApp, f, fail, hashPassword, hashToken, newToken, once } from '@/lib/chassis';
import { admin, answers, app, call, log, ok, pool, schema, url, type Handler } from './kit';

/** Everything that somebody with a copy of the database has, as text, with the bytes also decoded. */
async function copyOfTheDatabase(from = pool) {
  const { rows: tables } = await from.query("select format('%I', tablename) as t from pg_tables where schemaname = 'public'");
  let all = '';
  for (const { t } of tables) {
    const text = JSON.stringify((await from.query(`select x::text from ${t} x`)).rows);
    all += `${text}\n${text.replace(/\\\\x([0-9a-f]+)/g, (_, hex) => Buffer.from(hex, 'hex').toString('latin1'))}\n`;
  }
  return all;
}
/** A database of its own, with a token as long as those of newToken. */
async function own(name: string, work: (pool: Pool, address: string) => Promise<void>, create = true) {
  const full = `chs_${name}_${process.pid}`;
  if (create) await admin.query(`create database ${full}`);
  const mine = new Pool({ connectionString: url(full), max: 5 });
  mine.on('error', () => {});
  try { await work(mine, full); } finally {
    await mine.end();
    await admin.query(`drop database if exists ${full} with (force)`);
  }
}
const [ana, ana2, luis] = [newToken(), newToken(), newToken()];
const people = [
  `create table sessions (hash text primary key, person integer not null);
   insert into sessions values ('${ana.hash}', 1), ('${ana2.hash}', 1), ('${luis.hash}', 2);`,
];
const service = (on: Pool) => {
  const mine = createApp({
    pool: on,
    schema: people,
    authenticate: async (request, db) => (await db.first<{ id: number }>`select person as id from sessions where hash = ${newTokenHash(bearer(request))}`) ?? null,
  });
  return mine.route({ body: { pin: f.text() }, handler: ({ body }) => Response.json({ token: newToken().token, card: `secret-of-${body.pin}` }, { status: 201, headers: { 'x-ticket': 'secret-ticket' } }) });
};
const newTokenHash = (token: string | null | undefined) => createHash('sha256').update(token ?? '').digest('hex');
/** Fails if any of them can be read, also with its bytes written in another way. */
const notIn = (stolen: string, ...secrets: string[]) => {
  for (const secret of secrets) {
    for (const form of [secret, Buffer.from(secret).toString('hex'), Buffer.from(secret).toString('base64').replace(/.?=*$/, '')]) assert.ok(!stolen.includes(form), `${secret} can be read`);
  }
};
const twice = async (route: Handler, key: string, one: object = {}, two: object = one) =>
  [await call(route, { headers: { 'idempotency-key': key, ...one } }), await call(route, { headers: { 'idempotency-key': key, ...two } })];

test('1. an answer with a secret cannot be read from a copy of the database, and another copy of the service gives it again', async () => {
  await own('seal', async (mine, name) => {
    const [first, uuid] = [service(mine), randomUUID()];
    const send = (route: Handler, token = ana.token, body: object = { pin: '4711' }) => call(route, { token, body, headers: { 'idempotency-key': uuid } });
    const one = await send(first);
    assert.equal(one.status, 201);
    const stolen = await copyOfTheDatabase(mine);
    notIn(stolen, one.body.token, 'secret-of', 'secret-ticket', uuid, ana.token);
    // Nor tried one by one: with this key, not even the digest of the body gives away a PIN in ten thousand tries.
    const what = Buffer.from('\n[["id",null]]\n{"pin":"4711"}');
    assert.ok(!stolen.includes(createHash('sha256').update(`${what.length} `).update(what).digest('hex')), 'the content can be guessed');

    const pool2 = new Pool({ connectionString: url(name), max: 2 }); // after a restart, or in another machine
    const again = await send(service(pool2));
    assert.deepEqual([again.status, again.body, again.headers.get('x-ticket')], [201, one.body, 'secret-ticket']);
    assert.equal((await send(service(pool2), ana.token, { pin: '1' })).body.error.code, 'idempotency_key_reused');
    assert.notDeepEqual((await send(first, luis.token)).body, one.body);
    assert.deepEqual((await send(first, ana2.token)).body, one.body, 'after a new login');
    await pool2.end();
    // An answer moved to the row of another does not open there.
    await mine.query(`update chassis_answers a set body = b.body from chassis_answers b where a.id <> b.id`);
    assert.ok((await send(first)).status >= 400);
  });
});

for (const stored of [true, false]) test(`${stored ? 'S1. with a key that a query stores' : 'S2. with a key that can be guessed'}, an answer with a secret is not kept: the repetition says that it was done`, async () => {
  let done = 0;
  const gift = (write: boolean, make: () => string) => app.route({ handler: async ({ db, request }) => {
    done++;
    if (write) await db.run`insert into things (name) values (${request.headers.get('idempotency-key')})`;
    return Response.json({ link: `https://shop.test/gift?code=${make()}` }, { status: 201, headers: { 'x-n': `${done}` } });
  } });
  const own = () => { const code = `gift/${randomUUID().slice(0, 8)}`; hashToken(code); return encodeURIComponent(code); };
  for (const [key, write, make] of [
    ['order-1', false, () => newToken().token], ['order-2', false, own], ['00000000-0000-4000-8000-000000000017', false, own],
    ['12345678-1234-4234-8234-123456789012', false, own], [randomUUID(), true, own], [randomUUID().toUpperCase(), true, () => newToken().token],
  ] as const) {
    if (write !== stored) continue;
    done = 0;
    const [one, two] = await twice(gift(write, make), key);
    assert.deepEqual([one.status, two.status, two.body.error?.code, done], [201, 409, 'idempotency_key_used', 1], key);
    assert.match(two.body.error.message, /already done.*secret, which is shown only once/);
    notIn(await copyOfTheDatabase(), one.body.link.split('=')[1]);
  }
  const [one, two] = await twice(gift(false, own), randomUUID());
  assert.deepEqual([two.status, two.body], [201, one.body]);
});

test('S2, S3. an answer without a secret does not depend on the headers, and any key gives it again', async () => {
  const mine = createApp({ pool, schema, authenticate: async (request) => { request.headers.get('x-request-id'); return { id: 1, kind: Object.fromEntries(request.headers).cookie?.split(';')[0] }; } });
  let n = 0;
  const [one, two] = await twice(mine.route({ handler: () => ok({ n: ++n }) }), 'order-3', { cookie: 'sid=abc; _ga=1.2', 'x-request-id': 'a' }, { cookie: 'sid=abc; _ga=1.3', 'x-request-id': 'b' });
  assert.deepEqual([one.status, one.body, two.status, two.body], [200, { n: 1 }, 200, { n: 1 }]);
});

test('1. a password that was sent is not left to be guessed fast', async () => {
  const join = app.route({ body: { name: f.text(), password: f.text() }, handler: async ({ db, body }) => {
    await hashPassword(body.password);
    return ok(await db.first`insert into things (name) values (${body.name}) returning id, name`);
  } });
  const send = (key: string, name: string, password = 'salamandra') => call(join, { body: { name, password }, headers: { 'idempotency-key': key } });
  assert.deepEqual([(await send('join-1', 'eva')).status, (await send('join-1', 'eva')).status], [200, 409]);
  assert.deepEqual((await pool.query('select content, status, headers, body from chassis_answers')).rows, [{ content: '', status: 200, headers: null, body: null }]);
  const uuid = randomUUID();
  assert.deepEqual([(await send(uuid, 'leo')).body, (await send(uuid, 'leo', 'other')).status], [(await send(uuid, 'leo')).body, 422]);
});

test('R1. a secret that the answer shows in another form than the one that was hashed is not in clear either', async () => {
  const [code, token] = [randomUUID().slice(0, 13).toUpperCase(), newToken().token];
  const shown: Record<string, () => string> = {
    hyphens: () => { hashToken(code.replaceAll('-', '')); return code; },
    capitals: () => { hashToken(code.toLowerCase()); return code; },
    basic: () => { hashToken(token); return Buffer.from(`device-7:${token}`).toString('base64'); },
  };
  for (const [name, make] of Object.entries(shown)) {
    const route = app.route({ handler: () => ok({ code: make() }) });
    const [guessable, random] = [await twice(route, `order-${name}`), await twice(route, randomUUID())];
    notIn(await copyOfTheDatabase(), guessable[0].body.code);
    assert.deepEqual([guessable[1].status, random[1].body], [409, random[0].body], name);
  }
  // The hash of the credential in authenticate, as in every request, is no secret of the handler.
  const plain = await twice(app.route({ handler: () => ok({ n: Math.random() }) }), 'order-9');
  assert.deepEqual(plain[1].body, plain[0].body);
  // A UUID stored without its hyphens is stored too.
  const written = app.route({ handler: async ({ db, request }) => {
    await db.run`insert into things (name) values (${request.headers.get('idempotency-key')!.replaceAll('-', '')})`;
    return ok(newToken().token);
  } });
  assert.equal((await twice(written, randomUUID()))[1].status, 409);
});

test('R2. a slow route with a key: the refusal says what to write, and what it says works', async () => {
  let paid = 0;
  const pay = (idempotency?: 'off') => app.route({ transaction: false, idempotency, body: { cents: f.int() }, handler: async ({ request, user, body }) => {
    paid++;
    return app.transaction((db) => once(db, 'pay ' + user.id, request.headers.get('idempotency-key'), JSON.stringify(body), async () => {
      const row = await db.first<{ id: number }>`insert into things (qty) values (${body.cents}) returning id`;
      return Response.json(row, { status: 201 });
    }));
  } });
  const send = (route: Handler, cents: number, key?: string) => call(route, { body: { cents }, headers: key ? { 'idempotency-key': key } : {} });
  assert.equal((await send(pay(), 5, 'p')).body.error.code, 'idempotency_key_refused');
  for (const word of ["idempotency: 'off'", 'app.transaction((db) => once(db', "request.headers.get('idempotency-key')"]) assert.ok(log.text.includes(word), word);
  const route = pay('off');
  const [one, two] = [await send(route, 5, 'p'), await send(route, 5, 'p')];
  assert.deepEqual([one.status, two.status, two.body, (await send(route, 6, 'p')).status], [201, 201, one.body, 422]);
  assert.notDeepEqual((await send(route, 5)).body, (await send(route, 5)).body, 'without a key each one is another');
  assert.equal(paid, 5);
});

test('R3. an answer of 500 or more leaves a line in the log that says that nothing was kept', async () => {
  const refused = app.route({ handler: async ({ db }) => { await db.run`insert into things (qty) values (1)`; return Response.json({}, { status: 502 }); } });
  assert.equal((await call(refused)).status, 502);
  assert.match(log.text, /POST \/x answered 502: nothing that it wrote was kept/);
});

test('R4. two copies of the service that delete old answers do not stop each other', async () => {
  await pool.query("insert into chassis_answers (id, content, created_at) select 'old' || i, '', now() - interval '31 days' from generate_series(1, 20001) i");
  const other = await pool.connect();
  await other.query("begin; delete from chassis_answers where id in (select id from chassis_answers where created_at < now() - interval '30 days' limit 10000)");
  const copy = createApp({ pool, schema }).route({ public: true, handler: () => ok() });
  await call(copy);
  await sleep(150);
  await other.query('commit');
  other.release();
  const left = async () => (await pool.query('select count(*)::int as n from chassis_answers')).rows[0].n;
  for (let i = 0; i < 20 && await left() > 0; i++) { await call(copy); await sleep(25); }
  assert.equal(await left(), 0);
});

test('S5. a stranger with an invented key of partner costs no slow hash', async () => {
  const route = app.route({ public: true, keyOwner: ({ request }) => request.headers.get('x-api-key'), handler: () => fail(401, 'unauthenticated', 'Who?') });
  const flood = async () => {
    const before = process.cpuUsage();
    await Promise.all(Array.from({ length: 40 }, (_, i) => call(route, { token: null, headers: { 'x-api-key': `k${i}`, 'idempotency-key': `order-${i}` } })));
    const { user, system } = process.cpuUsage(before);
    return (user + system) / 1000;
  };
  await flood();
  const before = process.cpuUsage();
  for (let i = 0; i < 10; i++) await hashPassword('x');
  const ten = (process.cpuUsage(before).user) / 1000;
  const forty = await flood();
  assert.ok(forty < ten, `40 strangers cost ${forty | 0} ms of processor, and ten passwords ${ten | 0}`);
});

test('S4. a signature over the raw body can be checked in every way of reading it, once the announced size is right', async () => {
  const ways: Record<string, (request: Request) => Promise<string>> = {
    text: (request) => request.text(),
    bytes: async (request) => Buffer.from(await (request as any).bytes()).toString(),
    body: async (request) => { let all = ''; for await (const piece of request.body as any) all += Buffer.from(piece).toString(); return all; },
    clone: async (request) => { await request.clone().text(); return Buffer.from(await request.arrayBuffer()).toString(); },
    blob: async (request) => (await request.blob()).text(),
  };
  for (const [name, way] of Object.entries(ways)) {
    const signed = createApp({ pool, schema, authenticate: async (request) => (newTokenHash(await way(request)) === request.headers.get('x-signature') ? { id: 'gateway' } : null) });
    const route = signed.route({ maxBodyBytes: 200, body: { paid: f.int() }, handler: async ({ body, request }) => ok([body, await request.json()]) });
    const send = (body: string, signedText: string) => call(route, { body, headers: { 'x-signature': newTokenHash(signedText) } });
    assert.deepEqual((await send('{"paid": 5}', '{"paid": 5}')).body, [{ paid: 5 }, { paid: 5 }], name);
    assert.equal((await send('{"paid": 999999}', '')).status, 401, name);
    const announced = slow(90);
    assert.deepEqual([(await route(announced.request({ 'content-length': '9000000' }))).status, announced.seen.taken], [413, 0], name);
    const silent = slow(90);
    assert.deepEqual([(await route(silent.request())).status, silent.seen.taken], [413, 1], name);
  }
});

test('S6. an answer of 500 or more, returned or thrown, leaves no writes, and its repetition is a new try', async () => {
  let runs = 0;
  let sent = 0;
  const pay = app.route({ query: { how: f.text() }, handler: async ({ db, query, afterCommit }) => {
    await db.run`insert into things (qty) values (1)`;
    afterCommit(() => { sent++; });
    if (++runs % 2 === 0) return ok();
    return query.how === 'throw' ? fail(502, 'mail_down', 'No.') : Response.json({ error: 'mail down' }, { status: 502 });
  } });
  for (const how of ['return', 'throw']) {
    await pool.query('truncate things');
    const seen = [];
    for (let i = 0; i < 3; i++) seen.push((await call(pay, { search: `?how=${how}`, headers: { 'idempotency-key': `pay-${how}` } })).status);
    assert.deepEqual([seen, Number((await pool.query('select count(*) from things')).rows[0].count)], [[502, 200, 200], 1], how);
  }
  await sleep(20);
  assert.equal(sent, 2, 'nothing goes out for what was undone');
  await pool.query('truncate things');
  const plain = app.route({ handler: async ({ db }) => { await db.run`insert into things (qty) values (1)`; return Response.json({}, { status: 500 }); } });
  assert.deepEqual([(await call(plain)).status, Number((await pool.query('select count(*) from things')).rows[0].count)], [500, 0], 'without a key it is the same');
});

test('M4, M12. an owner that is an empty text is nobody, and onFail may give an answer that cannot be changed', async () => {
  const guests = app.route({ public: true, keyOwner: ({ request }) => request.headers.get('x-api-key') ?? '', handler: () => ok({ of: 'guest' }) });
  const [, two] = [await call(guests, { token: null, headers: { 'idempotency-key': 'g' } }), await call(guests, { token: null, headers: { 'idempotency-key': 'g' } })];
  assert.equal(two.status, 409);
  const login = createApp({ pool, schema, authenticate: async () => null, onFail: () => Response.redirect('http://x/login', 303) }).route({ handler: () => ok() });
  assert.equal((await login(slow(90).request())).status, 303);
});

test('1. the answers that the first version kept in clear disappear, and their work is still not done twice', async () => {
  await own('upgrade', async (mine) => {
    const id = (...parts: string[]) => parts.reduce((hash, part) => hash.update(`${part.length} `).update(part), createHash('sha256')).digest('hex');
    await mine.query(`create table chassis_answers (id text primary key, content text not null, status integer, headers jsonb, body bytea, created_at timestamptz not null default now())`);
    await mine.query(`insert into chassis_answers values ($1, repeat('ab', 32), 201, '[]', 'secret-of-before')`, [id(JSON.stringify(['user 1', 'POST', '/x']), 'old')]);
    const { status, body } = await call(service(mine), { token: ana.token, body: { pin: '1' }, headers: { 'idempotency-key': 'old' } });
    assert.ok(!(await copyOfTheDatabase(mine)).includes('secret-of-before'));
    assert.deepEqual([status, body.error.code], [409, 'idempotency_key_used']);
  });
});

test('2. a service that is never restarted forgets the answers of more than 30 days', async () => {
  const route = app.route({ handler: () => ok() });
  for (const key of ['old', 'new']) await call(route, { headers: { 'idempotency-key': key } });
  const table = await answers();
  await pool.query(`update ${table} set created_at = now() - interval '31 days' where id = (select min(id) from ${table})`);
  const left = async () => (await pool.query(`select count(*)::int as n from ${table}`)).rows[0].n;
  const now = Date.now();
  mock.method(Date, 'now', () => now + 2 * 3_600_000);
  try {
    assert.equal((await call(route)).status, 200);
    for (let i = 0; i < 40 && await left() > 1; i++) await sleep(25);
    assert.equal(await left(), 1);
  } finally { mock.restoreAll(); }
});

/** A body that notes how much was taken from it. `end`: what happens after the last piece. */
function slow(pieces: number, end: 'close' | 'wait' | 'cut' = 'close', size = 100_000) {
  const seen = { taken: 0 };
  const body = new ReadableStream({
    pull(controller) {
      if (seen.taken < pieces) { seen.taken++; controller.enqueue(new Uint8Array(size).fill(32)); }
      else if (end === 'close') controller.close();
      else if (end === 'cut') controller.error(new Error('aborted'));
      else return new Promise(() => {});
    },
  }, { highWaterMark: 0 });
  const request = (headers: Record<string, string> = {}) => new Request('http://x/x', { method: 'POST', body, headers, duplex: 'half' } as RequestInit);
  return { seen, request };
}
const one = { authorization: 'Bearer one' };

test('3. who may not come in is refused before the body is read, and a body over the limit stops being read', async () => {
  const route = app.route({ allow: (user) => user.id === 1, query: { n: f.optional(f.int()) }, body: { x: f.optional(f.int()) }, handler: () => ok() });
  for (const [headers, status] of [[{}, 401], [{ authorization: 'Bearer two' }, 403], [{ ...one, 'content-length': '9000000' }, 413]] as const) {
    const { seen, request } = slow(90);
    const answer = await route(request(headers));
    assert.deepEqual([answer.status, seen.taken, answer.headers.get('connection')], [status, 0, 'close']);
  }
  const { seen, request } = slow(90);
  assert.equal((await route(request(one))).status, 413);
  assert.ok(seen.taken <= 12, `${seen.taken} pieces of 100 kB read`);
  const cut = await route(slow(1, 'cut').request(one));
  assert.deepEqual([cut.status, (await cut.json()).error.code], [400, 'body_incomplete']);
  assert.equal((await call(route, { body: { x: 'a' } })).headers.get('connection'), null, 'a body that was read keeps the connection');
});

test('3. fifty that stop half way hold no connection, no transaction and no lock, and the others go on', async () => {
  const route = app.route({ body: { x: f.optional(f.int()) }, handler: async ({ db }) => ok(await db.run`insert into things (qty) values (1)`) });
  const stuck = Array.from({ length: 50 }, () => slow(1, 'wait'));
  for (const { request } of stuck) void route(request({ ...one, 'idempotency-key': 'same' }));
  await sleep(200);
  assert.ok(stuck.every(({ seen }) => seen.taken === 1), 'they were let in, and then were waited for');
  assert.equal(pool.totalCount - pool.idleCount, 0);
  const { rows } = await admin.query("select state from pg_stat_activity where datname = $1 and state <> 'idle'", [new URL(url('x')).pathname && (pool as any).options.connectionString.split('/').pop()]);
  assert.deepEqual(rows, []);
  const start = Date.now();
  assert.equal((await call(route, { body: {}, headers: { 'idempotency-key': 'same' } })).status, 200);
  assert.ok(Date.now() - start < 1000);
  // Nobody is asked for a body that will be refused anyway: these never end, and are answered.
  for (const headers of [{}, { ...one, 'content-length': '9000000' }]) {
    const answer = await Promise.race([route(slow(1, 'wait').request(headers)), sleep(1000)]);
    assert.ok(answer, 'it waits for the body of who is refused');
  }
});

test('4. health says the truth: without a database, with tables that cannot be made, and when they are gone; and it recovers', async () => {
  // The first version had none: its page left the one of the skeleton, which asks only whether the database answers.
  const healthOf = (mine: any, on: Pool): Handler => mine.health ?? (async () => on.query('select 1').then(() => ok(), () => new Response('{}', { status: 503 })));
  await own('health', async (mine, name) => {
    const late = createApp({ pool: mine, schema: people });
    const [health, use] = [healthOf(late, mine), late.route({ public: true, handler: async ({ db }) => ok(await db.rows`select person from sessions`) })];
    assert.equal((await call(health, { method: 'GET' })).status, 503);
    await admin.query(`create database ${name}`);
    assert.deepEqual([(await call(health, { method: 'GET' })).status, (await mine.query("select to_regclass('sessions') is not null as made")).rows[0].made], [200, true]);
    // The database is changed for an empty one while the service runs.
    await mine.query('drop schema public cascade; create schema public');
    const seen = [];
    for (let i = 0; i < 2; i++) seen.push((await call(health, { method: 'GET' })).status);
    assert.deepEqual([seen[0] >= 500, seen[1], (await call(use, { method: 'GET' })).status], [true, 200, 200]);
  }, false);
  // An older copy of the database is put in the place of this one: health says no, and then the missing step is done.
  await own('older', async (mine) => {
    const two = createApp({ pool: mine, schema: [...people, 'create table later (id integer)'] });
    assert.equal((await call(healthOf(two, mine), { method: 'GET' })).status, 200);
    await mine.query('drop table later; delete from chassis_steps where step = 1');
    const seen = [(await call(healthOf(two, mine), { method: 'GET' })).status, (await call(healthOf(two, mine), { method: 'GET' })).status];
    assert.deepEqual([seen, (await mine.query("select to_regclass('later') is not null as made")).rows[0].made], [[503, 200], true]);
  });
  await own('broken', async (mine) => {
    const broken = createApp({ pool: mine, schema: ['create table a (id nonsense)'] });
    const answer = await call(healthOf(broken, mine), { method: 'GET' });
    assert.ok(answer.status >= 500, 'the tables cannot be made, and health says that all is well');
    assert.match(log.text, /nonsense/);
  });
});

test('5. a GET that writes is refused at the first try, with what to do, and does not run twice', async () => {
  let runs = 0;
  const visits = (extra: object) => app.route({ ...extra, handler: async ({ db }) => {
    runs++;
    return ok(await db.run`insert into things (qty) values (1)`);
  } });
  assert.equal((await call(visits({}), { method: 'GET' })).status, 500);
  assert.equal(runs, 1);
  assert.match(log.text, /25006[^]*hint: a GET only reads[^]*transaction: 'serializable'/);
  assert.equal((await call(visits({ transaction: 'serializable' }), { method: 'GET' })).status, 200);
  assert.equal(runs, 2);
  const hidden = app.route({ handler: async ({ db }) => {
    runs++;
    await db.run`insert into things (qty) values (1)`.catch(() => {});
    return ok();
  } });
  assert.deepEqual([(await call(hidden, { method: 'GET' })).status, runs], [500, 3]);
});

test('6. a long list in pages: nothing is lost nor repeated, it says when there is more, and the whole list can still be given', async () => {
  // Names with ties, and moments that differ in a millionth of a second, which a JavaScript date does not tell apart.
  await pool.query(`insert into things (name, qty, at) select 'n' || i, i % 7, timestamptz '2026-01-01' + (i / 3) * interval '1 microsecond' from generate_series(1, 250) i`);
  const list = app.route({
    query: { after: f.optional(f.text()), order: f.optional(f.oneOf('qty', 'at'), 'qty'), desc: f.optional(f.bool(), false), size: f.optional(f.int({ min: 1, max: 100 })) },
    handler: async ({ db, query: { after, order, desc, size } }) => {
      const { rows, next } = await db.page<{ id: number; qty: number; at: Date }>({ by: [order, 'id'], desc, after, size })`select id, qty, at from things where qty >= ${0}`;
      return ok({ things: rows, next });
    },
  });
  for (const [search, pages] of [['order=qty', 3], ['order=at&desc=true', 3], ['order=at&size=50', 5], ['order=qty&desc=true&size=7', 36]] as const) {
    const seen: any[] = [];
    let next: string | null = '';
    let n = 0;
    for (; next !== null; n++) {
      const { status, body } = await call(list, { method: 'GET', search: `?${search}${next && `&after=${next}`}` });
      assert.equal(status, 200);
      seen.push(...body.things);
      next = body.next;
    }
    assert.equal(n, pages, search);
    const by = search.includes('=at') ? 'at' : 'qty';
    const { rows } = await pool.query(`select id from things order by ${by} ${search.includes('desc') ? 'desc, id desc' : ', id'}`.replace(' ,', ','));
    assert.deepEqual(seen.map((one) => one.id), rows.map((one) => one.id), search);
    assert.deepEqual(Object.keys(seen[0]), ['id', 'qty', 'at']);
  }
  for (const after of ['x', 'W10', Buffer.from('["a","b"]').toString('base64url'), Buffer.from('["1"]').toString('base64url')]) {
    assert.equal((await call(list, { method: 'GET', search: `?after=${after}` })).status, 400, after);
  }
  const whole = app.route({ handler: async ({ db }) => ok(await db.rows`select id from things order by id`) });
  assert.equal((await call(whole, { method: 'GET' })).body.length, 250);
});

test('6. an order that would lose rows is refused with what to do', async () => {
  await pool.query('insert into things (qty, day) select 1, null from generate_series(1, 5)');
  const page = (by: ('qty' | 'day' | 'id')[]) => app.route({ handler: async ({ db }) => ok(await db.page<{ id: number; qty: number; day: string }>({ by, size: 2 })`select id, qty, day from things`) });
  assert.equal((await call(page(['qty']), { method: 'GET' })).status, 500);
  assert.match(log.text, /two rows are equal in by \(qty\)[^\n]*add the id/);
  assert.equal((await call(page(['day', 'id']), { method: 'GET' })).status, 500);
  assert.match(log.text, /null in some row[^\n]*coalesce/);
  log.text = '';
  const early = app.route({ handler: async ({ db }) => ok(await db.page<{ qty: number }>({ by: ['qty'], size: 50 })`select id, qty from things`) });
  assert.equal((await call(early, { method: 'GET' })).status, 500, 'it shows with the first two rows, not when a page fills');
  const joined = app.route({ handler: async ({ db }) => ok(await db.page<{ a: string; b: string }>({ by: ['a', 'b'], size: 1 })`select * from (values ('a', 'b,c'), ('a,b', 'c')) x (a, b) -- all`) });
  assert.equal((await call(joined, { method: 'GET' })).status, 200);
  for (const size of [0, -1]) assert.equal((await call(app.route({ handler: async ({ db }) => ok(await db.page<{ id: number }>({ by: ['id'], size })`select id from things`) }), { method: 'GET' })).status, 400);
  assert.equal((await call(page(['id']), { method: 'GET' })).body.rows.length, 2);
});
