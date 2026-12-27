import assert from 'node:assert/strict';
import test from 'node:test';
import { close, door, notices, panel } from '../line/pieces/door/door.ts';

// A database of two tables, enough for the sentences of the piece.
function fake() {
  const closed = new Map(), seen = new Map();
  return async (text, v = []) => {
    if (/^SELECT 1 AS closed/.test(text)) return { rows: closed.has(v[0]) ? [{}] : [] };
    if (/^SELECT rule, closed_at/.test(text)) return { rows: [...closed].map(([rule, closed_at]) => ({ rule, closed_at })) };
    if (/^SELECT rule, caller/.test(text)) return { rows: [...seen.values()] };
    if (/^INSERT INTO door_closed/.test(text)) { if (!closed.has(v[0])) closed.set(v[0], new Date()); return { rows: [] }; }
    if (/^DELETE FROM door_closed/.test(text)) { closed.delete(v[0]); return { rows: [] }; }
    if (/^INSERT INTO door_notices/.test(text)) { const k = `${v[0]} ${v[1]}`, n = seen.get(k) ?? { rule: v[0], caller: v[1], times: 0 }; n.times += 1; n.last_about = v[2]; seen.set(k, n); return { rows: [] }; }
    throw new Error(text);
  };
}
const RULES = { sign: { kind: 'step', since: '2026-12-27', missing: 'the signature' } };
const call = (version, caller = 'partner') => ({ headers: new Headers(version ? { 'Api-Version': version } : {}), caller, about: 'sale 1' });
const who = async (q) => (await notices(q, RULES))[0].callers.map((c) => [c.caller, c.times]);

test('whoever was calling from before goes through, and it is noted once for each caller', async () => {
  const q = fake();
  assert.equal(await door(q, RULES, 'sign', call()), 'pass'); assert.equal(await door(q, RULES, 'sign', call('2026-01-01')), 'pass'); assert.equal(await door(q, RULES, 'sign', call(null, 'phone')), 'pass');
  assert.deepEqual(await who(q), [['partner', 2], ['phone', 1]]);
});
test('whoever knows the new version has to meet it, and is not noted', async () => {
  const q = fake();
  assert.equal(await door(q, RULES, 'sign', call('2026-12-27')), 'refuse'); assert.equal(await door(q, RULES, 'sign', call('2027-02-01')), 'refuse');
  assert.deepEqual(await who(q), []);
});
test('a version that is not a day is that of somebody from before', async () => {
  assert.equal(await door(fake(), RULES, 'sign', call('v9')), 'pass');
});
test('it can be closed before anybody has gone through, and opened again', async () => {
  const q = fake(); await close(q, RULES, 'sign');
  assert.equal(await door(q, RULES, 'sign', call()), 'refuse'); assert.ok((await notices(q, RULES))[0].closedAt);
  await close(q, RULES, 'sign', { open: true }); assert.equal(await door(q, RULES, 'sign', call()), 'pass'); assert.equal((await notices(q, RULES))[0].closedAt, null);
});
test('a rule that does not exist is a mistake of who calls it', async () => { await assert.rejects(door(fake(), RULES, 'other', call()), /no rule/); await assert.rejects(close(fake(), RULES, 'other'), /no rule/); });
test('the panel is only for who may, shows every rule and closes one', async () => {
  const q = fake(), no = panel(q, RULES, async () => new Response(null, { status: 403 })), yes = panel(q, RULES, async () => null);
  const post = (body) => new Request('http://x/door', { method: 'POST', body });
  assert.equal((await no.GET(new Request('http://x/door'))).status, 403); assert.equal((await no.POST(post('{"rule":"sign"}'))).status, 403); assert.equal(await door(q, RULES, 'sign', call()), 'pass');
  assert.equal((await (await yes.GET(new Request('http://x/door'))).json()).rules[0].callers[0].times, 1);
  for (const bad of ['', '{}', '{"rule":"other"}', '{"rule":"toString"}', '{"rule":"sign","open":"no"}']) assert.equal((await yes.POST(post(bad))).status, 422, bad);
  assert.equal((await yes.POST(post('{"rule":"sign"}'))).status, 200); assert.equal(await door(q, RULES, 'sign', call()), 'refuse');
});
