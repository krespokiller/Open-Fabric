import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { after, before, test } from 'node:test';
import { connect } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { Pool } from 'pg';

const ADMIN = process.env.PG_ADMIN_URL!;
const NAME = `chs_example_${process.pid}`;
const PORT = 18430;
const DATABASE_URL = ADMIN.replace(/\/[^/]*$/, `/${NAME}`);
const admin = new Pool({ connectionString: ADMIN, max: 1 });
let server: ChildProcess;

async function start() {
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', `${PORT}`, '-H', '127.0.0.1'], {
    cwd: new URL('../example/', import.meta.url), env: { ...process.env, DATABASE_URL, MANAGER_PASSWORD: 'la-de-ada' }, stdio: 'ignore',
  });
  for (let i = 0; i < 100; i++) {
    if (await fetch(`http://127.0.0.1:${PORT}/health`).then((r) => r.ok, () => false)) return;
    await sleep(100);
  }
  throw new Error('the example does not start');
}
const stop = () => new Promise((resolve) => { server.once('exit', resolve); server.kill(); });

async function api(method: string, path: string, { token, body, key }: { token?: string; body?: unknown; key?: string } = {}) {
  const response = await fetch(`http://127.0.0.1:${PORT}${path}`, {
    method,
    headers: { ...(token && { authorization: `Bearer ${token}` }), ...(key && { 'idempotency-key': key }), 'content-type': 'application/json' },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}
const login = async (email: string, password: string) => (await api('POST', '/sessions', { body: { email, password } })).body.token as string;

before(async () => {
  await admin.query(`create database ${NAME}`);
  await start();
});
after(async () => {
  await stop();
  await admin.query(`drop database ${NAME} with (force)`);
  await admin.end();
});

test('the season of La Colmena, from the empty base to the payout, with a restart in the middle', async () => {
  const ada = await login('ada@colmena.test', 'la-de-ada');
  for (const name of ['bea', 'cai']) {
    const { status, body } = await api('POST', '/members', { token: ada, body: { email: `${name}@colmena.test`, name, password: `la-de-${name}` } });
    assert.equal(status, 201);
    assert.deepEqual(Object.keys(body).sort(), ['email', 'id', 'name', 'role']);
  }
  assert.equal((await api('POST', '/members', { token: ada, body: { email: 'BEA@colmena.test', name: 'x', password: 'xxxxxxxx' } })).body.error.code, 'email_taken');
  const [bea, cai] = [await login('bea@colmena.test', 'la-de-bea'), await login('cai@colmena.test', 'la-de-cai')];
  assert.equal((await api('POST', '/sessions', { body: { email: 'bea@colmena.test', password: 'no' } })).status, 401);
  assert.equal((await api('POST', '/sessions', { body: { email: 'none@colmena.test', password: 'no' } })).body.error.code, 'wrong_credentials');

  assert.equal((await api('POST', '/tanks', { token: bea, body: { name: 'A', capacity_grams: 10_000 } })).status, 403);
  assert.equal((await api('GET', '/tanks')).status, 401);
  const { body: tank } = await api('POST', '/tanks', { token: ada, body: { name: 'A', capacity_grams: 10_000 } });

  // Forty deliveries of 1 kg at the same moment, and only ten fit.
  const delivery = { tank_id: tank.id, grade: 'mixed', grams: 999 };
  const all = await Promise.all(Array.from({ length: 40 }, (_, i) => api('POST', '/deliveries', { token: i % 2 ? bea : cai, body: delivery })));
  assert.deepEqual([201, 409].map((s) => all.filter((one) => one.status === s).length), [10, 30]);
  assert.equal((await api('GET', '/tanks', { token: bea })).body.tanks[0].grams, 9990);

  const { body: { deliveries: hers } } = await api('GET', '/deliveries', { token: bea });
  const { body: { deliveries: his } } = await api('GET', '/deliveries', { token: cai });
  assert.equal(hers.length + his.length, 10);
  const spare = his[0] ?? hers[0];
  const [owner, other] = his[0] ? [cai, bea] : [bea, cai];
  for (const method of ['GET', 'DELETE']) assert.equal((await api(method, `/deliveries/${spare.id}`, { token: other })).status, 404);
  assert.equal((await api('GET', '/deliveries/nonsense', { token: ada })).status, 404);
  assert.equal((await api('DELETE', `/deliveries/${spare.id}`, { token: owner })).status, 204);

  await stop();
  await start();

  const paid = hers.length > 0 ? hers[0] : his[1];
  const send = (key: string) => api('POST', '/payouts', { token: ada, key, body: { member_id: paid.member_id } });
  const payouts = await Promise.all([send('p1'), send('p1'), send('p1')]);
  for (const one of payouts) assert.deepEqual(one, payouts[0]);
  const { status, body: payout } = payouts[0];
  assert.equal(status, 201);
  assert.equal(payout.number, 1);
  assert.equal(payout.gross_cents % 874, 0); // 999 g at 8.75 the kilo: 8.74
  assert.equal(payout.net_cents, payout.gross_cents - Math.round(payout.gross_cents * 0.035));
  assert.equal((await send('p2')).body.error.code, 'nothing_owed');
  assert.equal((await api('DELETE', `/deliveries/${paid.id}`, { token: ada })).body.error.code, 'already_paid');
});

test('the edges of the server: JSON everywhere, sizes, methods, a day', async () => {
  const ada = await login('ada@colmena.test', 'la-de-ada');
  assert.equal((await api('GET', '/nothing/here')).body.error.code, 'not_found');
  assert.equal((await api('POST', '/tanks', { token: ada, body: '{"name"' })).body.error.code, 'invalid_json');
  for (let i = 0; i < 20; i++) assert.equal((await api('POST', '/tanks', { token: ada, body: { name: 'x'.repeat(2_000_000) } })).status, 413);
  assert.equal((await api('GET', '/health')).status, 200);
  assert.equal((await fetch(`http://127.0.0.1:${PORT}/tanks`, { method: 'PUT' })).status, 405);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());
  assert.ok((await api('GET', `/deliveries?day=${today}`, { token: ada })).body.deliveries.length > 0);
  const all = (await api('GET', '/deliveries', { token: ada })).body;
  const page1 = (await api('GET', '/deliveries?size=4', { token: ada })).body;
  const page2 = (await api('GET', `/deliveries?size=100&after=${page1.next}`, { token: ada })).body;
  assert.deepEqual([[...page1.deliveries, ...page2.deliveries], page2.next], [all.deliveries, null]);
  assert.equal((await api('GET', '/deliveries?day=2001-01-01', { token: ada })).body.deliveries.length, 0);
  assert.equal((await api('GET', '/deliveries?day=2025-02-30', { token: ada })).status, 400);
});

/** Sends the head of a request and part of its body, and nothing more. Gives what comes back, and how long it took. */
const half = (head: string, body = '') => new Promise<{ text: string; ms: number }>((resolve) => {
  const start = Date.now();
  const socket = connect(PORT, '127.0.0.1', () => socket.write(`POST /tanks HTTP/1.1\r\nhost: x\r\ncontent-type: application/json\r\n${head}\r\n\r\n${body}`));
  let text = '';
  const done = () => { socket.destroy(); resolve({ text, ms: Date.now() - start }); };
  socket.on('data', (data) => { text += data; if (text.includes('}}')) done(); }).on('error', done).on('close', done).setTimeout(3000, done);
});

test('3. behind the real server: who is refused does not have to send its body, and who stops half way holds nothing', async () => {
  const ada = `authorization: Bearer ${await login('ada@colmena.test', 'la-de-ada')}`;
  for (const [head, status] of [['content-length: 900000', 401], ['transfer-encoding: chunked', 401], [`${ada}\r\ncontent-length: 90000000`, 413]] as const) {
    const { text, ms } = await half(head);
    assert.match(text, new RegExp(`^HTTP/1.1 ${status} [^]*connection: close`, 'i'), head);
    assert.ok(ms < 1000, `${ms} ms`);
  }
  const stuck = Array.from({ length: 40 }, () => half(`${ada}\r\ncontent-length: 1000`, '{"name": "half'));
  await sleep(300);
  const busy = await admin.query("select 1 from pg_stat_activity where datname = $1 and state <> 'idle'", [NAME]);
  assert.equal(busy.rowCount, 0);
  const start = Date.now();
  assert.equal((await api('GET', '/health')).status, 200);
  assert.ok(Date.now() - start < 1000);
  await Promise.all(stuck);
  // A client that sends everything all the same gets the answer, and its next requests work.
  for (let i = 0; i < 20; i++) {
    assert.equal((await api('POST', '/tanks', { body: { name: 'x'.repeat(300_000) } })).status, 401);
    assert.equal((await api('GET', '/health')).status, 200);
  }
});
