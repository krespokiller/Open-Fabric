// The conductor whose judge is not the builder (line/judge.mjs): what it reads of a plan, of what was answered, and how it deals the heaps.
import assert from 'node:assert/strict';
import test from 'node:test';
import { howOf, inTurn, verdictsOf } from '../line/judge.mjs';

test('of a plan, the one who tries gets only the part that says how each person goes in', () => {
  const plan = '# Plan\n\n## Datos\n\ntabla rentals\n\n## Cómo entra cada persona\n\n| Yuliana | `yuliana` |\n\nEntrada en `/entrar`.\n\n## Dinero\n\nen pesos\n';
  assert.equal(howOf(plan), '## Cómo entra cada persona\n\n| Yuliana | `yuliana` |\n\nEntrada en `/entrar`.');
  assert.equal(howOf('# Plan\n\n## Datos\n\nnada\n'), '');
});

test('what was answered is yes, no or cannot for a number that was asked; anything else is no answer', () => {
  const said = verdictsOf(JSON.stringify([{ n: 501, answer: 'Yes', saw: 'a' }, { n: '502', answer: 'no', saw: 'b' }, { n: 503, answer: 'maybe' }, { n: 999, answer: 'yes' }, { n: 504, answer: 'cannot' }]), [501, 502, 503, 504]);
  assert.deepEqual([...said.keys()], [501, 502, 504]);
  assert.deepEqual(said.get(502), { answer: 'no', saw: 'b' });
  assert.equal(verdictsOf('[{"n": 501, "answer": "yes"', [501]).size, 0);
  assert.equal(verdictsOf('{"n": 501}', [501]).size, 0);
});

test('with two lists a heap is taken from each in turn, and the longer one goes on alone', () => {
  const list = (from, many) => ({ order: [], promises: Array.from({ length: many }, (_, i) => ({ n: from + i })) });
  const heaps = inTurn([list(1, 5), list(501, 2)], 2);
  assert.deepEqual(heaps.map((h) => h.name), ['1-1', '2-1', '1-2', '1-3']);
  assert.deepEqual(heaps.map((h) => h.some.map((p) => p.n)), [[1, 2], [501, 502], [3, 4], [5]]);
  assert.deepEqual(inTurn([list(1, 3)], 10).map((h) => h.some.length), [3]);
});
