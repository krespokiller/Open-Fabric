// Fast checks for bench/controls/campaign.mjs. They need no Docker, no model and no real PowerShell: every effect is a fake,
// except the few tests that start a tiny `node -e` child to prove the real spawn, tee and process-tree stop.
// Run from bench/:  node --test test/campaign.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from '../src/util.mjs';
import {
  DROP_CACHE_ARGS, RELEASE_SCRIPT, USAGE, dropCache, formatDuration, killTree, main, makeParentAlive, makeSpawn,
  parseCampaignArgs, releaseWorkingSets, runCampaign,
} from '../controls/campaign.mjs';

const SCRIPT = path.join(ROOT, 'controls', 'campaign.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ofb-campaign-test-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const CFG = { freeGb: 5.5, pollSeconds: 20, processName: 'llama', command: 'x', args: [] };

// A fake world with a fake clock. readFreeGb returns free[i] for the i-th call (the last value repeats): a poll that acts reads
// twice (before, after), a quiet poll once. sleep(ms) moves the clock and ends the child when exitAtMs is reached.
function world({ free = [8], exitAtMs = 100_000, exitCode = 0, parentGoneAtMs = Infinity, released = 2, canAct = true, platform = 'win32', failRelease = false } = {}) {
  const w = { t: 0, reads: 0, lines: [], released: [], drops: 0, killed: 0, spawned: [], controller: new AbortController() };
  let resolveExit;
  const exited = new Promise((r) => { resolveExit = r; });
  w.fx = {
    readFreeGb: () => free[Math.min(w.reads++, free.length - 1)],
    releaseWorkingSets: async (name) => { w.released.push(name); if (failRelease) throw new Error('powershell broke\nsecond line'); return released; },
    dropCache: async () => { w.drops += 1; },
    parentAlive: () => w.t < parentGoneAtMs,
    spawn: (command, args) => { w.spawned.push([command, ...args]); return { exited, killTree: async () => { w.killed += 1; resolveExit(1); } }; },
    now: () => 1_700_000_000_000 + w.t,
    sleep: async (ms) => { w.t += ms; if (w.t >= exitAtMs) resolveExit(exitCode); await new Promise((r) => setImmediate(r)); },
    log: (line) => w.lines.push(line),
    canAct,
    platform,
    signal: w.controller.signal,
  };
  w.run = (cfg = {}) => runCampaign({ ...CFG, ...cfg }, w.fx);
  w.actions = () => w.lines.filter((l) => /action=/.test(l));
  return w;
}

test('free memory under the threshold releases the working sets of the named process, at or over it does not', async () => {
  const low = world({ free: [4.2, 7.3], exitAtMs: 5000 });
  const r = await low.run({ command: 'node', args: ['campaign.js', '--resume'], processName: 'com.docker.llama-server' });
  assert.deepEqual(low.released, ['com.docker.llama-server']);
  assert.deepEqual(low.spawned, [['node', 'campaign.js', '--resume']]);
  assert.equal(r.releases, 1);
  assert.equal(low.drops, 0);
  assert.match(low.actions()[0], /poll=1 free_before=4\.20 action=release free_after=7\.30 processes=2/);
  assert.match(low.actions()[0], /^\d{4}-\d\d-\d\dT/);

  for (const gb of [5.5, 5.51, 20]) {
    const ok = world({ free: [gb], exitAtMs: 5000 });
    const res = await ok.run();
    assert.equal(ok.released.length, 0, `${gb} GB is not under 5.5`);
    assert.equal(ok.drops, 0);
    assert.equal(res.releases, 0);
  }
  const edge = world({ free: [5.49, 9], exitAtMs: 1000 });
  await edge.run();
  assert.equal(edge.released.length, 1);
});

test('the cache drop happens only when the release was not enough, and the cycle starts again after it', async () => {
  // Release was enough: memory is back over the threshold at the next poll.
  const enough = world({ free: [4, 7, 7], exitAtMs: 60_000 });
  const a = await enough.run();
  assert.equal(a.releases, 1);
  assert.equal(a.drops, 0);

  // Still low at the next poll: drop the cache. Still low after the drop: release again, not a second drop in a row.
  const notEnough = world({ free: [4, 4, 4, 4, 4, 4, 9], exitAtMs: 70_000 });
  const b = await notEnough.run();
  assert.deepEqual(notEnough.actions().map((l) => /action=(\S+)/.exec(l)[1]), ['release', 'drop-cache', 'release']);
  assert.equal(b.releases, 2);
  assert.equal(b.drops, 1);
  assert.equal(notEnough.released.length, 2);

  // A quiet poll in between resets the cycle: low, quiet, low is release, release.
  const reset = world({ free: [4, 7, 9, 4, 7], exitAtMs: 60_000 });
  await reset.run();
  assert.deepEqual(reset.actions().map((l) => /action=(\S+)/.exec(l)[1]), ['release', 'release']);
  assert.equal(reset.drops, 0);
});

test('polls follow --poll-seconds on the clock', async () => {
  const w = world({ free: [8], exitAtMs: 65_000 });
  const r = await w.run({ pollSeconds: 20 });
  assert.equal(r.polls, 4); // t = 0, 20, 40, 60 s
  const fast = world({ free: [8], exitAtMs: 10_500 });
  assert.equal((await fast.run({ pollSeconds: 2 })).polls, 6); // t = 0, 2, 4, 6, 8, 10 s
});

test('the exit code of the child is the exit code of the launcher', async () => {
  for (const code of [0, 3, 137]) {
    const w = world({ exitAtMs: 3000, exitCode: code });
    const r = await w.run();
    assert.equal(r.exitCode, code);
    assert.equal(r.stoppedBy, null);
    assert.equal(w.killed, 0, 'a child that ends by itself is not killed');
  }
});

test('losing the parent process stops the child and its tree, and no poll or action follows', async () => {
  const w = world({ free: [3], exitAtMs: Infinity, parentGoneAtMs: 5000 });
  const r = await w.run();
  assert.equal(w.killed, 1);
  assert.equal(r.exitCode, 129);
  assert.equal(r.stoppedBy, 'the parent process is gone');
  assert.ok(w.t < 20_000, 'the parent is checked every 2 s, not every poll');
  assert.equal(r.polls, 1);
  assert.match(w.lines.join('\n'), /stopping the child and its process tree: the parent process is gone/);
});

test('--ignore-parent keeps the child running when the parent is gone', async () => {
  const w = world({ free: [8], exitAtMs: 30_000, exitCode: 0, parentGoneAtMs: 1 });
  const r = await w.run({ ignoreParent: true });
  assert.equal(w.killed, 0);
  assert.equal(r.exitCode, 0);
});

test('SIGINT and SIGTERM stop the child and its tree and give 130 and 143', async () => {
  for (const [name, code] of [['SIGINT', 130], ['SIGTERM', 143]]) {
    const w = world({ free: [8], exitAtMs: Infinity });
    const running = w.run();
    await new Promise((r) => setImmediate(r));
    w.controller.abort(name);
    const r = await running;
    assert.equal(w.killed, 1);
    assert.equal(r.exitCode, code);
    assert.equal(r.stoppedBy, `received ${name}`);
  }
});

test('the summary counts releases and cache drops, the lowest free memory seen and the run time', async () => {
  const w = world({ free: [4, 4, 4, 2.5, 4, 6.1, 9], exitAtMs: 3_724_000, exitCode: 0 });
  const r = await w.run();
  assert.equal(r.releases, 2);
  assert.equal(r.drops, 1);
  assert.equal(r.minFreeGb, 2.5);
  assert.equal(r.durationMs, 3_724_000);
  const summary = w.lines.at(-1);
  assert.match(summary, /summary: released memory 2 times, dropped the cache 1 times, lowest free memory 2\.50 GB/);
  assert.match(summary, /run time 1h 2m 4s, exit code 0/);
  assert.equal(formatDuration(45_000), '45s');
  assert.equal(formatDuration(125_000), '2m 5s');
});

test('a release that matches no process is logged but not counted as a release', async () => {
  const w = world({ free: [4, 4, 9], released: 0, exitAtMs: 50_000 });
  const r = await w.run();
  assert.equal(r.releases, 0);
  assert.match(w.actions()[0], /action=release .*processes=0/);
});

test('one line per poll that acted, and one line every tenth quiet poll with the lowest free memory seen', async () => {
  const w = world({ free: [8], exitAtMs: 20 * 20_000 + 500 }); // 21 quiet polls
  await w.run({ pollSeconds: 20 });
  const quiet = w.lines.filter((l) => /quiet/.test(l));
  assert.equal(quiet.length, 2);
  assert.match(quiet[0], /poll=10 quiet free=8\.00 lowest=8\.00/);
  assert.match(quiet[1], /poll=20 quiet/);
  assert.equal(w.actions().length, 0);
});

test('an action that throws is logged on one line and never stops the child', async () => {
  const w = world({ free: [4, 4, 4], failRelease: true, exitAtMs: 30_000, exitCode: 7 });
  const r = await w.run();
  assert.equal(r.exitCode, 7);
  assert.equal(w.killed, 0);
  assert.match(w.actions()[0], /action=release .*error="powershell broke second line"/);
  assert.equal(r.releases, 0);
});

test('on a platform without the memory actions the child still runs and is polled, and the log says the actions are not available', async () => {
  const w = world({ free: [1], canAct: false, platform: 'linux', exitAtMs: 50_000, exitCode: 4 });
  const r = await w.run();
  assert.equal(r.exitCode, 4);
  assert.equal(r.polls, 3);
  assert.equal(w.released.length, 0);
  assert.equal(w.drops, 0);
  assert.equal(r.releases + r.drops, 0);
  assert.match(w.lines.join('\n'), /not available on linux/);
  assert.match(w.actions()[0], /action=none/);
});

test('a command that cannot be started gives 127 and a summary', async () => {
  const w = world();
  w.fx.spawn = () => { throw new Error('spawn nope ENOENT'); };
  const r = await w.run();
  assert.equal(r.exitCode, 127);
  assert.match(w.lines.join('\n'), /cannot start the command: spawn nope ENOENT/);
  assert.match(w.lines.at(-1), /summary:/);
});

// ---- arguments ----

test('defaults and every option are parsed, and everything after "--" belongs to the command', () => {
  const d = parseCampaignArgs(['--', 'node', 'src/cli.mjs', 'run', '--runs', '3']);
  assert.deepEqual([d.freeGb, d.pollSeconds, d.processName, d.log, d.ignoreParent, d.command, d.args],
    [5.5, 20, 'com.docker.llama-server', null, false, 'node', ['src/cli.mjs', 'run', '--runs', '3']]);
  const o = parseCampaignArgs(['--free-gb', '3.5', '--poll-seconds', '2', '--process', 'foo', '--log', path.join(tmp, 'a.log'), '--ignore-parent', '--', 'cmd', '--free-gb', '1']);
  assert.deepEqual([o.freeGb, o.pollSeconds, o.processName, o.log, o.ignoreParent, o.command, o.args],
    [3.5, 2, 'foo', path.join(tmp, 'a.log'), true, 'cmd', ['--free-gb', '1']]);
});

test('a bad argument list exits with code 2 and a usage line, and starts nothing', async () => {
  const bad = [
    [], ['node', 'x'], ['--'], ['--free-gb', '5'], ['--bogus', '--', 'node'], ['--free-gb', '--', 'node'],
    ['--free-gb', 'abc', '--', 'node'], ['--free-gb', '0', '--', 'node'], ['--poll-seconds', '-3', '--', 'node'],
    ['--poll-seconds', '', '--', 'node'], ['stray', '--', 'node'], ['--process', ' ', '--', 'node'],
  ];
  for (const argv of bad) {
    const errs = [];
    let spawned = 0;
    const code = await main(argv, { error: (s) => errs.push(s), log: () => {}, effects: { spawn: () => { spawned += 1; } } });
    assert.equal(code, 2, JSON.stringify(argv));
    assert.equal(spawned, 0);
    assert.ok(errs.join('\n').includes(USAGE), JSON.stringify(argv));
  }
});

test('the script without arguments prints the usage line and exits 2', () => {
  const r = spawnSync(process.execPath, [SCRIPT], { cwd: ROOT, encoding: 'utf8', timeout: 20000 });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Usage: node controls\/campaign\.mjs/);
});

