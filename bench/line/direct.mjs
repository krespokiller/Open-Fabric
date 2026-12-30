// What the line is compared with: the same agent asked directly, in two ways. It is not the line: it is its control (E86).
//   node direct.mjs --way alone --asked IDEA.md --skeleton DIR --out DIR --pg-admin-url URL [--modules DIR] [--model haiku] [--max-cost-usd 3] [--port 8080]
//   node direct.mjs --way kit   --asked ORDER.md --skeleton DIR --out DIR --pg-admin-url URL ...
// alone: the idea as the person said it, an empty project, and nobody who looks at what comes out. It is what somebody does today with a coding agent.
// kit:   the order that the door wrote, the finished pieces already in the project, and the gate after each session, with its two mends. One agent does everything: no stations.
// In both the person says twice, with the same words, "read again what I asked for and finish what is missing" (requests/direct/again.md). A session that runs out hands over, as in the line.
// alone, at the end: if it does not start on a new database, the person says so once with what they saw (requests/direct/dead.md). That is all the looking that it gets.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gate, report } from './gate.mjs';

const { values: v } = parseArgs({ options: { way: { type: 'string' }, asked: { type: 'string' }, skeleton: { type: 'string' }, out: { type: 'string' }, 'pg-admin-url': { type: 'string' }, modules: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '3' }, port: { type: 'string', default: '8080' } } });
if (!['alone', 'kit'].includes(v.way) || !v.asked || !v.skeleton || !v.out || !v['pg-admin-url']) { console.error('usage: node direct.mjs --way alone|kit --asked FILE --skeleton DIR --out DIR --pg-admin-url URL'); process.exit(2); }
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.resolve(v.out), done = [], onPort = (t) => t.replaceAll('8080', v.port), kit = v.way === 'kit', ASKED = kit ? 'BRIEF.md' : 'IDEA.md';
const read = (f) => fs.readFileSync(path.join(here, 'requests', `${f}.md`), 'utf8').replaceAll('@@ASKED@@', ASKED);
const HANDS_OVER = /cost|timeout|compact|refill|max_turns/i, total = (k) => done.reduce((a, s) => a + (s[k] || 0), 0);
fs.mkdirSync(path.join(out, 'requests'), { recursive: true });

let project = path.join(out, '0-skeleton');
if (!fs.existsSync(project)) {
  const from = path.resolve(v.skeleton), to = path.join(out, `skeleton-${Date.now()}`);
  fs.cpSync(from, to, { recursive: true, filter: (f) => !/^[\\/](node_modules|\.next|\.git)([\\/]|$)/.test(f.slice(from.length)) });
  for (const f of ['package.json', 'Dockerfile', 'README.md']) if (fs.existsSync(path.join(to, f))) fs.writeFileSync(path.join(to, f), fs.readFileSync(path.join(to, f), 'utf8').replace(/(-p |--port[= ]|PORT=|EXPOSE )\d+/g, `$1${v.port}`).replaceAll('8080', v.port));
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
  if (!fs.existsSync(pass)) fs.writeFileSync(pass, JSON.stringify({ fails: await gate(project, v['pg-admin-url'], Number(v.port), look && path.join(path.dirname(project), 'look')) }, null, 2));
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
    if (n > 2) { console.log(`${name}: the gate stays closed after two mends, and it goes on`); return; }
    const file = path.join(path.dirname(project), 'GATE.md'); fs.writeFileSync(file, report(fails));
    if (!work(`${name}-mend-${n}`, read('mend'), `GATE.md=${file},interface/look.mjs=${path.join(here, 'pieces', 'interface', 'look.mjs')}`)) { console.log(`${name}: no money left to mend`); return; }
  }
}

await session('1-build', read(`direct/${v.way}`), `${ASKED}=${path.resolve(v.asked)}`);
await session('2-again', read('direct/again'));
await session('3-again', read('direct/again'));
if (!kit) {
  const fails = await passes('4-starts', false), dead = fails.filter((f) => !/check/i.test(f.step) && f.step !== 'What the server said meanwhile'); // it was never asked for checks: only whether it is built, seeded and started
  if (dead.length) { const file = path.join(out, 'DEAD.md'); fs.writeFileSync(file, report(fails.filter((f) => !/check/i.test(f.step)))); work('4-dead', read('direct/dead'), `DEAD.md=${file}`); }
}
console.log(`DIRECT-DONE ${project}: ${done.length} sessions, ${total('minutes').toFixed(0)} min, $${total('costUsd').toFixed(2)}`);
