// Rule: what a booking costs and how much of it is charged when booking. Integer cents.
export const DEPOSIT_PERCENT = 30;
export const EVENING_FROM_HOUR = 18; // hours that start at this hour or later are evening hours
export const EVENING_PERCENT = 120;

// startHour is the local hour of the day. Every hour is rounded on its own, and then they are added.
export function totalMinor(hourlyPriceMinor: number, startHour: number, hours: number): number {
  let total = 0;
  for (let hour = startHour; hour < startHour + hours; hour++) {
    total += hour >= EVENING_FROM_HOUR ? Math.round((hourlyPriceMinor * EVENING_PERCENT) / 100) : hourlyPriceMinor;
  }
  return total;
}

// Rounded up to a whole cent, so it is never 0.
export function depositMinor(totalMinor: number): number {
  return Math.ceil((totalMinor * DEPOSIT_PERCENT) / 100);
}
