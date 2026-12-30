// The first version of the line, with one command: from an order to an application with its screens.
//   node make.mjs --order FILE --out DIR --pg-admin-url URL [--modules DIR] [--model haiku] [--max-cost-usd 3] [--port 8080] [--have PROJECT]     --have: the application is already made, and only what comes after the finish is done. --until finish | repair | table | prove: it stops there. --table: in place of breaking and repairing, a table of what has to hold when things go wrong. --recall: with --have, what was put right in the pieces since the application was made goes into it (pieces/NOTICES.md), and nothing else. --from prove: with --have, nobody tries to break it again, and OUT/promises.json can have only some of the promises
// server (one session, E49) -> what is left of the order, until nothing is (four at most) -> screens (one session for each kind of person, with the finished pieces) -> finish (somebody lives a day in it) -> break and repair (somebody tries to break it, and somebody else puts right what they saw) -> prove (each promise of the order has a proof that does it on the screens, and somebody who has not built it says whether it was kept, promises.mjs) -> touch (somebody looks at each picture, viewer.mjs, and what they say is put right).
// Nobody goes on by saying that they have finished: after each station the gate (gate.mjs) builds and starts what they left on an empty database. If it stays closed, a session mends it, up to two times. From the screens on, it also looks at each page as each person (eyes.mjs).
// The order comes from the door (person.mjs). If it stops, the same command goes on from the last station that ended. Nothing is ever deleted.
// A session whose money, time or head runs out hands over to a fresh one, up to two times. OUT/line.json says what each cost.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gate, onlyUnkept, refused, report } from './gate.mjs';
import { heapsOf, leftOf, takeBack, written as promised } from './promises.mjs';
import { numbersOf } from './proofs.mjs';
import { heaps, unanswered, written } from './viewer.mjs';

const { values: v } = parseArgs({ options: { order: { type: 'string' }, out: { type: 'string' }, 'pg-admin-url': { type: 'string' }, modules: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '3' }, port: { type: 'string', default: '8080' }, have: { type: 'string' }, until: { type: 'string' }, from: { type: 'string' }, held: { type: 'string' }, table: { type: 'boolean', default: false }, recall: { type: 'boolean', default: false } } });
if (!v.order || !v.out || !v['pg-admin-url']) { console.error('usage: node make.mjs --order FILE --out DIR --pg-admin-url URL'); process.exit(2); }
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.resolve(v.out), done = [], onPort = (t) => t.replaceAll('8080', v.port);
const read = (f) => fs.readFileSync(path.join(here, 'requests', `${f}.md`), 'utf8'), piece = (n) => path.join(here, 'pieces', n);
const HANDS_OVER = /cost|timeout|compact|refill|max_turns/i, total = (k) => done.reduce((a, s) => a + (s[k] || 0), 0);
fs.mkdirSync(path.join(out, 'requests'), { recursive: true });
const PROOFS = `checks/prove.mjs=${path.join(here, 'proofs.mjs')},checks/world.mjs=${path.join(here, 'world.mjs')}`; process.env.WORLD_PORT ??= String(8390 + 2 * (Number(v.port) % 400)); // two lines at once do not read each other's messages

const ended = () => `MAKE-DONE ${project}: ${done.length} sessions, ${total('minutes').toFixed(0)} min, $${total('costUsd').toFixed(2)}`;

let project = v.have ? path.join(out, '0-start') : path.join(out, '0-skeleton');
// Each run has its own copy with its own port written in it: two that began from the same application would try each other's server.
if (v.have && !fs.existsSync(project)) {
  const from = path.resolve(v.have), file = path.join(project, 'package.json');
  fs.cpSync(from, project, { recursive: true, filter: (f) => !/^[\\/](node_modules|\.next|\.git)([\\/]|$)/.test(f.slice(from.length)) });
  const of = JSON.parse(fs.readFileSync(file, 'utf8')); of.scripts.start = of.scripts.start?.replace(/(-p |--port[= ])\d+/, `$1${v.port}`); fs.writeFileSync(file, `${JSON.stringify(of, null, 2)}\n`);
}
if (!v.have && !fs.existsSync(project)) {
  // It is made beside and given its name at the end: a skeleton that was cut half way is never taken for a whole one.
  const to = path.join(out, `skeleton-${Date.now()}`), file = path.join(to, 'package.json');
  fs.cpSync(path.join(here, '..', 'stacks', 'nextjs', 'skeleton'), to, { recursive: true });
  for (const f of ['package.json', 'Dockerfile', 'README.md']) fs.writeFileSync(path.join(to, f), onPort(fs.readFileSync(path.join(to, f), 'utf8')));
  for (const p of ['turns', 'entry', 'provider', 'interface', 'agent']) fs.cpSync(piece(p), path.join(to, p), { recursive: true });
  const p = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const from of ['interface', 'agent']) Object.assign(p.dependencies, JSON.parse(fs.readFileSync(path.join(piece(from), 'needs.json'), 'utf8')));
  fs.writeFileSync(file, `${JSON.stringify(p, null, 2)}\n`); fs.renameSync(to, project);
}

