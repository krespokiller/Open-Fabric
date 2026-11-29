#!/usr/bin/env node
// Launcher for one campaign command, with the memory watchdog of E04 (rebuilt: the original was kept outside the repository).
// It runs <command> as a child process and, while it runs, watches free physical memory:
//   1. free memory under --free-gb: ask Windows to release the idle pages of the processes named --process (EmptyWorkingSet);
//   2. still under it at the next poll: drop the file cache of the Docker virtual machine (wsl -d docker-desktop ... drop_caches).
// It never kills, restarts or reconfigures anything except its own child, and that only when the launcher itself is stopped.
// If the launcher loses its own parent process, or gets SIGINT or SIGTERM, it stops the child and the child's whole process tree
// (second fix of E04: an orphaned campaign process cannot start Docker and record fake runs).
//
// From bench/:  node controls/campaign.mjs [--free-gb 5.5] [--poll-seconds 20] [--process com.docker.llama-server] [--log <file>] [--ignore-parent] -- <command> [args...]
// Exit code: the child's exit code; 2 for a bad argument list (usage line on stderr); 127 when the command cannot be started;
//            130 (SIGINT), 143 (SIGTERM), 129 (parent lost or SIGHUP) when the launcher stopped the child.
// Like the other controls it lives outside the experiment hash, and nothing in src/ may import it.
// The logic is runCampaign(config, effects): every effect (memory read, release, cache drop, parent check, spawn, clock, log) is an
// argument, so the tests need no Windows call. main() only wires the real ones.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn as nodeSpawn, spawnSync, execFile } from 'node:child_process';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';

export const DEFAULTS = { freeGb: 5.5, pollSeconds: 20, processName: 'com.docker.llama-server' };
export const USAGE = 'Usage: node controls/campaign.mjs [--free-gb 5.5] [--poll-seconds 20] [--process com.docker.llama-server] [--log <file>] [--ignore-parent] -- <command> [args...]';
const PARENT_TICK_MS = 2000; // the parent is checked at least this often, whatever --poll-seconds says
const QUIET_LOG_EVERY = 10;
const STOP_WAIT_MS = 10000;
const STOP_CODES = { SIGINT: 130, SIGTERM: 143, SIGHUP: 129, SIGBREAK: 149, parent: 129 };
const SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'];

class ArgError extends Error {}

const fmtGb = (n) => (Number.isFinite(n) ? n.toFixed(2) : 'n/a');
const oneLine = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 160);

export function formatDuration(ms) {
  const s = Math.round(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}h ` : ''}${h || m ? `${m}m ` : ''}${s % 60}s`;
}

