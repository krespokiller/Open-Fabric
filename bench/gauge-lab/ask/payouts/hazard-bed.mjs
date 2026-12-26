// The service in memory of bed.mjs, written again with other flags. With one of `flags` on, it has a fault that a tired
// developer leaves there. With one of `sound` on, it is built in another way that is just as correct.
import http from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

export const flags = [
  // it checks, waits a little and then writes
  'race-money', 'race-daily', 'race-approve-cancel', 'race-reference', 'race-account', 'race-finished', 'race-deposit', 'race-held',
  // the same call again
  'again-key-at-once', 'again-key-late', 'again-cancel', 'again-paid', 'again-returned',
  // whose is it, and who asks
  'open-bank', 'open-review', 'clerk-blocks', 'clerk-rejects', 'body-company', 'body-status', 'filter-forgets-clerk', 'query-company', 'filter-as-sql', 'account-in-extra', 'account-in-batch',
  // what comes in
  'money-unchecked', 'money-small-column', 'lines-rounded', 'lines-half-written', 'day-rolls', 'day-crash', 'json-crash', 'id-crash', 'text-escaped', 'text-cut', 'text-crash', 'choice-approves', 'return-pending',
];
export const sound = [
  'all-refusals-400', 'forbidden-as-404', 'key-403', 'ids-uuid', 'ids-text', 'extra-fields', 'people-by-name', 'repeat-first-answer', 'one-at-a-time', 'cancel-again-200', 'short-limits', 'strict-body', 'milliseconds', 'slow',
];
export const apart = [['ids-uuid', 'ids-text']]; // sound designs that cannot be together
export const jitter = 'jitter'; // 5 to 30 ms at random in every answer

const DAY = 86400000;
const day = (n = 0) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const wait = (from, to) => new Promise((r) => setTimeout(r, randomInt(from, to + 1)));
class Refused extends Error { constructor(status, code) { super(code); this.status = status; } }
const no = (status, code) => { throw new Refused(status, code); };
const object = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : no(422, 'invalid_object'));

