// Puts the `gauge` command where the agent finds it: the checks of arms/gauge/<task>.mjs with the helpers they import.
// The folder ends up self-contained, because the sandbox of the agent cannot see this repository.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../util.mjs';

// The same command from a contract: the rules that an agent wrote from the brief, and the kit that makes the checks from them.
export function installContract(dir, file) {
  const at = path.join(dir, 'gauge-files');
  fs.mkdirSync(path.join(at, 'kit'), { recursive: true });
  for (const f of fs.readdirSync(path.join(ROOT, 'gauge-lab', 'kit')).filter((n) => n.endsWith('.mjs'))) fs.copyFileSync(path.join(ROOT, 'gauge-lab', 'kit', f), path.join(at, 'kit', f));
  fs.copyFileSync(path.join(ROOT, 'src', 'psp.mjs'), path.join(at, 'kit', 'psp.mjs'));
  fs.copyFileSync(file, path.join(at, 'contract.mjs'));
  fs.writeFileSync(path.join(dir, 'gauge'), `#!/bin/sh\nexec node --no-warnings "${path.join(at, 'kit', 'cli.mjs')}" gauge "${path.join(at, 'contract.mjs')}" "$@"\n`, { mode: 0o755 });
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
