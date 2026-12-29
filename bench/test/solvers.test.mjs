import os from 'node:os';
import { execFileSync } from 'node:child_process';
// The two ports added for coding agents: the catalog of pieces and the solver. No model and no Docker.
// The sandbox needs Linux and Engram needs its binary: those tests are skipped where they are missing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { ROOT, copyDir } from '../src/util.mjs';
import { createWorkspace, loadStack, listFiles } from '../src/workspace.mjs';
import { TASK_NAMES, loadTask } from '../src/tasks.mjs';
import { SUITES } from '../src/judge.mjs';
import { bothSuitesPerfect } from '../src/report.mjs';
import { readOnlyFor } from '../src/matrix.mjs';
import { AGENT_ARMS, buildAgentPrompt, usesClient, usesBrief, usesStart } from '../src/prompts.mjs';
import { installContract, installGauge } from '../src/gauge/install.mjs';
import { startPsp } from '../src/psp.mjs';
import { installCatalog, loadPieces } from '../src/catalog/install.mjs';
import { collectChanges, clientFile, contractFiles, folderHash, handFiles, startFolder, repoFolders } from '../src/solvers/agent.mjs';
import { claudeCode } from '../src/solvers/claude-code.mjs';
import { codex } from '../src/solvers/codex.mjs';
import { createSolver } from '../src/solvers/index.mjs';
import { runSandboxed, sandboxProblem } from '../src/solvers/sandbox.mjs';

