// How people get in, and what has to stay written although it is refused. They need PG_TEST_URL and the package pg (PG_TEST_MODULE says where).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { caller, cellphone, cookie, enter, leave, makeCode, operator, setPassword, TABLES, tryCode, tryPassword } from '../line/pieces/entry/entry.ts';
import { ONCE, once, stay, tables, turn } from '../line/pieces/turns/turns.ts';

const url = process.env.PG_TEST_URL, skip = url ? false : 'PG_TEST_URL is not set';
const opened = async () => { const pg = await import(process.env.PG_TEST_MODULE ?? 'pg'), pool = new (pg.default ?? pg).Pool({ connectionString: url, max: 20 }); await tables(pool, TABLES); return pool; };
const some = () => `57300${String(Math.floor(Math.random() * 1e7)).padStart(7, '0')}`;
const no = (n) => new Response('', { status: n });
const other = (code) => (code === '000000' ? '000001' : '000000');
const goes = (pool, to, code) => turn(pool, async (db) => { const a = await tryCode(db, to, code); return a === 'in' ? Response.json({ a }) : Object.assign(no(401), { a }); }).then(async (r) => r.a ?? (await r.json()).a);

test('a cellphone is kept in one way', () => {
  for (const x of ['3105550101', '310 555 0101', '+57 310-555-0101', '573105550101']) assert.equal(cellphone(x), '573105550101');
  for (const x of ['', '310555010', '6015550101', 'abc3105550101', '+57 601 555 0101', null, 3105550101]) assert.equal(cellphone(x), null);
  assert.equal(cellphone('+1 (415) 555-0101'), '14155550101');
});

test('only the key of the environment is of the operator, and without it nobody is', () => {
  assert.equal(operator(new Headers({ 'x-admin-key': 'k' }), { ADMIN_KEY: 'k' }), true);
  assert.equal(operator(new Headers({ 'x-admin-key': 'x' }), { ADMIN_KEY: 'k' }), false);
  assert.equal(operator(new Headers(), {}), false); assert.equal(operator(new Headers({ 'x-admin-key': '' }), { ADMIN_KEY: '' }), false);
});

test('stay goes inside a turn', () => assert.throws(() => stay(async () => {}), /inside a turn/));

test('what is given to stay is written although the call is refused, and the rest is not', { skip }, async () => {
  const pool = await opened(), id = some();
  try {
    await turn(pool, async (db) => { await db.query('INSERT INTO entry_tries (about) VALUES ($1)', [`rest:${id}`]); stay((d) => d.query('INSERT INTO entry_tries (about) VALUES ($1)', [`stays:${id}`])); return no(401); });
    await turn(pool, async (db) => { stay((d) => d.query('INSERT INTO entry_tries (about) VALUES ($1)', [`stays:${id}`])); return no(200); });
    const { rows } = await pool.query('SELECT about, count(*)::int AS n FROM entry_tries WHERE about LIKE $1 GROUP BY about', [`%${id}`]);
    assert.deepEqual(rows, [{ about: `stays:${id}`, n: 2 }]);
  } finally { await pool.end(); }
});

test('a wrong code counts though it is refused, and another code does not begin the count again', { skip }, async () => {
  const pool = await opened(), to = some();
  try {
    let { code } = await turn(pool, (db) => makeCode(db, to));
    for (let i = 0; i < 5; i++) assert.equal(await goes(pool, to, other(code)), 'wrong');
    assert.equal(await goes(pool, to, code), 'gone'); // the right one, too late
    ({ code } = await turn(pool, (db) => makeCode(db, to)));
    assert.deepEqual(await Promise.all(Array.from({ length: 12 }, () => goes(pool, to, other(code)))), [...Array(5).fill('wrong'), ...Array(7).fill('wait')]);
    ({ code } = await turn(pool, (db) => makeCode(db, to, { by: 'Marta' })));
    assert.equal(await goes(pool, to, code), 'wait');
  } finally { await pool.end(); }
});

