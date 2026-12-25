import assert from 'node:assert/strict';
import test from 'node:test';
import { compare, draw, noStamp, which, words } from '../gauge-lab/ask/nudge.mjs';

test('the 24 runs are four services with six changes each', () => {
  assert.deepEqual(which(1), { service: 1, change: 0 }); assert.deepEqual(which(6), { service: 1, change: 5 }); assert.deepEqual(which(7), { service: 2, change: 0 }); assert.deepEqual(which(24), { service: 4, change: 5 });
  assert.deepEqual(draw(['a', 'b', 'c'], 'k', 2), draw(['c', 'b', 'a'], 'k', 2));
});

test('only the list has what the client said before', () => {
  assert.doesNotMatch(words('One more field.', null), /before/); assert.match(words('One more field.', 'Not after ten.'), /said before[\s\S]*Not after ten\.[\s\S]*## Now[\s\S]*One more field\./);
});

test('two arms are compared on the same service and change, with a two-sided sign test', () => {
  const of = (s) => Object.fromEntries([...s].map((x, i) => [i, x === '1']));
  assert.deepEqual(compare(of('11111100'), of('00000000')), { onlyA: 6, onlyB: 0, p: 0.03125 });
  assert.equal(compare(of('1100'), of('1100')).p, 1); assert.equal(compare(of('1110'), of('0001')).p, 0.625);
});

test('a copy of a service leaves out the mark of installed dependencies, and nothing else', () => {
  assert.deepEqual(['/w', '/w/.bench-install', '/w/package.json', '/w/app/bench-install.ts'].filter(noStamp), ['/w', '/w/package.json', '/w/app/bench-install.ts']);
});
