// Where the text of each brief is. The held-out ones have their exam next to them: only the brief is given to an author.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LAB = path.dirname(fileURLToPath(import.meta.url));
export const HELD_OUT = ['stock', 'rental', 'invoices', 'classes', 'timesheets', 'takeaway'];
// Briefs with rules taken out by lot (E06, then E23 from `library` on, and E24 the last four, that have no exam). Next to each one is the sheet with those rules: only the client reads it.
export const WITH_GAPS = ['vet', 'lockers', 'building', 'library', 'garage', 'canteen', 'campsite', 'driving', 'laundry', 'theatre', 'foodbank'];
const folder = (name) => (HELD_OUT.includes(name) ? 'heldout' : WITH_GAPS.includes(name) ? 'ask' : null);
export const briefText = (name) => fs.readFileSync(folder(name) ? path.join(LAB, folder(name), name, 'brief.md') : path.join(LAB, '..', 'task', `${name}.md`), 'utf8');
// Briefs without a payment provider.
export const hasProvider = (name) => !['dispatch', 'stock', 'invoices', 'timesheets', ...WITH_GAPS].includes(name);
