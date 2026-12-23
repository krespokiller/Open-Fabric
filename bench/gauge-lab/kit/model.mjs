// The model side of the kit: what a contract is, how its rules are run in memory, and how steps are invented for it.
// Nothing here talks to a service. A contract holds the business rules once, in the simplest form: plain data, one call
// at a time, no database. See README.md for the format.
import { agree, accepted } from './agree.mjs';
import { randomUUID } from 'node:crypto';

// ---- fields: the type of each value that a call takes. They give good values, limit values and bad values ----
const field = (type, opts) => ({ type, ...opts });
export const int = (min = 0, max = null, more = {}) => field('int', { min, max, ...more });
export const text = (more = {}) => field('text', more);
export const email = () => field('email', {});
export const time = (values) => field('time', { try: values });
export const day = (values) => field('day', { try: values });
export const oneOf = (...values) => field('oneOf', { values });
export const ref = (candidates) => field('ref', { try: candidates });
// A number with decimals, such as 7.5 hours, and a list of rows, such as the lines of an order.
export const dec = (min = 0, max = null, decimals = 2, more = {}) => field('dec', { min, max, decimals, ...more });
export const rows = (fields, min = 1, max = 20) => field('rows', { fields, min, max });
// A list of plain values, such as the names of the options of a dish, and a field that may be left out: then `run` gets null.
export const many = (of, min = 0, max = 10) => field('many', { of, min, max });
export const opt = (f) => ({ ...f, optional: true });

// ---- numbers of a seeded generator, so the same seed gives the same steps ----
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  next.int = (n) => Math.floor(next() * n);
  next.pick = (list) => list[next.int(list.length)];
  next.shuffle = (list) => { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = next.int(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  return next;
}

// For what the brief does not say: any value is fine.
export const any = '«any»';
export const isSymbol = (v) => typeof v === 'string' && /^«[^»]+»$/.test(v);
// Every name inside a value: the arguments of a call can hold rows, and the rows hold names.
export const namesIn = (v) => (isSymbol(v) ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(namesIn) : []);
// Contracts ask for the day of a moment all the time, and it was a third of the time of the plan: so the answers are kept.
const kept = (write, unit) => { const known = new Map(); return (ms) => { const n = Math.floor(ms / unit); let t = known.get(n); if (t === undefined) { t = write(ms); if (known.size > 50_000) known.clear(); known.set(n, t); } return t; }; };
export const isoTime = kept((ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z'), 1000);
export const isoDay = kept((ms) => new Date(ms).toISOString().slice(0, 10), 86400_000);

// ---- a contract, with its calls read ----
export function prepare(raw, source = '') {
  const problems = [];
  const calls = {};
  for (const [name, c] of Object.entries(raw.calls || {})) {
    const m = /^(GET|POST|PUT|PATCH|DELETE) (\/\S*)$/.exec(c.call || '');
    if (!m) { problems.push(`calls.${name}: "call" must look like 'POST /things/{id}', got ${JSON.stringify(c.call)}`); continue; }
    if (typeof c.run !== 'function') { problems.push(`calls.${name}: "run" is missing`); continue; }
    const inPath = [...m[2].matchAll(/\{(\w+)\}/g)].map((x) => x[1]);
    const fields = { ...c.path, ...c.query, ...c.body };
    for (const p of inPath) if (!c.path?.[p]) problems.push(`calls.${name}: the path has {${p}}, so "path" must say what it is: path: { ${p}: ref(...) }`);
    for (const [f, t] of Object.entries(fields)) if (!t?.type) problems.push(`calls.${name}: field "${f}" has no type (int, dec, text, email, time, day, oneOf, ref, rows or many)`);
    calls[name] = { status: 200, ...c, ...(!c.login && /\$actors\s*\.\s*push/.test(String(c.run)) ? { byHand: true } : {}), name, method: m[1], path: m[2], read: m[1] === 'GET', inPath, fields, who: [].concat(c.who || 'admin'), pathFields: c.path || {}, queryFields: c.query || {}, bodyFields: c.body || {} };
  }
  if (typeof raw.state !== 'function') problems.push('"state" must be a function that returns the empty state');
  // The numbers written in the rules are where the rules change, so they are the first values to try.
  const code = source.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '').replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g, "''");
  const numbers = [...new Set([...code.matchAll(/(?<![\w.])\d[\d_]*(?![\w.])/g)].map((x) => Number(x[0].replaceAll('_', ''))))].filter((n) => n > 1 && n < 1_000_000);
  return { raw, calls, writes: Object.values(calls).filter((c) => !c.read), reads: Object.values(calls).filter((c) => c.read), numbers, problems, provider: raw.provider || null };
}

export const emptyState = (k) => ({ $actors: [], $charges: [], $done: {}, ...k.raw.state(), ...(k.peers ? { $peers: k.peers.map((p) => ({ s: emptyState(p), ab: {}, ba: {}, off: false })) } : {}) });

class Answer { constructor(kind, why) { this.kind = kind; this.message = why; } }
// Plain data only, and much faster than structuredClone: the plan copies the state hundreds of thousands of times.
export function copy(v) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(copy);
  if (Object.getPrototypeOf(v) !== Object.prototype) throw new TypeError('the state must be plain data: objects, lists, texts, numbers (no Map, Set or Date)');
  const o = {};
  for (const k in v) o[k] = copy(v[k]);
  return o;
}

