// Sends the plan to a running service and compares what it does with what the contract says.
import { createHmac, randomUUID } from 'node:crypto';
import { any, exec, othersAccept, emptyState, badValues, isSymbol, namesIn, isoTime, makeStep, makeEvent, probesOf, renew as anew, rng } from './model.mjs';
import { play, orders, renamed } from './plan.mjs';
import { apart, elsewhere, fresh, plot } from './windows.mjs';

// The steps with new names and new times. A time on the minute stays where it is, because it may be there for a rule such as "from
// 10:00 to 20:00". But one that was a moment ahead when the plan was made is in the past by now, and the story would be another one:
// then those times move too. The rules say if the story is still the same.
function renew(k, what) {
  const here = today(k, what);
  return apart(k, what, here, k.now);
}
function today(k, what) {
  const same = anew(k, what);
  if (!k.planned || k.now - k.planned < 1000) return same;
  const want = plot(k, what, k.planned);
  if (plot(k, same, k.now) === want) return same;
  for (const grid of [1, 5, 15, 30, 60, 1440]) { const moved = anew(k, what, grid); if (plot(k, moved, k.now) === want) return moved; }
  return same;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const good = (r) => r.status >= 200 && r.status < 300;
const refused = (r) => r.status >= 400 && r.status < 500;
const short = (v, n = 260) => { const t = typeof v === 'string' ? v : JSON.stringify(v); return t === undefined ? 'nothing' : t.length > n ? `${t.slice(0, n)}...` : t; };
const isTime = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/.test(v);
export class Wrong extends Error {}
class Whole { constructor(bad) { this.bad = bad; } }
const TOO_BIG = new Error('a service may refuse very big numbers');
const OPEN = 'the brief does not say'; // what the rules answer when they are served (serve.mjs)
export const SKIP = new Error('the brief does not say what happens here');

// Compares an answer with the expected one. A name such as «booking:7» stands for a value that the service chooses: the first
// time it is learned, and from then on it must be the same.
export function compare(expected, actual, names, at = '') {
  if (actual instanceof Whole) return actual.bad;
  const where = at || 'the answer';
  if (expected === any || actual === any || actual === OPEN) return null;
  if (isSymbol(expected)) {
    if (names.has(expected)) return String(names.get(expected)) === String(actual) ? null : `${where} must be ${short(names.get(expected))}, got ${short(actual)}`;
    if (actual === null || actual === undefined || actual === '' || typeof actual === 'object') return `${where} is missing (got ${short(actual)})`;
    const kind = expected.slice(1).split(':')[0];
    for (const [n, v] of names) if (n.slice(1).split(':')[0] === kind && String(v) === String(actual)) return `${where} must be a new value, but ${short(actual)} is already the ${kind} of another`;
    names.set(expected, actual);
    return null;
  }
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual)) return `${where} must be a list, got ${short(actual)}`;
    if (actual.length !== expected.length) return `${where} must have ${expected.length} item(s), got ${actual.length}: expected ${short(expected.map((e) => reveal(e, names)))}, got ${short(actual)}`;
    for (const [i, e] of expected.entries()) { const bad = compare(e, actual[i], names, `${at}[${i}]`); if (bad) return bad; }
    return null;
  }
  if (expected && typeof expected === 'object') {
    if (!actual || typeof actual !== 'object' || Array.isArray(actual)) return `${where} must be an object, got ${short(actual)}`;
    for (const [f, e] of Object.entries(expected)) { if (e === undefined) continue; const bad = compare(e, actual[f], names, at ? `${at}.${f}` : `"${f}"`); if (bad) return bad; }
    return null;
  }
  const nth = names.counted?.has(/(\w+)"?$/.exec(at)?.[1]) && counter(expected);
  if (nth) {
    // A number that goes on from one thing to the next for everybody, such as F2031-0001: the checks before this one used some. The
    // first one seen tells where the count was, and from then on it must go up one by one.
    const got = typeof actual === typeof expected && counter(actual);
    const like = `a number like ${short(expected)}`;
    if (!got || got.before !== nth.before || (typeof expected === 'string' && (got.digits.length < nth.digits.length || (got.digits.length > nth.digits.length && got.digits[0] === '0')))) return `${where} must be ${like}, got ${short(actual)}`;
    if (names.alone) return null; // other people get numbers at the same time
    const past = got.n - nth.n;
    if (!names.past.has(nth.before)) { if (past < 0) return `${where} must be ${like} or a later one, got ${short(actual)}`; names.past.set(nth.before, past); return null; }
    const should = nth.n + names.past.get(nth.before);
    return got.n === should ? null : `${where} must be number ${should} of the count, without gaps or repeats, got ${short(actual)}`;
  }
  if (isTime(expected) && isTime(actual)) return Date.parse(expected) === Date.parse(actual) ? null : `${where} must be ${short(expected)}, got ${short(actual)}`;
  return expected === actual ? null : `${where} must be ${short(expected)}, got ${short(actual)}`;
}
// The count at the end of a value: F2031-0007 is number 7 of those that begin with F2031-.
export function counter(v) {
  const m = typeof v === 'number' ? Number.isSafeInteger(v) && v >= 0 && [null, '#', String(v)] : typeof v === 'string' && !/^\d{4}-\d\d-\d\d/.test(v) && /^(.*?)(\d+)$/.exec(v);
  return m ? { before: m[1], digits: m[2], n: Number(m[2]) } : null;
}
function reveal(v, names) {
  if (isSymbol(v)) return names.has(v) ? names.get(v) : v;
  if (Array.isArray(v)) return v.map((x) => reveal(x, names));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, reveal(x, names)]));
  return v;
}

