// What the order promises, one by one and with a number, so that nobody can say that it is done without having done it.
//   node promises.mjs --order FILE --out FILE.json [--model haiku] [--max-cost-usd 0.3]                          the list
//   node promises.mjs --against FILE.json --out FILE.json [--model haiku] [--max-cost-usd 0.2]                    the list read again against the whole order (the first one ends with it)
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
/** `n -> null` if the order holds it, `{ line, who, does, sees }` if another sentence of the order says otherwise. Nothing can be taken out: the first time that it could, it took out a good one and pointed at a sentence of something else. */
export const readAgainst = (text, numbers, lines) => new Map(text.split('\n').flatMap((l) => {
  const p = l.replace(/^\s*\|?\s*/, '').split('|').map((x) => x.trim()), n = Number(p[0].match(/^\W*(\d+)\W*$/)?.[1]); if (!numbers.includes(n)) return [];
  if (/^\W*OK\W*$/i.test(p[1] ?? '')) return [[n, null]];
  const line = Number(p[2]?.match(/\d+/)?.[0]); if (!lines.some((x) => x.line === line)) return [];
  return /^\W*FIX\W*$/i.test(p[1]) && p[3] && p[4] && p[5] ? [[n, { line, who: p[3], does: p[4], sees: p[5] }]] : [];
}));
export const heapsOf = (list, most = 10) => Array.from({ length: Math.ceil(list.length / most) }, (_, i) => list.slice(i * most, (i + 1) * most));
/** What a session is given. `why` is what was seen in a proof that was not taken, and `undone` what somebody wrote who left it. */
export const written = (list, order) => `# What was promised\n\nEach one with its number, and the words of the order where it comes from.\n\n${list.map((p) => `## ${p.n}\n\n**${p.who}**: ${p.does}\n\nThen: ${p.sees}\n\n> ${order.find((x) => x.line === p.line)?.text ?? p.of ?? ''}${p.why ? `\n\n**There was a proof, and it was not taken:** ${p.why}` : ''}${p.undone ? `\n\n**Somebody left it undone, and what they wrote is not a reason:** ${p.undone}` : ''}`).join('\n\n')}\n`;
/** What comes back is not left any more: with the old line still there, the gate would take it again without anybody having done it. */
export const takeBack = (text, numbers) => text.replace(/^(\W*(\d+)\W+)left:/gim, (all, before, n) => (numbers.includes(Number(n)) ? `${before}came back:` : all));
/** The numbers that the session itself says that cannot be done, with its reason. */
export const leftOf = (text) => new Map([...text.matchAll(/^\W*(\d+)\W+left:\s*(.*\S)/gim)].map((m) => [Number(m[1]), m[2]]));
/** `n -> { kept, why }` */
export const readVerdicts = (text, numbers) => new Map(text.split('\n').flatMap((l) => { const m = l.match(/^\W*(\d+)\W*\|\W*(KEPT|NOT)\b\W*\|?\s*(.*)$/i); return m && numbers.includes(Number(m[1])) ? [[Number(m[1]), { kept: /kept/i.test(m[2]), why: m[3].trim() }]] : []; }));

/** `n -> 'outside' | 'order' | 'work'`: what a reason for leaving a promise is worth. What nobody answered for is work. */
export const readReasons = (text, numbers) => new Map(numbers.map((n) => [n, text.split('\n').map((l) => l.match(/^\W*(\d+)\W+(outside|order|work)\b/i)).find((m) => Number(m?.[1]) === n)?.[2].toLowerCase() ?? 'work']));
const REASONS = `An application is being made. Whoever makes it was given a list of promises, each with its number, to try each one, build what was missing and leave a proof. Some they left undone, and wrote why. You say what each reason is worth.

They had there, to try with: a company that sends SMS and WhatsApp and shows what was sent, two payment providers that charge and send signed notices (paid, refused, returned, repeated, false), with the secret that signs them, and a database of their own where they can put any other business, person or past day. A reason that says that one of these was not there is wrong, and it is work. What they did not have: a real model of artificial intelligence, a real account in a bank or in any other company, and another machine.

One line for each number, and nothing else:
number | outside | if what is missing is something that they did not have, and it cannot be imitated with what they had
number | order | if they say that the order asks for something else, or that it is a decision that only the owner can take and that the order has not taken
number | work | anything else: it was not built, it was not tried, it is built and has no proof, it takes long, a person or a business was missing in the data. If a reason has two parts and one is work, it is work`;
export async function reasonsOf(say, left) { return readReasons(await say(REASONS, left.map((p) => `${p.n}. The promise: ${p.who}: ${p.does} Then: ${p.sees}\n   Why it was left: ${p.why}`).join('\n')), left.map((p) => p.n)); }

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

const AGAINST = `The order of a client was cut in numbered sentences, and somebody wrote from it, reading a few sentences at a time, a list of what the finished application has to do. People will build whatever the list says, and will change what already works if the list says otherwise. So before it is given to them you read each one against the whole order: a sentence at the beginning may have been explained, limited or changed by an answer of the client much further on, and whoever wrote the list did not have it in sight.

For each one look for every sentence of the order that speaks of the same thing. If the order and it can both be true, it stays, also when the order does not say all of it. If somebody who keeps the order to the letter would make it come out false, it is corrected with what the order says; where two sentences of the order do not agree, the answer of the client to a question about that very case is worth more than the general sentence.

One line for each number, from the first to the last, and nothing else:
number | OK
number | FIX | the number of the sentence that says otherwise | who | what they do | what is seen then`;

