// The socket for payment providers: what they send is translated by data, and nothing is guessed. The last test needs PG_TEST_URL and the package pg (PG_TEST_MODULE says where).
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { test } from 'node:test';
import { again, charge, check, find, list, ours, receive, save, signed, smallest, TABLES, translate, turn, whole } from '../line/pieces/provider/provider.ts';
import { firux, mono, wompi } from '../line/pieces/provider/known.ts';

const A = { name: 'one', secret: 'ONE_SECRET', signature: { kind: 'hmac', header: 'x-sign', prefix: 'sha256=', over: '{time}.{body}', time: 'x-time' }, where: { id: 'data.id', state: 'data.status', amount: 'data.amount', reference: 'data.ref', at: 'data.when' }, words: { PAID: 'received', PENDING: 'waiting', REVERSED: 'returned' }, amountIn: 'whole', currency: 'COP' };
const B = { name: 'two', secret: 'TWO_SECRET', signature: { kind: 'fields', fields: ['tx.id', 'tx.st', 'tx.cents', 'ts'], at: 'sum' }, where: { id: 'tx.id', state: 'tx.st', amount: 'tx.cents', reference: 'tx.note', currency: 'tx.cur' }, words: { ok: 'received' }, amountIn: 'smallest' };
const a = (x = {}) => ({ data: { id: 'p1', status: 'PAID', amount: 80000, ref: 'apto-301', when: '2026-12-28T10:00:00-05:00', ...x } });

