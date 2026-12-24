// From the questions of the authors to what the builders read (E23, stage 2). Three steps, in this order. Prints counts only.
//   node gauge-lab/ask/client.mjs pool   --from DIR --briefs ...                 all the questions of each group of three, for the one that chooses
//   node gauge-lab/ask/client.mjs lists  --from DIR --chosen DIR --briefs ...    the four lists of the client, mixed, without the name of the arm
//   node gauge-lab/ask/client.mjs files  --from DIR --briefs ... --out DIR       the files of the arms, from the answers of the client
// Everything of a step is under --from: pools/, client/BRIEF/ and marks/.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { inTurns, lines } from './lists.mjs';
import { numbers } from './pools.mjs';

const { values: v, positionals: [step] } = parseArgs({ allowPositionals: true, options: { from: { type: 'string' }, chosen: { type: 'string' }, briefs: { type: 'string' }, out: { type: 'string' } } });
const HERE = path.dirname(fileURLToPath(import.meta.url)); const at = (...p) => path.join(v.from, ...p);
const GROUPS = { 123: [1, 2, 3], 456: [4, 5, 6] }; const FIRST = { 123: 1, 456: 4 }; const MOST = 20;
const put = (f, text) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const list = (qs) => `${qs.map((q, i) => `${i + 1}. ${q}`).join('\n')}\n`; const pool = (b, g) => at('pools', `${b}-ask-${g}.md`);

for (const b of v.briefs.split(',')) {
  if (step === 'pool') {
    for (const [g, trio] of Object.entries(GROUPS)) { const all = inTurns(trio.map((n) => lines(fs.readFileSync(at(`${b}__ask__${n}`, 'questions.md'), 'utf8'))), 1000); put(pool(b, g), list(all)); console.log(b, g, all.length); }
  } else if (step === 'lists') {
    const got = Object.keys(GROUPS).flatMap((g) => {
      const all = lines(fs.readFileSync(pool(b, g), 'utf8')); const pick = numbers(fs.readFileSync(path.join(v.chosen, `${b}__pick-ask__${FIRST[g]}`, 'chosen.md'), 'utf8'), all.length);
      return [{ arm: 'ask', group: g, qs: all.slice(0, MOST) }, { arm: 'chosen', group: g, qs: pick.map((n) => all[n - 1]) }];
    }).map((x) => ({ ...x, rank: createHash('sha256').update(`E23|${b}|${x.arm}|${x.group}`).digest('hex') })).sort((x, y) => (x.rank < y.rank ? -1 : 1));
    got.forEach((x, i) => put(at('client', b, `questions-${'ABCD'[i]}.md`), list(x.qs)));
    for (const f of ['brief.md', 'sheet.json']) fs.copyFileSync(path.join(HERE, b, f), at('client', b, f));
    put(at('lists', `${b}-key.json`), JSON.stringify(Object.fromEntries(got.map((x, i) => ['ABCD'[i], { arm: x.arm, group: x.group, asked: x.qs.length }])), null, 1));
    console.log(b, got.map((x) => x.qs.length).join(' '), 'in both lists of a group:', Object.keys(GROUPS).map((g) => { const [p, q] = got.filter((x) => x.group === g).map((x) => new Set(x.qs)); return [...p].filter((s) => q.has(s)).length; }).join(' '));
  } else if (step === 'files') {
    const key = JSON.parse(fs.readFileSync(at('lists', `${b}-key.json`), 'utf8')); const sheet = JSON.parse(fs.readFileSync(path.join(HERE, b, 'sheet.json'), 'utf8'));
    for (const [letter, k] of Object.entries(key)) {
      const text = fs.readFileSync(at('client', b, `answers-${letter}.md`), 'utf8'); const n = lines(text).length; const answers = text.split('\n').filter((l) => /^\s*Answer:/.test(l)).length;
      if (n !== k.asked || answers !== k.asked) throw new Error(`${b} ${letter}: ${k.asked} questions, ${n} copied and ${answers} answers`);
      for (const run of k.group === '123' ? [1, 2] : [3, 4]) put(path.join(v.out, `${k.arm === 'ask' ? 'answers' : 'chosen'}-${b}-${run}.md`), text);
    }
    put(path.join(v.out, `told-${b}-1.md`), `${sheet.map((r, i) => `${i + 1}. ${r.question}\nAnswer: ${r.answer}`).join('\n\n')}\n`);
    console.log(b, 'files written');
  } else throw new Error('pool, lists or files');
}
