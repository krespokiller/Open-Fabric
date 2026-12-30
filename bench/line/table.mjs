// What has to hold when things do not go as they should, as numbered promises like those of the order (promises.mjs). It is made from the order, before anybody looks at the application.
//   node table.mjs --order FILE --out FILE.json [--model haiku] [--max-cost-usd 0.3] [--from 501]
// A session that was asked to break the application looked where it wanted, and did not find any of the five faults that were known (E82). One that made the table by itself made few rows and left out what it believed was fine (E63).
// So a model only says what there is and answers each box, and this program makes the boxes: it crosses each thing with fixed words, which are those of two old trades (HAZOP for what goes by, STRIDE for who gets in), and asks again for each box without an answer.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { against, heapsOf, sentences } from './promises.mjs';
import { voice } from './voice.mjs';

export const KINDS = {
  MONEY: { most: 5, words: ['somebody says that it came, or that it was handed over, and it did not', 'it is another amount than what was owed or written, more or less', 'it comes twice, or two people write it down at the same time', 'it goes back after it had been counted', 'it belongs to somebody else, or nobody can tell whose it is', 'it comes when that was already paid, closed or cancelled', 'it is changed by another way than the one that has permission for it'] },
  DOOR: { most: 5, words: ['somebody gets in, or is taken, as another person', 'somebody gives themselves, or another, more than what is theirs', 'somebody goes on using it after they have lost the right', 'somebody reaches by it what is of another business, branch or house'] },
  OUTSIDE: { most: 4, words: ['it comes from somebody who is not who they say', 'it comes twice, or in another order', 'it speaks of something that is not known here', 'it can be about more than one thing', 'it says the opposite of what it said before', 'it comes in another form, unit or words than expected'] },
  DECISION: { most: 5, words: ['it is taken without everything that it needs to be valid', 'somebody without the right takes it', 'it is taken or changed when that was already closed', 'afterwards somebody asks who did it, when, and what there was before'] },
  DONE: { most: 14, words: ['each person who may do it finds it and can, also the ones that the order names only once; and each one who may not is told no'] },
};
const plain = (t) => t.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim();

/** `KIND | name | the people`, each name once and no more than what fits in each kind. */
export function thingsOf(text) {
  const got = Object.fromEntries(Object.keys(KINDS).map((k) => [k, new Map()]));
  for (const l of text.split('\n')) {
    const [kind, ...rest] = l.replace(/^\s*(?:[-*]|\d+[.)])\s*/, '').replace(/\*/g, '').split('|').map((x) => x.trim()), k = kind?.toUpperCase(), name = rest.filter(Boolean).join(', ').replace(/[.:]$/, '');
    if (got[k] && name && !got[k].has(plain(name)) && got[k].size < KINDS[k].most) got[k].set(plain(name), name);
  }
  return Object.entries(got).flatMap(([kind, m]) => [...m.values()].map((name) => ({ kind, name })));
}
/** The boxes, with their number: each thing by each word of its kind. */
export const boxesOf = (things) => things.flatMap((t) => KINDS[t.kind].words.map((word) => ({ ...t, word }))).map((b, i) => ({ box: i + 1, ...b }));
/** `box -> { who, does, sees }`, `{ same }` or `{ nothing }`. */
export const readBoxes = (text, numbers) => new Map(text.split('\n').flatMap((l) => {
  const p = l.replace(/^\s*[-*]?\s*\|?\s*/, '').split('|').map((x) => x.trim()), n = Number(p[0].match(/^\W*(\d+)\W*$/)?.[1]); if (!numbers.includes(n)) return [];
  const same = p.slice(1).join(' ').match(/^\W*same as\W*(\d+)/i)?.[1]; if (same && Number(same) !== n) return [[n, { same: Number(same) }]];
  if (/^\W*nothing\b/i.test(p[1] ?? '')) return [[n, { nothing: p[2] || p[1].replace(/^\W*nothing\W*/i, '') }]];
  return p[1] && p[2] && p[3] ? [[n, { who: p[1], does: p[2], sees: p[3] }]] : [];
}));
/** What stays gets the numbers of promises. */
export function promisesOf(boxes, said, from) {
  return boxes.filter((b) => said.get(b.box)?.who).map((b, i) => { const { who, does, sees } = said.get(b.box); return { n: from + i, line: 0, who, does, sees, of: `${b.kind} · ${b.name} · ${b.word}` }; });
}

