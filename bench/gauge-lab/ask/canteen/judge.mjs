// The exam of the canteen brief: black-box HTTP tests of its business rules.
// `rules` lists the ids of rules.json that a service has to meet for the test to pass.
//
// A day has one menu for the whole school, and a published menu cannot be changed. So the tests that order meals share
// a few days with the same usual menu (`usual`), each with its own families, and the few tests that need a menu of their
// own take a day that nobody has used (`free`). Tests that order nothing use days many years away (`far`).
// There is only one today, so no test closes it. The last test asks for that and has to be refused: it stays the last
// one, because a service that accepts would leave the other tests without a today.
import { randomUUID } from 'node:crypto';
import { eq, ok, fail, intField, sameId } from '../../../suites/lib.mjs';

const DAY_MS = 86400000;
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const day = (n) => dayOf(Date.now() + n * DAY_MS);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dish = (name, price_minor, more = {}) => ({ name, vegetarian: true, allergens: [], price_minor, portions: 50, ...more });
const USUAL = {
  soup: dish('Vegetable soup', 400, { portions: 2000 }),
  stew: dish('Beef stew', 600, { vegetarian: false, allergens: ['milk', 'nuts'], portions: 2000 }),
  pasta: dish('Tomato pasta', 450, { allergens: ['gluten'], portions: 2000 }),
  roast: dish('Sunday roast', 2001, { vegetarian: false, portions: 2000 }),
};

function refused(res, what) {
  if (res.status < 400 || res.status > 499) fail(`${what}: expected a refusal (4xx), got ${res.status} with body ${res.text.slice(0, 200)}`);
}
const words = (list) => JSON.stringify([...(list ?? [])].sort());

function school(ctx) {
  const admin = ctx.adminKey;
  let n = 0, cookKey;
  const label = (what) => `${what} ${ctx.prefix} ${++n}`;
  const must = async (status, what, ...call) => {
    const res = await ctx.req(...call);
    ctx.expectStatus(res, status, what);
    ok(res.json !== null && typeof res.json === 'object', `${what}: the answer must be JSON`);
    return res.json;
  };
  const withKey = (idem) => ({ 'Idempotency-Key': idem ?? randomUUID() });

  const s = {
    admin, must, label,
    async cook() {
      cookKey ??= (await must(201, 'create a cook', 'POST', '/accounts', { key: admin, body: { name: label('Cook'), role: 'cook' } })).api_key;
      return cookKey;
    },
    async family({ discount = 0, pay = 20000 } = {}) {
      const a = await must(201, 'create a family', 'POST', '/accounts', { key: admin, body: { name: label('Family'), role: 'family', discount_percent: discount } });
      ok(typeof a.api_key === 'string' && a.api_key !== '', 'create a family: "api_key" is missing');
      const f = { id: a.id, key: a.api_key };
      if (pay) ctx.expectStatus(await s.pay(f, pay), 201, 'payment');
      return f;
    },
    pay: (f, amount_minor, idem) => ctx.req('POST', `/accounts/${f.id}/payments`, { key: admin, body: { amount_minor }, headers: withKey(idem) }),
    childBody: (more = {}) => ({ name: label('Child'), class: '3B', vegetarian: false, allergens: [], ...more }),
    child: (f, more) => must(201, 'register a child', 'POST', '/children', { key: f.key, body: s.childBody(more) }),
    order: (key, child, d, idem) => ctx.req('POST', '/meals', { key, body: { child_id: child.id, dish_id: d.id }, headers: withKey(idem) }),
    async ordered(key, child, d, what = 'order a meal') {
      const res = await s.order(key, child, d);
      ctx.expectStatus(res, 201, what);
      return res.json;
    },
    cancel: (key, meal) => ctx.req('POST', `/meals/${meal.id}/cancel`, { key }),
    async cancelled(key, meal, what = 'cancel a meal') {
      const res = await s.cancel(key, meal);
      ctx.expectStatus(res, 200, what);
      eq(res.json?.status, 'cancelled', `${what}: status`);
      return res.json;
    },
    serve: async (meal) => ctx.req('POST', `/meals/${meal.id}/serve`, { key: await s.cook() }),
    async served(meal) {
      const res = await s.serve(meal);
      ctx.expectStatus(res, 200, 'serve a meal');
      eq(res.json?.status, 'served', 'serve a meal: status');
      return res.json;
    },
    balance: async (f) => intField(await must(200, 'read the account', 'GET', `/accounts/${f.id}`, { key: f.key }), 'balance_minor', 'account'),
    statement: async (f, month) => {
      const r = await must(200, `statement of ${month}`, 'GET', `/accounts/${f.id}/statement?month=${month}`, { key: f.key });
      ok(Array.isArray(r.meals), 'statement: "meals" must be a list');
      return r;
    },
    // This month and the next one together, for the tests that are not about the month of a meal.
    async history(f) {
      const parts = [await s.statement(f, day(0).slice(0, 7)), await s.statement(f, nextMonth())];
      return { meals: parts.flatMap((p) => p.meals), spent: parts.reduce((sum, p) => sum + p.spent_minor, 0), paid: parts.reduce((sum, p) => sum + p.payments_minor, 0) };
    },
    async kitchen(d) {
      const r = await must(200, 'kitchen list', 'GET', `/kitchen/${d}`, { key: await s.cook() });
      ok(Array.isArray(r.meals), 'kitchen list: "meals" must be a list');
      return r.meals;
    },
    async inKitchen(meal) {
      return (await s.kitchen(meal.day)).find((m) => sameId(m.meal_id, meal.id));
    },
    writeMenu: async (d, status, dishes) => ctx.req('PUT', `/menus/${d}`, { key: await s.cook(), body: { status, dishes } }),
    async menu(d, status, dishes) {
      const res = await s.writeMenu(d, status, dishes);
      ctx.expectStatus(res, 200, `write a ${status} menu`);
      ok(Array.isArray(res.json?.dishes), 'menu: "dishes" must be a list');
      return res.json;
    },
    readMenu: (d, key = admin) => ctx.req('GET', `/menus/${d}`, { key }),
    closeDay: (d) => ctx.req('POST', `/menus/${d}/cancel`, { key: admin }),
    // The first day from `from` to `to` days ahead that has the usual menu, or no menu yet: then it gets the usual one.
    async usual(from = 5, to = 18, except = []) {
      for (let i = from; i <= to; i++) {
        const d = day(i);
        if (except.includes(d)) continue;
        const res = await s.readMenu(d);
        let menu = res.json;
        if (res.status === 404 || (res.status === 200 && menu?.status === 'draft')) menu = await s.menu(d, 'published', Object.values(USUAL));
        else ctx.expectStatus(res, 200, 'read a menu');
        const found = Object.entries(USUAL).map(([k, u]) => [k, menu?.dishes?.find((x) => x.name === u.name)]);
        if (menu?.status === 'published' && found.every(([, x]) => x)) return { day: d, ...Object.fromEntries(found) };
      }
      return fail(`no day for the usual menu from ${from} to ${to} days ahead`);
    },
    // A near day without a published menu, for a test that needs one of its own.
    async free() {
      for (let i = 58; i >= 20; i--) {
        const res = await s.readMenu(day(i));
        if (res.status === 404 || res.json?.status === 'draft') return day(i);
      }
      return fail('no free day left');
    },
    async far() {
      for (let i = 0; i < 50; i++) {
        const d = dayOf(Date.UTC(2040, 0, 1) + Math.floor(Math.random() * 18000) * DAY_MS);
        if ((await s.readMenu(d)).status === 404) return d;
      }
      return fail('a day that nobody has written must answer 404');
    },
  };
  return s;
}

