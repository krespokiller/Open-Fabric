// After the talk and before anybody builds: a sheet of short questions about what each action still needs known: nine squares for each action,
// with the words of the order or with a question. The client answers it by numbers, and the order takes the answers as the last word.
//   node sheet.mjs --talk DIR --client FILE --out DIR [--annex FILE] [--model haiku] [--client-model haiku] [--most 80] [--max-cost-usd 0.3] [--remember] [--first]
// --first puts before the rest what stops most when it is guessed badly: whom each limit binds, and what the workshop put in the order by itself. And at the end, what nobody asked.
// Leaves OUT/squares.md, OUT/questions.md, OUT/sheet.md (questions and answers), OUT/order.md (the order of the talk with the answers) and OUT/sheet.json.
// A person can take the place of the client: it is only text that comes and goes.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { byLines, inFront, readAnswers, readSheet, redLine } from './marks.mjs';
import { clientOf, LEFT, remember, voices } from './voice.mjs';

const { values: v } = parseArgs({ options: { talk: { type: 'string' }, client: { type: 'string' }, out: { type: 'string' }, annex: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'client-model': { type: 'string' }, most: { type: 'string', default: '80' }, 'max-cost-usd': { type: 'string', default: '0.3' }, remember: { type: 'boolean', default: false }, first: { type: 'boolean', default: false } } });
const out = path.resolve(v.out), read = (f) => fs.readFileSync(f, 'utf8').trim(), ACTS = v.first ? 28 : 20, MOST = Number(v.most) - (v.first ? 25 : 0);
if (fs.existsSync(out)) { console.error(`${out} exists`); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const talk = read(path.join(v.talk, 'talk.md')), order = read(path.join(v.talk, 'order.md')), annex = v.annex ? read(v.annex) : '';
const { say, answer, spent } = voices(v.model, v['client-model'], Number(v['max-cost-usd']));

const ROLE = 'You work in a workshop that makes software for businesses. A colleague has talked with a client and has written the order. Tomorrow somebody builds it without being able to ask anything. What the order does not say, they will decide by themselves, and it will come out wrong. You prepare the last sheet of questions for the client.';
const papers = `# The order\n\n${order}${annex ? `\n\n---\n\n# The technical part, already settled\n\n${annex}` : ''}`;
const listed = (t) => t.split('\n').map((l) => l.match(/^\s*(?:[-*]|\d+[.)]) +(.+)$/)?.[1].trim()).filter(Boolean);

