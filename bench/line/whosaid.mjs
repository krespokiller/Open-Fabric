// Before anybody builds: each refusal of the order has to show the words of the client that asked for it, and for whom. One that nobody asked for brings a whole server down (E70).
// The words are looked for in the talk by this program and not by a model. What has no words behind it, or stops more people than they named, is asked to the client as a case, and the order is put right.
//   node whosaid.mjs --talk DIR --order FILE --client FILE --out DIR [--model haiku] [--client-model haiku] [--most 25] [--max-cost-usd 0.3] [--remember]
// Leaves OUT/refusals.md (each one with its words), OUT/cases.md (what was asked and answered), OUT/order.md and OUT/whosaid.json.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { byLines, clientWords, readAnswers, readRefusals, redLine } from './marks.mjs';
import { clientOf, LEFT, remember, voices } from './voice.mjs';

const { values: v } = parseArgs({ options: { talk: { type: 'string' }, order: { type: 'string' }, client: { type: 'string' }, out: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'client-model': { type: 'string' }, most: { type: 'string', default: '25' }, 'max-cost-usd': { type: 'string', default: '0.3' }, remember: { type: 'boolean', default: false } } });
const out = path.resolve(v.out), read = (f) => fs.readFileSync(f, 'utf8').trim();
if (fs.existsSync(out)) { console.error(`${out} exists`); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const talk = read(path.join(v.talk, 'talk.md')), order = read(v.order), said = clientWords(talk, order);
const { say, answer, spent } = voices(v.model, v['client-model'], Number(v['max-cost-usd']));

const ROLE = 'You work in a workshop that makes software for businesses. A colleague talked with a client and wrote the order for the people who will build it. A refusal that the client did not ask for turns their customers away, and it is the mistake that costs most. The order comes to you with its lines numbered.';
const FIND = `${ROLE}

Find every refusal in it: each thing that somebody will not be able to do, or not then, not so many times, not without something else first. A limit, a term, a condition, a datum that has to be given, two things that cannot go together, a state from which there is no way out, a person who may not. Also the ones that the workshop decided or supposed by itself, and the ones that are in the middle of a line about something else.

For each one, look for the words with which the CLIENT asked for it, in what the client said. What your colleague proposed and the client did not answer is not asked for. Write each one in a line, with four parts and a bar between them:

number of the line | who is stopped, and from what | the words of the client, copied letter by letter, 25 words at most, or NONE | whom those words stop, or NONE

If the same refusal is in several lines, each one has its own. Nothing else.`;
const papers = `# What the client said\n\n${said}\n\n---\n\n# The order\n\n${byLines(order)}`;
// Two look for them, because one alone leaves some out. What both found is one and the same.
const found = readRefusals((await Promise.all([say(FIND, papers), say(`${FIND}\n\nBegin with the end of the order and go up, and stop longest at what stops several kinds of people at once.`, papers)])).join('\n'), said);
if (!found.length) throw new Error('no refusal was found in the order');
fs.writeFileSync(path.join(out, 'refusals.md'), `${found.map((r) => `- ${r.line}: ${r.what}\n  ${r.words ? `"${r.words}" (${r.whom})` : 'nobody asked for it'}`).join('\n')}\n`);

const ASK = `${ROLE}

A colleague has listed the refusals of the order, each one with the words of the client that asked for it, or with none. Choose the ones that have to be asked before building:
- Nobody asked for it, or the words that it has are about something else.
- The words stop some people and the order stops others too: another kind of customer, or somebody of the house who does it for a customer or for the work itself.
- The words stop one thing, and the order stops others that look like it.
Leave out only what is impossible in any business (an amount below zero, a day that does not exist, one single thing given to two people for the same moment) and what one person must not see or do of another.

Write each one as a case for the client, in their everyday words and 35 at most: somebody with a kind and a situation wants something, everything else is in order. It ends by asking whether they get it. A case has one single thing in it that could stop them. Do not say what the order says and do not propose an answer. The same refusal in several lines is one case. The ones that would stop most people go first, ${v.most} at most.

Write each case in a line of its own that begins with a hyphen, and nothing else.`;
const cases = (await say(ASK, `${papers}\n\n---\n\n# The refusals\n\n${read(path.join(out, 'refusals.md'))}`)).split('\n').map((l) => l.match(/^\s*(?:[-*]|\d+[.)]) +(\S.*)$/)?.[1].trim()).filter(Boolean).slice(0, Number(v.most)).map((text, i) => ({ n: i + 1, text }));

