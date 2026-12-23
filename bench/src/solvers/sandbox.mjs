// Runs a coding agent where it cannot see the judge. The agent can run any command, and the hidden suites live in this
// repository, so the repository (and every other folder in `hide`) is covered by an empty file system. The agent also gets
// its own process space: when it ends, every server it left running ends with it. And it gets an empty /tmp of its own,
// because what an agent leaves there would be seen by the agent of the next run.
//
// Linux only (util-linux `unshare`). There is no fallback on purpose: a run without the sandbox would not be evidence.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { InfraError } from '../util.mjs';

const COVER = 'mount -t tmpfs -o size=2g,mode=1777 none /tmp || exit 97; n="$1"; shift; while [ "$n" -gt 0 ]; do mount -t tmpfs -o size=1m none "$1" || exit 97; shift; n=$((n-1)); done; cd "$1" || exit 97; shift; exec "$@"';
// Root covers folders directly. Anyone else needs a user namespace first.
const isolation = () => ['-m', '-p', '-f', '--mount-proc', '--kill-child', ...(process.getuid?.() === 0 ? [] : ['-r'])];

export function sandboxProblem() {
  if (process.platform !== 'linux') return 'coding agents run only on Linux (on Windows use WSL): the sandbox that hides the judge needs it';
  const r = spawnSync('unshare', [...isolation(), 'true'], { encoding: 'utf8' });
  return r.status === 0 ? null : `the sandbox does not start: ${r.error?.message || r.stderr.trim()}`;
}

// Resolves with { code, stdout, stderr, timedOut, ms }. `input` goes to stdin.
export function runSandboxed(argv, { cwd, env, hide = [], input = '', timeoutMs }) {
  const problem = sandboxProblem();
  if (problem) throw new InfraError('config', problem);
  // A folder inside /tmp is already out of sight: the agent gets an empty /tmp.
  const covered = hide.filter((d) => fs.existsSync(d) && !path.resolve(d).startsWith('/tmp/'));
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const child = spawn('unshare', [...isolation(), 'sh', '-c', COVER, 'sandbox', String(covered.length), ...covered, cwd, ...argv], { env, detached: true });
    const out = [];
    const err = [];
    let timedOut = false;
    child.stdout.on('data', (d) => out.push(d));
    child.stderr.on('data', (d) => err.push(d));
    child.stdin.on('error', () => {}); // the agent may exit before reading everything
    child.stdin.end(input);
    const kill = () => { try { process.kill(-child.pid, 'SIGKILL'); } catch { /* already gone */ } };
    const timer = setTimeout(() => { timedOut = true; kill(); }, timeoutMs);
    process.once('exit', kill);
    child.on('error', (e) => { clearTimeout(timer); reject(new InfraError('config', `could not start the sandbox: ${e.message}`)); });
    child.on('close', (code) => {
      clearTimeout(timer);
      process.off('exit', kill);
      const stderr = Buffer.concat(err).toString('utf8');
      if (code === 97) return reject(new InfraError('config', `the sandbox could not cover a folder: ${stderr.trim()}`));
      resolve({ code, stdout: Buffer.concat(out).toString('utf8'), stderr, timedOut, ms: Date.now() - started });
    });
  });
}
