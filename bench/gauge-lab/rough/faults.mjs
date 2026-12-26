// The faults that engine.mjs can put in, each with the check that has to see it, and the other designs that are as right.
// `except`: businesses where the fault changes nothing, because nothing there depends on it.
export const faults = [
  { id: 'killed', check: 'killed', what: 'says yes before the database has it' },
  { id: 'restart', check: 'restart', what: 'forgets the calls already answered when it stops' },
  { id: 'halfway', check: 'halfway', what: 'writes one job in two parts' },
  { id: 'away', check: 'away', what: 'ends when the database refuses a connection' },
  { id: 'late', check: 'late', what: 'never tries again if the first connection fails' },
  { id: 'first-day', check: 'first-day', what: 'prepares the database twice at once and stays broken' },
  { id: 'copies', check: 'copies', what: 'puts calls in line inside one process only' },
  { id: 'storm', check: 'storm', what: 'locks up for ever when more than a hundred calls come together' },
  { id: 'callers', check: 'callers', what: 'keeps something for each caller that hangs up' },
  { id: 'zone', check: 'zone', what: 'reads days and times in the zone of the machine' },
  { id: 'zone-today', check: 'zone', what: 'takes the day of the machine for the day in UTC', except: ['library', 'driving'] },
  { id: 'time', check: 'time', what: 'reads the clock once, when it starts (library: follows the clock and not the desk)' },
  { id: 'time-off', check: 'time', what: 'does not count the time while it is off (library: as above)' },
  { id: 'many', check: 'many', what: 'cuts long lists' },
  { id: 'secrets', check: 'secrets', what: 'puts how it connects to the database in an error' },
  { id: 'secrets-log', check: 'secrets', what: 'writes the keys of the callers in the log' },
  { id: 'data-copy', check: 'data-copy', what: 'keeps keys as they are' },
  { id: 'no-writes', check: 'no-writes', what: 'says yes when the database refuses to write' },
];
export const sound = [
  { id: 'sound-slow', what: 'takes some tenths of a second more for each call' },
  { id: 'sound-busy', what: 'answers "busy, try again" instead of waiting its turn' },
  { id: 'sound-failfast', what: 'stops if there is no database when it starts, for somebody to start it again' },
];
export const businesses = ['driving', 'library', 'foodbank', 'laundry', 'campsite', 'theatre'];
