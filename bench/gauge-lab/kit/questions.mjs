// The questions for the person who knows the business: what the authors of the contracts say that the brief does not say.
// Trying calls on the rules meets only some of those cases (a shift that has not ended needs two times in the future at once), so the
// questions are also read from the text of each contract. The ones that more authors ask come first.
import fs from 'node:fs';

const SMALL = new Set('a an the of to in on at is are was were has have had be been that this which with for from by or and not no yet already it its their given said any one two same who does do'.split(' '));
const words = (t) => new Set(t.toLowerCase().replace(/^([a-z]+ \/\S*|\w+ event): /, '').replace(/\$\{[^}]*\}/g, ' ').match(/[a-z]{2,}/g)?.filter((w) => !SMALL.has(w)).map((w) => w.replace(/(ies|es|s)$/, '')) || []);
const alike = (a, b) => { const x = words(a); const y = words(b); if (!x.size || !y.size) return a === b; let n = 0; for (const w of x) if (y.has(w)) n++; return n / (x.size + y.size - n) >= 0.6; };

// What one contract marks as not said, as its author wrote it: the text inside x.unsure('...'), and any other text that is a question,
// because authors with long questions keep them in constants (x.unsure(Q.length)).
const TEXT = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
export function written(source) {
  const code = source.replace(/^\s*\/\/.*$/gm, '').replace(/([;{},)])\s*\/\/.*$/gm, '$1').replace(/(['"])\s*\+\s*\1/g, '');
  const out = [];
  for (const m of code.matchAll(TEXT)) {
    const t = (m[1] ?? m[2] ?? m[3]).replace(/\\(.)/g, '$1').trim();
    if (/\bunsure\(\s*$/.test(code.slice(Math.max(0, m.index - 20), m.index)) || (t.length > 20 && t.includes(' ') && t.endsWith('?'))) out.push(t);
  }
  return [...new Set(out)];
}

// `met`: the questions found by trying the rules. `sources`: the text of each contract. Returns [{ ask, authors }].
export function merge(met, sources) {
  const groups = [];
  const put = (ask, author) => { let g = groups.find((x) => x.all.some((o) => alike(o, ask))); if (!g) groups.push(g = { ask, all: [], by: new Set() }); g.all.push(ask); if (author !== null) g.by.add(author); };
  for (const q of met) put(q, null);
  // In turns: the first of each author, then the second of each, so that a list that is cut short does not lose an author.
  const lists = sources.map(written);
  for (let n = 0; lists.some((l) => n < l.length); n++) lists.forEach((l, i) => { if (n < l.length) put(l[n], i); });
  return groups.map((g, i) => ({ ask: g.ask, authors: g.by.size, i })).sort((a, b) => b.authors - a.authors || a.i - b.i).map(({ ask, authors }) => ({ ask, authors }));
}
export const readAll = (files) => files.map((f) => fs.readFileSync(f, 'utf8'));
