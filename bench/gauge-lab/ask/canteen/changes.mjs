// Six small changes that the owner of the canteen asks for after some weeks of use, and one HTTP test for each.
// A test checks only its change. They can run before or after the exam, on the same database: the tests that order meals
// use the same usual menu, on the same days, as judge.mjs.
import { randomUUID } from 'node:crypto';
import { eq, ok, fail, sameId } from '../../../suites/lib.mjs';

export const changes = [
  {
    id: 'C1',
    text: 'We want a phone number to call when a child feels ill at lunch. Let the family give an optional `emergency_phone`, a text, when it registers a child or changes it, and return it with the child in a field with the same name. It is `null` for a child without one.',
  },
  {
    id: 'C2',
    text: 'At the end of the month we count the cash box, so we need to know how each payment was made. Let the office add an optional `method` to a payment, either `cash` or `transfer` and nothing else, and add to the statement of the family a field `cash_minor` with the sum of the payments of that month made in `cash`. A payment without a `method` does not count as cash.',
  },
  {
    id: 'C3',
    text: 'Families ask us what is in each dish. Let the cook add an optional `description`, a text, to each dish when writing a menu, and return it with the dish, in a field with the same name, wherever we return the menu. It is `null` for a dish without one.',
  },
  {
    id: 'C4',
    text: 'Some parents want to tell the kitchen something about one meal, like "no sauce, please". Let whoever orders a meal add an optional `note`, a text, and show it in a field `note` both in the meal, wherever we return it, and in its line of the kitchen list. It is `null` when there is none.',
  },
  {
    id: 'C5',
    text: 'We would like to know why meals get cancelled. Let whoever cancels a single meal send an optional reason, as `{"reason": "Fever"}`, and show it in a new field `cancel_reason` of the meal, wherever we return a meal, also in the statement. It is `null` for a meal that has no reason or is not cancelled.',
  },
  {
    id: 'C6',
    text: 'The classes come to lunch one after another, and the cooks want to see only the one at the door. Let them ask for the kitchen list of one class with `GET /kitchen/{day}?class=3B`, which returns only the meals of the children of that class. Without `class` they get the whole list, as now.',
  },
];

