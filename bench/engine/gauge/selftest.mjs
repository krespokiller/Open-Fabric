#!/usr/bin/env node
// Tests the runner without an engine: a fake one that is perfect must pass everything, and a fake one with one fault in a case must fail exactly the cases that have it.
//   node selftest.mjs [--suite all] [--port 8142] [--pg …]
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { loadSuite, runSuite } from './run.mjs'; import { KINDS, place } from './fake.mjs';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; }, suite = arg('suite', 'all'), fake = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fake.mjs'), o = { pg: arg('pg', 'postgres://postgres@127.0.0.1:55433/postgres'), suite, port: Number(arg('port', 8142)), mark: true, quiet: true };
let faults = 0; const cases = loadSuite(suite);
for (const kind of [null, ...KINDS]) {
  const want = new Set(kind ? cases.filter(c => place(c, kind)).map(c => c.folder + c.id) : []), r = await runSuite({ ...o, engine: `node ${fake} --suite ${suite}${kind ? ' --alter ' + kind : ''}` }), order = new Map();
  const failed = new Set(r.results.filter(x => !x.passed).map(x => x.folder + x.id)), wrong = [...new Set([...want, ...failed])].filter(x => want.has(x) !== failed.has(x)); faults += wrong.length;
  console.log(`${(kind ?? 'perfect').padEnd(8)} ${r.results.length} cases, ${want.size} with a wrong answer, ${failed.size} failed, ${wrong.length} not as they should${wrong.length ? ': ' + wrong.slice(0, 5).join(', ') : ''}   (${r.seconds.toFixed(0)} s)`);
  if (wrong.length) { const f = r.results.find(x => wrong.includes(x.folder + x.id)); if (f?.failure) console.log(JSON.stringify(f.failure, null, 1).slice(0, 1500)); }
}
process.exit(faults ? 1 : 0);