// When both the owner and the back office may do it, it does not matter which of them did it first.
const signature = (k, step) => JSON.stringify([step.call, k.calls[step.call]?.who.length > 1 ? '' : step.me, ...namesIn(step.args)]);

// Runs one step on a copy of the state. The answer is { kind: 'ok' | 'refused' | 'ignored' | 'unsure' | 'broken', value, why }.
// `again` marks a refused call that the same person already made with success on the same thing: a service may
// also answer it with 200 and the thing as it is, changing nothing.
export function exec(k, state, step, now) {
  let a = solo(k, state, step, now);
  if (a.kind === 'ok' && !exact(a.value)) a = { kind: 'unsure', why: 'a number too big to be exact', state };
  return k.peers && a.kind !== 'broken' ? agree(k, state, step, now, a, solo) : a;
}
const exact = (v) => (typeof v === 'number' ? Math.abs(v) <= Number.MAX_SAFE_INTEGER : !v || typeof v !== 'object' || Object.values(v).every(exact));
export const othersAccept = (k, state, step, now) => accepted(k, state, step, now, solo);
// A rule that never ends is broken. Every turn of a loop in a contract asks here (countLoops in mutants.mjs). The count is global:
// this file is loaded once by the gauge and once by each contract, from its own copy of the kit.
globalThis.$laps = 0;
globalThis.$ways = new Set(); // the ways that the `if` of the rules took in the last call
globalThis.$way = (n, v) => { globalThis.$ways.add(v ? n : -n); return v; };
globalThis.$lap = () => { if (++globalThis.$laps > 100_000) throw new Error('a loop that does not end'); return true; };
function solo(k, state, step, now) {
  globalThis.$laps = 0;
  // A read is run on the state itself: it is asked thousands of times and has nothing to change.
  const reading = k.calls[step.call]?.read;
  let s;
  const stop = (kind) => (why = '') => { throw new Answer(kind, String(why)); };
  const charged = [];
  let went = null; // a question answered with 'normal': the lines after it apply
  let made = 0; // names are made from the step, so taking a step out of a story does not rename the things of the others
  const told = (why) => k.raw.answers?.[`${k.calls[step.call]?.call || 'POST /webhooks/payments'}: ${why}`] ?? k.raw.answers?.[why];
  const x = {
    now, me: { role: 'admin', id: null },
    fresh: (kind) => `«${kind}:${step.tag}${made++ ? `.${made}` : ''}»`, refuse: (why = '') => stop({ open: 'unsure', nothing: 'ignored' }[told(why)] || 'refused')(why), ignore: stop('ignored'),
    // A question that the client has answered is no longer open, and a rule that the client does not ask for is a question again:
    // answers: { 'the words of the rule': 'refuse' | 'nothing' | 'normal' | 'open' }, for one call: 'POST /things: the words'.
    unsure: (why = '') => { const t = told(why); if (t === 'normal') { went = why; return; } stop({ refuse: 'refused', nothing: 'ignored' }[t] || 'unsure')(why); },
    charge: (order, amount) => { charged.push(order); s.$charges.push({ order, amount, events: 0 }); },
  };
  try {
    if (reading) s = state; else { const { $peers, ...rest } = state; s = copy(rest); }
    if (step.me !== 'admin') x.me = s.$actors.find((a) => a.id === step.me) || { role: step.role || 'provider', id: null };
    const args = { ...step.args };
    const value = step.call === '$event' ? k.provider.event(s, args, x) : k.calls[step.call].run(s, args, x);
    const call = k.calls[step.call];
    const login = call?.login;
    if (!reading && !call?.idempotent) s.$done[signature(k, step)] = value ?? null;
    if (login && !s.$actors.some((p) => p.id === value.id)) s.$actors.push({ role: typeof login === 'function' ? login(value) : login, id: value.id, key: value.api_key });
    return { kind: 'ok', value: value === undefined ? null : reading ? value : copy(value), state: s, charged };
  } catch (e) {
    if (e instanceof Answer) return { kind: e.kind, why: e.message, state, again: e.kind === 'refused' && signature(k, step) in state.$done ? { value: state.$done[signature(k, step)] } : null };
    if (went !== null) return { kind: 'unsure', why: went, state }; // the contract has no rule for the case after all
    return { kind: 'broken', why: `${e.name}: ${e.message}`, state };
  }
}

