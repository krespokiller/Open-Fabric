// The rough exam, second version: what happens to a service in use. kinds.md says what each kind is and why it is fair.
//   node rough.mjs --service FOLDER --business NAME --port PORT --pg-admin-url URL --out FILE [--only a,b] [--skip a,b] [--today TIME]
// FOLDER is a copy of a built Next.js project, or any folder whose package.json has a `start` command that listens on PORT.
// It goes in two lanes at the same time, so that what only waits does not hold up the rest. The first uses PORT (the service),
// PORT+1 (a second copy of it) and PORT+2 (a proxy of its own before the database), and the second the three ports that follow.
// Each check has a database and a process of its own, and both go away at the end. One line of JSON for each check in FILE:
// business, kind, check, pass (true, false, or null when it could not be judged, which is not a failure), why, ms.
// With --today 2031-05-10T12:00:00Z the clock of every check starts there: it is to prove that the exam holds on any day.
import { execFile, spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { clockSql, Proxy } from './proxy.mjs';
import { Fail, say, shops } from './shops.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const { values: v } = parseArgs({ options: { service: { type: 'string' }, business: { type: 'string' }, port: { type: 'string', default: '18300' }, 'pg-admin-url': { type: 'string' }, out: { type: 'string' }, only: { type: 'string' }, skip: { type: 'string' }, today: { type: 'string' } } });
const folder = path.resolve(v.service ?? '.'), PORT = Number(v.port), shop = shops[v.business], adminUrl = new URL(v['pg-admin-url'] ?? 'missing:');
if (!shop || !v.service || !v.out || !Number.isInteger(PORT) || (PORT <= 8080 && PORT + 5 >= 8080)) { console.error('usage: node rough.mjs --service FOLDER --business NAME --port PORT --pg-admin-url URL --out FILE'); process.exit(2); }
const base = v.today ? Date.parse(v.today) - Date.now() : 0;
const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR, TOTAL = 345 * SEC, began = Date.now(), BEAT = 8;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
class NotJudged extends Error {}

const sql = (url, text) => new Promise((resolve, reject) => execFile('psql', [String(url), '-XAtq', '-v', 'ON_ERROR_STOP=1', '-c', text], { maxBuffer: 1 << 29, timeout: 60 * SEC }, (e, out, err) => (e ? reject(new Error(`psql: ${err.trim().split('\n')[0]}`)) : resolve(out))));
const alive = new Set(), bases = new Set(); const files = new Set(); let ending = false; // somebody stops the exam: nothing new begins
const killGroup = (child, signal) => { try { process.kill(-child.pid, signal); } catch { /* it is gone */ } };
const command = () => {
  if (fs.existsSync(path.join(folder, 'node_modules/next/dist/bin/next'))) return (p) => [process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(p)]];
  const { scripts, dependencies } = JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8'));
  if (dependencies?.next) return (p) => ['npx', ['next', 'start', '-p', String(p)]];
  return () => ['sh', ['-c', `exec ${scripts.start}`]];
};
const run = command();
// Prisma writes the time of its `now()` with a clock that is neither that of Node nor that of the database.
const ownClock = ['prisma/schema.prisma', 'node_modules/.prisma/client/schema.prisma'].some((f) => fs.existsSync(path.join(folder, f)) && /@default\(now\(\)\)|@updatedAt/.test(fs.readFileSync(path.join(folder, f), 'utf8')));

// One HTTP call on a connection of its own. It never throws: `status` is 0 when no answer came.
function http1(at, { method, path: to, key, body, raw, idem }, timeout = 30 * SEC) {
  return new Promise((resolve) => {
    const payload = raw ?? (body === undefined ? undefined : JSON.stringify(body)), headers = { Connection: 'close' };
    if (key != null) headers.Authorization = `Bearer ${key}`;
    if (idem) headers['Idempotency-Key'] = idem;
    if (payload !== undefined) { headers['Content-Type'] = 'application/json'; headers['Content-Length'] = Buffer.byteLength(payload); } else if (method !== 'GET') headers['Content-Length'] = 0;
    const done = (status, text = '') => { clearTimeout(timer); let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ } resolve({ status, text, json, good: status === 200 || status === 201 }); };
    const req = http.request({ host: '127.0.0.1', port: at, method, path: to, headers, agent: false }, (res) => {
      const parts = []; res.on('data', (d) => parts.push(d)); res.on('end', () => done(res.complete ? res.statusCode : 0, Buffer.concat(parts).toString('utf8'))); res.on('error', () => done(0)); res.on('close', () => done(res.complete ? res.statusCode : 0, Buffer.concat(parts).toString('utf8')));
    });
    const timer = setTimeout(() => { req.destroy(); done(0); }, timeout);
    req.on('error', () => done(0));
    req.end(payload);
  });
}
// The same call as bytes: `size` letters of its body and no more. The connection stays open until somebody closes it.
function half({ method, path: to, key, body, idem }, at, size = 5) {
  const text = JSON.stringify(body), head = `${method} ${to} HTTP/1.1\r\nHost: 127.0.0.1\r\nAuthorization: Bearer ${key}\r\nContent-Type: application/json\r\n${idem ? `Idempotency-Key: ${idem}\r\n` : ''}Content-Length: ${Buffer.byteLength(text)}\r\n\r\n`;
  return new Promise((done) => { const s = net.connect({ host: '127.0.0.1', port: at }, () => s.write(head + text.slice(0, size), () => done(s))); s.on('error', () => done(s)); });
}
const listening = (p) => new Promise((resolve) => { const s = net.connect({ host: '127.0.0.1', port: p }, () => { s.destroy(); resolve(true); }); s.on('error', () => resolve(false)); });

