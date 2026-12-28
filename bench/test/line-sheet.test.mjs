import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byLines, inFront, readAnswers, readSheet, redLine, sortCase, withAnswers } from '../line/marks.mjs';

test('a sheet is numbered in a row through its parts, and what goes over the limit stays out', () => {
  const t = 'Here it is.\n\n## What we proposed\n\n- One?\n- Two?\n\n## Selling\n1. Three?\n2. Four?\n\n## Empty\n\nnothing';
  assert.deepEqual(readSheet(t), [
    { title: 'What we proposed', asks: [{ n: 1, text: 'One?' }, { n: 2, text: 'Two?' }] },
    { title: 'Selling', asks: [{ n: 3, text: 'Three?' }, { n: 4, text: 'Four?' }] },
  ]);
  assert.deepEqual(readSheet(t, 3).map((p) => p.asks.length), [2, 1]);
  assert.deepEqual(readSheet(t, 2).map((p) => p.title), ['What we proposed']);
});

test('what goes in front of a sheet and at its end is numbered with the rest, and an empty part does not go', () => {
  const parts = readSheet('## Selling\n- One?\n- Two?');
  assert.deepEqual(inFront(parts, [['Who', ['A?']], ['How', []]], ['More', ['Z?']]), [
    { title: 'Who', long: true, asks: [{ n: 1, text: 'A?' }] }, { title: 'Selling', asks: [{ n: 2, text: 'One?' }, { n: 3, text: 'Two?' }] }, { title: 'More', long: true, asks: [{ n: 4, text: 'Z?' }] },
  ]);
});

test('an order is put right line by line, and what is not named stays as it is', () => {
  const o = '# Order\n\n- One\n  - Two\n- Three';
  assert.equal(byLines(o), '1: # Order\n\n3: - One\n4:   - Two\n5: - Three');
  assert.deepEqual(redLine(o, 'Here:\n3: OUT\n4: - Two, not the office\n5: - Three\n2: x\n99: y\nNO RULE: 3, 4'), { text: '# Order\n\n  - Two, not the office\n- Three', out: 1, again: 1 });
  assert.equal(redLine(o, 'nothing').text, o);
});

test('the answers are read by their number, however they are written', () => {
  const t = 'Sure:\n1: yes, until 20:00\n- 2. no\n**3:** only the office\nand the cook\n4) ?\n5:';
  assert.deepEqual(readAnswers(t), [[1, 'yes, until 20:00'], [2, 'no'], [3, 'only the office and the cook'], [4, '?']]);
  assert.deepEqual(readAnswers('ok'), []);
});

test('a case is answered with one of two words, and nothing else is an answer', () => {
  assert.deepEqual(['AWAY', '**Away**, but three', 'LET: they pay after', 'let', 'yes', 'NO', '?', 'They get away with it', ''].map(sortCase), ['away', 'away', 'let', 'let', null, null, null, null, null]);
});

test('the order carries what was answered, and apart what had no answer', () => {
  const parts = readSheet('## Lending\n- How many at once?\n- Until what hour?\n## Money\n- Is there a deposit?');
  const said = parts.flatMap((p) => p.asks.map((q) => ({ ...q, part: p.title, answer: ['two', '?', '?'][q.n - 1] })));
  const { known, sheet, order } = withAnswers('# Order', parts, said);
  assert.deepEqual(known.map((q) => q.n), [1]);
  assert.match(sheet, /### Money/);
  const [answered, open] = order.split('## What the client has never thought about');
  assert.match(answered, /^# Order[^]*How many at once\?\n {2}\*\*two\*\*/); assert.doesNotMatch(answered, /Until what hour|### Money/);
  assert.match(open, /- Until what hour\?\n\n### Money\n\n- Is there a deposit\?/);
  assert.match(order, /## Before refusing something that is not written here/);
});