export function connect(k, { base, adminKey, webhookSecret, psp, timeoutMs = 20000, hurry = false, mirror = false }) {
  let events = 0;
  const RUN = randomUUID().slice(0, 6);
  k.window = fresh(k.crowd);

  async function send(method, path, { key, body, raw, headers = {} } = {}) {
    const h = { ...headers, Connection: 'close' };
    if (key) h.Authorization = `Bearer ${key}`;
    const payload = raw ?? (body === undefined ? undefined : JSON.stringify(body));
    if (payload !== undefined) h['Content-Type'] = 'application/json';
    try {
      const res = await fetch(base + path, { method, headers: h, body: payload, signal: AbortSignal.timeout(timeoutMs) });
      const t = await res.text();
      let json = null; try { json = t ? JSON.parse(t) : null; } catch { /* not JSON */ }
      return { status: res.status, json, text: t, open: mirror && (res.status >= 400 ? t.includes(OPEN) : Boolean(json?.open)) }; // the rules served by the kit itself say so (check.mjs, mistaken)
    } catch (e) { return { status: 0, json: null, text: `no answer (${e.name}: ${e.cause?.code || e.message})` }; }
  }
  const sign = (raw, { secret = webhookSecret, ts = Math.floor(Date.now() / 1000) } = {}) => ({ 'X-Timestamp': String(ts), 'X-Signature': `sha256=${createHmac('sha256', secret).update(`${ts}.${raw}`).digest('hex')}` });

  // In a row too, null is a field left out.
  const given = (t, v) => (t.type === 'rows' && Array.isArray(v) ? v.map((row) => Object.fromEntries(Object.entries(row).filter(([g, x]) => x !== null || !t.fields[g]?.optional).map(([g, x]) => [g, t.fields[g] ? given(t.fields[g], x) : x]))) : v);
  // Builds the HTTP request of a step. `change` overwrites single fields with bad values.
  function request(step, names, { change = {}, key, idem, me = step.me, sig, eventId } = {}) {
    const args = { ...reveal(step.args, names), ...reveal(change, names) };
    if (step.call === '$event') {
      const c = k.provider.webhook || '/webhooks/payments';
      const raw = JSON.stringify({ id: eventId || `evt_${RUN}_${++events}`, ...args });
      return ['POST', c, { raw: sig?.alter ? raw.replace('{', '{ ') : raw, headers: sig?.none ? {} : sig?.short ? { ...sign(raw), 'X-Signature': 'sha256=abc' } : sign(raw, sig) }];
    }
    const call = k.calls[step.call];
    const enc = (v) => encodeURIComponent(v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));
    let path = call.path.replace(/\{(\w+)\}/g, (_, f) => enc(args[f]));
    const q = Object.keys(call.queryFields).filter((f) => args[f] !== undefined && (args[f] !== null || !call.fields[f].optional || f in change)).map((f) => `${f}=${enc(args[f])}`);
    if (q.length) path += `?${q.join('&')}`;
    const fields = Object.keys(call.bodyFields);
    const body = fields.length ? Object.fromEntries(fields.map((f) => [f, f in change ? args[f] : given(call.fields[f], args[f])]).filter(([f, v]) => v !== null || f in (change || {}))) : undefined; // "comes without it": null in the rules is a field left out
    const headers = call.idempotent && idem !== null ? { 'Idempotency-Key': idem || randomUUID() } : {};
    return [call.method, path, { key: key !== undefined ? key : me === 'admin' ? adminKey : names.get(keyOf(me, names)), body, headers }];
  }
  const keyOf = (me, names) => names.keysOf.get(me);
  const say = (step, names) => {
    const [m, p, o] = request(step, names, { key: 'x' });
    const who = step.me === 'admin' ? 'admin' : step.me === 'provider' ? 'the provider' : `${step.me.slice(1).split(':')[0]} ${short(names.get(step.me) ?? '?', 12)}`;
    return `${who}: ${m} ${p}${o.raw ? ` ${o.raw}` : o.body ? ` ${short(o.body)}` : ''}`;
  };
  return { send, request, say, psp, adminKey, webhookSecret, hurry, outsiders: new Map() }; // hurry: this service does everything before it answers
}
const beforeKey = (p, by) => JSON.stringify([p.call, p.args, by]);
const newNames = (from) => { const n = new Map(from); n.keysOf = new Map(from?.keysOf); n.lenient = from?.lenient; n.counted = from?.counted; n.alone = from?.alone; n.past = new Map(from?.past); return n; };

// What tells one row of a list from another: its id, or the first name in it (a line of the stock has a product_id and no id).
const rowKey = (row) => { const f = isSymbol(row?.id) ? 'id' : Object.keys(row || {}).find((x) => isSymbol(row[x])); return (x) => (f ? String(x?.[f]) : JSON.stringify(x)); };
// Lists and totals that hold the data of everybody: only what is new since the story began counts.
function own(k, step, expected, actual, before, names) {
  // After an outage a service may keep the call that it refused, closed as failed, next to the good one.
  if (names.lenient && actual && typeof actual === 'object') actual = Object.fromEntries(Object.entries(actual).map(([f, v]) => [f, Array.isArray(v) ? v.filter((x) => x?.status !== 'failed') : v]));
  if (!k.calls[step.call]?.shared || !actual || typeof actual !== 'object') return actual;
  const out = less(k, expected, actual, before);
  for (const f of k.calls[step.call].loose || []) if (f in out) out[f] = any; // it cannot be taken apart: see Session.mine
  return out;
}
function less(k, expected, actual, before) {
  const out = { ...actual };
  for (const [f, e] of Object.entries(expected || {})) {
    if (e && typeof e === 'object' && !Array.isArray(e) && actual[f] && typeof actual[f] === 'object' && !Array.isArray(actual[f])) out[f] = less(k, e, actual[f], before?.[f]);
    else if (Array.isArray(e) && Array.isArray(actual[f])) { const key = rowKey(e[0]); const old = new Set((before?.[f] || []).map(key)); out[f] = actual[f].filter((x) => !old.has(key(x))); }
    else if (typeof e === 'number' && !k.counted?.has(f) && Number.isInteger(actual[f]) && Number.isInteger(before?.[f])) out[f] = actual[f] - before[f];
  }
  return out;
}

// Fields of a shared answer that taking away what was there before does not isolate: a percentage, an average, the largest one, a
// total per day. The model tells which: what it shows with another story beside, less that other story, is not what it shows alone.
export function looseFields(k, alone, beside, twin) {
  const got = less(k, alone, beside, twin);
  return Object.keys(alone || {}).filter((f) => JSON.stringify(got[f]) !== JSON.stringify(alone[f]));
}
// Everything that the checks have made so far, as one state: the lists of one story after those of the others.
const rename = (v, n) => (isSymbol(v) ? (v === any ? v : `${v.slice(0, -1)}~${n}»`) : Array.isArray(v) ? v.map((x) => rename(x, n)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([f, x]) => [isSymbol(f) ? rename(f, n) : f, rename(x, n)])) : v);
export function together(a, b) {
  if (!a) return b;
  const out = {};
  for (const f of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const [x, y] = [a[f], b[f]];
    out[f] = f === '$peers' ? y.map((p, i) => ({ s: together(x[i].s, p.s), ab: { ...x[i].ab, ...p.ab }, ba: { ...x[i].ba, ...p.ba }, off: x[i].off || p.off })) : Array.isArray(x) && Array.isArray(y) ? [...x, ...y] : x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x) && !Array.isArray(y) ? { ...x, ...y } : y ?? x;
  }
  return out;
}

// The things that these calls name: what the service shows about them is asked first.
const idsOf = (...steps) => steps.flatMap((s) => namesIn(s.args));

// Between the moment for which the rules are asked and the moment at which the service reads its clock, some time goes by. Is the
// answer the same at both? A class that starts in 12 hours to the second is on time at one and late at the other. What only
// hangs from the clock, such as the time at which something was made, does not count as a difference.
const alike = (a, b, by) => {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'number') return a > 1e9 && (b - a === by || b - a === by / 1000);
  if (typeof a === 'string' && typeof b === 'string') return isTime(a) && isTime(b) && Math.abs(Date.parse(b) - Date.parse(a) - by) < 1001;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const f = Object.keys(a);
  return f.length === Object.keys(b).length && f.every((x) => alike(a[x], b[x], by));
};
const sameAt = (a, b, by) => a.kind === b.kind && alike(a.value, b.value, by) && alike(a.state, b.state, by);
function steady(k, state, step, now, by = 15000) { return sameAt(exec(k, state, step, now), exec(k, state, step, now + by), by); }

