// Deliveries, set B. A sound service in memory; a flag V:name changes to another sound design and any other flag plants a
// defect. The service takes one defect at a time.
// Set B: never show this file, or its flag names, to anyone who writes a gauge or the check library (see README.md).
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFlags } from './flags.mjs';

export const defects = [
  ['laxTime'], ['dropOffset'], ['floats'], ['negatives'], ['int32'], ['wrap32'], ['anyText'], ['nul500'], ['truncate'],
  ['failedHalf'], ['failedFull'], ['feeFloor'], ['feeExtraStep'], ['lateGte'], ['lateByTap'], ['noLate'],
  ['lateBaseOnly'], ['handTakenOnly'], ['cancelKeepsHand'], ['settleDeliveredOnly'], ['cashFailed'], ['id500'],
  ['bigid500'], ['keyLen500'], ['keyMixed'], ['noIdem'], ['noIdemDel'], ['noIdemSet'], ['keyBodyNew'], ['replay409'],
  ['keyRace'], ['noAdminCheck'], ['courierCancels'], ['adminTakes'], ['nullBody500'], ['phoneOptional'], ['mass'],
  ['pastRefused'], ['openShowsTaken'], ['unsorted'], ['page'], ['hidesPast'], ['retake'], ['four'], ['noLimit'],
  ['cashGt'], ['cashInHand'], ['noCashLimit'], ['takeRace'], ['limitRace'], ['cancelTakeRace'], ['othersPick'],
  ['pickAgain'], ['cancelRace'], ['othersFinish'], ['anyResult'], ['atOptional'], ['atRecent'], ['finishAgain'],
  ['finishTaken'], ['finishRace'], ['finishNow'], ['massFee'], ['cancelPicked'], ['othersAccount'], ['sumString'],
  ['emptySettle'], ['mustMatch'], ['diffSign'], ['settleRace'], ['settleLose'], ['settleLose2'], ['settleHand'],
  ['noDate500'], ['epochDay'], ['laxDate'], ['localDay'], ['reportUnsettled'], ['lateFailed'], ['reportCashAll'],
  ['reportFeesDelivered'], ['noAuthRead'], ['json500'], ['hang'],
];
export const sound = [
  ['V:uuid'], ['V:strid', 'V:millis', 'V:extra'], ['V:all400', 'V:hide'], ['V:422', 'V:replayAny', 'V:live'],
  ['V:idemTaps', 'V:cancelClears'], ['V:globalKey', 'V:needKey'], ['V:caps', 'V:noextra', 'V:future'],
  ['V:offset', 'V:strip'], ['V:busy'], ['V:today'], ['V:today', 'V:strip', 'V:offset', 'V:millis', 'V:uuid'],
];
export const invisible = [];

class E extends Error { constructor(s, m) { super(m); this.s = s; } }

