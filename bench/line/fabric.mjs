// The whole line, from an order to an application. Each station is one session of a coding agent that receives what the one before it left.
//   node fabric.mjs --order FILE --out DIR --pg-admin-url URL [--modules DIR] [--model haiku] [--max-cost-usd 8] [--port 8080] [--pieces interface|none]
// plan -> one session for each module -> one session for each kind of person -> finish. The order comes from talk.mjs, or from a real person.
// If it stops, the same command goes on from the last station that ended. A station that was cut is moved to OUT/cut, and nothing is deleted.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const { values: v } = parseArgs({ options: { order: { type: 'string' }, out: { type: 'string' }, 'pg-admin-url': { type: 'string' }, modules: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '8' }, port: { type: 'string', default: '8080' }, pieces: { type: 'string', default: 'interface' } } });
if (!v.order || !v.out || !v['pg-admin-url']) { console.error('usage: node fabric.mjs --order FILE --out DIR --pg-admin-url URL'); process.exit(2); }
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.resolve(v.out), done = [], handsOver = (ended) => ended === 'cost_cap' || ended === 'timeout';
fs.mkdirSync(path.join(out, 'requests'), { recursive: true });
// Each line has a port of its own, so that several can work at the same time.
const onPort = (text) => text.replaceAll('8080', v.port);
let project = path.join(out, '0-skeleton');
if (!fs.existsSync(project)) {
  fs.cpSync(path.join(here, '..', 'stacks', 'nextjs', 'skeleton'), project, { recursive: true });
  for (const f of ['package.json', 'Dockerfile', 'README.md']) fs.writeFileSync(path.join(project, f), onPort(fs.readFileSync(path.join(project, f), 'utf8')));
}

// A station whose shift runs out (its money or its time) hands over: a fresh session goes on from what it left, with a clean head, up to two times.
function station(name, request, fill = {}, add = '') {
  for (const shift of ['', '-relay-1', '-relay-2']) {
    const s = work(name + shift, request, fill, shift ? '' : add, Boolean(shift));
    done.push({ name: name + shift, ended: s.ended, minutes: s.minutes, costUsd: s.costUsd, turns: s.turns, largestContext: s.largestContext });
    fs.writeFileSync(path.join(out, 'line.json'), JSON.stringify({ stations: done, minutes: done.reduce((a, x) => a + x.minutes, 0), costUsd: done.reduce((a, x) => a + (x.costUsd || 0), 0) }, null, 2));
    if (s.ended !== 'done' && !handsOver(s.ended)) throw new Error(`the station ${name + shift} did not end: ${s.ended}`);
    project = path.join(out, name + shift, 'project');
    if (s.ended === 'done') return;
  }
  throw new Error(`the station ${name} did not end after two relays`);
}

function work(name, request, fill, add, relay) {
  const dir = path.join(out, name), file = path.join(out, 'requests', `${name}.md`), read = (f) => fs.readFileSync(path.join(here, 'requests', `${f}.md`), 'utf8');
  if (fs.existsSync(dir) && !fs.existsSync(path.join(dir, 'session.json'))) { fs.mkdirSync(path.join(out, 'cut'), { recursive: true }); fs.renameSync(dir, path.join(out, 'cut', `${name}-${Date.now()}`)); }
  if (!fs.existsSync(dir)) {
    const left = Number(v['max-cost-usd']) - done.reduce((a, s) => a + (s.costUsd || 0), 0);
    if (left < 0.2) throw new Error(`the limit of ${v['max-cost-usd']} dollars is spent before ${name}`);
    fs.writeFileSync(file, onPort(Object.entries(fill).reduce((t, [k, x]) => t.replaceAll(`@@${k}@@`, () => x), (relay ? `${read('relay')}\n` : '') + read(request) + (request === 'screens' && v.pieces !== 'none' ? read('pieces') : ''))));
    const args = ['session.mjs', '--project', project, '--request', file, '--out', dir, '--pg-admin-url', v['pg-admin-url'], '--model', v.model, '--max-cost-usd', String(Math.min(left, 1.5)), '--timeout-min', '60'];
    if (add) args.push('--add', add);
    if (v.modules) args.push('--modules', v.modules);
    const r = spawnSync('node', args, { cwd: here, stdio: ['ignore', 'inherit', 'inherit'] });
    if (r.status !== 0) throw new Error(`the station ${name} failed`);
  }
  return JSON.parse(fs.readFileSync(path.join(dir, 'session.json'), 'utf8'));
}

// The finished pieces go into what the last module left, once, with the packages that they need.
function givePieces(project, from) {
  const to = path.join(project, path.basename(from)), file = path.join(project, 'package.json');
  if (fs.existsSync(to)) return;
  fs.cpSync(from, to, { recursive: true });
  const p = JSON.parse(fs.readFileSync(file, 'utf8')); p.dependencies = { ...p.dependencies, ...JSON.parse(fs.readFileSync(path.join(from, 'needs.json'), 'utf8')) };
  fs.writeFileSync(file, `${JSON.stringify(p, null, 2)}\n`);
}

station('1-plan', 'plan', {}, `BRIEF.md=${path.resolve(v.order)}`);
const plan = JSON.parse(fs.readFileSync(path.join(project, 'PLAN.json'), 'utf8'));
const good = (list, most, keys) => Array.isArray(list) && list.length > 0 && list.length <= most && list.every((x) => keys.every((k) => typeof x[k] === 'string' && x[k].trim()) && /^[a-z0-9_-]{1,40}$/.test(x.name));
if (!good(plan.modules, 6, ['name', 'does']) || !good(plan.screens, 4, ['name', 'who', 'does'])) throw new Error('PLAN.json is not what the line can read');
plan.modules.forEach((m, i) => station(`2-${i + 1}-${m.name}`, 'module', { NAME: m.name, DOES: m.does }));
if (v.pieces !== 'none') givePieces(project, path.join(here, 'pieces', v.pieces));
plan.screens.forEach((m, i) => station(`3-${i + 1}-${m.name}`, 'screens', { WHO: m.who, DOES: m.does }));
station('4-finish', 'finish');
console.log(`FABRIC-DONE ${project}: ${done.length} stations, ${done.reduce((a, x) => a + x.minutes, 0).toFixed(0)} min, $${done.reduce((a, x) => a + (x.costUsd || 0), 0).toFixed(2)}`);
