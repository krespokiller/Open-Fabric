// A contract as a service: runs its rules in memory behind the HTTP calls of the brief. It has three uses. The checks of a contract
// must all pass on it, which tests the kit. The checks of another contract of the same brief tell where the two authors understood it
// differently, before anybody builds the product. And whoever builds a screen can work against it.
import http from 'node:http';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { any, emptyState, exec, isSymbol, isoDay, isoTime, newTag } from './model.mjs';

export const OPEN = 'the brief does not say';
class No extends Error { constructor(status, why) { super(why); this.status = status; } }

const deep = (v, symbol) => (typeof v === 'string' ? symbol(v) : Array.isArray(v) ? v.map((x) => deep(x, symbol)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([f, x]) => [f, deep(x, symbol)])) : v);

// The value of a field as the rules want it, or a refusal.
function read(f, name, v, symbol) {
  const no = () => { throw new No(400, `bad "${name}"`); };
  const str = () => (typeof v === 'string' && v.trim() && v.length <= 1000 && !v.includes('\0') ? v : no());
  if (f.optional && (v === undefined || v === null)) return null;
  switch (f.type) {
    case 'int': return Number.isSafeInteger(v) && v >= f.min && (f.max === null || v <= f.max) ? v : no();
    case 'text': return str();
    case 'email': return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str()) ? v : no();
    case 'time': { const t = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(str()) ? Date.parse(v) : NaN; return !Number.isNaN(t) && isoTime(t) === v ? v : no(); }
    case 'day': { const t = /^\d{4}-\d\d-\d\d$/.test(str()) ? Date.parse(`${v}T00:00:00Z`) : NaN; return !Number.isNaN(t) && isoDay(t) === v ? v : no(); }
    case 'oneOf': if (typeof v === 'object' && v !== null && f.values.some((x) => typeof x === 'object' && x !== null)) return deep(v, symbol); return f.values.includes(v ?? null) ? v ?? null : f.values.includes(v) ? v : no();
    case 'dec': return typeof v === 'number' && Number.isFinite(v) && v >= f.min && (f.max === null || v <= f.max) && Math.abs(v * 10 ** f.decimals - Math.round(v * 10 ** f.decimals)) < 1e-6 ? v : no();
    case 'rows': return Array.isArray(v) && v.length >= f.min && (f.max === null || v.length <= f.max) && v.every((row) => row && typeof row === 'object' && !Array.isArray(row)) ? v.map((row) => Object.fromEntries(Object.entries(f.fields).map(([g, t]) => [g, read(t, g, row[g], symbol)]))) : no();
    case 'many': return Array.isArray(v) && v.length >= f.min && (f.max === null || v.length <= f.max) ? v.map((x) => read(f.of, name, x, symbol)) : no();
    case 'ref': if (v && typeof v === 'object') return deep(v, symbol); return typeof v === 'string' || Number.isInteger(v) ? symbol(String(v)) : no();
    default: return v;
  }
}

