// After the talk and before anybody builds: the client tells cases of their business from beginning to end, with days, hours and money, as one tells them to a friend.
// The order is put right with them, and whoever builds has to see each case happen in what they built (requests/tales.md).
//   node tales.mjs --talk DIR --client FILE --out DIR [--model haiku] [--max-cost-usd 0.3] [--remember]
// Leaves OUT/tales.md (what was asked and what they told), OUT/order.md and OUT/tales.json. A person can take the place of the client, also by voice.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { byLines, redLine } from './marks.mjs';
import { clientOf, LEFT, remember, voice } from './voice.mjs';

const { values: v } = parseArgs({ options: { talk: { type: 'string' }, client: { type: 'string' }, out: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '0.3' }, remember: { type: 'boolean', default: false } } });
const out = path.resolve(v.out), read = (f) => fs.readFileSync(f, 'utf8').trim();
if (fs.existsSync(out)) { console.error(`${out} exists`); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const talk = read(path.join(v.talk, 'talk.md')), order = read(path.join(v.talk, 'order.md'));
const { say, spent } = voice(v.model, Number(v['max-cost-usd']));

// The same six for every business. They ask for what happened and never for a rule: a person does not know their rules by heart, and tells them without noticing when they tell a case.
const ASKED = [
  ['An ordinary one', 'Tell me two ordinary cases from beginning to end, as they would happen this week. Who comes, what they ask for, what you tell them, on which day and at what time each thing happens, how much it costs and when it is owed and paid, until everything is closed.'],
  ['One that went wrong', 'Tell me three cases that did not go well: somebody who came late, somebody who changed their mind and when, something that was lost, broken or not paid. What was done with each one, what it cost them, and how it was left.'],
  ['Somebody who is different', 'Who is treated differently from the others with you? Tell me a case of each one, of your own people too when they do something for a customer: what is allowed to them that is not to the others, and what is the same for all.'],
  ['When it is no', 'Tell me the times that you or your people have to say no: what the person wanted, why it was not possible, and what would have had to be different for it to be yes. Also when somebody asks for the same thing twice, or two people want the last one.'],
  ['When nobody does anything', 'What happens with you by itself when time goes by and nobody does anything? Tell me a case of each one: what was left waiting, how long, and what happened that day.'],
  ['When you sit down to look', 'When you sit down at the end of the day, of the week or of the month: what do you look at, what is in each list and what is not, what goes first, and how do you get to each figure? Tell me one with its numbers. And what does each of your people get to see, and what not?'],
];
const who = `${clientOf(read(v.client))}

---

Before they build your application they ask you to tell them cases. You tell them as you would to a friend who does not know your business: what happened, to whom, on which day and at what time, with the amounts and what each one was told. As you tell it, what makes that case turn out as it did comes out by itself: the hour, the days, the figure, who may and who may not. You do not give a list of rules and you do not explain how the application has to be. Around 200 words for each thing that they ask you.`;
const told = await Promise.all(ASKED.map(async ([title, ask]) => {
  for (let turn = 0; turn < 4; turn++) {
    const t = await say(who, `# What you talked about before\n\n${talk}\n\n---\n\n# They ask you now\n\n${ask}\n\nTell it, and nothing else.`);
    if (!t || LEFT.test(t)) continue;
    return { title, ask, text: v.remember ? await remember(say, read(v.client), `${ask}\n\nThey answer by telling cases, around 200 words. The names, the days and the examples of a case are theirs and stay, as long as what happens in it is what would happen by what they know: each figure, each term, each yes and each no. A case that could not happen like that is told as it would. They never say that they have no rule: what they do not know is left out.`, t) : t };
  }
  throw new Error('the client told nothing, time after time');
}));
fs.writeFileSync(path.join(out, 'tales.md'), `${told.map((x) => `## ${x.title}\n\n${x.ask}\n\n${x.text}`).join('\n\n')}\n`);
const cases = told.map((x) => `### ${x.title}\n\n${x.text}`).join('\n\n');

const RED = `You work in a workshop that makes software for businesses. A colleague talked with a client and wrote the order. Then the client told cases of their business. You put the order right, so that every case could happen as they told it. The order comes to you with its lines numbered.

Go through it from the first line to the last, also the part of what the workshop decided:
- A line that would make a case turn out otherwise is written again with how it is, and the rest of the line as it was. If all of it is wrong, it is taken out.
- A condition, a limit, a step or a datum that the workshop put in by itself, and that in the cases nobody meets or gives, is taken out.
- A line that puts on everybody what the cases put on some is written again with whom it binds and whom it does not.
- What the cases show and the order does not say is added: a rule in a line, of 30 words at most, with its figure, its two ends and for whom it is.
- All the other lines are not mentioned.

Answer with the lines that change, each one with its number and a colon and, after it, the word OUT or the whole new line. Then, a line that says ADD and, below it, each new rule in a line that begins with a hyphen. Nothing else.`;
const t = await say(RED, `# The talk\n\n${talk}\n\n---\n\n# The order\n\n${byLines(order)}\n\n---\n\n# The cases\n\n${cases}`);
const [changes, added = ''] = t.split(/^\W*ADD\W*$/m), clean = redLine(order, changes), more = added.split('\n').filter((l) => /^\s*[-*] +\S/.test(l));

fs.writeFileSync(path.join(out, 'order.md'), `${clean.text}

## What the cases show

${more.join('\n') || '(nothing more)'}

## Cases that the client told

They are the last word. Each one has to turn out in what is built exactly as it is told here, to the day, the hour and the amount: where something above says otherwise, the case counts.

${cases}

## Before refusing something that is not written here

A refusal that nobody asked for turns away a customer. Refuse what is written, and only to those of whom it is written: a limit for some people is not a limit for the others. Refuse also what is evident in any business like this one, what makes no sense (an amount below zero, a thing that does not exist), what would leave the accounts or the places wrong, and what one person must not see or do of another. For the rest, let it through. The technical part says what each call brings: what is not in it is not asked for, whatever the text above says.
`);
const words = told.reduce((a, x) => a + x.text.split(/\s+/).length, 0);
fs.writeFileSync(path.join(out, 'tales.json'), JSON.stringify({ words, linesOut: clean.out, linesAgain: clean.again, added: more.length, ...spent }, null, 2));
console.log(`${path.basename(out)}: ${words} words told, ${clean.out} lines out, ${clean.again} again and ${more.length} added, $${spent.costUsd.toFixed(3)}`);
