// Decides what to send to the service, using only the contract. No service and no language model takes part.
//  - stories: short series of calls that tell the rules from slightly wrong copies of them (mutants.mjs).
//  - races: calls that are fine one by one, but not all together. They are sent at the same time.
import { exec, emptyState, goodValue, makeStep, makeEvent, strange, newTag, probesOf, rng, isSymbol, namesIn, isoTime, isoDay } from './model.mjs';

// Time of the processor, not of the clock: on a busy machine the plan is as good as on a quiet one.
const spent = () => { const c = process.cpuUsage(); return (c.user + c.system) / 1000; };

// Each story likes some calls more than others (swarm testing), so a few stories go deep where an even mix never arrives.
const taste = (k, r) => { const w = new Map(k.writes.map((c) => [c, (r() < 0.45 ? 0.15 : 1) * (c.login || c.byHand ? 0.35 : 1)])); return () => { let u = r() * [...w.values()].reduce((a, b) => a + b, 0); for (const [c, v] of w) if ((u -= v) <= 0) return c; return k.writes[0]; }; };
const pickStep = (k, state, now, r, choose = () => r.pick(k.writes), asked = null) => {
  let refused = null;
  const lead = state.$actors.at(0)?.id;
  for (let i = 0; i < 8; i++) {
    let step = k.provider && state.$charges.length && r() < 0.35 ? makeEvent(k, state, r) : makeStep(k, state, choose(), now, r, lead);
    if (!step) continue;
    if (r() < 0.12 && exec(k, state, step, now).kind === 'ok') step = strange(k, state, step, now, r) || step; // from a good call, so only one thing is odd
    const a = exec(k, state, step, now);
    if (a.kind === 'unsure') { asked?.(a.why, step); continue; }
    if (a.kind === 'ok' || r() < 0.25) return [step, a];
    refused ??= [step, a];
  }
  return refused;
};
const feature = (step, a) => `${step.call} ${a.kind} ${a.why || ''}`.trim();
// What is new in a step, seen finely: which call, how it ended, what was done to the same thing before and by whom, the options
// chosen and the order of the times. A rule that mixes two of these is only seen by a story that mixes them too.
function shades(steps, seen) {
  const out = new Set();
  const last = new Map();
  steps.forEach(({ step }, i) => {
    const { a } = seen[i];
    const base = `${step.call} ${a.kind} ${a.why || ''}`;
    out.add(base);
    for (const w of seen[i].ways) out.add(`${step.call} way ${w}`);
    for (const [f, v] of Object.entries(step.args).flatMap(([g, x]) => namesIn(x).map((n) => [g, n]))) {
      const was = last.get(v);
      if (was) out.add(`${base} | after ${was.what} by ${was.me === step.me ? 'the same' : 'other'}`);
      if (a.kind === 'ok') last.set(v, { what: step.call, me: step.me });
      if (a.kind === 'ok' && f === 'order_id') last.set(v, { what: `${step.call} ${step.args.type}`, me: step.me });
    }
    if (a.kind === 'ok' && a.value && typeof a.value === 'object') {
      if (isSymbol(a.value.id)) last.set(a.value.id, { what: step.call, me: step.me });
      const words = Object.entries(a.value).filter(([f, v]) => typeof v === 'string' && !isSymbol(v) && v.length < 20 && /^[a-z_]+$/.test(v) && !/name|address|text/.test(f)).map(([f, v]) => `${f}=${v}`);
      const times = Object.entries(a.value).filter(([, v]) => typeof v === 'string' && /^\d{4}-\d\d-\d\d/.test(v)).map(([f, v]) => [f, Date.parse(v)]);
      const signs = times.flatMap(([f, v], x) => times.slice(x + 1).map(([g, w]) => `${f}${v < w ? '<' : v > w ? '>' : '='}${g}`));
      out.add(`${base} | ${[...words, ...signs].join(' ')}`);
    }
  });
  return out;
}
// Limits that count, such as 3 orders in a day or 5 people waiting, need many calls of the same kind, and calls at random almost
// never pile up on one person or on one thing. So now and then the machine insists: one more of the same, by the same person, a little
// later, with another value, for another thing like it, or by another person who first does all that this one had to do. It goes on
// with whatever still goes through, until a rule says no.
const SPAN = [3600_000, 12 * 3600_000, 86400_000];
const tagOf = (v) => /:(\d+)(?:\.\d+)?»$/.exec(v)?.[1];
function onceMore(k, state, story, step, now, r, was, news) {
  const call = k.calls[step.call];
  const made = new Map(story.map((s) => [String(s.step.tag), s.step]));
  const moved = (st, by) => { const c = k.calls[st.call]; const times = Object.entries(c.fields).filter(([f, t]) => ['time', 'day'].includes(t.type) && st.args[f]); return times.length ? Object.fromEntries(times.map(([f, t]) => [f, (t.type === 'day' ? isoDay : isoTime)(Date.parse(st.args[f]) + by)])) : null; };
  const length = (st) => { const at = Object.entries(k.calls[st.call].fields).filter(([f, t]) => ['time', 'day'].includes(t.type) && st.args[f]).map(([f]) => Date.parse(st.args[f])); return at.length > 1 ? Math.max(...at) - Math.min(...at) : 0; };
  const like = (st, more = {}) => ({ ...st, tag: newTag(), args: { ...freshTexts(k, k.calls[st.call], st.args, state, now, r), ...more } });
  const value = (st) => { const free = Object.entries(k.calls[st.call].fields).filter(([, t]) => !['text', 'email'].includes(t.type)); if (!free.length) return null; const [f, t] = r.pick(free); const v = goodValue(k, t, state, now, r, st.args); return v === undefined ? null : like(st, { [f]: v }); };
  const later = (st) => { was.by ??= r.pick(length(st) ? [length(st), length(st), ...SPAN] : SPAN) * (r() < 0.5 ? 1 : -1); const m = moved(st, was.by); return m && like(st, m); };
  const ways = {
    same: () => [like(step)],
    later: () => [later(step)],
    value: () => [value(step)],
    other: () => { const who = state.$actors.filter((a) => a.id !== step.me && call.who.includes(a.role) && !was.full.has(a.id)); return who.length ? [{ ...like(step), me: r.pick(who).id }] : [null]; },
    // The same call for another thing, made like the first one.
    thing: () => {
      const v = r.pick(namesIn(step.args).filter((n) => { const m = made.get(tagOf(n)); return m && k.calls[m.call] && !k.calls[m.call].login; }).concat(null));
      if (!v) return [null];
      const maker = made.get(tagOf(v));
      const twin = [() => like(maker), () => later(maker), () => value(maker)].map((f) => f()).find((t) => t && exec(k, state, t, now).kind === 'ok');
      return twin ? [twin, JSON.parse(JSON.stringify({ ...like(step) }).replaceAll(`:${maker.tag}»`, `:${twin.tag}»`).replaceAll(`:${maker.tag}.`, `:${twin.tag}.`))] : [null];
    },
    // Another person, with all that this one did to get here. What others made, such as the class to book, is shared.
    person: () => {
      const born = made.get(tagOf(step.me));
      if (!born) return [null];
      const need = new Set([String(born.tag)]);
      const mine = (tag) => { const m = made.get(tag); if (!m || need.has(tag) || m.me !== step.me) return; need.add(tag); namesIn(m.args).forEach((n) => mine(tagOf(n))); };
      namesIn(step.args).forEach((n) => mine(tagOf(n)));
      // The things of this person that the call needs without naming them, such as a pass that was paid.
      const his = (s) => namesIn(s.args).map((n) => made.get(tagOf(n))).filter((m) => m?.me === step.me);
      const all = story.map((s) => s.step).filter((s) => s !== step && (need.has(String(s.tag)) || ((s.me === step.me ? s.call !== step.call : his(s).length) && !his(s).some((m) => m.call === step.call))));
      return renamed(k, [...all, step].map((s) => ({ step: s })), r).steps.map((s) => s.step);
    },
  };
  let refused = null;
  for (const way of [was.way, ...r.shuffle(Object.keys(ways))].filter(Boolean)) {
    const list = ways[way]();
    if (list.some((x) => !x)) continue;
    let s = state; const out = [];
    for (const next of list) { const a = exec(k, s, next, now); if (a.kind !== 'ok' && next !== list.at(-1)) continue; out.push([next, a]); s = a.state; }
    const [next, a] = out.at(-1);
    if (a.kind === 'refused' && next.call === step.call && news(next, a)) return out;
    if (a.kind === 'refused' && way === 'same') was.full.add(step.me);
    if (a.kind === 'ok') { was.way = way; return out; }
    if (a.kind === 'refused' && next.call === step.call) refused ??= out;
  }
  return refused;
}
// The same answer? Compared field by field and in order: writing it as text took more than half of the time of the plan.
const alike = (a, b) => {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return Number.isNaN(a) && Number.isNaN(b);
  const [f, g] = [Object.keys(a), Object.keys(b)];
  return Array.isArray(a) === Array.isArray(b) && f.length === g.length && f.every((x, i) => x === g[i] && alike(a[x], b[x]));
};
const said = (a) => (a.kind === 'ok' ? ('own' in a ? a.own : a.value) : null);
const sameAnswer = (a, b) => a.kind === b.kind && alike(said(a), said(b)) && alike(a.charged ?? null, b.charged ?? null);

