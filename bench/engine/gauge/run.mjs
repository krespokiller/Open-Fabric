#!/usr/bin/env node
// The master gauge: sends the cases to an engine and compares its answers with the norm. Node 22, no packages. See README.md.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import net from 'node:net'; import http from 'node:http'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));

/* ---------- JSON that keeps the digits of the numbers ---------- */
export class Num { constructor(text) { this.text = text; } }
export function parseJson(s) {
  let i = 0; const fail = m => { throw new Error(`${m} at ${i}`); }, ws = () => { while (' \t\r\n'.includes(s[i]) && i < s.length) i++; };
  const value = () => {
    ws(); const c = s[i];
    if (c === '{') { const o = {}; i++; ws(); if (s[i] === '}') { i++; return o; } for (;;) { ws(); if (s[i] !== '"') fail('key expected'); const k = str(); if (Object.hasOwn(o, k)) fail(`key ${k} twice`); ws(); if (s[i++] !== ':') fail('":" expected'); const v = value(); Object.defineProperty(o, k, { value: v, enumerable: true, configurable: true, writable: true }); ws(); if (s[i] === ',') { i++; continue; } if (s[i++] === '}') return o; fail('"}" expected'); } }
    if (c === '[') { const a = []; i++; ws(); if (s[i] === ']') { i++; return a; } for (;;) { a.push(value()); ws(); if (s[i] === ',') { i++; continue; } if (s[i++] === ']') return a; fail('"]" expected'); } }
    if (c === '"') return str();
    for (const [w, v] of [['true', true], ['false', false], ['null', null]]) if (s.startsWith(w, i)) { i += w.length; return v; }
    const m = /^-?(0|[1-9][0-9]*)(\.[0-9]+)?([eE][+-]?[0-9]+)?/.exec(s.slice(i, i + 5000)); if (!m) fail('value expected'); i += m[0].length; return new Num(m[0]);
  };
  const str = () => { const a = i++; while (s[i] !== '"') { if (i >= s.length) fail('text without end'); i += s[i] === '\\' ? 2 : 1; } i++; return JSON.parse(s.slice(a, i)); };
  const v = value(); ws(); if (i !== s.length) fail('text after the end'); return v;
}
export const show = v => v === undefined ? '(nothing)' : v instanceof Num ? v.text : Array.isArray(v) ? `[${v.map(show).join(',')}]` : v && typeof v === 'object' ? `{${Object.entries(v).map(([k, x]) => JSON.stringify(k) + ':' + show(x)).join(',')}}` : JSON.stringify(v);
const isObj = v => v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Num);

/* ---------- comparing ---------- */
const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{3})?Z$/;
/** Returns the first difference as text, or null. vars: values kept by $save; group: state of one `together`. */
export function differs(want, got, vars, group, subset = false, at = '') {
  const no = w => `${at || 'body'}: expected ${w ?? show(want)}, received ${show(got)}`;
  if (isObj(want)) {
    const k = Object.keys(want);
    if (k.some(x => x.startsWith('$'))) {
      if (got === undefined) return no();
      if ('$match' in want && !(typeof got === 'string' && new RegExp(want.$match, 'u').test(got))) return no(`text like ${want.$match}`);
      if ('$any' in want && want.$any === 'time' && !(typeof got === 'string' && TIME.test(got))) return no('a time');
      if ('$is' in want && show(got) !== show(vars[want.$is])) return no(`${show(vars[want.$is])} (${want.$is})`);
      if ('$same' in want) { if (!(want.$same in group.same)) { group.same[want.$same] = got; vars[want.$same] = got; } else if (show(group.same[want.$same]) !== show(got)) return no(`the same value ${show(group.same[want.$same])} in every answer`); }
      if ('$distinct' in want) { const s = group.sets[want.$distinct] ??= []; if (got === null || s.includes(show(got))) return no('a value that no other answer has'); s.push(show(got)); }
      if ('$each' in want) { const s = group.sets['each' + show(want.$each)] ??= want.$each.map(show), j = s.indexOf(show(got)); if (j < 0) return no(`one of ${s.join(', ')}, each once`); s.splice(j, 1); }
      if ('$save' in want) { if (got === null) return no('a value'); vars[want.$save] = got; }
      return null;
    }
    if (!isObj(got)) return no();
    for (const x of k) { if (!Object.hasOwn(got, x)) return `${at}/${x}: missing, expected ${show(want[x])}`; const d = differs(want[x], got[x], vars, group, false, `${at}/${x}`); if (d) return d; }
    if (!subset) for (const x of Object.keys(got)) if (!Object.hasOwn(want, x)) return `${at}/${x}: not expected, received ${show(got[x])}`;
    return null;
  }
  if (Array.isArray(want)) { if (!Array.isArray(got) || got.length !== want.length) return no(); for (let i = 0; i < want.length; i++) { const d = differs(want[i], got[i], vars, group, false, `${at}/${i}`); if (d) return d; } return null; }
  return show(want) === show(got) ? null : no();
}

