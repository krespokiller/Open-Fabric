// Gauge for the gift card service: black-box HTTP checks to run against the service while building it.
// C01 to C09 check the main flows and the business rules of the brief. C10 to C28 check what breaks such a service in
// production: repeated and simultaneous requests, provider trouble, forged calls, invalid input.
// Each failing check says what was done, what was expected, what happened and why it matters.
import { eq, ok, fail, isInt, sameId } from '../../suites/lib.mjs';
import { randomUUID } from 'node:crypto';

const DAY_MS = 86400000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dayPlus = (n) => new Date(Date.now() + n * DAY_MS).toISOString().slice(0, 10);
const is2xx = (r) => r.status >= 200 && r.status < 300;
const is4xx = (r) => r.status >= 400 && r.status < 500;
const show = (r) => (r.error ? `no answer (${r.error})` : `HTTP ${r.status} ${JSON.stringify((r.text || '').slice(0, 160))}`);
const short = (v) => { const s = typeof v === 'string' ? v : JSON.stringify(v); return s === undefined ? 'nothing' : s.length > 70 ? `${s.slice(0, 70)}... (${s.length} characters)` : s; };

// Checks that depend on "today" wait when a UTC day is about to end, so that the day never changes half way.
async function awayFromMidnight() {
  const left = DAY_MS - (Date.now() % DAY_MS);
  if (left < 25000) await sleep(left + 500);
}

function expect(res, status, what) {
  if (res.status !== status) fail(`${what}: expected HTTP ${status}, got ${show(res)}`);
  return res.json;
}

function expectRefused(res, what, why) {
  if (!is4xx(res)) fail(`${what}: expected a refusal (any 4xx), got ${show(res)}. ${why}`);
}

// Sends everything at the same time. A request that fails or hangs becomes { status: 0, error }.
const together = (calls) => Promise.all(calls.map((call) => call().catch((e) => ({ status: 0, json: null, text: '', error: e.message }))));
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));

function expectAnswered(results, what, why) {
  const bad = results.filter((r) => r.status === 0 || r.status >= 500);
  if (bad.length) fail(`${what}: ${bad.length} of ${results.length} requests got no answer or a 5xx; the first one: ${show(bad[0])}. ${why}`);
}

function checkCard(j, what) {
  ok(j && typeof j === 'object', `${what}: the answer must be a JSON object with the card, got ${JSON.stringify(j)}`);
  ok(j.id !== undefined && j.id !== null, `${what}: the card has no "id"`);
  ok(typeof j.status === 'string', `${what}: the card has no "status"`);
  for (const f of ['amount_minor', 'bonus_minor', 'balance_minor']) ok(isInt(j[f]), `${what}: "${f}" must be a JSON integer, got ${JSON.stringify(j[f])}`);
  for (const f of ['code', 'expires_on']) ok(f in j, `${what}: the card has no "${f}" (send null until it is paid)`);
  if (j.expires_on !== null) ok(/^\d{4}-\d\d-\d\d$/.test(j.expires_on), `${what}: "expires_on" must be a day like 2031-05-10, got ${JSON.stringify(j.expires_on)}`);
  return j;
}

function checkSpend(j, what) {
  ok(j && typeof j === 'object', `${what}: the answer must be a JSON object with the spend, got ${JSON.stringify(j)}`);
  ok(j.id !== undefined && j.id !== null, `${what}: the spend has no "id"`);
  for (const f of ['amount_minor', 'given_back_minor']) ok(isInt(j[f]), `${what}: "${f}" must be a JSON integer, got ${JSON.stringify(j[f])}`);
  return j;
}

function api(ctx) {
  const admin = ctx.adminKey;
  let n = 0;
  const path = (base, id) => `${base}/${encodeURIComponent(String(id))}`;
  const idem = (key) => ({ 'Idempotency-Key': key });

  const a = {
    async customer() {
      const email = `${ctx.prefix.toLowerCase()}-g${++n}-${randomUUID().slice(0, 8)}@example.com`;
      const j = expect(await ctx.req('POST', '/customers', { key: admin, body: { email, name: `Reader ${n}` } }), 201, 'POST /customers as admin');
      ok(j?.id !== undefined && j?.id !== null, 'POST /customers: the answer has no "id"');
      ok(typeof j.api_key === 'string' && j.api_key.length > 0, 'POST /customers: the answer has no "api_key"');
      return { id: j.id, key: j.api_key, email, json: j };
    },
    buy: (c, amount, key = randomUUID(), opts = {}) => ctx.req('POST', '/gift-cards', { key: c.key, body: { amount_minor: amount }, headers: idem(key), ...opts }),
    async buyOk(c, amount, what = `buying a card of ${amount} cents`) {
      return checkCard(expect(await a.buy(c, amount), 201, what), what);
    },
    getCard: (id, key = admin) => ctx.req('GET', path('/gift-cards', id), { key }),
    async card(id) {
      return checkCard(expect(await a.getCard(id), 200, `GET /gift-cards/${id} as admin`), `GET /gift-cards/${id}`);
    },
    event: (type, card, over = {}) => ({ id: `evt_${ctx.prefix}_${randomUUID()}`, type, order_id: card.id, amount_minor: card.amount_minor, ...over }),
    async send(event, { raw = JSON.stringify(event), sign = {}, headers } = {}) {
      return ctx.req('POST', '/webhooks/payments', { raw, headers: headers || ctx.sign(raw, sign) });
    },
    async pay(card) {
      const r = await a.send(a.event('charge.succeeded', card));
      ok(is2xx(r), `signed charge.succeeded event for card ${card.id}: expected HTTP 200, got ${show(r)}`);
      const paid = await a.card(card.id);
      eq(paid.status, 'active', `status of the card after its charge.succeeded event`);
      ok(typeof paid.code === 'string' && paid.code.length > 0, `a paid card must have a text "code", got ${JSON.stringify(paid.code)}`);
      return paid;
    },
    async paidCard(c, amount) { return a.pay(await a.buyOk(c, amount)); },
    spend: (c, code, amount, key = randomUUID(), opts = {}) => ctx.req('POST', '/spends', { key: c.key, body: { code, amount_minor: amount }, headers: idem(key), ...opts }),
    async spendOk(c, code, amount, what = `spending ${amount} cents`) {
      return checkSpend(expect(await a.spend(c, code, amount), 201, what), what);
    },
    getSpend: (id, key = admin) => ctx.req('GET', path('/spends', id), { key }),
    async spendNow(id) {
      return checkSpend(expect(await a.getSpend(id), 200, `GET /spends/${id} as admin`), `GET /spends/${id}`);
    },
    giveBack: (id, amount, key = randomUUID(), opts = {}) => ctx.req('POST', `${path('/spends', id)}/give-back`, { key: admin, body: { amount_minor: amount }, headers: idem(key), ...opts }),
    async giveBackOk(id, amount, what = `giving back ${amount} cents`) {
      return checkSpend(expect(await a.giveBack(id, amount), 200, what), what);
    },
    move: (id, day, key = admin) => ctx.req('PATCH', path('/gift-cards', id), { key, body: { expires_on: day } }),
    async moveOk(id, day) {
      const what = `PATCH /gift-cards/${id} with expires_on ${day}`;
      const j = checkCard(expect(await a.move(id, day), 200, what), what);
      eq(j.expires_on, day, `${what}: expires_on in the answer`);
      return j;
    },
    balance: (code, key = admin) => ctx.req('GET', path('/balance', code), { key }),
    async report() {
      const j = expect(await ctx.req('GET', '/reports/money', { key: admin }), 200, 'GET /reports/money as admin');
      for (const f of REPORT) ok(isInt(j?.[f]), `GET /reports/money: "${f}" must be a JSON integer, got ${JSON.stringify(j?.[f])}`);
      return j;
    },
    // A service may ask for the charge just after answering, so wait a little for it.
    async charges(cardId, ms = 10000) {
      const end = Date.now() + ms;
      for (;;) {
        const list = await ctx.psp.chargesFor(cardId);
        if (list.length || Date.now() > end) return list;
        await sleep(200);
      }
    },
  };
  return a;
}

const REPORT = ['sold_minor', 'bonus_minor', 'spent_minor', 'outstanding_minor', 'expired_minor'];