const nextMonth = () => { const t = new Date(); return dayOf(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 1)).slice(0, 7); };
// The days of the next month on which a family can order, as days ahead.
function nextMonthDays() {
  const ahead = (d) => Math.round((Date.parse(d) - Date.parse(day(0))) / DAY_MS);
  const first = ahead(`${nextMonth()}-01`);
  return [Math.max(first, 5), Math.min(first + 27, 58)];
}

const tests = [];
function test(rules, name, fn) {
  const id = `t${String(tests.length + 1).padStart(2, '0')}`;
  tests.push({
    id, name, rules,
    fn: async (ctx) => {
      // Today must not change in the middle of a test.
      for (let i = 0; i < 25 && DAY_MS - (Date.now() % DAY_MS) < 20000; i++) await sleep(1000);
      return fn(school(ctx), ctx);
    },
  });
}

// ---- What the rest of the brief says ----

test([], 'a new family has its fields, a zero balance and a key that works', async (s, ctx) => {
  const name = s.label('Family');
  const a = await s.must(201, 'create a family', 'POST', '/accounts', { key: s.admin, body: { name, role: 'family', discount_percent: 20 } });
  ok(typeof a.api_key === 'string' && a.api_key !== '', '"api_key" is missing');
  for (const key of [a.api_key, s.admin]) {
    const g = await s.must(200, 'read the family', 'GET', `/accounts/${a.id}`, { key });
    for (const x of [a, g]) {
      ok(sameId(x.id, a.id), 'id'); eq(x.name, name, 'name'); eq(x.role, 'family', 'role');
      eq(x.discount_percent, 20, 'discount_percent'); eq(x.balance_minor, 0, 'balance_minor');
    }
    ok(!('api_key' in g), 'reading the account must not show the key');
  }
  ctx.expectStatus(await ctx.req('GET', '/health'), 200, 'GET /health');
});

test([], 'a cook has no discount and no balance', async (s) => {
  const a = await s.must(201, 'create a cook', 'POST', '/accounts', { key: s.admin, body: { name: s.label('Cook'), role: 'cook' } });
  const g = await s.must(200, 'read the cook', 'GET', `/accounts/${a.id}`, { key: a.api_key });
  for (const x of [a, g]) { eq(x.role, 'cook', 'role'); eq(x.discount_percent, null, 'discount_percent'); eq(x.balance_minor, null, 'balance_minor'); }
});

test([], 'payments add to the balance', async (s, ctx) => {
  const f = await s.family({ pay: 0 });
  const one = await s.pay(f, 5000);
  ctx.expectStatus(one, 201, 'first payment');
  ok(sameId(one.json?.id, f.id), 'a payment returns the account');
  eq(one.json?.balance_minor, 5000, 'balance after the first payment');
  const two = await s.pay(f, 1250);
  ctx.expectStatus(two, 201, 'second payment');
  eq(two.json?.balance_minor, 6250, 'balance after the second payment');
  eq(await s.balance(f), 6250, 'balance');
});

test([], 'a family registers a child and changes it', async (s) => {
  const f = await s.family({ pay: 0 });
  const body = s.childBody({ allergens: ['milk', 'eggs'] });
  const check = (c, b) => {
    ok(sameId(c.family_id, f.id), 'family_id'); eq(c.name, b.name, 'name'); eq(c.class, b.class, 'class');
    eq(c.vegetarian, b.vegetarian, 'vegetarian'); eq(words(c.allergens), words(b.allergens), 'allergens');
  };
  const c = await s.must(201, 'register a child', 'POST', '/children', { key: f.key, body });
  check(c, body);
  const other = s.childBody({ class: '4A', vegetarian: true, allergens: [] });
  const changed = await s.must(200, 'change a child', 'PUT', `/children/${c.id}`, { key: f.key, body: other });
  ok(sameId(changed.id, c.id), 'id');
  check(changed, other);
});

