// The account that the agents work with has an amount for every few hours. When it runs out, a session dies in the middle of its work.
// The line does not: it waits for the hour at which it is renewed, and another session goes on from what the first one left.

/** null if the session did not end because of the limit. Otherwise when it is renewed, in ms, or 0 if nobody said. */
export function cutByLimit(events) {
  const end = events.findLast((e) => e.type === 'result');
  if (!end?.is_error || /max_budget|max_turns/.test(end.subtype || '')) return null;
  const last = events.findLast((e) => e.type === 'rate_limit_event')?.rate_limit_info;
  if (last?.status !== 'rejected' && !/hit your .*limit/i.test(String(end.result || ''))) return null;
  return last?.status === 'rejected' && last.resetsAt ? last.resetsAt * 1000 : 0;
}

/** How long to wait: until a little after it is renewed. If nobody said when, a quarter of an hour. null if it is too far away to wait for it. */
export function waitFor(at, now = Date.now(), most = 6 * 3600e3) {
  const ms = at ? Math.max(at - now, 0) + 90e3 : 15 * 60e3;
  return ms > most ? null : ms;
}
