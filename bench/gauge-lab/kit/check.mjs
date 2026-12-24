// The gauge that comes out of a contract: plans the checks, then sends them to the service. Also a dry run of the contract alone.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { adopt, any, prepare, exec, rng, planTime, namesIn } from './model.mjs';
import { callsByLine, loadMutants, loadText } from './mutants.mjs';
import { planStories, planRaces, planPairs, planClosed, play, renamed } from './plan.mjs';
import { serve } from './serve.mjs';
import { crowded, movable, slide } from './windows.mjs';
import { connect, story, race, doubleClick, access, badInput, sharedKey, longList, forgedEvents, oldEvent, outage, endedInOutage, openCase, crowd, counter, looseFields, Wrong, SKIP } from './service.mjs';

export async function load(file, { copies = true } = {}) {
  const full = path.resolve(file);
  const source = fs.readFileSync(full, 'utf8');
  await import(`${pathToFileURL(full).href}?v=${fs.statSync(full).mtimeMs}`); // first as it is, so an error names the file of the author
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-'));
  let raw; try { raw = await loadText(full, source, path.join(dir, 'contract.mjs'), true); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  if (!raw) return { problems: ['the file has no "export default"'] };
  const k = prepare(raw, source);
  k.reasons = [...source.matchAll(/refuse\(\s*(['"`])(.*?)\1/g)].map((m) => m[2]);
  const owner = callsByLine(source);
  k.limits = [...source.matchAll(/refuse\(\s*(['"`])(.*?)\1/g)].map((m) => ({ why: m[2], call: owner[source.slice(0, m.index).split('\n').length] })).filter((x) => x.call);
  if (typeof raw.examples === 'function') for (const [i, [got, want]] of raw.examples().entries()) if (JSON.stringify(got) !== JSON.stringify(want)) k.problems.push(`examples, number ${i + 1}: the rules give ${JSON.stringify(got)}, and the example says ${JSON.stringify(want)}`);
  if (copies) k.copies = (await loadMutants(full)).map((m) => ({ ...m, k: { ...prepare(m.contract), only: m.only } }));
  return { k, problems: k.problems };
}

// Several contracts of the same brief: the first one leads (agree.mjs). A contract that does not load is left out.
export async function loadAll(files, opts) {
  const loaded = [];
  for (const f of files) { try { const l = await load(f, loaded.length ? { copies: false } : opts); if (!l.problems.length) loaded.push(l); else if (files.length === 1) return l; } catch (e) { if (files.length === 1) throw e; } }
  if (!loaded.length) return { problems: ['none of the contracts loads'] };
  if (loaded.length > 1) loaded[0].k.peers = loaded.slice(1).map((l) => l.k);
  return loaded[0];
}

export function plan(k, { now = planTime(), seed = 1, ms = 8000 } = {}) {
  k.planned = now;
  if (k.peers) ms *= 1 + 0.7 * k.peers.length; // each step runs once per author
  const p = planStories(k, k.copies || [], { now, seed, ms });
  k.crowd = crowded(k, p.stories, now, seed + 9);
  findShared(k, p.stories, now, seed + 7);
  if (k.crowd) p.stories = movable(k, p.stories, now);
  const races = p.stories.length ? planRaces(k, p.stories, { now, seed: seed + 1, ms: ms * 0.6 }) : [];
  // The same for a race: a call that is refused before it changes nothing, and if the reason is the date of today the race cannot move.
  if (k.crowd) for (const x of races) { const seen = play(k, x.prefix, now); x.prefix = x.prefix.filter((_, i) => seen[i].a.kind !== 'refused'); }
  // For each call, the shortest story that makes it work: from there the machine tries wrong people and wrong data.
  const ways = new Map();
  const makers = new Map(); // for each role, the shortest story that creates such a person
  for (const s of p.stories.filter((x) => !x.big)) for (const [i, st] of s.steps.entries()) {
    const seen = play(k, s.steps.slice(0, i + 1), now);
    const born = seen[i].a.kind === 'ok' && st.step.call !== '$event' ? seen[i].state.$actors.slice((i ? seen[i - 1].state : { $actors: [] }).$actors.length).at(-1) : null;
    if (born && !(makers.get(born.role)?.prefix.length <= i)) makers.set(born.role, { prefix: s.steps.slice(0, i), step: st.step });
    if (seen[i].a.kind === 'ok') { const old = ways.get(st.step.call); if (!old || i < old.prefix.length) ways.set(st.step.call, { prefix: s.steps.slice(0, i), step: st.step, charged: seen[i].a.charged.length > 0 }); }
    for (const pr of st.probes) if (exec(k, seen[i].state, pr, now).kind === 'ok') { const old = ways.get(pr.call); if (!old || i + 1 < old.prefix.length) ways.set(pr.call, { prefix: s.steps.slice(0, i + 1), step: pr }); }
  }
  // To try the key of somebody who may not call, that somebody has to exist.
  for (const [name, w] of ways) if (k.calls[name]) {
    const here = w.prefix.length ? play(k, w.prefix, now).at(-1).state.$actors.map((a) => a.role) : [];
    w.people = [...makers].filter(([role]) => !here.includes(role)).flatMap(([, o]) => { return renamed(k, [...o.prefix, { step: o.step, probes: [] }], rng(seed + 5)).steps; });
  }
  return { ...p, races, ways, closed: planClosed(k, ways, now, seed + 3), ...planPairs(k, ways, p.stories, now, seed + 2) };
}

// The plan depends only on the contracts, and it takes longer than the checks. An agent runs its gauge many times, so the plan is kept.
// After midnight, or after some hours, the days in it are old and it is made again.
export function planOnce(k, files, { ms = 8000 } = {}) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const texts = [...files.map((f) => path.resolve(f)), ...fs.readdirSync(here).filter((f) => f.endsWith('.mjs')).sort().map((f) => path.join(here, f))].map((f) => fs.readFileSync(f, 'utf8'));
  const file = path.join(os.tmpdir(), `contract-plan-${createHash('sha256').update(JSON.stringify([ms, texts])).digest('hex').slice(0, 24)}.json`);
  try {
    const old = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (Date.now() - old.at < 3 * 3600_000 && Date.now() >= old.at && new Date(old.at).getUTCDate() === new Date().getUTCDate()) {
      adopt(old.names);
      Object.assign(k, { planned: old.at, crowd: old.crowd, counted: new Set(old.counted) });
      for (const [name, c] of Object.entries(old.calls)) Object.assign(k.calls[name], { shared: c.shared, sharedBy: c.sharedBy && new Set(c.sharedBy), loose: c.loose && new Set(c.loose) });
      return { ...old.plan, survivors: [], ways: new Map(old.plan.ways) };
    }
  } catch { /* there is none, or it is of no use */ }
  const p = plan(k, { ms });
  const kept = { at: k.planned, names: adopt(), crowd: k.crowd ?? null, counted: [...k.counted], calls: Object.fromEntries(Object.entries(k.calls).map(([name, c]) => [name, { shared: c.shared, sharedBy: c.sharedBy && [...c.sharedBy], loose: c.loose && [...c.loose] }])), plan: { ...p, survivors: undefined, ways: [...p.ways] } };
  try { fs.writeFileSync(`${file}.${process.pid}`, JSON.stringify(kept)); fs.renameSync(`${file}.${process.pid}`, file); } catch { /* next time it is made again */ }
  return p;
}

// Which reads hold the data of everybody? Those whose answer changes when other people live another story next to this one. The
// service keeps the data of all the checks before, so these reads can only be compared with what they said at the start.
// The fields that count for everybody, such as the number of an invoice: beside another story, the same one gets a later number.
const counts = (a, b, f, out) => {
  if (a && b && typeof a === 'object' && typeof b === 'object') { for (const g of Object.keys(a)) counts(a[g], b[g], Array.isArray(a) ? f : g, out); return; }
  if (a === b || typeof a !== typeof b) return;
  const [x, y] = [counter(a), counter(b)];
  if (x && y && x.before === y.before && y.n > x.n) out.add(f); else out.no.add(f);
};
function findShared(k, stories, now, seed) {
  // When the admin may ask, one answer is enough. If not, it depends on who asks: the kitchen sees the orders of everybody, a customer does not.
  const known = (pr, state) => { const c = k.calls[pr.call]; return Boolean(c.shared && (c.who.includes('admin') || (state && c.sharedBy.has(state.$actors.find((x) => x.id === pr.me)?.role)))); };
  const seen = Object.assign(new Set(), { no: new Set() });
  const r = rng(seed);
  const some = stories.filter((s) => !s.big && s.steps.length);
  // When each check has its own dates, the others live on other dates.
  const near = some.slice(0, 12).map((s) => renamed(k, s.steps, r).steps);
  const twins = near.map((steps, i) => (k.crowd && slide(steps, k.crowd, i % 2 ? -1 : 1, now)) || steps);
  // But a story about today cannot move, so what shows the data of everybody for one day is looked for beside the others as they are.
  const both = [...twins.map((twin) => ({ twin, count: true })), ...(k.crowd ? near.map((twin) => ({ twin, count: false })) : [])];
  for (const s of some) {
    const open = s.steps.flatMap((st, i) => st.probes.filter((pr) => k.calls[pr.call] && !known(pr)).map((pr) => ({ pr, i })));
    const alone = play(k, s.steps, now);
    for (const { twin, count } of both) {
      const beside = play(k, [...twin, ...s.steps], now).slice(twin.length);
      if (count) alone.every((x, j) => { if (x.a.kind !== beside[j].a.kind) return false; if (x.a.kind === 'ok') counts(x.a.value, beside[j].a.value, '', seen); return true; });
      for (const { pr, i } of open) {
        if (known(pr, alone[i].state)) continue;
        // A step that the twin made fail (the same email, for example) would change the answer for another reason.
        if (alone.slice(0, i + 1).some((x, j) => x.a.kind !== beside[j].a.kind)) continue;
        const [a, b] = [exec(k, alone[i].state, pr, now), exec(k, beside[i].state, pr, now)];
        if (a.kind === 'ok' && b.kind === 'ok' && JSON.stringify(a.value) !== JSON.stringify(b.value)) { const c = k.calls[pr.call]; c.shared = true; (c.sharedBy ||= new Set()).add(pr.me === 'admin' ? 'admin' : alone[i].state.$actors.find((x) => x.id === pr.me)?.role); }
      }
    }
  }
  // Which of their fields cannot be taken apart?
  for (const s of some) {
    const open = s.steps.flatMap((st, i) => st.probes.filter((pr) => k.calls[pr.call]?.shared && !namesIn(pr.args).length).map((pr) => ({ pr, i })));
    if (!open.length) continue;
    const alone = play(k, s.steps, now);
    for (const twin of twins) {
      const all = play(k, [...twin, ...s.steps], now); const beside = all.slice(twin.length);
      for (const { pr: q, i } of open) {
        const pr = { ...q, me: 'admin' };
        const [a, b, c] = [alone[i].state, beside[i].state, all[twin.length - 1].state].map((x) => exec(k, x, pr, now));
        if (a.kind !== 'ok' || b.kind !== 'ok' || c.kind !== 'ok' || alone.slice(0, i + 1).some((x, j) => x.a.kind !== beside[j].a.kind)) continue;
        for (const f of looseFields(k, a.value, b.value, c.value)) if (!seen.has(f)) (k.calls[pr.call].loose ||= new Set()).add(f);
      }
    }
  }
  k.counted = new Set([...seen].filter((f) => f && !seen.no.has(f)));
}

// Problems of the contract that can be seen without a service.
export function advice(k, p) {
  const out = p.broken.map((b) => `the rules break: ${b}`);
  for (const name of Object.keys(k.calls)) if (!p.ways.has(name)) out.push(`calls.${name} never works in ${p.tried} tries: look at its rules and at the values it tries`);
  if (k.provider && !p.ways.has('$event')) out.push('no payment event ever works: does some call use x.charge(id, amount)?');
  for (const why of k.reasons) if (!p.features.some((f) => f.endsWith(why))) out.push(`the rule "${why}" was never reached in ${p.tried} tries: give values that lead to it (int(min, max, { try: ... }), time(...), ref(...))`);
  return out;
}

// What the contract takes for granted in points that briefs often leave open. Each one is a question: which sentence says so?
export function assumptions(k, p, now = k.planned) {
  const out = new Set();
  const label = (c) => `${c.name} (${c.call})`;
  for (const s of p.stories.filter((x) => !x.big)) {
    const seen = play(k, s.steps, now);
    const maker = new Map(); // which person made each thing
    s.steps.forEach((st, i) => {
      const { a, state } = seen[i];
      const before = i ? seen[i - 1].state : null;
      const c = k.calls[st.step.call];
      for (const pr of st.probes) {
        const read = k.calls[pr.call]; const thing = namesIn(pr.args).find((v) => maker.has(v) && v !== pr.me);
        if (thing && pr.me !== 'admin' && maker.get(thing) !== pr.me && exec(k, state, pr, now).kind === 'ok') out.add(`${label(read)}: a ${state.$actors.find((x) => x.id === pr.me)?.role} may read what belongs to another person`);
      }
      if (!c || a.kind !== 'ok') return;
      if (st.step.me !== 'admin') for (const v of namesIn([a.value?.id, st.step.args])) { if (!maker.has(v)) maker.set(v, st.step.me); }
      if (st.step.me === 'admin' && a.value?.id && !maker.has(a.value.id)) maker.set(a.value.id, 'admin');
      for (const [f, t] of Object.entries(c.bodyFields)) {
        if (t.type !== 'time' && t.type !== 'day') continue;
        const v = Date.parse(st.step.args[f]);
        out.add(`${label(c)}: "${f}" may be ${v > now ? 'in the future' : 'in the past'}`);
      }
      // Fields that stay as they were when a thing ends.
      if (!c.read && before && a.value && 'status' in a.value && !Object.keys(c.bodyFields).length) {
        const kept = Object.entries(a.value).filter(([f, v]) => !['id', 'status'].includes(f) && v !== null && v !== any && typeof v === 'string' && v.startsWith('«'));
        for (const [f] of kept) out.add(`${label(c)}: afterwards "${f}" still has its value`);
      }
    });
  }
  return [...out].sort();
}

export function checksOf(k, p, link) {
  const out = [];
  const add = (id, name, fn, more) => out.push({ id, name, ...more, fn: async () => { try { await fn(); } catch (e) { if (e !== SKIP) throw e; return 'skipped'; } } });
  p.stories.forEach((s, i) => add(`story-${i + 1}`, `Rules: ${[...new Set(s.steps.map((x) => x.step.call))].join(', ')}`, () => story(k, link, s)));
  p.races.forEach((r, i) => add(`race-${i + 1}`, `At the same moment: ${r.kind}`, () => race(k, link, r)));
  for (const [name, w] of p.ways) {
    if (name === '$event') continue;
    add(`access-${name}`, `Only ${k.calls[name].who.join(', ')} can: ${k.calls[name].call}`, () => access(k, link, [...w.people, ...w.prefix], w.step));
    if (Object.keys(k.calls[name].fields).length) add(`bad-${name}`, `Bad data is refused: ${k.calls[name].call}`, () => badInput(k, link, w.prefix, w.step));
    if (k.calls[name].idempotent) add(`twice-${name}`, `The same key many times at once: ${k.calls[name].call}`, () => doubleClick(k, link, w.prefix, w.step));
    if (w.charged && link?.psp) for (const mode of ['503', 'drop', 'lost']) add(`outage-${mode}-${name}`, `The payment provider fails (${mode}): ${k.calls[name].call}`, () => outage(k, link, w.prefix, w.step, mode));
    if (!k.calls[name].read) add(`crowd-${name}`, `30 people at once: ${k.calls[name].call}`, () => crowd(k, link, w.prefix, w.step));
  }
  for (const [i, x] of p.open.entries()) add(`open-${i + 1}`, `The brief does not say, but nothing may break: ${x.why}`, () => openCase(k, link, x));
  if (link?.psp) for (const x of p.closed) add(`outage-ended-${x.name}`, `What ends while the provider is down is not charged later: ${k.calls[x.end.call].call}`, () => endedInOutage(k, link, x));
  for (const [i, x] of p.pairs.entries()) add(`samekey-${x.name}-${i + 1}`, `One key used for ${x.by}: ${k.calls[x.name].call}`, () => sharedKey(k, link, x.prefix, x.first, x.second));
  for (const x of p.long) add(`long-${x.name}`, `A long list is complete: ${x.probes.map((q) => k.calls[q.call].call).join(', ')}`, () => longList(k, link, x.prefix, x.steps, x.probes));
  const ev = p.ways.get('$event');
  if (ev && link?.psp) {
    add('event-forged', 'Provider calls that are not signed, or make no sense, change nothing', () => forgedEvents(k, link, ev.prefix, ev.step));
    add('event-old', 'Provider calls signed a day ago', () => oldEvent(k, link, ev.prefix, ev.step), { advice: true });
    add('event-twice', 'The same provider event many times at once counts once', () => doubleClick(k, link, ev.prefix, ev.step));
  }
  return out;
}

// The checks that this kit gets wrong. The rules of the first author are served as they are and take every check: whoever follows the
// contract to the letter must pass, so a check that fails here is an error of the kit, and it is never asked of a service.
export async function mistaken(k, p) {
  const bad = new Map();
  const { startPsp } = k.provider ? await import('./psp.mjs').catch(() => import('../../src/psp.mjs')) : {};
  const psp = await startPsp?.(); const keys = { adminKey: 'mirror-key', webhookSecret: 'mirror-secret' };
  const app = await serve({ ...k, peers: undefined }, { ...keys, pspUrl: psp && `http://127.0.0.1:${psp.port}` });
  const link = connect(k, { base: `http://127.0.0.1:${app.port}`, ...keys, psp: psp?.client, hurry: true, mirror: true });
  try { for (const r of await runChecks(checksOf(k, p, link))) if (!r.pass) bad.set(r.id, r.error); } finally { await app.close(); await psp?.close(); }
  return bad;
}

export async function runChecks(checks, { stopAtFirst = false, limitMs = 90000, onResult = () => {} } = {}) {
  const results = [];
  for (const c of checks) {
    const t0 = Date.now(); let said;
    const once = async () => {
      let timer;
      try { said = await Promise.race([c.fn(), new Promise((_, no) => { timer = setTimeout(() => no(new Wrong(`not finished after ${limitMs / 1000} s`)), limitMs); })]); return null; } catch (e) { return e instanceof Wrong ? e.message : `the kit broke: ${e.stack}`; } finally { clearTimeout(timer); }
    };
    let error = await once();
    // A rule fails every time. If the second try is fine, the clock changed the hour or the day in the middle.
    if (error && c.id.startsWith('story')) error = await once();
    // What the brief does not ask for is told, and never counts as a failure.
    const res = { id: c.id, name: c.name, pass: !error || Boolean(c.advice), error: c.advice ? null : error, note: c.advice ? error : null, skipped: !error && said === 'skipped', ms: Date.now() - t0 };
    results.push(res); onResult(res);
    if (error && stopAtFirst) break;
  }
  return results;
}
export { connect };
