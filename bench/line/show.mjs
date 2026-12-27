// The client sees what was built, part by part, and says what is not so. After it, a session puts it right with requests/correct.md.
//   node show.mjs --show FILE --client FILE --out FILE [--talk DIR] [--seen FILE] [--short | --marks] [--model haiku] [--max-cost-usd 0.5]
// --marks: its sentences go with a number, and the client gives the numbers that are wrong and a few words for each: no more than 15, or it is asked again.
// SHOW.md is written by a session with requests/show.md. A person can take the place of the client: here it is a model that knows only its file.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { clientOf, LEFT, voice } from './voice.mjs';

const { values: v } = parseArgs({ options: { show: { type: 'string' }, client: { type: 'string' }, out: { type: 'string' }, talk: { type: 'string' }, seen: { type: 'string' }, short: { type: 'boolean' }, marks: { type: 'boolean' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '0.5' } } });
if (fs.existsSync(v.out)) { console.error(`${v.out} exists`); process.exit(2); }
const parts = fs.readFileSync(v.show, 'utf8').split(/\n(?=## )/).map((x) => x.trim()).filter((x) => x.startsWith('## '));
let n = 0; if (v.marks) parts.forEach((p, i) => { parts[i] = p.split('\n').map((l) => l.replace(/^\s*[-*] +/, () => `${n += 1}. `)).join('\n'); });
if (parts.length < 3) throw new Error('there are no parts to show');
const who = `${clientOf(fs.readFileSync(v.client, 'utf8').trim())}

---

Your application is built, and they show it to you part by part. You are busy and read each part once. Say what is not so in your business and how it is then, with your figures. Seeing it, you also remember what is missing in this part, two things at most. What is all right you do not comment, and if all of it is, you say so in a word.${v.short ? ' You answer from your phone, between one thing and another: two short sentences for each part at most, with what would hurt your business most. The rest you leave unsaid.' : ''}${v.marks ? ' Each sentence has a number. You answer by touching the ones that are wrong: one line for each, with its number, a colon and how it is in your business, in 15 words at most and with its figure. If something serious is missing in this part, one more line, `+: ` and what is missing, also in 15 words. Nothing else. If all is right, `ok`.' : ''}`;
const before = v.talk ? `# What you talked about before it was built\n\n${fs.readFileSync(path.join(v.talk, 'talk.md'), 'utf8').trim()}\n\n---\n\n` : '', first = v.seen ? `# The first time that they showed it to you\n\n${fs.readFileSync(v.seen, 'utf8').trim()}\n\n---\n\n` : '';
const said = [], { say, spent } = voice(v.model, Number(v['max-cost-usd']));
for (const part of parts) {
  const seen = said.map((x) => `${x.part}\n\n**You:** ${x.text}`).join('\n\n') || '(nothing yet)';
  let text = '', kept = [], long = [];
  for (let turn = 0; turn < (v.marks ? 6 : 3) && !text; turn++) {
    const t = await say(who, `${before}${first}# What you have seen ${v.seen ? 'this time' : 'until now'}\n\n${seen}\n\n---\n\n# They show you now\n\n${part}\n\n---\n\n${long.length ? `You have already marked:\n\n${kept.join('\n')}\n\nThese lines of yours could not be read, because they have no number or more than 15 words. Say each one again, shorter, and nothing else:\n\n${long.join('\n')}` : 'Say what you answer, and nothing else.'}`);
    const fits = (l) => /^\W{0,3}(\d+|\+)\W{0,3} *:/.test(l) ? l.split(/\s+/).length <= 17 : /^ok\W*$/i.test(l);
    // An owner who marks lines does speak of 'the client': what gives away a model out of its part is only looked for in what has another form.
    if (!t || (LEFT.test(t) && !(v.marks && t.split('\n').map((l) => l.trim()).filter(Boolean).every(fits)))) continue;
    if (!v.marks) { text = t; continue; }
    // What can be read stays, and only the rest is asked again.
    const lines = t.split('\n').map((l) => l.trim()).filter(Boolean); kept.push(...lines.filter((l) => fits(l) && !(long.length && /^ok\W*$/i.test(l)))); long = lines.filter((l) => !fits(l));
    if (!long.length || (turn === 5 && kept.length)) text = kept.join('\n') || 'ok';
  }
  if (!text) throw new Error('the client did not answer as it was asked, time after time');
  said.push({ part, text });
}
fs.writeFileSync(v.out, `${said.map((x) => `${x.part}\n\n**The owner:** ${x.text}`).join('\n\n---\n\n')}\n`);
const words = (t) => t.split(/\s+/).length;
console.log(`${parts.length} parts, ${words(parts.join(' '))} words shown, ${words(said.map((x) => x.text).join(' '))} answered, $${spent.costUsd.toFixed(3)}`);
