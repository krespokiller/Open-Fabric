#!/usr/bin/env node
// Judges services that are already built with one more suite, written after the runs. No model and no cost.
//
// From bench/:  node controls/rejudge.mjs --suite controls/hazards2.mjs --out <file.csv> [--overlay gold-brief] [--runs <directory with run folders>]... \
//                 --pg-admin-url postgres://...
// --overlay judges a reference of the stack: the suite is fair only when the reference passes it whole.
// Each workspace is copied and built from the copy. The run folders never change. Native runtime only, port 8080.
// The mark of a finished install is deleted from the copy: a saved workspace has no dependencies.
// It prints ids and counts. The errors go to a file next to --out, for the author of the suite.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { randomBytes } from 'node:crypto';
import { startPsp } from '../src/psp.mjs';
import { startApp } from '../src/runner.mjs';
import { createWorkspace, loadStack } from '../src/workspace.mjs';
import { SECRETS } from '../src/runner.mjs';
import { makeCtx, runSuite } from '../suites/lib.mjs';

const { values } = parseArgs({ options: {
  suite: { type: 'string' }, out: { type: 'string' }, stack: { type: 'string', default: 'nextjs' }, 'pg-admin-url': { type: 'string' },
  overlay: { type: 'string', multiple: true, default: [] }, runs: { type: 'string', multiple: true, default: [] },
} });
const { tests } = await import(pathToFileURL(path.resolve(values.suite)));
const stack = loadStack(values.stack);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ofb-rejudge-'));
const targets = [
  ...values.overlay.map((name) => ({ name, make: (dir) => createWorkspace(stack, dir, { overlay: name }) })),
  ...values.runs.flatMap((dir) => fs.readdirSync(dir).sort()
    .filter((n) => fs.existsSync(path.join(dir, n, 'metrics.json')))
    .map((n) => ({ name: `${path.basename(path.dirname(path.resolve(dir)))}/${n}`, make: (to) => { fs.cpSync(path.join(dir, n, 'workspace'), to, { recursive: true }); fs.rmSync(path.join(to, '.bench-install'), { force: true }); return to; } }))),
];
const psp = await startPsp();
const rows = [];
const errors = [];
try {
  for (const target of targets) {
    const dir = path.join(tmp, String(rows.length));
    const app = await startApp(stack, target.make(path.join(dir, 'workspace')), { runtime: 'native', workDir: path.join(dir, 'app'), pgAdminUrl: values['pg-admin-url'], localPsp: psp });
    if (!app.ok) {
      rows.push([target.name, 0, tests.length, `not built: ${app.phase}`]);
    } else {
      const tag = randomBytes(3).toString('hex');
      try {
        await app.psp.reset();
        const results = await runSuite('rejudge', tests, (id, signal) => makeCtx({ base: app.baseUrl, adminKey: SECRETS.ADMIN_KEY, webhookSecret: SECRETS.WEBHOOK_SECRET, psp: app.psp, prefix: `T${tag}${id}`, signal }));
        const failed = results.filter((r) => !r.pass);
        rows.push([target.name, results.length - failed.length, results.length, failed.map((r) => r.id).join(' ')]);
        errors.push({ target: target.name, failed: failed.map(({ id, error }) => ({ id, error })) });
      } finally {
        await app.stop();
      }
    }
    fs.rmSync(dir, { recursive: true, force: true });
    console.log(rows.at(-1).join(','));
  }
} finally {
  await psp.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
fs.writeFileSync(values.out, ['target,passed,total,failed', ...rows.map((r) => r.join(','))].join('\n') + '\n');
fs.writeFileSync(values.out.replace(/(\.csv)?$/, '.errors.json'), JSON.stringify(errors, null, 1));
