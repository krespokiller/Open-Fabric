// The cost of a session that was cut before it could say it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { guessCost } from '../line/cost.mjs';

const said = (id, usage, content = [], model = 'claude-haiku-5-5') => ({ type: 'assistant', message: { id, model, usage, content } });

test('what was read counts once for each message, however many times it is repeated', () => {
  const one = said('a', { input_tokens: 0, cache_creation_input_tokens: 40000, cache_read_input_tokens: 0 });
  assert.equal(guessCost([one, one]), guessCost([one]));
  assert.ok(Math.abs(guessCost([one]) - 0.005 / 0.82) < 1e-9);
});

test('thinking and text are counted, and a long message costs five times', () => {
  const short = said('a', { cache_read_input_tokens: 100000 }), long = said('a', { cache_read_input_tokens: 100001 });
  assert.ok(guessCost([short, { type: 'system', subtype: 'thinking_tokens', estimated_tokens_delta: 50 }]) > guessCost([short]));
  assert.ok(guessCost([said('a', {}, [{ type: 'tool_use', input: { a: 'x'.repeat(300) } }])]) > 0);
  assert.ok(guessCost([long]) / guessCost([short]) > 4.9);
});

test('a session that did nothing cost nothing, and a model without a price here is not guessed', () => {
  assert.equal(guessCost([]), 0);
  assert.equal(guessCost([said('a', { input_tokens: 5 }, [], 'claude-other')]), null);
});