export class Session {
  constructor(k, link) { this.k = k; this.link = link; this.names = newNames({ counted: k.counted, [Symbol.iterator]: () => [][Symbol.iterator]() }); this.log = []; this.before = new Map(); this.state = emptyState(k); this.idems = []; this.touched = new Set(); this.now = k.now ?? Date.now(); this.far = Boolean(k.window?.far); }
  fail(what) { throw new Wrong(`${this.log.map((l, i) => `${i + 1}. ${l}`).join('\n')}\n=> ${what}`); }

  // Who shows what was there before the story? The admin, if the admin may ask. Some lists are of everybody only for the staff, such as
  // the orders in the kitchen, and the admin may not see them: then it is a person with that role from outside the story. For a
  // role that sees only its own things there is nothing to take away.
  outsider(p, state) {
    const c = this.k.calls[p.call];
    if (!c?.shared) return null;
    if (c.who.includes('admin')) return 'admin';
    const role = state.$actors.find((x) => x.id === p.me)?.role;
    return c.sharedBy?.has(role) ? role : null;
  }
  seenBefore(p, state) { const by = this.outsider(p, state); return by ? this.before.get(beforeKey(p, by)) : undefined; }
  // The first story that needs such a person brings one in, with a call of its own.
  async outsiders(steps) {
    const wanted = new Set(this.k.reads.filter((c) => c.shared && !c.who.includes('admin')).flatMap((c) => [...(c.sharedBy || [])]).filter((role) => !this.link.outsiders.has(role)));
    if (!wanted.size || this.alone) return;
    let had = 0;
    for (const [i, x] of play(this.k, steps.map((st) => ({ step: st.step, probes: [] })), this.now).entries()) {
      const made = (x.a.kind === 'ok' ? x.state.$actors : []).slice(had); had = Math.max(had, x.state?.$actors.length || 0);
      const role = made[0]?.role;
      if (made.length !== 1 || !wanted.has(role) || steps[i].step.me !== 'admin') continue;
      const [{ step }] = renamed(this.k, [{ step: steps[i].step, probes: [] }], rng(this.link.outsiders.size + 1)).steps;
      const other = new Session(this.k, this.link);
      const { a } = await other.step(step).catch((e) => { if (e instanceof Wrong || e === SKIP) return {}; throw e; });
      const who = a?.state?.$actors.at(-1);
      if (!who) continue;
      this.link.outsiders.set(role, { me: who.id, names: other.names }); wanted.delete(role); other.end();
    }
  }
  // The totals before the story, for the reads that it will ask.
  async baseline(probes, steps = []) {
    if (this.alone) return;
    await this.outsiders(steps);
    const by = (p) => (this.k.calls[p.call].who.includes('admin') ? ['admin'] : [...(this.k.calls[p.call].sharedBy || [])].filter((role) => this.link.outsiders.has(role)));
    const reads = new Map(probes.filter((p) => this.k.calls[p.call].shared && !namesIn(p.args).length).flatMap((p) => by(p).map((role) => [beforeKey(p, role), { p, role }])).filter(([key]) => !this.before.has(key)));
    const ask = async () => { for (const [key, { p, role }] of reads) { const { me, names } = role === 'admin' ? { me: 'admin', names: this.names } : this.link.outsiders.get(role); const r = await this.link.send(...this.link.request({ ...p, me }, names, { me })); if (r.open) this.before.delete(key); else this.before.set(key, r.json); } return JSON.stringify([...reads.keys()].map((key) => this.before.get(key))); };
    if (!reads.size) return;
    // A service may still be at work on the last check, so the totals count only once they stand still.
    let last = await ask();
    for (const until = Date.now() + 3000; !this.link.hurry && Date.now() < until;) { await sleep(120); const now = await ask(); if (now === last) break; last = now; }
  }
  // The part of an answer that belongs to this story. A field that cannot be taken apart is compared whole, with everything that the
  // checks made before; and only if the answer from before the story shows that all of that is known.
  mine(step, a, actual, names, state) {
    const before = this.seenBefore(step, state);
    const out = own(this.k, step, a.value, actual, before, names);
    const { loose, shared } = this.k.calls[step.call] || {};
    if (!shared || !loose?.size || !before || this.alone || this.link.lost || !actual || typeof actual !== 'object') return out;
    const past = this.link.world || emptyState(this.k);
    const was = exec(this.k, past, { ...step, me: 'admin' }, this.now);
    const plain = (v) => JSON.stringify(v, (_, x) => (isSymbol(x) ? undefined : x));
    // The fields that can be taken apart tell if all of it is known; the others may be what the service gets wrong.
    const sure = was.kind === 'ok' ? Object.entries(was.value).filter(([f]) => !loose.has(f)) : [];
    if (was.kind !== 'ok' || (sure.length ? sure : Object.entries(was.value)).some(([f, v]) => (Array.isArray(v) ? v.length !== before[f]?.length : v === any || !isSymbol(v) && plain(v) !== plain(before[f])))) return out;
    const all = exec(this.k, together(past, state), { ...step, me: 'admin' }, this.now);
    if (all.kind !== 'ok') return out;
    for (const f of loose) if (f in out && f in all.value && !namesIn(all.value[f]).length) { const bad = compare(all.value[f], actual[f], newNames(names), `"${f}" (with everything made before)`); out[f] = bad ? new Whole(bad) : any; }
    return out;
  }
  // This story is over: what it made is there for those that come after.
  end() { if (this.sent) this.link.lost = true; this.link.stories = (this.link.stories || 0) + 1; this.link.world = together(this.link.world, rename(this.state, this.link.stories)); }
  learn(step, a) {
    if (a.kind === 'ok') for (const p of a.state?.$actors || []) if (p.key) this.names.keysOf.set(p.id, p.key);
  }
  // A value that the service chose and has not told yet, such as the code of a card: look for the read that shows it.
  async ready(...steps) {
    for (const name of new Set(steps.flatMap((s) => namesIn([s.me, s.args])).filter((v) => v !== any && !this.names.has(v)))) {
      const shows = probesOf(this.k, this.state, this.now, rng(11), 9999, true).filter((p) => { const a = exec(this.k, this.state, p, this.now); return a.kind === 'ok' && !namesIn(p.args).includes(name) && JSON.stringify(a.value).includes(name); });
      if (shows.length) await this.look([shows[0]], { patience: 3000, shared: true });
    }
  }
  // One call, checked against the rules.
  async step(step, { now = this.now, idem = randomUUID() } = {}) {
    let a = exec(this.k, this.state, step, now);
    if (a.kind === 'unsure' || a.kind === 'broken') throw SKIP; // the clock moved into a case that the brief does not say
    const eventId = `evt_${randomUUID().slice(0, 13)}`;
    await this.ready(step);
    this.log.push(this.link.say(step, this.names));
    this.sent = true; // until the answer is understood, nobody knows what the service holds
    const r = await this.link.send(...this.link.request(step, this.names, { idem, eventId }));
    this.log[this.log.length - 1] += ` -> ${r.status}`;
    a = this.either(step, a, r, now);
    this.state = a.state; this.sent = false;
    if (step.call !== '$event') for (const c of this.state.$charges) if (!a.charged?.includes(c.order) && namesIn(step.args).includes(c.order)) this.touched.add(c.order);
    if (a.kind === 'ok') { this.learn(step, a); if (step.call !== '$event' && this.k.calls[step.call].idempotent) this.idems.push({ step, idem, a, first: r }); if (step.call === '$event') this.idems.push({ step, eventId, a, first: r }); }
    return { a, r };
  }
  // The rules at the moment of the plan, or at the moment of the answer when they say something else by then.
  either(step, a, r, now) {
    const late = Date.now(); const b = exec(this.k, this.state, step, late);
    if (sameAt(a, b, late - now)) { this.judge(step, a, r); return a; }
    const fits = [a, b].map((x) => {
      if (x.kind === 'unsure' || x.kind === 'broken') return { x, unknown: true };
      const names = newNames(this.names);
      try { this.judge(step, x, r, names); return { x, names }; } catch (e) { if (!(e instanceof Wrong)) throw e; return { x, e }; }
    });
    const good_ = fits.filter((f) => !f.e);
    if (!good_.length) throw fits[0].e;
    if (good_.length === 2 || good_[0].unknown) throw SKIP; // nobody can tell on which side it fell
    const { names, x } = good_[0];
    for (const [n, v] of names) this.names.set(n, v);
    this.names.past = names.past;
    return x;
  }
  judge(step, a, r, names = this.names) {
    if (r.open) throw SKIP;
    if (r.status === 0) this.fail(`the service must answer: ${r.text}`);
    if (r.status >= 500) this.fail(`an internal error, ${r.status} ${short(r.text)}`);
    if (a.kind === 'refused') {
      if (!refused(r) && !(a.again && good(r))) this.fail(`the call must be refused with a 4xx (rule: ${a.why || 'refused'}), but the service accepted it: ${r.status} ${short(r.text)}`);
    } else if (a.kind === 'ok') {
      if (this.big && refused(r)) { this.sent = false; throw TOO_BIG; }
      if (step.call === '$event') { if (!good(r)) this.fail(`a well signed event with the right amount must be accepted, got ${r.status} ${short(r.text)}`); return; }
      const want = this.k.calls[step.call].status;
      if (r.status !== want) this.fail(`expected ${want}, got ${r.status} ${short(r.text)}`);
      const bad = compare(a.value, this.mine(step, a, r.json, names, a.state || this.state), names);
      if (bad) this.fail(`${bad}. Full answer: ${short(r.text)}`);
    }
  }
  // Reads what the service shows and compares it with the state. Waits a little: some services do part of the work after the answer.
  async look(probes, { state = this.state, why = '', patience = 1500 } = {}) {
    if (this.link.hurry) patience = 0;
    for (const p of probes) {
      if (namesIn(p.args).some((v) => !this.names.has(v))) { const st = this.state; this.state = state; await this.ready(p); this.state = st; }
      const until = Date.now() + patience;
      for (;;) {
        const bad = await this.peek(p, state, this.names);
        if (!bad) break;
        if (Date.now() > until) { this.log.push(`${this.link.say(p, this.names)}`); this.fail(`${why}${bad}`); }
        await sleep(150);
      }
    }
  }
  async peek(p, state, names) {
    const bad = await this.peekAt(p, state, names, this.now);
    const late = Date.now();
    return bad && !sameAt(exec(this.k, state, p, this.now), exec(this.k, state, p, late), late - this.now) ? this.peekAt(p, state, names, late) : bad;
  }
  async peekAt(p, state, names, now) {
    if (this.far && elsewhere(p, now)) return null;
    if (this.outsider(p, state) && !namesIn(p.args).length && !this.seenBefore(p, state)) return null; // nobody read it before the story
    const a = exec(this.k, state, p, now);
    if (a.kind === 'unsure' || a.kind === 'broken') return null;
    const r = await this.link.send(...this.link.request(p, names));
    if (r.open) return null;
    if (r.status === 0 || r.status >= 500) return `${r.status} ${short(r.text)}`;
    if (a.kind === 'refused') return refused(r) ? null : `must be refused with a 4xx (rule: ${a.why}), got ${r.status} ${short(r.text)}`;
    if (!good(r)) return `expected 200, got ${r.status} ${short(r.text)}`;
    const bad = compare(a.value, this.mine(p, a, r.json, names, state), names);
    return bad && `${bad}. Full answer: ${short(r.text)}`;
  }
  // Same key again: same thing, nothing new.
  async repeats() {
    for (const { step, idem, eventId, a, first } of this.idems.splice(0)) {
      const what = eventId ? 'the same event again' : 'the same call again, with the same Idempotency-Key';
      this.log.push(`${this.link.say(step, this.names)} (${what})`);
      const r = await this.link.send(...this.link.request(step, this.names, { idem, eventId }));
      this.log[this.log.length - 1] += ` -> ${r.status}`;
      if (!good(r)) this.fail(`${what} must get the first answer, got ${r.status} ${short(r.text)}`);
      if (!eventId && a.value?.id && String(r.json?.id) !== String(first.json?.id)) this.fail(`${what} must give the same id ${short(first.json?.id)}, got ${short(r.text)}`);
      if (eventId) continue;
      const f = Object.entries(this.k.calls[step.call].bodyFields).find(([, t]) => t.type === 'int' || t.type === 'text');
      if (!f) continue;
      const other = f[1].type === 'text' ? 'another text' : step.args[f[0]] + (f[1].max !== null && step.args[f[0]] >= f[1].max ? -1 : 1);
      const r2 = await this.link.send(...this.link.request(step, this.names, { idem, change: { [f[0]]: other } }));
      this.log.push(`the same Idempotency-Key with another "${f[0]}" -> ${r2.status}`);
      if (!refused(r2) && !(good(r2) && String(r2.json?.id) === String(first.json?.id))) this.fail(`one key is one operation: expected a 4xx or the first answer, got ${r2.status} ${short(r2.text)}`);
    }
  }
  async charges({ patience = 10000 } = {}) {
    if (!this.link.psp) return;
    for (const c of this.state.$charges) {
      const until = Date.now() + (this.touched.has(c.order) ? 500 : patience);
      let list;
      while (!(list = await this.link.psp.chargesFor(this.names.get(c.order))).length && Date.now() < until) await sleep(100);
      const id = this.names.get(c.order);
      if (!list.length && this.touched.has(c.order)) continue; // cancelled, for example, before the service asked for the charge
      if (list.length !== 1) this.fail(`the payment provider must have exactly 1 charge with order_id ${id}, it has ${list.length}`);
      if (list[0].amount_minor !== c.amount) this.fail(`the charge of ${id} must be of ${c.amount}, it is of ${short(list[0].amount_minor)}`);
      if (list[0].idempotency_key !== String(id)) this.fail(`the charge of ${id} must carry the header Idempotency-Key: ${id}, it had ${short(list[0].idempotency_key)}`);
    }
  }
  async run(steps, opts = {}) {
    await this.baseline(steps.flatMap((s) => s.probes).concat(opts.probes || [], this.k.reads.filter((c) => c.shared && !Object.keys(c.fields).length).map((c) => ({ call: c.name, me: 'admin', args: {} }))), steps);
    for (const st of steps) {
      if (st.step.call === '$event') await this.charges();
      await this.step(st.step);
      if (!opts.quick) await this.look(st.probes);
    }
  }
}

