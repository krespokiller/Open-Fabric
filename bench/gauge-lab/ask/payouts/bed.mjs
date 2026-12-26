// A small service in memory that follows full.md. One flag per rule: with the flag on, that rule is not followed.
import http from 'node:http';
import { randomBytes } from 'node:crypto';

export const flags = Array.from({ length: 36 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// Rules that most developers would follow without being told.
export const natural = ['r15', 'r23', 'r24', 'r26', 'r29', 'r32', 'r33', 'r36'];

const DAY = 86400000;
const day = (n = 0) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
class Refused extends Error { constructor(status, code) { super(code); this.status = status; } }
const no = (status, code) => { throw new Refused(status, code); };
const text = (v) => (typeof v === 'string' && v.trim() !== '' ? v : no(422, 'invalid_text'));
const int = (v, min = 1) => (Number.isSafeInteger(v) && v >= min ? v : no(422, 'invalid_number'));
const object = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : no(422, 'invalid_object'));

export async function start({ port = 0, adminKey, flags: on = [] }) {
  const active = new Set(on);
  const off = (id) => active.has(id);
  const companies = new Map(), people = new Map(), keys = new Map(), beneficiaries = new Map(), batches = new Map(), payments = new Map();
  const movements = [], references = new Set(), repeated = new Map();
  let last = 0;
  const id = () => ++last;

  const showPerson = (p) => ({ id: p.id, company_id: p.company_id, name: p.name, role: p.role, approval_limit_minor: p.approval_limit_minor });
  const showCompany = (c) => ({ id: c.id, name: c.name, balance_minor: c.balance_minor, held_minor: c.held_minor, daily_limit_minor: c.daily_limit_minor });
  const showBeneficiary = (b, who) => ({ id: b.id, company_id: b.company_id, name: b.name, kind: b.kind, account: who.role === 'clerk' && !off('r05') ? b.account.slice(-4) : b.account, status: b.status });
  const showBatch = (b) => ({ id: b.id, company_id: b.company_id, title: b.title, status: b.status, pay_on: b.pay_on, total_minor: b.total_minor, fee_minor: b.fee_minor, created_by: b.created_by, reviewed_by: b.reviewed_by, note: b.note, payments: b.payments.map((p) => ({ ...p })) });

  const allow = (who, ...roles) => { if (!roles.includes(who.role)) no(403, 'not_allowed'); };
  function own(map, key, who, company = (x) => x.company_id) {
    const x = map.get(Number(key));
    if (!x) no(404, 'not_found');
    if (who.role !== 'admin' && company(x) !== who.company_id) no(off('r01') ? 403 : 404, off('r01') ? 'not_yours' : 'not_found');
    return x;
  }
  const batchOf = (key, who, anyClerk) => {
    const b = own(batches, key, who);
    if (who.role === 'clerk' && b.created_by !== who.id && !anyClerk) no(404, 'not_found');
    return b;
  };
  const book = (company, kind, amount, payment_id = null) => {
    company.balance_minor += amount;
    movements.push({ company_id: company.id, id: id(), kind, amount_minor: amount, payment_id, at: new Date().toISOString().slice(0, 19) + 'Z' });
  };
  const over = (sum, limit) => (off('r23') ? sum >= limit : sum > limit);
  const counted = (b) => (off('r24') ? b.total_minor + b.fee_minor : b.total_minor);
  function usedOn(company_id, pay_on, statuses) {
    let sum = 0;
    for (const b of batches.values()) {
      const gone = off('r26') && b.status === 'cancelled' && b.reviewed_by !== null;
      if (b.company_id !== company_id || b.pay_on !== pay_on || !(statuses.includes(b.status) || gone)) continue;
      sum += counted(b);
      if (off('r26')) for (const p of b.payments) if (p.status === 'returned') sum -= p.amount_minor;
    }
    return sum;
  }
  function feeOf(amount, kind) {
    if (kind === 'staff' && !off('r17')) return 0;
    const fee = off('r15') ? Math.floor(amount / 200) : Math.floor((amount + 100) / 200);
    return off('r16') ? fee : Math.min(500, Math.max(20, fee));
  }

  const routes = [
    ['POST', /^\/companies$/, (who, _, body) => {
      allow(who, 'admin');
      const c = { id: id(), name: text(body.name), balance_minor: 0, held_minor: 0, daily_limit_minor: int(body.daily_limit_minor, 0) };
      companies.set(c.id, c);
      return [201, showCompany(c)];
    }],
    ['POST', /^\/companies\/(\d+)\/people$/, (who, key, body) => {
      allow(who, 'admin');
      const c = own(companies, key, who, (x) => x.id);
      if (!['clerk', 'approver'].includes(body.role)) no(422, 'invalid_role');
      const p = { id: id(), company_id: c.id, name: text(body.name), role: body.role, approval_limit_minor: body.role === 'approver' ? int(body.approval_limit_minor, 0) : null };
      const api_key = randomBytes(18).toString('hex');
      people.set(p.id, p);
      keys.set(api_key, p);
      return [201, { ...showPerson(p), api_key }];
    }],
    ['POST', /^\/companies\/(\d+)\/deposits$/, (who, key, body) => {
      allow(who, 'admin');
      const c = own(companies, key, who, (x) => x.id);
      const amount = int(body.amount_minor), reference = text(body.reference);
      if (references.has(reference) && !off('r02')) no(409, 'already_booked');
      references.add(reference);
      book(c, 'deposit', amount);
      return [201, showCompany(c)];
    }],
    ['GET', /^\/companies\/(\d+)\/statement$/, (who, key, _, query) => {
      allow(who, 'approver', 'admin');
      const c = own(companies, key, who, (x) => x.id);
      const month = query.get('month') ?? '';
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) no(422, 'invalid_month');
      if (month > day().slice(0, 7) && !off('r35')) no(422, 'month_not_started');
      const mine = movements.filter((m) => m.company_id === c.id);
      const sum = (list) => list.reduce((s, m) => s + m.amount_minor, 0);
      const inside = mine.filter((m) => m.at.slice(0, 7) === month);
      const opening = sum(mine.filter((m) => m.at.slice(0, 7) < month));
      if (off('r36')) inside.reverse();
      return [200, { company: showCompany(c), month, opening_minor: opening, closing_minor: opening + sum(inside), movements: inside.map(({ company_id, ...m }) => m) }];
    }],
    ['POST', /^\/beneficiaries$/, (who, _, body) => {
      allow(who, 'clerk', 'approver');
      const name = text(body.name), account = text(body.account);
      if (!['supplier', 'staff'].includes(body.kind)) no(422, 'invalid_kind');
      if (!off('r03') && [...beneficiaries.values()].some((b) => b.company_id === who.company_id && b.account === account)) no(409, 'account_exists');
      const b = { id: id(), company_id: who.company_id, name, kind: body.kind, account, status: 'new', added_by: who.id };
      beneficiaries.set(b.id, b);
      return [201, showBeneficiary(b, who)];
    }],
    ['GET', /^\/beneficiaries$/, (who) => {
      const list = [...beneficiaries.values()].filter((b) => who.role === 'admin' || b.company_id === who.company_id);
      const low = (b) => b.name.toLowerCase();
      if (!off('r06')) list.sort((a, b) => (low(a) < low(b) ? -1 : low(a) > low(b) ? 1 : a.id - b.id));
      return [200, { beneficiaries: list.map((b) => showBeneficiary(b, who)) }];
    }],
    ['POST', /^\/beneficiaries\/(\d+)\/status$/, (who, key, body) => {
      allow(who, 'approver');
      const b = own(beneficiaries, key, who);
      if (!['confirmed', 'blocked'].includes(body.status)) no(422, 'invalid_status');
      if (body.status === 'confirmed' && b.added_by === who.id && !off('r04')) no(403, 'added_by_you');
      b.status = body.status;
      return [200, showBeneficiary(b, who)];
    }],
    ['POST', /^\/batches$/, (who, _, body, __, headers) => {
      allow(who, 'clerk', 'approver');
      const repeat = headers['idempotency-key'] === undefined || off('r12') ? null : `${who.id} ${headers['idempotency-key']}`;
      if (repeat && repeated.has(repeat)) return [201, showBatch(repeated.get(repeat))];
      const title = text(body.title), pay_on = body.pay_on;
      if (typeof pay_on !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(pay_on) || new Date(`${pay_on}T00:00:00Z`).toJSON()?.slice(0, 10) !== pay_on) no(422, 'invalid_day');
      if (!off('r11') && (pay_on < day() || pay_on > day(60))) no(422, 'day_not_allowed');
      if (!Array.isArray(body.payments)) no(422, 'invalid_payments');
      if (!off('r07') && (body.payments.length < 1 || body.payments.length > 100)) no(422, 'invalid_payments');
      const seen = new Set();
      const lines = body.payments.map((p) => {
        const to = own(beneficiaries, object(p).beneficiary_id, who);
        const amount = int(p.amount_minor, off('r09') ? 1 : 100);
        if (seen.has(to.id) && !off('r08')) no(422, 'repeated_beneficiary');
        seen.add(to.id);
        if (to.status === 'blocked' && !off('r10')) no(409, 'blocked_beneficiary');
        return { to, amount, fee: feeOf(amount, to.kind) };
      });
      const b = { id: 0, company_id: who.company_id, title, status: 'waiting', pay_on, total_minor: lines.reduce((s, l) => s + l.amount, 0), fee_minor: lines.reduce((s, l) => s + l.fee, 0), created_by: who.id, reviewed_by: null, note: null, payments: [] };
      if (off('r25') && over(usedOn(b.company_id, pay_on, ['waiting', 'approved', 'finished']) + counted(b), companies.get(b.company_id).daily_limit_minor)) no(409, 'daily_limit');
      b.id = id();
      b.payments = lines.map((l) => ({ id: id(), batch_id: b.id, beneficiary_id: l.to.id, amount_minor: l.amount, fee_minor: l.fee, status: 'pending', reason: null }));
      batches.set(b.id, b);
      for (const p of b.payments) payments.set(p.id, p);
      if (repeat) repeated.set(repeat, b);
      return [201, showBatch(b)];
    }],
    ['GET', /^\/batches$/, (who, _, __, query) => {
      const status = query.get('status');
      const list = [...batches.values()].filter((b) => (who.role === 'admin' || b.company_id === who.company_id) && (who.role !== 'clerk' || b.created_by === who.id || off('r13')) && (!status || b.status === status));
      if (!off('r14')) list.sort((a, b) => (a.pay_on < b.pay_on ? -1 : a.pay_on > b.pay_on ? 1 : a.id - b.id));
      return [200, { batches: list.map(showBatch) }];
    }],
    ['GET', /^\/batches\/(\d+)$/, (who, key) => [200, showBatch(batchOf(key, who, off('r13')))]],
    ['POST', /^\/batches\/(\d+)\/review$/, (who, key, body) => {
      allow(who, 'approver');
      const b = own(batches, key, who), c = companies.get(b.company_id);
      if (!['approve', 'reject'].includes(body.decision)) no(422, 'invalid_decision');
      if (body.decision === 'reject') text(body.note);
      if (b.status !== 'waiting' && !off('r19')) no(409, 'not_waiting');
      if (body.decision === 'reject') {
        Object.assign(b, { status: 'rejected', reviewed_by: who.id, note: body.note });
        return [200, showBatch(b)];
      }
      if (b.created_by === who.id && !off('r18')) no(403, 'prepared_by_you');
      if (day() > b.pay_on && !off('r22')) no(409, 'too_late');
      if (!off('r21') && b.payments.some((p) => beneficiaries.get(p.beneficiary_id).status !== 'confirmed')) no(409, 'beneficiary_not_confirmed');
      if (over(counted(b), who.approval_limit_minor)) no(403, 'approval_limit');
      if (over(usedOn(b.company_id, b.pay_on, ['approved', 'finished']) + counted(b), c.daily_limit_minor)) no(409, 'daily_limit');
      if (!off('r20') && c.balance_minor - c.held_minor < b.total_minor + b.fee_minor) no(409, 'not_enough_money');
      c.held_minor += b.total_minor + b.fee_minor;
      Object.assign(b, { status: 'approved', reviewed_by: who.id, note: null });
      return [200, showBatch(b)];
    }],
    ['POST', /^\/batches\/(\d+)\/cancel$/, (who, key) => {
      allow(who, 'clerk', 'approver');
      const b = batchOf(key, who, off('r28')), c = companies.get(b.company_id);
      if (!['waiting', 'approved'].includes(b.status)) no(409, 'cannot_cancel');
      if (b.status === 'approved') {
        if (day() >= b.pay_on && !off('r27')) no(409, 'too_late');
        for (const p of b.payments) if (p.status === 'pending') c.held_minor -= p.amount_minor + (off('r29') ? 0 : p.fee_minor);
      }
      b.status = 'cancelled';
      return [200, showBatch(b)];
    }],
    ['POST', /^\/payments\/(\d+)\/bank$/, (who, key, body) => {
      allow(who, 'admin');
      const p = payments.get(Number(key)) ?? no(404, 'not_found');
      const b = batches.get(p.batch_id), c = companies.get(b.company_id);
      if (!['paid', 'returned'].includes(body.result)) no(422, 'invalid_result');
      if (body.result === 'returned') text(body.reason);
      if (p.status === body.result && !off('r31')) return [200, { ...p }];
      if (body.result === 'paid') {
        if (p.status !== 'pending' || b.status !== 'approved') no(409, 'cannot_pay');
        if (day() < b.pay_on && !off('r30')) no(409, 'too_early');
        if (off('r33') && beneficiaries.get(p.beneficiary_id).status === 'blocked') no(409, 'blocked_beneficiary');
        p.status = 'paid';
        c.held_minor -= p.amount_minor + p.fee_minor;
        book(c, 'payment', -p.amount_minor, p.id);
        if (p.fee_minor) book(c, 'fee', -p.fee_minor, p.id);
        if (!off('r34') && b.payments.every((x) => x.status !== 'pending')) b.status = 'finished';
      } else {
        if (p.status !== 'paid') no(409, 'not_paid');
        Object.assign(p, { status: 'returned', reason: body.reason });
        book(c, 'return', p.amount_minor + (off('r32') ? p.fee_minor : 0), p.id);
      }
      return [200, { ...p }];
    }],
  ];

  async function answer(req) {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/health') return [200, { ok: true }];
    let raw = '';
    for await (const piece of req) raw += piece;
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    const who = key === adminKey ? { role: 'admin' } : keys.get(key) ?? no(401, 'unknown_key');
    for (const [method, pattern, handle] of routes) {
      const match = req.method === method && pattern.exec(url.pathname);
      if (!match) continue;
      let body = {};
      if (raw) try { body = JSON.parse(raw); } catch { no(400, 'invalid_json'); }
      return handle(who, match[1], object(body), url.searchParams, req.headers);
    }
    return no(404, 'not_found');
  }

  const server = http.createServer(async (req, res) => {
    let status, body;
    try { [status, body] = await answer(req); } catch (e) { status = e.status ?? 500; body = { error: e.message }; }
    res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
  });
  await new Promise((done, bad) => server.once('error', bad).listen(port, '127.0.0.1', done));
  return { port: server.address().port, close: () => new Promise((done) => { server.close(done); server.closeAllConnections(); }) };
}