/** The list read against the whole order. What nobody answers for stays as it was, and is said. */
export async function against({ order, promises }, say) {
  const all = order.map((x) => `${x.line}. [${x.part}] ${x.text}`).join('\n'), said = new Map(); let left = promises;
  for (let k = 0; k < 3 && left.length; k++) {
    for (const h of heapsOf(left, 60)) for (const [n, x] of readAgainst(await say(AGAINST, `# The order\n\n${all}\n\n# The list\n\n${h.map((p) => `${p.n}. ${p.who}: ${p.does} -> ${p.sees}`).join('\n')}`), h.map((p) => p.n), order)) said.set(n, x);
    left = left.filter((p) => !said.has(p.n));
  }
  const changed = promises.filter((p) => said.get(p.n)).map((p) => ({ was: p, ...said.get(p.n) }));
  return { order, promises: promises.map((p) => { const x = said.get(p.n); return x ? { ...p, who: x.who, does: x.does, sees: x.sees, line: x.line } : p; }), changed, unread: left.map((p) => p.n) };
}

const JUDGE = `An application was ordered with a list of promises. For each one, whoever built it left a proof: a file NUMBER.mjs that does it on the screens of a phone as that person, and its pictures: NUMBER-seen-1.png, NUMBER-seen-2.png are of the moments that the proof points at with seen(), in that order, and NUMBER-1.png, NUMBER-2.png of what was left on the screen at the end. You did not build it. You say whether the client would take each one as kept. Open with Read the file and the pictures of each number, and read every word that is in them.

A promise is kept only if both hold:
- (files that begin with _ or have a name are helpers of the proofs: read them too) the person does it by themselves, with what is on the screen (as() gives a phone in which that person has already gone in, and that is right unless the promise is about going in): they open, press, choose and write. A file that calls an address of the server, changes the database or runs something in the page in place of what the person has to do does not count. Only what in real life comes from another system (a bank, WhatsApp, the clock) may come through outside();
- the picture shows the result that was promised, and not only that a button was pressed: the figure, the name, the state, the other person finding out. If what is seen is of somebody else, of another moment, says something else, or could be there without having done it, it is not kept.

One line for each number, and nothing else:
number | KEPT
number | NOT | what is missing or wrong, in one sentence, so that somebody can put it right`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { order: { type: 'string' }, against: { type: 'string' }, judge: { type: 'string' }, list: { type: 'string' }, left: { type: 'string' }, out: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '0.4' } } });
  if (!v.out || (!v.order && !v.against && !v.left && !(v.judge && v.list))) { console.error('usage: node promises.mjs --order FILE --out FILE | --against FILE --out FILE | --left FILE --out FILE | --judge DIR --list FILE --out FILE'); process.exit(2); }
  if (v.left) {
    const { say, spent } = voice(v.model, Number(v['max-cost-usd'])), left = JSON.parse(fs.readFileSync(v.left, 'utf8')), worth = await reasonsOf(say, left);
    fs.writeFileSync(v.out, JSON.stringify(left.map((p) => ({ n: p.n, worth: worth.get(p.n) })), null, 1)); const of = (k) => [...worth.values()].filter((x) => x === k).length;
    console.log(`${left.length} left: ${of('work')} are work, ${of('outside')} need something from outside, ${of('order')} are of the owner, $${spent.costUsd.toFixed(3)}`);
  } else if (v.order) {
    const { say, spent } = voice(v.model, Number(v['max-cost-usd'])), lines = sentences(fs.readFileSync(v.order, 'utf8')), list = []; let left = lines;
    for (let n = 0; n < 3 && left.length; n++) {
      const some = left.slice(0, 1e9), got = [];
      for (let i = 0; i < some.length; i += 40) got.push(readPromises(await say(LIST, some.slice(i, i + 40).map((x) => `${x.line}. [${x.part}] ${x.text}`).join('\n')), some.slice(i, i + 40)));
      list.push(...got.flatMap((g) => g.found)); left = got.flatMap((g) => g.missing);
    }
    if (left.length > lines.length / 10) throw new Error(`no answer for ${left.length} of ${lines.length} sentences`);
    list.sort((a, b) => a.line - b.line);
    const whole = await against({ order: lines, promises: list.map((p, i) => ({ n: i + 1, ...p })) }, say); fs.writeFileSync(v.out, JSON.stringify(whole, null, 1));
    console.log(`${lines.length} sentences, ${list.length} promises, ${left.length} without an answer, ${whole.changed.length} that the rest of the order did not hold, ${whole.unread.length} not read again, $${spent.costUsd.toFixed(3)}`);
  } else if (v.against) {
    const { say, spent } = voice(v.model, Number(v['max-cost-usd'])), whole = await against(JSON.parse(fs.readFileSync(v.against, 'utf8')), say); fs.writeFileSync(v.out, JSON.stringify(whole, null, 1));
    console.log(`${whole.changed.length} that the rest of the order did not hold, ${whole.unread.length} not read again, $${spent.costUsd.toFixed(3)}`);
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