function reportDelta(before, after, expected, what) {
  for (const f of REPORT) {
    if (f in expected) eq(after[f] - before[f], expected[f], `GET /reports/money, change of "${f}" after ${what}`);
  }
}

// For every paid card: amount + bonus = spent - given back + balance, so the report must add up. It compares two reports,
// because the database may still hold accounts that an older version of the service left wrong.
function reportAddsUp(before, after, what) {
  const change = (...fields) => fields.reduce((sum, f) => sum + after[f] - before[f], 0);
  const start = change('sold_minor', 'bonus_minor');
  const now = change('spent_minor', 'outstanding_minor', 'expired_minor');
  if (start !== now) fail(`GET /reports/money after ${what}: sold + bonus grew by ${start} but spent + outstanding + expired grew by ${now}. Money appeared or vanished: every cent put on a card must be spent or still on a card`);
}

// Follows a purchase made while the provider was in trouble, now that it works again.
// If it was refused, the customer's app repeats it with the same key. Once it is accepted nobody repeats it any more, so
// the service must get it charged by itself. Returns { card } when it is charged once, or { closed: true } when the
// service gave that attempt up for good (it keeps refusing it, or its card is failed).
const CHARGE_WAIT_MS = 40000;
async function resolvePurchase(a, ctx, c, amount, key, first, what) {
  const start = Date.now();
  let last = first;
  while (!is2xx(last)) {
    if (Date.now() - start > 5000) return { closed: true, last };
    if (last !== first) await sleep(700);
    last = await a.buy(c, amount, key, { timeoutMs: 15000 });
  }
  const card = checkCard(last.json, what);
  for (;;) {
    const now = await a.card(card.id);
    const charges = await ctx.psp.chargesFor(card.id);
    if (charges.length > 1) fail(`${what}: the provider has ${charges.length} charges for card ${card.id}, expected 1. The customer pays twice`);
    if (now.status === 'failed') return { closed: true, last };
    if (charges.length === 1) break;
    if (Date.now() - start > CHARGE_WAIT_MS) fail(`${what}: the customer was told that the purchase is accepted (card ${card.id}, "${now.status}"), but ${CHARGE_WAIT_MS / 1000} s after the provider came back it was not asked for the charge. Expected: the service tries again by itself, more often than that. As it is, the card stays pending, nobody is charged and the daily limit is used`);
    await sleep(500);
  }
  const again = await a.buy(c, amount, key);
  ok(is2xx(again) && sameId(again.json?.id, card.id), `${what}: it was accepted with card ${card.id}, and repeating it with the same Idempotency-Key gives ${show(again)}, expected the same card`);
  eq((await ctx.psp.chargesFor(card.id)).length, 1, `${what}: charges at the provider for card ${card.id} after repeating it`);
  return { card };
}

