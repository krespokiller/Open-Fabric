// The rough exam: what happens to a service in use. kinds.md says what each kind is and why it is fair.
//   node rough.mjs --service FOLDER --business NAME --port PORT --pg-admin-url URL --out FILE [--only a,b] [--today TIME]
// FOLDER is a copy of a built Next.js project, or any folder whose package.json has a `start` command that listens on PORT.
// It uses PORT (the service), PORT+1 (a second copy of it) and PORT+2 (a proxy of its own before the database). Each check has
// a database and a process of its own, and both go away at the end. One line of JSON for each check in FILE: business, kind,
// check, pass (true, false, or null when it could not be judged, which is not a failure), why, ms.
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
const { values: v } = parseArgs({ options: { service: { type: 'string' }, business: { type: 'string' }, port: { type: 'string', default: '18300' }, 'pg-admin-url': { type: 'string' }, out: { type: 'string' }, only: { type: 'string' }, today: { type: 'string' } } });
const folder = path.resolve(v.service ?? '.'), port = Number(v.port), shop = shops[v.business], adminUrl = new URL(v['pg-admin-url'] ?? 'missing:');
if (!shop || !v.service || !v.out || !Number.isInteger(port) || port <= 8080 && port + 2 >= 8080) { console.error('usage: node rough.mjs --service FOLDER --business NAME --port PORT --pg-admin-url URL --out FILE'); process.exit(2); }
const base = v.today ? Date.parse(v.today) - Date.now() : 0;
const SEC = 1000, DAY = 86400 * SEC, TOTAL = 345 * SEC, began = Date.now();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
class NotJudged extends Error {}

const sql = (url, text) => new Promise((resolve, reject) => execFile('psql', [String(url), '-XAtq', '-v', 'ON_ERROR_STOP=1', '-c', text], { maxBuffer: 1 << 29, timeout: 60 * SEC }, (e, out, err) => (e ? reject(new Error(`psql: ${err.trim().split('\n')[0]}`)) : resolve(out))));
const alive = new Set(), bases = new Set();
const killGroup = (child, signal) => { try { process.kill(-child.pid, signal); } catch { /* it is gone */ } };
const command = () => {
  if (fs.existsSync(path.join(folder, 'node_modules/next/dist/bin/next'))) return (p) => [process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(p)]];
  const { scripts, dependencies } = JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8'));
  if (dependencies?.next) return (p) => ['npx', ['next', 'start', '-p', String(p)]];
  return () => ['sh', ['-c', `exec ${scripts.start}`]];
};
const run = command();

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
const listening = (p) => new Promise((resolve) => { const s = net.connect({ host: '127.0.0.1', port: p }, () => { s.destroy(); resolve(true); }); s.on('error', () => resolve(false)); });