const who = `${clientOf(read(v.client))}

---

Before they build, they tell you some cases and ask whether that person gets what they want. Answer each one with yes or no first and, if something of your business decides it, what, in 25 words at most. If nothing that you know stops them, it is yes.`;
const got = new Map(), numbered = (list) => list.map((q) => `${q.n}. ${q.text}`).join('\n');
for (let turn = 0; turn < 4 && got.size < cases.length; turn++) {
  const left = cases.filter((q) => !got.has(q.n));
  const t = await answer(who, `# What you talked about before\n\n${talk}\n\n---\n\n# The cases\n\n${numbered(left)}\n\n---\n\nAnswer each one: its number, a colon, yes or no, and what decides it if something does. Nothing else.`);
  if (LEFT.test(t)) continue;
  const told = v.remember ? await remember(answer, read(v.client), `Cases: does that person get what they want? Each answer has its number, begins with yes or no, and says what decides it in 25 words at most. It is no only if something that they know stops that person. If nothing that they know does, it is yes, and they do not add that they have no rule.\n\n${numbered(left)}`, t) : t;
  for (const [n, text] of readAnswers(told)) if (left.some((q) => q.n === n)) got.set(n, text);
}
const answered = cases.filter((q) => got.has(q.n)).map((q) => ({ ...q, answer: got.get(q.n) }));
const list = answered.map((q) => `- ${q.text}\n  **${q.answer}**`).join('\n');
fs.writeFileSync(path.join(out, 'cases.md'), `${list}\n`);

const RED = `${ROLE}

The client has been told some cases, and has said whether that person gets what they want. You put the order right, so that every case turns out as they said and it says one single thing about each matter. Go through it from the first line to the last, also the part of what the workshop decided:
- A refusal that a yes denies is taken out: the whole line if it says nothing else, or that part of it. The same one is often in two or three lines, said in another way: all of them.
- A line that stops everybody, when the client stops only some, is written again with whom it stops and whom it does not, by name.
- A no with a reason that the order says otherwise is written again with their reason.
- All the other lines are not mentioned.

Answer only with the lines that change, each one with its number and a colon and, after it, the word OUT or the whole new line. Nothing else.`;
const clean = answered.length ? redLine(order, await say(RED, `# The order\n\n${byLines(order)}\n\n---\n\n# The cases\n\n${list}`)) : { text: order, out: 0, again: 0 };
const mark = '## Before refusing something that is not written here', at = clean.text.indexOf(mark);
const [body, end] = at < 0 ? [clean.text, ''] : [clean.text.slice(0, at).trimEnd(), clean.text.slice(at)];
fs.writeFileSync(path.join(out, 'order.md'), `${body}

## Who gets what they want and who does not

The client was told these cases just before building. They are the last word: each one has to turn out in what is built as they say here, and where something above says otherwise, this counts.

${list || '(nothing)'}

${end || `${mark}\n\nA refusal that nobody asked for turns away a customer. Refuse what is written, and only to those of whom it is written.`}

The technical part says what each call brings. A datum that is not there is not asked for, and nobody is refused for not sending it.
`);
const count = { refusals: found.length, withoutWords: found.filter((r) => !r.words).length, invented: found.filter((r) => r.invented).length, cases: cases.length, answered: answered.length, yes: answered.filter((q) => /^\W*yes\b/i.test(q.answer)).length };
fs.writeFileSync(path.join(out, 'whosaid.json'), JSON.stringify({ ...count, linesOut: clean.out, linesAgain: clean.again, ...spent }, null, 2));
console.log(`${path.basename(out)}: ${count.refusals} refusals, ${count.withoutWords} without words of the client (${count.invented} with words that are not theirs), ${count.answered} cases, ${count.yes} yes, ${clean.out} lines out and ${clean.again} again, $${spent.costUsd.toFixed(3)}`);