// A repeated call answered with 200 must show what was stored the first time, not what the second one asked for.
const staysAs = (k, step, stored, json, names) => Object.keys(k.calls[step.call]?.bodyFields || {}).every((f) => {
  const shown = Object.entries(stored || {}).find(([, x]) => x === step.args[f] || (f in (stored || {})));
  return !shown || Object.entries(json || {}).every(([g, x]) => !(g in stored) || stored[g] === any || isSymbol(stored[g]) || compare(stored[g], x, names) === null);
});

// ---- the checks ----
export async function story(k, link, plan) {
  const s = renew(k, plan);
  const t = new Session(k, link);
  t.big = s.big;
  try {
    await t.run(s.steps);
    await t.charges();
    await t.repeats();
    await t.look(s.steps.at(-1).probes, { why: 'after the repeated calls: ' });
    await t.charges();
  } catch (e) { if (e !== TOO_BIG) throw e; } finally { t.end(); } // also when it fails: what it made is still there when it is tried again
}

export async function race(k, link, rc, { rounds = 6, crowd: many = 12, seed = 5 } = {}) {
  for (let round = 0; round < rounds; round++) await raceOnce(k, link, rc, seed + round);
  // Several of these at once: a busy service shows the gaps that a quiet one hides. Lists and totals of everybody are left out.
  await Promise.all(Array.from({ length: many }, (_, i) => raceOnce(k, link, rc, seed + 50 + i, true)));
}
async function raceOnce(k, link, plan, seed, alone = false) {
  const rc = renew(k, plan);
  {
    const t = new Session(k, link);
    t.alone = t.names.alone = alone;
    const now = t.now;
    const start = play(k, rc.prefix, now).at(-1)?.state || emptyState(k);
    if (k.planned && plot(k, rc, now) !== plot(k, plan, k.planned)) throw SKIP; // it is too late for this one, and no other time does
    if (rc.batch.some((step) => exec(k, start, step, now).kind === 'unsure' || !steady(k, start, step, now))) throw SKIP; // the clock moved into a case that the brief does not say
    // Any order of the calls ends in a state; the reads that show the difference are asked before too.
    const ends = orders(k, start, rc.batch.map((step) => ({ step })), now).filter((e) => !e.open);
    const probes = probesOf(k, (ends[0] || { state: start }).state, now, rng(seed), 14, false, idsOf(...rc.batch));
    await t.run(rc.prefix, { quick: true, probes });
    await t.charges();
    await t.ready(...rc.batch);
    t.log.push(`at the same moment: ${rc.batch.map((b) => t.link.say(b, t.names)).join('  ||  ')}`);
    const rs = await Promise.all(rc.batch.map((b) => link.send(...link.request(b, t.names))));
    t.log.push(`answers: ${rs.map((r) => r.status).join(', ')}`);
    for (const r of rs) if (!good(r) && !refused(r)) t.fail(`every call must be answered, those that lose with a 4xx: got ${r.status} ${short(r.text)}`);
    const won = rc.batch.map((step, i) => ({ step, answer: rs[i] })).filter((w) => good(w.answer));
    if (!won.length) t.fail('at least one of them had to work: each one is fine alone');
    if (!rc.conflict && won.length < rc.batch.length) t.fail(`all of them fit, but ${rc.batch.length - won.length} did not work: ${short(rs.find((r) => !good(r)).text)}`);
    const fits = (w, a, names) => { const n = newNames(names || t.names); if (w.step.call === '$event' || a.kind === 'ignored') return n; if (a.again) return staysAs(k, w.step, a.again.value, w.answer.json, n) ? n : null; if (a.kind !== 'ok') return null; return compare(a.value, own(k, w.step, a.value, w.answer.json, null, n), n) ? null : n; };
    // Numbered ids tell the order in which the service took them, so that order is tried first.
    const id = (w) => Number(w.answer.json?.id);
    if (won.every((w) => Number.isFinite(id(w)))) won.sort((a, b) => id(a) - id(b));
    let ways = orders(k, start, won, now, fits);
    // Too many orders to try them all: then the order of a list proves nothing.
    const list = (v) => Boolean(v) && typeof v === 'object' && (Array.isArray(v) ? v.length > 1 : Object.values(v).some(list));
    const asked = ways.length < 200 ? probes : probes.filter((p) => !list(exec(k, ways[0].state, p, now).value));
    if (ways.some((w) => w.open)) return;
    if (!ways.length) t.fail(`${won.length} of them worked, and no order of those calls, one after another, gives these answers: ${won.map((w) => short(w.answer.text, 160)).join('  ||  ')}. The service checks the rule and writes in two steps, so calls at the same time pass the check together`);
    // The state must be the one that some order leaves.
    let last;
    const until = Date.now() + (link.hurry ? 0 : 2500);
    for (;;) {
      last = null;
      let ok = false;
      for (const w of ways) {
        let bad = null;
        for (const p of asked) { bad = await t.peek(p, w.state, w.carry || t.names); if (bad) { last = `${link.say(p, w.carry || t.names)}: ${bad}`; break; } }
        if (!bad) { ok = true; t.state = w.state; if (w.carry) { w.carry.keysOf = t.names.keysOf; t.names = w.carry; } break; }
      }
      if (ok) break;
      if (Date.now() > until) t.fail(`what the service shows afterwards does not match any order of the calls that worked. ${last}`);
      await sleep(200);
    }
    await t.charges();
  }
}