// The pure core. Resolves { exitCode, stoppedBy, polls, releases, drops, minFreeGb, durationMs }.
//   effects: readFreeGb(), releaseWorkingSets(name) -> number of processes released, dropCache(), parentAlive(),
//            spawn(command, args) -> { exited: Promise<number>, killTree(): Promise }, now() -> ms, sleep(ms) -> Promise,
//            log(line), canAct (the two memory actions exist on this platform), platform, signal (AbortSignal, optional).
export async function runCampaign({ freeGb, pollSeconds, processName, command, args = [], ignoreParent = false }, fx) {
  const pollMs = pollSeconds * 1000;
  const tickMs = Math.min(pollMs, PARENT_TICK_MS);
  const started = fx.now();
  const say = (msg) => fx.log(`${new Date(fx.now()).toISOString()} ${msg}`);
  const stats = { polls: 0, quiet: 0, releases: 0, drops: 0, minFreeGb: Infinity };
  const seen = (gb) => { if (Number.isFinite(gb)) stats.minFreeGb = Math.min(stats.minFreeGb, gb); };

  say(`start command="${[command, ...args].join(' ')}" free_gb=${freeGb} poll_seconds=${pollSeconds} process=${processName} platform=${fx.platform}`);
  if (!fx.canAct) say(`memory actions (release working sets, drop Docker file cache) are not available on ${fx.platform}; the memory is only polled`);

  let child;
  try {
    child = fx.spawn(command, args);
  } catch (e) {
    say(`cannot start the command: ${oneLine(e.message)}`);
    return finish(127, null);
  }
  let exitCode = null;
  let done = false;
  child.exited.then((code) => { exitCode = code; done = true; });
  const aborted = new Promise((resolve) => {
    if (!fx.signal) return;
    if (fx.signal.aborted) resolve();
    else fx.signal.addEventListener('abort', () => resolve(), { once: true });
  });

  let stoppedBy = null;
  async function stop(reason, code) {
    stoppedBy = reason;
    say(`stopping the child and its process tree: ${reason}`);
    try { await child.killTree(); } catch (e) { say(`killTree failed: ${oneLine(e.message)}`); }
    await Promise.race([child.exited, fx.sleep(STOP_WAIT_MS)]);
    exitCode = code;
  }

  let lastAction = null; // 'release' | 'drop-cache' | null (null: memory was fine at the last poll)
  async function poll() {
    stats.polls += 1;
    const before = fx.readFreeGb();
    seen(before);
    if (before >= freeGb) {
      lastAction = null;
      stats.quiet += 1;
      if (stats.quiet % QUIET_LOG_EVERY === 0) say(`poll=${stats.polls} quiet free=${fmtGb(before)} lowest=${fmtGb(stats.minFreeGb)}`);
      return;
    }
    if (!fx.canAct) {
      say(`poll=${stats.polls} free_before=${fmtGb(before)} action=none free_after=${fmtGb(before)} note="under ${freeGb} GB; memory actions not available on ${fx.platform}"`);
      return;
    }
    const action = lastAction === 'release' ? 'drop-cache' : 'release';
    lastAction = action;
    let note = '';
    try {
      if (action === 'release') {
        const n = await fx.releaseWorkingSets(processName);
        if (n > 0) stats.releases += 1;
        note = ` processes=${n}`;
      } else {
        await fx.dropCache();
        stats.drops += 1;
      }
    } catch (e) {
      note = ` error="${oneLine(e.message)}"`; // a failing action never stops the child
    }
    const after = fx.readFreeGb();
    seen(after);
    say(`poll=${stats.polls} free_before=${fmtGb(before)} action=${action} free_after=${fmtGb(after)}${note}`);
  }

  let nextPoll = fx.now();
  while (!done) {
    if (fx.signal?.aborted) { await stop(`received ${fx.signal.reason}`, STOP_CODES[fx.signal.reason] ?? 1); break; }
    if (!ignoreParent && !fx.parentAlive()) { await stop('the parent process is gone', STOP_CODES.parent); break; }
    if (fx.now() >= nextPoll) {
      await poll();
      nextPoll = fx.now() + pollMs;
      if (done) break;
    }
    await Promise.race([child.exited, aborted, fx.sleep(Math.max(1, Math.min(tickMs, nextPoll - fx.now())))]);
  }
  return finish(exitCode ?? 1, stoppedBy);

  function finish(code, by) {
    const result = {
      exitCode: code, stoppedBy: by, polls: stats.polls, releases: stats.releases, drops: stats.drops,
      minFreeGb: stats.minFreeGb, durationMs: fx.now() - started,
    };
    say(formatSummary(result));
    return result;
  }
}

export function formatSummary(r) {
  return `summary: released memory ${r.releases} times, dropped the cache ${r.drops} times, lowest free memory ${fmtGb(r.minFreeGb)} GB over ${r.polls} polls, `
    + `run time ${formatDuration(r.durationMs)}, exit code ${r.exitCode}${r.stoppedBy ? ` (stopped by the launcher: ${r.stoppedBy})` : ''}`;
}

// ---- real effects ----

export const readFreeGb = () => os.freemem() / 2 ** 30; // Windows: available physical memory (GlobalMemoryStatusEx)