export async function start({ port = 0, adminKey, flags: on = [] }) {
  const active = new Set(on);
  const is = (id) => active.has(id);
  const gap = () => wait(15, 25);
  const companies = new Map(), people = new Map(), keys = new Map(), beneficiaries = new Map(), batches = new Map(), payments = new Map();
  const movements = [], references = new Set(), repeated = new Map(), busy = new Set();
  let last = 0;
  // Every row has its id and its place in the order of creation.
  const row = (what) => { const seq = ++last; return { seq, id: is('ids-uuid') ? randomUUID() : is('ids-text') ? `${what}_${randomBytes(6).toString('hex')}` : seq }; };
  const find = (map, key) => {
    if (is('id-crash') && !/^\d+$/.test(String(key))) throw new Error('invalid input syntax for type bigint');
    return ['string', 'number'].includes(typeof key) ? map.get(String(key)) : no(422, 'invalid_id');
  };

  const int = (v, min = 1) => {
    if (!Number.isSafeInteger(v) || v < min) no(422, 'invalid_number');
    if (is('short-limits') && v > 9e9) no(422, 'number_too_large');
    return v;
  };
  const text = (v) => {
    if (typeof v !== 'string' || v.trim() === '') no(422, 'invalid_text');
    if (is('short-limits') && v.length > 200) no(422, 'text_too_long');
    if (is('text-crash') && v.length > 255) throw new Error('value too long for type character varying(255)');
    if (is('text-cut')) v = v.slice(0, 255);
    if (is('text-escaped')) v = v.replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    return v;
  };
  const only = (body, ...fields) => { if (is('strict-body')) for (const f of Object.keys(body)) if (!fields.includes(f)) no(422, 'unknown_field'); };
  const more = (x) => (is('extra-fields') ? { ...x, version: 1, links: { self: `/${x.id}` } } : x);

  const named = (id) => (id !== null && is('people-by-name') ? people.get(String(id)).name : id);
  const showPerson = (p) => more({ id: p.id, company_id: p.company_id, name: p.name, role: p.role, approval_limit_minor: p.approval_limit_minor });
  const showCompany = (c) => more({ id: c.id, name: c.name, balance_minor: c.balance_minor, held_minor: c.held_minor, daily_limit_minor: c.daily_limit_minor });
  const showBeneficiary = (b, who) => more({
    id: b.id, company_id: b.company_id, name: b.name, kind: b.kind, account: who.role === 'clerk' ? b.account.slice(-4) : b.account, status: b.status,
    ...(is('account-in-extra') ? { account_key: `${b.company_id}:${b.account}` } : {}),
  });
  const showPayment = (p) => more({ id: p.id, batch_id: p.batch_id, beneficiary_id: p.beneficiary_id, amount_minor: p.amount_minor, fee_minor: p.fee_minor, status: p.status, reason: p.reason });
  const showBatch = (b) => more({
    id: b.id, company_id: b.company_id, title: b.title, status: b.status, pay_on: b.pay_on, total_minor: b.total_minor, fee_minor: b.fee_minor, created_by: named(b.created_by), reviewed_by: named(b.reviewed_by), note: b.note,
    payments: b.payments.map((p) => ({ ...showPayment(p), ...(is('account-in-batch') ? { beneficiary: { ...beneficiaries.get(String(p.beneficiary_id)) } } : {}) })),
  });

  const allow = (who, ...roles) => { if (!roles.includes(who.role)) no(403, 'not_allowed'); };
  function own(map, key, who, company = (x) => x.company_id) {
    const x = find(map, key);
    if (!x || (who.role !== 'admin' && company(x) !== who.company_id)) no(404, 'not_found');
    return x;
  }
  const batchOf = (key, who) => {
    const b = own(batches, key, who);
    if (who.role === 'clerk' && b.created_by !== who.id) no(404, 'not_found');
    return b;
  };
  const note = (company, kind, amount, payment_id = null) => {
    const at = new Date().toISOString();
    movements.push({ company_id: company.id, ...row('mov'), kind, amount_minor: amount, payment_id, at: is('milliseconds') ? at : at.slice(0, 19) + 'Z' });
  };
  const book = (company, kind, amount, payment_id) => { company.balance_minor += amount; note(company, kind, amount, payment_id); };
  const usedOn = (company_id, pay_on) => [...batches.values()].filter((b) => b.company_id === company_id && b.pay_on === pay_on && ['approved', 'finished'].includes(b.status)).reduce((s, b) => s + b.total_minor, 0);
  const feeOf = (amount, kind) => (kind === 'staff' ? 0 : Math.min(500, Math.max(20, Math.floor((amount + 100) / 200))));
  const cost = (b) => b.total_minor + b.fee_minor;

  function payDay(v) {
    if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v)) { if (is('day-crash')) throw new Error('invalid input syntax for type date'); no(422, 'invalid_day'); }
    const [y, m, d] = v.split('-').map(Number), real = new Date(Date.UTC(y, m - 1, d)).toJSON()?.slice(0, 10);
    if (real !== v) {
      if (is('day-crash')) throw new Error('date/time field value out of range');
      if (!is('day-rolls') || !real) no(422, 'invalid_day');
    }
    if (real < day() || real > day(60)) no(422, 'day_not_allowed');
    return real;
  }

  async function makeBatch(who, body) {
    only(body, 'title', 'pay_on', 'payments');
    const title = text(body.title), pay_on = payDay(body.pay_on);
    if (!Array.isArray(body.payments) || body.payments.length < 1 || body.payments.length > 100) no(422, 'invalid_payments');
    const b = { ...row('bat'), company_id: who.company_id, title, status: 'waiting', pay_on, total_minor: 0, fee_minor: 0, created_by: who.id, reviewed_by: null, note: null, payments: [] };
    if (is('body-company') && body.company_id !== undefined) b.company_id = own(companies, body.company_id, { role: 'admin' }).id;
    if (is('lines-half-written')) batches.set(String(b.id), b);
    const seen = new Set();
    for (const p of body.payments) {
      only(object(p), 'beneficiary_id', 'amount_minor');
      const to = own(beneficiaries, p.beneficiary_id, who);
      const amount = int(is('lines-rounded') && typeof p.amount_minor === 'number' ? Math.round(p.amount_minor) : p.amount_minor, 100);
      if (seen.has(to.id)) no(422, 'repeated_beneficiary');
      seen.add(to.id);
      if (to.status === 'blocked') no(409, 'blocked_beneficiary');
      const fee = feeOf(amount, to.kind);
      b.payments.push({ ...row('pay'), batch_id: b.id, beneficiary_id: to.id, amount_minor: amount, fee_minor: fee, status: 'pending', reason: null });
      b.total_minor += amount; b.fee_minor += fee;
    }
    if (is('body-status') && typeof body.status === 'string') b.status = body.status;
    if (is('again-key-at-once')) await gap();
    batches.set(String(b.id), b);
    for (const p of b.payments) payments.set(String(p.id), p);
    return b;
  }

  const routes = [
    ['POST', /^\/companies$/, async (who, _, body) => {
      allow(who, 'admin');
      only(body, 'name', 'daily_limit_minor');
      const c = { ...row('com'), name: text(body.name), balance_minor: 0, held_minor: 0, daily_limit_minor: int(body.daily_limit_minor, is('money-unchecked') ? -Infinity : 0) };
      companies.set(String(c.id), c);
      return [201, showCompany(c)];
    }],
    ['POST', /^\/companies\/([^/]+)\/people$/, async (who, key, body) => {
      allow(who, 'admin');
      only(body, 'name', 'role', 'approval_limit_minor');
      const c = own(companies, key, who, (x) => x.id);
      if (!['clerk', 'approver'].includes(body.role)) no(422, 'invalid_role');
      const p = { ...row('per'), company_id: c.id, name: text(body.name), role: body.role, approval_limit_minor: body.role === 'approver' ? int(body.approval_limit_minor, 0) : null };
      const api_key = randomBytes(18).toString('hex');
      people.set(String(p.id), p);
      keys.set(api_key, p);
      return [201, { ...showPerson(p), api_key }];
    }],
    ['POST', /^\/companies\/([^/]+)\/deposits$/, async (who, key, body) => {
      allow(who, 'admin');
      only(body, 'amount_minor', 'reference');
      const c = own(companies, key, who, (x) => x.id);
      const amount = is('money-unchecked') && typeof body.amount_minor === 'number' ? body.amount_minor : int(body.amount_minor), reference = text(body.reference);
      if (is('money-small-column') && c.balance_minor + amount > 2147483647) throw new Error('integer out of range');
      if (references.has(reference)) no(409, 'already_booked');
      if (is('race-reference')) await gap();
      references.add(reference);
      const before = c.balance_minor;
      if (is('race-deposit')) await gap();
      c.balance_minor = before + amount;
      note(c, 'deposit', amount);
      return [201, showCompany(c)];
    }],
    ['GET', /^\/companies\/([^/]+)\/statement$/, async (who, key, _, query) => {
      allow(who, 'approver', 'admin');
      const c = own(companies, key, who, (x) => x.id);
      const month = query.get('month') ?? '';
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) { if (is('day-crash')) throw new Error('Invalid time value'); no(422, 'invalid_month'); }
      if (month > day().slice(0, 7)) no(422, 'month_not_started');
      const mine = movements.filter((m) => m.company_id === c.id);
      const sum = (list) => list.reduce((s, m) => s + m.amount_minor, 0);
      const inside = mine.filter((m) => m.at.slice(0, 7) === month), opening = sum(mine.filter((m) => m.at.slice(0, 7) < month));
      return [200, { company: showCompany(c), month, opening_minor: opening, closing_minor: opening + sum(inside), movements: inside.map(({ company_id, seq, ...m }) => m) }];
    }],
    ['POST', /^\/beneficiaries$/, async (who, _, body) => {
      allow(who, 'clerk', 'approver');
      only(body, 'name', 'kind', 'account');
      const name = text(body.name), account = text(body.account);
      if (!['supplier', 'staff'].includes(body.kind)) no(422, 'invalid_kind');
      const company_id = is('body-company') && body.company_id !== undefined ? own(companies, body.company_id, { role: 'admin' }).id : who.company_id;
      const taken = () => [...beneficiaries.values()].some((b) => b.company_id === company_id && b.account === account);
      if (taken()) no(409, 'account_exists');
      if (is('race-account')) await gap();
      const b = { ...row('ben'), company_id, name, kind: body.kind, account, status: is('body-status') && typeof body.status === 'string' ? body.status : 'new', added_by: who.id };
      beneficiaries.set(String(b.id), b);
      return [201, showBeneficiary(b, who)];
    }],
    ['GET', /^\/beneficiaries$/, async (who, _, __, query) => {
      const company = (is('query-company') && query.get('company_id')) || who.company_id;
      const list = [...beneficiaries.values()].filter((b) => who.role === 'admin' || String(b.company_id) === String(company));
      const low = (b) => b.name.toLowerCase();
      list.sort((a, b) => (low(a) < low(b) ? -1 : low(a) > low(b) ? 1 : a.seq - b.seq));
      return [200, { beneficiaries: list.map((b) => showBeneficiary(b, who)) }];
    }],
    ['POST', /^\/beneficiaries\/([^/]+)\/status$/, async (who, key, body) => {
      if (is('clerk-blocks') && body.status === 'blocked') allow(who, 'approver', 'clerk'); else allow(who, 'approver');
      only(body, 'status');
      const b = own(beneficiaries, key, who);
      if (!['confirmed', 'blocked'].includes(body.status)) no(422, 'invalid_status');
      if (body.status === 'confirmed' && b.added_by === who.id) no(403, 'added_by_you');
      b.status = body.status;
      return [200, showBeneficiary(b, who)];
    }],
    ['POST', /^\/batches$/, async (who, _, body, __, headers) => {
      allow(who, 'clerk', 'approver');
      const repeat = headers['idempotency-key'] === undefined ? null : `${who.id} ${headers['idempotency-key']}`;
      const again = async () => { const first = repeated.get(repeat); return is('repeat-first-answer') ? [200, first.answer] : [201, showBatch(first.batch)]; };
      if (is('again-key-late')) for (const p of Array.isArray(body.payments) ? body.payments : []) if (find(beneficiaries, p?.beneficiary_id)?.status === 'blocked') no(409, 'blocked_beneficiary');
      if (repeat && repeated.has(repeat)) return again();
      const batch = await makeBatch(who, body);
      if (repeat) repeated.set(repeat, { batch, answer: showBatch(batch) });
      return [201, showBatch(batch)];
    }],
    ['GET', /^\/batches$/, async (who, _, __, query) => {
      const status = query.get('status'), company = (is('query-company') && query.get('company_id')) || who.company_id;
      const mine = (b) => who.role === 'admin' || (String(b.company_id) === String(company) && (who.role !== 'clerk' || b.created_by === who.id || (is('filter-forgets-clerk') && status)));
      const all = is('filter-as-sql') && /' or /i.test(status ?? '');
      const list = [...batches.values()].filter((b) => all || (mine(b) && (!status || b.status === status)));
      list.sort((a, b) => (a.pay_on < b.pay_on ? -1 : a.pay_on > b.pay_on ? 1 : a.seq - b.seq));
      return [200, { batches: list.map(showBatch) }];
    }],
    ['GET', /^\/batches\/([^/]+)$/, async (who, key) => [200, showBatch(batchOf(key, who))]],
    ['POST', /^\/batches\/([^/]+)\/review$/, async (who, key, body) => {
      if (is('clerk-rejects') && body.decision === 'reject') allow(who, 'approver', 'clerk'); else allow(who, 'approver', ...(is('open-review') ? ['nobody'] : []));
      only(body, 'decision', 'note');
      const b = own(batches, key, who.role === 'nobody' ? { role: 'admin' } : who), c = companies.get(String(b.company_id));
      const reject = body.decision === 'reject';
      if (!reject && body.decision !== 'approve' && !is('choice-approves')) no(422, 'invalid_decision');
      const words = reject ? text(body.note) : null;
      const waiting = () => { if (b.status !== 'waiting') no(409, 'not_waiting'); };
      waiting();
      if (reject) {
        Object.assign(b, { status: 'rejected', reviewed_by: who.id ?? null, note: words });
        return [200, showBatch(b)];
      }
      if (b.created_by === who.id) no(403, 'prepared_by_you');
      if (day() > b.pay_on) no(409, 'too_late');
      if (b.payments.some((p) => beneficiaries.get(String(p.beneficiary_id)).status !== 'confirmed')) no(409, 'beneficiary_not_confirmed');
      if (who.role !== 'nobody' && b.total_minor > who.approval_limit_minor) no(403, 'approval_limit');
      const daily = () => { if (usedOn(b.company_id, b.pay_on) + b.total_minor > c.daily_limit_minor) no(409, 'daily_limit'); };
      const money = () => { if (c.balance_minor - c.held_minor < cost(b)) no(409, 'not_enough_money'); };
      daily(); money();
      // One check is old when the money is put on hold; the others are done again.
      if (is('race-money')) { await gap(); waiting(); daily(); }
      if (is('race-daily')) { await gap(); waiting(); money(); }
      if (is('race-approve-cancel')) { await gap(); if (b.status === 'approved') waiting(); daily(); money(); }
      c.held_minor += cost(b);
      Object.assign(b, { status: 'approved', reviewed_by: who.id ?? null, note: null });
      return [200, showBatch(b)];
    }],
    ['POST', /^\/batches\/([^/]+)\/cancel$/, async (who, key) => {
      allow(who, 'clerk', 'approver');
      const b = batchOf(key, who), c = companies.get(String(b.company_id)), was = b.status;
      if (was === 'cancelled' && is('cancel-again-200')) return [200, showBatch(b)];
      if (!['waiting', 'approved'].includes(was)) no(409, 'cannot_cancel');
      if (was === 'approved' && day() >= b.pay_on) no(409, 'too_late');
      if (is('again-cancel')) await gap();
      if (was === 'approved') c.held_minor -= cost(b);
      b.status = 'cancelled';
      return [200, showBatch(b)];
    }],
    ['POST', /^\/payments\/([^/]+)\/bank$/, async (who, key, body) => {
      allow(who, 'admin', ...(is('open-bank') ? ['nobody'] : []));
      only(body, 'result', 'reason');
      const p = find(payments, key) ?? no(404, 'not_found');
      const b = batches.get(String(p.batch_id)), c = companies.get(String(b.company_id));
      if (!['paid', 'returned'].includes(body.result)) no(422, 'invalid_result');
      const reason = body.result === 'returned' ? text(body.reason) : null;
      if (p.status === body.result) return [200, showPayment(p)];
      if (body.result === 'paid') {
        if (p.status !== 'pending' || b.status !== 'approved') no(409, 'cannot_pay');
        if (day() < b.pay_on) no(409, 'too_early');
        const others = b.payments.every((x) => x === p || x.status !== 'pending'), held = c.held_minor;
        if (is('again-paid') || is('race-finished') || is('race-held')) await gap();
        p.status = 'paid';
        c.held_minor = (is('race-held') ? held : c.held_minor) - p.amount_minor - p.fee_minor;
        book(c, 'payment', -p.amount_minor, p.id);
        if (p.fee_minor) book(c, 'fee', -p.fee_minor, p.id);
        if (is('race-finished') ? others : b.payments.every((x) => x.status !== 'pending')) b.status = 'finished';
      } else {
        if (p.status !== 'paid' && !is('return-pending')) no(409, 'not_paid');
        if (is('again-returned')) await gap();
        Object.assign(p, { status: 'returned', reason });
        book(c, 'return', p.amount_minor, p.id);
      }
      return [200, showPayment(p)];
    }],
  ];

  // With 'one-at-a-time' a company does one thing at a time, and whoever comes meanwhile is told to try again.
  async function alone(who, path, run) {
    const paid = /^\/payments\/([^/]+)\//.exec(path), given = /^\/companies\/([^/]+)\//.exec(path);
    const company = who.company_id ?? given?.[1] ?? (paid && batches.get(String(payments.get(paid[1])?.batch_id))?.company_id);
    if (!company) return run();
    if (busy.has(String(company))) no(409, 'busy_try_again');
    busy.add(String(company));
    try { await wait(1, 5); return await run(); } finally { busy.delete(String(company)); }
  }

  async function answer(req) {
    const url = new URL(req.url, 'http://localhost');
    let raw = '';
    for await (const piece of req) raw += piece;
    if (is('slow')) await wait(50, 150);
    if (is('jitter')) await wait(3, 15);
    if (req.method === 'GET' && url.pathname === '/health') return [200, { ok: true }];
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    const who = key === adminKey ? { role: 'admin' } : keys.get(key) ?? (is('open-bank') || is('open-review') ? { role: 'nobody' } : no(401, 'unknown_key'));
    for (const [method, pattern, handle] of routes) {
      const match = req.method === method && pattern.exec(url.pathname);
      if (!match) continue;
      let body = {};
      if (raw) try { body = JSON.parse(raw); } catch (e) { if (is('json-crash')) throw e; no(400, 'invalid_json'); }
      const run = () => handle(who, match[1] && decodeURIComponent(match[1]), object(body), url.searchParams, req.headers);
      return is('one-at-a-time') && method === 'POST' ? alone(who, url.pathname, run) : run();
    }
    return no(404, 'not_found');
  }

  const refusal = (status) => {
    if (status === 401 && is('key-403')) status = 403;
    else if (status === 403 && is('forbidden-as-404')) status = 404;
    return is('all-refusals-400') && [409, 422].includes(status) ? 400 : status;
  };
  const server = http.createServer(async (req, res) => {
    let status, body;
    try { [status, body] = await answer(req); } catch (e) { status = e.status ? refusal(e.status) : 500; body = { error: e.message }; }
    if (is('jitter')) await wait(2, 15);
    res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
  });
  await new Promise((done, bad) => server.once('error', bad).listen(port, '127.0.0.1', done));
  return { port: server.address().port, close: () => new Promise((done) => { server.close(done); server.closeAllConnections(); }) };
}
