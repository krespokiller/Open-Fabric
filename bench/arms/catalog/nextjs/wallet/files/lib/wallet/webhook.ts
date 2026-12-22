// Rule: what a verified payment event does to a top-up. Pure function.
export type TopupStatus = 'pending' | 'succeeded' | 'failed';
export type EventType = 'charge.succeeded' | 'charge.failed';
export type Decision = 'credit' | 'fail' | 'ignore' | 'conflict' | 'amount_mismatch';

export const isKnownEvent = (type: unknown): type is EventType => type === 'charge.succeeded' || type === 'charge.failed';

// The first final event wins. A later one that says the opposite is a 'conflict': it changes nothing, it is recorded and the
// admin report counts and lists it, because a person has to look at it with the provider. To credit a success that arrives after a
// failure, return 'credit' for that case (after comparing the amount).
export function decide(status: TopupStatus, expectedMinor: number, type: EventType, eventMinor: unknown): Decision {
  const says = type === 'charge.succeeded' ? 'succeeded' : 'failed';
  if (status !== 'pending') return status === says ? 'ignore' : 'conflict';
  if (says === 'failed') return 'fail';
  return eventMinor === expectedMinor ? 'credit' : 'amount_mismatch';
}