// ---- real pieces, with harmless children ----

test('the script runs a real child, returns its exit code, prints the summary, and releases and drops nothing when memory is fine', () => {
  const r = spawnSync(process.execPath, [SCRIPT, '--poll-seconds', '1', '--free-gb', '0.01', '--', process.execPath, '-e', 'console.log("out-line");console.error("err-line");setTimeout(()=>process.exit(3),1500)'],
    { cwd: ROOT, encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] });
  assert.equal(r.status, 3);
  assert.match(r.stdout, /out-line/);
  assert.match(r.stderr, /err-line/);
  assert.match(r.stderr, /summary: released memory 0 times, dropped the cache 0 times, lowest free memory \d+\.\d\d GB over \d+ polls, run time \ds, exit code 3/);
});

test('--log appends the child output and the launcher lines to the file', async () => {
  const file = path.join(tmp, 'logs', 'campaign.log');
  fs.mkdirSync(path.dirname(file));
  fs.writeFileSync(file, 'earlier line\n');
  const lines = [];
  const code = await main(['--log', file, '--', process.execPath, '-e', 'console.log("from-child");process.exit(5)'],
    { log: (s) => lines.push(s), effects: { readFreeGb: () => 50, parentAlive: () => true } });
  assert.equal(code, 5);
  const text = fs.readFileSync(file, 'utf8');
  assert.ok(text.startsWith('earlier line\n'));
  assert.match(text, /from-child/);
  assert.match(text, /\[campaign\] .* start command=/);
  assert.match(text, /\[campaign\] .* summary: .* exit code 5/);
});

