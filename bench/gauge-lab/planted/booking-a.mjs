// Bookings, set A. A sound service in memory; the flags d-* plant a defect and the flags v-* change to another sound design.
import http from 'node:http';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFlags } from './flags.mjs';

export const defects = [
  ['d-noclean'], ['d-cleanonlyafter'], ['d-millis'], ['d-feb30'], ['d-halfhour'], ['d-noidemcharge'],
  ['d-chargetotal'], ['d-noretry'], ['d-chargecancelled'], ['d-nokey'], ['d-nul'], ['d-raceidem'], ['d-idemglobal'],
  ['d-noidem'], ['d-idemnewbody'], ['d-hourstrue'], ['d-close24'], ['d-past'], ['d-limitcancelled'],
  ['d-limitconfirmed'], ['d-limitroom'], ['d-racelimit'], ['d-raceslot'], ['d-raceslotunique'], ['d-roundsum'],
  ['d-evefloor'], ['d-eve19'], ['d-depround'], ['d-depplus'], ['d-ghost'], ['d-nosig'], ['d-sigoptional'],
  ['d-siglen'], ['d-replay'], ['d-hookjson'], ['d-dup409'], ['d-hookunknown'], ['d-racecancel'], ['d-anytype'],
  ['d-amount'], ['d-racedup'], ['d-latefail'], ['d-latesuccess'], ['d-latesuccessfailed'], ['d-json500'],
  ['d-roomsopen'], ['d-negprice'], ['d-int4'], ['d-roomsort'], ['d-pastfree'], ['d-availnaive'], ['d-availconfirmed'],
  ['d-availlimit'], ['d-dupemail'], ['d-pool'], ['d-listall'], ['d-listorder'], ['d-listlive'], ['d-badid'],
  ['d-readany'], ['d-cancelany'], ['d-cancelagain'], ['d-48days'], ['d-24h'], ['d-72h'], ['d-refundpending'],
  ['d-adminlate'], ['d-cancelresp'], ['d-reportopen'], ['d-reportto'], ['d-reportpending'], ['d-keptconfirmed'],
  ['d-duetotal'], ['d-keptgross'],
];
export const sound = [
  ['v-codes'], ['v-uuid'], ['v-extra'], ['v-strorder'], ['v-slowretry'], ['v-idemoriginal'], ['v-asynccharge'],
  ['v-refusedown'], ['v-refusekeep'], ['v-refusestored'], ['v-laterefund'], ['v-asynchook'], ['v-maxprice'],
  ['v-dupemail'], ['v-replay200'], ['v-cancelidem'],
];
export const invisible = [
  { flags: ['d-failholds'], reason: "The flag only sets a field that nothing reads, so the service behaves as the reference." },
];

