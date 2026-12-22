#!/usr/bin/env node
// The verdicts of E18, written before its campaign. The rules are in section 2 of its record.
//   node analysis/e18.mjs experiments/E18-cost-and-serious-defects/data
// The folder holds runs-<brief>.csv (from the harness), failures.csv (brief,arm,run,failed ids) and serious.json
// ({ brief: [ids of the tests whose failure is a serious defect] }, fixed before the campaign).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { exactCmh, newcombe, readRuns, rng, wilson } from './stats.mjs';

export const BRIEFS = ['booking', 'giftcards', 'dispatch'];
export const ARMS = ['workshop', 'line', 'workshop-gauge', 'line-gauge'];
export const RUNS = 11;
const MIN_CORRECT = 5;

const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const mean = (xs) => sum(xs) / xs.length;
const cell = (runs, brief, arm) => runs.filter((r) => r.brief === brief && r.arm === arm);

// Percentile interval of statistic(sample), resampling the runs inside each cell.
export function bootstrap(runs, arms, briefs, statistic, { seed = 20261222, resamples = 10000 } = {}) {
  const next = rng(seed);
  const cells = arms.map((arm) => briefs.map((brief) => cell(runs, brief, arm)));
  const values = [];
  for (let i = 0; i < resamples; i++) values.push(statistic(cells.map((byBrief) => byBrief.map((c) => c.map(() => c[Math.floor(next() * c.length)])))));
  values.sort((a, b) => a - b);
  return { estimate: statistic(cells), lower: values[Math.floor(0.025 * resamples)], upper: values[Math.ceil(0.975 * resamples) - 1] };
}

// Both take [treatment, control], each a list of cells, one per brief.
export const ratioPerRun = ([t, c]) => Math.exp(mean(t.map((_, i) => mean(t[i].map((r) => Math.log(r.cost))) - mean(c[i].map((r) => Math.log(r.cost))))));
const perCorrect = (cells) => { const all = cells.flat(); const n = all.filter((r) => r.correct).length; return n ? sum(all.map((r) => r.cost)) / n : Infinity; };
// An arm with nothing correct in a sample costs infinitely more than the other; with nothing correct in both there is no ratio.
export const ratioPerCorrect = ([t, c]) => { const [a, b] = [perCorrect(t), perCorrect(c)]; return a === Infinity && b === Infinity ? 1 : a === Infinity ? Infinity : b === Infinity ? 0 : a / b; };

const strata = (runs, pairs, hit) => pairs.map(([treatment, control, brief]) => {
  const [t, c] = [cell(runs, brief, treatment), cell(runs, brief, control)];
  return { stack: 'nextjs', slot: `${brief}/${treatment}`, xT: t.filter(hit).length, nT: t.length, xC: c.filter(hit).length, nC: c.length };
});
const difference = (cells) => { const [xT, nT, xC, nC] = ['xT', 'nT', 'xC', 'nC'].map((k) => sum(cells.map((c) => c[k]))); return { xT, nT, xC, nC, ...newcombe(xT, nT, xC, nC), difference: xT / nT - xC / nC }; };

export function verdicts(runs, options = {}) {
  for (const brief of BRIEFS) for (const arm of ARMS) if (cell(runs, brief, arm).length !== RUNS) throw new Error(`incomplete block: ${brief} / ${arm} has ${cell(runs, brief, arm).length} runs of ${RUNS}`);
  const correct = (r) => r.correct;
  const serious = (r) => r.serious;
  const pairs = (t, c) => BRIEFS.map((b) => [t, c, b]);
  const nCorrect = (arm) => runs.filter((r) => r.arm === arm && r.correct).length;
  const ratio = (t, c, briefs, f) => bootstrap(runs, [t, c], briefs, f, options);
  const out = {};

  const t16 = ratio('line', 'workshop', BRIEFS, ratioPerCorrect);
  const enough = Math.min(nCorrect('line'), nCorrect('workshop')) >= MIN_CORRECT;
  out.T16 = { ...t16, verdict: !enough ? 'undecidable' : t16.upper <= 1 ? 'supported' : t16.lower > 1 ? 'refuted' : 'undecidable', cause: enough ? null : `an arm has under ${MIN_CORRECT} correct runs` };

  const covered = ['booking', 'giftcards'];
  const t29 = ratio('line', 'workshop', covered, ratioPerRun);
  const perBrief = Object.fromEntries(BRIEFS.map((b) => [b, ratio('line', 'workshop', [b], ratioPerRun)]));
  out.T29 = { ...t29, perBrief, verdict: t29.upper < 0.8 && covered.every((b) => perBrief[b].estimate < 1) ? 'supported' : t29.lower > 0.8 ? 'refuted' : 'undecidable' };

  const c14 = strata(runs, pairs('line', 'workshop'), correct);
  // No verdict: with 33 runs per arm a true difference of 20 points would be seen 3 times in 10.
  out.T14 = { ...difference(c14), verdict: 'without a verdict', p: exactCmh(c14).pUpper };

  const c15 = strata(runs, pairs('line', 'workshop-gauge'), correct);
  const p15 = exactCmh(c15);
  const more = p15.pUpper <= 0.025;
  const fewer = exactCmh(c15.map(({ xT, nT, xC, nC, ...k }) => ({ ...k, xT: xC, nT: nC, xC: xT, nC: nT }))).pUpper <= 0.025;
  const r15 = ratio('line', 'workshop-gauge', BRIEFS, ratioPerCorrect);
  const d15 = difference(c15);
  const enough15 = Math.min(nCorrect('line'), nCorrect('workshop-gauge')) >= MIN_CORRECT;
  out.T15 = { ...d15, ratio: r15, pMore: p15.pUpper, verdict: fewer || (enough15 && r15.lower > 1) ? 'refuted' : more || (enough15 && d15.difference >= -0.1 && r15.upper < 1) ? 'supported' : 'undecidable' };

  // Treatment and control are swapped: the count is of services with a serious defect, and fewer is better.
  const c30 = strata(runs, [...pairs('workshop', 'workshop-gauge'), ...pairs('line', 'line-gauge')], serious);
  const p30 = exactCmh(c30).pUpper;
  const d30 = difference(c30);
  out.T30 = { ...d30, p: p30, verdict: p30 <= 0.025 ? 'supported' : d30.upper < 0.1 ? 'refuted' : 'undecidable' };
  return out;
}

