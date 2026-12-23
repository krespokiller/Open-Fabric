// Rentals, held-out set. A sound service in memory; the flags d-* plant a defect and the flags v-* change to another sound design.
// SECRET: nobody who writes a gauge or a check library may see this file, its flag names or judge.mjs. Share only counts.
import http from 'node:http';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFlags } from '../../planted/flags.mjs';

export const defects = [
  // units and calendar
  ['d-noclean'], ['d-cleanonlyafter'], ['d-sumoverlap'], ['d-calto'], ['d-earlyhold'], ['d-latefree'], ['d-calneg'], ['d-failholds'],
  // days
  ['d-past'], ['d-ahead'], ['d-days29'], ['d-oneday'], ['d-feb30'], ['d-backwards'],
  // price and limit
  ['d-weekflat'], ['d-bulkround'], ['d-bulkdeposit'], ['d-chargeprice'], ['d-limitedge'], ['d-limitreserved'], ['d-limitclosed'],
  // cancelling and handing out
  ['d-cancel48h'], ['d-halffloor'], ['d-canceldep'], ['d-adminhalf'], ['d-refundpending'], ['d-cancelout'], ['d-cancelagain'],
  ['d-handany'], ['d-handpending'],
  // returns
  ['d-lategrace'], ['d-lateround'], ['d-latenocap'], ['d-damagelast'], ['d-refundneg'], ['d-refundearly'], ['d-overreturn'],
  ['d-returnbefore'], ['d-returnfuture'], ['d-negdamage'],
  // report
  ['d-reportto'], ['d-reportcancel'], ['d-reportheld'], ['d-reportpartial'], ['d-reportstring'],
  // two calls at the same moment, and repeated calls
  ['d-raceunits'], ['d-racelimit'], ['d-raceidem'], ['d-racereturn'], ['d-returnlost'], ['d-racehook'], ['d-racehand'],
  ['d-noidem'], ['d-noidemreturn'], ['d-idemglobal'],
  // who may do what
  ['d-readany'], ['d-returncust'], ['d-reportopen'], ['d-nokey'], ['d-listall'],
  // bad input, lists and shapes
  ['d-fracunits'], ['d-nounits'], ['d-json500'], ['d-dupemail'], ['d-listcut'], ['d-listorder'], ['d-datets'],
  // payment events
  ['d-nosig'], ['d-siglen'], ['d-hookamount'], ['d-anytype'], ['d-hookreset'], ['d-latefail'], ['d-latesuccess'], ['d-revive'],
  // payment provider
  ['d-noretry'], ['d-ghost'], ['d-noidemcharge'], ['d-chargecancelled'],
];
export const sound = [
  ['v-codes'], ['v-uuid'], ['v-extra'], ['v-strorder'], ['v-slowretry'], ['v-idemoriginal'], ['v-idemsnapshot'], ['v-asynccharge'],
  ['v-refusedown'], ['v-refusekeep'], ['v-laterefund'], ['v-asynchook'], ['v-maxprice'], ['v-loose'], ['v-replay200'], ['v-againok'],
  ['v-strict'], ['v-inflight'],
];
export const invisible = [];

const DAY = 86400e3, LIVE = ['pending', 'reserved', 'handed_out'];
const dayText = (ms) => new Date(ms).toISOString().slice(0, 10);
const today = () => Math.floor(Date.now() / DAY) * DAY;
const tick = () => new Promise((r) => setTimeout(r, 2 + Math.random() * 4));
const sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
class E extends Error { constructor(s, m) { super(m || 'refused'); this.s = s; } }

