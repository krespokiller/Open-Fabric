// Collections: the reference service. The rules come from the bed of the first exam. `gone` has what is left out, normally nothing. What is kept is in
// `state`, that engine.mjs reads from the database and writes back in one transaction for each call that changes something.
import { createHash, randomUUID } from 'node:crypto';

// Only the hash of a key is kept.
const hash = (key) => createHash('sha256').update(String(key)).digest('hex');
const DAY = 86400000;
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const dayMs = (day) => Date.parse(`${day}T00:00:00Z`);
const isDay = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(dayMs(v)) && dayOf(dayMs(v)) === v;
const timeOut = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
// A day in UTC, or in the zone of the machine in the one place that `gone` names.
const dayIn = (gone, where, ms) => { const d = new Date(gone.includes(`z-${where}`) ? ms - new Date(ms).getTimezoneOffset() * 60000 : ms); return d; };
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isCount = (v) => Number.isInteger(v) && v > 0;
// The Monday of the week of a moment, as a day number.
const weekOf = (ms) => { const n = Math.floor(Number(ms) / DAY); return n - ((n + 3) % 7); };

class Refusal extends Error { constructor(status, code) { super(code); this.status = status; } }
const refuse = (status, code) => { throw new Refusal(status, code); };
const need = (cond, status, code) => { if (!cond) refuse(status, code); };

export const fresh = () => ({ users: [], debts: [], contacts: [], agreements: [], payments: [], settlements: [], answers: new Map(), last: 0 });

