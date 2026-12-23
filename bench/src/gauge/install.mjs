// Puts the `gauge` command where the agent finds it: the checks of arms/gauge/<task>.mjs with the helpers they import.
// The folder ends up self-contained, because the sandbox of the agent cannot see this repository.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../util.mjs';

// The whole kit, whatever files it has. The authors once got it from a list by hand that lacked a new file, and could not run it.
export function copyKit(to) {
  fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(path.join(ROOT, 'gauge-lab', 'kit')).filter((n) => n.endsWith('.mjs'))) fs.copyFileSync(path.join(ROOT, 'gauge-lab', 'kit', f), path.join(to, f));
  fs.copyFileSync(path.join(ROOT, 'src', 'psp.mjs'), path.join(to, 'psp.mjs'));
  fs.copyFileSync(path.join(ROOT, 'suites', 'lib.mjs'), path.join(to, 'lib.mjs')); // what checks by hand are written with
}

// The same command from contracts: the rules that agents wrote from the brief, each one alone, and the kit that makes the checks
// from what all of them say.
export function installContract(dir, files, hand = []) {
  const at = path.join(dir, 'gauge-files');
  copyKit(path.join(at, 'kit'));
  const mine = files.map((file, i) => { const to = path.join(at, `contract${i ? `-${i + 1}` : ''}.mjs`); fs.copyFileSync(file, to); return `"${to}"`; });
  mine.push(...hand.map((file, i) => { const to = path.join(at, `checks${i ? `-${i + 1}` : ''}.mjs`); fs.copyFileSync(file, to); return `"${to}"`; }));
  fs.writeFileSync(path.join(dir, 'gauge'), `#!/bin/sh\nexec node --no-warnings "${path.join(at, 'kit', 'cli.mjs')}" gauge ${mine.join(' ')} "$@"\n`, { mode: 0o755 });
}

export function installGauge(dir, task) {
  const at = (...p) => path.join(dir, 'gauge-files', ...p);
  for (const d of ['suites', 'src', 'arms/gauge']) fs.mkdirSync(at(d), { recursive: true });
  // Same relative places as here, so the imports of the checks work in both.
  for (const f of ['suites/lib.mjs', 'src/util.mjs', 'src/psp.mjs']) fs.copyFileSync(path.join(ROOT, f), at(f));
  fs.copyFileSync(path.join(ROOT, 'src', 'gauge', 'run.mjs'), at('src', 'run.mjs'));
  fs.copyFileSync(path.join(ROOT, 'arms', 'gauge', `${task.name}.mjs`), at('arms', 'gauge', 'checks.mjs'));
  fs.writeFileSync(path.join(dir, 'gauge'), `#!/bin/sh\nexec node --no-warnings "${at('src', 'run.mjs')}" "$@"\n`, { mode: 0o755 });
}
