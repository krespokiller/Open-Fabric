// Mixes the lists of questions of several arms for the client, without the name of the arm (E23).
//   node gauge-lab/ask/mix.mjs --from DIR,DIR --arms ask,grid,code --brief vet --out DIR --seed TEXT [--most 60]
// Each list has the questions of three authors in turns. The first folder of --from that has an author gives it. Writes BRIEF-A.md and
// so on, and BRIEF-key.json, which says whose each list is and is not for the client.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { inTurns, lines } from './lists.mjs';

const { values: v } = parseArgs({ options: { from: { type: 'string' }, arms: { type: 'string' }, brief: { type: 'string' }, out: { type: 'string' }, seed: { type: 'string' }, most: { type: 'string', default: '60' } } });
const file = (arm, n) => v.from.split(',').map((d) => path.resolve(d, `${v.brief}__${arm}__${n}`, arm === 'silent' ? 'statements.md' : 'questions.md')).find((f) => fs.existsSync(f)) ?? (() => { throw new Error(`no ${arm} ${n}`); })();
const rank = (x) => createHash('sha256').update(`${v.seed}|${v.brief}|${x.arm}|${x.group}`).digest('hex');
const got = v.arms.split(',').flatMap((arm) => [['123', [1, 2, 3]], ['456', [4, 5, 6]]].map(([group, trio]) => {
  const each = trio.map((n) => lines(fs.readFileSync(file(arm, n), 'utf8')));
  return { arm, group, each: each.map((l) => l.length), list: inTurns(each, Number(v.most)) };
})).sort((a, b) => (rank(a) < rank(b) ? -1 : 1));
fs.mkdirSync(v.out, { recursive: true }); const letter = (i) => 'ABCDEFGHIJKL'[i];
got.forEach((x, i) => fs.writeFileSync(path.join(v.out, `${v.brief}-${letter(i)}.md`), `${x.list.map((q, j) => `${j + 1}. ${q}`).join('\n')}\n`));
fs.writeFileSync(path.join(v.out, `${v.brief}-key.json`), JSON.stringify(Object.fromEntries(got.map((x, i) => [letter(i), { arm: x.arm, group: x.group, each: x.each, asked: x.list.length }])), null, 1));
console.log(v.brief, got.map((x) => x.list.length).join(' '));
