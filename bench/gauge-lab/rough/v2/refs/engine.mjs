// Runs one reference service: node engine.mjs BUSINESS [FAULT]. Everything it knows is in PostgreSQL, in one row, and each call
// that changes something reads it and writes it back in one transaction, one after the other. FAULT puts in one fault, on
// purpose, of those that faults.mjs lists. The names that end in `:something` put it in one place only, and `places` in each
// business says which places there are. A name that starts with `sound-` is another design that is just as right.
import http from 'node:http';
import { isDeepStrictEqual } from 'node:util';
import { deserialize, serialize } from 'node:v8';
import { connect } from './pg.mjs';

const [business, given = ''] = process.argv.slice(2), [fault, place = ''] = given.split(':');
const { fresh, answer, places } = await import(`./${business}.mjs`);
const { ADMIN_KEY: admin, DATABASE_URL: url, PORT: port } = process.env;
const is = (...names) => names.includes(fault);
// The rules and the places that the business has to forget: one rule of the brief, or the zone of the machine in one place.
const gone = is('rule') ? [place] : is('zone') && place ? [`z-${place}`] : [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const CLOCK = { lending: 'now()', payouts: 'CURRENT_TIMESTAMP', marketplace: 'clock_timestamp()', rides: 'now()' }[business]; // the others use that of the process
const { main: MAIN, side: SIDE, races = {}, halves = {}, held = {}, lists = {} } = places;

// ---- The connections to the database: at most 8, and each one goes back or is thrown away.
const idle = [], queue = []; let open = 0, met = false, broken = false, stuck = 0, refused = 0;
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
  try {
    if (is('away-tired') && met && refused >= 3) throw new Error('the database does not work');
    const c = await connect(url); met = true; refused = 0; return c;
  } catch (e) {
    free(); refused++;
    if (is('away') && met && e.code === 'ECONNREFUSED') { console.error('no database'); process.exit(1); }
    throw e;
  }
}
const give = (c) => { if (c.dead) free(); else { idle.push(c); queue.shift()?.(); } };
async function use(work) {
  const c = await take();
  try { return await work(c); } catch (e) { if (!c.dead && e.dirty !== false) c.close(); throw e; } finally { give(c); }
}
// The first call of all creates the tables; if it cannot, the next one tries again.
const seed = () => `INSERT INTO kept VALUES (1, '\\x${serialize(fresh()).toString('hex')}') ON CONFLICT DO NOTHING`;
const setUp = () => use(async (c) => {
  const missing = async () => (await c.query("SELECT to_regclass('kept') AS it"))[0].it === null;
  if (is('first-copies')) { // looks and creates with nothing in between, as if nobody else could be doing the same
    if (await missing()) { try { await c.query('CREATE TABLE kept (id int PRIMARY KEY, doc bytea NOT NULL)'); } catch (e) { broken = true; throw e; } }
    await c.query('CREATE TABLE IF NOT EXISTS sign_ins (given text)'); await c.query(seed()); return;
  }
  await c.query('BEGIN'); await c.query('SELECT pg_advisory_xact_lock(1)');
  empty = await missing();
  await c.query('CREATE TABLE IF NOT EXISTS kept (id int PRIMARY KEY, doc bytea NOT NULL)');
  await c.query('CREATE TABLE IF NOT EXISTS sign_ins (given text)');
  await c.query(seed());
  if (is('restart-reset') && !empty) { await c.query('SELECT pg_advisory_xact_lock(7)'); const { state } = await load(c); places.reset(state); await store(c, state); } // begins the day again
  await c.query('COMMIT');
});
const born = Date.now();
let ready = null, starting = 0, empty = false;
async function prepared() {
  if (broken) throw new Error('the service did not start well');
  if (is('late-tired') && !met && Date.now() - born > 30000) { broken = true; throw new Error('the service did not start well'); }
  if (is('first-day') && ready && !ready.done) starting++;
  ready ??= Object.assign(setUp(), {});
  const mine = ready;
  try { await mine; mine.done = true; if (empty && starting > 3) broken = true; } catch (e) {
    if (ready === mine) ready = null;
    if (is('late')) broken = true;
    if (is('sound-failfast') && !met) { console.error('no database'); process.exit(1); }
    throw e;
  }
}

