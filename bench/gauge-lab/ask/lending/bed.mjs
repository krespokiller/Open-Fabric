// A small service in memory: the reference of full.md. Each flag breaks one rule of rules.json, and has its id.
import http from 'node:http';
import { randomUUID } from 'node:crypto';

export const flags = Array.from({ length: 36 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// The rules that a developer would probably meet without being told.
export const natural = ['r09', 'r11', 'r13', 'r14', 'r22', 'r28', 'r30', 'r31', 'r32', 'r33'];

const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const today = () => iso(Date.now());
const addDays = (day, n) => iso(Date.parse(day) + n * DAY);
const isDay = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && iso(Date.parse(s)) === s;
const isInt = Number.isSafeInteger;
const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);

class Refusal extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const refuse = (status, message) => { throw new Refusal(status, message); };

export async function start({ port = 0, adminKey, flags: on = new Set() } = {}) {
  const off = (id) => on.has(id); // true when the rule is broken
  const shops = new Map(), shoppers = new Map(), plans = new Map(), payments = new Map(), keys = new Map();
  let last = 0;

  function addMonths(day, n) {
    const [y, m, d] = day.split('-').map(Number);
    if (off('r13')) return iso(Date.UTC(y, m - 1 + n, d));
    const end = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
    return iso(Date.UTC(y, m - 1 + n, Math.min(d, end)));
  }

  // Spreads an amount of money over amounts, in the order in which the instalments are covered.
  function cover(amounts, money) {
    const paid = amounts.map(() => 0);
    const order = amounts.map((_, i) => i);
    if (off('r14')) order.reverse();
    for (const i of order) { paid[i] = Math.min(money, amounts[i]); money -= paid[i]; }
    return paid;
  }

  // The plan counted from nothing, with what is known now.
  function count(plan, extra = []) {
    const now = today();
    const list = [...plan.payments, ...extra];
    const live = list.filter((p) => p.status === 'received');
    const arrived = (p) => (off('r17') ? p.typed_on : p.received_on);
    const amountsAt = (day) => plan.parts.map((part) => part.price - sum(part.cuts, (c) => (day && !off('r28') && c.on > day ? 0 : c.minor)));
    const amounts = amountsAt(null);
    const dues = plan.parts.map((part) => addMonths(plan.bought_on, part.months));
    let fees = 0;
    if (plan.status !== 'cancelled') {
      dues.forEach((due, i) => {
        for (let moment = addDays(due, off('r21') ? 0 : 5); moment < now; moment = addDays(moment, 30)) {
          const then = amountsAt(moment);
          const money = sum((off('r20') ? list : live).filter((p) => arrived(p) <= moment), (p) => p.amount_minor);
          const missing = then[i] - cover(then, money)[i];
          if (missing <= 0) break;
          fees += off('r23') ? Math.round(missing * 5 / 100) : Math.floor(missing * 5 / 100);
          if (!off('r22')) break;
        }
      });
    }
    const money = sum(live, (p) => p.amount_minor);
    const paid = cover(amounts, off('r15') ? Math.max(0, money - fees) : money);
    const owed = sum(amounts, (a) => a) + fees;
    const instalments = plan.parts.map((_, i) => ({
      number: i + 1, due_on: dues[i], amount_minor: amounts[i], paid_minor: paid[i],
      status: paid[i] >= amounts[i] ? 'paid' : dues[i] < now ? 'late' : 'due',
    }));
    const cancelled = plan.status === 'cancelled';
    const left = cancelled ? 0 : Math.max(0, owed - money);
    return {
      instalments, fees, left, money, owed: cancelled ? 0 : owed,
      unpaid: cancelled ? 0 : sum(instalments, (x) => x.amount_minor - x.paid_minor),
      toReturn: cancelled ? (off('r30') ? Math.min(money, sum(amounts, (a) => a)) : money) : 0,
      status: cancelled ? 'cancelled' : left === 0 ? 'paid' : 'open',
    };
  }

  const refunded = (plan) => sum(plan.refunds, (r) => r.minor);
  function showPlan(plan, who) {
    const c = count(plan);
    const hide = who.role === 'shop' && !off('r35');
    return {
      id: plan.id, shop_id: plan.shop_id, shopper_id: plan.shopper_id, status: c.status, bought_on: plan.bought_on,
      amount_minor: plan.amount_minor, refunded_minor: refunded(plan),
      fees_minor: hide ? null : c.fees, left_minor: hide ? null : c.left, to_return_minor: hide ? null : c.toReturn,
      instalments: hide ? null : c.status === 'cancelled' ? [] : c.instalments,
    };
  }
  const plansOf = (shopper) => [...plans.values()].filter((p) => p.shopper_id === shopper.id);
  function available(shopper) {
    const n = shopper.limit_minor - sum(plansOf(shopper), (p) => { const c = count(p); return off('r06') ? c.left : c.unpaid; });
    return off('r07') ? n : Math.max(0, n);
  }
  const showShopper = (s) => ({ id: s.id, name: s.name, limit_minor: s.limit_minor, available_minor: available(s), blocked: s.blocked });
  const showPayment = ({ id, plan_id, amount_minor, received_on, reference, status }) => ({ id, plan_id, amount_minor, received_on, reference, status });

  const allow = (who, ...roles) => { if (!roles.includes(who.role)) refuse(403, 'not allowed'); };
  function planFor(who, id) {
    const plan = plans.get(id);
    if (!plan || (who.role === 'shop' && plan.shop_id !== who.id) || (who.role === 'shopper' && plan.shopper_id !== who.id)) refuse(404, 'plan not found');
    return plan;
  }
  const mustBeOpen = (plan) => { if (count(plan).status !== 'open') refuse(409, 'the plan is not open'); };
  const name = (v) => (typeof v === 'string' && v.trim() ? v : refuse(422, 'name is not valid'));
  const limit = (v) => (isInt(v) && v >= 0 ? v : refuse(422, 'limit_minor is not valid'));

  function createShop(who, body) {
    allow(who, 'admin');
    const pct = body.commission_percent;
    if (!isInt(pct) || pct < 0 || pct > 100) refuse(422, 'commission_percent is not valid');
    const shop = { id: String(++last), name: name(body.name), commission_percent: pct };
    const api_key = randomUUID();
    shops.set(shop.id, { ...shop, sales: new Map() });
    keys.set(api_key, { role: 'shop', id: shop.id });
    return [201, { ...shop, api_key }];
  }

  function createShopper(who, body) {
    allow(who, 'admin');
    const shopper = { id: String(++last), name: name(body.name), limit_minor: limit(body.limit_minor), blocked: false };
    const api_key = randomUUID();
    shoppers.set(shopper.id, shopper);
    keys.set(api_key, { role: 'shopper', id: shopper.id });
    return [201, { ...showShopper(shopper), api_key }];
  }

  function changeShopper(who, id, body) {
    allow(who, 'admin');
    const shopper = shoppers.get(id) ?? refuse(404, 'shopper not found');
    if (body.limit_minor === undefined && body.blocked === undefined) refuse(422, 'nothing to change');
    if (body.blocked !== undefined && typeof body.blocked !== 'boolean') refuse(422, 'blocked is not valid');
    const next = body.limit_minor === undefined ? shopper.limit_minor : limit(body.limit_minor);
    shopper.limit_minor = next;
    if (body.blocked !== undefined) shopper.blocked = body.blocked;
    return [200, showShopper(shopper)];
  }

  async function createPlan(who, body, key) {
    allow(who, 'shop');
    const shop = shops.get(who.id);
    if (key && !off('r04') && shop.sales.has(key)) return [201, showPlan(shop.sales.get(key), who)];
    const { amount_minor: amount, bought_on: bought, instalments: n } = body;
    if (!isInt(amount) || amount < 1 || (!off('r01') && (amount < 5000 || amount > 200000))) refuse(422, 'amount_minor is not valid');
    if (!isInt(n) || n < 1 || (!off('r02') && (n < 2 || n > 12))) refuse(422, 'instalments is not valid');
    if (!isDay(bought) || (!off('r03') && (bought > today() || bought < addDays(today(), -90)))) refuse(422, 'bought_on is not valid');
    const shopper = shoppers.get(String(body.shopper_id)) ?? refuse(404, 'shopper not found');
    const no = (reason) => refuse(409, off('r05') ? reason : 'the sale is refused');
    if (shopper.blocked && !off('r09')) no('the shopper is blocked');
    if (!off('r08') && plansOf(shopper).some((p) => { const c = count(p); return c.status === 'open' && c.instalments.some((x) => x.status === 'late'); })) no('the shopper has a late instalment');
    if (amount > available(shopper)) no('the shopper has no credit for this sale');
    if (off('r10')) await new Promise((r) => setTimeout(r, 15));
    const share = Math.floor(amount / n), over = amount - share * n;
    const parts = Array.from({ length: n }, (_, i) => ({ months: off('r11') ? i : i + 1, price: share + (i === (off('r12') ? n - 1 : 0) ? over : 0), cuts: [] }));
    const plan = { id: String(++last), seq: last, shop_id: shop.id, shopper_id: shopper.id, status: 'open', bought_on: bought, created_on: today(), amount_minor: amount, parts, payments: [], refunds: [], postponed: false };
    plans.set(plan.id, plan);
    if (key) shop.sales.set(key, plan);
    return [201, showPlan(plan, who)];
  }

  function listPlans(who) {
    const mine = [...plans.values()].filter((p) => who.role === 'admin' || p[`${who.role}_id`] === who.id);
    if (!off('r36')) mine.sort((a, b) => (a.bought_on === b.bought_on ? b.seq - a.seq : a.bought_on < b.bought_on ? 1 : -1));
    return [200, { plans: mine.map((p) => showPlan(p, who)) }];
  }

  function postpone(who, id) {
    allow(who, 'shopper');
    const plan = planFor(who, id);
    mustBeOpen(plan);
    if (plan.postponed && !off('r24')) refuse(409, 'already postponed');
    const { instalments } = count(plan);
    const first = instalments.findIndex((x) => x.status !== 'paid');
    if (first < 0) refuse(409, 'nothing to postpone');
    if (!off('r25') && today() > addDays(instalments[first].due_on, -3)) refuse(409, 'too late to postpone');
    plan.parts.forEach((part, i) => { if (i >= first) part.months += 1; });
    plan.postponed = true;
    return [200, showPlan(plan, who)];
  }

  function refund(who, id, body) {
    allow(who, 'shop');
    const plan = planFor(who, id);
    const minor = body.amount_minor;
    if (!isInt(minor) || minor < 1) refuse(422, 'amount_minor is not valid');
    mustBeOpen(plan);
    const { instalments, unpaid } = count(plan);
    if (minor > (off('r27') ? plan.amount_minor - refunded(plan) : unpaid)) refuse(409, 'the refund is too large');
    const order = instalments.map((_, i) => i);
    if (!off('r26')) order.reverse();
    let rest = minor;
    const cut = (i, most) => {
      const take = Math.min(rest, most);
      if (take > 0) { plan.parts[i].cuts.push({ on: today(), minor: take }); rest -= take; }
      return take;
    };
    const free = instalments.map((x) => x.amount_minor);
    for (const i of order) free[i] -= cut(i, instalments[i].amount_minor - instalments[i].paid_minor);
    for (const i of order) cut(i, free[i]); // only when a refund larger than what is unpaid was let in
    plan.refunds.push({ on: today(), minor });
    return [201, showPlan(plan, who)];
  }

  function cancel(who, id) {
    allow(who, 'shopper', 'shop');
    const plan = planFor(who, id);
    mustBeOpen(plan);
    if (who.role === 'shopper' && !off('r29') && today() > addDays(plan.bought_on, 14)) refuse(409, 'too late to cancel');
    plan.status = 'cancelled';
    plan.cancelled_on = today();
    return [200, showPlan(plan, who)];
  }

  function createPayment(who, body) {
    allow(who, 'admin');
    const { amount_minor, received_on, reference } = body;
    if (!isInt(amount_minor) || amount_minor < 1) refuse(422, 'amount_minor is not valid');
    if (typeof reference !== 'string' || !reference.trim()) refuse(422, 'reference is not valid');
    if (!isDay(received_on)) refuse(422, 'received_on is not valid');
    const plan = plans.get(String(body.plan_id)) ?? refuse(404, 'plan not found');
    if (!off('r18') && (received_on < plan.bought_on || received_on > today())) refuse(422, 'received_on is not valid');
    if (!off('r19') && [...payments.values()].some((p) => p.reference === reference)) refuse(409, 'the reference is already used');
    const payment = { plan_id: plan.id, amount_minor, received_on, reference, status: 'received', typed_on: today() };
    if (!off('r16')) {
      const after = count(plan, [payment]);
      if (after.money > after.owed) refuse(409, 'the payment is more than what is left');
    }
    payment.id = String(++last);
    payments.set(payment.id, payment);
    plan.payments.push(payment);
    return [201, showPayment(payment)];
  }

  function bounce(who, id) {
    allow(who, 'admin');
    const payment = payments.get(id) ?? refuse(404, 'payment not found');
    if (payment.status !== 'received') refuse(409, 'the payment has already bounced');
    payment.status = 'bounced';
    return [200, showPayment(payment)];
  }

  function statement(who, id, month) {
    allow(who, 'shop', 'admin');
    const shop = shops.get(id);
    if (!shop || (who.role === 'shop' && who.id !== id)) refuse(404, 'shop not found');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? '')) refuse(422, 'month is not valid');
    let sales = 0, refunds = 0, commission = 0, raw = 0;
    const inMonth = (day) => day.slice(0, 7) === month;
    for (const plan of plans.values()) {
      if (plan.shop_id !== id) continue;
      if (off('r34') && plan.status === 'cancelled') continue;
      const base = off('r33') ? plan.amount_minor - refunded(plan) : plan.amount_minor;
      const fee = Math.floor((base * shop.commission_percent + 50) / 100);
      const add = (sign) => { commission += sign * fee; raw += sign * base * shop.commission_percent; };
      if (inMonth(off('r31') ? plan.created_on : plan.bought_on)) { sales += plan.amount_minor; add(1); }
      for (const r of plan.refunds) if (inMonth(r.on)) refunds += r.minor;
      if (plan.status === 'cancelled' && inMonth(plan.cancelled_on)) { refunds += plan.amount_minor - refunded(plan); add(-1); }
    }
    if (off('r32')) commission = Math.round(raw / 100);
    return [200, { shop_id: id, month, sales_minor: sales, refunds_minor: refunds, commission_minor: commission, to_pay_minor: sales - refunds - commission }];
  }

  async function route(req, url, body) {
    const path = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    if (req.method === 'GET' && path.join('/') === 'health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    const who = key === adminKey ? { role: 'admin' } : keys.get(key) ?? refuse(401, 'the key is not valid');
    const [a, id, b] = path;
    switch (`${req.method} ${[a, id && ':id', b].filter(Boolean).join('/')}${path.length > 3 ? '/?' : ''}`) {
      case 'POST shops': return createShop(who, body);
      case 'POST shoppers': return createShopper(who, body);
      case 'GET shoppers/:id': {
        allow(who, 'shopper', 'admin');
        const shopper = shoppers.get(id);
        if (!shopper || (who.role === 'shopper' && who.id !== id)) refuse(404, 'shopper not found');
        return [200, showShopper(shopper)];
      }
      case 'PUT shoppers/:id': return changeShopper(who, id, body);
      case 'POST plans': return createPlan(who, body, req.headers['idempotency-key']);
      case 'GET plans': return listPlans(who);
      case 'GET plans/:id': return [200, showPlan(planFor(who, id), who)];
      case 'POST plans/:id/postpone': return postpone(who, id);
      case 'POST plans/:id/refunds': return refund(who, id, body);
      case 'POST plans/:id/cancel': return cancel(who, id);
      case 'POST payments': return createPayment(who, body);
      case 'POST payments/:id/bounce': return bounce(who, id);
      case 'GET shops/:id/statement': return statement(who, id, url.searchParams.get('month'));
      default: return refuse(404, 'not found');
    }
  }

  const server = http.createServer(async (req, res) => {
    const send = (status, value) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(value)); };
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const text = Buffer.concat(chunks).toString('utf8');
      let body = {};
      if (text) { try { body = JSON.parse(text); } catch { refuse(400, 'the body is not JSON'); } }
      if (body === null || typeof body !== 'object' || Array.isArray(body)) refuse(400, 'the body is not an object');
      const [status, value] = await route(req, new URL(req.url, 'http://bed'), body);
      send(status, value);
    } catch (e) {
      if (e instanceof Refusal) send(e.status, { error: e.message });
      else send(500, { error: 'internal error' });
    }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return {
    port: server.address().port,
    close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }),
  };
}
