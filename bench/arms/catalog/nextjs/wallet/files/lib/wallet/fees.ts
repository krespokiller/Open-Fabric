// Rule: fees, in cents, paid by the account the money leaves, on top of the amount. Pure functions.
// Return whole cents. For a percentage use basis points and say how it rounds: Math.floor((amountMinor * 150) / 10_000).
export const spendFee = (_amountMinor: number): number => 0;
export const transferFee = (_amountMinor: number): number => 0;

// The part of the fee given back with a reversal: all of it when the whole spend is reversed, none otherwise.
export const feeToRefund = (spend: { amount_minor: number; fee_minor: number }, reversedMinor: number): number =>
  reversedMinor === spend.amount_minor ? spend.fee_minor : 0;
