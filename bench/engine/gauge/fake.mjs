#!/usr/bin/env node
// An engine that knows nothing: it answers what the cases expect, so that selftest.mjs can test the runner. It can be told to answer one thing wrong.
//   node fake.mjs --suite all [--alter status|cent|missing|extra|code|sale|lost|crash|load] ; the runner must be called with mark: true
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { loadSuite, makePlan, show, Num } from './run.mjs';
const arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? undefined : process.argv[i + 1]; }, alter = arg('alter');
const obj = v => v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Num), num = x => Number(x.text), cases = loadSuite(arg('suite') ?? 'all', arg('only'));

/* Which wrong answer is possible in which case, and where. selftest.mjs asks this too. */
export const KINDS = ['status', 'cent', 'missing', 'extra', 'code', 'sale', 'lost', 'crash', 'load'];
const answers = c => (c.calls ?? []).flatMap((x, i) => x.restart ? [] : x.together ? [] : [{ i, e: x.expect }]);
const walk = (v, f, at = []) => { if (Array.isArray(v)) return v.map((x, i) => walk(x, f, [...at, i])).find(Boolean); if (obj(v)) { if (Object.keys(v).some(k => k[0] === '$')) return undefined; return f(v, at) ?? Object.entries(v).map(([k, x]) => walk(x, f, [...at, k])).find(Boolean); } return f(v, at); };
export function place(c, kind) {
  if (kind === 'load') return c.refused ? { load: true } : null; if (c.refused) return null;
  if (kind === 'crash') return c.id.length % 11 === 0 && !c.alone && answers(c).length ? { i: answers(c).at(-1).i } : null;
  const l = answers(c).reverse();                                              // as late as possible
  if (kind === 'status') return l[0] ? { i: l[0].i } : null;
  if (kind === 'sale' || kind === 'lost') { for (const [i, x] of c.calls.entries()) if (x.together && x.expect.answers.length > 1 && x.expect.answers.every(a => a.times)) return { i }; return null; }
  for (const { i, e } of l) if ('body' in e) {
    if (kind === 'cent') { const at = walk(e.body, (v, at) => v instanceof Num && /^-?\d+$/.test(v.text) ? { at } : undefined); if (at) return { i, ...at }; }
    if (kind === 'missing') { const at = walk(e.body, (v, at) => obj(v) && Object.keys(v).length ? { at, key: Object.keys(v).at(-1) } : undefined); if (at) return { i, ...at }; }
    if (kind === 'extra' && e.match === 'exact') { const at = walk(e.body, (v, at) => obj(v) ? { at } : undefined); if (at) return { i, ...at }; }
    if (kind === 'code' && num(e.status) >= 400) { const at = walk(e.body, (v, at) => typeof v === 'string' ? { at } : undefined); if (at) return { i, ...at }; }
  }
  return null;
}