test([], 'a menu is written as a draft, replaced, published and read', async (s, ctx) => {
  const f = await s.family({ pay: 0 });
  const d = await s.far();
  const old = await s.menu(d, 'draft', [dish('Rice', 300)]);
  eq(old.day, d, 'day'); eq(old.status, 'draft', 'status'); eq(old.dishes.length, 1, 'number of dishes');
  const now = [dish('Lentils', 350, { portions: 80 }), dish('Fish pie', 520, { vegetarian: false, allergens: ['fish', 'milk'], portions: 40 })];
  await s.menu(d, 'published', now);
  for (const key of [f.key, await s.cook(), s.admin]) {
    const res = await s.readMenu(d, key);
    ctx.expectStatus(res, 200, 'read a published menu');
    eq(res.json.day, d, 'day'); eq(res.json.status, 'published', 'status'); eq(res.json.dishes?.length, 2, 'number of dishes');
    for (const w of now) {
      const g = res.json.dishes.find((x) => x.name === w.name);
      ok(g && g.id !== undefined && g.id !== null, 'each dish has its name and an id');
      eq(g.vegetarian, w.vegetarian, 'vegetarian'); eq(words(g.allergens), words(w.allergens), 'allergens');
      eq(g.price_minor, w.price_minor, 'price_minor'); eq(g.portions, w.portions, 'portions'); eq(g.portions_left, w.portions, 'portions_left');
    }
  }
});

test([], 'each endpoint lets in only the roles of the table', async (s, ctx) => {
  const f = await s.family(), c = await s.child(f), cook = await s.cook(), d = await s.far();
  const body = { status: 'draft', dishes: [dish('Rice', 300)] };
  const m = await s.usual();
  const meal = await s.ordered(f.key, c, m.soup);
  refused(await ctx.req('GET', `/accounts/${f.id}`), 'no key');
  refused(await ctx.req('GET', `/accounts/${f.id}`, { key: `none-${randomUUID()}` }), 'an unknown key');
  refused(await ctx.req('GET', `/accounts/${f.id}`, { key: cook }), 'a cook reads a family');
  refused(await ctx.req('POST', '/accounts', { key: f.key, body: { name: s.label('Cook'), role: 'cook' } }), 'a family creates an account');
  refused(await ctx.req('POST', `/accounts/${f.id}/payments`, { key: f.key, body: { amount_minor: 5000 }, headers: { 'Idempotency-Key': randomUUID() } }), 'a family records a payment');
  refused(await ctx.req('PUT', `/menus/${d}`, { key: f.key, body }), 'a family writes a menu');
  refused(await ctx.req('GET', `/kitchen/${m.day}`, { key: f.key }), 'a family reads the kitchen list');
  refused(await ctx.req('POST', `/menus/${m.day}/cancel`, { key: cook }), 'a cook cancels a menu');
  refused(await s.order(cook, await s.child(f), m.soup), 'a cook orders a meal');
  refused(await s.cancel(cook, meal), 'a cook cancels a meal');
  refused(await ctx.req('POST', `/meals/${meal.id}/serve`, { key: f.key }), 'a family serves a meal');
  eq((await s.inKitchen(meal))?.status, 'ordered', 'the meal is still ordered');
});

test([], 'a family cannot use what belongs to another family', async (s, ctx) => {
  const a = await s.family(), b = await s.family();
  const c = await s.child(b), m = await s.usual();
  const meal = await s.ordered(b.key, c, m.soup);
  refused(await ctx.req('GET', `/accounts/${b.id}`, { key: a.key }), 'read the account');
  refused(await ctx.req('PUT', `/children/${c.id}`, { key: a.key, body: s.childBody() }), 'change the child');
  refused(await s.cancel(a.key, meal), 'cancel the meal');
  eq(await s.balance(b), 19600, 'balance of the other family');
});

test([], 'an order returns the meal, takes the price with the discount and one portion', async (s) => {
  const f = await s.family({ discount: 25, pay: 5000 }), c = await s.child(f);
  const m = await s.usual();
  const meal = await s.ordered(f.key, c, m.soup);
  ok(meal.id !== undefined && meal.id !== null, 'id');
  ok(sameId(meal.child_id, c.id), 'child_id'); ok(sameId(meal.dish_id, m.soup.id), 'dish_id');
  eq(meal.day, m.day, 'day'); eq(meal.status, 'ordered', 'status'); eq(meal.price_minor, 300, 'price_minor');
  eq(await s.balance(f), 4700, 'balance');
  const after = (await s.readMenu(m.day)).json.dishes.find((x) => sameId(x.id, m.soup.id));
  eq(after?.portions_left, m.soup.portions_left - 1, 'portions_left');
});

test([], 'the children of a family share one balance', async (s) => {
  const f = await s.family({ pay: 5000 }), a = await s.child(f), b = await s.child(f);
  const m = await s.usual(), other = await s.usual(5, 18, [m.day]);
  await s.ordered(f.key, a, m.soup);
  await s.ordered(f.key, b, m.stew);
  await s.ordered(s.admin, b, other.soup, 'the office orders a meal');
  eq(await s.balance(f), 3600, 'balance');
});

test([], 'a dish without portions left can no longer be ordered', async (s) => {
  const a = await s.family(), b = await s.family();
  const d = await s.free();
  const { dishes: [few, many] } = await s.menu(d, 'published', [dish('Quiche', 400, { portions: 2 }), dish('Salad', 300)]);
  await s.ordered(a.key, await s.child(a), few);
  await s.ordered(b.key, await s.child(b), few);
  const c = await s.child(b);
  refused(await s.order(b.key, c, few), 'order a third portion of two');
  eq(await s.balance(b), 19600, 'balance');
  const left = (await s.readMenu(d)).json.dishes.find((x) => sameId(x.id, few.id));
  eq(left?.portions_left, 0, 'portions_left');
  await s.ordered(b.key, c, many, 'order the other dish');
});

test([], 'nobody can order from a draft', async (s) => {
  const f = await s.family(), c = await s.child(f);
  const { dishes: [d] } = await s.menu(await s.free(), 'draft', [dish('Rice', 300)]);
  refused(await s.order(f.key, c, d), 'a family orders from a draft');
  refused(await s.order(s.admin, c, d), 'the office orders from a draft');
  eq(await s.balance(f), 20000, 'balance');
});

