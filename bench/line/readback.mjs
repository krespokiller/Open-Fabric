// After the talk and before anybody builds: the client is read how their business is going to work, in short sentences that are true or false,
// also in all that nobody has spoken of. They touch the ones that are not so and say how it is. The order is put right with it, and what they let pass is written down as decided.
//   node readback.mjs --talk DIR --client FILE --out DIR [--annex FILE] [--model haiku] [--max-cost-usd 0.4] [--remember]
// Leaves OUT/drafts.md (what each reading of the business proposed), OUT/reading.md (what the client is read), OUT/marks.md (with what they touched), OUT/order.md and OUT/readback.json.
// A person can take the place of the client: it is only text that comes and goes.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { byLines, readMarks, readSheet, redLine, settle } from './marks.mjs';
import { clientOf, LEFT, remember, voice } from './voice.mjs';

const { values: v } = parseArgs({ options: { talk: { type: 'string' }, client: { type: 'string' }, out: { type: 'string' }, annex: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '0.4' }, remember: { type: 'boolean', default: false } } });
const out = path.resolve(v.out), read = (f) => fs.readFileSync(f, 'utf8').trim();
if (fs.existsSync(out)) { console.error(`${out} exists`); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const talk = read(path.join(v.talk, 'talk.md')), order = read(path.join(v.talk, 'order.md')), annex = v.annex ? read(v.annex) : '';
const { say, spent } = voice(v.model, Number(v['max-cost-usd']));

const ROLE = 'You work in a workshop that makes software for businesses. A colleague has talked with a client and has written the order. Tomorrow somebody builds it exactly as it is written, without being able to ask anything: what is written is built, and what is not comes out wrong. Before that, the client is read how their business is going to work, and touches what is not so.';
const papers = `# The order\n\n${order}${annex ? `\n\n---\n\n# The technical part, already settled\n\n${annex}` : ''}`;
const listed = (t) => t.split('\n').map((l) => l.match(/^\s*(?:[-*]|\d+[.)]) +(.+)$/)?.[1].trim()).filter(Boolean);

const actions = listed(await say(`${ROLE}\n\nFirst, the actions. Go through each kind of person of the order, one after the other, also those who are named only once. Write the list of everything that somebody does in this business once it is built: each thing that is made, changed, paid, taken back or closed, and each list, balance or summary that is looked at. One in each line, beginning with a hyphen, with who does it, of 12 words at most. 28 at most. Nothing else.`, papers)).slice(0, 28);
if (actions.length < 3) throw new Error('no actions came');

const SENTENCE = `How each sentence is:
- It says one single thing that the client can see is so or is not so in their business. Of 20 words at most, in the everyday words of their trade, with who, and with the figure if there is one. Nothing of computers.
- It says how it is going to work, and never asks. "The office can cancel a booking on the same day", and not "Who can cancel?".
- What nobody has spoken of is said too, as it would come out if nobody said anything else: with no limit, for everybody, without a charge, as many times as they want. "A customer can have two open orders at the same time. Nobody is charged for arriving late." These are the ones that the client corrects most, and the ones that are worth most.
- Do not make up any limit, condition, charge or term. If the order says one that was the idea of the workshop and not of the client, it goes in, plainly, because it is they who have to see it.
- What the client has already said themselves in the talk does not go in, and neither does what is of any program.`;
const POINTS = `For each of the actions that they give you, go through these points, always all of them:
1. Who may do it, and who may not though one would think so. If one person can do it for another, whether the limits of the first hold for the second too.
2. From when and until when, and what is late.
3. How many or how much at most and at least: for one person, for one thing, for all together, for each time.
4. In which situations it cannot be done, and what has to have happened before.
5. The same thing twice, two at the same time, or one that crosses with another.
6. What is charged, given back or lost, how it is worked out, who pays something different, and how it is rounded.
7. Whether it is changed or taken back, by whom, until when, and what happens to what depended on it.
8. What happens by itself afterwards if nobody does anything, and when. And from which moment the thing counts: when it is asked for, when it is accepted or when it is done.
9. In a list, a balance or a summary: what is in it, what is not, from which day to which, and what goes first.`;
const groups = []; for (let i = 0; i < actions.length; i += 4) groups.push(actions.slice(i, i + 4));
const drafts = await Promise.all(groups.map((g) => say(`${ROLE}\n\nYou write the sentences of a part of the business.\n\n${POINTS}\n\nAt each point, a sentence for each thing that the order does not say, or says only in part, or says because the workshop decided it. If the order says it whole and it came from the client, nothing.\n\n${SENTENCE}\n\nWrite the name of each action in a line that begins with two hash signs and, below it, its sentences, each in a line that begins with a hyphen. Nothing else.`, `# The talk\n\n${talk}\n\n---\n\n${papers}\n\n---\n\n# The actions\n\n${g.map((x) => `- ${x}`).join('\n')}`)));
fs.writeFileSync(path.join(out, 'drafts.md'), `${drafts.join('\n\n')}\n`);

