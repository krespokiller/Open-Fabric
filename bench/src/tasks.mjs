// The tasks.
//   checkout   every rule written down. The task of E01 to E15
//   extended   checkout plus rules that no piece carries, so installing a piece is never enough
//   brief      what a client would really write: what the service does, without the hazards of running it in production
// `suites` maps the columns of the results (hidden, hidden2, hidden3) to the suites that judge the task (judge.mjs). A run
// is correct when it passes all of them. `overlay` is the reference solution (workspace.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './util.mjs';

const TASKS = {
  checkout: { files: ['task.md'], overlay: 'gold', suites: { hidden: 'hidden', hidden2: 'hidden2' }, labels: ['Rules', 'Rules, independent suite'] },
  extended: { files: ['task.md', 'extension.md'], overlay: 'gold-extended', suites: { hidden: 'hidden', hidden2: 'hidden2', hidden3: 'hidden3' }, labels: ['Base rules', 'Base rules, independent suite', 'Rules of the extension'] },
  brief: { files: ['brief.md'], overlay: 'gold-brief', suites: { hidden: 'functional', hidden2: 'hazards' }, labels: ['What the brief says', 'Hazards the brief does not mention'] },
};
export const TASK_NAMES = Object.keys(TASKS);

export function loadTask(name) {
  if (!Object.hasOwn(TASKS, name)) throw new Error(`unknown task "${name}" (known: ${TASK_NAMES.join(', ')})`);
  const { files, ...task } = TASKS[name];
  return { name, ...task, texts: files.map((f) => fs.readFileSync(path.join(ROOT, 'task', f), 'utf8').trim()) };
}