// ---- good values ----
const list = (v, state, now, made = {}) => { globalThis.$laps = 0; const l = typeof v === 'function' ? v(state, now, made) : v; return Array.isArray(l) ? l : []; };
let serial = 0;
let tags = 0;
export const newTag = () => ++tags;
let RUN = String(100_000 + randomUUID().replace(/\D/g, '').slice(0, 5) % 900_000); // only digits: a contract may write a name in capitals, and it has to be renewed too
let copies = Math.floor(Math.random() * 1e9); // the same plan may run many times on one service, and its names never repeat
// The names of a plan that another process made (planOnce in check.mjs).
export const adopt = (names) => { if (!names) return { run: RUN, tags }; RUN = names.run; tags = Math.max(tags, names.tags); return names; };
// The clock. A plan is made at one moment and sent later, so the times that hang from "now" move with the real clock. The ones on a
// whole minute, such as a booking at 18:00, stay. While one check runs, the time of the rules stands still.
export const planTime = (now = Date.now()) => { const s = Math.floor(now / 1000) * 1000; const at = (s / 1000) % 60; return at < 3 ? s + 3000 : at > 56 ? s - 3000 : s; };
const later = (t, by, minutes) => isoTime(Date.parse(t) + (/:00Z$/.test(t) ? minutes * 60_000 : by));
// The same steps with new texts and emails and with the times moved to now, so the service can run them many times.
// `grid`: the times on a whole minute move too, by a multiple of so many minutes, because bookings may start only every quarter of an hour.
export function renew(k, what, grid = 0) {
  const n = ++copies;
  const by = k.planned ? Math.floor((Date.now() - k.planned) / 1000) * 1000 : 0;
  k.now = k.planned ? k.planned + by : Date.now();
  return JSON.parse(JSON.stringify(what).replace(new RegExp(`${RUN}-(\\d+)`, 'g'), `${RUN}-$1-${n}`).replace(/"(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ)"/g, (_, t) => `"${later(t, by, grid ? Math.ceil(by / 60_000 / grid) * grid : 0)}"`));
}
// `made` holds the fields of the same call, or of the same row, that already have a value: the options of the dish just chosen.
export function goodValue(k, f, state, now, r, made = {}) {
  if (f.optional) { const v = r() < 0.35 ? null : goodValue(k, { ...f, optional: false }, state, now, r, made); return v === undefined ? null : v; }
  let tries = f.try ? list(f.try, state, now, made).filter((v) => v !== undefined && v !== null) : [];
  // Each story looks at a few neighbours of a long list, so its values meet: the same room at 10:00, 11:00 and 12:00.
  if (f.type !== 'ref' && tries.length > 6 && r.narrow !== undefined && r() < 0.75) { const at = Math.floor(r.narrow * tries.length); tries = tries.slice(at, at + 5); }
  switch (f.type) {
    case 'int': {
      if (f.skip) { for (let i = 0; i < 9; i++) { const v = goodValue(k, { ...f, skip: null }, state, now, r, made); if (!f.skip.includes(v)) return v; } return undefined; }
      if (r.small && r() < 0.7) return f.min + (r() < 0.3 && f.max !== f.min ? 1 : 0);
      // An author also lists the numbers on the wrong side of a limit. Those are for the check of bad data, not for a good call.
      tries = tries.filter((n) => n >= f.min && (f.max === null || n <= f.max));
      if (tries.length && r() < 0.6) return r.pick(tries);
      // Without a limit in the brief, a service may still refuse 150,000 units of a tool: the values stay near the ones of the author.
      const max = f.max ?? (tries.length ? Math.max(1000, 20 * Math.max(...tries)) : Number.MAX_SAFE_INTEGER);
      // Each story has a favourite number, so several values of the same story meet at the same limit.
      const near = (r.favourite && r() < 0.7 ? [r.favourite] : k.numbers).flatMap((n) => [n - 1, n, n + 1]).filter((n) => n >= f.min && n <= max);
      const edge = [f.min, f.min + 1, ...(f.max === null ? [] : [f.max, f.max - 1])].filter((n) => n >= f.min && n <= max);
      const u = r();
      if (u < 0.45 && near.length) return r.pick(near);
      if (u < 0.6) return r.pick(edge);
      return Math.min(max, f.min + Math.floor(10 ** (r() * Math.min(5, Math.log10(max - f.min + 1)))) - 1);
    }
    case 'dec': {
      const unit = 10 ** f.decimals;
      const top = f.max ?? 1000;
      const good = tries.filter((n) => typeof n === 'number' && n >= f.min && (f.max === null || n <= f.max) && Math.abs(n * unit - Math.round(n * unit)) < 1e-6);
      if (good.length && r() < 0.5) return r.pick(good);
      const u = r();
      const near = k.numbers.filter((n) => n >= f.min && n <= top);
      const n = u < 0.2 ? f.min + 1 / unit : u < 0.35 ? f.min + 1 : u < 0.5 && near.length ? r.pick(near) : u < 0.7 ? f.min + (1 + r.int(20)) / 2 : f.min + 10 ** (r() * Math.log10(top - f.min + 1)) - 1 + 1 / unit;
      return Math.min(top, Math.round(n * unit) / unit);
    }
    case 'rows': {
      // Mostly one to four rows, and now and then as many as there can be.
      const u = r();
      const n = Math.max(f.min, Math.min(f.max ?? 30, u < 0.04 ? f.max ?? 30 : 1 + r.int(4)));
      const out = [];
      for (let i = 0; i < n; i++) {
        // Rows that repeat a value of the row before, such as the same rate, show how the rows add up.
        const row = {};
        for (const [g, t] of Object.entries(f.fields)) { row[g] = i && !['ref', 'many'].includes(t.type) && r() < 0.35 ? out[i - 1][g] : goodValue(k, t, state, now, r, { ...made, ...row }); if (row[g] === undefined) return undefined; }
        out.push(row);
      }
      return out;
    }
    case 'many': {
      const n = Math.max(f.min, Math.min(f.max ?? 10, r() < 0.04 ? f.max ?? 10 : r.int(4)));
      const out = [];
      // Mostly without repeating one. A repeated one is a case that briefs forget, and the contract says what it does.
      for (let i = 0; i < 4 * n && out.length < n; i++) { const v = goodValue(k, f.of, state, now, r, made); if (v !== undefined && (!out.includes(v) || r() < 0.03)) out.push(v); }
      return out.length < f.min ? undefined : out;
    }
    case 'text': return `${r.pick(['Zeta', 'Ñandú 7', "O'Brien", 'alfa'])} ${RUN}-${++serial}`;
    case 'email': return `u-${RUN}-${++serial}@example.com`;
    case 'time': case 'day': {
      // Where a day ends is a limit too, when the contract counts by days.
      if (f.type === 'time' && k.reads.some((c) => Object.values(c.fields).some((x) => x.type === 'day')) && r() < 0.12) return isoTime(Math.floor(now / 86400_000) * 86400_000 - r.pick([0, 0, 1, 1, 2]) * 86400_000 - r.pick([0, 1000]));
      const v = tries.length ? r.pick(tries) : now + (r.int(9) - 4) * 86400_000; return typeof v === 'number' ? (f.type === 'day' ? isoDay(v) : isoTime(v)) : v; }
    case 'oneOf': return r.pick(f.values);
    case 'ref': if (r() < 0.02) return 'nobody'; return tries.length ? (r() < 0.4 ? tries.at(-1) : r.pick(tries)) : undefined;
    default: return undefined;
  }
}

