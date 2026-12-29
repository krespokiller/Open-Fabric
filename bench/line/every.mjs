// After the sheet: four questions that are the same in every business, asked once for each list, each thing and each step that it has. One single thing in each question.
//   node every.mjs --order FILE --talk DIR --client FILE --out DIR [--annex FILE] [--model haiku] [--client-model haiku] [--max-cost-usd 0.2] [--remember]
// Two thirds of what the line loses is lost in asking (E75). E69 asked these things in four long questions and they were answered badly, they took the place of others in the sheet, and a "no rule" took good rules out of the order.
// So a model only makes the list of what there is, this program writes the questions, they are apart from the sheet, and what has no answer changes nothing.
// --drafts DIR --many N   the control of E76: in their place, N questions by lot from the ones that the sheet of DIR drafted and left out.
// Leaves OUT/names.txt, OUT/every.md (questions and answers), OUT/order.md (the order with what they answered) and OUT/every.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { readAnswers } from './marks.mjs';
import { clientOf, LEFT, remember, voices } from './voice.mjs';

const KINDS = {
  LIST: { title: 'What is looked at', most: 10, asks: (what) => [`${what}: what goes first, and what goes last?`, `${what}: what does not appear in it?`, `${what}: who must not see something that is in it, and what?`] },
  OPEN: { title: 'What can be left waiting', most: 10, asks: (name) => [`${name}: how many at the same time, without the first one being over?`] },
  DATE: { title: 'Days and hours that are written down', most: 10, asks: (what) => [`${what}: can it be written with a day or an hour that has already gone by? How far back?`] },
  STEP: { title: 'What has to come before', most: 16, asks: (what) => [`${what}: what has to have happened before, or how do things have to be, for it to be possible?`] },
};
const plain = (t) => t.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim();

/** What the model listed, `KIND | name`, as parts with their questions numbered. Each name once in each kind, and no more than what fits. A model puts more bars than it was told, or fewer: what is between them is all name. */
export function questions(text) {
  const got = Object.fromEntries(Object.keys(KINDS).map((k) => [k, new Map()]));
  for (const l of text.split('\n')) {
    const [kind, ...names] = l.replace(/^\s*(?:[-*]|\d+[.)])\s*/, '').replace(/\*/g, '').split('|').map((x) => x.trim().replace(/[.:]$/, '')), k = got[kind?.toUpperCase()], name = names.filter(Boolean).join(', '), key = plain(name);
    if (k && key && !k.has(key) && k.size < KINDS[kind.toUpperCase()].most) k.set(key, name);
  }
  let n = 0;
  return Object.entries(KINDS).map(([k, { title, asks }]) => ({ title, asks: [...got[k].values()].flatMap((name) => asks(name)).map((q) => ({ n: n += 1, text: q[0].toUpperCase() + q.slice(1) })) })).filter((p) => p.asks.length);
}

/** N of the questions that a sheet drafted and left out, by lot, always the same ones for the same sheet. */
export function drafted(squares, sheet, many) {
  const there = plain(sheet), all = [...new Set(squares.split('\n').map((l) => l.match(/\bASK\b\W*(.+)$/)?.[1].replace(/\*+$/, '').trim()).filter(Boolean))].filter((q) => !there.includes(plain(q)));
  let seed = 76; const lot = all.map((q) => { seed = (seed * 48271) % 2147483647; return [seed, q]; }).sort((a, b) => a[0] - b[0]).slice(0, many);
  return lot.length ? [{ title: 'Some more things', asks: lot.map(([, text], i) => ({ n: i + 1, text })) }] : [];
}

const HEAD = '## Before refusing something that is not written here', LAW = '## Whom a refusal binds';
/** The order with what they answered, before the part that says how to refuse. What has no answer is not there: it changes nothing of what the order says. */
export function withEvery(order, parts, answers) {
  const known = parts.map((p) => ({ ...p, asks: p.asks.filter((q) => /[\p{L}\d]/u.test(answers.get(q.n) ?? '')) })).filter((p) => p.asks.length);
  const text = `## Lists, limits, days and steps, one by one\n\nThe client answered this last, in their words. It counts over what is above only where it speaks of the same thing and says otherwise. It never takes out of a list, nor out of what an answer of the server carries, something that the technical part says is there: that one was settled with all of it in sight.\n\n${known.map((p) => `### ${p.title}\n\n${p.asks.map((q) => `- ${q.text}\n  **${answers.get(q.n)}**`).join('\n')}`).join('\n\n')}`;
  const at = [HEAD, LAW].map((h) => order.indexOf(h)).find((i) => i >= 0) ?? order.length;
  return { known: known.reduce((a, p) => a + p.asks.length, 0), order: known.length ? `${order.slice(0, at).trimEnd()}\n\n${text}\n\n${order.slice(at)}`.trimEnd() + '\n' : order };
}