if (process.env.ORDER_FILE) {
  const plan = makePlan(cases), [, , n, round] = new URL(process.env.DATABASE_URL ?? 'x://x/x').pathname.slice(1).split('_'), text = (() => { try { return fs.readFileSync(process.env.ORDER_FILE, 'utf8'); } catch { return null; } })();
  if (n === undefined || n === 'r') { // a sheet that must be refused: the group is the folder that the runner made for the sheet
    const g = plan[Number(process.env.GAUGE_GROUP ?? path.basename(path.dirname(process.env.ORDER_FILE)))] ?? plan.find(g => g.refused && 'ORDER_FILE' in g.env && Object.entries(g.env).every(([k, v]) => (process.env[k] ?? null) === v) && Object.keys(g.env).length), c = g.cases[0];
    console.error(JSON.stringify({ load: alter === 'load' ? 'bad_luck' : c.refused.code, at: '/' })); process.exit(2);
  }
  const g = plan[Number(n)], file = path.join(path.dirname(process.env.ORDER_FILE), `fake-${process.env.DATABASE_URL.split('/').pop()}.json`), kept = round === undefined ? {} : fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { starts: 0, vars: {}, next: 1000 };
  const vars = {}; for (const [k, v] of Object.entries(kept.vars)) vars[k] = v.n ? new Num(v.n) : v.s;
  const restarts = g.cases.flatMap(c => c.calls.filter(x => x.restart)), mine = restarts[kept.starts - 1]; kept.starts++; const save = () => { kept.vars = Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, v instanceof Num ? { n: v.text } : { s: v }])); fs.writeFileSync(file, JSON.stringify(kept)); }; save();
  if (mine?.exit) process.exit(num(mine.exit));
  const groups = {}, make = m => { const x = /\^?\[(.+?)\]\{(\d+)\}/.exec(m); if (!x) return String(kept.next++); const all = [...Array(127).keys()].map(i => String.fromCharCode(i)).filter(ch => new RegExp(`[${x[1]}]`).test(ch)); let k = kept.next++, s = ''; while (s.length < Number(x[2])) { s += all[k % all.length]; k = Math.floor(k / all.length); } return s; };
  const value = (v, G, at) => { if (Array.isArray(v)) return v.map(x => value(x, G, at)); if (!obj(v)) return v; if (!Object.keys(v).some(k => k[0] === '$')) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, value(x, G, at)]));
    let r = '$is' in v ? vars[v.$is] : '$any' in v ? at : '$match' in v ? make(v.$match) : undefined; if ('$each' in v) r = (G.each[show(v.$each)] ??= [...v.$each]).shift(); if ('$same' in v) r = G.same[v.$same] ??= new Num(String(kept.next++)); r ??= new Num(String(kept.next++)); if ('$save' in v) vars[v.$save] = r; if ('$same' in v) vars[v.$same] = r; return r; };
  const out = (res, st, body, h = {}) => { const b = Buffer.from(body === undefined ? '' : show(body)); res.writeHead(st, { 'content-type': 'application/json', ...h, 'Content-Length': b.length }); res.end(b); };
  const server = http.createServer({ maxHeaderSize: 1 << 20, headersTimeout: 0, requestTimeout: 0 }, (req, res) => {
    req.resume(); req.on('end', () => {
      const m = req.headers['x-gauge']; if (!m) return out(res, 200, { status: 'ok' }); const [, ci, i, k] = m.split('.').map(Number), c = g.cases[ci], x = c.calls[i], p = alter && alter !== 'load' ? place(c, alter) : null, hit = p?.i === i; if (hit && alter === 'crash') process.exit(9);
      if (x.together) {
        const G = groups[`${ci}.${i}`] ??= { same: {}, each: {}, list: null }; if (!G.list) { const total = x.calls.reduce((a, y) => a + (y.times ? num(y.times) : 1), 0); G.list = x.expect.answers.flatMap(a => Array(num(a.times ?? a.min)).fill(a)); for (const a of x.expect.answers) for (let t = num(a.times ?? a.min); a.max && t < num(a.max) && G.list.length < total; t++) G.list.push(a); if (hit) { const a = x.expect.answers; if (alter === 'sale') G.list[G.list.length - 1] = a[0]; else G.list[0] = a.at(-1); } }
        const a = G.list.shift(), body = value(a.body, G, x.calls[0].at); save(); return out(res, num(a.status), body);
      }
      let st = num(x.expect.status), body = 'body' in x.expect ? value(x.expect.body, { same: {}, each: {} }, x.at) : undefined; save();
      if (hit) { if (alter === 'status') st = st === 200 ? 201 : 200; else { const at = [...p.at]; let o = { r: body }, key = 'r'; if (alter === 'missing' || alter === 'extra') { for (const y of at) { o = o[key]; key = y; } o = o[key]; if (alter === 'missing') delete o[p.key]; else o.zz_extra = null; } else { for (const y of at) { o = o[key]; key = y; } o[key] = alter === 'cent' ? new Num(String(BigInt(o[key].text) + 1n)) : o[key] + 'x'; body = p.at.length ? body : o.r; } } }
      out(res, st, body, x.expect.headers ? Object.fromEntries(Object.entries(x.expect.headers)) : {});
    });
  });
  server.on('clientError', (e, s) => s.destroy()); server.listen(Number(process.env.PORT), '127.0.0.1'); process.on('SIGTERM', () => { server.close(); server.closeAllConnections(); process.exit(0); });
}
