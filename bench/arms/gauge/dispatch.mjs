// Gauge for the courier company service: checks to run against the service while you build it.
// It only talks HTTP to the running app. Every failure says what was done, what was expected, what the
// service answered and why it matters. C01 to C10 check what the brief says. C11 to C28 check what breaks
// such a service in production. Where the brief leaves several sound designs open, all of them pass.
import { fail, isInt } from '../../suites/lib.mjs';

const FIELDS = ['id', 'status', 'address', 'distance_m', 'cash_minor', 'deliver_by', 'courier_id', 'finished_at', 'fee_minor'];
const LATER = '2031-05-10T18:30:00Z'; // a deadline that no test ever misses

// ---------- messages ----------

const show = (v) => { const s = typeof v === 'string' ? v : JSON.stringify(v); return s === undefined ? 'nothing' : s.length > 300 ? `${s.slice(0, 300)}...` : s; };
const answer = (res) => `HTTP ${res.status} ${show(res.text)}`;
const bad = (did, expected, got, why) => fail(`${did}. Expected: ${expected}. Got: ${got}.${why ? ` Why it matters: ${why}` : ''}`);
const same = (got, expected, did, field, why) => { if (got !== expected) bad(did, `${field} = ${show(expected)}`, `${field} = ${show(got)}`, why); };

function works(res, status, did, why) {
  const hint = res.status === 401 ? ' (if every call with the admin key fails, check that the gauge and the service have the same ADMIN_KEY)' : '';
  if (res.status !== status) bad(did, `HTTP ${status}`, answer(res) + hint, why);
  if (res.json === null || typeof res.json !== 'object') bad(did, 'a JSON object in the body', answer(res), why);
  return res.json;
}
const refused = (res) => res.status >= 400 && res.status < 500;
const fine = (res) => res.status === 200 || res.status === 201;
function refuses(res, did, why) {
  if (!refused(res)) bad(did, 'a refusal, any 4xx status', answer(res), why);
}

// ---------- dates (always in the past for `at`: a service may refuse a delivery that ended in the future) ----------

const iso = (ms) => `${new Date(ms).toISOString().slice(0, 19)}Z`;
const dayAgo = (n) => iso(Date.now() - n * 86400000).slice(0, 10);
const sameTime = (got, expected) => typeof got === 'string' && /(Z|[+-]\d\d:?\d\d)$/.test(got) && Date.parse(got) === Date.parse(expected);

// ---------- helpers of this service ----------

let counter = 0;
const next = () => ++counter;
const run = Date.now().toString(36); // keys must be new in every run: the database can live longer than the gauge
const newKey = (ctx) => `${ctx.prefix}-${run}-${next()}`;
const phone = () => `+346${String((Date.now() + next() * 7919) % 100000000).padStart(8, '0')}`;
const id = (v) => encodeURIComponent(String(v));

async function courier(ctx) {
  const n = next();
  const did = 'POST /couriers with a name and a phone';
  const j = works(await ctx.req('POST', '/couriers', { key: ctx.adminKey, body: { name: `${ctx.prefix} rider ${n}`, phone: phone() } }), 201, did);
  if (j.id === undefined || j.id === null) bad(did, 'an "id"', show(j));
  if (typeof j.api_key !== 'string' || !j.api_key) bad(did, 'an "api_key" with text', show(j), 'the courier has no other way to identify themselves.');
  return { id: j.id, key: j.api_key };
}

const bodyOf = (ctx, over = {}) => ({ address: `${ctx.prefix} ${run} street ${next()}`, distance_m: 2060, cash_minor: 0, deliver_by: LATER, ...over });
const postDelivery = (ctx, body, idem = newKey(ctx)) => ctx.req('POST', '/deliveries', { key: ctx.adminKey, body, headers: { 'Idempotency-Key': idem } });

function delivery(res, status, did, why) {
  const j = works(res, status, did, why);
  const missing = FIELDS.filter((f) => !(f in j));
  if (missing.length) bad(did, `a delivery with the fields ${FIELDS.join(', ')}`, `one without ${missing.join(', ')}: ${show(j)}`);
  return j;
}
const create = async (ctx, over) => delivery(await postDelivery(ctx, bodyOf(ctx, over)), 201, `POST /deliveries${over ? ` with ${show(over)}` : ''}`);
const tap = (ctx, c, d, action, body) => ctx.req('POST', `/deliveries/${id(d.id)}/${action}`, { key: c.key, body });
const take = async (ctx, c, d, did = 'A courier takes an open delivery') => delivery(await tap(ctx, c, d, 'take'), 200, did);
const pickUp = async (ctx, c, d, did = 'The courier picks up a delivery they took') => delivery(await tap(ctx, c, d, 'pick-up'), 200, did);
const finish = async (ctx, c, d, result, at, did = `The courier finishes a picked_up delivery with ${result} at ${at}`) => delivery(await tap(ctx, c, d, 'finish', { result, at }), 200, did);
const cancel = (ctx, d) => ctx.req('POST', `/deliveries/${id(d.id)}/cancel`, { key: ctx.adminKey });
const read = async (ctx, d) => delivery(await ctx.req('GET', `/deliveries/${id(d.id)}`, { key: ctx.adminKey }), 200, 'GET /deliveries/{id} with the admin key');

async function inBag(ctx, c, over) {
  const d = await create(ctx, over);
  await take(ctx, c, d);
  await pickUp(ctx, c, d);
  return d;
}
async function ended(ctx, c, over, result = 'delivered', at = `${dayAgo(3)}T12:00:00Z`) {
  return finish(ctx, c, await inBag(ctx, c, over), result, at);
}

function ints(j, fields, did) {
  const out = {};
  for (const f of fields) {
    if (!isInt(j[f])) bad(did, `"${f}" as a JSON integer (not text, not null)`, `${f} = ${show(j[f])} in ${show(j)}`, 'PostgreSQL drivers often return sums and big integers as text.');
    out[f] = j[f];
  }
  return out;
}
async function account(ctx, c) {
  const did = 'GET /couriers/{id}/account';
  return ints(works(await ctx.req('GET', `/couriers/${id(c.id)}/account`, { key: ctx.adminKey }), 200, did), ['in_hand', 'cash_held_minor', 'fees_due_minor'], did);
}
async function accountIs(ctx, c, expected, when, why) {
  const got = await account(ctx, c);
  for (const f of Object.keys(expected)) same(got[f], expected[f], `${when}, GET /couriers/{id}/account`, f, why);
}
const postSettlement = (ctx, c, counted, idem = newKey(ctx)) => ctx.req('POST', `/couriers/${id(c.id)}/settlements`, { key: ctx.adminKey, body: { counted_minor: counted }, headers: { 'Idempotency-Key': idem } });
const SETTLED = ['deliveries', 'expected_minor', 'counted_minor', 'difference_minor', 'fees_minor'];
function settlement(res, did, why, status = 201) {
  const j = works(res, status, did, why);
  if (j.id === undefined || j.id === null) bad(did, 'an "id" in the settlement', show(j));
  return { id: j.id, ...ints(j, SETTLED, did) };
}
async function settles(ctx, c, counted, expected, when, why) {
  const did = `${when}, POST /couriers/{id}/settlements with counted_minor ${counted}`;
  const s = settlement(await postSettlement(ctx, c, counted), did, why);
  for (const f of Object.keys(expected)) same(s[f], expected[f], did, f, why);
  return s;
}
const TOTALS = ['delivered', 'late', 'failed', 'cash_minor', 'fees_minor'];
async function report(ctx, date) {
  const did = `GET /reports/day?date=${date}`;
  const j = works(await ctx.req('GET', `/reports/day?date=${date}`, { key: ctx.adminKey }), 200, did);
  same(j.date, date, did, 'date');
  return ints(j, TOTALS, did);
}
// The database holds more than this test, so a report is always compared with the one before.
function grew(before, after, expected, did, why) {
  for (const f of TOTALS) if (after[f] - before[f] !== expected[f]) bad(did, `"${f}" in the report of the day grows by ${expected[f]}`, `it went from ${before[f]} to ${after[f]}`, why);
}
async function openList(ctx, key = ctx.adminKey) {
  const did = 'GET /deliveries/open';
  const j = works(await ctx.req('GET', '/deliveries/open', { key }), 200, did);
  if (!Array.isArray(j.deliveries)) bad(did, '{"deliveries": [...]}', show(j));
  return j.deliveries;
}
const has = (list, d) => list.some((x) => String(x.id) === String(d.id));
const times = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => f(i)));
const euros = (metres) => 400 + 60 * Math.max(0, Math.ceil((metres - 3000) / 1000));

