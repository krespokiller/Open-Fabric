import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { gate, report, tail } from '../line/gate.mjs';

test('what a program said is cut by the beginning, where the reason is not', () => {
  assert.equal(tail('\u001b[31mred\u001b[0m \n'), 'red');
  const t = tail(`${'a'.repeat(3000)} the reason`, 100); assert.ok(t.startsWith('(...)') && t.endsWith('the reason') && t.length < 110);
  assert.equal(tail(undefined), '');
});

test('the report says each step with its command', () => {
  const t = report([{ step: 'It does not build', command: 'npm run build', said: 'no such file' }]);
  assert.match(t, /## It does not build\n\n`npm run build`\n\n```\nno such file\n```/);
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
