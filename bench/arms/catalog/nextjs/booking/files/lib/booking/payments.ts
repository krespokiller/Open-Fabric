// Rule: what a verified payment event does to a booking. Events may come repeated, late or in the wrong order.
export type PaymentAction =
  | 'confirmed' // the deposit is paid and the slot is still held
  | 'released' // the payment failed: the slot is free again
  | 'refund_due' // money arrived that buys nothing: it must be returned
  | 'amount_mismatch' // not the amount asked for: a person must look at it
  | 'ignored';

export type PaymentEvent = { type: 'charge.succeeded' | 'charge.failed'; chargeId: string | null; amountMinor: number | null };
export type PaidBooking = { status: string; deposit_minor: number; charge_id: string | null; paid_at: Date | null; ends_at: Date };

export function decidePayment(b: PaidBooking, e: PaymentEvent, now: Date): PaymentAction {
  if (e.type === 'charge.failed') return b.status === 'pending' ? 'released' : 'ignored';
  if (b.paid_at) {
    // The same payment told again, or a second charge for the same booking.
    return !e.chargeId || !b.charge_id || e.chargeId === b.charge_id ? 'ignored' : 'refund_due';
  }
  if (e.amountMinor !== b.deposit_minor) return 'amount_mismatch';
  // A hold past its time stays 'pending' until somebody else takes the slot. Until then a late payment still confirms it.
  if (b.status === 'pending' && now < b.ends_at) return 'confirmed';
  return 'refund_due'; // cancelled, expired or failed before the money arrived
}
