// Gift cards, set A. A sound service in memory; the flags plant a defect or change to another sound design.
// A flag is a name, or name=value.
import http from 'node:http';
import { createHmac, randomBytes, timingSafeEqual, randomUUID } from 'node:crypto';
import { readFlags } from './flags.mjs';

export const defects = [
  ['chargeBonus'], ['randomPspKey'], ['roundBonus'], ['noBonusBalance'], ['pendingBalance'], ['failedCounts'],
  ['pendingFree'], ['limitBonus'], ['limitStrict'], ['onlyBuyer'], ['partial'], ['lastDayExclusive'], ['neverExpires'],
  ['expiredZero'], ['spendExpired'], ['patchPending'], ['overGive'], ['gbAlways'], ['gbNever'], ['gbNotExpired'],
  ['reportAll'], ['reportNoGiven'], ['reportNoExpired'], ['noAdminCheck'], ['openBalance'], ['readAnyCard'],
  ['readAnySpend'], ['buyerReadsSpend'], ['limitBeforeKey'], ['checkBeforeKey'], ['gbCheckBeforeKey'], ['gbKeyAlone'],
  ['globalKey'], ['keyNoCustomer'], ['noSig'], ['oldOk'], ['sigNoTs'], ['sigThrow'], ['reserialize'], ['anyType'],
  ['unknownCard500'], ['dedupeEventOnly'], ['refill'], ['dup409'], ['failedAfterPaid'], ['anyAmount'], ['forgetKey'],
  ['forgetAll'], ['replayNoCharge'], ['acceptDown'], ['pool'], ['looseAmount'], ['fraction'], ['negative'],
  ['looseDate'], ['json500'], ['unknown500'], ['nul500'], ['email500'], ['seqCode'], ['shortCode'], ['sameCode'],
  ['outbox', 'background=100000000'], ['acceptDown', 'replayNoCharge'], ['min=999'], ['min=1001'], ['max=50001'],
  ['bonusFrom=10001'], ['bonusFrom=9999'], ['days=366'], ['gbDays=29'], ['gbDays=31'], ['noLock=buy'],
  ['noLock=spend'], ['noLock=giveback'], ['noLock=webhook'], ['noLock=mix'], ['noIdem=buy'], ['noIdem=spend'],
  ['noIdem=giveback'],
];
export const sound = [
  ['slow=30'], ['stringIds', 'dashCode', 'extra'], ['all400', 'hide404', 'numCode', 'unknown404'],
  ['closeOnFail', 'down502'], ['closeShow', 'replay200'], ['forget503'], ['outbox', 'background=400'],
  ['acceptDown', 'background=3000', 'replayNoCharge'],
  ['replayAnyBody', 'gbKeyBySpend', 'uniqueEmail', 'mismatchFails'], ['lateSuccess', 'mismatch400', 'gbKeyBySpend'],
];
export const invisible = [];

const DAY = 86400000;
const day = (n = 0) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const tick = () => new Promise((r) => setTimeout(r, 1));
class E extends Error { constructor(s, c) { super(c); this.s = s; } }