const MOST = 120;
let parts = [];
for (let n = 0; n < 3 && parts.length < 3; n++) parts = readSheet(await say(`${ROLE}\n\nYour colleagues have written the sentences action by action. Many say the same with other words, and some say the opposite of another. Make of them one reading: each thing once, with the plainest sentence, and no two that cannot both be so. When two say the opposite, the one that lets people do more stays. Do not leave out a sentence because it seems small or evident: a figure, a last hour, somebody who may not, the same thing done twice, what goes first in a list are what goes wrong most. ${MOST} sentences at most; if there are more, what stays out is what would change least if it were not so.\n\n${SENTENCE}\n\nWrite only the reading: between 8 and 14 parts, each with a title that begins with two hash signs and is a matter of their business as they would name it, and below one sentence in each line that begins with a hyphen. In each part, first what would stop most of the work of a day if it were not so.`, `${papers}\n\n---\n\n# What they wrote\n\n${drafts.join('\n\n')}`), MOST);
if (parts.length < 3) throw new Error('no reading came');
const numbered = (p) => `## ${p.title}\n\n${p.asks.map((q) => `${q.n}. ${q.text}`).join('\n')}`;
fs.writeFileSync(path.join(out, 'reading.md'), `${parts.map(numbered).join('\n\n')}\n`);

const who = `${clientOf(read(v.client))}

---

Before they build your application, they read you how your business is going to work, part by part. Many of the sentences are about things that you have not spoken of, and they have written them as they would come out. Each one has a number. You answer by touching the ones that are not so: one line for each, with its number, a colon and how it is in your business, in 20 words at most, with its figure and its exception. If you have never thought about something, it is all right as it is and you do not touch it. If something of this part is missing, one more line, \`+: \` and what is missing, also in 20 words; two at most. Nothing else. If all is right, \`ok\`.`;
const LONG = 26;
// The parts are read at once: none depends on what was answered to another.
const told = await Promise.all(parts.map(async (p) => {
  for (let turn = 0; turn < 4; turn++) {
    const t = await say(who, `# What you talked about before\n\n${talk}\n\n---\n\n# They read you now\n\n${numbered(p)}\n\n---\n\nTouch what is not so: one line for each, with its number and a colon, or only ok. Nothing else.`);
    if (LEFT.test(t)) continue;
    const right = v.remember ? await remember(say, read(v.client), `They are read these sentences about how their business is going to work, and touch the ones that are not so: one line for each, with its number, a colon and how it is, in 20 words at most. A sentence that is so, or about which they know nothing, is not touched and has no line. If something of this matter is missing, a line that begins with "+: ", two at most. If nothing is wrong or missing, only the word ok.\n\n${numbered(p)}`, t) : t;
    const m = readMarks(right, LONG);
    if (m.kept.length || m.long.length || m.ok) return { ...p, marks: [...m.kept, ...m.long] };
  }
  throw new Error('the client did not answer as it was asked, time after time');
}));
const said = settle(told);
fs.writeFileSync(path.join(out, 'marks.md'), `${told.map((p) => `${numbered(p)}\n\n${p.marks.map((m) => `**${m}**`).join('\n') || '**ok**'}`).join('\n\n')}\n`);

const RED = `They have read to the client how their business is going to work, and the client has touched what is not so. You put the order right, so that it says one single thing about each matter. It comes to you with its lines numbered.

Go through it from the first line to the last, also the part of what the workshop decided:
- A line that says otherwise than what the client has said now is written again with how it is, and the rest of the line as it was. If all of it is wrong, it is taken out.
- A line that puts on everybody what the client puts on some is written again with whom it binds and whom it does not.
- All the other lines are not mentioned.

Answer only with the lines that change, each one with its number and a colon and, after it, the word OUT or the whole new line. If none changes, the word NONE. Nothing else.`;
const touched = said.flatMap((p) => p.lines.filter((l) => l.how));
const clean = touched.length ? redLine(order, await say(`${ROLE}\n\n${RED}`, `# The order\n\n${byLines(order)}\n\n---\n\n# What the client has said now\n\n${touched.map((l) => (l.text ? `- They were read: "${l.text}" It is not so: ${l.how}` : `- It was missing: ${l.how}`)).join('\n')}`)) : { text: order, out: 0, again: 0 };

fs.writeFileSync(path.join(out, 'order.md'), `${clean.text}

## How the rest works

The client has been read this, part by part. Where they said that it is not so, it is written in their words and it is the last word: where it says something else than what is above, this counts. The rest they let pass, and it is built as it says.

${said.map((p) => `### ${p.title}\n\n${p.lines.map((l) => (l.how ? (l.text ? `- **${l.how}** (It is not so that: ${l.text})` : `- **${l.how}**`) : `- ${l.text}`)).join('\n')}`).join('\n\n')}

## Before refusing something that is not written here

A refusal that nobody asked for turns away a customer. Refuse what is written, and only to those of whom it is written: a limit for some people is not a limit for the others. Refuse also what is evident in any business like this one, what makes no sense (an amount below zero, a thing that does not exist), what would leave the accounts or the places wrong, and what one person must not see or do of another. For the rest, let it through.
`);
const count = said.flatMap((p) => p.lines), words = (t) => t.split(/\s+/).length;
const sum = { actions: actions.length, drafts: drafts.join('\n').split('\n').filter((l) => /^\s*- /.test(l)).length, sentences: count.filter((l) => l.text).length, touched: count.filter((l) => l.text && l.how).length, added: count.filter((l) => !l.text).length, wordsRead: words(parts.map(numbered).join(' ')), wordsSaid: words(touched.map((l) => l.how).join(' ')), linesOut: clean.out, linesAgain: clean.again };
fs.writeFileSync(path.join(out, 'readback.json'), JSON.stringify({ ...sum, ...spent }, null, 2));
console.log(`${path.basename(out)}: ${sum.actions} actions, ${sum.drafts} drafts, ${sum.sentences} sentences in ${parts.length} parts (${sum.wordsRead} words), ${sum.touched} touched and ${sum.added} added (${sum.wordsSaid} words), ${clean.out} lines out and ${clean.again} again, $${spent.costUsd.toFixed(3)}`);
