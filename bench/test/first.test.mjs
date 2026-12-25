import test from 'node:test';
import assert from 'node:assert/strict';
import { SCREENS, items } from '../gauge-lab/ask/first.mjs';

test('the words of a client are counted by line, with numbers or with dashes', () => {
  assert.equal(items('1. One thing.\n2) Another.\n\nA line of text\n').length, 2);
  assert.equal(items('- One thing.\n* Another.\n').length, 2);
  assert.equal(items('Nothing.').length, 0);
});

test('the text that asks for screens names no rule of a business', () => {
  assert.ok(!/library|loan|canteen|menu|workshop|garage|campsite|pitch|\d{2,}/i.test(SCREENS));
});