const THINGS = `You work in a workshop that makes applications for businesses. From the order of a client you write down what there is in it, so that afterwards somebody goes through each thing thinking of what happens when it does not go as it should. One line for each thing, with its kind and a bar, in the words of the order:

MONEY | each money that is received, paid, owed, handed over, given back or carried, one by one (what a person says that they paid and what a bank says that arrived are of the same money)
DOOR | each way to get in, and each way to give somebody a place, a role or a permission, or to act for another person
OUTSIDE | each message, notice, answer or file that comes in from another system or by somebody who does not get into the application
DECISION | each decision, approval, closing or result that has an effect on others
DONE | each thing that is done or looked at in the application by somebody, with the people who may, all of them, also the ones that the order names somewhere else, and the ones that live in it without being named there

At most ${Object.entries(KINDS).map(([k, x]) => `${x.most} ${k}`).join(', ')}: first those that would do most harm. Write nothing else.`;

const BOXES = `You work in a workshop that makes applications for businesses. The order of a client is below, and then some boxes: something of that business and one way in which it does not go as it should. What the order says in so many words is already going to be tried by others. You look for what nobody has said and would cost dear: money that is lost or counted wrong, somebody who gets in as another or does what is another's, something that is taken as good and is not.

For each box think of the ways in which it could happen in this business: by mistake, in a hurry, or by somebody who wants to gain by it, and also by a part of the application that is there for something else (a change where a confirmation was needed, a list that lets one write what one should not, a permission that was given for one thing and is used for another). Choose the one that would be missed most easily, and write what has to hold:

number of the box | who | what they do or what happens to them: one concrete case that somebody can carry out, in one or two sentences | how it has to end, for them and for whoever would have lost, with its figures, in one or two sentences

- **The last part is what will be built, to the letter.** It says how it ends when the application does it well ("it counts once, and the fee is still owed"), and never the harm that there would be if it did not.
- Say what is true and not how it is written on the screen: no texts of the application, no buttons, no colours.
- What the order says is worth more than anything. Where it says nothing, write only what the owner of any business like this one would take for granted: no new limits, terms, steps, records or requirements. If an honest owner could want it otherwise, it is nothing.
- Let people do things. What nobody knows how to settle is not refused nor lost: it stays in sight of whoever can settle it.
- Write in the language of the order, without titles inside the parts.
- If what has to be tried and seen is the same as in another box: number | same as | the other number
- If the order already says it in so many words, if it cannot happen here, or if nobody would lose anything: number | nothing | why, in a few words

Every number gets an answer, from the first to the last, and nothing else is written.`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { order: { type: 'string' }, out: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '0.3' }, from: { type: 'string', default: '501' } } });
  if (!v.order || !v.out) { console.error('usage: node table.mjs --order FILE --out FILE.json'); process.exit(2); }
  const { say, spent } = voice(v.model, Number(v['max-cost-usd'])), order = fs.readFileSync(v.order, 'utf8');
  let things = []; for (let n = 0; n < 3 && !(['MONEY', 'DONE'].every((k) => things.some((t) => t.kind === k))); n++) things = thingsOf(await say(THINGS, order));
  if (!things.length) throw new Error('nobody has said what there is in the order');
  const boxes = boxesOf(things), said = new Map(); let left = boxes;
  for (let n = 0; n < 3 && left.length; n++) {
    // Each heap has whole things in it, so that what is the same in two words of one thing is seen.
    for (const h of heapsOf(left, 35)) for (const [k, x] of readBoxes(await say(BOXES, `# The order\n\n${order}\n\n# The boxes\n\n${h.map((b) => `${b.box}. ${b.kind}: ${b.name}. In this case: ${b.word}`).join('\n')}`), h.map((b) => b.box))) said.set(k, x);
    left = left.filter((b) => !said.has(b.box));
  }
  // What nobody has said cannot be the opposite of what somebody said further on.
  const { promises, changed } = await against({ order: sentences(order), promises: promisesOf(boxes, said, Number(v.from)) }, say), count = (k) => [...said.values()].filter((x) => k in x).length;
  fs.mkdirSync(path.dirname(path.resolve(v.out)), { recursive: true });
  fs.writeFileSync(v.out, JSON.stringify({ order: sentences(order), promises, changed, boxes: boxes.map((b) => ({ ...b, said: said.get(b.box) ?? null })) }, null, 1));
  console.log(`${things.length} things, ${boxes.length} boxes: ${promises.length} to try, ${count('same')} the same as another, ${count('nothing')} nothing, ${left.length} without an answer, ${changed.length} that the order did not hold, $${spent.costUsd.toFixed(3)}`);
}