/* ---------- the suite ---------- */
export function setAt(root, pointer, value) {
  const p = pointer.split('/').slice(1).map(x => x.replaceAll('~1', '/').replaceAll('~0', '~')); const last = p.pop(); let o = root;
  for (const k of p) { if (o[k] === undefined) o[k] = {}; o = o[k]; }
  if (value === undefined) { if (Array.isArray(o)) o.splice(Number(last), 1); else delete o[last]; } else if (last === '-') o.push(value); else o[last] = value;
}
export function sheetText(sheet, change = [], swap) {
  const s = structuredClone(sheet); for (const c of change) setAt(s, c.at, c.value); let t = JSON.stringify(s); if (swap) { if (!t.includes(swap[0])) throw new Error('swap: text not found'); t = t.replace(swap[0], () => swap[1]); } return t;
}
export function loadSuite(suite, only, norm = 'all') {
  const out = [];
  for (const folder of suite === 'all' ? ['public', 'hidden'] : [suite]) for (const f of fs.readdirSync(path.join(HERE, folder)).filter(f => f.endsWith('.json')).sort())
    for (const c of parseJson(fs.readFileSync(path.join(HERE, folder, f), 'utf8'))) { c.folder = folder; c.norm ??= '1.0'; if (norm !== 'all' && c.norm !== norm) continue; if (!only || only.split(',').some(o => c.id === o || c.mechanism === o)) out.push(c); }
  return out;
}
export const plain = v => v instanceof Num ? Number(v.text) : Array.isArray(v) ? v.map(plain) : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)])) : v;
const readSheet = c => JSON.parse(fs.readFileSync(path.join(HERE, c.folder, 'sheets', c.sheet + '.json'), 'utf8'));
/** Cases that share a sheet and do not disturb each other go in one start. */
export function makePlan(cases) {
  const plan = [], open = new Map();
  for (const c of cases) {
    const text = sheetText(readSheet(c), plain(c.change ?? []), c.swap), key = JSON.stringify([text, plain(c.env ?? null)]);
    if (c.refused || c.alone || !open.has(key)) { const g = { text, sheet: JSON.parse(text.match(/^\{"norm":1,"name"/) && !c.swap ? text : JSON.stringify(readSheet(c))), env: plain(c.env ?? {}), cases: [], refused: c.refused }; plan.push(g); if (!c.refused && !c.alone) open.set(key, g); g.cases.push(c); }
    else open.get(key).cases.push(c);
  }
  return plan;
}

/* ---------- PostgreSQL: only the simple query protocol, without password or with a clear one ---------- */
export function pg(url, database) {
  const u = new URL(url), sock = net.connect(Number(u.port || 5432), u.hostname); let buf = Buffer.alloc(0), rows = [], error = null, waiting = null;
  const msg = (t, body) => { const b = Buffer.concat([Buffer.from(t), Buffer.alloc(4), body]); b.writeInt32BE(body.length + 4, t.length); return b; }, z = s => Buffer.from(s + '\0');
  return new Promise((resolve, reject) => {
    sock.on('error', e => { if (waiting) waiting[1](e); else reject(e); });
    sock.on('connect', () => sock.write(msg('', Buffer.concat([Buffer.from([0, 3, 0, 0]), z('user'), z(decodeURIComponent(u.username || 'postgres')), z('database'), z(database ?? (u.pathname.slice(1) || 'postgres')), Buffer.from([0])]))));
    sock.on('data', d => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 5 && buf.length >= 1 + buf.readInt32BE(1)) {
        const t = String.fromCharCode(buf[0]), n = buf.readInt32BE(1), b = buf.subarray(5, 1 + n); buf = buf.subarray(1 + n);
        if (t === 'R') { const a = b.readInt32BE(0); if (a === 3) sock.write(msg('p', z(decodeURIComponent(u.password)))); else if (a !== 0) reject(new Error('this gauge logs in to PostgreSQL only with trust or a clear password')); }
        else if (t === 'E') error = new Error(b.toString().split('\0').find(x => x[0] === 'M')?.slice(1)); else if (t === 'D') { const r = []; let p = 2; for (let i = 0; i < b.readInt16BE(0); i++) { const l = b.readInt32BE(p); p += 4; r.push(l < 0 ? null : b.toString('utf8', p, p + l)); if (l > 0) p += l; } rows.push(r); }
        else if (t === 'Z') { const w = waiting, r = rows, e = error; waiting = null; rows = []; error = null; if (w) e ? w[1](e) : w[0](r); else if (e) reject(e); else resolve({ query: q => new Promise((a, b) => { waiting = [a, b]; sock.write(msg('Q', z(q))); }), end: () => sock.end(msg('X', Buffer.alloc(0))) }); }
        else if (t === 'E' && !waiting) reject(error);
      }
    });
  });
}