export async function start({ port = 0, adminKey, webhookSecret: secret, pspUrl, flags = [] }) {
  const set = readFlags(flags, defects, sound, invisible), on = (x) => set.has(x);
  const tools = [], customers = [], rentals = [], idem = new Map(), events = new Set();
  let n = 0;
  const nid = () => (on('v-uuid') ? randomUUID() : ++n);
  const bad = on('v-codes') ? 422 : 400, conflict = on('v-codes') ? 400 : 409, forbidden = on('v-codes') ? 404 : 403;
  const clean = on('d-noclean') ? 0 : DAY;

  // One lock for every change, as a transaction would be. A defect can take it away from one operation.
  let tail = Promise.resolve();
  const lock = (f, without) => {
    if (without) return f();
    const p = tail.then(f);
    tail = p.catch(() => {});
    return p;
  };

  const showDay = (ms) => (on('d-datets') ? new Date(ms).toISOString() : dayText(ms));
  const outTool = (t) => ({ id: t.id, name: t.name, daily_price_minor: t.price, deposit_minor: t.deposit, units: t.units });
  const out = (r) => ({
    id: r.id, tool_id: r.tool.id, units: r.units, from: showDay(r.from), to: showDay(r.to), status: r.status, price_minor: r.price, deposit_minor: r.deposit,
    units_out: r.out, late_fee_minor: r.late, damage_minor: r.damage, refund_minor: r.refund,
    ...(on('v-extra') ? { customer_id: r.cid, total_minor: r.price + r.deposit, created_at: r.created, links: { self: `/rentals/${r.id}` } } : {}),
  });

  // Checks of the input
  const text = (v) => { if (typeof v !== 'string' || !v.trim() || v.length > 200 || v.includes('\0')) throw new E(bad, 'bad text'); return v; };
  const int = (v, min, max) => { if (!Number.isSafeInteger(v) || v < min || v > max) throw new E(bad, 'bad number'); return v; };
  const day = (v) => {
    const m = typeof v === 'string' && /^(\d{4})-(\d\d)-(\d\d)$/.exec(v);
    if (!m) throw new E(bad, 'bad day');
    const ms = Date.UTC(+m[1], m[2] - 1, +m[3]);
    if (!on('d-feb30') && (Number.isNaN(ms) || dayText(ms) !== v)) throw new E(bad, 'bad day');
    return ms;
  };
  const only = (body, names) => { if (on('v-strict') && Object.keys(body).some((k) => !names.includes(k))) throw new E(bad, 'unknown field'); };
  const keyOf = (req) => { const k = req.headers['idempotency-key']; if (on('v-strict') && !k) throw new E(bad, 'no Idempotency-Key'); return k; };

  // Units
  function taken(tool, d) {
    let used = 0;
    for (const r of rentals) {
      if (r.tool !== tool || d < r.from) continue;
      const holds = LIVE.includes(r.status) || (on('d-failholds') && r.status === 'failed');
      if (holds && d <= r.to + clean) used += r.units - sum(r.backs, (b) => b.units);
      for (const b of r.backs) if (d <= (on('d-earlyhold') ? Math.max(b.on, r.to) : on('d-latefree') ? Math.min(b.on, r.to) : b.on) + clean) used += b.units;
    }
    return used;
  }
  function fits(tool, units, from, to) {
    const last = to + (on('d-cleanonlyafter') ? 0 : clean);
    if (on('d-sumoverlap')) {
      const l = rentals.filter((r) => r.tool === tool && LIVE.includes(r.status) && r.from <= last && r.to + clean >= from);
      return sum(l, (r) => r.units) + units <= tool.units;
    }
    for (let d = from; d <= last; d += DAY) if (taken(tool, d) + units > tool.units) return false;
    return true;
  }
  function priceOf(tool, units, days) {
    const left = days % 7;
    const one = (Math.floor(days / 7) * 5 + (on('d-weekflat') ? left : Math.min(left, 5))) * tool.price;
    const all = one * units;
    const off = units < 3 ? 0 : on('d-bulkround') ? Math.round(all / 10) : Math.floor(all / 10);
    return all - off;
  }

  // Payment provider
  async function charge(r) {
    try {
      const res = await fetch(`${pspUrl}/charges`, {
        method: 'POST', signal: AbortSignal.timeout(5000),
        headers: { 'Content-Type': 'application/json', ...(on('d-noidemcharge') ? {} : { 'Idempotency-Key': String(r.id) }) },
        body: JSON.stringify({ order_id: on('v-strorder') ? String(r.id) : r.id, amount_minor: r.price + (on('d-chargeprice') ? 0 : r.deposit) }),
      });
      await res.text();
      if (res.ok) r.charged = true;
      return res.ok;
    } catch { return false; }
  }
  const retry = on('d-noretry') ? null : setInterval(async () => {
    for (const r of rentals) {
      if (r.charged || r.sending || !(r.status === 'pending' || (on('d-chargecancelled') && r.status === 'cancelled'))) continue;
      r.sending = true;
      await charge(r);
      r.sending = false;
    }
  }, on('v-slowretry') ? 8000 : 500);

  // Repeated calls: the same key and body get the answer of the first call.
  function remembered(k, sig) {
    const e = idem.get(k);
    if (e && e.sig !== sig && !on('v-idemoriginal')) throw new E(on('v-codes') ? 409 : 422, 'key used for another call');
    return e;
  }

  async function rent(c, body, key) {
    const k = `rent|${on('d-idemglobal') ? '' : c.id}|${key}`, sig = JSON.stringify([body.tool_id, body.units, body.from, body.to]);
    const known = key && !on('d-noidem') && remembered(k, sig);
    if (known) {
      if (on('v-inflight') && !known.settled) throw new E(409, 'still working on the first call');
      if (!(await known.done)) throw new E(502, 'payment provider down');
      if (on('v-refusekeep') && known.r.status === 'pending' && !known.r.charged) throw new E(503, 'payment provider down');
      return { replay: true, answer: on('v-idemsnapshot') ? known.first : out(known.r) };
    }
    if (on('d-raceidem')) await tick();
    let settle;
    const entry = { sig, settled: false, done: new Promise((r) => { settle = (v) => { entry.settled = true; r(v); }; }) };
    const again = Symbol('again');
    const r = await lock(async () => {
      if (key && !on('d-noidem') && !on('d-raceidem') && idem.has(k)) return again;
      only(body, ['tool_id', 'units', 'from', 'to']);
      if (typeof body.tool_id !== 'string' && typeof body.tool_id !== 'number') throw new E(bad, 'bad tool_id');
      const units = on('d-fracunits') && Number(body.units) > 0 ? Number(body.units) : on('d-nounits') && Number.isInteger(body.units) ? body.units : int(body.units, 1, 1e6);
      const from = day(body.from), to = day(body.to), days = (to - from) / DAY + 1;
      if (!on('d-backwards') && days < 1) throw new E(bad, 'to is before from');
      if (days > (on('d-days29') ? 29 : 28) || (on('d-oneday') && days === 1)) throw new E(bad, 'too long');
      if (!on('d-past') && from < today()) throw new E(bad, 'from is in the past');
      if (from > today() + (on('d-ahead') ? 181 : 180) * DAY) throw new E(bad, 'too far ahead');
      const tool = tools.find((t) => String(t.id) === String(body.tool_id));
      if (!tool) throw new E(404, 'no such tool');
      const deposit = on('d-bulkdeposit') && units >= 3 ? tool.deposit * units - Math.floor(tool.deposit * units / 10) : tool.deposit * units;
      const counted = rentals.filter((x) => x.cid === c.id && (on('d-limitclosed') ? x.status !== 'failed' : on('d-limitreserved') ? ['reserved', 'handed_out'].includes(x.status) : LIVE.includes(x.status)));
      const total = sum(counted, (x) => x.deposit) + deposit;
      if (total > 150000 || (on('d-limitedge') && total === 150000)) throw new E(conflict, 'too much in deposits');
      if (on('d-racelimit')) await tick();
      if (!fits(tool, units, from, to)) throw new E(conflict, 'not enough free units');
      if (on('d-raceunits')) await tick();
      const x = {
        id: nid(), tool, cid: c.id, units, from, to, status: 'pending', price: priceOf(tool, units, days), deposit, out: 0, late: 0, damage: 0, refund: 0,
        backs: [], paid: false, kept: 0, charged: false, sending: true, created: new Date().toISOString(),
      };
      rentals.push(x);
      Object.assign(entry, { r: x, first: out(x) });
      if (key) idem.set(k, entry);
      return x;
    }, on('d-racelimit') || on('d-raceunits') || on('d-raceidem'));
    if (r === again) return rent(c, body, key);
    if (on('v-asynccharge')) { r.sending = false; settle(true); return { answer: out(r) }; }
    const good = await charge(r);
    r.sending = false;
    if (!good && (on('v-refusedown') || on('d-ghost'))) {
      r.charged = true; // nobody asks again
      if (on('v-refusedown')) r.status = 'failed';
      idem.delete(k);
      settle(false);
      throw new E(502, 'payment provider down');
    }
    settle(true);
    if (!good && on('v-refusekeep')) throw new E(503, 'payment provider down'); // it is kept, and the charge is asked again
    return { answer: out(r) };
  }

  function cancel(r, w) {
    return lock(async () => {
      const was = r.status;
      if (on('v-againok') && was === 'cancelled') return out(r);
      if (!['pending', 'reserved'].includes(was) && !(on('d-cancelout') && was === 'handed_out') && !(on('d-cancelagain') && was === 'cancelled')) throw new E(conflict, `it is ${was}`);
      if (on('d-racehand')) await tick();
      if (r.paid || on('d-refundpending')) {
        const early = on('d-cancel48h') ? r.from - Date.now() >= 2 * DAY : r.from - today() >= 2 * DAY;
        const whole = early || (w.admin && !on('d-adminhalf'));
        const half = on('d-halffloor') ? Math.floor : Math.ceil;
        r.refund = whole ? r.price + r.deposit : on('d-canceldep') ? half((r.price + r.deposit) / 2) : half(r.price / 2) + r.deposit;
        r.kept = r.price + r.deposit - r.refund;
      }
      r.status = 'cancelled';
      r.out = 0;
      return out(r);
    }, on('d-racehand') || on('d-racehook'));
  }

  function handOut(r) {
    return lock(async () => {
      if (on('v-againok') && r.status === 'handed_out') return out(r);
      if (r.status !== 'reserved' && !(on('d-handpending') && r.status === 'pending')) throw new E(conflict, `it is ${r.status}`);
      if (!on('d-handany') && today() < r.from - DAY) throw new E(conflict, 'too early');
      if (on('d-racehand')) await tick();
      r.status = 'handed_out';
      r.out = r.units;
      return out(r);
    }, on('d-racehand'));
  }

  function comeBack(r, body, key) {
    const k = `return|${r.id}|${key}`, sig = JSON.stringify([body.units, body.returned_on, body.damage_minor]);
    return lock(async () => {
      const known = key && !on('d-noidemreturn') && remembered(k, sig);
      if (known) return on('v-idemsnapshot') ? known.first : out(r);
      only(body, ['units', 'returned_on', 'damage_minor']);
      const units = int(body.units, 1, 1e6), back = day(body.returned_on), damage = int(body.damage_minor, on('d-negdamage') ? -1e10 : 0, 1e10);
      if (r.status !== 'handed_out' && !(on('d-overreturn') && r.status === 'returned')) throw new E(conflict, `it is ${r.status}`);
      if (units > r.out && !on('d-overreturn')) throw new E(conflict, 'more than the customer has');
      if (back < r.from && !on('d-returnbefore')) throw new E(bad, 'before from');
      if (on('d-returnfuture') && back > today()) throw new E(bad, 'in the future');
      const before = { out: r.out, late: r.late, damage: r.damage };
      if (on('d-racereturn') || on('d-returnlost')) await tick();
      if (on('d-returnlost') && units > r.out) throw new E(conflict, 'more than the customer has');
      const lateDays = Math.max(0, (back - r.to) / DAY - (on('d-lategrace') ? 1 : 0));
      let fee = on('d-lateround') ? Math.ceil(r.tool.price * 1.5 * lateDays) : Math.ceil(r.tool.price * 3 / 2) * lateDays;
      if (!on('d-latenocap')) fee = Math.min(fee, r.tool.deposit);
      const base = on('d-returnlost') ? before : r;
      r.out = Math.max(on('d-racereturn') ? -1e9 : 0, base.out - units);
      r.late = base.late + fee * units;
      r.damage = (on('d-damagelast') ? 0 : base.damage) + damage;
      r.backs.push({ units, on: back });
      if (r.out <= 0) r.status = 'returned';
      if (r.out <= 0 || on('d-refundearly')) r.refund = Math.max(on('d-refundneg') ? -1e12 : 0, r.deposit - r.late - r.damage);
      if (key) idem.set(k, { sig, first: out(r) });
      return out(r);
    }, on('d-racereturn') || on('d-returnlost'));
  }

  async function hook(req, raw) {
    const ts = req.headers['x-timestamp'], sig = req.headers['x-signature'];
    const denied = on('v-codes') ? 403 : 401;
    if (!on('d-nosig')) {
      if (!ts || !sig) throw new E(denied, 'not signed');
      const got = Buffer.from(sig), want = Buffer.from(`sha256=${createHmac('sha256', secret).update(`${ts}.${raw}`).digest('hex')}`);
      if ((!on('d-siglen') && got.length !== want.length) || !timingSafeEqual(got, want)) throw new E(denied, 'bad signature');
    }
    let e;
    try { e = JSON.parse(raw); } catch { throw new E(bad, 'bad JSON'); }
    if (!isObject(e)) throw new E(bad, 'bad event');
    const apply = async () => {
      if (events.has(e.id) && !on('d-hookreset')) return;
      const r = rentals.find((x) => String(x.id) === String(e.order_id));
      if (!r) { if (on('v-codes')) return; throw new E(404, 'no such rental'); }
      if (e.type !== 'charge.succeeded' && e.type !== 'charge.failed' && !on('d-anytype')) return;
      if (!on('d-hookamount') && e.amount_minor !== r.price + r.deposit) { if (on('v-codes')) return; throw new E(bad, 'wrong amount'); }
      const was = r.status, good = e.type !== 'charge.failed';
      if (on('d-racehook')) await tick();
      events.add(e.id);
      if (was === 'pending' || (on('d-latefail') && !good) || (on('d-latesuccess') && good && was === 'cancelled') || (on('d-revive') && good && was === 'failed') || (on('d-hookreset') && good && was === 'handed_out')) {
        r.status = good ? 'reserved' : 'failed';
        if (good) r.paid = true;
        return;
      }
      if ((on('v-laterefund') || on('v-refusedown')) && good && !r.paid) { r.paid = true; r.refund = r.price + r.deposit; r.kept = 0; }
    };
    if (on('v-asynchook')) { lock(async () => { await tick(); await tick(); await apply().catch(() => {}); }); return; }
    await lock(apply, on('d-racehook'));
  }

  function report(u) {
    const from = day(u.searchParams.get('from')), to = day(u.searchParams.get('to'));
    if (from > to && !on('v-loose')) throw new E(bad, 'to is before from');
    const paid = rentals.filter((r) => r.paid && r.from >= from && (on('d-reportto') ? r.from < to : r.from <= to));
    const kept = paid.filter((r) => ['reserved', 'handed_out', 'returned'].includes(r.status));
    const back = on('d-reportpartial') ? kept.filter((r) => r.status === 'returned') : kept;
    const held = kept.filter((r) => r.status !== 'returned' || on('d-reportheld'));
    const show = on('d-reportstring') ? String : (v) => v;
    return {
      rentals: kept.length,
      income_minor: show(sum(kept, (r) => r.price) + (on('d-reportcancel') ? 0 : sum(paid.filter((r) => r.status === 'cancelled'), (r) => r.kept))),
      late_fees_minor: show(sum(back, (r) => r.late)), damage_minor: show(sum(back, (r) => r.damage)),
      deposits_held_minor: show(sum(held, (r) => r.deposit)),
    };
  }

  function who(req) {
    const m = /^Bearer (.+)$/i.exec(req.headers.authorization || '');
    if (!m && on('d-nokey') && req.method === 'GET') return { admin: true };
    if (!m) throw new E(401, 'no key');
    if (m[1] === adminKey) return { admin: true };
    const c = customers.find((x) => x.api_key === m[1]);
    if (!c) throw new E(401, 'unknown key');
    return { c };
  }

  async function handle(req, raw) {
    const u = new URL(req.url, 'http://x'), p = u.pathname, M = req.method;
    if (p === '/health') return [200, { ok: true }];
    if (M === 'POST' && p === '/webhooks/payments') { await hook(req, raw); return [200, {}]; }
    const w = who(req);
    const admin = () => { if (!w.admin) throw new E(forbidden, 'back office only'); };
    const customer = () => { if (!w.c) throw new E(forbidden === 404 ? 403 : forbidden, 'customers only'); return w.c; };
    const body = () => {
      let v;
      try { v = JSON.parse(raw); } catch (e) { throw on('d-json500') ? e : new E(bad, 'bad JSON'); }
      if (!isObject(v)) throw on('d-json500') ? new Error('not an object') : new E(bad, 'not an object');
      return v;
    };
    let m;
    if (p === '/tools' && M === 'POST') {
      admin();
      const b = body(), max = on('v-maxprice') ? 1e6 : 1e10;
      only(b, ['name', 'daily_price_minor', 'deposit_minor', 'units']);
      const t = { name: text(b.name), price: int(b.daily_price_minor, on('v-loose') ? 0 : 1, max), deposit: int(b.deposit_minor, 0, max), units: int(b.units, 1, on('v-maxprice') ? 1000 : 1e5) };
      t.id = nid();
      tools.push(t);
      return [201, outTool(t)];
    }
    if (p === '/tools' && M === 'GET') return [200, { tools: tools.map(outTool) }];
    if ((m = /^\/tools\/([^/]+)\/calendar$/.exec(p)) && M === 'GET') {
      const t = tools.find((x) => String(x.id) === decodeURIComponent(m[1]));
      if (!t) throw new E(404, 'no such tool');
      const from = day(u.searchParams.get('from')), to = day(u.searchParams.get('to')), days = [];
      if (to - from >= 92 * DAY || (from > to && !on('v-loose'))) throw new E(bad, 'bad range');
      for (let d = from; on('d-calto') ? d < to : d <= to; d += DAY) {
        const free = t.units - taken(t, d);
        days.push({ date: dayText(d), free_units: on('d-calneg') ? free : Math.max(0, free) });
      }
      return [200, { days }];
    }
    if (p === '/customers' && M === 'POST') {
      admin();
      const b = body();
      only(b, ['email', 'name']);
      const email = text(b.email), name = text(b.name);
      if (!/^[^@\s]+@[^@\s]+$/.test(email)) throw new E(bad, 'bad email');
      if (customers.some((c) => c.email === email) && !on('v-loose')) throw on('d-dupemail') ? new Error('duplicate key value') : new E(conflict, 'email in use');
      const c = { id: nid(), email, name, api_key: `k_${randomUUID()}` };
      customers.push(c);
      return [201, c];
    }
    if (p === '/rentals' && M === 'POST') {
      const c = customer(), { answer, replay } = await rent(c, body(), keyOf(req));
      return [replay && on('v-replay200') ? 200 : 201, answer];
    }
    if (p === '/rentals' && M === 'GET') {
      const c = customer(), l = rentals.filter((r) => r.cid === c.id || on('d-listall'));
      if (!on('d-listorder')) l.sort((a, b) => a.from - b.from);
      return [200, { rentals: (on('d-listcut') ? l.slice(0, 20) : l).map(out) }];
    }
    if ((m = /^\/rentals\/([^/]+)(?:\/(cancel|hand-out|return))?$/.exec(p)) && M === (m[2] ? 'POST' : 'GET')) {
      if (m[2] === 'hand-out' || (m[2] === 'return' && !on('d-returncust'))) admin();
      const r = rentals.find((x) => String(x.id) === decodeURIComponent(m[1]));
      if (!r) throw new E(404, 'no such rental');
      if (w.c && w.c.id !== r.cid && !(on('d-readany') && !m[2])) throw new E(forbidden, 'not yours');
      if (!m[2]) return [200, out(r)];
      if (m[2] === 'cancel') return [200, await cancel(r, w)];
      if (m[2] === 'hand-out') return [200, await handOut(r)];
      const b = body();
      return [200, await comeBack(r, b, keyOf(req))];
    }
    if (p === '/reports/rentals' && M === 'GET') { if (!on('d-reportopen')) admin(); return [200, report(u)]; }
    throw new E(404, 'not found');
  }

  const srv = http.createServer((req, res) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (d) => { raw += d; });
    req.on('end', async () => {
      let a;
      try { a = await handle(req, raw); } catch (e) { a = [e.s || (e instanceof URIError ? 400 : 500), { error: e.s ? e.message : 'internal' }]; }
      res.writeHead(a[0], { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(a[1]));
    });
  });
  await new Promise((r) => srv.listen(port, '127.0.0.1', r));
  return { port: srv.address().port, close: () => { clearInterval(retry); srv.closeAllConnections(); return new Promise((r) => srv.close(r)); } };
}
