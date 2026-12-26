// The reference of bed.mjs again, sound also when calls arrive at the same moment, repeated, from the wrong person or badly made.
// Each flag of `flags` leaves one fault in it. Each flag of `sound` is another correct design.
import { createServer } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';

export const flags = [
  // Looks first and writes a moment later.
  'race_reference', 'race_debt_key', 'race_payment_key', 'race_payment_limit', 'lost_payment', 'race_instalments', 'race_agreement',
  'race_agreement_balance', 'race_contacts', 'race_contact_paid', 'race_result', 'race_settlement', 'settlement_sweeps', 'race_void_settled',
  'race_void', 'lost_void', 'race_break', 'race_withdraw',
  // The same call again.
  'key_after_checks', 'key_only_live', 'no_key_is_a_key', 'void_again',
  // Whose it is.
  'key_for_all', 'anyone_result', 'anyone_collects', 'anyone_moves_money', 'body_names_owner', 'query_names_owner', 'open_reads',
  // What comes in.
  'debt_any_number', 'payment_any_number', 'negative_discount', 'days_roll', 'long_fails', 'bad_json_fails', 'bad_id_fails', 'quotes_change',
  'user_unchecked', 'assign_anyone', 'result_any_word',
];
export const sound = [
  'codes_400', 'role_404', 'ids_uuid', 'ids_text', 'extra_fields', 'key_busy_409', 'key_again_200', 'key_strict', 'void_again_200',
  'slow', 'queue', 'busy_409', 'long_refused', 'strict_fields',
];

const DAY = 86400000;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const between = (a, b) => a + Math.random() * (b - a);
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const dayMs = (day) => Date.parse(`${day}T00:00:00Z`);
const timeOut = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isCount = (v) => Number.isSafeInteger(v) && v > 0;
const weekOf = (ms) => { const n = Math.floor(ms / DAY); return n - ((n + 3) % 7); };
// The day of a text, or null. A day past the end of a month is no day, unless `roll` is on.
function readDay(v, roll) {
  const m = typeof v === 'string' && /^(\d{4})-(\d\d)-(\d\d)$/.exec(v);
  if (!m) return null;
  const day = dayOf(Date.UTC(+m[1], m[2] - 1, +m[3]));
  return day === v || roll ? day : null;
}

class Refusal extends Error { constructor(status, code) { super(code); this.status = status; } }
const refuse = (status, code) => { throw new Refusal(status, code); };
const need = (cond, status, code) => { if (!cond) refuse(status, code); };

