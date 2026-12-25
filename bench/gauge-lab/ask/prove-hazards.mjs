// Proves the hazard exam of a business (E29) apart from its author. Counts only.
//   node gauge-lab/ask/prove-hazards.mjs BRIEF [--port 8360] [--lanes 3]
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { makeCtx, runSuite } from '../../suites/lib.mjs';

const { values: v, positionals: [brief] } = parseArgs({ allowPositionals: true, options: { port: { type: 'string', default: '8360' }, lanes: { type: 'string', default: '3' } } });
const HERE = path.dirname(fileURLToPath(import.meta.url)); const { tests } = await import(path.join(HERE, brief, 'hazards.mjs')); const bed = await import(path.join(HERE, brief, 'hazard-bed.mjs'));
const keys = { adminKey: 'prove-admin', webhookSecret: 'prove-hook' }; const names = (x) => (Array.isArray(x) ? x.map((f) => f.id ?? f.name ?? f) : Object.keys(x));
async function run(port, on, times = 1, order = tests) {
  const app = await bed.start({ port, ...keys, pspUrl: '', flags: new Set(on) }); const failed = new Set();
  try { for (let n = 0; n < times; n++) { const tag = randomBytes(3).toString('hex'); for (const r of await runSuite('prove', order, (id, signal) => makeCtx({ base: `http://127.0.0.1:${port}`, ...keys, psp: null, prefix: `${tag}${id}`, signal }), { stopAtFirstFailure: false })) if (!r.pass) failed.add(r.id); } } finally { await app.close(); }
  return failed;
}
const kinds = {}; for (const t of tests) kinds[t.kind] = (kinds[t.kind] || 0) + 1; const flags = names(bed.flags); const sound = names(bed.sound);
console.log(brief, `tests ${tests.length}`, JSON.stringify(kinds), `flags ${flags.length}, sound ${sound.length}`);
const p = Number(v.port); console.log('reference, twice on one service:', (await run(p, [], 2)).size, 'fail; in reverse:', (await run(p, [], 1, [...tests].reverse())).size);
const queue = [...flags.map((f) => [f, 'flag']), ...sound.map((f) => [f, 'sound'])]; let seen = 0; let clean = 0; const used = new Set();
await Promise.all(Array.from({ length: Number(v.lanes) }, async (_, lane) => { while (queue.length) { const [f, what] = queue.shift(); const bad = await run(p + lane, [f]); if (what === 'flag') { if (bad.size) seen++; for (const b of bad) used.add(b); } else if (!bad.size) clean++; } }));
console.log(`one hazard on: seen ${seen}/${flags.length}; sound variants that pass ${clean}/${sound.length}; tests that see something ${used.size}/${tests.length}`);
process.exit(0);
