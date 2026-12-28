// The door of the line: a real person comes with an idea and talks, one turn each time, by text or by voice. What they are asked is what talk.mjs and sheet.mjs ask.
//   node person.mjs --dir DIR --say FILE [--most 40] [--model haiku] [--max-cost-usd 0.3]
// The first time, FILE is the idea in their own words. Each time after that, what they have answered. It prints what the line says to them now.
// It goes by itself from the talk to the reading back, from there to the questions that are left, a part each time, and ends with DIR/order.md, which is what gets built.
// If they are tired, a FILE that says only STOP goes on to the next thing with what there is. Nothing is lost if it is left for another day: it is all in DIR.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { readAnswers, withAnswers } from './marks.mjs';
import { BACK, NEXT, ORDER, TAKER } from './taker.mjs';
import { voice } from './voice.mjs';

const { values: v } = parseArgs({ options: { dir: { type: 'string' }, say: { type: 'string' }, most: { type: 'string', default: '40' }, turns: { type: 'string', default: '14' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '0.3' } } });
if (!v.dir || !v.say) { console.error('usage: node person.mjs --dir DIR --say FILE'); process.exit(2); }
const dir = path.resolve(v.dir), at = (f) => path.join(dir, f), text = fs.readFileSync(v.say, 'utf8').trim(), stop = /^\W*STOP\W*$/.test(text);
if (!text) throw new Error('they have said nothing');
fs.mkdirSync(dir, { recursive: true });
const state = fs.existsSync(at('state.json')) ? JSON.parse(fs.readFileSync(at('state.json'), 'utf8')) : { step: 'talk', talk: [], said: [], part: 0, costUsd: 0 };
if (state.step === 'done') { console.log(`The order is already written: ${at('order.md')}`); process.exit(0); }
const { say, spent } = voice(v.model, Number(v['max-cost-usd'])), before = state.costUsd;
const keep = () => { state.costUsd = before + spent.costUsd + (state.sheetCostUsd || 0) * (state.sheetNew ? 1 : 0); fs.writeFileSync(at('state.json'), JSON.stringify({ ...state, sheetNew: undefined }, null, 2)); fs.writeFileSync(at('talk.md'), `${written()}\n`); };
const written = () => state.talk.map((t) => `**${t.who}:** ${t.text}`).join('\n\n');
const THEIRS = 'Speak to them in the language in which they write to you and as people speak where they live. In Spanish, "tú" or "usted" as they do, and "vos" only if they use it. They read on a phone and may be dictating: be brief, ask four things at most each time, numbered and of one or two sentences each, first what would change most what is built. Take for good a loose or half answer that is clear enough, and do not ask again what they have passed over: say what you will take for granted. All that they ask for gets built: never ask them what goes first, what is most important or what could be left for later.';
const CLOSE = 'They have no more time for questions now. What you say is only the reading back: nothing in it is a question except the last sentence, which asks what is wrong or missing. Where you would still ask, say what you will decide. What you decide lets people do more: never a limit, a term, a penalty or a requirement that they have not spoken of. Say it as what will be possible. Short sentences, one for each thing, in a few groups with a title.';
const tell = (t) => { keep(); console.log(t); };
const showPart = () => {
  const p = state.parts[state.part];
  return `${p.title} (${state.part + 1}/${state.parts.length})\n\n${p.asks.map((q) => `${q.n}. ${q.text}`).join('\n')}`;
};

if (state.step === 'talk') {
  if (!stop) state.talk.push({ who: 'Client', text });
  if (!state.talk.length) throw new Error('there is no idea yet');
  keep();
  const asked = state.talk.filter((t) => t.who === 'Workshop').length;
  const next = stop || asked >= Number(v.turns) ? 'READY' : await say(`${TAKER}\n\n${THEIRS}\n\n${NEXT}`, `# The conversation until now\n\n${written()}`);
  if (!/^\W*READY\W*$/i.test(next)) { state.talk.push({ who: 'Workshop', text: next }); tell(next); process.exit(0); }
  const back = await say(`${TAKER}\n\n${THEIRS}\n\n${BACK}\n\n${CLOSE}`, `# The conversation until now\n\n${written()}`);
  state.talk.push({ who: 'Workshop', text: back }); state.step = 'back'; tell(back); process.exit(0);
}