test('the real spawn reports 127 for a command that does not exist, without throwing', async () => {
  const err = { write() {} };
  const child = makeSpawn({ out: err, err })('definitely-not-a-command-ofb', []);
  assert.equal(await child.exited, 127);
});

test('killTree stops a child and the grandchild it started', async () => {
  const grandchild = 'setInterval(()=>{},1000)';
  const parentSrc = `const {spawn}=require('node:child_process');const g=spawn(process.execPath,['-e',${JSON.stringify(grandchild)}],{stdio:'ignore'});console.log('PID '+g.pid);setInterval(()=>{},1000)`;
  let out = '';
  const sink = { write: (c) => { out += c; } };
  const child = makeSpawn({ out: sink, err: { write() {} } })(process.execPath, ['-e', parentSrc]);
  const t0 = Date.now();
  while (!/PID \d+/.test(out) && Date.now() - t0 < 10000) await new Promise((r) => setTimeout(r, 50));
  const grandPid = Number(/PID (\d+)/.exec(out)?.[1]);
  assert.ok(grandPid > 0, 'the grandchild started');
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
  assert.equal(alive(grandPid), true);
  await child.killTree();
  await child.exited;
  const t1 = Date.now();
  while (alive(grandPid) && Date.now() - t1 < 5000) await new Promise((r) => setTimeout(r, 50));
  assert.equal(alive(grandPid), false, 'the grandchild is gone');
  assert.equal(alive(child.pid), false, 'the child is gone');
});