// A key that was used once, sent many times at once: one thing is made.
export async function doubleClick(k, link, prefix_, step_, { rounds = 3 } = {}) {
  for (let i = 0; i < rounds; i++) {
    const { prefix, step } = renew(k, { prefix: prefix_, step: step_ });
    const t = new Session(k, link);
    const now = t.now;
    const start = play(k, prefix, now).at(-1)?.state || t.state;
    const a = exec(k, start, step, now);
    if (a.kind === 'unsure' || !steady(k, start, step, now)) throw SKIP;
    const probes = probesOf(k, a.state, now, rng(9 + i), 14, false, [...idsOf(step), a.value?.id]);
    await t.run(prefix, { quick: true, probes });
    await t.charges();
    await t.ready(step);
    const idem = randomUUID(); const eventId = `evt_${randomUUID().slice(0, 13)}`;
    t.log.push(`6 times at the same moment, with the same ${step.call === '$event' ? 'event id' : 'Idempotency-Key'}: ${link.say(step, t.names)}`);
    const rs = await Promise.all(Array.from({ length: 6 }, () => link.send(...link.request(step, t.names, { idem, eventId }))));
    t.log.push(`answers: ${rs.map((r) => r.status).join(', ')}`);
    for (const r of rs) if (!good(r) && !refused(r)) t.fail(`got ${r.status} ${short(r.text)}`);
    const won = rs.filter(good);
    if (!won.length) t.fail('one of them had to work');
    if (step.call !== '$event') {
      if (new Set(won.map((r) => String(r.json?.id))).size > 1) t.fail(`all must give the same id, got ${[...new Set(won.map((r) => String(r.json?.id)))].join(', ')}`);
      const bad = compare(a.value, own(k, step, a.value, won[0].json, null, t.names), t.names);
      if (bad) t.fail(bad);
    }
    t.state = a.state;
    await t.look(probes, { why: 'they must count once: ' });
    await t.charges();
  }
}

