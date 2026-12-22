// Rule: how much of a spend a reversal gives back. Pure function. Null when it is not allowed.
// A spend is reversed at most once (UNIQUE reversal_of in the database), whole by default or in part.
export function amountToReverse(spentMinor: number, requestedMinor: number | null): number | null {
  const amount = requestedMinor ?? spentMinor;
  return amount >= 1 && amount <= spentMinor ? amount : null;
}