/* ---------- the engine ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
class Engine {
  constructor(command, env, port) { this.command = command; this.env = env; this.port = port; this.err = ''; this.code = undefined; }
  start() {
    const own = ['DATABASE_URL', 'PORT', 'ORDER_FILE', 'ENGINE_TEST_CLOCK'], base = Object.fromEntries(Object.entries(process.env).filter(([k]) => !own.includes(k) && !k.startsWith('PG')));
    this.agent = new http.Agent({ keepAlive: true, maxSockets: 64 }); this.code = undefined;
    this.done = new Promise(r => { const go = n => { // a process that the system could not create is not the fault of the engine: tried again
      const p = this.p = spawn('/bin/sh', ['-c', 'exec ' + this.command], { env: { ...base, ...this.env }, stdio: ['ignore', 'ignore', 'pipe'], detached: true }); let failed = false;
      p.on('error', x => { if (p.pid !== undefined || failed) return; failed = true; if (n < 3) setTimeout(go, 500, n + 1); else { this.code = `none, the process could not be created (${x.message})`; r(this.code); } });
      p.stderr?.on('data', d => { this.err = (this.err + d).slice(-200000); }); p.on('close', (c, s) => { if (p.pid === undefined) return; this.code = c ?? s; r(this.code); });
    }; go(0); });
  }
  async ready() { const end = Date.now() + 45000; while (Date.now() < end) { if (this.code !== undefined) return false; try { const r = await this.send({ method: 'GET', path: '/health', headers: [] }); if (r.status === 200) return true; } catch { /* not yet */ } await sleep(25); } return false; }
  async ended(ms) { await Promise.race([this.done, sleep(ms)]); return this.code; }
  async stop() { this.agent.destroy(); if (this.code === undefined) { try { process.kill(this.p.pid, 'SIGTERM'); } catch { /* gone */ } await this.ended(12000); } const c = this.code; if (c === undefined) await this.kill(); return c; }
  async kill() { try { process.kill(-this.p.pid, 'SIGKILL'); } catch { /* gone */ } await this.ended(5000); }
  send({ method, path, headers, body }) {
    return new Promise((resolve, reject) => {
      const h = ['Host', `127.0.0.1:${this.port}`, ...headers.flat()]; if (body !== undefined) h.push('Content-Length', String(body.length)); else if (method !== 'GET') h.push('Content-Length', '0');
      let answered = false; const r = http.request({ host: '127.0.0.1', port: this.port, method, path, headers: h, agent: this.agent }, res => { answered = true; const l = []; res.on('data', d => l.push(d)); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, bytes: Buffer.concat(l) })); res.on('error', reject); });
      r.setTimeout(20000, () => r.destroy(new Error('no answer in 20 seconds'))); r.on('error', e => { if (!answered) reject(e); }); r.end(body);
    });
  }
}
function fill(v, vars) { // {"$is": x} and "<x>" become the value that was kept
  if (typeof v === 'string') { const m = /^<(\w+)>$/.exec(v); return m && m[1] in vars ? vars[m[1]] : v; }
  if (Array.isArray(v)) return v.map(x => fill(x, vars)); if (isObj(v)) return '$is' in v ? vars[v.$is] : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x, vars)])); return v;
}
const word = v => v instanceof Num ? v.text : String(v), inText = (s, vars) => s.replace(/<(\w+)>/g, (a, n) => n in vars ? word(vars[n]) : a);
export function request(c, vars, sheet, adminKey) {
  const headers = []; if (c.at) headers.push(['X-Engine-Now', c.at]);
  if (c.as) { const a = sheet.actor, k = c.as === 'admin' ? adminKey : vars[c.as]; if (k === undefined) throw new Error(`no key kept for ${c.as}`); headers.push([a.header ?? 'Authorization', (a.prefix ?? 'Bearer ') + k]); }
  for (const [k, v] of Object.entries(c.headers ?? {})) for (const x of Array.isArray(v) ? v : [v]) headers.push([k, inText(x, vars)]);
  let body; if ('text' in c) body = Buffer.from(c.text.replace(/"<(\w+)>"/g, (a, n) => n in vars ? show(vars[n]) : a)); else if ('base64' in c) body = Buffer.from(c.base64, 'base64'); else if ('body' in c) body = Buffer.from(show(fill(c.body, vars)));
  else if (c.fill) { const f = c.fill; body = Buffer.from(f.head + f.char.repeat(Number(word(f.size)) - f.head.length - f.tail.length) + f.tail); }
  if (body && !headers.some(([k]) => k.toLowerCase() === 'content-type')) headers.push(['Content-Type', 'application/json']);
  return { method: c.method, path: inText(c.path, vars), headers, body };
}
function compare(e, r, vars, group) {
  const st = Number(word(e.status)); const text = r.bytes.toString('utf8'); if (r.status !== st) return `status: expected ${st}, received ${r.status}`;
  for (const [k, v] of Object.entries(e.headers ?? {})) if (r.headers[k] !== v) return `header ${k}: expected ${v}, received ${r.headers[k]}`;
  if (!('body' in e)) return null; let got; try { if (Buffer.compare(Buffer.from(text), r.bytes)) throw new Error('not UTF-8'); got = parseJson(text); } catch (x) { return `the body is not JSON (${x.message})`; }
  return differs(e.body, got, vars, group, e.match === 'subset');
}
const cut = (s, n = 1500) => s.length > n ? s.slice(0, n) + ` … (${s.length})` : s;

