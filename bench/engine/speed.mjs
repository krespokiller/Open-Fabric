// Compares the time of two engines with the order of the kayaks of the norm: bookings of different kayaks, then lists. Alternates them.
//   node engine/speed.mjs --engines name=FILE,name=FILE [--rounds 3] [--calls 600] [--at-once 8] [--pg URL] [--port 8165]
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
const { values: v } = parseArgs({ options: { engines: { type: 'string' }, rounds: { type: 'string', default: '3' }, calls: { type: 'string', default: '600' }, 'at-once': { type: 'string', default: '8' }, pg: { type: 'string', default: 'postgres://postgres@127.0.0.1:55433/postgres' }, port: { type: 'string', default: '8165' } } });
const ORDER = fileURLToPath(new URL('./norm/examples/kayaks.sheet.json', import.meta.url)); const base = `http://127.0.0.1:${v.port}`; const ADMIN = 'speed-admin-key-0001'; const N = Number(v.calls);
const sql = (q) => execFileSync('psql', [v.pg, '-qAtc', q], { stdio: ['ignore', 'pipe', 'pipe'] });
const call = async (key, method, path, body, want) => { const r = await fetch(base + path, { method, headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body) }); const t = await r.text(); if (r.status !== want) throw new Error(`${method} ${path} ${r.status} ${t.slice(0, 200)}`); return JSON.parse(t); };
async function many(fn) { const ms = []; let i = 0; const t0 = performance.now(); await Promise.all(Array.from({ length: Number(v['at-once']) }, async () => { while (i < N) { const n = i++; const t = performance.now(); await fn(n); ms.push(performance.now() - t); } })); ms.sort((a, b) => a - b); return { perSecond: Math.round(N / ((performance.now() - t0) / 1000)), median: +ms[N >> 1].toFixed(1), p95: +ms[Math.floor(N * 0.95)].toFixed(1) }; }
for (let r = 1; r <= Number(v.rounds); r++) for (const e of (r % 2 ? v.engines.split(',') : v.engines.split(',').reverse())) {
  const [name, file] = e.split('='); const db = `speed_${name}_${process.pid}`; sql(`create database ${db}`); const url = new URL(v.pg); url.pathname = `/${db}`;
  const t0 = performance.now(); const app = spawn(file, [], { env: { PATH: process.env.PATH, DATABASE_URL: url.href, PORT: v.port, ORDER_FILE: ORDER, KAYAK_ADMIN_KEY: ADMIN }, stdio: 'ignore' }); const ended = new Promise((ok) => app.on('exit', ok));
  try {
    while (!(await fetch(`${base}/health`).then((x) => x.ok, () => false))) await new Promise((ok) => setTimeout(ok, 20));
    const start = Math.round(performance.now() - t0); const people = [];
    for (let n = 0; n < 20; n++) { await call(ADMIN, 'POST', '/kayaks', { code: `K${n}`, seats: 'single' }, 201); const made = await fetch(`${base}/paddlers`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: `P${n}` }) }).then((x) => x.json()); people.push(made.key); }
    const day = Date.UTC(new Date().getUTCFullYear() + 1, 5, 1); const at = (n, h) => new Date(day + Math.floor(n / 80) * 86400000 + h * 3600000).toISOString().replace('.000', '');
    const book = await many((n) => { const h = 8 + 2 * (Math.floor(n / 20) % 4); return call(people[n % 20], 'POST', '/hires', { kayak: `K${n % 20}`, starts: at(n, h), ends: at(n, h + 1) }, 201); });
    const list = await many((n) => call(people[n % 20], 'GET', '/hires', null, 200));
    console.log(JSON.stringify({ round: r, engine: name, startMs: start, book, list, memoryMb: Math.round(Number(execFileSync('ps', ['-o', 'rss=', '-p', String(app.pid)])) / 1024) }));
  } finally { app.kill('SIGTERM'); await ended; sql(`drop database ${db} with (force)`); }
}