const NAMES = `You work in a workshop that makes software for businesses. A colleague has talked with a client and has written the order. You make the list of what this business has, so that the client can be asked the same about each thing. You ask nothing and decide nothing.

Go through the order from the first line to the last, and the technical part too, and write one line for each, with bars:

LIST | each list, balance, agenda, queue or summary that somebody looks at, and who looks at it. ${KINDS.LIST.most} at most
OPEN | who, and each thing that the same person or the same place can ask for, book, open, borrow or leave waiting, and that is over later. ${KINDS.OPEN.most} at most
DATE | each thing that is written down with a day or an hour chosen by who writes it. ${KINDS.DATE.most} at most
STEP | each thing that somebody does and that changes something: who does it and what. ${KINDS.STEP.most} at most, first those that touch money, a promise to somebody, or that cannot be taken back

Each name in the everyday words of the client and in their language, of 12 words at most, so that it is understood alone. Do not write in it any limit nor any order of a list. Nothing else.`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { order: { type: 'string' }, talk: { type: 'string' }, client: { type: 'string' }, out: { type: 'string' }, annex: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'client-model': { type: 'string' }, 'max-cost-usd': { type: 'string', default: '0.2' }, remember: { type: 'boolean', default: false }, drafts: { type: 'string' }, many: { type: 'string', default: '60' } } });
  const out = path.resolve(v.out), read = (f) => fs.readFileSync(f, 'utf8').trim();
  if (fs.existsSync(out)) { console.error(`${out} exists`); process.exit(2); }
  const { say, answer, spent } = voices(v.model, v['client-model'], Number(v['max-cost-usd'])), order = read(v.order), talk = read(path.join(v.talk, 'talk.md'));
  let names = '', parts = [];
  if (v.drafts) parts = drafted(read(path.join(v.drafts, 'squares.md')), read(path.join(v.drafts, 'questions.md')), Number(v.many));
  else for (let n = 0; n < 3 && parts.length < 3; n++) { names = await say(NAMES, `# The order\n\n${order}${v.annex ? `\n\n---\n\n# The technical part, already settled\n\n${read(v.annex)}` : ''}`); parts = questions(names); }
  if (parts.length < (v.drafts ? 1 : 3)) throw new Error('no list of what there is came');
  const numbered = (asks) => asks.map((q) => `${q.n}. ${q.text}`).join('\n'), client = read(v.client), answers = new Map();
  const WHO = `${clientOf(client)}\n\n---\n\nBefore they build your application they ask you a few short things about each part of it. You answer each one from what you know of your business: its number, a colon, and the answer in 25 words at most, with its figure and its exception if there is one. When a question supposes something that is not so in your business, say how it is. If you have never thought about it, a question mark. Nothing else.`;
  for (const p of parts) for (let i = 0; i < p.asks.length; i += 10) { // ten at a time: with more, some are skipped
    const some = p.asks.slice(i, i + 10);
    // The second time without the talk: there are clients that go on with it and never see the sheet.
    for (let turn = 0; turn < 4 && some.some((q) => !answers.has(q.n)); turn++) {
      const left = some.filter((q) => !answers.has(q.n)), t = await answer(WHO, `${turn ? '' : `# What you talked about before\n\n${talk}\n\n---\n\n`}# ${p.title}\n\n${numbered(left)}\n\n---\n\n${turn ? '' : 'That talk is over. '}Now you fill in this sheet: ${left.length} lines, one for each question, from "${left[0].n}: " to "${left.at(-1).n}: ". Nothing else.`);
      if (LEFT.test(t)) continue;
      const told = v.remember ? await remember(answer, client, `Short questions. Each answer has its number, 25 words at most, and is a question mark when they have never thought about it.\n\n${numbered(left)}`, t) : t;
      for (const [n, text] of readAnswers(told)) if (left.some((q) => q.n === n)) answers.set(n, text);
    }
  }
  const all = parts.flatMap((p) => p.asks); // a client that goes on with the talk and does not see the sheet looks like one who has no rule for anything
  if (all.filter((q) => !answers.has(q.n)).length > all.length / 5) throw new Error(`${all.filter((q) => !answers.has(q.n)).length} of ${all.length} questions came back without any answer`);
  fs.mkdirSync(out, { recursive: true });
  const done = withEvery(order, parts, answers);
  fs.writeFileSync(path.join(out, 'names.txt'), `${names}\n`);
  fs.writeFileSync(path.join(out, 'every.md'), `${parts.map((p) => `## ${p.title}\n\n${p.asks.map((q) => `${q.n}. ${q.text}\n   **${answers.get(q.n) ?? '(no answer)'}**`).join('\n')}`).join('\n\n')}\n`);
  fs.writeFileSync(path.join(out, 'order.md'), done.order);
  const count = { questions: all.length, known: done.known, silent: all.filter((q) => !answers.has(q.n)).length };
  fs.writeFileSync(path.join(out, 'every.json'), JSON.stringify({ ...count, ...spent }, null, 2));
  console.log(`${path.basename(out)}: ${count.questions} questions, ${count.known} answered, ${count.silent} without any answer, $${spent.costUsd.toFixed(3)}`);
}
