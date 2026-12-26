// Proves the exam: each reference passes every check, twice; each fault fails its own check and no other; and each design that is
// as right passes every check. It uses rough.mjs as anybody would.
//   node prove.mjs --pg-admin-url URL [--port 18340] [--business a,b] [--quick | --places | --days | --rules N] [--again]
// (nothing)   all that, with its counts in proof.txt. For the faults, `late`, that only waits for a minute, runs apart on the ports
//             that follow, three at a time; references and other designs do everything in one run.
// --quick     only the own check of each fault, to see soon that something is wrong
// --places    each place of each business that can have a fault of its own, with the check for it: proof-places.txt
// --days      the references on other days of the year and at other hours: proof-days.txt
// --rules N   N services that leave out one rule of their brief, chosen by lot (all with 0): proof-rules.txt. Such a service should
//             not fail here for that, because the other exams see it.
// What is proved is kept in proof/, so that a run that stops goes on from there. --again starts from nothing.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { businesses, everywhere, faultsOf, rulesOf, sound } from './faults.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), at = (...x) => path.join(HERE, ...x), CHECKS = 20;
const { values: v } = parseArgs({ options: { 'pg-admin-url': { type: 'string' }, port: { type: 'string', default: '18340' }, business: { type: 'string' }, quick: { type: 'boolean' }, places: { type: 'boolean' }, days: { type: 'boolean' }, rules: { type: 'string' }, again: { type: 'boolean' } } });
const chosen = v.business?.split(',') ?? businesses;
// The proof is of these files and no others.
const files = ['rough.mjs', 'shops.mjs', 'proxy.mjs', 'clock.cjs', 'faults.mjs', 'refs/engine.mjs', 'refs/pg.mjs', ...businesses.map((b) => `refs/${b}.mjs`)];
const digest = (text) => createHash('sha256').update(text).digest('hex'), mark = digest(files.map((f) => fs.readFileSync(at(f), 'utf8')).join('\0')).slice(0, 12), kept = at('proof');
if (v.again) fs.rmSync(kept, { recursive: true, force: true });
fs.mkdirSync(kept, { recursive: true });

