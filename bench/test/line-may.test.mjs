// Who may (line/pieces/may/may.ts): rules said once, ties with a first and a last day, and the same rule for the address, the list and the message.
// The tests with a database need PG_TEST_URL and the package pg (PG_TEST_MODULE says where).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { audience, may, must, only, TABLES, theirs, tie, ties, untie } from '../line/pieces/may/may.ts';
import { turn } from '../line/pieces/turns/turns.ts';

const RULES = {
  'see bill': { as: ['manager'], tied: ['holder', 'guest'], by: 'account' },
  'approve return': { as: ['manager', 'cashier'], notBy: 'asked_by' },
  'see everything': { as: ['manager'] },
};
const url = process.env.PG_TEST_URL, BY = { by: 'setup' };
const fresh = async () => {
  const { default: pg } = await import(process.env.PG_TEST_MODULE ?? 'pg'), pool = new pg.Pool({ connectionString: url, max: 5 });
  await pool.query(`DROP TABLE IF EXISTS may_ties, may_refused; ${TABLES}`);
  return pool;
};

test('a list asks the database only for the rows of whoever asks', () => {
  assert.equal(only({ all: false }, 'b.account', 2), 'b.account::text = ANY($2::text[])');
  assert.match(only({ all: true }, 'b.account', 2), /^\(TRUE OR \$2::text\[\] IS NULL\)$/);
});

test('with a database: what they are, what they are tied to, and never what the caller sent', { skip: !url }, async () => {
  const pool = await fresh();
  try {
    await turn(pool, async (db) => {
      await tie(db, { person: 'm', kind: 'manager', ...BY }); await tie(db, { person: 'c', kind: 'cashier', ...BY });
      const h = await tie(db, { person: 'h', kind: 'holder', of: 7, ...BY }); assert.deepEqual(await tie(db, { person: 'h', kind: 'holder', of: 7, ...BY }), { id: h.id, made: false });
      await tie(db, { person: 'g', kind: 'guest', of: 7, since: '2026-01-01', until: '2026-12-31', ...BY });
      const bill = { id: 1, account: 7 }, other = { id: 2, account: 8 };
      assert.equal(await may(db, RULES, 'm', 'see bill', other), true);
      assert.equal(await may(db, RULES, 'h', 'see bill', bill), true);
      assert.equal(await may(db, RULES, 'h', 'see bill', other), false, 'tied to one account is not tied to another');
      assert.equal(await may(db, RULES, 'h', 'see bill', {}), false, 'a row that does not say what it is of is of nobody');
      assert.equal(await may(db, RULES, 'h', 'see everything'), false);
      assert.equal(await may(db, RULES, null, 'see bill', bill), false);
      assert.equal(await may(db, RULES, 'g', 'see bill', bill, { on: '2026-12-31' }), true);
      assert.equal(await may(db, RULES, 'g', 'see bill', bill, { on: '2027-01-01' }), false, 'the day after the last one it gives nothing');
      assert.equal(await may(db, RULES, 'g', 'see bill', bill), false);
      await assert.rejects(may(db, RULES, 'm', 'delete bill', bill), /no rule says who may/);
      await assert.rejects(may(db, { x: { tied: ['holder'] } }, 'm', 'x', bill), /does not say which field/);
      // whoever asked for it does not approve it, whatever else they are
      assert.equal(await may(db, RULES, 'c', 'approve return', { asked_by: 'c' }), false); assert.equal(await may(db, RULES, 'm', 'approve return', { asked_by: 'c' }), true);
      // the list and the message follow the same rule as the address
      assert.deepEqual(await theirs(db, RULES, 'h', 'see bill'), { all: false, of: ['7'] }); assert.deepEqual(await theirs(db, RULES, 'm', 'see bill'), { all: true, of: [] }); assert.deepEqual(await theirs(db, RULES, 'g', 'see bill'), { all: false, of: [] });
      assert.deepEqual(await audience(db, RULES, 'see bill', bill), ['h', 'm']); assert.deepEqual(await audience(db, RULES, 'see bill', bill, { on: '2026-06-01' }), ['g']);
      assert.deepEqual(await audience(db, RULES, 'approve return', { asked_by: 'c' }), ['m']);
      // a tie ends, and it ends everywhere
      const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), last = day(3), next = day(4); // the tie began today: its last day is counted from today, and not from a date that was once ahead
      await untie(db, { id: h.id, last, by: 'm' }); assert.equal(await may(db, RULES, 'h', 'see bill', bill, { on: last }), true); assert.equal(await may(db, RULES, 'h', 'see bill', bill, { on: next }), false);
      assert.deepEqual(await audience(db, RULES, 'see bill', bill, { on: next }), ['m']); assert.equal((await ties(db, 'h', { on: next })).length, 0);
      await assert.rejects(tie(db, { person: 'x', kind: 'holder', of: 1, by: ' ' }), /who made it/);
    });
    // a refusal is 403, says nothing of what exists, and stays written although the turn is refused
    const answer = await turn(pool, (db) => must(db, RULES, 'c', 'see bill', { account: 7 }));
    assert.equal(answer.status, 403); assert.deepEqual(await answer.json(), { error: 'may_not' });
    assert.equal((await turn(pool, (db) => must(db, RULES, null, 'see bill', { account: 7 }))).status, 401);
    assert.equal(await turn(pool, (db) => must(db, RULES, 'm', 'see bill', { account: 7 })), null);
    assert.deepEqual((await pool.query('SELECT person, action, of FROM may_refused ORDER BY id')).rows, [{ person: 'c', action: 'see bill', of: '7' }, { person: '', action: 'see bill', of: '7' }]);
  } finally { await pool.end(); }
});
