import assert from 'node:assert/strict';
import test from 'node:test';
import { listOf, nextRule, tally } from '../gauge-lab/ask/drip.mjs';

// R1 to R3 have a test each; R4 was taken out of the brief and no test can tell it; R5 stayed and no test can tell it.
const tests = [{ id: 't0', rules: [] }, { id: 't1', rules: ['R1'] }, { id: 't2', rules: ['R2'] }, { id: 't3', rules: ['R3'] }];
const IDS = ['R1', 'R2', 'R3', 'R4', 'R5'];

test('the client says one rule at a time, and only what the service breaks now', () => {
  const list = listOf(tests, new Set(['t1', 't2']), ['R1', 'R4'], IDS, 'k');
  assert.deepEqual([...list].sort(), ['R1', 'R2', 'R4']);
  assert.deepEqual(list, listOf(tests, new Set(['t1', 't2']), ['R1', 'R4'], IDS, 'k'));
  const said = []; let failed = new Set(['t1', 't2']);
  const one = nextRule(tests, failed, ['R1', 'R4'], ['R1', 'R2', 'R4'], said); assert.equal(one, 'R1'); said.push(one);
  // The first change also mended R2, so it is not said.
  failed = new Set(); assert.equal(nextRule(tests, failed, ['R1', 'R4'], ['R1', 'R2', 'R4'], said), 'R4'); said.push('R4');
  assert.equal(nextRule(tests, failed, ['R1', 'R4'], ['R1', 'R2', 'R4'], said), undefined);
  // A rule already said and lost later is not said again.
  assert.equal(nextRule(tests, new Set(['t1']), ['R1', 'R4'], ['R1', 'R2', 'R4'], said), undefined);
});

test('what was lost is what passed at some moment and fails at the end', () => {
  const ids = tests.map((t) => t.id);
  assert.deepEqual(tally(ids, [new Set(['t1', 't2', 't3']), new Set(['t2', 't3']), new Set(['t1', 't3'])]), { ever: 3, lost: 1, breaks: 1, failing: 2 });
  assert.deepEqual(tally(ids, [new Set(), new Set(['t0']), new Set()]), { ever: 4, lost: 0, breaks: 1, failing: 0 });
});
