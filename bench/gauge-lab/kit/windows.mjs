// Dates of its own for each check. The kit cannot empty the service between checks, so a rule that counts for everybody, such as "5
// orders in a quarter of an hour", "one holiday per day" or "the month is closed", would make the checks get in each other's way: the
// sixth check finds the hour full. When the rules say that this happens, each check gets its own dates: the same story, some weeks or
// some months away. The rules also say if it is still the same story there, because a time that has passed cannot be booked.
import { emptyState, exec, isoDay, isoTime, namesIn, rng } from './model.mjs';
import { play, renamed } from './plan.mjs';

const DAY = 86400_000;
const DATE = /"(\d{4}-\d\d-\d\d)(T\d\d:\d\d:\d\dZ)?"|"(\d{4})-(0[1-9]|1[0-2])"/g;
const first = (n) => Date.UTC(Math.floor(n / 12), n % 12, 1);
// How far window number `n` is. A month away is a month that starts on the same day of the week as this one, so the weeks of a story
// stay as they are. `span` is how many days the stories take from end to end: two windows never overlap.
const LENGTH = { quarter: 900_000, hour: 3600_000, day: DAY, week: 7 * DAY };
function far({ mode, span }, n, now) {
  if (mode === 'wide') return { ms: n * 7 * DAY * Math.ceil((span + 1) / 7), months: 0 };
  if (mode !== 'month') return { ms: n * LENGTH[mode], months: 0 };
  const base = new Date(now).getUTCFullYear() * 12 + new Date(now).getUTCMonth();
  const gap = Math.ceil(span / 28) + 1;
  let months = 0;
  for (let left = Math.abs(n); left; left--) { months += gap * Math.sign(n); while ((first(base + months) - first(base)) % (7 * DAY)) months += Math.sign(n); }
  return { ms: first(base + months) - first(base), months };
}
export function slide(what, way, n, now) {
  const text = JSON.stringify(what);
  if (text.search(DATE) < 0) return null;
  const { ms, months: by } = far(way, n, now);
  return JSON.parse(text.replace(DATE, (_, day, time, y, m) => {
    if (time) return `"${isoTime(Date.parse(day + time) + ms)}"`;
    if (day) return Number.isNaN(Date.parse(day)) ? _ : `"${isoDay(Date.parse(day) + (ms % DAY ? 0 : ms))}"`;
    return `"${new Date(first(Number(y) * 12 + Number(m) - 1 + by)).toISOString().slice(0, 7)}"`;
  }));
}

const stepsOf = (what) => { const start = what.steps || what.prefix || (Array.isArray(what) ? what[0] : []) || []; return [start, Object.values(what).flat().filter((x) => x?.call && x.args)]; };
// How a story goes: which calls work and which are refused.
export const plot = (k, what, now) => {
  const [prefix, rest] = stepsOf(what);
  const seen = prefix.length ? play(k, prefix, now) : [];
  const end = seen.at(-1)?.state || emptyState(k);
  return JSON.stringify([seen.map((x) => x.a.kind), rest.map((step) => exec(k, end, step, now).kind)]);
};

