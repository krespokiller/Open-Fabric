// Runs one reference service: node engine.mjs BUSINESS [FAULT]. Everything it knows is in PostgreSQL, in one row, and each call
// that changes something reads it and writes it back in one transaction, one after the other. FAULT puts in one fault, on
// purpose, of those that faults.mjs lists; a name that starts with `sound-` is another design that is just as right, and with
// `rule-r07` that rule of the first exam is left out.
import http from 'node:http';
import { deserialize, serialize } from 'node:v8';
import { connect } from './pg.mjs';

const [business, fault = ''] = process.argv.slice(2);
const { fresh, answer } = await import(`./${business}.mjs`);
const { ADMIN_KEY: admin, DATABASE_URL: url, PORT: port } = process.env;
const gone = fault.startsWith('rule-') ? fault.slice(5) : ''; // the service with one rule of the brief left out
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const CLOCK = { driving: 'now()', library: 'now()', laundry: 'clock_timestamp()', theatre: 'CURRENT_TIMESTAMP' }[business];
// The main thing that people order in each business, and the calls that carry an Idempotency-Key besides it.
const MAIN = { driving: '/lessons', library: '/loans', foodbank: '/orders', laundry: '/orders', campsite: '/stays', theatre: '/orders' }[business];
const SIDE = /\/(purchases|payments|batches|top-ups)$/;
const memories = (state) => [state.done, state.payments, state.answers, state.topUps, state.sent].filter((m) => m instanceof Map);

// ---- The connections to the database: at most 8, and each one goes back or is thrown away.
const idle = [], queue = []; let open = 0, met = false, broken = false, stuck = 0;
const free = () => { open--; queue.shift()?.(); };
async function take() {
  while (true) {
    const old = idle.pop();
    if (old && !old.dead) return old;
    if (old) { free(); continue; }
    if (open < 8) break;
    await new Promise((r) => queue.push(r));
  }
  open++;
  try { const c = await connect(url); met = true; return c; } catch (e) {
    free();
    if (fault === 'away' && met && e.code === 'ECONNREFUSED') { console.error('no database'); process.exit(1); }
    throw e;
  }
}
const give = (c) => { if (c.dead) free(); else { idle.push(c); queue.shift()?.(); } };
async function use(work) {
  const c = await take();
  try { return await work(c); } catch (e) { if (!c.dead && e.dirty !== false) c.close(); throw e; } finally { give(c); }
}
// The first call of all creates the table; if it cannot, the next one tries again.
const setUp = () => use(async (c) => {
  await c.query('BEGIN'); await c.query('SELECT pg_advisory_xact_lock(1)');
  empty = (await c.query("SELECT to_regclass('kept') AS it"))[0].it === null;
  await c.query('CREATE TABLE IF NOT EXISTS kept (id int PRIMARY KEY, doc bytea NOT NULL)');
  await c.query('CREATE TABLE IF NOT EXISTS sign_ins (given text)');
  await c.query(`INSERT INTO kept VALUES (1, '\\x${serialize(fresh()).toString('hex')}') ON CONFLICT DO NOTHING`);
  await c.query('COMMIT');
});
let ready = null, starting = 0, empty = false;
async function prepared() {
  if (broken) throw new Error('the service did not start well');
  if (fault === 'first-day' && ready && !ready.done) starting++;
  ready ??= Object.assign(setUp(), {});
  const mine = ready;
  try { await mine; mine.done = true; if (empty && starting > 3) broken = true; } catch (e) {
    if (ready === mine) ready = null;
    if (fault === 'late') broken = true;
    if (fault === 'sound-failfast' && !met) { console.error('no database'); process.exit(1); }
    throw e;
  }
}

