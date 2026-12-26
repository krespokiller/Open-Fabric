// The exams of rules and hazards of a task on a finished project, as the harness runs them at the end of a run. Prints counts and IDs of tests only.
//   node exam.mjs --project DIR --task salon-whole --work DIR --pg-admin-url URL [--stack nextjs]
import path from 'node:path';
import { parseArgs } from 'node:util';
import { judge } from '../src/judge.mjs';
import { startPsp } from '../src/psp.mjs';
import { startApp } from '../src/runner.mjs';
import { loadTask } from '../src/tasks.mjs';
import { loadStack } from '../src/workspace.mjs';

const { values: v } = parseArgs({ options: { project: { type: 'string' }, task: { type: 'string' }, work: { type: 'string' }, 'pg-admin-url': { type: 'string' }, stack: { type: 'string', default: 'nextjs' } } });
const task = loadTask(v.task), stack = loadStack(v.stack), localPsp = await startPsp({ port: 0 });
const app = await startApp(stack, path.resolve(v.project), { runtime: 'native', workDir: path.resolve(v.work), pgAdminUrl: v['pg-admin-url'], localPsp });
if (!app.ok) { console.log(`${v.task}: ${app.phase} failed`); process.exit(1); }
let results;
try { await app.psp.reset(); results = await judge(app.baseUrl, app.psp, Object.values(task.suites)); } finally { await app.stop(); }
for (const suite of Object.values(task.suites)) {
  const of = results.filter((r) => r.suite === suite), bad = of.filter((r) => !r.pass);
  console.log(`${suite}: ${of.length - bad.length} of ${of.length}${bad.length ? `, fails ${bad.map((r) => r.id).join(' ')}` : ''}`);
}
process.exit(0);