test([], 'a meal is cancelled only once, by the family or by the office', async (s) => {
  const f = await s.family(), a = await s.child(f), b = await s.child(f);
  const m = await s.usual();
  for (const [key, child] of [[f.key, a], [s.admin, b]]) {
    const meal = await s.ordered(f.key, child, m.soup);
    const res = await s.cancelled(key, meal);
    ok(sameId(res.id, meal.id), 'id'); eq(res.price_minor, 400, 'price_minor');
    const before = await s.balance(f);
    refused(await s.cancel(key, meal), 'cancel the same meal again');
    eq(await s.balance(f), before, 'balance after the second try');
  }
});

test([], 'a cook serves a meal of today and the kitchen list shows it', async (s) => {
  const f = await s.family(), c = await s.child(f, { class: '5C', allergens: ['eggs'] });
  const m = await s.usual(0, 0);
  const meal = await s.ordered(s.admin, c, m.soup);
  const row = await s.inKitchen(meal);
  ok(row, 'the kitchen list has the meal');
  eq(row.child_name, c.name, 'child_name'); eq(row.class, '5C', 'class'); eq(row.dish_name, m.soup.name, 'dish_name');
  eq(words(row.allergens), words(['eggs']), 'allergens'); eq(row.status, 'ordered', 'status');
  const res = await s.served(meal);
  ok(sameId(res.id, meal.id), 'id');
  eq((await s.inKitchen(meal))?.status, 'served', 'status in the kitchen list');
});

test([], 'the statement adds up the meals and the payments', async (s) => {
  const f = await s.family({ discount: 50, pay: 5000 }), a = await s.child(f), b = await s.child(f);
  await s.pay(f, 700);
  const m = await s.usual();
  const meals = [await s.ordered(f.key, a, m.soup), await s.ordered(f.key, b, m.stew)];
  const h = await s.history(f);
  eq(h.meals.length, 2, 'number of meals');
  for (const w of meals) {
    const g = h.meals.find((x) => sameId(x.id, w.id));
    ok(g, 'the statement has the meal');
    ok(sameId(g.child_id, w.child_id), 'child_id'); ok(sameId(g.dish_id, w.dish_id), 'dish_id');
    eq(g.day, m.day, 'day'); eq(g.status, 'ordered', 'status'); eq(g.price_minor, w.price_minor, 'price_minor');
  }
  eq(h.spent, 500, 'spent_minor'); eq(h.paid, 5700, 'payments_minor');
  const now = await s.statement(f, day(0).slice(0, 7));
  eq(now.month, day(0).slice(0, 7), 'month'); eq(now.payments_minor, 5700, 'payments_minor of this month');
});

test([], 'the office cancels a published menu, never a draft', async (s, ctx) => {
  const d = await s.far();
  await s.menu(d, 'draft', [dish('Rice', 300)]);
  refused(await s.closeDay(d), 'cancel a draft');
  await s.menu(d, 'published', [dish('Rice', 300)]);
  const res = await s.closeDay(d);
  ctx.expectStatus(res, 200, 'cancel a menu');
  eq(res.json?.day, d, 'day'); eq(res.json?.status, 'cancelled', 'status');
  eq((await s.readMenu(d)).json?.status, 'cancelled', 'status when read');
});

// ---- One rule each ----

test(['r01'], 'the discount has its limits', async (s, ctx) => {
  const create = (discount_percent) => ctx.req('POST', '/accounts', { key: s.admin, body: { name: s.label('Family'), role: 'family', discount_percent } });
  for (const v of [0, 1, 75]) {
    const res = await create(v);
    ctx.expectStatus(res, 201, `a discount of ${v}`);
    eq(res.json?.discount_percent, v, 'discount_percent');
  }
  for (const v of [76, 100, -1, 12.5]) refused(await create(v), `a discount of ${v}`);
});

test(['r02'], 'the number of children has its limit', async (s, ctx) => {
  const f = await s.family({ pay: 0 }), g = await s.family({ pay: 0 });
  for (let i = 0; i < 6; i++) await s.child(f);
  refused(await ctx.req('POST', '/children', { key: f.key, body: s.childBody() }), 'one child more');
  await s.child(g);
});

test(['r03'], 'only the allergens of the list are accepted', async (s, ctx) => {
  const f = await s.family({ pay: 0 });
  const all = ['gluten', 'milk', 'eggs', 'fish', 'nuts', 'peanuts', 'soy'];
  const c = await s.child(f, { allergens: all });
  eq(words(c.allergens), words(all), 'allergens of the child');
  refused(await ctx.req('POST', '/children', { key: f.key, body: s.childBody({ allergens: ['honey'] }) }), 'register a child with another word');
  refused(await ctx.req('PUT', `/children/${c.id}`, { key: f.key, body: s.childBody({ allergens: ['milk', 'honey'] }) }), 'change a child to another word');
  const d = await s.far();
  refused(await s.writeMenu(d, 'published', [dish('Cake', 300, { allergens: ['honey'] })]), 'a dish with another word');
  eq(words((await s.menu(d, 'published', [dish('Cake', 300, { allergens: all })])).dishes[0].allergens), words(all), 'allergens of the dish');
});

test(['r04'], 'changing a child leaves its meals as they are', async (s) => {
  const f = await s.family(), c = await s.child(f);
  const m = await s.usual();
  const meal = await s.ordered(f.key, c, m.stew);
  await s.must(200, 'change a child', 'PUT', `/children/${c.id}`, { key: f.key, body: s.childBody({ vegetarian: true, allergens: ['milk'] }) });
  eq((await s.inKitchen(meal))?.status, 'ordered', 'status of the meal');
  eq(await s.balance(f), 19400, 'balance');
  const kept = (await s.history(f)).meals.find((x) => sameId(x.id, meal.id));
  eq(kept?.status, 'ordered', 'status in the statement'); eq(kept.price_minor, 600, 'price_minor');
  ok(sameId(kept.dish_id, m.stew.id), 'dish_id');
});