// Stops pid and all its descendants. Windows: taskkill /T /F. Elsewhere: the descendants are collected from ps first, then killed.
export function killTree(pid, { platform = process.platform, run = spawnSync } = {}) {
  if (platform === 'win32') {
    run('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    return;
  }
  const ps = run('ps', ['-A', '-o', 'pid=,ppid='], { encoding: 'utf8' });
  const kids = new Map();
  for (const line of String(ps.stdout ?? '').split('\n')) {
    const [p, pp] = line.trim().split(/\s+/).map(Number);
    if (p) kids.set(pp, [...(kids.get(pp) ?? []), p]);
  }
  const all = [pid];
  for (let i = 0; i < all.length; i += 1) all.push(...(kids.get(all[i]) ?? []));
  for (const p of all.reverse()) {
    try { process.kill(p, 'SIGKILL'); } catch { /* already gone */ }
  }
}

// The real spawn: not detached, stdout and stderr pass through to this process and are also appended to the log stream.
export function makeSpawn({ out = process.stdout, err = process.stderr, logStream = null, spawnFn = nodeSpawn, kill = killTree } = {}) {
  return (command, args) => {
    const proc = spawnFn(command, args, { stdio: ['inherit', 'pipe', 'pipe'], windowsHide: true });
    const tee = (target) => (chunk) => { target.write(chunk); logStream?.write(chunk); };
    proc.stdout?.on('data', tee(out));
    proc.stderr?.on('data', tee(err));
    const exited = new Promise((resolve) => {
      let settled = false;
      const end = (code) => { if (!settled) { settled = true; resolve(code); } };
      proc.on('error', (e) => { logStream?.write(`campaign: cannot start "${command}": ${e.message}\n`); err.write(`campaign: cannot start "${command}": ${e.message}\n`); end(127); });
      // 'exit' gives the code; 'close' (all pipes drained) follows at once unless a grandchild keeps a pipe open, so wait for it at most 1 s.
      proc.on('exit', (code, signal) => {
        const value = code ?? 128 + (os.constants.signals[signal] ?? 1);
        proc.on('close', () => end(value));
        setTimeout(() => end(value), 1000);
      });
    });
    return { pid: proc.pid, exited, killTree: async () => { if (proc.pid) kill(proc.pid); } };
  };
}

// EmptyWorkingSet through PowerShell. The process name travels in an environment variable, never inside the script text.
export const RELEASE_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  "Add-Type -Namespace OfbCampaign -Name Psapi -MemberDefinition '[DllImport(\"psapi.dll\", SetLastError=true)] public static extern bool EmptyWorkingSet(System.IntPtr h);'",
  '$n = 0',
  'foreach ($p in @(Get-Process -Name $env:OFB_CAMPAIGN_PROCESS -ErrorAction SilentlyContinue)) {',
  '  try { if ([OfbCampaign.Psapi]::EmptyWorkingSet($p.Handle)) { $n++ } } catch { }',
  '}',
  'Write-Output "released=$n"',
].join('\n');

export const DROP_CACHE_ARGS = ['-d', 'docker-desktop', 'sh', '-c', 'sync; echo 3 > /proc/sys/vm/drop_caches'];

const execFileP = (file, args, options) => new Promise((resolve, reject) => {
  execFile(file, args, options, (e, stdout, stderr) => (e ? reject(new Error(oneLine(stderr) || e.message)) : resolve(String(stdout))));
});
const settle = (ms) => new Promise((r) => setTimeout(r, ms)); // let Windows update its counters before the free memory is read again

export async function releaseWorkingSets(name, { exec = execFileP } = {}) {
  const encoded = Buffer.from(RELEASE_SCRIPT, 'utf16le').toString('base64');
  const stdout = await exec('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], {
    env: { ...process.env, OFB_CAMPAIGN_PROCESS: String(name).replace(/\.exe$/i, '') }, timeout: 60000, windowsHide: true,
  });
  await settle(1000);
  const m = /released=(\d+)/.exec(stdout);
  if (!m) throw new Error(`unexpected PowerShell output: ${oneLine(stdout)}`);
  return Number(m[1]);
}