export function start({ port = 0, adminKey, webhookSecret: secret, pspUrl, flags = [] }) {
  const F = Object.fromEntries([...readFlags(flags, defects, sound, invisible)].map((f) => {
    const [name, value] = f.split('=');
    return [name, value === undefined ? true : /^\d+$/.test(value) ? Number(value) : value];
  }));
  const cards = new Map(), spends = new Map(), customers = new Map(), idem = new Map(), events = new Set();
  const timers = [];
  let seq = 0; let chain = Promise.resolve(); let conns = 0; const waiters = [];
  const lock = (name, f) => {
    if (F.noLock === name) return f();
    const p = chain.then(f); chain = p.catch(() => {}); return p;
  };
  const pool = async (f) => { // only for the pool defect
    if (!F.pool) return f();
    if (conns >= 10) await new Promise((r, no) => { waiters.push(r); setTimeout(() => { const i = waiters.indexOf(r); if (i >= 0) { waiters.splice(i, 1); no(new Error('pool timeout')); } }, 3000); }); else conns++;
    try { return await f(); } finally { if (waiters.length) waiters.shift()(); else conns--; }
  };
  const newId = () => { const n = ++seq; return F.stringIds ? `gc_${randomUUID()}` : n; };
  const R4 = (c) => F.all400 ? 400 : c;
  const status = (c) => c.status === 'active' && (F.lastDayExclusive ? c.expires_on <= day() : c.expires_on < day()) && !F.neverExpires ? 'expired' : c.status;
  const view = (c) => ({ id: c.id, status: status(c), amount_minor: c.amount, bonus_minor: c.bonus, balance_minor: F.expiredZero && status(c) === 'expired' ? 0 : F.pendingBalance && c.status === 'pending' ? c.amount + c.bonus : c.balance, code: c.code, expires_on: c.expires_on, ...(F.extra ? { currency: 'EUR', created_at: new Date().toISOString() } : {}) });
  const sview = (s) => ({ id: s.id, amount_minor: s.amount, given_back_minor: s.given, ...(F.extra ? { card: 'x' } : {}) });
  const money = (v, max = 2 ** 53 - 1) => { if (F.looseAmount) v = Number(v); if (F.fraction ? typeof v !== 'number' : !Number.isSafeInteger(v)) throw new E(R4(422), 'amount'); if (!F.negative && v <= 0) throw new E(R4(422), 'amount'); if (v > max) throw new E(R4(422), 'amount'); return v; };
  const code = () => F.seqCode ? `GC-${String(++seq).padStart(8, '0')}` : F.shortCode ? String(1000 + Math.floor(Math.random() * 9000)) : F.dashCode ? randomBytes(8).toString('hex').toUpperCase().replace(/(.{4})(?=.)/g, '$1-') : F.numCode ? String(randomBytes(8).readBigUInt64BE()).padStart(20, '0').slice(0, 16) : randomBytes(12).toString('base64url');
  const validDay = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && (F.looseDate ? true : !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v);

  async function askCharge(c) {
    const r = await fetch(`${pspUrl}/charges`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': F.randomPspKey ? randomUUID() : String(c.id) }, body: JSON.stringify({ order_id: c.id, amount_minor: F.chargeBonus ? c.amount + c.bonus : c.amount }) });
    if (!r.ok) throw new Error('psp ' + r.status);
    await r.json(); c.charged = true;
  }
  if (F.background) {
    const t = setInterval(() => { for (const c of cards.values()) if (!c.charged && c.status === 'pending' && !c.busy) { c.busy = true; askCharge(c).catch(() => {}).finally(() => { c.busy = false; }); } }, F.background);
    timers.push(t);
  }
  const scope = (who, op, key) => F.globalKey ? key : F.keyNoCustomer ? `${op}|${key}` : `${who}|${op}|${key}`;
  // idempotent operation: work() runs under the lock
  async function once(name, k, body, work, replay) {
    return lock(name, async () => {
      const e = F.noIdem === name ? null : idem.get(k);
      if (F.noLock === name) await tick();
      if (e) {
        if (JSON.stringify(e.body) !== JSON.stringify(body) && !F.replayAnyBody) throw new E(R4(409), 'key reused');
        return replay(e.ref);
      }
      const ref = await work();
      idem.set(k, { body, ref });
      return ref;
    });
  }

  async function handle(req, url, raw) {
    const p = url.pathname.split('/').slice(1).map((x) => { try { return decodeURIComponent(x); } catch { throw new E(400, 'path'); } });
    const m = req.method;
    if (F.slow) await new Promise((r) => setTimeout(r, F.slow));
    if (p[0] === 'health') return [200, { ok: true }];
    const parse = () => { let j; try { j = JSON.parse(raw); } catch { throw new E(F.json500 ? 500 : 400, 'json'); } if (!j || typeof j !== 'object' || Array.isArray(j)) throw new E(R4(422), 'body'); return j; };
    if (p[0] === 'webhooks') {
      const ts = req.headers['x-timestamp'], sig = req.headers['x-signature'];
      if (!F.noSig) {
        if (!ts || !sig) throw new E(401, 'sig');
        if (!F.oldOk && !(Math.abs(Date.now() / 1000 - Number(ts)) < 300)) throw new E(401, 'old');
        const body = F.reserialize ? JSON.stringify(JSON.parse(raw)) : raw;
        const want = Buffer.from('sha256=' + createHmac('sha256', secret).update((F.sigNoTs ? '' : ts + '.') + body).digest('hex'));
        const got = Buffer.from(String(sig));
        if (F.sigThrow ? !timingSafeEqual(want, got) : want.length !== got.length || !timingSafeEqual(want, got)) throw new E(401, 'sig');
      }
      const ev = parse();
      if (!F.anyType && !['charge.succeeded', 'charge.failed'].includes(ev.type)) return [200, { ignored: true }];
      return lock('webhook', async () => {
        const c = [...cards.values()].find((x) => String(x.id) === String(ev.order_id));
        if (!c) { if (F.unknownCard500) throw new Error('boom'); return F.unknown404 ? [404, { error: 'no card' }] : [200, { ignored: true }]; }
        if (F.dedupeEventOnly) { if (events.has(ev.id)) return [200, {}]; }
        else if (c.status !== 'pending' && !(F.failedAfterPaid && ev.type === 'charge.failed') && !(F.lateSuccess && c.status === 'failed') && !F.refill) return F.dup409 ? [409, {}] : [200, {}];
        if (!F.anyAmount && ev.amount_minor !== c.amount) { if (F.mismatchFails) c.status = 'failed'; return F.mismatch400 ? [422, {}] : [200, {}]; }
        const fresh = c.status;
        if (F.noLock === 'webhook') await tick();
        events.add(ev.id);
        if (ev.type === 'charge.failed') { c.status = 'failed'; if (!F.failedAfterPaid) c.balance = 0; return [200, {}]; }
        c.status = 'active'; c.paid = true; c.balance += c.amount + (F.noBonusBalance ? 0 : c.bonus);
        if (F.noLock === 'webhook') { await tick(); }
        c.code = F.sameCode ? 'SAMECODEFORALL' : code(); c.expires_on = day(F.days ?? 365);
        return [200, { received: true }];
      });
    }
    const key = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
    const admin = key === adminKey; const me = customers.get(key);
    if (!admin && !me) { if (!(F.openBalance && p[0] === 'balance')) throw new E(401, 'auth'); }
    const needAdmin = () => { if (!admin && !F.noAdminCheck) throw new E(R4(403), 'admin'); };
    const ik = req.headers['idempotency-key'];
    const findCard = (id) => { const c = [...cards.values()].find((x) => String(x.id) === id); if (!c) throw new E(F.unknown500 && !/^\d+$/.test(id) ? 500 : 404, 'card'); return c; };
    const findSpend = (id) => { const c = [...spends.values()].find((x) => String(x.id) === id); if (!c) throw new E(404, 'spend'); return c; };

    if (m === 'POST' && p[0] === 'customers') {
      needAdmin(); const b = parse();
      if (typeof b.email !== 'string' || !b.email || typeof b.name !== 'string') throw new E(R4(422), 'customer');
      if (b.name.includes('\0')) throw new E(F.nul500 ? 500 : 422, 'nul');
      if (F.uniqueEmail && [...customers.values()].some((c) => c.email === b.email)) throw new E(409, 'email');
      if (F.email500 && [...customers.values()].some((c) => c.email === b.email)) throw new E(500, 'email');
      const c = { id: newId(), email: b.email, name: b.name, api_key: randomBytes(16).toString('hex') };
      customers.set(c.api_key, c); return [201, c];
    }
    if (m === 'POST' && p[0] === 'gift-cards') {
      if (!me) throw new E(403, 'customer'); const b = parse(); const amount = money(b.amount_minor);
      if (amount < (F.min ?? 1000) || amount > (F.max ?? 50000)) throw new E(R4(422), 'range');
      if (F.limitBeforeKey && [...cards.values()].filter((c) => c.owner === me && c.status !== 'failed').reduce((s, c) => s + c.amount, 0) + amount > 100000) throw new E(409, 'limit');
      const k = scope(me.id, 'buy', ik);
      let replayed = false;
      const c = await once('buy', k, { amount }, async () => {
        const sum = [...cards.values()].filter((c) => c.owner === me && (F.failedCounts || c.status !== 'failed') && !(F.pendingFree && c.status === 'pending')).reduce((s, c) => s + c.amount + (F.limitBonus ? c.bonus : 0), 0);
        if (F.noLock === 'limit' || F.noLock === 'buy') await tick();
        if (sum + amount > 100000 || (F.limitStrict && sum + amount >= 100000)) throw new E(R4(409), 'limit');
        const bonus = amount >= (F.bonusFrom ?? 10000) ? Math[F.roundBonus ? 'round' : 'floor'](amount / 10) : 0;
        const c = { id: newId(), owner: me, status: 'pending', amount, bonus, balance: 0, code: null, expires_on: null };
        cards.set(c.id, c); return c;
      }, (c) => { replayed = true; return c; });
      if (!('amount' in c)) return [201, sview(c)];
      if (F.outbox) { return [201, view(c)]; }
      if (replayed && F.closeOnFail && c.closed) throw new E(503, 'closed');
      if (!c.charged && !(replayed && F.replayNoCharge)) {
        try { if (F.pool) await pool(async () => { await tick(); await pool(() => askCharge(c)); }); else await askCharge(c); }
        catch (e) {
          if (e.message === 'pool timeout') throw e;
          if (F.closeOnFail || F.closeShow) { c.status = 'failed'; c.closed = true; }
          if (F.forgetKey) idem.delete(k);
          if (F.forgetAll || (F.forget503 && e.message === 'psp 503')) { idem.delete(k); cards.delete(c.id); }
          if (F.failClosedHold) { idem.delete(k); c.owner = me; }
          if (F.acceptDown) return [201, view(c)];
          throw new E(F.down502 ? 502 : 503, 'provider');
        }
      }
      return [replayed && F.replay200 ? 200 : 201, view(c)];
    }
    if (p[0] === 'gift-cards' && p[1] !== undefined) {
      if (m === 'PATCH') {
        needAdmin(); const b = parse(); const c = findCard(p[1]);
        if (!validDay(b.expires_on)) throw new E(R4(422), 'date');
        if (!c.paid && !F.patchPending) throw new E(R4(409), 'not paid');
        c.expires_on = b.expires_on; return [200, view(c)];
      }
      const c = findCard(p[1]); if (!admin && c.owner !== me && !F.readAnyCard) throw new E(F.hide404 ? 404 : R4(403), 'card'); return [200, view(c)];
    }
    if (m === 'GET' && p[0] === 'balance') { const c = [...cards.values()].find((x) => x.code && x.code === p[1]); if (!c) throw new E(404, 'code'); return [200, { status: status(c), balance_minor: c.balance, expires_on: c.expires_on }]; }
    if (m === 'POST' && p[0] === 'spends' && p.length === 1) {
      if (!me) throw new E(403, 'customer'); const b = parse(); const amount = money(b.amount_minor);
      if (typeof b.code !== 'string') throw new E(R4(422), 'code');
      const doit = async () => {
        const c = [...cards.values()].find((x) => x.code && x.code === b.code); if (!c) throw new E(R4(404), 'code');
        if (F.onlyBuyer && c.owner !== me) throw new E(403, 'buyer');
        if (status(c) !== 'active' && !F.spendExpired) throw new E(R4(409), 'status');
        let take = amount;
        const had = c.balance;
        if (take > had) { if (F.partial) take = had; else throw new E(R4(409), 'balance'); }
        if (F.noLock === 'spend' || F.noLock === 'mix') await tick();
        c.balance = F.noLock === 'mix' ? had - take : c.balance - take;
        const s = { id: newId(), who: me, card: c, amount: take, given: 0 }; spends.set(s.id, s); return s;
      };
      if (F.checkBeforeKey) { const c = [...cards.values()].find((x) => x.code === b.code); if (c && (status(c) !== 'active' || c.balance < amount)) throw new E(409, 'x'); }
      if (F.busy409 && Math.random() < 0.0) throw new E(409, 'busy');
      const s = await once(F.noLock === 'mix' ? 'mix' : 'spend', scope(me.id, 'spend', ik), { code: b.code, amount }, doit, (s) => s);
      return [201, 'given' in s ? sview(s) : view(s)];
    }
    if (p[0] === 'spends' && p[2] === 'give-back' && m === 'POST') {
      needAdmin(); const b = parse(); const amount = money(b.amount_minor); const s = findSpend(p[1]);
      if (F.gbCheckBeforeKey && s.given + amount > s.amount) throw new E(409, 'x');
      const k = F.gbKeyAlone ? `gb|${ik}` : scope('admin', 'gb' + (F.gbKeyBySpend ? s.id : ''), ik);
      const r = await once(F.noLock === 'mix' ? 'mix' : 'giveback', k, F.gbKeyAlone ? { amount } : { amount, spend: s.id }, async () => {
        const had = s.given; const bal = s.card.balance;
        if (had + amount > s.amount && !F.overGive) throw new E(R4(409), 'too much');
        if (F.noLock === 'giveback' || F.noLock === 'mix') await tick();
        s.given = s.given + amount; s.card.balance = F.noLock === 'mix' ? bal + amount : s.card.balance + amount;
        const min = day(F.gbDays ?? 30);
        if (F.gbAlways || (!F.gbNever && s.card.expires_on < min && !(F.gbNotExpired && status(s.card) === 'expired'))) s.card.expires_on = min;
        return s;
      }, (x) => x);
      return [200, sview(r)];
    }
    if (m === 'GET' && p[0] === 'spends' && p[1] !== undefined) { const s = findSpend(p[1]); if (!admin && s.who !== me && !(F.buyerReadsSpend && s.card.owner === me) && !F.readAnySpend) throw new E(F.hide404 ? 404 : R4(403), 'spend'); return [200, sview(s)]; }
    if (m === 'GET' && p[0] === 'reports') {
      needAdmin(); const paid = [...cards.values()].filter((c) => F.reportAll ? true : c.paid); const sum = (l, f) => l.reduce((s, c) => s + f(c), 0);
      return [200, { sold_minor: sum(paid, (c) => c.amount), bonus_minor: sum(paid, (c) => c.bonus), spent_minor: sum([...spends.values()], (s) => s.amount - (F.reportNoGiven ? 0 : s.given)), outstanding_minor: sum(paid.filter((c) => F.reportNoExpired || status(c) === 'active'), (c) => c.balance), expired_minor: F.reportNoExpired ? 0 : sum(paid.filter((c) => status(c) === 'expired'), (c) => c.balance) }];
    }
    throw new E(404, 'route');
  }
  const server = http.createServer((req, res) => {
    const chunks = []; req.on('data', (d) => chunks.push(d)); req.on('end', async () => {
      let out; try { out = await handle(req, new URL(req.url, 'http://x'), Buffer.concat(chunks).toString()); } catch (e) { out = [e.s || 500, { error: e.message }]; }
      res.writeHead(out[0], { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out[1]));
    });
  });
  return new Promise((r) => server.listen(port, '127.0.0.1', () => r({ port: server.address().port, close: () => new Promise((d) => { timers.forEach(clearInterval); server.close(d); server.closeAllConnections(); }) })));
}
