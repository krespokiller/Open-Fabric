// Each refusal of an order shows the words of the client that asked for it, and those words are looked for here and not by a model.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clientWords, readRefusals } from '../line/marks.mjs';

const talk = '**Client:** I lend bicycles.\n\n**Workshop:** I suppose nobody can have two at once?\n\n**Client:** Children go with a grown-up, always.\nAnd I close at eight.\n';
const order = '# Order\n\n- Nobody has two.\n\n## What the client answered afterwards\n\nTheir words.\n\n- Is there a deposit?\n  **Twenty for visitors, none for neighbours**\n\n## Before refusing\n\nSomething of the workshop.';

test('only the client speaks', () => {
  const said = clientWords(talk, order);
  assert.match(said, /lend bicycles/); assert.match(said, /close at eight/); assert.match(said, /none for neighbours/);
  assert.doesNotMatch(said, /two at once|Nobody has two|Something of the workshop/);
  assert.equal(clientWords(talk).includes('deposit'), false);
});

test('words that the client never said count as none', () => {
  const r = readRefusals([
    '3 | anybody, from having two | nobody can have two at once | everybody',
    '- 4 | a child alone | "children go with a grown-up" | children',
    '5 | after eight | NONE | NONE',
    '4 | a child without a grown-up | Children go with a grown-up | children',
    '6 | visitors without a deposit | Twenty for visitors ... none for neighbours | visitors',
    'this is not a refusal',
  ].join('\n'), clientWords(talk, order));
  assert.deepEqual(r.map((x) => [x.line, x.words ?? null, Boolean(x.invented)]), [[3, null, true], [4, 'children go with a grown-up', false], [4, 'Children go with a grown-up', false], [5, null, false], [6, 'Twenty for visitors ... none for neighbours', false]]);
});

test('the same refusal found twice is one', () => {
  assert.equal(readRefusals('5 | After eight | NONE | NONE\n5 | after eight. | NONE | NONE\n', 'x').length, 1);
});
