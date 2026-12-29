// The same questions for each list, each thing and each step: what this program writes, and where the answers go in the order. No model.
import assert from 'node:assert/strict';
import test from 'node:test';
import { questions, withEvery } from '../line/every.mjs';

test('one single thing in each question, each name once, and what is not a name is chatter', () => {
  const parts = questions('Here it is:\n- LIST | the loans of today, the desk\nLIST | The loans of today, the desk.\nOPEN | a member | a book on loan\nOPEN | a room\nOPEN |\nDATE | the return of a book\nSTEP | the desk | lends a book\nELSE | no');
  assert.deepEqual(parts.map((p) => p.asks.length), [3, 2, 1, 1]);
  assert.deepEqual(parts.flatMap((p) => p.asks.map((q) => q.n)), [1, 2, 3, 4, 5, 6, 7]);
  assert.match(parts[1].asks[0].text, /^A member, a book on loan: how many/);
  assert.match(parts[3].asks[0].text, /^The desk, lends a book: what has to have happened/);
});

test('no more of a kind than what fits', () => {
  const [p] = questions(Array.from({ length: 30 }, (_, i) => `LIST | list ${i}`).join('\n'));
  assert.equal(p.asks.length, 30);
});

test('what they answered goes before how to refuse, and what has no answer changes nothing', () => {
  const parts = questions('LIST | the loans\nSTEP | the desk lends'), order = '# Order\n\nA rule.\n\n## Before refusing something that is not written here\n\nLet it through.\n';
  const got = withEvery(order, parts, new Map([[1, 'the newest first'], [2, '?']]));
  assert.equal(got.known, 1);
  assert.ok(got.order.indexOf('the newest first') > got.order.indexOf('A rule.') && got.order.indexOf('the newest first') < got.order.indexOf('## Before refusing'));
  assert.ok(!got.order.includes('does not appear') && got.order.trimEnd().endsWith('Let it through.'));
  assert.equal(withEvery(order, parts, new Map()).order, order);
});