// `delay` is [from, to]: every answer waits a time at random between the two, in ms.
export async function start({ port = 0, adminKey, flags: on = [], delay = null }) {
  const set = new Set(on);
  for (const f of set) if (!flags.includes(f) && !sound.includes(f)) throw new Error(`no such flag: ${f}`);
  const has = (id) => set.has(id);
  const late = has('slow') ? [50, 150] : delay;
  // The moment between the look and the write of a faulty service.
  const gap = (...names) => (names.some(has) ? wait(between(20, 35)) : null);
  let last = 0;
  const users = [], debts = [], contacts = [], agreements = [], payments = [], settlements = [];
  const answers = new Map(), keyOwner = new Map(), held = new Set();
  let line = Promise.resolve();
  const today = () => dayOf(Date.now());
  const add = (list, row) => {
    row.n = ++last;
    row.id = has('ids_uuid') ? randomUUID() : has('ids_text') ? `x_${randomBytes(8).toString('hex')}` : row.n;
    list.push(row);
    return row;
  };
  const find = (list, id) => {
    if (has('bad_id_fails') && !/^\d{1,9}$/.test(id)) throw new Error('invalid input for type integer');
    return list.find((x) => String(x.id) === String(id));
  };
  const text = (v) => (has('quotes_change') ? v.replaceAll("'", "''") : v);
  function fits(...values) {
    for (const v of values) {
      if (has('long_fails') && ((typeof v === 'string' && v.length > 255) || v > 2147483647)) throw new Error('value too long');
      if (has('long_refused')) need(!((typeof v === 'string' && v.length > 200) || v > 2147483647), 422, 'too_long');
    }
  }

  const more = () => (has('extra_fields') ? { created_at: timeOut(Date.now()), currency: 'EUR', links: { self: '/' } } : {});
  const userOut = (u) => ({ id: u.id, name: u.name, role: u.role, commission_percent: u.commission_percent, ...more() });
  const debtOut = (d) => ({ id: d.id, creditor_id: d.creditor_id, collector_id: d.collector_id, reference: d.reference, debtor_number: d.debtor_number, debtor_name: d.debtor_name, status: d.status, overdue_since: d.overdue_since, original_minor: d.original_minor, balance_minor: d.balance_minor, ...more() });
  const contactOut = (c, who) => ({ id: c.id, debt_id: c.debt_id, channel: c.channel, at: timeOut(c.at), status: c.status, note: who.role === 'creditor' ? null : c.note, ...more() });
  const agreementOut = (a) => ({ id: a.id, debt_id: a.debt_id, status: a.status, agreed_minor: a.agreed_minor, instalments: a.instalments.map((i) => ({ ...i })), ...more() });
  const paymentOut = (p) => ({ id: p.id, debt_id: p.debt_id, status: p.status, amount_minor: p.amount_minor, paid_on: p.paid_on, ...more() });

  const only = (who, ...roles) => need(roles.includes(who.role), has('role_404') ? 404 : 403, 'not_allowed');
  const owns = (who, d) => who.role === 'admin' || (who.role === 'creditor' ? d.creditor_id : d.collector_id) === who.id;
  function debtFor(who, id, open = false) {
    const d = find(debts, id);
    need(d && (open || owns(who, d)), 404, 'not_found');
    return d;
  }
  const alive = (d) => need(d.status !== 'withdrawn', 409, 'debt_withdrawn');
  const unpaid = (d) => { alive(d); need(d.status !== 'paid', 409, 'debt_paid'); };
  const activeOf = (d) => agreements.findLast((a) => a.debt_id === d.id && a.status === 'active');
  const short = (i) => i.paid_minor < i.amount_minor;

  function closePlans(d) {
    for (const c of contacts) if (c.debt_id === d.id && c.status === 'planned') c.status = 'cancelled';
  }
  function endAgreement(d, a) {
    a.status = 'broken';
    d.balance_minor += a.discount;
    if (d.status !== 'withdrawn') d.status = 'open';
  }
  function fill(list, amount) {
    for (const i of list) {
      const part = Math.min(amount, i.amount_minor - i.paid_minor);
      i.paid_minor += part;
      amount -= part;
    }
  }
  function monthLater(first, n) {
    const [y, m, d] = first.split('-').map(Number);
    return dayOf(Date.UTC(y, m - 1 + n, Math.min(d, new Date(Date.UTC(y, m + n, 0)).getUTCDate())));
  }
  const day = (v) => readDay(v, has('days_roll')) ?? refuse(422, 'bad_day');
  function moment(v) {
    const m = typeof v === 'string' && /^(\d{4}-\d\d-\d\d)T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)(\.\d+)?Z$/.exec(v);
    need(m, 422, 'bad_time');
    return Date.parse(`${day(m[1])}T${m[2]}:${m[3]}:${m[4]}Z`);
  }

  // Without a flag no handler waits, so each one runs whole before the next.
  const routes = [
    ['POST', /^\/users$/, ['name', 'role', 'commission_percent'], async (who, _, b) => {
      only(who, 'admin');
      need(isText(b.name), 422, 'invalid');
      if (!has('user_unchecked')) {
        need(['creditor', 'collector'].includes(b.role), 422, 'invalid');
        if (b.role === 'creditor') need(Number.isInteger(b.commission_percent) && b.commission_percent >= 0 && b.commission_percent <= 90, 422, 'invalid');
      }
      fits(b.name);
      const u = add(users, { name: text(b.name), role: b.role, commission_percent: b.role === 'creditor' ? b.commission_percent : null, key: `key_${randomUUID()}` });
      return [201, { ...userOut(u), api_key: u.key }];
    }],
    ['POST', /^\/debts$/, ['reference', 'debtor_number', 'debtor_name', 'amount_minor', 'overdue_since'], async (who, _, b) => {
      only(who, 'creditor');
      need(isText(b.reference) && isText(b.debtor_number) && isText(b.debtor_name), 422, 'invalid');
      need(has('debt_any_number') ? typeof b.amount_minor === 'number' : isCount(b.amount_minor), 422, 'invalid');
      need(b.amount_minor >= 5000, 422, 'too_small');
      const since = day(b.overdue_since);
      fits(b.reference, b.debtor_number, b.debtor_name, b.amount_minor);
      const owner = has('body_names_owner') ? b.creditor_id ?? who.id : who.id;
      need(!debts.some((d) => d.creditor_id === owner && d.reference === text(b.reference) && d.status !== 'withdrawn'), 409, 'reference_taken');
      if (has('race_reference')) await gap('race_reference');
      const d = add(debts, { creditor_id: owner, collector_id: null, reference: text(b.reference), debtor_number: b.debtor_number, debtor_name: text(b.debtor_name), status: 'open', overdue_since: since, original_minor: b.amount_minor, balance_minor: b.amount_minor, got_on: today() });
      return [201, debtOut(d)];
    }, 'debt'],
    ['GET', /^\/debts$/, null, async (who, _, b, query) => {
      const status = query.get('status');
      if (has('strict_fields')) {
        need([...query.keys()].every((k) => k === 'status'), 400, 'unknown_filter');
        need(!status || ['open', 'agreed', 'paid', 'withdrawn'].includes(status), 400, 'unknown_status');
      }
      const asked = has('query_names_owner') && (query.get('creditor_id') ?? query.get('collector_id'));
      const list = debts.filter((d) => (asked ? [String(d.creditor_id), String(d.collector_id)].includes(asked) : owns(who, d)) && (!status || d.status === status));
      list.sort((x, y) => (x.overdue_since < y.overdue_since ? -1 : x.overdue_since > y.overdue_since ? 1 : x.n - y.n));
      return [200, { debts: list.map(debtOut) }];
    }],
    ['GET', /^\/debts\/([^/]+)$/, null, async (who, id) => {
      const d = debtFor(who, id);
      const mine = (list, out) => list.filter((x) => x.debt_id === d.id).map((x) => out(x, who)).reverse();
      return [200, { ...debtOut(d), contacts: mine(contacts, contactOut), agreements: mine(agreements, agreementOut), payments: mine(payments, paymentOut) }];
    }],
    ['POST', /^\/debts\/([^/]+)\/assign$/, ['collector_id'], async (who, id, b) => {
      only(who, 'admin');
      const d = debtFor(who, id);
      unpaid(d);
      need(['string', 'number'].includes(typeof b.collector_id), 422, 'invalid');
      const u = users.find((x) => String(x.id) === String(b.collector_id));
      need(u && (u.role === 'collector' || has('assign_anyone')), 422, 'no_such_collector');
      d.collector_id = u.id;
      return [200, debtOut(d)];
    }],
    ['POST', /^\/debts\/([^/]+)\/withdraw$/, [], async (who, id) => {
      only(who, 'creditor');
      const d = debtFor(who, id);
      need(!['paid', 'withdrawn'].includes(d.status), 409, 'cannot_withdraw');
      need(!activeOf(d), 409, 'has_agreement');
      if (has('race_withdraw')) await gap('race_withdraw');
      d.status = 'withdrawn';
      closePlans(d);
      return [200, debtOut(d)];
    }],
    ['POST', /^\/debts\/([^/]+)\/contacts$/, ['channel', 'at'], async (who, id, b) => {
      only(who, 'collector');
      const d = debtFor(who, id, has('anyone_collects'));
      unpaid(d);
      need(['call', 'message', 'visit'].includes(b.channel), 422, 'invalid');
      const at = moment(b.at), when = new Date(at), hour = when.getUTCHours();
      need(hour >= 8 && hour < 20, 409, 'bad_hour');
      need(when.getUTCDay() !== 0, 409, 'bad_day');
      const limits = () => {
        const counted = contacts.filter((c) => c.status !== 'cancelled' && debts.find((x) => x.id === c.debt_id).debtor_number === d.debtor_number);
        need(counted.filter((c) => weekOf(c.at) === weekOf(at)).length < 3, 409, 'too_many');
        need(!counted.some((c) => c.status === 'reached' && at >= c.at && at < c.at + 3 * DAY), 409, 'too_soon');
        const a = activeOf(d);
        if (a) need(a.instalments.some((i) => short(i) && dayOf(at) > i.due_on), 409, 'has_agreement');
      };
      limits();
      if (has('race_contacts')) { await gap('race_contacts'); unpaid(d); }
      if (has('race_contact_paid')) { await gap('race_contact_paid'); limits(); }
      return [201, contactOut(add(contacts, { debt_id: d.id, channel: b.channel, at, status: 'planned', note: null }), who)];
    }],
    ['POST', /^\/contacts\/([^/]+)\/result$/, ['result', 'note'], async (who, id, b) => {
      only(who, 'collector');
      const c = find(contacts, id);
      need(c, 404, 'not_found');
      const d = debtFor(who, c.debt_id, has('anyone_result'));
      alive(d);
      need(has('result_any_word') ? isText(b.result) : ['reached', 'no_answer', 'cancelled'].includes(b.result), 422, 'invalid');
      need(b.note === undefined || b.note === null || typeof b.note === 'string', 422, 'invalid');
      fits(b.note);
      need(c.status === 'planned', 409, 'already_written');
      if (b.result !== 'cancelled') need(c.at <= Date.now(), 409, 'too_early');
      if (has('race_result')) await gap('race_result');
      c.status = b.result;
      c.note = typeof b.note === 'string' ? text(b.note) : null;
      return [200, contactOut(c, who)];
    }],
    ['POST', /^\/debts\/([^/]+)\/agreements$/, ['discount_percent', 'instalments', 'first_due_on'], async (who, id, b) => {
      only(who, 'collector');
      const d = debtFor(who, id, has('anyone_collects'));
      unpaid(d);
      const { discount_percent: percent, instalments: n } = b;
      need(Number.isInteger(percent) && (percent >= 0 || has('negative_discount')) && percent <= 30 && isCount(n) && n <= 12, 422, 'invalid');
      const first = day(b.first_due_on);
      need(!activeOf(d), 409, 'has_agreement');
      const sums = () => {
        const discount = Math.floor((d.balance_minor * percent) / 100), agreed = d.balance_minor - discount, each = Math.floor(agreed / n);
        need(each >= 2000, 422, 'instalment_too_small');
        return { discount, agreed, each };
      };
      let s = sums();
      if (has('race_agreement')) { await gap('race_agreement'); s = sums(); }
      if (has('race_agreement_balance')) { await gap('race_agreement_balance'); unpaid(d); need(!activeOf(d), 409, 'has_agreement'); }
      const instalments = Array.from({ length: n }, (_, i) => ({ due_on: monthLater(first, i), amount_minor: s.each + (i === n - 1 ? s.agreed - s.each * n : 0), paid_minor: 0 }));
      const a = add(agreements, { debt_id: d.id, status: 'active', agreed_minor: s.agreed, discount: s.discount, instalments });
      d.balance_minor = s.agreed;
      d.status = 'agreed';
      return [201, agreementOut(a)];
    }],
    ['POST', /^\/agreements\/([^/]+)\/break$/, [], async (who, id) => {
      only(who, 'collector', 'admin');
      const a = find(agreements, id);
      need(a, 404, 'not_found');
      const d = debtFor(who, a.debt_id, has('anyone_collects'));
      alive(d);
      need(a.status === 'active', 409, 'not_active');
      need(a.instalments.some((i) => short(i) && (dayMs(today()) - dayMs(i.due_on)) / DAY > 5), 409, 'too_early');
      if (has('race_break')) await gap('race_break');
      endAgreement(d, a);
      return [200, agreementOut(a)];
    }],
    ['POST', /^\/debts\/([^/]+)\/payments$/, ['amount_minor', 'paid_on'], async (who, id, b) => {
      if (!has('anyone_moves_money')) only(who, 'admin');
      const d = debtFor(who, id);
      alive(d);
      need(has('payment_any_number') ? typeof b.amount_minor === 'number' : isCount(b.amount_minor), 422, 'invalid');
      const on = day(b.paid_on);
      need(b.amount_minor <= d.balance_minor, 409, 'more_than_owed');
      need(on <= today(), 422, 'in_the_future');
      let before = d.balance_minor, plan = activeOf(d)?.instalments.map((i) => ({ ...i }));
      if (has('race_payment_limit')) { await gap('race_payment_limit'); alive(d); }
      if (has('lost_payment') || has('race_instalments')) { await gap('lost_payment', 'race_instalments'); alive(d); need(b.amount_minor <= d.balance_minor, 409, 'more_than_owed'); }
      if (!has('lost_payment')) before = d.balance_minor;
      const p = add(payments, { debt_id: d.id, status: 'received', amount_minor: b.amount_minor, paid_on: on });
      d.balance_minor = before - p.amount_minor;
      const a = activeOf(d);
      if (a) {
        if (has('race_instalments') && plan) a.instalments = plan;
        fill(a.instalments, p.amount_minor);
      }
      if (d.balance_minor <= 0) {
        d.status = 'paid';
        if (a) a.status = 'kept';
        closePlans(d);
      }
      return [201, paymentOut(p)];
    }, 'payment'],
    ['POST', /^\/payments\/([^/]+)\/void$/, [], async (who, id) => {
      if (!has('anyone_moves_money')) only(who, 'admin');
      const p = find(payments, id);
      need(p, 404, 'not_found');
      const d = debtFor(who, p.debt_id);
      if (p.status === 'voided' && has('void_again_200')) return [200, paymentOut(p)];
      alive(d);
      if (!has('void_again')) need(p.status !== 'voided', 409, 'already_voided');
      need(p.status !== 'settled', 409, 'already_settled');
      const again = p.status === 'voided';
      let before = d.balance_minor;
      if (has('race_void')) { await gap('race_void'); need(p.status !== 'settled', 409, 'already_settled'); }
      if (has('race_void_settled') || has('lost_void')) { await gap('race_void_settled', 'lost_void'); need(p.status !== 'voided', 409, 'already_voided'); }
      if (has('lost_void')) need(p.status !== 'settled', 409, 'already_settled'); else before = d.balance_minor;
      p.status = 'voided';
      d.balance_minor = before + (again ? 0 : p.amount_minor);
      const a = agreements.findLast((x) => x.debt_id === d.id && ['active', 'kept'].includes(x.status));
      if (a) endAgreement(d, a);
      else if (d.status === 'paid') d.status = 'open';
      return [200, paymentOut(p)];
    }],
    ['POST', /^\/creditors\/([^/]+)\/settlements$/, [], async (who, id) => {
      if (!has('anyone_moves_money')) only(who, 'admin');
      const u = find(users, id);
      need(u?.role === 'creditor', 404, 'not_found');
      const limit = dayOf(Date.now() - 14 * DAY);
      const ready = () => payments.filter((p) => p.status === 'received' && debts.find((d) => d.id === p.debt_id).creditor_id === u.id && p.paid_on <= limit);
      const list = ready();
      const collected = list.reduce((n, p) => n + p.amount_minor, 0);
      need(collected >= 10000, 409, 'too_little');
      if (has('race_settlement')) await gap('race_settlement');
      if (has('settlement_sweeps')) {
        await gap('settlement_sweeps');
        need(list.every((p) => p.status === 'received'), 409, 'changed');
        for (const p of ready()) p.status = 'settled';
      }
      let hundredths = 0;
      for (const p of list) {
        const d = debts.find((x) => x.id === p.debt_id);
        hundredths += p.amount_minor * (u.commission_percent + ((dayMs(d.got_on) - dayMs(d.overdue_since)) / DAY > 365 ? 10 : 0));
        p.status = 'settled';
      }
      const commission = Math.floor((hundredths + 50) / 100);
      const s = add(settlements, { creditor_id: u.id, payments: list.length, collected_minor: collected, commission_minor: commission, payout_minor: collected - commission });
      return [201, { id: s.id, creditor_id: s.creditor_id, payments: s.payments, collected_minor: s.collected_minor, commission_minor: s.commission_minor, payout_minor: s.payout_minor, ...more() }];
    }],
  ];

  // What a call works on, for the design that refuses a call when another one is working on the same.
  function subjects(who, path, id, body) {
    const kind = path.split('/')[1];
    const row = { contacts, agreements, payments }[kind]?.find((x) => String(x.id) === id);
    const d = debts.find((x) => String(x.id) === String(row ? row.debt_id : id));
    if (kind === 'creditors') return [`c${id}`];
    if (kind === 'debts' && !id) return [`c${who.id}`, `n${body.debtor_number}`];
    return d ? [`c${d.creditor_id}`, `n${d.debtor_number}`] : [];
  }
  async function guarded(who, method, path, id, body, work) {
    if (method === 'GET') return work();
    if (has('busy_409')) {
      const all = subjects(who, path, id, body);
      need(!all.some((s) => held.has(s)), 409, 'busy');
      for (const s of all) held.add(s);
      try { await wait(8); return await work(); } finally { for (const s of all) held.delete(s); }
    }
    if (has('queue')) {
      const turn = line.then(async () => { await wait(2); return work(); });
      line = turn.catch(() => {});
      return turn;
    }
    return work();
  }

  async function keyed(what, who, path, sent, body, work) {
    if (sent === undefined) {
      if (has('key_strict')) refuse(400, 'key_needed');
      if (!has('no_key_is_a_key')) return work();
    }
    if (has('key_strict')) {
      need((keyOwner.get(sent) ?? who.id) === who.id, 409, 'key_taken');
      keyOwner.set(sent, who.id);
    }
    const slot = JSON.stringify([has('key_for_all') ? '' : who.id, path, String(sent)]);
    const first = answers.get(slot);
    const debtOf = (id) => debts.find((d) => String(d.id) === String(id));
    if (first && !(has('key_only_live') && what === 'debt' && debtOf((await first)[1].id)?.status === 'withdrawn')) {
      if (has('key_busy_409') && !first.done) refuse(409, 'in_progress');
      if (has('key_after_checks') && what === 'payment') need(body.amount_minor <= debtOf(path.split('/')[2]).balance_minor, 409, 'more_than_owed');
      const [status, answer] = await first;
      return [has('key_again_200') ? 200 : status, answer];
    }
    if (has(`race_${what}_key`)) {
      await gap(`race_${what}_key`);
      // The last of the calls writes its answer over the first one, a refusal too.
      const answer = await work().catch((e) => { if (e instanceof Refusal) return [e.status, { error: e.message }]; throw e; });
      answers.set(slot, Promise.resolve(answer));
      return answer;
    }
    const run = (async () => { if (has('key_busy_409')) await wait(8); return work(); })();
    answers.set(slot, run);
    // A refused call leaves its key free.
    try { const answer = await run; run.done = true; return answer; } catch (e) { answers.delete(slot); throw e; }
  }

  async function handle(req, raw) {
    const url = new URL(req.url, 'http://local');
    if (req.method === 'GET' && url.pathname === '/health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    let who = key === adminKey ? { id: null, role: 'admin' } : users.find((u) => u.key === key);
    if (!key && has('open_reads') && req.method === 'GET') who = { id: null, role: 'admin' };
    need(who, 401, 'unauthorized');
    for (const [method, path, known, fn, once] of routes) {
      const m = method === req.method && path.exec(url.pathname);
      if (!m) continue;
      let body = {}, id = m[1];
      try { id = id && decodeURIComponent(id); } catch { refuse(400, 'bad_id'); }
      try { body = raw ? JSON.parse(raw) : {}; } catch (e) { if (has('bad_json_fails')) throw e; refuse(400, 'bad_json'); }
      if (body === null && has('bad_json_fails')) throw new Error('null has no fields');
      need(body && typeof body === 'object' && !Array.isArray(body), 400, 'bad_json');
      if (known && has('strict_fields')) need(Object.keys(body).every((k) => known.includes(k)), 400, 'unknown_field');
      const work = () => fn(who, id, body, url.searchParams);
      const act = () => guarded(who, method, url.pathname, id, body, work);
      return once ? keyed(once, who, url.pathname, req.headers['idempotency-key'], body, act) : act();
    }
    return refuse(404, 'not_found');
  }

  const server = createServer((req, res) => {
    const parts = [];
    req.on('data', (x) => parts.push(x));
    req.on('end', async () => {
      let answer;
      try {
        if (late) await wait(between(late[0], late[1]) / 2);
        answer = await handle(req, Buffer.concat(parts).toString('utf8'));
      } catch (e) {
        answer = e instanceof Refusal ? [has('codes_400') && [409, 422].includes(e.status) ? 400 : e.status, { error: e.message }] : [500, { error: 'internal' }];
      }
      const out = JSON.stringify(answer[1]);
      if (late) await wait(between(late[0], late[1]) / 2);
      res.writeHead(answer[0], { 'Content-Type': 'application/json' });
      res.end(out);
    });
  });
  await new Promise((done, bad) => { server.once('error', bad); server.listen(port, '127.0.0.1', done); });
  return {
    port: server.address().port,
    close: () => new Promise((done) => { server.close(() => done()); server.closeAllConnections(); }),
  };
}
