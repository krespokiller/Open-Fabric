import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { gate, onlyUnkept, refused, report, tail } from '../line/gate.mjs';

test('what a program said is cut by the beginning, where the reason is not', () => {
  assert.equal(tail('\u001b[31mred\u001b[0m \n'), 'red');
  const t = tail(`${'a'.repeat(3000)} the reason`, 100); assert.ok(t.startsWith('(...)') && t.endsWith('the reason') && t.length < 110);
  assert.equal(tail(undefined), '');
});

test('the report says each step with its command', () => {
  const t = report([{ step: 'It does not build', command: 'npm run build', said: 'no such file' }]);
  assert.match(t, /## It does not build\n\n`npm run build`\n\n```\nno such file\n```/);
});

test('which proofs were not taken is read from what the gate says', () => {
  const said = 'Without numbers it does the 2 proofs one after the other:\n\n531. it needs a secret\n\n12. locator: Timeout\nCall log';
  assert.deepEqual([...refused([{ step: 'What the server said meanwhile', said: '9. no' }, { step: 'Promises of the order that are not kept when they are tried', said }])], [[531, 'it needs a secret'], [12, 'locator: Timeout\nCall log']]);
  assert.equal(refused([{ step: 'It does not build', said: '1. x' }]).size, 0);
});

// With a database: PG_TEST_URL=postgres://... A small server that has the fault for which the gate was made: it only starts if somebody has already made the table.
const url = process.env.PG_TEST_URL;
const project = (schema) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-'));
  const sql = (q) => `const r = require('node:child_process').spawnSync('psql', [process.env.DATABASE_URL, '-v', 'ON_ERROR_STOP=1', '-qc', ${JSON.stringify(q)}], { encoding: 'utf8' }); if (r.status) { console.error(r.stderr); process.exit(1); }`;
  fs.writeFileSync(path.join(dir, 'seed.cjs'), sql(schema)); fs.writeFileSync(path.join(dir, 'check.cjs'), sql('SELECT * FROM things'));
  fs.writeFileSync(path.join(dir, 'start.cjs'), "require('node:http').createServer((q, r) => r.end('ok')).listen(Number(process.env.PORT));");
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ scripts: { build: 'node -e 0', start: 'node start.cjs', seed: 'node seed.cjs', check: 'node check.cjs' } }));
  return dir;
};
test('it opens for what works on an empty database and stays closed for what needs an old one', { skip: !url && 'needs PG_TEST_URL' }, async () => {
  assert.deepEqual(await gate(project('CREATE TABLE IF NOT EXISTS things (id int)'), url, 8139), []);
  const old = await gate(project('ALTER TABLE things ADD COLUMN IF NOT EXISTS x int; CREATE TABLE IF NOT EXISTS things (id int)'), url, 8139);
  assert.deepEqual(old.map((f) => f.step), ['The data does not go into an empty database', 'The checks fail on a database that was empty', 'What the server said meanwhile']);
  const once = await gate(project('CREATE TABLE things (id int)'), url, 8139);
  assert.equal(once[0].step, 'The data cannot be put in twice');
  const fixed = project('CREATE TABLE IF NOT EXISTS things (id int)'), start = path.join(fixed, 'start.cjs'); fs.writeFileSync(start, fs.readFileSync(start, 'utf8').replace('process.env.PORT', '8139'));
  assert.deepEqual((await gate(fixed, url, 8139)).map((f) => f.step), ['It does not start again, on the database that it made and at the port that it is given']);
});