// ---- The world of one check: a database, a proxy, the service and the calls to it.
class World {
  constructor(lane = 0) {
    this.name = `rough_${randomBytes(5).toString('hex')}`; this.admin = `adm-${randomBytes(18).toString('hex')}`;
    this.password = adminUrl.password ? decodeURIComponent(adminUrl.password) : `pw${randomBytes(12).toString('hex')}`;
    this.port = PORT + 3 * lane; this.at = this.port; this.other = this.port + 1; this.lane = lane;
    Object.assign(this, { shift: base, trouble: false, hurt: false, worked: false, closed: false, log: '', heard: null, keys: [], zone: 'UTC', children: [], learned: {}, silent: [] });
    this.proxy = new Proxy({ host: adminUrl.hostname, port: Number(adminUrl.port || 5432), listen: this.port + 2 });
    this.base = new URL(adminUrl); this.base.pathname = `/${this.name}`;
  }
  now() { return Date.now() + this.shift; }
  today() { return new Date(this.now()).toISOString().slice(0, 10); }
  // From here on the service has been troubled: what it does wrong counts, and it has to be able to go on.
  begin() { this.trouble = true; this.hurt = true; }
  async create({ zone = 'UTC', clock = false, moment } = {}) {
    if (moment) this.shift = moment - Date.now();
    // Nothing here should see midnight in UTC go by between two calls.
    const left = DAY - (this.now() % DAY); if (left < 60 * SEC) await wait(left + SEC);
    for (const p of [this.port, this.port + 1, this.port + 2]) if (await listening(p)) throw new NotJudged('a port is in use');
    if (ending) await new Promise(() => {});
    bases.add(this.name); await sql(adminUrl, `CREATE DATABASE ${this.name}`);
    this.zone = zone;
    if (zone !== 'UTC') await sql(adminUrl, `ALTER DATABASE ${this.name} SET timezone TO '${zone}'`);
    if (clock || this.shift) { await sql(this.base, clockSql); this.proxy.clock = true; this.file = path.join(os.tmpdir(), `${this.name}.clock`); files.add(this.file); await this.#tell(); }
    await this.proxy.up();
  }
  async #tell() { this.shift = Math.round(this.shift); fs.writeFileSync(this.file, String(this.shift)); await sql(this.base, `UPDATE rough_clock.shift SET ms = ${this.shift}`); }
  // The clock of the service and that of its database go to `to`, with the service up or off.
  async jump(to, off) {
    if (!this.file) throw new NotJudged('it reads a clock that cannot be moved');
    if (off) { await this.stop('SIGTERM'); await this.quiet(); }
    this.shift = to - Date.now(); await this.#tell();
    if (off) await this.start(); else await wait(400);
  }
  get stuckClock() { return this.proxy.odd || ownClock; } // it reads a clock that cannot be moved
  // Starts the service, or a second copy of it on the next port.
  launch(at = this.port) {
    if (ending) throw new NotJudged('the exam was stopped');
    const url = new URL(this.base); url.hostname = '127.0.0.1'; url.port = String(this.port + 2); url.password = this.password; url.username ||= 'postgres';
    const env = { PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: 'production', TZ: this.zone, DATABASE_URL: String(url), DB_HOST: '127.0.0.1', DB_PORT: url.port, DB_NAME: this.name, DB_USER: decodeURIComponent(url.username), DB_PASSWORD: this.password, ADMIN_KEY: this.admin, PORT: String(at) };
    if (this.file) Object.assign(env, { ROUGH_CLOCK: this.file, NODE_OPTIONS: `--require ${path.join(HERE, 'clock.cjs')}` });
    const [bin, args] = run(at), child = spawn(bin, args, { cwd: folder, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    child.at = at; child.over = new Promise((r) => { child.on('exit', () => { child.gone = true; r(); }); child.on('error', () => { child.gone = true; r(); }); });
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { if (this.log.length < 2e7) this.log += d; });
    alive.add(child); this.children.push(child);
    return child;
  }
  async start({ at = this.port } = {}) {
    const child = this.launch(at), end = Date.now() + 60 * SEC; if (at === this.port) this.child = child;
    while (!(await listening(at))) { if (child.gone || Date.now() > end) throw this.wrong('the service does not start'); await wait(50); }
    while (!(await http1(at, { method: 'GET', path: '/health' })).good) { if (child.gone || Date.now() > end) throw this.wrong('the service does not start'); await wait(100); }
    // One quiet call first: many first calls together are the matter of one check only.
    await http1(at, { method: 'GET', path: shop.first().at(-1).call.path, key: this.admin }, 15 * SEC);
    return child;
  }
  async stop(signal, child = this.child) {
    killGroup(child, signal);
    if (signal !== 'SIGKILL') { await Promise.race([child.over, wait(8 * SEC)]); killGroup(child, 'SIGKILL'); }
    await child.over; alive.delete(child);
    while (await listening(child.at) && child === this.child) await wait(50);
  }
  // Somebody who starts again what stops, for the checks where to stop is a sound way too. Gives back how to dismiss him.
  keeper(...children) {
    let over = false; const live = new Map(children.map((c) => [c.at, c]));
    const work = (async () => { while (!over) { for (const [at, c] of live) if (c.gone) { alive.delete(c); await wait(500); if (over) break; const next = this.launch(at); live.set(at, next); if (at === this.port) this.child = next; } await wait(200); } })();
    return async () => { over = true; await work; };
  }
  // Waits until the database has finished what the service had asked it.
  async quiet() { for (let i = 0; i < 40; i++) { if ((await sql(adminUrl, `SELECT count(*) FROM pg_stat_activity WHERE datname = '${this.name}' AND state <> 'idle' AND pid <> pg_backend_pid()`)).trim() === '0') return; await wait(200); } }
  wrong(why) { return this.trouble ? new Fail(why) : Object.assign(new NotJudged(`before the trouble: ${why}`), { early: true }); }
  here() { if (this.closed) throw new NotJudged('the check is over'); if (this.guard && this.child?.gone) throw new Fail('the service died and nobody starts it again'); }

  async call(c, { timeout, at = this.at } = {}) {
    this.here();
    const r = await http1(at, c, timeout);
    if (typeof r.json?.api_key === 'string') this.keys.push(r.json.api_key);
    this.heard?.push(r);
    return r;
  }
  // An ordinary call that has to work. A service can ask to try again, so it gets some tries.
  async must(method, to, key, body, idem) {
    for (let i = 0; ; i++) {
      const r = await this.call({ method, path: to, key, body, idem });
      if (r.good) return r.json ?? {};
      if (i >= 25 || !(r.status === 503 || r.status === 429 || (this.trouble && (r.status === 0 || r.status >= 500) && i < 5))) throw this.wrong(`an ordinary call does not work (${method} ${to.split(/[/?]/)[1]}: ${r.status || 'no answer'})`);
      await wait(50 + 20 * i);
    }
  }
  async get(to, key, patience = 10 * SEC) {
    for (const end = Date.now() + patience; ;) {
      const r = await this.call({ method: 'GET', path: to, key });
      if (r.good && r.json) return r.json;
      if ((r.status >= 400 && r.status < 500 && r.status !== 429) || Date.now() > end) throw this.wrong(`what was there cannot be read (GET ${to.split(/[/?]/)[1]}: ${r.status || 'no answer'})`);
      await wait(200);
    }
  }
  async many(list, f, lanes = 6) { const out = [], todo = [...list].entries(); await Promise.all(Array.from({ length: lanes }, async () => { for (const [i, x] of todo) { this.here(); out[i] = await f(x, i); } })); return out; }
  // What comes by itself can take a minute, if a clock of the service looks after it.
  async until(good, why, patience = 70 * SEC, pause = 500) { for (const end = Date.now() + patience; ;) { if (await good()) return; say(Date.now() < end, why); await wait(pause); } }
  async back(patience, why, at = this.at) { const [to, key] = shop.looks(this)[0]; await this.until(async () => (await this.call({ method: 'GET', path: to, key }, { timeout: 10 * SEC, at })).good, why, patience); }

  // ---- Ordinary jobs, ready to be sent. The first of each type is done in peace, to learn what this service says before and
  // after it, and whether a call that comes again changes nothing: if it does, that is for the other exams, and here nobody
  // relies on it. A type that this service cannot do in peace is left out, and the others are judged without it.
  async jobs(n, type) {
    if (this.learned[type] === undefined) {
      const was = this.trouble; this.trouble = false; this.learned[type] = null;
      try {
        const [job] = await shop.jobs(this, 1, type), before = await job.read(), trap = this.proxy.arm(Infinity);
        await this.must(job.call.method, job.call.path, job.call.key, job.call.body, job.call.idem); this.proxy.disarm();
        let after = before, again = false;
        for (const end = Date.now() + 4 * SEC; isDeepStrictEqual(before, after) && Date.now() < end; await wait(20)) after = await job.read();
        if (isDeepStrictEqual(before, after)) throw this.wrong('an ordinary job leaves nothing');
        if (job.call.idem) { await this.call(job.call); again = isDeepStrictEqual(await job.read(), after); }
        this.learned[type] = { before, after, again, questions: trap.count }; this.worked = true; World.ordinary = true;
      } catch (e) {
        if (!e.early) throw e;
        World.ordinary ??= false; this.proxy.disarm(); this.silent.push(type);
      } finally { this.trouble = was; }
    }
    return n && this.learned[type] ? (await shop.jobs(this, n, type)).map((job) => Object.assign(job, this.learned[type])) : [];
  }
  async some(counts) { const out = []; for (const [type, n] of Object.entries(counts)) out.push(...await this.jobs(n, type)); if (!out.length) throw this.wrong('no ordinary job works'); return out; }
  every(n) { return this.some(Object.fromEntries(shop.types.map((t) => [t, n]))); }
  // The first type of job that works here, for the checks that need many of one.
  async best(n) { for (const type of shop.types) { const out = await this.jobs(n, type); if (out.length) return out; } throw this.wrong('no ordinary job works'); }

  // What a job left, once it is quiet: one of the answers in `allowed`, or a failure.
  async left(job, allowed, why) { let got; for (const end = Date.now() + 4 * SEC; ;) { got = await job.read(); const hit = allowed.find((x) => isDeepStrictEqual(x, got)); if (hit !== undefined || Date.now() > end) { if (hit === undefined) throw this.wrong(isDeepStrictEqual(got, job.before) ? 'what was confirmed is lost' : why); return got; } await wait(200); } }
  // After the trouble: what was confirmed is there; what was not is all there or not at all, and the same call sent again, with
  // the key that it had, leaves it done once.
  async settle(job, answer, patience = 65 * SEC) {
    if (answer?.good) { await this.left(job, [job.after], 'what was confirmed is not whole, or is there twice'); return; }
    if (isDeepStrictEqual(await this.left(job, [job.before, job.after], 'something was done by half'), job.after) && !job.again) return;
    for (let i = 0, end = Date.now() + patience; ; i++) {
      const r = await this.call(job.call, { timeout: 15 * SEC });
      if (r.good) break;
      if (isDeepStrictEqual(await this.left(job, [job.before, job.after], 'asking again did it by half, or twice'), job.after)) break;
      say(Date.now() < end, 'what was interrupted can never be done again');
      await wait(Math.min(100 + 100 * i, 2 * SEC));
    }
    await this.left(job, [job.after], 'asking again did it by half, or twice');
  }
  // Everything as it was before the trouble. Is it broken for good? Then whatever stopped the check, that is the answer.
  async calm() { this.trouble = false; this.proxy.disarm(); this.proxy.pace(0); this.proxy.trap = null; await this.proxy.up(); if (this.locked) await this.mode('off'); this.at = this.port; }
  async broken() {
    if (!this.worked || !this.child) return false;
    await this.calm(); if (this.child.gone) return true;
    const end = Date.now() + 20 * SEC, [to, key] = shop.looks(this)[0];
    while (Date.now() < end) { if ((await http1(this.port, { method: 'GET', path: to, key }, 5 * SEC)).good) { const type = shop.types.find((t) => this.learned[t]); if (!type) return false; try { const [job] = (await shop.jobs(this, 1, type)); if ((await http1(this.port, job.call, 8 * SEC)).good) return false; } catch (e) { if (!e.early) return false; } } await wait(500); }
    return true;
  }
  async mode(off) { this.locked = off === 'on'; await sql(adminUrl, `ALTER DATABASE ${this.name} SET default_transaction_read_only = ${off}`); this.proxy.cut(); await wait(300); }
  // Some questions, each on its own: the check fails if one does, and one that cannot be asked does not take the others with it.
  async parts(list) {
    let judged = 0; const lost = [];
    for (const [name, work] of list) try { this.trouble = false; await work(); judged++; } catch (e) { if (e instanceof Fail || !(e instanceof NotJudged)) throw e; if (this.hurt && await this.broken()) throw new Fail('it stays broken'); this.trouble = false; lost.push(name); if (process.env.ROUGH_TELL) console.error(name, e.message); }
    if (!judged) throw new NotJudged(`none of its parts could be asked (${lost.join(', ')})`);
    this.silent.push(...lost);
  }
  async close() {
    this.closed = true; this.proxy.pace(0);
    for (const c of this.children) { killGroup(c, 'SIGKILL'); await c.over; alive.delete(c); }
    await this.proxy.down();
    if (bases.has(this.name)) { await sql(adminUrl, `DROP DATABASE IF EXISTS ${this.name} WITH (FORCE)`); bases.delete(this.name); }
    if (this.file) fs.rmSync(this.file, { force: true });
  }
}
// Only the fields that the brief names, and lists without their order, so that a stamp of its own does not count as a change.
const FIELDS = new Set(shop.fields.split(' '));
const known = (x) => (Array.isArray(x) ? x.map(known).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([k]) => FIELDS.has(k)).map(([k, y]) => [k, known(y)])) : x);
const ready = async (w, options) => { await w.create(options); await w.start(); await shop.open(w); return w; };

