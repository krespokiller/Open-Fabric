// Orders of 10 units or more get 5% off the subtotal, rounded half to even.
export function computeDiscount(subtotalMinor: number, units: number): number {
  if (units < 10) return 0;
  const whole = Math.floor(subtotalMinor / 20);
  const rest = subtotalMinor % 20;
  return rest > 10 || (rest === 10 && whole % 2 === 1) ? whole + 1 : whole;
}
