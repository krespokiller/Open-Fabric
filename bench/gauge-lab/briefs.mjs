// Where the text of each brief is. The held-out ones have their exam next to them: only the brief is given to an author.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LAB = path.dirname(fileURLToPath(import.meta.url));
export const HELD_OUT = ['stock', 'rental', 'invoices', 'classes', 'timesheets', 'takeaway'];
export const briefText = (name) => fs.readFileSync(HELD_OUT.includes(name) ? path.join(LAB, 'heldout', name, 'brief.md') : path.join(LAB, '..', 'task', `${name}.md`), 'utf8');
// Briefs without a payment provider.
export const hasProvider = (name) => !['dispatch', 'stock', 'invoices', 'timesheets'].includes(name);
