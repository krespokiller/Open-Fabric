// The client sees what was built, part by part, and says what is not so. After it, a session puts it right with requests/correct.md.
//   node show.mjs --show FILE --client FILE --out FILE [--talk DIR] [--seen FILE] [--short] [--model haiku] [--max-cost-usd 0.5]
// SHOW.md is written by a session with requests/show.md. A person can take the place of the client: here it is a model that knows only its file.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { clientOf, LEFT, voice } from './voice.mjs';

const { values: v } = parseArgs({ options: { show: { type: 'string' }, client: { type: 'string' }, out: { type: 'string' }, talk: { type: 'string' }, seen: { type: 'string' }, short: { type: 'boolean' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '0.5' } } });
if (fs.existsSync(v.out)) { console.error(`${v.out} exists`); process.exit(2); }
const parts = fs.readFileSync(v.show, 'utf8').split(/\n(?=## )/).map((x) => x.trim()).filter((x) => x.startsWith('## '));
if (parts.length < 3) throw new Error('there are no parts to show');
const who = `${clientOf(fs.readFileSync(v.client, 'utf8').trim())}

---

Your application is built, and they show it to you part by part. You are busy and read each part once. Say what is not so in your business and how it is then, with your figures. Seeing it, you also remember what is missing in this part, two things at most. What is all right you do not comment, and if all of it is, you say so in a word.${v.short ? ' You answer from your phone, between one thing and another: two short sentences for each part at most, with what would hurt your business most. The rest you leave unsaid.' : ''}`;
const before = v.talk ? `# What you talked about before it was built\n\n${fs.readFileSync(path.join(v.talk, 'talk.md'), 'utf8').trim()}\n\n---\n\n` : '', first = v.seen ? `# The first time that they showed it to you\n\n${fs.readFileSync(v.seen, 'utf8').trim()}\n\n---\n\n` : '';
const said = [], { say, spent } = voice(v.model, Number(v['max-cost-usd']));
for (const part of parts) {
  const seen = said.map((x) => `${x.part}\n\n**You:** ${x.text}`).join('\n\n') || '(nothing yet)';
  let text = '';
  for (let n = 0; n < 3 && !text; n++) {
    const t = await say(who, `${before}${first}# What you have seen ${v.seen ? 'this time' : 'until now'}\n\n${seen}\n\n---\n\n# They show you now\n\n${part}\n\n---\n\nSay what you answer, and nothing else.`);
    if (t && !LEFT.test(t)) text = t;
  }
  if (!text) throw new Error('the client left its part three times in a row');
  said.push({ part, text });
}
fs.writeFileSync(v.out, `${said.map((x) => `${x.part}\n\n**The owner:** ${x.text}`).join('\n\n---\n\n')}\n`);
const words = (t) => t.split(/\s+/).length;
console.log(`${parts.length} parts, ${words(parts.join(' '))} words shown, ${words(said.map((x) => x.text).join(' '))} answered, $${spent.costUsd.toFixed(3)}`);
