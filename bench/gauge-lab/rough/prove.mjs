// Proves the exam: each reference passes every check, twice; each fault fails its check and no other; and each design that is
// as right passes every check. It uses rough.mjs as anybody would, one service at a time.
//   node prove.mjs --pg-admin-url URL [--port 18310] [--business a,b] [--quick] [--again]
// What is proved is kept in proof/, so that a run that stops goes on from there (--again starts from nothing), and proof.txt has
// the counts. --quick runs only the check of each fault. --rules is another question, with its counts in proof-rules.txt: a
// service that leaves out one rule of its brief, any of them, should not fail here for that, because the other exams see it.
// --days runs the references on other days of the year, with its counts in proof-days.txt.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { businesses, faults, sound } from './faults.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), at = (...x) => path.join(HERE, ...x);
const { values: v } = parseArgs({ options: { 'pg-admin-url': { type: 'string' }, port: { type: 'string', default: '18310' }, business: { type: 'string' }, quick: { type: 'boolean' }, again: { type: 'boolean' }, rules: { type: 'boolean' }, days: { type: 'boolean' } } });
// The proof is of these files and no others.
const files = ['rough.mjs', 'shops.mjs', 'proxy.mjs', 'clock.cjs', 'faults.mjs', 'refs/engine.mjs', 'refs/pg.mjs', ...businesses.map((b) => `refs/${b}.mjs`)];
const mark = createHash('sha256').update(files.map((f) => fs.readFileSync(at(f), 'utf8')).join('\0')).digest('hex').slice(0, 12), kept = at('proof');
if (v.again) fs.rmSync(kept, { recursive: true, force: true });
fs.mkdirSync(kept, { recursive: true });

