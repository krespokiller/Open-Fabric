// contract check FILE | contract compare FILE OTHER | contract questions FILE... | gauge FILE... [--url URL] [--only ID,ID]
// With several files, each one is the contract of another author, and only what all of them say is asked of the service (agree.mjs).
// `gauge` also takes files whose name starts with "checks": checks by hand, asked too unless the contracts contradict them (sift.mjs).
import path from 'node:path';
import { parseArgs } from 'node:util';
import { loadAll, plan, planOnce, advice, assumptions, checksOf, runChecks, connect, mistaken } from './check.mjs';
import { emptyState } from './model.mjs';

const { values: v, positionals: [cmd, ...given] } = parseArgs({ allowPositionals: true, options: { url: { type: 'string', default: 'http://127.0.0.1:8080' }, only: { type: 'string' }, seconds: { type: 'string', default: '8' }, all: { type: 'boolean' } } });
const isHand = (f) => cmd === 'gauge' && /^checks[^/]*$/.test(path.basename(f));
const hand = given.filter(isHand); const [file, ...others] = given.filter((f) => !isHand(f));
if (!['check', 'compare', 'questions', 'gauge'].includes(cmd) || !file) { console.log('contract check FILE\ncontract compare FILE OTHER\ncontract questions FILE...\ngauge FILE... [--url http://127.0.0.1:8080] [--only ID,ID]'); process.exit(2); }

let loaded;
try { loaded = await loadAll(cmd === 'compare' ? [file] : [file, ...others]); } catch (e) { console.log(`${file} does not load: ${e.name}: ${e.message}\n${String(e.stack).split('\n').filter((l) => l.includes(file.split('/').at(-1))).slice(0, 3).join('\n')}`); process.exit(1); }
const { k, problems } = loaded;
if (problems.length) { console.log(`${problems.length} problem(s) in the contract:\n${problems.map((p) => `- ${p}`).join('\n')}`); process.exit(1); }
try { emptyState(k); } catch (e) { console.log(`"state" breaks: ${e.message}`); process.exit(1); }
if (cmd === 'compare') { const { compareWith } = await import('./cross.mjs'); process.exit(await compareWith(file, others[0], Number(v.seconds) * 500)); }
const p = cmd === 'gauge' ? planOnce(k, [file, ...others], { ms: Number(v.seconds) * 1000 }) : plan(k, { ms: Number(v.seconds) * 1000 });
const notes = advice(k, p);

// What the brief leaves out, or says in a way that the authors read differently: for the person who knows the business.
if (cmd === 'questions') {
  const doubts = [...(k.doubts?.keys() || [])].filter((d) => !d.includes('too big'));
  const open = new Set(doubts.map((d) => { const [call, what] = [d.slice(0, d.indexOf(': ')), /the brief does not say \((.*?)\)(?:, for another|$)/.exec(d)?.[1]]; return what ? `${call}: ${what}` : d; }));
  for (const q of p.questions || []) if (!q.includes('author') && !q.includes('too big') && ![...open].some((o) => o.endsWith(`: ${q}`))) open.add(q);
  const { merge, readAll } = await import('./questions.mjs');
  const all = [file, ...others]; const list = merge(open, readAll(all));
  console.log(list.length ? list.map((q, i) => `${i + 1}. ${q.ask}${q.authors && all.length > 1 ? ` [${q.authors} of ${all.length}]` : ''}`).join('\n') : 'No questions.');
  process.exit(0);
}