export function load(dir) {
  const failures = new Map(fs.readFileSync(path.join(dir, 'failures.csv'), 'utf8').trim().split('\n').slice(1).map((l) => { const [b, a, r, ids = ''] = l.split(','); return [`${b}/${a}/${r}`, ids.split(' ').filter(Boolean)]; }));
  const serious = JSON.parse(fs.readFileSync(path.join(dir, 'serious.json'), 'utf8'));
  return BRIEFS.flatMap((brief) => {
    const text = fs.readFileSync(path.join(dir, `runs-${brief}.csv`), 'utf8').trim().split('\n');
    const head = text[0].split(',');
    return text.slice(1).map((l) => {
      const row = Object.fromEntries(l.split(',').map((v, i) => [head[i], v]));
      const failed = failures.get(`${brief}/${row.arm}/${row.run}`);
      if (!failed) throw new Error(`no failures row for ${brief}/${row.arm}/${row.run}`);
      if ((failed.length === 0) !== (row.correct === '1')) throw new Error(`failures.csv and runs-${brief}.csv disagree on ${row.arm}/${row.run}`);
      // A service that does not start is a failure anybody sees, not a hidden defect.
      return { brief, arm: row.arm, run: Number(row.run), cost: Number(row.cost_usd), minutes: Number(row.model_ms) / 60000, correct: row.correct === '1', built: row.built_final === 'true', serious: row.built_final === 'true' && failed.some((id) => serious[brief].includes(id)), failed };
    });
  });
}

const pct = (x) => `${Math.round(100 * x)}%`;
const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : String(x));
export function render(runs, v) {
  const lines = [];
  for (const brief of [...BRIEFS, null]) {
    lines.push(`\n### ${brief ?? 'Pooled'}\n`, '| Arm | Correct | 95% Wilson | Serious defect | Dollars per run | Dollars per correct run | Minutes |', '| --- | --- | --- | --- | --- | --- | --- |');
    for (const arm of ARMS) {
      const c = runs.filter((r) => r.arm === arm && (!brief || r.brief === brief));
      const k = c.filter((r) => r.correct).length;
      const w = wilson(k, c.length);
      const cost = c.map((r) => r.cost);
      lines.push(`| \`${arm}\` | ${k} of ${c.length} | ${pct(w.lower)} to ${pct(w.upper)} | ${c.filter((r) => r.serious).length} | ${mean(cost).toFixed(3)} (${Math.min(...cost).toFixed(3)} to ${Math.max(...cost).toFixed(3)}) | ${k ? (sum(cost) / k).toFixed(3) : 'none'} | ${mean(c.map((r) => r.minutes)).toFixed(1)} |`);
    }
  }
  const ci = (r) => `${f2(r.estimate)} (${f2(r.lower)} to ${f2(r.upper)})`;
  const diff = (r) => `${r.xT} of ${r.nT} against ${r.xC} of ${r.nC}: ${Math.round(100 * r.difference)} points (${Math.round(100 * r.lower)} to ${Math.round(100 * r.upper)})`;
  lines.push('\n### Verdicts\n',
    `- T16 ${v.T16.verdict}. Dollars per correct run, line over workshop: ${ci(v.T16)}${v.T16.cause ? `. ${v.T16.cause}` : ''}`,
    `- T29 ${v.T29.verdict}. Dollars per run, line over workshop, booking and giftcards: ${ci(v.T29)}. Per brief: ${BRIEFS.map((b) => `${b} ${ci(v.T29.perBrief[b])}`).join('; ')}`,
    `- T14 ${v.T14.verdict}. Correct, line against workshop: ${diff(v.T14)}, p = ${v.T14.p.toFixed(4)}`,
    `- T15 ${v.T15.verdict}. Correct, line against workshop-gauge: ${diff(v.T15)}, p = ${v.T15.pMore.toFixed(4)}. Dollars per correct run: ${ci(v.T15.ratio)}`,
    `- T30 ${v.T30.verdict}. Serious defect, without the gauge against with it: ${diff(v.T30)}, p = ${v.T30.p.toFixed(4)}`);
  return lines.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const runs = load(process.argv[2]);
  console.log(render(runs, verdicts(runs)));
}