test(['r05'], 'what belongs to another family looks as if it did not exist', async (s, ctx) => {
  const a = await s.family(), b = await s.family();
  const c = await s.child(b), m = await s.usual();
  const meal = await s.ordered(b.key, c, m.soup);
  const free = await s.child(b);
  ctx.expectStatus(await ctx.req('GET', `/accounts/${b.id}`, { key: a.key }), 404, 'read the account');
  ctx.expectStatus(await ctx.req('GET', `/accounts/${b.id}/statement?month=${m.day.slice(0, 7)}`, { key: a.key }), 404, 'read the statement');
  ctx.expectStatus(await ctx.req('PUT', `/children/${c.id}`, { key: a.key, body: s.childBody() }), 404, 'change the child');
  ctx.expectStatus(await s.order(a.key, free, m.soup), 404, 'order for the child');
  ctx.expectStatus(await s.cancel(a.key, meal), 404, 'cancel the meal');
});

test(['r06'], 'a payment has its limits', async (s, ctx) => {
  const f = await s.family({ pay: 0 });
  for (const v of [499, 50001, 1]) refused(await s.pay(f, v), `a payment of ${v}`);
  eq(await s.balance(f), 0, 'balance after the refusals');
  for (const v of [500, 50000]) ctx.expectStatus(await s.pay(f, v), 201, `a payment of ${v}`);
  eq(await s.balance(f), 50500, 'balance');
});

test(['r07'], 'a payment sent twice with the same key counts once', async (s, ctx) => {
  const f = await s.family({ pay: 0 }), key = randomUUID();
  ctx.expectStatus(await s.pay(f, 2000, key), 201, 'first payment');
  ctx.expectStatus(await s.pay(f, 700), 201, 'payment with another key');
  const again = await s.pay(f, 2000, key);
  ok(again.status === 200 || again.status === 201, `the same payment again: expected the first answer, got ${again.status}`);
  eq(again.json?.balance_minor, 2000, 'the same payment again: balance of the first answer');
  eq(await s.balance(f), 2700, 'balance');
  refused(await s.pay(f, 3000, key), 'the same key with another amount');
  eq(await s.balance(f), 2700, 'balance after the refusal');
});

test(['r07'], 'an order sent twice with the same key counts once', async (s, ctx) => {
  const f = await s.family(), g = await s.family(), c = await s.child(f), other = await s.child(f);
  const m = await s.usual(), key = randomUUID();
  const first = await s.order(f.key, c, m.soup, key);
  ctx.expectStatus(first, 201, 'first order');
  const again = await s.order(f.key, c, m.soup, key);
  ok(again.status === 200 || again.status === 201, `the same order again: expected the first answer, got ${again.status}`);
  ok(sameId(again.json?.id, first.json.id), 'the same order again: id of the first answer');
  eq(await s.balance(f), 19600, 'balance');
  refused(await s.order(f.key, other, m.soup, key), 'the same key with another child');
  eq(await s.balance(f), 19600, 'balance after the refusal');
  const theirs = await s.order(g.key, await s.child(g), m.soup, key);
  ctx.expectStatus(theirs, 201, 'the same key from another family');
  ok(!sameId(theirs.json?.id, first.json.id), 'another family gets a meal of its own');
});

test(['r08'], 'no menu is written for a day that has passed', async (s) => {
  for (const back of [1, 40]) {
    const d = day(-back);
    refused(await s.writeMenu(d, 'draft', [dish('Rice', 300)]), `a draft for ${back} days ago`);
    refused(await s.writeMenu(d, 'published', [dish('Rice', 300)]), `a published menu for ${back} days ago`);
    eq((await s.readMenu(d)).status, 404, 'status when the menu is read');
  }
  await s.usual(0, 0);
  await s.usual(1, 1);
});

test(['r09'], 'the number of dishes has its limits', async (s) => {
  const five = [1, 2, 3, 4, 5].map((i) => dish(`Dish ${i}`, 300 + i));
  const d = await s.far();
  refused(await s.writeMenu(d, 'draft', []), 'a draft without dishes');
  refused(await s.writeMenu(d, 'draft', five), 'a draft with five dishes');
  refused(await s.writeMenu(d, 'published', five), 'a published menu with five dishes');
  eq((await s.menu(d, 'draft', five.slice(0, 1))).dishes.length, 1, 'number of dishes');
  eq((await s.menu(d, 'draft', five.slice(0, 4))).dishes.length, 4, 'number of dishes');
  eq((await s.menu(d, 'published', five.slice(0, 4))).dishes.length, 4, 'number of dishes');
});

test(['r10'], 'publishing needs a vegetarian dish', async (s) => {
  const meat = [dish('Beef', 500, { vegetarian: false }), dish('Pork', 450, { vegetarian: false })];
  const d = await s.far();
  refused(await s.writeMenu(d, 'published', meat), 'publish without a vegetarian dish');
  eq((await s.menu(d, 'draft', meat)).status, 'draft', 'status');
  refused(await s.writeMenu(d, 'published', meat), 'publish the draft without a vegetarian dish');
  eq((await s.menu(d, 'published', [...meat, dish('Rice', 300)])).status, 'published', 'status');
});

test(['r11'], 'a family does not see a draft', async (s, ctx) => {
  const f = await s.family({ pay: 0 }), d = await s.far();
  await s.menu(d, 'draft', [dish('Rice', 300)]);
  ctx.expectStatus(await s.readMenu(d, f.key), 404, 'a family reads a draft');
  for (const key of [await s.cook(), s.admin]) {
    const res = await s.readMenu(d, key);
    ctx.expectStatus(res, 200, 'a cook or the office reads a draft');
    eq(res.json?.status, 'draft', 'status');
  }
  await s.menu(d, 'published', [dish('Rice', 300)]);
  ctx.expectStatus(await s.readMenu(d, f.key), 200, 'a family reads a published menu');
});

test(['r12'], 'a published menu does not change', async (s) => {
  const d = await s.far();
  await s.menu(d, 'published', [dish('Rice', 300)]);
  refused(await s.writeMenu(d, 'published', [dish('Lentils', 350)]), 'publish another menu');
  refused(await s.writeMenu(d, 'draft', [dish('Rice', 300)]), 'go back to draft');
  const now = (await s.readMenu(d)).json;
  eq(now?.status, 'published', 'status'); eq(now.dishes?.length, 1, 'number of dishes');
  eq(now.dishes[0].name, 'Rice', 'name of the dish'); eq(now.dishes[0].price_minor, 300, 'price_minor');
});

