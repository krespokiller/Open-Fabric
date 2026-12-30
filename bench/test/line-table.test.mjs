import assert from 'node:assert/strict';
import { test } from 'node:test';
import { written } from '../line/promises.mjs';
import { boxesOf, KINDS, promisesOf, readBoxes, thingsOf } from '../line/table.mjs';

test('each thing is taken once, with its people, and no more than what fits', () => {
  const t = thingsOf(`MONEY | the fee\n- MONEY | The fee.\nmoney | the rent | tenant\nDOOR | the code\nPAPER | x\nDONE\n${Array.from({ length: 40 }, (_, i) => `DECISION | number ${i}`).join('\n')}`);
  assert.deepEqual(t.slice(0, 3), [{ kind: 'MONEY', name: 'the fee' }, { kind: 'MONEY', name: 'the rent, tenant' }, { kind: 'DOOR', name: 'the code' }]);
  assert.equal(t.filter((x) => x.kind === 'DECISION').length, KINDS.DECISION.most);
});

test('the program makes the boxes, all of them, and each one keeps its number', () => {
  const b = boxesOf(thingsOf('MONEY | the fee\nDOOR | the code'));
  assert.equal(b.length, KINDS.MONEY.words.length + KINDS.DOOR.words.length); assert.deepEqual(b.map((x) => x.box), b.map((_, i) => i + 1)); assert.equal(b[0].name, 'the fee');
});

test('a box is answered, is the same as another or is nothing, and what is not one of them is asked again', () => {
  const r = readBoxes('1 | the owner | pays twice | it counts once\n**2** | same as | 1\n3 | nothing | it cannot happen\n4 | same as 4\n5 | the owner | pays\n9 | a | b | c\n- 6 | same as 1', [1, 2, 3, 4, 5, 6]);
  assert.deepEqual([...r.keys()], [1, 2, 3, 6]); assert.deepEqual(r.get(2), { same: 1 }); assert.deepEqual(r.get(3), { nothing: 'it cannot happen' }); assert.deepEqual(r.get(6), { same: 1 });
});

test('what stays gets the number of a promise, and whoever does it reads where it comes from', () => {
  const b = boxesOf([{ kind: 'DOOR', name: 'the code' }]), p = promisesOf(b, new Map([[1, { nothing: 'no' }], [2, { who: 'the owner', does: 'looks', sees: 'nothing of others' }], [3, { same: 2 }]]), 501);
  assert.deepEqual(p.map((x) => x.n), [501]); assert.match(written(p, []), /## 501\n\n\*\*the owner\*\*: looks\n\nThen: nothing of others\n\n> DOOR · the code · somebody gives themselves/);
});
