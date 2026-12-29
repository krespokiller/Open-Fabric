// Somebody who looks at each picture of the application as the person who uses it, and has to answer for each one. eyes.mjs leaves the pictures.
//   node viewer.mjs --look DIR --out FILE.json [--model haiku] [--max-cost-usd 0.4] [--batch 4] [--only REGEX]
// A program sees what is cut or painted badly, and not that "480 a 1320" is not an hour. Who made the screens looks at all of them at once and lets it pass. Here no picture goes without an answer, as in noes.mjs.
// What they say goes in heaps to sessions with requests/touch.md (make.mjs). Only the pictures of a phone.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { voice } from './voice.mjs';

/** The pictures of a phone, each page once: two people who see the same page find the same things in it. The one without a page is the page where they begin, which is there with its own name too. */
export const pictures = (files) => { const pages = new Set(); return files.filter((f) => /-phone-.+\.png$/.test(f)).sort().filter((f) => { const p = f.slice(f.indexOf('-phone-') + 7).replace(/\d+/g, '#'); if (pages.has(p)) return false; pages.add(p); return true; }); };
/** In heaps that one session can answer whole, page by page and without cutting a page: one session was given 196 things, did a third and did not say which. */
export const heaps = (views, most = 35) => views.filter((x) => x.lines.length).reduce((all, x) => { const last = all.at(-1); if (last && last.reduce((a, y) => a + y.lines.length, 0) + x.lines.length <= most) last.push(x); else all.push([x]); return all; }, []);
/** What a session is given. Each thing has its number in the whole. */
export const written = (views) => `# What people saw\n\nEach one looked at their pages on a phone, on an ordinary day.\n\n${views.map((x) => `## ${x.file.slice(0, -4)}\n\nThey came for: ${x.came}\n\n${x.lines.map((l) => `${l.n}. ${l.text}`).join('\n')}`).join('\n\n')}\n`;
/** The numbers without an answer in TOUCHED.md. */
export const unanswered = (views, text) => { const said = new Set([...text.matchAll(/^\W*(\d+)\W/gm)].map((m) => Number(m[1]))); return views.map((x) => ({ ...x, lines: x.lines.filter((l) => !said.has(l.n)) })).filter((x) => x.lines.length); };
/** `{ file, came, lines }` for each picture that was answered. */
export const readViews = (text, files) => text.split(/^##\s+/m).slice(1).flatMap((part) => {
  const [head, ...rest] = part.split('\n'), file = files.filter((f) => head.includes(f.slice(0, -4))).sort((a, b) => b.length - a.length)[0]; if (!file) return [];
  const lines = rest.map((l) => l.match(/^\s*[-*]\s+\W*STOPS[*:.\s\u2013\u2014-]*(.*\S)/)?.[1]).filter(Boolean); // what they would hardly notice stays out: with it, 121 things put right left 166 more, and it never ends
  return [{ file, came: rest.find((l) => /^\s*came for/i.test(l))?.replace(/^\s*came for:?\s*/i, '').trim() ?? '', lines }];
});

const WHO = `You are shown pictures of an application on a phone, before it is given to the client who asked for it. In each one you are the person whose name begins the name of the file, in the middle of an ordinary day: you do not know how it is made and you have never seen it. Open each picture with Read, one by one, and read every word and every figure that is in it before you answer.

For each picture, this and nothing else:

## the name of the file
came for: what this person came to this page to know or to do, in a few words
- one line for each thing that is wrong, that begins with STOPS or with SMALL, and then the words of the screen between quotes and what it should say or be. The worst first, 4 at most

STOPS is what would make this person do the wrong thing, pay or answer for another, not know what to do next, not believe what they read, or laugh at it. What they would read over and go on is SMALL: a repeated title, a unit that is understood, a word that could be better. Be strict: an ordinary page has none or one that STOPS.

What is wrong is what such a person would stumble on, laugh at or not believe:
- a figure that nobody writes like that: an hour, a date, an amount, a percentage or a name as the machine keeps it
- a word of the machine, or of the ones who made it
- the same thing said twice
- what they came for is not there, or is under something that matters less
- something that says nothing, or does not say who, how much or until when, when they would ask
- they have to write by hand what could be chosen
- it asks again for what it already knows
- there is nothing in it, so nobody can tell whether it is right
- what is chosen above and what is shown below do not agree

The picture is the whole page at once: nothing is hidden below. Do not speak of colours nor of taste, and do not say what is good. If there is nothing wrong, write "- nothing".`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { look: { type: 'string' }, out: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '0.4' }, batch: { type: 'string', default: '4' }, only: { type: 'string' } } });
  if (!v.look || !v.out) { console.error('usage: node viewer.mjs --look DIR --out FILE'); process.exit(2); }
  const dir = path.resolve(v.look), all = pictures(fs.readdirSync(dir)).filter((f) => !v.only || new RegExp(v.only).test(f)), size = Number(v.batch), { say, spent } = voice(v.model, Number(v['max-cost-usd']), { folder: dir }), views = [], blind = [];
  const batches = []; for (let i = 0; i < all.length; i += size) batches.push(all.slice(i, i + size));
  const one = async (files) => {
    let left = files;
    for (let n = 0; n < 3 && left.length; n++) { const got = readViews(await say(WHO, `The pictures are in this folder: ${left.join(', ')}`), left); views.push(...got); left = left.filter((f) => !got.some((g) => g.file === f)); }
    blind.push(...left);
  };
  await Promise.all([0, 1, 2].map(async () => { while (batches.length) await one(batches.shift()); })); // three at once: one after another, 48 pictures take ten minutes
  if (blind.length > all.length / 5) throw new Error(`no answer for ${blind.join(', ')}`);
  views.sort((x, y) => (x.file < y.file ? -1 : 1));
  let n = 0; for (const x of views) x.lines = x.lines.map((text) => ({ n: ++n, text }));
  fs.writeFileSync(v.out, JSON.stringify(views, null, 1));
  console.log(`${views.length} pictures, ${views.reduce((a, x) => a + x.lines.length, 0)} things, ${views.filter((x) => !x.lines.length).length} with nothing, ${blind.length ? `NOBODY SAW ${blind.join(', ')}, ` : ''}$${spent.costUsd.toFixed(3)}`);
}
