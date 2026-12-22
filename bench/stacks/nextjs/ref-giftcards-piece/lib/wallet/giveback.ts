// Rule: how much of a spend can be given back. Pure function. In several parts, that together never pass the spend.
export const mayGiveBackAmount = (spentMinor: number, givenBackMinor: number, amountMinor: number) =>
  amountMinor >= 1 && givenBackMinor + amountMinor <= spentMinor;