// ---- The world of one check: a database, a proxy, the service and the calls to it.
class World {
  constructor() {
    this.name = `rough_${randomBytes(5).toString('hex')}`; this.admin = `adm-${randomBytes(18).toString('hex')}`;
    this.password = adminUrl.password ? decodeURIComponent(adminUrl.password) : `pw${randomBytes(12).toString('hex')}`;
    this.at = port; this.shift = base; this.trouble = false; this.closed = false; this.log = ''; this.heard = null; this.keys = []; this.zone = 'UTC'; this.children = [];
    this.proxy = new Proxy({ host: adminUrl.hostname, port: Number(adminUrl.port || 5432), listen: port + 2 });
    this.base = new URL(adminUrl); this.base.pathname = `/${this.name}`;
  }
  now() { return Date.now() + this.shift; }
  today() { return new Date(this.now()).toISOString().slice(0, 10); }
  async create({ zone = 'UTC', clock = false } = {}) {
    // Nothing here should see midnight in UTC go by between two calls.
    const left = DAY - (this.now() % DAY); if (left < 60 * SEC) await wait(left + SEC);
    if (await listening(port) || await listening(port + 1) || await listening(port + 2)) throw new NotJudged('a port is in use');
    await sql(adminUrl, `CREATE DATABASE ${this.name}`); bases.add(this.name);
    this.zone = zone;
    if (zone !== 'UTC') await sql(adminUrl, `ALTER DATABASE ${this.name} SET timezone TO '${zone}'`);
    if (clock || base) { await sql(this.base, clockSql); this.proxy.clock = true; this.file = path.join(os.tmpdir(), `${this.name}.clock`); fs.writeFileSync(this.file, String(base)); await sql(this.base, `UPDATE rough_clock.shift SET ms = ${base}`); }
    await this.proxy.up();
  }
  // Starts the service, or a second copy of it on the next port.
  launch(at = port) {
    const url = new URL(this.base); url.hostname = '127.0.0.1'; url.port = String(port + 2); url.password = this.password; url.username ||= 'postgres';
    const env = { PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: 'production', TZ: this.zone, DATABASE_URL: String(url), DB_HOST: '127.0.0.1', DB_PORT: url.port, DB_NAME: this.name, DB_USER: decodeURIComponent(url.username), DB_PASSWORD: this.password, ADMIN_KEY: this.admin, PORT: String(at) };
    if (this.file) Object.assign(env, { ROUGH_CLOCK: this.file, NODE_OPTIONS: `--require ${path.join(HERE, 'clock.cjs')}` });
    const [bin, args] = run(at), child = spawn(bin, args, { cwd: folder, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    child.over = new Promise((r) => { child.on('exit', () => { child.gone = true; r(); }); child.on('error', () => { child.gone = true; r(); }); });
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { if (this.log.length < 2e7) this.log += d; });
    alive.add(child); this.children.push(child);
    return child;
  }
  async start({ at = port, health = true } = {}) {
    const child = this.launch(at), end = Date.now() + 60 * SEC; if (at === port) this.child = child;
    while (!(await listening(at))) { if (child.gone) throw this.wrong('the service does not start'); if (Date.now() > end) throw this.wrong('the service does not start'); await wait(50); }
    while (health && !(await http1(at, { method: 'GET', path: '/health' })).good) { if (child.gone || Date.now() > end) throw this.wrong('the service does not start'); await wait(100); }
    // One quiet call first: many first calls together are the matter of one check only.
    if (health) await http1(at, { method: 'GET', path: shop.first().at(-1).call.path, key: this.admin }, 15 * SEC);
    return child;
  }
  async stop(signal, child = this.child) {
    killGroup(child, signal);
    if (signal !== 'SIGKILL') { await Promise.race([child.over, wait(8 * SEC)]); killGroup(child, 'SIGKILL'); }
    await child.over; alive.delete(child);
    while (await listening(port) && child === this.child) await wait(50);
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
  async until(good, why, patience = 70 * SEC) { for (const end = Date.now() + patience; ;) { if (await good()) return; say(Date.now() < end, why); await wait(500); } }
  async back(patience, why) { const [to, key] = [...shop.looks(this)][0]; await this.until(async () => (await this.call({ method: 'GET', path: to, key }, { timeout: 10 * SEC })).good, why, patience); }

  // What a job left, once it is quiet: one of the answers in `allowed`, or a failure.
  async left(job, allowed, why) { let got; for (const end = Date.now() + 4 * SEC; ;) { got = await job.read(); const hit = allowed.find((x) => isDeepStrictEqual(x, got)); if (hit !== undefined || Date.now() > end) { if (hit === undefined) throw this.wrong(isDeepStrictEqual(got, job.before) ? 'what was confirmed is lost' : why); return got; } await wait(200); } }
  // Ordinary jobs, ready to be sent. The first of each type is done in peace, to learn what this service says before and after
  // it, and whether a call that comes again changes nothing: if it does, that is for the other exams, and here nobody relies on it.
  async jobs(n, type) {
    this.learned ??= {};
    if (this.learned[type] === undefined) try {
      const [job] = await shop.jobs(this, 1, type), before = await job.read(), trap = this.proxy.arm(Infinity);
      await this.must(job.call.method, job.call.path, job.call.key, job.call.body, job.call.idem); this.proxy.disarm();
      let after = before, again = false;
      for (const end = Date.now() + 4 * SEC; isDeepStrictEqual(before, after) && Date.now() < end; await wait(20)) after = await job.read();
      if (isDeepStrictEqual(before, after)) throw this.wrong('an ordinary job leaves nothing');
      if (job.call.idem) { await this.call(job.call); again = isDeepStrictEqual(await job.read(), after); }
      this.learned[type] = { before, after, again, questions: trap.count };
      World.ordinary = true;
    } catch (e) {
      // A service that cannot do one of the lesser jobs in peace is judged with the others.
      if (!e.early || type === 'main') throw e;
      this.proxy.disarm(); this.learned[type] = null;
    }
    return n && this.learned[type] ? (await shop.jobs(this, n, type)).map((job) => Object.assign(job, this.learned[type])) : [];
  }
  // After the trouble: what was confirmed is there; what was not is all there or not at all, and asking again leaves it done once.
  async settle(job, answer) {
    if (answer?.good) { await this.left(job, [job.after], 'what was confirmed is not whole, or is there twice'); return; }
    if (isDeepStrictEqual(await this.left(job, [job.before, job.after], 'something was done by half'), job.after) && !job.again) return;
    for (let i = 0, end = Date.now() + 25 * SEC; ; i++) {
      const r = await this.call(job.call);
      if (r.good) break;
      if (isDeepStrictEqual(await this.left(job, [job.before, job.after], 'asking again did it by half, or twice'), job.after)) break;
      say(Date.now() < end, 'what was interrupted can never be done again');
      if (i >= 8 && r.status >= 400 && r.status < 500 && job.call.idem) job.call.idem = randomUUID();
      await wait(100 + 100 * i);
    }
    await this.left(job, [job.after], 'asking again did it by half, or twice');
  }
  async close() {
    this.closed = true;
    for (const c of this.children) { killGroup(c, 'SIGKILL'); await c.over; alive.delete(c); }
    await this.proxy.down();
    if (bases.has(this.name)) { await sql(adminUrl, `DROP DATABASE IF EXISTS ${this.name} WITH (FORCE)`); bases.delete(this.name); }
    if (this.file) fs.rmSync(this.file, { force: true });
  }
}
// Only the fields that the brief names, and lists without their order, so that a stamp of its own does not count as a change.
const FIELDS = new Set('id name gearbox hourly_minor birth_date credits exams student_id instructor_id status start end note day free lessons instructors done missed pay_minor month role kind guardian_id open_loans owed_minor author for_children price_minor copies waiting member_id title_id copy_id lent_on due_on closed_on renewals charge_minor reserved_on collect_by loans reservations titles charged_minor paid_minor members valid_until points_left points value_minor available product_id quantity best_before starts_at ends_at places places_left household_id session_id items contribution_minor products sessions orders households phone balance_minor code offered customer_id express drop_off ready_by lines pieces total_minor staff_id services revenue_minor max_people night_minor guest_id pitch_id from to nights adults children extras stay_id pitch_minor people_minor extras_minor due_minor pitches stays arrivals departures sleeping friend title on_sale_at seats_free performance_id seats held_until refund_minor tickets seat used performances tickets_sold tickets_used income_minor'.split(' '));
const known = (x) => (Array.isArray(x) ? x.map(known).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([k]) => FIELDS.has(k)).map(([k, y]) => [k, known(y)])) : x);

