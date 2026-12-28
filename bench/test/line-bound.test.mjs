import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bind, LAW, offOf } from '../line/bound.mjs';
import { readRefusals } from '../line/marks.mjs';

const order = '# Order\n\n- A walk is booked two days before.\n\n## Before refusing something that is not written here\n\nThe shorter law.\n';

test('the law takes the place of the shorter one and the order stays as it was', () => {
  const t = bind(order);
  assert.ok(t.startsWith('# Order\n\n- A walk is booked two days before.\n\n## Whom a refusal binds'));
  assert.ok(!t.includes('The shorter law.') && !t.includes('born off'));
  assert.equal(bind('# Order\n\nOnly this.'), `# Order\n\nOnly this.\n\n${LAW}\n`);
});

test('what nobody asked for is born off, once; what has words or is evident stays', () => {
  const said = 'They have to book two days before, that yes.';
  const found = readRefusals('3 | a neighbour, from booking late | book two days before | neighbours\n4 | anybody, from more than three dogs | NONE | NONE\n5 | anybody, from more than three dogs | NONE | NONE\n6 | a neighbour, from seeing the walks of another | EVIDENT | NONE\n7 | a neighbour, from paying in cash | we never take cash here | neighbours', said);
  const off = offOf(found, new Set([6]));
  assert.deepEqual(off, ['anybody, from more than three dogs', 'a neighbour, from paying in cash']);
  assert.match(bind(order, off), /## Refusals that are born off[^]*- anybody, from more than three dogs\n- a neighbour, from paying in cash\n$/);
});
