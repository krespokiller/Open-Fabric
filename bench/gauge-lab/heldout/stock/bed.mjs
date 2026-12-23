// Stock of a wholesaler, held-out exam. A sound service in memory; the flags d.* plant a defect and the flags v.* change to another sound design.
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFlags } from '../../planted/flags.mjs';

export const defects = [
  // what comes in
  ['d.keepernowh'], ['d.badwh'], ['d.case0'], ['d.fraction'], ['d.qtyneg'], ['d.unknown500'], ['d.json500'], ['d.nul500'], ['d.feb30'],
  // who can do what
  ['d.nokey'], ['d.staffopen'], ['d.moveopen'], ['d.othership'], ['d.othercancel'], ['d.listall'], ['d.listother'], ['d.stockother'], ['d.otherarrive'],
  // receipts
  ['d.broken'], ['d.brokenover'], ['d.recv8'], ['d.recv6'], ['d.race.receipt'],
  // reservations
  ['d.nokeep'], ['d.keepoff'], ['d.keephand'], ['d.oversell'], ['d.limitoff'], ['d.limitshipped'], ['d.day31'], ['d.notoday'],
  ['d.race.stock'], ['d.race.limit'],
  // price
  ['d.discall'], ['d.roundnear'], ['d.disctotal'], ['d.caseoff'],
  // lists
  ['d.unsorted'], ['d.limit50'], ['d.stockzero'], ['d.lowoff'], ['d.transit'],
  // shipping and cancelling
  ['d.overship'], ['d.shipkeeps'], ['d.shiptotal'], ['d.reship'], ['d.shipcancelled'], ['d.race.ship'], ['d.race.shipcancel'],
  ['d.cancelshipped'], ['d.recancel'], ['d.race.cancel'],
  // moves
  ['d.movereserved'], ['d.movekeep'], ['d.arriveover'], ['d.rearrive'], ['d.arriveall'], ['d.race.move'], ['d.race.arrive'],
  // counts
  ['d.countnocancel'], ['d.countoldest'], ['d.countexact'], ['d.countall'], ['d.countavail'],
  // report
  ['d.repto'], ['d.reptyped'], ['d.repnow'], ['d.repmoves'], ['d.repnet'], ['d.tz'],
  // repeated requests
  ['d.noidem.receipt'], ['d.noidem.res'], ['d.noidem.move'], ['d.noidem.count'], ['d.idemrace.receipt'], ['d.idemrace.res'],
  ['d.globalkey'], ['d.mismatchnew'],
  // the rest
  ['d.numtext'], ['d.burst'],
];
export const sound = [
  ['v.uuid'], ['v.codes'], ['v.hide'], ['v.extra'], ['v.ms'], ['v.busy'], ['v.first'], ['v.replay200'], ['v.current'], ['v.needkey'],
  ['v.keeprefusal'], ['v.idemtap'], ['v.nofuture'], ['v.small'], ['v.strictbody'], ['v.emptyrange'],
  ['v.uuid', 'v.hide', 'v.first', 'v.current', 'v.replay200', 'v.idemtap', 'v.ms'],
  ['v.codes', 'v.busy', 'v.needkey', 'v.keeprefusal', 'v.nofuture', 'v.small', 'v.strictbody', 'v.emptyrange', 'v.extra'],
];
export const invisible = [];

const WH = ['north', 'south', 'harbour'];
const DAY = 86400000;
const LIMIT = 200000;

