// Takes rules out of a complete brief by lot, so nobody chooses which ones are easy to miss (E06).
//   node gauge-lab/ask/cut.mjs DIR [--take 12] [--seed TEXT]
// DIR holds full.md, the complete brief, and rules.json: [{ "id", "text", "question", "answer" }], where each `text` is a piece of
// full.md that can go without leaving the rest broken. Writes brief.md, which the arms read, and sheet.json, which only the client reads.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export function problems(full, rules) {
  const out = []; const spans = [];
  for (const r of rules) {
    if (!r.id || !r.text || !r.question || !r.answer) { out.push(`${r.id}: a field is missing`); continue; }
    const at = full.indexOf(r.text);
    if (at < 0) out.push(`${r.id}: its text is not in full.md`);
    else if (full.indexOf(r.text, at + 1) >= 0) out.push(`${r.id}: its text is more than once in full.md`);
    else spans.push({ id: r.id, from: at, to: at + r.text.length });
  }
  spans.sort((a, b) => a.from - b.from);
  for (let i = 1; i < spans.length; i++) if (spans[i].from < spans[i - 1].to) out.push(`${spans[i].id}: its text overlaps the one of ${spans[i - 1].id}`);
  if (new Set(rules.map((r) => r.id)).size !== rules.length) out.push('two rules with the same id');
  return out;
}
// The order comes from a hash of the seed and the id: anybody can repeat the draw.
export function cut(full, rules, take, seed) {
  const rank = (r) => createHash('sha256').update(`${seed}|${r.id}`).digest('hex');
  const gone = [...rules].sort((a, b) => (rank(a) < rank(b) ? -1 : 1)).slice(0, take);
  let brief = full;
  for (const r of gone) brief = brief.replace(r.text, () => '');
  brief = brief.replace(/[ \t]{2,}(?=\S)/g, (m, i, s) => (i === 0 || s[i - 1] === '\n' ? m : ' ')).replace(/[ \t]+$/gm, '').replace(/^- *$\n?/gm, '').replace(/\n{3,}/g, '\n\n');
  return { brief, gone };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v, positionals: [dir] } = parseArgs({ allowPositionals: true, options: { take: { type: 'string', default: '12' }, seed: { type: 'string', default: 'E06' }, check: { type: 'boolean' } } });
  const full = fs.readFileSync(path.join(dir, 'full.md'), 'utf8'); const rules = JSON.parse(fs.readFileSync(path.join(dir, 'rules.json'), 'utf8'));
  const bad = problems(full, rules);
  if (bad.length) { console.log(bad.join('\n')); process.exit(1); }
  if (v.check) { console.log(`${rules.length} rules, all found once`); process.exit(0); }
  const { brief, gone } = cut(full, rules, Number(v.take), `${v.seed}|${path.basename(path.resolve(dir))}`);
  fs.writeFileSync(path.join(dir, 'brief.md'), brief); fs.writeFileSync(path.join(dir, 'sheet.json'), `${JSON.stringify(gone, null, 2)}\n`);
  console.log(`${gone.length} of ${rules.length} rules taken out`);
}