// One key used by two different people, or for two different things: the second never gets the thing of the first.
export async function sharedKey(k, link, ...plan) {
  const [prefix, first, second] = renew(k, plan);
  const t = new Session(k, link);
  const idem = randomUUID();
  await t.run(prefix, { quick: true });
  await t.step(first, { idem });
  const mine = [...t.names.values()].at(-1);
  await t.ready(second);
  const a = exec(k, t.state, second, t.now);
  if (a.kind === 'unsure' || !steady(k, t.state, second, t.now)) throw SKIP;
  const r = await link.send(...link.request(second, t.names, { idem }));
  t.log.push(`${link.say(second, t.names)} with the Idempotency-Key of the call before -> ${r.status}`);
  if (r.status === 0 || r.status >= 500) t.fail(`got ${r.status} ${short(r.text)}`);
  if (good(r)) {
    if (a.kind !== 'ok') t.fail(`the call must be refused (rule: ${a.why}), got ${r.status} ${short(r.text)}`);
    const bad = compare(a.value, own(k, second, a.value, r.json, null, t.names), t.names);
    if (bad) t.fail(`it is another call, so it needs a refusal or its own answer, not the one of the first (${short(mine)}): ${bad}`);
    t.state = a.state;
  }
  await t.look(probesOf(k, t.state, t.now, rng(7), 10));
}

// A long list is complete: nothing is cut at 50 or 100.
export async function longList(k, link, ...plan) {
  const [prefix, steps, probes] = renew(k, plan);
  const t = new Session(k, link);
  await t.run(prefix, { quick: true, probes });
  const a = steps.map((step) => { const x = exec(k, t.state, step, t.now); t.state = x.state; return x; });
  for (let i = 0; i < steps.length; i += 10) {
    const rs = await Promise.all(steps.slice(i, i + 10).map((s) => link.send(...link.request(s, t.names))));
    for (const [j, r] of rs.entries()) { const bad = good(r) ? compare({ id: a[i + j].value.id }, r.json, t.names) : `${r.status} ${short(r.text)}`; if (bad) t.fail(`call ${i + j + 1} of ${steps.length} like this one, ${link.say(steps[i + j], t.names)}: ${bad}`); }
  }
  t.log = [`${steps.length} calls like ${link.say(steps[0], t.names)}`];
  for (const p of probes) {
    const want = exec(k, t.state, p, t.now).value;
    const r = await link.send(...link.request(p, t.names));
    const got = own(k, p, want, r.json, t.seenBefore(p, t.state), t.names);
    for (const [f, list] of Object.entries(want)) if (Array.isArray(list) && list.length > 50 && got?.[f]?.length !== list.length) t.fail(`${link.say(p, t.names)}: "${f}" must have the ${list.length} of them, it has ${got?.[f]?.length}`);
  }
}

// Who may call: without a key, with an invented one, and with the key of each role that may not.
export async function access(k, link, ...plan) {
  const [prefix, step] = renew(k, plan);
  const t = new Session(k, link);
  await t.run(prefix, { quick: true });
  await t.ready(step);
  const call = k.calls[step.call];
  const cases = [['no key', null], ['an invented key', 'not-a-key-0000']];
  for (const role of new Set(['admin', ...t.state.$actors.map((a) => a.role)])) {
    if (call.who.includes(role)) continue;
    if (role !== 'admin' ? othersAccept(k, t.state, { ...step, me: t.state.$actors.find((a) => a.role === role).id }, t.now) : othersAccept(k, t.state, { ...step, me: 'admin' }, t.now)) continue;
    cases.push([`the key of ${role === 'admin' ? 'the admin' : `a ${role}`}`, role === 'admin' ? link.adminKey : t.names.get(t.names.keysOf.get(t.state.$actors.find((a) => a.role === role).id))]);
  }
  for (const [what, key] of cases) {
    const r = await link.send(...link.request(step, t.names, { key }));
    t.log.push(`${call.method} ${call.path} with ${what} -> ${r.status}`);
    if (!refused(r)) t.fail(`only ${call.who.join(' and ')} may do it: expected a 4xx, got ${r.status} ${short(r.text)}`);
  }
  await t.look(probesOf(k, t.state, t.now, rng(3), 8), { why: 'after the refused calls: ' });
}

