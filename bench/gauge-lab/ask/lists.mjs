// The lists of questions of E06, mixed and without the name of their arm.
//   node gauge-lab/ask/lists.mjs --from ../results/E06 --brief vet --out DIR [--most 20]
// Arm `ask`: the questions of three authors in turns. Arm `doubts`: `contract questions` of three contracts. Writes list-X.md, and
// key.json, which says which list is whose and is not for the client.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { copyKit } from '../../src/gauge/install.mjs';

export const lines = (text) => text.split('\n').map((l) => /^\s*\d+[.)]\s+(.*\S)/.exec(l)?.[1]).filter(Boolean);
export const inTurns = (lists, most) => { const out = []; for (let i = 0; out.length < most && lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length && out.length < most) out.push(l[i]); return out; };
const clean = (q) => q.replace(/\s*\[\d of \d\]$/, '');

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { from: { type: 'string' }, brief: { type: 'string' }, out: { type: 'string' }, most: { type: 'string', default: '20' } } });
  const LAB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); const most = Number(v.most);
  const file = (arm, n, name) => path.resolve(v.from, `${v.brief}__${arm}__${n}`, name);
  const got = [];
  for (const [g, trio] of [['123', [1, 2, 3]], ['456', [4, 5, 6]]]) {
    got.push({ arm: 'ask', group: g, list: inTurns(trio.map((n) => lines(fs.readFileSync(file('ask', n, 'questions.md'), 'utf8'))), most) });
    for (const n of trio) copyKit(file('doubts', n, 'kit')); // a contract loads the kit that is next to it
    const r = spawnSync('node', ['--no-warnings', path.join(LAB, 'kit', 'cli.mjs'), 'questions', ...trio.map((n) => file('doubts', n, 'contract.mjs'))], { encoding: 'utf8', timeout: 900_000 });
    if (r.status !== 0) throw new Error(`${v.brief} ${g}: ${r.stdout.slice(0, 400)} ${r.stderr.slice(0, 400)}`);
    got.push({ arm: 'doubts', group: g, list: lines(r.stdout).map(clean).slice(0, most), all: lines(r.stdout).length });
  }
  const order = got.map((x) => [createHash('sha256').update(`E06|${v.brief}|${x.arm}|${x.group}`).digest('hex'), x]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map((x) => x[1]);
  fs.mkdirSync(v.out, { recursive: true });
  order.forEach((x, i) => { fs.writeFileSync(path.join(v.out, `${v.brief}-${'ABCD'[i]}.md`), `${x.list.map((q, j) => `${j + 1}. ${q}`).join('\n')}\n`); });
  fs.writeFileSync(path.join(v.out, `${v.brief}-key.json`), JSON.stringify(Object.fromEntries(order.map((x, i) => ['ABCD'[i], { arm: x.arm, group: x.group, asked: x.list.length, all: x.all }])), null, 1));
  console.log(v.brief, order.map((x) => x.list.length).join(' '));
}