test('two providers that say it in another way give the same notice', () => {
  const one = translate(A, a()).notice, two = translate(B, { tx: { id: 'p1', st: 'ok', cents: '8000000', note: 'apto-301', cur: 'cop' } }).notice;
  assert.deepEqual(one, { id: 'p1', state: 'received', inUnits: '80000', inCents: '8000000', currency: 'COP', reference: 'apto-301', at: '2026-12-28T15:00:00.000Z' });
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

test('Firux and Mono: the signatures that they publish come out, also while the secret is being changed', () => {
  const f = '{"id":"evt_test_ejemplo","type":"webhook.test","livemode":false,"data":{"message":"hola"}}', fs = 'v1=e703ad33b45496ea12cb57643fdb783bce339b0550f7cd95ce3f661a47056159', fe = { FIRUX_WEBHOOK_SECRET: 'whsec_ejemplo_123' }, ft = 1791400000;
  const fh = (sign) => new Headers({ 'firux-timestamp': String(ft), 'firux-signature': sign });
  assert.equal(signed(firux, f, fh(fs), fe, ft * 1000), true);
  assert.equal(signed(firux, f, fh(`v1=${'0'.repeat(64)}, ${fs}`), fe, ft * 1000), true);
  assert.equal(signed(firux, f, fh(`v1=${'0'.repeat(64)}`), fe, ft * 1000), false);
  assert.equal(signed(firux, f, fh(fs), fe, ft * 1000 + 6 * 60000), false);
  const m = JSON.stringify({ timestamp: '2025-12-17T20:14:01.947520Z', event: { data: { id: 'bbot_031uOJ6qb0sVclNseQfItQ', state: 'failed', description: 'Comfama', query: { value: '@SBV567', format: 'plain_key' }, target: { id: 'bbtgt_031uOJ6uISEH2QbuvZlW3M', key_value: '@SBV567', key_type: 'alphanumeric', transaction_amount: null, spbvi: 'CRB', resolution_type: 'plain_key', payment_id: null, creditor_account: { type: 'savings_account', number: '892893', currency_code: 'COP' }, creditor: { type: 'natural', full_name: 'Juan Carlos Perez Gomez', document_type: 'CC', document_number: '123143455' }, participant_nit: '1431701149' }, amount: { currency: 'COP', amount: 100 }, external_id: '21752385-357e-450f-94a3-d9a0984da291::5f283bc8-9ee7-404b-8952-5082e5c181a7', inserted_at: '2025-12-17T20:13:57.545628Z', updated_at: '2025-12-17T20:13:57.589888Z', payment_id: null, state_reason: 'target_creditor_mismatch', resolution_request_id: 'bbtgr_031uOJ6qOnaxydvH1CZB3q', timemarks: {}, expected_creditor: { document_type: 'CC', document_number: '21482961' } }, type: 'outgoing_transfer.created' } });
  const me = { MONO_WEBHOOK_SECRET: 'whsec_1w5dFdWSaGV7qiTpf0VGqRk62rG2FSknb' }, sign = 'v1=62afda2079925823b390e1199060d793aa50d64ec9d7bf184f5b7e96c8bf411c', mh = (x) => new Headers({ 'mono-signature': x });
  assert.equal(signed(mono, m, mh(`t=1766002441,${sign}`), me, 1766002441000), true);
  assert.equal(signed(mono, m, mh(`t=1766002442,${sign}`), me, 1766002441000), false);
  assert.equal(signed(mono, m, mh(sign), me, 1766002441000), false);
});

test('the three that are filled in are well filled in, and read the notices that they publish', () => {
  for (const p of [firux, mono, wompi]) assert.deepEqual(check(p), []);
  const f = { id: 'evt_1', type: 'charge.paid', livemode: true, data: { charge_id: 'chg_1', status: 'PAID', amount: 185000, amount_paid: 185000, currency: 'COP', external_reference: 'pedido-10482', paid_at: '2026-09-24T15:06:12-05:00' } };
  assert.deepEqual(translate(firux, f).notice, { id: 'chg_1', state: 'received', inUnits: '185000', inCents: '18500000', currency: 'COP', reference: 'pedido-10482', at: '2026-09-24T20:06:12.000Z' });
  assert.deepEqual([ours(firux, f), ours(firux, { ...f, livemode: false }), ours(firux, { ...f, type: 'charge.expired' })], [true, false, false]);
  const m = { event: { type: 'collection.attempt_reversed', data: { id: 'bbcol_7', external_id: 'invoice-12345', attempt: { id: 'bbcolat_9', state: 'reversed', amount: { amount: 150000, currency: 'COP' } } } }, timestamp: '2025-11-25T09:10:00Z' };
  assert.deepEqual(translate(mono, m).notice, { id: 'bbcolat_9', state: 'returned', inUnits: '1500', inCents: '150000', currency: 'COP', reference: 'invoice-12345', at: '2025-11-25T09:10:00.000Z' });
  assert.equal(ours(mono, m), true); assert.equal(ours(mono, { event: { type: 'collection.paid' } }), false);
});

test('Wompi says in each notice what it signs, and the list does not count if it leaves out what matters', () => {
  const env = { WOMPI_EVENTS_SECRET: 'k' }, transaction = { id: '1234-1610641025-49201', status: 'APPROVED', amount_in_cents: 4490000, reference: 'MZQ3X2DE2SMX', currency: 'COP' };
  const make = (properties, tx = transaction) => JSON.stringify({ event: 'transaction.updated', data: { transaction: tx }, sent_at: '2018-07-20T16:45:05.000Z', timestamp: 1530291411, signature: { properties, checksum: createHash('sha256').update(`${properties.map((x) => transaction[x.split('.')[1]]).join('')}1530291411k`).digest('hex').toUpperCase() } });
  const all = ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'], yes = (raw) => signed(wompi, raw, new Headers(), env);
  assert.equal(yes(make(all)), true); assert.equal(yes(make([...all].reverse())), true);
  assert.equal(yes(make(all, { ...transaction, amount_in_cents: 1 })), false);
  assert.equal(yes(make(all.slice(0, 2))), false); assert.equal(yes(make([...all, all[0]])), false); assert.equal(yes(make([])), false);
  assert.equal(translate(wompi, JSON.parse(make(all))).notice.inCents, '4490000');
});

test('a translation is looked at before it is used', () => {
  assert.deepEqual(check(A), []); assert.deepEqual(check(B), []);
  assert.match(check({ ...A, secret: 'sk_live_123' })[0], /NAME of a variable/);
  assert.match(check({ ...B, signature: { ...B.signature, fields: ['tx.id', 'tx.st'] } })[0], /tx.cents.*anybody could change it/);
  for (const signature of [undefined, {}, { kind: 'hmac' }, { kind: 'other', header: 'x' }]) assert.match(check({ ...A, signature })[0], /signature: it has to say how they sign/);
  assert.match(check({ ...B, signature: { kind: 'fields', at: 'sig' } })[0], /list of fields/);
  assert.match(check({ ...A, words: { PENDING: 'waiting' } })[0], /received/);
  assert.match(check({ ...A, ask: { url: 'http://x.test', body: {}, gives: {} } })[0], /https/);
});

test('a charge is asked for in their words and read in ours', async () => {
  let sent; const send = async (url, o) => { sent = { url, ...o, body: JSON.parse(o.body) }; return Response.json({ data: { link: 'https://pay.test/1' } }); };
  const p = { ...A, ask: { url: 'https://api.test/charges', headers: { authorization: 'Bearer {{key}}' }, body: { value: '{{number:amount}}', memo: 'Cuota {{reference}}' }, gives: { link: 'data.link' } } };
  assert.deepEqual(await charge(p, { inCents: '8000000', currency: 'COP', reference: 'apto-301' }, { ONE_SECRET_API: 'k' }, send), { link: 'https://pay.test/1' });
  assert.deepEqual([sent.url, sent.headers.authorization, sent.body], ['https://api.test/charges', 'Bearer k', { value: 80000, memo: 'Cuota apto-301' }]);
  await assert.rejects(charge({ ...p, ask: { ...p.ask, gives: { code: 'data.code' } } }, { inCents: '1', currency: 'COP', reference: 'r' }, {}, send), /without code/);
});

const url = process.env.PG_TEST_URL;
test('with a database: once each, together or not at all, and what was unread is read later', { skip: !url }, async () => {
  const { default: pg } = await import(process.env.PG_TEST_MODULE ?? 'pg'), pool = new pg.Pool({ connectionString: url, max: 20 });
  try {
    await pool.query(`${TABLES}; TRUNCATE provider_notices, provider_translations; DROP TABLE IF EXISTS paid; CREATE TABLE paid (id text, amount numeric)`);
    const apply = async (q, n) => { await q('INSERT INTO paid VALUES ($1, $2)', [n.id, n.state === 'returned' ? `-${n.inCents}` : n.inCents]); }, sum = async () => (await pool.query('SELECT count(*)::int n, coalesce(sum(amount), 0)::text s FROM paid')).rows[0];
    const raw = JSON.stringify(a()), all = await Promise.all(Array.from({ length: 40 }, () => receive(pool, A, raw, apply)));
    assert.equal(all.filter((x) => x.outcome === 'done').length, 1); assert.deepEqual(await sum(), { n: 1, s: '8000000' });
    assert.equal((await receive(pool, { ...A, only: { type: ['paid'] } }, JSON.stringify({ ...a({ id: 'p9' }), type: 'test' }), apply)).outcome, 'other');
    assert.equal((await receive(pool, A, JSON.stringify(a({ amount: 90000 })), apply)).outcome, 'clash');
    assert.equal((await receive(pool, A, JSON.stringify(a({ status: 'PENDING' })), apply)).outcome, 'seen'); assert.equal((await sum()).n, 1);
    await assert.rejects(receive(pool, A, JSON.stringify(a({ id: 'p2' })), async () => { throw new Error('no'); }), /no/);
    assert.equal((await receive(pool, A, JSON.stringify(a({ id: 'p2' })), apply)).outcome, 'done');
    for (let i = 0; i < 2; i++) assert.equal((await receive(pool, A, JSON.stringify(a({ id: 'p3', status: 'SETTLED' })), apply)).outcome, 'unread');
    assert.equal((await sum()).n, 2);
    assert.deepEqual(await again(pool, { ...A, words: { ...A.words, SETTLED: 'received' } }, apply), { read: 1, left: 0 }); assert.equal((await sum()).n, 3);
    assert.equal((await receive(pool, A, JSON.stringify(a({ status: 'REVERSED' })), apply)).outcome, 'done'); assert.deepEqual(await sum(), { n: 4, s: '16000000' });
    // Money that has no place stays in sight: what was done is undone, twice is once, and it is read again when it has one.
    const nobody = JSON.stringify(a({ id: 'p4' })), none = async (q, n) => { await apply(q, n); return 'nobody has this reference'; };
    for (let i = 0; i < 2; i++) assert.deepEqual((({ outcome, problems }) => ({ outcome, problems }))(await receive(pool, A, nobody, none)), { outcome: 'unread', problems: ['nobody has this reference'] });
    assert.equal((await sum()).n, 4); assert.deepEqual((await pool.query("SELECT notice->>'inCents' AS c, problems->>0 AS why FROM provider_notices WHERE outcome = 'unread'")).rows, [{ c: '8000000', why: 'nobody has this reference' }]);
    assert.deepEqual(await again(pool, A, none), { read: 0, left: 1 }); assert.deepEqual(await again(pool, A, apply), { read: 1, left: 0 }); assert.equal((await sum()).n, 5);
    // Two businesses with the same provider: neither sees, changes, opens nor counts what is of the other.
    const q = (s, v) => pool.query(s, v), env = { PROVIDER_KEYS_SECRET: 'x'.repeat(24), ONE_SECRET: 'of the installation', ONE_SECRET_API: 'also' };
    await assert.rejects(save(q, '1', A, 'Ana', { signing: 'k1' }, {}), /PROVIDER_KEYS_SECRET/);
    assert.deepEqual(await save(q, '1', A, 'Ana', { signing: 'k1', api: 'a1' }, env), []); assert.deepEqual(await save(q, '2', { ...A, currency: 'USD', owner: '1' }, 'Eva', {}, env), []);
    assert.deepEqual([(await find(q, '1', 'one', env)).currency, (await find(q, '2', 'one', env)).currency, await find(q, '3', 'one', env)], ['COP', 'USD', null]);
    assert.deepEqual((await find(q, '1', 'one', env)).env, { ONE_SECRET: 'k1', ONE_SECRET_API: 'a1' }); assert.deepEqual((await find(q, '2', 'one', env)).env, {}, 'the names of the environment are not of a business');
    assert.match((await turn(q, '2', 'one', true, 'Eva', env))[0], /key that signs/); assert.deepEqual(await turn(q, '1', 'one', true, 'Ana', env), []);
    assert.deepEqual(await save(q, '1', A, 'Ana', { signing: 'k2' }, env), []); const [mine] = await list(q, '1', env);
    assert.deepEqual([mine.active, mine.has, mine.changedBy, JSON.stringify(mine).includes('k2')], [true, { signing: true, api: true }, 'Ana', false]); assert.equal((await find(q, '1', 'one', env)).env.ONE_SECRET_API, 'a1');
    assert.ok(!JSON.stringify((await q('SELECT * FROM provider_translations')).rows).includes('k2'));
    await q("UPDATE provider_translations SET keys = (SELECT keys FROM provider_translations WHERE owner = '1') WHERE owner = '2'"); await assert.rejects(find(q, '2', 'one', env), /authenticate/);
    await q("UPDATE provider_translations SET keys = NULL WHERE owner = '2'"); assert.deepEqual(await save(q, '', A, 'Ana', {}, env), []); assert.equal((await find(q, '', 'one', env)).env.ONE_SECRET, 'of the installation');
    const to = [], place = async (_, n, owner) => { to.push([owner, n.id]); }, both = await Promise.all(['1', '2', '1'].map(async (o) => (await receive(pool, await find(q, o, 'one', env), JSON.stringify(a({ id: 'p50' })), place)).outcome));
    assert.deepEqual([both.sort(), to.sort()], [['done', 'done', 'seen'], [['1', 'p50'], ['2', 'p50']]]);
  } finally { await pool.end(); }
});