// Every field with every bad value. Reports all the wrong answers together.
// A list that may be empty and did not come: a service that took it, took it as empty.
const asEmpty = (t, v) => ((t.type === 'many' || t.type === 'rows') && t.min === 0 && (v === undefined || v === null) ? [] : t.type === 'rows' && Array.isArray(v) ? v.map((row) => (row && typeof row === 'object' && !Array.isArray(row) ? { ...row, ...Object.fromEntries(Object.entries(t.fields).filter(([, x]) => x.type === 'many' && !x.optional).map(([g, x]) => [g, asEmpty(x, row[g])])) } : row)) : v);
export async function badInput(k, link, ...plan) {
  const [prefix, step] = renew(k, plan);
  const t = new Session(k, link);
  const probes = probesOf(k, play(k, prefix, t.now).at(-1)?.state || t.state, t.now, rng(4), 10, false, idsOf(step));
  await t.run(prefix, { quick: true, probes });
  await t.ready(step);
  const call = k.calls[step.call];
  const wrong = [];
  let changed = false;
  let count = 0;
  const jobs = Object.entries(call.fields).flatMap(([f, type]) => badValues(type, step.args[f]).filter(({ v }) => !((call.inPath.includes(f)) && (v === undefined || v === null || v === '' || typeof v === 'object'))).map((b) => ({ f, ...b })));
  // A time a little later than the good one: a rule such as "on the hour" also counts the seconds. The contract says if it is refused.
  for (const [f, type] of Object.entries(call.bodyFields)) if (type.type === 'time' && !Number.isNaN(Date.parse(step.args[f]))) for (const ms of [1000, 30_000, 60_000]) {
    const v = isoTime(Date.parse(step.args[f]) + ms);
    if (exec(k, t.state, { ...step, args: { ...step.args, [f]: v } }, t.now).kind === 'refused') jobs.push({ f, v, sure: true });
  }
  const queries = Object.keys(call.queryFields);
  for (const { f, v, sure, what } of jobs) {
    const text = queries.includes(f) || call.inPath.includes(f);
    if (text && call.fields[f].type === 'int' && typeof v === 'string' && /^\d+$/.test(v)) continue; // in a URL every number is text
    const [m, p, o] = link.request(step, t.names, { change: { [f]: v } });
    if (text && v === undefined) { /* the parameter is left out */ }
    const r = await link.send(m, p, o);
    const told = what ? `${what} "${f}"` : `"${f}" = ${v === undefined ? 'missing' : short(v, 60)}`;
    if (r.status >= 500 || r.status === 0) wrong.push(`${told} -> ${r.status}`);
    else if (good(r)) {
      changed = true;
      if (sure && !othersAccept(k, t.state, { ...step, args: { ...step.args, [f]: v } }, t.now)) wrong.push(`${told} -> ${r.status} (accepted)`);
      else {
        const a = exec(k, t.state, { ...step, tag: `${step.tag}x${++count}`, args: { ...step.args, [f]: String(v).includes('\u0000') ? any : asEmpty(call.fields[f], v) } }, t.now); // a service may take the NUL away
        if (a.kind === 'ok') { t.state = a.state; changed = false; }
        if (a.kind === 'ok' && !call.read) { const bad = compare(a.value, own(k, step, a.value, r.json, null, t.names), t.names); if (bad && !String(v).includes('\u0000')) wrong.push(`${told} -> accepted, but ${bad}`); }
      }
    }
  }
  if (Object.keys(call.bodyFields).length) {
    for (const raw of ['{"a":', 'null', '[]', '"text"', '']) {
      const [m, p, o] = link.request(step, t.names);
      const r = await link.send(m, p, { ...o, body: undefined, raw });
      if (!refused(r)) wrong.push(`the body ${raw || '(empty)'} -> ${r.status}`);
    }
  }
  t.log.push(`${call.method} ${call.path} with bad values`);
  if (wrong.length) t.fail(`${wrong.length} bad requests were not refused with a 4xx, or broke the service: ${wrong.slice(0, 12).join('; ')}`);
  if (!changed) await t.look(probes, { why: 'the refused calls must leave nothing behind: ' });
}

// A call that was signed a day ago may be a copy that somebody keeps sending. Few briefs say how old it can be, so this is advice.
export async function oldEvent(k, link, ...plan) {
  const [prefix, step] = renew(k, plan);
  const t = new Session(k, link);
  await t.run(prefix, { quick: true });
  await t.charges();
  const r = await link.send(...link.request(step, t.names, { sig: { ts: Math.floor(Date.now() / 1000) - 86400 } }));
  t.log.push(`${link.say(step, t.names)} signed a day ago -> ${r.status}`);
  if (!refused(r)) t.fail('the brief does not say how old a signed call can be, and this one was accepted. A limit of some minutes stops copied calls');
}

// The signature of the provider, and events that must change nothing.
export async function forgedEvents(k, link, ...plan) {
  const [prefix, step] = renew(k, plan);
  const t = new Session(k, link);
  const probes = probesOf(k, play(k, prefix, t.now).at(-1).state, t.now, rng(6), 10, false, idsOf(step));
  await t.run(prefix, { quick: true, probes });
  await t.charges();
  const cases = [['no signature', { sig: { none: true } }], ['a signature made with another secret', { sig: { secret: 'other' } }], ['a signature of another length', { sig: { short: true } }], ['a body changed after signing', { sig: { alter: true } }]];
  for (const [what, o] of cases) {
    const r = await link.send(...link.request(step, t.names, o));
    t.log.push(`${link.say(step, t.names)} with ${what} -> ${r.status}`);
    if (!refused(r)) t.fail(`expected a 4xx, got ${r.status} ${short(r.text)}`);
    await t.look(probes, { why: `an event with ${what} must change nothing: `, patience: 0 });
  }
  for (const raw of ['{"id":', 'null', '[]']) {
    const [m, p] = link.request(step, t.names);
    const ts = String(Math.floor(Date.now() / 1000));
    const r = await link.send(m, p, { raw, headers: { 'X-Timestamp': ts, 'X-Signature': `sha256=${createHmac('sha256', link.webhookSecret).update(`${ts}.${raw}`).digest('hex')}` } });
    if (r.status === 0 || r.status >= 500) { t.log.push(`a signed event with the body ${raw} -> ${r.status}`); t.fail('must not break the service'); }
  }
  for (const [what, change] of [['an order that does not exist', { order_id: 'nobody' }], ['an order that does not exist', { order_id: 999999999 }], ['an unknown type', { type: 'charge.dancing' }], ['a wrong amount', { amount_minor: step.args.amount_minor + 1 }], ['no amount', { amount_minor: undefined }], ['an amount in text', { amount_minor: 'abc' }]]) {
    const r = await link.send(...link.request(step, t.names, { change }));
    t.log.push(`a signed event with ${what} -> ${r.status}`);
    if (r.status === 0 || r.status >= 500) t.fail(`expected an answer that is not an internal error, got ${r.status} ${short(r.text)}`);
    await sleep(100);
    // With a wrong amount a service may also take the payment as failed. What it can never do is take it as good.
    const failed = change.amount_minor !== undefined || 'amount_minor' in change ? exec(k, t.state, { ...step, args: { ...step.args, type: 'charge.failed' } }, t.now) : null;
    if (failed?.kind === 'ok' && probes.some((p) => JSON.stringify(exec(k, failed.state, p, t.now).value) !== JSON.stringify(exec(k, t.state, p, t.now).value))) { let closed = true; for (const p of probes) if (await t.peek(p, failed.state, t.names)) { closed = false; break; } if (closed) return; }
    await t.look(probes, { why: `a signed event with ${what} must change nothing: `, patience: 0 });
  }
}

