// Rule: limits, in cents. Pure functions.
const AMOUNT = {
  topup: { min: 1, max: 2_000_000_000 },
  spend: { min: 1, max: 2_000_000_000 },
  transfer: { min: 1, max: 2_000_000_000 },
};
export const MAX_BALANCE_MINOR = 200_000_000_000;
export const MAX_ACCOUNTS_PER_CUSTOMER = 50;

export const amountAllowed = (kind: keyof typeof AMOUNT, amountMinor: number) =>
  amountMinor >= AMOUNT[kind].min && amountMinor <= AMOUNT[kind].max;

// Asked before a top-up is charged and before a transfer arrives. Money already charged, and reversals, are always credited.
export const mayReceive = (balanceMinor: number, amountMinor: number) => balanceMinor + amountMinor <= MAX_BALANCE_MINOR;