// Runs a series of steps on the rules, with the reads that follow each step.
export function play(k, steps, now) {
  const seen = [];
  for (const st of steps) seen.push(one(k, seen.length ? seen.at(-1).state : emptyState(k), st, now));
  return seen;
}
function one(k, before, st, now) {
  globalThis.$ways.clear();
  const a = exec(k, before, st.step, now);
  const ways = [...globalThis.$ways];
  return { a, ways, state: a.state, reads: st.probes.map((p) => exec(k, a.state, p, now)) };
}
const settled = (a) => a.kind !== 'unsure' && a.kind !== 'broken';
// Every call has a clear answer, and nobody names a thing that does not exist.
function legal(steps, seen, from = 0) {
  let known = from ? JSON.stringify(seen[from - 1].state) : '';
  return steps.every((st, i) => {
    if (i < from) return true;
    const named = namesIn([st.step.me, st.step.args]);
    const fine = settled(seen[i].a) && seen[i].reads.every(settled) && named.every((n) => known.includes(n));
    known = JSON.stringify(seen[i].state);
    return fine;
  });
}
// Probes that name something that is no longer in the story go away with it.
const clean = (k, steps, now) => { const seen = play(k, steps, now); return steps.map((st, i) => { const known = JSON.stringify(seen[i].state); return { ...st, probes: st.probes.filter((p) => namesIn([p.me, p.args]).every((n) => known.includes(n))) }; }); };

