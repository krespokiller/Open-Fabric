// The client answers each no of the application, one by one: it is theirs, it is not, or they never thought of it. SHOW.md is written by a session with requests/noes.md; after this, a session with requests/correct.md.
//   node noes.mjs --show FILE --client FILE --out FILE [--talk DIR] [--model haiku] [--max-cost-usd 0.3] [--batch 6]
// Who reads a list to mark what is wrong lets it pass: on 2026-12-29 the client had the costliest fault of a server before their eyes in four lines of 31, and touched none. Here no line goes without an answer.
// A person can take the place of the client: it is three buttons for each line. Here it is a model that knows only its file, and it says first what they know about it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { voice } from './voice.mjs';

/** The lines of SHOW.md, `{ n, part, text }`, numbered from the first to the last. */
export function readNoes(text) {
  let n = 0, part = ''; const all = [];
  for (const l of text.split('\n')) {
    const t = l.match(/^## +(.+)$/), m = l.match(/^\s*[-*] +(\S.*)$/);
    if (t) part = t[1].trim(); else if (m && part) all.push({ n: n += 1, part, text: m[1].trim() });
  }
  return all;
}

/** `4 | what they know | no | how it is` for each line. Anything else is not an answer, and that line is asked again. */
export function readVerdicts(text) {
  const got = new Map();
  for (const l of text.split('\n')) {
    const m = l.replace(/^\s*[-*|]\s*/, '').split('|').map((x) => x.trim()), n = Number(m[0]?.match(/^\W*(\d+)\W*$/)?.[1]), v = m[2]?.toLowerCase().match(/^\W*(yes|no|never)\W*$/)?.[1];
    if (n && v && (v !== 'no' || m[3])) got.set(n, { v, how: v === 'no' ? m.slice(3).join(' ').trim() : '' });
  }
  return got;
}

const SAYS = { yes: 'Yes, that no is ours.', never: 'We never thought of it. Leave it as it is, and write it in `DECISIONS.md` so that we decide it.' };
// What nobody had thought of was let through at first, and that opened doors that had to be closed: three tests of dangers in two servers (E74). It stays, and it is written down.
/** What the session that corrects reads. The ones that are not theirs go first, so that they are not lost among the others. */
export const written = (noes, got) => {
  const row = (x) => `- ${x.part}. ${x.text}\n  **${got.get(x.n).v === 'no' ? `No, it should not be refused. ${got.get(x.n).how}` : SAYS[got.get(x.n).v]}**`, of = (v) => noes.filter((x) => got.get(x.n)?.v === v).map(row).join('\n') || '(none)';
  return `# What the application refuses, and what the owner answered to each one\n\n## Should not be refused\n\nThese are the ones to correct. Each one is taken to every place where the same thing is refused to the same person.\n\n${of('no')}\n\n## Nobody asked for them: they stay, and the owner decides later\n\n${of('never')}\n\n## They stay as they are\n\n${of('yes')}\n`;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { show: { type: 'string' }, client: { type: 'string' }, out: { type: 'string' }, talk: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '0.3' }, batch: { type: 'string', default: '6' } } });
  if (fs.existsSync(v.out)) { console.error(`${v.out} exists`); process.exit(2); }
  const noes = readNoes(fs.readFileSync(v.show, 'utf8')); if (noes.length < 3) throw new Error('there is nothing to show');
  const { say, spent } = voice(v.model, Number(v['max-cost-usd'])), got = new Map();
  const who = `You are the owner of a business. Below is everything that you know of it.

${fs.readFileSync(v.client, 'utf8').trim()}

---

Your application is built. They show you, one by one, the things that it refuses and to whom, and for each one you say whether that no is yours. Look first for what you know about that person doing that thing, also if it is said in another place or as an exception, and only then answer. One line for each, with four parts and a bar between them:

its number | what you know about it, in a few words, or nothing | yes, no or never | how it is in your business, 20 words at most, only if it is no

- yes: you want it refused to that person, in that case.
- no: that person has to be able to do it, always or in some case. A no that is right for customers is often wrong for your own people.
- never: nothing that you know speaks of it.

Do not say yes because it sounds sensible or because it is good for others: only what you know. Nothing else.`;
  const before = v.talk ? `# What you talked about before it was built\n\n${fs.readFileSync(path.join(v.talk, 'talk.md'), 'utf8').trim()}\n\n---\n\n` : '';
  const ask = async (list) => { for (const [n, x] of readVerdicts(await say(who, `${before}# What it refuses\n\n${list.map((x) => `${x.n}. (${x.part}) ${x.text}`).join('\n')}\n\n---\n\nAnswer each one.`))) if (list.some((y) => y.n === n)) got.set(n, x); };
  for (let turn = 0; turn < 4 && got.size < noes.length; turn++) {
    const left = noes.filter((x) => !got.has(x.n)), size = Number(v.batch), groups = []; for (let i = 0; i < left.length; i += size) groups.push(left.slice(i, i + size));
    await Promise.all(groups.map(ask));
  }
  if (got.size < noes.length) throw new Error(`${noes.length - got.size} lines have no answer after four times`);
  fs.writeFileSync(v.out, written(noes, got));
  const of = (k) => [...got.values()].filter((x) => x.v === k).length;
  console.log(`${noes.length} noes shown, ${noes.map((x) => x.text).join(' ').split(/\s+/).length} words; ${of('yes')} are theirs, ${of('no')} should not be, ${of('never')} nobody asked for, $${spent.costUsd.toFixed(3)}`);
}
