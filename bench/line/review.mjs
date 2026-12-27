// The station after the first build: the client reads, in everyday words, how the finished software behaves in what they never spoke of, and says what is not so.
//   node review.mjs --list FILE --client FILE --out DIR [--model haiku] [--max-cost-usd 0.3]
// The list is written by a session that reads the finished project. The client knows only its file. A person can take the place of the client.
// Leaves OUT/answers.md (what the client says) and OUT/review.json.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { LEFT, voice } from './voice.mjs';

const { values: v } = parseArgs({ options: { list: { type: 'string' }, client: { type: 'string' }, out: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '0.3' } } });
if (!v.list || !v.client || !v.out) { console.error('usage: node review.mjs --list FILE --client FILE --out DIR'); process.exit(2); }
const out = path.resolve(v.out);
if (fs.existsSync(out)) { console.error(`${out} exists: a review never starts over another`); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const { say, spent } = voice(v.model, Number(v['max-cost-usd']));

const CLIENT = `You are the client of a workshop that is making the software of your business. What follows is who you are and what you know of your business.

${fs.readFileSync(v.client, 'utf8').trim()}

---

They have sent you, numbered, how the software behaves today in the things that you had not spoken of. You read it with time, one by one. When one is not so in your business, write its number and say in your own everyday words how it is, with the exact figures. When you know nothing about one, or it is fine, do not name it. Do not tell things that the list does not touch: at most two that it reminds you of.`;
let answers = '', outOfPart = 0;
for (let n = 0; n < 3 && !answers; n++) {
  const text = await say(CLIENT, `# What they have sent you\n\n${fs.readFileSync(v.list, 'utf8').trim()}\n\n---\n\nWrite what you answer as the client, and nothing else.`);
  if (text && !LEFT.test(text)) answers = text; else { outOfPart++; fs.appendFileSync(path.join(out, 'out-of-part.md'), `${text}\n\n----\n\n`); }
}
if (!answers) throw new Error('the client left its part three times in a row');
fs.writeFileSync(path.join(out, 'answers.md'), `${answers}\n`);
const numbers = (answers.match(/^\W*\d+/gm) || []).length;
fs.writeFileSync(path.join(out, 'review.json'), JSON.stringify({ corrected: numbers, words: answers.split(/\s+/).length, outOfPart, ...spent }, null, 2));
console.log(`${path.basename(out)}: ${numbers} corrected, ${answers.split(/\s+/).length} words, $${spent.costUsd.toFixed(3)}`);
