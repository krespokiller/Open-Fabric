import assert from 'node:assert/strict';
import test from 'node:test';
import { tables, turn } from '../line/pieces/turns/turns.ts';

const wait = (ms) => new Promise((go) => { setTimeout(go, ms); });
// A pool that keeps what is run in it; `say` can fail for a sentence.
const fake = (say = () => {}) => { const log = [], broken = []; return { log, broken, connect: async () => ({ query: async (t) => { log.push(t); say(t); return { rows: [], rowCount: 0 }; }, release: (b) => { broken.push(b); } }) }; };

test('two turns at once go one after the other', async () => {
  const p = fake(); let left = 1; const got = [];
  const buy = () => turn(p, async () => { const n = left; await wait(5); if (n < 1) { got.push('no'); return; } left = n - 1; got.push('yes'); });
  await Promise.all([buy(), buy(), buy()]);
  assert.deepEqual(got, ['yes', 'no', 'no']); assert.equal(left, 0);
});
test('a refusal and a failure leave nothing written, and the next one goes on', async () => {
  const p = fake();
  assert.equal((await turn(p, async () => new Response('', { status: 409 }))).status, 409); assert.equal(p.log.at(-1), 'ROLLBACK');
  await assert.rejects(turn(p, async () => { throw new Error('x'); }), /x/); assert.equal(p.log.at(-1), 'ROLLBACK');
  assert.equal(await turn(p, async () => 3), 3); assert.equal(p.log.at(-1), 'COMMIT');
  assert.deepEqual(p.broken, [false, false, false]);
});
test('a turn inside a turn joins it instead of waiting for ever', async () => {
  const p = fake();
  assert.equal(await turn(p, () => turn(p, async () => 7)), 7);
  assert.equal(p.log.filter((x) => x === 'BEGIN').length, 1);
});
test('the tables are made once, and again if they failed', async () => {
  let bad = true; const p = fake((t) => { if (t === 'T' && bad) throw new Error('down'); });
  await assert.rejects(tables(p, 'T'), /down/); bad = false;
  await Promise.all([tables(p, 'T'), tables(p, 'T')]); await tables(p, 'T');
  assert.equal(p.log.filter((x) => x === 'T').length, 2);
});
