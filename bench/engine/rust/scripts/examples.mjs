#!/usr/bin/env node
// Runs the calls of norm/examples against the engine and compares the exact answers. Node 22 and psql.
// node scripts/examples.mjs [path of the engine]     PG_ADMIN and ENGINE_PORT can change the defaults below.
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const engine = process.argv[2] ?? join(here, '../target/release/engine');
const folder = join(here, '../../norm/examples');
const admin = process.env.PG_ADMIN ?? 'postgres://postgres@127.0.0.1:55433/postgres';
const port = Number(process.env.ENGINE_PORT ?? 8121);
const officeKey = 'examples-office-key-0001';
const sql = text => execFileSync('psql', [admin, '-qAt', '-c', text]);

/** The first difference, or null. `$save` keeps a value, `$is` compares with it. */
function difference(want, got, kept, at = '') {
  if (want && typeof want === 'object' && '$save' in want) {
    if (got === undefined || got === null) return `${at}: no value`;
    kept[want.$save] = got;
    return null;
  }
  if (want && typeof want === 'object' && '$is' in want) return got === kept[want.$is] ? null : `${at}: expected ${kept[want.$is]}, received ${JSON.stringify(got)}`;
  if (want === null || typeof want !== 'object') return want === got ? null : `${at}: expected ${JSON.stringify(want)}, received ${JSON.stringify(got)}`;
  if (got === null || typeof got !== 'object' || Array.isArray(want) !== Array.isArray(got)) return `${at}: expected ${JSON.stringify(want)}, received ${JSON.stringify(got)}`;
  for (const k of new Set([...Object.keys(want), ...Object.keys(got)])) {
    if (!(k in want)) return `${at}/${k}: not expected`;
    if (!(k in got)) return `${at}/${k}: missing`;
    const d = difference(want[k], got[k], kept, `${at}/${k}`);
    if (d) return d;
  }
  return null;
}
const filled = (text, kept) => text.replace(/<(\w+)>/g, (all, name) => name in kept ? kept[name] : all);
const inBody = (v, kept) => typeof v === 'string' ? (/^<(\w+)>$/.test(v) && v.slice(1, -1) in kept ? kept[v.slice(1, -1)] : v)
  : Array.isArray(v) ? v.map(x => inBody(x, kept)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, inBody(x, kept)])) : v;

let passed = 0, all = 0;
for (const name of readdirSync(folder).filter(f => f.endsWith('.calls.json')).map(f => f.slice(0, -'.calls.json'.length))) {
  const sheet = JSON.parse(readFileSync(join(folder, `${name}.sheet.json`), 'utf8'));
  const { calls } = JSON.parse(readFileSync(join(folder, `${name}.calls.json`), 'utf8'));
  const db = `rust_examples_${process.pid}_${name}`;
  sql(`CREATE DATABASE ${db}`);
  const url = new URL(admin);
  url.pathname = `/${db}`;
  const env = { ...process.env, DATABASE_URL: url.toString(), PORT: String(port), ORDER_FILE: join(folder, `${name}.sheet.json`), ENGINE_TEST_CLOCK: 'on' };
  if (sheet.actor) env[sheet.actor.admin_key] = officeKey;
  const child = spawn(engine, { env, stdio: ['ignore', 'inherit', 'inherit'] });
  const ended = new Promise(r => child.on('exit', r));
  try {
    for (let i = 0; ; i++) {
      const up = await fetch(`http://127.0.0.1:${port}/health`).then(r => r.ok, () => false);
      if (up) break;
      if (i > 200 || child.exitCode !== null) throw new Error(`${name}: the engine does not start`);
      await new Promise(r => setTimeout(r, 50));
    }
    const kept = { admin: officeKey };
    for (const [i, c] of calls.entries()) {
      all++;
      const headers = { 'X-Engine-Now': c.now };
      if (c.as) headers[sheet.actor.header ?? 'Authorization'] = (sheet.actor.prefix ?? 'Bearer ') + (kept[c.as] ?? filled(c.as, kept));
      for (const [k, v] of Object.entries(c.headers ?? {})) headers[k] = filled(v, kept);
      const r = await fetch(`http://127.0.0.1:${port}${filled(c.path, kept)}`, { method: c.method, headers, body: 'body' in c ? JSON.stringify(inBody(c.body, kept)) : undefined });
      const answer = await r.json();
      const d = r.status === c.status ? difference(c.answer, answer, kept) : `status: expected ${c.status}, received ${r.status}`;
      if (d) console.log(`FAILED ${name} ${i + 1} ${c.method} ${c.path}: ${d}\n  ${JSON.stringify(answer)}`);
      else passed++;
    }
  } finally {
    child.kill('SIGTERM');
    const code = await ended;
    if (code !== 0) console.log(`FAILED ${name}: exit code ${code} after SIGTERM`), all++;
    sql(`DROP DATABASE ${db}`);
  }
}
console.log(`${passed} of ${all} calls`);
process.exit(passed === all && all > 0 ? 0 : 1);
