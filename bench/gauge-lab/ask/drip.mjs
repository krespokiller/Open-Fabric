// E26: the client finds the missing rules one by one. Each one is told in a new session, that remembers nothing of the ones before.
//   node gauge-lab/ask/drip.mjs run   --results DIR --chain DIR --client DIR --briefs canteen,... [--services 2] [--arm workshop-late] -- <options of cli.mjs run>
//   node gauge-lab/ask/drip.mjs score --results DIR --chain DIR --client DIR --late DIR --briefs canteen,... [--csv FILE]
// DIR may contain the word BRIEF. The services are the first ones of `workshop` of E23. Prints counts only, never a rule.
// At each step the client says the first rule, in an order drawn by hash, that has not been said and that the service breaks now. A rule
// that the service lost after it was said is not said again: that is what the experiment counts.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { met } from './met.mjs';

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')); const HERE = import.meta.dirname;
const rank = (key) => createHash('sha256').update(key).digest('hex');
export const failedOf = (tests, m) => new Set(m.hidden?.length ? m.hidden.filter((t) => !t.pass).map((t) => t.id) : tests.map((t) => t.id));
const broken = (tests, failed, gone, id) => { const x = met(tests, failed, [id]); return x.of ? !x.yes : gone.includes(id); };
// The list of a service is closed at the start: what it breaks then, in the order of the draw.
export const listOf = (tests, failed, gone, ids, key) => ids.filter((id) => broken(tests, failed, gone, id)).sort((a, b) => (rank(`${key}|${a}`) < rank(`${key}|${b}`) ? -1 : 1));
export const nextRule = (tests, failed, gone, list, said) => list.find((id) => !said.includes(id) && broken(tests, failed, gone, id));
// `sets` has what fails at the start and after each step. A test is lost if it passed at any moment and fails at the end.
export function tally(ids, sets) {
  const end = sets.at(-1); const ever = ids.filter((id) => sets.some((s) => !s.has(id))); let breaks = 0;
  for (let i = 1; i < sets.length; i++) breaks += ids.filter((id) => !sets[i - 1].has(id) && sets[i].has(id)).length;
  return { ever: ever.length, lost: ever.filter((id) => end.has(id)).length, breaks, failing: end.size };
}