test('a code opens once, only the last one, and only so many are given', { skip }, async () => {
  const pool = await opened(), to = some(), made = () => turn(pool, (db) => makeCode(db, to));
  try {
    const one = await made(), two = await made();
    if (one.code !== two.code) assert.equal(await goes(pool, to, one.code), 'wrong');
    assert.deepEqual((await Promise.all([goes(pool, to, two.code), goes(pool, to, two.code)])).sort(), ['gone', 'in']);
    await made(); await made(); await made(); assert.deepEqual(await made(), { wait: true });
    const hand = await turn(pool, (db) => makeCode(db, to, { by: 'Marta' })); assert.equal(await goes(pool, to, hand.code), 'in');
  } finally { await pool.end(); }
});

test('a password: many at once are not more than the limit, and changing it closes what was open', { skip }, async () => {
  const pool = await opened(), who = some();
  try {
    await setPassword(pool, who, 'caballo-azul'); await assert.rejects(setPassword(pool, who, 'corta'), /eight/);
    for (let i = 0; i < 12; i++) assert.equal(await tryPassword(pool, who, 'caballo-azul'), 'in'); // whoever enters well is never counted
    const token = await turn(pool, (db) => enter(db, who)), h = new Headers({ cookie: `a=b; entry=${token}` });
    assert.equal(await caller(pool, h), who);
    await setPassword(pool, who, 'caballo-rojo'); assert.equal(await caller(pool, h), null);
    const all = await Promise.all(Array.from({ length: 15 }, () => tryPassword(pool, who, 'x')));
    assert.deepEqual([all.filter((x) => x === 'wrong').length, all.filter((x) => x === 'wait').length], [10, 5]);
    assert.equal(await tryPassword(pool, `nobody-${who}`, 'x'), 'wrong');
  } finally { await pool.end(); }
});

test('a session goes in by cookie or by header, and out here or everywhere', { skip }, async () => {
  const pool = await opened(), who = some();
  try {
    const [a, b, c] = await turn(pool, async (db) => [await enter(db, who), await enter(db, who), await enter(db, who, 0)]);
    const by = (t) => new Headers({ authorization: `Bearer ${t}` });
    assert.equal(await caller(pool, by(a)), who); assert.equal(await caller(pool, by(c)), null); assert.equal(await caller(pool, by('x')), null); assert.equal(await caller(pool, new Headers()), null);
    await turn(pool, (db) => leave(db, by(a))); assert.equal(await caller(pool, by(a)), null); assert.equal(await caller(pool, by(b)), who);
    await turn(pool, (db) => leave(db, who)); assert.equal(await caller(pool, by(b)), null);
    assert.match(cookie(new Headers({ 'x-forwarded-proto': 'https' }), 't'), /HttpOnly.*Secure$/); assert.doesNotMatch(cookie(new Headers(), 't'), /Secure/); assert.match(cookie(new Headers()), /Max-Age=0/);
  } finally { await pool.end(); }
});

test('the same thing with the same key is done once, also when both come at the same time', { skip }, async () => {
  const pool = await opened(), who = some(); let done = 0;
  try {
    await turn(pool, (db) => db.query(ONCE));
    const pay = async (key, body, by = who, status = 201) => { const r = await once(pool, { req: new Request('http://x/api/payments', { method: 'POST', headers: key ? { 'idempotency-key': key } : {} }), who: by, body }, async () => (status > 399 ? no(status) : Response.json({ n: ++done }, { status }))); return [r.status, r.headers.get('content-type'), await r.text()]; };
    const all = await Promise.all([pay('a', { v: 1 }), pay('a', { v: 1 }), pay('a', { v: 1 })]);
    assert.deepEqual(all, Array(3).fill([201, 'application/json', '{"n":1}'])); assert.equal(done, 1);
    assert.equal((await pay('a', { v: 2 }))[0], 422); assert.equal(done, 1);
    assert.equal((await pay('a', { v: 1 }, some()))[2], '{"n":2}'); // another person with the same key is another thing
    await pay('b', { v: 1 }); await pay(null, { v: 1 }); await pay(null, { v: 1 }); assert.equal(done, 5);
    assert.equal((await pay('c', { v: 1 }, who, 409))[0], 409); assert.equal((await pay('c', { v: 1 }))[0], 201); // a refusal is looked at again
  } finally { await pool.end(); }
});
