// What the order promises, one by one and with a number, so that nobody can say that it is done without having done it.
//   node promises.mjs --order FILE --out FILE.json [--model haiku] [--max-cost-usd 0.3]                          the list
//   node promises.mjs --judge DIR --list FILE.json --out FILE.json [--model haiku] [--max-cost-usd 0.4]          somebody who has not built it looks at each proof
// Two stations were already told to go through the order sentence by sentence. Nobody saw whether they did: of 110 promises of the first large application, 65 worked, and the gate was open.
// So each promise has a file that does it on the screens (proofs.mjs), the gate runs them all, and another model that only knows the promise looks at the proof and its pictures.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { voice } from './voice.mjs';

// What is not of the business: how to decide what is not written, and what nobody had an answer for.
const NOT_PROMISES = /^## (Before refusing|Whom a refusal binds|What the client has never|Refusals that are born off)/;
/** The order cut in sentences with a number. A line that is moved in goes with the one before: a question and its answer are one thing. */
export function sentences(order) {
  const all = []; let part = '', out = false;
  for (const l of order.split('\n')) {
    if (/^#/.test(l)) { if (/^## /.test(l)) out = NOT_PROMISES.test(l); part = l.replace(/^#+\s*/, ''); continue; }
    if (out || !l.trim()) continue;
    if (/^\s/.test(l) && all.length && all.at(-1).part === part) all.at(-1).text += ` ${l.trim()}`; else all.push({ part, text: l.trim() });
  }
  return all.map((x, i) => ({ line: i + 1, ...x }));
}
/** `{ line, who, does, sees }` for each promise, and which lines nobody answered for. */
export function readPromises(text, lines) {
  const found = [], said = new Set();
  for (const l of text.split('\n')) {
    const parts = l.replace(/^\s*[-*]?\s*\|?\s*/, '').split('|').map((x) => x.trim()), n = Number(parts[0].match(/^\W*(\d+)\W*$/)?.[1]); if (!lines.some((x) => x.line === n)) continue;
    if (/^\W*(nothing|nada)\W*$/i.test(parts[1] ?? '')) { said.add(n); continue; }
    if (parts.length < 4 || !parts[1] || !parts[2] || !parts[3]) continue;
    said.add(n); found.push({ line: n, who: parts[1], does: parts[2], sees: parts[3] });
  }
  return { found, missing: lines.filter((x) => !said.has(x.line)) };
}
export const heapsOf = (list, most = 10) => Array.from({ length: Math.ceil(list.length / most) }, (_, i) => list.slice(i * most, (i + 1) * most));
/** What a session is given. `why` is what was seen in a proof that was not taken. */
export const written = (list, order) => `# What was promised\n\nEach one with its number, and the words of the order where it comes from.\n\n${list.map((p) => `## ${p.n}\n\n**${p.who}**: ${p.does}\n\nThen: ${p.sees}\n\n> ${order.find((x) => x.line === p.line)?.text ?? ''}${p.why ? `\n\n**There was a proof, and it was not taken:** ${p.why}` : ''}`).join('\n\n')}\n`;
/** The numbers that the session itself says that cannot be done, with its reason. */
export const leftOf = (text) => new Map([...text.matchAll(/^\W*(\d+)\W+left:\s*(.*\S)/gim)].map((m) => [Number(m[1]), m[2]]));
/** `n -> { kept, why }` */
export const readVerdicts = (text, numbers) => new Map(text.split('\n').flatMap((l) => { const m = l.match(/^\W*(\d+)\W*\|\W*(KEPT|NOT)\b\W*\|?\s*(.*)$/i); return m && numbers.includes(Number(m[1])) ? [[Number(m[1]), { kept: /kept/i.test(m[2]), why: m[3].trim() }]] : []; }));

const LIST = `You work in a workshop that makes applications for businesses. The order of a client comes to you cut in sentences, each with its number. Before the application is given to them, somebody will sit down with a phone and try, one by one, everything that it promises. You write what they have to try.

For each sentence, one line for each thing that somebody has to be able to do or to see, with four parts and a bar between them:

number of the sentence | who: the kind of person, with the words of the order | what they do, as somebody would say it who has the phone in their hand | what they or somebody else sees then, that shows that it was kept, with its figures

- What two people notice (one does it and the other finds out) is one line, and the last part says what the other one sees.
- A limit, or something that somebody must not do or see, is tried too: they try it, and are told no with the reason.
- What happens by itself, because its time comes or because another system says so, is tried too: the first part is who notices.
- One line has one thing. "Can create, change and cancel" are three.
- What would be shown by the same steps and the same result as another line is not written twice: put it only at the first sentence, and at the other write nothing.
- Do not add what the order does not say.

A sentence that only explains, or that is wholly in others: its number | nothing

Every number gets an answer, from the first to the last, and nothing else is written.`;

const JUDGE = `An application was ordered with a list of promises. For each one, whoever built it left a proof: a file NUMBER.mjs that does it on the screens of a phone as that person, and its pictures: NUMBER-seen-1.png, NUMBER-seen-2.png are of the moments that the proof points at with seen(), in that order, and NUMBER-1.png, NUMBER-2.png of what was left on the screen at the end. You did not build it. You say whether the client would take each one as kept. Open with Read the file and the pictures of each number, and read every word that is in them.

A promise is kept only if both hold:
- (files that begin with _ or have a name are helpers of the proofs: read them too) the person does it by themselves, with what is on the screen (as() gives a phone in which that person has already gone in, and that is right unless the promise is about going in): they open, press, choose and write. A file that calls an address of the server, changes the database or runs something in the page in place of what the person has to do does not count. Only what in real life comes from another system (a bank, WhatsApp, the clock) may come through outside();
- the picture shows the result that was promised, and not only that a button was pressed: the figure, the name, the state, the other person finding out. If what is seen is of somebody else, of another moment, says something else, or could be there without having done it, it is not kept.

One line for each number, and nothing else:
number | KEPT
number | NOT | what is missing or wrong, in one sentence, so that somebody can put it right`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { order: { type: 'string' }, judge: { type: 'string' }, list: { type: 'string' }, out: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '0.4' } } });
  if (!v.out || (!v.order && !(v.judge && v.list))) { console.error('usage: node promises.mjs --order FILE --out FILE | --judge DIR --list FILE --out FILE'); process.exit(2); }
  if (v.order) {
    const { say, spent } = voice(v.model, Number(v['max-cost-usd'])), lines = sentences(fs.readFileSync(v.order, 'utf8')), list = []; let left = lines;
    for (let n = 0; n < 3 && left.length; n++) {
      const some = left.slice(0, 1e9), got = [];
      for (let i = 0; i < some.length; i += 40) got.push(readPromises(await say(LIST, some.slice(i, i + 40).map((x) => `${x.line}. [${x.part}] ${x.text}`).join('\n')), some.slice(i, i + 40)));
      list.push(...got.flatMap((g) => g.found)); left = got.flatMap((g) => g.missing);
    }
    if (left.length > lines.length / 10) throw new Error(`no answer for ${left.length} of ${lines.length} sentences`);
    list.sort((a, b) => a.line - b.line);
    fs.writeFileSync(v.out, JSON.stringify({ order: lines, promises: list.map((p, i) => ({ n: i + 1, ...p })) }, null, 1));
    console.log(`${lines.length} sentences, ${list.length} promises, ${left.length} without an answer, $${spent.costUsd.toFixed(3)}`);
  } else {
    const dir = path.resolve(v.judge), { say, spent } = voice(v.model, Number(v['max-cost-usd']), { folder: dir }), all = JSON.parse(fs.readFileSync(v.list, 'utf8')), verdicts = new Map(), heaps = heapsOf(all, 5);
    const one = async (heap) => {
      let left = heap;
      for (let n = 0; n < 3 && left.length; n++) {
        const got = readVerdicts(await say(JUDGE, left.map((p) => `${p.n}. ${p.who}: ${p.does}. Then: ${p.sees}. Pictures: ${p.pictures.join(', ') || 'none'}`).join('\n')), left.map((p) => p.n));
        for (const [k, x] of got) verdicts.set(k, x); left = left.filter((p) => !verdicts.has(p.n));
      }
      for (const p of left) verdicts.set(p.n, { kept: false, why: 'nobody answered for it' });
    };
    await Promise.all([0, 1, 2].map(async () => { while (heaps.length) await one(heaps.shift()); }));
    fs.writeFileSync(v.out, JSON.stringify([...verdicts].sort((a, b) => a[0] - b[0]).map(([n, x]) => ({ n, ...x })), null, 1));
    console.log(`${verdicts.size} proofs, ${[...verdicts.values()].filter((x) => x.kept).length} kept, $${spent.costUsd.toFixed(3)}`);
  }
}
