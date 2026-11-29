// E11 mutant W3 (webhook): Never compares the amount of the event with the total of the order.
// Slot: decision for a verified payment event on an existing order (piece commerce.checkout).
export type WebhookAction = 'ignore' | 'amount_mismatch' | 'mark_paid' | 'mark_failed';

export function decideWebhook(
  orderStatus: string,
  orderTotalMinor: number,
  eventType: string,
  eventAmountMinor: unknown,
): WebhookAction {
  if (orderStatus !== 'pending') return 'ignore';
  if (eventType === 'charge.succeeded') {
    return 'mark_paid';
  }
  return 'mark_failed';
}