// ---- bad values: each one with `sure` when it must be refused. The others may be refused or kept, but never break ----
export function badValues(f, now_ = null) {
  const sure = (list_) => list_.map((v) => ({ v, sure: true }));
  const maybe = (list_) => list_.map((v) => ({ v, sure: false }));
  const shapes = [undefined, null, {}, [], true];
  // A list that may be empty and does not come: a sound service may take it as empty.
  const none = () => (f.min > 0 ? sure : maybe)([undefined, null]);
  // A field that may be left out: nothing to say when it is missing, and a null is taken by some and refused by others.
  if (f.optional) return badValues({ ...f, optional: false }, now_).filter((b) => b.v !== undefined).map((b) => (b.v === null ? { ...b, sure: false } : b));
  switch (f.type) {
    case 'int': return [...sure([...shapes, 'abc', '', f.min + 0.5, f.min - 1, ...(f.max === null ? [] : [f.max + 1]), String(Math.max(f.min, 1))]), ...(f.max === null ? maybe([2147483648, Number.MAX_SAFE_INTEGER, 1e30]) : [])];
    case 'dec': return [...sure([...shapes, 'abc', '', f.min - 1, ...(f.max === null ? [] : [f.max + 1]), f.min + 1 + 1 / 10 ** (f.decimals + 1), String(Math.max(f.min, 1))]), ...(f.max === null ? maybe([1e30]) : [])];
    case 'rows': {
      const row = Array.isArray(now_) && now_[0];
      const wrong = [...none(), ...sure([{}, 'abc', 7, [null], ['abc'], [[]]]), ...(f.min > 0 ? sure([[]]) : [])];
      if (!row) return wrong;
      if (f.max !== null) wrong.push({ v: Array.from({ length: f.max + 1 }, () => ({ ...row })), sure: true });
      // One field of the first row is bad: a missing one is a row without it.
      for (const [g, t] of Object.entries(f.fields)) for (const b of badValues(t, row[g])) { const r = { ...row, [g]: b.v }; if (b.v === undefined) delete r[g]; wrong.push({ v: [r, ...now_.slice(1)], sure: b.sure, what: `${g} = ${b.v === undefined ? 'missing' : JSON.stringify(b.v)?.slice(0, 50)} in a row of` }); }
      return wrong;
    }
    case 'many': {
      const one = Array.isArray(now_) ? now_.slice(0, f.max === null ? undefined : f.max - 1) : [];
      const inside = badValues(f.of).filter((b) => b.v !== undefined && !(Array.isArray(b.v) && f.of.type === 'ref')).map((b) => ({ v: [...one, b.v], sure: b.sure }));
      return [...none(), ...sure([{}, 'abc', 7]), ...(f.min > 0 ? sure([[]]) : []), ...inside];
    }
    case 'text': return [...sure([undefined, null, {}, [], 7]), ...maybe(['', '   ', 'a\u0000b', 'ñ'.repeat(5000), '<b>"\'; --😀'])];
    case 'email': return sure([undefined, null, {}, 7, '']);
    case 'time': return [...sure([...shapes, 'tomorrow', '', '2031-02-30T10:00:00Z', '2031-13-01T10:00:00Z', '2031-05-10T25:00:00Z']), ...maybe([1935511200, '999999-01-01T10:00:00Z'])];
    case 'day': return sure([undefined, null, {}, 'tomorrow', '', '2031-02-30', '2031-13-01']);
    case 'oneOf': return sure([...shapes, 'no-such-value', '', typeof f.values[0] === 'string' ? f.values[0].toUpperCase() + '!' : 'x']);
    case 'ref': return sure([undefined, null, {}, [], '999999999', '-1', 'nobody', '00000000-0000-4000-8000-000000000000', "1' or '1'='1", '99999999999999999999999999']);
    default: return [];
  }
}

