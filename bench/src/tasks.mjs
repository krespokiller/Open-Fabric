// The tasks. `extended` is the checkout plus rules that no piece carries, so installing a piece is never enough.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './util.mjs';

const TASKS = {
  checkout: { files: ['task.md'], suites: ['hidden', 'hidden2'], overlay: 'gold' },
  extended: { files: ['task.md', 'extension.md'], suites: ['hidden', 'hidden2', 'hidden3'], overlay: 'gold-extended' },
};
export const TASK_NAMES = Object.keys(TASKS);

export function loadTask(name) {
  if (!Object.hasOwn(TASKS, name)) throw new Error(`unknown task "${name}" (known: ${TASK_NAMES.join(', ')})`);
  const t = TASKS[name];
  return { name, suites: t.suites, overlay: t.overlay, texts: t.files.map((f) => fs.readFileSync(path.join(ROOT, 'task', f), 'utf8').trim()) };
}
