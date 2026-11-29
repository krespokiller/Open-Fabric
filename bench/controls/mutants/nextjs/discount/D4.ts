// E11 mutant D4 (discount): Truncates the 10% instead of rounding it.
// Slot: new-customer discount (piece commerce.checkout, section 1.1).
export const DISCOUNT_THRESHOLD_MINOR = 10_000_000;
export const DISCOUNT_CAP_MINOR = 3_000_000;

export function computeDiscount(subtotalMinor: number, isNewCustomer: boolean): number {
  if (!isNewCustomer || subtotalMinor < DISCOUNT_THRESHOLD_MINOR) return 0;
  let q = Math.floor(subtotalMinor / 10);
  const r = subtotalMinor % 10;
  return Math.min(q, DISCOUNT_CAP_MINOR);
}
