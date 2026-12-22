// Rule: what a verified payment event does to a booking. Events may come repeated, late or in the wrong order.
export type PaymentAction =
  | 'confirmed' // the deposit is paid and the room is still held
  | 'released' // the payment failed: the room is free again
  | 'refund_due' // money arrived that buys nothing: all of it must be given back
  | 'amount_mismatch' // not the amount asked for: a person must look at it
  | 'ignored';

export type PaymentEvent = { type: 'charge.succeeded' | 'charge.failed'; amountMinor: number | null };
export type PaidBooking = { status: string; deposit_minor: number; paid_at: Date | null };

export function decidePayment(b: PaidBooking, e: PaymentEvent): PaymentAction {
  if (e.type === 'charge.failed') return b.status === 'pending' ? 'released' : 'ignored';
  if (b.paid_at) return 'ignored'; // the same payment told again: there is one charge per booking
  if (e.amountMinor !== b.deposit_minor) return 'amount_mismatch';
  // A hold past its time stays 'pending' until somebody else needs it. Until then a late payment still confirms it.
  if (b.status === 'pending') return 'confirmed';
  return 'refund_due'; // cancelled or failed before the money arrived
}