test('killTree on Windows calls taskkill with /T /F on the pid', () => {
  const calls = [];
  killTree(4321, { platform: 'win32', run: (...a) => { calls.push(a); return {}; } });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 'taskkill');
  assert.deepEqual(calls[0][1], ['/PID', '4321', '/T', '/F']);
});

test('the parent check: a live pid is alive, a missing one is not, EPERM counts as alive, no parent pid never stops anything', () => {
  const fake = (code) => () => { if (code) { const e = new Error(code); e.code = code; throw e; } return true; };
  assert.equal(makeParentAlive(10, { kill: fake(null) })(), true);
  assert.equal(makeParentAlive(10, { kill: fake('ESRCH') })(), false);
  assert.equal(makeParentAlive(10, { kill: fake('EPERM') })(), true);
  assert.equal(makeParentAlive(0)(), true);
  assert.equal(makeParentAlive(process.pid)(), true);
});

test('the release goes through PowerShell with EmptyWorkingSet, the name in the environment, and counts what the script reports', async () => {
  const seen = [];
  const n = await releaseWorkingSets('com.docker.llama-server.exe', {
    exec: async (file, args, options) => { seen.push({ file, args, options }); return 'released=3\r\n'; },
  });
  assert.equal(n, 3);
  assert.equal(seen[0].file, 'powershell.exe');
  const encoded = seen[0].args[seen[0].args.indexOf('-EncodedCommand') + 1];
  const script = Buffer.from(encoded, 'base64').toString('utf16le');
  assert.equal(script, RELEASE_SCRIPT);
  assert.match(script, /EmptyWorkingSet/);
  assert.ok(!script.includes('llama'), 'the process name is not pasted into the script');
  assert.equal(seen[0].options.env.OFB_CAMPAIGN_PROCESS, 'com.docker.llama-server');
  await assert.rejects(releaseWorkingSets('x', { exec: async () => 'garbage' }), /unexpected PowerShell output/);
});

test('the cache drop runs the documented wsl command', async () => {
  const seen = [];
  await dropCache({ exec: async (file, args) => { seen.push([file, ...args]); return ''; } });
  assert.deepEqual(seen, [['wsl', '-d', 'docker-desktop', 'sh', '-c', 'sync; echo 3 > /proc/sys/vm/drop_caches']]);
  assert.deepEqual(DROP_CACHE_ARGS.slice(0, 2), ['-d', 'docker-desktop']);
});