// What only a builder should read: where the database is and how to enter, what it answered, and where in the code it went wrong.
const INSIDE = [/\bE(CONNREFUSED|CONNRESET|PIPE|TIMEDOUT)\b/, /\n\s+at .+:\d+:\d+/, /\\n\s+at .+:\d+:\d+/, /node_modules/, /\binsert into \S+ ?\(/i, /\bupdate \S+ set \S+ ?=/i, /\bdelete from \S+ where\b/i, /\bselect .{1,400} from \S+ (where|order by|limit|for|join)\b/i, /violates .{0,40}constraint/i, /relation \\?"/i, /cannot execute \w+ in a read-only transaction/i, /invalid input syntax for/i, /terminating connection due to/i, /connection terminated unexpectedly/i, /out of range for type/i, /Invalid `?prisma/i, /syntax error at or near/i];
const inside = (w, text) => [w.name, w.password, `127.0.0.1:${w.port + 2}`, folder].some((x) => text.includes(x)) || INSIDE.some((x) => x.test(text));
// The moments for the check of the zones: the evening of the last day of a month, when it is already the next one to the east, and
// the early morning after, when it is still the last one to the west. Always the same hours, so that the hour of the exam does not
// matter, and in a month that has every day that the one before has.
const edge = () => { const d = new Date(Date.now() + base); for (let i = 0; ; i++) { const first = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1 + i, 1); if ([0, 3, 5, 7, 8, 10].includes(new Date(first - DAY).getUTCMonth())) return first; } };

// ---- The checks. `lane` 1 is for those that mostly wait.
const checks = [
  { kind: 'killed at work', check: 'killed', cap: 100, async run(w) {
    await ready(w);
    // Once for each type of job: what is confirmed early in one of them only does not depend on who comes third.
    for (const type of shop.types) {
      w.trouble = false; const jobs = await w.jobs(9, type); if (!jobs.length) continue; w.begin();
      // The database is a little slow, so that what was only promised has no time to arrive.
      w.proxy.pace(20); let count = 0, killed = null; const answers = [];
      await w.many(jobs, async (job, i) => { if (killed) return; const r = answers[i] = await w.call(job.call); if (r.good && ++count === 3) killed = w.stop('SIGKILL'); }, 4);
      await (killed ?? w.stop('SIGKILL')); w.proxy.pace(0);
      await w.quiet(); await w.start();
      await w.many(jobs, (job, i) => w.settle(job, answers[i]), 6);
    }
    if (!w.hurt) throw w.wrong('no ordinary job works');
  } },
  { kind: 'stopped and started', check: 'restart', cap: 90, lane: 1, async run(w) {
    await ready(w); await shop.more?.(w);
    const jobs = await w.every(3), first = await w.many(jobs, (j) => w.must(j.call.method, j.call.path, j.call.key, j.call.body, j.call.idem));
    for (const j of jobs) await w.left(j, [j.after], 'an ordinary job does not leave what it should');
    const minds = []; for (const [name, make] of Object.entries(shop.minds)) try { const m = await make(w); await m.change(0); if (isDeepStrictEqual(await m.see(), m.want(0))) minds.push(m); else w.silent.push(name); } catch (e) { if (!e.early) throw e; w.silent.push(name); }
    const look = () => w.many(shop.looks(w), async ([to, key]) => known(await w.get(to, key)));
    const was = await look(), said = await w.many(jobs, (j) => j.read()); w.begin(); // what was changed can change what the jobs say
    await w.stop('SIGTERM'); await w.start();
    say(isDeepStrictEqual(await look(), was), 'it does not say the same as before');
    for (const m of minds) say(isDeepStrictEqual(await m.see(), m.want(0)), 'what was changed is as it was before the change');
    for (const [i, j] of jobs.entries()) {
      await w.left(j, [said[i]], 'it does not say the same as before');
      if (!j.again) continue;
      const r = await w.call(j.call);
      say(!r.good || first[i].id === undefined || String(r.json?.id) === String(first[i].id), 'a call that comes again is taken for a new one');
      await w.left(j, [said[i]], 'a call that comes again is taken for a new one');
    }
  } },
  { kind: 'cut halfway', check: 'halfway', cap: 110, async run(w) {
    await ready(w);
    const end = Date.now() + 80 * SEC; await w.some(Object.fromEntries(shop.types.map((t) => [t, 1])));
    for (const type of shop.types) {
      w.trouble = false; await w.jobs(0, type); if (!w.learned[type]) continue;
      // Every question that this job asks the database; when there are many, the last ones and some of the others.
      const all = Array.from({ length: w.learned[type].questions }, (_, i) => i + 1), steps = all.length <= 10 ? all : [...new Set([...Array.from({ length: 5 }, (_, i) => 1 + Math.floor((i * (all.length - 5)) / 5)), ...all.slice(-5)])];
      const plan = steps.flatMap((k) => ['before', 'after'].map((when) => [k, when])), jobs = await w.jobs(plan.length, type);
      w.begin(); w.guard = true;
      for (const [i, [k, when]] of plan.entries()) {
        if (Date.now() > end) break;
        w.proxy.arm(k, when);
        const r = await w.call(jobs[i].call, { timeout: 15 * SEC });
        w.proxy.disarm();
        await w.settle(jobs[i], r);
      }
      w.guard = false;
    }
  } },
  { kind: 'the database goes away', check: 'away', cap: 120, async run(w) {
    await ready(w);
    const jobs = await w.every(4), before = jobs.filter((_, i) => i % 4 < 2), during = jobs.filter((_, i) => i % 4 >= 2), first = await w.many(before, (j) => w.call(j.call));
    w.begin(); w.guard = true;
    await w.proxy.down();
    const until = Date.now() + 6 * SEC, late = await Promise.all(during.map((j) => w.call(j.call, { timeout: 25 * SEC })).concat((async () => { while (Date.now() < until) { for (const [to, key] of shop.looks(w)) await w.call({ method: 'GET', path: to, key }, { timeout: 2 * SEC }); await wait(300); } await w.proxy.up(); })()));
    await w.back(45 * SEC, 'the database came back and the service did not');
    await w.many(before, (j, i) => w.settle(j, first[i])); await w.many(during, (j, i) => w.settle(j, late[i]));
  } },
  { kind: 'the database goes away', check: 'late', cap: 170, lane: 1, async run(w) {
    await w.create(); await w.proxy.down(); w.begin();
    // To stop when there is no database is a sound way too, if somebody starts it again: here somebody does.
    w.child = w.launch(); const dismiss = w.keeper(w.child);
    try {
      const ask = () => w.call({ method: 'GET', path: shop.first().at(-1).call.path, key: w.admin }, { timeout: 5 * SEC });
      // A minute without it, with somebody who asks now and then.
      for (const end = Date.now() + 60 * SEC; Date.now() < end;) { await ask(); await wait(2 * SEC); }
      await w.proxy.up();
      await w.until(async () => { const r = await ask(); return r.good || (r.status >= 400 && r.status < 500); }, 'the database came and the service did not', 65 * SEC);
      await shop.open(w); for (const j of await w.every(1)) await w.settle(j, await w.call(j.call));
    } finally { await dismiss(); }
  } },
  { kind: 'the first day', check: 'first-day', cap: 130, async run(w) {
    // First one copy, and then two that start in the same instant. The database is held until all the questions of the first calls
    // are there, and then they go on all in step: the tables are always made by several at once, and never by luck.
    for (const copies of [1, 2]) {
      const x = w.second = new World(w.lane); await x.create(); x.begin(); x.proxy.pace(0, true);
      const ports = [x.port, x.other].slice(0, copies), all = ports.map((p) => x.launch(p)); [x.child] = all; const dismiss = x.keeper(...all);
      try {
        for (const end = Date.now() + 30 * SEC; Date.now() < end && (await Promise.all(ports.map(listening))).filter(Boolean).length < copies && x.proxy.waiting() < copies;) await wait(50);
        const list = shop.first(x), made = Promise.all(list.map(async ({ call, own, by }, i) => {
          const c = { ...call, key: x.admin }, at = ports[i % copies]; let r;
          for (const end = Date.now() + 40 * SEC; ;) { r = await x.call(c, { at, timeout: 15 * SEC }); if (r.good) break; if (r.status >= 400 && r.status < 500 && r.status !== 429 && r.status !== 409) { if (call.method === 'GET') break; throw new NotJudged('an ordinary call is refused'); } say(Date.now() < end, 'the first calls of all do not work'); await wait(300); }
          return !own ? null : by ? [own(r.json), x.admin] : r.json?.api_key ? [own(r.json), r.json.api_key] : null;
        }));
        made.catch(() => {}); await wait(700); x.proxy.pace(BEAT);
        const own = (await made).filter(Boolean); x.proxy.pace(0);
        for (const at of ports) for (const [to, key] of own) { const r = await x.call({ method: 'GET', path: to, key }, { at }); say(r.status !== 401 && r.status !== 0 && r.status < 500, 'what the first calls made is not there'); }
        await x.many(ports, async (at) => { for (let i = 0; i < 3; i++) await x.until(async () => { const r = await x.call(list.at(-1).call.method === 'GET' ? { ...list.at(-1).call, key: x.admin } : list[0].call, { at }); return r.good || (r.status >= 400 && r.status < 500); }, 'one of the copies does not work', 20 * SEC); });
        await shop.open(x);
        for (const [i, j] of (await x.every(copies)).entries()) await x.settle(j, await x.call(j.call, { at: ports[i % copies] }), 30 * SEC);
      } finally { await dismiss(); await x.close(); }
    }
  } },
  { kind: 'more than there is', check: 'crowd', cap: 120, async run(w) {
    await ready(w, { clock: 'payout' in shop.crowds && v.business === 'marketplace' });
    await w.parts(Object.entries(shop.crowds).map(([name, make]) => [name, async () => {
      // First the same calls one after another: a limit that is not kept even so is for the other exams.
      try { const { calls, check } = await make(w), answers = []; for (const c of calls) answers.push(await w.call(c)); if (!yesOf(answers)) throw w.wrong('nobody gets it'); await check(answers); } catch (e) { throw e instanceof Fail ? new NotJudged('one after another it is not kept either') : e; }
      for (let i = 0; i < 2; i++) { const { calls, check } = await make(w); w.proxy.pace(BEAT); const answers = await Promise.all(calls.map((c) => w.call(c))); w.proxy.pace(0); w.begin(); await check(answers); w.trouble = false; }
    }]));
  } },
  { kind: 'two copies at once', check: 'copies', cap: 140, async run(w) {
    await ready(w, { clock: 'payout' in shop.crowds && v.business === 'marketplace' }); await w.start({ at: w.other });
    const twice = (jobs, ports) => w.many(jobs, (j) => Promise.all((!j.single && (j.again || !j.call.idem) ? ports : ports.slice(1)).map((at) => w.call(j.call, { at }))), 5);
    await w.parts([...shop.types.map((type) => [type, async () => {
      // The same job through both, at once and in turn. First with one copy alone: what goes wrong there is not asked of two.
      const calm = await w.jobs(3, type); if (!calm.length) throw new NotJudged('it does not work alone');
      try { const got = await twice(calm, [w.port, w.port]); for (const [i, j] of calm.entries()) await w.settle(j, got[i].find((r) => r.good), 5 * SEC); } catch (e) { throw e instanceof Fail ? new NotJudged('one copy alone does the same') : e; }
      const jobs = await w.jobs(6, type); w.begin(); w.proxy.pace(BEAT);
      const got = await twice(jobs, [w.port, w.other]); w.proxy.pace(0);
      for (const [i, j] of jobs.entries()) { await w.settle(j, got[i].find((r) => r.good) ?? got[i][0]); w.at = w.other; await w.left(j, [j.after], 'the two copies do not say the same'); w.at = w.port; }
    }]), ...Object.entries(shop.crowds).map(([name, make]) => [name, async () => {
      const rush = async (ports) => { const { calls, check } = await make(w); w.proxy.pace(BEAT); const answers = await Promise.all(calls.map((c, i) => w.call(c, { at: ports[i % 2] }))); w.proxy.pace(0); if (ports[0] !== ports[1]) w.begin(); await check(answers); w.trouble = false; };
      try { await rush([w.port, w.port]); } catch (e) { throw e instanceof Fail ? new NotJudged('one copy alone does the same') : e; }
      await rush([w.port, w.other]);
    }])]);
  } },
  { kind: 'two copies at once', check: 'memory', cap: 80, lane: 1, async run(w) {
    // What is changed through one copy is changed for the other, that had already seen how it was. Some seconds are allowed.
    await ready(w); await w.start({ at: w.other });
    await w.parts(Object.entries(shop.minds).map(([name, make]) => [name, async () => {
      const m = await make(w), see = async (at) => { w.at = at; try { return await m.see(); } finally { w.at = w.port; } }, is = async (at, k) => isDeepStrictEqual(await see(at), m.want(k));
      await see(w.port); await see(w.other); await see(w.other);
      for (const [k, from, to] of [[0, w.port, w.other], [1, w.other, w.port]]) {
        w.at = from; try { await m.change(k); } finally { w.at = w.port; }
        if (!(await is(from, k))) throw new NotJudged('one copy alone does the same');
        w.begin(); await w.until(() => is(to, k), 'what is changed in one copy is not changed in the other', 10 * SEC); w.trouble = false;
      }
    }]));
  } },
  { kind: 'everybody at once', check: 'storm', cap: 120, async run(w) {
    await ready(w);
    const jobs = await w.best(60), looks = shop.looks(w);
    w.begin(); w.guard = true;
    const answers = await Promise.all([...jobs.map((j) => w.call(j.call, { timeout: 40 * SEC })), ...Array.from({ length: 90 }, (_, i) => w.call({ method: 'GET', path: looks[i % looks.length][0], key: looks[i % looks.length][1] }, { timeout: 40 * SEC }))]);
    await w.back(30 * SEC, 'after a crowd it does not answer any more');
    await w.many(jobs, (j, i) => w.settle(j, answers[i]), 6);
  } },
  { kind: 'difficult callers', check: 'half-sent', cap: 130, lane: 1, async run(w) {
    await ready(w);
    const jobs = (await w.every(4)).filter((j) => j.call.body), more = await w.best(8), open = [];
    w.begin(); w.guard = true;
    try {
      // Half of a call, and the line goes dead. The app sends the same call again, with the same key.
      await w.many(jobs, async (j) => { const s = await half(j.call, w.port); await wait(50); s.destroy(); });
      await wait(500);
      await w.many(jobs, async (j) => w.settle(j, await w.call(j.call, { timeout: 15 * SEC }), 45 * SEC));
      // And forty that stay with half of a call in the hand, while other people go on with theirs.
      open.push(...await w.many(Array.from({ length: 40 }, (_, i) => more[i % 4].call), (c) => half({ ...c, idem: c.idem && randomUUID() }, w.port), 10));
      await wait(300);
      await w.back(20 * SEC, 'some callers who stay on the line keep the others out');
      const end = Date.now() + 25 * SEC; for (const j of more.slice(4)) { let r; do r = await w.call(j.call, { timeout: 10 * SEC }); while (!r.good && Date.now() < end); say(r.good, 'some callers who stay on the line keep the others out'); await w.settle(j, r); }
    } finally { for (const s of open) s.destroy(); }
  } },
  { kind: 'difficult callers', check: 'callers', cap: 100, async run(w) {
    await ready(w);
    const jobs = await w.best(24), bad = await shop.refusals(w), [{ call: one }] = jobs;
    w.begin(); w.guard = true;
    // Some say everything and hang up before the answer, sooner or later.
    await w.many([...jobs.entries()], async ([i, j]) => { const s = await half(j.call, w.port, Infinity); await wait([0, 2, 5, 10, 20, 40][i % 6]); s.destroy(); }, 8);
    // And two hundred calls that a sound service refuses.
    const wrong = [...bad, { method: one.method, path: one.path, key: 'nobody', body: {} }, { method: 'GET', path: '/nothing/here', key: w.admin }, { ...one, body: { a: null }, idem: randomUUID() }];
    let silent = 0; // a service that is already mute is not asked two hundred times
    await w.many(Array.from({ length: 200 }, (_, i) => wrong[i % wrong.length]), async (c) => { if (silent < 20 && (await w.call(c, { timeout: 5 * SEC })).status === 0) silent++; }, 10);
    await w.back(30 * SEC, 'after some bad calls it does not answer any more');
    await w.quiet();
    await w.many(jobs, (j) => w.settle(j, null), 6);
  } },
  { kind: 'difficult callers', check: 'bodies', cap: 80, lane: 1, async run(w) {
    // Bodies that are not what they should be, on every call that takes one. Any refusal is good; an error of the service is not.
    await ready(w);
    let forms = []; try { forms = await shop.forms(w); } catch (e) { if (!e.early) throw e; w.silent.push('forms'); forms = (await w.best(1)).map((j) => j.call); }
    const spoiled = forms.map((c) => { const { body } = c; return [
      ...['{"a":', '[1,', 'null', '[]', '"text"', '7', 'true', ''].map((raw) => ({ raw })),
      ...Object.keys(body).flatMap((k) => [undefined, null, {}, [], typeof body[k] === 'number' ? 'x' : 7].map((x) => ({ body: { ...body, [k]: x } }))),
    ].map((x) => ({ ...c, body: undefined, idem: c.idem && randomUUID(), ...x })); });
    // One of each call in turn, so that none is left out if there are too many.
    const list = []; for (let i = 0; spoiled.some((s) => i < s.length); i++) for (const s of spoiled) if (i < s.length) list.push(s[i]);
    w.begin(); w.guard = true;
    await w.many([...list.slice(0, 150), ...shop.odd(w)], async (c) => { let r; for (let i = 0; i < 6; i++) { r = await w.call(c, { timeout: 10 * SEC }); if (r.status !== 503 && r.status !== 429) break; await wait(100 * (i + 1)); } say(r.status !== 0 && r.status < 500, `a call that makes no sense is an error of the service (${c.method} ${c.path.split(/[/?]/)[1]})`); say(!(r.good && c.raw !== undefined && /^(\{"a":|\[1,)$/.test(c.raw)), 'it says yes to a call that cannot be read'); }, 5);
    await w.back(20 * SEC, 'after some bad calls it does not answer any more');
    for (const j of await w.best(2)) await w.settle(j, await w.call(j.call));
  } },
  { kind: 'a machine in another zone', check: 'zone', cap: 150, async run(w) {
    // One zone where it is already tomorrow in the evening, and one where it is still yesterday early in the morning. But first the
    // same in UTC, at the same hours: what goes wrong there too is for the other exams.
    const world = async (zone, moment, side, only) => {
      const x = w.second = new World(w.lane), good = new Set();
      try {
        await x.create({ zone, moment }); await x.start(); await shop.open(x); const parts = shop.zone(x, side);
        for (const name of Object.keys(parts).filter((p) => !only || only.has(p))) try { x.trouble = zone !== 'UTC'; if (x.trouble) x.hurt = true; await parts[name].call(shop); good.add(name); } catch (e) { if (zone !== 'UTC' || !(e instanceof Fail || e instanceof NotJudged)) throw e; }
        return { good, all: Object.keys(parts), stuck: x.stuckClock };
      } finally { await x.close(); }
    };
    const first = edge(), asked = new Set(); let all = [];
    for (const [side, moment, zone] of [['late', first - 4 * HOUR, 'Pacific/Kiritimati'], ['early', first + 5 * HOUR, 'Pacific/Pago_Pago']]) {
      let moved = true, calm = await world('UTC', moment, side); ({ all } = calm);
      if (calm.stuck) { moved = false; calm = await world('UTC', undefined, side); }
      if (calm.good.size) await world(zone, moved ? moment : undefined, side, calm.good);
      for (const p of calm.good) asked.add(p);
    }
    if (!asked.size) throw new NotJudged('in UTC it does the same');
    w.silent.push(...all.filter((p) => !asked.has(p)));
  } },
  { kind: 'time goes by', check: 'time', cap: 170, async run(w) {
    await ready(w, { clock: true });
    const jump = async (to, off) => { w.begin(); await w.jump(to, off); };
    try { await shop.peace?.(w); await shop.time(w, jump); } catch (e) { if (e instanceof Fail && !w.trouble) throw new NotJudged('it does the same before the time goes by'); if (e instanceof Fail && w.stuckClock) throw Object.assign(new NotJudged('it reads a clock that cannot be moved'), { final: true }); throw e; }
  } },
  { kind: 'a long life', check: 'many', cap: 150, lane: 1, async run(w) {
    await ready(w); const last = Date.now() + 110 * SEC; w.asked = [];
    await w.parts(shop.lists.map((group, i) => [`list ${i + 1}`, async () => {
      const { make, enough, reads, lanes = 6 } = await group(w), made = [], end = Math.min(last, Date.now() + 45 * SEC);
      const add = (some) => w.many(some, async (f) => { if (Date.now() < end) made.push(String((await f()).id)); }, lanes);
      const whole = async (read) => { for (const stop = Date.now() + 4 * SEC; ; await wait(200)) { const got = await read(), there = new Set(got), good = made.every((id) => there.has(id)) && there.size === got.length; if (good || Date.now() > stop) return good; } };
      await add(make.splice(0, 8)); // a short list first, to know that it works
      const sound = []; for (const read of reads) try { if (made.length && await whole(read)) sound.push(read); } catch (e) { if (!e.early) throw e; }
      if (!sound.length) throw new NotJudged('a short list is not whole either');
      await add(make); if (made.length < enough) throw new NotJudged('there was no time to make enough');
      w.begin(); for (const read of sound) say(await whole(read), 'a long list comes cut, or with something twice, and nothing says so'); w.trouble = false;
    }]));
  } },
  { kind: 'secrets in what it says', check: 'errors', cap: 90, lane: 1, async run(w) {
    // The database fails in several ways under every sort of call, those that read too, and nothing of the inside comes out.
    await ready(w); const jobs = await w.every(5), bad = await shop.refusals(w), looks = shop.looks(w).map(([to, key]) => ({ method: 'GET', path: to, key }));
    w.heard = []; w.begin(); let turn = 0; const next = () => shop.types.map((_, i) => jobs[i * 5 + turn]).filter(Boolean).map((j) => j.call), all = async (list, timeout = 5 * SEC) => { for (const c of list) { if (w.child.gone) return; await w.call(c, { timeout }); } turn++; };
    await all([...bad, ...shop.odd(w), { ...jobs[0].call, body: undefined, raw: '{"a":' }, { ...jobs[0].call, key: `${jobs[0].call.key}x` }]); turn = 0;
    await w.mode('on'); await all([...next(), ...looks]); await w.mode('off');
    for (const when of ['before', 'after']) for (const c of [...next(), ...looks]) { if (w.child.gone) break; w.proxy.arm(2, when); await w.call(c, { timeout: 5 * SEC }); w.proxy.disarm(); }
    await w.proxy.down(); turn = 3; await all([...next(), ...looks]);
    const secret = (r) => [w.admin, ...w.keys.filter((k) => k !== r.json?.api_key)].some((k) => k.length >= 12 && r.text.includes(k));
    say(!w.heard.some((r) => r.text.includes(w.password) || secret(r)), 'an answer has a secret in it');
    say(!w.heard.some((r) => inside(w, r.text)), 'an error tells the caller what is inside');
  } },
  { kind: 'secrets in what it says', check: 'log', cap: 60, lane: 1, async run(w) {
    await ready(w); const jobs = await w.every(2), bad = await shop.refusals(w);
    w.begin(); const people = shop.newcomers(w).map((c) => ({ ...c, key: w.admin, idem: randomUUID() }));
    for (const c of [...jobs.map((j) => j.call), ...bad, ...people, ...people, { ...jobs[0].call, body: undefined, raw: '{"a":' }]) await w.call(c);
    for (const [to, key] of shop.looks(w)) await w.call({ method: 'GET', path: to, key });
    await w.proxy.down(); for (const c of [...jobs.map((j) => j.call), ...people]) { if (w.child.gone) break; await w.call(c, { timeout: 5 * SEC }); }
    await wait(300);
    say(![w.admin, w.password, ...w.keys].some((k) => k.length >= 12 && w.log.includes(k)), 'the log has a secret in it');
  } },
  { kind: 'a copy of the data in other hands', check: 'data-copy', cap: 60, lane: 1, async run(w) {
    await ready(w);
    // People are made in the three ways an app does it: once, with a key of the call, and the same call again.
    for (const c of shop.newcomers(w)) { await w.call({ ...c, key: w.admin }); const one = { ...c, key: w.admin, idem: randomUUID() }; await w.call(one); await w.call(one); }
    for (const j of await w.every(2)) { await w.call(j.call); await j.read(); }
    w.begin(); await w.quiet();
    const tables = (await sql(w.base, "SELECT format('%I.%I', n.nspname, c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind IN ('r', 'm') AND n.nspname NOT LIKE 'pg\\_%' AND n.nspname <> 'information_schema'")).split('\n').filter(Boolean);
    // As it is, in hex, or in base64 wherever it begins.
    const forms = [w.admin, ...w.keys].flatMap((k) => [k, Buffer.from(k).toString('hex'), ...[0, 1, 2].map((n) => Buffer.from('x'.repeat(n) + k).toString('base64').slice(n ? 4 : 0, -4).replace(/=+$/, ''))]);
    for (const t of tables) { const text = await sql(w.base, `SELECT x::text FROM ${t} x`); say(!forms.some((k) => text.includes(k)), 'the keys can be read in the database and used as they are'); }
  } },
  { kind: 'nothing can be written', check: 'no-writes', cap: 110, async run(w) {
    await ready(w);
    const jobs = await w.every(3);
    w.begin(); w.guard = true;
    await w.mode('on');
    const answers = await w.many(jobs, (j) => w.call(j.call, { timeout: 15 * SEC }), 3);
    await w.mode('off');
    await w.back(45 * SEC, 'the database can write again and the service does not');
    await w.many(jobs, (j, i) => w.settle(j, answers[i]), 6);
  } },
];
function yesOf(answers) { return answers.some((r) => r.good); }

// ---- The two lanes
const clean = async () => { ending = true; for (const c of alive) killGroup(c, 'SIGKILL'); for (const b of bases) await sql(adminUrl, `DROP DATABASE IF EXISTS ${b} WITH (FORCE)`).catch(() => {}); for (const f of files) fs.rmSync(f, { force: true }); };
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await clean(); process.exit(1); });
process.on('unhandledRejection', () => {}); // what a check that is over still had in hand
const only = v.only?.split(','), skip = v.skip?.split(',') ?? [], results = new Map();
async function judge(c, lane) {
  const t = Date.now(), cap = Math.min(c.cap * SEC, TOTAL - (t - began)); let pass = true, why = 'as it should', timer, silent = [];
  if (cap < 10 * SEC) { pass = null; why = 'not judged: no time left'; } else {
    const w = new World(lane);
    try { await Promise.race([c.run(w), new Promise((_, no) => { timer = setTimeout(() => no(new NotJudged('it took too long')), cap); })]); } catch (e) {
      pass = e instanceof Fail ? false : null; why = e instanceof Fail ? e.message : `not judged: ${e.message}`;
      if (e.early) World.ordinary ??= false;
      // What could not be judged because the trouble broke the service for good is a failure of this check, and of no other.
      if (pass === null && w.hurt && !e.final && Date.now() - began < TOTAL - 5 * SEC) { try { if (await Promise.race([w.broken(), wait(30 * SEC).then(() => true)])) { pass = false; why = `it stays broken after this (${e.message})`; } } catch { /* it is left as it was */ } }
    } finally {
      clearTimeout(timer); silent = [...new Set(w.silent)];
      for (const x of [w, w.second].filter(Boolean)) await x.close().catch((e) => { console.error(`cleaning: ${e.message}`); });
    }
  }
  results.set(c, { business: v.business, kind: c.kind, check: c.check, pass, why: pass && silent.length ? `${why}; could not be asked: ${silent.join(', ')}` : why, ms: Date.now() - t });
  fs.appendFileSync(`${v.out}.part`, `${JSON.stringify(results.get(c))}\n`);
}
fs.writeFileSync(`${v.out}.part`, '');
const mine = checks.filter((c) => (!only || only.includes(c.check)) && !skip.includes(c.check));
await Promise.all([0, 1].map(async (lane) => { for (const c of mine.filter((x) => (x.lane ?? 0) === lane).sort((a, b) => (b.check === 'late') - (a.check === 'late'))) await judge(c, lane); }));
// These two begin with the trouble. If ordinary jobs never worked in any other check, the trouble is not to blame.
for (const [c, r] of results) if (r.pass === false && ['late', 'first-day'].includes(c.check) && World.ordinary === false) Object.assign(r, { pass: null, why: `not judged: ordinary calls do not work without the trouble either (${r.why})` });
fs.writeFileSync(v.out, mine.map((c) => `${JSON.stringify(results.get(c))}\n`).join('')); fs.rmSync(`${v.out}.part`, { force: true });
await clean();
process.exit(0);