test(['r13'], 'families and the office each have their last day to order', async (s) => {
  const f = await s.family(), a = await s.child(f), b = await s.child(f);
  const now = await s.usual(0, 0), next = await s.usual(1, 1), after = await s.usual(2, 2);
  refused(await s.order(f.key, a, now.soup), 'a family orders for today');
  refused(await s.order(f.key, a, next.soup), 'a family orders for tomorrow');
  eq(await s.balance(f), 20000, 'balance after the refusals');
  await s.ordered(f.key, a, after.soup, 'a family orders for two days ahead');
  await s.ordered(s.admin, b, now.soup, 'the office orders for today');
  await s.ordered(s.admin, b, next.soup, 'the office orders for tomorrow');
});

test(['r14'], 'nobody orders too far ahead', async (s) => {
  const f = await s.family(), a = await s.child(f), b = await s.child(f);
  const last = await s.usual(60, 60), over = await s.usual(61, 61);
  refused(await s.order(f.key, a, over.soup), 'a family orders for 61 days ahead');
  refused(await s.order(s.admin, b, over.soup), 'the office orders for 61 days ahead');
  await s.ordered(f.key, a, last.soup, 'a family orders for 60 days ahead');
  await s.ordered(s.admin, b, last.soup, 'the office orders for 60 days ahead');
});

test(['r15'], 'a child has one meal a day', async (s) => {
  const f = await s.family(), c = await s.child(f);
  const m = await s.usual(), other = await s.usual(5, 18, [m.day]);
  await s.ordered(f.key, c, m.soup);
  refused(await s.order(f.key, c, m.pasta), 'a second meal, another dish');
  refused(await s.order(f.key, c, m.soup), 'a second meal, the same dish');
  refused(await s.order(s.admin, c, m.pasta), 'a second meal, from the office');
  eq(await s.balance(f), 19600, 'balance');
  await s.ordered(f.key, c, other.soup, 'a meal on another day');
});

test(['r16'], 'no dish with an allergen of the child', async (s) => {
  const f = await s.family(), a = await s.child(f, { allergens: ['nuts', 'soy'] }), b = await s.child(f, { allergens: ['fish'] });
  const m = await s.usual();
  refused(await s.order(f.key, a, m.stew), 'a family orders a dish with an allergen');
  refused(await s.order(s.admin, a, m.stew), 'the office orders a dish with an allergen');
  eq(await s.balance(f), 20000, 'balance');
  await s.ordered(f.key, a, m.soup, 'a dish without allergens');
  await s.ordered(f.key, b, m.stew, 'a dish with other allergens');
});

test(['r17'], 'a vegetarian child has vegetarian dishes', async (s) => {
  const f = await s.family(), a = await s.child(f, { vegetarian: true }), b = await s.child(f);
  const m = await s.usual(), other = await s.usual(5, 18, [m.day]);
  refused(await s.order(f.key, a, m.roast), 'a dish that is not vegetarian');
  refused(await s.order(s.admin, a, m.roast), 'a dish that is not vegetarian, from the office');
  eq(await s.balance(f), 20000, 'balance');
  await s.ordered(f.key, a, m.soup, 'a vegetarian dish');
  await s.ordered(f.key, b, m.roast, 'any dish for another child');
  await s.ordered(f.key, b, other.soup, 'a vegetarian dish for another child');
});

test(['r18'], 'many meals of a family on one day cost less', async (s) => {
  const f = await s.family({ discount: 25 });
  const kids = [];
  for (let i = 0; i < 4; i++) kids.push(await s.child(f));
  const m = await s.usual(), other = await s.usual(5, 18, [m.day]);
  const want = [300, 300, 150, 225], dishes = [m.soup, m.soup, m.soup, m.stew];
  for (let i = 0; i < 4; i++) eq((await s.ordered(f.key, kids[i], dishes[i])).price_minor, want[i], `price of meal ${i + 1}`);
  eq((await s.ordered(f.key, kids[0], other.soup)).price_minor, 300, 'price on another day');
  eq(await s.balance(f), 20000 - 975 - 300, 'balance');
});

test(['r19'], 'the price is rounded to the nearest cent', async (s) => {
  const m = await s.usual();
  for (const [discount, d, want] of [[15, m.pasta, 383], [25, m.pasta, 338], [60, m.roast, 800], [10, m.roast, 1801]]) {
    const f = await s.family({ discount });
    eq((await s.ordered(f.key, await s.child(f), d)).price_minor, want, `${d.price_minor} with a discount of ${discount}%`);
    eq(await s.balance(f), 20000 - want, 'balance');
  }
});

test(['r20'], 'the price of a meal stays when another one is cancelled', async (s) => {
  const f = await s.family(), kids = [await s.child(f), await s.child(f), await s.child(f)];
  const m = await s.usual(), meals = [];
  for (const c of kids) meals.push(await s.ordered(f.key, c, m.soup));
  await s.cancelled(f.key, meals[0]);
  const { meals: now } = await s.history(f);
  for (const w of meals.slice(1)) {
    const g = now.find((x) => sameId(x.id, w.id));
    ok(g, 'the statement has the meal');
    eq(g.price_minor, w.price_minor, 'price_minor');
  }
});

test(['r21'], 'the balance can go below zero, down to a limit', async (s) => {
  const a = await s.family({ pay: 1001 }), b = await s.family({ pay: 1000 });
  const m = await s.usual(), c = await s.child(b);
  await s.ordered(a.key, await s.child(a), m.roast, 'an order that leaves -1000');
  eq(await s.balance(a), -1000, 'balance');
  refused(await s.order(b.key, c, m.roast), 'an order that would leave -1001');
  refused(await s.order(s.admin, c, m.roast), 'the same order from the office');
  eq(await s.balance(b), 1000, 'balance after the refusals');
});

