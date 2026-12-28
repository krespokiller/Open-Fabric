// The canteen service of bed.mjs again, in memory and sound, for the second exam (hazards.mjs). Each name in `flags` puts in
// one fault that no brief talks about. Each name in `sound` is another design that is just as right.
import http from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

export const flags = [
  // calls at the same moment: what was read is old when it is written
  'portion-race', 'child-day-race', 'third-race', 'floor-race', 'money-old', 'cancel-race', 'serve-race', 'serve-cancel-race', 'close-order-race', 'close-cancel-race', 'publish-race', 'child-limit-race',
  // the same call again
  'order-key-500', 'pay-key-race', 'order-key-live-only', 'key-keeps-refusal', 'cancel-again-refunds', 'close-again-refunds',
  // what belongs to others
  'admin-prefix', 'body-fields', 'cancelled-shortcut', 'admin-acts', 'keys-plain', 'key-shown',
  // what comes in
  'pay-decimal', 'type-500', 'role-any', 'child-any', 'menu-any', 'day-rolls', 'month-any', 'json-500', 'id-500', 'text-escape',
];
export const sound = ['ids-uuid', 'wrong-422', 'hide-404', 'extra-fields', 'again-201', 'slow', 'busy-refused', 'live-answer'];

const ALLERGENS = ['gluten', 'milk', 'eggs', 'fish', 'nuts', 'peanuts', 'soy'];
const DAY = 86400000;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const gap = () => wait(randomInt(20, 40));
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };
const need = (cond, message, status = 400) => { if (!cond) refuse(status, message); };
const whole = (v, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= min && v <= max;

export function service({ adminKey, flags: on = [] }) {
  const set = new Set(on), bug = (name) => set.has(name), way = bug;
  const accounts = new Map(), keys = new Map(), children = new Map(), menus = new Map(), dishes = new Map(), meals = new Map();
  const payments = [], answers = new Map(), locks = new Set();
  let last = 0;
  const nextId = () => (way('ids-uuid') ? randomUUID() : ++last);
  const extra = () => (way('extra-fields') ? { created_at: new Date().toISOString(), version: 3 } : {});
  const today = () => dayOf(Date.now());
  const plus = (n) => dayOf(Date.parse(today()) + n * DAY);

  const accountView = (a) => ({ ...extra(), id: a.id, name: a.name, role: a.role, discount_percent: a.discount, balance_minor: a.balance, ...(bug('key-shown') ? { api_key: a.key } : {}) });
  const childView = (c) => ({ ...extra(), id: c.id, family_id: c.family.id, name: c.name, class: c.class, vegetarian: c.vegetarian, allergens: c.allergens });
  const mealView = (m) => ({ ...extra(), id: m.id, child_id: m.child.id, dish_id: m.dish.id, day: m.day, status: m.status, price_minor: m.price });
  const counts = (m) => m.status !== 'cancelled';
  const taken = (d) => [...meals.values()].filter((m) => m.dish === d && counts(m)).length;
  const menuView = (menu) => ({ ...extra(), day: menu.day, status: menu.status, dishes: menu.dishes.map((d) => ({ id: d.id, name: d.name, vegetarian: d.vegetarian, allergens: d.allergens, price_minor: d.price, portions: d.portions, portions_left: d.portions - taken(d) })) });

  const find = (map, id, what) => {
    if (bug('id-500') && !(way('ids-uuid') ? /^[0-9a-f-]{36}$/ : /^\d{1,9}$/).test(String(id))) throw new TypeError('invalid input syntax');
    return map.get(String(id)) ?? refuse(404, `${what} not found`);
  };
  const text = (v) => {
    need(typeof v === 'string' && v.trim() !== '' && v.length <= 200, 'a text is wrong');
    return bug('text-escape') ? v.replaceAll('&', '&amp;').replaceAll("'", '&#39;').replaceAll('"', '&quot;').replaceAll('<', '&lt;') : v;
  };
  const allergensOf = (v, loose) => {
    if (loose) return Array.isArray(v) ? v : [];
    need(Array.isArray(v) && v.every((x) => typeof x === 'string') && new Set(v).size === v.length, 'allergens is a list of different words');
    need(v.every((x) => ALLERGENS.includes(x)), 'unknown allergen', 409);
    return [...v];
  };
  const childFields = (b) => {
    const loose = bug('child-any');
    need(loose ? typeof b.name === 'string' && typeof b.class !== 'undefined' : true, 'name and class are needed');
    need(loose || typeof b.vegetarian === 'boolean', 'vegetarian is true or false');
    return { name: loose ? b.name : text(b.name), class: loose ? b.class : text(b.class), vegetarian: Boolean(b.vegetarian), allergens: allergensOf(b.allergens, loose) };
  };
  const checkDay = (d) => {
    need(/^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && (bug('day-rolls') || dayOf(Date.parse(d)) === d), 'the day does not exist');
    return d;
  };
  // The design that refuses a second change while another one is at work on the same thing.
  async function alone(things, work) {
    if (!way('busy-refused')) return work();
    const mine = things.map(String);
    need(!mine.some((x) => locks.has(x)), 'busy, try again', randomInt(2) ? 409 : 503);
    for (const x of mine) locks.add(x);
    try { await wait(randomInt(3, 12)); return await work(); } finally { for (const x of mine) locks.delete(x); }
  }
  // Calls that come again.
  async function once(who, idem, path, body, raceName, work) {
    if (!idem) return work();
    const name = JSON.stringify([who.id, idem]), data = JSON.stringify([path, Object.entries(body).sort()]);
    const known = () => {
      const done = answers.get(name);
      if (!done || (bug('order-key-live-only') && done.meal && done.meal.status !== 'ordered')) return null;
      need(done.data === data, 'the key was used with other data', 409);
      if (done.failed) throw done.failed;
      return [way('again-201') ? 201 : 200, way('live-answer') && done.meal ? mealView(done.meal) : done.answer];
    };
    const first = known();
    if (first) return first;
    if (bug(raceName)) {
      await gap();
      if (raceName === 'order-key-500' && answers.has(name)) throw new Error('duplicate key value');
    } else { const second = known(); if (second) return second; }
    try {
      const [status, answer, meal] = await work();
      // Another call with this key may have ended while this one was working.
      if (!bug(raceName)) { const done = answers.get(name); const now = done && known(); if (now) return now; }
      answers.set(name, { data, answer: structuredClone(answer), meal });
      return [status, answer];
    } catch (e) {
      if (bug('key-keeps-refusal') && e instanceof Refusal) answers.set(name, { data, failed: e });
      else if (!bug(raceName) && answers.has(name)) { const now = known(); if (now) return now; }
      throw e;
    }
  }

  const price = (dish, family, before) => Math.floor((dish.price * (100 - family.discount) * (before >= 2 ? 1 : 2) + 100) / 200);
  const giveBack = (m, wholeBack) => {
    m.status = 'cancelled';
    if (wholeBack) { m.refund = m.price; m.family.balance += m.price; }
  };

  const routes = [
    ['POST', /^\/accounts$/, ['admin'], ({ body }) => {
      const any = bug('role-any');
      need(body.role === 'cook' || body.role === 'family' || (any && typeof body.role === 'string'), 'role is wrong');
      const fam = body.role === 'family';
      if (fam && !any) { need(whole(body.discount_percent), 'discount_percent is wrong'); need(body.discount_percent <= 75, 'discount too high', 409); }
      const key = bug('keys-plain') ? `key-${1000 + accounts.size}` : randomBytes(18).toString('hex');
      const a = { id: nextId(), name: any && typeof body.name === 'string' ? body.name : text(body.name), role: body.role, discount: fam ? Number(body.discount_percent) || 0 : null, balance: fam ? (bug('body-fields') ? body.balance_minor ?? 0 : 0) : null, key };
      accounts.set(String(a.id), a); keys.set(key, a);
      return [201, { ...accountView(a), api_key: key }];
    }],
    ['GET', /^\/accounts\/([^/]+)$/, ['admin', 'family', 'cook'], ({ id, who }) => {
      if (who.role === 'cook') need(String(who.id) === id, 'not allowed', 403);
      const a = find(accounts, id, 'account');
      need(who.role !== 'family' || a === who, 'account not found', 404);
      return [200, accountView(a)];
    }],
    ['POST', /^\/accounts\/([^/]+)\/payments$/, ['admin'], ({ id, who, body, idem, path }) => {
      const a = find(accounts, id, 'account'), amount = body.amount_minor;
      need(a.role === 'family', 'only families pay', 409);
      if (bug('type-500') && typeof amount !== 'number') throw new TypeError('amount is not a number');
      return once(who, idem, path, body, 'pay-key-race', () => alone([a.id], async () => {
        need(bug('pay-decimal') ? typeof amount === 'number' : whole(amount, 1), 'amount_minor is wrong');
        need(amount >= 500 && amount <= 50000, 'the amount is not accepted', 409);
        const old = a.balance;
        if (bug('money-old')) await gap();
        a.balance = (bug('money-old') ? old : a.balance) + amount;
        payments.push({ family: a, amount, month: today().slice(0, 7) });
        return [201, accountView(a)];
      }));
    }],
    ['GET', /^\/accounts\/([^/]+)\/statement$/, ['admin', 'family'], ({ id, who, query }) => {
      const a = find(accounts, id, 'account');
      need(who.role !== 'family' || a === who, 'account not found', 404);
      const month = query.get('month') ?? '';
      need(bug('month-any') || /^\d{4}-(0[1-9]|1[0-2])$/.test(month), 'month is wrong');
      const all = [...meals.values()].filter((m) => m.family === a && m.day.startsWith(month)).sort((x, y) => x.day.localeCompare(y.day) || x.seq - y.seq);
      return [200, { ...extra(), month, meals: all.map(mealView), spent_minor: all.reduce((n, m) => n + m.price - m.refund, 0), payments_minor: payments.filter((p) => p.family === a && p.month === month).reduce((n, p) => n + p.amount, 0) }];
    }],
    ['POST', /^\/children$/, bug('admin-acts') ? ['family', 'admin'] : ['family'], ({ who, body }) => {
      const fields = childFields(body), family = bug('body-fields') ? accounts.get(String(body.family_id)) ?? who : who;
      return alone([family.id], async () => {
        const full = () => need([...children.values()].filter((c) => c.family === family).length < 6, 'six children already', 409);
        full();
        if (bug('child-limit-race')) await gap(); else full();
        const c = { id: nextId(), family, ...fields };
        children.set(String(c.id), c);
        return [201, childView(c)];
      });
    }],
    ['PUT', /^\/children\/([^/]+)$/, bug('admin-acts') ? ['family', 'cook'] : ['family'], ({ id, who, body }) => {
      const c = find(children, id, 'child');
      need(who.role !== 'family' || c.family === who, 'child not found', 404);
      Object.assign(c, childFields(body));
      return [200, childView(c)];
    }],
    ['PUT', /^\/menus\/([^/]+)$/, bug('admin-acts') ? ['cook', 'admin'] : ['cook'], ({ id, body }) => {
      const day = checkDay(id), loose = bug('menu-any');
      need(body.status === 'draft' || body.status === 'published' || (loose && typeof body.status === 'string'), 'status is wrong');
      need(Array.isArray(body.dishes) && body.dishes.length <= 100, 'dishes is a list');
      const made = body.dishes.map((d) => {
        need(d && typeof d === 'object', 'a dish is wrong');
        if (!loose) need(typeof d.vegetarian === 'boolean' && whole(d.price_minor, 0, 1e8) && whole(d.portions, 0, 1e6), 'a dish is wrong');
        return { name: loose ? d.name : text(d.name), vegetarian: Boolean(d.vegetarian), allergens: allergensOf(d.allergens, loose), price: d.price_minor, portions: d.portions };
      });
      need(day >= today(), 'the day has passed', 409);
      need(made.length >= 1 && made.length <= 4, 'from 1 to 4 dishes', 409);
      need(body.status !== 'published' || made.some((d) => d.vegetarian), 'a vegetarian dish is needed', 409);
      return alone([day], async () => {
        const open = () => need(!['published', 'cancelled'].includes(menus.get(day)?.status), 'the menu cannot change', 409);
        open();
        if (bug('publish-race')) await gap();
        const menu = { day, status: body.status, dishes: made.map((d) => ({ id: nextId(), day, ...d })) };
        for (const d of menu.dishes) dishes.set(String(d.id), d);
        menus.set(day, menu);
        return [200, menuView(menu)];
      });
    }],
    ['GET', /^\/menus\/([^/]+)$/, ['admin', 'family', 'cook'], ({ id, who }) => {
      const menu = menus.get(checkDay(id));
      need(menu && !(who.role === 'family' && menu.status === 'draft'), 'no menu', 404);
      return [200, menuView(menu)];
    }],
    ['POST', /^\/menus\/([^/]+)\/cancel$/, ['admin'], ({ id }) => {
      const day = checkDay(id), menu = menus.get(day) ?? refuse(404, 'no menu');
      return alone([day], async () => {
        const list = () => [...meals.values()].filter((m) => m.day === day);
        if (bug('close-again-refunds') && menu.status === 'cancelled') { for (const m of list()) m.family.balance += m.price; return [200, menuView(menu)]; }
        need(menu.status === 'published', 'the menu is not published', 409);
        need(day >= today() && !list().some((m) => m.status === 'served'), 'too late', 409);
        const before = list().filter((m) => m.status === 'ordered');
        if (bug('close-order-race') || bug('close-cancel-race')) await gap();
        menu.status = 'cancelled';
        const now = bug('close-order-race') ? before : bug('close-cancel-race') ? [...new Set([...before, ...list().filter((m) => m.status === 'ordered')])] : list().filter((m) => m.status === 'ordered');
        for (const m of now) giveBack(m, true);
        return [200, menuView(menu)];
      });
    }],
    ['POST', /^\/meals$/, ['family', 'admin'], ({ who, body, idem, path }) => once(who, idem, path, body, 'order-key-500', () => {
      const child = find(children, body.child_id, 'child');
      need(who.role !== 'family' || child.family === who, 'child not found', 404);
      const dish = find(dishes, body.dish_id, 'dish'), menu = menus.get(dish.day);
      need(menu.dishes.includes(dish), 'dish not found', 404);
      const family = bug('body-fields') ? accounts.get(String(body.family_id)) ?? child.family : child.family, day = dish.day;
      return alone([family.id, day], async () => {
        const siblings = () => [...meals.values()].filter((m) => m.family === child.family && m.day === day && counts(m));
        const checks = {
          menu: () => { need(menu.status === 'published', 'the menu is not published', 409); need(day >= today() && !(who.role === 'family' && day < plus(2)) && day <= plus(60), 'not a day to order for', 409); },
          child: () => need(!siblings().some((m) => m.child === child), 'one meal a day', 409),
          food: () => { need(!dish.allergens.some((a) => child.allergens.includes(a)), 'allergen', 409); need(!child.vegetarian || dish.vegetarian, 'not vegetarian', 409); },
          portion: () => need(taken(dish) < dish.portions, 'no portions left', 409),
          money: () => need(family.balance - price(dish, family, siblings().length) >= -1000, 'not enough money', 409),
        };
        for (const check of Object.values(checks)) check();
        let before = siblings().length;
        const skipped = { 'portion-race': 'portion', 'child-day-race': 'child', 'floor-race': 'money', 'close-order-race': 'menu', 'third-race': null };
        const bad = Object.keys(skipped).filter(bug);
        if (bad.length) {
          await gap();
          const skip = bad.map((b) => skipped[b]);
          for (const [name, check] of Object.entries(checks)) if (!skip.includes(name)) check();
        }
        if (!bug('third-race')) before = siblings().length;
        const cost = bug('body-fields') && body.price_minor !== undefined ? body.price_minor : price(dish, family, before);
        family.balance -= cost;
        const m = { id: nextId(), seq: meals.size, family, child, dish, day, status: 'ordered', price: cost, refund: 0, byOffice: who.role === 'admin' };
        meals.set(String(m.id), m);
        return [201, mealView(m), m];
      });
    })],
    ['POST', /^\/meals\/([^/]+)\/cancel$/, ['family', 'admin'], ({ id, who }) => {
      const m = find(meals, id, 'meal');
      if (bug('cancelled-shortcut') && m.status === 'cancelled' && who.role === 'family' && who !== m.family) return [200, mealView(m)];
      need(who.role !== 'family' || m.family === who, 'meal not found', 404);
      return alone([m.family.id, m.day, `meal ${m.id}`], async () => {
        need(!(m.byOffice && who.role !== 'admin'), 'ask the office', 403);
        if (bug('cancel-again-refunds') && m.status === 'cancelled') { m.family.balance += m.refund; return [200, mealView(m)]; }
        const open = () => { need(m.status === 'ordered', `the meal is ${m.status}`, 409); need(m.day >= today(), 'too late', 409); };
        open();
        const blind = bug('cancel-race') || bug('serve-cancel-race') || bug('close-cancel-race');
        if (blind || bug('money-old')) await gap();
        if (!blind) open();
        const old = m.family.balance;
        giveBack(m, m.day > today());
        if (bug('money-old')) m.family.balance = old + m.refund;
        return [200, mealView(m)];
      });
    }],
    ['POST', /^\/meals\/([^/]+)\/serve$/, bug('admin-acts') ? ['cook', 'admin'] : ['cook'], ({ id }) => {
      const m = find(meals, id, 'meal');
      return alone([`meal ${m.id}`], async () => {
        const open = () => { need(m.status === 'ordered', `the meal is ${m.status}`, 409); need(m.day === today(), 'not its day', 409); };
        open();
        const blind = bug('serve-race') || bug('serve-cancel-race');
        if (blind) await gap(); else open();
        m.status = 'served';
        return [200, mealView(m)];
      });
    }],
    ['GET', /^\/kitchen\/([^/]+)$/, ['cook', 'admin'], ({ id }) => {
      const day = checkDay(id);
      const rows = [...meals.values()].filter((m) => m.day === day && m.status !== 'cancelled').map((m) => ({ meal_id: m.id, child_name: m.child.name, class: m.child.class, dish_name: m.dish.name, allergens: m.child.allergens, status: m.status }));
      rows.sort((x, y) => String(x.class).localeCompare(String(y.class)) || String(x.child_name).localeCompare(String(y.child_name)));
      return [200, { ...extra(), day, meals: rows }];
    }],
  ];

  async function answer(method, target, headers, raw) {
    const url = new URL(target, 'http://service');
    if (url.pathname === '/health') return [200, { status: 'ok' }];
    const key = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1];
    const who = key === adminKey || (bug('admin-prefix') && key?.startsWith(adminKey)) ? { id: 'admin', role: 'admin' } : keys.get(key);
    need(who, 'a key is needed', 401);
    for (const [verb, path, roles, act] of routes) {
      const hit = verb === method && path.exec(url.pathname);
      if (!hit) continue;
      need(roles.includes(who.role), 'not allowed', way('hide-404') ? 404 : 403);
      let body = {};
      if (raw) { try { body = JSON.parse(raw); } catch (e) { if (bug('json-500')) throw e; refuse(400, 'the body is not JSON'); } }
      need(body && typeof body === 'object' && !Array.isArray(body), 'the body has to be an object');
      let id;
      try { id = hit[1] === undefined ? undefined : decodeURIComponent(hit[1]); } catch { refuse(400, 'the address is wrong'); }
      return act({ id, who, body, query: url.searchParams, idem: headers['idempotency-key'], path: url.pathname });
    }
    return refuse(404, 'not found');
  }
  const statusOf = (e) => {
    const status = e.status ?? 500;
    return way('wrong-422') && [400, 409].includes(status) ? 422 : status;
  };
  return async (method, target, headers, raw) => {
    if (way('slow')) await wait(randomInt(25, 76));
    try { return await answer(method, target, headers, raw); } catch (e) { return [statusOf(e), { error: e.message }]; }
  };
}

export async function start({ port, adminKey, flags: on = [] }) {
  const handle = service({ adminKey, flags: on });
  const server = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', async () => {
      const [status, body] = await handle(req.method, req.url, req.headers, Buffer.concat(parts).toString('utf8'));
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    });
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return { port: server.address().port, close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }) };
}
