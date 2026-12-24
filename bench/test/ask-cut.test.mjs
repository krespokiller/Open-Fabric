import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cut, problems } from '../gauge-lab/ask/cut.mjs';

const full = '# Shop\n\nIt sells. A sale costs at least 1. A sale is of one day.\n\n- Nobody sells at night.\n- A sale can be undone.\n';
const rules = ['A sale costs at least 1.', 'A sale is of one day.', 'Nobody sells at night.', 'A sale can be undone.'].map((text, i) => ({ id: `r${i}`, text, question: 'q', answer: 'a' }));

test('the draw takes out the rules that it says, whole, and the same ones each time', () => {
  assert.deepEqual(problems(full, rules), []);
  const { brief, gone } = cut(full, rules, 2, 's');
  assert.equal(gone.length, 2);
  for (const r of rules) assert.equal(brief.includes(r.text), !gone.includes(r));
  assert.deepEqual(cut(full, rules, 2, 's').gone, gone);
  assert.ok(!/^- *$/m.test(brief) && !/ {2}/.test(brief));
  const draws = new Set(Array.from({ length: 30 }, (_, i) => cut(full, rules, 2, `s${i}`).gone.map((r) => r.id).sort().join()));
  assert.ok(draws.size > 3);
});
test('a rule that is not in the brief, is there twice or shares its text with another is told', () => {
  const r = (id, text) => ({ id, text, question: 'q', answer: 'a' });
  assert.equal(problems(full, [r('a', 'Not there')]).length, 1);
  assert.equal(problems(full, [r('a', 'A sale')]).length, 1);
  assert.equal(problems(full, [r('a', 'A sale is of one day.'), r('b', 'of one day.')]).length, 1);
});
test('the questions of three authors are taken in turns, up to the limit', async () => {
  const { inTurns, lines } = await import('../gauge-lab/ask/lists.mjs');
  assert.deepEqual(inTurns([['a1', 'a2', 'a3'], ['b1'], ['c1', 'c2']], 5), ['a1', 'b1', 'c1', 'a2', 'c2']);
  assert.deepEqual(lines('# Questions\n1. One?\n 2) Two?\n\nnot one\n'), ['One?', 'Two?']);
});
test('a rule is met when all the tests that need it alone pass, and is left out when it has none', async () => {
  const { met } = await import('../gauge-lab/ask/met.mjs');
  const tests = [['t1', 'a'], ['t2', 'a'], ['t3', 'b'], ['t4', 'a', 'b'], ['t5', 'a', 'c'], ['t6']].map(([id, ...rules]) => ({ id, rules }));
  assert.deepEqual(met(tests, new Set(['t2', 't4']), ['a', 'b', 'c']), { yes: 1, of: 2 });
});
test('a rule is recovered by a list only within the first questions that count, and only when it is `full`', async () => {
  const { found } = await import('../gauge-lab/ask/recall.mjs');
  const marks = { 3: { full: ['a'], near: ['b'] }, 20: { full: ['c'] }, 21: { full: ['d'] } };
  assert.deepEqual([...found(marks, 20)].sort(), ['a', 'c']);
  assert.deepEqual([...found(marks, 60)].sort(), ['a', 'c', 'd']);
  assert.equal(found(undefined, 20).size, 0);
});
test('a choice is read by its numbers, once each and 20 at most, and a blind choice is worth what chance gives', async () => {
  const { blind, numbers } = await import('../gauge-lab/ask/pools.mjs');
  assert.deepEqual(numbers('3\n- 12\n3\n99\n0\n7. Why?\n', 50), [3, 12, 7]);
  assert.equal(numbers(Array.from({ length: 30 }, (_, i) => i + 1).join('\n'), 30).length, 20);
  assert.ok(Math.abs(blind([1], 60, 20) - 1 / 3) < 1e-9);
  assert.equal(blind([60, 0], 60, 20), 1);
});