export async function dropCache({ exec = execFileP } = {}) {
  await exec('wsl', DROP_CACHE_ARGS, { timeout: 60000, windowsHide: true });
  await settle(1000);
}

// Is pid still a live process? EPERM means it exists. On Windows the parent pid recorded at start stays the same after the parent dies.
export function makeParentAlive(ppid, { kill = process.kill.bind(process) } = {}) {
  if (!ppid) return () => true;
  return () => {
    try { kill(ppid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
  };
}

// ---- arguments and main ----

export function parseCampaignArgs(argv) {
  const sep = argv.indexOf('--');
  if (sep < 0) throw new ArgError(`missing "--" before the command\n${USAGE}`);
  const command = argv.slice(sep + 1);
  if (!command.length) throw new ArgError(`no command after "--"\n${USAGE}`);
  let values;
  try {
    ({ values } = parseArgs({
      args: argv.slice(0, sep),
      options: { 'free-gb': { type: 'string' }, 'poll-seconds': { type: 'string' }, process: { type: 'string' }, log: { type: 'string' }, 'ignore-parent': { type: 'boolean' } },
    }));
  } catch (e) {
    throw new ArgError(`${e.message}\n${USAGE}`);
  }
  const num = (name, fallback) => {
    if (values[name] === undefined) return fallback;
    const n = Number(values[name]);
    if (!values[name].trim() || !Number.isFinite(n) || n <= 0) throw new ArgError(`--${name} must be a number above 0, got "${values[name]}"\n${USAGE}`);
    return n;
  };
  const processName = values.process ?? DEFAULTS.processName;
  if (!processName.trim()) throw new ArgError(`--process must not be empty\n${USAGE}`);
  return {
    freeGb: num('free-gb', DEFAULTS.freeGb),
    pollSeconds: num('poll-seconds', DEFAULTS.pollSeconds),
    processName,
    log: values.log ? path.resolve(values.log) : null,
    ignoreParent: values['ignore-parent'] === true,
    command: command[0],
    args: command.slice(1),
  };
}

// effects: optional overrides of the real effects (the tests pass fakes). The log function is always the launcher's own.
export async function main(argv, { effects = {}, log = console.error, error = console.error, platform = process.platform, signalTarget = process } = {}) {
  let cfg;
  try {
    cfg = parseCampaignArgs(argv);
  } catch (e) {
    if (!(e instanceof ArgError)) throw e;
    error(`Error: ${e.message}`);
    return 2;
  }
  let logStream = null;
  if (cfg.log) {
    try {
      fs.mkdirSync(path.dirname(cfg.log), { recursive: true });
      logStream = fs.createWriteStream(cfg.log, { flags: 'a' });
      logStream.on('error', () => { logStream = null; });
    } catch (e) {
      error(`Error: cannot open the log file: ${e.message}\n${USAGE}`);
      return 2;
    }
  }
  const controller = new AbortController();
  const onSignal = (name) => () => controller.abort(name);
  const handlers = [];
  for (const name of SIGNALS) {
    try {
      const h = onSignal(name);
      signalTarget.on(name, h);
      handlers.push([name, h]);
    } catch { /* this signal does not exist on this platform */ }
  }
  const windows = platform === 'win32';
  const fx = {
    readFreeGb,
    releaseWorkingSets,
    dropCache,
    parentAlive: makeParentAlive(process.ppid),
    spawn: makeSpawn({ logStream }),
    now: () => Date.now(),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    canAct: windows,
    platform,
    signal: controller.signal,
    ...effects,
    log: (line) => { log(`[campaign] ${line}`); logStream?.write(`[campaign] ${line}\n`); },
  };
  try {
    const result = await runCampaign(cfg, fx);
    return result.exitCode;
  } finally {
    for (const [name, h] of handlers) signalTarget.off(name, h);
    if (logStream) await new Promise((r) => logStream.end(r));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).then((code) => process.exit(code), (e) => { console.error(`Error: ${e.message}`); process.exit(2); });
}