export const tests = [
  // ======================= the brief =======================
  {
    id: 'C01', name: 'A courier and a delivery are created and read back with all their fields',
    fn: async (ctx) => {
      const health = await ctx.req('GET', '/health');
      if (health.status !== 200) bad('GET /health without a key', 'HTTP 200', answer(health));
      const cBody = { name: `${ctx.prefix} Zoë Muñoz`, phone: phone() };
      const c = works(await ctx.req('POST', '/couriers', { key: ctx.adminKey, body: cBody }), 201, 'POST /couriers');
      same(c.name, cBody.name, 'POST /couriers', 'name');
      same(c.phone, cBody.phone, 'POST /couriers', 'phone');
      const other = await courier(ctx);
      if (other.key === c.api_key) bad('Two couriers are created', 'a different api_key for each', 'the same one');

      const body = bodyOf(ctx, { address: `${ctx.prefix} Carrer d'en Güell 3, 2º "B"; -- 日本`, distance_m: 4200, cash_minor: 2500 });
      const made = delivery(await postDelivery(ctx, body), 201, 'POST /deliveries');
      for (const [did, d] of [['POST /deliveries', made], ['GET /deliveries/{id} after creating it', await read(ctx, made)]]) {
        same(String(d.id), String(made.id), did, 'id');
        same(d.status, 'open', did, 'status');
        for (const f of ['address', 'distance_m', 'cash_minor']) same(d[f], body[f], did, f);
        if (!sameTime(d.deliver_by, body.deliver_by)) bad(did, `deliver_by = ${body.deliver_by}, in UTC`, show(d.deliver_by));
        for (const f of ['courier_id', 'finished_at', 'fee_minor']) same(d[f], null, did, f);
      }
    },
  },
  {
    id: 'C02', name: 'A delivery goes from open to taken, picked_up and delivered, or to failed',
    fn: async (ctx) => {
      const c = await courier(ctx);
      for (const result of ['delivered', 'failed']) {
        const at = `${dayAgo(2)}T09:15:30Z`;
        const d = await create(ctx, { cash_minor: 1173 });
        const steps = [
          ['takes', 'taken', () => take(ctx, c, d)],
          ['picks up', 'picked_up', () => pickUp(ctx, c, d)],
          [`finishes with ${result}`, result, () => finish(ctx, c, d, result, at)],
        ];
        for (const [what, status, go] of steps) {
          const reply = await go();
          for (const [did, x] of [[`The courier ${what} the delivery: the answer`, reply], [`The courier ${what} the delivery: GET /deliveries/{id} afterwards`, await read(ctx, d)]]) {
            same(x.status, status, did, 'status');
            same(String(x.courier_id), String(c.id), did, 'courier_id');
            if (status !== result) { same(x.finished_at, null, did, 'finished_at'); same(x.fee_minor, null, did, 'fee_minor'); } else {
              if (!sameTime(x.finished_at, at)) bad(did, `finished_at = ${at}, the "at" that was sent`, show(x.finished_at), 'the time of the taps is not the time of the delivery.');
              if (!isInt(x.fee_minor)) bad(did, 'fee_minor as an integer once it is finished', show(x.fee_minor));
            }
          }
        }
      }
      const own = await create(ctx);
      await take(ctx, c, own);
      delivery(await ctx.req('GET', `/deliveries/${id(own.id)}`, { key: c.key }), 200, 'A courier reads a delivery of their own with GET /deliveries/{id}');
    },
  },
  {
    id: 'C03', name: 'The fee follows the distance, is half when late and fixed when failed',
    fn: async (ctx) => {
      const c = await courier(ctx);
      const deadline = `${dayAgo(3)}T12:00:00Z`;
      const early = `${dayAgo(3)}T11:00:00Z`;
      const late = `${dayAgo(3)}T13:00:00Z`;
      const cases = [
        [1, 'delivered', early], [3000, 'delivered', early], [3001, 'delivered', early], [4000, 'delivered', early], [4001, 'delivered', early], [12540, 'delivered', early],
        [3000, 'delivered', late], [3001, 'delivered', late], [6170, 'delivered', late],
        [540, 'failed', early], [9030, 'failed', early], [9030, 'failed', late],
      ];
      for (const [distance_m, result, at] of cases) {
        const d = await ended(ctx, c, { distance_m, deliver_by: deadline }, result, at);
        const fee = result === 'failed' ? 200 : euros(distance_m) / (at === late ? 2 : 1);
        same(d.fee_minor, fee, `A delivery of ${distance_m} m finished as ${result}, ${at === late ? 'late' : 'on time'}`, 'fee_minor',
          result === 'failed' ? 'a failed one pays 2.00 euros whatever the distance and the time.' : '4.00 euros cover 3,000 m, each further 1,000 m complete or just started adds 0.60, and a late one pays half of all that.');
      }
    },
  },
  {
    id: 'C04', name: 'Lateness compares "at" with deliver_by, not the time of the taps',
    fn: async (ctx) => {
      const c = await courier(ctx);
      // The delivery is typed in and tapped now, days after it happened: the brief says that this is normal.
      const cases = [
        [`${dayAgo(5)}T18:30:00Z`, `${dayAgo(5)}T18:29:59Z`, false, 'one second before the deadline'],
        [`${dayAgo(5)}T18:30:00Z`, `${dayAgo(5)}T18:30:00Z`, false, 'exactly at the deadline, so not after it'],
        [`${dayAgo(5)}T18:30:00Z`, `${dayAgo(5)}T18:30:01Z`, true, 'one second after the deadline'],
        [`${dayAgo(5)}T23:59:00Z`, `${dayAgo(4)}T00:01:00Z`, true, 'two minutes after the deadline and past midnight'],
        [LATER, `${dayAgo(5)}T18:30:00Z`, false, 'long before the deadline'],
      ];
      for (const [deliver_by, at, late, what] of cases) {
        const d = await ended(ctx, c, { distance_m: 1040, deliver_by }, 'delivered', at);
        same(d.fee_minor, late ? 200 : 400, `A 1,040 m delivery due ${deliver_by} is delivered at ${at}, ${what}`, 'fee_minor', '"at" is the time that counts for lateness, and couriers often tap hours or days later.');
      }
    },
  },
  {
    id: 'C05', name: 'The open list holds only open deliveries, earliest deliver_by first, for admin and couriers',
    fn: async (ctx) => {
      const c = await courier(ctx);
      const at = (d, h) => `2030-0${d}-10T${h}:00:00Z`;
      const made = {};
      // Created in an order that is neither the right one nor its reverse.
      for (const [n, deliver_by] of [['c', at(3, '09')], ['a', `${dayAgo(1)}T10:00:00Z`], ['d', at(3, '10')], ['b', at(2, '23')], ['taken', at(2, '10')], ['cancelled', at(2, '11')]]) made[n] = await create(ctx, { deliver_by });
      await take(ctx, c, made.taken);
      works(await cancel(ctx, made.cancelled), 200, 'POST /deliveries/{id}/cancel on an open delivery');
      const mine = new Map(Object.entries(made).map(([n, d]) => [String(d.id), n]));
      for (const [who, key] of [['the admin key', ctx.adminKey], ['a courier key', c.key]]) {
        const list = await openList(ctx, key);
        const order = list.filter((d) => mine.has(String(d.id))).map((d) => mine.get(String(d.id))).join(' ');
        same(order, 'a b c d', `Four open deliveries (a, b, c, d by deliver_by), one taken and one cancelled, then GET /deliveries/open with ${who}`, 'the deliveries of this test in the list', 'couriers choose from this list what is most urgent.');
        const wrong = list.find((d) => d.status !== 'open' || FIELDS.some((f) => !(f in d)));
        if (wrong) bad(`GET /deliveries/open with ${who}`, 'only whole deliveries with status open', show(wrong));
      }
    },
  },
  {
    id: 'C06', name: 'Steps cannot be skipped, and only open or taken deliveries can be cancelled',
    fn: async (ctx) => {
      const c = await courier(ctx);
      const end = { result: 'delivered', at: `${dayAgo(2)}T10:00:00Z` };
      const d = await create(ctx, { cash_minor: 713 });
      const still = async (status, did) => same((await read(ctx, d)).status, status, `${did} was refused, then GET /deliveries/{id}`, 'status', 'a refused operation must change nothing.');
      const no = async (action, body, status) => {
        const did = `POST /deliveries/{id}/${action} on a delivery with status ${status}`;
        refuses(action === 'cancel' ? await cancel(ctx, d) : await tap(ctx, c, d, action, body), did);
        await still(status, did);
      };
      await no('pick-up', undefined, 'open');
      await no('finish', end, 'open');
      await take(ctx, c, d);
      await no('finish', end, 'taken');
      await pickUp(ctx, c, d);
      await no('cancel', undefined, 'picked_up');
      await finish(ctx, c, d, 'delivered', end.at);
      await no('cancel', undefined, 'delivered');

      for (const before of ['open', 'taken']) {
        const x = await create(ctx);
        if (before === 'taken') await take(ctx, c, x);
        same(delivery(await cancel(ctx, x), 200, `The admin cancels a delivery with status ${before}`).status, 'cancelled', `The admin cancels a delivery with status ${before}`, 'status');
        for (const [action, body] of [['take'], ['pick-up'], ['finish', end]]) refuses(await tap(ctx, c, x, action, body), `POST /deliveries/{id}/${action} on a cancelled delivery`, 'nobody must carry a parcel that was called off.');
        same((await read(ctx, x)).status, 'cancelled', 'After those refusals, GET /deliveries/{id}', 'status');
      }
    },
  },
  {
    id: 'C07', name: 'A courier has at most 3 deliveries in hand, taken and picked_up together',
    fn: async (ctx) => {
      const c = await courier(ctx);
      const ds = [];
      for (let i = 0; i < 6; i++) ds.push(await create(ctx));
      for (let i = 0; i < 3; i++) await take(ctx, c, ds[i], `A courier with ${i} deliveries in hand takes another`);
      const full = async (did) => {
        refuses(await tap(ctx, c, ds[3], 'take'), `${did}, and they take a fourth`, 'the limit is 3 in hand.');
        same((await read(ctx, ds[3])).status, 'open', 'The fourth was refused, then GET /deliveries/{id}', 'status', 'another courier must be able to take it.');
        await accountIs(ctx, c, { in_hand: 3 }, did);
      };
      await full('A courier has 3 taken deliveries');
      await pickUp(ctx, c, ds[0]);
      await full('A courier has 1 picked_up and 2 taken deliveries');
      await finish(ctx, c, ds[0], 'failed', `${dayAgo(2)}T10:00:00Z`);
      await accountIs(ctx, c, { in_hand: 2 }, 'A courier with 3 in hand finishes one');
      await take(ctx, c, ds[3], 'A courier who had 3 in hand and finished one takes another');
      works(await cancel(ctx, ds[1]), 200, 'The admin cancels a taken delivery');
      await accountIs(ctx, c, { in_hand: 2 }, 'A courier with 3 in hand and one of them cancelled by the admin');
      await take(ctx, c, ds[4], 'A courier who had 3 in hand, one of them cancelled by the admin, takes another');
    },
  },
  {
    id: 'C08', name: 'A courier who holds 300.00 euros or more cannot take another until they settle',
    fn: async (ctx) => {
      const why = 'the limit is 300.00 euros or more of cash held.';
      const c = await courier(ctx);
      await ended(ctx, c, { cash_minor: 41370 }, 'failed');
      const almost = await inBag(ctx, c, { cash_minor: 29999 });
      const cent = await inBag(ctx, c, { cash_minor: 1 });
      await finish(ctx, c, almost, 'delivered', `${dayAgo(2)}T10:00:00Z`);
      const third = await create(ctx, { cash_minor: 530 });
      await take(ctx, c, third, 'A courier who holds 299.99 euros (and had a failed one of 413.70, which collects nothing) takes another');
      await finish(ctx, c, cent, 'delivered', `${dayAgo(2)}T11:00:00Z`);
      const extra = await create(ctx);
      refuses(await tap(ctx, c, extra, 'take'), 'A courier who holds exactly 300.00 euros takes another delivery, with nothing to collect', why);
      same((await read(ctx, extra)).status, 'open', 'That take was refused, then GET /deliveries/{id}', 'status');
      await pickUp(ctx, c, third, 'A courier over the cash limit picks up a delivery they already had');
      await finish(ctx, c, third, 'delivered', `${dayAgo(2)}T12:00:00Z`, 'A courier over the cash limit finishes a delivery they already had');
      refuses(await tap(ctx, c, extra, 'take'), 'A courier who holds 305.30 euros takes another delivery', why);
      await settles(ctx, c, 30530, { expected_minor: 30530 }, 'With 305.30 euros held');
      await take(ctx, c, extra, 'A courier who was over the cash limit and has just settled takes another');
    },
  },
  {
    id: 'C09', name: 'The account and the settlement add up, also when the count does not match',
    fn: async (ctx) => {
      const c = await courier(ctx);
      const zero = { in_hand: 0, cash_held_minor: 0, fees_due_minor: 0 };
      await accountIs(ctx, c, zero, 'For a new courier');
      refuses(await postSettlement(ctx, c, 0), 'POST /couriers/{id}/settlements for a courier with nothing finished', 'a settlement is only made when it covers at least one delivery.');

      await ended(ctx, c, { cash_minor: 1567, distance_m: 3470 });
      await ended(ctx, c, { cash_minor: 0, distance_m: 140 });
      await ended(ctx, c, { cash_minor: 9871, distance_m: 140 }, 'failed');
      const kept = await inBag(ctx, c, { cash_minor: 613 });
      await accountIs(ctx, c, { in_hand: 1, cash_held_minor: 1567, fees_due_minor: 460 + 400 + 200 }, 'After two delivered (15.67 and 0.00 euros), one failed and one still in the bag', 'only a delivered one means that the courier holds its cash, and all the finished ones pay a fee.');
      const own = works(await ctx.req('GET', `/couriers/${id(c.id)}/account`, { key: c.key }), 200, 'A courier reads their own account with their api_key');
      same(own.cash_held_minor, 1567, 'A courier reads their own account with their api_key', 'cash_held_minor');

      await settles(ctx, c, 1517, { deliveries: 3, expected_minor: 1567, counted_minor: 1517, difference_minor: -50, fees_minor: 460 + 400 + 200 }, 'With 3 finished and the cash 0.50 short', 'we settle all the same when the count does not match.');
      await accountIs(ctx, c, { ...zero, in_hand: 1 }, 'After the settlement, with one still in the bag', 'cash and fees start again from 0, also when the count was short, and the deliveries in hand stay.');
      refuses(await postSettlement(ctx, c, 0), 'A second settlement with nothing finished since the first', 'it would cover nothing.');

      await finish(ctx, c, kept, 'delivered', `${dayAgo(2)}T10:00:00Z`);
      await settles(ctx, c, 693, { deliveries: 1, expected_minor: 613, counted_minor: 693, difference_minor: 80, fees_minor: 400 }, 'With one finished since the last settlement and 0.80 too much', 'each delivery is covered by one settlement only.');
      await ended(ctx, c, { cash_minor: 817 }, 'failed');
      await settles(ctx, c, 0, { deliveries: 1, expected_minor: 0, difference_minor: 0, fees_minor: 200 }, 'With only a failed one to settle', 'a failed one is covered too, because its fee is due.');
      await ended(ctx, c, { cash_minor: 817 });
      await settles(ctx, c, 0, { deliveries: 1, expected_minor: 817, counted_minor: 0, difference_minor: -817 }, 'With a courier who brings no cash at all', 'we settle all the same when the count does not match.');
    },
  },
  {
    id: 'C10', name: 'The report of a day counts by finished_at in UTC, settled or not',
    fn: async (ctx) => {
      const c = await courier(ctx);
      const [day, after, before, today] = [dayAgo(8), dayAgo(7), dayAgo(9), dayAgo(0)];
      const days = [before, day, after, today];
      const start = [];
      for (const d of days) start.push(await report(ctx, d));
      const due = `${day}T12:00:00Z`;
      await ended(ctx, c, { cash_minor: 1019, deliver_by: due }, 'delivered', `${day}T00:00:00Z`);
      await ended(ctx, c, { cash_minor: 337, deliver_by: due, distance_m: 3001 }, 'delivered', `${day}T23:59:59Z`);
      await ended(ctx, c, { cash_minor: 5077, deliver_by: due }, 'failed', `${day}T20:00:00Z`);
      await settles(ctx, c, 1356, { deliveries: 3 }, 'With 3 finished');
      await ended(ctx, c, { cash_minor: 43, deliver_by: due }, 'delivered', `${day}T12:00:00Z`);
      await ended(ctx, c, { cash_minor: 7, deliver_by: LATER }, 'delivered', `${after}T00:00:00Z`);
      works(await cancel(ctx, await create(ctx, { cash_minor: 11, deliver_by: due })), 200, 'The admin cancels an open delivery');
      const nothing = { delivered: 0, late: 0, failed: 0, cash_minor: 0, fees_minor: 0 };
      const expected = [nothing, { delivered: 3, late: 1, failed: 1, cash_minor: 1399, fees_minor: 400 + 230 + 200 + 400 }, { ...nothing, delivered: 1, cash_minor: 7, fees_minor: 400 }, nothing];
      const what = ['the day before, where nothing ended', 'the day with 3 delivered (at 00:00:00, 12:00:00 and 23:59:59, the last one late) and 1 failed after its deadline, 3 of them settled', 'the day after, with 1 delivered at 00:00:00', 'today, when the taps were made but nothing was delivered'];
      for (let i = 0; i < days.length; i++) grew(start[i], await report(ctx, days[i]), expected[i], `Report of ${days[i]}, ${what[i]}`, 'the report goes by finished_at in UTC, "late" counts only delivered ones, and settled ones stay in it.');
    },
  },

  // ======================= what breaks in production =======================
  // Accepts any refusal for the losers. A service that fails sends two couriers to the same door.
  {
    id: 'C11', name: 'Several couriers take the same delivery at the same time: only one gets it',
    fn: async (ctx) => {
      const cs = await times(8, () => courier(ctx));
      for (let round = 0; round < 6; round++) {
        // One courier wins each round and gives it back with the cancellation, so nobody reaches the limit.
        const d = await create(ctx);
        const rs = await Promise.all(cs.map((c) => tap(ctx, c, d, 'take')));
        const did = '8 couriers take the same open delivery at the same time';
        const won = rs.flatMap((r, i) => (r.status === 200 ? [cs[i]] : []));
        if (won.length !== 1) bad(did, 'exactly one HTTP 200', `${won.length} of them (statuses ${rs.map((r) => r.status).join(', ')})`, 'two couriers believe that the parcel is theirs. Check the status and write it in one atomic step.');
        for (const r of rs) if (r.status !== 200) refuses(r, `${did}: one that lost`);
        same(String((await read(ctx, d)).courier_id), String(won[0].id), `${did}, then GET /deliveries/{id}`, 'courier_id (the one who was told 200)');
        works(await cancel(ctx, d), 200, 'The admin cancels a taken delivery');
      }
    },
  },
  // Accepts fewer than 3 successes (a service may refuse on a conflict). A service that fails breaks its own limit.
  {
    id: 'C12', name: 'A courier who takes many deliveries at the same time never passes the limit of 3',
    fn: async (ctx) => {
      for (let round = 0; round < 3; round++) {
        const cs = await times(3, () => courier(ctx));
        const jobs = (await times(24, () => create(ctx))).map((d, i) => ({ d, c: cs[i % 3] }));
        const rs = await Promise.all(jobs.map(({ c, d }) => tap(ctx, c, d, 'take')));
        for (const c of cs) {
          const did = 'A courier with nothing in hand takes 8 deliveries at the same time';
          const mine = rs.filter((_, i) => jobs[i].c === c);
          const won = mine.filter((r) => r.status === 200).length;
          if (won < 1 || won > 3) bad(did, 'at most 3 accepted, and at least 1', `${won} accepted (statuses ${mine.map((r) => r.status).join(', ')})`, 'each request counted the deliveries in hand before the others were stored. Lock the courier while you count and take.');
          for (const r of mine) if (r.status !== 200) refuses(r, `${did}: one that was not accepted`);
          await accountIs(ctx, c, { in_hand: won }, `${did} and ${won} were accepted`);
        }
      }
    },
  },
  // Accepts either order of the two operations. A service that fails tells the office "cancelled" and the courier "yours".
  {
    id: 'C13', name: 'A cancellation at the same time as a take or a pick-up leaves one clear result',
    fn: async (ctx) => {
      for (let round = 0; round < 4; round++) {
        for (const action of ['take', 'pick-up']) {
          const pairs = await times(10, async () => {
            const c = await courier(ctx);
            const d = await create(ctx);
            if (action === 'pick-up') await take(ctx, c, d);
            return { c, d };
          });
          const out = await Promise.all(pairs.map(async ({ c, d }, i) => {
            const go = [() => cancel(ctx, d), () => tap(ctx, c, d, action)];
            if (i % 2) { const [t, x] = await Promise.all([go[1](), go[0]()]); return [x, t]; }
            return Promise.all([go[0](), go[1]()]);
          }));
          const did = `The admin cancels a delivery at the same moment that the courier sends ${action}`;
          for (let i = 0; i < pairs.length; i++) {
            const [x, t] = out[i];
            const told = `cancel answered ${x.status} and ${action} answered ${t.status}`;
            for (const r of [x, t]) if (r.status !== 200) refuses(r, did);
            if (x.status !== 200 && t.status !== 200) bad(did, 'at least one of the two works', told);
            if (action === 'pick-up' && x.status === 200 && t.status === 200) bad(did, 'only one of the two works: a cancelled one cannot be picked up and a picked_up one cannot be cancelled', told, 'the office tells the shop that nobody comes while the courier leaves with the parcel.');
            const final = await read(ctx, pairs[i].d);
            same(final.status, x.status === 200 ? 'cancelled' : action === 'take' ? 'taken' : 'picked_up', `${did}; ${told}; then GET /deliveries/{id}`, 'status', 'the last write erased the other one. Make every change of status conditional on the status it starts from.');
            await accountIs(ctx, pairs[i].c, { in_hand: x.status === 200 ? 0 : 1 }, `${did}; ${told}`);
          }
        }
      }
    },
  },
  // Accepts a refusal or the stored result for the losers. A service that fails has a cash account that depends on luck.
  {
    id: 'C14', name: 'Two contradictory finishes at the same time leave one result, and the account agrees with it',
    fn: async (ctx) => {
      for (let round = 0; round < 3; round++) {
        const jobs = await times(10, async () => { const c = await courier(ctx); return { c, d: await inBag(ctx, c, { cash_minor: 907 }) }; });
        const ats = [`${dayAgo(3)}T10:00:00Z`, `${dayAgo(3)}T10:05:00Z`];
        const out = await Promise.all(jobs.map(({ c, d }, i) => Promise.all(['delivered', 'failed', 'delivered', 'failed'].map((_, k) => {
          const good = (k + i) % 2;
          return tap(ctx, c, d, 'finish', { result: good ? 'delivered' : 'failed', at: ats[good] });
        }))));
        for (let i = 0; i < jobs.length; i++) {
          const did = 'The same delivery is finished as delivered and as failed at the same time';
          const final = await read(ctx, jobs[i].d);
          if (!out[i].some((r) => r.status === 200)) bad(did, 'one of them works', out[i].map((r) => r.status).join(', '));
          for (const r of out[i]) {
            if (r.status !== 200) { refuses(r, did); continue; }
            const x = delivery(r, 200, did);
            for (const f of ['status', 'finished_at', 'fee_minor']) if (x[f] !== final[f]) bad(did, `every HTTP 200 shows the result that stays (${f} = ${show(final[f])})`, `one answered ${f} = ${show(x[f])}`, 'the second finish overwrote the first after the courier was told that it was done.');
          }
          await accountIs(ctx, jobs[i].c, { in_hand: 0, cash_held_minor: final.status === 'delivered' ? 907 : 0, fees_due_minor: final.status === 'delivered' ? 400 : 200 }, `${did}, it stays as ${final.status}`, 'cash or fees were counted twice, or for the result that lost.');
        }
      }
    },
  },
  // Accepts a refusal or the stored delivery for a repeated tap. A service that fails counts cash twice or rewrites the past.
  {
    id: 'C15', name: 'Repeated taps of a courier change nothing the second time',
    fn: async (ctx) => {
      const c = await courier(ctx);
      const d = await create(ctx, { cash_minor: 1321 });
      const why = 'phones with bad coverage repeat requests, and a courier cannot change a result that is already in the accounts.';
      const at = `${dayAgo(6)}T10:00:00Z`;
      const day = dayAgo(6);
      const start = await report(ctx, day);
      const again = async (did, action, body, expected) => {
        const before = await read(ctx, d);
        const r = await tap(ctx, c, d, action, body);
        if (r.status !== 200) refuses(r, did, why);
        else same(delivery(r, 200, did).status, before.status, `${did}: the answer`, 'status (as it was)', why);
        const now = await read(ctx, d);
        for (const f of ['status', 'courier_id', 'finished_at', 'fee_minor']) same(now[f], before[f], `${did}, then GET /deliveries/{id}`, `${f} (as it was)`, why);
        await accountIs(ctx, c, expected, did, why);
      };
      const hand = { in_hand: 1, cash_held_minor: 0, fees_due_minor: 0 };
      await take(ctx, c, d);
      await again('A courier repeats take on a delivery they already have', 'take', undefined, hand);
      await pickUp(ctx, c, d);
      await again('A courier repeats pick-up', 'pick-up', undefined, hand);
      await again('A courier repeats take after picking it up', 'take', undefined, hand);
      await finish(ctx, c, d, 'delivered', at);
      const done = { in_hand: 0, cash_held_minor: 1321, fees_due_minor: 400 };
      await again('A courier repeats the same finish', 'finish', { result: 'delivered', at }, done);
      await again('A courier finishes a delivered one again, now as failed', 'finish', { result: 'failed', at }, done);
      await again('A courier finishes a delivered one again with another "at"', 'finish', { result: 'delivered', at: `${dayAgo(5)}T10:00:00Z` }, done);
      await settles(ctx, c, 1321, { deliveries: 1, expected_minor: 1321 }, 'After all those repeated taps', why);
      await again('A courier repeats the finish after the settlement', 'finish', { result: 'failed', at }, { in_hand: 0, cash_held_minor: 0, fees_due_minor: 0 });
      grew(start, await report(ctx, day), { delivered: 1, late: 0, failed: 0, cash_minor: 1321, fees_minor: 400 }, 'One delivery finished once and tapped many times', why);
    },
  },
  // Accepts 200 or 201 for a repeat, the first answer or the current delivery, and for another body a refusal or the
  // first delivery. A service that fails sends two couriers for one parcel.
  {
    id: 'C16', name: 'POST /deliveries repeated with the same Idempotency-Key creates one delivery',
    fn: async (ctx) => {
      const c = await courier(ctx);
      const key = newKey(ctx);
      const body = bodyOf(ctx, { cash_minor: 1031 });
      const first = delivery(await postDelivery(ctx, body, key), 201, 'POST /deliveries');
      const why = 'the back office sends the key so that it can repeat a request whose answer was lost without creating a second delivery.';
      const mine = async () => (await openList(ctx)).filter((d) => d.address === body.address).length;
      const repeat = async (did) => {
        const r = await postDelivery(ctx, body, key);
        if (!fine(r)) bad(did, 'the first delivery again, with HTTP 201 or 200', answer(r), why);
        same(String(r.json?.id), String(first.id), did, 'id (of the first one)', why);
      };
      await repeat('POST /deliveries repeated with the same key and body');
      same(await mine(), 1, 'After the repeat, GET /deliveries/open', 'number of deliveries with that address', why);
      const r = await postDelivery(ctx, { ...body, cash_minor: 2039 }, key);
      const did = 'POST /deliveries with a key already used and another cash_minor';
      if (!refused(r) && !(fine(r) && String(r.json?.id) === String(first.id))) bad(did, 'a 4xx, or the first delivery', answer(r), 'one key stands for one operation.');
      same(await mine(), 1, `${did}, then GET /deliveries/open`, 'number of deliveries with that address', why);
      same((await read(ctx, first)).cash_minor, 1031, `${did}, then GET /deliveries/{id} of the first`, 'cash_minor', 'a repeat must not rewrite the first delivery.');
      await take(ctx, c, first);
      await repeat('POST /deliveries repeated with the same key when a courier already has the delivery');
      same(await mine(), 0, 'After that repeat, GET /deliveries/open', 'number of open deliveries with that address', why);
      const second = delivery(await postDelivery(ctx, body), 201, 'POST /deliveries with the same body and a new key');
      if (String(second.id) === String(first.id)) bad('POST /deliveries with the same body and a new key', 'a new delivery', 'the first one', 'two parcels for the same address and time are normal: only the key tells a repeat.');
    },
  },
  // Accepts a 4xx (for example 409, in progress) for some of the repeats. A service that fails creates duplicates.
  {
    id: 'C17', name: 'POST /deliveries sent several times at once with the same Idempotency-Key creates one delivery',
    fn: async (ctx) => {
      const did = 'The same POST /deliveries, with the same key, sent 5 times at the same time';
      for (let round = 0; round < 3; round++) {
        const jobs = Array.from({ length: 6 }, () => ({ key: newKey(ctx), body: bodyOf(ctx) }));
        const out = await Promise.all(jobs.map((j) => times(5, () => postDelivery(ctx, j.body, j.key))));
        const list = await openList(ctx);
        out.forEach((rs, i) => {
          const good = rs.filter(fine);
          for (const r of rs) if (!fine(r)) refuses(r, did, 'the loser of the race for the key must get the first delivery or a 4xx, not an internal error.');
          const ids = new Set(good.map((r) => String(r.json?.id)));
          if (ids.size !== 1) bad(did, 'one delivery id in all the answers that work', `${ids.size} different ids`, 'a double click sends two couriers. Let a unique constraint on the key decide who creates it.');
          same(list.filter((d) => d.address === jobs[i].body.address).length, 1, `${did}, then GET /deliveries/open`, 'number of deliveries with that address');
        });
      }
    },
  },
  // Accepts 200 or 201 for a repeat; with another body or another courier, a refusal is fine too.
  // A service that fails closes cash that nobody counted.
  {
    id: 'C18', name: 'A settlement repeated with the same Idempotency-Key returns the first one and settles nothing new',
    fn: async (ctx) => {
      const c = await courier(ctx);
      await ended(ctx, c, { cash_minor: 2111 });
      const key = newKey(ctx);
      const first = settlement(await postSettlement(ctx, c, 2111, key), 'POST /couriers/{id}/settlements');
      const why = 'the back office repeats a settlement when the answer was lost.';
      const repeat = async (did) => {
        const r = await postSettlement(ctx, c, 2111, key);
        if (!fine(r)) bad(did, 'the first settlement again, with HTTP 201 or 200', answer(r), why);
        const s = settlement(r, did, why, r.status);
        same(String(s.id), String(first.id), did, 'id (of the first one)', why);
        for (const f of SETTLED) same(s[f], first[f], did, `${f} (of the first one)`, why);
      };
      await repeat('The same settlement repeated with the same key');
      await ended(ctx, c, { cash_minor: 709 });
      const held = { cash_held_minor: 709, fees_due_minor: 400 };
      const lost = 'the 7.09 euros that nobody has counted must stay in the account.';
      await repeat('The same settlement repeated with the same key after the courier finished another delivery');
      await accountIs(ctx, c, held, 'After that repeat', lost);
      const did = 'A settlement with a key already used and another counted_minor';
      const r = await postSettlement(ctx, c, 709, key);
      if (!refused(r) && !(fine(r) && String(r.json?.id) === String(first.id))) bad(did, 'a 4xx, or the first settlement', answer(r), 'one key stands for one operation.');
      await accountIs(ctx, c, held, did, lost);

      const other = await courier(ctx);
      await ended(ctx, other, { cash_minor: 353 });
      const o = await postSettlement(ctx, other, 353, key);
      const didOther = 'A settlement of another courier with a key already used for the first courier';
      if (fine(o)) {
        if (String(o.json?.id) === String(first.id)) bad(didOther, 'a 4xx, or a settlement of that other courier', `the settlement of the first courier: ${show(o.text)}`, 'the office believes that the second courier is settled, with the figures of somebody else.');
        same(o.json?.expected_minor, 353, didOther, 'expected_minor');
      } else refuses(o, didOther);
      await accountIs(ctx, other, { cash_held_minor: fine(o) ? 0 : 353 }, `${didOther} answered ${o.status}`);
      await settles(ctx, c, 709, { deliveries: 1, expected_minor: 709 }, 'With a new key');
    },
  },
  // Accepts a 4xx for the losers. A service that fails pays the same fees twice.
  {
    id: 'C19', name: 'Settlements of one courier at the same time cover each delivery once',
    fn: async (ctx) => {
      for (const sameKey of [false, true]) {
        for (let round = 0; round < 3; round++) {
          const cs = await times(6, async () => { const c = await courier(ctx); await ended(ctx, c, { cash_minor: 509 }); await ended(ctx, c, { cash_minor: 67 }, 'failed'); return c; });
          const out = await Promise.all(cs.map((c) => { const key = newKey(ctx); return times(5, () => postSettlement(ctx, c, 509, sameKey ? key : newKey(ctx))); }));
          const did = `5 settlements of the same courier at the same time, ${sameKey ? 'all with the same Idempotency-Key' : 'each with its own Idempotency-Key'}`;
          for (let i = 0; i < cs.length; i++) {
            const made = new Map();
            for (const r of out[i]) {
              if (!fine(r)) { refuses(r, did); continue; }
              const s = settlement(r, did, '', r.status);
              made.set(String(s.id), s);
            }
            if (made.size !== 1) bad(did, 'exactly one settlement', `${made.size} different ones`, 'the courier is paid twice for the same deliveries. Lock the courier, or mark the deliveries and add up only the ones you marked.');
            const [s] = made.values();
            for (const [f, v] of Object.entries({ deliveries: 2, expected_minor: 509, fees_minor: 400 + 200 })) same(s[f], v, did, f);
            await accountIs(ctx, cs[i], { cash_held_minor: 0, fees_due_minor: 0 }, did);
          }
        }
      }
    },
  },
  // Accepts any 4xx. A service that fails with a 5xx fills the alarms and makes clients repeat for ever.
  {
    id: 'C20', name: 'Unknown and malformed ids and malformed JSON get a 4xx, never an internal error',
    fn: async (ctx) => {
      const c = await courier(ctx);
      const end = { result: 'delivered', at: `${dayAgo(2)}T10:00:00Z` };
      for (const x of ['999999999', '99999999999999999999999999', '-1', '1.5', 'nobody', '00000000-0000-4000-8000-000000000000', "1'--"].map(encodeURIComponent)) {
        const calls = [
          ['GET', `/deliveries/${x}`, ctx.adminKey], ['POST', `/deliveries/${x}/take`, c.key], ['POST', `/deliveries/${x}/pick-up`, c.key], ['POST', `/deliveries/${x}/finish`, c.key, end],
          ['POST', `/deliveries/${x}/cancel`, ctx.adminKey], ['GET', `/couriers/${x}/account`, ctx.adminKey], ['POST', `/couriers/${x}/settlements`, ctx.adminKey, { counted_minor: 100 }],
        ];
        for (const [method, path, key, body] of calls) refuses(await ctx.req(method, path, { key, body, headers: { 'Idempotency-Key': newKey(ctx) } }), `${method} ${path}, an id that does not exist`, 'an id that does not fit the column type must not reach the database as it is.');
      }
      const d = await inBag(ctx, c, { cash_minor: 100 });
      const paths = [['/couriers', ctx.adminKey], ['/deliveries', ctx.adminKey], [`/deliveries/${id(d.id)}/finish`, c.key], [`/couriers/${id(c.id)}/settlements`, ctx.adminKey]];
      for (const [path, key] of paths) for (const raw of ['{"address": "x", ', 'null', '[]', '"text"', '']) {
        refuses(await ctx.req('POST', path, { key, raw, headers: { 'Idempotency-Key': newKey(ctx) } }), `POST ${path} with the body ${raw || '(empty)'}`, 'the body is not a JSON object with the fields that are needed.');
      }
      same((await read(ctx, d)).status, 'picked_up', 'After those bodies were refused, GET /deliveries/{id}', 'status');
    },
  },
  // Accepts any order between a finish and the settlement. A service that fails loses cash without a trace.
  {
    id: 'C21', name: 'Deliveries finished during a settlement are in that settlement or in the next, never lost',
    fn: async (ctx) => {
      for (let round = 0; round < 4; round++) {
        const jobs = await times(8, async () => {
          const c = await courier(ctx);
          await ended(ctx, c, { cash_minor: 1013 });
          return { c, bag: [await inBag(ctx, c, { cash_minor: 211 }), await inBag(ctx, c, { cash_minor: 37 }), await inBag(ctx, c, { cash_minor: 5 })] };
        });
        const did = 'A courier finishes 3 deliveries at the same time as the office settles with them';
        const at = `${dayAgo(3)}T15:00:00Z`;
        const first = await Promise.all(jobs.map(async ({ c, bag }, i) => {
          const calls = bag.map((d) => () => finish(ctx, c, d, 'delivered', at, did));
          calls.splice(i % 4, 0, () => postSettlement(ctx, c, 1013));
          return (await Promise.all(calls.map((f) => f())))[i % 4];
        }));
        for (let i = 0; i < jobs.length; i++) {
          const s = settlement(first[i], did);
          const now = await account(ctx, jobs[i].c);
          const why = 'the settlement marked as settled a delivery that it did not add up, or the reverse. Add up exactly the rows that you mark, in one transaction.';
          same(s.expected_minor + now.cash_held_minor, 1266, did, 'expected_minor of the settlement plus cash_held_minor left', why);
          same(s.fees_minor + now.fees_due_minor, 4 * 400, did, 'fees_minor of the settlement plus fees_due_minor left', why);
          const left = 4 - s.deliveries;
          if (left > 0) await settles(ctx, jobs[i].c, now.cash_held_minor, { deliveries: left, expected_minor: now.cash_held_minor, difference_minor: 0 }, `${did}, and the first settlement covered ${s.deliveries} of 4. Then`, why);
        }
      }
    },
  },
  // Accepts 401, 403 or 404. Whether a courier can read a delivery of another is left open by the brief: not checked.
  {
    id: 'C22', name: 'A courier cannot act on the deliveries of another or read their account',
    fn: async (ctx) => {
      const [a, b] = [await courier(ctx), await courier(ctx)];
      const end = { result: 'delivered', at: `${dayAgo(2)}T10:00:00Z` };
      const d = await create(ctx, { cash_minor: 5039 });
      const no = async (action, status, body) => {
        const did = `Courier B sends ${action} on a delivery that courier A has with status ${status}`;
        refuses(await tap(ctx, b, d, action, body), did, 'only the courier who carries the parcel answers for it and for its cash.');
        const now = await read(ctx, d);
        same(now.status, status, `${did}, then GET /deliveries/{id}`, 'status');
        same(String(now.courier_id), String(a.id), `${did}, then GET /deliveries/{id}`, 'courier_id');
      };
      await take(ctx, a, d);
      await no('take', 'taken');
      await no('pick-up', 'taken');
      await pickUp(ctx, a, d);
      await no('take', 'picked_up');
      await no('finish', 'picked_up', end);
      await finish(ctx, a, d, 'delivered', end.at);
      await no('finish', 'delivered', { ...end, result: 'failed' });
      refuses(await ctx.req('GET', `/couriers/${id(a.id)}/account`, { key: b.key }), 'Courier B reads GET /couriers/{id}/account of courier A', 'how much cash a colleague carries is not for the others to know.');
      await accountIs(ctx, b, { in_hand: 0, cash_held_minor: 0, fees_due_minor: 0 }, 'Courier B, who did nothing');
    },
  },
  // Accepts any 4xx. A service that fails lets anybody cancel deliveries or clear their own debt.
  {
    id: 'C23', name: 'Calls without a key, with a wrong key or with the key of the wrong role are refused',
    fn: async (ctx) => {
      const c = await courier(ctx);
      await ended(ctx, c, { cash_minor: 4021 });
      const open = await create(ctx);
      const bag = await inBag(ctx, c);
      const day = dayAgo(3);
      const end = { result: 'delivered', at: `${day}T10:00:00Z` };
      const admin = [
        ['POST', '/couriers', { name: `${ctx.prefix} intruder`, phone: '+34600000000' }], ['POST', '/deliveries', bodyOf(ctx)], ['POST', `/deliveries/${id(open.id)}/cancel`],
        ['POST', `/couriers/${id(c.id)}/settlements`, { counted_minor: 0 }], ['GET', `/reports/day?date=${day}`],
      ];
      const courierOnly = [['POST', `/deliveries/${id(open.id)}/take`], ['POST', `/deliveries/${id(bag.id)}/pick-up`], ['POST', `/deliveries/${id(bag.id)}/finish`, end]];
      const both = [['GET', '/deliveries/open'], ['GET', `/deliveries/${id(open.id)}`], ['GET', `/couriers/${id(c.id)}/account`]];
      const before = (await openList(ctx)).length;
      const all = [...admin, ...courierOnly, ...both];
      for (const [who, headers, calls] of [
        ['no key', {}, all], ['a key that does not exist', { Authorization: 'Bearer nobody-has-this-key' }, all], ['an empty key', { Authorization: 'Bearer ' }, all],
        ['the key of a courier', { Authorization: `Bearer ${c.key}` }, admin], ['the admin key, which is no courier', { Authorization: `Bearer ${ctx.adminKey}` }, courierOnly],
      ]) for (const [method, path, body] of calls) {
        refuses(await ctx.req(method, path, { body, headers: { ...headers, 'Idempotency-Key': newKey(ctx) } }), `${method} ${path} with ${who}`, 'the table of the brief says who can use each endpoint.');
      }
      const did = 'After all those refusals';
      same((await openList(ctx)).length, before, `${did}, GET /deliveries/open`, 'number of open deliveries');
      same((await read(ctx, bag)).status, 'picked_up', `${did}, GET /deliveries/{id} of the one in the bag`, 'status');
      await accountIs(ctx, c, { in_hand: 1, cash_held_minor: 4021 }, did);
    },
  },
  // Accepts any 4xx. A service that fails stores data that later breaks a fee, a report or a round.
  {
    id: 'C24', name: 'Invalid data for a new delivery or courier is refused and nothing is stored',
    fn: async (ctx) => {
      const before = new Set((await openList(ctx)).map((d) => String(d.id)));
      const wrong = {
        address: [undefined, null, '', 42, { street: 'x' }],
        distance_m: [undefined, null, '4200', 4200.5, -1, true, 1e300],
        cash_minor: [undefined, null, '2500', 10.5, -1, false, 1e300],
        deliver_by: [undefined, null, '', 'tomorrow', 1900000000, '2031-02-30T10:00:00Z', '2031-13-01T10:00:00Z', '2031-05-10T25:00:00Z'],
      };
      for (const [f, values] of Object.entries(wrong)) for (const v of values) {
        refuses(await postDelivery(ctx, bodyOf(ctx, { [f]: v })), `POST /deliveries ${v === undefined ? `without ${f}` : `with ${f} = ${JSON.stringify(v)}`}`,
          f === 'deliver_by' ? 'some date libraries turn 30 February into 2 March without a warning.' : 'whole numbers from 0 up, real text and real times are the only good values.');
      }
      const left = (await openList(ctx)).filter((d) => !before.has(String(d.id)));
      if (left.length) bad('After those refusals, GET /deliveries/open', 'nothing new', show(left));
      for (const body of [{ phone: '+34600000001' }, { name: '', phone: '+34600000001' }, { name: 7, phone: '+34600000001' }, { name: null, phone: '+34600000001' }, { name: 'Ana' }, { name: 'Ana', phone: null }, { name: 'Ana', phone: { a: 1 } }]) {
        refuses(await ctx.req('POST', '/couriers', { key: ctx.adminKey, body }), `POST /couriers with ${JSON.stringify(body)}`, 'a courier needs a name and a phone, both as text.');
      }
    },
  },
  // Accepts any 4xx. A service that fails loses the real time of a delivery or closes a settlement with a wrong count.
  {
    id: 'C25', name: 'Invalid data to finish, settle or read a report is refused and changes nothing',
    fn: async (ctx) => {
      const c = await courier(ctx);
      const d = await inBag(ctx, c, { cash_minor: 619 });
      const at = `${dayAgo(2)}T10:00:00Z`;
      for (const body of [
        { at }, { result: null, at }, { result: '', at }, { result: 'lost', at }, { result: 'cancelled', at }, { result: 'open', at }, { result: true, at },
        { result: 'delivered' }, { result: 'delivered', at: null }, { result: 'delivered', at: '' }, { result: 'delivered', at: 'yesterday' }, { result: 'delivered', at: 1700000000 },
        { result: 'delivered', at: '2026-02-30T10:00:00Z' }, { result: 'delivered', at: '2025-13-01T10:00:00Z' }, { result: 'failed', at: '2025-05-10T10:61:00Z' },
      ]) {
        const did = `POST /deliveries/{id}/finish with ${JSON.stringify(body)}`;
        refuses(await tap(ctx, c, d, 'finish', body), did, 'the result is delivered or failed, and "at" is needed for the fee and the report.');
        same((await read(ctx, d)).status, 'picked_up', `${did} was refused, then GET /deliveries/{id}`, 'status');
      }
      await finish(ctx, c, d, 'delivered', at, 'After those refusals, the courier finishes it with good data');
      for (const counted_minor of [undefined, null, '619', 619.5, -1, true, 1e300]) {
        const did = `POST /couriers/{id}/settlements ${counted_minor === undefined ? 'without counted_minor' : `with counted_minor = ${JSON.stringify(counted_minor)}`}`;
        refuses(await postSettlement(ctx, c, counted_minor), did, 'the count is a whole number of cents from 0 up.');
        await accountIs(ctx, c, { cash_held_minor: 619, fees_due_minor: 400 }, `${did} was refused`, 'a refused settlement must not mark deliveries as settled.');
      }
      await settles(ctx, c, 619, { deliveries: 1, expected_minor: 619 }, 'After those refusals');
      for (const q of ['', '?date=', '?date=today', '?date=2026-02-30', '?date=2026-13-01']) refuses(await ctx.req('GET', `/reports/day${q}`, { key: ctx.adminKey }), `GET /reports/day${q}`, 'a report of a day that does not exist must not look like a day without work.');
    },
  },
  // Accepts a 4xx when the big value arrives, or exact figures from there on. A service that fails takes an order and
  // breaks when the courier is at the door.
  {
    id: 'C26', name: 'Very big numbers and very long or strange text are refused or kept exactly, never a 5xx',
    fn: async (ctx) => {
      const at = `${dayAgo(11)}T10:00:00Z`;
      const why = 'accept only what you can carry to the end: check the limits when it arrives, or use wide columns.';
      for (const [cash_minor, distance_m] of [[2000000000, 1040], [3000000000, 1040], [0, 2147483647], [0, 3000000000], [4000000000000, 1040], [0, 4000000000000]]) {
        const c = await courier(ctx);
        const before = await report(ctx, dayAgo(11));
        const bag = [];
        for (let i = 0; i < 2; i++) {
          const did = `POST /deliveries with cash_minor ${cash_minor} and distance_m ${distance_m}`;
          const r = await postDelivery(ctx, bodyOf(ctx, { cash_minor, distance_m }));
          if (refused(r)) break;
          const d = delivery(r, 201, did, why);
          same(d.cash_minor, cash_minor, did, 'cash_minor', why);
          same(d.distance_m, distance_m, did, 'distance_m', why);
          bag.push(d);
        }
        if (!bag.length) continue;
        const n = bag.length;
        const what = `${n} accepted with cash_minor ${cash_minor} and distance_m ${distance_m}`;
        for (const d of bag) { await take(ctx, c, d); await pickUp(ctx, c, d); }
        for (const d of bag) {
          const did = `${what}: finishing one`;
          const x = await finish(ctx, c, d, 'delivered', at, did);
          same(x.fee_minor, euros(distance_m), did, 'fee_minor', why);
        }
        await accountIs(ctx, c, { cash_held_minor: n * cash_minor }, what, why);
        await settles(ctx, c, 0, { deliveries: n, expected_minor: n * cash_minor, difference_minor: 0 - n * cash_minor }, what, why);
        grew(before, await report(ctx, dayAgo(11)), { delivered: n, late: 0, failed: 0, cash_minor: n * cash_minor, fees_minor: n * euros(distance_m) }, `${what}: report of that day`, why);
      }
      const c = await courier(ctx);
      await ended(ctx, c, { cash_minor: 107 });
      const didBig = 'POST /couriers/{id}/settlements with counted_minor 3000000000';
      const big = await postSettlement(ctx, c, 3000000000);
      if (!refused(big)) same(settlement(big, didBig, why).difference_minor, 2999999893, didBig, 'difference_minor', why);
      await accountIs(ctx, c, { cash_held_minor: refused(big) ? 107 : 0 }, `${didBig} answered ${big.status}`);
      for (const [what, address] of [['20,000 characters', `${ctx.prefix} ${'x'.repeat(20000)}`], ['a NUL character', `${ctx.prefix} a\u0000b`], ['an emoji and a line break', `${ctx.prefix} \u{1F4E6}\nsecond floor`]]) {
        const did = `POST /deliveries with an address with ${what}`;
        const r = await postDelivery(ctx, bodyOf(ctx, { address }));
        if (refused(r)) continue;
        const d = await read(ctx, delivery(r, 201, did, 'PostgreSQL cannot store a NUL in text, and a column with a limit fails instead of cutting.'));
        if (!address.includes('\u0000')) same(d.address, address, `${did} was accepted, then GET /deliveries/{id}`, 'address', 'the courier needs the whole address.');
      }
    },
  },
  // "All the deliveries with status open". A service that fails hides parcels that nobody will ever take.
  {
    id: 'C27', name: 'The open list shows all of them on a busy day, with no hidden limit',
    fn: async (ctx) => {
      const made = [];
      for (let i = 0; i < 8; i++) made.push(...await times(15, (k) => create(ctx, { deliver_by: `2031-01-${String(1 + ((i * 7 + k * 5) % 28)).padStart(2, '0')}T${String(8 + k % 12).padStart(2, '0')}:00:00Z` })));
      const list = await openList(ctx);
      const ids = new Set(list.map((d) => String(d.id)));
      same(ids.size, list.length, 'GET /deliveries/open with more than 120 open', 'number of different ids', 'the list repeats deliveries.');
      const missing = made.filter((d) => !ids.has(String(d.id)));
      if (missing.length) bad(`${made.length} open deliveries are created, then GET /deliveries/open`, 'all of them in the list', `${missing.length} are missing and the list has ${list.length}`, 'the brief asks for all of them: a page size that nobody is told about hides parcels.');
      const i = list.findIndex((d, k) => k && Date.parse(d.deliver_by) < Date.parse(list[k - 1].deliver_by));
      if (i > 0) bad('GET /deliveries/open with more than 120 open', 'earliest deliver_by first', `${list[i].deliver_by} after ${list[i - 1].deliver_by}`);
      // Leave the list short again for whoever uses this database next.
      for (let k = 0; k < made.length; k += 20) await Promise.all(made.slice(k, k + 20).map((d) => cancel(ctx, d)));
    },
  },
  // Demands only that everything is answered within the 20 s of a request and that the accounts add up.
  {
    id: 'C28', name: 'A burst of 40 requests at once is served, and accounts, settlements and report add up after it',
    fn: async (ctx) => {
      const day = dayAgo(13);
      const before = await report(ctx, day);
      const cs = await times(13, () => courier(ctx));
      const why = 'a pool of connections that runs dry, or a transaction that waits for a second connection, stops the whole service at the end of the shift.';
      // 13 couriers with 3 deliveries each end their round at the same time: 39 requests in flight, and one report more.
      const jobs = await times(39, async (i) => ({ c: cs[i % 13], d: await create(ctx, { cash_minor: 109 + i, distance_m: 2900 + 100 * i, deliver_by: `${day}T12:00:00Z` }), i }));
      const total = { delivered: 0, late: 0, failed: 0, cash_minor: 0, fees_minor: 0 };
      const sums = new Map(cs.map((c) => [c, { deliveries: 0, expected_minor: 0, fees_minor: 0 }]));
      const did = 'In a burst of 40 requests at the same time';
      await Promise.all([ctx.req('GET', '/deliveries/open', { key: ctx.adminKey }).then((r) => works(r, 200, `${did}, GET /deliveries/open`, why)), ...jobs.map(async ({ c, d, i }) => {
        const steps = [['take'], ['pick-up'], ['finish', { result: i % 5 === 0 ? 'failed' : 'delivered', at: `${day}T${i % 3 === 0 ? 13 : 11}:00:00Z` }]];
        let x;
        for (const [action, body] of steps) x = delivery(await tap(ctx, c, d, action, body), 200, `${did}, a courier with fewer than 3 in hand sends ${action} on their delivery`, why);
        const failed = i % 5 === 0;
        const late = !failed && i % 3 === 0;
        const fee = failed ? 200 : euros(2900 + 100 * i) / (late ? 2 : 1);
        same(x.fee_minor, fee, `${did}, a delivery of ${2900 + 100 * i} m finished as ${x.status}${late ? ', late' : ''}`, 'fee_minor');
        const s = sums.get(c);
        s.deliveries++; s.fees_minor += fee; total.fees_minor += fee; total[failed ? 'failed' : 'delivered']++;
        if (late) total.late++;
        if (!failed) { s.expected_minor += 109 + i; total.cash_minor += 109 + i; }
      })]);
      const mixed = await times(40, (i) => (i < 13 ? postSettlement(ctx, cs[i], 0) : i % 2 ? ctx.req('GET', `/reports/day?date=${day}`, { key: ctx.adminKey }) : ctx.req('GET', `/couriers/${id(cs[i % 13].id)}/account`, { key: cs[i % 13].key })));
      mixed.forEach((r, i) => works(r, i < 13 ? 201 : 200, `${did} (settlements, reports and accounts), ${i < 13 ? 'a settlement' : 'a read'}`, why));
      for (let i = 0; i < 13; i++) for (const [f, v] of Object.entries(sums.get(cs[i]))) same(mixed[i].json[f], v, 'The settlement of each courier after the burst', f, 'the settlement must be the sum of what the courier finished.');
      grew(before, await report(ctx, day), total, 'The report of the day after the burst', 'what was settled and what the report says must be the same money.');
    },
  },
];
