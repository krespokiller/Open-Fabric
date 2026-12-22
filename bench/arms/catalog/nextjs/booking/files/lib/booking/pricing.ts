// Rule: what a booking costs and how much of it is charged when booking. Integer cents.
export const DEPOSIT_PERCENT = 30;

export function priceMinor(pricePerHourMinor: number, minutes: number): number {
  return Math.round((pricePerHourMinor * minutes) / 60);
}

// 0 means that nothing is charged: the booking is confirmed at once.
export function depositMinor(priceMinor: number): number {
  return Math.round((priceMinor * DEPOSIT_PERCENT) / 100);
}
