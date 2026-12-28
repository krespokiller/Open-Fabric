// Before anybody builds: the order says whom each refusal binds, and the refusals that the client never asked for are born off.
// The costliest fault of the line is a limit that stops somebody the client never wanted to stop (E68, E70, E71). On the paper there is nothing wrong to be read: nobody spoke of it.
//   node bound.mjs --order FILE --out FILE                            whom a limit binds, as a law of the house. No model.
//   node bound.mjs --order FILE --out FILE --talk DIR [--model haiku]  besides, a list of the refusals without words of the client, which are built as switches that are off
// ORDER is what sheet.mjs or person.mjs leave. The words are looked for by this program and not by a model, as in whosaid.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { byLines, clientWords, readRefusals } from './marks.mjs';
import { voices } from './voice.mjs';

const MARK = '## Before refusing something that is not written here';
export const LAW = `## Whom a refusal binds

This is the law of the house for every limit, term, step and condition of this order, also where it is written without saying for whom.

- **It binds whoever does the thing for themselves**: the customer, the member, the person from outside.
- **It does not bind the people of the house when they do that same thing for somebody**: whoever attends, the office, a manager. They do it when it is asked of them, also out of time, over the number, or without the step before. The one who is in front of them has already been told yes.
- **It binds somebody of the house only where the order names them**, by their work, next to that limit.
- **These hold for everybody**: who may do each thing at all, what one person must not see or do of another, what does not exist, what makes no sense, what keeps people, animals or things from harm, and what would leave the accounts wrong or give the same place to two.

So, before each refusal, the code asks two things: is it one of those that hold for everybody? If not, is the one who asks doing it for themselves? Try each action that two kinds of people can do with both of them.

A refusal that nobody asked for turns away a customer, and it is the mistake that costs most. Where the order leaves a doubt between refusing and letting through, let it through.`;

/** The order with the law in the place of the shorter one that it had, and with the refusals that are born off, if there are any. */
export function bind(order, off = []) {
  const at = order.indexOf(MARK), body = (at < 0 ? order : order.slice(0, at)).trimEnd();
  const list = off.length ? `\n\n## Refusals that are born off\n\nThey are in this order, and nobody has found the words with which the client asked for them. Do not refuse for them. Keep them together in one file, each as a switch with its name that is off, so that the client can turn it on the day that they want it.\n\n${off.map((r) => `- ${r}`).join('\n')}` : '';
  return `${body}\n\n${LAW}${list}\n`;
}

/** Of the refusals that were found, the ones without words of the client. What is evident in any business stays. One line for each. */
export const offOf = (found, evident) => [...new Set(found.filter((r) => !r.words && !evident.has(r.line)).map((r) => r.what))];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { order: { type: 'string' }, out: { type: 'string' }, talk: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '0.3' } } });
  if (fs.existsSync(v.out)) { console.error(`${v.out} exists`); process.exit(2); }
  const order = fs.readFileSync(v.order, 'utf8').trim(); let off = [], count = '';
  if (v.talk) {
    const at = order.indexOf(MARK), body = at < 0 ? order : order.slice(0, at), said = clientWords(fs.readFileSync(path.join(v.talk, 'talk.md'), 'utf8').trim(), order);
    const { say, spent } = voices(v.model, undefined, Number(v['max-cost-usd']));
    const FIND = `You work in a workshop that makes software for businesses. A colleague talked with a client and wrote the order for the people who will build it. The order comes to you with its lines numbered.

Find every refusal in it: each thing that somebody will not be able to do, or not then, not so many times, not without something else first. A limit, a term, a condition, a datum that has to be given, two things that cannot go together, a state from which there is no way out. Also the ones that the workshop decided or supposed by itself, and the ones that are in the middle of a line about something else.

For each one, look for the words with which the CLIENT asked for it, in what the client said. What they answered in the sheet of questions counts. What your colleague proposed and the client did not answer is not asked for. Write each one in a line, with four parts and a bar between them:

number of the line | who is stopped, and from what, so that it is understood without reading the line | the words of the client, copied letter by letter, 25 words at most, or NONE. If the refusal is one that no business would have to say (who may do something at all, what one person must not see or do of another, what does not exist, what makes no sense, what would leave the accounts wrong or give one place to two), EVIDENT. A number, a term, a step that has to come before or a datum that has to be given is never evident | whom those words stop, or NONE

Go line by line, from the first to the last, also through the answers of the sheet: an order like this one holds between 40 and 120. If the same refusal is in several lines, only the first. Nothing else.`;
    const t = await say(FIND, `# What the client said\n\n${said}\n\n---\n\n# The order\n\n${byLines(body)}`), found = readRefusals(t, said);
    if (!found.length) throw new Error('no refusal was found in the order');
    const evident = new Set(t.split('\n').filter((l) => /\|\W*EVIDENT\W*(\||$)/.test(l)).map((l) => Number(l.match(/\d+/)?.[0])));
    off = offOf(found, evident);
    count = `: ${found.length} refusals, ${found.filter((r) => r.words).length} with words of the client, ${evident.size} lines evident, ${off.length} born off, $${spent.costUsd.toFixed(3)}`;
  }
  fs.writeFileSync(v.out, bind(order, off));
  console.log(`${path.basename(v.out)}${count}`);
}