const HOUR = 3600e3, DAY = 24 * HOUR;
const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');
const tick = () => new Promise((r) => setTimeout(r, 1 + Math.random() * 3));
class E extends Error { constructor(s, m) { super(m || 'refused'); this.s = s; } }
export async function start({ port = 0, adminKey, webhookSecret: secret, pspUrl, flags = [] }) {
  const set = readFlags(flags, defects, sound, invisible), on = (x) => set.has(x);
  const rooms = [], customers = [], bookings = [], idem = new Map(), events = new Set();
  let n = 0, busy = 0;
  const bad = on('v-codes') ? 422 : 400, conflict = on('v-codes') ? 400 : 409, forbidden = on('v-codes') ? 404 : 403;
  const nid = () => (on('v-uuid') ? randomUUID() : ++n);
  // one global lock; a defect can take it away from one operation
  let tail = Promise.resolve();
  const lock = (f, without) => {
    if (without) return f();
    const p = tail.then(f); tail = p.catch(() => {}); return p;
  };
  const live = (b) => b.status === 'pending' || b.status === 'confirmed';
  const clean = on('d-noclean') ? 0 : 1;
  const clash = (room, s, h) => bookings.some((b) => b.room_id === room.id && live(b) && s < b.start + (b.hours + clean) * HOUR && b.start < s + (h + (on('d-cleanonlyafter') ? 0 : clean)) * HOUR);
  const out = (b) => ({ id: b.id, room_id: b.room_id, start: on('d-millis') ? new Date(b.start).toISOString() : iso(b.start), hours: b.hours, status: b.status, total_minor: b.total, deposit_minor: b.deposit, refund_minor: b.refund, ...(on('v-extra') ? { customer_id: b.cid, created_at: 'x' } : {}) });
  const parseDay = (t) => {
    if (typeof t !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(t)) throw new E(bad);
    const ms = Date.parse(t + 'T00:00:00Z');
    if (on('d-feb30') && Number.isNaN(ms)) return Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8));
    if (on('d-feb30')) return ms;
    if (Number.isNaN(ms) || iso(ms).slice(0, 10) !== t) throw new E(bad);
    return ms;
  };
  const parseStart = (t) => {
    if (typeof t !== 'string') throw new E(bad);
    const m = /^(\d{4}-\d\d-\d\d)T(\d\d):(\d\d):(\d\d)Z$/.exec(t);
    if (!m) throw new E(bad);
    if (!on('d-halfhour') && (m[3] !== '00' || m[4] !== '00')) throw new E(bad);
    return parseDay(m[1]) + m[2] * HOUR + m[3] * 60e3 + m[4] * 1e3;
  };
  async function charge(b) {
    if (b.charged) return true;
    try {
      const r = await fetch(pspUrl + '/charges', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(on('d-noidemcharge') ? {} : { 'Idempotency-Key': String(b.id) }) }, body: JSON.stringify({ order_id: on('v-strorder') ? String(b.id) : b.id, amount_minor: on('d-chargetotal') ? b.total : b.deposit }) });
      if (!r.ok) return false;
      b.charged = true; return true;
    } catch { return false; }
  }
  const retry = on('d-noretry') ? null : setInterval(async () => { for (const b of bookings) if (!b.charged && (b.status === 'pending' || on('d-chargecancelled')) && !b.sending) { b.sending = true; await charge(b); b.sending = false; } }, on('v-slowretry') ? 8000 : 700);
  function who(req) {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    if (!m) { if (on('d-nokey')) return { admin: true }; throw new E(401); }
    if (m[1] === adminKey) return { admin: true };
    const c = customers.find((x) => x.api_key === m[1]);
    if (!c) throw new E(401);
    return { c };
  }
  const admin = (w) => { if (!w.admin) throw new E(forbidden); };
  const cust = (w) => { if (!w.c) throw new E(forbidden); return w.c; };
  const text = (v) => { if (typeof v !== 'string' || !v.trim() || v.length > 200) throw new E(bad); if (v.includes('\0')) throw on('d-nul') ? new Error('pg') : new E(bad); return v; };
  const findRoom = (id) => { const r = rooms.find((x) => String(x.id) === String(id)); if (!r) throw new E(404); return r; };

  async function create(c, body, key) {
    const slowIdem = on('d-raceidem');
    const ik = on('d-idemglobal') ? key : `${c.id}|${key}`;
    const sig = JSON.stringify(body);
    const f = async () => {
      if (!on('d-noidem') && key && idem.has(ik)) {
        const e = idem.get(ik);
        if (e.sig !== sig && !on('v-idemoriginal') && !on('d-idemnewbody')) throw new E(on('v-codes') ? 409 : 422);
        if (e.sig === sig || !on('d-idemnewbody')) return { b: e.b, replay: true };
      }
      if (slowIdem) await tick();
      if (slowIdem && idem.has(ik)) throw new Error('duplicate key');
      if (body === null || typeof body !== 'object' || Array.isArray(body)) throw new E(bad);
      if (typeof body.room_id !== 'string' && typeof body.room_id !== 'number') throw new E(bad);
      const h = on('d-hourstrue') ? Number(body.hours) : body.hours;
      if (!Number.isInteger(h) || h < 1 || h > 4) throw new E(bad);
      const s = parseStart(body.start);
      const room = findRoom(body.room_id);
      const hour = new Date(s).getUTCHours();
      if (hour < 9 || hour + h > (on('d-close24') ? 24 : 23)) throw new E(bad);
      if (!on('d-past') && s <= Date.now()) throw new E(bad);
      const day = s - (s % DAY);
      const used = bookings.filter((b) => b.cid === c.id && (on('d-limitcancelled') || live(b)) && (!on('d-limitconfirmed') || b.status === 'confirmed') && (!on('d-limitroom') || b.room_id === room.id) && b.start - (b.start % DAY) === day).reduce((a, b) => a + b.hours, 0);
      if (used + h > 4) throw new E(conflict);
      if (on('d-racelimit')) await tick();
      if (clash(room, s, h)) throw new E(conflict);
      if (on('d-raceslot') || on('d-raceslotunique')) await tick();
      if (on('d-raceslotunique') && bookings.some((b) => b.room_id === room.id && live(b) && b.start === s)) throw new E(conflict);
      let total = 0;
      for (let i = hour; i < hour + h; i++) total += i < 18 ? room.price : on('d-roundsum') ? room.price * 1.2 : on('d-evefloor') ? Math.floor(room.price * 1.2) : Math.round(room.price * 1.2);
      total = Math.round(total);
      if (on('d-eve19') && hour === 18) total = room.price * h;
      const deposit = on('d-depround') ? Math.round(total * 0.3) : on('d-depplus') ? Math.floor(total * 3 / 10) + 1 : Math.ceil(total * 3 / 10);
      const b = { id: nid(), room_id: room.id, cid: c.id, start: s, hours: h, status: 'pending', total, deposit, refund: 0, charged: false, sending: true, paid: false };
      bookings.push(b);
      if (key) idem.set(ik, { sig, b });
      return { b, ik };
    };
    const { b, replay, ik: k2 } = await lock(f, on('d-raceslot') || on('d-raceslotunique') || on('d-racelimit') || slowIdem);
    if (replay) return b;
    if (on('v-asynccharge')) { b.sending = false; return b; }
    const okc = await charge(b);
    b.sending = false;
    if (!okc) {
      if (on('v-refusedown')) { b.status = 'failed'; b.charged = true; idem.delete(k2); throw new E(502); }
      if (on('v-refusekeep')) { throw new E(503); } // stays pending, retried
      if (on('v-refusestored')) { b.status = 'failed'; b.charged = true; throw new E(502); }
      if (on('d-ghost')) { b.charged = true; throw new E(502); }
    }
    return b;
  }
  async function hook(req, raw) {
    const ts = req.headers['x-timestamp'], sig = req.headers['x-signature'];
    if (!on('d-nosig')) {
      if (!ts || !sig) { if (!on('d-sigoptional')) throw new E(401); } else {
        const want = 'sha256=' + createHmac('sha256', secret).update(`${ts}.${raw}`).digest('hex');
        if (on('d-siglen')) { if (!timingSafeEqual(Buffer.from(sig), Buffer.from(want))) throw new E(401); }
        else if (sig !== want) throw new E(401);
      }
    }
    if (!on('d-replay') && Math.abs(Date.now() / 1000 - ts) > 300) throw new E(401);
    let e; try { e = JSON.parse(raw); } catch { if (on('d-hookjson')) throw new Error('json'); throw new E(bad); }
    if (!e || typeof e !== 'object') { if (on('d-hookjson')) throw new Error('null'); throw new E(bad); }
    const apply = async () => {
      if (events.has(e.id)) { if (on('d-dup409')) throw new E(409); return; }
      const b = bookings.find((x) => String(x.id) === String(e.order_id));
      if (!b) { if (on('d-hookunknown')) throw new Error('null booking'); if (on('v-codes')) return; throw new E(404); }
      const st = b.status;
      if (on('d-racecancel')) await tick();
      if (!['charge.succeeded', 'charge.failed'].includes(e.type) && !on('d-anytype')) return;
      if (!on('d-amount') && e.amount_minor !== b.deposit) throw new E(bad);
      if (on('d-racedup')) { await tick(); if (events.has(e.id)) throw new Error('duplicate key'); }
      events.add(e.id);
      const good = e.type !== 'charge.failed';
      const open = st === 'pending' || (on('d-latefail') && st === 'confirmed' && !good) || (on('d-latesuccess') && good) || (on('d-latesuccessfailed') && good && st === 'failed');
      if (!open) { if (on('v-laterefund') && good && st === 'cancelled' && !b.paid) { b.paid = true; b.refund = b.deposit; } return; }
      b.status = good ? 'confirmed' : 'failed'; if (good) b.paid = true;
      if (!good && on('d-failholds')) b.status = 'failed', b.holds = true;
    };
    if (on('v-asynchook')) { lock(async () => { await tick(); await apply().catch(() => {}); }); return; }
    await lock(apply, on('d-racecancel') || on('d-racedup'));
  }
  async function handle(req, raw) {
    const u = new URL(req.url, 'http://x'); const p = u.pathname; const M = req.method;
    if (p === '/health') return [200, { ok: true }];
    if (M === 'POST' && p === '/webhooks/payments') { await hook(req, raw); return [200, {}]; }
    const w = who(req);
    const body = () => { let v; try { v = JSON.parse(raw); } catch { throw on('d-json500') ? new Error('x') : new E(bad); } if (v === null || typeof v !== 'object') throw new E(bad); return v; };
    if (p === '/rooms' && M === 'POST') {
      if (!on('d-roomsopen')) admin(w); const b = body(); const name = text(b.name); const price = b.hourly_price_minor;
      if (on('d-negprice') ? typeof price !== 'number' : (!Number.isSafeInteger(price) || price < 0)) throw new E(bad);
      if (on('d-int4') && price > 2147483647) throw new Error('out of range');
      if (on('v-maxprice') && price > 1e6) throw new E(bad);
      const r = { id: nid(), name, price }; rooms.push(r); return [201, { id: r.id, name, hourly_price_minor: price }];
    }
    if (p === '/rooms' && M === 'GET') { const l = [...rooms]; if (on('d-roomsort')) l.sort((a, b) => a.name.localeCompare(b.name)); return [200, { rooms: l.map((r) => ({ id: r.id, name: r.name, hourly_price_minor: r.price })) }]; }
    let m;
    if ((m = /^\/rooms\/([^/]+)\/availability$/.exec(p)) && M === 'GET') {
      const r = findRoom(decodeURIComponent(m[1])); const day = parseDay(u.searchParams.get('date')); const free = [];
      for (let h = 9; h < 23; h++) { const s = day + h * HOUR; if (!on('d-pastfree') && s <= Date.now()) continue; if (on('d-availnaive') ? !bookings.some((b) => b.room_id === r.id && live(b) && s >= b.start && s < b.start + b.hours * HOUR) : on('d-availconfirmed') ? !bookings.some((b) => b.room_id === r.id && b.status === 'confirmed' && s < b.start + (b.hours + 1) * HOUR && b.start < s + 2 * HOUR) : !clash(r, s, 1)) free.push(String(h).padStart(2, '0') + ':00'); }
      if (on('d-availlimit') && w.c && bookings.some((b) => b.cid === w.c.id)) free.length = 0;
      return [200, { date: iso(day).slice(0, 10), free_hours: free }];
    }
    if (p === '/customers' && M === 'POST') { admin(w); const b = body(); const email = text(b.email), name = text(b.name); if (customers.some((c) => c.email === email)) { if (on('d-dupemail')) throw new Error('unique'); if (!on('v-dupemail')) throw new E(conflict); } const c = { id: nid(), email, name, api_key: 'k_' + randomUUID() }; customers.push(c); return [201, c]; }
    if (p === '/bookings' && M === 'POST') { const c = cust(w); if (on('d-pool')) { if (++busy > 20) { busy--; throw new E(503); } await tick(); await tick(); busy--; } const b = body(); return [on('v-replay200') && [...idem.keys()].includes(`${c.id}|${req.headers['idempotency-key']}`) ? 200 : 201, out(await create(c, b, req.headers['idempotency-key']))]; }
    if (p === '/bookings' && M === 'GET') { const c = cust(w); let l = bookings.filter((b) => b.cid === c.id || on('d-listall')); if (!on('d-listorder')) l.sort((a, b) => a.start - b.start); if (on('d-listlive')) l = l.filter(live); return [200, { bookings: l.map(out) }]; }
    if ((m = /^\/bookings\/([^/]+)(\/cancel)?$/.exec(p))) {
      const id = decodeURIComponent(m[1]); if (on('d-badid') && !/^\d{1,9}$/.test(id)) throw new Error('invalid input syntax');
      const b = bookings.find((x) => String(x.id) === id); if (!b) throw new E(404);
      if (w.c && w.c.id !== b.cid && !(on('d-readany') && !m[2]) && !(on('d-cancelany') && m[2])) throw new E(forbidden);
      if (!m[2]) return [200, out(b)];
      return lock(async () => {
        const st = b.status; if (on('d-racecancel')) await tick();
        if (!live({ status: st }) && !on('d-cancelagain')) { if (on('v-cancelidem') && st === 'cancelled') return [200, out(b)]; throw new E(conflict); }
        if (b.start <= Date.now()) throw new E(conflict);
        const early = on('d-48days') ? Math.floor(b.start / DAY) - Math.floor(Date.now() / DAY) >= 2 : b.start - Date.now() >= (on('d-24h') ? 24 : on('d-72h') ? 72 : 48) * HOUR;
        b.refund = (st === 'confirmed' || on('d-refundpending') || (on('d-cancelagain') && b.paid)) && (early || (w.admin && !on('d-adminlate'))) ? b.deposit : 0;
        b.status = 'cancelled'; if (on('d-cancelresp')) return [200, { ...out(b), refund_minor: 0 }];
        return [200, out(b)];
      }, on('d-racecancel'));
    }
    if (p === '/reports/bookings' && M === 'GET') {
      if (!on('d-reportopen')) admin(w); const f = parseDay(u.searchParams.get('from')), t = parseDay(u.searchParams.get('to')); if (on('v-codes') && f > t) throw new E(bad);
      const l = bookings.filter((b) => b.start >= f && b.start < t + (on('d-reportto') ? 0 : DAY)); const c = l.filter((b) => b.status === 'confirmed' || (on('d-reportpending') && b.status === 'pending'));
      const paid = l.filter((b) => (on('d-keptconfirmed') ? b.status === 'confirmed' : b.paid));
      return [200, { confirmed_bookings: c.length, booked_hours: c.reduce((a, b) => a + b.hours, 0), due_at_desk_minor: c.reduce((a, b) => a + b.total - (on('d-duetotal') ? 0 : b.deposit), 0), deposits_kept_minor: paid.reduce((a, b) => a + b.deposit - (on('d-keptgross') ? 0 : b.refund), 0) }];
    }
    throw new E(404);
  }
  const srv = http.createServer((req, res) => { let raw = ''; req.setEncoding('utf8'); req.on('data', (d) => { raw += d; }); req.on('end', async () => { let a; try { a = await handle(req, raw); } catch (e) { a = [e.s || 500, { error: e.message }]; } res.writeHead(a[0], { 'Content-Type': 'application/json' }); res.end(JSON.stringify(a[1])); }); });
  await new Promise((r) => srv.listen(port, '127.0.0.1', r));
  return { port: srv.address().port, close: () => { clearInterval(retry); srv.closeAllConnections(); return new Promise((r) => srv.close(r)); } };
}