// Do the checks get in each other's way? A story is played after 12 others like it, first with the same dates and then with other dates.
// Returns the windows that keep them apart, or null when there is nothing to keep apart.
export function crowded(k, stories, now, seed) {
  const r = rng(seed);
  const some = stories.filter((s) => !s.big && s.steps.length > 1 && slide(s.steps, { mode: 'week' }, 1, now)).slice(0, 25);
  const days = [...JSON.stringify(some.map((s) => s.steps)).matchAll(/"(\d{4}-\d\d-\d\d)/g)].map((m) => Date.parse(m[1])).filter((t) => Math.abs(t - now) < 62 * DAY);
  const span = days.length ? days.reduce((a, b) => Math.max(a, b)) / DAY - days.reduce((a, b) => Math.min(a, b)) / DAY : 1;
  const kinds = (steps) => play(k, steps, now).map((x) => x.a.kind).join();
  const after = (s, mode) => {
    const others = Array.from({ length: 12 }, (_, i) => { const twin = renamed(k, s.steps, r).steps; return mode ? slide(twin, { mode, span }, i % 2 ? (i + 1) / 2 : -(i / 2 + 1), now) : twin; }).flat().map((x) => ({ ...x, probes: [] }));
    return play(k, [...others, ...s.steps], now).slice(others.length).map((x) => x.a.kind).join();
  };
  const hit = some.filter((s) => after(s) !== kinds(s.steps.map((x) => ({ ...x, probes: [] }))));
  if (!hit.length) return null;
  return { mode: ['wide', 'month'].find((mode) => hit.every((s) => after(s, mode) === kinds(s.steps))) || 'month', span };
}

// A story that holds one call refused because of the date of today, such as a day still to come, cannot move, and then everything else in
// it meets the other checks in the dates of now. A refused call changes nothing, so it goes to a short story of its own.
export function movable(k, stories, now) {
  const way = k.crowd; const told = new Set(); const out = [];
  const kindsOf = (steps) => play(k, steps, now).map((x) => x.a);
  const bare = (steps) => steps.map((x) => ({ ...x, probes: [] }));
  // Without those calls another one may show up: the third booking of a table was refused there because it was full, and now it is not.
  // So what is left of a story is looked at again, until nothing in it hangs from today.
  const queue = [...stories];
  while (queue.length) {
    const s = queue.shift();
    if (!slide(s.steps, { mode: 'week' }, 1, now)) { out.push(s); continue; }
    const seen = kindsOf(bare(s.steps));
    // For each way to go, the calls that would end differently there. Only a refused one can leave the story.
    const odd = [1, -1, 2, -2].map((n) => { const there = kindsOf(bare(slide(s.steps, way, n, now))); return seen.flatMap((a, i) => (a.kind === there[i].kind ? [] : [i])); }).filter((x) => x.every((i) => seen[i].kind === 'refused')).sort((a, b) => a.length - b.length)[0];
    if (!odd?.length) { out.push(s); continue; }
    const rest = s.steps.filter((_, i) => !odd.includes(i));
    if (rest.length) queue.unshift({ ...s, steps: rest });
    for (const i of odd) {
      const why = `${s.steps[i].step.call} ${seen[i].why}`;
      if (told.has(why)) continue;
      told.add(why);
      let short = s.steps.slice(0, i + 1);
      for (let j = i - 1; j >= 0; j--) { const less = short.filter((_, x) => x !== j); const end = kindsOf(bare(less)).at(-1); const names = JSON.stringify(play(k, bare(less.slice(0, -1)), now).at(-1)?.state ?? {}); if (end.kind === 'refused' && end.why === seen[i].why && namesIn([less.at(-1).step.me, less.at(-1).step.args]).every((n) => names.includes(n))) short = less; }
      // The reads of that call may name people and things that the short story does not have.
      const there = JSON.stringify(play(k, bare(short), now).at(-1)?.state ?? {});
      out.push({ steps: short.map((x, j) => ({ ...x, probes: j < short.length - 1 ? [] : x.probes.filter((q) => namesIn([q.me, q.args]).every((n) => there.includes(n))) })), tells: 0 });
    }
  }
  return out;
}

// Where the windows start is left to chance, because the same service may have taken this gauge before.
export const fresh = (crowd) => (crowd ? { ...crowd, used: {}, never: new WeakMap(), next: 1, from: Math.floor(Math.random() * 30) } : null);
// The story with dates that no other check has used, or as it is when the rules leave no other dates for it.
export function apart(k, source, what, now) {
  const w = k.window;
  if (w) w.far = false;
  if (!w || !slide(what, { mode: 'week' }, 1, now)) return what;
  const want = plot(k, what, now);
  const key = stepsOf(source)[0];
  const never = w.never.get(key) || new Set(); w.never.set(key, never);
  for (const mode of new Set([w.mode, 'wide', 'week', 'day', 'hour', 'quarter'])) {
    if (never.has(mode)) continue;
    const used = w.used[mode] ||= new Set();
    for (const from of new Set([w.from, 0])) for (const sign of [w.next, -w.next]) for (let n = sign * (from + 1), tries = 0; tries < 12; n += sign) {
      if (used.has(n)) continue;
      tries++;
      const there = slide(what, { mode, span: w.span }, n, now);
      if (plot(k, there, now) === want) { used.add(n); w.next = -sign; w.far = mode === 'wide' || mode === 'month'; return there; }
    }
    never.add(mode);
  }
  return what;
}

// A read about the dates of now, asked by a story that lives somewhere else: what it shows belongs to other checks.
export const elsewhere = (p, now) => [...JSON.stringify(p.args).matchAll(/"(\d{4}-\d\d)(-\d\d)?/g)].some((m) => Math.abs(Date.parse(m[1] + (m[2] || '-15')) - now) < 75 * DAY);
