// Treats rough the services that finished campaigns left, one at a time, in an order that mixes the arms.
//   node saved.mjs --results DIR,DIR --work DIR --port PORT --pg-admin-url URL [--pass 1] [--only TEXT]
// Copies each workspace, installs and builds it as the harness does, runs rough.mjs on the copy and deletes the copy.
// A folder is E<n>-<business>-<half>[-scratch]; the half and the tail stay in the names, because runs repeat their numbers in each half.
// Leaves WORK/pass-N/<batch>__<run>.jsonl, and one line per service in WORK/pass-N.csv. Prints counts only.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const { values: v } = parseArgs({ options: { results: { type: 'string' }, work: { type: 'string' }, port: { type: 'string' }, 'pg-admin-url': { type: 'string' }, pass: { type: 'string', default: '1' }, only: { type: 'string', default: '' } } });
const here = import.meta.dirname, out = path.resolve(v.work, `pass-${v.pass}`), table = path.resolve(v.work, `pass-${v.pass}.csv`);
fs.mkdirSync(out, { recursive: true });
if (!fs.existsSync(table)) fs.writeFileSync(table, 'batch,run,built,passed,failed,unjudged,seconds\n');
const done = new Set(fs.readFileSync(table, 'utf8').split('\n').map((l) => l.split(',').slice(0, 2).join('__')));

const services = v.results.split(',').flatMap((dir) => {
  const batch = path.basename(dir).replace(/^E\d+-/, ''), business = batch.replace(/-(a|b|spare)(-scratch)?$/, '');
  return fs.readdirSync(path.join(dir, 'runs')).map((run) => ({ business, batch, run, id: `${batch}__${run}`, from: path.resolve(dir, 'runs', run, 'workspace') }));
}).filter((s) => s.id.includes(v.only));
const place = (s) => createHash('sha256').update(`${v.pass}/${s.id}`).digest('hex');
services.sort((a, b) => (place(a) < place(b) ? -1 : 1));

for (const s of services) {
  if (done.has(s.id)) continue;
  const copy = path.resolve(v.work, 'copy'), file = path.join(out, `${s.id}.jsonl`), began = Date.now();
  fs.rmSync(copy, { recursive: true, force: true });
  fs.cpSync(s.from, copy, { recursive: true, filter: (f) => !/[\\/](node_modules|\.next)([\\/]|$)/.test(f.slice(s.from.length)) });
  const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1' };
  const built = [['install', '--no-audit', '--no-fund'], ['run', 'build']].every((args) => spawnSync('npm', args, { cwd: copy, env, stdio: 'ignore', timeout: 1200000 }).status === 0);
  fs.rmSync(file, { force: true });
  if (built) spawnSync(process.execPath, [path.join(here, 'rough.mjs'), '--service', copy, '--business', s.business, '--port', v.port, '--pg-admin-url', v['pg-admin-url'], '--out', file], { stdio: 'ignore', timeout: 900000 });
  const lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  const count = (x) => lines.filter((l) => l.pass === x).length;
  fs.appendFileSync(table, [s.batch, s.run, built, count(true), count(false), count(null), Math.round((Date.now() - began) / 1000)].join(',') + '\n');
  console.log(`${s.id}: ${built ? `${lines.length} checks` : 'NOT BUILT'} in ${Math.round((Date.now() - began) / 1000)} s`);
}
fs.rmSync(path.resolve(v.work, 'copy'), { recursive: true, force: true });
console.log('ROUGH-DONE');
