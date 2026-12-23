// Gift cards, set B. A sound service in memory; a flag V:name changes to another sound design and any other flag plants a defect.
// Set B: never show this file, or its flag names, to anyone who writes a gauge or the check library (see README.md).
import http from 'node:http';
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFlags } from './flags.mjs';

export const defects = [
  ['coerceAmount'], ['floatAmount'], ['negative'], ['hugeCrash'], ['expiresOnLastDay'], ['expiredShowsZero'],
  ['balanceBeforePaid'], ['looseDates'], ['rollDates'], ['noPspKey'], ['randomPspKey'], ['chargeBonus'],
  ['noIdem:buy'], ['noIdem:spend'], ['noIdem:back'], ['globalKeys'], ['keysPerCustomerOnly', 'V:otherBodyReplays'],
  ['idemRace:buy'], ['idemRace:spend'], ['idemRace:back'], ['otherBodyRuns'], ['noRoles'], ['idCrash'],
  ['parseIntIds'], ['nulCrash'], ['failedCounts'], ['jsonCrash'], ['nullBodyCrash'], ['guessKeys'], ['minOff'],
  ['maxOff'], ['limitRace'], ['limitWithBonus'], ['limitOff'], ['noLimit'], ['bonusRoundsUp'], ['bonusOver'],
  ['massAssign'], ['acceptAndForget'], ['failsButHolds'], ['pspCrashHang'], ['closeAndRepeat'],
  ['closeAndRepeat', 'V:moneyWins'], ['closeAndRepeat', 'V:stringIds'], ['deleteAndRepeat', 'V:ack'],
  ['deleteAndRepeat', 'V:ack', 'V:stringIds'], ['newKeyPerAttempt'], ['newKeyPerAttempt', 'V:accept'],
  ['newKeyPerAttempt', 'V:accept', 'V:sweep20'], ['newKeyPerAttempt', 'V:outbox'], ['deleteAndReplayError', 'V:ack'],
  ['V:close', 'V:closeReplaysError'], ['deleteAndReplayError', 'V:ack', 'V:stringIds'],
  ['V:close', 'V:closeReplaysError', 'V:stringIds'], ['closeAndRepeat', 'V:ack', 'V:moneyWins', 'V:stringIds'],
  ['seeCards'], ['patchUnpaid'], ['patchNoRevive'], ['balanceStale'], ['spendRace'], ['onlyBuyerSpends'],
  ['spendExpired'], ['partialSpend'], ['refuse500'], ['seeSpends'], ['buyerSeesSpends'], ['29days'], ['noExtend'],
  ['alwaysExtend'], ['extendBeforeCheck'], ['backRace'], ['backNoLimit'], ['replayExtends'], ['backKeyNoSpend'],
  ['reportAll'], ['reportIgnoresBack'], ['reportStale'], ['reportStrings'], ['noSignature'], ['reserialize'],
  ['sigLengthCrash'], ['patchOverwrites'], ['patchOverwrites', 'deltaSpend', 'deltaBack'], ['spendOverwritesDay'],
  ['backOverwritesDay'], ['orderCrash'], ['anyOtherTypeFails'], ['eventRace'], ['dedupByEventOnly'], ['noAmountCheck'],
  ['noDedup'], ['bonusNotGiven'], ['guessCodes'], ['timeCodes'], ['364'], ['lateFailWins'],
];
export const sound = [
  ['V:stringIds', 'V:403', 'V:extraFields'], ['V:all400', 'V:keyRequired', 'V:ack'],
  ['V:all422', 'V:otherBodyReplays'], ['V:close', 'V:closeReplaysError', 'V:moneyWins'],
  ['V:close', 'V:closeReplaysError', 'V:lateRefused'],
  ['V:close', 'V:closeReplaysError', 'V:moneyWins', 'V:stringIds'], ['V:closeWhenRefused'],
  ['V:accept', 'V:inProgress409'], ['V:outbox'], ['V:accept', 'V:slowSweep'], ['V:keepSweep'], ['V:breaker'],
  ['V:noTimestamp', 'V:ackBroken', 'V:looseName', 'V:patchLocked'],
  ['V:replaySnapshot', 'V:dayTolerance', 'V:shortCodes'],
  ['V:oddCodes', 'V:backKeyGlobal', 'V:moneyWins', 'V:stringIds'],
  ['V:accept', 'V:stringIds', 'V:ack', 'V:all400', 'V:replaySnapshot'],
];
export const invisible = [];

