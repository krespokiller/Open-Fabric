// The `gauge` command. It reads the keys and the provider from the environment of the agent, runs the checks against the
// running service and prints one line per check. It exits with 1 when something fails.
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { makeCtx, runSuite } from '../suites/lib.mjs';
import { pspClient } from './psp.mjs';
import { tests } from '../arms/gauge/checks.mjs';

const { values } = parseArgs({ options: { url: { type: 'string', default: 'http://127.0.0.1:8080' }, only: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
if (values.help) {
  console.log('gauge [--url http://127.0.0.1:8080] [--only ID,ID]\nChecks the running service and says what fails.');
  process.exit(0);
}
try {
  await fetch(values.url, { signal: AbortSignal.timeout(10000) });
} catch {
  console.log(`Nothing answers at ${values.url}. Start the service first.`);
  process.exit(2);
}
const psp = process.env.PSP_URL ? pspClient(process.env.PSP_URL) : null;
const chosen = values.only ? tests.filter((t) => values.only.split(',').includes(t.id)) : tests;
const tag = randomBytes(3).toString('hex').toUpperCase();
// A clean provider each time: a developer empties the database between runs, and a reused order id would find old charges.
await psp?.reset();
const results = await runSuite('gauge', chosen, (id, signal) => makeCtx({ base: values.url, adminKey: process.env.ADMIN_KEY, webhookSecret: process.env.WEBHOOK_SECRET, psp, prefix: `G${tag}${id}`, signal }));
await psp?.mode('up');
for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'} ${r.id} ${r.name}${r.pass ? '' : `\n     ${r.error}`}`);
const failed = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
