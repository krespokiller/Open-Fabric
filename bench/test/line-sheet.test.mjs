import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readAnswers, readSheet, sortCase } from '../line/marks.mjs';

test('a sheet is numbered in a row through its parts, and what goes over the limit stays out', () => {
  const t = 'Here it is.\n\n## What we proposed\n\n- One?\n- Two?\n\n## Selling\n1. Three?\n2. Four?\n\n## Empty\n\nnothing';
  assert.deepEqual(readSheet(t), [
    { title: 'What we proposed', asks: [{ n: 1, text: 'One?' }, { n: 2, text: 'Two?' }] },
    { title: 'Selling', asks: [{ n: 3, text: 'Three?' }, { n: 4, text: 'Four?' }] },
  ]);
  assert.deepEqual(readSheet(t, 3).map((p) => p.asks.length), [2, 1]);
  assert.deepEqual(readSheet(t, 2).map((p) => p.title), ['What we proposed']);
});

test('the answers are read by their number, however they are written', () => {
  const t = 'Sure:\n1: yes, until 20:00\n- 2. no\n**3:** only the office\nand the cook\n4) ?\n5:';
  assert.deepEqual(readAnswers(t), [[1, 'yes, until 20:00'], [2, 'no'], [3, 'only the office and the cook'], [4, '?']]);
  assert.deepEqual(readAnswers('ok'), []);
});

test('a case is answered with one of two words, and nothing else is an answer', () => {
  assert.deepEqual(['AWAY', '**Away**, but three', 'LET: they pay after', 'let', 'yes', 'NO', '?', 'They get away with it', ''].map(sortCase), ['away', 'away', 'let', 'let', null, null, null, null, null]);
});
