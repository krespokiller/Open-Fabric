// Several contracts of one brief, written apart, that run side by side. The first one plans the checks. Each step is also given
// to the others, in their own words, and only what all of them answer is asked of the service. Where they differ, somebody read a
// sentence wrong or the brief left it out: the case is open, and it goes to the list of questions.
import { any, isSymbol, isoDay, isoTime } from './model.mjs';

const isDate = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v);
// The calls of another contract that answer the same path as this one.
const known = new WeakMap();
const routesOf = (other, mine) => { const of = known.get(other) || new Map(); known.set(other, of); if (!of.has(mine)) of.set(mine, Object.values(other.calls).filter((c) => shape(c) === shape(mine))); return of.get(mine); };
const shape = (c) => `${c.method} ${c.path.replace(/\{\w+\}/g, '{}')}`;
// Would the author of this field take the value? The same reading of a type as in serve.mjs.
function takes(f, v) {
  if (f.optional && (v === undefined || v === null)) return true;
  const str = typeof v === 'string' && !v.includes('\0');
  switch (f.type) {
    case 'int': return Number.isSafeInteger(v) && v >= f.min && (f.max === null || v <= f.max);
    case 'text': return str;
    case 'email': return str && /^[^\s@]+@[^\s@]+$/.test(v);
    case 'time': { const t = str && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v) ? Date.parse(v) : NaN; return !Number.isNaN(t) && isoTime(t) === v; }
    case 'day': { const t = str && /^\d{4}-\d\d-\d\d$/.test(v) ? Date.parse(`${v}T00:00:00Z`) : NaN; return !Number.isNaN(t) && isoDay(t) === v; }
    case 'oneOf': return (typeof v === 'object' && v !== null && f.values.some((x) => typeof x === 'object' && x !== null)) || f.values.includes(v ?? null) || f.values.includes(v);
    case 'dec': return typeof v === 'number' && Number.isFinite(v) && v >= f.min && (f.max === null || v <= f.max) && Math.abs(v * 10 ** f.decimals - Math.round(v * 10 ** f.decimals)) < 1e-6;
    case 'rows': return Array.isArray(v) && v.length >= f.min && (f.max === null || v.length <= f.max) && v.every((row) => row && typeof row === 'object' && !Array.isArray(row) && Object.entries(f.fields).every(([g, t]) => takes(t, row[g])));
    case 'many': return Array.isArray(v) && v.length >= f.min && (f.max === null || v.length <= f.max) && v.every((x) => takes(f.of, x));
    // An author can also give whole lists or objects to choose from, and check them in `run`.
    case 'ref': return typeof v === 'string' || (typeof v === 'object' && v !== null);
    default: return true;
  }
}

// A row as its author writes it: null for what is left out, or no field at all when the author does not say that it may be.
const inWords = (t, v) => (t.type === 'rows' && Array.isArray(v) ? v.map((row) => ({ ...Object.fromEntries(Object.entries(row).filter(([, x]) => x !== null)), ...Object.fromEntries(Object.entries(t.fields).filter(([g, x]) => x.optional && (row[g] === undefined || row[g] === null)).map(([g]) => [g, null])) })) : v);
// The step in the words of another contract: { step }, { refused: why }, or null when that contract does not have the call.
function translate(k, other, peer, step) {
  const name = (v) => (isSymbol(v) ? peer.ab[v] ?? v : Array.isArray(v) ? v.map(name) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([f, x]) => [f, name(x)])) : v);
  if (step.call === '$event') return other.provider ? { step: { ...step, args: Object.fromEntries(Object.entries(step.args).map(([f, v]) => [f, name(v)])) } } : null;
  const mine = k.calls[step.call];
  const routes = routesOf(other, mine);
  if (!routes.length) return null;
  const me = step.me === 'admin' ? 'admin' : peer.ab[step.me];
  if (!me) return null;
  const role = me === 'admin' ? 'admin' : peer.s.$actors.find((a) => a.id === me)?.role;
  const given = (c) => {
    const args = {};
    mine.inPath.forEach((f, i) => { args[c.inPath[i]] = name(step.args[f]); });
    for (const [f, v] of Object.entries(step.args)) if (!mine.inPath.includes(f) && v !== null && v !== undefined) args[f] = name(v);
    return args;
  };
  let why = 'bad data';
  for (const strict of [true, false]) for (const c of routes) {
    const args = given(c);
    if (strict && Object.keys(args).some((f) => !(f in c.fields))) continue;
    const bad = Object.entries(c.fields).find(([f, t]) => !takes(t, args[f]));
    if (bad) { why = `a bad "${bad[0]}"`; continue; }
    const odd = Object.entries(c.fields).find(([f, t]) => t.skip?.includes(args[f]));
    if (odd) return { open: `"${odd[0]}" = ${JSON.stringify(args[odd[0]])}` };
    if (!c.who.includes(role)) { why = `not for a ${role}`; continue; }
    for (const [f, t] of Object.entries(c.fields)) { if (args[f] === undefined && (t.type === 'oneOf' || t.optional)) args[f] = null; args[f] = inWords(t, args[f]); }
    return { step: { tag: step.tag, call: c.name, me, args: Object.fromEntries(Object.keys(c.fields).map((f) => [f, args[f]])) } };
  }
  return { refused: why };
}