const DAY = 86400000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nap = (ms) => new Promise((r) => setTimeout(r, ms).unref()); // for the background loops: does not keep the process alive
class E extends Error { constructor(s, m) { super(m); this.s = s; } }
export async function start({ port = 0, adminKey, webhookSecret, pspUrl, flags = [] }) {
  const set = readFlags(flags, defects, sound, invisible), v = (x) => set.has(`V:${x}`), d = (x) => set.has(x);
  const customers = [], cards = [], spends = [], idem = new Map(), seen = new Set();
  let seq = 0, closed = false;
  const newId = () => (v('stringIds') ? randomUUID() : ++seq);
  const today = (o = 0) => new Date(Date.now() + o * DAY).toISOString().slice(0, 10);
  const refuse = (s, m) => { throw new E(v('all400') && s !== 401 ? 400 : v('all422') && s !== 401 ? 422 : s, m); };
  // lock: one global queue
  let tail = Promise.resolve();
  const locked = (flag, fn) => {
    if (d(flag)) return fn();
    const p = tail.then(fn); tail = p.catch(() => {}); return p;
  };
  const gap = () => sleep(2);
  const isObj = (b) => b && typeof b === 'object' && !Array.isArray(b);
  const amountOf = (b, f = 'amount_minor') => {
    let a = b[f];
    if (d('coerceAmount') && typeof a === 'string') a = Number(a);
    if (d('floatAmount') && typeof a === 'number') return a;
    if (!Number.isSafeInteger(a)) refuse(422, 'amount');
    if (a <= 0 && !d('negative')) refuse(422, 'amount');
    if (a > 1e11) { if (d('hugeCrash')) throw new Error('integer out of range'); refuse(422, 'amount'); }
    return a;
  };
  const expired = (c) => c.expires_on && (d('expiresOnLastDay') ? today() >= c.expires_on : c.expires_on < today());
  const st = (c) => (c.state === 'active' && expired(c) ? 'expired' : c.state);
  const showCard = (c) => ({ id: c.id, status: st(c), amount_minor: c.amount, bonus_minor: c.bonus,
    balance_minor: d('expiredShowsZero') && st(c) === 'expired' ? 0 : d('balanceBeforePaid') && c.state === 'pending' ? c.amount + c.bonus : c.balance, code: c.code, expires_on: c.expires_on, ...(v('extraFields') ? { created_at: new Date().toISOString(), owner: 'x' } : {}) });
  const showSpend = (s) => ({ id: s.id, amount_minor: s.amount, given_back_minor: s.back, ...(v('extraFields') ? { card: 1 } : {}) });
  const realDay = (x) => {
    if (d('looseDates')) { const t = new Date(x); if (isNaN(t)) refuse(422, 'date'); return t.toISOString().slice(0, 10); }
    if (typeof x !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(x)) refuse(422, 'date');
    const t = new Date(`${x}T00:00:00Z`);
    if (isNaN(t) || (t.toISOString().slice(0, 10) !== x && !d('rollDates'))) refuse(422, 'date');
    return t.toISOString().slice(0, 10);
  };
  let openUntil = 0;
  async function askPsp(c) {
    if (Date.now() < openUntil) throw new Error('breaker open');
    try { await askPsp1(c); } catch (x) { if (v('breaker')) openUntil = Date.now() + 40000; throw x; }
  }
  if (v('outbox')) (async () => { while (!closed) { await nap(4000); for (const c of cards.filter((x) => !x.charged && x.state === 'pending')) await askPsp(c).catch(() => {}); } })();
  async function askPsp1(c) {
    const r = await fetch(`${pspUrl}/charges`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(d('noPspKey') ? {} : { 'Idempotency-Key': d('randomPspKey') || (d('newKeyPerAttempt') && c.asks++) ? randomUUID() : String(c.id) }) },
      body: JSON.stringify({ order_id: c.id, amount_minor: d('chargeBonus') ? c.amount + c.bonus : c.amount }), signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error('psp');
    c.charged = true;
  }
  // idempotency: returns stored entry or runs
  async function once(scope, who, key, body, run) {
    if (d(`noIdem:${scope}`) || !key) { const r = await run({}); return r; }
    const k = d('globalKeys') ? `${scope}|${key}` : d('keysPerCustomerOnly') ? `${who}|${key}` : `${scope}|${who}|${key}`;
    if (d(`idemRace:${scope}`)) await gap();
    const e = idem.get(k);
    const print = JSON.stringify(body);
    if (e) {
      if (v('foreignKey409') === false) { /* nothing */ }
      if (e.print !== print) {
        if (d('otherBodyRuns')) { return run({}); }
        if (!v('otherBodyReplays')) refuse(409, 'key used with another body');
      }
      if (v('inProgress409') && e.running) refuse(409, 'in progress');
      return e.promise;
    }
    const entry = { print, running: true };
    if (d(`idemRace:${scope}`)) { const r = await run(entry); entry.promise = Promise.resolve(r); entry.running = false; idem.set(k, entry); return r; }
    entry.promise = run(entry).finally(() => { entry.running = false; });
    idem.set(k, entry);
    try { return await entry.promise; } catch (x) { if (!entry.keep) idem.delete(k); throw x; }
  }
  const auth = (req) => {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    if (!m) throw new E(401, 'key');
    if (m[1] === adminKey) return { admin: true };
    const c = customers.find((x) => x.api_key === m[1]);
    if (!c) throw new E(401, 'key');
    return c;
  };
  const needAdmin = (w) => { if (!w.admin && !d('noRoles')) refuse(403, 'admin only'); };
  const needCustomer = (w) => { if (w.admin) refuse(403, 'customers only'); };
  const find = (list, id, crash) => {
    if (d('idCrash') && !/^[0-9]{1,15}$/.test(id)) throw new Error('invalid input syntax for integer');
    const x = list.find((y) => (d('parseIntIds') ? y.id === parseInt(id, 10) : String(y.id) === id));
    if (!x) refuse(404, 'not found'); return x;
  };
  const text = (b, f) => { const x = b[f]; if (typeof x !== 'string' || !x.trim() || x.length > 500) refuse(422, f); if (x.includes('\0')) { if (d('nulCrash')) throw new Error('0x00'); refuse(422, f); } return x; };
  const counted = (c) => (d('failedCounts') ? true : c.state !== 'failed') && c.day === today();
  async function handle(req, raw) {
    const path = new URL(req.url, 'http://x').pathname.split('/').slice(1).map((p) => { try { return decodeURIComponent(p); } catch { refuse(400, 'path'); } });
    const route = `${req.method} ${path[0]}${path.length > 2 ? `/:id/${path[2]}` : path.length > 1 ? '/:id' : ''}`;
    const parse = () => { let b; try { b = JSON.parse(raw); } catch { if (d('jsonCrash')) throw new Error('json'); refuse(400, 'json'); } if (!isObj(b)) { if (d('nullBodyCrash')) throw new Error('null body'); refuse(400, 'body'); } return b; };
    if (route === 'GET health') return [200, { ok: true }];
    if (route === 'POST webhooks/:id') return webhook(req, raw, parse);
    const who = auth(req);
    const key = req.headers['idempotency-key'];
    if (route === 'POST customers') {
      needAdmin(who); const b = parse();
      const email = text(b, 'email'), name = v('looseName') && ['string', 'number', 'boolean', 'undefined'].includes(typeof (b.name ?? undefined)) ? String(b.name ?? '').replaceAll('\0', '') : text(b, 'name');
      const n = customers.length + 1;
      const c = { id: newId(), email, name, api_key: d('guessKeys') ? `key_${String(n).padStart(8, '0')}` : randomBytes(16).toString('hex') };
      customers.push(c); return [201, c];
    }
    if (route === 'POST gift-cards') {
      needCustomer(who); const b = parse(); const amount = amountOf(b);
      if (amount < (d('minOff') ? 1001 : 1000) || amount > (d('maxOff') ? 60000 : 50000)) refuse(422, 'amount');
      if (v('keyRequired') && !key) refuse(400, 'key');
      return once('buy', who.id, key, { amount }, async (entry) => {
        const card = await locked('limitRace', async () => {
          const used = cards.filter((c) => c.owner === who.id && counted(c)).reduce((a, c) => a + c.amount + (d('limitWithBonus') ? c.bonus : 0), 0);
          await gap();
          if (d('limitOff') ? used + amount >= 100000 : !d('noLimit') && used + amount > 100000) refuse(409, 'daily limit');
          const bonus = d('bonusRoundsUp') ? (amount >= 10000 ? Math.round(amount / 10) : 0) : d('bonusOver') ? (amount > 10000 ? Math.floor(amount / 10) : 0) : amount >= 10000 ? Math.floor(amount / 10) : 0;
          const c = { id: newId(), owner: who.id, amount, bonus, balance: 0, state: 'pending', code: null, expires_on: null, day: today(), asks: 0 };
          if (d('massAssign')) { if (b.bonus_minor) c.bonus = b.bonus_minor; }
          cards.push(c); return c;
        });
        const answer = () => [201, v('replaySnapshot') ? snapshot : showCard(card)];
        const snapshot = showCard(card);
        if (v('outbox')) return answer();
        try {
          await askPsp(card);
        } catch (x) {
          if (v('closeWhenRefused') && x.message === 'psp') { card.state = 'failed'; throw new E(502, 'provider'); }
          if (v('accept')) { (async () => { while (!closed && !card.charged) { await nap(v('slowSweep') ? 60000 : v('sweep20') ? 20000 : 1500); await askPsp(card).catch(() => {}); } })(); return answer(); }
          if (d('acceptAndForget')) return answer();
          if (d('deleteAndRepeat') || d('deleteAndReplayError')) { cards.splice(cards.indexOf(card), 1); entry.keep = d('deleteAndReplayError'); throw new E(502, 'provider'); }
          if (d('failsButHolds')) throw new E(502, 'provider');
          if (d('pspCrashHang')) { await new Promise(() => {}); }
          if (v('close')) { card.state = 'failed'; entry.keep = v('closeReplaysError'); throw new E(502, 'provider'); }
          if (d('closeAndRepeat')) { card.state = 'failed'; throw new E(502, 'provider'); }
          // keep: the same key goes on with the same card
          entry.keep = true;
          entry.promise = null;
          const k = `buy|${who.id}|${key}`;
          if (v('keepSweep')) {
            (async () => { while (!closed && !card.charged) { await nap(60000); await askPsp(card).catch(() => {}); } })();
            Object.defineProperty(entry, 'promise', { configurable: true, get() { return card.charged ? Promise.resolve(answer()) : Promise.reject(new E(409, 'still running')); }, set() {} });
            throw new E(503, 'provider');
          }
          entry.resume = async () => { await askPsp(card).catch(() => { throw new E(502, 'provider'); }); entry.resume = null; return answer(); };
          Object.defineProperty(entry, 'promise', { configurable: true, get() { const p = entry.resume ? entry.resume() : Promise.resolve(answer()); return p; }, set() {} });
          throw new E(503, 'provider');
        }
        return answer();
      }).then((r) => (v('replay200') ? r : r));
    }
    if (route === 'GET gift-cards/:id') { const c = find(cards, path[1]); if (!who.admin && c.owner !== who.id && !d('seeCards')) refuse(v('403') ? 403 : 404, 'x'); return [200, showCard(c)]; }
    if (route === 'PATCH gift-cards/:id') {
      needAdmin(who); const c = find(cards, path[1]); const b = parse(); const e = realDay(b.expires_on);
      if (!['active'].includes(c.state) && !d('patchUnpaid')) refuse(409, 'not paid');
      if (d('patchNoRevive') && st(c) === 'expired') refuse(409, 'expired');
      if (d('patchOverwrites')) { const bal = c.balance; await gap(); c.balance = bal; }
      if (v('patchLocked')) return locked('x', async () => { await gap(); c.expires_on = e; return [200, showCard(c)]; });
      c.expires_on = e; return [200, showCard(c)];
    }
    if (route === 'GET balance/:id') { const c = cards.find((x) => x.code && x.code === path[1]); if (!c) refuse(404, 'x'); return [200, { status: d('balanceStale') ? c.state : st(c), balance_minor: c.balance, expires_on: c.expires_on }]; }
    if (route === 'POST spends') {
      needCustomer(who); const b = parse(); const code = d('nulCrash') && typeof b.code === 'string' && b.code.includes('\0') ? (() => { throw new Error('0x00'); })() : b.code; if (typeof code !== 'string' || code.length > 500) refuse(422, 'code'); const amount = amountOf(b);
      return once('spend', who.id, key, { code, amount }, () => locked('spendRace', async () => {
        const c = cards.find((x) => x.code === code); if (!c) refuse(404, 'code');
        if (d('onlyBuyerSpends') && c.owner !== who.id) refuse(403, 'x');
        if (st(c) !== 'active' && !d('spendExpired')) refuse(409, 'not active');
        const bal = c.balance, was = c.expires_on; await gap(); if (d('spendOverwritesDay')) c.expires_on = was;
        if (d('partialSpend') && amount > bal) { c.balance = 0; const s = { id: newId(), who: who.id, card: c, amount: bal, back: 0 }; spends.push(s); return [201, showSpend(s)]; }
        if (amount > bal) refuse(d('refuse500') ? 500 : 409, 'balance');
        c.balance = d('deltaSpend') ? c.balance - amount : bal - amount;
        const s = { id: newId(), who: who.id, card: c, amount, back: 0 }; spends.push(s);
        return [201, showSpend(s)];
      }));
    }
    if (route === 'GET spends/:id') { const s = find(spends, path[1]); if (!who.admin && s.who !== who.id && !d('seeSpends') && !(d('buyerSeesSpends') && s.card.owner === who.id)) refuse(v('403') ? 403 : 404, 'x'); return [200, showSpend(s)]; }
    if (route === 'POST spends/:id/give-back') {
      needAdmin(who); const s = find(spends, path[1]); const b = parse(); const amount = amountOf(b);
      const extend = () => { if (s.card.expires_on < today(d('29days') ? 29 : 30) && !d('noExtend')) s.card.expires_on = today(d('29days') ? 29 : 30); if (d('alwaysExtend')) s.card.expires_on = today(30); };
      if (d('extendBeforeCheck')) extend();
      const run = () => locked('backRace', async () => {
        const back = s.back, bal = s.card.balance, was = s.card.expires_on; await gap(); if (d('backOverwritesDay')) s.card.expires_on = was;
        if (back + amount > s.amount && !d('backNoLimit')) refuse(409, 'too much');
        s.back = back + amount; s.card.balance = d('deltaBack') ? s.card.balance + amount : bal + amount;
        extend();
        return [200, showSpend(s)];
      });
      if (d('replayExtends')) extend();
      return once('back', d('backKeyNoSpend') ? 'admin' : v('backKeyGlobal') ? 'admin' : `admin|${s.id}`, key, v('backKeyGlobal') ? { amount, s: s.id } : { amount }, run);
    }
    if (route === 'GET reports/:id') {
      needAdmin(who); const paid = cards.filter((c) => c.state === 'active' || (d('reportAll') && c.state !== 'active')); const sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
      const r = { sold_minor: sum(paid, (c) => c.amount), bonus_minor: sum(paid, (c) => c.bonus), spent_minor: sum(spends, (s) => s.amount - (d('reportIgnoresBack') ? 0 : s.back)),
        outstanding_minor: sum(paid.filter((c) => d('reportStale') || st(c) === 'active'), (c) => c.balance), expired_minor: d('reportStale') ? 0 : sum(paid.filter((c) => st(c) === 'expired'), (c) => c.balance) };
      if (d('reportStrings')) for (const k in r) r[k] = String(r[k]);
      return [200, r];
    }
    throw new E(404, 'route');
  }
  async function webhook(req, raw, parse) {
    const ts = req.headers['x-timestamp'], sig = req.headers['x-signature'];
    if (!d('noSignature')) {
      if (!ts || !sig) refuse(401, 'signature');
      const signed = d('reserialize') ? (() => { try { return JSON.stringify(JSON.parse(raw)); } catch { return raw; } })() : raw;
      const want = Buffer.from(`sha256=${createHmac('sha256', webhookSecret).update(`${ts}.${signed}`).digest('hex')}`), got = Buffer.from(sig);
      if (d('sigLengthCrash') ? !timingSafeEqual(want, got) : want.length !== got.length || !timingSafeEqual(want, got)) refuse(401, 'signature');
    }
    if (!d('noTimestamp') && !v('noTimestamp') && !(Math.abs(Date.now() / 1000 - Number(ts)) < (v('dayTolerance') ? 86400 : 300))) refuse(401, 'old');
    let e; try { e = parse(); } catch (x) { if (v('ackBroken') && x instanceof E) return [200, { ignored: true }]; throw x; }
    const bad = (s, m) => { if (v('ack')) return [200, { ignored: m }]; refuse(s, m); };
    if (d('orderCrash') && !/^[0-9]{1,15}$/.test(String(e.order_id))) throw new Error('integer');
    if (!['charge.succeeded', 'charge.failed'].includes(e.type) && !d('anyOtherTypeFails')) return bad(422, 'type');
    const c = cards.find((x) => String(x.id) === String(e.order_id)); if (!c) return bad(404, 'order');
    return locked('eventRace', async () => {
      if (d('dedupByEventOnly')) { if (seen.has(e.id)) return [200, {}]; seen.add(e.id); }
      const state = c.state; await gap();
      if (e.type === 'charge.succeeded') {
        if (e.amount_minor !== c.amount && !d('noAmountCheck')) return bad(409, 'amount');
        if (state === 'active' && !d('dedupByEventOnly') && !d('noDedup')) return [200, {}];
        if (state === 'failed' && v('lateRefused')) return bad(409, 'closed');
        if (state === 'failed' && !v('moneyWins')) return [200, {}];
        const paid = { balance: c.amount + (d('bonusNotGiven') ? 0 : c.bonus), code: d('guessCodes') ? `GIFT-${String(cards.indexOf(c) + 1).padStart(8, '0')}` : d('timeCodes') ? `GC${Date.now()}${String(cards.indexOf(c) % 10)}` : v('shortCodes') ? randomBytes(5).toString('base64url').replace(/[-_]/g, 'A').toUpperCase() : v('oddCodes') ? `${randomBytes(6).toString('base64')}/+ %` : `BOOK-${randomBytes(4).toString('hex')}-${randomBytes(4).toString('hex')}`, expires_on: today(d('364') ? 364 : 365) };
        if (d('eventRace')) { c.state = 'active'; c.balance += paid.balance; await gap(); c.code = paid.code; c.expires_on = paid.expires_on; } else Object.assign(c, paid, { state: 'active' });
      } else {
        if (state === 'active' && !d('lateFailWins')) return [200, {}];
        c.state = 'failed'; if (!d('eventRace')) { c.balance = 0; c.code = null; c.expires_on = null; }
      }
      return [200, {}];
    });
  }
  const server = http.createServer((req, res) => {
    const parts = []; req.on('data', (x) => parts.push(x)); req.on('end', async () => {
      let out;
      try { out = await handle(req, Buffer.concat(parts).toString('utf8')); } catch (x) { out = x instanceof E ? [x.s, { error: x.message }] : [500, { error: String(x) }]; }
      res.writeHead(out[0], { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out[1]));
    });
  });
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  return { port: server.address().port, close: () => { closed = true; server.closeAllConnections(); return new Promise((r) => server.close(r)); } };
}