async function main() {
  const at = process.argv.indexOf('--'); const own = process.argv.slice(2, at < 0 ? undefined : at); const rest = at < 0 ? [] : process.argv.slice(at + 1);
  const { values: v, positionals: [step] } = parseArgs({ args: own, allowPositionals: true, options: { ...Object.fromEntries(['results', 'chain', 'client', 'late', 'briefs', 'csv'].map((k) => [k, { type: 'string' }])), services: { type: 'string', default: '2' }, arm: { type: 'string', default: 'workshop-late' } } });
  const rows = ['brief,service,rules in the list,sessions,said and met at once,said and met at the end,omitted met,omitted tested,kept met,kept tested,tests ever passed,of those failing at the end,times a test broke,tests failing at the end,dollars before,dollars of the changes,minutes of the changes,all at once: tests failing,all at once: dollars of the change']; const all = [];
  for (const b of v.briefs.split(',')) {
    const { tests } = await import(`./${b}/judge.mjs`); const rules = read(path.join(HERE, b, 'rules.json')); const gone = read(path.join(HERE, b, 'sheet.json')).map((r) => r.id);
    const chain = v.chain.replace('BRIEF', b); const client = v.client.replace('BRIEF', b); const first = (n) => path.join(v.results.replace('BRIEF', b), 'runs', `nextjs__workshop__${n}`);
    const services = Array.from({ length: Number(v.services) }, (_, i) => { const m = read(path.join(first(i + 1), 'metrics.json')); const failed = failedOf(tests, m); return { n: i + 1, at: first(i + 1), sets: [failed], said: [], list: listOf(tests, failed, gone, rules.map((r) => r.id), `E26|${b}|${i + 1}`), before: m.costUsd, usd: 0, min: 0, open: true }; });
    for (let k = 1; ; k++) {
      const now = []; for (const s of services) if (s.open) { const id = nextRule(tests, s.sets.at(-1), gone, s.list, s.said); if (id) now.push([s, id]); else s.open = false; }
      if (!now.length) break;
      const out = path.join(chain, `step-${k}`); const words = path.join(client, `step-${k}`); const dir = (i) => path.join(out, 'runs', `nextjs__${v.arm}__${i + 1}`);
      if (step === 'run' && !now.every((_, i) => fs.existsSync(path.join(dir(i), 'metrics.json')))) {
        now.forEach(([s, id], i) => {
          const r = rules.find((x) => x.id === id); const to = path.join(words, `start-${b}-${i + 1}`); if (fs.existsSync(to)) return;
          fs.mkdirSync(words, { recursive: true }); fs.writeFileSync(path.join(words, `late-${b}-${i + 1}.md`), `## Now, after using the service\n\nThe service does not do this, or does something else. Change it.\n\n1. ${r.question}\nAnswer: ${r.answer}\n`);
          fs.cpSync(path.join(s.at, 'workspace'), to, { recursive: true, filter: (f) => path.basename(f) !== '.bench-install' });
        });
        const x = spawnSync(process.execPath, ['src/cli.mjs', 'run', ...rest, '--task', b, '--arms', v.arm, '--contracts', words, '--runs', String(now.length), '--out', out], { stdio: ['ignore', 'inherit', 'inherit'] });
        if (x.status !== 0) { console.log(`${b} step ${k}: the harness stopped`); process.exit(1); }
      }
      if (!now.every((_, i) => fs.existsSync(path.join(dir(i), 'metrics.json')))) { console.log(`${b}: step ${k} is not finished`); break; }
      now.forEach(([s, id], i) => { const m = read(path.join(dir(i), 'metrics.json')); s.sets.push(failedOf(tests, m)); s.said.push(id); s.at = dir(i); s.usd += m.costUsd; s.min += m.wallMs / 60000; });
      if (step === 'run') console.log(`${b} step ${k}: ${now.map(([s]) => `service ${s.n} fails ${s.sets.at(-2).size} -> ${s.sets.at(-1).size}`).join(', ')}`);
    }
    if (step !== 'score') continue;
    for (const s of services) {
      const t = tally(tests.map((x) => x.id), s.sets); const end = s.sets.at(-1); const o = met(tests, end, gone); const kept = met(tests, end, rules.map((r) => r.id).filter((id) => !gone.includes(id)));
      const said = s.said.map((id, i) => [met(tests, s.sets[i + 1], [id]), met(tests, end, [id])]).filter(([x]) => x.of); const late = v.late && read(path.join(v.late.replace('BRIEF', b), 'runs', `nextjs__workshop-late__${s.n + 4}`, 'metrics.json'));
      const row = [b, s.n, s.list.length, s.said.length, said.filter(([x]) => x.yes).length, said.filter(([, x]) => x.yes).length, o.yes, o.of, kept.yes, kept.of, t.ever, t.lost, t.breaks, t.failing, s.before, s.usd, s.min.toFixed(1), late ? failedOf(tests, late).size : '', late ? late.costUsd : ''];
      rows.push(row.join(',')); all.push(row);
    }
  }
  if (step !== 'score') return;
  const sum = (i) => all.reduce((x, r) => x + Number(r[i]), 0);
  for (const r of all) console.log(`${r[0]} ${r[1]}: ${r[3]} sessions | omitted ${r[6]}/${r[7]} | kept ${r[8]}/${r[9]} | lost at the end ${r[11]} of ${r[10]} | broke ${r[12]} times | failing ${r[13]}, all at once ${r[17]}`);
  console.log(`ALL: ${all.length} services, ${sum(3)} sessions | said and met at once ${sum(4)}, at the end ${sum(5)} | omitted ${sum(6)}/${sum(7)} | kept ${sum(8)}/${sum(9)} | lost at the end ${sum(11)} of ${sum(10)}, in ${all.filter((r) => r[11] > 0).length} services | broke ${sum(12)} times | whole exam ${all.filter((r) => r[13] === 0).length}, all at once ${all.filter((r) => r[17] === 0).length} | changes $${(sum(15) / all.length).toFixed(3)} and ${(sum(16) / all.length).toFixed(1)} min per service, all at once $${(sum(18) / all.length).toFixed(3)}`);
  if (v.csv) fs.writeFileSync(v.csv, `${rows.join('\n')}\n`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
