// What the line is compared with: the same agent asked directly, in two ways. It is not the line: it is its control (E86).
//   node direct.mjs --way alone --asked IDEA.md --skeleton DIR --out DIR --pg-admin-url URL [--modules DIR] [--model haiku] [--max-cost-usd 3] [--port 8080]
//   node direct.mjs --way kit   --asked ORDER.md --skeleton DIR --out DIR --pg-admin-url URL ...
// alone: the idea as the person said it, an empty project, and nobody who looks at what comes out. It is what somebody does today with a coding agent.
// kit:   the order that the door wrote, the finished pieces already in the project, and the gate after each session, with its two mends. One agent does everything: no stations.
// kit-table: an application that is already made (--have PROJECT) and the whole table of what can go wrong (--table FILE.json, of table.mjs), given at once to one agent, with the gate and its proofs after each session. It is the table station of the line without anybody who deals the work out (E87).
//   node direct.mjs --way kit-table --have PROJECT --table FILE.json --asked ORDER.md --out DIR --pg-admin-url URL ...
//   --insist (kit-table): after the last session the gate does not let go. It is mended again and again, each time with what the gate says, until the gate opens or the money of the way is spent. It is what a stop inside the kit would do, with nobody who deals the work out (E87, added before the examination).
// In both the person says twice, with the same words, "read again what I asked for and finish what is missing" (requests/direct/again.md). A session that runs out hands over, as in the line.
// alone, at the end: if it does not start on a new database, the person says so once with what they saw (requests/direct/dead.md). That is all the looking that it gets.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gate, refused, report } from './gate.mjs';
import { written as promised } from './promises.mjs';
import { numbersOf } from './proofs.mjs';

const { values: v } = parseArgs({ options: { way: { type: 'string' }, asked: { type: 'string' }, skeleton: { type: 'string' }, out: { type: 'string' }, 'pg-admin-url': { type: 'string' }, modules: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '3' }, port: { type: 'string', default: '8080' }, have: { type: 'string' }, table: { type: 'string' }, insist: { type: 'boolean', default: false } } });
const tabled = v.way === 'kit-table';
if (!['alone', 'kit', 'kit-table'].includes(v.way) || !v.asked || !(tabled ? v.have && v.table : v.skeleton) || !v.out || !v['pg-admin-url']) { console.error('usage: node direct.mjs --way alone|kit --asked FILE --skeleton DIR --out DIR --pg-admin-url URL'); process.exit(2); }
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.resolve(v.out), done = [], onPort = (t) => t.replaceAll('8080', v.port), kit = v.way !== 'alone', ASKED = kit ? 'BRIEF.md' : 'IDEA.md';
const read = (f) => fs.readFileSync(path.join(here, 'requests', `${f}.md`), 'utf8').replaceAll('@@ASKED@@', ASKED);
const HANDS_OVER = /cost|timeout|compact|refill|max_turns/i, total = (k) => done.reduce((a, s) => a + (s[k] || 0), 0);
fs.mkdirSync(path.join(out, 'requests'), { recursive: true });
const PROOFS = `checks/prove.mjs=${path.join(here, 'proofs.mjs')},checks/world.mjs=${path.join(here, 'world.mjs')}`, table = tabled ? JSON.parse(fs.readFileSync(path.resolve(v.table), 'utf8')) : null; process.env.WORLD_PORT ??= String(8390 + 2 * (Number(v.port) % 400));

let project = path.join(out, tabled ? '0-start' : '0-skeleton');
if (!fs.existsSync(project)) {
  const from = path.resolve(tabled ? v.have : v.skeleton), to = path.join(out, `skeleton-${Date.now()}`);
  fs.cpSync(from, to, { recursive: true, filter: (f) => !/^[\\/](node_modules|\.next|\.git)([\\/]|$)/.test(f.slice(from.length)) });
  if (tabled) { const file = path.join(to, 'package.json'), of = JSON.parse(fs.readFileSync(file, 'utf8')); of.scripts.start = of.scripts.start?.replace(/(-p |--port[= ])\d+/, `$1${v.port}`); fs.writeFileSync(file, `${JSON.stringify(of, null, 2)}\n`); } // as make.mjs --have does: only where it starts
  else for (const f of ['package.json', 'Dockerfile', 'README.md']) if (fs.existsSync(path.join(to, f))) fs.writeFileSync(path.join(to, f), fs.readFileSync(path.join(to, f), 'utf8').replace(/(-p |--port[= ]|PORT=|EXPOSE )\d+/g, `$1${v.port}`).replaceAll('8080', v.port));
  fs.renameSync(to, project);
}

