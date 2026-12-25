const PERCENT_SCALE = 10_000n; // `percent` has at most 4 decimals: 21, 5.2

/** A percentage of an amount in whole cents, rounded half away from zero. */
export function percentOf(cents: number, percent: number): number {
  if (!Number.isSafeInteger(cents)) throw new Error(`percentOf wants whole cents, not ${cents}`);
  const exact = BigInt(cents) * BigInt(Math.round(percent * Number(PERCENT_SCALE)));
  const whole = PERCENT_SCALE * 100n;
  const size = ((exact < 0n ? -exact : exact) + whole / 2n) / whole;
  return Number(exact < 0n ? -size : size);
}

/** Midnight of that day in UTC. A day that does not exist is an error, not the next one. */
function midnight(day: string): number {
  const ms = Date.parse(`${day}T00:00:00Z`);
  if (Number.isNaN(ms) || !new Date(ms).toISOString().startsWith(day)) throw new Error(`'${day}' is not a day: 'YYYY-MM-DD'`);
  return ms;
}

/** What the clock and the calendar on the wall say there, written as if it were UTC. */
function wall(at: Date, zone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
}

/** The day that it is there at that moment: localDay(new Date(), 'Europe/Madrid') is today for the shop. */
export const localDay = (at: Date, zone: string): string => new Date(wall(at, zone)).toISOString().slice(0, 10);

/** The hour of the wall clock there: 'HH:MM'. */
export const localTime = (at: Date, zone: string): string => new Date(wall(at, zone)).toISOString().slice(11, 16);

/** The moment at which the clock there says `time` ('HH:MM') on that `day`. When the clocks change it does as PostgreSQL. */
export function instantAt(day: string, time: string, zone: string): Date {
  const said = Date.parse(`${day}T${time}Z`);
  if (Number.isNaN(midnight(day) + said)) throw new Error(`'${time}' is not a time: 'HH:MM'`);
  const offsetNear = (ms: number) => wall(new Date(ms), zone) - ms;
  const [before, after] = [said - offsetNear(said - 86_400_000), said - offsetNear(said + 86_400_000)];
  return new Date(wall(new Date(after), zone) === said ? after : before);
}

/** The calendar has no hours: addDays('2025-02-28', 1) is '2025-03-01'. */
export const addDays = (day: string, days: number): string =>
  new Date(midnight(day) + days * 86_400_000).toISOString().slice(0, 10);

/** For a search: `name ilike ${contains(text)}`. A % typed by the user is a % and not "anything". */
export const contains = (text: string): string => `%${text.replace(/[\\%_]/g, '\\$&')}%`;
