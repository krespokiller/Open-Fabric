#!/usr/bin/env node
// Judges services that are already built with one more suite, written after the runs. No model and no cost.
//
// From bench/:  node controls/rejudge.mjs --suite <suite.mjs> --out <file.csv> [--overlay gold-brief] [--runs <directory with run folders>]... \
//                 --pg-admin-url postgres://...
// --overlay judges a reference of the stack: the suite is fair only when the reference passes it whole.
// --only ID and --repeat N run some tests several times: a race shows in some passes and not in others.
// --logs DIR keeps the log of each service, to find the cause of a failure.
// Each workspace is copied and built from the copy. The run folders never change. Native runtime only, port 8080.
// The mark of a finished install is deleted from the copy: a saved workspace has no dependencies.
// It prints ids and counts. The errors go to a file next to --out, for the author of the suite.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { randomBytes } from 'node:crypto';
import http from 'node:http';
import { startPsp } from '../src/psp.mjs';
import { startApp } from '../src/runner.mjs';
import { createWorkspace, loadStack } from '../src/workspace.mjs';
import { SECRETS } from '../src/runner.mjs';
import { makeCtx, runSuite } from '../suites/lib.mjs';

// The mock provider behind a switch: ctx.psp.mode() makes it fail (see outage.mjs). It starts in 'up', where it changes nothing.
async function startSwitchablePsp() {
  const inner = await startPsp();
  let mode = 'up';
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const now = mode;
    if (now === 'drop') return req.socket.destroy();
    if (now === '503') { res.writeHead(503, { 'Content-Type': 'application/json' }); return res.end('{"error":"UNAVAILABLE"}'); }
    const headers = { ...req.headers };
    for (const h of ['host', 'connection', 'content-length', 'transfer-encoding']) delete headers[h];
    const r = await fetch(`http://127.0.0.1:${inner.port}${req.url}`, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined });
    const text = await r.text();
    if (now === 'lost') return req.socket.destroy();
    res.writeHead(r.status, { 'Content-Type': 'application/json' });
    res.end(text);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    port: server.address().port,
    client: { ...inner.client, mode: (m) => { mode = m; } },
    close: async () => { server.closeAllConnections(); await new Promise((r) => server.close(r)); await inner.close(); },
  };
}

const { values } = parseArgs({ options: {
  suite: { type: 'string' }, out: { type: 'string' }, stack: { type: 'string', default: 'nextjs' }, 'pg-admin-url': { type: 'string' },
  only: { type: 'string', multiple: true, default: [] }, repeat: { type: 'string', default: '1' }, logs: { type: 'string' },
  overlay: { type: 'string', multiple: true, default: [] }, runs: { type: 'string', multiple: true, default: [] },
} });
const suite = (await import(pathToFileURL(path.resolve(values.suite)))).tests;
const chosen = values.only.length ? suite.filter((t) => values.only.includes(t.id)) : suite;
const tests = Array.from({ length: Number(values.repeat) }, (_, i) => chosen.map((t) => ({ ...t, id: i ? `${t.id}r${i + 1}` : t.id }))).flat();
const stack = loadStack(values.stack);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ofb-rejudge-'));
const targets = [
  ...values.overlay.map((name) => ({ name, make: (dir) => createWorkspace(stack, dir, { overlay: name }) })),
  ...values.runs.flatMap((dir) => fs.readdirSync(dir).sort()
    .filter((n) => fs.existsSync(path.join(dir, n, 'metrics.json')))
    .map((n) => ({ name: `${path.basename(path.dirname(path.resolve(dir)))}/${n}`, make: (to) => { fs.cpSync(path.join(dir, n, 'workspace'), to, { recursive: true }); fs.rmSync(path.join(to, '.bench-install'), { force: true }); return to; } }))),
];
const psp = await startSwitchablePsp();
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
        if (values.logs) fs.cpSync(path.join(dir, 'app', 'app.log'), path.join(values.logs, `${target.name.replaceAll('/', '_')}.log`));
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
