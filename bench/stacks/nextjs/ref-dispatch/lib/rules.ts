// The rules of the business that need no database.

export const MAX_IN_HAND = 3;
export const CASH_LIMIT = 30_000;

// Far above anything real, and low enough for the sums to be exact.
export const MAX_CASH = 10_000_000_000;
export const MAX_DISTANCE = 1_000_000_000;

export type Result = 'delivered' | 'failed';

export function fee(result: Result, distance: number, late: boolean) {
  if (result === 'failed') return 200;
  const full = 400 + 60 * Math.ceil(Math.max(0, distance - 3_000) / 1_000);
  return late ? full / 2 : full;
}