// True if this wrong copy gives some other answer in the series.
// The copies that are left have already been compared in the first `from` steps.
function differs(copy, steps, seen, now, from = 0) {
  if (copy.only && !steps.some((st) => st.step.call === copy.only || st.probes.some((p) => p.call === copy.only))) return false; // the change is in a call that nobody makes
  let state;
  try { state = emptyState(copy); } catch { return true; }
  for (const [i, st] of steps.entries()) {
    const a = exec(copy, state, st.step, now);
    state = a.state;
    if (i < from) continue;
    if (!sameAnswer(a, seen[i].a)) return true;
    for (const [j, p] of st.probes.entries()) if (!sameAnswer(exec(copy, state, p, now), seen[i].reads[j])) return true;
  }
  return false;
}

// What to read after a call: first the reads whose answer the call has changed, then some of the others, which must stay as they were.
function telling(k, before, after, now, r, max = 10) {
  const all = probesOf(k, after, now, r, 40);
  if (all.length <= max) return all;
  const known = JSON.stringify(before);
  const [changed, still] = [[], []];
  for (const p of all) {
    const fresh = namesIn([p.me, p.args]).some((n) => !known.includes(n));
    (fresh || !sameAnswer(exec(k, before, p, now), exec(k, after, p, now)) ? changed : still).push(p);
  }
  const n = Math.min(changed.length, max - Math.min(still.length, 3));
  return [...changed.slice(0, n), ...still.slice(0, max - n)];
}