const stack = loadStack('nextjs');
const gold = path.join(stack.dir, 'gold');
function tmp(t) {
  const dir = fs.mkdtempSync('/var/tmp/solvers-test-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

const engramBin = process.env.ENGRAM_BIN || 'engram';
const hasEngram = spawnSync(engramBin, ['--help']).status === 0;

for (const kind of ['sqlite', 'engram']) {
  test(`${kind}: the piece is installed byte for byte and never over other content`, { skip: kind === 'engram' && !hasEngram && 'engram is not installed' }, async (t) => {
    const dir = tmp(t);
    const tools = path.join(dir, 'tools');
    const project = path.join(dir, 'project');
    fs.mkdirSync(tools);
    fs.mkdirSync(project);
    await installCatalog(tools, stack, kind);
    const pieces = (...args) => spawnSync(path.join(tools, 'pieces'), args, { cwd: project, encoding: 'utf8' });
    assert.match(pieces('list').stdout, /^checkout {2}v/m);
    assert.match(pieces('search', 'webhook').stdout, /^checkout/m);
    assert.match(pieces('search', 'no such thing').stdout, /No piece matches/);
    assert.match(pieces('show', 'checkout').stdout, /lib\/of\/handlers\.ts/);
    assert.equal(pieces('add', 'nothing').status, 1);

    fs.mkdirSync(path.join(project, 'lib/of'), { recursive: true });
    fs.writeFileSync(path.join(project, 'lib/of/db.ts'), 'mine');
    const refused = pieces('add', 'checkout');
    assert.equal(refused.status, 1);
    assert.deepEqual(listFiles(project), ['lib/of/db.ts'], 'a refused install writes nothing');

    assert.equal(pieces('add', 'checkout', '--force').status, 0);
    assert.deepEqual(listFiles(project), listFiles(gold));
    for (const f of listFiles(gold)) assert.ok(fs.readFileSync(path.join(project, f)).equals(fs.readFileSync(path.join(gold, f))), `${f} differs from the verified file`);
  });
}

test('the checkout piece on its own carries nothing of the extension', () => {
  const text = loadPieces('nextjs').filter((p) => p.name === 'checkout').flatMap((p) => [p.summary, p.card, ...p.files.map((f) => f.content)]).join('\n');
  assert.doesNotMatch(text, /refund|cancel|max_per_customer|LIMIT_EXCEEDED/i);
});

test('the prompts of the arms differ only in one part, and the brief says nothing about the risks', () => {
  for (const name of TASK_NAMES) {
    const task = loadTask(name);
    // The arm without the brief takes a part out instead of adding one: it is looked at below.
    const ARMS = AGENT_ARMS.filter(usesBrief);
    const [workshop, ...others] = ARMS.map((arm) => buildAgentPrompt({ stack, arm, task, feedback: '', client: usesClient(arm) ? 'Answer: until ten.' : null }).split('\n\n---\n\n'));
    for (const other of others) {
      assert.equal(other.length, workshop.length + 1);
      // The arm that changes a service that exists says so in its first line too.
      assert.equal(other.filter((p) => !workshop.includes(p)).length, other[0] === workshop[0] ? 1 : 2);
      assert.equal(other[0] === workshop[0], !usesStart(ARMS[others.indexOf(other) + 1]));
    }
    const [late, bare] = ['workshop-late', 'workshop-nobrief-late'].map((arm) => buildAgentPrompt({ stack, arm, task, feedback: '', client: 'Not after ten.' }).split('\n\n---\n\n'));
    assert.equal(bare.length, late.length - 1); assert.deepEqual(AGENT_ARMS.filter((a) => !usesBrief(a)), ['workshop-nobrief-late']);
    // The rest is the same, without the phrases that speak of the task.
    const plain = (s) => s.replace('was built for the task below', 'is in use').replace('What follows is part of the task, and it wins where the task says something else.\n\n', '').replace('the whole task works', 'everything works');
    assert.deepEqual(late.filter((p) => !p.includes(task.texts[0].slice(0, 200))).map(plain), bare);
    assert.doesNotMatch(workshop.filter((p) => !p.includes(task.texts[0].slice(0, 200))).join('\n'), /pieces|catalog/); // a client may speak of pieces
  }
  for (const name of ['brief', 'booking', 'giftcards', 'dispatch']) assert.doesNotMatch(loadTask(name).texts.join('\n'), /concurren|simultaneous|twice|duplicate|replay|forge|\brace/i, name);
});

test('a held-out exam is one suite: a run is correct when it passes it, and the other briefs still need both', () => {
  for (const name of ['stock', 'rental', 'invoices', 'classes', 'timesheets', 'takeaway', 'vet', 'lockers', 'building', 'library', 'garage', 'canteen', 'campsite']) assert.ok(SUITES[loadTask(name).suites.hidden].length > 20, name);
  for (const name of ['library', 'campsite', 'driving', 'laundry', 'theatre', 'foodbank', 'lending', 'collections', 'payouts', 'marketplace', 'salon', 'rides', 'canteen', 'garage', 'lockers', 'building', 'vet', 'courier', 'daycare', 'florist', 'gym', 'pharmacy', 'hostel', 'repairs', 'coworking', 'catering', 'schoolbus']) for (const suite of Object.values(loadTask(`${name}-whole`).suites)) assert.ok(SUITES[suite].length > 20, suite);
  const run = (task, more) => ({ params: { task }, hiddenPassed: 22, hiddenTotal: 22, ...more });
  assert.equal(bothSuitesPerfect(run('stock')), true);
  assert.equal(bothSuitesPerfect(run('stock', { hiddenPassed: 21 })), false);
  assert.equal(bothSuitesPerfect(run('booking')), false);
  assert.equal(bothSuitesPerfect(run('library-whole')), false); assert.equal(bothSuitesPerfect(run('library-whole', { hidden2Passed: 28, hidden2Total: 28 })), true);
  assert.equal(bothSuitesPerfect(run('booking', { hidden2Passed: 3, hidden2Total: 3 })), true);
});

test('every piece of the catalog lists exactly the files it has, and they live apart from the others', () => {
  const pieces = loadPieces('nextjs').filter((p) => p.name !== 'checkout');
  assert.ok(pieces.length >= 10);
  for (const p of pieces) {
    assert.deepEqual(p.files.map((f) => f.path).sort(), listFiles(path.join(ROOT, 'arms/catalog/nextjs', p.name, 'files')), p.name);
    assert.match(p.version, /^\d+\.\d+\.\d+$/);
  }
  const lib = pieces.flatMap((p) => p.files.map((f) => f.path)).filter((f) => f.startsWith('lib/'));
  assert.equal(new Set(lib).size, lib.length, 'two pieces share a file of lib/');
});

test('the gauge of a contract runs away from the repository, says what fails and exits with 1', async (t) => {
  const dir = tmp(t);
  const guide = fs.readFileSync(path.join(ROOT, 'gauge-lab', 'kit', 'GUIDE.md'), 'utf8');
  const contract = path.join(tmp(t), 'dispatch-1.mjs');
  fs.writeFileSync(contract, guide.match(/```js\n(import[\s\S]*?)```/)[1]);
  installContract(dir, [contract, contract]);
  const server = http.createServer((req, res) => { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end('{}'); });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}`;
  const f = await new Promise((resolve) => execFile(path.join(dir, 'gauge'), ['--url', url, '--seconds', '1', '--only', 'story-1'], { env: { PATH: process.env.PATH, ADMIN_KEY: 'k' } }, (e, stdout) => resolve({ code: e?.code ?? 0, stdout })));
  assert.equal(f.code, 1);
  assert.match(f.stdout, /^FAIL story-1: .+/);
});

test('the gauge of the arm workshop-mixed takes the checks by hand of its run too', (t) => {
  const dir = tmp(t);
  for (const f of ['shop-1.mjs', 'shop-1.2.mjs', 'shop-10.mjs', 'checks-shop-1.mjs', 'checks-shop-10.mjs']) fs.writeFileSync(path.join(dir, f), '');
  const names = (list) => list.map((f) => path.basename(f));
  assert.deepEqual(names(contractFiles(dir, 'shop', 1)), ['shop-1.mjs', 'shop-1.2.mjs']);
  assert.deepEqual(names(handFiles(dir, 'shop', 1)), ['checks-shop-1.mjs']);
  assert.throws(() => handFiles(dir, 'shop', 2), /no checks by hand/);
  const tools = tmp(t); installContract(tools, contractFiles(dir, 'shop', 1), handFiles(dir, 'shop', 1));
  assert.match(fs.readFileSync(path.join(tools, 'gauge'), 'utf8'), /contract\.mjs" "[^"]*contract-2\.mjs" "[^"]*checks\.mjs" "\$@"/);
});

test('a run that changes a service takes the one of its number, and another service gives another hash', (t) => {
  const dir = tmp(t); fs.mkdirSync(path.join(dir, 'start-shop-1', 'lib'), { recursive: true });
  assert.throws(() => startFolder(dir, 'shop', 1), /no service in start-shop-1/);
  fs.writeFileSync(path.join(dir, 'start-shop-1', 'package.json'), '{}'); fs.writeFileSync(path.join(dir, 'start-shop-1', 'lib', 'a.ts'), '1');
  assert.throws(() => startFolder(dir, 'shop', 2), /no service in start-shop-2/);
  const before = folderHash(startFolder(dir, 'shop', 1));
  fs.writeFileSync(path.join(dir, 'start-shop-1', 'lib', 'a.ts'), '2');
  assert.notEqual(folderHash(startFolder(dir, 'shop', 1)), before);
  const prompt = buildAgentPrompt({ stack: loadStack('nextjs'), task: loadTask('dispatch'), feedback: null, arm: 'workshop-late', client: 'Not after ten.' });
  assert.match(prompt, /holds a service that was built/); assert.match(prompt, /Not after ten/); assert.doesNotMatch(prompt, /Implement the task below/);
  // Without the brief, the only words about the service are those of the client.
  const bare = buildAgentPrompt({ stack: loadStack('nextjs'), task: loadTask('dispatch'), feedback: null, arm: 'workshop-nobrief-late', client: 'Not after ten.' });
  assert.ok(prompt.includes(loadTask('dispatch').texts[0])); assert.ok(!bare.includes(loadTask('dispatch').texts[0])); assert.match(bare, /Not after ten/); assert.doesNotMatch(bare, /the task (below|says)|whole task/);
});

test('the words of the client reach only the arms that have them, each run its own', (t) => {
  const dir = tmp(t);
  fs.writeFileSync(path.join(dir, 'answers-shop-1.md'), '1. How late?\nAnswer: until ten.\n');
  assert.equal(path.basename(clientFile(dir, 'workshop-answers', 'shop', 1)), 'answers-shop-1.md');
  assert.throws(() => clientFile(dir, 'workshop-answers', 'shop', 2), /no answers-shop-2/);
  assert.throws(() => clientFile(dir, 'workshop-told', 'shop', 1), /no told-shop-1/);
  assert.throws(() => clientFile(dir, 'workshop-chosen', 'shop', 1), /no chosen-shop-1/);
  const base = { stack: loadStack('nextjs'), task: loadTask('dispatch'), feedback: null };
  assert.match(buildAgentPrompt({ ...base, arm: 'workshop-answers', client: 'Answer: until ten.' }), /until ten/);
  assert.throws(() => buildAgentPrompt({ ...base, arm: 'workshop', client: 'x' }), /does not take/);
  assert.throws(() => buildAgentPrompt({ ...base, arm: 'workshop-answers' }), /needs/);
});

test('the gauge runs away from the repository, says what fails and exits with 1', async (t) => {
  const dir = tmp(t);
  installGauge(dir, loadTask('dispatch'));
  const server = http.createServer((req, res) => { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end('{}'); });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}`;
  const run = (args) => new Promise((resolve) => execFile(path.join(dir, 'gauge'), args, { env: { PATH: process.env.PATH, ADMIN_KEY: 'k' } }, (e, stdout) => resolve({ code: e?.code ?? 0, stdout })));
  const r = await run(['--url', url, '--only', 'C01']);
  assert.equal(r.code, 1);
  assert.match(r.stdout, /^FAIL C01 .+\n {5}\S/);
  assert.match(r.stdout, /0\/1 passed/);
  assert.equal((await run(['--url', 'http://127.0.0.1:1'])).code, 2);
});

test('the mock provider fails on demand, and a lost answer is a charge all the same', async (t) => {
  const psp = await startPsp();
  t.after(() => psp.close());
  const charge = () => fetch(`${psp.client.baseUrl}/charges`, { method: 'POST', headers: { 'Idempotency-Key': 'a' }, body: JSON.stringify({ order_id: 'a', amount_minor: 5 }) });
  await psp.client.mode('503');
  assert.equal((await charge()).status, 503);
  await psp.client.mode('drop');
  await assert.rejects(charge());
  assert.equal((await psp.client.chargesFor('a')).length, 0);
  await psp.client.mode('lost');
  await assert.rejects(charge());
  assert.equal((await psp.client.chargesFor('a')).length, 1);
  await psp.client.reset();
  assert.equal((await charge()).status, 200);
});

test('changes are read back without build folders, and read-only files keep their content', (t) => {
  const dir = tmp(t);
  const from = path.join(dir, 'from');
  const to = path.join(dir, 'to');
  copyDir(path.join(stack.dir, 'skeleton'), to);
  copyDir(to, from);
  fs.mkdirSync(path.join(from, 'node_modules/x'), { recursive: true });
  fs.writeFileSync(path.join(from, 'node_modules/x/index.js'), 'x');
  fs.writeFileSync(path.join(from, 'new.ts'), 'new');
  fs.writeFileSync(path.join(from, 'Dockerfile'), 'changed');
  fs.rmSync(path.join(from, 'README.md'));
  fs.symlinkSync('/etc/hostname', path.join(from, 'link'));
  const dockerfile = fs.readFileSync(path.join(to, 'Dockerfile'), 'utf8');
  assert.deepEqual(collectChanges(from, to, ['Dockerfile']), { written: ['new.ts'], deleted: ['README.md'], rejected: [{ path: 'Dockerfile', why: 'read-only file' }] });
  assert.equal(fs.readFileSync(path.join(to, 'Dockerfile'), 'utf8'), dockerfile);
});

test('claude-code: usage is summed over models, a cost cap is a result and any other error is of the environment', () => {
  const usage = { inputTokens: 1, outputTokens: 20, cacheReadInputTokens: 300, cacheCreationInputTokens: 4000 };
  const ok = { type: 'result', subtype: 'success', is_error: false, result: 'done', num_turns: 7, total_cost_usd: 0.5, modelUsage: { a: usage, b: usage } };
  const r = claudeCode.readResult([{ type: 'system' }, ok]);
  assert.deepEqual([r.promptTokens, r.cacheReadTokens, r.completionTokens, r.costUsd, r.turns, r.finishReason], [8602, 600, 40, 0.5, 7, 'done']);
  assert.equal(claudeCode.readResult([{ ...ok, subtype: 'error_max_budget_usd', is_error: true }]).finishReason, 'cost_cap');
  assert.throws(() => claudeCode.readResult([{ ...ok, is_error: true, result: 'not logged in' }]), { kind: 'model' });
  assert.equal(claudeCode.readResult([]), null);
});

test('codex: tokens are summed over turns, a failed turn is of the environment and local: picks the local provider', () => {
  const turn = { type: 'turn.completed', usage: { input_tokens: 10, cached_input_tokens: 4, output_tokens: 2 } };
  const r = codex.readResult([turn, { type: 'item.completed', item: { type: 'agent_message', text: 'done' } }, turn]);
  assert.deepEqual([r.promptTokens, r.cacheReadTokens, r.completionTokens, r.costUsd, r.text], [20, 8, 4, null, 'done']);
  assert.throws(() => codex.readResult([{ type: 'turn.failed', error: { message: 'no login' } }]), { kind: 'model' });
  assert.ok(codex.command({ model: 'local:qwen' }).includes('--oss'));
  assert.ok(!codex.command({ model: 'x' }).includes('--oss'));
});

test('an unknown solver is refused by name', () => {
  assert.throws(() => createSolver('nobody', {}), /unknown solver "nobody"/);
});

const noSandbox = sandboxProblem() ?? false;
test('the sandbox hides the repository, returns the output and ends what the agent left running', { skip: noSandbox }, async (t) => {
  const dir = tmp(t);
  const marker = `sleep 98${process.pid}`;
  const run = (script, timeoutMs = 20000) => runSandboxed(['sh', '-c', script], { cwd: dir, env: { PATH: process.env.PATH }, hide: [path.dirname(ROOT), '/no/such/folder'], input: 'hello', timeoutMs });
  const seen = await run(`cat; ls -A ${path.dirname(ROOT)} | wc -l; pwd; ${marker} >/dev/null 2>&1 & wait %none 2>/dev/null; echo end`);
  assert.equal(seen.code, 0);
  assert.match(seen.stdout, /end/);
  const hidden = await run(`ls -A ${path.dirname(ROOT)} | wc -l; pwd`);
  assert.deepEqual(hidden.stdout.trim().split('\n').map((s) => s.trim()), ['0', fs.realpathSync(dir)]);
  assert.ok(fs.existsSync(path.join(ROOT, 'suites')), 'the repository is still there outside');
  assert.doesNotMatch(spawnSync('ps', ['ax', '-o', 'args'], { encoding: 'utf8' }).stdout, new RegExp(`^${marker}$`, 'm'));
  assert.equal((await run('sleep 30', 300)).timedOut, true);
});

test('the sandbox covers every checkout of the repository, not only the one that runs', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'repo-')); const git = (...a) => execFileSync('git', ['-C', path.join(base, 'main'), '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { stdio: 'pipe' });
  fs.mkdirSync(path.join(base, 'main')); git('init', '-q'); git('commit', '-q', '--allow-empty', '-m', 'x'); git('worktree', 'add', '-q', '--detach', path.join(base, 'other'));
  try { for (const from of ['main', 'other']) assert.deepEqual(repoFolders(path.join(base, from)).map((d) => path.basename(d)).sort(), ['main', 'other']); } finally { fs.rmSync(base, { recursive: true, force: true }); }
});

