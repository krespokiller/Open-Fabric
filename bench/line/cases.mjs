// After the talk and the sheet, before anybody builds: every refusal of the order is read back to the client as a case, with somebody who is turned away
// and somebody close who is not. What the client does not recognise as a rule of theirs is taken out, whoever put it there.
//   node cases.mjs --order FILE --talk DIR --client FILE --out DIR [--model haiku] [--most 40] [--max-cost-usd 0.3] [--remember]
// Leaves OUT/questions.md, OUT/cases.md (cases and answers), OUT/order.md (the order, with what was confirmed and what was taken out) and OUT/cases.json.
// A person can take the place of the client: it is only text that comes and goes.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { readAnswers, readSheet, sortCase } from './marks.mjs';
import { clientOf, LEFT, remember, voice } from './voice.mjs';

const { values: v } = parseArgs({ options: { order: { type: 'string' }, talk: { type: 'string' }, client: { type: 'string' }, out: { type: 'string' }, model: { type: 'string', default: 'haiku' }, most: { type: 'string', default: '40' }, 'max-cost-usd': { type: 'string', default: '0.3' }, remember: { type: 'boolean', default: false } } });
const out = path.resolve(v.out), read = (f) => fs.readFileSync(f, 'utf8').trim(), MOST = Number(v.most);
if (fs.existsSync(out)) { console.error(`${out} exists`); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const talk = read(path.join(v.talk, 'talk.md'));
// The paragraph on what to refuse is for the builder and has no rule of the business.
const order = read(v.order).split('\n## Before refusing something that is not written here')[0].trim();
const { say, spent } = voice(v.model, Number(v['max-cost-usd']));

const ROLE = 'You work in a workshop that makes software for businesses. A colleague has talked with a client and has written the order. Tomorrow somebody builds it without being able to ask anything. Each refusal of the order turns away a real person, and some of them are there only because somebody of the workshop had the idea, or because the client answered in a hurry.';
const FORM = `Write only the cases: parts with a title that begins with two hash signs and, below, one case in each line that begins with a hyphen. Between 4 and 10 cases in each part, by subject.`;
const CASES = `Look for everything for which the software would tell somebody no: each condition, each limit, each last hour, each step that has to come before, each thing that only some may do or see, each amount at most or at least.

Write each one as a case, of 45 words at most, in three pieces:
- who it is, what they want to do and in which situation they are, with a figure where the rule has one, exactly where the no begins;
- "They are told no";
- who is just on the other side and does get it: the same person a little before the limit, or somebody else to whom this does not apply.

For example, for somebody who lends bicycles: "A member who has two bicycles out asks for a third one. They are told no. With one out, they get it, and somebody of the shop can take out as many as they like."

One no in each case. If the order says it for some people, write in the case for whom, and do not stretch it to others. The same no is written once. Do not write what is evident in any business: a thing that does not exist, an amount below zero, a wrong password, looking into the account of another person.`;
let parts = [];
for (let n = 0; n < 3 && !parts.length; n++) parts = readSheet(await say(`${ROLE}\n\n${CASES}\n\n${MOST} cases at most. If there are more, keep the ones that would turn away most people if they were wrong.`, `# The order\n\n${order}\n\n---\n\n${FORM}`), MOST);
if (!parts.length) throw new Error('no cases came');
const numbered = (asks) => asks.map((q) => `${q.n}. ${q.text}`).join('\n');
fs.writeFileSync(path.join(out, 'questions.md'), `${parts.map((p) => `## ${p.title}\n\n${numbered(p.asks)}`).join('\n\n')}\n`);

const who = `${clientOf(read(v.client))}

---

Before they build your application they read you some cases in which it would turn somebody away. For each one, think whether in your business, today, that person goes away without it. Answer with its number, a colon and one of these two words:
- AWAY: that person goes away without it, because it is a rule that you already have. If the case has something that is not exact, for whom it is or a figure, add how it is in 25 words at most.
- LET: that person gets it. Also when you do not have that rule, even if it sounds sensible or you said yes to something like it when they asked you: do not make up a rule for the occasion. If there is another condition that you do have, add it in 25 words at most.
Nothing else.`;
const said = [];
for (const p of parts) {
  const got = new Map();
  for (let turn = 0; turn < 4 && got.size < p.asks.length; turn++) {
    const left = p.asks.filter((q) => !got.has(q.n));
    const t = await say(who, `# What you talked about before\n\n${talk}\n\n---\n\n# The cases\n\n## ${p.title}\n\n${numbered(left)}\n\n---\n\nAnswer each one: its number, a colon, and AWAY or LET. Nothing else.`);
    if (LEFT.test(t)) continue;
    const told = v.remember ? await remember(say, read(v.client), `Cases in which their application would turn somebody away. Each answer has its number and AWAY (it is a rule that they already have) or LET (that person gets it, or they have no such rule), and something more only if the case is not exact.\n\n${numbered(left)}`, t) : t;
    for (const [n, text] of readAnswers(told)) if (left.some((q) => q.n === n) && sortCase(text)) got.set(n, text);
  }
  said.push(...p.asks.map((q) => ({ ...q, part: p.title, answer: got.get(q.n) ?? '', kind: sortCase(got.get(q.n) ?? '') ?? 'unanswered' })));
}
const of = (kind) => said.filter((x) => x.kind === kind);
// The word alone says nothing that the title does not; what the client added to it does.
const lines = (list) => list.map((q) => { const more = q.answer.replace(/^\W*\p{L}+\W*/u, ''); return `- ${q.text}${/[\p{L}\d]/u.test(more) ? `\n  In the words of the client: **${more.replace(/\*+$/, '')}**` : ''}`; }).join('\n') || '(nothing)';
fs.writeFileSync(path.join(out, 'cases.md'), `${parts.map((p) => `## ${p.title}\n\n${said.filter((x) => x.part === p.title).map((q) => `${q.n}. ${q.text}\n   **${q.answer || '(no answer)'}**`).join('\n')}`).join('\n\n')}\n`);
fs.writeFileSync(path.join(out, 'order.md'), `${order}

## Whom the software turns away, case by case

These cases were read to the client before building. What is here is the last word, over everything above.

### They are told no

${lines(of('away'))}

### They get it

The client does not have these rules, even if something above asks for them. The person of each case gets what they want.

${lines(of('let'))}

## Before refusing something

A refusal that nobody asked for turns away a customer. Refuse what is written, and only to those of whom it is written: a limit for some people is not a limit for the others. Refuse also what makes no sense (an amount below zero, a thing that does not exist), what would leave the accounts or the places wrong, and what one person must not see or do of another. For the rest, let it through.
`);
const count = Object.fromEntries(['away', 'let', 'unanswered'].map((k) => [k, of(k).length]));
fs.writeFileSync(path.join(out, 'cases.json'), JSON.stringify({ cases: said.length, ...count, ...spent }, null, 2));
console.log(`${path.basename(out)}: ${said.length} cases, ${count.away} away, ${count.let} let, ${count.unanswered} unanswered, $${spent.costUsd.toFixed(3)}`);