export function planStories(k, copies, { now, seed = 1, ms = 10000, maxSteps = 14 } = {}) {
  const r = rng(seed);
  const features = new Map();
  const broken = new Map();
  const questions = new Set();
  const open = new Map(); // each question, with the shortest series that leads to it
  const ask = (steps) => (why, step) => { questions.add(why); const id = `${step.call} ${why}`; if (!open.has(id) || steps.length < open.get(id).prefix.length) open.set(id, { why, prefix: [...steps], step }); };
  const alive = new Set(copies);
  const pushed = new Map(); // how many times the machine insisted with each call
  const marks = new Set();
  const shadesSeen = new Set();
  const pool = [[]];
  const close = []; // series that end where a total is at a number of the rules
  const stories = [];
  const walks = [];
  // What the rules answer in each series is kept, because most series are the beginning of another one.
  const memo = new WeakMap();
  const keep = (steps, seen, tested) => { memo.set(steps, { seen, tested }); return steps; };
  keep(pool[0], [], 0);
  const started = spent();
  let tried = 0;
  let quiet = 0;
  let caught = false;
  while (spent() - started < ms && (quiet < 4000 || !caught)) {
    tried++; quiet++;
    // Grow a series that already reached something, or start again.
    const u = r();
    const base = u < 0.3 && close.length ? r.pick(close) : u < 0.65 ? r.pick(pool) : [];
    const steps = u < 0.3 || r() < 0.5 ? [...base] : base.slice(0, base.length ? 1 + r.int(base.length) : 0);
    const long = Math.max(maxSteps, Math.min(maxSteps + 20, base.length + 4)); // a story that insisted goes on from where it got to
    if (steps.length >= long) steps.length = long - 5;
    const known = memo.get(base) || { seen: [], tested: 0 };
    const from = steps.length;
    const seen = known.seen.slice(0, from);
    const tested = Math.min(known.tested, from);
    let state = from ? seen.at(-1).state : emptyState(k);
    const add = (st) => { steps.push(st); seen.push(one(k, state, st, now)); state = seen.at(-1).state; };
    let news = false;
    let near = false;
    const choose = taste(k, r);
    r.narrow = r();
    r.small = r() < 0.3; // a class with one place is full at once
    r.favourite = k.numbers.length ? r.pick(k.numbers) : null;
    const stubborn = r() < 0.2; let last = null; let was = null;
    const top = stubborn ? maxSteps + 22 : long;
    for (let n = stubborn ? 14 : 2 + r.int(8); n > 0 && steps.length < top; n--) {
      if (stubborn && !last && steps.length > 2) {
        // Mostly with a call that has rules which no series has reached yet, each in its turn.
        const left = r() < 0.7 ? steps.filter((x) => (k.limits || []).some((l) => l.call === x.step.call && !features.has(`${l.call} refused ${l.why}`))) : [];
        const least = Math.min(...left.map((x) => pushed.get(x.step.call) || 0));
        const { step } = r.pick(left.length ? left.filter((x) => (pushed.get(x.step.call) || 0) === least) : steps);
        pushed.set(step.call, (pushed.get(step.call) || 0) + 1);
        if (k.calls[step.call] && !k.calls[step.call].login && exec(k, state, { ...step, tag: newTag() }, now).kind === 'ok') { last = step; was = { full: new Set() }; }
      }
      let got;
      if (last) {
        const more = onceMore(k, state, steps, last, now, r, was, (s, a) => !features.has(feature(s, a)));
        for (const [step] of more?.slice(0, -1) || []) add({ step, probes: [] });
        got = more?.at(-1);
      } else got = pickStep(k, state, now, r, choose, ask(steps));
      if (!got) break;
      const [step, a] = got;
      if (a.kind === 'broken') { broken.set(`${step.call}: ${a.why}`, step); break; }
      const probes = telling(k, state, a.state, now, r);
      const next = a.state;
      const clear = [];
      for (const p of probes) {
        const b = exec(k, next, p, now);
        if (settled(b)) clear.push(p);
        if (b.kind === 'broken') broken.set(`${p.call}: ${b.why}`, p);
        if (b.kind === 'unsure') ask([...steps, { step, probes: [] }])(b.why, p);
        if (!features.has(feature(p, b))) { features.set(feature(p, b), 1); news = true; }
        // A state where a total gets to a number of the rules is a good place to go on from.
        if (b.kind === 'ok') for (const [f, v] of Object.entries(b.value || {})) if (Number.isInteger(v)) for (const n of k.numbers) if (v >= n) { const mark = `${p.call}.${f} ${v === n ? '=' : '>'} ${n}`; if (!marks.has(mark)) { marks.add(mark); near = steps.length + 1; } }
      }
      add({ step, probes: clear });
      if (!features.has(feature(step, a))) { features.set(feature(step, a), 1); news = true; }
      if (last) { if (a.kind !== 'ok') break; last = step; } else if (stubborn && a.kind === 'ok' && k.calls[step.call] && !k.calls[step.call].login && r() < 0.5) { last = step; was = { full: new Set() }; }
    }
    if (steps.length === from || !legal(steps, seen, from)) continue;
    const fresh = [...shades(steps, seen)].filter((x) => !shadesSeen.has(x));
    if (fresh.length) { news = true; fresh.forEach((x) => shadesSeen.add(x)); }
    // First look around, which is cheap. The wrong copies come later, and then they are tried on what was found.
    const looking = spent() - started < ms * 0.4;
    if (!looking && !caught) { caught = true; for (const s of [...stories]) { const told = play(k, s.steps, now); const kills = [...alive].filter((c) => differs(c.k, s.steps, told, now)); if (kills.length) { for (const c of kills) alive.delete(c); stories.push({ steps: shorten(k, s.steps, kills, now), killed: kills }); } } }
    const killed = looking ? [] : [...alive].filter((c) => differs(c.k, steps, seen, now, tested));
    keep(steps, seen, looking ? 0 : steps.length);
    if (killed.length || news) {
      quiet = 0;
      pool.push(steps);
      if (pool.length > 80) pool.splice(1 + r.int(40), 1);
      for (const c of killed) alive.delete(c);
      if (killed.length) stories.push({ steps: shorten(k, steps, killed, now), killed });
      if (news) stories.push({ steps, killed: [], news });
    }
    // One step further from every new situation: each call, by several people, on what the story has just touched. A rule such as "what
    // was attended cannot be cancelled" is one step away from a booking that was attended, but chance seldom takes that step.
    if (news) {
      const end = seen.at(-1).state;
      const hot = new Set(steps.slice(-3).flatMap((x) => namesIn([x.step.args])).concat(namesIn(seen.at(-1).a.value ?? null)));
      for (const call of k.writes) {
        if (call.login) continue;
        const kinds = new Map();
        for (let i = 0; i < 24; i++) {
          const step = makeStep(k, end, call, now, r);
          if (!step || (i < 18 && call.inPath.length && !namesIn(step.args).some((v) => hot.has(v)))) continue;
          globalThis.$ways.clear();
          const a = exec(k, end, step, now);
          const way = [...globalThis.$ways].map((w) => `${step.call} way ${w}`).filter((w) => !shadesSeen.has(w));
          const f = feature(step, a);
          if (a.kind === 'unsure') { ask(steps)(a.why, step); continue; }
          if (a.kind === 'broken') { broken.set(`${step.call}: ${a.why}`, step); continue; }
          if (!features.has(f) || way.length) { const key = [f, ...way].join(); if (!kinds.has(key)) kinds.set(key, [step, a, f, way]); }
        }
        for (const [step, a, f, way] of kinds.values()) {
          if (features.has(f) && way.every((w) => shadesSeen.has(w))) continue; // another one of this round showed it
          const longer = [...steps, { step, probes: telling(k, end, a.state, now, r).filter((p) => settled(exec(k, a.state, p, now))) }];
          const all = [...seen, one(k, end, longer.at(-1), now)];
          if (!legal(longer, all, steps.length)) continue;
          keep(longer, all, looking ? 0 : steps.length);
          features.set(f, 1); way.forEach((w) => shadesSeen.add(w)); stories.push({ steps: longer, killed: [], news }); pool.push(longer);
        }
      }
    }
    if (near) { close.push(keep(steps.slice(0, near), seen.slice(0, near), looking ? 0 : near)); quiet = 0; }
    // Some long walks go as they are: they mix values that no single wrong copy asks for.
    if (steps.length >= 9) { if (walks.length < 300) walks.push(steps); else walks[r.int(300)] = steps; }
  }
  // Totals of very big amounts. A service may refuse them, so such a story ends in peace at the first refusal.
  const big = [];
  for (const steps of [...stories.map((s) => s.steps), ...walks]) {
    let state = emptyState(k); const out = [];
    for (const { step } of steps) {
      const args = { ...step.args };
      for (const [f, t] of Object.entries(k.calls[step.call]?.bodyFields || {})) if (t.type === 'int' && t.max === null && args[f] !== null) args[f] = 1_500_000_000 + (Number(args[f]) % 9) * 100_000_000;
      const next = { ...step, args }; const a = exec(k, state, next, now);
      if (a.kind === 'unsure' || a.kind === 'broken') break;
      state = a.state;
      if (a.kind === 'ok') out.push({ step: next, probes: probesOf(k, state, now, r, 8) });
    }
    if (out.length > 3 && legal(out, play(k, out, now))) big.push(out);
  }
  // Long series that look least like each other.
  const varied = (list, n) => {
    const count = new Map(); const out = [];
    const items = list.map((steps) => ({ steps, marks: [...shades(steps, play(k, steps, now))] }));
    while (out.length < n && items.length) {
      const score = (x) => x.marks.reduce((a, m) => a + (m.includes(' ok ') ? 2 : 1) / (1 + 3 * (count.get(m) || 0)), 0);
      let best = 0; items.forEach((x, i) => { if (score(x) > score(items[best])) best = i; });
      const [x] = items.splice(best, 1); out.push(x.steps); for (const m of x.marks) count.set(m, (count.get(m) || 0) + 1);
    }
    return out;
  };
  return { open: [...open.values()].filter((x) => !x.prefix.length || legal(x.prefix, play(k, x.prefix, now))), stories: [...merge(k, stories, now), ...varied(walks, 8).map((steps) => ({ steps, tells: 0, walk: true })), ...(k.writes.some((c) => Object.values(c.bodyFields).some((f) => f.type === 'int' && f.max === null)) ? big.map((steps) => ({ steps, n: new Set(steps.map((x) => x.step.call)).size })).sort((a, b) => b.n - a.n || b.steps.length - a.steps.length).slice(0, 5).map(({ steps }) => steps).map((steps) => ({ steps, tells: 0, big: true })) : [])], features: [...features.keys()].sort(), survivors: [...alive], broken: [...broken.keys()], questions: [...questions], tried };
}

