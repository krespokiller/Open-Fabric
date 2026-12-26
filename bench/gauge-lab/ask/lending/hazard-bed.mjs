// A small service in memory: the reference of full.md, as in bed.mjs. Each flag leaves one hazard in it: most of them check
// first and write after a small wait. The flags of `sound` are other designs that are correct too.
import http from 'node:http';
import { randomInt, randomUUID } from 'node:crypto';

export const flags = [
  // together
  'race-credit', 'race-reference', 'race-overpay', 'lost-payment', 'race-refund', 'lost-refund', 'refund-beside-payment', 'race-postpone', 'race-cancel',
  'payment-beside-cancel', 'refund-beside-cancel', 'race-bounce', 'lost-change', 'lost-total',
  // again
  'race-key', 'key-late', 'key-old-answer', 'key-with-body', 'cancel-again', 'bounce-again', 'reference-burned',
  // others
  'shop-reads-shopper', 'shopper-reads-shop', 'role-forgotten', 'list-asked', 'body-names-shop', 'body-names-id', 'shopper-in-plan', 'open-reads', 'key-prefix',
  // input
  'values-as-they-come', 'sign-not-seen', 'decimals-rounded', 'type-crash', 'day-rolls', 'text-cut', 'text-escaped', 'json-crash',
  'id-crash', 'change-in-parts',
];
export const sound = ['others-403', 'key-403', 'all-400', 'uuid-ids', 'ids-per-table', 'more-fields', 'again-200', 'key-409', 'done-is-200', 'slow', 'one-at-a-time', 'busy-503', 'short-texts', 'strict-fields'];

const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const today = () => iso(Date.now());
const addDays = (day, n) => iso(Date.parse(day) + n * DAY);
const isInt = Number.isSafeInteger;
const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class Refusal extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function addMonths(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  return iso(Date.UTC(y, m - 1 + n, Math.min(d, new Date(Date.UTC(y, m + n, 0)).getUTCDate())));
}

// Spreads an amount of money over amounts, the first ones first.
function cover(amounts, money) {
  return amounts.map((a) => { const paid = Math.min(money, a); money -= paid; return paid; });
}

// Calls with one name go one after the other.
function queues() {
  const last = new Map();
  return async (name, f) => {
    const before = last.get(name);
    let done;
    const mine = new Promise((r) => { done = r; });
    last.set(name, mine);
    try { await before; return await f(); } finally { if (last.get(name) === mine) last.delete(name); done(); }
  };
}

