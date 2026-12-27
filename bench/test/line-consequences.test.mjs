import assert from 'node:assert/strict';
import test from 'node:test';
import { choices, questions } from '../line/consequences.mjs';

test('the questions are cut by their number and what is written before them goes', () => {
  assert.deepEqual(questions('Here they are\n\n## 1. One\na\nA) x\nB) y\n\n## 2. Two\nb'), ['## 1. One\na\nA) x\nB) y', '## 2. Two\nb']);
  assert.deepEqual(questions('nothing'), []);
});
test('a choice is a number and a letter, with its few words or without them', () => {
  const c = choices('1: A\n**2: B** - only note it\n3) B, we call them later', 3);
  assert.deepEqual([...c].map(([n, x]) => [n, x.choice]), [[1, 'A'], [2, 'B'], [3, 'B']]);
  assert.equal(c.get(3).words, 'we call them later');
});
test('if one is missing, or is not chosen, there is no answer', () => {
  assert.equal(choices('1: A', 2), null); assert.equal(choices('1: As you like\n2: B', 2), null); assert.equal(choices('1: C\n2: B', 2), null);
});