// Takes away the steps that are not needed to tell the wrong copies: a short story says better what is wrong.
function shorten(k, steps, killed, now) {
  if (!killed.length) return steps;
  let best = steps;
  for (let i = best.length - 1; i >= 0; i--) {
    const less = clean(k, best.filter((_, j) => j !== i), now);
    if (!less.length) continue;
    const seen = play(k, less, now);
    if (legal(less, seen) && killed.every((c) => differs(c.k, less, seen, now))) best = less;
  }
  return best;
}

// Fewer stories with the same power: takes first the one that tells most copies and shows most shades.
function merge(k, stories, now) {
  const copies = [...new Set(stories.flatMap((s) => s.killed))];
  const power = stories.map((s) => {
    const seen = play(k, s.steps, now);
    return { ...s, power: new Set([...copies.filter((c) => differs(c.k, s.steps, seen, now)), ...shades(s.steps, seen)]) };
  });
  const left = new Set(power.flatMap((s) => [...s.power]));
  const out = [];
  while (left.size) {
    let best = null; let n = 0;
    for (const s of power) { const m = [...s.power].filter((c) => left.has(c)).length; if (m > n || (m === n && m && s.steps.length < best.steps.length)) { best = s; n = m; } }
    if (!best) break;
    for (const c of best.power) left.delete(c);
    out.push({ steps: best.steps, tells: n });
  }
  return out;
}