test('the chassis is installed whole, the agent cannot change it, and only its arm speaks of it', (t) => {
  const from = path.join(ROOT, 'arms', 'chassis', 'nextjs'); const files = listFiles(from); assert.ok(files.length >= 8 && files.every((f) => f.startsWith('lib/chassis/')));
  const workspace = path.join(tmp(t), 'w'); createWorkspace(stack, workspace, { overlay: from }); const project = path.join(tmp(t), 'p'); copyDir(workspace, project);
  fs.appendFileSync(path.join(project, files[0]), '// mine'); fs.writeFileSync(path.join(project, 'lib', 'mine.ts'), 'export const a = 1;\n');
  const applied = collectChanges(project, workspace, readOnlyFor(stack, 'workshop-chassis'));
  assert.deepEqual(applied.written, ['lib/mine.ts']); assert.deepEqual(applied.rejected.map((r) => r.path), [files[0]]);
  for (const f of files) assert.ok(fs.readFileSync(path.join(workspace, f)).equals(fs.readFileSync(path.join(from, f))));
  const of = (arm) => buildAgentPrompt({ stack, arm, task: loadTask('booking'), feedback: '' });
  assert.match(of('workshop-chassis'), /lib\/chassis/); for (const arm of ['workshop', 'workshop-page', 'workshop-sentence']) assert.doesNotMatch(of(arm), /chassis/);
  const sentence = fs.readFileSync(path.join(ROOT, 'arms', 'sentence.md'), 'utf8').trim(); assert.equal(of('workshop-sentence').replace(`${sentence}\n\n---\n\n`, ''), of('workshop')); assert.ok(of('workshop-sentence').includes(sentence));
  assert.deepEqual(readOnlyFor(stack, 'workshop'), stack.readOnly);
});