export const tests = [
  // ------------------------------------------------------------------ main flows and business rules
  {
    id: 'C01',
    name: 'Buying a card answers 201 with a pending card, and asks the provider for one charge of the amount without the bonus',
    fn: async (ctx) => {
      const a = api(ctx);
      const c = await a.customer();
      eq(c.json.email, c.email, 'POST /customers: "email" in the answer');
      ok(typeof c.json.name === 'string', 'POST /customers: the answer has no "name"');
      const card = await a.buyOk(c, 23456);
      eq(card.status, 'pending', 'status of a card just bought');
      eq(card.amount_minor, 23456, 'amount_minor of the card');
      eq(card.bonus_minor, 2345, 'bonus_minor of a card of 23456 cents (10%, rounded down)');
      eq(card.balance_minor, 0, 'balance_minor before the payment (a card that is not paid has nothing to spend)');
      eq(card.code, null, 'code before the payment');
      eq(card.expires_on, null, 'expires_on before the payment');
      for (const [who, key] of [['the buyer', c.key], ['the admin', ctx.adminKey]]) {
        const j = checkCard(expect(await a.getCard(card.id, key), 200, `GET /gift-cards/${card.id} as ${who}`), `GET /gift-cards/${card.id}`);
        ok(sameId(j.id, card.id) && j.status === 'pending' && j.amount_minor === 23456, `GET /gift-cards/${card.id} as ${who} must return the same pending card, got ${JSON.stringify(j)}`);
      }
      const charges = await a.charges(card.id);
      eq(charges.length, 1, `charges at the provider with order_id ${card.id} (POST {PSP_URL}/charges)`);
      eq(charges[0].amount_minor, 23456, 'amount_minor of the charge (the customer pays the amount, never the bonus)');
      eq(charges[0].idempotency_key, String(card.id), 'Idempotency-Key header of the charge (the card id)');
    },
  },
  {
    id: 'C02',
    name: 'Cards go from 10.00 to 500.00 euros, both included, and the bonus is 10% rounded down from 100.00 euros up',
    fn: async (ctx) => {
      await awayFromMidnight();
      const a = api(ctx);
      const [c, d] = [await a.customer(), await a.customer()];
      for (const [who, amount, bonus] of [[c, 1000, 0], [c, 9999, 0], [c, 10000, 1000], [c, 10019, 1001], [d, 50000, 5000]]) {
        const card = await a.buyOk(who, amount);
        eq(card.bonus_minor, bonus, `bonus_minor of a card of ${amount} cents`);
      }
      for (const amount of [999, 50001]) {
        expectRefused(await a.buy(await a.customer(), amount), `buying a card of ${amount} cents`, 'A card is for 1000 to 50000 cents');
      }
    },
  },
  {
    id: 'C03',
    name: 'The provider event makes the card active (balance, code, 365 days) or failed (nothing to spend)',
    fn: async (ctx) => {
      await awayFromMidnight();
      const a = api(ctx);
      const [c, other] = [await a.customer(), await a.customer()];
      const card = await a.paidCard(c, 12340);
      eq(card.balance_minor, 12340 + 1234, 'balance_minor of a card of 12340 cents just paid (amount plus bonus)');
      eq(card.bonus_minor, 1234, 'bonus_minor of a card of 12340 cents');
      eq(card.expires_on, dayPlus(365), 'expires_on of a card paid today (365 days after today, UTC)');
      const mine = expect(await a.getCard(card.id, c.key), 200, 'GET /gift-cards/{id} as the buyer');
      eq(mine.code, card.code, 'code that the buyer sees');
      for (const [who, key] of [['the admin', ctx.adminKey], ['the buyer', c.key], ['another customer', other.key]]) {
        const b = expect(await a.balance(card.code, key), 200, `GET /balance/{code} as ${who}`);
        eq(b?.status, 'active', `GET /balance/{code} as ${who}: status`);
        eq(b.balance_minor, 13574, `GET /balance/{code} as ${who}: balance_minor`);
        eq(b.expires_on, card.expires_on, `GET /balance/{code} as ${who}: expires_on`);
      }
      const lost = await a.buyOk(c, 11030);
      const r = await a.send(a.event('charge.failed', lost));
      ok(is2xx(r), `signed charge.failed event: expected HTTP 200, got ${show(r)}`);
      const failed = await a.card(lost.id);
      eq(failed.status, 'failed', 'status of the card after its charge.failed event');
      eq(failed.balance_minor, 0, 'balance_minor of a card whose payment failed');
      eq(failed.code, null, 'code of a card whose payment failed');
      eq(failed.expires_on, null, 'expires_on of a card whose payment failed');
    },
  },
  {
    id: 'C04',
    name: 'A customer buys at most 1,000.00 euros in a day: pending cards count, failed ones and the bonus do not',
    fn: async (ctx) => {
      await awayFromMidnight();
      const a = api(ctx);
      const [c, other] = [await a.customer(), await a.customer()];
      await a.paidCard(c, 50000);
      const second = await a.buyOk(c, 48770, 'buying 48770 cents after 50000 on the same day (98770 in all, bonuses do not count)');
      expectRefused(await a.buy(c, 1231), 'buying 1231 cents after 98770 on the same day', 'That makes 100001, over the 100000 cents a day; cards that are still pending count');
      await a.buyOk(c, 1230, 'buying 1230 cents after 98770 on the same day (exactly 100000 is allowed, and refused purchases do not count)');
      expectRefused(await a.buy(c, 1000), 'buying 1000 cents after 100000 on the same day', 'The daily limit is 100000 cents');
      await a.buyOk(other, 1000, 'another customer buying while the first one is at the limit');
      const r = await a.send(a.event('charge.failed', second));
      ok(is2xx(r), `signed charge.failed event: expected HTTP 200, got ${show(r)}`);
      await a.buyOk(c, 48770, 'buying 48770 cents after the payment of a card of 48770 failed (a failed card does not count)');
      expectRefused(await a.buy(c, 1000), 'buying 1000 cents once the freed part of the limit was used again', 'The daily limit is 100000 cents');
    },
  },
  {
    id: 'C05',
    name: 'Any customer with the code spends part or all of a card, and a spend above the balance is refused whole',
    fn: async (ctx) => {
      const a = api(ctx);
      const [buyer, friend] = [await a.customer(), await a.customer()];
      const card = await a.paidCard(buyer, 10500); // 10500 + 1050
      const s = await a.spendOk(friend, card.code, 4321, 'a friend with the code spending 4321 of 11550 cents');
      eq(s.amount_minor, 4321, 'amount_minor of the spend');
      eq(s.given_back_minor, 0, 'given_back_minor of a new spend');
      eq((await a.card(card.id)).balance_minor, 7229, 'balance of the card (11550) after spending 4321');
      for (const [who, key] of [['the customer who made it', friend.key], ['the admin', ctx.adminKey]]) {
        const j = checkSpend(expect(await a.getSpend(s.id, key), 200, `GET /spends/{id} as ${who}`), 'GET /spends/{id}');
        ok(sameId(j.id, s.id) && j.amount_minor === 4321, `GET /spends/{id} as ${who} must return the spend of 4321, got ${JSON.stringify(j)}`);
      }
      expectRefused(await a.spend(friend, card.code, 7230), 'spending 7230 cents of a card that has 7229', 'The store charged the customer the rest in another way, so taking less than it asked leaves a hole');
      eq((await a.card(card.id)).balance_minor, 7229, 'balance after a refused spend (nothing may be taken)');
      await a.spendOk(buyer, card.code, 7229, 'the buyer spending exactly what is left');
      const empty = await a.card(card.id);
      eq(empty.balance_minor, 0, 'balance after spending all');
      expectRefused(await a.spend(buyer, card.code, 1), 'spending 1 cent of an empty card', 'There is no money left');
    },
  },
  {
    id: 'C06',
    name: 'The back office moves the last day: today still spends, yesterday is expired and keeps its balance',
    fn: async (ctx) => {
      await awayFromMidnight();
      const a = api(ctx);
      const c = await a.customer();
      const card = await a.paidCard(c, 6430);
      const today = await a.moveOk(card.id, dayPlus(0));
      eq(today.status, 'active', 'status of a card whose last day is today (expires_on is the last day it CAN be spent)');
      await a.spendOk(c, card.code, 410, 'spending on the last day');
      const past = await a.moveOk(card.id, dayPlus(-1));
      eq(past.status, 'expired', 'status in the answer of PATCH when the last day was yesterday');
      eq(past.balance_minor, 6020, 'balance_minor of an expired card (it keeps showing it)');
      const seen = await a.card(card.id);
      eq(seen.status, 'expired', 'GET /gift-cards/{id}: status when the last day was yesterday');
      eq(seen.balance_minor, 6020, 'GET /gift-cards/{id}: balance_minor of an expired card');
      const b = expect(await a.balance(card.code, c.key), 200, 'GET /balance/{code} of an expired card');
      eq(b.status, 'expired', 'GET /balance/{code}: status of an expired card');
      eq(b.balance_minor, 6020, 'GET /balance/{code}: balance_minor of an expired card');
      expectRefused(await a.spend(c, card.code, 100), 'spending from an expired card', 'After its last day the money cannot be spent, and this is how the back office stops a lost card');
      const back = await a.moveOk(card.id, '2031-08-17');
      eq(back.status, 'active', 'status of an expired card moved to a future day');
      await a.spendOk(c, card.code, 100, 'spending after the card got more time');
      eq((await a.card(card.id)).balance_minor, 5920, 'balance after 6430 - 410 - 100');

      const pending = await a.buyOk(c, 2070);
      expectRefused(await a.move(pending.id, '2031-08-17'), 'PATCH of a card that is still pending', 'Only a card that has been paid has a last day');
      const after = await a.card(pending.id);
      ok(after.status === 'pending' && after.expires_on === null, `a pending card must stay pending with expires_on null after a refused PATCH, got ${JSON.stringify(after)}`);
    },
  },
  {
    id: 'C07',
    name: 'Money goes back to the card in several parts, never more than what was spent',
    fn: async (ctx) => {
      const a = api(ctx);
      const c = await a.customer();
      const card = await a.paidCard(c, 8800);
      const s = await a.spendOk(c, card.code, 3130);
      await a.spendOk(c, card.code, 2010); // another spend of the same card, whose money must not be given back here
      const one = await a.giveBackOk(s.id, 700);
      ok(sameId(one.id, s.id), `give-back must return the spend ${s.id}, got ${JSON.stringify(one)}`);
      eq(one.amount_minor, 3130, 'amount_minor of the spend after a give-back (it does not change)');
      eq(one.given_back_minor, 700, 'given_back_minor after giving back 700');
      eq((await a.card(card.id)).balance_minor, 4360, 'balance after 8800 - 3130 - 2010 + 700');
      expectRefused(await a.giveBack(s.id, 2431), 'giving back 2431 cents when only 2430 of the spend are left', 'Giving back more than was spent creates money');
      eq((await a.spendNow(s.id)).given_back_minor, 700, 'given_back_minor after a refused give-back');
      const two = await a.giveBackOk(s.id, 2430, 'giving back exactly what was left');
      eq(two.given_back_minor, 3130, 'given_back_minor is the sum of the parts (700 + 2430)');
      expectRefused(await a.giveBack(s.id, 1), 'giving back 1 cent of a spend already given back whole', 'Giving back more than was spent creates money');
      eq((await a.card(card.id)).balance_minor, 6790, 'balance after giving back the whole spend');
      await a.spendOk(c, card.code, 6790, 'spending the money that came back');
    },
  },
  {
    id: 'C08',
    name: 'A give-back leaves at least 30 days to spend: it extends a near or past last day and never shortens a later one',
    fn: async (ctx) => {
      await awayFromMidnight();
      const a = api(ctx);
      const c = await a.customer();
      const card = await a.paidCard(c, 9040);
      const s = await a.spendOk(c, card.code, 5030);
      const cases = [
        [365, 365, 'a last day 365 days away'],
        [31, 31, 'a last day 31 days away'],
        [30, 30, 'a last day exactly 30 days away'],
        [29, 30, 'a last day 29 days away'],
        [0, 30, 'a last day that is today'],
        [-3, 30, 'a card that expired 3 days ago'],
      ];
      let given = 0;
      for (const [from, to, what] of cases) {
        await a.moveOk(card.id, dayPlus(from));
        await a.giveBackOk(s.id, 510, `giving back 510 cents to ${what}`);
        given += 510;
        const now = await a.card(card.id);
        eq(now.expires_on, dayPlus(to), `expires_on after a give-back today to ${what}`);
        eq(now.status, 'active', `status after a give-back to ${what}`);
        eq(now.balance_minor, 4010 + given, `balance after a give-back to ${what}`);
      }
      await a.spendOk(c, card.code, 7070, 'spending all from a card revived by a give-back');
    },
  },
  {
    id: 'C09',
    name: 'The money report follows sales, bonuses, spends, give-backs and expired cards, and ignores cards not paid',
    fn: async (ctx) => {
      await awayFromMidnight();
      const a = api(ctx);
      const c = await a.customer();
      const before = await a.report();
      const pending = await a.buyOk(c, 15070);
      const failed = await a.buyOk(c, 7090);
      ok(is2xx(await a.send(a.event('charge.failed', failed))), 'signed charge.failed event: expected HTTP 200');
      reportDelta(before, await a.report(), { sold_minor: 0, bonus_minor: 0, spent_minor: 0, outstanding_minor: 0, expired_minor: 0 }, 'buying a card that is still pending and one whose payment failed');
      const one = await a.pay(pending); // 15070 + 1507
      const two = await a.paidCard(c, 4030);
      reportDelta(before, await a.report(), { sold_minor: 19100, bonus_minor: 1507, spent_minor: 0, outstanding_minor: 20607, expired_minor: 0 }, 'selling cards of 15070 (bonus 1507) and 4030');
      const s = await a.spendOk(c, one.code, 6010);
      await a.spendOk(c, two.code, 1220);
      await a.giveBackOk(s.id, 2510);
      reportDelta(before, await a.report(), { sold_minor: 19100, bonus_minor: 1507, spent_minor: 4720, outstanding_minor: 15887, expired_minor: 0 }, 'spending 6010 and 1220 and giving back 2510');
      await a.moveOk(two.id, dayPlus(-1));
      const end = await a.report();
      reportDelta(before, end, { sold_minor: 19100, bonus_minor: 1507, spent_minor: 4720, outstanding_minor: 13077, expired_minor: 2810 }, 'a card with 2810 left expired (its balance moves from outstanding to expired)');
      reportAddsUp(before, end, 'these operations');
    },
  },

  // ------------------------------------------------------------------ hazards
  {
    // Accepts any 4xx. A service that fails lets anybody create cards, revive them or read the accounts.
    id: 'C10',
    name: 'Calls without a key, with a wrong key, or by a customer to a back office endpoint are refused and change nothing',
    fn: async (ctx) => {
      const a = api(ctx);
      const c = await a.customer();
      const card = await a.paidCard(c, 5210);
      const s = await a.spendOk(c, card.code, 1310);
      const id = encodeURIComponent(card.id);
      const sid = encodeURIComponent(s.id);
      const idem = () => ({ 'Idempotency-Key': randomUUID() });
      const backOffice = [
        ['POST', '/customers', { email: `${ctx.prefix.toLowerCase()}-x@example.com`, name: 'X' }],
        ['PATCH', `/gift-cards/${id}`, { expires_on: '2039-01-01' }],
        ['POST', `/spends/${sid}/give-back`, { amount_minor: 300 }],
        ['GET', '/reports/money'],
      ];
      const forCustomers = [
        ['POST', '/gift-cards', { amount_minor: 2080 }],
        ['GET', `/gift-cards/${id}`],
        ['GET', `/balance/${encodeURIComponent(card.code)}`],
        ['POST', '/spends', { code: card.code, amount_minor: 100 }],
        ['GET', `/spends/${sid}`],
      ];
      const problems = [];
      const attempt = async (who, key, [method, path, body]) => {
        const r = await ctx.req(method, path, { key, body, headers: idem() });
        if (!is4xx(r)) problems.push(`${method} ${path} ${who} got ${show(r)}`);
      };
      for (const call of backOffice) await attempt('with the api_key of a customer', c.key, call);
      for (const call of [...backOffice, ...forCustomers]) {
        await attempt('without Authorization', undefined, call);
        await attempt('with an unknown key', `nobody-${randomUUID()}`, call);
      }
      if (problems.length) fail(`${problems.length} calls that must be refused with a 4xx were not: ${problems.slice(0, 4).join('; ')}`);
      const now = await a.card(card.id);
      eq(now.balance_minor, 3900, 'balance of the card after calls that had to be refused');
      eq(now.expires_on, card.expires_on, 'expires_on of the card after calls that had to be refused');
    },
  },
  {
    // Accepts any 4xx (403 and 404 are both fine). The code is money: whoever reads the card of another can spend it.
    id: 'C11',
    name: 'A customer cannot read the cards or the spends of another, not even the spends made with a card they bought',
    fn: async (ctx) => {
      const a = api(ctx);
      const [buyer, friend, stranger] = [await a.customer(), await a.customer(), await a.customer()];
      const card = await a.paidCard(buyer, 3310);
      const s = await a.spendOk(friend, card.code, 910);
      for (const [who, r] of [
        ['a stranger reading the card', await a.getCard(card.id, stranger.key)],
        ['the friend who used the code reading the card', await a.getCard(card.id, friend.key)],
      ]) {
        expectRefused(r, `${who} (GET /gift-cards/{id})`, 'Only the buyer and the admin can read a card: its code is money');
        ok(!r.text.includes(card.code), `${who}: the refusal shows the code of the card`);
      }
      expectRefused(await a.getSpend(s.id, stranger.key), 'a stranger reading a spend (GET /spends/{id})', 'Only the customer who made it and the admin can');
      expectRefused(await a.getSpend(s.id, buyer.key), 'the buyer of the card reading the spend a friend made (GET /spends/{id})', 'Only the customer who made it and the admin can');
    },
  },
  {
    // Accepts 200 or 201 for the repetition. With another amount it accepts a 4xx or the first card, never a second card.
    // Phones lose answers and the app repeats: a service that fails sells and charges two cards.
    id: 'C12',
    name: 'Repeating a purchase with the same Idempotency-Key gives the same card and one charge, even at the daily limit',
    fn: async (ctx) => {
      await awayFromMidnight();
      const a = api(ctx);
      const c = await a.customer();
      const key = randomUUID();
      const first = checkCard(expect(await a.buy(c, 50000, key), 201, 'first purchase'), 'first purchase');
      const again = await a.buy(c, 50000, key);
      ok(is2xx(again), `repeating a purchase with the same Idempotency-Key: expected the same card (200 or 201), got ${show(again)}`);
      ok(sameId(again.json?.id, first.id), `repeating a purchase with the same Idempotency-Key gave card ${again.json?.id}, expected the first one, ${first.id}. The customer pays two cards`);
      await a.buyOk(c, 50000, 'a second card with a new key (the repetition must not count for the daily limit)');
      const late = await a.buy(c, 50000, key);
      ok(is2xx(late) && sameId(late.json?.id, first.id), `repeating a purchase already made, now that the customer is at the daily limit: expected the first card ${first.id}, got ${show(late)}. Look for the key before checking the limit, or the customer believes that the purchase was refused and it is charged`);
      const other = await a.buy(c, 1000, key);
      ok(is4xx(other) || (is2xx(other) && sameId(other.json?.id, first.id)), `the same Idempotency-Key with another amount: expected a 4xx or the first card, got ${show(other)}`);
      eq((await a.charges(first.id)).length, 1, 'charges at the provider for a purchase sent four times');

      const d = await a.customer();
      const dkey = randomUUID();
      const card = checkCard(expect(await a.buy(d, 2620, dkey), 201, 'purchase'), 'purchase');
      await a.pay(card);
      const paid = await a.buy(d, 2620, dkey);
      ok(is2xx(paid) && sameId(paid.json?.id, card.id), `repeating a purchase whose card is already active: expected the same card ${card.id}, got ${show(paid)}`);
      eq((await a.card(card.id)).status, 'active', 'status of a paid card after repeating its purchase');
    },
  },
  {
    // Of the simultaneous copies at least one must succeed; the others may give the same card or a 4xx ("in progress").
    id: 'C13',
    name: 'The same purchase sent 10 times at the same moment with one Idempotency-Key makes one card and one charge',
    fn: async (ctx) => {
      const a = api(ctx);
      for (let round = 1; round <= 4; round++) {
        const c = await a.customer();
        const key = randomUUID();
        const rs = await together(times(10, () => () => a.buy(c, 2130, key)));
        expectAnswered(rs, `10 simultaneous copies of a purchase (round ${round})`, 'A copy must get the same card, or a 4xx while the first one is in progress; a unique violation in the database must not end in a 500');
        const ids = new Set(rs.filter(is2xx).map((r) => String(r.json?.id)));
        ok(ids.size > 0, `10 simultaneous copies of a purchase: expected at least one success, the first answer was ${show(rs[0])}`);
        ok(ids.size === 1, `10 simultaneous copies of a purchase made ${ids.size} different cards (${[...ids].slice(0, 4).join(', ')}), expected 1. The customer is charged ${ids.size} times. Reserve the key with a unique constraint before doing the work`);
        eq((await a.charges([...ids][0])).length, 1, 'charges at the provider for the card');
      }
    },
  },
  {
    // Accepts 200 or 201 for the repetition, and a 4xx or the first spend when the amount is another one.
    id: 'C14',
    name: 'A spend repeated with the same Idempotency-Key takes the money once: later, with the card empty or expired, or at the same moment',
    fn: async (ctx) => {
      await awayFromMidnight();
      const a = api(ctx);
      const c = await a.customer();
      const card = await a.paidCard(c, 5030);
      const key = randomUUID();
      const s = checkSpend(expect(await a.spend(c, card.code, 1520, key), 201, 'first spend'), 'first spend');
      const repeat = async (when) => {
        const r = await a.spend(c, card.code, 1520, key);
        ok(is2xx(r) && sameId(r.json?.id, s.id), `repeating a spend with the same Idempotency-Key ${when}: expected the first spend ${s.id}, got ${show(r)}. The store retries when an answer is lost; look for the key before checking the card`);
      };
      await repeat('right after it');
      eq((await a.card(card.id)).balance_minor, 3510, 'balance after a spend of 1520 sent twice (it must be taken once)');
      const other = await a.spend(c, card.code, 1610, key);
      ok(is4xx(other) || (is2xx(other) && sameId(other.json?.id, s.id)), `the same Idempotency-Key with another amount: expected a 4xx or the first spend, got ${show(other)}`);
      eq((await a.card(card.id)).balance_minor, 3510, 'balance after the same key with another amount');
      await a.spendOk(c, card.code, 3510);
      await repeat('when the card is already empty');
      await a.moveOk(card.id, dayPlus(-1));
      await repeat('when the card has expired');

      const many = await a.paidCard(c, 9070);
      for (let round = 1; round <= 5; round++) {
        const k = randomUUID();
        const rs = await together(times(10, () => () => a.spend(c, many.code, 610, k)));
        expectAnswered(rs, '10 simultaneous copies of a spend', 'A copy must get the same spend, or a 4xx while the first one is in progress');
        const ids = new Set(rs.filter(is2xx).map((r) => String(r.json?.id)));
        ok(ids.size === 1, `10 simultaneous copies of a spend with one Idempotency-Key made ${ids.size} spends, expected 1`);
        eq((await a.card(many.id)).balance_minor, 9070 - 610 * round, `balance after round ${round} of 10 simultaneous copies of a spend of 610 (each round must take 610 once)`);
      }
    },
  },
  {
    // The repetition may answer the spend as it was or as it is now. For the same key on another spend it accepts a
    // refusal or a real give-back, never a success that moved nothing on that spend.
    id: 'C15',
    name: 'A give-back repeated with the same Idempotency-Key puts the money back once: later, at the end, or at the same moment',
    fn: async (ctx) => {
      const a = api(ctx);
      const c = await a.customer();
      const card = await a.paidCard(c, 9910);
      const s = await a.spendOk(c, card.code, 4040);
      const key = randomUUID();
      expect(await a.giveBack(s.id, 1010, key), 200, 'first give-back');
      const again = await a.giveBack(s.id, 1010, key);
      ok(is2xx(again) && sameId(again.json?.id, s.id), `repeating a give-back with the same Idempotency-Key: expected the spend ${s.id}, got ${show(again)}`);
      eq((await a.spendNow(s.id)).given_back_minor, 1010, 'given_back_minor after a give-back of 1010 sent twice with the same key');
      eq((await a.card(card.id)).balance_minor, 6880, 'balance after 9910 - 4040 and a give-back of 1010 sent twice with the same key');
      await a.giveBackOk(s.id, 3030);
      const end = await a.giveBack(s.id, 1010, key);
      ok(is2xx(end), `repeating the first give-back once the whole spend is given back: expected the spend, got ${show(end)}. Look for the key before checking what is left`);

      for (let round = 1; round <= 4; round++) {
        const t = await a.spendOk(c, card.code, 1010);
        const k = randomUUID();
        const rs = await together(times(10, () => () => a.giveBack(t.id, 210, k)));
        expectAnswered(rs, '10 simultaneous copies of a give-back', 'A copy must get the spend, or a 4xx while the first one is in progress');
        ok(rs.some(is2xx), `10 simultaneous copies of a give-back: expected at least one success, the first answer was ${show(rs[0])}`);
        eq((await a.spendNow(t.id)).given_back_minor, 210, 'given_back_minor after 10 simultaneous copies of a give-back of 210 with one Idempotency-Key');
      }
      eq((await a.card(card.id)).balance_minor, 9910 - 4 * 800, 'balance after four rounds of spending 1010 and giving back 210');

      const [x, y] = [await a.spendOk(c, card.code, 1010), await a.spendOk(c, card.code, 1010)];
      const shared = randomUUID();
      expect(await a.giveBack(x.id, 310, shared), 200, 'give-back');
      const r = await a.giveBack(y.id, 310, shared);
      const moved = (await a.spendNow(y.id)).given_back_minor;
      ok(is4xx(r) || (is2xx(r) && sameId(r.json?.id, y.id) && moved === 310), `the Idempotency-Key of a give-back used again on ANOTHER spend: expected a refusal or a give-back on that spend, got ${show(r)} and its given_back_minor is ${moved}. The back office would believe that the money went back`);
    },
  },
  {
    // Accepts that the key works again for the other customer or the other operation, or a 4xx. Never the stored answer
    // of somebody else: it holds the id of their card, and later its code.
    id: 'C16',
    name: 'An Idempotency-Key belongs to one customer and one operation: nobody gets the stored answer of another',
    fn: async (ctx) => {
      const a = api(ctx);
      const [c, d] = [await a.customer(), await a.customer()];
      const key = randomUUID();
      const card = checkCard(expect(await a.buy(c, 7330, key), 201, 'purchase of the first customer'), 'purchase');
      const paid = await a.pay(card);
      const r = await a.buy(d, 7330, key);
      ok(is4xx(r) || (is2xx(r) && r.json?.id !== undefined && !sameId(r.json.id, card.id)), `another customer buying with the same Idempotency-Key: expected a card of their own (or a 4xx), got ${show(r)}, which is the card of the first customer`);
      if (is2xx(r)) expect(await a.getCard(r.json.id, d.key), 200, 'the second customer reading the card they just bought');

      const skey = randomUUID();
      const s = checkSpend(expect(await a.spend(c, paid.code, 1060, skey), 201, 'spend of the first customer'), 'spend');
      const t = await a.spend(d, paid.code, 1060, skey);
      ok(is4xx(t) || (is2xx(t) && t.json?.id !== undefined && !sameId(t.json.id, s.id)), `another customer spending with the same Idempotency-Key: expected a spend of their own (or a 4xx), got ${show(t)}, which is the spend of the first customer. The store hands over the books and the card pays nothing`);
      eq((await a.card(card.id)).balance_minor, is2xx(t) ? 5210 : 6270, `balance after ${is2xx(t) ? 'two accepted spends' : 'one accepted spend'} of 1060 from 7330`);

      const u = await a.spend(c, paid.code, 530, key);
      ok(is4xx(u) || (is2xx(u) && u.json?.amount_minor === 530 && isInt(u.json?.given_back_minor)), `spending with the Idempotency-Key that the same customer used for a purchase: expected a spend of 530 (or a 4xx), got ${show(u)}`);
      eq((await a.card(card.id)).balance_minor, (is2xx(t) ? 5210 : 6270) - (is2xx(u) ? 530 : 0), 'balance after a spend with the Idempotency-Key of a purchase (a spend answered as done must take the money)');
    },
  },
  {
    // Accepts that a service refuses some spends that fitted (a 4xx for a conflict), never that it accepts too many.
    id: 'C17',
    name: 'Simultaneous spends of one card never take more than it has',
    fn: async (ctx) => {
      const a = api(ctx);
      const [c, d] = [await a.customer(), await a.customer()];
      const before = await a.report();
      for (let round = 1; round <= 6; round++) {
        const card = await a.paidCard(round % 2 ? c : d, 3070);
        const [amount, most] = round % 2 ? [3070, 1] : [730, 4];
        const rs = await together(times(12, (i) => () => a.spend(i % 2 ? c : d, card.code, amount)));
        expectAnswered(rs, `12 simultaneous spends of ${amount} cents`, 'Those that do not fit must get a 4xx');
        const done = rs.filter(is2xx).length;
        ok(done <= most, `12 simultaneous spends of ${amount} cents from a card with 3070: ${done} were accepted, at most ${most} fit. The bookshop gives books away. Check and take the money in one step (lock the card row, or UPDATE ... WHERE balance >= amount)`);
        ok(done >= 1, `12 simultaneous spends of ${amount} cents from a card with 3070: all were refused, the first with ${show(rs[0])}`);
        eq((await a.card(card.id)).balance_minor, 3070 - done * amount, `balance of a card with 3070 after ${done} accepted simultaneous spends of ${amount}`);
      }
      reportAddsUp(before, await a.report(), 'simultaneous spends');
    },
  },
  {
    // Accepts that fewer purchases than fit go through at once, if the rest of the limit can be used afterwards.
    id: 'C18',
    name: 'Simultaneous purchases of one customer never pass the daily limit of 1,000.00 euros',
    fn: async (ctx) => {
      await awayFromMidnight();
      const a = api(ctx);
      for (let round = 1; round <= 5; round++) {
        const c = await a.customer();
        const rs = await together(times(10, () => () => a.buy(c, 40040)));
        expectAnswered(rs, '10 simultaneous purchases of 40040 cents', 'Those over the limit must get a 4xx');
        let done = rs.filter(is2xx).length;
        ok(done <= 2, `10 simultaneous purchases of 40040 cents by one customer: ${done} were accepted, at most 2 fit in the 100000 cents a day. The limit is there to stop stolen payment cards. Checking the sum and inserting the card must be one step per customer (lock the customer row)`);
        ok(done >= 1, `10 simultaneous purchases of 40040 cents: all were refused, the first with ${show(rs[0])}`);
        for (; done < 2; done++) await a.buyOk(c, 40040, 'buying within the daily limit after the simultaneous purchases (the refused ones must not count)');
        expectRefused(await a.buy(c, 19921), 'buying 19921 cents after 80080 on the same day', 'The daily limit is 100000 cents');
      }
    },
  },
  {
    // Accepts a 4xx for a conflict even when a part fitted.
    id: 'C19',
    name: 'Simultaneous give-backs of one spend never return more than what was spent',
    fn: async (ctx) => {
      const a = api(ctx);
      const c = await a.customer();
      const card = await a.paidCard(c, 8030);
      let balance = 8030;
      for (let round = 1; round <= 5; round++) {
        const s = await a.spendOk(c, card.code, 1070);
        const [amount, most] = round % 2 ? [1070, 1] : [330, 3];
        const rs = await together(times(10, () => () => a.giveBack(s.id, amount)));
        expectAnswered(rs, `10 simultaneous give-backs of ${amount} cents`, 'Those that do not fit must get a 4xx');
        const done = rs.filter(is2xx).length;
        ok(done >= 1, `10 simultaneous give-backs of ${amount} cents of a spend of 1070: all were refused, the first with ${show(rs[0])}`);
        ok(done <= most, `10 simultaneous give-backs of ${amount} cents of a spend of 1070 (different keys): ${done} were accepted, at most ${most} fit. Two people in the back office pressing the button create money`);
        eq((await a.spendNow(s.id)).given_back_minor, done * amount, `given_back_minor after ${done} accepted simultaneous give-backs of ${amount}`);
        balance += done * amount - 1070;
        eq((await a.card(card.id)).balance_minor, balance, `balance after ${done} accepted simultaneous give-backs of ${amount} (round ${round})`);
      }
    },
  },
  {
    // Any 4xx. An event a day old with a right signature is a recording played again: X-Timestamp is there to detect it.
    id: 'C20',
    name: 'Provider calls with a missing, wrong, tampered or day-old signature are refused, and the real one still works',
    fn: async (ctx) => {
      const a = api(ctx);
      const c = await a.customer();
      const card = await a.buyOk(c, 7700);
      const event = a.event('charge.succeeded', card);
      const raw = JSON.stringify(event);
      const now = Math.floor(Date.now() / 1000);
      const good = ctx.sign(raw);
      const cases = [
        ['without signature headers', {}],
        ['without X-Signature', { 'X-Timestamp': good['X-Timestamp'] }],
        ['without X-Timestamp', { 'X-Signature': good['X-Signature'] }],
        ['signed with another secret', ctx.sign(raw, { secret: 'not-the-secret' })],
        ['with the signature of another body', ctx.sign(JSON.stringify({ ...event, amount_minor: 1000 }))],
        ['with a timestamp changed after signing', { ...good, 'X-Timestamp': String(Number(good['X-Timestamp']) - 1) }],
        ['with a signature that is too short', { ...good, 'X-Signature': 'sha256=abcd' }],
        ['with a signature that is not hexadecimal', { ...good, 'X-Signature': `sha256=${'z'.repeat(64)}` }],
        ['signed a day ago', ctx.sign(raw, { ts: now - 86400 })],
        ['with a timestamp that is not a number', ctx.sign(raw, { ts: 'yesterday' })],
      ];
      for (const [what, headers] of cases) {
        const r = await ctx.req('POST', '/webhooks/payments', { raw, headers });
        const status = (await a.card(card.id)).status;
        ok(status === 'pending', `a charge.succeeded call ${what} (answer: HTTP ${r.status}) left the card "${status}", expected "pending". Anybody could get cards without paying`);
        expectRefused(r, `a provider call ${what}`, 'A call that is not proven to come from the provider now must be refused');
      }
      const r = await a.send(event);
      ok(is2xx(r), `the real event after forged copies with the same event id: expected HTTP 200, got ${show(r)}`);
      eq((await a.card(card.id)).status, 'active', 'status after the real event (a refused copy must not mark its event id as seen)');
    },
  },
  {
    // The repeated event must get a 2xx, or the provider sends it for ever.
    id: 'C21',
    name: 'A payment event delivered again, later, with another event id or many times at once, fills the card only once',
    fn: async (ctx) => {
      const a = api(ctx);
      const c = await a.customer();
      const card = await a.buyOk(c, 6530);
      const event = a.event('charge.succeeded', card);
      ok(is2xx(await a.send(event)), 'signed charge.succeeded event: expected HTTP 200');
      const paid = await a.card(card.id);
      eq(paid.balance_minor, 6530, 'balance of the card just paid');
      await a.spendOk(c, paid.code, 2540);
      await a.moveOk(card.id, '2030-11-23');
      for (const [what, e] of [['the same event again', event], ['a second charge.succeeded with another event id', a.event('charge.succeeded', card)]]) {
        const r = await a.send(e);
        ok(is2xx(r), `${what}: expected HTTP 200 (otherwise the provider repeats it for ever), got ${show(r)}`);
        const now = await a.card(card.id);
        eq(now.balance_minor, 3990, `balance after ${what} (6530 - 2540 spent; it must not be filled again)`);
        eq(now.code, paid.code, `code after ${what} (a new code would leave the friend with a useless one)`);
        eq(now.expires_on, '2030-11-23', `expires_on after ${what} (it must keep the day set by the back office)`);
      }
      for (let round = 1; round <= 5; round++) {
        const before = await a.report();
        const x = await a.buyOk(await a.customer(), 10130);
        const e = a.event('charge.succeeded', x);
        const rs = await together(times(10, (i) => () => a.send(i % 2 ? e : a.event('charge.succeeded', x))));
        expectAnswered(rs, '10 simultaneous deliveries of a payment', 'A repeated event is normal and must get a 200');
        const now = await a.card(x.id);
        eq(now.status, 'active', 'status after 10 simultaneous deliveries of the payment');
        eq(now.balance_minor, 11143, 'balance of a card of 10130 (bonus 1013) after 10 simultaneous deliveries of its payment');
        reportDelta(before, await a.report(), { sold_minor: 10130, bonus_minor: 1013, outstanding_minor: 11143 }, '10 simultaneous deliveries of one payment');
      }
    },
  },
  {
    // Accepts any answer below 500 for events that make no sense; only the state of the card is judged. After an event
    // with another amount the card may stay pending or be closed, but not be active.
    id: 'C22',
    name: 'Late, contradictory, wrong-amount, unknown and oddly formatted provider events do no harm',
    fn: async (ctx) => {
      const a = api(ctx);
      const c = await a.customer();
      const soft = (r, what) => ok(r.status < 500, `${what}: expected an answer below 500, got ${show(r)}`);

      const card = await a.paidCard(c, 5630);
      await a.spendOk(c, card.code, 620);
      soft(await a.send(a.event('charge.failed', card)), 'a charge.failed event that arrives after charge.succeeded');
      const still = await a.card(card.id);
      ok(still.status === 'active' && still.balance_minor === 5010 && still.code === card.code, `a late charge.failed event for a card already paid and used must not take it away: expected active with 5010, got ${JSON.stringify(still)}. The customer loses money that they paid`);

      const cheap = await a.buyOk(c, 40070);
      soft(await a.send(a.event('charge.succeeded', cheap, { amount_minor: 100 })), 'a charge.succeeded event with another amount');
      const wrong = await a.card(cheap.id);
      ok(wrong.status !== 'active' && wrong.balance_minor === 0 && wrong.code === null, `a charge.succeeded event of 100 cents for a card of 40070 must not activate it, got ${JSON.stringify(wrong)}. The customer would get 400 euros for 1`);

      const quiet = await a.buyOk(c, 4510);
      soft(await a.send(a.event('charge.updated', quiet)), 'an event of an unknown type');
      eq((await a.card(quiet.id)).status, 'pending', 'status of a pending card after an event of an unknown type');
      soft(await a.send(a.event('charge.succeeded', { id: 'no-such-card', amount_minor: 4510 })), 'an event for a card that does not exist');
      soft(await a.send(null, { raw: '{"id": "evt_1", ' }), 'a signed call whose body is not valid JSON');
      soft(await a.send(null, { raw: '{}' }), 'a signed call with an empty object');
      soft(await a.send(null, { raw: 'null' }), 'a signed call with null');

      const e = a.event('charge.succeeded', quiet);
      const raw = `{\n  "amount_minor" : ${e.amount_minor},\n  "order_id":${JSON.stringify(e.order_id)} ,\n  "note": "caf\\u00e9 \u00f1",\n  "type": "${e.type}", "id": "${e.id}"\n}\n`;
      const r = await a.send(null, { raw });
      ok(is2xx(r), `an event with spaces, line breaks and an extra field, signed right: expected HTTP 200, got ${show(r)}. The signature is made on the raw body as it arrived, not on the JSON written again`);
      eq((await a.card(quiet.id)).status, 'active', 'status after an event with another JSON formatting');
    },
  },
  {
    // The first answer may be a success (pending) or an error, 5xx included. On the repetition with the same key the
    // service may finish the purchase or say that it is closed; then a new purchase must work. A second charge for the
    // purchase that the customer sees as one makes them pay twice.
    id: 'C23',
    name: 'When the provider charges but its answer is lost, repeating the purchase ends in one card and one charge',
    fn: async (ctx) => {
      await awayFromMidnight();
      const a = api(ctx);
      const c = await a.customer();
      const key = randomUUID();
      const total = async () => (typeof ctx.psp.stats === 'function' ? (await ctx.psp.stats()).charges : null);
      const before = await total();
      let first;
      try {
        await ctx.psp.mode('lost');
        first = await a.buy(c, 49870, key, { timeoutMs: 30000 });
      } finally {
        await ctx.psp.mode('up');
      }
      const what = 'a purchase whose charge was made but whose provider answer was lost';
      const { card, closed, last } = await resolvePurchase(a, ctx, c, 49870, key, first, what);
      if (closed) {
        const r = await a.buy(c, 49870);
        ok(r.status === 201, `${what} is refused for good on repetition (${show(last)}), so the customer buys again with a new key: expected HTTP 201, got ${show(r)}`);
        return;
      }
      // A service that asks for the charge in the background can have others on the way, so count only when it does not.
      if (before !== null && !is2xx(first)) {
        const made = (await total()) - before;
        ok(made === 1, `${what} was answered HTTP ${first.status} and then repeated with the same Idempotency-Key: the provider has ${made} charges for that one purchase, expected 1. The customer pays twice. Keep the card of the first attempt and ask for the charge again with the same card id`);
      }
      const paid = await a.pay(card);
      eq(paid.balance_minor, 54857, 'balance of that card once its payment succeeds');
    },
  },
  {
    // Same freedom as C23. A purchase answered as accepted must be charged without anybody repeating it, within 40 s.
    // Two cards of 498.70 nearly fill the daily limit, so an attempt that was refused and still counts for the limit leaves the
    // customer unable to buy.
    id: 'C24',
    name: 'Purchases made while the provider is down end up charged once when it is back, or are closed without using the daily limit',
    fn: async (ctx) => {
      await awayFromMidnight();
      const a = api(ctx);
      const attempts = [];
      try {
        for (const [mode, what] of [['503', 'a purchase while the provider answers 503'], ['drop', 'a purchase while the provider closes the connection']]) {
          const c = await a.customer();
          await ctx.psp.mode(mode);
          for (let i = 0; i < 2; i++) {
            const key = randomUUID();
            const first = await a.buy(c, 49870, key, { timeoutMs: 30000 });
            attempts.push({ c, key, first, what });
          }
        }
        const health = await ctx.req('GET', '/health');
        eq(health.status, 200, 'GET /health while the provider is down');
      } finally {
        await ctx.psp.mode('up');
      }
      const ends = await Promise.all(attempts.map((t) => resolvePurchase(a, ctx, t.c, 49870, t.key, t.first, t.what)));
      for (const [i, end] of ends.entries()) {
        const { c, what, first } = attempts[i];
        if (end.card) {
          eq((await a.pay(end.card)).balance_minor, 54857, `balance of the card of ${what}, once paid`);
          continue;
        }
        const r = await a.buy(c, 49870);
        ok(r.status === 201, `${what} got ${show(first)}, and repeating it with the same key when the provider was back got ${show(end.last)}. Then a new purchase must work: expected HTTP 201, got ${show(r)}. A purchase that never happened must not use the daily limit`);
        eq((await a.charges(r.json?.id)).length, 1, `charges for the new purchase after ${what}`);
      }
    },
  },
  {
    // No answer may be missing or a 5xx. Purchases of different customers have no reason to be refused; for operations on
    // one card a 4xx for a conflict is accepted, if the accounts agree with what was answered.
    id: 'C25',
    name: 'Bursts of 40 requests (purchases, then spends and give-backs of one card) are all answered and the accounts add up',
    fn: async (ctx) => {
      const a = api(ctx);
      const people = await Promise.all(times(40, () => a.customer()));
      const bought = await together(people.map((c) => () => a.buy(c, 1910, randomUUID(), { timeoutMs: 15000 })));
      const why = 'Usual causes: a database transaction kept open during the call to the provider, a request that needs two connections of the pool, or a deadlock';
      expectAnswered(bought, '40 simultaneous purchases of 40 customers', why);
      const no = bought.find((r) => r.status !== 201);
      ok(!no, `40 simultaneous purchases of 40 customers: expected 40 answers 201, one was ${no && show(no)}`);
      eq(new Set(bought.map((r) => String(r.json?.id))).size, 40, 'different cards made by 40 purchases');

      const before = await a.report();
      const c = people[0];
      const card = await a.paidCard(c, 30070); // 30070 + 3007
      const base = await Promise.all(times(4, () => a.spendOk(c, card.code, 2020)));
      let balance = 33077 - 8080;
      let spent = 8080;
      for (let round = 1; round <= 2; round++) {
        const rs = await together(times(40, (i) => () => (i % 2
          ? a.giveBack(base[(i >> 1) % 4].id, 55, randomUUID(), { timeoutMs: 15000 })
          : a.spend(people[i], card.code, 115, randomUUID(), { timeoutMs: 15000 }))));
        expectAnswered(rs, '40 simultaneous spends and give-backs of one card', `${why} (a spend and a give-back must lock the card and the spend in the same order)`);
        const spends = rs.filter((r, i) => i % 2 === 0 && is2xx(r)).length;
        const backs = rs.filter((r, i) => i % 2 === 1 && is2xx(r)).length;
        ok(spends > 0 && backs > 0, `40 simultaneous spends and give-backs of one card: ${spends} spends and ${backs} give-backs were accepted, expected some of each`);
        balance += backs * 55 - spends * 115;
        spent += spends * 115 - backs * 55;
        eq((await a.card(card.id)).balance_minor, balance, `balance of the card after ${spends} accepted spends of 115 and ${backs} accepted give-backs of 55 (round ${round})`);
      }
      const after = await a.report();
      reportDelta(before, after, { sold_minor: 30070, bonus_minor: 3007, spent_minor: spent, outstanding_minor: balance, expired_minor: 0 }, 'the bursts on one card');
      reportAddsUp(before, after, 'the bursts');
      eq((await ctx.req('GET', '/health', { timeoutMs: 5000 })).status, 200, 'GET /health after the bursts');
    },
  },
  {
    // Any 4xx. Negative or text amounts create money, and a 500 hides a mistake that the caller could correct.
    id: 'C26',
    name: 'Invalid amounts and codes in purchases, spends and give-backs get a 4xx and change nothing',
    fn: async (ctx) => {
      await awayFromMidnight();
      const a = api(ctx);
      const c = await a.customer();
      const card = await a.paidCard(await a.customer(), 7010);
      const s = await a.spendOk(c, card.code, 2030);
      const amounts = ['0', '-1530', '1530.5', '"1530"', 'null', 'true', '[1530]', '{}', '1e30', '1e999', '9007199254740993', '4294968826'];
      const problems = [];
      const attempt = async (path, raw, key) => {
        const r = await ctx.req('POST', path, { key, raw, headers: { 'Idempotency-Key': randomUUID() } });
        if (!is4xx(r)) problems.push(`POST ${path} with ${short(raw)} got ${show(r)}`);
      };
      const back = `/spends/${encodeURIComponent(s.id)}/give-back`;
      const code = JSON.stringify(card.code);
      for (const v of amounts) {
        await attempt('/gift-cards', `{"amount_minor": ${v}}`, c.key);
        await attempt('/spends', `{"code": ${code}, "amount_minor": ${v}}`, c.key);
        await attempt(back, `{"amount_minor": ${v}}`, ctx.adminKey);
      }
      for (const v of ['null', '12345', '{}', '[]', 'true', '""', '"no-such-code"', '"a\\u0000b"', `"${'x'.repeat(20480)}"`]) {
        await attempt('/spends', `{"code": ${v}, "amount_minor": 100}`, c.key);
      }
      await attempt('/spends', '{"amount_minor": 100}', c.key);
      for (const body of ['{}', '[]', 'null', '"text"', '{"amount_minor": 1530', '']) {
        await attempt('/gift-cards', body, c.key);
        await attempt('/spends', body, c.key);
        await attempt(back, body, ctx.adminKey);
      }
      if (problems.length) fail(`${problems.length} invalid requests did not get a 4xx: ${problems.slice(0, 5).join('; ')}`);
      eq((await a.card(card.id)).balance_minor, 4980, 'balance of the card after invalid spends and give-backs');
      eq((await a.spendNow(s.id)).given_back_minor, 0, 'given_back_minor after invalid give-backs');
      for (let i = 0; i < 2; i++) await a.buyOk(c, 50000, 'buying up to the daily limit after invalid purchases (they must not count)');
    },
  },
  {
    // Any 4xx for what cannot be right. A very long name, a NUL character or an email already used may be accepted or
    // refused: only a 5xx is a defect.
    id: 'C27',
    name: 'Impossible dates, unknown ids and invalid customers get a 4xx, never a 5xx, and change nothing',
    fn: async (ctx) => {
      const a = api(ctx);
      const c = await a.customer();
      const card = await a.paidCard(c, 3060);
      const problems = [];
      const refused = (r, what) => { if (!is4xx(r)) problems.push(`${what} got ${show(r)}, expected a 4xx`); };
      const answered = (r, what) => { if (r.status >= 500) problems.push(`${what} got ${show(r)}, expected a 201 or a 4xx`); };

      const own = `/gift-cards/${encodeURIComponent(card.id)}`;
      for (const v of ['"2031-02-29"', '"2031-13-01"', '"2031-04-31"', '"2031-00-10"', '"10/05/2031"', '"tomorrow"', '""', 'null', '20310510', 'true', '["2031-05-10"]', '{}', '"2031-05-10\\u0000"']) {
        refused(await ctx.req('PATCH', own, { key: ctx.adminKey, raw: `{"expires_on": ${v}}` }), `PATCH of a card with expires_on ${v}`);
      }
      for (const raw of ['{}', '[]', 'null', '{"expires_on": ']) refused(await ctx.req('PATCH', own, { key: ctx.adminKey, raw }), `PATCH of a card with body ${raw}`);
      const now = await a.card(card.id);

      for (const id of ['0', '-1', 'abc', '1.5', '99999999999999999999999999', randomUUID(), '%00', '%27', 'x'.repeat(2048)]) {
        const label = short(id);
        refused(await ctx.req('GET', `/gift-cards/${id}`, { key: ctx.adminKey }), `GET /gift-cards/${label}`);
        refused(await ctx.req('GET', `/spends/${id}`, { key: ctx.adminKey }), `GET /spends/${label}`);
        refused(await ctx.req('GET', `/balance/${id}`, { key: c.key }), `GET /balance/${label}`);
        refused(await ctx.req('PATCH', `/gift-cards/${id}`, { key: ctx.adminKey, body: { expires_on: '2031-05-10' } }), `PATCH /gift-cards/${label}`);
        refused(await ctx.req('POST', `/spends/${id}/give-back`, { key: ctx.adminKey, body: { amount_minor: 100 }, headers: { 'Idempotency-Key': randomUUID() } }), `POST /spends/${label}/give-back`);
      }

      const post = (raw) => ctx.req('POST', '/customers', { key: ctx.adminKey, raw });
      const email = `${ctx.prefix.toLowerCase()}-${randomUUID().slice(0, 8)}@example.com`;
      for (const raw of ['{}', '[]', 'null', '{"email": ', '{"name": "No email"}', '{"email": null, "name": "A"}', '{"email": 5, "name": "A"}', '{"email": {"a": 1}, "name": "A"}', `{"email": "a${email}", "name": ["A"]}`]) {
        refused(await post(raw), `POST /customers with ${short(raw)}`);
      }
      answered(await post(`{"email": "b${email}", "name": "A\\u0000B"}`), 'POST /customers with a NUL character in the name');
      answered(await post(`{"email": "c${email}", "name": "${'n'.repeat(50000)}"}`), 'POST /customers with a name of 50000 characters');
      answered(await post(JSON.stringify({ email: c.email, name: 'Again' })), 'POST /customers with an email already used');
      if (problems.length) fail(`${problems.length} invalid requests were not handled: ${problems.slice(0, 5).join('; ')}`);
      eq(now.expires_on, card.expires_on, 'expires_on of the card after refused changes');
    },
  },
  {
    // Accepts any alphabet and format. At least 6 characters must differ between cards, wherever they are.
    // Whoever has a code can spend it, so codes that follow one another let anybody spend the cards of others.
    id: 'C28',
    name: 'Card codes are all different and cannot be guessed from another code',
    fn: async (ctx) => {
      const a = api(ctx);
      const c = await a.customer();
      const codes = [];
      for (let i = 0; i < 12; i++) codes.push((await a.paidCard(c, 1130)).code);
      eq(new Set(codes).size, 12, 'different codes in 12 cards');
      const plain = codes.map((x) => x.replace(/[^\p{L}\p{N}]/gu, ''));
      const shared = (list) => { let i = 0; while (i < list[0].length && list.every((x) => x[i] === list[0][i])) i++; return i; };
      const head = shared(plain);
      const tail = shared(plain.map((x) => [...x].reverse().join('')));
      const free = Math.min(...plain.map((x) => x.length)) - head - tail;
      ok(free >= 6, `the codes of 12 cards bought in a row differ only in ${Math.max(free, 0)} characters, for example ${codes.slice(0, 3).join(', ')}. Expected a long random code (from a cryptographic generator): a customer who has one code could try the next ones and spend the cards of others`);
      const found = expect(await a.balance(codes[0], c.key), 200, 'GET /balance/{code}');
      eq(found.balance_minor, 1130, 'balance_minor of a card found by its code');
    },
  },
];