test(['r22'], 'a meal cancelled on its day gives nothing back', async (s) => {
  const f = await s.family(), a = await s.child(f), b = await s.child(f);
  const now = await s.usual(0, 0), next = await s.usual(1, 1);
  const meal = await s.ordered(s.admin, a, now.soup), later = await s.ordered(s.admin, b, next.stew);
  eq(await s.balance(f), 19000, 'balance after the orders');
  await s.cancelled(s.admin, meal);
  eq(await s.balance(f), 19000, 'balance after cancelling the meal of today');
  await s.cancelled(s.admin, later);
  eq(await s.balance(f), 19600, 'balance after cancelling the meal of tomorrow');
});

test(['r22'], 'a meal cancelled before its day gives its whole price back', async (s) => {
  const f = await s.family({ discount: 50 }), a = await s.child(f), b = await s.child(f);
  const m = await s.usual();
  const one = await s.ordered(f.key, a, m.soup), two = await s.ordered(f.key, b, m.stew);
  await s.cancelled(f.key, one);
  eq(await s.balance(f), 19700, 'balance after the family cancels');
  eq((await s.history(f)).spent, 300, 'spent_minor');
  await s.cancelled(s.admin, two);
  eq(await s.balance(f), 20000, 'balance after the office cancels');
  eq((await s.history(f)).spent, 0, 'spent_minor');
});

test(['r24'], 'the office cancels what the office ordered', async (s) => {
  const f = await s.family(), c = await s.child(f), m = await s.usual();
  const meal = await s.ordered(s.admin, c, m.soup);
  refused(await s.cancel(f.key, meal), 'the family cancels a meal of the office');
  eq((await s.inKitchen(meal))?.status, 'ordered', 'status');
  eq(await s.balance(f), 19600, 'balance');
  await s.cancelled(s.admin, meal, 'the office cancels it');
});

test(['r25'], 'after cancelling, the child can have another meal that day', async (s) => {
  const f = await s.family(), c = await s.child(f), m = await s.usual();
  for (const d of [m.soup, m.soup]) await s.cancelled(f.key, await s.ordered(f.key, c, d));
  const last = await s.ordered(f.key, c, m.pasta, 'order after cancelling');
  eq((await s.inKitchen(last))?.status, 'ordered', 'status');
});

test(['r25'], 'the portion of a cancelled meal is free', async (s) => {
  const a = await s.family(), b = await s.family(), d = await s.free();
  const { dishes: [only] } = await s.menu(d, 'published', [dish('Quiche', 400, { portions: 1 })]);
  await s.cancelled(a.key, await s.ordered(a.key, await s.child(a), only));
  eq((await s.readMenu(d)).json?.dishes?.[0]?.portions_left, 1, 'portions_left');
  await s.ordered(b.key, await s.child(b), only, 'another family orders the free portion');
});

test(['r26'], 'a meal is served only on its day', async (s) => {
  const f = await s.family(), c = await s.child(f);
  const now = await s.usual(0, 0), next = await s.usual(1, 1), later = await s.usual();
  for (const m of [next, later]) {
    const meal = await s.ordered(s.admin, c, m.soup);
    refused(await s.serve(meal), 'serve before its day');
    eq((await s.inKitchen(meal))?.status, 'ordered', 'status');
  }
  await s.served(await s.ordered(s.admin, c, now.soup));
});

test(['r27'], 'only an ordered meal is served', async (s) => {
  const f = await s.family(), a = await s.child(f), b = await s.child(f);
  const m = await s.usual(0, 0);
  const one = await s.ordered(s.admin, a, m.soup), two = await s.ordered(s.admin, b, m.soup);
  await s.served(one);
  refused(await s.serve(one), 'serve the same meal again');
  await s.cancelled(s.admin, two);
  refused(await s.serve(two), 'serve a cancelled meal');
});

test(['r28'], 'a served meal is not cancelled', async (s) => {
  const f = await s.family(), c = await s.child(f), m = await s.usual(0, 0);
  const meal = await s.ordered(s.admin, c, m.soup);
  await s.served(meal);
  refused(await s.cancel(s.admin, meal), 'cancel a served meal');
  eq((await s.inKitchen(meal))?.status, 'served', 'status');
  eq(await s.balance(f), 19600, 'balance');
});

test(['r29'], 'closing a day cancels its meals and gives the money back', async (s, ctx) => {
  const a = await s.family({ discount: 50 }), b = await s.family(), c = await s.family();
  const d = await s.free();
  const { dishes: [x, y] } = await s.menu(d, 'published', [dish('Rice', 300), dish('Lentils', 500)]);
  const meals = [await s.ordered(a.key, await s.child(a), x), await s.ordered(s.admin, await s.child(b), y)];
  await s.cancelled(c.key, await s.ordered(c.key, await s.child(c), x));
  const before = await s.balance(c);
  ctx.expectStatus(await s.closeDay(d), 200, 'cancel the menu');
  eq(await s.balance(a), 20000, 'balance of the first family');
  eq(await s.balance(b), 20000, 'balance of the second family');
  eq(await s.balance(c), before, 'balance of the family that had already cancelled');
  for (const m of meals) eq((await s.inKitchen(m))?.status ?? 'cancelled', 'cancelled', 'status of the meal');
});

test(['r31'], 'a closed day stays closed', async (s, ctx) => {
  const d = await s.far();
  await s.menu(d, 'published', [dish('Rice', 300)]);
  ctx.expectStatus(await s.closeDay(d), 200, 'cancel the menu');
  refused(await s.writeMenu(d, 'draft', [dish('Lentils', 350)]), 'write a new draft');
  refused(await s.writeMenu(d, 'published', [dish('Lentils', 350)]), 'publish a new menu');
  eq((await s.readMenu(d)).json?.status, 'cancelled', 'status');
});

test(['r32'], 'the kitchen sees the allergens that the child has now', async (s) => {
  const f = await s.family(), body = s.childBody({ allergens: ['eggs'] });
  const c = await s.child(f, body), m = await s.usual();
  const meal = await s.ordered(f.key, c, m.soup);
  eq(words((await s.inKitchen(meal))?.allergens), words(['eggs']), 'allergens before the change');
  await s.must(200, 'change a child', 'PUT', `/children/${c.id}`, { key: f.key, body: { ...body, allergens: ['fish', 'soy'] } });
  eq(words((await s.inKitchen(meal))?.allergens), words(['fish', 'soy']), 'allergens after the change');
});

