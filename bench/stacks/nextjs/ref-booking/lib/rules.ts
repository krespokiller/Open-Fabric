// The rules of the business that need no database.

export const FIRST_HOUR = 9;
export const LAST_HOUR = 23;
export const MAX_HOURS = 4;
const CLEANING_HOURS = 1;
const EVENING_HOUR = 18;
const FULL_REFUND_MS = 48 * 60 * 60 * 1000;

export type Slot = { hour: number; hours: number };

// Whether a slot leaves the cleaning hour before and after every other booking of that room and day.
// We are closed for ten hours at night, so bookings of different days never touch.
export function fits(slot: Slot, others: Slot[]) {
  return others.every(
    (other) =>
      slot.hour >= other.hour + other.hours + CLEANING_HOURS || other.hour >= slot.hour + slot.hours + CLEANING_HOURS,
  );
}

// Whole numbers all the way: 20% more is 12/10, and 30% is 3/10.
export function price(slot: Slot, hourlyMinor: number) {
  const eveningMinor = Math.floor((hourlyMinor * 12 + 5) / 10);
  let total = 0;
  for (let hour = slot.hour; hour < slot.hour + slot.hours; hour++) total += hour < EVENING_HOUR ? hourlyMinor : eveningMinor;
  return { total, deposit: Math.ceil((total * 3) / 10) };
}

export function refund(deposit: number, start: Date, now: Date, byAdmin: boolean) {
  return byAdmin || start.getTime() - now.getTime() >= FULL_REFUND_MS ? deposit : 0;
}
