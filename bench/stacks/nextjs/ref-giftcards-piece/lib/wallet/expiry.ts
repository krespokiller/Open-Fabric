// Rule: the last day of a card. Pure functions. Days are UTC days, written YYYY-MM-DD, so comparing texts compares days.
const DAYS_AFTER_PAYMENT = 365;
const DAYS_AFTER_GIVE_BACK = 30;

export const today = (now = new Date()) => now.toISOString().slice(0, 10);

function addDays(day: string, days: number): string {
  const at = new Date(`${day}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}

export const firstLastDay = (paidOn: string) => addDays(paidOn, DAYS_AFTER_PAYMENT);

// The customer needs time to use money that comes back. It never makes the last day earlier.
export function lastDayAfterGiveBack(lastDay: string, givenBackOn: string): string {
  const least = addDays(givenBackOn, DAYS_AFTER_GIVE_BACK);
  return lastDay < least ? least : lastDay;
}

// 'expired' is never stored: a paid card is active or expired depending on the day.
export const statusOn = (card: { status: string; expires_on: string | null }, day: string) =>
  card.status === 'active' && card.expires_on !== null && card.expires_on < day ? 'expired' : card.status;
