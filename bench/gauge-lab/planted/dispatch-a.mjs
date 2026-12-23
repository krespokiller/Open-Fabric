// Deliveries, set A. A sound service in memory; the flags d.* plant a defect and the flags v.* change to another sound design.
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFlags } from './flags.mjs';

export const defects = [
  ['d.nostrict'], ['d.missingcash'], ['d.fraction'], ['d.negative'], ['d.epoch'], ['d.feb30'], ['d.emptytext'],
  ['d.nul'], ['d.cashtext'], ['d.missingfield'], ['d.latenow'], ['d.lateeq'], ['d.failedfee'], ['d.failedlatehalf'],
  ['d.floor'], ['d.plusone'], ['d.nohalf'], ['d.halfbase'], ['d.onlytaken'], ['d.cancelcounts'],
  ['d.failednotsettled'], ['d.failedcash'], ['d.badid'], ['d.unknown500'], ['d.globalkey'], ['d.mismatchnew'],
  ['d.replay409'], ['d.noauth'], ['d.noadmin'], ['d.admin500'], ['d.json500'], ['d.null500'], ['d.storebad'],
  ['d.nopast'], ['d.int32'], ['d.openall'], ['d.unsorted'], ['d.sortdesc'], ['d.limit100'], ['d.cancelpicked'],
  ['d.race.cancel'], ['d.steal'], ['d.limit4'], ['d.nocashlimit'], ['d.cashgt'], ['d.cashplus'], ['d.race.limit'],
  ['d.race.take'], ['d.takeresp'], ['d.otherpick'], ['d.race.pick'], ['d.pickcash'], ['d.otherfinish'],
  ['d.anyresult'], ['d.atdefault'], ['d.atbeforecreate'], ['d.skippick'], ['d.refinish'], ['d.race.finish'],
  ['d.atnow'], ['d.refee32'], ['d.otheraccount'], ['d.sumtext'], ['d.emptysettle'], ['d.mustmatch'], ['d.sum32'],
  ['d.race.settle'], ['d.race.settlemark'], ['d.diffsign'], ['d.carrydiff'], ['d.datedefault'], ['d.tz'], ['d.incl'],
  ['d.unsettledreport'], ['d.latefailed'], ['d.feesdelivered'], ['d.burst'], ['d.hang'], ['d.noidem.del'],
  ['d.noidem.set'], ['d.idemrace.del'], ['d.idemrace.set'],
];
export const sound = [
  ['v.uuid'], ['v.codes'], ['v.small'], ['v.stripnul'], ['v.ms'], ['v.offset'], ['v.extra'], ['v.busy'],
  ['v.replaymismatch'], ['v.replay200'], ['v.current'], ['v.private'], ['v.idemcancel'], ['v.nullcourier'],
  ['v.idemtap'], ['v.nofuture'], ['v.uuid', 'v.idemtap', 'v.replaymismatch', 'v.current', 'v.replay200'],
  ['v.codes', 'v.small', 'v.busy', 'v.nofuture', 'v.private'],
];
export const invisible = [];

