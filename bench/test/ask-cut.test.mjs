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
