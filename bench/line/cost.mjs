// What a session cost when it was cut before it could say so. The program that runs it gives the cost at the end; a session stopped by the clock has none, and counted as zero it lets a run go over its limit.
// It is worked out from the transcript: what was read is there message by message, and what was written is the thinking that was announced plus the text. MISSED is what that leaves out, measured in the sessions whose cost is known.
const PER = { read: 0.1, kept: 0.125, again: 0.01, wrote: 0.5 }, LONG = 100000, LONGER = 5, MISSED = 0.82; // Haiku 5.5, dollars per million; over LONG tokens everything costs five times
export function guessCost(events) {
  const messages = new Map(); let model = '', wrote = 0, sums = 0;
  for (const e of events) {
    if (e.subtype === 'thinking_tokens') wrote += e.estimated_tokens_delta || 0;
    if (e.subtype === 'compact_boundary') sums += (e.compact_metadata?.pre_tokens || 0) * PER.again + (e.compact_metadata?.post_tokens || 0) * PER.wrote;
    if (e.type !== 'assistant' || !e.message?.usage) continue;
    messages.set(e.message.id, e.message.usage); model = e.message.model || model;
    for (const b of e.message.content || []) wrote += (b.type === 'text' ? b.text.length : b.type === 'tool_use' ? JSON.stringify(b.input).length : 0) / 3;
  }
  if (!messages.size) return 0;
  if (!/haiku-5/.test(model)) return null;
  let read = 0, long = 0;
  for (const u of messages.values()) {
    const [a, b, c] = [u.input_tokens || 0, u.cache_creation_input_tokens || 0, u.cache_read_input_tokens || 0], times = a + b + c > LONG ? LONGER : 1;
    if (times > 1) long++;
    read += times * (a * PER.read + b * PER.kept + c * PER.again);
  }
  return (read + wrote * PER.wrote * (1 + (LONGER - 1) * (long / messages.size)) + sums) / 1e6 / MISSED;
}