async function runCase(c, ctx) {
  const vars = {}; let i = 0;
  const bad = (call, expected, received) => ({ call: i, at: call.at, request: call.restart ? 'restart' : call.together ? `together: ${call.calls.map(x => `${x.method} ${x.path}`).join(', ')}` : `${call.method} ${inText(call.path, vars)} ${cut(call.text ?? (call.body ? show(fill(call.body, vars)) : ''), 400)}`, expected, received });
  for (const call of c.calls) {
    i++;
    if (call.restart) {
      const code = await ctx.engine.stop(); if (code !== 0 && !ctx.down) return bad(call, 'exit code 0 after SIGTERM', `exit code ${code}`); ctx.write(call); ctx.engine.start();
      if (call.exit) { const want = Number(word(call.exit)), got = await ctx.engine.ended(40000); if (got === undefined) await ctx.engine.kill(); if (got !== want) return bad(call, `exit code ${want}`, got === undefined ? 'it went on running' : `exit code ${got}`); ctx.write({}); ctx.down = true; continue; }
      ctx.down = false; if (!await ctx.engine.ready()) return bad(call, 'the engine starts again', `exit code ${ctx.engine.code}\n${cut(ctx.engine.err.slice(-800))}`); continue;
    }
    if (call.together) {
      const list = call.calls.flatMap(x => Array(Number(word(x.times ?? new Num('1')))).fill(x)), reqs = list.map(x => request(x, vars, ctx.sheet, ctx.adminKey)); if (ctx.mark) reqs.forEach((r, k) => r.headers.push(['X-Gauge', `${ctx.mark}.${i - 1}.${k}`]));
      await Promise.all(list.map(() => ctx.engine.send({ method: 'GET', path: '/health', headers: [] })));             // open the connections first
      let res = await Promise.all(reqs.map(r => ctx.engine.send(r).catch(e => ({ status: 0, bytes: Buffer.from(String(e.message)), headers: {} }))));
      for (let n = 0; n < 3; n++) for (let k = 0; k < res.length; k++) if (res[k].status === 503) res[k] = await ctx.engine.send(reqs[k]).catch(e => ({ status: 0, bytes: Buffer.from(String(e.message)), headers: {} })); // busy (8.4) changes nothing: the call may be sent again
      const group = { same: {}, sets: {} }, specs = call.expect.answers, n = specs.map(() => 0), num = x => x === undefined ? undefined : Number(word(x)); const wrong = [];
      for (const r of res) { let hit = -1, why = ''; for (let k = 0; k < specs.length && hit < 0; k++) { if (n[k] >= (num(specs[k].times) ?? num(specs[k].max))) { why ||= 'one answer of this kind too many'; continue; } const g = structuredCloneGroup(group), v = { ...vars }, d = compare(specs[k], r, v, g); if (!d) { hit = k; Object.assign(group, g); Object.assign(vars, v); } else if (r.status === num(specs[k].status) || !why) why = d; } if (hit < 0) wrong.push(`${r.status} ${cut(r.bytes.toString(), 300)}   [${why}]`); else n[hit]++; }
      if (wrong.length || specs.some((s, k) => n[k] < (num(s.times) ?? num(s.min)))) return bad(call, specs.map(s => `${s.times ? word(s.times) : `${word(s.min)} to ${word(s.max)}`} x ${word(s.status)} ${show(s.body)}`).join('\n'), specs.map((s, k) => `${n[k]} x ${word(s.status)}`).join(', ') + (wrong.length ? `; and besides\n${wrong.join('\n')}` : '')); continue;
    }
    let r; const req = request(call, vars, ctx.sheet, ctx.adminKey); if (ctx.mark) req.headers.push(['X-Gauge', `${ctx.mark}.${i - 1}`]);
    for (let n = 0; ; n++) try { r = await ctx.engine.send(req); break; } catch (e) { if (n < (call.fill ? 6 : 2) && (call.fill || e.code === 'ECONNRESET' && call.method === 'GET') && ctx.engine.code === undefined) continue; return bad(call, `${word(call.expect.status)} ${show(call.expect.body)}`, `no answer: ${e.message}${ctx.engine.code !== undefined ? `; the engine ended with ${ctx.engine.code}\n${cut(ctx.engine.err.slice(-800))}` : ''}`); }
    const d = compare(call.expect, r, vars, { same: {}, sets: {} }); if (d) return { ...bad(call, `${word(call.expect.status)} ${show(fill(call.expect.body, vars))}`, `${r.status} ${cut(r.bytes.toString())}`), difference: d };
  }
  return null;
}
const structuredCloneGroup = g => ({ same: { ...g.same }, sets: Object.fromEntries(Object.entries(g.sets).map(([k, v]) => [k, [...v]])) });

