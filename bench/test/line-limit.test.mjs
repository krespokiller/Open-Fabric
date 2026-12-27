import assert from 'node:assert/strict';
import test from 'node:test';
import { cutByLimit, waitFor } from '../line/limit.mjs';

const at = 1798353000, limit = { type: 'rate_limit_event', rate_limit_info: { status: 'rejected', resetsAt: at } }, end = (x) => ({ type: 'result', ...x });

test('a session cut by the account says when it is renewed', () => {
  assert.equal(cutByLimit([limit, end({ is_error: true, result: "You've hit your 5-hour limit · resets 6:30am (UTC)" })]), at * 1000);
  assert.equal(cutByLimit([end({ is_error: true, result: "You've hit your 5-hour limit" })]), 0);
});

test('a session that ended, ran out of its own money or failed for something else is not cut by the account', () => {
  assert.equal(cutByLimit([limit, end({ is_error: false, result: 'done' })]), null);
  assert.equal(cutByLimit([limit, end({ is_error: true, subtype: 'error_max_budget_usd' })]), null);
  assert.equal(cutByLimit([end({ is_error: true, result: 'Not logged in' })]), null);
  assert.equal(cutByLimit([]), null);
});

test('it waits until a little after, and not for days', () => {
  assert.equal(waitFor(1000_000, 400_000), 690_000);
  assert.equal(waitFor(1000, 400_000), 90_000);
  assert.equal(waitFor(0), 900_000);
  assert.equal(waitFor(48 * 3600e3, 0), null);
});