export async function start({ port = 0, adminKey, flags = [] }) {
  const all = [...readFlags(flags, defects, sound, invisible)];
  const V = new Set(all.filter((f) => f.startsWith('V:')).map((f) => f.slice(2))), planted = all.filter((f) => !f.startsWith('V:'));
  if (planted.length > 1) throw new Error('this service takes one defect at a time');
  const D = planted[0] ?? '';
  const couriers = new Map(), dels = new Map(), setts = new Map(), idem = new Map();
  let seq = 0;
  const nid = () => (V.has('uuid') ? randomUUID() : V.has('strid') ? `d-${++seq}` : ++seq);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const busy = new Map();
  let lock = Promise.resolve();
  const mutex = (f) => { const p = lock.then(f); lock = p.catch(() => {}); return p; };
  const bad = (m = 'bad') => { throw new E(V.has('all400') ? 400 : V.has('422') ? 422 : 400, m); };
  const conflict = (m = 'conflict') => { throw new E(V.has('all400') ? 400 : V.has('422') ? 422 : 409, m); };
  const forbid = () => { throw new E(V.has('hide') ? 404 : 403, 'no'); };
  const missing = () => { throw new E(404, 'none'); };
  function time(s) {
    if (D === 'laxTime') { const t = Date.parse(s); if (isNaN(t)) bad(); return t; }
    if (typeof s !== 'string') bad();
    const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)(?:\.\d+)?(Z|[+-]\d\d:\d\d)$/.exec(s);
    if (!m) bad();
    if (m[7] !== 'Z' && !V.has('offset') && D !== 'dropOffset') bad();
    if (D === 'dropOffset') s = s.slice(0, 19) + 'Z';
    const u = new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
    if (u.getUTCMonth() !== m[2] - 1 || u.getUTCDate() !== +m[3] || +m[4] > 23 || +m[5] > 59 || +m[6] > 59) bad();
    const t = Date.parse(s); if (isNaN(t)) bad();
    return t;
  }
  const fmt = (t) => (t === null ? null : V.has('millis') ? new Date(t).toISOString() : new Date(t).toISOString().replace('.000', ''));
  function int(v, min = 0) {
    if (D === 'floats' && typeof v === 'number') return v;
    if (D === 'negatives' && Number.isSafeInteger(v)) return v;
    if (D === 'int32' && Number.isSafeInteger(v) && v > 2147483647) throw new Error('integer out of range');
    if (D === 'wrap32' && Number.isSafeInteger(v)) return v | 0;
    if (!Number.isSafeInteger(v) || v < min || (V.has('caps') && v > 2147483647)) bad();
    return v;
  }
  function text(v, max = V.has('caps') ? 255 : 1e9) {
    if (D === 'anyText') return String(v ?? '');
    if (typeof v !== 'string' || !v.trim() || v.length > max) bad();
    if (v.includes('\0')) { if (D === 'nul500') throw new Error('invalid byte sequence'); if (V.has('strip')) return v.replaceAll('\0', ''); bad(); }
    return D === 'truncate' ? v.slice(0, 255) : v;
  }
  const view = (d) => ({ id: d.id, status: d.status, address: d.address, distance_m: d.distance_m, cash_minor: d.cash_minor, deliver_by: fmt(d.deliver_by), courier_id: d.courier_id, finished_at: fmt(d.finished_at), fee_minor: d.fee_minor, ...(V.has('extra') ? { settlement_id: d.sid ?? null, links: {} } : {}) });
  function fee(d, result, at) {
    if (result === 'failed') return D === 'failedHalf' && at > d.deliver_by ? 100 : D === 'failedFull' ? 400 : 200;
    const over = Math.max(0, d.distance_m - 3000);
    let f = 400 + 60 * (D === 'feeFloor' ? Math.floor(over / 1000) : D === 'feeExtraStep' ? (over >= 0 && d.distance_m >= 3000 ? Math.floor(over / 1000) + 1 : 0) : Math.ceil(over / 1000));
    const late = D === 'lateGte' ? at >= d.deliver_by : D === 'lateByTap' ? Date.now() > d.deliver_by : at > d.deliver_by;
    if (late && D !== 'noLate') f = D === 'lateBaseOnly' ? f - 200 : f / 2;
    return f;
  }
  const mine = (c) => [...dels.values()].filter((d) => String(d.courier_id) === String(c.id));
  const hand = (c) => mine(c).filter((d) => d.status === 'taken' || (d.status === 'picked_up' && D !== 'handTakenOnly') || (D === 'cancelKeepsHand' && d.status === 'cancelled')).length;
  const due = (c) => mine(c).filter((d) => ['delivered', 'failed'].includes(d.status) && !d.sid && !(D === 'settleDeliveredOnly' && d.status === 'failed'));
  const cash = (l) => l.filter((d) => d.status === 'delivered' || D === 'cashFailed').reduce((a, d) => a + d.cash_minor, 0);
  const fees = (l) => l.reduce((a, d) => a + d.fee_minor, 0);
  function courierOf(id) { for (const c of couriers.values()) if (String(c.id) === id) return c; return missing(); }
  function delOf(id) {
    if (D === 'id500' && !/^\d+$/.test(id)) throw new Error('invalid input syntax for integer');
    if (D === 'bigid500' && /^\d{12,}$/.test(id)) throw new Error('out of range');
    for (const d of dels.values()) if (String(d.id) === id) return d; return missing();
  }
  // runs f under the idempotency key
  async function once(scope, key, body, f) {
    if (key === undefined) { if (V.has('needKey')) bad('key'); return f(); }
    if (D === 'keyLen500' && key.length > 255) throw new Error('value too long');
    if (V.has('caps') && key.length > 255) bad();
    const k = V.has('globalKey') || D === 'keyMixed' ? key : `${scope}:${key}`;
    const h = JSON.stringify(body) + (V.has('globalKey') ? scope : '');
    if (D === 'noIdem' || (D === 'noIdemDel' && scope === 'del') || (D === 'noIdemSet' && scope !== 'del')) return f();
    const was = idem.get(k);
    if (was) {
      if (D === 'keyBodyNew' && was.h !== h) return f();
      if (was.h !== h && D !== 'keyMixed' && !V.has('replayAny')) throw new E(V.has('422') || V.has('all400') ? 400 : 422, 'key reused');
      if (D === 'replay409') conflict();
      return was.r;
    }
    if (D === 'keyRace') await sleep(5);
    const r = await f();
    idem.set(k, { h, r }); return r;
  }
  // the route handlers. Races are planted by leaving the mutex and sleeping between the read and the write.
  let pool = 10; const waiting = [];
  const grab = () => new Promise((r) => { if (pool > 0) { pool--; r(); } else waiting.push(r); });
  const free = () => { const w = waiting.shift(); if (w) w(); else pool++; };
  async function route(req, url, who, body, raw) {
    const p = url.pathname.split('/').filter(Boolean).map((s) => { try { return decodeURIComponent(s); } catch { return bad(); } });
    const m = req.method, admin = () => { if (who !== 'admin' && D !== 'noAdminCheck' && !(D === 'courierCancels' && p[2] === 'cancel')) forbid(); }, courier = () => { if (who === 'admin') { if (D === 'adminTakes') return; forbid(); } };
    const obj = () => { if (D === 'nullBody500' && body === null) throw new Error('cannot read null'); if (!body || typeof body !== 'object' || Array.isArray(body)) bad(); };
    const key = req.headers['idempotency-key'];
    if (m === 'POST' && p.join('/') === 'couriers') {
      admin(); obj();
      const c = { id: nid(), name: text(body.name), phone: D === 'phoneOptional' ? body.phone ?? null : text(body.phone), api_key: randomUUID() };
      couriers.set(c.api_key, c); return [201, { ...c }];
    }
    if (m === 'POST' && p.join('/') === 'deliveries') {
      admin(); obj();
      const store = async () => {
        const d = { id: nid(), status: 'open', address: text(body.address), distance_m: int(body.distance_m, 1), cash_minor: int(body.cash_minor), deliver_by: time(body.deliver_by), courier_id: null, finished_at: null, fee_minor: null };
        if (D === 'mass') { for (const f of ['status', 'courier_id', 'fee_minor']) if (f in body) d[f] = body[f]; }
        if (D === 'pastRefused' && d.deliver_by < Date.now()) bad();
        if (V.has('noextra') && Object.keys(body).length > 4) bad();
        dels.set(d.id, d); return [201, view(d)];
      };
      let made = false;
      const r = await once('del', key, body, () => { made = true; return store(); });
      if (V.has('live') && !made) return [200, view(dels.get(r[1].id))];
      return r;
    }
    if (m === 'GET' && p.join('/') === 'deliveries/open') {
      let l = [...dels.values()].filter((d) => d.status === 'open' || (D === 'openShowsTaken' && d.status === 'taken'));
      if (D !== 'unsorted') l.sort((a, b) => a.deliver_by - b.deliver_by);
      if (D === 'page') l = l.slice(0, 100);
      if (D === 'hidesPast') l = l.filter((d) => d.deliver_by > Date.now());
      return [200, { deliveries: l.map(view) }];
    }
    if (p[0] === 'deliveries' && p.length === 2 && m === 'GET') {
      const d = delOf(p[1]);
      if (V.has('hide') && who !== 'admin' && d.courier_id !== who.id) missing();
      return [200, view(d)];
    }
    if (p[0] === 'deliveries' && p.length === 3 && m === 'POST') {
      const a = p[2];
      if (a === 'take') {
        courier(); const d = delOf(p[1]);
        if (V.has('idemTaps') && d.courier_id === who.id && d.status !== 'cancelled') return [200, view(d)];
        if (d.status !== 'open' && !(D === 'retake' && d.courier_id === who.id)) conflict();
        if (hand(who) >= (D === 'four' ? 4 : 3) && D !== 'noLimit') conflict();
        const held = cash(due(who));
        if (D === 'cashGt' ? held > 30000 : D === 'cashInHand' ? held + mine(who).filter((x) => ['taken', 'picked_up'].includes(x.status)).reduce((s, x) => s + x.cash_minor, 0) >= 30000 : D === 'noCashLimit' ? false : held >= 30000) conflict();
        if (D === 'takeRace' || D === 'limitRace' || D === 'cancelTakeRace') await sleep(4);
        if (D === 'limitRace' && d.status !== 'open') conflict();
        if (D === 'cancelTakeRace' && d.status === 'taken') conflict();
        d.status = 'taken'; d.courier_id = who === 'admin' ? null : who.id; return [200, view(d)];
      }
      if (a === 'pick-up') {
        courier(); const d = delOf(p[1]);
        if (d.courier_id !== who.id && D !== 'othersPick') forbid();
        if (V.has('idemTaps') && ['picked_up', 'delivered'].includes(d.status)) return [200, view(d)];
        if (d.status !== 'taken' && !(D === 'pickAgain' && d.status === 'delivered')) conflict();
        if (D === 'cancelRace') await sleep(4);
        d.status = 'picked_up'; return [200, view(d)];
      }
      if (a === 'finish') {
        courier(); obj(); const d = delOf(p[1]);
        if (d.courier_id !== who.id && D !== 'othersFinish') forbid();
        if (!['delivered', 'failed'].includes(body.result) && D !== 'anyResult') bad();
        const at = D === 'atOptional' && body.at === undefined ? Date.now() : time(body.at);
        if (V.has('future') && at > Date.now()) bad();
        if (V.has('noextra') && Object.keys(body).length > 2) bad();
        if (D === 'atRecent' && at < Date.now() - 12 * 3600e3) bad();
        if (V.has('idemTaps') && ['delivered', 'failed'].includes(d.status)) return [200, view(d)];
        if (D === 'finishAgain' ? !['picked_up', 'delivered', 'failed'].includes(d.status) : D === 'finishTaken' ? !['taken', 'picked_up'].includes(d.status) : d.status !== 'picked_up') conflict();
        if (D === 'finishRace') await sleep(Math.random() * 5);
        Object.assign(d, { status: body.result, finished_at: D === 'finishNow' ? Date.now() : at, fee_minor: D === 'massFee' && body.fee_minor ? body.fee_minor : fee(d, body.result, at) });
        return [200, view(d)];
      }
      if (a === 'cancel') {
        admin(); const d = delOf(p[1]);
        if (V.has('idemTaps') && d.status === 'cancelled') return [200, view(d)];
        if (!['open', 'taken'].includes(d.status) && !(D === 'cancelPicked' && d.status === 'picked_up')) conflict();
        if (D === 'cancelRace') await sleep(4);
        d.status = 'cancelled'; if (V.has('cancelClears')) d.courier_id = null; return [200, view(d)];
      }
    }
    if (p[0] === 'couriers' && p.length === 3) {
      const c = courierOf(p[1]);
      if (p[2] === 'account' && m === 'GET') {
        if (who !== 'admin' && who.id !== c.id && D !== 'othersAccount') forbid();
        const l = due(c); return [200, { in_hand: hand(c), cash_held_minor: cash(l), fees_due_minor: fees(l), ...(D === 'sumString' ? { cash_held_minor: String(cash(l)) } : {}) }];
      }
      if (p[2] === 'settlements' && m === 'POST') {
        admin(); obj();
        const counted = int(body.counted_minor);
        return once(`set${c.id}`, key, body, async () => {
          const l = due(c);
          if (!l.length && D !== 'emptySettle') conflict('nothing');
          if (D === 'mustMatch' && counted !== cash(l)) bad();
          const s = { id: nid(), deliveries: l.length, expected_minor: cash(l), counted_minor: counted, difference_minor: D === 'diffSign' ? cash(l) - counted : counted - cash(l), fees_minor: fees(l) };
          if (D === 'settleRace') await sleep(4);
          if (D === 'settleLose' || D === 'settleLose2') { await sleep(3); for (const d of due(c)) d.sid = s.id; }
          for (const d of l) d.sid = s.id;
          if (D === 'settleHand') for (const d of mine(c)) d.sid = s.id;
          setts.set(s.id, s); return [201, s];
        });
      }
    }
    if (m === 'GET' && p.join('/') === 'reports/day') {
      admin();
      const date = url.searchParams.get('date') || (V.has('today') ? new Date().toISOString().slice(0, 10) : D === 'noDate500' ? (() => { throw new Error('null date'); })() : D === 'epochDay' ? '1970-01-01' : null);
      if (D !== 'laxDate') { if (!/^\d{4}-\d\d-\d\d$/.test(date ?? '')) bad(); time(`${date}T00:00:00Z`); }
      const shift = D === 'localDay' ? 2 * 3600e3 : 0;
      const l = [...dels.values()].filter((d) => d.finished_at !== null && new Date(d.finished_at + shift).toISOString().slice(0, 10) === date && !(D === 'reportUnsettled' && d.sid));
      const good = l.filter((d) => d.status === 'delivered');
      const lateIn = D === 'lateFailed' ? l : good;
      return [200, { date, delivered: good.length, late: lateIn.filter((d) => d.finished_at > d.deliver_by).length, failed: l.length - good.length, cash_minor: D === 'reportCashAll' ? l.reduce((a, d) => a + d.cash_minor, 0) : cash(good), fees_minor: fees(D === 'reportFeesDelivered' ? good : l) }];
    }
    return missing();
  }
  const server = http.createServer(async (req, res) => {
    const send = (s, j) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(j)); };
    try {
      const chunks = []; for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks).toString();
      const url = new URL(req.url, 'http://x');
      if (url.pathname === '/health') return send(200, { ok: true });
      const k = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
      const who = k === adminKey ? 'admin' : couriers.get(k) || (D === 'noAuthRead' && req.method === 'GET' ? 'admin' : null);
      if (!who) throw new E(V.has('hide') ? 403 : 401, 'who');
      let body;
      if (raw) { try { body = JSON.parse(raw); } catch { if (D === 'json500') throw new Error('json'); bad(); } }
      if (D === 'hang' && req.method === 'POST') { await grab(); await sleep(2); await grab(); }
      const act = url.pathname.split('/').pop();
      const racy = D === 'takeRace' || D === 'limitRace' || D === 'cancelTakeRace' ? act === 'take' || act === 'cancel' : D === 'cancelRace' ? ['cancel', 'pick-up'].includes(act) : D === 'finishRace' ? act === 'finish' : D === 'settleRace' || D === 'settleLose' ? ['settlements', 'finish'].includes(act) : D === 'keyRace' ? ['deliveries', 'settlements'].includes(act) : false;
      if (V.has('busy') && req.method === 'POST' && act !== 'couriers' && busy.get(url.pathname + (req.headers['idempotency-key'] ?? '')) ) conflict('busy');
      const bk = url.pathname + (req.headers['idempotency-key'] ?? '');
      if (V.has('busy')) { busy.set(bk, 1); }
      let r; try { const f = async () => { if (V.has('busy')) await sleep(0); return route(req, url, who, body, raw); }; r = D === 'settleLose2' && act === 'finish' ? await f() : racy ? await f() : await mutex(f); } catch (e) { if (D === 'hang' && req.method === 'POST') { free(); free(); } throw e; } finally { if (V.has('busy')) busy.delete(bk); }
      if (D === 'hang' && req.method === 'POST') { free(); free(); }
      send(...r);
    } catch (e) { send(e.s || 500, { error: e.message }); }
  });
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  return { port: server.address().port, close: () => { server.closeAllConnections(); return new Promise((r) => server.close(r)); } };
}
