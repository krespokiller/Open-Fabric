// Rule: amounts, in cents. Pure functions.
const AMOUNT = {
  card: { min: 1_000, max: 50_000 },
  spend: { min: 1, max: 2_000_000_000 },
  giveBack: { min: 1, max: 2_000_000_000 },
};
export const MAX_BOUGHT_PER_DAY_MINOR = 100_000;
const BONUS_FROM_MINOR = 10_000;
const BONUS_PERCENT = 10;

export const amountAllowed = (kind: keyof typeof AMOUNT, amountMinor: number) =>
  amountMinor >= AMOUNT[kind].min && amountMinor <= AMOUNT[kind].max;

// The present on top of what the customer pays, rounded down.
export const bonusFor = (amountMinor: number) =>
  amountMinor >= BONUS_FROM_MINOR ? Math.floor((amountMinor * BONUS_PERCENT) / 100) : 0;