// ---- The faults that change what goes out or what the time is.
const local = (s) => {
  const p = (x, n = 2) => String(x).padStart(n, '0');
  if (/^\d{4}-\d\d-\d\d$/.test(s)) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toISOString().slice(0, 10); }
  if (/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s)) { const d = new Date(s); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}Z`; }
  return s;
};
const each = (v, f) => (Array.isArray(v) ? v.map((x) => each(x, f)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, each(x, f)])) : typeof v === 'string' ? f(v) : v);
const top = business === 'campsite' || business === 'laundry' ? 50 : 100;
function outgoing(body) {
  if (fault === 'zone') return each(body, local);
  if (fault === 'many') return Object.fromEntries(Object.entries(body).map(([k, v]) => [k, Array.isArray(v) ? v.slice(0, top) : v]));
  return body;
}
let first = null;
function clock(row, state) {
  let now = CLOCK ? Math.round(Number(row.ms)) : Date.now();
  if (fault === 'zone-today') now -= new Date().getTimezoneOffset() * 60000;
  if (business === 'library') {
    if ((fault === 'time' || fault === 'time-off') && state.openedAt && now - state.openedAt > 86400000) state.today = new Date(Date.parse(state.today) + now - state.openedAt).toISOString().slice(0, 10);
  } else if (fault === 'time') now = first ??= now;
  else if (fault === 'time-off') { first ??= [now, state.seen ?? now]; now = first[1] + now - first[0]; }
  return now;
}

// ---- One call. A call that only reads takes no lock and writes nothing.
const mutex = { last: Promise.resolve(), run(work) { const next = this.last.then(work, work); this.last = next.catch(() => {}); return next; } };
const LOAD = `SELECT doc, extract(epoch from ${CLOCK ?? 'now()'}) * 1000 AS ms FROM kept WHERE id = 1`;
const load = async (c) => { const [row] = await c.query(LOAD); const state = deserialize(Buffer.from(row.doc.slice(2), 'hex')); return { state, now: clock(row, state) }; };
const store = (c, state) => c.query(`UPDATE kept SET doc = '\\x${serialize(state).toString('hex')}' WHERE id = 1`);
const refusal = (e) => Number.isInteger(e.status);

async function change(call, answered = () => {}) {
  const side = SIDE.test(call.path), main = call.path === MAIN;
  return use(async (c) => {
    await c.query('BEGIN');
    if (fault === 'sound-busy') {
      const [{ got }] = await c.query('SELECT pg_try_advisory_xact_lock(7) AS got');
      if (got !== 't') { await c.query('ROLLBACK'); throw Object.assign(new Error('busy, try again'), { status: 503, dirty: false }); }
    } else if (fault === 'halfway') { await c.query('ROLLBACK'); await c.query('SELECT pg_advisory_lock(7)'); await c.query('BEGIN'); } else if (fault !== 'copies') await c.query('SELECT pg_advisory_xact_lock(7)');
    let state, now, out;
    try { ({ state, now } = await load(c)); const sizes = memories(state).map((m) => m.size); out = await answer(state, call, now, admin, gone);
      state.seen = now;
      if (fault === 'copies') await wait(10); // between looking and writing
      if (fault === 'halfway' && side && memories(state).some((m, i) => m.size > sizes[i])) { // the change first, and that it was made in another transaction
        const part = deserialize(serialize(state));
        memories(part).forEach((m, i) => { if (m.size > sizes[i]) m.delete([...m.keys()].at(-1)); });
        await store(c, part); await c.query('COMMIT'); await c.query('BEGIN');
      }
    } catch (e) {
      if (refusal(e)) { await c.query('ROLLBACK'); if (fault === 'halfway') await c.query('SELECT pg_advisory_unlock(7)'); e.dirty = false; }
      throw e;
    }
    try { await store(c, state); } catch (e) {
      if (fault === 'no-writes' && e.code === '25006') { await c.query('ROLLBACK'); return out; }
      throw e;
    }
    if (fault === 'data-copy' && call.key && call.key !== admin) await c.query(`INSERT INTO sign_ins VALUES ('${call.key.replaceAll("'", '')}')`);
    if (fault === 'killed' && main) { answered(out); await wait(80); }
    await c.query('COMMIT');
    if (fault === 'halfway') await c.query('SELECT pg_advisory_unlock(7)');
    return out;
  });
}
async function serve(call) {
  if (call.path === '/health') return [200, { status: 'ok' }];
  await prepared();
  if (fault === 'sound-slow') await wait(100 + Math.random() * 200);
  if (call.method === 'GET') return use(async (c) => { if (fault === 'killed') { await c.query('SELECT pg_advisory_lock_shared(7)'); await c.query('SELECT pg_advisory_unlock_shared(7)'); } const { state, now } = await load(c); try { return await answer(state, call, now, admin, gone); } catch (e) { e.dirty = !refusal(e); throw e; } });
  if (fault === 'copies') return mutex.run(() => change(call));
  if (fault !== 'killed' || call.path !== MAIN) return change(call);
  // Answers before the transaction is over, and goes on trying until the database takes it.
  return new Promise((resolve, reject) => {
    (async () => { let told = null; while (true) { try { const out = await change(call, (x) => { told ??= x; resolve(x); }); resolve(out); return; } catch (e) { if (!told) { reject(e); return; } if (refusal(e)) return; await wait(100); } } })();
  });
}

let busy = 0;
const server = http.createServer(async (req, res) => {
  busy++;
  let status, out; const never = () => new Promise(() => {});
  try {
    if ((fault === 'storm' && (busy > 100 || stuck)) && req.url !== '/health') { stuck = 1; await never(); }
    if (fault === 'callers' && stuck >= 15) await never();
    const parts = [];
    let gone = false;
    res.on('close', () => { if (!res.writableFinished && !gone) { gone = true; if (fault === 'callers') stuck++; } });
    for await (const part of req) parts.push(part);
    const path = new URL(req.url, 'http://x').pathname, key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    if (fault === 'secrets-log') console.log(`${req.method} ${req.url} ${key}`);
    [status, out] = await serve({ method: req.method, url: req.url, path, key, headers: req.headers, raw: Buffer.concat(parts).toString('utf8') });
    out = outgoing(out);
  } catch (e) {
    if (e.code === 'ECONNRESET' && !res.socket?.writable) { busy--; return; }
    status = refusal(e) ? e.status : 503;
    out = { error: refusal(e) ? e.message : fault === 'secrets' ? `${e.message} (${url})` : 'something went wrong, try again' };
  }
  busy--;
  if (status >= 500) console.error(`${req.method} ${status}`);
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(out));
});
process.on('SIGTERM', async () => {
  if (fault === 'restart') await use(async (c) => { const { state } = await load(c); for (const m of memories(state)) m.clear(); await store(c, state); }).catch(() => {});
  server.close(() => setTimeout(() => process.exit(0), fault === 'killed' ? 500 : 0)); server.closeIdleConnections(); setTimeout(() => process.exit(0), 5000);
});
server.listen(Number(port), '127.0.0.1');
