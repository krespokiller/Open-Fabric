// People who come to the door (person.mjs) and answer each in their own way. A model plays them, and they know only their file. It is for trying the door, not the business.
//   node people.mjs --way brief --idea FILE --client FILE --dir DIR [--most 40] [--turns 14] [--model haiku] [--max-cost-usd 0.6]
// Ways: plain, brief, dictated, delegates, corrects. Leaves in DIR what person.mjs leaves, and people.json: what each side cost and how much they said.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { clientOf, memoryOf, voice } from './voice.mjs';

export const WAYS = {
  plain: 'You answer each question that they ask you, clearly and in one or two sentences.',
  brief: 'You answer from the street, with one thumb. All your message has twenty words at most: "sí", "no", a figure, three words. You answer what is quick to answer and pass over the rest without saying so. You never explain.',
  dictated: 'You dictate by voice while you do something else, and nobody corrects the text. You go round in circles, start a sentence and leave it, say "o sea", "ajá", "mira", tell a small thing that happened that day and has nothing to do with it, and answer in another order and without numbers. There are few commas and some words come out wrong. But what they need is in there, mixed with the rest.',
  delegates: 'You came so that they would solve it for you, and the questions tire you. You answer only the one or two that you care about, and of the rest you say "eso decídanlo ustedes" or "lo normal, como lo hace todo el mundo", even when you do know the answer.',
  corrects: 'You answer each question that they ask you, clearly and in one or two sentences.',
};
const HERE = path.dirname(fileURLToPath(import.meta.url));

// They do not make rules up. Unlike the client of talk.mjs, what they leave out stays out: that is the way that is being tried.
const whole = memoryOf(''), without = whole.replace(/\n- If what they know answers what was asked and the answer says that they do not know[^\n]*/, '\n- What they pass over, or leave to the others to decide, stays as they said it. Do not complete it.');
if (without === whole) throw new Error('memoryOf has changed: the line about completing is not there');

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { way: { type: 'string' }, idea: { type: 'string' }, client: { type: 'string' }, dir: { type: 'string' }, most: { type: 'string', default: '40' }, turns: { type: 'string', default: '14' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '0.6' } } });
  if (!WAYS[v.way] || !v.idea || !v.client || !v.dir) { console.error(`usage: node people.mjs --way ${Object.keys(WAYS).join('|')} --idea FILE --client FILE --dir DIR`); process.exit(2); }
  const dir = path.resolve(v.dir), at = (f) => path.join(dir, f); fs.mkdirSync(dir, { recursive: true });
  const knows = fs.readFileSync(v.client, 'utf8').trim(), { say, spent } = voice(v.model, Number(v['max-cost-usd']));
  const who = `${clientOf(knows)}\n\n---\n\nYou live in Colombia and write in Spanish, as people speak there. How you are: ${WAYS[v.way]}`;
  const door = (text) => {
    fs.writeFileSync(at('say.txt'), `${text}\n`);
    for (let i = 0; i < 3; i++) { const r = spawnSync('node', [path.join(HERE, 'person.mjs'), '--dir', dir, '--say', at('say.txt'), '--most', v.most, '--turns', v.turns, '--model', v.model], { encoding: 'utf8' }); if (r.status === 0) return r.stdout.trim(); if (i === 2) throw new Error(r.stderr.slice(-400)); }
  };
  const step = () => JSON.parse(fs.readFileSync(at('state.json'), 'utf8')).step;
  let words = 0, times = 0, slip = null;
  const tell = (t) => { words += t.split(/\s+/).length; times++; return door(t); };
  let heard = tell(await say(who, `You come in with an idea for your business. This is the idea:\n\n${fs.readFileSync(v.idea, 'utf8').trim()}\n\nSay it in your own way, with nothing that is not in it. Write only what you say.`));
  while (step() !== 'done') {
    if (times > 40) throw new Error('it does not end');
    const asked = `They say to you:\n\n${heard}`, talk = fs.readFileSync(at('talk.md'), 'utf8').trim();
    const raw = await say(who, `# The conversation until now\n\n${talk}\n\n---\n\n${step() === 'sheet' ? `${asked}\n\n` : ''}It is your turn. Say what you answer, and nothing else.`);
    let t = await say(without.replace(/# What they know\s*$/, `# What they know\n\n${knows}`), `# What they are asked\n\n${heard}\n\n---\n\n# What they are about to answer\n\n${raw}`) || raw;
    // One who corrects themselves says one thing wrong in their second answer, and puts it right two answers later.
    if (v.way === 'corrects' && times === 2) {
      const [wrong, right] = (await say('Somebody is about to answer some questions about their business, and gets one thing wrong without noticing. Choose the thing in their answer that would change most what is built for them: a figure, who can do something, or what happens. Write their answer again, the same in all but that, which now says something else that is just as believable. Then a line with only ===. Then what they will say days later when they notice, in one or two sentences and in the same voice: that what they said before of that was wrong, and how it is.', t)).split(/^={3,}\s*$/m).map((x) => x.trim());
      if (wrong && right) { slip = { wrong: t !== wrong, right }; t = wrong; }
    } else if (slip && !slip.told && (times >= 4 || step() !== 'talk')) { t = `${slip.right}\n\n${t}`; slip.told = times; }
    heard = tell(t);
  }
  const s = JSON.parse(fs.readFileSync(at('state.json'), 'utf8'));
  const out = { way: v.way, answers: times, words, rounds: s.talk.filter((t) => t.who === 'Workshop').length, asked: s.said.length, answered: s.said.filter((q) => q.answer !== '?').length, corrected: slip ? slip.told ?? null : undefined, doorUsd: s.costUsd, personUsd: spent.costUsd };
  fs.writeFileSync(at('people.json'), JSON.stringify(out, null, 2)); console.log(JSON.stringify(out));
}