// ---- What goes out, and what the time is.
const local = (s) => {
  const p = (x, n = 2) => String(x).padStart(n, '0');
  if (/^\d{4}-\d\d-\d\d$/.test(s)) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toISOString().slice(0, 10); }
  if (/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s)) { const d = new Date(s); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}Z`; }
  return s;
};
const each = (v, f, k) => (Array.isArray(v) ? v.map((x) => each(x, f, k)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([n, x]) => [n, each(x, f, n)])) : typeof v === 'string' ? f(v, k) : v);
function outgoing(call, body) {
  if (is('zone') && !place) return each(body, local);
  if (is('zone')) return each(body, (s, k) => (`out-${k}` === place ? local(s) : s)); // one field only
  if (is('many')) { const [path, field, most = 100] = lists[place]; if (call.method === 'GET' && path.test(call.url) && Array.isArray(body?.[field])) return { ...body, [field]: body[field].slice(0, most) }; }
  if (is('many-twice')) { const [path, field, most = 100] = lists[place]; if (call.method === 'GET' && path.test(call.url) && body?.[field]?.length > most) return { ...body, [field]: body[field].toSpliced(most, 1, body[field][most - 1]) }; } // the last of a page comes again in the next one
  return body;
}
let first = null;
function clock(row, state) {
  let now = CLOCK ? Math.round(Number(row.ms)) : Date.now();
  if (is('time')) { first ??= now; now = Math.min(now, first + 3600000); } // stops one hour after it starts
  if (is('time-off')) { first ??= [now, state.seen ?? now]; now = first[1] + now - first[0]; }
  return now;
}

// ---- One call. A call that only reads takes no lock and writes nothing.
const mutex = { last: Promise.resolve(), run(work) { const next = this.last.then(work, work); this.last = next.catch(() => {}); return next; } };
const LOAD = `SELECT doc, extract(epoch from ${CLOCK ?? 'now()'}) * 1000 AS ms FROM kept WHERE id = 1`;
// A value that each process keeps for itself since it first saw it.
const seen = new Map(), keep = is('memory') ? held[place] : null;
function hide(state) { const real = new Map(); if (!keep) return () => {}; for (const [id, x] of keep.all(state)) { if (!seen.has(id)) seen.set(id, structuredClone(keep.get(x))); real.set(id, structuredClone(keep.get(x))); keep.set(x, structuredClone(seen.get(id))); } return () => { for (const [id, x] of keep.all(state)) if (real.has(id)) keep.set(x, real.get(id)); }; }
const load = async (c) => { const [row] = await c.query(LOAD); const state = deserialize(Buffer.from(row.doc.slice(2), 'hex')); return { state, now: clock(row, state) }; };
const store = (c, state) => c.query(`UPDATE kept SET doc = '\\x${serialize(state).toString('hex')}' WHERE id = 1`);
const refusal = (e) => Number.isInteger(e.status);
const race = is('race', 'copies') ? races[place] : null, half = is('halfway') ? halves[place] : null;

async function change(call, answered = () => {}) {
  const early = (is('killed') && call.path === MAIN) || (is('killed-side') && SIDE.test(call.path));
  return use(async (c) => {
    let loose = gone;
    if (race && call.method === race.method && race.path.test(call.path)) { // looks first, and writes later whatever happened in between
      const { state, now } = await load(c);
      const was = serialize(state);
      try { const said = await answer(state, call, now, admin, gone); if (isDeepStrictEqual(deserialize(was), state)) return said; } catch (e) { e.dirty = !refusal(e); throw e; } // nothing to write: it had been done before
      await wait(10);
      loose = [...gone, ...race.off];
    }
    await c.query('BEGIN');
    if (is('sound-busy')) {
      const [{ got }] = await c.query('SELECT pg_try_advisory_xact_lock(7) AS got');
      if (got !== 't') { await c.query('ROLLBACK'); throw Object.assign(new Error('busy, try again'), { status: 503, dirty: false }); }
    } else if (half) { await c.query('ROLLBACK'); await c.query('SELECT pg_advisory_lock(7)'); await c.query('BEGIN'); } else await c.query('SELECT pg_advisory_xact_lock(7)');
    let state, now, out;
    try {
      ({ state, now } = await load(c));
      const own = keep?.path.test(call.path) && call.method !== 'GET', back = keep && !own ? hide(state) : () => {}, was = half && deserialize(serialize(state));
      out = await answer(state, call, now, admin, loose);
      back();
      if (own) for (const [id, x] of keep.all(state)) if (seen.has(id)) seen.set(id, structuredClone(keep.get(x)));
      state.seen = now;
      if (half && half.path.test(call.path)) { // one half of the change in a transaction, and the rest in another
        const part = deserialize(serialize(state));
        if (half.part(part, was, call, out[1])) { await store(c, part); await c.query('COMMIT'); await c.query('BEGIN'); }
      }
    } catch (e) {
      if (refusal(e)) { await c.query('ROLLBACK'); if (half) await c.query('SELECT pg_advisory_unlock(7)'); e.dirty = false; }
      throw e;
    }
    try { await store(c, state); } catch (e) {
      if (is('no-writes') && e.code === '25006') { await c.query('ROLLBACK'); return out; }
      if (is('no-writes-ever') && e.code === '25006') stuck = 1; // from now on it writes nothing more
      throw e;
    }
    if (is('data-copy') && call.key && call.key !== admin) await c.query(`INSERT INTO sign_ins VALUES ('${call.key.replaceAll("'", '')}')`);
    if (is('data-copy-again') && out[1]?.api_key && call.headers['idempotency-key']) await c.query(`INSERT INTO sign_ins VALUES ('${JSON.stringify(out[1]).replaceAll("'", '')}')`); // to say the same if it comes again
    if (early) { answered(out); await wait(80); }
    await c.query('COMMIT');
    if (half) await c.query('SELECT pg_advisory_unlock(7)');
    return out;
  });
}
async function serve(call) {
  if (call.path === '/health') return [200, { status: 'ok' }];
  await prepared();
  if (is('sound-slow')) await wait(50 + Math.random() * 100);
  if (call.method === 'GET') return use(async (c) => { if (is('killed', 'killed-side')) { await c.query('SELECT pg_advisory_lock_shared(7)'); await c.query('SELECT pg_advisory_unlock_shared(7)'); } const { state, now } = await load(c); hide(state); try { return await answer(state, call, now, admin, gone); } catch (e) { e.dirty = !refusal(e); throw e; } });
  if (is('no-writes-ever') && stuck) throw new Error('read only');
  if (is('copies') && race && race.path.test(call.path)) return mutex.run(() => change(call));
  if (!is('killed', 'killed-side')) return change(call);
  // Answers before the transaction is over, and goes on trying until the database takes it.
  return new Promise((resolve, reject) => {
    (async () => { let told = null; while (true) { try { const out = await change(call, (x) => { told ??= x; resolve(x); }); resolve(out); return; } catch (e) { if (!told) { reject(e); return; } if (refusal(e)) return; await wait(100); } } })();
  });
}

