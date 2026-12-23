// Invoices, held-out exam. A sound service in memory; the flags d.* plant a defect and the flags v.* change to another sound design.
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFlags } from '../../planted/flags.mjs';

export const defects = [
  // input
  ['d.days61'], ['d.nostrict'], ['d.json500'], ['d.nul'], ['d.badid'], ['d.feb30'], ['d.anyrate'], ['d.qtyneg'], ['d.nolines'],
  ['d.lines51'], ['d.ghostclient'], ['d.payneg'],
  // amounts of an invoice
  ['d.vatperline'], ['d.vatfloor'], ['d.float'], ['d.rate0'], ['d.qtyint'],
  // shapes
  ['d.listnolines'], ['d.duetime'], ['d.draftowes'],
  // drafts
  ['d.editissued'], ['d.editstale'], ['d.editpartial'], ['d.race.edit'],
  // issuing
  ['d.noweekend'], ['d.sunday'], ['d.duemonth'], ['d.numglobal'], ['d.numgap'], ['d.race.number'], ['d.race.issue'], ['d.reissue'],
  ['d.oneseries'], ['d.zeroissue'],
  // status
  ['d.nooverdue'], ['d.overduepaid'], ['d.partpaid'],
  // payments
  ['d.overpay'], ['d.exactpay'], ['d.overpaycredit'], ['d.paydraft'], ['d.paybefore'], ['d.race.pay'], ['d.race.paylost'],
  // repeated requests
  ['d.noidem.inv'], ['d.noidem.pay'], ['d.noidem.cn'], ['d.idemrace.inv'], ['d.idemrace.pay'], ['d.mismatchnew'], ['d.globalkey'],
  // credit notes
  ['d.cneach'], ['d.race.cn'], ['d.cnpaid'], ['d.cnbefore'], ['d.owezero'],
  // late interest
  ['d.graceday'], ['d.graceskip'], ['d.int360'], ['d.intnow'], ['d.intpayday'], ['d.intpaid'], ['d.intother'],
  // statement
  ['d.stother'], ['d.stopening'], ['d.stto'], ['d.stsort'], ['d.stsame'], ['d.sttyped'], ['d.st50'],
  // VAT report
  ['d.vatnocn'], ['d.vatcnday'], ['d.vatto'],
  // lists and permissions
  ['d.list100'], ['d.listcreated'], ['d.listall'], ['d.listdrafts'], ['d.getdraft'], ['d.getother'], ['d.clientwrites'],
];
export const sound = [
  ['v.uuid'], ['v.codes'], ['v.hide'], ['v.422'], ['v.extra'], ['v.busy'], ['v.replaymismatch'], ['v.replay200'], ['v.current'],
  ['v.keyone'], ['v.needkey'], ['v.nofuturepay'], ['v.idemissue'], ['v.stripnul'], ['v.strict'], ['v.uniqueemail'],
  ['v.uuid', 'v.hide', 'v.422', 'v.idemissue', 'v.current', 'v.replay200', 'v.replaymismatch'],
  ['v.codes', 'v.keyone', 'v.busy', 'v.needkey', 'v.nofuturepay', 'v.strict', 'v.extra', 'v.uniqueemail'],
];
export const invisible = [];