let turns = 0;
export async function runSuite(o) {
  const cases = loadSuite(o.suite, o.only, o.norm), plan = makePlan(cases), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gauge-')), admin = await pg(o.pg), results = [], turn = ++turns; const t0 = Date.now(); const dbs = new Set(); let live = null;
  const url = db => { const u = new URL(o.pg); u.pathname = '/' + db; return u.toString(); }, drop = async db => { await admin.query(`DROP DATABASE IF EXISTS "${db}" WITH (FORCE)`); dbs.delete(db); }, make = async db => { await admin.query(`CREATE DATABASE "${db}"`); dbs.add(db); };
  const clean = async () => { if (live) await live.kill(); for (const d of [...dbs]) await drop(d).catch(() => {}); admin.end(); fs.rmSync(dir, { recursive: true, force: true }); };
  const stopNow = async () => { await clean(); process.exit(130); }; process.on('SIGINT', stopNow); process.on('SIGTERM', stopNow);
  const add = (c, f, ms) => { results.push({ id: c.id, folder: c.folder, norm: c.norm, mechanism: c.mechanism, passed: !f, ms, ...(f ? { failure: f } : {}) }); if (f && !o.quiet) console.log(`\nFAILED ${c.id} (${c.mechanism})\n  norm      ${c.says}\n  call      ${f.call}${f.at ? ` at ${f.at}` : ''}: ${f.request}\n  expected  ${String(f.expected).replaceAll('\n', '\n            ')}\n  received  ${String(f.received).replaceAll('\n', '\n            ')}${f.difference ? `\n  first     ${f.difference}` : ''}`); };
  try {
    
    for (let n = 0; n < plan.length; n++) {
      const g = plan[n], d = path.join(dir, String(n)), file = path.join(d, 'order.json'), key = 'gauge-office-key-0001', adminName = g.sheet.actor?.admin_key; fs.mkdirSync(d);
      const left = [...g.cases]; for (let round = 0; left.length; round++) {
        const db = `gauge_${process.pid}x${turn}_${g.refused ? 'r_' + n : `${n}_${round}`}`; const env = { DATABASE_URL: url(db), PORT: String(o.port), ORDER_FILE: file, ENGINE_TEST_CLOCK: 'on', ...(adminName ? { [adminName]: key } : {}), ...g.env }; for (const k of Object.keys(env)) if (env[k] === null) delete env[k];
        const e = live = new Engine(o.engine, env, o.port), ctx = { engine: e, sheet: g.sheet, adminKey: key, write: x => { let s = JSON.parse(g.text); for (const y of plain(x.change ?? [])) setAt(s, y.at, y.value); if (x.reorder) s = Object.fromEntries(Object.entries(s).reverse()); fs.writeFileSync(file, x.reorder ? JSON.stringify(s, null, 2) : JSON.stringify(s)); } };
        fs.writeFileSync(file, g.text); await make(db); const t = Date.now(); e.start();
        if (g.refused) {
          const c = left.shift(), want = c.refused.code, code = await e.ended(15000); if (code === undefined) await e.kill(); const lines = e.err.split('\n').flatMap(l => { try { const x = JSON.parse(l); return x && typeof x === 'object' && 'load' in x ? [x.load] : []; } catch { return []; } }), touched = (await pg(o.pg, db).then(async p => { const r = await p.query("SELECT 1 FROM pg_namespace WHERE nspname = 'engine'"); p.end(); return r; })).length > 0;
          const ok = code === 2 && lines.length > 0 && lines.every(l => l === want) && !touched; add(c, ok ? null : { call: 0, request: 'start with a sheet that must be refused', expected: `exit code 2, on standard error lines {"load":"${want}",…} and no other code, no schema "engine"`, received: `${code === undefined ? 'it went on running' : `exit code ${code}`}, codes: ${lines.join(', ') || 'none'}${touched ? ', and the schema "engine" exists' : ''}\n${cut(e.err, 600)}` }, Date.now() - t);
          await drop(db); continue; // a database of its own: one that started by mistake cannot harm the next
        }
        if (!await e.ready()) { const f = { call: 0, request: 'start of the engine', expected: 'GET /health answers 200', received: `${e.code === undefined ? 'no answer in 45 seconds' : `exit code ${e.code}`}\n${cut(e.err.slice(0, 1200))}` }; for (const c of left.splice(0)) add(c, f, 0); }
        while (left.length) { const c = left.shift(), t1 = Date.now(); let f; if (o.mark) ctx.mark = `${n}.${g.cases.indexOf(c)}`; try { f = await runCase(c, ctx); } catch (x) { f = { call: 0, request: 'the case could not go on', expected: '', received: x.stack }; } add(c, f, Date.now() - t1); if (f && /no answer|ECONN|socket hang up/.test(String(f.received))) await e.ended(1500); if (e.code !== undefined) break; } // an engine that ended begins again on an empty database
        if (e.code === undefined) await e.stop(); await drop(db);
      }
      live = null;
    }
  } finally { process.off('SIGINT', stopNow); process.off('SIGTERM', stopNow); await clean(); }
  return { results, seconds: (Date.now() - t0) / 1000, starts: plan.length };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = {}; for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i]; if (k.startsWith('--')) a[k.slice(2)] = process.argv[i + 1]?.startsWith('--') || process.argv[i + 1] === undefined ? true : process.argv[++i]; }
  if (!a.engine || !['public', 'hidden', 'all'].includes(a.suite ?? 'public') || !['1.0', '1.1', 'all'].includes(a.norm ?? 'all')) { console.error('node run.mjs --engine "<command>" [--pg postgres://postgres@127.0.0.1:55433/postgres] [--suite public|hidden|all] [--norm 1.0|1.1|all] [--port 8141] [--only <id or mechanism>[,…]] [--json <file>]'); process.exit(64); }
  const r = await runSuite({ engine: a.engine, pg: a.pg ?? 'postgres://postgres@127.0.0.1:55433/postgres', suite: a.suite ?? 'public', port: Number(a.port ?? 8141), only: a.only, norm: a.norm, quiet: a.quiet });
  const by = {}; for (const x of r.results) { const m = by[x.mechanism] ??= [0, 0]; m[1]++; if (x.passed) m[0]++; } const all = r.results.filter(x => x.passed).length;
  console.log(''); for (const [m, [p, t]] of Object.entries(by).sort()) console.log(`${m.padEnd(24)} ${String(p).padStart(3)} of ${t}${p < t ? '   <--' : ''}`); for (const v of ['1.0', '1.1']) for (const f of ['public', 'hidden']) { const l = r.results.filter(x => x.norm === v && x.folder === f); if (l.length) console.log(`${`  ${v} ${f}`.padEnd(24)} ${String(l.filter(x => x.passed).length).padStart(3)} of ${l.length}`); } console.log(`${'All'.padEnd(24)} ${String(all).padStart(3)} of ${r.results.length}   (${r.starts} starts, ${r.seconds.toFixed(1)} s)`);
  if (a.json) fs.writeFileSync(a.json, JSON.stringify(r, null, 1)); process.exit(all === r.results.length && all > 0 ? 0 : 1);
}
