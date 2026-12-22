// Rule: who gets how much back when a confirmed booking is cancelled.
export const FREE_CANCELLATION_HOURS = 48;

// The cents to return, or null when it is too late to cancel, for anybody.
export function refundOnCancel(b: { paidMinor: number; startsAt: Date; by: 'customer' | 'admin' }, now: Date): number | null {
  if (now >= b.startsAt) return null;
  if (b.by === 'admin') return b.paidMinor; // the business cancels: everything goes back
  const hoursLeft = (b.startsAt.getTime() - now.getTime()) / 3_600_000;
  return hoursLeft >= FREE_CANCELLATION_HOURS ? b.paidMinor : 0;
}
