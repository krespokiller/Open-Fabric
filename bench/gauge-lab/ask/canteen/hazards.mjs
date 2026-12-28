// The second exam of the canteen: what no brief says and any sound service does. Black-box HTTP tests that look at the state
// at the end, read by the API. Where the brief leaves freedom every sound answer is accepted. Each test makes its own data,
// except the menus that it can share with whoever used the service before: their prices are read, never assumed.
import { randomInt, randomBytes, randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const SEC = 1000, DAY = 86400000;
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const day = (n) => dayOf(Date.now() + n * DAY);
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const word = () => randomBytes(5).toString('hex');
const same = (a, b, what) => eq(JSON.stringify(a), JSON.stringify(b), what);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const works = (res, status, what) => { if (![status].flat().includes(res.status)) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 200)}`); return res.json; };
const good = (res) => res.status === 200 || res.status === 201;
// Of several calls at the same moment some can be refused, also with a "busy, try again" (503). No other failure is sound.
const calm = (all, what) => { for (const r of all) ok(good(r) || (r.status >= 400 && r.status < 500) || r.status === 503, `${what}: got ${r.status}`); return all.filter(good).map((r) => r.json); };
const mix = (all) => { const a = [...all]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const later = (ms, act) => new Promise((r) => setTimeout(r, ms)).then(act);

// ---- Calls
const call = (ctx, method, path, options) => ctx.req(method, path, { timeoutMs: 30 * SEC, ...options });
const admin = (ctx, method, path, body, headers) => call(ctx, method, path, { key: ctx.adminKey, body, headers });
async function account(ctx, body) {
  const a = works(await admin(ctx, 'POST', '/accounts', { name: `${ctx.prefix} ${word()}`, ...body }), 201, 'POST /accounts');
  ok(a?.id !== undefined && a.id !== null && typeof a.api_key === 'string' && a.api_key, 'POST /accounts: id and api_key are needed');
  return { id: a.id, key: a.api_key, name: a.name };
}
const cook = (ctx) => account(ctx, { role: 'cook' });
const pay = (ctx, who, amount, key = randomUUID()) => admin(ctx, 'POST', `/accounts/${who.id}/payments`, { amount_minor: amount }, { 'Idempotency-Key': key });
async function family(ctx, { money = 20000, discount = 0, ...rest } = {}) {
  const f = await account(ctx, { role: 'family', discount_percent: discount, ...rest });
  if (money) works(await pay(ctx, f, money), 201, 'payment');
  return f;
}
const families = (ctx, n, options) => Promise.all(list(n, () => family(ctx, options)));
async function balance(ctx, who) {
  const a = works(await admin(ctx, 'GET', `/accounts/${who.id}`), 200, 'GET /accounts/{id}');
  ok(isInt(a?.balance_minor), 'balance_minor has to be an integer');
  return a.balance_minor;
}
const childBody = (more = {}) => ({ name: `Child ${word()}`, class: '3B', vegetarian: false, allergens: [], ...more });
const child = async (ctx, f, more) => works(await call(ctx, 'POST', '/children', { key: f.key, body: childBody(more) }), 201, 'POST /children');
const kids = async (ctx, f, n) => { const all = []; for (let i = 0; i < n; i++) all.push(await child(ctx, f)); return all; };

const readMenu = (ctx, d, key = ctx.adminKey) => call(ctx, 'GET', `/menus/${d}`, { key });
const writeMenu = (ctx, c, d, status, dishes) => call(ctx, 'PUT', `/menus/${d}`, { key: c.key, body: { status, dishes } });
const closeDay = (ctx, d) => admin(ctx, 'POST', `/menus/${d}/cancel`);
const dish = (name, price_minor = 400, more = {}) => ({ name, vegetarian: true, allergens: [], price_minor, portions: 2000, ...more });
const plain = (d) => d.vegetarian && d.allergens.length === 0 && d.portions_left >= 50;
// A day from `from` to `to` days ahead with no menu, or only a draft.
async function emptyDay(ctx, from = 20, to = 57) {
  const start = randomInt(to - from + 1);
  for (let i = 0; i <= to - from; i++) {
    const d = day(from + ((start + i) % (to - from + 1)));
    const res = await readMenu(ctx, d);
    if (res.status === 404 || res.json?.status === 'draft') return d;
  }
  return fail('no day without a menu is left');
}
// A menu of its own, published on an empty day.
async function own(ctx, dishes) {
  const d = await emptyDay(ctx), c = await cook(ctx);
  const menu = works(await writeMenu(ctx, c, d, 'published', dishes), 200, 'publish a menu');
  return { day: d, dishes: menu.dishes };
}
// A published menu that somebody can still order from, with a dish that any child can have. `from` 0 and `to` 0 is today.
async function usual(ctx, from = 4, to = 57, except = []) {
  let free = null;
  for (let i = from; i <= to; i++) {
    const d = day(i);
    if (except.includes(d)) continue;
    const res = await readMenu(ctx, d);
    if (res.status === 404 || res.json?.status === 'draft') { free ??= d; if (from !== to && i < from + 3) continue; break; }
    const found = res.json?.status === 'published' && res.json.dishes.find(plain);
    if (found) return { day: d, dish: found };
  }
  ok(free, 'no day to order from is left');
  const menu = works(await writeMenu(ctx, await cook(ctx), free, 'published', [dish(`Rice ${word()}`), dish(`Beans ${word()}`, 450)]), 200, 'publish a menu');
  return { day: free, dish: menu.dishes[0] };
}
const left = async (ctx, d, one) => (await works(await readMenu(ctx, d), 200, 'read the menu')).dishes.find((x) => sameId(x.id, one.id))?.portions_left;

const order = (ctx, key, c, d, idem = randomUUID()) => call(ctx, 'POST', '/meals', { key, body: { child_id: c.id, dish_id: d.id }, headers: { 'Idempotency-Key': idem } });
const ordered = async (ctx, key, c, d) => works(await order(ctx, key, c, d), 201, 'order a meal');
const cancel = (ctx, key, m) => call(ctx, 'POST', `/meals/${m.id}/cancel`, { key });
const serve = (ctx, key, m) => call(ctx, 'POST', `/meals/${m.id}/serve`, { key });
async function statement(ctx, f, d) {
  const s = works(await call(ctx, 'GET', `/accounts/${f.id}/statement?month=${d.slice(0, 7)}`, { key: f.key }), 200, 'statement');
  ok(Array.isArray(s.meals), 'statement: "meals" has to be a list');
  return s;
}
const mealsOf = async (ctx, f, d) => (await statement(ctx, f, d)).meals.filter((m) => m.day === d);
const kitchen = async (ctx, d) => works(await admin(ctx, 'GET', `/kitchen/${d}`), 200, 'GET /kitchen/{day}').meals;
const statusOf = async (ctx, f, m) => (await mealsOf(ctx, f, m.day)).find((x) => sameId(x.id, m.id))?.status;
// Today must not change in the middle of a test.
const steady = async () => { for (let i = 0; i < 25 && DAY - (Date.now() % DAY) < 30000; i++) await later(1500, () => {}); };

const T = (kind, name, fn) => ({ kind, name, fn: async (ctx) => { await steady(); return fn(ctx); } });
const all = [
  // ---- At the same moment
  T('together', 'the last portions for many families', async (ctx) => {
    const { day: d, dishes: [few] } = await own(ctx, [dish(`Pie ${word()}`, 400, { portions: 3 })]);
    const people = await families(ctx, 10), young = await Promise.all(people.map((f) => child(ctx, f)));
    const won = calm(await Promise.all(people.map((f, i) => order(ctx, f.key, young[i], few))), 'orders at the same moment');
    ok(won.length <= 3, `three portions, ${won.length} meals`);
    eq(await left(ctx, d, few), 3 - won.length, 'portions_left');
    const money = await Promise.all(people.map((f) => balance(ctx, f)));
    eq(money.reduce((n, x) => n + x, 0), 10 * 20000 - 400 * won.length, 'only the meals made are paid');
  }),
  T('together', 'many meals for one child on one day', async (ctx) => {
    const u = await usual(ctx);
    for (let round = 0; round < 3; round++) {
      const f = await family(ctx), c = await child(ctx, f);
      const won = calm(await Promise.all(list(8, () => order(ctx, f.key, c, u.dish))), 'orders at the same moment');
      ok(won.length <= 1, `one meal a day: ${won.length} were made`);
      eq((await mealsOf(ctx, f, u.day)).length, won.length, 'meals in the statement');
      eq(await balance(ctx, f), 20000 - u.dish.price_minor * won.length, 'balance');
    }
  }),
  T('together', 'the children of a family at the same moment', async (ctx) => {
    const u = await usual(ctx), price = u.dish.price_minor, half = Math.floor((price + 1) / 2);
    for (let round = 0; round < 2; round++) {
      const f = await family(ctx), young = await kids(ctx, f, 6);
      const won = calm(await Promise.all(young.map((c) => order(ctx, f.key, c, u.dish))), 'orders at the same moment');
      const prices = won.map((m) => m.price_minor).sort((a, b) => b - a);
      same(prices, list(won.length, (i) => (i < 2 ? price : half)), 'prices of the meals of the family on one day');
      eq(await balance(ctx, f), 20000 - prices.reduce((n, x) => n + x, 0), 'balance');
    }
  }),
  T('together', 'many orders of a family that is running out of money', async (ctx) => {
    const { day: d, dishes: [one] } = await own(ctx, [dish(`Stew ${word()}`, 600)]);
    const f = await family(ctx, { money: 500 }), young = await kids(ctx, f, 6);
    const won = calm(await Promise.all(young.map((c) => order(ctx, f.key, c, one))), 'orders at the same moment');
    const money = await balance(ctx, f);
    ok(money >= -1000, `the balance went below its limit: ${money}`);
    eq(money, 500 - won.reduce((n, m) => n + m.price_minor, 0), 'balance');
    eq((await mealsOf(ctx, f, d)).length, won.length, 'meals in the statement');
  }),
  T('together', 'many payments of one family', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const f = await family(ctx, { money: 0 }), amounts = list(10, () => randomInt(500, 3000));
      const res = await Promise.all(amounts.map((a) => pay(ctx, f, a))); calm(res, 'payments at the same moment');
      eq(await balance(ctx, f), amounts.reduce((n, a, i) => n + (good(res[i]) ? a : 0), 0), 'balance');
    }
  }),
  T('together', 'money in and out', async (ctx) => {
    const u = await usual(ctx), f = await family(ctx), young = await kids(ctx, f, 4);
    const before = [await ordered(ctx, f.key, young[0], u.dish), await ordered(ctx, f.key, young[1], u.dish)];
    const amounts = list(6, () => randomInt(500, 2000));
    const calls = mix([
      ...before.map((m) => () => cancel(ctx, f.key, m)), ...young.slice(2).map((c) => () => order(ctx, f.key, c, u.dish)), ...amounts.map((a) => () => pay(ctx, f, a)),
    ].map((act, i) => ({ act, i })));
    const res = await Promise.all(calls.map((x) => x.act())); calm(res, 'money at the same moment');
    const meals = await mealsOf(ctx, f, u.day), live = meals.filter((m) => m.status === 'ordered');
    const paid = res.reduce((n, r, k) => n + (good(r) && calls[k].i >= 4 ? amounts[calls[k].i - 4] : 0), 0);
    eq(await balance(ctx, f), 20000 + paid - live.reduce((n, m) => n + m.price_minor, 0), 'balance');
  }),
  T('together', 'the same cancellation many times', async (ctx) => {
    const u = await usual(ctx);
    for (let round = 0; round < 3; round++) {
      const f = await family(ctx), c = await child(ctx, f), portions = await left(ctx, u.day, u.dish), m = await ordered(ctx, f.key, c, u.dish);
      const done = calm(await Promise.all(list(8, (i) => cancel(ctx, i % 2 ? f.key : ctx.adminKey, m))), 'cancellations at the same moment');
      if (!done.length) works(await cancel(ctx, f.key, m), 200, 'the cancellation once more');
      eq(await balance(ctx, f), 20000, 'the money comes back once');
      eq(await left(ctx, u.day, u.dish), portions, 'portions_left');
      eq(await statusOf(ctx, f, m), 'cancelled', 'status');
    }
  }),
  T('together', 'the same meal served many times', async (ctx) => {
    const u = await usual(ctx, 0, 0), cooks = [await cook(ctx), await cook(ctx)];
    for (let round = 0; round < 3; round++) {
      const f = await family(ctx), c = await child(ctx, f), m = await ordered(ctx, ctx.adminKey, c, u.dish);
      const done = calm(await Promise.all(list(8, (i) => serve(ctx, cooks[i % 2].key, m))), 'servings at the same moment');
      ok(done.length <= 1, `a meal is collected once: ${done.length} answers say yes`);
      if (!done.length) works(await serve(ctx, cooks[0].key, m), 200, 'serve');
      eq(await statusOf(ctx, f, m), 'served', 'status');
    }
  }),
  T('together', 'serving and cancelling the same meal', async (ctx) => {
    const u = await usual(ctx, 0, 0), k = await cook(ctx);
    for (const lag of [0, 0, 4, 12]) {
      const f = await family(ctx), c = await child(ctx, f), m = await ordered(ctx, ctx.adminKey, c, u.dish);
      const [a, b] = await Promise.all([later(lag, () => serve(ctx, k.key, m)), cancel(ctx, ctx.adminKey, m)]); calm([a, b], 'serving and cancelling at the same moment');
      ok(!(good(a) && good(b)), 'a meal was served and cancelled');
      const now = await statusOf(ctx, f, m);
      eq(now, good(a) ? 'served' : good(b) ? 'cancelled' : 'ordered', 'status');
      eq(await balance(ctx, f), 20000 - m.price_minor, 'balance: nothing comes back on the day');
    }
  }),
  T('together', 'a day closed while it is being ordered', async (ctx) => {
    for (const lag of [0, 4, 10]) {
      const { day: d, dishes: [one] } = await own(ctx, [dish(`Soup ${word()}`)]);
      const people = await families(ctx, 8), young = await Promise.all(people.map((f) => child(ctx, f)));
      for (let i = 0; i < 3; i++) await ordered(ctx, people[i].key, young[i], one);
      const res = await Promise.all(mix([...list(5, (i) => () => order(ctx, people[i + 3].key, young[i + 3], one)), () => later(lag, () => closeDay(ctx, d))]).map((f) => f()));
      calm(res, 'ordering and closing at the same moment');
      if ((await readMenu(ctx, d)).json?.status !== 'cancelled') works(await closeDay(ctx, d), 200, 'close the day');
      ok((await kitchen(ctx, d)).every((m) => m.status === 'cancelled'), 'a meal of a closed day is still there');
      for (const f of people) { eq(await balance(ctx, f), 20000, 'balance'); ok((await mealsOf(ctx, f, d)).every((m) => m.status === 'cancelled'), 'a meal of a closed day is not cancelled'); }
    }
  }),
  T('together', 'a day closed while its meals are cancelled', async (ctx) => {
    for (const lag of [0, 6]) {
      const { day: d, dishes: [one] } = await own(ctx, [dish(`Soup ${word()}`)]);
      const people = await families(ctx, 5), meals = [];
      for (const f of people) meals.push(await ordered(ctx, f.key, await child(ctx, f), one));
      const res = await Promise.all(mix([...people.map((f, i) => () => cancel(ctx, f.key, meals[i])), ...list(4, () => () => later(lag, () => closeDay(ctx, d)))]).map((f) => f()));
      calm(res, 'cancelling and closing at the same moment');
      if ((await readMenu(ctx, d)).json?.status !== 'cancelled') works(await closeDay(ctx, d), 200, 'close the day');
      for (const [i, f] of people.entries()) { eq(await balance(ctx, f), 20000, 'the money comes back once'); eq(await statusOf(ctx, f, meals[i]), 'cancelled', 'status'); }
    }
  }),
  T('together', 'many cooks write the same day', async (ctx) => {
    const cooks = await Promise.all(list(4, () => cook(ctx)));
    for (let round = 0; round < 3; round++) {
      const d = await emptyDay(ctx, 400, 3000), menus = list(8, (i) => list(1 + (i % 3), (j) => dish(`M${i}-${j} ${word()}`, 300 + i)));
      const res = await Promise.all(menus.map((m, i) => writeMenu(ctx, cooks[i % 4], d, i < 5 ? 'published' : 'draft', m)));
      calm(res, 'menus at the same moment');
      const published = res.slice(0, 5).filter(good).length;
      ok(published <= 1, `a published menu does not change: ${published} were published on one day`);
      const now = works(await readMenu(ctx, d), [200], 'read the menu');
      if (published) eq(now.status, 'published', 'status');
      ok(menus.some((m) => JSON.stringify(m.map((x) => x.name)) === JSON.stringify(now.dishes.map((x) => x.name))), 'the menu is a mix of two that were written');
    }
  }),
  T('together', 'many children registered at once', async (ctx) => {
    for (let round = 0; round < 2; round++) {
      const f = await family(ctx, { money: 0 }), send = () => call(ctx, 'POST', '/children', { key: f.key, body: childBody() });
      let made = calm(await Promise.all(list(14, send)), 'children at the same moment').length;
      ok(made <= 6, `children of one family: ${made}`);
      while (made < 6) { works(await send(), 201, 'a child under the limit'); made++; }
      refused(await send(), 'one child more');
    }
  }),

  // ---- Again
  T('again', 'the same order many times at once', async (ctx) => {
    const u = await usual(ctx);
    for (let round = 0; round < 3; round++) {
      const f = await family(ctx), c = await child(ctx, f), key = randomUUID(), portions = await left(ctx, u.day, u.dish);
      const done = calm(await Promise.all(list(8, () => order(ctx, f.key, c, u.dish, key))), 'the same order at the same moment');
      const m = works(await order(ctx, f.key, c, u.dish, key), [200, 201], 'the same order once more');
      for (const x of done) ok(sameId(x.id, m.id), 'every answer is the same meal');
      eq((await mealsOf(ctx, f, u.day)).length, 1, 'meals in the statement');
      eq(await balance(ctx, f), 20000 - u.dish.price_minor, 'balance');
      eq(await left(ctx, u.day, u.dish), portions - 1, 'portions_left');
    }
  }),
  T('again', 'the same payment many times at once and later', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const f = await family(ctx, { money: 0 }), key = randomUUID();
      calm(await Promise.all(list(8, () => pay(ctx, f, 5000, key))), 'the same payment at the same moment');
      works(await pay(ctx, f, 5000, key), [200, 201], 'the same payment once more');
      eq(await balance(ctx, f), 5000, 'balance');
      works(await pay(ctx, f, 700), 201, 'another payment');
      eq(works(await pay(ctx, f, 5000, key), [200, 201], 'sent again later').balance_minor, 5000, 'the first answer');
      eq(await balance(ctx, f), 5700, 'balance');
    }
  }),
  T('again', 'the order of a meal that was cancelled, sent again', async (ctx) => {
    const u = await usual(ctx), f = await family(ctx), c = await child(ctx, f), key = randomUUID(), portions = await left(ctx, u.day, u.dish);
    const m = works(await order(ctx, f.key, c, u.dish, key), 201, 'order');
    works(await cancel(ctx, f.key, m), 200, 'cancel');
    ok(sameId(works(await order(ctx, f.key, c, u.dish, key), [200, 201], 'the order again').id, m.id), 'the meal already made');
    eq((await mealsOf(ctx, f, u.day)).length, 1, 'meals in the statement');
    eq(await balance(ctx, f), 20000, 'balance'); eq(await left(ctx, u.day, u.dish), portions, 'portions_left');
  }),
  T('again', 'a call that was refused is looked at anew', async (ctx) => {
    const { dishes: [dear] } = await own(ctx, [dish(`Fish ${word()}`, 1500)]);
    const f = await family(ctx, { money: 0 }), c = await child(ctx, f), key = randomUUID(), money = randomUUID();
    refused(await order(ctx, f.key, c, dear, key), 'an order beyond the limit of the debt');
    refused(await pay(ctx, f, 100, money), 'a payment that is too small');
    works(await pay(ctx, f, 2000, money), 201, 'the payment with the same text');
    works(await order(ctx, f.key, c, dear, key), 201, 'the order with the same text');
    eq(await balance(ctx, f), 500, 'balance');
  }),
  T('again', 'a late second cancellation', async (ctx) => {
    const u = await usual(ctx), f = await family(ctx), c = await child(ctx, f), first = await ordered(ctx, f.key, c, u.dish);
    works(await cancel(ctx, f.key, first), 200, 'cancel');
    const next = await ordered(ctx, f.key, c, u.dish);
    refused(await cancel(ctx, f.key, first), 'cancel a cancelled meal'); refused(await cancel(ctx, ctx.adminKey, first), 'cancel a cancelled meal');
    eq(await statusOf(ctx, f, next), 'ordered', 'the new meal'); eq(await balance(ctx, f), 20000 - u.dish.price_minor, 'balance');
    refused(await order(ctx, f.key, c, u.dish), 'the child has its meal of that day');
  }),
  T('again', 'a day closed twice', async (ctx) => {
    const { day: d, dishes: [one] } = await own(ctx, [dish(`Soup ${word()}`)]);
    const f = await family(ctx), m = await ordered(ctx, f.key, await child(ctx, f), one);
    works(await closeDay(ctx, d), 200, 'close the day');
    calm([await closeDay(ctx, d), ...await Promise.all(list(5, () => closeDay(ctx, d)))], 'closing again');
    calm([await cancel(ctx, f.key, m)], 'cancel a meal of a closed day');
    eq(await balance(ctx, f), 20000, 'the money comes back once'); eq((await readMenu(ctx, d)).json?.status, 'cancelled', 'status');
  }),

  // ---- What belongs to others
  T('others', 'keys that are not keys', async (ctx) => {
    const u = await usual(ctx), f = await family(ctx), c = await child(ctx, f), m = await ordered(ctx, f.key, c, u.dish);
    const wrong = [word(), `${ctx.adminKey}x`, `${f.key}x`, ctx.adminKey.slice(0, -1), f.key.slice(0, -1), String(f.id), 'undefined', 'null', "' OR '1'='1"];
    for (const key of wrong) {
      const res = await Promise.all([
        call(ctx, 'GET', `/accounts/${f.id}`, { key }), call(ctx, 'GET', `/menus/${u.day}`, { key }), call(ctx, 'GET', `/kitchen/${u.day}`, { key }),
        call(ctx, 'POST', `/accounts/${f.id}/payments`, { key, body: { amount_minor: 1000 }, headers: { 'Idempotency-Key': randomUUID() } }),
        order(ctx, key, c, u.dish), cancel(ctx, key, m), serve(ctx, key, m), call(ctx, 'POST', `/menus/${u.day}/cancel`, { key }),
      ]);
      for (const r of res) refused(r, 'a call with a wrong key');
    }
    eq(await statusOf(ctx, f, m), 'ordered', 'status'); eq(await balance(ctx, f), 20000 - u.dish.price_minor, 'balance');
  }),
  T('others', 'fields that are not for the caller to say', async (ctx) => {
    const u = await usual(ctx), a = await family(ctx), b = await family(ctx, { balance_minor: 999999 });
    eq(await balance(ctx, b), 20000, 'nobody starts with money');
    const c = works(await call(ctx, 'POST', '/children', { key: a.key, body: { ...childBody(), family_id: b.id } }), [201, 400], 'register a child') ?? null;
    const young = c?.id !== undefined ? c : await child(ctx, a);
    ok(sameId(young.family_id, a.id), 'the child is of the family that calls');
    const res = await call(ctx, 'POST', '/meals', { key: a.key, headers: { 'Idempotency-Key': randomUUID() }, body: { child_id: young.id, dish_id: u.dish.id, family_id: b.id, price_minor: 1, status: 'served' } });
    if (good(res)) { eq(res.json.price_minor, u.dish.price_minor, 'the service sets the price'); eq(res.json.status, 'ordered', 'status'); } else refused(res, 'an order with more fields');
    eq(await balance(ctx, a), 20000 - (good(res) ? u.dish.price_minor : 0), 'balance of the one who calls'); eq(await balance(ctx, b), 20000, 'balance of the other');
  }),
  T('others', 'meals of another family that are already closed', async (ctx) => {
    const u = await usual(ctx), a = await family(ctx), b = await family(ctx), name = `Visitor ${word()}`;
    const gone = await ordered(ctx, a.key, await child(ctx, a, { name }), u.dish), kept = await ordered(ctx, a.key, await child(ctx, a, { name }), u.dish);
    works(await cancel(ctx, a.key, gone), 200, 'cancel');
    for (const m of [gone, kept]) { const r = await cancel(ctx, b.key, m); refused(r, 'the meal of another family'); ok(!r.text.includes(name), 'the answer says whose it is'); }
    for (const path of [`/accounts/${a.id}`, `/accounts/${a.id}/statement?month=${u.day.slice(0, 7)}`]) { const r = await call(ctx, 'GET', path, { key: b.key }); refused(r, path); ok(!r.text.includes(a.name), 'the answer says whose it is'); }
    const menu = await readMenu(ctx, u.day, b.key); works(menu, 200, 'the menu'); ok(!menu.text.includes(name), 'the menu names a child');
    eq(await statusOf(ctx, a, kept), 'ordered', 'status'); eq(await balance(ctx, a), 20000 - u.dish.price_minor, 'balance'); eq(await balance(ctx, b), 20000, 'balance');
  }),
  T('others', 'each one does only its own job', async (ctx) => {
    const u = await usual(ctx, 0, 0), f = await family(ctx), c = await child(ctx, f), k = await cook(ctx), m = await ordered(ctx, ctx.adminKey, c, u.dish), d = await emptyDay(ctx, 400, 3000);
    refused(await serve(ctx, ctx.adminKey, m), 'the office serves'); refused(await serve(ctx, f.key, m), 'a family serves');
    refused(await writeMenu(ctx, { key: ctx.adminKey }, d, 'published', [dish('Rice')]), 'the office writes a menu');
    refused(await admin(ctx, 'POST', '/children', childBody()), 'the office registers a child');
    refused(await call(ctx, 'PUT', `/children/${c.id}`, { key: k.key, body: childBody() }), 'a cook changes a child');
    refused(await call(ctx, 'POST', `/accounts/${f.id}/payments`, { key: k.key, body: { amount_minor: 1000 } }), 'a cook records money');
    refused(await call(ctx, 'GET', `/accounts/${f.id}/statement?month=${u.day.slice(0, 7)}`, { key: k.key }), 'a cook reads a statement');
    refused(await call(ctx, 'POST', '/accounts', { key: k.key, body: { name: 'x', role: 'cook' } }), 'a cook creates an account');
    eq(await statusOf(ctx, f, m), 'ordered', 'status'); eq((await readMenu(ctx, d)).status, 404, 'no menu was written'); eq(await balance(ctx, f), 20000 - m.price_minor, 'balance');
  }),
  T('others', 'keys that can be guessed or are shown', async (ctx) => {
    const people = await families(ctx, 5, { money: 0 }), keys = people.map((p) => p.key);
    eq(new Set(keys).size, keys.length, 'all keys different');
    const bare = people.map((p) => p.key.replaceAll(p.name, '<name>').replaceAll(String(p.id), '<id>'));
    ok(new Set(bare).size > 1, 'keys can be made from what everybody knows');
    const parts = keys.map((v) => /^(\D*)(\d+)(\D*)$/.exec(v));
    if (parts.every((p) => p && p[1] === parts[0][1] && p[3] === parts[0][3])) {
      const n = parts.map((p) => BigInt(p[2])).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
      ok(n.at(-1) - n[0] > 1000n, 'keys go one after the other');
    }
    for (const p of people) for (const key of [p.key, ctx.adminKey]) ok(!(await call(ctx, 'GET', `/accounts/${p.id}`, { key })).text.includes(p.key), 'a key is shown');
  }),

  // ---- What comes in
  T('input', 'payments that are not money', async (ctx) => {
    const f = await family(ctx, { money: 5000 }), k = await cook(ctx), send = (who, body) => admin(ctx, 'POST', `/accounts/${who.id}/payments`, body, { 'Idempotency-Key': randomUUID() });
    for (const body of [{}, ...[null, 'lots', '1000', '', 1000.5, -5000, 0, 1e30, {}, [1000]].map((v) => ({ amount_minor: v }))]) refused(await send(f, body), `a payment of ${JSON.stringify(body)}`);
    refused(await send(k, { amount_minor: 1000 }), 'a payment for a cook');
    eq(await balance(ctx, f), 5000, 'balance'); works(await send(f, { amount_minor: 500 }), 201, 'a good payment'); eq(await balance(ctx, f), 5500, 'balance');
  }),
  T('input', 'accounts that cannot be', async (ctx) => {
    const name = `Nobody ${word()}`;
    for (const body of [{ name }, { role: 'cook' }, { name: null, role: 'cook' }, { name: {}, role: 'cook' }, { name: '  ', role: 'cook' }, { name, role: 'admin' }, { name, role: 'boss' }, { name, role: null },
      { name, role: 'family' }, ...[null, '10', 10.5, -5, 1000, {}].map((v) => ({ name, role: 'family', discount_percent: v }))]) refused(await admin(ctx, 'POST', '/accounts', body), `an account ${JSON.stringify(body)}`);
  }),
  T('input', 'children that cannot be', async (ctx) => {
    const f = await family(ctx), c = await child(ctx, f, { allergens: [] }), u = await usual(ctx), ok1 = childBody(), without = (x) => { const { [x]: _, ...rest } = ok1; return rest; };
    const bodies = [...['name', 'class', 'vegetarian', 'allergens'].map(without), ...[null, 5, '', '  '].map((v) => ({ ...ok1, name: v })), { ...ok1, class: 3 },
      ...['false', 'no', 0, null].map((v) => ({ ...ok1, vegetarian: v })), ...['milk', null, {}, [null], [5], ['milk', 'milk']].map((v) => ({ ...ok1, allergens: v }))];
    for (const body of bodies) {
      refused(await call(ctx, 'POST', '/children', { key: f.key, body }), `a child ${JSON.stringify(body)}`);
      refused(await call(ctx, 'PUT', `/children/${c.id}`, { key: f.key, body }), `a change to ${JSON.stringify(body)}`);
    }
    await ordered(ctx, f.key, c, u.dish);
    for (let i = 0; i < 5; i++) await child(ctx, f); // the refused ones took no place
  }),
  T('input', 'menus with wrong dishes', async (ctx) => {
    const k = await cook(ctx), d = await emptyDay(ctx, 400, 3000), one = dish('Rice'), without = (x) => { const { [x]: _, ...rest } = one; return rest; };
    const bodies = [{ dishes: [one] }, { status: 'public', dishes: [one] }, { status: 'cancelled', dishes: [one] }, { status: 'published' }, ...[null, 'Rice', {}, [null], ['Rice']].map((dishes) => ({ status: 'published', dishes })),
      ...[...['name', 'vegetarian', 'allergens', 'price_minor', 'portions'].map(without), ...[-1, 10.5, '450', null].map((v) => ({ ...one, price_minor: v })), ...[-1, 2.5, 'many', null].map((v) => ({ ...one, portions: v })),
        { ...one, vegetarian: 'true' }, { ...one, allergens: 'milk' }, { ...one, name: '' }].map((x) => ({ status: 'published', dishes: [dish('Beans'), x] }))];
    for (const body of bodies) refused(await call(ctx, 'PUT', `/menus/${d}`, { key: k.key, body }), `a menu ${JSON.stringify(body)}`);
    eq((await readMenu(ctx, d)).status, 404, 'nothing was written'); works(await writeMenu(ctx, k, d, 'published', [one]), 200, 'a good menu');
  }),
  T('input', 'days and months that do not exist', async (ctx) => {
    const k = await cook(ctx), f = await family(ctx, { money: 0 }), y = randomInt(2036, 2090);
    for (const d of [`${y}-02-30`, `${y}-06-31`, `${y}-13-10`, `${y}-00-10`, `${y}-6-1`, 'tomorrow', "2031-05-10' OR '1'='1"].map(encodeURIComponent)) {
      for (const r of [await writeMenu(ctx, k, d, 'published', [dish('Rice')]), await readMenu(ctx, d), await closeDay(ctx, d), await admin(ctx, 'GET', `/kitchen/${d}`)]) refused(r, `the day ${d}`);
    }
    for (const m of ['2031-13', '2031-00', 'soon', '2031-5', "2031-05' OR '1'='1", '']) refused(await admin(ctx, 'GET', `/accounts/${f.id}/statement?month=${encodeURIComponent(m)}`), `the month ${m}`);
    refused(await admin(ctx, 'GET', `/accounts/${f.id}/statement`), 'a statement without month');
  }),
  T('input', 'orders that make no sense', async (ctx) => {
    const u = await usual(ctx), f = await family(ctx), c = await child(ctx, f), send = (body) => call(ctx, 'POST', '/meals', { key: f.key, body, headers: { 'Idempotency-Key': randomUUID() } });
    for (const id of [undefined, null, 'x', -1, 1e30, {}, [], randomUUID()]) {
      refused(await send({ child_id: id, dish_id: u.dish.id }), `child ${JSON.stringify(id)}`);
      refused(await send({ child_id: c.id, dish_id: id }), `dish ${JSON.stringify(id)}`);
    }
    eq(await balance(ctx, f), 20000, 'balance'); eq((await mealsOf(ctx, f, u.day)).length, 0, 'meals'); await ordered(ctx, f.key, c, u.dish);
  }),
  T('input', 'bodies that are not JSON and ids that are not ids', async (ctx) => {
    const u = await usual(ctx), f = await family(ctx), c = await child(ctx, f), k = await cook(ctx), m = await ordered(ctx, f.key, c, u.dish), mark = () => ({ 'Idempotency-Key': randomUUID() });
    for (const raw of ['{"name": "Ann"', 'not json', '[]', 'null', '"text"']) {
      const places = [['POST', '/accounts', ctx.adminKey], ['POST', `/accounts/${f.id}/payments`, ctx.adminKey], ['POST', '/children', f.key], ['PUT', `/children/${c.id}`, f.key], ['PUT', `/menus/${u.day}`, k.key], ['POST', '/meals', f.key]];
      for (const r of await Promise.all(places.map(([method, path, key]) => call(ctx, method, path, { key, raw, headers: mark() })))) refused(r, `a body like ${raw}`);
    }
    for (const id of ['abc', '-1', '99999999999999999999999', "x' OR '1'='1", '00000000-0000-4000-8000-000000000000'].map(encodeURIComponent)) {
      const res = await Promise.all([
        admin(ctx, 'GET', `/accounts/${id}`), admin(ctx, 'POST', `/accounts/${id}/payments`, { amount_minor: 1000 }, mark()), call(ctx, 'PUT', `/children/${id}`, { key: f.key, body: childBody() }),
        cancel(ctx, f.key, { id }), serve(ctx, k.key, { id }), admin(ctx, 'GET', `/accounts/${id}/statement?month=2031-05`),
      ]);
      for (const r of res) refused(r, `the id ${id}`);
    }
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); eq(await statusOf(ctx, f, m), 'ordered', 'status');
  }),
  T('input', 'texts come back as they went in', async (ctx) => {
    const k = await cook(ctx);
    for (const name of [`Seán O'Brien-Núñez ${word()}`, `x'); DROP TABLE meals; -- ${word()}`, `"Ama" & <Kofi> 100% \\ \u{1F35A} ${word()}`]) {
      const a = await account(ctx, { name, role: 'cook' }); eq(a.name, name, 'name'); eq(works(await admin(ctx, 'GET', `/accounts/${a.id}`), 200, 'GET /accounts/{id}').name, name, 'name, read again');
      const f = await family(ctx, { money: 0 }), c = await child(ctx, f, { name, class: name.slice(0, 40) }); eq(c.name, name, 'name of a child'); eq(c.class, name.slice(0, 40), 'class');
      const d = await emptyDay(ctx, 400, 3000); works(await writeMenu(ctx, k, d, 'published', [dish(name)]), 200, 'menu'); eq((await readMenu(ctx, d)).json.dishes[0].name, name, 'name of a dish');
    }
    // A very long text is refused or kept whole.
    for (const long of [`${word()} ${'long name '.repeat(40)}end`, `${word()} ${'x'.repeat(100000)}`]) {
      const r = await admin(ctx, 'POST', '/accounts', { name: long, role: 'cook' });
      if (good(r)) ok(works(await admin(ctx, 'GET', `/accounts/${r.json.id}`), 200, 'GET /accounts/{id}').name === long, 'a long name was cut'); else refused(r, 'a long name');
    }
  }),
];
export const tests = all.map((t, i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, timeoutMs: 180 * SEC, ...t }));
