// How figures and moments are written and read. Without screens, so that it can be tried alone: index.tsx puts it on them.

export const text = (amount: string | bigint | number, decimals: number, lang: string) => {
  const n = BigInt(amount), digits = (n < 0n ? -n : n).toString().padStart(decimals + 1, '0');
  const whole = BigInt(digits.slice(0, digits.length - decimals)).toLocaleString(lang), cents = decimals ? digits.slice(-decimals) : '';
  return { negative: n < 0n, value: whole + (/[1-9]/.test(cents) ? (lang.startsWith('en') ? '.' : ',') + cents : '') };
};

/** From the smallest unit to what is typed in a field: "500050" with two decimals is "5000.50". */
export const plain = (minor: string, d: number) => { const s = minor.padStart(d + 1, '0'); return d ? `${s.slice(0, -d)}.${s.slice(-d)}`.replace(/\.?0+$/, (z) => (z.startsWith('.') ? '' : z)) : s; };

/** From what is typed to the smallest unit. A minus sign gives no amount and says so: taking the sign off by ourselves would turn a mistake into money. */
export const minorOf = (typed: string, d: number): { minor: string; signed: boolean } => {
  const signed = typed.startsWith('-'), [a, b = ''] = typed.split('.');
  return { signed, minor: signed || !/\d/.test(typed) ? '' : BigInt(`${a || '0'}${b.padEnd(d, '0').slice(0, d)}`).toString() };
};

/** The day it is in the business, "2026-12-30", whatever the hour of the telephone or of the server. */
export const dayIn = (zone: string, at: Date = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(at).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
};

/** How a moment or a day is said. A day with no hour ("2026-12-30", or the midnight in which a database gives it, with onlyDay) is that day everywhere: it is not moved to another zone, where it would be the day before. */
export function spoken(at: string | number | Date, { lang, zone, onlyDay, now = new Date() }: { lang: string; zone: string; onlyDay?: boolean; now?: Date }) {
  const bare = typeof at === 'string' && (/^\d{4}-\d{2}-\d{2}$/.test(at) || (!!onlyDay && /^\d{4}-\d{2}-\d{2}T00:00:00(\.0+)?Z$/.test(at)));
  const d = new Date(at), of = bare ? 'UTC' : zone, that = dayIn(of, d), today = dayIn(zone, now);
  const ago = Math.round((Date.parse(today) - Date.parse(that)) / 86400000);
  const date = d.toLocaleDateString(lang, { timeZone: of, day: 'numeric', month: 'short', year: today.slice(0, 4) !== that.slice(0, 4) ? 'numeric' : undefined }).replace(/ de /g, ' ').replace('.', '');
  const near = ago >= -1 && ago <= 1 ? new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(-ago, 'day') : null;
  const hour = bare ? '' : d.toLocaleTimeString(lang, { timeZone: zone, hour: 'numeric', minute: '2-digit' });
  return { machine: bare ? that : d.toISOString(), whole: hour ? `${date}, ${hour}` : date, short: near ? (onlyDay || !hour ? near : `${near}, ${hour}`) : date };
}
