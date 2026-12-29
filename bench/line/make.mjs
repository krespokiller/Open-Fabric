// The first version of the line, with one command: from an order to an application with its screens.
//   node make.mjs --order FILE --out DIR --pg-admin-url URL [--modules DIR] [--model haiku] [--max-cost-usd 3] [--port 8080] [--have PROJECT]     --have: the application is already made, and only what comes after the finish is done. --until prove: it stops there
// server (one session, E49) -> what is left of the order, until nothing is (four at most) -> screens (one session for each kind of person, with the finished pieces) -> finish (somebody lives a day in it) -> prove (each promise of the order has a proof that does it on the screens, and somebody who has not built it says whether it was kept, promises.mjs) -> touch (somebody looks at each picture, viewer.mjs, and what they say is put right).
// Nobody goes on by saying that they have finished: after each station the gate (gate.mjs) builds and starts what they left on an empty database. If it stays closed, a session mends it, up to two times. From the screens on, it also looks at each page as each person (eyes.mjs).
// The order comes from the door (person.mjs). If it stops, the same command goes on from the last station that ended. Nothing is ever deleted.
// A session whose money, time or head runs out hands over to a fresh one, up to two times. OUT/line.json says what each cost.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gate, report } from './gate.mjs';
import { heapsOf, leftOf, written as promised } from './promises.mjs';
import { numbersOf } from './proofs.mjs';
import { heaps, unanswered, written } from './viewer.mjs';

const { values: v } = parseArgs({ options: { order: { type: 'string' }, out: { type: 'string' }, 'pg-admin-url': { type: 'string' }, modules: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '3' }, port: { type: 'string', default: '8080' }, have: { type: 'string' }, until: { type: 'string' } } });
if (!v.order || !v.out || !v['pg-admin-url']) { console.error('usage: node make.mjs --order FILE --out DIR --pg-admin-url URL'); process.exit(2); }
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.resolve(v.out), done = [], onPort = (t) => t.replaceAll('8080', v.port);
const read = (f) => fs.readFileSync(path.join(here, 'requests', `${f}.md`), 'utf8'), piece = (n) => path.join(here, 'pieces', n);
const HANDS_OVER = /cost|timeout|compact|refill|max_turns/i, total = (k) => done.reduce((a, s) => a + (s[k] || 0), 0);
fs.mkdirSync(path.join(out, 'requests'), { recursive: true });

