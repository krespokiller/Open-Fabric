import assert from 'node:assert/strict';
import test from 'node:test';
import { close, door, notices } from '../line/pieces/door/door.ts';

// A database of two tables, enough for the sentences of the piece.
function fake() {
  const rules = new Map(), seen = new Map();
  const query = async (text, v = []) => {
    if (/^INSERT INTO door_rules/.test(text)) { const r = rules.get(v[0]) ?? { name: v[0], since: v[1], closed_at: null }; r.missing = v[2]; rules.set(v[0], r); return { rows: [r] }; }
    if (/^INSERT INTO door_notices/.test(text)) { const k = `${v[0]} ${v[1]}`, n = seen.get(k) ?? { rule: v[0], caller: v[1], times: 0 }; n.times += 1; n.last_about = v[2]; seen.set(k, n); return { rows: [] }; }
    if (/^UPDATE door_rules/.test(text)) { const r = rules.get(v[0]); if (r) r.closed_at = v[1] ? null : new Date(); return { rows: [] }; }
    return { rows: [...rules.values()].flatMap((r) => { const n = [...seen.values()].filter((x) => x.rule === r.name); return n.length ? n.map((x) => ({ ...r, ...x })) : [r]; }) };
  };
  return query;
}
const RULES = { sign: { since: '2026-12-27', missing: 'the signature' } };
const call = (version, caller = 'partner') => ({ headers: new Headers(version ? { 'Api-Version': version } : {}), caller, about: 'sale 1' });

test('whoever was calling from before goes through, and it is noted once for each caller', async () => {
  const q = fake();
  assert.equal(await door(q, RULES, 'sign', call()), 'pass'); assert.equal(await door(q, RULES, 'sign', call('2026-01-01')), 'pass'); assert.equal(await door(q, RULES, 'sign', call(null, 'phone')), 'pass');
  assert.deepEqual((await notices(q)).map((n) => [n.caller, n.times]), [['partner', 2], ['phone', 1]]);
});
test('whoever knows the new version has to meet it, and is not noted', async () => {
  const q = fake();
  assert.equal(await door(q, RULES, 'sign', call('2026-12-27')), 'refuse'); assert.equal(await door(q, RULES, 'sign', call('2027-02-01')), 'refuse');
  assert.equal((await notices(q)).length, 0);
});
test('a version that is not a day is that of somebody from before', async () => {
  assert.equal(await door(fake(), RULES, 'sign', call('v9')), 'pass');
});
test('closed, it is refused to all, and open again it is not', async () => {
  const q = fake(); await door(q, RULES, 'sign', call()); await close(q, 'sign');
  assert.equal(await door(q, RULES, 'sign', call()), 'refuse'); await close(q, 'sign', { open: true }); assert.equal(await door(q, RULES, 'sign', call()), 'pass');
});
test('a rule that does not exist is a mistake of who calls it', async () => { await assert.rejects(door(fake(), RULES, 'other', call()), /no rule/); });