if (state.step === 'back') {
  if (!stop && state.talk.at(-1).who === 'Workshop') state.talk.push({ who: 'Client', text });
  keep();
  if (!fs.existsSync(at('first-order.md'))) fs.writeFileSync(at('first-order.md'), `${await say(`${TAKER}\n\n${ORDER} Write it in the language of the client.`, `# The conversation\n\n${written()}`)}\n`);
  // sheet.mjs reads a talk from a folder: the same one, with the order that has just been written.
  const from = at('for-sheet'); fs.mkdirSync(from, { recursive: true });
  fs.copyFileSync(at('talk.md'), path.join(from, 'talk.md')); fs.copyFileSync(at('first-order.md'), path.join(from, 'order.md'));
  if (!fs.existsSync(at('sheet/parts.json'))) {
    const r = spawnSync('node', [path.join(path.dirname(fileURLToPath(import.meta.url)), 'sheet.mjs'), '--ask', '--talk', from, '--out', at(fs.existsSync(at('sheet')) ? `sheet-${Date.now()}` : 'sheet'), '--most', v.most, '--model', v.model, '--max-cost-usd', v['max-cost-usd']], { encoding: 'utf8' });
    if (r.status !== 0) { keep(); throw new Error(`the questions did not come: ${r.stderr.slice(-300)}`); }
  }
  const sheets = fs.readdirSync(dir).filter((d) => d.startsWith('sheet') && fs.existsSync(at(`${d}/parts.json`))).sort();
  const last = sheets.at(-1), made = JSON.parse(fs.readFileSync(at(`${last}/sheet.json`), 'utf8'));
  state.parts = JSON.parse(fs.readFileSync(at(`${last}/parts.json`), 'utf8')); state.sheetCostUsd = made.costUsd; state.sheetNew = true; state.step = 'sheet';
  tell(showPart()); process.exit(0);
}

// The questions that are left. They answer as they like, all together or one by one, and each thing goes under its question in their own words.
const p = state.parts[state.part];
if (!stop) {
  const t = await say(`Somebody has answered some numbered questions about their business, all together and in their own way. Put under each question what they said of it: its number, a colon and their own words, with nothing added and nothing left out. Something that answers two questions goes in both. If they said nothing of one, or that they do not know or do not care, a question mark. What they said and nobody asked goes at the end, in a line that begins with 0 and a colon. Nothing else.`, `# The questions\n\n${p.asks.map((q) => `${q.n}. ${q.text}`).join('\n')}\n\n---\n\n# What they said\n\n${text}`);
  const got = new Map(readAnswers(t));
  state.said.push(...p.asks.map((q) => ({ ...q, part: p.title, answer: got.get(q.n) ?? '?' })));
  if (/[\p{L}\d]/u.test(got.get(0) ?? '')) state.said.push({ n: 0, part: p.title, text: 'What they said without being asked', answer: got.get(0) });
  state.heard = [...(state.heard ?? []), { part: p.title, text }];
  state.part++;
} else { state.said.push(...state.parts.slice(state.part).flatMap((x) => x.asks.map((q) => ({ ...q, part: x.title, answer: '?' })))); state.part = state.parts.length; }
if (state.part < state.parts.length) { tell(showPart()); process.exit(0); }
fs.writeFileSync(at('order.md'), withAnswers(fs.readFileSync(at('first-order.md'), 'utf8').trim(), state.parts, state.said).order);
state.step = 'done';
tell(`ORDER-DONE ${at('order.md')}: ${state.talk.filter((t) => t.who === 'Workshop').length} rounds of talk, ${state.said.filter((q) => q.answer !== '?').length} of ${state.said.length} questions answered`);