export function start({ port = 0, adminKey, flags = [] }) {
  const F = readFlags(flags, defects, sound, invisible);
  const h = (n) => F.has(n);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const jitter = () => sleep(Math.random() * 3);
  const gap = async (...n) => { if (n.some(h)) await sleep(3 + Math.random() * 4); };
  const products = [], staff = [], receipts = [], reservations = [], moves = [], counts = [], idem = new Map();
  const cells = Object.fromEntries(WH.map((w) => [w, new Map()]));
  const cell = (w, p) => { if (!cells[w].has(p.id)) cells[w].set(p.id, { hand: 0, res: 0, seen: false }); return cells[w].get(p.id); };
  let seq = 0;
  const newId = () => (h('v.uuid') ? randomUUID() : ++seq);
  class E extends Error { constructor(s) { super('refused'); this.s = s; } }
  const no = (s) => { throw new E(h('v.codes') ? { 400: 422, 401: 403, 403: 403, 404: 404, 409: 422 }[s] : s); };
  const notYours = () => no(h('v.hide') ? 404 : 403);

  // ---- reading what comes in
  const int = (x, min) => {
    if (typeof x !== 'number' || !Number.isFinite(x) || (!Number.isInteger(x) && !h('d.fraction')) || x < min || x > (h('v.small') ? 1e6 : 1e9)) no(400);
    return x;
  };
  const text = (x) => {
    if (typeof x !== 'string' || !x.trim() || x.length > (h('v.small') ? 200 : 100000)) no(400);
    if (x.includes('\0')) { if (h('d.nul500')) throw new Error('invalid byte'); no(400); }
    return x;
  };
  const warehouse = (x) => { if (typeof x !== 'string' || !WH.includes(x)) no(400); return x; };
  const dayOf = (t) => new Date(t).toISOString().slice(0, 10);
  const day = (x) => {
    if (typeof x !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(x)) no(400);
    const t = Date.parse(x);
    if (Number.isNaN(t)) { if (h('d.feb30') && /-(29|30|31)$/.test(x)) return Date.parse(x.slice(0, 8) + '01') + (Number(x.slice(8)) - 1) * DAY; no(400); }
    if (!h('d.feb30') && dayOf(t) !== x) no(400);
    return t;
  };
  const time = (x) => {
    const m = typeof x === 'string' ? /^(\d{4}-\d\d-\d\d)T\d\d:\d\d:\d\d(\.\d+)?Z$/.exec(x) : null;
    if (!m) no(400);
    const d = day(m[1]), t = Date.parse(`${dayOf(d)}${x.slice(10)}`);
    if (Number.isNaN(t)) no(400);
    return t;
  };
  const today = () => Date.parse(dayOf(Date.now()));
  const only = (j, ...names) => { if (h('v.strictbody') && Object.keys(j).some((k) => !names.includes(k))) no(400); };
  const find = (list, id) => list.find((o) => String(o.id) === String(id)) ?? (h('d.unknown500') ? (() => { throw new Error('no row'); })() : no(404));
  const product = (id) => { if (typeof id !== 'string' && typeof id !== 'number') no(400); return find(products, id); };

  // ---- what goes out
  const fmt = (t) => (t === null ? null : h('v.ms') ? new Date(t).toISOString() : `${new Date(t).toISOString().slice(0, 19)}Z`);
  const extra = (o) => (h('v.extra') ? { ...o, created_at: '2031-01-01T00:00:00Z', note: null } : o);
  const outRes = (r) => extra({ id: r.id, status: r.status, product_id: r.p.id, warehouse: r.w, seller_id: r.seller, quantity: r.quantity,
    shipped_quantity: r.shipped, ship_on: r.shipOn, shipped_at: fmt(r.at), total_minor: h('d.numtext') ? String(r.total) : r.total });
  const outMove = (m) => extra({ id: m.id, status: m.status, product_id: m.p.id, from: m.from, to: m.to, quantity: m.quantity, arrived_quantity: m.arrived, lost_quantity: m.lost });

  // ---- rules
  const price = (p, n) => {
    const full = h('d.caseoff') && n === p.size ? 0 : Math.floor(n / p.size);
    const loose = n - full * p.size, exact = p.size * p.price * 92;
    if (h('d.discall') && full) return Math.floor((n * p.price * 92) / 100);
    if (h('d.disctotal')) return Math.floor((full * exact) / 100) + loose * p.price;
    return full * (h('d.roundnear') ? Math.round(exact / 100) : Math.floor(exact / 100)) + loose * p.price;
  };
  const open = (r) => r.status === 'reserved';
  const promised = (s) => reservations.filter((r) => r.seller === s.id && (open(r) || (h('d.limitshipped') && r.status === 'shipped'))).reduce((a, r) => a + r.total, 0);

  // The answer to a repeated request. The key belongs to one caller and one kind of request.
  async function once(kind, req, who, body, now, f) {
    const k = req.headers['idempotency-key'];
    if (!k) { if (h('v.needkey')) no(400); return f(); }
    if (h(`d.noidem.${kind}`)) return f();
    const key = `${kind}|${h('d.globalkey') ? '' : who}|${k}`;
    const e = idem.get(key);
    if (e) {
      if (!e.done && h('v.busy')) no(409);
      await e.wait;
      if (e.body !== body && !h('v.first')) { if (h('d.mismatchnew')) return f(); no(409); }
      if (e.refused) throw e.refused;
      if (e.done) return [h('v.replay200') ? 200 : 201, h('v.current') && now ? now(e.answer[1].id) : e.answer[1]];
    }
    await gap(`d.idemrace.${kind}`);
    let free;
    const rec = { body, done: false, wait: new Promise((r) => { free = r; }) };
    if (!h(`d.idemrace.${kind}`)) idem.set(key, rec);
    try { rec.answer = await f(); rec.done = true; idem.set(key, rec); return rec.answer; }
    catch (x) { if (h('v.keeprefusal') && x instanceof E) { rec.refused = x; rec.done = true; } else idem.delete(key); throw x; }
    finally { free(); }
  }

  async function handle(req, body) {
    const u = new URL(req.url, 'http://x'), M = req.method, q = u.searchParams;
    const p = u.pathname.split('/').slice(1).map((s) => { try { return decodeURIComponent(s); } catch { return no(400); } });
    const route = `${M} /${p[0]}${p.length > 1 ? '/:id' : ''}${p.length > 2 ? `/${p[2]}` : ''}`;
    if (route === 'GET /health') return [200, { ok: true }];
    await jitter();
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    const admin = key === adminKey, me = staff.find((s) => s.key === key), seller = me?.role === 'seller', keeper = me?.role === 'keeper';
    if (!admin && !me && !(h('d.nokey') && M === 'GET')) no(401);
    const need = (ok) => { if (!ok) no(403); };
    const json = (...names) => {
      let j;
      try { j = JSON.parse(body); } catch (x) { if (h('d.json500')) throw x; no(400); }
      if (!j || typeof j !== 'object' || Array.isArray(j)) no(400);
      only(j, ...names);
      return j;
    };
    const who = admin ? 'admin' : String(me?.id);

    if (route === 'POST /products') {
      need(admin);
      const j = json('name', 'case_size', 'price_minor', 'keep_back');
      const o = { id: newId(), name: text(j.name), size: int(j.case_size, h('d.case0') ? 0 : 1), price: int(j.price_minor, 0), keep: int(j.keep_back, 0) };
      products.push(o);
      return [201, extra({ id: o.id, name: o.name, case_size: o.size, price_minor: o.price, keep_back: o.keep })];
    }

    if (route === 'POST /staff') {
      need(admin || (h('d.staffopen') && me));
      const j = json('name', 'role', 'warehouse');
      const name = text(j.name);
      if (j.role !== 'keeper' && j.role !== 'seller') no(400);
      if (h('v.strictbody') && j.role === 'seller' && j.warehouse != null) no(400);
      const w = j.role === 'seller' ? null : h('d.keepernowh') && j.warehouse == null ? null : warehouse(j.warehouse);
      const s = { id: newId(), name, role: j.role, w, key: randomUUID() };
      staff.push(s);
      return [201, extra({ id: s.id, name, role: s.role, warehouse: w, api_key: s.key })];
    }

    if (route === 'POST /receipts') {
      need(keeper);
      const j = json('product_id', 'cases', 'broken_units', 'received_on');
      return once('receipt', req, who, body, null, async () => {
        const o = product(j.product_id), cases = int(j.cases, 1), broken = int(j.broken_units, 0), on = day(j.received_on);
        if (broken > cases * o.size && !h('d.brokenover')) no(400);
        if (on > today() || on < today() - (h('d.recv8') ? 8 : h('d.recv6') ? 6 : 7) * DAY) no(400);
        const units = cases * o.size - (h('d.broken') ? 0 : broken);
        if (!Number.isSafeInteger(units)) no(400);
        const c = cell(me.w, o), before = c.hand;
        await gap('d.race.receipt');
        c.hand = (h('d.race.receipt') ? before : c.hand) + units;
        c.seen = true;
        const r = { id: newId(), p: o, w: me.w, units, on: h('d.reptyped') ? today() : on };
        receipts.push(r);
        return [201, extra({ id: r.id, product_id: o.id, warehouse: me.w, units, received_on: j.received_on })];
      });
    }

    if (route === 'GET /stock') {
      const w = warehouse(q.get('warehouse'));
      if (keeper && me.w !== w && !h('d.stockother')) notYours();
      const list = products.map((o) => ({ o, c: cell(w, o) })).filter(({ c }) => !h('d.stockzero') || c.seen);
      return [200, { warehouse: w, stock: list.map(({ o, c }) => {
        const free = c.hand - c.res;
        return extra({ product_id: o.id, on_hand: c.hand, reserved: c.res, available: free, low: h('d.lowoff') ? free <= o.keep : free < o.keep });
      }) }];
    }

    if (route === 'POST /reservations') {
      need(admin || seller);
      const j = json('product_id', 'warehouse', 'quantity', 'ship_on');
      return once('res', req, who, body, (id) => outRes(find(reservations, id)), async () => {
        const w = h('d.badwh') && typeof j.warehouse === 'string' && !WH.includes(j.warehouse) ? WH[0] : warehouse(j.warehouse);
        const o = product(j.product_id), n = int(j.quantity, h('d.qtyneg') ? -1e9 : 1), on = day(j.ship_on);
        if (on < today() + (h('d.notoday') ? DAY : 0) || on > today() + (h('d.day31') ? 31 : 30) * DAY) no(400);
        const c = cell(w, o), total = price(o, n);
        const enough = () => {
          const free = c.hand - (h('d.oversell') ? 0 : c.res);
          if (n > free) no(409);
          if (seller && !h('d.nokeep') && (h('d.keephand') ? c.hand : free) - n < o.keep + (h('d.keepoff') ? 1 : 0)) no(409);
        };
        const allowed = () => {
          if (!seller) return;
          const had = promised(me);
          if (h('d.limitoff') ? had + total >= LIMIT : had + total > LIMIT) no(409);
        };
        enough();
        allowed();
        await gap('d.race.stock', 'd.race.limit');
        if (h('d.race.limit')) enough();
        if (h('d.race.stock')) allowed();
        c.res += n;
        const r = { id: newId(), n: ++seq, status: 'reserved', p: o, w, seller: seller ? me.id : null, quantity: n, shipped: 0, shipOn: j.ship_on, at: null, total };
        reservations.push(r);
        return [201, outRes(r)];
      });
    }

    if (route === 'GET /reservations') {
      let list = reservations.filter((r) => admin || (seller && (r.seller === me.id || h('d.listall'))) || (keeper && (r.w === me.w || h('d.listother'))));
      if (!h('d.unsorted')) list.sort((a, b) => (a.shipOn < b.shipOn ? -1 : a.shipOn > b.shipOn ? 1 : a.n - b.n));
      if (h('d.limit50')) list = list.slice(0, 50);
      return [200, { reservations: list.map(outRes) }];
    }

    if (route === 'POST /reservations/:id/ship') {
      need(keeper);
      const j = json('quantity', 'at'), r = find(reservations, p[1]);
      if (r.w !== me.w && !h('d.othership')) notYours();
      const n = int(j.quantity, 1), at = time(j.at);
      if (h('v.nofuture') && at > Date.now()) no(400);
      if (h('v.idemtap') && r.status === 'shipped' && r.shipped === n && r.at === at) return [200, outRes(r)];
      if (n > r.quantity && !h('d.overship')) no(400);
      const ready = () => open(r) || (h('d.reship') && r.status === 'shipped') || (h('d.shipcancelled') && r.status === 'cancelled');
      if (!ready()) no(409);
      const again = !open(r);
      await gap('d.race.ship', 'd.race.shipcancel');
      if (h('d.race.shipcancel') && r.status === 'shipped') no(409);
      const c = cell(r.w, r.p);
      c.hand -= n;
      if (!again) c.res -= h('d.shipkeeps') ? n : r.quantity;
      r.status = 'shipped'; r.shipped = n; r.at = at; r.typed = Date.now();
      if (!h('d.shiptotal')) r.total = price(r.p, n);
      return [200, outRes(r)];
    }

    if (route === 'POST /reservations/:id/cancel') {
      need(admin || seller);
      const r = find(reservations, p[1]);
      if (seller && r.seller !== me.id && !h('d.othercancel')) notYours();
      if (h('v.idemtap') && r.status === 'cancelled') return [200, outRes(r)];
      if (!open(r) && !(h('d.cancelshipped') && r.status === 'shipped') && !(h('d.recancel') && r.status === 'cancelled')) no(409);
      const wasShipped = r.status === 'shipped';
      await gap('d.race.cancel', 'd.race.shipcancel');
      if (h('d.race.shipcancel') && r.status === 'cancelled') no(409);
      const c = cell(r.w, r.p);
      if (wasShipped) c.hand += r.shipped; else c.res -= r.quantity;
      r.status = 'cancelled';
      return [200, outRes(r)];
    }

    if (route === 'POST /moves') {
      need(admin || (h('d.moveopen') && me));
      const j = json('product_id', 'from', 'to', 'quantity');
      return once('move', req, who, body, (id) => outMove(find(moves, id)), async () => {
        const o = product(j.product_id), from = warehouse(j.from), to = warehouse(j.to), n = int(j.quantity, 1);
        if (from === to) no(400);
        const c = cell(from, o), free = c.hand - c.res;
        if (n > (h('d.movereserved') ? c.hand : h('d.movekeep') ? free - o.keep : free)) no(409);
        await gap('d.race.move');
        if (!h('d.transit')) c.hand -= n;
        const m = { id: newId(), status: 'on_the_way', p: o, from, to, quantity: n, arrived: null, lost: null, at: null };
        moves.push(m);
        return [201, outMove(m)];
      });
    }

    if (route === 'POST /moves/:id/arrive') {
      need(keeper);
      const j = json('quantity'), m = find(moves, p[1]);
      if (m.to !== me.w && !h('d.otherarrive')) notYours();
      const n = int(j.quantity, 0);
      if (h('v.idemtap') && m.status === 'arrived' && m.arrived === n) return [200, outMove(m)];
      if (n > m.quantity && !h('d.arriveover')) no(400);
      if (m.status !== 'on_the_way' && !h('d.rearrive')) no(409);
      await gap('d.race.arrive');
      if (h('d.transit')) cell(m.from, m.p).hand -= m.quantity;
      const c = cell(m.to, m.p);
      c.hand += h('d.arriveall') ? m.quantity : n;
      c.seen = true;
      m.status = 'arrived'; m.arrived = n; m.lost = m.quantity - n; m.at = Date.now();
      return [200, outMove(m)];
    }

    if (route === 'POST /counts') {
      need(keeper);
      const j = json('product_id', 'counted');
      return once('count', req, who, body, null, async () => {
        const o = product(j.product_id), counted = int(j.counted, 0), c = cell(me.w, o);
        const expected = h('d.countavail') ? c.hand - c.res : c.hand;
        c.hand = counted;
        c.seen = true;
        const gone = [];
        const theirs = reservations.filter((r) => open(r) && r.p === o && r.w === me.w);
        if (!h('d.countoldest')) theirs.reverse();
        const short = c.res > counted;
        for (const r of theirs) {
          if (h('d.countnocancel') || !(h('d.countall') ? short : h('d.countexact') ? c.res >= counted : c.res > counted)) break;
          r.status = 'cancelled'; c.res -= r.quantity; gone.push(r.id);
        }
        const k = { id: newId(), p: o, difference: counted - expected, at: Date.now() };
        counts.push(k);
        return [201, extra({ id: k.id, product_id: o.id, warehouse: me.w, expected, counted, difference: k.difference, cancelled_reservations: gone })];
      });
    }

    if (M === 'GET' && p[0] === 'reports' && p[1] === 'products' && p.length === 3) {
      need(admin);
      const o = product(p[2]), from = day(q.get('from')), to = day(q.get('to'));
      if (h('v.emptyrange') && from > to) no(400);
      const inside = (t) => { const d = Date.parse(dayOf(t)); return d >= from && (h('d.repto') ? d < to : d <= to); };
      const sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
      const sent = reservations.filter((r) => r.p === o && r.status === 'shipped' && inside(h('d.repnow') ? r.typed : r.at + (h('d.tz') ? 7200000 : 0)));
      const told = counts.filter((k) => k.p === o && inside(k.at));
      const net = sum(told, (k) => k.difference);
      const less = h('d.repnet') ? Math.max(0, -net) : sum(told, (k) => Math.max(0, -k.difference));
      const more = h('d.repnet') ? Math.max(0, net) : sum(told, (k) => Math.max(0, k.difference));
      const lost = h('d.repmoves') ? 0 : sum(moves.filter((m) => m.p === o && m.at !== null && inside(m.at)), (m) => m.lost);
      return [200, extra({ received_units: sum(receipts.filter((r) => r.p === o && inside(r.on)), (r) => r.units), shipped_units: sum(sent, (r) => r.shipped),
        sales_minor: sum(sent, (r) => r.total), lost_units: less + lost, found_units: more })];
    }
    return no(404);
  }

  let busy = 0;
  const srv = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (x) => parts.push(x));
    req.on('end', async () => {
      let r;
      busy++;
      if (h('d.burst') && busy > 20) r = [500, { error: 'too many connections' }];
      else try { r = await handle(req, Buffer.concat(parts).toString()); } catch (e) { r = [e instanceof E ? e.s : 500, { error: 'refused' }]; }
      busy--;
      res.writeHead(r[0], { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(r[1]));
    });
  });
  return new Promise((r) => srv.listen(port, '127.0.0.1', () => r({ port: srv.address().port, close: () => { srv.closeAllConnections(); return new Promise((d) => srv.close(d)); } })));
}