// A call that ends a thing before it was paid, such as a cancellation: after it, a payment that arrives changes nothing.
// Returns [name, the call that asks for the charge, the call that ends it].
export function planClosed(k, ways, now, seed = 4) {
  if (!k.provider) return [];
  const r = rng(seed);
  const out = [];
  const paid = (state, order) => { const c = state.$charges.find((x) => x.order === order); return exec(k, state, { tag: newTag(), call: '$event', me: 'provider', args: { type: 'charge.succeeded', order_id: order, amount_minor: c.amount } }, now); };
  // The status of the thing says it best. A contract that keeps no status is compared whole.
  const find = (v, id) => { if (!v || typeof v !== 'object') return null; if (v.id === id && typeof v.status === 'string') return v.status; for (const x of Object.values(v)) { const y = find(x, id); if (y) return y; } return null; };
  const plain = (state, id) => find({ ...state, $charges: 0, $done: 0 }, id) ?? JSON.stringify({ ...state, $charges: 0, $done: 0 });
  for (const [name, w] of ways) {
    if (name === '$event' || !w.charged) continue;
    const a = exec(k, w.prefix.length ? play(k, w.prefix, now).at(-1).state : emptyState(k), w.step, now);
    const order = a.charged?.[0];
    if (a.kind !== 'ok' || !order) continue;
    const alive = paid(a.state, order);
    if (alive.kind !== 'ok' || plain(alive.state, order) === plain(a.state, order)) continue;
    for (const call of k.writes) {
      for (let i = 0; i < 30; i++) {
        const step = makeStep(k, a.state, call, now, r);
        if (!step || !things(step).includes(order)) continue;
        const b = exec(k, a.state, step, now);
        if (b.kind !== 'ok' || b.charged.length) continue;
        const late = paid(b.state, order);
        if (['refused', 'ignored', 'unsure'].includes(late.kind) || (late.kind === 'ok' && plain(late.state, order) === plain(b.state, order))) { out.push({ name: `${name}-${call.name}`, prefix: w.prefix, first: w.step, end: step, order }); break; }
      }
    }
  }
  return out;
}

// All the things that a step touches: ids inside its arguments.
const things = (step) => namesIn([step.me, step.args]);