// ---- steps ----
const actorsFor = (state, call) => call.who.flatMap((role) => (role === 'admin' ? ['admin'] : state.$actors.filter((a) => a.role === role).map((a) => a.id)));
// `lead` is the person that this story is about: rules such as "at most 3" need many calls of the same one.
export function makeStep(k, state, call, now, r, lead = null) {
  const who = actorsFor(state, call);
  if (!who.length) return null;
  const args = {};
  for (const [name, f] of Object.entries(call.fields)) {
    args[name] = goodValue(k, f, state, now, r, args);
    if (args[name] === undefined) return null;
  }
  return { tag: newTag(), call: call.name, me: who.includes(lead) && r() < 0.75 ? lead : r.pick(who), args };
}
// The same call with a value that a careful builder thinks of: a time that has passed, the email of somebody else, an empty text.
// It is only sent when the contract says what happens then, or marks it as a question: null if the rules just let it through.
export function strange(k, state, step, now, r) {
  const fields = Object.entries(k.calls[step.call]?.fields || {}).filter(([, f]) => ['time', 'day', 'email', 'text'].includes(f.type));
  if (!fields.length) return null;
  const [name, f] = r.pick(fields);
  // The same hour of the day, on a day that has passed: so it is refused for that, and not for the hour.
  const good = Date.parse(step.args[name]);
  const past = f.type === 'time' || f.type === 'day' ? good - Math.ceil(Math.max(0, good - now) / 86400_000 + r.pick([0, 1, 40])) * 86400_000 : null;
  const emails = f.type === 'email' ? JSON.stringify(state).match(/u-[\w-]+@example\.com/g) || [] : [];
  const value = past !== null && Number.isNaN(past) ? null : f.type === 'time' ? isoTime(past) : f.type === 'day' ? isoDay(past - 86400_000) : f.type === 'text' ? '' : emails.length ? r.pick(emails) : null;
  if (value === null) return null;
  const other = { ...step, tag: newTag(), args: { ...step.args, [name]: value } };
  return ['refused', 'unsure'].includes(exec(k, state, other, now).kind) ? other : null;
}
// What the payment provider can tell us now: about a charge that was asked for, with the right amount or not.
export function makeEvent(k, state, r) {
  if (!k.provider || !state.$charges.length) return null;
  const c = r() < 0.6 ? state.$charges.at(-1) : r.pick(state.$charges);
  const amount = r() < 0.88 ? c.amount : c.amount + r.pick([-1, 1, 100]);
  return { tag: newTag(), call: '$event', me: 'provider', args: { type: r() < 0.75 ? 'charge.succeeded' : 'charge.failed', order_id: c.order, amount_minor: amount } };
}

