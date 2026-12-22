// The tasks.
//   checkout   every rule written down. The task of E01 to E15
//   extended   checkout plus rules that no piece carries, so installing a piece is never enough
//   brief      what a client would really write: what the service does, without the hazards of running it in production
//   booking, giftcards, dispatch   three more briefs of that kind, each for another business (E18)
// `suites` maps the columns of the results (hidden, hidden2, hidden3) to the suites that judge the task (judge.mjs). A run
// is correct when it passes all of them. `overlay` is the reference solution (workspace.mjs).
// `visible` are the checks an arm sees after an attempt: `smoke` calls the checkout, so the other services have `health`.
// `gauge` says that the arms with a gauge can run arms/gauge/<task>.mjs. `psp: false` is a service without a payment provider.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './util.mjs';

const BRIEF_LABELS = ['What the brief says', 'Hazards the brief does not mention'];
const business = (name, more = {}) => ({
  files: [`${name}.md`], overlay: `ref-${name}`, suites: { hidden: `${name}-functional`, hidden2: `${name}-hazards` }, labels: BRIEF_LABELS,
  visible: ['health'], gauge: true, ...more,
});

const TASKS = {
  checkout: { files: ['task.md'], overlay: 'gold', suites: { hidden: 'hidden', hidden2: 'hidden2' }, labels: ['Rules', 'Rules, independent suite'] },
  extended: { files: ['task.md', 'extension.md'], overlay: 'gold-extended', suites: { hidden: 'hidden', hidden2: 'hidden2', hidden3: 'hidden3' }, labels: ['Base rules', 'Base rules, independent suite', 'Rules of the extension'] },
  brief: { files: ['brief.md'], overlay: 'gold-brief', suites: { hidden: 'functional', hidden2: 'hazards' }, labels: BRIEF_LABELS },
  booking: business('booking'),
  giftcards: business('giftcards'),
  dispatch: business('dispatch', { psp: false }),
};
export const TASK_NAMES = Object.keys(TASKS);

export function loadTask(name) {
  if (!Object.hasOwn(TASKS, name)) throw new Error(`unknown task "${name}" (known: ${TASK_NAMES.join(', ')})`);
  const { files, ...task } = TASKS[name];
  return { name, visible: ['smoke'], gauge: false, psp: true, ...task, texts: files.map((f) => fs.readFileSync(path.join(ROOT, 'task', f), 'utf8').trim()) };
}