function work(name, request, add) {
  for (const shift of ['', '-relay-1', '-relay-2']) {
    const n = name + shift, dir = path.join(out, n), file = path.join(out, 'requests', `${n}.md`);
    if (fs.existsSync(dir) && !fs.existsSync(path.join(dir, 'session.json'))) { fs.mkdirSync(path.join(out, 'cut'), { recursive: true }); fs.renameSync(dir, path.join(out, 'cut', `${n}-${Date.now()}`)); }
    if (!fs.existsSync(dir)) {
      const left = Number(v['max-cost-usd']) - total('costUsd');
      if (left < 0.15) return false; // the money of this way is spent: what there is, is what is judged
      fs.writeFileSync(file, onPort((shift ? `${read('relay')}\n` : '') + request));
      const args = ['session.mjs', '--project', project, '--request', file, '--out', dir, '--pg-admin-url', v['pg-admin-url'], '--model', v.model, '--window', '100000', '--max-cost-usd', String(Math.min(left, 1)), '--timeout-min', '60'];
      if (add && !shift) args.push('--add', add);
      if (v.modules) args.push('--modules', v.modules);
      if (spawnSync('node', args, { cwd: here, stdio: ['ignore', 'inherit', 'inherit'] }).status !== 0) throw new Error(`the session ${n} failed`);
    }
    const s = JSON.parse(fs.readFileSync(path.join(dir, 'session.json'), 'utf8'));
    done.push({ name: n, ended: s.ended, minutes: s.minutes, costUsd: s.costUsd, turns: s.turns });
    fs.writeFileSync(path.join(out, 'line.json'), JSON.stringify({ stations: done, minutes: total('minutes'), costUsd: total('costUsd') }, null, 2));
    project = path.join(dir, 'project');
    if (s.ended === 'done') return true;
    if (!HANDS_OVER.test(s.ended)) throw new Error(`the session ${n} did not end: ${s.ended}`);
  }
  return true; // after two relays it goes on with what there is: nobody stops a person who keeps asking
}

const passes = async (name, look) => {
  const pass = path.join(path.dirname(project), 'gate.json');
  if (!fs.existsSync(pass)) fs.writeFileSync(pass, JSON.stringify({ fails: await gate(project, v['pg-admin-url'], Number(v.port), look && path.join(path.dirname(project), 'look'), tabled ? path.join(path.dirname(project), 'proofs') : undefined, tabled ? table.promises.map((p) => p.n) : undefined) }, null, 2));
  const { fails } = JSON.parse(fs.readFileSync(pass, 'utf8'));
  console.log(`${name}: the gate ${fails.length ? `stays closed (${fails.map((f) => f.step).join('; ')})` : 'opens'}`);
  return fails;
};
// kit: the same gate as the line, with the eyes, and two mends. If it still stays closed it goes on, and it is said: here nobody else comes after.
async function session(name, request, add) {
  if (!work(name, request, add)) { console.log(`${name}: no money left`); return; }
  if (!kit) return;
  for (let n = 1; ; n++) {
    const fails = await passes(name, true);
    if (!fails.length) return;
    if (n > 2 && !(v.insist && name === '3-again')) { console.log(`${name}: the gate stays closed after two mends, and it goes on`); return; }
    const file = path.join(path.dirname(project), 'GATE.md'); fs.writeFileSync(file, report(fails));
    const owed = v.insist && n > 2 && fails.every((f) => /^(Promises of the order|What the server said)/.test(f.step)); // nothing is broken: the table is not done, and that is asked for as what it is
    if (!work(`${name}-mend-${n}`, owed ? `${read('direct/table-gate')}${read('direct/table-again')}` : read('mend'), `GATE.md=${file},interface/look.mjs=${path.join(here, 'pieces', 'interface', 'look.mjs')}${tabled ? `,${PROOFS}` : ''}`)) { console.log(`${name}: no money left to mend`); return; }
  }
}

if (tabled) {
  const file = path.join(out, 'PROMISES.md'); fs.writeFileSync(file, promised(table.promises, table.order));
  await session('1-table', `${read('table')}\n${read('prove')}`, `PROMISES.md=${file},${PROOFS}`);
  await session('2-again', read('direct/table-again'), PROOFS);
  await session('3-again', read('direct/table-again'), PROOFS);
  // What is counted is what the gate takes at the end: a proof that is there and that it did not refuse.
  const pass = path.join(path.dirname(project), 'gate.json'), fails = fs.existsSync(pass) ? JSON.parse(fs.readFileSync(pass, 'utf8')).fails : [{ step: 'no gate' }], said = refused(fails), there = new Set(numbersOf(path.join(project, 'checks', 'promises')));
  const closed = fails.some((f) => !/^(Promises of the order|What the server said)/.test(f.step));
  fs.writeFileSync(path.join(out, 'held.json'), JSON.stringify(table.promises.map((p) => ({ ...p, kept: !closed && there.has(p.n) && !said.has(p.n) })), null, 1));
  console.log(`${table.promises.length} things, ${closed ? 0 : table.promises.filter((p) => there.has(p.n) && !said.has(p.n)).length} with a proof that the gate takes${closed ? ' (the gate is closed by something else)' : ''}`);
} else {
await session('1-build', read(`direct/${v.way}`), `${ASKED}=${path.resolve(v.asked)}`);
await session('2-again', read('direct/again'));
await session('3-again', read('direct/again'));
}
if (!kit) {
  const fails = await passes('4-starts', false), dead = fails.filter((f) => !/check/i.test(f.step) && f.step !== 'What the server said meanwhile'); // it was never asked for checks: only whether it is built, seeded and started
  if (dead.length) { const file = path.join(out, 'DEAD.md'); fs.writeFileSync(file, report(fails.filter((f) => !/check/i.test(f.step)))); work('4-dead', read('direct/dead'), `DEAD.md=${file}`); }
}
console.log(`DIRECT-DONE ${project}: ${done.length} sessions, ${total('minutes').toFixed(0)} min, $${total('costUsd').toFixed(2)}`);