// 1. What can be done in this business. 2. For each action, the same nine things: what the order says, word for word, or a question. A sheet asked for in one go only goes
// over what is already written; a square that is empty is seen. 3. The questions of all together, once each.
const actions = listed(await say(`${ROLE}\n\nFirst, the actions. ${v.first ? 'Go through each kind of person of the order, one after the other, also those who are named only once. ' : ''}Write the list of everything that somebody does in this business once it is built: each thing that is made, changed, paid, taken back or closed, and each list, balance or summary that is looked at. One in each line, beginning with a hyphen, with who does it, of 12 words at most. ${ACTS} at most. Nothing else.`, papers)).slice(0, ACTS);
if (actions.length < 3) throw new Error('no actions came');
const SQUARES = `For each of the actions that they give you, go through these nine squares, always all nine and in this order:
1. who: who may do it and who may not, though one would think so.
2. when: from when and until when it can be done, and what counts as late.
3. how much: how many or how much at most and at least, for one person, for one thing and for all of them together.
4. before: in which situations it cannot be done, and what has to have happened before.
5. again: what happens if the same person does the same again, or does it again with something changed.
6. money: what is charged, given back or lost, how it is worked out, and who pays something different.
7. undo: whether it is changed or taken back, by whom, until when, and what is lost.
8. alone: what happens by itself afterwards if nobody does anything, and when.
9. seen: what is in the list or the figure that comes out of it, what is not, from which day to which, and in which order.

In each square, one of three:
- SAID, with the exact words of the order that answer it whole. If they answer it only in part, it is not said.
- NONE, only when the square makes no sense for that action.
- ASK, with the question for the client.

The question is in the everyday words of the trade, of 25 words at most, about one single thing, naming the action and the case. Open, or with the real alternatives. Never with the answer inside, never "is it all right if we...?", never proposing a condition or a limit, and nothing of computers. What the technical part settles is not asked.

Write the name of the action in a line that begins with two hash signs and, below it, one line for each square: its number, a colon and one of the three words, another colon and the text.`;
// What cannot be left out of the sheet. Two readings of the order, each looking for one single thing.
const WHOM = `Look for one single thing: whom each limit binds.

The same action is often done by more than one kind of person: a customer does it for themselves, and the office, a manager or a worker does it for them. The order says a limit thinking of one of them. Whoever builds it puts it on all, and then the office cannot do its work. It is the costliest thing that has happened to us.

Go through every action that two or more kinds of person can do, by the order or by the technical part (look at who may make each call). For each one, gather the limits, terms, conditions and steps that the order puts on it. Where the order does not say in plain words whether they bind the second person too, write a question: who does it for whom, and which of those limits hold for them as well and which do not. Name the limits one by one, in few words. One question for each pair of action and person, two if there are more than five limits. If a person can never do an action, nothing is asked.`;
const OURS = `Look for one single thing: what the workshop put in the order by itself.

Put the order side by side with the talk. Every condition, limit, step, term or permission of the order has to come from the mouth of the client. Look for those that do not: what the order says that was decided by the workshop, what your colleague proposed and the client never answered or only let pass, and what the order says harder, wider or more exactly than the client did. For each one write a question that asks how it is in their business, without telling them what the order says and without proposing anything: open, or with the real alternatives. First, what would stop most things if it were not so: a step that everything else has to wait for, or somebody who could not do their work.`;
const ALIKE = `Some things are open in every business, and nobody thinks of asking them. Write exactly these four questions, in this order, with the names of this business in the place of what is between brackets, all of those that there are:
- In each of these lists, what goes first, and who or what does not appear in it: [every list, balance or summary that somebody looks at]?
- From which moment does each of these count, when it is asked for, when it is accepted or when it is done: [everything that takes up a place, uses something up, is owed or starts a term]?
- Which of these can the same person have twice at the same time, and which not: [everything that somebody asks for, books, opens or leaves waiting]?
- When it does not come out exact, how is it rounded, and in whose favour: [every amount, share or time that is worked out]?`;
const BARE = 'Each question in the everyday words of the trade, of 45 words at most. Never with the answer inside, and nothing of computers. One question in each line that begins with a hyphen. 12 at most, first what would stop most of the work of a day. If there is nothing, one line: NOTHING.';
const first = v.first ? (await Promise.all([say(`${ROLE}\n\n${WHOM}\n\n${BARE}`, papers), say(`${ROLE}\n\n${OURS}\n\n${BARE}`, `# The talk\n\n${talk}\n\n---\n\n${papers}`), say(`${ROLE}\n\n${ALIKE}\n\nEach one in a line that begins with a hyphen. If one makes no sense in this business, it is left out. Nothing else.`, papers)])).map((t) => listed(t).slice(0, 12)) : [];
const groups = []; for (let i = 0; i < actions.length; i += 4) groups.push(actions.slice(i, i + 4));
const squares = await Promise.all(groups.map((g) => say(`${ROLE}\n\n${SQUARES}`, `${papers}\n\n---\n\n# The actions\n\n${g.map((x) => `- ${x}`).join('\n')}`)));
fs.writeFileSync(path.join(out, 'squares.md'), `${squares.join('\n\n')}\n`);
const open = squares.join('\n').split('\n').map((l) => l.match(/\bASK\b\W*(.+)$/)?.[1].replace(/\*+$/, '').trim()).filter(Boolean);
const FORM = `Write only the sheet: parts with a title that begins with two hash signs and, below, one question in each line that begins with a hyphen. Between 5 and 12 questions in each part, by subject and in the order in which a day goes by.`;
let parts = [];
for (let n = 0; n < 3 && !parts.length; n++) parts = readSheet(await say(`${ROLE}\n\nYour colleagues went through the business action by action and wrote down what the order does not say. Many ask the same with other words. Make of them one sheet: each thing is asked once, with the clearest question, word for word as it was written if it is good. Leave out what the order already answers. Do not leave out a question because it seems small or because you think that you know the answer: a figure, a limit, a last hour, somebody who may not, or the same thing done twice are what goes wrong most. ${MOST} questions at most. If there are more, what stays out is what would change least if the builder guessed it badly.`, `${papers}\n\n---\n\n${v.first ? `# What is already in another sheet, and is not asked again\n\n${first.flat().map((q) => `- ${q}`).join('\n')}\n\n---\n\n` : ''}# What they wrote down\n\n${open.map((q) => `- ${q}`).join('\n')}\n\n---\n\n${FORM}`), MOST);
if (!parts.length) throw new Error('no sheet came');
if (v.first) parts = inFront(parts, [['Who each limit is for', first[0]], ['How it is with you', first[1]], ['The same in every business', first[2].slice(0, 4)]], ['What nobody asked', ['Think of an ordinary week, and of each person who works with you or buys from you. What do they do, or what is allowed to them, that is not in the order or that these questions suppose wrongly?']]);
const numbered = (asks) => asks.map((q) => `${q.n}. ${q.text}`).join('\n');
fs.writeFileSync(path.join(out, 'questions.md'), `${parts.map((p) => `## ${p.title}\n\n${numbered(p.asks)}`).join('\n\n')}\n`);

const who = (words) => `${clientOf(read(v.client))}

---

Before they build your application they give you a sheet with short questions, part by part. You are busy and answer each one from what you know of your business: its number, a colon, and the answer in ${words} words at most, with its figure and its exception if there is one. When a question supposes something that is not so in your business, say how it is. If you have never thought about it, a question mark. Nothing else.`;
const said = [];
for (const p of parts) {
  const got = new Map();
  for (let turn = 0; turn < 4 && got.size < p.asks.length; turn++) {
    const left = p.asks.filter((q) => !got.has(q.n));
    const t = await answer(who(p.long ? 60 : 25), `# What you talked about before\n\n${talk}\n\n---\n\n# The sheet\n\n## ${p.title}\n\n${numbered(left)}\n\n---\n\nAnswer each one: its number, a colon and the answer. Nothing else.`);
    if (LEFT.test(t)) continue;
    const told = v.remember ? await remember(answer, read(v.client), `Short questions. Each answer has its number, ${p.long ? 60 : 25} words at most, and is a question mark when they have never thought about it.\n\n${numbered(left)}`, t) : t;
    for (const [n, text] of readAnswers(told)) if (left.some((q) => q.n === n)) got.set(n, text);
  }
  said.push(...p.asks.map((q) => ({ ...q, part: p.title, answer: got.get(q.n) ?? '?' })));
}
// The answers go below the order. If above it goes on saying what the client has just denied, the builder finds two versions and may follow the old one: the order is put right line by line.
const RED = `The client has answered a sheet of questions about the order. You put the order right, so that it says one single thing about each matter. It comes to you with its lines numbered.

Go through it from the first line to the last, also the part of what the workshop decided:
- A line that says otherwise than an answer is written again with what the answer says, and the rest of the line as it was. If the answer says it whole, it is taken out.
- A condition, a limit, a step or a term that was the idea of the workshop or of your colleague is taken out when they have answered that they have no rule for it, that they do not know, or that it is not so. The same thing is often written in two or three lines: all of them.
- A line that puts on everybody what the client puts on some is written again with whom it binds and whom it does not.
- All the other lines are not mentioned.

Answer only with the lines that change, each one with its number and a colon and, after it, the word OUT or the whole new line. And at the end, one line that says NO RULE and a colon, with the numbers of the questions whose answer gives nothing at all: only that they have no rule or do not know. If a half of the answer says something, its number is not there. Nothing else.`;
let clean = { text: order, out: 0, again: 0 }; const none = new Set();
if (v.first) {
  const t = await say(`${ROLE}\n\n${RED}`, `# The order\n\n${byLines(order)}\n\n---\n\n# The answers of the client\n\n${said.map((q) => `${q.n}. ${q.text}\n   **${q.answer}**`).join('\n')}`);
  clean = redLine(order, t); for (const n of t.match(/^\W*NO RULE\W*:(.*)$/m)?.[1].match(/\d+/g) ?? []) none.add(Number(n));
}
const known = said.filter((x) => /[\p{L}\d]/u.test(x.answer) && !none.has(x.n));
const byPart = (list, bare) => parts.map((p) => ({ title: p.title, asks: list.filter((x) => x.part === p.title) })).filter((p) => p.asks.length)
  .map((p) => `### ${p.title}\n\n${p.asks.map((q) => (bare ? `- ${q.text}` : `- ${q.text}\n  **${q.answer}**`)).join('\n')}`).join('\n\n');
fs.writeFileSync(path.join(out, 'sheet.md'), `${byPart(said)}\n`);
fs.writeFileSync(path.join(out, 'order.md'), `${clean.text}

## What the client answered afterwards

Asked one by one before building, in their words. It is the last word: where it says something else than what is above, this counts.

${byPart(known)}

## What the client has ${v.first ? 'no rule for' : 'never thought about'}

They were asked this too, and had no ${v.first ? 'rule' : 'answer'}. Decide it in the way that lets people do more. If the order above asks for something that is in this list as a condition, a limit or a step, it was an idea of the workshop and not of the client: it is offered, and nobody is turned away for not meeting it.

${byPart(said.filter((x) => !known.includes(x)), !v.first) || '(nothing)'}

## Before refusing something that is not written here

A refusal that nobody asked for turns away a customer. Refuse what is written, and only to those of whom it is written: a limit for some people is not a limit for the others. Refuse also what is evident in any business like this one, what makes no sense (an amount below zero, a thing that does not exist), what would leave the accounts or the places wrong, and what one person must not see or do of another. For the rest, let it through.
`);
fs.writeFileSync(path.join(out, 'sheet.json'), JSON.stringify({ actions: actions.length, open: open.length, parts: parts.length, questions: said.length, answered: known.length, ...(v.first && { linesOut: clean.out, linesAgain: clean.again }), ...spent }, null, 2));
console.log(`${path.basename(out)}: ${actions.length} actions, ${open.length} open squares, ${said.length} questions in ${parts.length} parts, ${known.length} answered${v.first ? `, ${clean.out} lines out and ${clean.again} again` : ''}, $${spent.costUsd.toFixed(3)}`);