let project = v.have ? path.resolve(v.have) : path.join(out, '0-skeleton');
if (!v.have && !fs.existsSync(project)) {
  // It is made beside and given its name at the end: a skeleton that was cut half way is never taken for a whole one.
  const to = path.join(out, `skeleton-${Date.now()}`), file = path.join(to, 'package.json');
  fs.cpSync(path.join(here, '..', 'stacks', 'nextjs', 'skeleton'), to, { recursive: true });
  for (const f of ['package.json', 'Dockerfile', 'README.md']) fs.writeFileSync(path.join(to, f), onPort(fs.readFileSync(path.join(to, f), 'utf8')));
  for (const p of ['turns', 'provider', 'interface']) fs.cpSync(piece(p), path.join(to, p), { recursive: true });
  const p = JSON.parse(fs.readFileSync(file, 'utf8'));
  p.dependencies = { ...p.dependencies, ...JSON.parse(fs.readFileSync(path.join(piece('interface'), 'needs.json'), 'utf8')) };
  fs.writeFileSync(file, `${JSON.stringify(p, null, 2)}\n`); fs.renameSync(to, project);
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
    work(`${name}-mend-${n}`, read('mend'), `GATE.md=${file},interface/look.mjs=${path.join(piece('interface'), 'look.mjs')},checks/prove.mjs=${path.join(here, 'proofs.mjs')}`); // with the same eyes that the gate has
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
}
// Two stations were told to go through the order sentence by sentence, and nobody saw whether they did. So each promise has a number and a proof that does it on the screens, the gate runs them all,
// and a model that has not built it says whether the client would take it as kept. What it does not take goes once to another session, with the reason.
const promises = path.join(out, 'promises.json');
if (!fs.existsSync(promises) && spawnSync('node', ['promises.mjs', '--order', path.resolve(v.order), '--out', promises, '--model', v.model], { cwd: here, stdio: ['ignore', 'inherit', 'inherit'] }).status !== 0) throw new Error('nobody has listed the promises');
const list = JSON.parse(fs.readFileSync(promises, 'utf8')), state = new Map();
const proving = async (name, some) => {
  const file = path.join(out, `${name}.PROMISES.md`); fs.writeFileSync(file, promised(some, list.order));
  const before = project;
  // What a session leaves broken after two mends is not taken: the line goes on from what there was, and those promises are said to be not kept.
  try { await station(name, read('prove'), `PROMISES.md=${file},checks/prove.mjs=${path.join(here, 'proofs.mjs')}`, some.map((p) => p.n)); } catch (e) {
    if (!/the gate stays closed/.test(e.message)) throw e;
    project = before; for (const p of some) if (!state.get(p.n)) state.set(p.n, { kept: false, why: 'what the session left did not pass the gate' });
    console.log(`${name}: ${some.length} promises, the gate did not open, and the line goes on from what there was`); return [];
  }
  const proofs = path.join(path.dirname(project), 'proofs'), said = path.join(project, 'PROVED.md'), left = leftOf(fs.existsSync(said) ? fs.readFileSync(said, 'utf8') : ''), verdicts = path.join(out, `${name}.json`), dir = path.join(project, 'checks', 'promises');
  const shown = fs.existsSync(proofs) ? fs.readdirSync(proofs) : [], tried = some.filter((p) => fs.existsSync(path.join(dir, `${p.n}.mjs`))).map((p) => ({ ...p, pictures: shown.filter((f) => f.startsWith(`${p.n}-`)) }));
  if (tried.length && !fs.existsSync(verdicts)) {
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.mjs') && (!/^\d+\.mjs$/.test(x) || tried.some((p) => x === `${p.n}.mjs`)))) fs.copyFileSync(path.join(dir, f), path.join(proofs, f)); // with what they share
    const l = path.join(out, `${name}.tried.json`); fs.writeFileSync(l, JSON.stringify(tried));
    if (spawnSync('node', ['promises.mjs', '--judge', proofs, '--list', l, '--out', verdicts, '--model', v.model], { cwd: here, stdio: ['ignore', 'inherit', 'inherit'] }).status !== 0) throw new Error(`nobody has judged ${name}`);
  }
  const judged = new Map((fs.existsSync(verdicts) ? JSON.parse(fs.readFileSync(verdicts, 'utf8')) : []).map((x) => [x.n, x]));
  for (const p of some) state.set(p.n, judged.get(p.n)?.kept ? { kept: true } : { kept: false, why: judged.get(p.n)?.why || left.get(p.n) || 'it has no proof', left: !judged.has(p.n) && left.has(p.n) });
  fs.writeFileSync(path.join(out, 'kept.json'), JSON.stringify(list.promises.map((p) => ({ ...p, ...state.get(p.n) })), null, 1));
  const not = some.filter((p) => !state.get(p.n).kept && !state.get(p.n).left).map((p) => ({ ...p, why: state.get(p.n).why }));
  console.log(`${name}: ${some.length} promises, ${some.filter((p) => state.get(p.n).kept).length} kept, ${not.length} not, ${some.length - not.length - some.filter((p) => state.get(p.n).kept).length} left with a reason`);
  // A proof that was not taken is put beside: the gate does not ask for it until somebody has done it well.
  const beside = path.join(project, 'checks', 'not-taken'); for (const p of not) { const f = path.join(dir, `${p.n}.mjs`); if (fs.existsSync(f)) { fs.mkdirSync(beside, { recursive: true }); fs.renameSync(f, path.join(beside, `${p.n}.mjs`)); } }
  return not;
};
// First each one once, and then what was not taken: if the money ends, it ends on the second time and not on what nobody has tried.
const back = []; for (const [i, h] of heapsOf(list.promises).entries()) back.push(...await proving(`3-prove-${i + 1}`, h));
for (const [i, h] of heapsOf(back, 15).entries()) await proving(`3-prove-back-${i + 1}`, h);
if (v.until === 'prove') { console.log(`MAKE-DONE ${project}: ${done.length} sessions, ${total('minutes').toFixed(0)} min, $${total('costUsd').toFixed(2)}`); process.exit(0); }
// Who made the screens lets pass what anybody sees. So somebody looks at each picture that the gate left, as the person who uses it, and a session puts right what they say.
// Each thing has a number and gets an answer. What has none goes to the next session, and at the end once more.
// Twice: the second time they look at what the first one left, and they find what was behind it.
for (const round of ['', 'again-']) {
const seen = path.join(out, `4-${round}seen.json`);
if (!fs.existsSync(seen) && spawnSync('node', ['viewer.mjs', '--look', path.join(path.dirname(project), 'look'), '--out', seen, '--model', v.model], { cwd: here, stdio: ['ignore', 'inherit', 'inherit'] }).status !== 0) throw new Error('nobody could look at the pictures');
let left = [];
const touch = async (name, views) => {
  const file = path.join(out, `${name}.SEEN.md`); fs.writeFileSync(file, written(views));
  await station(name, read('touch'), `SEEN.md=${file},${['look.mjs', 'index.tsx', 'interface.css'].map((f) => `interface/${f}=${path.join(piece('interface'), f)}`)}`); // the pieces are of the line: what was put right in them since then comes in here
  const answers = path.join(project, 'TOUCHED.md'), text = fs.existsSync(answers) ? fs.readFileSync(answers, 'utf8') : ''; left.push(...unanswered(views, text));
  console.log(`${name}: ${views.reduce((a, x) => a + x.lines.length, 0)} things, ${unanswered(views, text).reduce((a, x) => a + x.lines.length, 0)} without an answer`);
};
const views = JSON.parse(fs.readFileSync(seen, 'utf8')); if (round) for (const x of views) for (const l of x.lines) l.n += 1000; // TOUCHED.md still has the numbers of the first time
for (const [i, h] of heaps(views).entries()) await touch(`4-${round}touch-${i + 1}`, h);
if (left.length) { const again = left; left = []; for (const [i, h] of heaps(again).entries()) await touch(`5-${round}touch-${i + 1}`, h); }
}
console.log(`MAKE-DONE ${project}: ${done.length} sessions, ${total('minutes').toFixed(0)} min, $${total('costUsd').toFixed(2)}`);
