// Runs the checks that each service was written for: the gauge over set A, the hidden judge over set B.
// It prints only counts, seconds and flag names, never what a check said.
//   node gauge-lab/planted/check.mjs [--brief booking] [--set a] [--port 8200] [--at 12:50] [--counts]
// --at is the time of day that the checks and the services see ("now" for the real one); --counts leaves the flag names out.
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { runSuite, makeCtx } from '../../suites/lib.mjs';
import { startPsp } from '../../src/psp.mjs';
import { setClock } from './clock.mjs';
import { all, load } from './index.mjs';

// Runs `suites` (lists of tests) over one service, on `port` (the payment provider takes port + 1).
// Answers whether a test failed. With `stop` it ends at the first failure.
export async function fails(start, flags, suites, { port = 0, stop = true } = {}) {
  const adminKey = 'planted-admin-key', webhookSecret = 'planted-webhook-secret';
  const psp = await startPsp({ port: port && port + 1 });
  const app = await start({ port, adminKey, webhookSecret, pspUrl: `http://127.0.0.1:${psp.port}`, flags: new Set(flags) });
  const ctx = (id, signal) => makeCtx({ base: `http://127.0.0.1:${app.port}`, adminKey, webhookSecret, psp: psp.client, prefix: `${id}${Math.random().toString(36).slice(2, 7)}`, signal });
  try {
    for (const tests of suites) {
      if ((await runSuite('planted', tests, ctx, { stopAtFirstFailure: stop })).some((r) => !r.pass)) return true;
    }
    return false;
  } finally {
    await app.close();
    await psp.close();
  }
}

// Scores one checker over one set.
export async function score(brief, set, suites, options) {
  const { start, defects, sound } = await load(brief, set);
  const name = (flags) => flags.join('+') || 'reference';
  const began = Date.now();
  const refused = [], missed = [];
  for (const flags of [[], ...sound]) if (await fails(start, flags, suites, options)) refused.push(name(flags));
  const soundSeconds = (Date.now() - began) / 1000;
  for (const flags of defects) if (!(await fails(start, flags, suites, options))) missed.push(name(flags));
  return { reference: !refused.includes('reference'), sound: sound.length, defects: defects.length, refused, missed, soundSeconds, seconds: (Date.now() - began) / 1000 };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { values: o } = parseArgs({ options: { brief: { type: 'string' }, set: { type: 'string' }, port: { type: 'string', default: '8200' }, at: { type: 'string', default: '12:50' }, counts: { type: 'boolean' } } });
  if (o.at !== 'now') setClock(o.at);
  let bad = false;
  for (const { brief, set } of all.filter((x) => (!o.brief || x.brief === o.brief) && (!o.set || x.set === o.set))) {
    const checks = await import(set === 'a' ? `../../arms/gauge/${brief}.mjs` : `../../suites/${brief}.mjs`);
    const r = await score(brief, set, set === 'a' ? [checks.tests] : [checks.functional, checks.hazards], { port: Number(o.port) });
    const variants = r.refused.filter((x) => x !== 'reference');
    console.log(`${brief} ${set}: reference ${r.reference ? 'passed' : 'REFUSED'}, sound passed ${r.sound - variants.length}/${r.sound}, defects caught ${r.defects - r.missed.length}/${r.defects}, ${Math.round(r.seconds)} s (${Math.round(r.soundSeconds)} s of them on the sound ones)`);
    if (!o.counts && variants.length) console.log(`  sound but refused: ${variants.join(', ')}`);
    if (!o.counts && r.missed.length) console.log(`  missed: ${r.missed.join(', ')}`);
    bad ||= r.refused.length > 0;
  }
  process.exit(bad ? 1 : 0);
}
