// What the owner asked for makes something stop working: they are told so in plain words, once for each cause, and they choose. After it, a session with requests/consequences.md.
//   node consequences.mjs --project DIR --broken FILE --client FILE --out DIR [--model haiku] [--max-cost-usd 0.3]
// PROJECT holds BRIEF.md, SAID.md and, if there is one, DECISIONS.md. BROKEN is what keep.mjs still finds after the repair. A person can take the place of the client.
// Leaves OUT/asked.md (the questions), OUT/CHOSE.md (with what the owner chose) and OUT/consequences.json.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { clientOf, LEFT, voice } from './voice.mjs';

const WRITER = `You speak with the owner of a business about their software. They asked for some changes, and because of them things that people do today are going to be refused. They do not know it. You tell them, so that they choose.

Write one question for each cause, not for each thing that is refused: several usually come from one. Each has this shape and nothing else:

## 1. A title of a few words
What people do today, what will happen to them from now on, and which words of the owner it comes from. Two or three short sentences.
A) It is refused, and what the person who meets it has to do first.
B) It goes on as today, and what the software does with what is missing: it notes it, it leaves it pending or it warns.

Write as one speaks to somebody who runs a business and not software: no calls, fields, servers, codes nor names of the program. Do not say which one you prefer, and do not make either sound worse than it is. Do not invent consequences.`;

export const questions = (text) => text.split(/\n(?=## \d)/).map((x) => x.trim()).filter((x) => /^## \d/.test(x));
// One line for each question: `1: A` or `1: B`, and a few words if they want. Null if any is missing or answered in another way.
export function choices(text, n) {
  const got = new Map(text.split('\n').map((l) => /^\W*(\d+)\W+([AB])\b[ .:,;)*-]*(.*)$/.exec(l.trim())).filter(Boolean).map((m) => [Number(m[1]), { choice: m[2], words: m[3].trim() }]));
  return got.size === n && Array.from({ length: n }, (_, i) => i + 1).every((i) => got.has(i)) ? got : null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { project: { type: 'string' }, broken: { type: 'string' }, client: { type: 'string' }, out: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '0.3' } } });
  if (!v.project || !v.broken || !v.client || !v.out) { console.error('usage: node consequences.mjs --project DIR --broken FILE --client FILE --out DIR'); process.exit(2); }
  if (fs.existsSync(v.out)) { console.error(`${v.out} exists`); process.exit(2); }
  fs.mkdirSync(v.out, { recursive: true });
  const file = (name) => { const f = path.join(v.project, name); return fs.existsSync(f) ? `# ${name}\n\n${fs.readFileSync(f, 'utf8').trim()}\n\n---\n\n` : ''; };
  const { say, spent } = voice(v.model, Number(v['max-cost-usd']));
  const cause = `${file('BRIEF.md')}${file('SAID.md')}${file('DECISIONS.md')}# What is refused now, and worked before\n\n${fs.readFileSync(v.broken, 'utf8').trim()}\n\n---\n\nWrite the questions for the owner, and nothing else.`;
  let asked = [];
  for (let i = 0; i < 3 && !asked.length; i++) asked = questions((await say(WRITER, cause)) ?? '');
  if (!asked.length) throw new Error('no question came out');
  asked = asked.map((q, i) => q.replace(/^## \d+/, `## ${i + 1}`)); fs.writeFileSync(path.join(v.out, 'asked.md'), `${asked.join('\n\n')}\n`);
  const who = `${clientOf(fs.readFileSync(v.client, 'utf8').trim())}

---

You asked for some changes in your software, and they tell you what would stop working because of them. Think of your people on an ordinary day and choose, for each number, the one that is so in your business. One line for each: the number, a colon, \`A\` or \`B\`, and if it is needed, 15 words more at most. Nothing else.`;
  let chose = null, tries = 0;
  for (; tries < 5 && !chose; tries++) { const t = await say(who, `${asked.join('\n\n')}\n\n---\n\nSay what you choose, and nothing else.`); if (t && !LEFT.test(t)) chose = choices(t, asked.length); }
  if (!chose) throw new Error('the owner did not choose, time after time');
  fs.writeFileSync(path.join(v.out, 'CHOSE.md'), `${asked.map((q, i) => { const c = chose.get(i + 1); return `${q}\n\n**The owner chose ${c.choice}.**${c.words ? ` ${c.words}` : ''}`; }).join('\n\n')}\n`);
  const count = (x) => [...chose.values()].filter((c) => c.choice === x).length;
  fs.writeFileSync(path.join(v.out, 'consequences.json'), JSON.stringify({ questions: asked.length, refused: count('A'), goesOn: count('B'), tries, ...spent }, null, 2));
  console.log(`${path.basename(v.out)}: ${asked.length} questions, ${count('A')} refused, ${count('B')} go on, $${spent.costUsd.toFixed(3)}`);
}