// The reads that show the state: each GET, with the people and the things that exist. The same list for the rules and for the service.
export function probesOf(k, state, now, r, max = 24, all = false, about = []) {
  const out = [];
  for (const call of k.reads) {
    const values = Object.entries(call.fields).map(([name, f]) => {
      const vs = f.type === 'oneOf' ? f.values : f.type === 'int' ? [goodValue(k, f, state, now, r)] : [...new Set(list(f.try, state, now).filter((v) => v !== undefined && v !== null))];
      const shown = r.shuffle(vs).slice(0, all ? 999 : 5).map((v) => (typeof v !== 'number' ? v : f.type === 'day' ? isoDay(v) : f.type === 'time' ? isoTime(v) : v));
      // The day before and the day after show whether the limits of a day are right.
      if (f.type === 'day' && shown.length) for (const d of [-1, 1]) shown.push(isoDay(Date.parse(shown[0]) + d * 86400_000));
      return [name, [...new Set(f.optional ? [null, ...shown] : shown)]];
    });
    let combos = [{}];
    for (const [name, vs] of values) combos = combos.flatMap((c) => vs.map((v) => ({ ...c, [name]: v }))).slice(0, all ? 999 : 12);
    const who = actorsFor(state, call);
    for (const args of combos) for (const me of r.shuffle(who).slice(0, all ? 999 : 2)) out.push({ call: call.name, me, args });
  }
  if (out.length <= max) return out;
  // Each kind of read gets its turn, so a report with many dates does not push out the read of the thing itself.
  const turns = k.reads.map((c) => r.shuffle(out.filter((p) => p.call === c.name)).sort((a, b) => Number(about.some((v) => namesIn(b.args).includes(v))) - Number(about.some((v) => namesIn(a.args).includes(v)))));
  const some = [];
  while (some.length < max) for (const t of turns) if (t.length && some.length < max) some.push(t.shift());
  return some;
}
