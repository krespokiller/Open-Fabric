// The questions for the person who knows the business: what the authors of the contracts say that the brief does not say.
// Trying calls on the rules meets only some of those cases (a shift that has not ended needs two times in the future at once), so the
// questions are also read from the text of each contract. The ones that more authors ask come first.
import fs from 'node:fs';

const SMALL = new Set('a an the of to in on at is are was were has have had be been that this which with for from by or and not no yet already it its their given said any one two same who does do'.split(' '));
const words = (t) => new Set(t.toLowerCase().replace(/^([a-z]+ \/\S*|\w+ event): /, '').replace(/\$\{[^}]*\}/g, ' ').match(/[a-z]{2,}/g)?.filter((w) => !SMALL.has(w)).map((w) => w.replace(/(ies|es|s)$/, '')) || []);
const alike = (a, b) => { const x = words(a); const y = words(b); if (!x.size || !y.size) return a === b; let n = 0; for (const w of x) if (y.has(w)) n++; return n / (x.size + y.size - n) >= 0.6; };

// What one contract marks as not said, as its author wrote it.
export const written = (source) => [...new Set([...source.matchAll(/\bunsure\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`)/g)].map((m) => (m[1] ?? m[2] ?? m[3]).replace(/\\(.)/g, '$1')))];

// `met`: the questions found by trying the rules. `sources`: the text of each contract. Returns [{ ask, authors }].
export function merge(met, sources) {
  const groups = [];
  const put = (ask, author) => { let g = groups.find((x) => x.all.some((o) => alike(o, ask))); if (!g) groups.push(g = { ask, all: [], by: new Set() }); g.all.push(ask); if (author !== null) g.by.add(author); };
  for (const q of met) put(q, null);
  sources.forEach((s, i) => written(s).forEach((q) => put(q, i)));
  return groups.map((g, i) => ({ ask: g.ask, authors: g.by.size, i })).sort((a, b) => b.authors - a.authors || a.i - b.i).map(({ ask, authors }) => ({ ask, authors }));
}
export const readAll = (files) => files.map((f) => fs.readFileSync(f, 'utf8'));
