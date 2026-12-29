import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { putTurns } from '../line/turns.mjs';

// A pg that is not one: it keeps what each connection is asked, and lends as many connections as there are.
const FAKE = `
export const said = []; let free = 3; const waiting = [];
const give = () => { const go = waiting.shift(); if (go) go(); else free += 1; };
export class Pool {
  connect(cb) {
    const p = (async () => { if (free > 0) free -= 1; else await new Promise((go) => waiting.push(go));
      return { query: async (t) => { await new Promise((r) => setTimeout(r, 1)); said.push(t); return { rows: [] }; }, release: () => give() }; })();
    if (cb) { p.then((c) => cb(null, c, c.release)); return undefined; } return p;
  }
  query(t) { return new Promise((ok) => this.connect((e, c, release) => c.query(t).then((r) => { release(); ok(r); }))); }
}`;

async function project() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'turns-')); fs.mkdirSync(path.join(dir, 'lib')); fs.mkdirSync(path.join(dir, 'node_modules/pg'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'node_modules/pg/package.json'), '{"name":"pg","type":"module","main":"index.js"}'); fs.writeFileSync(path.join(dir, 'node_modules/pg/index.js'), FAKE);
  fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}');
  fs.writeFileSync(path.join(dir, 'lib/db.ts'), "import { Pool } from 'pg';\nexport const pool = new Pool({ max: 3 });\nexport const late = () => pool.query('UPDATE a SET b = 1');\n");
  return dir;
}

test('it goes in where the pool is made, once, and says what writes outside', async () => {
  const dir = await project();
  assert.deepEqual(putTurns(dir), { makes: ['lib/db.ts'], outside: 1 });
  putTurns(dir);
  assert.equal(fs.readFileSync(path.join(dir, 'lib/db.ts'), 'utf8').match(/turns\/pool/g).length, 1);
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'turns-')); assert.deepEqual(putTurns(empty), { makes: [], outside: 0 });
});

test('who takes a connection goes alone, what it opens inside does not wait for itself, and an error gives the turn back', async () => {
  const dir = await project(); putTurns(dir);
  // Node reads the types away; the relative import needs its ending only here.
  const db = path.join(dir, 'lib/db.ts'); fs.writeFileSync(db, fs.readFileSync(db, 'utf8').replace("turns/pool'", "turns/pool.ts'"));
  const { pool } = await import(pathToFileURL(db).href), { said } = await import(pathToFileURL(path.join(dir, 'node_modules/pg/index.js')).href);
  let inside = 0, most = 0, left = 1, yes = 0;
  const one = async (i) => {
    const c = await pool.connect();
    try {
      inside += 1; most = Math.max(most, inside);
      const seen = left; await c.query('read'); await pool.query('one more outside');
      if (i % 5 === 0) { const d = await pool.connect(); await d.query('nested'); d.release(); }
      if (i === 3) throw new Error('boom');
      if (seen > 0) { left = seen - 1; yes += 1; }
    } finally { inside -= 1; c.release(); }
  };
  // Each one by itself, as each request comes to a server.
  const out = await Promise.allSettled(Array.from({ length: 20 }, (_, i) => new Promise((ok, no) => { setImmediate(() => one(i).then(ok, no)); })));
  assert.equal(most, 1); assert.equal(yes, 1); assert.equal(out.filter((x) => x.status === 'rejected').length, 1);
  await new Promise((ok) => { setImmediate(() => one(1).then(ok)); }); await new Promise((r) => setTimeout(r, 20));
  assert.equal(said.filter((t) => /advisory_lock/.test(t)).length, said.filter((t) => /advisory_unlock/.test(t)).length);
});
