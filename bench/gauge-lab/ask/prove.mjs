// Proves an exam of E06 apart from its author. Counts only.
//   node gauge-lab/ask/prove.mjs BRIEF [--port 8360] [--part all|whole|each]   (whole: the reference and all the omitted rules at once; each: one rule broken at a time)
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { makeCtx, runSuite } from '../../suites/lib.mjs';
import { met } from './met.mjs';

const { values: v, positionals: [brief] } = parseArgs({ allowPositionals: true, options: { port: { type: 'string', default: '8360' }, part: { type: 'string', default: 'all' } } });
const HERE = path.dirname(fileURLToPath(import.meta.url)); const read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, brief, f), 'utf8'));
const { tests } = await import(`./${brief}/judge.mjs`); const bed = await import(`./${brief}/bed.mjs`);
const all = read('rules.json').map((r) => r.id); const gone = read('sheet.json').map((r) => r.id); const kept = all.filter((id) => !gone.includes(id));
const keys = { adminKey: 'prove-admin', webhookSecret: 'prove-hook' };
async function run(on, times = 1, order = tests) {
  const app = await bed.start({ port: Number(v.port), ...keys, pspUrl: '', flags: new Set(on) });
  const failed = new Set();
  try { for (let n = 0; n < times; n++) { const tag = randomBytes(3).toString('hex'); for (const r of await runSuite('prove', order, (id, signal) => makeCtx({ base: `http://127.0.0.1:${v.port}`, ...keys, psp: null, prefix: `${tag}${id}`, signal }), { stopAtFirstFailure: false })) if (!r.pass) failed.add(r.id); } } finally { await app.close(); }
  return failed;
}
const list = Array.isArray(bed.flags) ? bed.flags.map((f) => f.id ?? f.name ?? f) : Object.keys(bed.flags);
console.log(brief, `tests ${tests.length}, rules ${all.length}, flags ${list.length}, flags that are rules ${list.filter((f) => all.includes(f)).length}`);
const own = (ids) => ids.filter((id) => tests.some((t) => t.rules.length === 1 && t.rules[0] === id)).length;
console.log(`rules with a test of their own: omitted ${own(gone)}/${gone.length}, kept ${own(kept)}/${kept.length}; natural among the omitted ${gone.filter((id) => bed.natural.includes(id)).length}`);
if (v.part !== 'each') console.log('reference, twice on one service:', (await run([], 2)).size, 'fail; in reverse:', (await run([], 1, [...tests].reverse())).size);
let seen = 0; let spill = 0;
if (v.part !== 'whole') for (const id of all) { const f = await run([id]); const mine = tests.filter((t) => t.rules.includes(id)).map((t) => t.id); if (mine.some((t) => f.has(t))) seen++; if ([...f].some((t) => !mine.includes(t))) spill++; }
if (v.part !== 'whole') console.log(`one rule broken: seen ${seen}/${all.length}, with failures of other tests ${spill}`);
if (v.part === 'each') process.exit(0);
const f = await run(gone); console.log('the omitted rules broken at once: omitted met', JSON.stringify(met(tests, f, gone)), 'kept met', JSON.stringify(met(tests, f, kept)), 'plain tests that fail', tests.filter((t) => !t.rules.length && f.has(t.id)).length);
const natural = gone.filter((id) => !bed.natural.includes(id)); const g = await run(natural); console.log('the same without the natural ones:', JSON.stringify(met(tests, g, gone)));
process.exit(0);
