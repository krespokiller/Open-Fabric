// The pools of E24: all the lines of a group of three authors, in turns, for the one that chooses. Prints counts only.
//   node gauge-lab/ask/longpools.mjs --from DIR --arms silent,long,mixed --briefs vet,... --out DIR
// `mixed` is `long` and `silent` in turns.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { inTurns, lines } from './lists.mjs';

const { values: v } = parseArgs({ options: { from: { type: 'string' }, arms: { type: 'string' }, briefs: { type: 'string' }, out: { type: 'string' } } }); fs.mkdirSync(v.out, { recursive: true });
const of = (b, arm, trio) => {
  if (arm === 'mixed') return inTurns([of(b, 'long', trio), of(b, 'silent', trio)], 1000);
  // At most 40 lines of each author, as they were told.
  return inTurns(trio.map((n) => lines(fs.readFileSync(path.join(v.from, `${b}__${arm}__${n}`, arm === 'silent' ? 'statements.md' : 'questions.md'), 'utf8')).slice(0, 40)), 1000);
};
for (const b of v.briefs.split(',')) for (const arm of v.arms.split(',')) for (const trio of [[1, 2, 3], [4, 5, 6]]) {
  const all = of(b, arm, trio); fs.writeFileSync(path.join(v.out, `${b}-${arm}-${trio.join('')}.md`), `${all.map((q, i) => `${i + 1}. ${q}`).join('\n')}\n`); console.log(b, arm, trio.join(''), all.length);
}