// The folder of a service: the reference, or the same with a fault.
function folder(b, fault) {
  const dir = fault ? at('refs', 'faults', b, fault.replace(':', '_')) : at('refs', b), text = `${JSON.stringify({ name: b, private: true, scripts: { start: `node ${fault ? '../../../' : '../'}engine.mjs ${b}${fault ? ` ${fault}` : ''}` } }, null, 2)}\n`, file = path.join(dir, 'package.json');
  fs.mkdirSync(dir, { recursive: true }); if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) fs.writeFileSync(file, text);
  return dir;
}
async function exam(b, fault, turn, args = [], lane = 0) {
  const out = path.join(kept, `${b}.${(fault ?? 'reference').replace(':', '_')}.${turn}.jsonl`), read = () => fs.readFileSync(out, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  if (fs.existsSync(out)) { const old = read(); if (old.at(-1)?.done === mark) return old.slice(0, -1); }
  const began = Date.now(), child = spawn(process.execPath, [at('rough.mjs'), '--service', folder(b, fault), '--business', b, '--port', String(Number(v.port) + 6 * lane), '--pg-admin-url', v['pg-admin-url'], '--out', out, ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
  const code = await new Promise((r) => child.on('close', r)); if (code !== 0) throw new Error(`rough.mjs ended with ${code}`);
  const rows = read(); rows[0].whole = Date.now() - began; fs.writeFileSync(out, [...rows, { done: mark }].map((r) => `${JSON.stringify(r)}\n`).join(''));
  return rows;
}
const lines = [], print = (s) => { lines.push(s); console.log(s); }, keep = (name) => fs.writeFileSync(at(name), `${lines.join('\n')}\n`);
const tell = (rows, ok) => rows.filter((r) => !ok(r)).map((r) => `${r.check}: ${r.pass === null ? 'not judged' : r.pass ? 'passed' : 'failed'} (${r.why})`).join('; ');
const why = (rows, check) => rows.find((r) => r.check === check)?.why;

if (v.days) {
  const days = ['2026-12-27T12:00:00Z', '2027-01-30T01:00:00Z', '2027-02-28T22:30:00Z', '2027-05-31T12:00:00Z', '2027-06-28T01:00:00Z', '2027-07-15T12:00:00Z', '2027-08-29T22:30:00Z', '2027-12-31T12:00:00Z', '2028-02-29T12:00:00Z']; let all = 0, good = 0, asked = 0;
  print(`exam ${mark}: the references on other days (Sundays, ends of a month and of a year, summer, the 29th of February) and at other hours, all checks but late`);
  for (const b of chosen) for (const day of days) {
    const rows = await exam(b, null, `day-${day.slice(0, 10)}`, ['--today', day, '--skip', 'late']), bad = rows.filter((r) => r.pass !== true); all++; if (!bad.length) good++; if (rows.every((r) => r.why === 'as it should')) asked++;
    if (bad.length) print(`${b} ${day}: ${tell(rows, (r) => r.pass === true)}`);
  }
  print(`${good}/${all} runs pass the ${CHECKS - 1} checks; in ${asked} every part of every check could be asked`); keep('proof-days.txt'); process.exit(0);
}
if (v.rules !== undefined) {
  // By lot, but the same lot for whoever does it again: in the order of a digest of the name.
  const all = chosen.flatMap((b) => rulesOf(b).map((r) => [b, r])).sort((x, y) => (digest(x.join()) < digest(y.join()) ? -1 : 1)), some = all.slice(0, Number(v.rules) || all.length), blamed = {}, silent = {}; let clean = 0;
  print(`exam ${mark}: services with one rule of their brief left out, ${some.length} of ${all.length}, by lot; all checks but late`);
  for (const [b, r] of some) {
    const rows = await exam(b, r, 'rule', ['--skip', 'late']), bad = rows.filter((x) => x.pass === false), none = rows.filter((x) => x.pass === null); if (!bad.length) clean++;
    for (const x of bad) blamed[x.check] = (blamed[x.check] ?? 0) + 1; for (const x of none) silent[x.check] = (silent[x.check] ?? 0) + 1;
    if (bad.length + none.length) print(`${b} ${r}: ${tell(rows, (x) => x.pass === true)}`);
  }
  print(`\nwith no failure here ${clean}/${some.length}; failures by check ${JSON.stringify(blamed)}; not judged by check ${JSON.stringify(silent)}`); keep('proof-rules.txt'); process.exit(0);
}
if (v.places || v.quick) {
  let all = 0, seen = 0; print(`exam ${mark}: ${v.places ? 'each place that can have a fault of its own' : 'the faults'}, with the check for it only`);
  for (const b of chosen) for (const f of v.places ? everywhere(b) : faultsOf(b)) { const rows = await exam(b, f.id, 'own', ['--only', f.check]); all++; if (rows[0].pass === false) seen++; print(`${b}  ${f.id}: ${rows[0].pass === false ? 'seen' : 'NOT SEEN'} (${rows[0].why})`); }
  print(`\nseen ${seen}/${all}`); if (v.places) keep('proof-places.txt'); process.exit(0);
}

const total = { runs: 0, passes: 0, seen: 0, faults: 0, spill: 0, none: 0, sound: 0, soundOk: 0 }, slowest = { ms: 0 }, each = {};
print(`exam ${mark}`);
const time = (b, rows) => { const ms = rows[0].whole; if (ms > slowest.ms) Object.assign(slowest, { ms, what: b }); return `${Math.round(ms / 1000)} s`; };
const work = chosen.flatMap((b) => faultsOf(b).map((f) => [b, f])), todo = work.values(), late = new Map(); let over = false;
const aside = Promise.all([1, 2, 3].map(async (lane) => { for (const [b, f] of todo) { if (over) return; late.set(`${b} ${f.id}`, (await exam(b, f.id, 'late', ['--only', 'late'], lane))[0]); } }));
for (const b of chosen) for (const turn of [1, 2]) {
  const rows = await exam(b, null, turn), good = rows.filter((r) => r.pass === true).length; total.runs++; if (good === rows.length && rows.length === CHECKS) total.passes++;
  print(`${b}  reference, time ${turn}: ${good}/${rows.length} pass, ${time(b, rows)} ${tell(rows, (r) => r.why === 'as it should')}`);
}
for (const b of chosen) for (const s of sound) {
  const rows = await exam(b, s.id, 1), good = rows.filter((r) => r.pass === true).length; total.sound++; if (good === rows.length) total.soundOk++;
  print(`${b}  as right, ${s.id}: ${good}/${rows.length} pass, ${time(b, rows)} ${tell(rows, (r) => r.why === 'as it should')}`);
}
const first = new Map(); for (const [b, f] of work) first.set(`${b} ${f.id}`, await exam(b, f.id, 'all', ['--skip', 'late']));
await aside;
for (const [b, f] of work) {
  const rows = [...first.get(`${b} ${f.id}`), late.get(`${b} ${f.id}`)], seen = rows.find((r) => r.check === f.check)?.pass === false, others = rows.filter((r) => r.check !== f.check && r.pass !== true), n = each[f.check] ??= [0, 0];
  total.faults++; n[1]++; if (seen) { total.seen++; n[0]++; } if (others.some((r) => r.pass === false)) total.spill++; if (others.some((r) => r.pass === null)) total.none++;
  print(`${b}  fault ${f.id}: ${seen ? 'seen' : 'NOT SEEN'} by ${f.check} (${why(rows, f.check)})${others.length ? `; others that do not pass: ${tell(others, () => false)}` : ''}`);
}
print(`\nreferences: ${total.passes}/${total.runs} runs pass all ${CHECKS} checks`);
print(`faults: seen by their check ${total.seen}/${total.faults}; with a failure in another check ${total.spill}; with another check not judged ${total.none}`);
print(`by check: ${Object.entries(each).map(([c, n]) => `${c} ${n.join('/')}`).join(', ')}`);
print(`other designs that are as right: ${total.soundOk}/${total.sound} pass everything`);
print(`slowest of those services: ${Math.round(slowest.ms / 1000)} s of the 360 allowed (${slowest.what})`);
keep('proof.txt'); process.exit(0);