// What the shared libraries lack, each session would install again for itself, with hundreds of megabytes.
if (v.modules) {
  const held = [path.join(path.resolve(v.modules), 'node_modules'), path.resolve(v.modules)].find((d) => fs.existsSync(d));
  const lacks = Object.keys(JSON.parse(fs.readFileSync(path.join(project, 'package.json'), 'utf8')).dependencies ?? {}).filter((d) => !fs.existsSync(path.join(held, d)));
  if (lacks.length) console.log(`the shared libraries lack ${lacks.join(', ')}: each session will install them for itself`);
}

// What a station leaves has to pass the gate, or it does not go on. What the gate said is kept beside the station.
async function station(name, request, add, need) {
  work(name, request, add);
  for (let n = 1; ; n++) {
    const pass = path.join(path.dirname(project), 'gate.json');
    if (!fs.existsSync(pass)) fs.writeFileSync(pass, JSON.stringify({ fails: await gate(project, v['pg-admin-url'], Number(v.port), /^[2-5]-/.test(name) && path.join(path.dirname(project), 'look'), need || numbersOf(path.join(project, 'checks', 'promises')).length ? path.join(path.dirname(project), 'proofs') : undefined, need) }, null, 2));
    const { fails } = JSON.parse(fs.readFileSync(pass, 'utf8'));
    console.log(`${name}: the gate ${fails.length ? `stays closed (${fails.map((f) => f.step).join('; ')})` : 'opens'}`);
    if (!fails.length) return;
    if (n > 2) throw new Error(`the gate stays closed after ${name} and two mends`);
    const file = path.join(path.dirname(project), 'GATE.md'); fs.writeFileSync(file, report(fails));
    work(`${name}-mend-${n}`, read('mend'), `GATE.md=${file},interface/look.mjs=${path.join(piece('interface'), 'look.mjs')},${PROOFS}`); // with the same eyes that the gate has
  }
}

function work(name, request, add) {
  for (const shift of ['', '-relay-1', '-relay-2']) {
    const n = name + shift, dir = path.join(out, n), file = path.join(out, 'requests', `${n}.md`);
    if (fs.existsSync(dir) && !fs.existsSync(path.join(dir, 'session.json'))) { fs.mkdirSync(path.join(out, 'cut'), { recursive: true }); fs.renameSync(dir, path.join(out, 'cut', `${n}-${Date.now()}`)); }
    if (!fs.existsSync(dir)) {
      const left = Number(v['max-cost-usd']) - total('costUsd');
      if (left < 0.15) throw new Error(`the limit of ${v['max-cost-usd']} dollars is spent before ${n}`);
      fs.writeFileSync(file, onPort((shift ? `${read('relay')}\n` : '') + request));
      const args = ['session.mjs', '--project', project, '--request', file, '--out', dir, '--pg-admin-url', v['pg-admin-url'], '--model', v.model, '--window', '100000', '--max-cost-usd', String(Math.min(left, 1)), '--timeout-min', '60'];
      if (add && !shift) args.push('--add', add);
      if (v.modules) args.push('--modules', v.modules);
      if (spawnSync('node', args, { cwd: here, stdio: ['ignore', 'inherit', 'inherit'] }).status !== 0) throw new Error(`the station ${n} failed`);
    }
    const s = JSON.parse(fs.readFileSync(path.join(dir, 'session.json'), 'utf8'));
    done.push({ name: n, ended: s.ended, minutes: s.minutes, costUsd: s.costUsd, turns: s.turns });
    fs.writeFileSync(path.join(out, 'line.json'), JSON.stringify({ stations: done, minutes: total('minutes'), costUsd: total('costUsd') }, null, 2));
    project = path.join(dir, 'project');
    if (s.ended === 'done') return;
    if (!HANDS_OVER.test(s.ended)) throw new Error(`the station ${n} did not end: ${s.ended}`);
  }
  throw new Error(`the station ${name} did not end after two relays`);
}

