// How good is a gauge? Runs it over the sound services of the testbed (it must pass them all) and over the ones with a planted
// defect (it must fail them).
//   node score.mjs --brief dispatch --set a --contract contracts/dispatch.mjs [--only flag,flag] [--sound] [--json out.json]
//   node score.mjs --brief dispatch --set a --checks ../arms/gauge/dispatch.mjs      a list of checks written by hand
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { load as planted } from './planted/index.mjs';
import { loadAll, plan, advice, checksOf, runChecks, connect, mistaken } from './kit/check.mjs';
import { HELD_OUT, hasProvider } from './briefs.mjs';
import { startPsp } from '../src/psp.mjs';
import { makeCtx, runSuite } from '../suites/lib.mjs';

const { values: v } = parseArgs({ options: { brief: { type: 'string' }, set: { type: 'string', default: 'a' }, contract: { type: 'string', multiple: true }, checks: { type: 'string' }, only: { type: 'string' }, sound: { type: 'boolean' }, json: { type: 'string' }, jobs: { type: 'string', default: '4' }, blind: { type: 'boolean' }, ms: { type: 'string', default: '8000' }, skip: { type: 'string', default: '' }, shard: { type: 'string', default: '0/1' }, times: { type: 'boolean' } } });
// A held-out exam has one set, and its names are never printed.
if (HELD_OUT.includes(v.brief)) v.blind = true;
const bed = HELD_OUT.includes(v.brief) ? await import(`./heldout/${v.brief}/bed.mjs`) : await planted(v.brief, v.set);
const need = hasProvider(v.brief);
let make;
if (v.contract) {
  const { k, problems } = await loadAll(v.contract);
  if (problems.length) { console.log('contract:', problems.join('\n')); process.exit(2); }
  const p = plan(k, { ms: Number(v.ms) });
  const shown = checksOf(k, p, { psp: need });
  console.log(`contract: ${k.copies.length} wrong copies, ${k.copies.length - p.survivors.length} told apart; ${p.stories.length} stories, ${p.races.length} races, ${shown.length} checks`);
  if (!v.blind) for (const a of advice(k, p)) console.log('  advice:', a);
  const off = await mistaken(k, p);
  if (off.size) console.log(`${off.size} checks left out: the contract served by the kit fails them, so they are errors of the kit`);
  make = (o) => checksOf(k, p, connect(k, o)).filter((c) => !off.has(c.id));
} else {
  const { tests } = await import(pathToFileURL(path.resolve(v.checks)).href);
  make = (o) => tests.map((t) => ({ ...t, fn: null, test: t, o }));
}
const checks_n = make({ psp: need ? {} : null }).length;
const skip = v.skip.split(',').filter(Boolean);
// A check that fails the reference is a wrong check. It counts as a false alarm there, and it cannot count as a defect found.

async function one(flags, stopAtFirst, without = []) {
  const drop = new Set([...skip, ...without]);
  const psp = need ? await startPsp() : null;
  const app = await bed.start({ port: 0, adminKey: 'adm-key', webhookSecret: 'sec', pspUrl: psp && `http://127.0.0.1:${psp.port}`, flags });
  const o = { base: `http://127.0.0.1:${app.port}`, adminKey: 'adm-key', webhookSecret: 'sec', psp: psp?.client };
  const started = Date.now();
  let results;
  try {
    if (v.contract) results = await runChecks(make(o).filter((c) => !drop.has(c.id)), { stopAtFirst });
    else results = await runSuite('gauge', make(o).filter((t) => !drop.has(t.id)).map((t) => t.test), (id, signal) => makeCtx({ ...o, prefix: id, signal }), { stopAtFirstFailure: stopAtFirst });
  } finally { await app.close(); await psp?.close(); }
  if (v.times) console.log(results.sort((a, b) => b.ms - a.ms).slice(0, 25).map((r) => `${r.ms} ${r.id}`).join('\n'));
  return { flags, ms: Date.now() - started, failed: results.filter((r) => !r.pass), n: results.length, mute: results.filter((r) => r.skipped).length };
}
const only = v.only?.split(',');
const first = await one([], false);
const wrong = first.failed.map((f) => f.id);
if (first.mute) console.log(`say nothing on the reference: ${first.mute}`);
if (wrong.length) console.log(`wrong checks: ${wrong.length}${v.blind ? '' : ` (${wrong.join(', ')})`}`);
const jobs = [{ flags: [], kind: 'sound' }, ...bed.sound.map((f) => ({ flags: [].concat(f), kind: 'sound' })), ...(v.sound ? [] : bed.defects.map((f) => ({ flags: [].concat(f), kind: 'defect' })))].filter((j) => !only || only.includes(j.flags.join('+') || 'reference')).filter((_, i) => { const [a, b] = v.shard.split('/').map(Number); return i % b === a; });
const out = [];
const queue = [...jobs];
await Promise.all(Array.from({ length: Number(v.jobs) }, async () => { for (let j; (j = queue.shift());) out.push({ ...j, ...(await one(j.flags, j.kind === 'defect', j.kind === 'defect' ? wrong : [])) }); }));
const name = (x) => x.flags.join('+') || 'reference';
const sound = out.filter((x) => x.kind === 'sound');
const bad = out.filter((x) => x.kind === 'defect');
if (!v.blind) {
  for (const x of sound.filter((s) => s.failed.length)) for (const f of x.failed) console.log(`FALSE ALARM ${name(x)} ${f.id} ${f.name}\n${String(f.error).slice(0, 1500)}\n`);
  console.log('missed:', bad.filter((x) => !x.failed.length).map(name).join(' ') || 'none');
  if (only) for (const x of bad) console.log(name(x), x.failed[0] ? `${x.failed[0].id}\n${x.failed[0].error}` : 'MISSED');
}
console.log(JSON.stringify({ brief: v.brief, set: v.set, sound: sound.length, soundPassed: sound.filter((x) => !x.failed.length).length, defects: bad.length, caught: bad.filter((x) => x.failed.length).length, secondsSound: +(sound.reduce((a, x) => a + x.ms, 0) / sound.length / 1000).toFixed(1) }));
if (v.json) fs.writeFileSync(v.json, JSON.stringify(out.map((x) => ({ wrong: wrong.length, checks: checks_n,  kind: x.kind, name: name(x), failed: x.failed.map((f) => f.id) }))));
process.exit(0);
