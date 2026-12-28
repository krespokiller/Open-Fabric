// The second exam of the buildings: what no brief says and any sound service does. Black-box HTTP tests that look at the state
// at the end, read by the API. Where the brief leaves freedom every sound answer is accepted. Each test makes its own data.
import { randomInt, randomBytes, randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const SEC = 1000, DAY = 86400000;
const dayFrom = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const yesterday = () => dayFrom(-1);
const year = () => Number(dayFrom(0).slice(0, 4));
const stamp = (ms) => new Date(ms).toISOString().slice(0, 19) + 'Z';
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const word = () => randomBytes(5).toString('hex');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const later = (ms, act) => wait(ms).then(act);
const sum = (all, field) => all.reduce((s, x) => s + x[field], 0);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const works = (res, status, what) => { if (![status].flat().includes(res.status)) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 200)}`); return res.json; };
const good = (res) => res.status === 200 || res.status === 201;
// Of several calls at the same moment some can be refused, also with a "busy, try again" (503). No other failure is sound.
const calm = (all, what) => { for (const r of all) ok(good(r) || (r.status >= 400 && r.status < 500) || r.status === 503, `${what}: got ${r.status}`); return all.filter(good).map((r) => r.json); };

// ---- Calls
const call = (ctx, method, path, options) => ctx.req(method, path, { timeoutMs: 30 * SEC, ...options });
const office = (ctx, method, path, body, headers) => call(ctx, method, path, { key: ctx.adminKey, body, headers });
async function person(ctx, role, name = `${ctx.prefix} ${word()}`) {
  const p = works(await office(ctx, 'POST', '/people', { name, role }), 201, 'POST /people');
  ok(p?.id !== undefined && p.id !== null && typeof p.api_key === 'string' && p.api_key, 'POST /people: id and api_key are needed');
  return { id: p.id, key: p.api_key, name: p.name };
}
const owner = (ctx, name) => person(ctx, 'owner', name);
const tenant = (ctx, name) => person(ctx, 'tenant', name);
// Flats are [share, owner, tenant].
const flatsBody = (flats) => flats.map(([share, o, t], i) => ({ name: `${i + 1}A`, share, owner_id: o.id, tenant_id: t?.id ?? null }));
const tryBuilding = (ctx, flats, more = {}) => office(ctx, 'POST', '/buildings', { name: `Block ${word()}`, flats: flatsBody(flats), ...more });
async function building(ctx, ...flats) {
  const b = works(await tryBuilding(ctx, flats), 201, 'POST /buildings');
  return { id: b.id, flats: flats.map((_, i) => b.flats.find((f) => f.name === `${i + 1}A`)) };
}
async function home(ctx, o, t) { const b = await building(ctx, [1000, o ?? await owner(ctx), t]); return { ...b, flat: b.flats[0] }; }
const put = (ctx, flat, o, t) => office(ctx, 'PUT', `/flats/${flat.id}`, { owner_id: o.id, tenant_id: t?.id ?? null });
const tryBudget = (ctx, b, y, total) => office(ctx, 'POST', `/buildings/${b.id}/budgets`, { year: y, total_minor: total });
const budget = async (ctx, b, y, total) => works(await tryBudget(ctx, b, y, total), 201, 'POST budget');
async function account(ctx, flat, key = ctx.adminKey) {
  const a = works(await call(ctx, 'GET', `/flats/${flat.id}/account`, { key }), 200, 'GET account');
  ok(isInt(a?.owed_minor) && isInt(a.credit_minor) && Array.isArray(a.fees), 'the account has owed_minor, credit_minor and fees');
  return a;
}
// All the money of a flat that the account shows.
const money = async (ctx, flat) => { const a = await account(ctx, flat); return sum(a.fees, 'paid_minor') + a.credit_minor; };
const tryPay = (ctx, flat, amount, { date = yesterday(), idem = randomUUID(), more = {}, key = ctx.adminKey } = {}) =>
  call(ctx, 'POST', `/flats/${flat.id}/payments`, { key, body: { amount_minor: amount, date, ...more }, headers: { 'Idempotency-Key': idem } });
const pay = async (ctx, flat, amount, options) => works(await tryPay(ctx, flat, amount, options), [200, 201], 'POST payment');
const cancel = (ctx, p, key = ctx.adminKey) => call(ctx, 'POST', `/payments/${p.id}/cancel`, { key });
const tryAsk = (ctx, who, flat, place = 'flat', more = {}) => call(ctx, 'POST', '/repairs', { key: who.key, body: { flat_id: flat.id, place, text: `Leak ${word()}`, ...more } });
const ask = async (ctx, who, flat, place) => works(await tryAsk(ctx, who, flat, place), 201, 'POST /repairs');
const move = (ctx, r, status, { key = ctx.adminKey, cost = 5000, note = 'Seen' } = {}) =>
  call(ctx, 'POST', `/repairs/${r.id}/status`, { key, body: { status, ...(status === 'done' ? { cost_minor: cost } : {}), ...(status === 'cancelled' ? {} : { note }) } });
async function repairs(ctx, key = ctx.adminKey) {
  const all = works(await call(ctx, 'GET', '/repairs', { key }), 200, 'GET /repairs')?.repairs;
  ok(Array.isArray(all), '"repairs" has to be a list');
  return all;
}
const seeRepair = async (ctx, r) => (await repairs(ctx)).find((x) => sameId(x.id, r.id));
const waiting = async (ctx, who) => (await repairs(ctx)).filter((r) => sameId(r.person_id, who.id) && r.status === 'asked');
const tryVote = (ctx, b, closes = stamp(Date.now() + 5 * DAY), question = `Paint? ${word()}`) => office(ctx, 'POST', `/buildings/${b.id}/votes`, { question, closes_at: closes });
const vote = async (ctx, b, closes) => works(await tryVote(ctx, b, closes), 201, 'POST vote');
const ballot = (ctx, v, who, choice, more = {}) => call(ctx, 'POST', `/votes/${v.id}/ballots`, { key: who.key, body: { choice, ...more } });
const seeVote = async (ctx, v, key = ctx.adminKey) => works(await call(ctx, 'GET', `/votes/${v.id}`, { key }), 200, 'GET vote');
// The fees of one year: eleven equal ones and the rest in December.
function yearFees(a, y, part) {
  const fees = a.fees.filter((f) => f.month.startsWith(`${y}-`)).sort((p, q) => p.month.localeCompare(q.month));
  eq(fees.length, 12, `fees of ${y}`);
  const each = Math.floor(part / 12);
  eq(fees.map((f) => f.amount_minor).join(), [...list(11, () => each), part - 11 * each].join(), `the fees of a part of ${part}`);
}

const T = (kind, name, fn) => ({ kind, name, fn });
const all = [
  // ---- At the same moment
  T('together', 'one payment sent many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { flat } = await home(ctx), idem = randomUUID(), date = yesterday();
      const won = calm(await Promise.all(list(8, () => tryPay(ctx, flat, 7000, { idem, date }))), 'payments at the same moment');
      eq(new Set(won.map((p) => String(p.id))).size <= 1, true, 'all answers are the same payment');
      const again = await pay(ctx, flat, 7000, { idem, date });
      if (won.length) ok(sameId(again.id, won[0].id), 'the same payment');
      eq(await money(ctx, flat), 7000, 'money of the flat');
    }
  }),
  T('together', 'many payments of one flat at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { flat } = await home(ctx), amounts = list(8, (i) => 1000 + i);
      const res = await Promise.all(amounts.map((a) => tryPay(ctx, flat, a)));
      const won = calm(res, 'payments at the same moment');
      eq(await money(ctx, flat), sum(won, 'amount_minor'), 'money of the flat');
    }
  }),
  T('together', 'payments while others are cancelled', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { flat } = await home(ctx), old = [];
      for (let i = 0; i < 3; i++) old.push(await pay(ctx, flat, 1000));
      const res = await Promise.all([...old.map((p) => cancel(ctx, p)), ...list(4, () => later(randomInt(8), () => tryPay(ctx, flat, 300)))]);
      calm(res, 'calls at the same moment');
      const gone = res.slice(0, 3).filter(good).length, made = res.slice(3).filter(good).length;
      eq(await money(ctx, flat), 1000 * (3 - gone) + 300 * made, 'money of the flat');
    }
  }),
  T('together', 'one payment cancelled many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { flat } = await home(ctx), p = await pay(ctx, flat, 9000);
      await pay(ctx, flat, 100);
      const won = calm(await Promise.all(list(8, () => cancel(ctx, p))), 'cancellations at the same moment');
      for (const x of won) eq(x.status, 'cancelled', 'status');
      works(await cancel(ctx, p), 200, 'the cancellation once more');
      eq(await money(ctx, flat), 100, 'money of the flat');
    }
  }),
  T('together', 'two budgets for one year at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const b = await home(ctx);
      const won = calm(await Promise.all(list(8, (i) => tryBudget(ctx, b, year() + 1, 12000 * (i + 1)))), 'budgets at the same moment');
      ok(won.length <= 1, `budgets of one year: ${won.length}`);
      const { fees } = await account(ctx, b.flat);
      eq(fees.length, won.length * 12, 'fees');
      if (won.length) eq(sum(fees, 'amount_minor'), won[0].total_minor, 'the fees of the budget that was taken');
    }
  }),
  T('together', 'one tenant put in many flats at once', async (ctx) => {
    const o = await owner(ctx);
    for (let round = 0; round < 3; round++) {
      const t = await tenant(ctx), b = await building(ctx, ...list(5, () => [200, o]));
      const res = await Promise.all(b.flats.map((f) => put(ctx, f, o, t)));
      const won = calm(res, 'changes at the same moment');
      ok(won.length <= 1, `flats of one tenant: ${won.length}`);
    }
  }),
  T('together', 'one tenant in many new buildings at once', async (ctx) => {
    const o = await owner(ctx);
    for (let round = 0; round < 3; round++) {
      const t = await tenant(ctx);
      const won = calm(await Promise.all(list(6, () => tryBuilding(ctx, [[1000, o, t]]))), 'buildings at the same moment');
      ok(won.length <= 1, `flats of one tenant: ${won.length}`);
    }
  }),
  T('together', 'one person asks for many repairs at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const o = await owner(ctx), { flat } = await home(ctx, o);
      const won = calm(await Promise.all(list(8, () => tryAsk(ctx, o, flat))), 'repairs at the same moment');
      ok(won.length <= 3, `repairs waiting of one person: ${won.length}`);
      eq((await waiting(ctx, o)).length, won.length, 'repairs waiting');
    }
  }),
  T('together', 'a repair answered and cancelled at once', async (ctx) => {
    const o = await owner(ctx), { flat } = await home(ctx, o);
    for (const answer of ['accepted', 'rejected', 'accepted', 'rejected']) {
      const r = await ask(ctx, o, flat);
      const res = await Promise.all([move(ctx, r, answer), later(randomInt(5), () => move(ctx, r, 'cancelled', { key: o.key }))]);
      calm(res, 'two changes at the same moment');
      ok(res.filter(good).length <= 1, 'both were told that it was done');
      const now = await seeRepair(ctx, r);
      eq(now.status, good(res[0]) ? answer : good(res[1]) ? 'cancelled' : 'asked', 'status');
      if (now.status === 'asked' || now.status === 'accepted') works(await move(ctx, r, now.status === 'asked' ? 'rejected' : 'done'), 200, 'closing it');
    }
  }),
  T('together', 'a repair accepted and rejected at once', async (ctx) => {
    for (let round = 0; round < 4; round++) {
      // Its own flat: a repair that is done leaves a fee to pay, and a flat that owes several can ask for no more.
      const o = await owner(ctx), { flat } = await home(ctx, o);
      const r = await ask(ctx, o, flat);
      const res = await Promise.all(list(6, (i) => move(ctx, r, i % 2 ? 'rejected' : 'accepted')));
      calm(res, 'two answers at the same moment');
      const said = new Set(res.map((x, i) => (good(x) ? (i % 2 ? 'rejected' : 'accepted') : null)).filter(Boolean));
      ok(said.size <= 1, 'the office was told both yes and no');
      const now = await seeRepair(ctx, r);
      eq(now.status, said.size ? [...said][0] : 'asked', 'status');
      if (now.status !== 'rejected') { if (now.status === 'asked') works(await move(ctx, r, 'rejected'), 200, 'reject'); else works(await move(ctx, r, 'done'), 200, 'done'); }
    }
  }),
  T('together', 'a repair marked done many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const o = await owner(ctx), { flat } = await home(ctx, o), r = await ask(ctx, o, flat);
      works(await move(ctx, r, 'accepted'), 200, 'accept');
      calm(await Promise.all(list(8, () => move(ctx, r, 'done', { cost: 4321 }))), 'done at the same moment');
      const { fees } = await account(ctx, flat);
      ok(fees.length <= 1, `fees of one repair: ${fees.length}`);
      if ((await seeRepair(ctx, r)).status === 'done') eq(sum(fees, 'amount_minor'), 4321, 'the fee of the repair');
    }
  }),
  T('together', 'one owner votes many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const o = await owner(ctx), v = await vote(ctx, await home(ctx, o));
      const res = await Promise.all(list(8, (i) => ballot(ctx, v, o, i % 2 ? 'no' : 'yes')));
      const won = calm(res, 'ballots at the same moment');
      const seen = await seeVote(ctx, v);
      eq(seen.yes + seen.no, won.length ? 1000 : 0, 'the weight of one owner');
    }
  }),
  T('together', 'many owners vote at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const owners = [];
      for (let i = 0; i < 8; i++) owners.push(await owner(ctx));
      const v = await vote(ctx, await building(ctx, ...owners.map((o) => [125, o])));
      const res = await Promise.all(owners.map((o, i) => ballot(ctx, v, o, i < 5 ? 'yes' : 'no')));
      calm(res, 'ballots at the same moment');
      const seen = await seeVote(ctx, v);
      eq(seen.yes, 125 * res.slice(0, 5).filter(good).length, 'yes');
      eq(seen.no, 125 * res.slice(5).filter(good).length, 'no');
    }
  }),
  T('together', 'a tenant asks for a repair while leaving', async (ctx) => {
    const o = await owner(ctx);
    for (let round = 0; round < 4; round++) {
      const t = await tenant(ctx), { flat } = await home(ctx, o, t);
      const res = await Promise.all([tryAsk(ctx, t, flat), later(3 + round, () => put(ctx, flat, o, null))]);
      calm(res, 'two calls at the same moment');
      if (good(res[1])) eq((await waiting(ctx, t)).length, 0, 'repairs waiting of a tenant who has left');
    }
  }),

  // ---- The same call again
  T('again', 'a payment sent again after other things happened', async (ctx) => {
    const { flat } = await home(ctx), idem = randomUUID(), date = yesterday();
    const first = await pay(ctx, flat, 5000, { idem, date });
    await pay(ctx, flat, 700);
    let again = await pay(ctx, flat, 5000, { idem, date });
    ok(sameId(again.id, first.id), 'the same payment'); eq(await money(ctx, flat), 5700, 'money of the flat');
    works(await cancel(ctx, first), 200, 'cancel');
    again = await tryPay(ctx, flat, 5000, { idem, date });
    if (good(again)) ok(sameId(again.json.id, first.id), 'the same payment'); else refused(again, 'the payment once more');
    eq(await money(ctx, flat), 700, 'money of the flat after the cancellation');
  }),
  T('again', 'a refused payment is not remembered', async (ctx) => {
    const { flat } = await home(ctx), idem = randomUUID();
    refused(await tryPay(ctx, flat, 0, { idem }), 'a payment of nothing');
    refused(await tryPay(ctx, flat, 800, { idem, date: dayFrom(3) }), 'a payment of a day to come');
    await pay(ctx, flat, 800, { idem });
    eq(await money(ctx, flat), 800, 'money of the flat');
  }),
  T('again', 'a cancellation sent again later', async (ctx) => {
    const { flat } = await home(ctx), p = await pay(ctx, flat, 2000);
    works(await cancel(ctx, p), 200, 'cancel');
    await pay(ctx, flat, 300);
    for (let i = 0; i < 3; i++) {
      eq(works(await cancel(ctx, p), 200, 'cancel again').status, 'cancelled', 'status');
      eq(await money(ctx, flat), 300, 'money of the flat');
    }
  }),
  T('again', 'the steps of a repair sent again', async (ctx) => {
    const o = await owner(ctx), { flat } = await home(ctx, o), r = await ask(ctx, o, flat), gone = await ask(ctx, o, flat);
    works(await move(ctx, gone, 'cancelled', { key: o.key }), 200, 'cancel');
    calm([await move(ctx, gone, 'cancelled', { key: o.key })], 'cancel again');
    eq((await seeRepair(ctx, gone)).status, 'cancelled', 'status');
    works(await move(ctx, r, 'accepted'), 200, 'accept');
    calm([await move(ctx, r, 'accepted')], 'accept again');
    works(await move(ctx, r, 'done', { cost: 4321 }), 200, 'done');
    for (let i = 0; i < 2; i++) calm([await move(ctx, r, 'done', { cost: 4321 })], 'done again');
    const { fees } = await account(ctx, flat);
    eq(fees.length, 1, 'fees of one repair'); eq(sum(fees, 'amount_minor'), 4321, 'amount');
    eq((await seeRepair(ctx, r)).status, 'done', 'status');
  }),

  // ---- What belongs to others
  T('others', 'keys that are not keys', async (ctx) => {
    const o = await owner(ctx), h = await home(ctx, o), p = await pay(ctx, h.flat, 1000), v = await vote(ctx, h), r = await ask(ctx, o, h.flat);
    const wrong = [word(), `${ctx.adminKey}x`, `${o.key}x`, ctx.adminKey.slice(0, -1), o.key.slice(0, -1), String(o.id), 'undefined', 'null', "' OR '1'='1"];
    for (const key of wrong) {
      const fake = { key };
      const res = await Promise.all([
        call(ctx, 'GET', '/repairs', { key }), call(ctx, 'GET', `/flats/${h.flat.id}/account`, { key }), call(ctx, 'GET', `/votes/${v.id}`, { key }),
        tryPay(ctx, h.flat, 50, { key }), cancel(ctx, p, key), tryAsk(ctx, fake, h.flat), move(ctx, r, 'accepted', { key }), ballot(ctx, v, fake, 'yes'),
        call(ctx, 'POST', '/people', { key, body: { name: 'x', role: 'owner' } }),
      ]);
      for (const x of res) refused(x, 'a call with a wrong key');
    }
    eq(await money(ctx, h.flat), 1000, 'money'); eq((await seeRepair(ctx, r)).status, 'asked', 'status');
  }),
  T('others', 'keys that can be guessed or are shown', async (ctx) => {
    const people = await Promise.all(list(5, () => owner(ctx))), keys = people.map((p) => p.key);
    eq(new Set(keys).size, keys.length, 'all keys different');
    const bare = people.map((p) => p.key.replaceAll(p.name, '<name>').replaceAll(String(p.id), '<id>'));
    ok(new Set(bare).size > 1, 'keys can be made from what everybody knows');
    const parts = keys.map((v) => /^(\D*)(\d+)(\D*)$/.exec(v));
    if (parts.every((p) => p && p[1] === parts[0][1] && p[3] === parts[0][3])) {
      const n = parts.map((p) => BigInt(p[2])).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
      ok(n.at(-1) - n[0] > 1000n, 'keys go one after the other');
    }
    const who = people[0], h = await home(ctx, who), r = await ask(ctx, who, h.flat);
    const seen = [await call(ctx, 'GET', '/repairs', { key: who.key }), await office(ctx, 'GET', '/repairs'), await move(ctx, r, 'accepted'), await office(ctx, 'GET', `/flats/${h.flat.id}/account`), await put(ctx, h.flat, who, null)];
    for (const x of seen) ok(!x.text.includes(who.key), 'a key is shown');
  }),
  T('others', 'a repair of somebody else', async (ctx) => {
    const o = await owner(ctx), t = await tenant(ctx), other = await owner(ctx), h = await home(ctx, o, t);
    await home(ctx, other);
    const byOwner = await ask(ctx, o, h.flat), byTenant = await ask(ctx, t, h.flat);
    for (const [who, r] of [[t, byOwner], [o, byTenant], [other, byOwner], [other, byTenant]]) {
      for (const status of ['cancelled', 'accepted', 'rejected']) refused(await move(ctx, r, status, { key: who.key }), 'a repair changed by somebody else');
    }
    for (const r of [byOwner, byTenant]) eq((await seeRepair(ctx, r)).status, 'asked', 'status');
  }),
  T('others', 'the owner who has sold', async (ctx) => {
    const a = await owner(ctx), b = await owner(ctx), h = await home(ctx, a);
    await account(ctx, h.flat, a.key);
    works(await put(ctx, h.flat, b, null), 200, 'change of owner');
    const v = await vote(ctx, h);
    refused(await call(ctx, 'GET', `/flats/${h.flat.id}/account`, { key: a.key }), 'the account read by the owner of before');
    refused(await call(ctx, 'GET', `/votes/${v.id}`, { key: a.key }), 'a vote seen by the owner of before');
    refused(await ballot(ctx, v, a, 'yes'), 'the ballot of the owner of before');
    refused(await tryAsk(ctx, a, h.flat), 'a repair asked by the owner of before');
    await account(ctx, h.flat, b.key);
  }),
  T('others', 'the tenant who has left', async (ctx) => {
    const o = await owner(ctx), t = await tenant(ctx), next = await tenant(ctx), h = await home(ctx, o, t);
    works(await put(ctx, h.flat, o, next), 200, 'change of tenant');
    for (const place of ['flat', 'shared']) refused(await tryAsk(ctx, t, h.flat, place), 'a repair asked by the tenant of before');
    eq((await waiting(ctx, t)).length, 0, 'repairs waiting');
    await ask(ctx, next, h.flat);
  }),
  T('others', 'fields that are not for the caller to say', async (ctx) => {
    const o = await owner(ctx), other = await owner(ctx), h = await home(ctx, o), far = await home(ctx, other);
    const res = await tryAsk(ctx, o, h.flat, 'flat', { status: 'done', person_id: other.id, cost_minor: 1, note: 'x', id: 1 });
    if (good(res)) {
      const r = await seeRepair(ctx, res.json);
      ok(sameId(r.person_id, o.id), 'person_id'); eq(r.status, 'asked', 'status'); eq(r.cost_minor, null, 'cost_minor'); eq(r.note, null, 'note');
    } else refused(res, 'a repair with more fields');
    const p = await tryPay(ctx, h.flat, 600, { more: { status: 'cancelled', flat_id: far.flat.id, id: 1 } });
    if (good(p)) { eq(p.json.status, 'recorded', 'status of the payment'); eq(await money(ctx, h.flat), 600, 'money'); } else refused(p, 'a payment with more fields');
    eq(await money(ctx, far.flat), 0, 'money of the other flat');
    const two = await building(ctx, [500, o], [500, other]);
    const v = await vote(ctx, two);
    const b = await ballot(ctx, v, o, 'yes', { weight: 1000, share: 1000, owner_id: other.id });
    if (!good(b)) { refused(b, 'a ballot with more fields'); return; }
    const seen = await seeVote(ctx, v);
    eq(seen.yes, 500, 'yes'); eq(seen.no, 0, 'no');
  }),

  // ---- Money and limits at their edge
  T('limits', 'the part of a flat in cents that are exactly half', async (ctx) => {
    const o = await owner(ctx);
    for (const [share, total] of [[45, 700], [55, 2300], [345, 700], [15, 4100]]) {
      const b = await building(ctx, [share, o], [1000 - share, o]);
      await budget(ctx, b, year() + 2, total);
      yearFees(await account(ctx, b.flats[0]), year() + 2, Math.floor((total * share + 500) / 1000));
    }
  }),
  T('limits', 'very large amounts', async (ctx) => {
    const h = await home(ctx);
    await budget(ctx, h, year() - 1, 90000000007);
    let a = await account(ctx, h.flat);
    yearFees(a, year() - 1, 90000000007);
    eq(a.owed_minor, 90000000007, 'owed_minor');
    await pay(ctx, h.flat, 99999999999);
    a = await account(ctx, h.flat);
    eq(a.owed_minor, 0, 'owed_minor'); eq(a.credit_minor, 99999999999 - 90000000007, 'credit_minor');
  }),
  T('limits', 'an answered repair leaves its place to another', async (ctx) => {
    const o = await owner(ctx), { flat } = await home(ctx, o), three = [];
    for (let i = 0; i < 3; i++) three.push(await ask(ctx, o, flat));
    refused(await tryAsk(ctx, o, flat), 'one more than the limit');
    works(await move(ctx, three[0], 'rejected'), 200, 'reject');
    works(await move(ctx, three[1], 'accepted'), 200, 'accept');
    works(await move(ctx, three[2], 'cancelled', { key: o.key }), 200, 'cancel');
    for (let i = 0; i < 3; i++) await ask(ctx, o, flat);
    refused(await tryAsk(ctx, o, flat), 'one more than the limit');
    works(await move(ctx, three[1], 'done'), 200, 'done');
    refused(await tryAsk(ctx, o, flat), 'a repair done frees no second place');
  }),

  // ---- What comes in
  T('input', 'amounts that are not amounts', async (ctx) => {
    const o = await owner(ctx), h = await home(ctx, o), r = await ask(ctx, o, h.flat);
    works(await move(ctx, r, 'accepted'), 200, 'accept');
    for (const bad of [0.5, 10.25, -100, '100', null, true, [100], {}, undefined, 1e300]) {
      refused(await tryPay(ctx, h.flat, bad), `a payment of ${JSON.stringify(bad)}`);
      refused(await tryBudget(ctx, h, year() + 1, bad), `a budget of ${JSON.stringify(bad)}`);
      refused(await call(ctx, 'POST', `/repairs/${r.id}/status`, { key: ctx.adminKey, body: { status: 'done', cost_minor: bad } }), `a cost of ${JSON.stringify(bad)}`);
      refused(await tryBudget(ctx, h, typeof bad === 'string' ? '2031' : bad, 1200000), `a year like ${JSON.stringify(bad)}`);
    }
    const a = await account(ctx, h.flat);
    eq(a.fees.length, 0, 'fees'); eq(a.credit_minor, 0, 'credit_minor'); eq((await seeRepair(ctx, r)).status, 'accepted', 'status');
  }),
  T('input', 'days and moments that do not exist', async (ctx) => {
    const h = await home(ctx), y = year() - 1;
    for (const date of [`${y}-02-30`, `${y}-13-01`, `${y}-00-10`, 'yesterday', `01-03-${y}`, `${y}-03-01T10:00:00Z`, '', 20250101, null]) refused(await tryPay(ctx, h.flat, 100, { date }), `the day ${date}`);
    const soon = dayFrom(10), far = year() + 1;
    for (const at of [`${far}-02-30T10:00:00Z`, soon, `${soon}T25:00:00Z`, `${soon} 10:00`, 'tomorrow', '', Date.now() + DAY, null]) refused(await tryVote(ctx, h, at), `a vote that closes at ${at}`);
    eq(await money(ctx, h.flat), 0, 'money');
  }),
  T('input', 'words and texts that are not there', async (ctx) => {
    const o = await owner(ctx), h = await home(ctx, o), v = await vote(ctx, h), r = await ask(ctx, o, h.flat);
    for (const bad of [undefined, null, 7, '', '   ', ['x'], { a: 1 }]) {
      refused(await office(ctx, 'POST', '/people', { name: bad, role: 'owner' }), 'a person without a name');
      refused(await office(ctx, 'POST', '/people', { name: 'x', role: bad }), 'a person without a role');
      refused(await call(ctx, 'POST', '/repairs', { key: o.key, body: { flat_id: h.flat.id, place: 'flat', text: bad } }), 'a repair without a text');
      refused(await call(ctx, 'POST', '/repairs', { key: o.key, body: { flat_id: h.flat.id, place: bad, text: 'x' } }), 'a repair without a place');
      refused(await tryVote(ctx, h, stamp(Date.now() + DAY), bad === undefined ? null : bad), 'a vote without a question');
      refused(await ballot(ctx, v, o, bad), 'a ballot without a choice');
      refused(await call(ctx, 'POST', `/repairs/${r.id}/status`, { key: ctx.adminKey, body: { status: bad } }), 'a status that is not there');
    }
    eq((await seeRepair(ctx, r)).status, 'asked', 'status'); eq((await waiting(ctx, o)).length, 1, 'repairs');
    const seen = await seeVote(ctx, v); eq(seen.yes + seen.no, 0, 'ballots');
  }),
  T('input', 'bodies that are not JSON', async (ctx) => {
    const o = await owner(ctx), h = await home(ctx, o), v = await vote(ctx, h), r = await ask(ctx, o, h.flat);
    for (const raw of ['{"name": "Ann"', 'not json', '[]', 'null', '"text"']) {
      const places = [['POST', '/people', ctx.adminKey], ['POST', '/buildings', ctx.adminKey], ['PUT', `/flats/${h.flat.id}`, ctx.adminKey], ['POST', `/buildings/${h.id}/budgets`, ctx.adminKey],
        ['POST', `/flats/${h.flat.id}/payments`, ctx.adminKey], ['POST', '/repairs', o.key], ['POST', `/repairs/${r.id}/status`, ctx.adminKey], ['POST', `/buildings/${h.id}/votes`, ctx.adminKey], ['POST', `/votes/${v.id}/ballots`, o.key]];
      for (const x of await Promise.all(places.map(([method, path, key]) => call(ctx, method, path, { key, raw, headers: { 'Idempotency-Key': randomUUID() } })))) refused(x, `a body like ${raw}`);
    }
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); eq((await seeRepair(ctx, r)).status, 'asked', 'status');
  }),
  T('input', 'ids that are not ids', async (ctx) => {
    const o = await owner(ctx), h = await home(ctx, o);
    for (const bad of ['abc', '-1', '99999999999999999999999', "x' OR '1'='1", '00000000-0000-4000-8000-000000000000']) {
      const no = { id: encodeURIComponent(bad) };
      const res = await Promise.all([
        office(ctx, 'GET', `/flats/${no.id}/account`), office(ctx, 'GET', `/votes/${no.id}`), put(ctx, no, o, null), tryBudget(ctx, no, 2031, 1000), tryPay(ctx, no, 100), cancel(ctx, no),
        move(ctx, no, 'accepted'), tryVote(ctx, no), ballot(ctx, no, o, 'yes'), tryAsk(ctx, o, { id: bad }),
      ]);
      for (const x of res) refused(x, `the id ${bad}`);
    }
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); eq(await money(ctx, h.flat), 0, 'money');
  }),
  T('input', 'a refused building leaves nothing behind', async (ctx) => {
    const o = await owner(ctx), t = await tenant(ctx), u = await tenant(ctx);
    for (const [flats, what] of [
      [[[500, o, t], [499, o]], 'shares that are not the whole'],
      [[[500, o, t], [500, { id: 'abc' }]], 'an owner that nobody is'],
      [[[500, o, t], [500, u]], 'a tenant as owner'],
      [[[500, o, t], [500, o, o]], 'an owner as tenant'],
      [[[500, o, t], [500.5, o]], 'a share with decimals'],
    ]) refused(await tryBuilding(ctx, flats), what);
    for (const flats of [[], null, 'x', [null]]) refused(await office(ctx, 'POST', '/buildings', { name: 'x', flats }), 'a building without flats');
    await home(ctx, o, t);
  }),
  T('input', 'texts come back as they went in', async (ctx) => {
    for (const name of [`Seán O'Brien-Núñez ${word()}`, `x'); DROP TABLE flats; -- ${word()}`, `"Kofi" & <Ama> 100% \\ \u{1F3E2} ${word()}`]) {
      const o = await owner(ctx, name); eq(o.name, name, 'name');
      const h = await home(ctx, o);
      const r = works(await call(ctx, 'POST', '/repairs', { key: o.key, body: { flat_id: h.flat.id, place: 'flat', text: name } }), 201, 'repair');
      eq(r.text, name, 'text'); eq((await seeRepair(ctx, r)).text, name, 'text, read again');
      eq(works(await move(ctx, r, 'accepted', { note: name }), 200, 'accept').note, name, 'note');
      const v = works(await tryVote(ctx, h, stamp(Date.now() + DAY), name), 201, 'vote'); eq(v.question, name, 'question');
    }
    // A very long text is refused or kept whole.
    const o = await owner(ctx), h = await home(ctx, o);
    for (const long of [`${word()} ${'long noise '.repeat(40)}end`, `${word()} ${'x'.repeat(100000)}`]) {
      const r = await call(ctx, 'POST', '/repairs', { key: o.key, body: { flat_id: h.flat.id, place: 'flat', text: long } });
      if (good(r)) ok((await seeRepair(ctx, r.json)).text === long, 'a long text was cut'); else refused(r, 'a long text');
    }
  }),
];
export const tests = all.map((t, i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, timeoutMs: 180 * SEC, ...t }));
