// What worked before a change and does not work after it. No Docker, no model.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { broken, read } from '../line/keep.mjs';

const text = (rows) => rows.map((r) => JSON.stringify(r)).join('\n');
const was = read(text([{ name: 'a', ok: true }, { name: 'b', ok: true }, { name: 'c', ok: true }, { name: 'd', ok: false, said: 'no' }]));
test('a call that worked and is refused is told apart from those that wait for it', () => {
  const r = broken(was, read(text([{ name: 'a', ok: false, status: 409, said: 'say who' }, { name: 'b', ok: false, said: 'not reached: a' }, { name: 'c', ok: true }, { name: 'd', ok: false }])));
  assert.deepEqual([r.first.map((x) => x.name), r.behind.map((x) => x.name)], [['a'], ['b']]);
});
test('a call that never worked is not a loss, and one that is not made any more is', () => {
  const r = broken(was, read(text([{ name: 'a', ok: true }, { name: 'b', ok: true }])));
  assert.deepEqual(r.first.map((x) => x.name), ['c']);
});
test('what is not a line of JSON is passed over', () => { assert.equal(read('hello\n{"x":1}\nnull\n{"name":"a","ok":true}\n').size, 1); });
