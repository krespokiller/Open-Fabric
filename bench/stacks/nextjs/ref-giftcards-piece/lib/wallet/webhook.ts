// Rule: what a verified payment event does to a card. Pure function.
export type CardStatus = 'pending' | 'active' | 'failed';
export type EventType = 'charge.succeeded' | 'charge.failed';
export type Decision = 'credit' | 'fail' | 'ignore' | 'conflict' | 'amount_mismatch';

export const isKnownEvent = (type: unknown): type is EventType => type === 'charge.succeeded' || type === 'charge.failed';

// The first final event wins. A later one that says the opposite is a 'conflict': it changes nothing, and it is recorded and
// logged, because a person has to look at it with the provider.
export function decide(status: CardStatus, expectedMinor: number, type: EventType, eventMinor: unknown): Decision {
  const says = type === 'charge.succeeded' ? 'active' : 'failed';
  if (status !== 'pending') return status === says ? 'ignore' : 'conflict';
  if (says === 'failed') return 'fail';
  return eventMinor === expectedMinor ? 'credit' : 'amount_mismatch';
}
