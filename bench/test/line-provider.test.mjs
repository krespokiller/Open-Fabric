// The socket for payment providers: what they send is translated by data, and nothing is guessed. The last test needs PG_TEST_URL and the package pg (PG_TEST_MODULE says where).
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { test } from 'node:test';
import { again, charge, check, receive, signed, smallest, TABLES, translate, whole } from '../line/pieces/provider/provider.ts';

const A = { name: 'one', secret: 'ONE_SECRET', signature: { kind: 'hmac', header: 'x-sign', prefix: 'sha256=', over: '{time}.{body}', time: 'x-time' }, where: { id: 'data.id', state: 'data.status', amount: 'data.amount', reference: 'data.ref', at: 'data.when' }, words: { PAID: 'received', PENDING: 'waiting', REVERSED: 'returned' }, amountIn: 'whole', currency: 'COP' };
const B = { name: 'two', secret: 'TWO_SECRET', signature: { kind: 'fields', fields: ['tx.id', 'tx.st', 'tx.cents', 'ts'], at: 'sum' }, where: { id: 'tx.id', state: 'tx.st', amount: 'tx.cents', reference: 'tx.note', currency: 'tx.cur' }, words: { ok: 'received' }, amountIn: 'smallest' };
const a = (x = {}) => ({ data: { id: 'p1', status: 'PAID', amount: 80000, ref: 'apto-301', when: '2026-12-28T10:00:00-05:00', ...x } });

test('two providers that say it in another way give the same notice', () => {
  const one = translate(A, a()).notice, two = translate(B, { tx: { id: 'p1', st: 'ok', cents: '8000000', note: 'apto-301', cur: 'cop' } }).notice;
  assert.deepEqual(one, { id: 'p1', state: 'received', amount: '8000000', currency: 'COP', reference: 'apto-301', at: '2026-12-28T15:00:00.000Z' });
  assert.deepEqual({ ...two, at: one.at }, one);
});

test('what is not understood is said, and not guessed', () => {
  assert.match(translate(A, a({ status: 'SETTLED' })).problems[0], /nobody has said what "SETTLED" means/);
  assert.match(translate(A, a({ status: 'constructor' })).problems[0], /constructor/);
  assert.equal(translate(A, {}).problems.length, 4);
  assert.match(translate(A, a({ amount: '80.000,00' })).problems[0], /cannot be read as money/);
  assert.match(translate({ ...A, currency: undefined }, a()).problems[0], /currency/);
});

test('money goes from text to text', () => {
  assert.deepEqual([['0.1', 'whole', 'USD'], [1234.5, 'whole', 'COP'], ['900719925474099.99', 'whole', 'COP'], ['500', 'whole', 'CLP'], ['1.005', 'whole', 'USD'], ['10.5', 'smallest', 'COP'], [-5, 'whole', 'COP'], [1e21, 'whole', 'COP']].map((x) => smallest(...x)),
    ['10', '123450', '90071992547409999', '500', null, null, null, null]);
  assert.deepEqual([whole('5', 'COP'), whole('123450', 'COP'), whole('500', 'CLP')], ['0.05', '1234.50', '500']);
});

test('only what they signed gets in, and only for a while', () => {
  const raw = JSON.stringify(a()), env = { ONE_SECRET: 's' }, now = 1798000000000, time = String(now / 1000);
  const h = (sign, t = time) => new Headers({ 'x-sign': sign, 'x-time': t }), good = (t = time) => `sha256=${createHmac('sha256', 's').update(`${t}.${raw}`).digest('hex')}`;
  assert.equal(signed(A, raw, h(good()), env, now), true);
  assert.equal(signed(A, `${raw} `, h(good()), env, now), false);
  assert.equal(signed(A, raw, h(good()), {}, now), false);
  assert.equal(signed(A, raw, new Headers(), env, now), false);
  const old = String(now / 1000 - 3600); assert.equal(signed(A, raw, h(good(old), old), env, now), false);
  const sum = createHash('sha256').update('p1ok80001k').digest('hex'), body = (cents) => JSON.stringify({ tx: { id: 'p1', st: 'ok', cents }, ts: 1, sum });
  assert.equal(signed(B, body(8000), new Headers(), { TWO_SECRET: 'k' }), true);
  assert.equal(signed(B, body(9000), new Headers(), { TWO_SECRET: 'k' }), false);
});