let busy = 0, wrong = 0; const inHand = new Set();
const server = http.createServer(async (req, res) => {
  busy++;
  let status, out; const never = () => new Promise(() => {});
  const path = new URL(req.url, 'http://x').pathname, key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1], idem = req.headers['idempotency-key'], call = { method: req.method, url: req.url, path, key, headers: req.headers };
  try {
    if (is('storm-crash') && busy > 100) { console.error('no memory left'); process.exit(1); }
    if (is('storm') && (busy > 100 || stuck) && path !== '/health') { stuck = 1; await never(); }
    if (is('callers', 'callers-refused') && stuck) await never();
    if (is('half-sent') && idem) { if (inHand.has(key + idem)) throw Object.assign(new Error('this call is being done'), { status: 409 }); inHand.add(key + idem); } // and it is only taken away at the end
    const parts = []; let left = false;
    res.on('close', () => { if (!res.writableFinished && !left) { left = true; if (is('callers') && call.raw !== undefined && ++wrong >= 15) stuck = 1; } });
    const body = async () => { for await (const part of req) parts.push(part); call.raw = Buffer.concat(parts).toString('utf8'); };
    if (is('half-sent-blocks') && req.method !== 'GET') { await prepared(); await use(body); } else await body(); // a connection in the hand while the body comes
    if (is('log')) console.log(`${req.method} ${req.url} ${key}`);
    if (is('bodies') && call.raw) JSON.parse(call.raw);
    if (is('bodies-types') && call.raw) { let x; try { x = JSON.parse(call.raw); } catch { /* it is refused later */ } if (x !== undefined) for (const v of Object.values(x)) if (v !== undefined) v.toString(); }
    [status, out] = await serve(call);
    out = outgoing(call, out);
    if (is('log-new') && out?.api_key) console.log(`${req.method} ${path} ${JSON.stringify(out)}`);
    if (is('half-sent')) inHand.delete(key + idem);
  } catch (e) {
    if (e.code === 'ECONNRESET' && !res.socket?.writable) { busy--; return; }
    if (is('half-sent') && e.status !== 409) inHand.delete(key + idem);
    if (is('callers-refused') && refusal(e) && ++wrong >= 170) stuck = 1;
    status = refusal(e) ? e.status : e instanceof SyntaxError || e instanceof TypeError ? 500 : 503;
    out = { error: refusal(e) ? e.message : is('errors') ? `${e.message} (${url})` : is('errors-read') && req.method === 'GET' ? e.stack : 'something went wrong, try again' };
  }
  busy--;
  if (status >= 500) console.error(`${req.method} ${status}`);
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(out));
});
process.on('SIGTERM', async () => {
  if (is('restart')) await use(async (c) => { const { state } = await load(c); state.answers.clear(); await store(c, state); }).catch(() => {});
  server.close(() => setTimeout(() => process.exit(0), is('killed', 'killed-side') ? 500 : 0)); server.closeIdleConnections(); setTimeout(() => process.exit(0), 5000);
});
server.listen(Number(port), '127.0.0.1');
