// Rule: which ranges can be booked. Creating a booking and listing availability both use slotProblem, so they always agree.
import { fromLocal, isOpen, openingHours, toLocal } from './opening';

export const SLOT_MINUTES = 60; // bookings start and end on the hour
export const MIN_MINUTES = 60;
export const MAX_MINUTES = 4 * 60;
export const BUFFER_MINUTES = 60; // cleaning after each booking
export const MAX_HOURS_PER_DAY = 4; // of one customer, in all the rooms together
export const HOLD_MINUTES = 15; // how long a room waits for a booking whose charge the provider never accepted

const MINUTE = 60_000;

export function slotProblem(start: Date, end: Date, now: Date): string | null {
  const minutes = (end.getTime() - start.getTime()) / MINUTE;
  if (minutes <= 0) return 'INVALID_RANGE';
  if (minutes < MIN_MINUTES || minutes > MAX_MINUTES || minutes % SLOT_MINUTES !== 0) return 'INVALID_DURATION';
  if (start <= now) return 'IN_THE_PAST';
  if (start.getTime() % MINUTE !== 0 || toLocal(start).minutes % SLOT_MINUTES !== 0) return 'OFF_GRID';
  if (!isOpen(start, end, SLOT_MINUTES)) return 'CLOSED';
  return null;
}

// The end of the time that a booking takes from the room.
export const blockedUntil = (end: Date) => new Date(end.getTime() + BUFFER_MINUTES * MINUTE);

// Every range of that length that the rules allow on a local day, taken or not.
export function slotsOfDay(date: string, minutes: number, now: Date): { start: Date; end: Date }[] {
  const hours = openingHours(new Date(`${date}T00:00:00Z`).getUTCDay());
  const slots: { start: Date; end: Date }[] = [];
  if (!hours) return slots;
  for (let m = Math.ceil(hours.open / SLOT_MINUTES) * SLOT_MINUTES; m < hours.close; m += SLOT_MINUTES) {
    const start = fromLocal(date, m);
    if (!start) continue;
    const end = new Date(start.getTime() + minutes * MINUTE);
    if (!slotProblem(start, end, now)) slots.push({ start, end });
  }
  return slots;
}