export function start({ port = 0, adminKey, flags = [] }) {
  const F = readFlags(flags, defects, sound, invisible);
  const h = (n) => F.has(n);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const jitter = () => sleep(Math.random() * 3);
  const gap = async (n) => { if (h(n)) await sleep(Math.random() * 3); };
  const couriers = [], deliveries = [], setts = [], idem = new Map();
  let seq = 0;
  const newId = () => (h('v.uuid') ? randomUUID() : ++seq);
  class E extends Error { constructor(s) { super('e'); this.s = s; } }
  const no = (s) => { throw new E(h('v.codes') ? (s === 401 ? 403 : s === 409 ? 422 : s === 404 ? 400 : s) : s); };
  const int = (x, f, big = h('v.small') ? 2147483647 : 9007199254740991) => {
    if (h('d.nostrict') && typeof x === 'string' && x.trim() && !isNaN(x)) return Number(x);
    if (h('d.missingcash') && f === 'cash' && x == null) return 0;
    if (typeof x !== 'number' || (!Number.isInteger(x) && !h('d.fraction')) || (x < 0 && !h('d.negative')) || x > big) no(400); return x; };
  const TS = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)(\.\d+)?Z$/;
  const time = (x) => { if (typeof x !== 'string') { if (h('d.epoch') && typeof x === 'number') return x; no(400); } const m = TS.exec(x), t = Date.parse(x); if (isNaN(t)) no(400);
    if (!h('d.feb30') && (!m || new Date(t).toISOString().slice(0, 19) !== x.slice(0, 19))) no(400);
    return t; };
  const text = (x, max = h('v.small') ? 500 : 1e6) => { if (typeof x !== 'string' || (!x.trim() && !h('d.emptytext')) || x.length > max) no(400); if (x.includes('\0')) { if (h('d.nul')) throw new Error('nul'); if (h('v.stripnul')) return x.replaceAll('\0', ''); no(400); } return x; };
  const fmt = (t) => (t === null ? null : h('v.ms') ? new Date(t).toISOString() : h('v.offset') ? new Date(t).toISOString().slice(0, 19) + '+00:00' : new Date(t).toISOString().slice(0, 19) + 'Z');
  const out = (d) => { const o = { id: d.id, status: d.status, address: d.address, distance_m: d.distance, cash_minor: h('d.cashtext') ? String(d.cash) : d.cash, deliver_by: fmt(d.due), courier_id: d.courier, finished_at: fmt(d.at), fee_minor: d.fee }; if (h('v.extra')) o.created_at = 'x'; if (h('d.missingfield')) delete o.fee_minor; return o; };
  const isLate = (d) => (h('d.latenow') ? Date.now() > d.due : h('d.lateeq') ? d.at >= d.due : d.at > d.due);
  const fee = (d) => { if (d.status === 'failed' && !h('d.failedfee')) return h('d.failedlatehalf') && isLate(d) ? 100 : 200;
    const k = (d.distance - 3000) / 1000; let f = 400 + 60 * Math.max(0, h('d.floor') ? Math.floor(k) : h('d.plusone') ? Math.floor(k) + 1 : Math.ceil(k));
    if (isLate(d)) f = h('d.nohalf') ? f : h('d.halfbase') ? f - 200 : f / 2; return f; };
  const inHand = (c) => deliveries.filter((d) => d.courier === c.id && (d.status === 'taken' || (d.status === 'picked_up' && !h('d.onlytaken')) || (h('d.cancelcounts') && d.status === 'cancelled'))).length;
  const unset = (c) => deliveries.filter((d) => d.courier === c.id && (d.status === 'delivered' || (d.status === 'failed' && !h('d.failednotsettled'))) && !d.sett);
  const held = (ds) => ds.filter((d) => d.status === 'delivered' || h('d.failedcash')).reduce((a, d) => a + d.cash, 0);
  const fees = (ds) => ds.reduce((a, d) => a + d.fee, 0);
  const find = (l, x) => { if (h('d.badid') && !/^\d{1,15}$/.test(x)) throw new Error('cast'); return l.find((o) => String(o.id) === x) || (h('d.unknown500') ? (() => { throw new Error('x'); })() : no(404)); };
  // idempotency: key -> {fp, res, busy}
  async function once(scope, req, fp, f) {
    const k = req.headers['idempotency-key']; if (!k) return f();
    if (h(`d.noidem.${scope}`)) return f();
    const key = scope + '|' + (h('d.globalkey') ? '' : fp.scope) + '|' + k;
    const e = idem.get(key);
    if (e) { await (h('v.busy') && !e.done ? no(409) : e.p); if (e.done) { if (!h('v.replaymismatch') && fp.body !== e.body && !h('d.mismatchnew')) no(409); if (h('d.mismatchnew') && fp.body !== e.body) return f(); return h('v.replay200') ? [200, e.res[1]] : h('d.replay409') ? no(409) : [e.res[0], h('v.current') && scope === 'del' ? out(deliveries.find((d) => d.id === e.res[1].id)) : e.res[1]]; } }
    await gap(`d.idemrace.${scope}`);
    let done; const rec = { body: fp.body, done: false, p: new Promise((r) => { done = r; }) }; if (!h(`d.idemrace.${scope}`)) idem.set(key, rec);
    try { rec.res = await f(); rec.done = true; idem.set(key, rec); return rec.res; } catch (x) { idem.delete(key); throw x; } finally { done(); }
  }
  let pool = 10; const waiters = [];
  async function handle(req, body) {
    const u = new URL(req.url, 'http://x'), p = u.pathname.split('/').slice(1).map((s) => { try { return decodeURIComponent(s); } catch { return no(400); } }), M = req.method;
    if (u.pathname === '/health') return [200, { ok: true }];
    await jitter();
    const key = (req.headers.authorization || '').replace(/^Bearer ?/, '');
    const admin = key === adminKey; const me = couriers.find((c) => c.key === key);
    if (!admin && !me && !h('d.noauth')) no(401);
    const A = () => { if (!admin && !h('d.noadmin')) no(403); }; const C = () => { if (!me) { if (h('d.admin500')) throw new Error('null'); no(403); } };
    const json = () => { let j; try { j = JSON.parse(body); } catch { if (h('d.json500')) throw new Error('json'); no(400); } if (!j || typeof j !== 'object' || Array.isArray(j)) { if (h('d.null500')) throw new Error('n'); no(400); } return j; };
    if (M === 'POST' && u.pathname === '/couriers') { A(); const j = json(); const c = { id: newId(), name: text(j.name), phone: text(j.phone), key: randomUUID() }; couriers.push(c); return [201, { id: c.id, name: c.name, phone: c.phone, api_key: c.key }]; }
    if (M === 'POST' && u.pathname === '/deliveries') { A(); const j = json();
      const mk = async () => { await jitter(); const d = { id: newId(), status: 'open', address: '', distance: 0, cash: 0, due: 0, courier: null, at: null, fee: null };
        if (h('d.storebad')) { deliveries.push(d); }
        d.address = text(j.address); d.distance = int(j.distance_m); d.cash = int(j.cash_minor, 'cash'); d.due = time(j.deliver_by); if (h('d.nopast') && d.due < Date.now()) no(400);
        if (h('d.int32') && (d.cash > 2147483647 || d.distance > 2147483647)) throw new Error('range');
        if (!deliveries.includes(d)) deliveries.push(d); return [201, out(d)]; };
      return once('del', req, { scope: '', body }, mk); }
    if (M === 'GET' && u.pathname === '/deliveries/open') { let l = deliveries.filter((d) => d.status === 'open' || (h('d.openall') && d.status === 'taken')); if (!h('d.unsorted')) l.sort((a, b) => a.due - b.due); if (h('d.sortdesc')) l.reverse(); if (h('d.limit100')) l = l.slice(0, 100); return [200, { deliveries: l.map(out) }]; }
    if (p[0] === 'deliveries' && p.length === 2 && M === 'GET') { const d = find(deliveries, p[1]); if (h('v.private') && me && d.courier !== me.id) no(404); return [200, out(d)]; }
    if (p[0] === 'deliveries' && p.length === 3 && M === 'POST') {
      if (p[2] === 'cancel') { A(); const d = find(deliveries, p[1]); if (h('v.idemcancel') && d.status === 'cancelled') return [200, out(d)]; if (d.status !== 'open' && d.status !== 'taken' && !(h('d.cancelpicked') && d.status === 'picked_up')) no(409); await gap('d.race.cancel'); d.status = 'cancelled'; if (h('v.nullcourier')) d.courier = null; return [200, out(d)]; }
      C(); const d = find(deliveries, p[1]); const mine = d.courier === me.id;
      if (p[2] === 'take') { if (h('v.idemtap') && mine && d.status !== 'cancelled') return [200, out(d)];
        if (d.status !== 'open' && !(h('d.steal') && d.status === 'taken')) no(409);
        const n = inHand(me), cash = held(unset(me)); if (n >= (h('d.limit4') ? 4 : 3)) no(409); if (!h('d.nocashlimit') && (h('d.cashgt') ? cash > 30000 : h('d.cashplus') ? cash + d.cash >= 30000 : cash >= 30000)) no(409);
        if (h('d.race.limit')) { await sleep(Math.random() * 3); if (d.status !== 'open') no(409); }
        await gap('d.race.take'); await gap('d.race.cancel'); d.status = 'taken'; d.courier = me.id; if (h('d.takeresp')) return [200, { ...out(d), courier_id: null }]; return [200, out(d)]; }
      if (p[2] === 'pick-up') { if (!mine && !h('d.otherpick')) no(403); if (h('v.idemtap') && ['picked_up', 'delivered', 'failed'].includes(d.status)) return [200, out(d)]; if (d.status !== 'taken') no(409); await gap('d.race.pick'); if (h('d.pickcash') && held(unset(me)) >= 30000) no(409); d.status = 'picked_up'; return [200, out(d)]; }
      if (p[2] === 'finish') { const j = json(); if (!mine && !h('d.otherfinish')) no(403); if (!['delivered', 'failed'].includes(j.result) && !(h('d.anyresult') && typeof j.result === 'string')) no(400);
        const at = h('d.atdefault') && j.at == null ? Date.now() : time(j.at); if (h('d.atbeforecreate') && at < Date.now() - 3600000) no(400); if (h('v.nofuture') && at > Date.now()) no(400);
        if (h('v.idemtap') && ['delivered', 'failed'].includes(d.status)) return [200, out(d)];
        if (d.status !== 'picked_up' && !(h('d.skippick') && d.status === 'taken') && !(h('d.refinish') && ['delivered', 'failed'].includes(d.status))) no(409);
        await gap('d.race.finish'); d.status = j.result; d.at = h('d.atnow') ? Date.now() : at; d.fee = fee(d); if (h('d.refee32') && d.fee > 2147483647) throw new Error('range'); return [200, out(d)]; }
    }
    if (p[0] === 'couriers' && p[2] === 'account' && M === 'GET') { const c = find(couriers, p[1]); if (me && me !== c && !h('d.otheraccount')) no(403); const ds = unset(c); const cash = held(ds); return [200, { in_hand: inHand(c), cash_held_minor: h('d.sumtext') ? String(cash) : cash, fees_due_minor: fees(ds) }]; }
    if (p[0] === 'couriers' && p[2] === 'settlements' && M === 'POST') { A(); const c = find(couriers, p[1]); const j = json(); const counted = int(j.counted_minor);
      return once('set', req, { scope: String(c.id), body: h('d.globalkey') ? '' : body }, async () => { let ds = unset(c); if (!ds.length && !h('d.emptysettle')) no(409); if (h('d.mustmatch') && counted !== held(ds)) no(409); const e = held(ds), f = fees(ds), n = ds.length; if (h('d.sum32') && e > 2147483647) throw new Error('r');
        await gap('d.race.settle'); if (h('d.race.settlemark')) { await sleep(Math.random() * 6); if (!unset(c).length) no(409); ds = unset(c); }
        const s = { id: newId(), deliveries: n, expected_minor: e, counted_minor: counted, difference_minor: h('d.diffsign') ? e - counted : counted - e, fees_minor: f }; for (const d of ds) d.sett = s.id; setts.push(s); if (h('d.carrydiff') && counted < e) ds[0].sett = null; return [201, s]; }); }
    if (u.pathname === '/reports/day' && M === 'GET') { A(); const q = u.searchParams.get('date') || (h('d.datedefault') ? '2026-01-01' : ''); if (!/^\d{4}-\d\d-\d\d$/.test(q) || isNaN(Date.parse(q)) || (!h('d.feb30') && new Date(q).toISOString().slice(0, 10) !== q)) no(400);
      const s = Date.parse(q) + (h('d.tz') ? 3600000 : 0); const ds = deliveries.filter((d) => d.at !== null && (h('d.incl') ? d.at >= s && d.at <= s + 86400000 : d.at >= s && d.at < s + 86400000) && !(h('d.unsettledreport') && d.sett)); const ok = ds.filter((d) => d.status === 'delivered');
      return [200, { date: q, delivered: ok.length, late: (h('d.latefailed') ? ds : ok).filter((d) => d.at > d.due).length, failed: ds.length - ok.length, cash_minor: held(ds), fees_minor: fees(h('d.feesdelivered') ? ok : ds) }]; }
    no(404);
  }
  const hang = { n: 0 };
  const srv = http.createServer((req, res) => { const b = []; req.on('data', (x) => b.push(x)); req.on('end', async () => {
    let r; hang.n++;
    if (h('d.burst') && hang.n > 20) { hang.n--; res.writeHead(503); return res.end('{}'); }
    if (h('d.hang') && hang.n > 25) return; // never answers, never frees
    try { r = await handle(req, Buffer.concat(b).toString()); } catch (e) { r = [e instanceof E ? e.s : 500, { error: 'x' }]; }
    hang.n--; res.writeHead(r[0], { 'Content-Type': 'application/json' }); res.end(JSON.stringify(r[1])); }); });
  return new Promise((r) => srv.listen(port, '127.0.0.1', () => r({ port: srv.address().port, close: () => { srv.closeAllConnections(); return new Promise((d) => srv.close(d)); } })));
}