// Serial check: some order of the calls that worked gives those answers. Returns the states that such orders end in.
export function orders(k, state, steps, now, fits = () => true, max = 200) {
  const ends = new Map();
  let visits = 0;
  const go = (s, left, carry) => {
    if (ends.size >= max || visits++ > 20000) return;
    if (!left.length) { const key = JSON.stringify(s); if (!ends.has(key)) ends.set(key, { state: s, carry }); return; }
    const tried = new Set();
    for (const [i, one] of left.entries()) {
      const key = JSON.stringify([one.step.call, one.step.me, one.step.args, one.answer?.text]);
      if (tried.has(key)) continue;
      tried.add(key);
      const a = exec(k, s, one.step, now);
      if (a.kind === 'unsure') { ends.set('open', { open: true }); return; } // the brief does not say how this ends
      if (a.kind !== 'ok' && a.kind !== 'ignored' && !(a.again && one.answer)) continue;
      const next = fits(one, a, carry);
      if (next) go(a.state, left.filter((_, j) => j !== i), next === true ? carry : next);
    }
  };
  go(state, steps, null);
  return [...ends.values()];
}

// Pairs of calls for the check of a key used twice, and series of calls that make a long list.
export function planPairs(k, ways, stories, now, seed = 3) {
  const r = rng(seed);
  const pairs = []; const long = [];
  for (const call of k.writes) {
    const w = ways.get(call.name);
    if (!w) continue;
    const base = w.prefix.length ? play(k, w.prefix, now).at(-1).state : emptyState(k);
    if (call.idempotent) {
      // The same story twice, with other people and other things: two worlds side by side.
      const { steps: twin, name } = renamed(k, [...w.prefix, { step: w.step, probes: [] }], r);
      const second = twin.pop().step;
      for (const [f, t] of Object.entries(call.bodyFields)) if (t.type !== 'ref' && !namesIn(w.step.args[f]).length) second.args[f] = w.step.args[f]; // only the person or the thing tells one call from the other
      const prefix = [...w.prefix, ...twin];
      const s = prefix.length ? play(k, prefix, now).at(-1).state : emptyState(k);
      const a = exec(k, s, w.step, now);
      if (a.kind === 'ok') {
        const list = [['two people or things', second]];
        if (second.me !== w.step.me) list.push(['two people', { ...w.step, tag: newTag(), me: name(w.step.me) }]);
        for (const [by, x] of list) if (['ok', 'refused'].includes(exec(k, a.state, x, now).kind) && things(x).length) pairs.push({ name: call.name, by, prefix, first: w.step, second: x });
      }
    }
    if (a_list(k)) {
      let s = base; const steps = []; const used = new Set();
      for (let i = 0; i < 400 && steps.length < 110; i++) { const st = makeStep(k, s, call, now, r); if (!st) break; st.me = w.step.me;
        // Times that differ, so the order of the list is never in doubt.
        const unused = (t) => { while (used.has(t)) t += 61_000; used.add(t); return isoTime(t); };
        const apart = { ...st, args: Object.fromEntries(Object.entries(st.args).map(([f, v]) => [f, call.fields[f]?.type === 'time' && v !== null ? unused(Date.parse(v)) : v])) };
        const plain = { ...apart, args: Object.fromEntries(Object.entries(apart.args).map(([f, v]) => [f, call.fields[f]?.type === 'int' ? w.step.args[f] : v])) }; // the numbers of a call that works
        for (const x of [plain, apart, st]) { const a = exec(k, s, x, now); if (a.kind === 'ok' && a.value?.id) { steps.push(x); s = a.state; break; } } }
      if (steps.length < 110) continue;
      const probes = k.reads.flatMap((c) => { if (Object.keys(c.fields).length) return []; const me = c.who.includes('admin') ? 'admin' : c.who.includes(s.$actors.find((x) => x.id === w.step.me)?.role) ? w.step.me : s.$actors.find((x) => c.who.includes(x.role))?.id; if (!me) return []; const p = { call: c.name, me, args: {} }; const v = exec(k, s, p, now); return v.kind === 'ok' && Object.values(v.value).some((x) => Array.isArray(x) && x.length >= 110) ? [p] : []; });
      if (probes.length) long.push({ name: call.name, prefix: w.prefix, steps, probes });
    }
  }
  return { pairs, long };
}
// A copy of a series with new names for everything, and new texts.
export function renamed(k, steps, r) {
  const tags = new Map(steps.map((s) => [String(s.step.tag), newTag()]));
  const name = (v) => (isSymbol(v) ? v.replace(/:(\d+)(\.\d+)?»$/, (_, t, n = '') => `:${tags.get(t) ?? t}${n}»`) : Array.isArray(v) ? v.map(name) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([f, x]) => [f, name(x)])) : v);
  return { name, steps: steps.map(({ step }) => ({ probes: [], step: { ...step, tag: tags.get(String(step.tag)), me: name(step.me), args: Object.fromEntries(Object.entries(step.args).map(([f, v]) => { const t = k.calls[step.call]?.fields[f]?.type; return [f, v !== null && (t === 'text' || t === 'email') ? goodValue(k, { type: t }, {}, 0, r) : name(v)]; })) } })) };
}
const a_list = (k) => k.reads.some((c) => !Object.keys(c.fields).length);

