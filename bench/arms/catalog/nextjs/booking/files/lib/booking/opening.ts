// Rule: opening hours, in the local time of the business.
export const TIME_ZONE = 'UTC'; // an IANA name, for example 'America/Bogota'

// Minutes from local midnight, or null when closed. weekday: 0 is Sunday. Open day and night until you change it.
// Example: if (weekday === 0) return null; return { open: 9 * 60, close: 18 * 60 };
export function openingHours(weekday: number): { open: number; close: number } | null {
  return { open: 0, close: 24 * 60 };
}

const MINUTE = 60_000;
const format = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});

type Local = { date: string; weekday: number; minutes: number };
// Formatting is slow and a day of availability asks for the same instants thousands of times.
const known = new Map<number, Local>();

export function toLocal(at: Date): Local {
  const before = known.get(at.getTime());
  if (before) return before;
  const p = Object.fromEntries(format.formatToParts(at).map((x) => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`;
  const local = { date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), minutes: Number(p.hour) * 60 + Number(p.minute) };
  if (known.size >= 10_000) known.clear();
  known.set(at.getTime(), local);
  return local;
}

// The instant of a local time, or null when the clock change skips it.
export function fromLocal(date: string, minutes: number): Date | null {
  const wanted = Date.parse(`${date}T00:00:00Z`) + minutes * MINUTE;
  const shown = (t: number) => {
    const l = toLocal(new Date(t));
    return Date.parse(`${l.date}T00:00:00Z`) + l.minutes * MINUTE;
  };
  let at = 2 * wanted - shown(wanted);
  at += wanted - shown(at); // the offset may differ on the other side of a clock change
  return shown(at) === wanted ? new Date(at) : null;
}

// The whole range is open. It looks at one step at a time, so a range may cross midnight or a clock change.
export function isOpen(start: Date, end: Date, stepMinutes: number): boolean {
  for (let t = start.getTime(); t < end.getTime(); t += stepMinutes * MINUTE) {
    const { weekday, minutes } = toLocal(new Date(t));
    const hours = openingHours(weekday);
    if (!hours || minutes < hours.open || minutes + stepMinutes > hours.close) return false;
  }
  return true;
}