if (!v.have) {
await station('1-server', read('server'), `BRIEF.md=${path.resolve(v.order)}`);
// Whoever builds does not say well how much is missing. So somebody else goes through the order at least once, whatever the first one wrote.
for (let n = 1, before = Infinity; n <= 4; n++) {
  await station(`1-left-${n}`, read('left'));
  const { left } = JSON.parse(fs.readFileSync(path.join(project, 'LEFT.json'), 'utf8'));
  if (!Array.isArray(left)) throw new Error('LEFT.json is not what the line can read');
  console.log(`1-left-${n}: ${left.length} things left`);
  if (!left.length || (left.length >= before && !fs.existsSync(path.join(out, `1-left-${n + 1}`)))) break; // nothing is left, or another round is not going to take it away
  before = left.length;
}
const { screens } = JSON.parse(fs.readFileSync(path.join(project, 'SCREENS.json'), 'utf8'));
for (const s of screens ?? []) s.name = String(s.name ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40); // a name with an accent does not stop the line
if (!Array.isArray(screens) || !screens.length || screens.length > 4 || !screens.every((s) => s.name && s.who?.trim() && s.does?.trim())) throw new Error('SCREENS.json is not what the line can read');
for (const [i, s] of screens.entries()) await station(`2-${i + 1}-${s.name}`, (read('screens') + read('pieces')).replaceAll('@@WHO@@', () => s.who).replaceAll('@@DOES@@', () => s.does));
await station('3-finish', read('finish'));
if (v.until === 'finish') { console.log(ended()); process.exit(0); }
}
if (v.recall) {
  if (!v.have) throw new Error('--recall is for an application that is already made: --have PROJECT');
  const all = fs.readdirSync(path.join(here, 'pieces'), { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative(path.join(here, 'pieces'), path.join(f.parentPath, f.name))).filter((f) => !/^door|pool\.ts$/.test(f));
  await station('3-recall', read('recall'), all.map((f) => `recall/${f}=${path.join(here, 'pieces', f)}`).join(','));
  console.log(ended()); process.exit(0);
}
// The order says what has to happen, and not what must never happen. So one session tries to break what the others believe finished, and another puts right what it saw (E46, E82).
if (v.from !== 'prove' && !v.table) { await station('3-break', read('break')); await station('3-repair', read('repair')); }
if (v.until === 'repair') { console.log(ended()); process.exit(0); }
// Two stations were told to go through the order sentence by sentence, and nobody saw whether they did. So each promise has a number and a proof that does it on the screens, and the gate runs them all.
// A model that has not built it was asked whether the client would take each one as kept, and it is not asked any more: what it took was whole in 83 of 100, and what it refused in 84 (E82).
const state = new Map();
// What is left undone needs a reason, and a reason that is worth something. Eight of ten were left once because "it was not built", and the gate took it (E84). Those go to somebody else at the end, once, and so does each one of a heap that did not pass the gate: there were twenty of those, and ten of them were done.
const comeBack = async (name, list, request) => {
  const not = new Set(list.promises.filter((p) => state.get(p.n)?.kept === false && !state.get(p.n).left).map((p) => p.n));
  const left = list.promises.filter((p) => state.get(p.n)?.left).map((p) => ({ ...p, why: undefined, undone: state.get(p.n).why })); if (!left.length && !not.size) return;
  const file = path.join(out, `${name}-left.json`), to = path.join(out, `${name}-worth.json`); fs.writeFileSync(file, JSON.stringify(left.map(({ n, who, does, sees, undone }) => ({ n, who, does, sees, why: undone })), null, 1));
  if (!left.length) fs.writeFileSync(to, '[]');
  if (!fs.existsSync(to) && spawnSync('node', ['promises.mjs', '--left', file, '--out', to, '--model', v.model], { cwd: here, stdio: ['ignore', 'inherit', 'inherit'] }).status !== 0) throw new Error('nobody has read the reasons');
  const work = new Set(JSON.parse(fs.readFileSync(to, 'utf8')).filter((x) => x.worth === 'work').map((x) => x.n));
  const wrote = path.join(project, 'PROVED.md'); if (fs.existsSync(wrote)) fs.writeFileSync(wrote, takeBack(fs.readFileSync(wrote, 'utf8'), [...work, ...not]));
  for (const [i, h] of heapsOf(list.promises.filter((p) => work.has(p.n) || not.has(p.n)).map((p) => left.find((x) => x.n === p.n) ?? { ...p, why: state.get(p.n).why }), 6).entries()) await proving(`${name}-back-${i + 1}`, h, list, request);
};
const keep = (list) => fs.writeFileSync(path.join(out, list.boxes ? 'held.json' : 'kept.json'), JSON.stringify(list.promises.map((p) => ({ ...p, ...state.get(p.n) })), null, 1));
const proving = async (name, some, list, request = read('prove')) => {
  const file = path.join(out, `${name}.PROMISES.md`); fs.writeFileSync(file, promised(some, list.order));
  const before = project;
  // What a session leaves broken after two mends is not taken: the line goes on from what there was, and those promises are said to be not kept.
  try { await station(name, request, `PROMISES.md=${file},${PROOFS}`, some.map((p) => p.n)); } catch (e) {
    if (!/the gate stays closed/.test(e.message)) throw e;
    const { fails } = JSON.parse(fs.readFileSync(path.join(path.dirname(project), 'gate.json'), 'utf8')), said = refused(fails);
    // Thing by thing, and not heap by heap: when all that is wrong is promises that are not kept, their proofs are put aside and the gate looks again. If it opens, what the others did stays, and those come back with what was left.
    if (onlyUnkept(fails)) {
      const dir = path.join(project, 'checks', 'promises'), aside = path.join(path.dirname(project), 'gate-aside.json');
      for (const n of said.keys()) { const f = path.join(dir, `${n}.mjs`); if (fs.existsSync(f)) fs.renameSync(f, path.join(dir, `${n}.refused.mjs`)); }
      if (!fs.existsSync(aside)) fs.writeFileSync(aside, JSON.stringify({ fails: await gate(project, v['pg-admin-url'], Number(v.port), undefined, path.join(path.dirname(project), 'proofs-aside')) }, null, 2));
      if (!JSON.parse(fs.readFileSync(aside, 'utf8')).fails.length) {
        const wrote = path.join(project, 'PROVED.md'), left = leftOf(fs.existsSync(wrote) ? fs.readFileSync(wrote, 'utf8') : '');
        for (const [n, why] of said) state.set(n, { kept: false, why: `its proof did not pass the gate: ${why}` });
        for (const p of some) if (!said.has(p.n)) state.set(p.n, fs.existsSync(path.join(dir, `${p.n}.mjs`)) ? { kept: true } : { kept: false, why: left.get(p.n) || 'it has no proof', left: left.has(p.n) });
        keep(list);
        console.log(`${name}: ${some.length} promises, ${some.filter((p) => state.get(p.n).kept).length} kept, and ${said.size} put aside because the gate did not take their proof: ${[...said.keys()].join(', ')}`); return;
      }
    }
    project = before; for (const p of some) if (!state.get(p.n)) state.set(p.n, { kept: false, why: `what the session left did not pass the gate${said.has(p.n) ? `: ${said.get(p.n)}` : ''}` });
    keep(list);
    console.log(`${name}: ${some.length} promises, the gate did not open, and the line goes on from what there was`); return;
  }
  const said = path.join(project, 'PROVED.md'), left = leftOf(fs.existsSync(said) ? fs.readFileSync(said, 'utf8') : ''), dir = path.join(project, 'checks', 'promises');
  for (const p of some) state.set(p.n, fs.existsSync(path.join(dir, `${p.n}.mjs`)) ? { kept: true } : { kept: false, why: left.get(p.n) || 'it has no proof', left: left.has(p.n) }); // the gate has run every proof that there is
  keep(list);
  const not = some.filter((p) => !state.get(p.n).kept && !state.get(p.n).left).map((p) => ({ ...p, why: state.get(p.n).why }));
  console.log(`${name}: ${some.length} promises, ${some.filter((p) => state.get(p.n).kept).length} kept, ${not.length} not, ${some.length - not.length - some.filter((p) => state.get(p.n).kept).length} left with a reason`);
};
// With --table, in place of breaking and repairing: what has to hold when things do not go as they should, box by box, with its number and its proof (table.mjs, E84).
if (v.table) {
  const file = path.join(out, 'table.json');
  if (!fs.existsSync(file) && spawnSync('node', ['table.mjs', '--order', path.resolve(v.order), '--out', file, '--model', v.model], { cwd: here, stdio: ['ignore', 'inherit', 'inherit'] }).status !== 0) throw new Error('nobody has made the table');
  const table = JSON.parse(fs.readFileSync(file, 'utf8'));
  const request = `${read('table')}\n${read('prove')}`;
  // --held FILE: the held.json of another run of the same table. What has an answer there is not done again.
  if (v.held) {
    for (const p of JSON.parse(fs.readFileSync(v.held, 'utf8'))) if ('kept' in p) state.set(p.n, { kept: p.kept, why: p.why, left: p.left });
    // What the gate took that day is tried with the gate of today. A proof that it does not take is put aside, and its number comes back with the others.
    const again = path.join(out, 'again.json'), dir = path.join(project, 'checks', 'promises'), modules = path.join(project, 'node_modules');
    if (!fs.existsSync(again)) {
      if (v.modules && !fs.existsSync(modules)) { const held = path.join(path.resolve(v.modules), 'node_modules'), c = spawnSync('cp', ['-al', fs.existsSync(held) ? held : path.resolve(v.modules), modules], { encoding: 'utf8' }); if (c.status !== 0) throw new Error(c.stderr); }
      for (const [f, from] of PROOFS.split(',').map((x) => x.split('='))) fs.copyFileSync(from, path.join(project, f));
      fs.writeFileSync(again, JSON.stringify({ fails: await gate(project, v['pg-admin-url'], Number(v.port), undefined, path.join(out, 'again')) }, null, 2));
    }
    const { fails } = JSON.parse(fs.readFileSync(again, 'utf8')), said = refused(fails);
    for (const [n, why] of said) { state.set(n, { kept: false, why }); const f = path.join(dir, `${n}.mjs`); if (fs.existsSync(f)) fs.renameSync(f, path.join(dir, `${n}.refused.mjs`)); }
    console.log(`of ${numbersOf(dir).length + said.size} proofs that there were, ${said.size} are not taken today: ${[...said.keys()].join(', ')}${fails.length && !said.size ? `. The gate: ${fails.map((f) => f.step).join('; ')}` : ''}`);
  }
  for (const [i, h] of heapsOf(table.promises.filter((p) => !v.held || !state.has(p.n))).entries()) await proving(`3-table-${i + 1}`, h, table, request);
  await comeBack('3-table', table, request);
  if (v.until === 'table') { console.log(ended()); process.exit(0); }
}
const promises = path.join(out, 'promises.json');
if (!fs.existsSync(promises) && spawnSync('node', ['promises.mjs', '--order', path.resolve(v.order), '--out', promises, '--model', v.model], { cwd: here, stdio: ['ignore', 'inherit', 'inherit'] }).status !== 0) throw new Error('nobody has listed the promises');
const list = JSON.parse(fs.readFileSync(promises, 'utf8'));
for (const [i, h] of heapsOf(list.promises).entries()) await proving(`3-prove-${i + 1}`, h, list);
await comeBack('3-prove', list);
if (v.until === 'prove') { console.log(ended()); process.exit(0); }
// Who made the screens lets pass what anybody sees. So somebody looks at each picture that the gate left, as the person who uses it, and a session puts right what they say.
// Each thing has a number and gets an answer. What has none goes to the next session, and at the end once more.
// Twice: the second time they look at what the first one left, and they find what was behind it.
for (const round of ['', 'again-']) {
const seen = path.join(out, `4-${round}seen.json`);
if (!fs.existsSync(seen) && spawnSync('node', ['viewer.mjs', '--look', path.join(path.dirname(project), 'look'), '--out', seen, '--model', v.model], { cwd: here, stdio: ['ignore', 'inherit', 'inherit'] }).status !== 0) throw new Error('nobody could look at the pictures');
let left = [];
const touch = async (name, views) => {
  const file = path.join(out, `${name}.SEEN.md`); fs.writeFileSync(file, written(views));
  await station(name, read('touch'), `SEEN.md=${file},${['look.mjs', 'index.tsx', 'figures.ts', 'interface.css'].map((f) => `interface/${f}=${path.join(piece('interface'), f)}`)}`); // the pieces are of the line: what was put right in them since then comes in here
  const answers = path.join(project, 'TOUCHED.md'), text = fs.existsSync(answers) ? fs.readFileSync(answers, 'utf8') : ''; left.push(...unanswered(views, text));
  console.log(`${name}: ${views.reduce((a, x) => a + x.lines.length, 0)} things, ${unanswered(views, text).reduce((a, x) => a + x.lines.length, 0)} without an answer`);
};
const views = JSON.parse(fs.readFileSync(seen, 'utf8')); if (round) for (const x of views) for (const l of x.lines) l.n += 1000; // TOUCHED.md still has the numbers of the first time
for (const [i, h] of heaps(views).entries()) await touch(`4-${round}touch-${i + 1}`, h);
if (left.length) { const again = left; left = []; for (const [i, h] of heaps(again).entries()) await touch(`5-${round}touch-${i + 1}`, h); }
}
console.log(ended());