test('a translation is looked at before it is used', () => {
  assert.deepEqual(check(A), []); assert.deepEqual(check(B), []);
  assert.match(check({ ...A, secret: 'sk_live_123' })[0], /NAME of a variable/);
  assert.match(check({ ...B, signature: { ...B.signature, fields: ['tx.id', 'tx.st'] } })[0], /tx.cents.*anybody could change it/);
  assert.match(check({ ...A, words: { PENDING: 'waiting' } })[0], /received/);
  assert.match(check({ ...A, ask: { url: 'http://x.test', body: {}, gives: {} } })[0], /https/);
});

test('a charge is asked for in their words and read in ours', async () => {
  let sent; const send = async (url, o) => { sent = { url, ...o, body: JSON.parse(o.body) }; return Response.json({ data: { link: 'https://pay.test/1' } }); };
  const p = { ...A, ask: { url: 'https://api.test/charges', headers: { authorization: 'Bearer {{key}}' }, body: { value: '{{number:amount}}', memo: 'Cuota {{reference}}' }, gives: { link: 'data.link' } } };
  assert.deepEqual(await charge(p, { amount: '8000000', currency: 'COP', reference: 'apto-301' }, { ONE_SECRET_API: 'k' }, send), { link: 'https://pay.test/1' });
  assert.deepEqual([sent.url, sent.headers.authorization, sent.body], ['https://api.test/charges', 'Bearer k', { value: 80000, memo: 'Cuota apto-301' }]);
  await assert.rejects(charge({ ...p, ask: { ...p.ask, gives: { code: 'data.code' } } }, { amount: '1', currency: 'COP', reference: 'r' }, {}, send), /without code/);
});

const url = process.env.PG_TEST_URL;
test('with a database: once each, together or not at all, and what was unread is read later', { skip: !url }, async () => {
  const { default: pg } = await import(process.env.PG_TEST_MODULE ?? 'pg'), pool = new pg.Pool({ connectionString: url, max: 20 });
  try {
    await pool.query(`${TABLES}; TRUNCATE provider_notices; DROP TABLE IF EXISTS paid; CREATE TABLE paid (id text, amount numeric)`);
    const apply = async (q, n) => { await q('INSERT INTO paid VALUES ($1, $2)', [n.id, n.state === 'returned' ? `-${n.amount}` : n.amount]); }, sum = async () => (await pool.query('SELECT count(*)::int n, coalesce(sum(amount), 0)::text s FROM paid')).rows[0];
    const raw = JSON.stringify(a()), all = await Promise.all(Array.from({ length: 40 }, () => receive(pool, A, raw, apply)));
    assert.equal(all.filter((x) => x.outcome === 'done').length, 1); assert.deepEqual(await sum(), { n: 1, s: '8000000' });
    assert.equal((await receive(pool, A, JSON.stringify(a({ amount: 90000 })), apply)).outcome, 'clash');
    assert.equal((await receive(pool, A, JSON.stringify(a({ status: 'PENDING' })), apply)).outcome, 'seen'); assert.equal((await sum()).n, 1);
    await assert.rejects(receive(pool, A, JSON.stringify(a({ id: 'p2' })), async () => { throw new Error('no'); }), /no/);
    assert.equal((await receive(pool, A, JSON.stringify(a({ id: 'p2' })), apply)).outcome, 'done');
    for (let i = 0; i < 2; i++) assert.equal((await receive(pool, A, JSON.stringify(a({ id: 'p3', status: 'SETTLED' })), apply)).outcome, 'unread');
    assert.equal((await sum()).n, 2);
    assert.deepEqual(await again(pool, { ...A, words: { ...A.words, SETTLED: 'received' } }, apply), { read: 1, left: 0 }); assert.equal((await sum()).n, 3);
    assert.equal((await receive(pool, A, JSON.stringify(a({ status: 'REVERSED' })), apply)).outcome, 'done'); assert.deepEqual(await sum(), { n: 4, s: '16000000' });
  } finally { await pool.end(); }
});