export function start({ port = 0, adminKey, flags = [] }) {
  const F = readFlags(flags, defects, sound, invisible);
  const h = (n) => F.has(n);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const jitter = () => sleep(Math.random() * 3);
  const gap = async (n) => { if (h(n)) await sleep(Math.random() * 3); };
  const clients = [], invoices = [], counters = new Map(), idem = new Map();
  let seq = 0;
  const newId = () => (h('v.uuid') ? randomUUID() : ++seq);
  class E extends Error { constructor(s) { super('e'); this.s = s; } }
  const no = (s) => {
    if (h('v.codes')) s = { 401: 403, 404: 400, 409: 422 }[s] ?? s;
    if (h('v.422') && s === 400) s = 422;
    throw new E(s);
  };

  // Input. A day is the number of days since 1970.
  const int = (x, min, max = 1e12) => {
    if (h('d.nostrict') && typeof x === 'string' && x.trim() && !isNaN(x)) x = Number(x);
    if (!Number.isInteger(x) || x < min || x > max) no(400);
    return x;
  };
  const text = (x) => {
    if (typeof x !== 'string' || !x.trim() || x.length > 2000) no(400);
    if (!x.includes('\0')) return x;
    if (h('d.nul')) throw new Error('invalid byte sequence');
    return h('v.stripnul') ? x.replaceAll('\0', '') : no(400);
  };
  const DAY = 86400000;
  const show = (d) => (d === null ? null : new Date(d * DAY).toISOString().slice(0, 10));
  const today = () => Math.floor(Date.now() / DAY);
  const day = (x) => {
    const m = typeof x === 'string' && /^(\d{4})-(\d\d)-(\d\d)$/.exec(x);
    if (!m || +m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > 31) no(400);
    const d = Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY;
    if (!h('d.feb30') && show(d) !== x) no(400);
    return d;
  };
  const only = (o, names) => { if (h('v.strict') && Object.keys(o).some((k) => !names.includes(k))) no(400); };
  const line = (l) => {
    if (!l || typeof l !== 'object' || Array.isArray(l)) no(400);
    only(l, ['description', 'quantity', 'unit_price_minor', 'vat_percent']);
    let q = l.quantity;
    if (typeof q !== 'number' || Math.abs(q * 100 - Math.round(q * 100)) > 1e-6 || q > 1e7) no(400);
    if (q <= 0 && !(h('d.qtyneg') && q < 0)) no(400);
    if (h('d.qtyint')) q = Math.trunc(q);
    let vat = l.vat_percent;
    if (h('d.rate0') && vat === 0) vat = 21;
    if (typeof vat !== 'number' || (h('d.anyrate') ? vat < 0 || vat > 100 : ![21, 10, 4, 0].includes(vat))) no(400);
    return { description: text(l.description), quantity: q, unit_price_minor: int(l.unit_price_minor, 0), vat_percent: vat };
  };
  const lines = (ls) => {
    if (!Array.isArray(ls) || (!ls.length && !h('d.nolines')) || (ls.length > 50 && !h('d.lines51'))) no(400);
    return ls.map(line);
  };

  // Amounts.
  const half = (n, d) => Math.floor((2 * n + d) / (2 * d)); // n/d to the nearest, half up
  const sums = (ls) => {
    const bases = new Map();
    let base = 0, vat = 0;
    for (const l of ls) {
      const b = h('d.float') ? Math.round(l.quantity * l.unit_price_minor) : half(Math.round(l.quantity * 100) * l.unit_price_minor, 100);
      base += b;
      if (h('d.vatperline')) vat += half(b * l.vat_percent, 100);
      else bases.set(l.vat_percent, (bases.get(l.vat_percent) ?? 0) + b);
    }
    for (const [rate, b] of bases) vat += h('d.vatfloor') ? Math.floor((b * rate) / 100) : half(b * rate, 100);
    return { base, vat, total: base + vat };
  };
  const add = (l, f) => l.reduce((a, x) => a + f(x), 0);
  const paid = (i) => (h('d.race.paylost') ? i.paidStored : add(i.payments, (p) => p.amount));
  const credited = (i) => add(i.credits, (c) => c.total);
  const left = (i) => i.total - paid(i) - credited(i);
  const status = (i) => {
    if (i.issued === null) return 'draft';
    const late = today() > i.due && !h('d.nooverdue');
    if (h('d.overduepaid') && late) return 'overdue';
    if (left(i) <= 0 || (h('d.partpaid') && i.payments.length)) return 'paid';
    return late ? 'overdue' : 'issued';
  };
  const out = (i) => {
    const o = {
      id: i.id, client_id: i.client.id, status: status(i), number: i.number, issued_on: show(i.issued), due_on: show(i.due), lines: i.lines,
      base_minor: i.base, vat_minor: i.vat, total_minor: i.total, paid_minor: paid(i), credited_minor: credited(i),
      outstanding_minor: i.issued === null && !h('d.draftowes') ? 0 : h('d.owezero') ? Math.max(0, left(i)) : left(i),
    };
    if (h('d.duetime') && i.due !== null) o.due_on = new Date(i.due * DAY).toISOString();
    if (h('v.extra')) o.created_at = '2026-01-01T00:00:00Z';
    return o;
  };

  // Numbers and days of an invoice.
  const counterOf = (kind, d) => (h('d.oneseries') ? '' : kind) + (h('d.numglobal') ? '' : show(d).slice(0, 4));
  const peek = (kind, d) => (counters.get(counterOf(kind, d)) ?? 0) + 1;
  const write = (kind, d, n) => { counters.set(counterOf(kind, d), n); return `${kind}${show(d).slice(0, 4)}-${String(n).padStart(4, '0')}`; };
  const dueDay = (issued, days) => {
    let d = issued + days;
    if (h('d.duemonth') && days && days % 30 === 0) { const x = new Date(issued * DAY); x.setUTCMonth(x.getUTCMonth() + days / 30); d = x.getTime() / DAY; }
    const w = new Date(d * DAY).getUTCDay();
    if (h('d.noweekend')) return d;
    return w === 6 ? d + 2 : w === 0 && !h('d.sunday') ? d + 1 : d;
  };
  const interest = (i, on) => {
    const from = h('d.intpayday') ? 1 : 0; // how many days after its day a payment counts
    const events = [...i.payments.map((p) => [p.on + from, p.amount]), ...i.credits.map((c) => [c.issued, c.total])];
    const at = (d) => i.total - add(events.filter((e) => e[0] <= d), (e) => e[1]);
    const cuts = [i.due + 1, ...events.map((e) => e[0]).filter((d) => d > i.due + 1 && d <= on), on + 1].sort((a, b) => a - b);
    let days = 0, sum = 0;
    if (on > i.due && !(h('d.intpaid') && left(i) <= 0)) {
      for (let k = 0; k + 1 < cuts.length; k++) {
        const n = cuts[k + 1] - cuts[k], owed = at(cuts[k]);
        if (n > 0 && owed > 0) { days += n; sum += n * (h('d.intnow') ? Math.max(0, left(i)) : owed); }
      }
    }
    const claim = days > (h('d.graceday') ? 6 : 7);
    if (h('d.graceskip') && claim) sum = (sum / days) * (days - 7);
    return { on: show(on), days_late: days, interest_minor: claim ? half(sum * 8, h('d.int360') ? 36000 : 36500) : 0, fee_minor: claim ? 4000 : 0 };
  };

  // Repeated requests: key -> { body, done, res, p }
  async function once(scope, req, path, body, f) {
    const k = req.headers['idempotency-key'];
    if (!k && h('v.needkey')) no(400);
    if (!k || h(`d.noidem.${scope}`)) return f();
    const wide = h('d.globalkey') || h('v.keyone');
    const key = wide ? k : `${path}|${k}`, print = h('v.keyone') ? `${path}|${body}` : h('d.globalkey') ? '' : body;
    for (let e; (e = idem.get(key));) {
      if (!e.done) { if (h('v.busy')) no(409); await e.p; continue; }
      if (e.print !== print) { if (h('d.mismatchnew')) return f(); if (!h('v.replaymismatch')) no(409); }
      const again = h('v.current') && e.res[1].lines ? out(invoices.find((i) => i.id === e.res[1].id)) : e.res[1];
      return [h('v.replay200') ? 200 : e.res[0], again];
    }
    const rec = { print, done: false };
    let free; rec.p = new Promise((r) => { free = r; });
    if (h(`d.idemrace.${scope}`)) await sleep(Math.random() * 3); else idem.set(key, rec);
    try { rec.res = await f(); rec.done = true; idem.set(key, rec); return rec.res; } catch (x) { idem.delete(key); throw x; } finally { free(); }
  }

  async function handle(req, body) {
    const u = new URL(req.url, 'http://x'), M = req.method;
    const p = u.pathname.split('/').slice(1).map((s) => { try { return decodeURIComponent(s); } catch { return no(400); } });
    if (u.pathname === '/health') return [200, { ok: true }];
    await jitter();
    const key = (req.headers.authorization || '').replace(/^Bearer /, '');
    const admin = key === adminKey, me = clients.find((c) => c.key === key);
    if (!admin && !me) no(401);
    const office = () => { if (!admin) no(403); };
    const other = () => no(h('v.hide') ? 404 : 403);
    const json = (names) => {
      let j;
      try { j = JSON.parse(body); } catch { if (h('d.json500')) throw new Error('json'); no(400); }
      if (!j || typeof j !== 'object' || Array.isArray(j)) no(400);
      only(j, names);
      return j;
    };
    const find = (l, x) => { if (h('d.badid') && !/^\d{1,15}$/.test(x)) throw new Error('invalid input syntax for integer'); return l.find((o) => String(o.id) === x) ?? no(404); };
    const query = (n) => day(u.searchParams.get(n));

    if (p[0] === 'clients' && p.length === 1 && M === 'POST') {
      office();
      const j = json(['name', 'email', 'payment_days']);
      const c = { id: newId(), name: text(j.name), email: text(j.email), days: int(j.payment_days, 0, h('d.days61') ? 365 : 60), key: randomUUID() };
      if (!c.email.includes('@')) no(400);
      if (h('v.uniqueemail') && clients.some((x) => x.email === c.email)) no(409);
      clients.push(c);
      return [201, { id: c.id, name: c.name, email: c.email, payment_days: c.days, api_key: c.key }];
    }
    if (p[0] === 'clients' && p.length === 3 && p[2] === 'statement' && M === 'GET') {
      const c = clients.find((x) => String(x.id) === p[1]);
      if (me && me !== c && !(h('d.stother') && c)) other();
      if (!c) find(clients, p[1]);
      const from = query('from'), to = query('to');
      const all = invoices.filter((i) => i.client === c && i.issued !== null).flatMap((i) => [
        { d: i.issued, type: 'invoice', number: i.number, n: i.total },
        ...i.credits.map((x) => ({ d: x.issued, type: 'credit_note', number: x.number, n: -x.total })),
        ...i.payments.map((x) => ({ d: h('d.sttyped') ? today() : x.on, type: 'payment', number: i.number, n: -x.amount })),
      ]);
      const rank = h('d.stsame') ? { credit_note: 0, invoice: 1, payment: 2 } : { invoice: 0, credit_note: 1, payment: 2 };
      if (!h('d.stsort')) all.sort((a, b) => a.d - b.d || rank[a.type] - rank[b.type]);
      const opening = h('d.stopening') ? 0 : add(all.filter((e) => e.d < from), (e) => e.n);
      let balance = opening;
      let entries = all.filter((e) => e.d >= from && (h('d.stto') ? e.d < to : e.d <= to)).map((e) => ({ on: show(e.d), type: e.type, number: e.number, amount_minor: e.n, balance_minor: (balance += e.n) }));
      if (h('d.st50')) entries = entries.slice(0, 50);
      return [200, { opening_minor: opening, entries, closing_minor: balance }];
    }
    if (u.pathname === '/reports/vat' && M === 'GET') {
      office();
      const from = query('from'), to = query('to');
      const within = (d) => d >= from && (h('d.vatto') ? d < to : d <= to);
      const is = invoices.filter((i) => i.issued !== null && within(i.issued));
      const cs = invoices.flatMap((i) => i.credits.filter((c) => within(h('d.vatcnday') ? i.issued : c.issued)));
      const sum = (f) => add(is, f) - (h('d.vatnocn') ? 0 : add(cs, f));
      return [200, { invoices: is.length, credit_notes: cs.length, base_minor: sum((x) => x.base), vat_minor: sum((x) => x.vat) }];
    }
    if (p[0] !== 'invoices') no(404);
    if (p.length === 1 && M === 'POST') {
      office();
      return once('inv', req, u.pathname, body, async () => {
        const j = json(['client_id', 'lines']);
        if (!['number', 'string'].includes(typeof j.client_id)) no(400);
        const ls = lines(j.lines), c = clients.find((x) => String(x.id) === String(j.client_id));
        if (!c) { if (h('d.ghostclient')) throw new Error('foreign key'); no(404); }
        await jitter();
        const i = { id: newId(), client: c, number: null, issued: null, due: null, lines: ls, ...sums(ls), payments: [], credits: [], paidStored: 0 };
        invoices.push(i);
        return [201, out(i)];
      });
    }
    if (p.length === 1 && M === 'GET') {
      let l = invoices.filter((i) => admin || h('d.listall') || (i.client === me && (i.issued !== null || h('d.listdrafts'))));
      if (!h('d.listcreated')) l.sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity) || 0);
      if (h('d.list100')) l = l.slice(0, 100);
      return [200, { invoices: l.map(out).map((o) => { if (h('d.listnolines')) delete o.lines; return o; }) }];
    }
    const known = (o) => { const i = find(invoices, p[1]); if (me && ((i.client !== me && !h(o)) || (i.issued === null && !h('d.getdraft')))) other(); return i; };
    if (p.length === 2 && M === 'GET') return [200, out(known('d.getother'))];
    if (p.length === 2 && M === 'PUT') {
      office();
      const i = find(invoices, p[1]), j = json(['lines']);
      if (h('d.editpartial') && i.issued === null && Array.isArray(j.lines) && j.lines.length) {
        i.lines = [];
        for (const l of j.lines) { i.lines.push(line(l)); Object.assign(i, sums(i.lines)); }
        return [200, out(i)];
      }
      const ls = lines(j.lines);
      if (i.issued !== null && !h('d.editissued')) no(409);
      await gap('d.race.edit');
      i.lines = ls;
      if (!h('d.editstale')) Object.assign(i, sums(ls));
      return [200, out(i)];
    }
    if (p.length === 3 && p[2] === 'late-interest' && M === 'GET') {
      const i = known('d.intother'), on = query('on');
      if (i.issued === null) no(409);
      return [200, interest(i, on)];
    }
    if (p.length === 3 && p[2] === 'issue' && M === 'POST') {
      office();
      const i = find(invoices, p[1]), on = day(json(['issued_on']).issued_on);
      if (i.issued !== null && h('v.idemissue') && i.issued === on) return [200, out(i)];
      if (i.issued !== null && !h('d.reissue')) no(409);
      if (h('d.numgap')) write('F', on, peek('F', on));
      if (i.total === 0 && !h('d.zeroissue')) no(409);
      await gap('d.race.issue');
      let n = h('d.numgap') ? peek('F', on) - 1 : peek('F', on);
      await gap('d.race.number');
      if (h('d.race.number') && i.issued !== null) no(409);
      i.number = write('F', on, n);
      i.issued = on;
      i.due = dueDay(on, i.client.days);
      return [200, out(i)];
    }
    if (p.length === 3 && p[2] === 'payments' && M === 'POST') {
      if (!h('d.clientwrites')) office();
      const i = find(invoices, p[1]);
      return once('pay', req, u.pathname, body, async () => {
        const j = json(['amount_minor', 'received_on']);
        const amount = int(j.amount_minor, h('d.payneg') ? -1e12 : 1), on = day(j.received_on);
        if (h('v.nofuturepay') && on > today()) no(400);
        if (i.issued === null && !h('d.paydraft')) no(409);
        if (i.issued !== null && on < i.issued && !h('d.paybefore')) no(400);
        const room = i.total - paid(i) - (h('d.overpaycredit') ? 0 : credited(i));
        if (!h('d.overpay') && (h('d.exactpay') ? amount >= room : amount > room)) no(409);
        await gap('d.race.pay');
        const before = i.paidStored;
        await gap('d.race.paylost');
        if (h('d.race.paylost') && add(i.payments, (p) => p.amount) + credited(i) + amount > i.total) no(409);
        i.paidStored = before + amount;
        const x = { id: newId(), amount, on };
        i.payments.push(x);
        return [201, { id: x.id, invoice_id: i.id, amount_minor: amount, received_on: show(on) }];
      });
    }
    if (p.length === 3 && p[2] === 'credit-notes' && M === 'POST') {
      office();
      const i = find(invoices, p[1]);
      return once('cn', req, u.pathname, body, async () => {
        const j = json(['issued_on', 'lines']), on = day(j.issued_on), s = sums(lines(j.lines));
        if (i.issued === null) no(409);
        if (on < i.issued && !h('d.cnbefore')) no(400);
        if (s.total > i.total - (h('d.cneach') ? 0 : credited(i))) no(409);
        if (h('d.cnpaid') && s.total > left(i)) no(409);
        await gap('d.race.cn');
        const x = { id: newId(), number: write('C', on, peek('C', on)), issued: on, ...s };
        i.credits.push(x);
        return [201, { id: x.id, number: x.number, invoice_id: i.id, issued_on: show(on), base_minor: s.base, vat_minor: s.vat, total_minor: s.total }];
      });
    }
    no(404);
  }

  const srv = http.createServer((req, res) => {
    const b = [];
    req.on('data', (x) => b.push(x));
    req.on('end', async () => {
      let r;
      try { r = await handle(req, Buffer.concat(b).toString()); } catch (e) { r = [e instanceof E ? e.s : 500, { error: 'x' }]; }
      res.writeHead(r[0], { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(r[1]));
    });
  });
  return new Promise((r) => srv.listen(port, '127.0.0.1', () => r({ port: srv.address().port, close: () => { srv.closeAllConnections(); return new Promise((d) => srv.close(d)); } })));
}