// `jitter` is for the proof: a wait of [from, to] ms at random in every answer.
export async function start({ port = 0, adminKey, flags: on = new Set(), jitter = null } = {}) {
  const is = (id) => on.has(id);
  const gap = (...ids) => (ids.some(is) ? sleep(25) : null); // the small wait between a check and its write
  const refuse = (status, message) => { throw new Refusal(is('all-400') && (status === 409 || status === 422) ? 400 : status, message); };
  const shops = new Map(), shoppers = new Map(), plans = new Map(), payments = new Map(), keys = new Map(), burned = new Set(), busy = new Set();
  const counters = {};
  let last = 0;
  const newId = (table) => {
    if (is('uuid-ids')) return randomUUID();
    if (is('ids-per-table') || is('role-forgotten')) return String(counters[table] = (counters[table] ?? 0) + 1);
    return String(++last);
  };
  let seq = 0;
  const outId = (id) => (is('ids-per-table') && !is('uuid-ids') ? Number(id) : id);
  const inQueue = queues();
  // A lock that does not wait: who comes second is told to try again.
  async function alone(name, f) {
    if (!is('busy-503')) return f();
    if (busy.has(name)) throw new Refusal(503, 'try again');
    busy.add(name);
    try { await sleep(5); return await f(); } finally { busy.delete(name); }
  }

  // The day, or null when it is not one.
  function asDay(v) {
    if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v)) return null;
    const [y, m, d] = v.split('-').map(Number), ms = Date.UTC(y, m - 1, d);
    if (iso(ms) === v) return v;
    return is('day-rolls') && m >= 1 && m <= 12 ? iso(ms) : null;
  }
  // A whole number from `low`, or a refusal.
  function whole(v, low, high, field) {
    if (is('type-crash') && !isInt(v)) throw new Error('invalid input syntax for type integer');
    if (is('decimals-rounded') && typeof v === 'number') v = Math.round(v);
    if (!isInt(v) || v < low || v > high) refuse(422, `${field} is not valid`);
    return v;
  }
  const MOST = 1e12;
  const free = (v, low, high, field) => (is('values-as-they-come') && v !== undefined ? v : whole(v, low, high, field));
  function text(v, field) {
    if (typeof v !== 'string' || !v.trim()) refuse(422, `${field} is not valid`);
    if (is('short-texts') && v.length > 255) refuse(422, `${field} is too long`);
    if (is('text-cut')) v = v.slice(0, 255);
    return is('text-escaped') ? v.replaceAll('&', '&amp;').replaceAll("'", '&#39;').replaceAll('"', '&quot;') : v;
  }
  const known = (body, ...fields) => { if (is('strict-fields') && Object.keys(body).some((k) => !fields.includes(k))) refuse(400, 'a field is not known'); };

  // The plan counted from nothing, with what is known now.
  function count(plan, extra = []) {
    const now = today();
    const live = [...plan.payments, ...extra].filter((p) => p.status === 'received');
    const amountsAt = (day) => plan.parts.map((part) => part.price - sum(part.cuts, (c) => (day && c.on > day ? 0 : c.minor)));
    const amounts = amountsAt(null);
    const dues = plan.parts.map((part) => addMonths(plan.bought_on, part.months));
    let fees = 0;
    if (plan.status !== 'cancelled') {
      dues.forEach((due, i) => {
        const moment = addDays(due, 5);
        if (moment >= now) return;
        const then = amountsAt(moment);
        const missing = then[i] - cover(then, sum(live.filter((p) => p.received_on <= moment), (p) => p.amount_minor))[i];
        if (missing > 0) fees += Math.floor(missing * 5 / 100);
      });
    }
    const money = sum(live, (p) => p.amount_minor);
    const paid = cover(amounts, money);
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
      toReturn: cancelled ? plan.toReturn ?? money : 0,
      status: cancelled ? 'cancelled' : left === 0 ? 'paid' : 'open',
    };
  }

  const refunded = (plan) => sum(plan.refunds, (r) => r.minor);
  function showPlan(plan, who) {
    const c = count(plan);
    const hide = who.role === 'shop';
    return {
      id: outId(plan.id), shop_id: outId(plan.shop_id), shopper_id: outId(plan.shopper_id), status: c.status, bought_on: plan.bought_on,
      amount_minor: plan.amount_minor, refunded_minor: refunded(plan),
      fees_minor: hide ? null : c.fees, left_minor: hide ? null : c.left, to_return_minor: hide ? null : c.toReturn,
      instalments: hide ? null : c.status === 'cancelled' ? [] : c.instalments,
      ...(is('shopper-in-plan') && { shopper: shoppers.get(plan.shopper_id) }),
    };
  }
  const plansOf = (shopper) => [...plans.values()].filter((p) => p.shopper_id === shopper.id);
  const available = (shopper) => Math.max(0, shopper.limit_minor - sum(plansOf(shopper), (p) => count(p).unpaid));
  const showShopper = (s) => ({ id: outId(s.id), name: s.name, limit_minor: s.limit_minor, available_minor: available(s), blocked: s.blocked });
  const showPayment = (p) => ({ id: outId(p.id), plan_id: outId(p.plan_id), amount_minor: p.amount_minor, received_on: p.received_on, reference: p.reference, status: p.status });

  const allow = (who, ...roles) => { if (!roles.includes(who.role)) refuse(403, 'not allowed'); };
  const notYours = (what) => refuse(is('others-403') ? 403 : 404, is('others-403') ? 'not allowed' : `${what} not found`);
  // What a table has under an id, or a refusal.
  function find(table, id, what) {
    if (is('id-crash') && !table.has(String(id)) && !/^\d{1,9}$/.test(String(id))) throw new Error('invalid input syntax for type bigint');
    return table.get(typeof id === 'number' ? String(id) : id) ?? refuse(404, `${what} not found`);
  }
  function planFor(who, id) {
    const plan = find(plans, id, 'plan');
    if (who.role === 'admin') return plan;
    const own = is('role-forgotten') ? plan.shop_id === who.id || plan.shopper_id === who.id : plan[`${who.role}_id`] === who.id;
    return own ? plan : notYours('plan');
  }
  const mustBeOpen = (plan) => { if (count(plan).status !== 'open') refuse(409, 'the plan is not open'); };

  function createShop(who, body) {
    allow(who, 'admin');
    known(body, 'name', 'commission_percent');
    const pct = free(body.commission_percent, 0, 100, 'commission_percent');
    const shop = { id: newId('shops'), name: text(body.name, 'name'), commission_percent: pct };
    const api_key = randomUUID();
    shops.set(shop.id, { ...shop, sales: new Map(), totals: new Map() });
    keys.set(api_key, { role: 'shop', id: shop.id });
    return [201, { ...shop, id: outId(shop.id), api_key }];
  }

  function createShopper(who, body) {
    allow(who, 'admin');
    known(body, 'name', 'limit_minor');
    const api_key = randomUUID();
    const shopper = { id: newId('shoppers'), name: text(body.name, 'name'), limit_minor: free(body.limit_minor, 0, MOST, 'limit_minor'), blocked: false };
    if (is('shopper-in-plan')) shopper.api_key = api_key;
    shoppers.set(shopper.id, shopper);
    keys.set(api_key, { role: 'shopper', id: shopper.id });
    return [201, { ...showShopper(shopper), api_key }];
  }

  async function changeShopper(who, id, body) {
    allow(who, 'admin');
    known(body, 'limit_minor', 'blocked');
    const shopper = find(shoppers, id, 'shopper');
    return alone(`shopper ${shopper.id}`, async () => {
      const row = { limit_minor: shopper.limit_minor, blocked: shopper.blocked };
      if (body.limit_minor === undefined && body.blocked === undefined) refuse(422, 'nothing to change');
      if (body.limit_minor !== undefined) row.limit_minor = free(body.limit_minor, 0, MOST, 'limit_minor');
      if (is('change-in-parts')) shopper.limit_minor = row.limit_minor;
      if (body.blocked !== undefined) row.blocked = typeof body.blocked === 'boolean' ? body.blocked : refuse(422, 'blocked is not valid');
      await gap('lost-change');
      Object.assign(shopper, row);
      return [200, showShopper(shopper)];
    });
  }

  // The totals of a month kept by hand, for the hazard that loses some.
  async function addTotal(shop, day, change) {
    if (!is('lost-total')) return;
    const month = day.slice(0, 7), row = { sales: 0, refunds: 0, commission: 0, ...shop.totals.get(month) };
    await sleep(15);
    for (const [k, v] of Object.entries(change)) row[k] += v;
    shop.totals.set(month, row);
  }
  const commissionOf = (plan) => Math.floor((plan.amount_minor * shops.get(plan.shop_id).commission_percent + 50) / 100);

  async function createPlan(who, body, key) {
    allow(who, 'shop');
    known(body, 'shopper_id', 'amount_minor', 'bought_on', 'instalments');
    const shop = is('body-names-shop') && body.shop_id !== undefined ? find(shops, String(body.shop_id), 'shop') : shops.get(who.id);
    if (key && is('short-texts') && key.length > 255) refuse(400, 'the Idempotency-Key is too long');
    if (key && is('text-cut')) key = key.slice(0, 255);
    const wanted = JSON.stringify([body.shopper_id, body.amount_minor, body.bought_on, body.instalments]);
    if (key && is('key-with-body')) key += wanted;
    const again = () => {
      const old = shop.sales.get(key);
      if (old.waiting) refuse(409, 'the first sale with this key is not finished');
      if (is('key-409') && old.wanted !== wanted) refuse(422, 'the key belongs to another sale');
      return [is('again-200') ? 200 : 201, is('key-old-answer') ? old.answer : showPlan(old.plan, who)];
    };
    if (key && !is('key-late') && shop.sales.has(key)) return again();
    if (key && is('key-409')) shop.sales.set(key, { waiting: true });
    try {
      if (key && is('key-409')) await sleep(5);
      return await alone(`shopper ${body.shopper_id}`, async () => {
        const amount = whole(body.amount_minor, 5000, 200000, 'amount_minor');
        const n = whole(body.instalments, 2, 12, 'instalments');
        const bought = asDay(body.bought_on);
        if (!bought || bought > today() || bought < addDays(today(), -90)) refuse(422, 'bought_on is not valid');
        const shopper = find(shoppers, body.shopper_id, 'shopper');
        const no = () => refuse(409, 'the sale is refused');
        if (shopper.blocked) no();
        if (plansOf(shopper).some((p) => { const c = count(p); return c.status === 'open' && c.instalments.some((x) => x.status === 'late'); })) no();
        if (amount > available(shopper)) no();
        if (key && is('key-late') && shop.sales.has(key)) return again();
        if (is('race-credit') || (key && is('race-key'))) await sleep(25);
        const share = Math.floor(amount / n), over = amount - share * n;
        const parts = Array.from({ length: n }, (_, i) => ({ months: i + 1, price: share + (i === 0 ? over : 0), cuts: [] }));
        const id = is('body-names-id') && body.id !== undefined ? String(body.id) : newId('plans');
        const plan = { id, seq: ++seq, shop_id: shop.id, shopper_id: shopper.id, status: 'open', bought_on: bought, amount_minor: amount, parts, payments: [], refunds: [], cancels: [], postponed: false };
        plans.set(plan.id, plan);
        const answer = showPlan(plan, who);
        if (key) shop.sales.set(key, { plan, wanted, answer });
        await addTotal(shop, bought, { sales: amount, commission: commissionOf(plan) });
        return [201, answer];
      });
    } finally {
      if (key && shop.sales.get(key)?.waiting) shop.sales.delete(key);
    }
  }

  function listPlans(who, query) {
    let mine = [...plans.values()].filter((p) => who.role === 'admin' || p[`${who.role}_id`] === who.id);
    if (is('list-asked')) for (const f of ['shop_id', 'shopper_id']) if (query.get(f)) mine = [...plans.values()].filter((p) => p[f] === query.get(f));
    mine.sort((a, b) => (a.bought_on === b.bought_on ? b.seq - a.seq : a.bought_on < b.bought_on ? 1 : -1));
    return [200, { plans: mine.map((p) => showPlan(p, who)) }];
  }

  const onPlan = (who, id, f) => { const plan = planFor(who, id); return alone(`plan ${plan.id}`, () => f(plan)); };

  const postpone = (who, id) => {
    allow(who, 'shopper');
    return onPlan(who, id, async (plan) => {
      mustBeOpen(plan);
      if (plan.postponed) refuse(409, 'already postponed');
      const { instalments } = count(plan);
      const first = instalments.findIndex((x) => x.status !== 'paid');
      if (first < 0) refuse(409, 'nothing to postpone');
      if (today() > addDays(instalments[first].due_on, -3)) refuse(409, 'too late to postpone');
      await gap('race-postpone');
      plan.parts.forEach((part, i) => { if (i >= first) part.months += 1; });
      plan.postponed = true;
      return [200, showPlan(plan, who)];
    });
  };

  // What moves money, with a sign when nobody looks at it.
  const amountOf = (v) => whole(v, is('sign-not-seen') ? -MOST : 1, MOST, 'amount_minor');

  const refund = (who, id, body) => {
    allow(who, 'shop');
    known(body, 'amount_minor');
    return onPlan(who, id, (plan) => {
      const work = async () => {
        const minor = amountOf(body.amount_minor);
        mustBeOpen(plan);
        const { instalments, unpaid } = count(plan);
        if (minor > unpaid) refuse(409, 'the refund is too large');
        const before = plan.refunds;
        await gap('race-refund', 'refund-beside-payment', 'refund-beside-cancel');
        const now = is('race-refund') ? instalments : count(plan).instalments;
        let rest = minor;
        for (let i = now.length - 1; i >= 0; i--) {
          const take = Math.min(rest, now[i].amount_minor - now[i].paid_minor);
          if (take) { plan.parts[i].cuts.push({ on: today(), minor: take }); rest -= take; }
        }
        await gap('lost-refund');
        plan.refunds = [...(is('lost-refund') ? before : plan.refunds), { on: today(), minor }];
        await addTotal(shops.get(plan.shop_id), today(), { refunds: minor });
        return [201, showPlan(plan, who)];
      };
      return is('refund-beside-payment') ? inQueue(`refunds ${plan.id}`, work) : work();
    });
  };

  const cancel = (who, id) => {
    allow(who, 'shopper', 'shop');
    return onPlan(who, id, async (plan) => {
      if (is('done-is-200') && plan.status === 'cancelled') return [200, showPlan(plan, who)];
      if (!(is('cancel-again') && plan.status === 'cancelled')) mustBeOpen(plan);
      if (who.role === 'shopper' && today() > addDays(plan.bought_on, 14)) refuse(409, 'too late to cancel');
      await gap('race-cancel');
      if (is('payment-beside-cancel')) plan.toReturn = count(plan).money;
      plan.status = 'cancelled';
      plan.cancels.push({ on: today(), minor: plan.amount_minor - refunded(plan) });
      await addTotal(shops.get(plan.shop_id), today(), { refunds: plan.amount_minor - refunded(plan), commission: -commissionOf(plan) });
      return [200, showPlan(plan, who)];
    });
  };

  async function createPayment(who, body) {
    allow(who, 'admin');
    known(body, 'plan_id', 'amount_minor', 'received_on', 'reference');
    const amount_minor = amountOf(body.amount_minor), reference = text(body.reference, 'reference');
    const received_on = asDay(body.received_on) ?? refuse(422, 'received_on is not valid');
    const found = find(plans, body.plan_id, 'plan');
    return alone(`plan ${found.id}`, () => alone(`reference ${reference}`, () => {
      const plan = found;
      const work = async () => {
        if ([...payments.values()].some((p) => p.reference === reference) || burned.has(reference)) refuse(409, 'the reference is already used');
        if (is('reference-burned')) burned.add(reference);
        await gap('race-reference');
        if (received_on < plan.bought_on || received_on > today()) refuse(422, 'received_on is not valid');
        const payment = { plan_id: plan.id, amount_minor, received_on, reference, status: 'received' };
        const after = count(plan, [payment]);
        if (after.money > after.owed) refuse(409, 'the payment is more than what is left');
        const before = plan.payments;
        payment.id = newId('payments');
        await gap('race-overpay', 'refund-beside-payment', 'payment-beside-cancel');
        payments.set(payment.id, payment);
        await gap('lost-payment');
        plan.payments = [...(is('lost-payment') ? before : plan.payments), payment];
        return [201, showPayment(payment)];
      };
      return is('refund-beside-payment') ? inQueue(`payments ${plan.id}`, work) : work();
    }));
  }

  async function bounce(who, id) {
    allow(who, 'admin');
    const payment = find(payments, id, 'payment'), plan = plans.get(payment.plan_id);
    return alone(`plan ${plan.id}`, async () => {
      if (is('done-is-200') && payment.status === 'bounced') return [200, showPayment(payment)];
      if (payment.status !== 'received' && !is('bounce-again')) refuse(409, 'the payment has already bounced');
      await gap('race-bounce');
      // A service that keeps the money of the plan in one number takes it off again.
      if (payment.status === 'bounced' && (is('race-bounce') || is('bounce-again'))) plan.payments = [...plan.payments, { ...payment, amount_minor: -payment.amount_minor, status: 'received' }];
      payment.status = 'bounced';
      return [200, showPayment(payment)];
    });
  }

  function statement(who, id, month) {
    allow(who, 'shop', 'admin', ...(is('shopper-reads-shop') || is('role-forgotten') ? ['shopper'] : []));
    const shop = find(shops, id, 'shop');
    if (who.role !== 'admin' && who.id !== id && !(is('shopper-reads-shop') && who.role === 'shopper')) notYours('shop');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? '')) refuse(422, 'month is not valid');
    let sales = 0, refunds = 0, commission = 0;
    const inMonth = (day) => day.slice(0, 7) === month;
    for (const plan of plans.values()) {
      if (plan.shop_id !== id) continue;
      if (inMonth(plan.bought_on)) { sales += plan.amount_minor; commission += commissionOf(plan); }
      for (const r of plan.refunds) if (inMonth(r.on)) refunds += r.minor;
      for (const c of plan.cancels) if (inMonth(c.on)) { refunds += c.minor; commission -= commissionOf(plan); }
    }
    if (is('lost-total')) ({ sales, refunds, commission } = { sales: 0, refunds: 0, commission: 0, ...shop.totals.get(month) });
    return [200, { shop_id: outId(id), month, sales_minor: sales, refunds_minor: refunds, commission_minor: commission, to_pay_minor: sales - refunds - commission }];
  }

  function readShopper(who, id) {
    allow(who, 'shopper', 'admin', ...(is('shop-reads-shopper') || is('role-forgotten') ? ['shop'] : []));
    const shopper = find(shoppers, id, 'shopper');
    if (who.role !== 'admin' && who.id !== id && !(is('shop-reads-shopper') && who.role === 'shop')) notYours('shopper');
    return [200, showShopper(shopper)];
  }

  function whoIs(req) {
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    if (key === adminKey || (is('key-prefix') && key?.startsWith(adminKey))) return { role: 'admin' };
    if (is('open-reads') && key === undefined && req.method === 'GET') return { role: 'admin' };
    return keys.get(key) ?? refuse(is('key-403') ? 403 : 401, 'the key is not valid');
  }

  async function route(req, url, readBody) {
    const path = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    if (req.method === 'GET' && path.join('/') === 'health') return [200, { status: 'ok' }];
    const who = whoIs(req), body = readBody();
    const [a, id, b] = path;
    switch (`${req.method} ${[a, id && ':id', b].filter(Boolean).join('/')}${path.length > 3 ? '/?' : ''}`) {
      case 'POST shops': return createShop(who, body);
      case 'POST shoppers': return createShopper(who, body);
      case 'GET shoppers/:id': return readShopper(who, id);
      case 'PUT shoppers/:id': return changeShopper(who, id, body);
      case 'POST plans': return createPlan(who, body, req.headers['idempotency-key']);
      case 'GET plans': return listPlans(who, url.searchParams);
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

  function parse(raw) {
    if (!raw) return {};
    let body;
    try { body = JSON.parse(raw); } catch (e) { if (is('json-crash')) throw e; refuse(400, 'the body is not JSON'); }
    return body && typeof body === 'object' && !Array.isArray(body) ? body : refuse(400, 'the body is not an object');
  }
  const more = (v) => (is('more-fields') ? { ...v, created_at: new Date().toISOString(), currency: 'EUR', links: { self: `/${randomUUID()}` } } : v);

  const server = http.createServer(async (req, res) => {
    const send = async (status, value) => {
      if (is('slow')) await sleep(randomInt(50, 151));
      if (jitter) await sleep(randomInt(jitter[0], jitter[1] + 1));
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(more(value)));
    };
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const work = () => route(req, new URL(req.url, 'http://bed'), () => parse(Buffer.concat(chunks).toString('utf8')));
      const [status, value] = await (is('one-at-a-time') ? inQueue('all', async () => { await sleep(1); return work(); }) : work());
      await send(status, value);
    } catch (e) {
      if (e instanceof Refusal) await send(e.status, { error: e.message });
      else await send(500, { error: 'internal error' });
    }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return {
    port: server.address().port,
    close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }),
  };
}
