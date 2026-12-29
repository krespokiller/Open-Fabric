// The tasks.
//   checkout   every rule written down. The task of E01 to E15
//   extended   checkout plus rules that no piece carries, so installing a piece is never enough
//   brief      what a client would really write: what the service does, without the hazards of running it in production
//   booking, giftcards, dispatch   three more briefs of that kind, each for another business (E18)
//   stock, rental, invoices, classes, timesheets, takeaway   the held-out exams of gauge-lab/heldout/ (E19). Nobody who works on the kit opens their judge.
//   vet, lockers, building   three briefs with rules missing, in gauge-lab/ask/ (E06), and four more: library, garage, canteen, campsite (E23). Nobody who works on the arms opens their judge or their sheet.
//              Neither these nor the held-out ones have a reference service here, so validate-gold does not take them, and no gauge made by hand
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

const heldOut = (name, more = {}) => ({ files: [`../gauge-lab/heldout/${name}/brief.md`], overlay: null, suites: { hidden: `${name}-exam` }, labels: ['The exam'], visible: ['health'], ...more });

// Briefs with 12 rules taken out by lot (E06). Their exam asks for every rule, also the ones that the brief does not say.
const withGaps = (name) => ({ files: [`../gauge-lab/ask/${name}/brief.md`], overlay: null, suites: { hidden: `${name}-exam` }, labels: ['The exam'], visible: ['health'], psp: false });

// The complete brief of six of those businesses, for E29 (stage 2), and of six more that were written for E33. Two exams judge it: the rules, and what nobody writes in a brief.
const whole = (name) => ({ files: [`../gauge-lab/ask/${name}/full.md`], overlay: null, suites: { hidden: `${name}-exam`, hidden2: `${name}-dangers` }, labels: ['What the brief says', 'Hazards the brief does not mention'], visible: ['health'], psp: false });

const TASKS = {
  checkout: { files: ['task.md'], overlay: 'gold', suites: { hidden: 'hidden', hidden2: 'hidden2' }, labels: ['Rules', 'Rules, independent suite'] },
  extended: { files: ['task.md', 'extension.md'], overlay: 'gold-extended', suites: { hidden: 'hidden', hidden2: 'hidden2', hidden3: 'hidden3' }, labels: ['Base rules', 'Base rules, independent suite', 'Rules of the extension'] },
  brief: { files: ['brief.md'], overlay: 'gold-brief', suites: { hidden: 'functional', hidden2: 'hazards' }, labels: BRIEF_LABELS },
  booking: business('booking'),
  giftcards: business('giftcards'),
  dispatch: business('dispatch', { psp: false }),
  stock: heldOut('stock', { psp: false }),
  rental: heldOut('rental'),
  invoices: heldOut('invoices', { psp: false }),
  classes: heldOut('classes'),
  timesheets: heldOut('timesheets', { psp: false }),
  takeaway: heldOut('takeaway'),
  vet: withGaps('vet'),
  lockers: withGaps('lockers'),
  building: withGaps('building'),
  library: withGaps('library'),
  garage: withGaps('garage'),
  canteen: withGaps('canteen'),
  campsite: withGaps('campsite'),
  'library-whole': whole('library'),
  'campsite-whole': whole('campsite'),
  'driving-whole': whole('driving'),
  'laundry-whole': whole('laundry'),
  'theatre-whole': whole('theatre'),
  'foodbank-whole': whole('foodbank'),
  'lending-whole': whole('lending'),
  'collections-whole': whole('collections'),
  'payouts-whole': whole('payouts'),
  'marketplace-whole': whole('marketplace'),
  'salon-whole': whole('salon'),
  'rides-whole': whole('rides'),
  'canteen-whole': whole('canteen'),
  'garage-whole': whole('garage'),
  'lockers-whole': whole('lockers'),
  'building-whole': whole('building'),
  'vet-whole': whole('vet'),
  'courier-whole': whole('courier'),
  'daycare-whole': whole('daycare'),
  'florist-whole': whole('florist'),
  'gym-whole': whole('gym'),
  'pharmacy-whole': whole('pharmacy'),
  'hostel-whole': whole('hostel'),
  'repairs-whole': whole('repairs'),
  'coworking-whole': whole('coworking'),
  'catering-whole': whole('catering'),
  'schoolbus-whole': whole('schoolbus'),
};
export const TASK_NAMES = Object.keys(TASKS);
export const TASK_SUITES = Object.fromEntries(Object.entries(TASKS).map(([name, t]) => [name, t.suites]));

export function loadTask(name) {
  if (!Object.hasOwn(TASKS, name)) throw new Error(`unknown task "${name}" (known: ${TASK_NAMES.join(', ')})`);
  const { files, ...task } = TASKS[name];
  return { name, visible: ['smoke'], gauge: false, psp: true, ...task, texts: files.map((f) => fs.readFileSync(path.join(ROOT, 'task', f), 'utf8').trim()) };
}
