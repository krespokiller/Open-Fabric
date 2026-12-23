// Takeaway orders, held-out exam. A sound service in memory; the flags d-* plant a defect and the flags v-* change to another sound design.
import http from 'node:http';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFlags } from '../../planted/flags.mjs';

export const defects = [
  // slots
  ['d-notice0'], ['d-grid'], ['d-places6'], ['d-bigone'], ['d-big8'], ['d-placescancelled'],
  // what an order can have, portions
  ['d-nomax'], ['d-stockline'], ['d-optonce'], ['d-optunknown'], ['d-pricelive'], ['d-stockcancel'], ['d-stockcook'], ['d-stockfail'], ['d-patchzero'],
  // zones and the limit of a day
  ['d-minafter'], ['d-freebefore'], ['d-freehills'], ['d-day4'], ['d-dayall'],
  // codes
  ['d-discround'], ['d-discfloat'], ['d-discdelivery'], ['d-lastslot'], ['d-lastopen'], ['d-codecase'], ['d-codeignored'], ['d-codeuses'], ['d-codetwice'], ['d-codegiveback'],
  // cancelling and the kitchen
  ['d-refund24'], ['d-refundfloor'], ['d-refundpending'], ['d-adminhalf'], ['d-cancelcooking'], ['d-cancelagain'], ['d-canceldone'], ['d-skip'], ['d-cookpending'],
  // report
  ['d-reportmade'], ['d-reportnext'], ['d-reportcancelled'], ['d-incomelive'], ['d-incomegross'], ['d-reportnull'],
  // two calls at the same moment, repeated calls
  ['d-raceplaces'], ['d-racestock'], ['d-raceday'], ['d-racecode'], ['d-raceidem'], ['d-racecancel'], ['d-racemove'], ['d-racepay'],
  ['d-noidem'], ['d-idemglobal'], ['d-idemnewbody'],
  // payment provider
  ['d-nosig'], ['d-sigoptional'], ['d-eventtwice'], ['d-amount'], ['d-latefail'], ['d-latesuccess'], ['d-noidemcharge'], ['d-chargedishes'], ['d-noretry'], ['d-ghost'],
  // people, bad input, lists
  ['d-readany'], ['d-cancelany'], ['d-custmove'], ['d-listall'], ['d-peopleopen'],
  ['d-json500'], ['d-negqty'], ['d-feb30'], ['d-noaddress'], ['d-badid'],
  ['d-listorder'], ['d-listcap'], ['d-kitchenpending'], ['d-menuhidden'],
];
export const sound = [
  ['v-codes'], ['v-uuid'], ['v-extra'], ['v-strorder'], ['v-slowretry'], ['v-idemoriginal'], ['v-firstanswer'], ['v-asynccharge'],
  ['v-refusedown'], ['v-refusekeep'], ['v-refusestored'], ['v-asynchook'], ['v-laterefund'], ['v-replay200'], ['v-cancelidem'], ['v-moveidem'],
  ['v-maxprice'], ['v-keyrequired'],
];
export const invisible = [
  { flags: ['d-chargelock'], reason: 'The service waits for the provider while it holds its only lock. The fake provider answers at once or not at all, so no check can see the wait.' },
  { flags: ['d-notimeout'], reason: 'The call to the provider has no time limit. The fake provider never keeps a connection open without an answer, so no check can see it.' },
];

const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
const ZONES = { collection: [0, 0], centre: [200, 1200], north: [350, 2000], hills: [500, 3000] };
const NEXT = { paid: 'cooking', cooking: 'ready', ready: 'done' };
const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');
const dayOf = (ms) => iso(ms - (ms % DAY)).slice(0, 10);
const tick = () => new Promise((r) => setTimeout(r, 4 + Math.random() * 8)); // as long as a query
class E extends Error { constructor(s, m) { super(m || 'refused'); this.s = s; } }