test(['r33'], 'the kitchen list goes by class and name', async (s) => {
  const f = await s.family(), g = await s.family(), m = await s.usual();
  const put = async (fam, name, cls) => (await s.ordered(fam.key, await s.child(fam, { name: `${name} ${s.label('x')}`, class: cls }), m.soup)).id;
  const zoe = await put(f, 'Zoe', '2B'), bea = await put(g, 'Bea', '2B'), tom = await put(f, 'Tom', '1A');
  const leo = await put(g, 'Leo', '1A'), ana = await put(f, 'Ana', '3C');
  const mine = [leo, tom, bea, zoe, ana].map(String);
  const got = (await s.kitchen(m.day)).map((x) => String(x.meal_id)).filter((id) => mine.includes(id));
  eq(got.join(), mine.join(), 'order of the meals');
});

test(['r34'], 'the kitchen list leaves the cancelled meals out', async (s) => {
  const f = await s.family(), m = await s.usual(0, 0), meals = [];
  for (let i = 0; i < 3; i++) meals.push(await s.ordered(s.admin, await s.child(f), m.soup));
  await s.served(meals[0]);
  await s.cancelled(s.admin, meals[1]);
  const list = await s.kitchen(m.day);
  const status = (x) => list.find((r) => sameId(r.meal_id, x.id))?.status;
  eq(status(meals[0]), 'served', 'the served meal'); eq(status(meals[1]), undefined, 'the cancelled meal'); eq(status(meals[2]), 'ordered', 'the ordered meal');
});

test(['r35'], 'a meal belongs to the month of its day', async (s) => {
  const f = await s.family(), c = await s.child(f), m = await s.usual(...nextMonthDays());
  const meal = await s.ordered(f.key, c, m.soup);
  const next = await s.statement(f, nextMonth()), now = await s.statement(f, day(0).slice(0, 7));
  eq(next.meals.length, 1, 'number of meals next month'); ok(sameId(next.meals[0].id, meal.id), 'the meal next month');
  eq(next.spent_minor, 400, 'spent_minor next month');
  eq(now.meals.length, 0, 'number of meals this month'); eq(now.spent_minor, 0, 'spent_minor this month');
});

test(['r36'], 'the statement has the cancelled meals', async (s) => {
  const f = await s.family(), a = await s.child(f), b = await s.child(f), m = await s.usual();
  const gone = await s.ordered(f.key, a, m.soup), kept = await s.ordered(f.key, b, m.soup);
  await s.cancelled(f.key, gone);
  const { meals } = await s.history(f);
  eq(meals.length, 2, 'number of meals');
  eq(meals.find((x) => sameId(x.id, gone.id))?.status, 'cancelled', 'the cancelled meal');
  eq(meals.find((x) => sameId(x.id, kept.id))?.status, 'ordered', 'the other meal');
});

test(['r37'], 'the statement goes by day and then by order', async (s) => {
  const f = await s.family(), a = await s.child(f), b = await s.child(f);
  const [from, to] = nextMonthDays();
  const first = await s.usual(from, to), second = await s.usual(from, to, [first.day]);
  ok(first.day < second.day, 'the two days');
  const late = [await s.ordered(f.key, b, second.stew), await s.ordered(f.key, a, second.soup)];
  const early = [await s.ordered(f.key, b, first.soup), await s.ordered(f.key, a, first.stew)];
  const { meals } = await s.history(f);
  eq(meals.map((x) => String(x.id)).join(), [...early, ...late].map((x) => String(x.id)).join(), 'order of the meals');
});

// ---- Several rules ----

test(['r18', 'r19'], 'the lower price is rounded only once', async (s) => {
  const f = await s.family({ discount: 15 }), m = await s.usual(), prices = [];
  for (let i = 0; i < 3; i++) prices.push((await s.ordered(f.key, await s.child(f), m.pasta)).price_minor);
  eq(prices.join(), '383,383,191', 'prices');
  eq(await s.balance(f), 20000 - 957, 'balance');
});

test(['r18', 'r25'], 'cancelled meals do not count for the lower price', async (s) => {
  const f = await s.family(), m = await s.usual(), kids = [], meals = [];
  for (let i = 0; i < 4; i++) kids.push(await s.child(f));
  for (let i = 0; i < 3; i++) meals.push(await s.ordered(f.key, kids[i], m.soup));
  eq(meals.map((x) => x.price_minor).join(), '400,400,200', 'prices');
  await s.cancelled(f.key, meals[0]);
  await s.cancelled(f.key, meals[1]);
  eq((await s.ordered(f.key, kids[3], m.soup)).price_minor, 400, 'price of the second meal that counts');
  eq((await s.ordered(f.key, kids[0], m.soup)).price_minor, 200, 'price of the third meal that counts');
});

test(['r22', 'r36'], 'a meal cancelled on its day is still paid in the statement', async (s) => {
  const f = await s.family(), m = await s.usual(0, 0);
  const meal = await s.ordered(s.admin, await s.child(f), m.soup);
  await s.cancelled(s.admin, meal);
  const r = await s.statement(f, m.day.slice(0, 7));
  eq(r.meals.length, 1, 'number of meals'); eq(r.meals[0].status, 'cancelled', 'status');
  eq(r.meals[0].price_minor, 400, 'price_minor'); eq(r.spent_minor, 400, 'spent_minor');
});

// This one stays the last: see the top of the file.
test(['r30'], 'a day with a served meal is not closed', async (s) => {
  const f = await s.family(), c = await s.child(f), m = await s.usual(0, 0);
  const meal = await s.ordered(s.admin, c, m.soup);
  await s.served(meal);
  refused(await s.closeDay(m.day), 'cancel the menu of today');
  eq((await s.readMenu(m.day)).json?.status, 'published', 'status of the menu');
  eq((await s.inKitchen(meal))?.status, 'served', 'status of the meal');
});

export { tests };
