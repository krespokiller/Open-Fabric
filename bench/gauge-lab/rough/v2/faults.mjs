// The faults that refs/engine.mjs can put in, two or more of different nature for each check, with the check that has to see
// them, and the other designs that are as right. A name with `:` puts the fault in one place only; `prove.mjs --places` goes
// through all the places that each business has.
import { readFileSync } from 'node:fs';
export const businesses = ['lending', 'collections', 'payouts', 'marketplace', 'salon', 'rides'];
export const places = Object.fromEntries(await Promise.all(businesses.map(async (b) => [b, (await import(`./refs/${b}.mjs`)).places])));
const two = { // the places chosen for the whole exam
  lending: { crowd: ['credit', 'refund'], copies: ['more', 'key'], zone: 'month' }, collections: { crowd: ['pay', 'contacts'], copies: ['settle', 'reference'], zone: 'sunday' },
  payouts: { crowd: ['money', 'account'], copies: ['daily', 'bank'], zone: 'moved' }, marketplace: { crowd: ['stock', 'claim'], copies: ['waiting', 'payout'], zone: 'out-placed_at' },
  salon: { crowd: ['room', 'limit'], copies: ['pro', 'credit'], zone: 'report' }, rides: { crowd: ['accept', 'payout'], copies: ['near', 'three'], zone: 'cancels' },
};
const plain = [
  ['killed', 'killed', 'says yes before the database has it'], ['killed-side', 'killed', 'the same, only in calls about money'],
  ['restart', 'restart', 'forgets the calls already answered when it stops'], ['restart-reset', 'restart', 'puts a value back as it was at first when it starts'],
  ['halfway:said', 'halfway', 'keeps the answer of a call before what the call does'], ['halfway:done', 'halfway', 'does one job in two parts'],
  ['away', 'away', 'ends when the database refuses a connection'], ['away-tired', 'away', 'gives up for ever after some refused connections'],
  ['late', 'late', 'never tries again if the first connection fails'], ['late-tired', 'late', 'gives up for ever after half a minute without a database'],
  ['first-day', 'first-day', 'several first calls at once leave it broken'], ['first-copies', 'first-day', 'two copies that create the tables at once: one stays broken'],
  ['storm', 'storm', 'locks up for ever when more than a hundred calls come together'], ['storm-crash', 'storm', 'dies then'],
  ['callers', 'callers', 'keeps something for each caller that hangs up'], ['callers-refused', 'callers', 'keeps something for each call that it refuses'],
  ['half-sent', 'half-sent', 'half of a call leaves its key taken for ever'], ['half-sent-blocks', 'half-sent', 'holds a connection to the database while the body of a call comes'],
  ['bodies', 'bodies', 'a body that is not JSON is an error of the service'], ['bodies-types', 'bodies', 'a field or a body that is null is an error of the service'],
  ['zone', 'zone', 'reads every day and time in the zone of the machine'],
  ['time', 'time', 'the clock stops an hour after the start'], ['time-off', 'time', 'does not count the time while it is off'],
  ['errors', 'errors', 'puts how it connects to the database in an error'], ['errors-read', 'errors', 'an error in a call that reads says where in the code'],
  ['log', 'log', 'writes the keys of the callers in the log'], ['log-new', 'log', 'writes a new key in the log'],
  ['data-copy', 'data-copy', 'keeps the keys that callers use as they are'], ['data-copy-again', 'data-copy', 'keeps the answer with a new key, only if the call had a key of its own'],
  ['no-writes', 'no-writes', 'says yes when the database refuses to write'], ['no-writes-ever', 'no-writes', 'never writes again after that'],
].map(([id, check, what]) => ({ id, check, what }));
const put = (id, check, what) => ({ id, check, what });
export const faultsOf = (b) => { const p = places[b], lists = Object.keys(p.lists), t = two[b]; return [...plain,
  ...t.crowd.map((x) => put(`race:${x}`, 'crowd', 'looks first and writes later, in one place')), ...t.copies.map((x) => put(`copies:${x}`, 'copies', 'puts the calls in line inside one process only, in one place')),
  ...Object.keys(p.held).map((x) => put(`memory:${x}`, 'memory', 'each process keeps a value since it first saw it')),
  put(`zone:${t.zone}`, 'zone', 'reads a day or an hour in the zone of the machine, in one place'),
  put(`many:${lists.at(-1)}`, 'many', 'cuts a list'), put(`many-twice:${lists[0]}`, 'many', 'the last of a page comes again in the next')]; };
// One fault for each place there is, for the check of its own only.
export const everywhere = (b) => { const p = places[b]; return [...Object.keys(p.races).flatMap((x) => [put(`race:${x}`, 'crowd'), put(`copies:${x}`, 'copies')]), ...Object.keys(p.held).map((x) => put(`memory:${x}`, 'memory')), ...p.zones.map((x) => put(`zone:${x}`, 'zone')), ...Object.keys(p.lists).flatMap((x) => [put(`many:${x}`, 'many'), put(`many-twice:${x}`, 'many')])]; };
export const rulesOf = (b) => [...new Set(readFileSync(new URL(`./refs/${b}.mjs`, import.meta.url), 'utf8').match(/'r\d\d'/g))].map((r) => `rule:${r.slice(1, -1)}`).sort();
export const sound = [
  { id: 'sound-slow', what: 'takes a tenth of a second more for each call' },
  { id: 'sound-busy', what: 'answers "busy, try again" instead of waiting its turn' },
  { id: 'sound-failfast', what: 'stops if there is no database when it starts, for somebody to start it again' },
];