export async function serve(k, { port = 0, adminKey, webhookSecret, pspUrl } = {}) {
  let state = emptyState(k);
  const values = new Map(); const symbols = new Map(); // «booking:7» <-> the value that callers see
  const keys = new Map(); const used = new Map(); const events = new Set();
  const show = (v) => {
    if (v === any) return OPEN;
    if (isSymbol(v)) { if (!values.has(v)) { const real = `${v.slice(1).split(':')[0]}_${randomBytes(6).toString('hex')}`; values.set(v, real); symbols.set(real, v); } return values.get(v); }
    if (Array.isArray(v)) return v.map(show);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([f, x]) => [f, show(x)]));
    return v;
  };
  const symbol = (v) => symbols.get(v) ?? v;
  const routes = Object.values(k.calls).map((c) => ({ c, re: new RegExp(`^${c.path.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\w+)\}/g, '(?<$1>[^/]+)')}$`), open: c.inPath.length })).sort((a, b) => a.open - b.open);
  const charge = async (c) => {
    for (let i = 0; i < 400 && pspUrl; i++) {
      const id = show(c.order);
      try { const r = await fetch(`${pspUrl}/charges`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': String(id) }, body: JSON.stringify({ order_id: id, amount_minor: c.amount }) }); if (r.ok) return; } catch { /* again */ }
      await new Promise((r) => setTimeout(r, 150).unref());
    }
  };
  const act = (step) => {
    const a = exec(k, state, step, Math.floor(Date.now() / 1000) * 1000);
    if (a.kind === 'ok') { const before = state.$charges.length; state = a.state; for (const c of state.$charges.slice(before)) charge(c); }
    return a;
  };
  const same = (a, b) => { const [x, y] = [Buffer.from(String(a)), Buffer.from(String(b))]; return x.length === y.length && timingSafeEqual(x, y); };

  function answer(req, raw) {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/health') return [200, { ok: true }];
    const parse = () => { let b; try { b = JSON.parse(raw); } catch { throw new No(400, 'not JSON'); } if (!b || typeof b !== 'object' || Array.isArray(b)) throw new No(400, 'not an object'); return b; };
    if (k.provider && req.method === 'POST' && url.pathname === (k.provider.webhook || '/webhooks/payments')) {
      const ts = req.headers['x-timestamp'];
      if (!/^\d+$/.test(ts || '') || Math.abs(Date.now() / 1000 - ts) > 300 || !same(req.headers['x-signature'], `sha256=${createHmac('sha256', webhookSecret).update(`${ts}.${raw}`).digest('hex')}`)) throw new No(401, 'bad signature');
      const e = parse();
      if (events.has(e.id) || !['charge.succeeded', 'charge.failed'].includes(e.type)) return [200, { ok: true }];
      const order = symbol(String(e.order_id));
      if (!isSymbol(order) || !Number.isInteger(e.amount_minor)) throw new No(400, 'unknown order or bad amount');
      const a = act({ tag: newTag(), call: '$event', me: 'provider', args: { type: e.type, order_id: order, amount_minor: e.amount_minor } });
      if (a.kind === 'ok') events.add(e.id);
      if (a.kind === 'refused' || a.kind === 'broken') throw new No(409, a.why);
      return [200, a.kind === 'unsure' ? { open: `${OPEN}: ${a.why}` } : { ok: true }];
    }
    let path; try { path = decodeURIComponent(url.pathname); } catch { throw new No(400, 'bad path'); }
    const hits = routes.map((r) => ({ c: r.c, m: r.c.method === req.method && r.re.exec(path) })).filter((x) => x.m && x.c.inPath.length === (routes.find((r) => r.c.method === req.method && r.re.test(path))).open);
    if (!hits.length) throw new No(404, 'no such call');
    const key = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
    const me = key === adminKey ? { id: 'admin', role: 'admin' } : keys.get(key);
    if (!me) throw new No(401, 'no such key');
    // An author may write one endpoint as two calls, such as a keeper and a seller of POST /staff: the one that takes the data answers.
    let c; let args; let no;
    for (const x of hits) {
      try {
        if (!x.c.who.includes(me.role)) throw new No(403, `only ${x.c.who.join(' and ')}`);
        const given = { ...Object.fromEntries(url.searchParams), ...(Object.keys(x.c.bodyFields).length ? parse() : {}), ...x.m.groups };
        const got = {};
        for (const [f, t] of Object.entries(x.c.fields)) {
          let v = given[f];
          if (t.type === 'int' && !(f in x.c.bodyFields) && /^-?\d+$/.test(v || '')) v = Number(v);
          got[f] = read(t, f, v, symbol);
        }
        ({ c } = x); args = got; break;
      } catch (e) { if (!(e instanceof No)) throw e; no ??= e; }
    }
    if (!c) throw no;
    const idem = c.idempotent && req.headers['idempotency-key'] ? `${c.name} ${me.id} ${req.headers['idempotency-key']}` : null;
    if (idem && used.has(idem)) { const old = used.get(idem); if (old.args !== JSON.stringify(args)) throw new No(409, 'this key was used for another call'); return [c.status, old.body]; }
    const a = act({ tag: newTag(), call: c.name, me: me.id, args });
    if (a.kind === 'unsure') throw new No(409, `${OPEN}: ${a.why}`);
    if (a.kind !== 'ok') throw new No(a.kind === 'broken' ? 404 : 409, a.why);
    const out = show(a.value);
    for (const p of a.state.$actors) if (p.key) keys.set(show(p.key), { id: p.id, role: p.role });
    if (idem) used.set(idem, { args: JSON.stringify(args), body: out });
    return [c.status, out];
  }
  const server = http.createServer(async (req, res) => {
    let raw = ''; for await (const x of req) raw += x;
    let out; try { out = answer(req, raw); } catch (e) { out = [e.status || 500, { error: e.message }]; }
    res.writeHead(out[0], { 'content-type': 'application/json' }); res.end(JSON.stringify(out[1]));
  });
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  // A clean start, so that one check does not leave a case that the brief does not say in the totals of the next one.
  const reset = () => { state = emptyState(k); for (const m of [values, symbols, keys, used, events]) m.clear(); };
  return { port: server.address().port, reset, close: () => new Promise((r) => { server.close(r); server.closeAllConnections(); }) };
}