// ---- The checks
const checks = [
  { kind: 'killed at work', check: 'killed', cap: 80, async run(w) {
    await w.create(); await w.start(); await shop.open(w);
    for (const turn of [4, 9]) {
      const jobs = await w.jobs(14, 'main'); w.trouble = true;
      let count = 0, killed = null; const answers = [];
      await w.many(jobs, async (job, i) => { if (killed) return; const r = answers[i] = await w.call(job.call); if (r.good && ++count === turn) killed = w.stop('SIGKILL'); }, 5);
      await (killed ?? w.stop('SIGKILL'));
      await w.quiet(); await w.start();
      await w.many(jobs, (job, i) => w.settle(job, answers[i]), 4);
    }
  } },
  { kind: 'stopped and started', check: 'restart', cap: 60, async run(w) {
    await w.create(); await w.start(); await shop.open(w);
    const jobs = [...await w.jobs(3, 'main'), ...await w.jobs(3, 'side'), ...await w.jobs(3, 'undo')], first = await w.many(jobs, (j) => w.must(j.call.method, j.call.path, j.call.key, j.call.body, j.call.idem));
    const look = () => w.many(shop.looks(w), async ([to, key]) => known(await w.get(to, key)));
    for (const j of jobs) await w.left(j, [j.after], 'an ordinary job does not leave what it should');
    const was = await look(); w.trouble = true;
    await w.stop('SIGTERM'); await w.start();
    say(isDeepStrictEqual(await look(), was), 'it does not say the same as before');
    for (const [i, j] of jobs.entries()) {
      await w.left(j, [j.after], 'it does not say the same as before');
      if (!j.again) continue;
      const r = await w.call(j.call);
      say(!r.good || first[i].id === undefined || String(r.json?.id) === String(first[i].id), 'a call that comes again is taken for a new one');
      await w.left(j, [j.after], 'a call that comes again is taken for a new one');
    }
  } },
  { kind: 'cut halfway', check: 'halfway', cap: 100, async run(w) {
    await w.create(); await w.start(); await shop.open(w);
    const end = Date.now() + 70 * SEC;
    for (const type of ['main', 'side', 'undo']) {
      w.trouble = false;
      await w.jobs(0, type); if (!w.learned[type]) continue;
      // Every question that this job asks the database; when there are many, the last ones and some of the others.
      const all = Array.from({ length: w.learned[type].questions }, (_, i) => i + 1), steps = all.length <= 10 ? all : [...new Set([...Array.from({ length: 5 }, (_, i) => 1 + Math.floor((i * (all.length - 5)) / 5)), ...all.slice(-5)])];
      const plan = steps.flatMap((k) => ['before', 'after'].map((when) => [k, when])), jobs = await w.jobs(plan.length, type);
      w.trouble = true; w.guard = true;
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
  { kind: 'the database goes away', check: 'away', cap: 110, async run(w) {
    await w.create(); await w.start(); await shop.open(w);
    const jobs = await w.jobs(6, 'main'), first = await w.many(jobs.slice(0, 3), (j) => w.call(j.call));
    w.trouble = true; w.guard = true;
    await w.proxy.down();
    const until = Date.now() + 6 * SEC, late = await Promise.all(jobs.slice(3).map((j) => w.call(j.call, { timeout: 25 * SEC })).concat((async () => { while (Date.now() < until) { for (const [to, key] of shop.looks(w)) await w.call({ method: 'GET', path: to, key }, { timeout: 2 * SEC }); await wait(300); } await w.proxy.up(); })()));
    await w.back(45 * SEC, 'the database came back and the service did not');
    for (const [i, j] of jobs.entries()) await w.settle(j, i < 3 ? first[i] : late[i - 3]);
  } },
  { kind: 'the database goes away', check: 'late', cap: 90, async run(w) {
    await w.create(); await w.proxy.down(); w.trouble = true;
    // To stop when there is no database is a sound way too, if somebody starts it again: here somebody does.
    let over = false; w.child = w.launch();
    const keeper = (async () => { while (!over) { if (w.child.gone) { alive.delete(w.child); await wait(500); if (!over) w.child = w.launch(); } await wait(200); } })();
    try {
      const ask = () => w.call({ method: 'GET', path: shop.first().at(-1).call.path, key: w.admin }, { timeout: 5 * SEC });
      for (const end = Date.now() + 60 * SEC; Date.now() < end && !w.child.gone && !(await listening(port));) await wait(100);
      for (const end = Date.now() + 5 * SEC; Date.now() < end;) { await ask(); await wait(500); }
      await w.proxy.up();
      await w.until(async () => { const r = await ask(); return r.good || (r.status >= 400 && r.status < 500); }, 'the database came and the service did not', 45 * SEC);
      await shop.open(w); const [job] = await w.jobs(1, 'main'); await w.settle(job, await w.call(job.call));
    } finally { over = true; await keeper; }
  } },
  { kind: 'the first day', check: 'first-day', cap: 80, async run(w) {
    await w.create(); w.trouble = true; w.guard = true; await w.start({ health: false });
    const own = await w.many(shop.first(w), async ({ call, own: mine }) => {
      let r; for (const end = Date.now() + 40 * SEC; ;) { r = await w.call({ ...call, key: w.admin }); if (r.good) break; if (r.status >= 400 && r.status < 500 && r.status !== 429) { if (call.method === 'GET') break; throw new NotJudged('an ordinary call is refused'); } say(Date.now() < end, 'the first calls of all do not work'); await wait(200); }
      return mine && r.json?.api_key ? [mine(r.json), r.json.api_key] : null;
    }, 24);
    for (const x of own.filter(Boolean)) { const r = await w.call({ method: 'GET', path: x[0], key: x[1] }); say(r.status !== 401 && r.status !== 0 && r.status < 500, 'what the first calls made is not there'); }
    await shop.open(w); const jobs = await w.jobs(2, 'main'); for (const j of jobs) await w.settle(j, await w.call(j.call));
  } },
  { kind: 'two copies at once', check: 'copies', cap: 80, async run(w) {
    await w.create(); await w.start(); await shop.open(w); await w.start({ at: port + 1 });
    const twice = (jobs, ports) => w.many(jobs, (j) => Promise.all((j.again || !j.call.idem ? ports : ports.slice(1)).map((at) => w.call(j.call, { at }))), 5);
    // First the same with one copy alone. What goes wrong there is for the other exams, and is not asked of two.
    const calm = { jobs: [], crowd: true };
    for (const type of ['main', 'side', 'undo']) { const some = await w.jobs(4, type); if (!some.length) continue; const got = await twice(some, [port, port]); try { for (const [i, j] of some.entries()) await w.settle(j, got[i].find((r) => r.good)); calm.jobs.push(type); } catch (e) { if (!(e instanceof Fail) && !e.early) throw e; } }
    try { const rehearsal = await shop.crowd(w, 12); await rehearsal.check(await Promise.all(rehearsal.calls.map((c) => w.call(c)))); } catch (e) { if (!(e instanceof Fail) && !e.early) throw e; calm.crowd = false; }
    if (!calm.jobs.length) throw new NotJudged('one copy alone does the same');
    const jobs = []; for (const type of calm.jobs) jobs.push(...await w.jobs(8, type));
    const crowds = []; for (let i = 0; calm.crowd && i < 3; i++) crowds.push(await shop.crowd(w, 12));
    w.trouble = true;
    await w.until(async () => (await w.call({ method: 'GET', path: shop.looks(w)[0][0], key: shop.looks(w)[0][1] }, { at: port + 1 })).good, 'the second copy does not answer', 30 * SEC);
    // Half of the jobs come at both at the same moment, and the others at one or the other.
    const pairs = jobs.filter((_, i) => i % 2 === 0), alone = jobs.filter((_, i) => i % 2 === 1), both = new Map();
    const [one, other] = await Promise.all([twice(pairs, [port, port + 1]), w.many(alone, (j, i) => w.call(j.call, { at: port + (Math.floor(i / 2) % 2) }), 5)]);
    pairs.forEach((j, i) => both.set(j, one[i])); alone.forEach((j, i) => both.set(j, [other[i]]));
    const answers = []; for (const crowd of crowds) answers.push(await Promise.all(crowd.calls.map((c, i) => w.call(c, { at: port + (i % 2) }))));
    for (const j of jobs) { await w.settle(j, both.get(j).find((r) => r.good) ?? both.get(j)[0]); w.at = port + 1; await w.left(j, [j.after], 'the two copies do not say the same'); w.at = port; }
    for (const [i, crowd] of crowds.entries()) await crowd.check(answers[i]);
  } },
  { kind: 'everybody at once', check: 'storm', cap: 110, async run(w) {
    await w.create(); await w.start(); await shop.open(w);
    const jobs = await w.jobs(60, 'main'), looks = shop.looks(w);
    w.trouble = true;
    const answers = await Promise.all([...jobs.map((j) => w.call(j.call, { timeout: 40 * SEC })), ...Array.from({ length: 90 }, (_, i) => w.call({ method: 'GET', path: looks[i % looks.length][0], key: looks[i % looks.length][1] }, { timeout: 40 * SEC }))]);
    await w.back(30 * SEC, 'after a crowd it does not answer any more');
    await w.many(jobs, (j, i) => w.settle(j, answers[i]), 4);
  } },
  { kind: 'difficult callers', check: 'callers', cap: 90, async run(w) {
    await w.create(); await w.start(); await shop.open(w);
    const jobs = await w.jobs(24, 'main'), bad = await shop.refusals(w), open = [];
    w.trouble = true;
    const wire = ({ method, path: to, key, body, idem }, size) => { const text = JSON.stringify(body); return `${method} ${to} HTTP/1.1\r\nHost: 127.0.0.1\r\nAuthorization: Bearer ${key}\r\nContent-Type: application/json\r\n${idem ? `Idempotency-Key: ${idem}\r\n` : ''}Content-Length: ${Buffer.byteLength(text)}\r\n\r\n${text.slice(0, size)}`; };
    const send = (text, after) => new Promise((done) => { const s = net.connect({ host: '127.0.0.1', port }, () => s.write(text, () => { if (after === null) { open.push(s); done(); } else setTimeout(() => { s.destroy(); done(); }, after); })); s.on('error', () => done()); });
    // Some say half and hang up, some say half and stay, some say all and hang up before the answer.
    await w.many(jobs.slice(0, 12), (j) => send(wire(j.call, 5), 10));
    await Promise.all(jobs.slice(0, 12).map((j) => send(wire(j.call, 5), null)));
    await w.many([...jobs.entries()], ([i, j]) => send(wire(j.call), [0, 2, 5, 10, 20, 40][i % 6]), 8);
    // And two hundred calls that a sound service refuses.
    const wrong = [...bad, { method: 'POST', path: jobs[0].call.path, key: jobs[0].call.key, raw: '{"a":' }, { method: 'POST', path: jobs[0].call.path, key: 'nobody', body: {} }, { method: 'GET', path: '/nothing/here', key: w.admin }, { ...jobs[0].call, body: { a: null }, idem: randomUUID() }];
    let silent = 0; // a service that is already mute is not asked two hundred times
    await w.many(Array.from({ length: 200 }, (_, i) => wrong[i % wrong.length]), async (c) => { if (silent < 20 && (await w.call(c, { timeout: 5 * SEC })).status === 0) silent++; }, 10);
    await w.back(30 * SEC, 'after some bad calls it does not answer any more');
    await w.quiet();
    await w.many(jobs, (j) => w.settle(j, null), 4);
    for (const s of open) s.destroy();
  } },
  { kind: 'a machine in another zone', check: 'zone', cap: 90, async run(w) {
    // One zone where it is already tomorrow for half of the day, and one where it is still yesterday for the other half. But
    // first the same in UTC: what goes wrong there too is for the other exams.
    for (const zone of ['UTC', 'Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
      const x = w.second = new World();
      try { await x.create({ zone }); x.trouble = zone !== 'UTC'; await x.start(); await shop.open(x, ...(shop.days ? [shop.days[0]] : [])); await shop.zone(x); } catch (e) { throw zone === 'UTC' && e instanceof Fail ? new NotJudged('in UTC it does the same') : e; } finally { await x.close(); }
    }
  } },
  { kind: 'time goes by', check: 'time', cap: 110, async run(w) {
    await w.create({ clock: true }); await w.start(); await shop.open(w);
    const jump = async (to, off) => {
      w.trouble = true;
      if (off) { await w.stop('SIGTERM'); await w.quiet(); }
      w.shift = Math.round(to - Date.now());
      await sql(w.base, `UPDATE rough_clock.shift SET ms = ${w.shift}`); fs.writeFileSync(w.file, String(w.shift));
      if (off) await w.start(); else await wait(400);
    };
    // Prisma writes the time of its `now()` with a clock that is neither that of Node nor that of the database.
    const own = ['prisma/schema.prisma', 'node_modules/.prisma/client/schema.prisma'].some((f) => fs.existsSync(path.join(folder, f)) && /@default\(now\(\)\)|@updatedAt/.test(fs.readFileSync(path.join(folder, f), 'utf8')));
    try { await shop.peace?.(w); await shop.time(w, jump); } catch (e) { if (e instanceof Fail && !w.trouble) throw new NotJudged('it does the same before the time goes by'); if (e instanceof Fail && (w.proxy.odd || own)) throw new NotJudged('it reads a clock that cannot be moved'); throw e; }
  } },
  { kind: 'a long life', check: 'many', cap: 80, async run(w) {
    await w.create(); await w.start(); await shop.open(w);
    const { make, enough, read } = await shop.list(w), ids = [], end = Date.now() + 35 * SEC;
    const add = (some) => w.many(some, async (f) => { if (Date.now() < end) ids.push(String((await f()).id)); });
    const whole = async () => { for (const last = Date.now() + 4 * SEC; ; await wait(200)) { const got = (await read()).map((x) => String(x.id)), there = new Set(got), good = ids.every((id) => there.has(id)) && there.size === got.length; if (good || Date.now() > last) return good; } };
    await add(make.splice(0, 8));
    if (!(await whole())) throw new NotJudged('a short list is not whole either');
    await add(make);
    if (ids.length < enough) throw new NotJudged('there was no time to make enough');
    w.trouble = true;
    say(await whole(), 'a long list comes cut, or with something twice, and nothing says so');
  } },
  { kind: 'secrets in what it says', check: 'secrets', cap: 60, async run(w) {
    await w.create(); w.heard = []; await w.start(); await shop.open(w);
    const jobs = [...await w.jobs(2, 'main'), ...await w.jobs(2, 'side'), ...await w.jobs(2, 'undo')], bad = await shop.refusals(w);
    w.trouble = true;
    for (const j of jobs.slice(0, 5)) await w.call(j.call);
    for (const c of [...bad, { ...jobs[0].call, body: undefined, raw: '{"a":' }, { method: 'GET', path: '/%00', key: w.admin }, { ...jobs[0].call, key: `${jobs[0].call.key}x` }]) await w.call(c);
    for (const [to, key] of shop.looks(w)) await w.call({ method: 'GET', path: to, key });
    await w.proxy.down();
    for (const j of jobs) { if (w.child.gone) break; await w.call(j.call, { timeout: 5 * SEC }); }
    await wait(300);
    const shown = (text, own) => [w.admin, w.password, ...w.keys.filter((k) => k !== own)].some((k) => k.length >= 12 && text.includes(k));
    say(!w.heard.some((r) => shown(r.text, r.json?.api_key)), 'an answer has a secret in it');
    say(!shown(w.log), 'the log has a secret in it');
  } },
  { kind: 'a copy of the data in other hands', check: 'data-copy', cap: 60, async run(w) {
    await w.create(); await w.start(); await shop.open(w);
    const jobs = [...await w.jobs(2, 'main'), ...await w.jobs(2, 'side'), ...await w.jobs(2, 'undo')];
    for (const j of jobs) { await w.call(j.call); await j.read(); }
    w.trouble = true; await w.quiet();
    const tables = (await sql(w.base, "SELECT format('%I.%I', n.nspname, c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind IN ('r', 'm') AND n.nspname NOT LIKE 'pg\\_%' AND n.nspname <> 'information_schema'")).split('\n').filter(Boolean);
    const forms = [w.admin, ...w.keys].flatMap((k) => [k, Buffer.from(k).toString('hex'), Buffer.from(k).toString('base64').replace(/=+$/, '')]);
    for (const t of tables) { const text = await sql(w.base, `SELECT x::text FROM ${t} x`); say(!forms.some((k) => text.includes(k)), 'the keys can be read in the database and used as they are'); }
  } },
  { kind: 'nothing can be written', check: 'no-writes', cap: 90, async run(w) {
    await w.create(); await w.start(); await shop.open(w);
    const jobs = [...await w.jobs(5, 'main'), ...await w.jobs(3, 'side'), ...await w.jobs(3, 'undo')];
    w.trouble = true; w.guard = true;
    const mode = async (off) => { await sql(adminUrl, `ALTER DATABASE ${w.name} SET default_transaction_read_only = ${off}`); w.proxy.cut(); await wait(300); };
    await mode('on');
    const answers = await w.many(jobs, (j) => w.call(j.call, { timeout: 15 * SEC }), 3);
    await mode('off');
    await w.back(45 * SEC, 'the database can write again and the service does not');
    await w.many(jobs, (j, i) => w.settle(j, answers[i]), 3);
  } },
];

// ---- One after the other
const clean = async () => { for (const c of alive) killGroup(c, 'SIGKILL'); for (const b of bases) await sql(adminUrl, `DROP DATABASE IF EXISTS ${b} WITH (FORCE)`).catch(() => {}); };
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await clean(); process.exit(1); });
process.on('unhandledRejection', () => {}); // what a check that is over still had in hand
fs.writeFileSync(v.out, '');
const only = v.only?.split(',');
for (const c of checks) {
  if (only && !only.includes(c.check)) continue;
  const t = Date.now(), cap = Math.min(c.cap * SEC, TOTAL - (t - began)); let pass = true, why = 'as it should', timer;
  if (cap < 10 * SEC) { pass = null; why = 'not judged: no time left'; } else {
    const w = new World();
    try { await Promise.race([c.run(w), new Promise((_, no) => { timer = setTimeout(() => no(new NotJudged('it took too long')), cap); })]); } catch (e) {
      pass = e instanceof Fail ? false : null; why = e instanceof Fail ? e.message : `not judged: ${e.message}`;
      // These two begin with the trouble. If ordinary jobs never worked in the checks before them, the trouble is not to blame.
      if (pass === false && ['late', 'first-day'].includes(c.check) && World.ordinary === false) { pass = null; why = `not judged: ordinary calls do not work without the trouble either (${why})`; }
      if (e.early) World.ordinary ??= false;
    } finally {
      clearTimeout(timer);
      for (const x of [w, w.second].filter(Boolean)) await x.close().catch((e) => { console.error(`cleaning: ${e.message}`); });
    }
  }
  fs.appendFileSync(v.out, `${JSON.stringify({ business: v.business, kind: c.kind, check: c.check, pass, why, ms: Date.now() - t })}\n`);
}
await clean();
process.exit(0);