// A conductor that gives no proofs still has the ledger asked: the two questions are the ledger's own, and here a table of the builder repeats a payment with its amount.
test('without proofs the gate still asks the ledger, and stays closed for a second book', { skip: !url && 'needs PG_TEST_URL' }, async () => {
  const { TABLES } = await import('../line/pieces/ledger/ledger.ts');
  const book = `${TABLES}; CREATE TABLE IF NOT EXISTS things (id int)`, hand = "SELECT set_config('ledger.hand', 'in', true)";
  const paid = `INSERT INTO ledger_money (debtor, creditor, cents, currency, evidence, by, cause) SELECT 'ana', 'shop', 500, 'COP', 'ref-1', 'seed', 'seed' WHERE NOT EXISTS (SELECT 1 FROM ledger_money);
    INSERT INTO ledger_moves (money, place, cents, by, cause) SELECT id, 'favour', 500, 'seed', 'seed' FROM ledger_money WHERE NOT EXISTS (SELECT 1 FROM ledger_moves)`;
  assert.deepEqual((await gate(project(`BEGIN; ${hand}; ${book}; ${paid}; COMMIT`), url, 8139)).map((f) => f.step), []);
  const copy = `BEGIN; ${hand}; ${book}; ${paid}; CREATE TABLE IF NOT EXISTS my_payments (ref text, amount bigint); INSERT INTO my_payments SELECT 'ref-1', 500 WHERE NOT EXISTS (SELECT 1 FROM my_payments); COMMIT`;
  const fails = await gate(project(copy), url, 8139);
  assert.deepEqual(fails.map((f) => f.step), ['A second book beside the ledger', 'What the server said meanwhile']); assert.match(fails[0].said, /my_payments/);
});

// The eyes press a button that takes a thing away, and the proof looks for that thing: each has a database of its own.
test('what the eyes press does not spoil what the proofs look for', { skip: !url && 'needs PG_TEST_URL' }, async () => {
  const dir = project('CREATE TABLE IF NOT EXISTS things (id int); INSERT INTO things SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM things)');
  fs.writeFileSync(path.join(dir, 'start.cjs'), `const sql = (q) => require('node:child_process').spawnSync('psql', [process.env.DATABASE_URL, '-Atqc', q], { encoding: 'utf8' }).stdout.trim() || '0';
require('node:http').createServer((q, r) => {
  if (q.method === 'POST') { sql('DELETE FROM things'); return r.end('ok'); }
  r.setHeader('content-type', 'text/html'); r.end('<!doctype html><html lang="es"><title>Cosas</title><main><h1>Cosas</h1><p>Quedan ' + sql('SELECT count(*) FROM things') + '</p><button style="min-height:48px" onclick="fetch(location, { method: this.value })" value="POST">Cancelar</button></main></html>');
}).listen(Number(process.env.PORT));`);
  const axe = path.join(dir, 'node_modules', 'axe-core'); fs.mkdirSync(axe, { recursive: true }); fs.writeFileSync(path.join(axe, 'axe.min.js'), 'window.axe = { run: async () => ({ violations: [] }) };'); // it is not what is tried here
  fs.mkdirSync(path.join(dir, 'checks', 'promises'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'checks', 'enter.mjs'), "export const people = ['Ana'];\nexport const enter = async (page, who, base) => { await page.goto(base); };\n");
  fs.writeFileSync(path.join(dir, 'checks', 'promises', '1.mjs'), "export default async ({ as }) => { const p = await as('Ana'); await p.getByText('Quedan 1').waitFor(); return p; };\n");
  const fails = await gate(dir, url, 8139, path.join(dir, 'look'), path.join(dir, 'proofs'), [1]);
  assert.deepEqual(fails.map((f) => `${f.step}: ${f.said}`), []);
  assert.ok(fs.existsSync(path.join(dir, 'proofs', '1-1.png')), 'the proof was done');
});

test('a heap is kept thing by thing only when all that is wrong is promises that are not kept', () => {
  const unkept = { step: 'Promises of the order that are not kept when they are tried', said: 'They were done so. These were not kept;\n\n512. it answered 500\n\n530. nothing was written' };
  const server = { step: 'What the server said meanwhile', said: 'ready' };
  assert.equal(onlyUnkept([unkept, server]), true);
  assert.deepEqual([...refused([unkept, server]).keys()], [512, 530]);
  assert.equal(onlyUnkept([unkept, { step: 'The checks fail on a database that was empty', said: 'x' }, server]), false);
  assert.equal(onlyUnkept([{ step: 'It does not build', said: 'x' }]), false);
  assert.equal(onlyUnkept([server]), false);
  assert.equal(onlyUnkept([{ ...unkept, said: 'nothing with a number' }, server]), false);
  assert.equal(onlyUnkept([]), false);
});
