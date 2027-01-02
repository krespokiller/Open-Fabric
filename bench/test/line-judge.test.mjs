// The conductor whose judge is not the builder (line/judge.mjs): what it reads of a plan, of what was answered, and how it deals the heaps.
import assert from 'node:assert/strict';
import test from 'node:test';
import { howOf, inTurn, undoneOf, verdictsOf, dealtAgain } from '../line/judge.mjs';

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

test('what a builder says that it left is every number whose last line in DONE.md is not done, and a number with no line', () => {
  const told = 'Regla que prevalece (2128): el pedido manda.\n\n2201. done: el valor se lee en pesos.\n2202. left: no se hizo en esta sesión; sigue por revisar.\n- **2203**. left: falta\n2204. done: nada\n2203. done: ahora sí\n2206. Done: nada\n';
  const left = undoneOf(told, [2201, 2202, 2203, 2204, 2205, 2206]);
  assert.deepEqual([...left.keys()], [2202, 2205]);
  assert.equal(left.get(2202), 'no se hizo en esta sesión; sigue por revisar.');
  assert.equal(left.get(2205), '');
  assert.deepEqual([...undoneOf('', [1, 2]).keys()], [1, 2]);
  // A number of another heap that is in the file is nobody's here, and a line that is done and then left is left.
  assert.deepEqual([...undoneOf('501. done: a\n501. left: b\n777. left: c\n', [501]).keys()], [501]);
});

test('what was left is dealt again while a deal still builds something, and no more than it is told', () => {
  assert.equal(dealtAgain(0, 3, 0, 29), true); // after the lists, whatever was left
  assert.equal(dealtAgain(1, 3, 29, 14), true); // the deal built 15 of its 29
  assert.equal(dealtAgain(2, 3, 14, 14), false); // a deal that built none of what it was given ends it
  assert.equal(dealtAgain(3, 3, 14, 5), false); // three deals and no more
  assert.equal(dealtAgain(1, 3, 29, 0), false); assert.equal(dealtAgain(0, 0, 0, 29), false); // nothing left; --again 0
});
