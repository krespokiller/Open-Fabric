// Puts the `gauge` command where the agent finds it: the checks of arms/gauge/<task>.mjs with the helpers they import.
// The folder ends up self-contained, because the sandbox of the agent cannot see this repository.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../util.mjs';

export function installGauge(dir, task) {
  const at = (...p) => path.join(dir, 'gauge-files', ...p);
  for (const d of ['suites', 'src', 'arms/gauge']) fs.mkdirSync(at(d), { recursive: true });
  // Same relative places as here, so the imports of the checks work in both.
  for (const f of ['suites/lib.mjs', 'src/util.mjs', 'src/psp.mjs']) fs.copyFileSync(path.join(ROOT, f), at(f));
  fs.copyFileSync(path.join(ROOT, 'src', 'gauge', 'run.mjs'), at('src', 'run.mjs'));
  fs.copyFileSync(path.join(ROOT, 'arms', 'gauge', `${task.name}.mjs`), at('arms', 'gauge', 'checks.mjs'));
  fs.writeFileSync(path.join(dir, 'gauge'), `#!/bin/sh\nexec node --no-warnings "${at('src', 'run.mjs')}" "$@"\n`, { mode: 0o755 });
}