export async function start({ port = 0, adminKey, webhookSecret: secret, pspUrl, flags = [] }) {
  const set = readFlags(flags, defects, sound, invisible), on = (x) => set.has(x);
  const people = [], dishes = [], codes = [], orders = [], idem = new Map(), events = new Set();
  let n = 0;
  const bad = on('v-codes') ? 422 : 400, conflict = on('v-codes') ? 422 : 409, forbidden = on('v-codes') ? 404 : 403;
  const nid = () => (on('v-uuid') ? randomUUID() : ++n);
  // one global lock; a defect can take it away from one operation
  let tail = Promise.resolve();
  const lock = (f, without) => {
    if (without) return f();
    const p = tail.then(f); tail = p.catch(() => {}); return p;
  };

  const live = (o) => o.status !== 'failed' && o.status !== 'cancelled';
  const portions = (o) => o.lines.reduce((a, l) => a + l.quantity, 0);
  const places = (count) => (!on('d-bigone') && count > (on('d-big8') ? 7 : 8) ? 2 : 1);
  const giveBack = (o) => { for (const l of o.lines) l.dish.left += l.quantity; };
  const dishOut = (d) => ({ id: d.id, name: d.name, price_minor: d.price, portions_left: d.left, options: d.options.map((x) => ({ name: x.name, price_minor: x.price_minor })), ...(on('v-extra') ? { sold_out: d.left === 0 } : {}) });
  const out = (o) => {
    let { dishesMinor, total } = o;
    if (on('d-pricelive')) { dishesMinor = o.lines.reduce((a, l) => a + (l.dish.price + l.extra) * l.quantity, 0); total += dishesMinor - o.dishesMinor; }
    return {
      id: o.id, status: o.status, slot: iso(o.slot), zone: o.zone, address: o.address,
      items: o.lines.map((l) => ({ dish_id: l.dish.id, quantity: l.quantity, options: l.options, ...(on('v-extra') ? { name: l.dish.name } : {}) })),
      code: o.code ? o.code.code : null, dishes_minor: dishesMinor, discount_minor: o.discount, delivery_minor: o.delivery, total_minor: total, refund_minor: o.refund,
      ...(on('v-extra') ? { customer_id: o.cid, created_at: iso(o.made - (o.made % 1000)) } : {}),
    };
  };

  // --- reading what callers send
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const text = (v, max = 300) => { if (typeof v !== 'string' || !v.trim() || v.length > max || v.includes('\0')) throw new E(bad); return v; };
  const int = (v, min, max = 1e9) => { if (!Number.isInteger(v) || v < min || v > max) throw new E(bad); return v; };
  const price = (v) => int(v, 0, on('v-maxprice') ? 1e5 : 1e9);
  const parseDay = (t) => {
    if (typeof t !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(t)) throw new E(bad);
    const ms = Date.parse(t + 'T00:00:00Z');
    if (Number.isNaN(ms)) throw new E(bad);
    if (iso(ms).slice(0, 10) !== t && !on('d-feb30')) throw new E(bad);
    return ms;
  };
  const parseSlot = (t) => {
    const m = typeof t === 'string' && /^(\d{4}-\d\d-\d\d)T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)Z$/.exec(t);
    if (!m) throw new E(bad);
    if (!on('d-grid') && (m[3] % 15 || m[4] !== '00')) throw new E(bad);
    return parseDay(m[1]) + m[2] * HOUR + m[3] * MIN + m[4] * 1e3;
  };
  function parseLines(items) {
    if (!Array.isArray(items) || !items.length || items.length > 20) throw new E(bad);
    return items.map((i) => {
      if (!isObj(i) || !['string', 'number'].includes(typeof i.dish_id)) throw new E(bad);
      const quantity = int(i.quantity, on('d-negqty') ? -20 : 1);
      const options = i.options ?? [];
      if (!Array.isArray(options) || new Set(options).size !== options.length) throw new E(bad);
      const dish = dishes.find((d) => String(d.id) === String(i.dish_id));
      if (!dish) throw new E(on('v-codes') ? 422 : 404);
      let extra = 0;
      for (const name of options) {
        const o = dish.options.find((x) => x.name === name);
        if (!o && !on('d-optunknown')) throw new E(bad);
        extra += o ? o.price_minor : 0;
      }
      return { dish, quantity, options: [...options], extra, price: on('d-optonce') ? dish.price * quantity + extra : (dish.price + extra) * quantity };
    });
  }

  // --- the rules of a new order; `skip` leaves one of them out
  function work(c, body, skip) {
    if (!isObj(body)) throw new E(bad);
    const lines = parseLines(body.items);
    const slot = parseSlot(body.slot);
    const count = lines.reduce((a, l) => a + l.quantity, 0);
    if (!on('d-nomax') && count > 20) throw new E(bad);
    if (typeof body.zone !== 'string' || !Object.hasOwn(ZONES, body.zone)) throw new E(bad);
    const zone = body.zone;
    const address = zone === 'collection' ? (body.address == null ? null : text(body.address)) : on('d-noaddress') ? body.address ?? null : text(body.address);
    if (slot - Date.now() < (on('d-notice0') ? 0 : 45 * MIN)) throw new E(conflict);

    const dishesMinor = lines.reduce((a, l) => a + l.price, 0);
    let code = null, discount = 0;
    if (body.code !== undefined && body.code !== null) {
      const typed = on('d-codecase') ? text(body.code) : text(body.code).toUpperCase();
      code = codes.find((x) => x.code === typed) ?? null;
      const today = dayOf(on('d-lastslot') ? slot : Date.now());
      const uses = code ? orders.filter((o) => o.code === code && (live(o) || on('d-codegiveback'))) : [];
      const works = code && dishesMinor >= code.min && (on('d-lastopen') ? today < code.last : today <= code.last)
        && (skip === 'code' || uses.length < code.max + (on('d-codeuses') ? 1 : 0))
        && (on('d-codetwice') || !uses.some((o) => o.cid === c.id));
      if (!works) { if (!on('d-codeignored')) throw new E(conflict); code = null; }
    }
    if (code) discount = on('d-discround') ? Math.round(dishesMinor * code.percent / 100) : on('d-discfloat') ? Math.floor(dishesMinor * (code.percent / 100)) : Math.floor(dishesMinor * code.percent / 100);
    const [fee, min] = ZONES[zone];
    if (dishesMinor - (on('d-minafter') ? discount : 0) < min) throw new E(conflict);
    const free = (zone !== 'hills' || on('d-freehills')) && dishesMinor - (on('d-freebefore') ? 0 : discount) >= 5000;
    const delivery = free ? 0 : fee;
    if (code && on('d-discdelivery')) discount = Math.floor((dishesMinor + delivery) * code.percent / 100);

    const mine = orders.filter((o) => o.cid === c.id && live(o) && (on('d-dayall') || dayOf(o.slot) === dayOf(slot)));
    if (skip !== 'day' && mine.length >= (on('d-day4') ? 4 : 3)) throw new E(conflict);
    const taken = orders.filter((o) => o.slot === slot && (live(o) || (on('d-placescancelled') && o.status === 'cancelled'))).reduce((a, o) => a + places(portions(o)), 0);
    if (skip !== 'places' && taken + places(count) > (on('d-places6') ? 6 : 5)) throw new E(conflict);
    if (skip !== 'stock') {
      for (const l of lines) {
        const wanted = on('d-stockline') ? l.quantity : lines.filter((x) => x.dish === l.dish).reduce((a, x) => a + x.quantity, 0);
        if (wanted > l.dish.left) throw new E(conflict);
      }
    }
    return { lines, slot, zone, address, code, dishesMinor, discount, delivery, total: dishesMinor - discount + delivery };
  }

  const RACES = { 'd-raceplaces': 'places', 'd-racestock': 'stock', 'd-raceday': 'day', 'd-racecode': 'code', 'd-raceidem': 'idem' };
  const race = Object.keys(RACES).find(on);
  async function create(c, body, key) {
    if (on('v-keyrequired') && !key) throw new E(bad);
    const ik = on('d-idemglobal') ? key : `${c.id}|${key}`;
    const sig = JSON.stringify(body);
    const before = () => {
      if (!key || on('d-noidem') || !idem.has(ik)) return null;
      const e = idem.get(ik);
      if (e.sig !== sig) { if (on('d-idemnewbody')) return null; if (!on('v-idemoriginal')) throw new E(on('v-codes') ? 409 : 422); }
      return e;
    };
    const make = async () => {
      let e = before();
      if (e) return { o: e.o, e };
      let v = work(c, body);
      if (race) {
        await tick();
        if (race !== 'd-raceidem' && (e = before())) return { o: e.o, e };
        v = work(c, body, RACES[race]);
      }
      const o = { id: nid(), cid: c.id, made: Date.now(), status: 'pending', refund: 0, paid: false, charged: false, sending: true, ...v };
      for (const l of o.lines) l.dish.left -= l.quantity;
      orders.push(o);
      e = { sig, o, first: out(o) };
      if (key) idem.set(ik, e);
      if (on('d-chargelock')) await charge(o);
      return { o, e, fresh: true };
    };
    const { o, e, fresh } = await lock(make, race);
    if (!fresh) return [on('v-replay200') ? 200 : 201, on('v-firstanswer') ? e.first : out(o)];
    if (on('v-asynccharge')) { o.sending = false; return [201, out(o)]; }
    const how = await charge(o);
    o.sending = false;
    if (how !== 'ok') {
      // The provider said no: nothing was charged, so the order can end here.
      if (how === 'refused' && (on('v-refusedown') || on('v-refusestored'))) {
        await lock(async () => { o.status = 'failed'; giveBack(o); if (on('v-refusedown')) idem.delete(ik); });
        throw new E(502);
      }
      if (on('v-refusekeep')) throw new E(503); // it stays pending and the charge is asked for again
      if (on('d-ghost')) { o.charged = true; throw new E(502); }
    }
    return [201, out(o)];
  }

  // --- payment provider
  async function charge(o) {
    if (o.charged) return 'ok';
    try {
      const r = await fetch(pspUrl + '/charges', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': on('d-noidemcharge') ? randomUUID() : String(o.id) },
        body: JSON.stringify({ order_id: on('v-strorder') ? String(o.id) : o.id, amount_minor: on('d-chargedishes') ? o.total - o.delivery : o.total }),
        ...(on('d-notimeout') ? {} : { signal: AbortSignal.timeout(5000) }),
      });
      await r.text();
      if (!r.ok) return 'refused';
      o.charged = true; return 'ok';
    } catch { return 'unknown'; }
  }
  const retry = on('d-noretry') ? null : setInterval(async () => {
    for (const o of orders) if (!o.charged && o.status === 'pending' && !o.sending) { o.sending = true; await charge(o); o.sending = false; }
  }, on('v-slowretry') ? 6000 : 600);

  async function hook(req, raw) {
    const ts = req.headers['x-timestamp'], sig = req.headers['x-signature'];
    if (!on('d-nosig') && !(on('d-sigoptional') && !sig)) {
      const want = Buffer.from('sha256=' + createHmac('sha256', secret).update(`${ts}.${raw}`).digest('hex'));
      const got = Buffer.from(String(sig));
      if (!ts || !sig || got.length !== want.length || !timingSafeEqual(got, want)) throw new E(401);
      if (!(Math.abs(Date.now() / 1000 - ts) <= 300)) throw new E(401);
    }
    let e; try { e = JSON.parse(raw); } catch { throw new E(bad); }
    if (!isObj(e) || e.id === undefined) throw new E(bad);
    const apply = async () => {
      const known = events.has(e.id);
      if (known && !on('d-eventtwice')) return;
      const o = orders.find((x) => String(x.id) === String(e.order_id));
      if (!o) { if (on('v-codes')) return; throw new E(404); }
      if (!['charge.succeeded', 'charge.failed'].includes(e.type)) return;
      if (!on('d-amount') && e.amount_minor !== o.total) throw new E(bad);
      const good = e.type === 'charge.succeeded';
      let st = o.status;
      if (on('d-racepay')) { await tick(); if (o.status !== 'cancelled') st = o.status; }
      events.add(e.id);
      if (st === 'cancelled' && good) {
        if (on('d-latesuccess')) { o.status = 'paid'; o.paid = true; } else if (on('v-laterefund') && !o.paid) { o.paid = true; o.refund = o.total; }
        return;
      }
      const again = known && st === 'failed' && !good; // the same event, handled a second time
      if (st !== 'pending' && !again && !(on('d-latefail') && st === 'paid' && !good)) return;
      o.status = good ? 'paid' : 'failed';
      if (good) o.paid = true; else if (!on('d-stockfail')) giveBack(o);
    };
    if (on('v-asynchook')) { lock(async () => { await tick(); await apply().catch(() => {}); }); return; }
    await lock(apply, on('d-racepay'));
  }

  // --- cancelling and the kitchen
  const cancel = (o, w) => lock(async () => {
    const st = o.status;
    if (on('d-racecancel')) { await tick(); if (o.status !== st && o.status !== 'cancelled') throw new E(conflict); }
    if (st === 'cancelled' && on('v-cancelidem')) return [200, out(o)];
    const allowed = ['pending', 'paid', ...(w.admin || on('d-cancelcooking') ? ['cooking', 'ready'] : []), ...(on('d-cancelagain') ? ['cancelled'] : []), ...(on('d-canceldone') ? ['done'] : [])];
    if (!allowed.includes(st)) throw new E(conflict);
    const early = o.slot - Date.now() >= (on('d-refund24') ? 24 : 2) * HOUR;
    const half = on('d-refundfloor') ? Math.floor(o.total / 2) : Math.ceil(o.total / 2);
    o.refund = !o.paid && !on('d-refundpending') ? 0 : (w.admin && !on('d-adminhalf')) || early ? o.total : half;
    if (!on('d-stockcancel') && (['pending', 'paid', 'cancelled'].includes(st) || on('d-stockcook'))) giveBack(o);
    o.status = 'cancelled';
    return [200, out(o)];
  }, on('d-racecancel'));
  const move = (o, to) => lock(async () => {
    const st = o.status;
    if (on('d-racemove')) { await tick(); if (o.status !== st && o.status !== 'cancelled') throw new E(conflict); }
    if (!['cooking', 'ready', 'done'].includes(to)) throw new E(bad);
    if (on('v-moveidem') && st === to) return [200, out(o)];
    const okStep = NEXT[st] === to || (on('d-skip') && st === 'paid') || (on('d-skip') && st === 'cooking' && to === 'done') || (on('d-cookpending') && st === 'pending' && to === 'cooking');
    if (!okStep) throw new E(conflict);
    o.status = to;
    return [200, out(o)];
  }, on('d-racemove'));

  function report(day) {
    const all = orders.filter((o) => { const t = on('d-reportmade') ? o.made : o.slot; return o.paid && t >= day && (on('d-reportnext') ? t <= day + DAY : t < day + DAY); });
    const kept = all.filter((o) => o.status !== 'cancelled' || on('d-reportcancelled'));
    const sum = (l, f) => (on('d-reportnull') && !l.length ? null : l.reduce((a, o) => a + f(o), 0));
    return {
      date: dayOf(day), orders: kept.length, portions: sum(kept, portions), discount_minor: sum(kept, (o) => o.discount), delivery_minor: sum(kept, (o) => o.delivery),
      income_minor: sum(on('d-incomelive') ? all.filter((o) => o.status !== 'cancelled') : all, (o) => o.total - (on('d-incomegross') ? 0 : o.refund)),
    };
  }

  // --- routes
  function who(req) {
    const key = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
    if (key === adminKey) return { admin: true };
    const p = key && people.find((x) => x.api_key === key);
    if (!p) throw new E(401);
    return p.role === 'kitchen' ? { kitchen: p } : { c: p };
  }
  const need = (yes) => { if (!yes) throw new E(forbidden); };
  async function handle(req, raw) {
    const u = new URL(req.url, 'http://x'), p = u.pathname, M = req.method;
    if (p === '/health') return [200, { ok: true }];
    if (M === 'POST' && p === '/webhooks/payments') { await hook(req, raw); return [200, {}]; }
    const w = who(req);
    const body = () => { let v; try { v = JSON.parse(raw); } catch { throw on('d-json500') ? new Error('syntax') : new E(bad); } if (!isObj(v)) throw new E(bad); return v; };
    const byId = (list, id) => {
      let s; try { s = decodeURIComponent(id); } catch { throw new E(404); }
      if (on('d-badid') && !/^\d{1,9}$/.test(s)) throw new Error('invalid input syntax for type integer');
      const x = list.find((y) => String(y.id) === s); if (!x) throw new E(404); return x;
    };
    let m;
    if (p === '/people' && M === 'POST') {
      need(w.admin || on('d-peopleopen')); const b = body();
      if (!['customer', 'kitchen'].includes(b.role)) throw new E(bad);
      const x = { id: nid(), name: text(b.name), role: b.role, api_key: 'k_' + randomUUID() };
      people.push(x); return [201, x];
    }
    if (p === '/dishes' && M === 'POST') {
      need(w.admin); const b = body(); const options = b.options ?? [];
      if (!Array.isArray(options) || options.length > 50) throw new E(bad);
      const opts = options.map((x) => { if (!isObj(x)) throw new E(bad); return { name: text(x.name), price_minor: price(x.price_minor) }; });
      if (new Set(opts.map((x) => x.name)).size !== opts.length) throw new E(bad);
      const d = { id: null, name: text(b.name), price: price(b.price_minor), left: int(b.portions_left, 0), options: opts };
      d.id = nid(); dishes.push(d); return [201, dishOut(d)];
    }
    if (p === '/dishes' && M === 'GET') return [200, { dishes: dishes.filter((d) => d.left > 0 || !on('d-menuhidden')).map(dishOut) }];
    if ((m = /^\/dishes\/([^/]+)$/.exec(p)) && M === 'PATCH') {
      need(w.admin); const d = byId(dishes, m[1]), b = body();
      if (b.price_minor === undefined && b.portions_left === undefined) throw new E(bad);
      const cents = b.price_minor === undefined ? d.price : price(b.price_minor), left = b.portions_left === undefined ? null : int(b.portions_left, 0);
      return lock(async () => { d.price = cents; if (on('d-patchzero') ? left : left !== null) d.left = left; return [200, dishOut(d)]; });
    }
    if (p === '/codes' && M === 'POST') {
      need(w.admin); const b = body(); const typed = text(b.code, 60);
      const x = { code: on('d-codecase') ? typed : typed.toUpperCase(), percent: int(b.percent, 1, 50), min: int(b.min_minor, 0), max: int(b.max_uses, 1), last: dayOf(parseDay(b.last_day)) };
      if (codes.some((y) => y.code === x.code)) throw new E(conflict);
      codes.push(x); return [201, { code: x.code, percent: x.percent, min_minor: x.min, max_uses: x.max, last_day: x.last }];
    }
    if (p === '/orders' && M === 'POST') { need(w.c); return create(w.c, body(), req.headers['idempotency-key']); }
    if (p === '/orders' && M === 'GET') {
      need(w.c || w.kitchen);
      let l = orders.filter((o) => (w.kitchen ? ['paid', 'cooking', 'ready', ...(on('d-kitchenpending') ? ['pending'] : [])].includes(o.status) : o.cid === w.c.id || on('d-listall')));
      if (!on('d-listorder')) l.sort((a, b) => a.slot - b.slot);
      if (on('d-listcap')) l = l.slice(0, 20);
      return [200, { orders: l.map(out) }];
    }
    if ((m = /^\/orders\/([^/]+)(\/cancel|\/move)?$/.exec(p)) && M === (m[2] ? 'POST' : 'GET')) {
      if (m[2] === '/move') need(w.kitchen || (on('d-custmove') && w.c));
      if (m[2] === '/cancel') need(w.c || w.admin);
      const o = byId(orders, m[1]);
      if (w.c && w.c.id !== o.cid) need((on('d-readany') && !m[2]) || (on('d-cancelany') && m[2] === '/cancel'));
      if (!m[2]) return [200, out(o)];
      return m[2] === '/move' ? move(o, body().status) : cancel(o, w);
    }
    if (p === '/reports/day' && M === 'GET') { need(w.admin); return [200, report(parseDay(u.searchParams.get('date')))]; }
    throw new E(404);
  }
  const srv = http.createServer((req, res) => {
    let raw = ''; req.setEncoding('utf8'); req.on('data', (d) => { raw += d; });
    req.on('end', async () => {
      let a; try { a = await handle(req, raw); } catch (e) { a = [e.s || 500, { error: e.s ? e.message : 'internal' }]; }
      res.writeHead(a[0], { 'Content-Type': 'application/json' }); res.end(JSON.stringify(a[1]));
    });
  });
  await new Promise((r) => srv.listen(port, '127.0.0.1', r));
  return { port: srv.address().port, close: () => { clearInterval(retry); srv.closeAllConnections(); return new Promise((r) => srv.close(r)); } };
}
