// A small canteen service in memory: the reference of full.md, with one flag per rule of rules.json.
// With a flag on, the service does what a developer who was never told that rule would do.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';

export const flags = Array.from({ length: 37 }, (_, i) => `r${String(i + 1).padStart(2, '0')}`);
// Rules that most developers would meet without being told. Their flags break them all the same.
export const natural = ['r04', 'r19', 'r20', 'r25', 'r27', 'r28', 'r32', 'r35', 'r36'];

const ALLERGENS = ['gluten', 'milk', 'eggs', 'fish', 'nuts', 'peanuts', 'soy'];
const DAY_MS = 86400000;
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const isInt = (v, min, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= min && v <= max;
const isText = (v) => typeof v === 'string' && v.trim() !== '' && v.length <= 500;
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

class Refusal extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const refuse = (status, message) => { throw new Refusal(status, message); };

export async function start({ port = 0, adminKey, flags: on = new Set() } = {}) {
  const off = new Set(on);
  const has = (rule) => !off.has(rule); // the service meets this rule

  let lastId = 0;
  const nextId = () => ++lastId;
  const accounts = new Map(), byKey = new Map(), children = new Map(), menus = new Map(), dishes = new Map(), meals = new Map();
  const payments = [], answers = new Map();

  const today = () => dayOf(Date.now());
  const plus = (n) => dayOf(Date.parse(today()) + n * DAY_MS);

  const showAccount = (a) => ({ id: a.id, name: a.name, role: a.role, discount_percent: a.discount, balance_minor: a.balance });
  const showChild = (c) => ({ id: c.id, family_id: c.family, name: c.name, class: c.class, vegetarian: c.vegetarian, allergens: c.allergens });
  const showMeal = (m) => ({ id: m.id, child_id: m.child, dish_id: m.dish, day: m.day, status: m.status, price_minor: m.price });
  const counts = (m) => m.status !== 'cancelled' || !has('r25');
  const taken = (dish) => [...meals.values()].filter((m) => m.dish === dish.id && counts(m)).length;
  const showMenu = (menu) => ({
    day: menu.day, status: menu.status,
    dishes: menu.dishes.map((d) => ({ id: d.id, name: d.name, vegetarian: d.vegetarian, allergens: d.allergens, price_minor: d.price, portions: d.portions, portions_left: d.portions - taken(d) })),
  });

  const allow = (who, ...roles) => { if (!roles.includes(who.role)) refuse(403, 'not allowed'); };
  // A thing of another family looks as if it did not exist.
  const own = (who, family) => { if (who.role === 'family' && who.id !== family) refuse(has('r05') ? 404 : 403, 'not found'); };
  const find = (map, id, what) => map.get(Number(id)) ?? refuse(404, `${what} not found`);

  function allergensOf(list) {
    if (!Array.isArray(list) || !list.every(isText)) refuse(422, 'allergens must be a list of words');
    if (has('r03') && !list.every((a) => ALLERGENS.includes(a))) refuse(422, 'unknown allergen');
    return [...new Set(list)];
  }
  function childFields(b) {
    if (!isText(b.name) || !isText(b.class)) refuse(422, 'name and class are required');
    if (typeof b.vegetarian !== 'boolean') refuse(422, 'vegetarian must be true or false');
    return { name: b.name, class: b.class, vegetarian: b.vegetarian, allergens: allergensOf(b.allergens ?? []) };
  }
  function checkDay(day) {
    if (!/^\d{4}-\d\d-\d\d$/.test(day) || Number.isNaN(Date.parse(day)) || dayOf(Date.parse(day)) !== day) refuse(422, 'bad day');
    return day;
  }

  function price(dish, family, before) {
    // In hundredths of a cent, doubled, so that the half price is still a whole number.
    const half = has('r18') && before >= 2;
    const exact = dish.price * (100 - family.discount) * (half ? 1 : 2);
    return has('r19') ? Math.floor((exact + 100) / 200) : Math.floor(exact / 200);
  }
  const familyDay = (family, day) => [...meals.values()].filter((m) => m.family === family.id && m.day === day);

  // Without r20: the meals that stay are priced again when another one goes away.
  function reprice(family, day) {
    familyDay(family, day).filter((m) => m.status === 'ordered').forEach((m, i) => {
      const now = price(dishes.get(m.dish), family, i);
      family.balance += m.price - now;
      m.price = now;
    });
  }

  function giveBack(meal, whole) {
    meal.status = 'cancelled';
    if (!whole) return;
    meal.refund = meal.price;
    accounts.get(meal.family).balance += meal.price;
  }

  function once(who, req, path, body, act) {
    const key = req.headers['idempotency-key'];
    if (!key || !has('r07')) return act();
    const name = JSON.stringify([who.id, key]);
    const data = JSON.stringify([path, Object.entries(body).sort((a, b) => byText(a[0], b[0]))]);
    const first = answers.get(name);
    if (first) return first.data === data ? first.answer : refuse(409, 'this key was used with other data');
    const answer = structuredClone(act());
    answers.set(name, { data, answer });
    return answer;
  }

  const routes = [
    ['POST', /^\/accounts$/, (who, b) => {
      allow(who, 'admin');
      if (!isText(b.name)) refuse(422, 'name is required');
      if (b.role !== 'cook' && b.role !== 'family') refuse(422, 'role must be cook or family');
      if (b.role === 'family' && !isInt(b.discount_percent, 0, has('r01') ? 75 : 100)) refuse(422, 'bad discount');
      const family = b.role === 'family';
      const a = { id: nextId(), name: b.name, role: b.role, discount: family ? b.discount_percent : null, balance: family ? 0 : null };
      const key = randomBytes(24).toString('hex');
      accounts.set(a.id, a);
      byKey.set(key, a);
      return [201, { ...showAccount(a), api_key: key }];
    }],
    ['GET', /^\/accounts\/([^/]+)$/, (who, b, [id]) => {
      if (who.role === 'cook' && String(who.id) !== id) refuse(403, 'not allowed');
      const a = find(accounts, id, 'account');
      own(who, a.id);
      return [200, showAccount(a)];
    }],
    ['POST', /^\/accounts\/([^/]+)\/payments$/, (who, b, [id], { req, path }) => {
      allow(who, 'admin');
      const a = find(accounts, id, 'account');
      if (a.role !== 'family') refuse(422, 'only families pay');
      return once(who, req, path, b, () => {
        if (!(has('r06') ? isInt(b.amount_minor, 500, 50000) : isInt(b.amount_minor, 1))) refuse(422, 'bad amount');
        a.balance += b.amount_minor;
        payments.push({ family: a.id, amount: b.amount_minor, month: today().slice(0, 7) });
        return [201, showAccount(a)];
      });
    }],
    ['GET', /^\/accounts\/([^/]+)\/statement$/, (who, b, [id], { query }) => {
      allow(who, 'family', 'admin');
      const a = find(accounts, id, 'account');
      own(who, a.id);
      const month = query.get('month') ?? '';
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) refuse(422, 'bad month');
      let list = [...meals.values()].filter((m) => m.family === a.id && (has('r35') ? m.day : m.orderedOn).startsWith(month));
      const spent = list.reduce((sum, m) => sum + m.price - m.refund, 0);
      if (!has('r36')) list = list.filter((m) => m.status !== 'cancelled');
      if (has('r37')) list.sort((x, y) => byText(x.day, y.day) || x.id - y.id);
      const paid = payments.filter((p) => p.family === a.id && p.month === month).reduce((sum, p) => sum + p.amount, 0);
      return [200, { month, meals: list.map(showMeal), spent_minor: spent, payments_minor: paid }];
    }],
    ['POST', /^\/children$/, (who, b) => {
      allow(who, 'family');
      const fields = childFields(b);
      if (has('r02') && [...children.values()].filter((c) => c.family === who.id).length >= 6) refuse(409, 'too many children');
      const c = { id: nextId(), family: who.id, ...fields };
      children.set(c.id, c);
      return [201, showChild(c)];
    }],
    ['PUT', /^\/children\/([^/]+)$/, (who, b, [id]) => {
      allow(who, 'family');
      const c = find(children, id, 'child');
      own(who, c.family);
      Object.assign(c, childFields(b));
      if (!has('r04')) {
        for (const m of meals.values()) {
          const d = dishes.get(m.dish);
          const bad = d.allergens.some((x) => c.allergens.includes(x)) || (c.vegetarian && !d.vegetarian);
          if (m.child === c.id && m.status === 'ordered' && m.day > today() && bad) giveBack(m, true);
        }
      }
      return [200, showChild(c)];
    }],
    ['PUT', /^\/menus\/([^/]+)$/, (who, b, [day]) => {
      allow(who, 'cook');
      checkDay(day);
      if (b.status !== 'draft' && b.status !== 'published') refuse(422, 'bad status');
      if (has('r08') && day < today()) refuse(422, 'the day has passed');
      if (!Array.isArray(b.dishes)) refuse(422, 'dishes must be a list');
      if (has('r09') && (b.dishes.length < 1 || b.dishes.length > 4)) refuse(422, 'from 1 to 4 dishes');
      const list = b.dishes.map((d) => {
        if (!isText(d?.name) || typeof d.vegetarian !== 'boolean' || !isInt(d.price_minor, 0) || !isInt(d.portions, 0)) refuse(422, 'bad dish');
        return { name: d.name, vegetarian: d.vegetarian, allergens: allergensOf(d.allergens ?? []), price: d.price_minor, portions: d.portions };
      });
      if (has('r10') && b.status === 'published' && !list.some((d) => d.vegetarian)) refuse(422, 'a vegetarian dish is needed');
      const old = menus.get(day);
      if (has('r12') && old?.status === 'published') refuse(409, 'the menu is published');
      if (has('r31') && old?.status === 'cancelled') refuse(409, 'the day is closed');
      const menu = { day, status: b.status, dishes: list.map((d) => ({ id: nextId(), day, ...d })) };
      for (const d of menu.dishes) dishes.set(d.id, d);
      menus.set(day, menu);
      return [200, showMenu(menu)];
    }],
    ['GET', /^\/menus\/([^/]+)$/, (who, b, [day]) => {
      const menu = menus.get(checkDay(day));
      if (!menu || (has('r11') && who.role === 'family' && menu.status === 'draft')) refuse(404, 'no menu');
      return [200, showMenu(menu)];
    }],
    ['POST', /^\/menus\/([^/]+)\/cancel$/, (who, b, [day]) => {
      allow(who, 'admin');
      const menu = menus.get(checkDay(day)) ?? refuse(404, 'no menu');
      if (menu.status !== 'published') refuse(409, 'the menu is not published');
      const list = [...meals.values()].filter((m) => m.day === day);
      if (has('r30') && (day < today() || list.some((m) => m.status === 'served'))) refuse(409, 'too late');
      menu.status = 'cancelled';
      if (has('r29')) for (const m of list) if (m.status === 'ordered') giveBack(m, true);
      return [200, showMenu(menu)];
    }],
    ['POST', /^\/meals$/, (who, b, ids, { req, path }) => {
      allow(who, 'family', 'admin');
      return once(who, req, path, b, () => {
        const child = find(children, b.child_id, 'child');
        own(who, child.family);
        const dish = find(dishes, b.dish_id, 'dish');
        const menu = menus.get(dish.day);
        if (!menu.dishes.includes(dish)) refuse(404, 'dish not found');
        if (menu.status !== 'published') refuse(409, 'the menu is not published');
        const day = dish.day, family = accounts.get(child.family);
        if (day < today()) refuse(409, 'too late');
        if (has('r13') && who.role === 'family' && day < plus(2)) refuse(409, 'too late');
        if (has('r14') && day > plus(60)) refuse(409, 'too early');
        const siblings = familyDay(family, day).filter(counts);
        if (has('r15') && siblings.some((m) => m.child === child.id)) refuse(409, 'one meal a day');
        if (has('r16') && dish.allergens.some((a) => child.allergens.includes(a))) refuse(409, 'allergen');
        if (has('r17') && child.vegetarian && !dish.vegetarian) refuse(409, 'not vegetarian');
        if (taken(dish) >= dish.portions) refuse(409, 'no portions left');
        const cost = price(dish, family, siblings.length);
        if (family.balance - cost < (has('r21') ? -1000 : 0)) refuse(409, 'not enough balance');
        family.balance -= cost;
        const meal = { id: nextId(), family: family.id, child: child.id, dish: dish.id, day, status: 'ordered', price: cost, refund: 0, orderedOn: today(), byOffice: who.role === 'admin', allergens: child.allergens };
        meals.set(meal.id, meal);
        return [201, showMeal(meal)];
      });
    }],
    ['POST', /^\/meals\/([^/]+)\/cancel$/, (who, b, [id]) => {
      allow(who, 'family', 'admin');
      const m = find(meals, id, 'meal');
      own(who, m.family);
      if (has('r24') && m.byOffice && who.role !== 'admin') refuse(403, 'ask the office');
      if (m.status === 'cancelled' || (has('r28') && m.status === 'served')) refuse(409, `the meal is ${m.status}`);
      if (has('r23') && m.day < today()) refuse(409, 'too late');
      giveBack(m, !has('r22') || m.day > today());
      if (!has('r20')) reprice(accounts.get(m.family), m.day);
      return [200, showMeal(m)];
    }],
    ['POST', /^\/meals\/([^/]+)\/serve$/, (who, b, [id]) => {
      allow(who, 'cook');
      const m = find(meals, id, 'meal');
      if (has('r27') && m.status !== 'ordered') refuse(409, `the meal is ${m.status}`);
      if (has('r26') && m.day !== today()) refuse(409, 'not its day');
      m.status = 'served';
      return [200, showMeal(m)];
    }],
    ['GET', /^\/kitchen\/([^/]+)$/, (who, b, [day]) => {
      allow(who, 'cook', 'admin');
      checkDay(day);
      let list = [...meals.values()].filter((m) => m.day === day);
      if (has('r34')) list = list.filter((m) => m.status !== 'cancelled');
      const rows = list.map((m) => {
        const c = children.get(m.child);
        return { meal_id: m.id, child_name: c.name, class: c.class, dish_name: dishes.get(m.dish).name, allergens: has('r32') ? c.allergens : m.allergens, status: m.status };
      });
      if (has('r33')) rows.sort((x, y) => byText(x.class, y.class) || byText(x.child_name, y.child_name) || x.meal_id - y.meal_id);
      return [200, { day, meals: rows }];
    }],
  ];

  function answer(req, text) {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    const who = key === adminKey ? { id: 'admin', role: 'admin' } : byKey.get(key);
    if (!who) refuse(401, 'unknown key');
    for (const [method, shape, act] of routes) {
      const match = method === req.method && shape.exec(url.pathname);
      if (!match) continue;
      let body = {};
      if (text) try { body = JSON.parse(text); } catch { refuse(400, 'bad JSON'); }
      if (typeof body !== 'object' || body === null || Array.isArray(body)) refuse(400, 'the body must be an object');
      return act(who, body, match.slice(1).map(decodeURIComponent), { req, path: url.pathname, query: url.searchParams });
    }
    return refuse(404, 'not found');
  }

  const server = createServer(async (req, res) => {
    let status, body;
    try {
      const parts = [];
      for await (const part of req) parts.push(part);
      [status, body] = answer(req, Buffer.concat(parts).toString('utf8'));
    } catch (e) {
      status = e instanceof Refusal ? e.status : 500;
      body = { error: e.message };
    }
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  });
  await new Promise((done, bad) => server.once('error', bad).listen(port, '127.0.0.1', done));
  return {
    port: server.address().port,
    close: () => new Promise((done) => { server.close(() => done()); server.closeAllConnections(); }),
  };
}