// The answer of the first author, with `any` where the other one says something else. New names are paired as they appear.
function meet(a, b, peer, at, differ) {
  if (a === any || b === any) return any;
  if (isSymbol(a) || isSymbol(b)) {
    if (!isSymbol(a) || !isSymbol(b)) { differ(at, a, b); return any; }
    if (peer.ab[a] === undefined && peer.ba[b] === undefined) { peer.ab[a] = b; peer.ba[b] = a; return a; }
    if (peer.ab[a] === b) return a;
    differ(at, a, b); return any;
  }
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) { differ(at, a, b); return any; }
    return a.map((x, i) => meet(x, b[i], peer, at, differ));
  }
  if (a && typeof a === 'object') {
    if (!b || typeof b !== 'object' || Array.isArray(b)) { differ(at, a, b); return any; }
    return Object.fromEntries(Object.entries(a).map(([f, v]) => [f, f in b ? meet(v, b[f], peer, f, differ) : (differ(f, v, undefined), any)]));
  }
  if (a === b || (isDate(a) && isDate(b) && Date.parse(a) === Date.parse(b))) return a;
  differ(at, a, b); return any;
}

const said = { ok: 'it works', refused: 'it is refused', ignored: 'it changes nothing', unsure: 'the brief does not say', broken: 'nothing' };
const tell = (a) => `${said[a.kind]}${a.why ? ` (${a.why})` : ''}`;
const quiet = (kind) => kind === 'refused' || kind === 'ignored';

// `a` is what the first author answers to the step. Gives back what all of them answer.
export function agree(k, state, step, now, a, solo) {
  const before = state.$peers;
  const reading = k.calls[step.call]?.read;
  const label = k.calls[step.call]?.call || 'payment event';
  const doubt = (what) => { k.doubts ??= new Map(); k.doubts.set(what, (k.doubts.get(what) || 0) + 1); };
  const peers = [];
  let out = { ...a, own: a.value };
  for (const [i, other] of k.peers.entries()) {
    const old = before[i];
    if (old.off) { peers.push(old); continue; }
    const t = translate(k, other, old, step);
    if (!t) { peers.push(reading ? old : { ...old, off: a.kind === 'ok' }); continue; }
    const b = t.open ? { kind: 'unsure', why: t.open, state: old.s } : t.refused ? { kind: 'refused', why: t.refused, state: old.s } : solo(other, old.s, t.step, now);
    if (b.kind === 'broken') { peers.push(reading ? old : { ...old, off: a.kind === 'ok' }); continue; }
    if (quiet(a.kind) && quiet(b.kind)) { if (b.kind === 'ignored' && out.kind === 'refused') out = { ...out, kind: 'ignored' }; peers.push(old); continue; }
    if (a.kind !== b.kind) { const why = `${label}: for one author ${tell(a)}, for another ${tell(b)}`; doubt(why); if (a.kind === 'unsure') return a; return { kind: 'unsure', why, state }; }
    if (a.kind !== 'ok') return a;
    const peer = { s: b.state, ab: { ...old.ab }, ba: { ...old.ba }, off: false };
    const charges = (x, names) => JSON.stringify(x.state.$charges.slice(-x.charged.length || Infinity).map((c) => [names[c.order] ?? c.order, c.amount]));
    out.value = meet(out.value, b.value, peer, 'the answer', (f, x, y) => { const v = (z) => (z === undefined ? 'nothing' : isSymbol(z) ? 'a name' : typeof z === 'object' && z ? 'a list or an object' : typeof z); doubt(`${label}: "${f}" is not the same for two authors${v(x) !== v(y) ? ` (${v(x)}, ${v(y)})` : ''}`); });
    if (!reading && charges(a, {}) !== charges(b, peer.ba)) { const why = `${label}: two authors ask the provider for different charges`; doubt(why); return { kind: 'unsure', why, state }; }
    peers.push(peer);
  }
  if (!reading && a.kind === 'ok') out.state.$peers = peers;
  return out;
}

// Would another author accept this call? Then the first one cannot demand that it is refused.
export function accepted(k, state, step, now, solo) {
  return (k.peers || []).some((other, i) => {
    const old = state.$peers?.[i];
    if (!old || old.off) return false;
    const t = translate(k, other, old, step);
    return Boolean(t?.open) || Boolean(t?.step) && ['ok', 'unsure'].includes(solo(other, old.s, t.step, now).kind);
  });
}