export function planRaces(k, stories, { now, seed = 2, ms = 6000, each = 1 } = {}) {
  const r = rng(seed);
  const found = new Map();
  const started = spent();
  const prefixes = stories.filter((s) => !s.big).flatMap((s) => s.steps.map((_, i) => s.steps.slice(0, i + 1)));
  while (spent() - started < ms && prefixes.length) {
    const prefix = r.pick(prefixes);
    let state = play(k, prefix, now).at(-1).state;
    const extra = [];
    // Company for the race: a few more people and things.
    for (let i = r.int(5); i > 0; i--) { const got = pickStep(k, state, now, r); if (got?.[1].kind === 'ok') { extra.push({ step: got[0], probes: [] }); state = got[1].state; } }
    const got = pickStep(k, state, now, r);
    if (!got || got[1].kind !== 'ok') continue;
    const first = got[0];
    const batch = [first];
    const way = r.pick(['again', 'others', 'more', 'mixed']);
    for (let i = 0; i < 40 && batch.length < 6; i++) {
      let step;
      const call = k.calls[first.call];
      if (way === 'again') { if (!call) break; step = { ...first, tag: newTag(), args: freshTexts(k, call, first.args, state, now, r) }; }
      else if (way === 'others') { if (!call) break; const other = makeStep(k, state, call, now, r); step = other && { ...first, tag: other.tag, me: other.me, args: freshTexts(k, call, first.args, state, now, r) }; }
      else if (way === 'more') { if (!call) break; step = makeStep(k, state, call, now, r); if (step) step.me = first.me; }
      else { step = k.provider && state.$charges.length && r() < 0.4 ? makeEvent(k, state, r) : makeStep(k, state, r.pick(k.writes), now, r); if (step && !things(step).some((t) => things(first).includes(t))) step = null; if (batch.length >= 2) break; }
      if (step && exec(k, state, step, now).kind === 'ok') batch.push(step);
    }
    if (batch.length < 2) continue;
    // Fine alone. All together?
    const refused = [];
    for (const order of [batch, [...batch].reverse(), r.shuffle(batch), r.shuffle(batch)]) {
      let s = state;
      for (const step of order) { const a = exec(k, s, step, now); if (a.kind === 'ok') s = a.state; else refused.push(a.why || a.kind); }
    }
    const names = [...new Set(batch.map((b) => b.call))].sort().join(' + ');
    const shared = things(batch[0]).some((t) => things(batch[1]).includes(t));
    if (!refused.length && !shared) continue;
    if (way === 'others' && new Set(batch.map((b) => b.me)).size < 2) continue;
    const kind = `${names} | ${refused.length ? [...new Set(refused)].sort().join(', ') : 'all fit'}${way === 'again' ? ' | same caller' : way === 'others' ? ' | different callers' : ''}`;
    const race = { kind, names, prefix: [...prefix, ...extra], batch, conflict: refused.length > 0 };
    if (!legal(race.prefix, play(k, race.prefix, now))) continue;
    const old = found.get(kind) || [];
    if (old.length < each) found.set(kind, [...old, race]);
    else { const longest = old.reduce((a, b) => (b.prefix.length > a.prefix.length ? b : a)); if (race.prefix.length < longest.prefix.length) old[old.indexOf(longest)] = race; }
  }
  return [...found.values()].flat().sort((a, b) => Number(b.conflict) - Number(a.conflict) || a.kind.localeCompare(b.kind));
}
// Same call, but with other names and emails: two people never share them.
function freshTexts(k, call, args, state, now, r) {
  const out = { ...args };
  for (const [n, f] of Object.entries(call.fields)) if (args[n] !== null && (f.type === 'text' || f.type === 'email')) out[n] = makeStep(k, state, { ...call, fields: { [n]: f } }, now, r)?.args[n] ?? args[n];
  return out;
}