if (cmd === 'check') {
  const asked = p.questions || [];
  console.log(`${Object.keys(k.calls).length} calls. ${p.tried} series of calls tried on the rules alone.`);
  console.log(`From this contract come ${checksOf(k, p, { psp: Boolean(k.provider) }).length} checks for the service. They tell the rules from ${k.copies.length - p.survivors.length} of ${k.copies.length} slightly wrong copies of them.`);
  if (asked.length) console.log(`The brief does not say (never sent to the service):\n${asked.map((q) => `- ${q}`).join('\n')}`);
  const taken = assumptions(k, p);
  if (taken.length) console.log(`\nThe contract takes this for granted. For each one, find the sentence of the brief that says it. If there is none, that case is x.unsure('...') or the field is any:\n${taken.map((q) => `- ${q}`).join('\n')}`);
  // Changes of the rules that no series of calls would show. A few cannot be shown at all; most ask for a value at a limit.
  const quiet = new Map();
  for (const c of p.survivors) if (!/^\s*\S.*-> \(removed\)$/.test(c.what) || c.code.includes('refuse')) { const list = quiet.get(c.line) || { code: c.code, what: [] }; list.what.push(c.what.includes('(removed)') ? 'the line left out' : c.what); quiet.set(c.line, list); }
  if (quiet.size) console.log(`\nNo series of calls showed the difference if these lines were a little different. Give values that do: one just before, one at and one just after each limit (for a limit of time, values around x.now plus that time). If the line cannot make a difference, leave it:\n${[...quiet].slice(0, 12).map(([line, q]) => `- line ${line}: ${q.code.slice(0, 160)}\n    ${q.what.slice(0, 5).join(', ')}`).join('\n')}`);
  console.log(notes.length ? `\nTo look at:\n${notes.map((n) => `- ${n}`).join('\n')}` : '\nNo complaints.');
  process.exit(notes.some((n) => n.startsWith('the rules break') || n.includes('never works')) ? 1 : 0);
}

try { await fetch(`${v.url}/health`, { signal: AbortSignal.timeout(10000) }); } catch { console.log(`Nothing answers at ${v.url}. Start the service first.`); process.exit(2); }
let psp = null;
if (k.provider && process.env.PSP_URL) { const { pspClient } = await import('./psp.mjs').catch(() => import('../../src/psp.mjs')); psp = pspClient(process.env.PSP_URL); await psp.reset(); }
const link = connect(k, { base: v.url, adminKey: process.env.ADMIN_KEY, webhookSecret: process.env.WEBHOOK_SECRET, psp });
const checks = checksOf(k, p, link).filter((c) => !v.only || v.only.split(',').includes(c.id));
let results = await runChecks(checks);
if (hand.length) {
  const { byHand, runByHand, sift } = await import('./sift.mjs');
  const { kept, dropped } = await sift([file, ...others], await byHand(hand), hand);
  if (dropped.length) console.log(`${dropped.length} checks by hand ask for something that the rules contradict, and are left out: ${dropped.map((d) => d.id).join(', ')}\n`);
  const mine = kept.filter((t) => !v.only || v.only.split(',').includes(t.id));
  results.push(...await runByHand(mine, { base: v.url, adminKey: process.env.ADMIN_KEY, webhookSecret: process.env.WEBHOOK_SECRET, psp }, { tag: Math.random().toString(36).slice(2, 7) }));
}
// Something fails: is it the service or the kit? The contract itself, served by the kit, takes the same checks.
const off = results.some((r) => !r.pass && !r.id.startsWith('hand')) ? await mistaken(k, p) : new Map();
if (off.size) { console.log(`${off.size} of the checks are errors of the kit, not of the service, and are left out: ${[...off.keys()].join(', ')}\n`); results = results.filter((r) => !off.has(r.id)); }
const mute = results.filter((r) => r.skipped);
const failed = results.filter((r) => !r.pass);
// The same fault breaks many checks. The shortest stories say it best.
const shown = v.all ? failed : failed.sort((a, b) => a.error.length - b.error.length).slice(0, 6);
for (const r of shown) console.log(`FAIL ${r.id}: ${r.name}\n${r.error}\n`);
if (failed.length > shown.length) console.log(`... and ${failed.length - shown.length} more that fail: ${failed.slice(shown.length).map((r) => r.id).join(', ')}\n`);
for (const r of results.filter((x) => x.note)) console.log(`NOTE, not a failure: ${r.note.split('\n=> ').at(-1)}`);
console.log(`${results.length - failed.length}/${results.length} passed`);
if (mute.length) console.log(`${mute.length} of them could not be asked this time and say nothing: ${mute.map((r) => r.id).join(', ')}`);
if (failed.length) console.log('Each failure is a difference between the service and the contract. Read the brief to see which of the two is wrong, and correct that one.');
process.exit(failed.length ? 1 : 0);