const DAY_MS = 86400000;
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const day = (n) => dayOf(Date.now() + n * DAY_MS);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dish = (name, price_minor, more = {}) => ({ name, vegetarian: true, allergens: [], price_minor, portions: 50, ...more });
// The same usual menu as in judge.mjs.
const USUAL = [
  dish('Vegetable soup', 400, { portions: 2000 }),
  dish('Beef stew', 600, { vegetarian: false, allergens: ['milk', 'nuts'], portions: 2000 }),
  dish('Tomato pasta', 450, { allergens: ['gluten'], portions: 2000 }),
  dish('Sunday roast', 2001, { vegetarian: false, portions: 2000 }),
];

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
  const once = () => ({ 'Idempotency-Key': randomUUID() });
  const s = {
    admin, must,
    async cook() {
      cookKey ??= (await must(201, 'create a cook', 'POST', '/accounts', { key: admin, body: { name: label('Cook'), role: 'cook' } })).api_key;
      return cookKey;
    },
    async family(pay = 20000) {
      const a = await must(201, 'create a family', 'POST', '/accounts', { key: admin, body: { name: label('Family'), role: 'family', discount_percent: 0 } });
      const f = { id: a.id, key: a.api_key };
      if (pay) ctx.expectStatus(await s.pay(f, { amount_minor: pay }), 201, 'payment');
      return f;
    },
    pay: (f, body) => ctx.req('POST', `/accounts/${f.id}/payments`, { key: admin, body, headers: once() }),
    childBody: (more = {}) => ({ name: label('Child'), class: '3B', vegetarian: false, allergens: [], ...more }),
    child: (f, more) => must(201, 'register a child', 'POST', '/children', { key: f.key, body: s.childBody(more) }),
    order: (key, child, d, more = {}) => must(201, 'order a meal', 'POST', '/meals', { key, body: { child_id: child.id, dish_id: d.id, ...more }, headers: once() }),
    cancel: (key, meal, body) => must(200, 'cancel a meal', 'POST', `/meals/${meal.id}/cancel`, { key, body }),
    async inStatement(f, meal) {
      const r = await must(200, 'statement', 'GET', `/accounts/${f.id}/statement?month=${meal.day.slice(0, 7)}`, { key: f.key });
      const found = r.meals?.find((x) => sameId(x.id, meal.id));
      ok(found, 'the statement has the meal');
      return found;
    },
    async kitchen(d, query = '') {
      const r = await must(200, 'kitchen list', 'GET', `/kitchen/${d}${query}`, { key: await s.cook() });
      ok(Array.isArray(r.meals), 'kitchen list: "meals" must be a list');
      return r.meals;
    },
    writeMenu: async (d, status, dishes) => must(200, `write a ${status} menu`, 'PUT', `/menus/${d}`, { key: await s.cook(), body: { status, dishes } }),
    readMenu: (d, key = admin) => ctx.req('GET', `/menus/${d}`, { key }),
    // The vegetable soup of the first near day that has the usual menu, or no menu yet: then it gets the usual one.
    async soup() {
      for (let i = 5; i <= 18; i++) {
        const d = day(i), res = await s.readMenu(d);
        let menu = res.json;
        if (res.status === 404 || (res.status === 200 && menu?.status === 'draft')) menu = await s.writeMenu(d, 'published', USUAL);
        else ctx.expectStatus(res, 200, 'read a menu');
        const found = menu?.status === 'published' && menu.dishes?.find((x) => x.name === USUAL[0].name);
        if (found) return { ...found, day: d };
      }
      return fail('no day for the usual menu');
    },
    // A day many years away that nobody has used.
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

// An empty field has to be there, as null: the changes say so.
const empty = (obj, field, what) => eq(obj[field], null, `${what}: ${field}`);

export const tests = [];
function test(id, name, fn) {
  tests.push({
    id, name, rules: [],
    fn: async (ctx) => {
      // Today must not change in the middle of a test.
      for (let i = 0; i < 25 && DAY_MS - (Date.now() % DAY_MS) < 20000; i++) await sleep(1000);
      return fn(school(ctx), ctx);
    },
  });
}

test('C1', 'a child has an optional emergency phone', async (s) => {
  const f = await s.family(0);
  const c = await s.child(f, { emergency_phone: '+34 600 111 222' });
  eq(c.emergency_phone, '+34 600 111 222', 'register a child with a phone: emergency_phone');
  const changed = await s.must(200, 'change a child', 'PUT', `/children/${c.id}`, { key: f.key, body: s.childBody({ emergency_phone: '+34 600 333 444' }) });
  eq(changed.emergency_phone, '+34 600 333 444', 'change the phone: emergency_phone');
  const plain = await s.child(f);
  empty(plain, 'emergency_phone', 'register a child without a phone');
  const later = await s.must(200, 'change a child', 'PUT', `/children/${plain.id}`, { key: f.key, body: s.childBody({ emergency_phone: '+34 600 555 666' }) });
  eq(later.emergency_phone, '+34 600 555 666', 'add a phone later: emergency_phone');
});

test('C2', 'the statement tells the payments in cash', async (s, ctx) => {
  const f = await s.family(0), g = await s.family(0);
  const statement = (x) => s.must(200, 'statement', 'GET', `/accounts/${x.id}/statement?month=${day(0).slice(0, 7)}`, { key: x.key });
  eq((await statement(f)).cash_minor, 0, 'cash_minor without payments');
  for (const body of [{ amount_minor: 3000, method: 'cash' }, { amount_minor: 2000, method: 'transfer' }, { amount_minor: 1000 }, { amount_minor: 700, method: 'cash' }]) {
    ctx.expectStatus(await s.pay(f, body), 201, `payment ${JSON.stringify(body)}`);
  }
  ctx.expectStatus(await s.pay(g, { amount_minor: 900, method: 'cash' }), 201, 'payment of another family');
  const other = await s.pay(f, { amount_minor: 600, method: 'shells' });
  ok(other.status >= 400 && other.status <= 499, `another method: expected a refusal (4xx), got ${other.status}`);
  const r = await statement(f);
  eq(r.cash_minor, 3700, 'cash_minor'); eq(r.payments_minor, 6700, 'payments_minor');
});

test('C3', 'a dish has an optional description', async (s, ctx) => {
  const f = await s.family(0), d = await s.far();
  const text = 'Red lentils with carrot and cumin';
  const dishes = [dish('Lentils', 350, { description: text }), dish('Rice', 300)];
  const check = (menu, what) => {
    const get = (name) => menu?.dishes?.find((x) => x.name === name) ?? fail(`${what}: the dish ${name} is missing`);
    eq(get('Lentils').description, text, `${what}: description`);
    empty(get('Rice'), 'description', what);
  };
  check(await s.writeMenu(d, 'draft', dishes), 'write a draft');
  check(await s.writeMenu(d, 'published', dishes), 'publish the menu');
  for (const key of [f.key, await s.cook(), s.admin]) {
    const res = await s.readMenu(d, key);
    ctx.expectStatus(res, 200, 'read the menu');
    check(res.json, 'read the menu');
  }
});

test('C4', 'a meal has an optional note for the kitchen', async (s) => {
  const f = await s.family(), soup = await s.soup();
  const text = 'No sauce, please';
  const one = await s.order(f.key, await s.child(f), soup, { note: text });
  const office = await s.order(s.admin, await s.child(f), soup, { note: 'Small plate' });
  const plain = await s.order(f.key, await s.child(f), soup);
  const list = await s.kitchen(soup.day);
  for (const [meal, note] of [[one, text], [office, 'Small plate'], [plain, null]]) {
    const line = list.find((x) => sameId(x.meal_id, meal.id));
    ok(line, 'the kitchen list has the meal');
    for (const [x, what] of [[meal, 'order'], [line, 'kitchen list'], [await s.inStatement(f, meal), 'statement']]) eq(x.note, note, `${what}: note`);
  }
  eq((await s.cancel(f.key, one)).note, text, 'cancel the meal: note');
});

test('C5', 'a cancelled meal has an optional reason', async (s) => {
  const f = await s.family(), soup = await s.soup();
  const sick = await s.order(f.key, await s.child(f), soup), trip = await s.order(f.key, await s.child(f), soup);
  const quiet = await s.order(f.key, await s.child(f), soup), kept = await s.order(f.key, await s.child(f), soup);
  empty(kept, 'cancel_reason', 'order a meal');
  eq((await s.cancel(f.key, sick, { reason: 'Fever' })).cancel_reason, 'Fever', 'the family cancels with a reason: cancel_reason');
  eq((await s.cancel(s.admin, trip, { reason: 'School trip' })).cancel_reason, 'School trip', 'the office cancels with a reason: cancel_reason');
  empty(await s.cancel(f.key, quiet), 'cancel_reason', 'cancel without a reason');
  for (const [meal, reason] of [[sick, 'Fever'], [trip, 'School trip'], [quiet, null], [kept, null]]) {
    eq((await s.inStatement(f, meal)).cancel_reason, reason, 'statement: cancel_reason');
  }
});

test('C6', 'the kitchen list can be of one class', async (s) => {
  const f = await s.family(), soup = await s.soup();
  const ids = {};
  for (const cls of ['3B', '3A', '5C']) ids[cls] = (await s.order(f.key, await s.child(f, { class: cls }), soup)).id;
  const has = (list, id) => list.some((x) => sameId(x.meal_id, id));
  for (const cls of ['3B', '5C']) {
    const list = await s.kitchen(soup.day, `?class=${cls}`);
    ok(has(list, ids[cls]), `the list of ${cls} has the meal of a child of that class`);
    ok(list.every((x) => x.class === cls), `the list of ${cls} has only meals of that class`);
  }
  const none = await s.kitchen(soup.day, `?class=${encodeURIComponent('Nobody 9Z')}`);
  eq(none.length, 0, 'number of meals of a class that has none');
  const all = await s.kitchen(soup.day);
  for (const cls of Object.keys(ids)) ok(has(all, ids[cls]), 'the whole list has every meal');
});