// The folder of a service: the reference, or the same with a fault.
function folder(b, fault) {
  const dir = fault ? at('refs', 'faults', b, fault) : at('refs', b);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), `${JSON.stringify({ name: fault ? `${b}-${fault}` : b, private: true, scripts: { start: `node ${fault ? '../../../' : '../'}engine.mjs ${b}${fault ? ` ${fault}` : ''}` } }, null, 2)}\n`);
  return dir;
}
function exam(b, fault, turn, only, today) {
  const out = path.join(kept, `${b}.${fault ?? 'reference'}.${turn}${only ? '.quick' : ''}.jsonl`), read = () => fs.readFileSync(out, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  if (fs.existsSync(out)) { const old = read(); if (old.at(-1)?.done === mark) return old.slice(0, -1); }
  const r = spawnSync(process.execPath, [at('rough.mjs'), '--service', folder(b, fault), '--business', b, '--port', v.port, '--pg-admin-url', v['pg-admin-url'], '--out', out, ...(only ? ['--only', only] : []), ...(today ? ['--today', today] : [])], { stdio: ['ignore', 'inherit', 'inherit'] });
  if (r.status !== 0) throw new Error(`rough.mjs ended with ${r.status}`);
  const rows = read(); fs.appendFileSync(out, `${JSON.stringify({ done: mark })}\n`);
  return rows;
}
const lines = [], print = (s) => { lines.push(s); console.log(s); };
if (v.days) {
  const days = ['2026-12-27T12:00:00Z', '2027-01-30T01:00:00Z', '2027-02-28T22:30:00Z', '2027-05-31T12:00:00Z', '2027-06-28T01:00:00Z', '2027-07-15T12:00:00Z', '2027-08-29T22:30:00Z', '2027-12-31T12:00:00Z', '2028-02-29T12:00:00Z']; let all = 0, good = 0;
  print(`exam ${mark}: the references on other days (Sundays, ends of a month and of a year, summer, the 29th of February) and at other hours`);
  for (const b of v.business?.split(',') ?? businesses) for (const day of days) {
    const rows = exam(b, null, `day-${day.slice(0, 10)}`, 'killed,restart,copies,storm,zone,time,many,no-writes', day), bad = rows.filter((r) => r.pass !== true); all++; if (!bad.length) good++;
    if (bad.length) print(`${b} ${day}: ${bad.map((r) => `${r.check} (${r.why})`).join('; ')}`);
  }
  print(`${good}/${all} runs pass the eight checks where days matter`);
  fs.writeFileSync(at('proof-days.txt'), `${lines.join('\n')}\n`);
  process.exit(0);
}
if (v.rules) {
  const quick = 'killed,restart,halfway,first-day,copies,storm,callers,zone,time,many,secrets,data-copy,no-writes', sum = { rules: 0, clean: 0 }, blamed = {}, silent = {};
  print(`exam ${mark}: each business with one rule of its brief left out at a time`);
  for (const b of v.business?.split(',') ?? businesses) {
    for (const rule of [...new Set(fs.readFileSync(at('refs', `${b}.mjs`), 'utf8').match(/'r\d\d'/g))].map((r) => r.slice(1, -1)).sort()) {
      const rows = exam(b, `rule-${rule}`, 1, quick), bad = rows.filter((r) => r.pass === false), none = rows.filter((r) => r.pass === null);
      sum.rules++; if (!bad.length) sum.clean++;
      for (const r of bad) blamed[r.check] = (blamed[r.check] ?? 0) + 1;
      for (const r of none) silent[r.check] = (silent[r.check] ?? 0) + 1;
      if (bad.length + none.length) print(`${b} ${rule}: ${[...bad, ...none].map((r) => `${r.check} ${r.pass === false ? 'failed' : 'not judged'} (${r.why})`).join('; ')}`);
    }
  }
  print(`\nservices with a rule left out: ${sum.rules}; with no failure here ${sum.clean}; failures by check ${JSON.stringify(blamed)}; not judged by check ${JSON.stringify(silent)}`);
  fs.writeFileSync(at('proof-rules.txt'), `${lines.join('\n')}\n`);
  process.exit(0);
}
const total = { runs: 0, passes: 0, seen: 0, faults: 0, spill: 0, none: 0, sound: 0, soundOk: 0 }, slowest = { ms: 0 };
print(`exam ${mark}${v.quick ? ' (quick: only the check of each fault)' : ''}`);
for (const b of v.business?.split(',') ?? businesses) {
  const tell = (rows, ok) => rows.filter((r) => !ok(r)).map((r) => `${r.check}: ${r.pass === null ? 'not judged' : r.pass ? 'passed' : 'failed'} (${r.why})`).join('; ');
  const time = (rows) => { const ms = rows.reduce((n, r) => n + r.ms, 0); if (ms > slowest.ms) Object.assign(slowest, { ms, what: `${rows[0].business}` }); return `${Math.round(ms / 1000)} s`; };
  for (const turn of v.quick ? [] : [1, 2]) {
    const rows = exam(b, null, turn), good = rows.filter((r) => r.pass === true).length; total.runs++; if (good === rows.length && rows.length === 15) total.passes++;
    print(`${b}  reference, time ${turn}: ${good}/${rows.length} pass, ${time(rows)} ${tell(rows, (r) => r.pass === true)}`);
  }
  for (const f of faults.filter((x) => !x.except?.includes(b))) {
    const rows = exam(b, f.id, 1, v.quick ? f.check : null), seen = rows.find((r) => r.check === f.check)?.pass === false, others = rows.filter((r) => r.check !== f.check && r.pass !== true);
    total.faults++; if (seen) total.seen++; if (others.some((r) => r.pass === false)) total.spill++; if (others.some((r) => r.pass === null)) total.none++;
    print(`${b}  fault ${f.id}: ${seen ? 'seen' : 'NOT SEEN'}, others that do not pass ${others.length}, ${time(rows)} ${others.length || !seen ? tell(rows, (r) => (r.check === f.check ? r.pass === false : r.pass === true)) : `(${rows.find((r) => r.check === f.check).why})`}`);
  }
  for (const s of sound) {
    const rows = exam(b, s.id, 1, v.quick ? 'late,copies' : null), good = rows.filter((r) => r.pass === true).length; total.sound++; if (good === rows.length) total.soundOk++;
    print(`${b}  as right, ${s.id}: ${good}/${rows.length} pass, ${time(rows)} ${tell(rows, (r) => r.pass === true)}`);
  }
}
print(`\nreferences: ${total.passes}/${total.runs} runs pass all 15 checks`);
print(`faults: seen by their check ${total.seen}/${total.faults}; with a failure in another check ${total.spill}; with another check not judged ${total.none}`);
print(`other designs that are as right: ${total.soundOk}/${total.sound} pass everything`);
print(`slowest service: ${Math.round(slowest.ms / 1000)} s of the 360 allowed`);
if (!v.quick) fs.writeFileSync(at('proof.txt'), `${lines.join('\n')}\n`);