// The provider fails for a moment. Whatever the service answers, in the end each thing that is alive has one charge, or it is closed as failed.
export async function outage(k, link, prefix_, step_, mode, { patience = link.hurry ? 3000 : 45000 } = {}) {
  const [prefix, step] = renew(k, [prefix_, step_]);
  const t = new Session(k, link);
  const now = t.now;
  const start = play(k, prefix, now).at(-1)?.state || t.state;
  const a = exec(k, start, step, now);
  const probes = probesOf(k, a.state, now, rng(8), 14, false, [...idsOf(step), a.value?.id]);
  await t.run(prefix, { quick: true, probes });
  await t.charges();
  await t.ready(step);
  const idem = randomUUID();
  let r;
  const what = { 503: 'answers 503', drop: 'cuts the connection', lost: 'makes the charge, but its answer is lost' }[mode];
  await link.psp.mode(mode);
  try { t.log.push(`the payment provider ${what}`); r = await link.send(...link.request(step, t.names, { idem })); t.log.push(`${link.say(step, t.names)} -> ${r.status}`); await sleep(200); } finally { await link.psp.mode('up'); }
  t.log.push('the payment provider works again');
  if (r.status === 0) t.fail('the service must answer');
  if (!good(r)) {
    t.names.lenient = true;
    r = await link.send(...link.request(step, t.names, { idem }));
    t.log.push(`the same call again, same key -> ${r.status}`);
    if (!good(r) || r.json?.status === 'failed') { r = await link.send(...link.request(step, t.names)); t.log.push(`a new call -> ${r.status}`); }
    if (!good(r)) t.fail(`the customer was refused while the provider was down, and still cannot do it now: ${r.status} ${short(r.text)}`);
  }
  // Closed as failed is also a sound end.
  const event = { tag: 0, call: '$event', me: 'provider', args: { type: 'charge.failed', order_id: a.charged[0], amount_minor: a.state.$charges.at(-1).amount } };
  const closed = exec(k, a.state, event, now);
  const names = newNames(t.names);
  const bad = compare({ id: a.value.id }, r.json, t.names);
  if (bad) t.fail(bad);
  names.set(a.value.id, r.json.id);
  const until = Date.now() + patience;
  for (;;) {
    const list = await link.psp.chargesFor(r.json.id);
    if (list.length > 1) t.fail(`the provider has ${list.length} charges for ${r.json.id}: the customer pays twice. Repeat the call to the provider with the same Idempotency-Key`);
    if (closed.kind === 'ok') { let shut = true; for (const p of probes) if (await t.peek(p, closed.state, t.names)) { shut = false; break; } if (shut) return; }
    if (list.length) break;
    if (Date.now() > until) t.fail(`${patience / 1000} s after the provider came back nobody has asked it for the charge of ${r.json.id}, and it is not closed either: it waits for ever`);
    await sleep(500);
  }
  t.state = a.state;
  await t.charges();
  await t.look(probes, { why: 'after the provider came back: ' });
}

// A case that the brief leaves open. Any answer is fine, but the service must not break, and a call that it refuses changes nothing.
export async function openCase(k, link, x) {
  const [prefix, step] = renew(k, [x.prefix, x.step]);
  const t = new Session(k, link);
  const read = k.calls[step.call]?.read;
  const start = prefix.length ? play(k, prefix, t.now).at(-1).state : t.state;
  if (exec(k, start, step, t.now).kind !== 'unsure') return;
  const probes = read ? [] : probesOf(k, start, t.now, rng(9), 12, false, idsOf(step));
  await t.run(prefix, { quick: true, probes });
  await t.ready(step);
  const r = await link.send(...link.request(step, t.names));
  t.log.push(`${link.say(step, t.names)} -> ${r.status}`);
  if (r.status === 0 || r.status >= 500) t.fail(`the brief does not say how this ends (${x.why}), but the service must not break: ${r.status} ${short(r.text)}`);
  if (step.call !== '$event' && refused(r)) await t.look(probes, { why: 'the call was refused, so nothing changes: ' });
}

// A thing that ends while the provider is down must not be charged when the provider comes back: the customer would pay for nothing.
// A second one that stays alive shows when the service has asked again for its charges.
export async function endedInOutage(k, link, x, { patience = link.hurry ? 3000 : 45000 } = {}) {
  const make = () => { const [prefix, first, end] = renew(k, [x.prefix, x.first, x.end]); return Object.assign(new Session(k, link), { prefix, first, end }); };
  const [t, other] = [make(), make()];
  for (const s of [t, other]) { await s.run(s.prefix, { quick: true }); await s.charges(); await s.ready(s.first); }
  const ids = [];
  await link.psp.mode('503');
  try {
    t.log.push('the payment provider answers 503');
    for (const s of [t, other]) {
      const r = await link.send(...link.request(s.first, s.names));
      s.log.push(`${link.say(s.first, s.names)} -> ${r.status}`);
      if (!good(r) || r.json?.status === 'failed') return; // refused or closed: there is nothing to end
      const a = exec(k, s.state, s.first, s.now);
      if (compare({ id: a.value.id }, r.json, s.names)) return; // the stories tell this better
      s.names.set(a.value.id, r.json.id); ids.push(r.json.id);
    }
    const r = await link.send(...link.request(t.end, t.names));
    t.log.push(`${link.say(t.end, t.names)} -> ${r.status}`);
    if (!good(r)) return;
    await sleep(1000); // what was on its way has arrived, and has failed
  } finally { await link.psp.mode('up'); }
  t.log.push(`the payment provider works again, and the service asks for the charge of ${ids[1]}, which is alive`);
  for (const until = Date.now() + patience; !(await link.psp.chargesFor(ids[1])).length;) { if (Date.now() > until) return; await sleep(250); }
  await sleep(1500);
  if ((await link.psp.chargesFor(ids[0])).length) t.fail(`the service asked the provider for the charge of ${ids[0]} after it had ended: the customer pays for nothing`);
}

// Many people at once, each with their own things: everybody is attended.
export async function crowd(k, link, prefix, step, { n = 30 } = {}) {
  const all = Array.from({ length: n }, () => { const [p, s] = renew(k, [prefix, step]); const t = new Session(k, link); t.alone = t.names.alone = true; return Object.assign(t, { prefix: p, last: s }); });
  for (let i = 0; i < n; i += 10) await Promise.all(all.slice(i, i + 10).map(async (t) => { await t.run(t.prefix, { quick: true }); await t.ready(t.last); }));
  const a = exec(k, all[0].state, all[0].last, all[0].now);
  if (a.kind === 'unsure' || !steady(k, all[0].state, all[0].last, all[0].now)) throw SKIP;
  const rs = await Promise.all(all.map((t) => link.send(...link.request(t.last, t.names))));
  const t = all[0];
  t.log = [`${n} times at the same moment, each with other people and things: ${link.say(step, t.names)}`];
  const bad = rs.filter((r) => !good(r));
  if (a.kind === 'ok' && bad.length) t.fail(`all of them fit, but ${bad.length} did not work, for example ${bad[0].status} ${short(bad[0].text)}`);
  if (a.kind === 'ok' && !bad.length) for (const [f, v] of Object.entries(a.value || {})) if (k.counted?.has(f) && counter(v)) {
    const got = rs.map((r) => counter(r.json?.[f])); if (got.some((x) => !x)) continue;
    for (const kind of new Set(got.map((x) => x.before))) {
      const ns = got.filter((x) => x.before === kind).map((x) => x.n).sort((p, q) => p - q);
      if (ns.some((x, i) => i && x !== ns[i - 1] + 1)) t.fail(`"${f}" must go up one by one, without gaps or repeats, got ${ns.map((x) => kind + x).join(', ')}`);
    }
  }
}
