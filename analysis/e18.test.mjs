import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMS, BRIEFS, RUNS, ratioPerCorrect, ratioPerRun, render, verdicts } from './e18.mjs';

// cost and correct/serious counts by arm; the cost moves a little from run to run.
const make = (spec) => BRIEFS.flatMap((brief) => ARMS.flatMap((arm) => Array.from({ length: RUNS }, (_, i) => {
  const s = typeof spec[arm] === 'function' ? spec[arm](brief) : spec[arm];
  return { brief, arm, run: i + 1, cost: s.cost * (1 + 0.02 * ((i % 5) - 2)), minutes: 1, correct: i < s.correct, serious: i >= RUNS - s.serious, failed: [] };
})));
const quick = { resamples: 400 };

test('the ratios are treatment over control', () => {
  const runs = (cost, correct) => [[{ cost, correct }, { cost, correct: true }]];
  assert.ok(Math.abs(ratioPerRun([runs(1, true), runs(2, true)]) - 0.5) < 1e-12);
  assert.equal(ratioPerCorrect([runs(1, true), runs(1, false)]), 0.5);
  assert.equal(ratioPerCorrect([[[{ cost: 1, correct: false }]], runs(1, true)]), Infinity);
});

test('a line at half the cost with fewer defects under a gauge supports T16, T29, T15 and T30', () => {
  const v = verdicts(make({ workshop: { cost: 0.04, correct: 6, serious: 5 }, line: { cost: 0.02, correct: 7, serious: 5 }, 'workshop-gauge': { cost: 0.06, correct: 7, serious: 1 }, 'line-gauge': { cost: 0.03, correct: 9, serious: 1 } }), quick);
  assert.deepEqual([v.T16, v.T29, v.T15, v.T30].map((x) => x.verdict), ['supported', 'supported', 'supported', 'supported']);
});

test('the opposite result refutes them', () => {
  const v = verdicts(make({ workshop: { cost: 0.02, correct: 10, serious: 1 }, line: { cost: 0.04, correct: 5, serious: 1 }, 'workshop-gauge': { cost: 0.02, correct: 11, serious: 1 }, 'line-gauge': { cost: 0.03, correct: 9, serious: 1 } }), quick);
  assert.deepEqual([v.T16, v.T29, v.T15].map((x) => x.verdict), ['refuted', 'refuted', 'refuted']);
  assert.notEqual(v.T30.verdict, 'supported');
});

test('equal arms support nothing about correctness or defects, and few correct runs give no ratio', () => {
  const same = { cost: 0.03, correct: 6, serious: 3 };
  const v = verdicts(make({ workshop: same, line: same, 'workshop-gauge': same, 'line-gauge': same }), quick);
  assert.deepEqual([v.T29, v.T15, v.T30].map((x) => x.verdict), ['refuted', 'undecidable', 'undecidable']);
  const none = { cost: 0.03, correct: 1, serious: 3 };
  assert.equal(verdicts(make({ workshop: none, line: none, 'workshop-gauge': same, 'line-gauge': same }), quick).T16.verdict, 'undecidable');
});

test('a missing run stops the analysis, and the report names every arm', () => {
  const same = { cost: 0.03, correct: 6, serious: 3 };
  const runs = make({ workshop: same, line: same, 'workshop-gauge': same, 'line-gauge': same });
  assert.throws(() => verdicts(runs.slice(1), quick), /incomplete block/);
  const text = render(runs, verdicts(runs, quick));
  for (const arm of ARMS) assert.ok(text.includes(`\`${arm}\``));
});