// Where one fault alone can be, for engine.mjs.
const voided = (state, call) => state.payments.find((p) => String(p.id) === call.path.split('/')[2]);
export const places = {
  main: '/debts', side: /\/payments$/, zones: ['got', 'hour', 'sunday', 'week', 'due', 'break', 'paid', 'settle', 'out-overdue_since', 'out-paid_on', 'out-due_on', 'out-at'],
  races: {
    reference: { method: 'POST', path: /^\/debts$/, off: ['r02'] }, key: { method: 'POST', path: /^\/debts$/, off: ['r03', 'r02'] }, pay: { method: 'POST', path: /\/payments$/, off: ['r29'] },
    settle: { method: 'POST', path: /\/settlements$/, off: ['again'] }, agree: { method: 'POST', path: /\/agreements$/, off: ['r19'] }, contacts: { method: 'POST', path: /\/contacts$/, off: ['loose'] },
  },
  halves: {
    said: { path: /\/void$/, part(state, was, call) { state.debts = was.debts; state.agreements = was.agreements; return true; } }, // voided, and the debtor owes what he owed
    done: { path: /\/void$/, part(state, was, call) { voided(state, call).status = 'received'; return true; } }, // the other way round
  },
  held: {
    collector: { path: /\/assign$/, all: (s) => s.debts.map((d) => [d.id, d]), get: (x) => x.collector_id, set: (x, v) => { x.collector_id = v; } },
    contact: { path: /./, all: (s) => s.contacts.map((c) => [c.id, c]), get: (x) => x.status, set: (x, v) => { x.status = v; } },
  },
  lists: { debts: [/^\/debts(\?|$)/, 'debts'], payments: [/^\/debts\//, 'payments', 50], contacts: [/^\/debts\//, 'contacts', 50] },
  reset: (s) => { for (const x of s.contacts) if (x.status === 'no_answer') x.status = 'planned'; },
};

export function answer(state, call, now, adminKey, gone = []) {
  const rule = (id) => !gone.includes(id);
  const { users, debts, contacts, agreements, payments, settlements, answers } = state;
  const today = (where) => dayOf(dayIn(gone, where, now));
  const add = (list, row) => { row.id = ++state.last; list.push(row); return row; };
  const find = (list, id) => list.find((x) => String(x.id) === id);

  const userOut = (u) => ({ id: u.id, name: u.name, role: u.role, commission_percent: u.commission_percent });
  const debtOut = (d) => ({ id: d.id, creditor_id: d.creditor_id, collector_id: d.collector_id, reference: d.reference, debtor_number: d.debtor_number, debtor_name: d.debtor_name, status: d.status, overdue_since: d.overdue_since, original_minor: d.original_minor, balance_minor: d.balance_minor });
  const contactOut = (c, who) => ({ id: c.id, debt_id: c.debt_id, channel: c.channel, at: timeOut(c.at), status: c.status, note: who.role === 'creditor' && rule('r07') ? null : c.note });
  const agreementOut = (a) => ({ id: a.id, debt_id: a.debt_id, status: a.status, agreed_minor: a.agreed_minor, instalments: a.instalments.map((i) => ({ ...i })) });
  const paymentOut = (p) => ({ id: p.id, debt_id: p.debt_id, status: p.status, amount_minor: p.amount_minor, paid_on: p.paid_on });

  const only = (who, ...roles) => need(roles.includes(who.role), 403, 'not_allowed');
  const owns = (who, d) => who.role === 'admin' || (who.role === 'creditor' ? d.creditor_id : d.collector_id) === who.id;
  function debtFor(who, id) {
    const d = find(debts, id);
    need(d, 404, 'not_found');
    if (!owns(who, d)) refuse(rule('r06') ? 404 : 403, rule('r06') ? 'not_found' : 'not_yours');
    return d;
  }
  const alive = (d) => { if (rule('r05')) need(d.status !== 'withdrawn', 409, 'debt_withdrawn'); };
  const unpaid = (d) => { alive(d); need(d.status !== 'paid', 409, 'debt_paid'); };
  const activeOf = (d) => agreements.findLast((a) => a.debt_id === d.id && a.status === 'active');
  const late = (i) => i.paid_minor < i.amount_minor;

  function closePlans(d) {
    if (rule('r18')) for (const c of contacts) if (c.debt_id === d.id && c.status === 'planned') c.status = 'cancelled';
  }
  function endAgreement(d, a) {
    a.status = 'broken';
    if (rule('r28')) d.balance_minor += a.discount;
    if (d.status !== 'withdrawn') d.status = 'open';
  }
  function fill(a, amount) {
    for (const i of a.instalments) {
      if (!late(i)) continue;
      const part = rule('r26') ? Math.min(amount, i.amount_minor - i.paid_minor) : amount;
      i.paid_minor += part;
      amount -= part;
      if (amount <= 0) break;
    }
  }
  function monthLater(first, n) {
    const [y, m, d] = first.split('-').map(Number);
    const end = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
    return dayOf(Date.UTC(y, m - 1 + n, rule('r25') ? Math.min(d, end) : d));
  }

  const routes = [
    ['POST', /^\/users$/, (who, _, b) => {
      only(who, 'admin');
      need(isText(b.name) && ['creditor', 'collector'].includes(b.role), 422, 'invalid');
      if (b.role === 'creditor') need(Number.isInteger(b.commission_percent) && b.commission_percent >= 0 && b.commission_percent <= 90, 422, 'invalid');
      const api_key = `key_${randomUUID()}`;
      const u = add(users, { name: b.name, role: b.role, commission_percent: b.role === 'creditor' ? b.commission_percent : null, key: hash(api_key) });
      return [201, { ...userOut(u), api_key }];
    }],
    ['POST', /^\/debts$/, (who, _, b) => {
      only(who, 'creditor');
      need(isText(b.reference) && isText(b.debtor_number) && isText(b.debtor_name) && isCount(b.amount_minor) && isDay(b.overdue_since), 422, 'invalid');
      if (rule('r01')) need(b.amount_minor >= 5000, 422, 'too_small');
      if (rule('r02')) need(!debts.some((d) => d.creditor_id === who.id && d.reference === b.reference && d.status !== 'withdrawn'), 409, 'reference_taken');
      const d = add(debts, { creditor_id: who.id, collector_id: null, reference: b.reference, debtor_number: b.debtor_number, debtor_name: b.debtor_name, status: 'open', overdue_since: b.overdue_since, original_minor: b.amount_minor, balance_minor: b.amount_minor, got_on: today('got') });
      return [201, debtOut(d)];
    }, true],
    ['GET', /^\/debts$/, (who, _, b, query) => {
      const status = query.get('status');
      const list = debts.filter((d) => owns(who, d) && (!status || d.status === status));
      if (rule('r08')) list.sort((x, y) => (x.overdue_since < y.overdue_since ? -1 : x.overdue_since > y.overdue_since ? 1 : x.id - y.id));
      return [200, { debts: list.map(debtOut) }];
    }],
    ['GET', /^\/debts\/([^/]+)$/, (who, id) => {
      const d = debtFor(who, id);
      const mine = (list, out) => { const l = list.filter((x) => x.debt_id === d.id).map((x) => out(x, who)); return rule('r09') ? l.reverse() : l; };
      return [200, { ...debtOut(d), contacts: mine(contacts, contactOut), agreements: mine(agreements, agreementOut), payments: mine(payments, paymentOut) }];
    }],
    ['POST', /^\/debts\/([^/]+)\/assign$/, (who, id, b) => {
      only(who, 'admin');
      const d = debtFor(who, id);
      unpaid(d);
      const u = find(users, String(b.collector_id));
      need(u?.role === 'collector', 422, 'no_such_collector');
      d.collector_id = u.id;
      return [200, debtOut(d)];
    }],
    ['POST', /^\/debts\/([^/]+)\/withdraw$/, (who, id) => {
      only(who, 'creditor');
      const d = debtFor(who, id);
      need(!['paid', 'withdrawn'].includes(d.status), 409, 'cannot_withdraw');
      if (rule('r04')) need(!activeOf(d), 409, 'has_agreement');
      d.status = 'withdrawn';
      closePlans(d);
      return [200, debtOut(d)];
    }],
    ['POST', /^\/debts\/([^/]+)\/contacts$/, (who, id, b) => {
      only(who, 'collector');
      const d = debtFor(who, id);
      unpaid(d);
      const at = typeof b.at === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/.test(b.at) ? Date.parse(b.at) : NaN;
      need(['call', 'message', 'visit'].includes(b.channel) && Number.isFinite(at), 422, 'invalid');
      const hour = dayIn(gone, 'hour', at).getUTCHours(), weekIn = (time) => weekOf(dayIn(gone, 'week', time));
      if (rule('r12')) need(hour >= 8 && hour < 20, 409, 'bad_hour');
      if (rule('r13')) need(dayIn(gone, 'sunday', at).getUTCDay() !== 0, 409, 'bad_day');
      const counted = contacts.filter((c) => {
        const same = rule('r10') ? find(debts, String(c.debt_id)).debtor_number === d.debtor_number : c.debt_id === d.id;
        return same && (!rule('r11') || c.status !== 'cancelled');
      });
      if (rule('loose')) need(counted.filter((c) => weekIn(c.at) === weekIn(at)).length < 3, 409, 'too_many');
      if (rule('r14')) need(!counted.some((c) => c.status === 'reached' && at >= c.at && at < c.at + 3 * DAY), 409, 'too_soon');
      const a = activeOf(d);
      if (a && rule('r15')) need(a.instalments.some((i) => late(i) && dayOf(dayIn(gone, 'due', at)) > i.due_on), 409, 'has_agreement');
      return [201, contactOut(add(contacts, { debt_id: d.id, channel: b.channel, at, status: 'planned', note: null }), who)];
    }],
    ['POST', /^\/contacts\/([^/]+)\/result$/, (who, id, b) => {
      only(who, 'collector');
      const c = find(contacts, id);
      need(c, 404, 'not_found');
      const d = debtFor(who, String(c.debt_id));
      alive(d);
      need(['reached', 'no_answer', 'cancelled'].includes(b.result) && (b.note === undefined || b.note === null || typeof b.note === 'string'), 422, 'invalid');
      if (rule('r17')) need(c.status === 'planned', 409, 'already_written');
      if (rule('r16') && b.result !== 'cancelled') need(c.at <= now, 409, 'too_early');
      c.status = b.result;
      c.note = b.note ?? null;
      return [200, contactOut(c, who)];
    }],
    ['POST', /^\/debts\/([^/]+)\/agreements$/, (who, id, b) => {
      only(who, 'collector');
      const d = debtFor(who, id);
      unpaid(d);
      const { discount_percent: percent, instalments: n } = b;
      need(Number.isInteger(percent) && percent >= 0 && percent < 100 && isCount(n) && n <= 1000 && isDay(b.first_due_on), 422, 'invalid');
      if (rule('r19')) need(!activeOf(d), 409, 'has_agreement');
      if (rule('r20')) need(percent <= 30, 422, 'discount_too_high');
      if (rule('r22')) need(n <= 12, 422, 'too_many_instalments');
      const discount = rule('r21') ? Math.floor((d.balance_minor * percent) / 100) : Math.round((d.balance_minor * percent) / 100);
      const agreed = d.balance_minor - discount;
      const each = Math.floor(agreed / n), rest = agreed - each * n;
      if (rule('r23')) need(each >= 2000, 422, 'instalment_too_small');
      const instalments = Array.from({ length: n }, (_, i) => ({ due_on: monthLater(b.first_due_on, i), amount_minor: each + (rule('r24') ? (i === n - 1 ? rest : 0) : i < rest ? 1 : 0), paid_minor: 0 }));
      const a = add(agreements, { debt_id: d.id, status: 'active', agreed_minor: agreed, discount, instalments });
      d.balance_minor = agreed;
      d.status = 'agreed';
      return [201, agreementOut(a)];
    }],
    ['POST', /^\/agreements\/([^/]+)\/break$/, (who, id) => {
      only(who, 'collector', 'admin');
      const a = find(agreements, id);
      need(a, 404, 'not_found');
      const d = debtFor(who, String(a.debt_id));
      alive(d);
      need(a.status === 'active', 409, 'not_active');
      if (rule('r27')) need(a.instalments.some((i) => late(i) && (dayMs(today('break')) - dayMs(i.due_on)) / DAY > 5), 409, 'too_early');
      endAgreement(d, a);
      return [200, agreementOut(a)];
    }],
    ['POST', /^\/debts\/([^/]+)\/payments$/, (who, id, b) => {
      only(who, 'admin');
      const d = debtFor(who, id);
      alive(d);
      need(isCount(b.amount_minor) && isDay(b.paid_on), 422, 'invalid');
      if (rule('r29')) need(b.amount_minor <= d.balance_minor, 409, 'more_than_owed');
      if (rule('r30')) need(b.paid_on <= today('paid'), 422, 'in_the_future');
      const p = add(payments, { debt_id: d.id, status: 'received', amount_minor: b.amount_minor, paid_on: b.paid_on });
      d.balance_minor -= p.amount_minor;
      const a = activeOf(d);
      if (a) fill(a, p.amount_minor);
      if (d.balance_minor <= 0) {
        d.status = 'paid';
        if (a) a.status = 'kept';
        closePlans(d);
      }
      return [201, paymentOut(p)];
    }, true],
    ['POST', /^\/payments\/([^/]+)\/void$/, (who, id) => {
      only(who, 'admin');
      const p = find(payments, id);
      need(p, 404, 'not_found');
      const d = debtFor(who, String(p.debt_id));
      alive(d);
      need(p.status !== 'voided', 409, 'already_voided');
      if (rule('r32')) need(p.status !== 'settled', 409, 'already_settled');
      p.status = 'voided';
      d.balance_minor += p.amount_minor;
      const a = agreements.findLast((x) => x.debt_id === d.id && ['active', 'kept'].includes(x.status));
      if (a && rule('r31')) endAgreement(d, a);
      else if (d.status === 'paid') d.status = 'open';
      return [200, paymentOut(p)];
    }],
    ['POST', /^\/creditors\/([^/]+)\/settlements$/, (who, id) => {
      only(who, 'admin');
      const u = find(users, id);
      need(u?.role === 'creditor', 404, 'not_found');
      const limit = dayOf(dayIn(gone, 'settle', now - 14 * DAY));
      const list = payments.filter((p) => (p.status === 'received' || (p.status === 'settled' && !rule('again'))) && find(debts, String(p.debt_id)).creditor_id === u.id && (!rule('r35') || p.paid_on <= limit));
      const collected = list.reduce((n, p) => n + p.amount_minor, 0);
      if (rule('r36')) need(collected >= 10000, 409, 'too_little');
      let hundredths = 0, floored = 0;
      for (const p of list) {
        const d = find(debts, String(p.debt_id));
        const old = (dayMs(d.got_on) - dayMs(d.overdue_since)) / DAY > 365;
        const part = p.amount_minor * (u.commission_percent + (old && rule('r33') ? 10 : 0));
        hundredths += part;
        floored += Math.floor(part / 100);
        p.status = 'settled';
      }
      const commission = rule('r34') ? Math.floor((hundredths + 50) / 100) : floored;
      const s = add(settlements, { creditor_id: u.id, payments: list.length, collected_minor: collected, commission_minor: commission, payout_minor: collected - commission });
      return [201, { id: s.id, creditor_id: s.creditor_id, payments: s.payments, collected_minor: s.collected_minor, commission_minor: s.commission_minor, payout_minor: s.payout_minor }];
    }],
  ];

  function handle(req, text) {
    const url = new URL(req.url, 'http://service'), { key } = req, held = hash(key);
    const who = key === adminKey ? { id: null, role: 'admin' } : users.find((u) => u.key === held);
    need(key && who, 401, 'unauthorized');
    for (const [method, path, fn, once] of routes) {
      const m = method === req.method && path.exec(url.pathname);
      if (!m) continue;
      let body = {};
      try { body = text ? JSON.parse(text) : {}; } catch { refuse(400, 'bad_json'); }
      need(body && typeof body === 'object' && !Array.isArray(body), 400, 'bad_json');
      const sent = once && rule('r03') && req.headers['idempotency-key'];
      const slot = JSON.stringify([who.id, url.pathname, sent]);
      if (sent && answers.has(slot)) return answers.get(slot);
      const out = fn(who, m[1] && decodeURIComponent(m[1]), body, url.searchParams);
      if (sent) answers.set(slot, out);
      return out;
    }
    return refuse(404, 'not_found');
  }

  return handle(call, call.raw);
}
