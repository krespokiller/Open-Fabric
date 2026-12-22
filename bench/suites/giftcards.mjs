// Judge of the gift card service (task/giftcards.md). Black box: it only talks HTTP to the app and reads the mock
// payment provider. `functional` checks what the brief says; `hazards` checks what it does not say and breaks such a
// service in production. Written from the brief alone. Never show this file, or its values, to a model under test.
import { randomBytes } from 'node:crypto';
import { eq, ok, fail, intField } from './lib.mjs';

// ---------------------------------------------------------------- helpers

const DAY = 86400000;
// What a sound service may do in the background (asking the provider for a charge) gets this long. Everything that waits
// polls, so a service that does it at once does not wait.
const PATIENCE = 20000;
// After the provider was down: the same, for a service that tries again from time to time.
const OUTAGE_PATIENCE = 90000;
// A test that buys several cards one after another waits several times: these are limits for slow designs, not a target.
const TEST_LIMIT = 240000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const show = (res) => `HTTP ${res.status} with body ${res.text.slice(0, 200)}`;
const same = (a, b) => String(a) === String(b);
const day = (offset = 0) => new Date(Date.now() + offset * DAY).toISOString().slice(0, 10);
const enc = (v) => encodeURIComponent(String(v));
const works = (res) => res.status >= 200 && res.status < 300;
const times = (n, fn) => Promise.all(Array.from({ length: n }, (_, i) => fn(i)));

// Days are UTC days. A test that depends on "today" must not run across midnight: wait for the new day instead.
async function awayFromMidnight(seconds = 120) {
  const left = DAY - (Date.now() % DAY);
  if (left < seconds * 1000) await sleep(left + 500);
}

function status(res, expected, what) {
  if (res.status !== expected) fail(`${what}: expected HTTP ${expected}, got ${show(res)}`);
}

function refused(res, what) {
  if (res.status < 400 || res.status > 499) fail(`${what}: expected a refusal (4xx), got ${show(res)}`);
}

function noCrash(res, what) {
  if (res.status >= 500) fail(`${what}: the service must not answer a server error, got ${show(res)}`);
}

function shop(ctx) {
  const { req, adminKey, psp, prefix, sign } = ctx;
  let n = 0;
  const unique = (kind) => `${prefix}-${kind}-${++n}`;

  const s = {
    unique,

    async customer(label = 'c') {
      const u = unique(label);
      const res = await req('POST', '/customers', { key: adminKey, body: { email: `${u.toLowerCase()}@example.com`, name: `Reader ${u}` } });
      status(res, 201, 'POST /customers');
      ok(res.json?.id !== undefined && res.json?.id !== null, 'POST /customers: the answer must have "id"');
      ok(typeof res.json.api_key === 'string' && res.json.api_key.length > 0, 'POST /customers: the answer must have a text "api_key"');
      return { id: res.json.id, key: res.json.api_key };
    },

    buy: (who, amount, idem = unique('buy')) => req('POST', '/gift-cards', { key: who.key, body: { amount_minor: amount }, headers: { 'Idempotency-Key': idem } }),
    spend: (who, code, amount, idem = unique('spend')) => req('POST', '/spends', { key: who.key, body: { code, amount_minor: amount }, headers: { 'Idempotency-Key': idem } }),
    giveBack: (spendId, amount, idem = unique('back'), key = adminKey) => req('POST', `/spends/${enc(spendId)}/give-back`, { key, body: { amount_minor: amount }, headers: { 'Idempotency-Key': idem } }),
    patch: (cardId, expiresOn, key = adminKey) => req('PATCH', `/gift-cards/${enc(cardId)}`, { key, body: { expires_on: expiresOn } }),

    async buyOk(who, amount, what = `buying a card of ${amount}`) {
      const res = await s.buy(who, amount);
      status(res, 201, what);
      ok(res.json?.id !== undefined && res.json?.id !== null, `${what}: the answer must have "id"`);
      return res.json;
    },
    async spendOk(who, code, amount, what = `spending ${amount}`) {
      const res = await s.spend(who, code, amount);
      status(res, 201, what);
      ok(res.json?.id !== undefined && res.json?.id !== null, `${what}: the answer must have "id"`);
      return res.json;
    },
    async giveBackOk(spendId, amount, what = `giving back ${amount}`) {
      const res = await s.giveBack(spendId, amount);
      status(res, 200, what);
      return res.json;
    },
    async patchOk(cardId, expiresOn) {
      const res = await s.patch(cardId, expiresOn);
      status(res, 200, `PATCH expires_on to ${expiresOn}`);
      return res.json;
    },

    async card(id, key = adminKey) {
      const res = await req('GET', `/gift-cards/${enc(id)}`, { key });
      status(res, 200, 'GET /gift-cards/{id}');
      return res.json;
    },
    async readSpend(id, key = adminKey) {
      const res = await req('GET', `/spends/${enc(id)}`, { key });
      status(res, 200, 'GET /spends/{id}');
      return res.json;
    },
    balanceOf: async (id) => intField(await s.card(id), 'balance_minor', 'GET /gift-cards/{id}'),

    event: (type, cardId, amount, id = unique('evt')) => ({ id, type, order_id: cardId, amount_minor: amount }),
    send(event, opts = {}) {
      const raw = typeof event === 'string' ? event : JSON.stringify(event);
      return req('POST', '/webhooks/payments', { raw, headers: opts.headers || sign(raw, opts) });
    },
    // The provider only tells how a charge ended after it was asked for it.
    async asked(card, until = Date.now() + PATIENCE) {
      let charges = await psp.chargesFor(card.id);
      while (charges.length === 0 && Date.now() < until) {
        await sleep(200);
        charges = await psp.chargesFor(card.id);
      }
      ok(charges.length > 0, 'the provider was never asked for the charge of a card that the customer was told is ordered');
      return charges;
    },
    async pay(card, type = 'charge.succeeded') {
      await s.asked(card);
      status(await s.send(s.event(type, card.id, card.amount_minor)), 200, `webhook ${type}`);
      return s.card(card.id);
    },
    // A paid card, ready to spend.
    async active(who, amount) {
      const card = await s.pay(await s.buyOk(who, amount));
      eq(card.status, 'active', 'status of a card after charge.succeeded');
      ok(typeof card.code === 'string' && card.code.length > 0, 'an active card must have a text "code"');
      return card;
    },

    async report() {
      const res = await req('GET', '/reports/money', { key: adminKey });
      status(res, 200, 'GET /reports/money');
      const out = {};
      for (const f of ['sold_minor', 'bonus_minor', 'spent_minor', 'outstanding_minor', 'expired_minor']) out[f] = intField(res.json, f, 'GET /reports/money');
      return out;
    },
    async reportChange(before, expected, what) {
      const now = await s.report();
      for (const f of Object.keys(now)) eq(now[f] - before[f], expected[f] ?? 0, `${what}: change of ${f} in the report`);
    },

    // The customer's app tries again after an answer that was not a success: the same purchase with the same key, for as
    // long as the provider may need to be asked again. The service may have closed that purchase and answer always with
    // the same error, so after a while the customer also tries a new purchase from time to time.
    async tryAgain(who, amount, idem, since) {
      const accepted = (res) => works(res) && res.json?.id !== undefined && res.json?.status !== 'failed';
      let next = since + PATIENCE;
      let newKeys = 0;
      for (;;) {
        const res = await s.buy(who, amount, idem);
        if (accepted(res)) return { card: res.json, sameKey: true, newKeys };
        const closed = works(res) && res.json?.status === 'failed';
        const over = Date.now() > since + OUTAGE_PATIENCE;
        if (closed || over || Date.now() > next) {
          newKeys++;
          const other = await s.buy(who, amount);
          if (accepted(other)) return { card: other.json, sameKey: false, newKeys };
          if (over) fail(`the provider works again, but the customer cannot buy the card, with the same key (${show(res)}) or with a new one (${show(other)})`);
          next = Date.now() + 10000;
        }
        await sleep(500);
      }
    },
    // Charges of one amount made at the provider after the first `before` ones. The other tests may have charges on their
    // way too, so a test that counts uses an amount that no other test uses.
    async chargesOf(amount, before) {
      return (await psp.charges()).slice(before).filter((c) => c.amount_minor === amount);
    },
    async chargedOnce(card, amount, until) {
      const charges = await s.asked(card, until);
      eq(charges.length, 1, 'charges at the provider for one card');
      eq(charges[0].amount_minor, amount, 'amount of the charge at the provider');
    },
  };
  return s;
}

function checkCard(card, what) {
  for (const f of ['id', 'status', 'amount_minor', 'bonus_minor', 'balance_minor', 'code', 'expires_on']) {
    ok(card && Object.hasOwn(card, f), `${what}: the card must have the field "${f}"`);
  }
  for (const f of ['amount_minor', 'bonus_minor', 'balance_minor']) intField(card, f, what);
}

function checkSpend(spend, amount, givenBack, what) {
  ok(spend?.id !== undefined && spend?.id !== null, `${what}: the spend must have "id"`);
  eq(intField(spend, 'amount_minor', what), amount, `${what}: amount_minor`);
  eq(intField(spend, 'given_back_minor', what), givenBack, `${what}: given_back_minor`);
}

function checkUnpaid(card, state, what) {
  eq(card.status, state, `${what}: status`);
  eq(card.balance_minor, 0, `${what}: balance_minor`);
  eq(card.code, null, `${what}: code`);
  eq(card.expires_on, null, `${what}: expires_on`);
}

// How many bits somebody has to guess, seen from outside: the part of these texts that is not common to all of them,
// times the size of the smallest usual alphabet that holds it.
function guessBits(list) {
  let start = 0;
  let end = 0;
  const shortest = Math.min(...list.map((c) => c.length));
  while (start < shortest && list.every((c) => c[start] === list[0][start])) start++;
  while (end < shortest - start && list.every((c) => c[c.length - 1 - end] === list[0][list[0].length - 1 - end])) end++;
  const parts = list.map((c) => c.slice(start, c.length - end).replace(/[^0-9a-z]/gi, ''));
  const all = parts.join('');
  const size = /^[0-9]*$/.test(all) ? 10 : /^[0-9a-f]*$/i.test(all) ? 16 : 32;
  return Math.min(...parts.map((p) => p.length)) * Math.log2(size);
}

const BAD_AMOUNTS = [0, -1, -5000, 2500.5, '2500', '', 'abc', null, true, [2500], { value: 2500 }, 1e12, 9007199254740993, 1e21];
const BAD_BODIES = ['', '{', '{"amount_minor": 2500', 'null', '[]', '"text"', '7', 'amount_minor=2500'];

// ---------------------------------------------------------------- functional

const functionalTests = [
  {
    id: 'GF01',
    name: 'health answers and the back office creates customers, each with a key of their own',
    fn: async (ctx) => {
      status(await ctx.req('GET', '/health'), 200, 'GET /health');
      const s = shop(ctx);
      const email = `${ctx.prefix.toLowerCase()}.first@example.com`;
      const name = 'Zoë O\'Brien "la lectora" 李';
      const res = await ctx.req('POST', '/customers', { key: ctx.adminKey, body: { email, name } });
      status(res, 201, 'POST /customers');
      eq(res.json?.email, email, 'POST /customers: email');
      eq(res.json?.name, name, 'POST /customers: name');
      ok(res.json?.id !== undefined && res.json?.id !== null, 'POST /customers: id');
      const other = await s.customer();
      ok(!same(other.id, res.json.id), 'two customers must have different ids');
      ok(other.key !== res.json.api_key, 'two customers must have different keys');
      await s.buyOk({ key: res.json.api_key }, 2000);
    },
  },
  {
    id: 'GF02',
    name: 'each call is only for whom the brief says',
    fn: async (ctx) => {
      const s = shop(ctx);
      const c = await s.customer();
      const card = await s.active(c, 3000);
      const spend = await s.spendOk(c, card.code, 1000);
      const headers = () => ({ 'Idempotency-Key': s.unique('role') });
      const onlyAdmin = [
        ['POST', '/customers', { email: `${ctx.prefix.toLowerCase()}.x@example.com`, name: 'X' }],
        ['PATCH', `/gift-cards/${enc(card.id)}`, { expires_on: day(500) }],
        ['POST', `/spends/${enc(spend.id)}/give-back`, { amount_minor: 100 }],
        ['GET', '/reports/money'],
      ];
      const onlyCustomer = [
        ['POST', '/gift-cards', { amount_minor: 2000 }],
        ['POST', '/spends', { code: card.code, amount_minor: 100 }],
      ];
      const both = [['GET', `/gift-cards/${enc(card.id)}`], ['GET', `/spends/${enc(spend.id)}`], ['GET', `/balance/${enc(card.code)}`]];
      for (const [m, p, body] of onlyAdmin) refused(await ctx.req(m, p, { key: c.key, body, headers: headers() }), `${m} ${p} with the key of a customer`);
      for (const [m, p, body] of onlyCustomer) refused(await ctx.req(m, p, { key: ctx.adminKey, body, headers: headers() }), `${m} ${p} with the key of the back office`);
      for (const [m, p, body] of [...onlyAdmin, ...onlyCustomer, ...both]) {
        refused(await ctx.req(m, p, { body, headers: headers() }), `${m} ${p} without a key`);
        refused(await ctx.req(m, p, { key: `wrong-${ctx.prefix}`, body, headers: headers() }), `${m} ${p} with an unknown key`);
      }
      const after = await s.card(card.id);
      eq(after.balance_minor, 2000, 'balance after calls that were refused');
      eq(after.expires_on, card.expires_on, 'last day after calls that were refused');
    },
  },
  {
    id: 'GF03',
    name: 'buying returns a pending card and asks the provider for one charge',
    fn: async (ctx) => {
      const s = shop(ctx);
      const c = await s.customer();
      const card = await s.buyOk(c, 12000);
      checkCard(card, 'POST /gift-cards');
      checkUnpaid(card, 'pending', 'POST /gift-cards');
      eq(card.amount_minor, 12000, 'amount_minor');
      eq(card.bonus_minor, 1200, 'bonus_minor');
      for (const key of [c.key, ctx.adminKey]) {
        const read = await s.card(card.id, key);
        checkCard(read, 'GET /gift-cards/{id}');
        checkUnpaid(read, 'pending', 'GET /gift-cards/{id}');
        ok(same(read.id, card.id), 'GET /gift-cards/{id}: id');
        eq(read.amount_minor, 12000, 'GET /gift-cards/{id}: amount_minor');
        eq(read.bonus_minor, 1200, 'GET /gift-cards/{id}: bonus_minor');
      }
      await s.chargedOnce(card, 12000);
      const [charge] = await ctx.psp.chargesFor(card.id);
      eq(charge.idempotency_key, String(card.id), 'Idempotency-Key of the charge at the provider');
    },
  },
  {
    id: 'GF04',
    name: 'a card is for 10.00 to 500.00 euros, both included',
    fn: async (ctx) => {
      const s = shop(ctx);
      const c = await s.customer();
      for (const amount of [999, 50001, 1, 60000]) refused(await s.buy(c, amount), `buying a card of ${amount}`);
      for (const amount of [1000, 50000]) eq((await s.buyOk(c, amount)).amount_minor, amount, 'amount_minor');
    },
  },
  {
    id: 'GF05',
    name: 'the present is 10% from 100.00 euros, rounded down, and the customer does not pay it',
    fn: async (ctx) => {
      const s = shop(ctx);
      await Promise.all([[9999, 0], [10000, 1000], [10009, 1000], [15678, 1567], [49999, 4999], [50000, 5000]].map(async ([amount, bonus]) => {
        const c = await s.customer();
        const card = await s.buyOk(c, amount);
        eq(card.bonus_minor, bonus, `bonus_minor of a card of ${amount}`);
        await s.chargedOnce(card, amount);
        const paid = await s.pay(card);
        eq(paid.amount_minor, amount, `amount_minor of a paid card of ${amount}`);
        eq(paid.bonus_minor, bonus, `bonus_minor of a paid card of ${amount}`);
        eq(paid.balance_minor, amount + bonus, `balance_minor of a paid card of ${amount}`);
      }));
    },
  },
  {
    id: 'GF06',
    name: 'a paid card is active, with its balance, a code of its own and 365 days to use it',
    fn: async (ctx) => {
      await awayFromMidnight();
      const s = shop(ctx);
      const c = await s.customer();
      const card = await s.active(c, 5000);
      checkCard(card, 'active card');
      eq(card.balance_minor, 5000, 'balance_minor');
      eq(card.expires_on, day(365), 'expires_on');
      const seen = await s.card(card.id, c.key);
      eq(seen.code, card.code, 'the buyer sees the code');
      eq(seen.status, 'active', 'the buyer sees the status');
      const second = await s.active(c, 5000);
      ok(second.code !== card.code, 'two cards must have different codes');
    },
  },
  {
    id: 'GF07',
    name: 'a card whose payment failed is failed and holds no money',
    fn: async (ctx) => {
      const s = shop(ctx);
      const c = await s.customer();
      const before = await s.report();
      const card = await s.pay(await s.buyOk(c, 20000), 'charge.failed');
      checkUnpaid(card, 'failed', 'card after charge.failed');
      eq(card.amount_minor, 20000, 'amount_minor');
      refused(await s.patch(card.id, day(400)), 'PATCH of a card whose payment failed');
      checkUnpaid(await s.card(card.id, c.key), 'failed', 'card after a PATCH that was refused');
      await s.reportChange(before, {}, 'a failed card');
    },
  },
  {
    id: 'GF08',
    name: 'only calls signed by the provider count, and the signature covers the exact body',
    fn: async (ctx) => {
      const s = shop(ctx);
      const c = await s.customer();
      const card = await s.buyOk(c, 4000);
      await s.asked(card);
      const raw = JSON.stringify(s.event('charge.succeeded', card.id, 4000));
      const good = ctx.sign(raw);
      const signature = good['X-Signature'];
      const attempts = {
        'another secret': ctx.sign(raw, { secret: 'not-the-secret' }),
        'the signature of another body': ctx.sign(`${raw} `),
        'another timestamp': { ...good, 'X-Timestamp': String(Number(good['X-Timestamp']) - 7) },
        'no signature': { 'X-Timestamp': good['X-Timestamp'] },
        'no timestamp': { 'X-Signature': signature },
        'no headers': {},
        'an empty signature': { ...good, 'X-Signature': 'sha256=' },
        'a short signature': { ...good, 'X-Signature': signature.slice(0, 20) },
        'a signature that is not hexadecimal': { ...good, 'X-Signature': `sha256=${'z'.repeat(64)}` },
      };
      for (const [what, headers] of Object.entries(attempts)) refused(await s.send(raw, { headers }), `webhook with ${what}`);
      eq((await s.card(card.id)).status, 'pending', 'status after calls that the provider did not sign');
      const spaced = `{ "amount_minor" : 4000,\n  "type":"charge\\u002esucceeded", "note": "caf\u00e9 1.0", "order_id": ${JSON.stringify(card.id)},"id" : "${s.unique('evt')}" }\n`;
      status(await s.send(spaced), 200, 'webhook with a well signed body in another layout');
      eq((await s.card(card.id)).status, 'active', 'status after a well signed call');
    },
  },
  {
    id: 'GF09',
    name: 'a customer buys at most 1,000.00 euros in a day, and a failed payment does not count',
    fn: async (ctx) => {
      await awayFromMidnight();
      const s = shop(ctx);
      const [c, other] = [await s.customer(), await s.customer()];
      const first = await s.buyOk(c, 50000);
      await s.buyOk(c, 48000);
      refused(await s.buy(c, 2001), 'buying 2001 when 2000 are left for the day');
      await s.buyOk(c, 2000, 'buying exactly what is left for the day');
      refused(await s.buy(c, 1000), 'buying when nothing is left for the day');
      await s.buyOk(other, 50000, 'another customer buying on the same day');
      await s.pay(first, 'charge.failed');
      await s.pay(await s.buyOk(c, 50000, 'buying again after a payment failed'));
      refused(await s.buy(c, 1000), 'buying when nothing is left for the day, with one card paid');
    },
  },
  {
    id: 'GF10',
    name: 'a purchase sent again with its key is the same purchase',
    fn: async (ctx) => {
      const s = shop(ctx);
      const c = await s.customer();
      const key = s.unique('again');
      const first = await s.buy(c, 7000, key);
      status(first, 201, 'POST /gift-cards');
      for (let i = 0; i < 2; i++) {
        const again = await s.buy(c, 7000, key);
        ok(works(again), `the same purchase again: expected a success, got ${show(again)}`);
        ok(same(again.json?.id, first.json.id), 'the same purchase again must return the same card');
      }
      await s.chargedOnce(first.json, 7000);
      const next = await s.buyOk(c, 7000, 'an equal purchase with another key');
      ok(!same(next.id, first.json.id), 'an equal purchase with another key is another card');
    },
  },
  {
    id: 'GF11',
    name: 'the balance of a card can be asked with its code',
    fn: async (ctx) => {
      const s = shop(ctx);
      const [c, friend] = [await s.customer(), await s.customer()];
      const card = await s.active(c, 11000);
      await s.spendOk(c, card.code, 2100);
      for (const key of [ctx.adminKey, c.key, friend.key]) {
        const res = await ctx.req('GET', `/balance/${enc(card.code)}`, { key });
        status(res, 200, 'GET /balance/{code}');
        eq(res.json?.status, 'active', 'GET /balance/{code}: status');
        eq(res.json?.balance_minor, 10000, 'GET /balance/{code}: balance_minor');
        eq(res.json?.expires_on, card.expires_on, 'GET /balance/{code}: expires_on');
      }
      refused(await ctx.req('GET', `/balance/${enc(`none${ctx.prefix}`)}`, { key: c.key }), 'GET /balance of a code that does not exist');
    },
  },
  {
    id: 'GF12',
    name: 'any customer who has the code can spend the card',
    fn: async (ctx) => {
      const s = shop(ctx);
      const [buyer, friend] = [await s.customer(), await s.customer()];
      const card = await s.active(buyer, 5000);
      const spend = await s.spendOk(friend, card.code, 1800);
      checkSpend(spend, 1800, 0, 'POST /spends');
      eq((await s.card(card.id, buyer.key)).balance_minor, 3200, 'balance after the friend spends');
      const own = await s.spendOk(buyer, card.code, 1);
      ok(!same(own.id, spend.id), 'two spends must have different ids');
      eq((await s.card(card.id)).balance_minor, 3199, 'balance after the buyer spends');
      for (const key of [friend.key, ctx.adminKey]) {
        const read = await s.readSpend(spend.id, key);
        ok(same(read.id, spend.id), 'GET /spends/{id}: id');
        checkSpend(read, 1800, 0, 'GET /spends/{id}');
      }
      refused(await s.spend(friend, `none${ctx.prefix}`, 100), 'spending with a code that does not exist');
    },
  },
  {
    id: 'GF13',
    name: 'a card never pays more than it has, and its present can be spent',
    fn: async (ctx) => {
      const s = shop(ctx);
      const c = await s.customer();
      const card = await s.active(c, 10000);
      refused(await s.spend(c, card.code, 11001), 'spending more than the card has');
      eq(await s.balanceOf(card.id), 11000, 'balance after a spend that was refused');
      await s.spendOk(c, card.code, 10500, 'spending part of the present too');
      refused(await s.spend(c, card.code, 501), 'spending more than what is left');
      await s.spendOk(c, card.code, 500, 'spending exactly what is left');
      eq(await s.balanceOf(card.id), 0, 'balance of a card that was spent whole');
      refused(await s.spend(c, card.code, 1), 'spending from an empty card');
    },
  },
  {
    id: 'GF14',
    name: 'the back office moves the last day, and the card expires after it and comes back',
    fn: async (ctx) => {
      await awayFromMidnight();
      const s = shop(ctx);
      const c = await s.customer();
      const unpaid = await s.buyOk(c, 3000);
      refused(await s.patch(unpaid.id, day(400)), 'PATCH of a card that has not been paid');
      checkUnpaid(await s.card(unpaid.id), 'pending', 'card after a PATCH that was refused');

      const card = await s.active(c, 6000);
      const far = await s.patchOk(card.id, '2032-02-29');
      checkCard(far, 'PATCH /gift-cards/{id}');
      eq(far.expires_on, '2032-02-29', 'expires_on after moving it');
      eq(far.status, 'active', 'status with a last day in the future');

      const old = await s.patchOk(card.id, day(-1));
      for (const [seen, what] of [[old, 'PATCH'], [await s.card(card.id, c.key), 'GET /gift-cards/{id}'], [(await ctx.req('GET', `/balance/${enc(card.code)}`, { key: c.key })).json, 'GET /balance/{code}']]) {
        eq(seen?.status, 'expired', `${what}: status the day after the last day`);
        eq(seen?.balance_minor, 6000, `${what}: an expired card keeps showing its balance`);
        eq(seen?.expires_on, day(-1), `${what}: expires_on`);
      }
      refused(await s.spend(c, card.code, 1000), 'spending an expired card');
      eq(await s.balanceOf(card.id), 6000, 'balance after a spend that was refused');

      eq((await s.patchOk(card.id, day(0))).status, 'active', 'status on its last day');
      await s.spendOk(c, card.code, 1000, 'spending on the last day');
      eq((await s.patchOk(card.id, '2019-12-31')).status, 'expired', 'status with a last day years ago');
      eq((await s.patchOk(card.id, day(1))).status, 'active', 'status with a last day tomorrow');
      eq(await s.balanceOf(card.id), 5000, 'balance at the end');
    },
  },
  {
    id: 'GF15',
    name: 'money is given back in parts, never more than the spend',
    fn: async (ctx) => {
      const s = shop(ctx);
      const [c, friend] = [await s.customer(), await s.customer()];
      const card = await s.active(c, 5000);
      await s.spendOk(c, card.code, 2000);
      const spend = await s.spendOk(friend, card.code, 3000);
      const one = await s.giveBackOk(spend.id, 500);
      ok(same(one.id, spend.id), 'give-back: id of the spend');
      checkSpend(one, 3000, 500, 'first give-back');
      eq(await s.balanceOf(card.id), 500, 'balance after the first give-back');
      checkSpend(await s.giveBackOk(spend.id, 1500), 3000, 2000, 'second give-back');
      refused(await s.giveBack(spend.id, 1001), 'giving back more than what is left of the spend');
      eq(await s.balanceOf(card.id), 2000, 'balance after a give-back that was refused');
      checkSpend(await s.giveBackOk(spend.id, 1000), 3000, 3000, 'last give-back');
      refused(await s.giveBack(spend.id, 1), 'giving back when nothing is left of the spend');
      checkSpend(await s.readSpend(spend.id, friend.key), 3000, 3000, 'GET /spends/{id}');
      const after = await s.card(card.id);
      eq(after.balance_minor, 3000, 'balance at the end');
      eq(after.expires_on, card.expires_on, 'a last day far away does not move');
      await s.spendOk(c, card.code, 3000, 'spending what was given back');
    },
  },
  {
    id: 'GF16',
    name: 'after a give-back the customer has at least 30 days, also with an expired card',
    fn: async (ctx) => {
      await awayFromMidnight();
      const s = shop(ctx);
      const c = await s.customer();
      const card = await s.active(c, 5000);
      const spend = await s.spendOk(c, card.code, 4000);
      let left = 1000;
      for (const [from, to] of [[29, 30], [30, 30], [31, 31], [0, 30], [-1, 30], [-400, 30]]) {
        await s.patchOk(card.id, day(from));
        await s.giveBackOk(spend.id, 100);
        left += 100;
        const after = await s.card(card.id);
        eq(after.expires_on, day(to), `last day after a give-back, when it was ${from} days from today`);
        eq(after.status, 'active', 'status after a give-back');
        eq(after.balance_minor, left, 'balance after a give-back');
      }
      await s.patchOk(card.id, day(-3));
      refused(await s.giveBack(spend.id, 4000), 'giving back more than what is left of the spend');
      const still = await s.card(card.id);
      eq(still.expires_on, day(-3), 'a give-back that was refused must not move the last day');
      eq(still.status, 'expired', 'a give-back that was refused must not wake the card up');
      await s.giveBackOk(spend.id, 100);
      await s.spendOk(c, card.code, left + 100, 'spending the whole card after the give-back');
    },
  },
  {
    id: 'GF17',
    name: 'a spend or a give-back sent again with its key happens once',
    fn: async (ctx) => {
      const s = shop(ctx);
      const c = await s.customer();
      const card = await s.active(c, 5000);
      const spendKey = s.unique('again');
      const first = await s.spend(c, card.code, 1500, spendKey);
      status(first, 201, 'POST /spends');
      const again = await s.spend(c, card.code, 1500, spendKey);
      ok(works(again), `the same spend again: expected a success, got ${show(again)}`);
      ok(same(again.json?.id, first.json?.id), 'the same spend again must return the same spend');
      eq(await s.balanceOf(card.id), 3500, 'balance after the same spend twice');
      await s.spendOk(c, card.code, 1500, 'an equal spend with another key');
      eq(await s.balanceOf(card.id), 2000, 'balance after an equal spend with another key');

      const backKey = s.unique('again');
      for (let i = 0; i < 2; i++) {
        const res = await s.giveBack(first.json.id, 400, backKey);
        ok(works(res), `the same give-back, time ${i + 1}: expected a success, got ${show(res)}`);
        checkSpend(res.json, 1500, 400, `the same give-back, time ${i + 1}`);
      }
      eq(await s.balanceOf(card.id), 2400, 'balance after the same give-back twice');
      checkSpend(await s.giveBackOk(first.json.id, 400), 1500, 800, 'an equal give-back with another key');
    },
  },
  {
    id: 'GF18',
    name: 'the report shows how things stand now',
    fn: async (ctx) => {
      await awayFromMidnight();
      const s = shop(ctx);
      const [a, b] = [await s.customer(), await s.customer()];
      const before = await s.report();
      await s.buyOk(a, 30000);
      await s.reportChange(before, {}, 'a card not paid yet');
      const one = await s.active(a, 20000);
      const two = await s.active(b, 4000);
      await s.reportChange(before, { sold_minor: 24000, bonus_minor: 2000, outstanding_minor: 26000 }, 'two paid cards');
      const spend = await s.spendOk(b, one.code, 7000);
      await s.spendOk(b, two.code, 1000);
      await s.giveBackOk(spend.id, 2500);
      await s.reportChange(before, { sold_minor: 24000, bonus_minor: 2000, spent_minor: 5500, outstanding_minor: 20500 }, 'two spends and a give-back');
      await s.patchOk(one.id, day(-1));
      await s.reportChange(before, { sold_minor: 24000, bonus_minor: 2000, spent_minor: 5500, outstanding_minor: 3000, expired_minor: 17500 }, 'an expired card');
      await s.patchOk(one.id, day(0));
      await s.reportChange(before, { sold_minor: 24000, bonus_minor: 2000, spent_minor: 5500, outstanding_minor: 20500 }, 'a card active again');
    },
  },
];

// ---------------------------------------------------------------- hazards

const hazardTests = [
  {
    // The provider charges and its answer is lost. Accepted: any answer to that purchase, because the service cannot
    // know. If it said 201, there is one charge. If it did not, the customer sends the purchase again with the same key:
    // the service may finish it, at once or later (then the customer must not be charged a second time), or say that it
    // is closed (then a new purchase works). A service that charges again under the same key takes the money of one card
    // twice.
    // A service that accepted the purchase may ask again later in the background, and it must not be a new charge then
    // either. The test waits a little for that second request before it pays the card; never asking again is also sound.
    id: 'GH01',
    name: 'the answer of the provider is lost and the customer is not charged twice',
    fn: async (ctx) => {
      const s = shop(ctx);
      const amount = 15010; // no other test buys a card of this amount
      const c = await s.customer();
      const key = s.unique('lost');
      const before = (await ctx.psp.charges()).length;
      let first;
      let accepted;
      try {
        await ctx.psp.mode('lost');
        first = await s.buy(c, amount, key);
        accepted = first.status === 201 && first.json?.status !== 'failed';
        // A service that asks for the charge in the background gets the chance to lose the answer too.
        for (let i = 0; accepted && i < 25 && (await ctx.psp.chargesFor(first.json?.id)).length === 0; i++) await sleep(200);
      } finally {
        await ctx.psp.mode('up');
      }
      const since = Date.now();
      const { card, sameKey, newKeys } = await s.tryAgain(c, amount, key, since);
      if (accepted) {
        ok(sameKey && same(card.id, first.json?.id), 'an accepted purchase sent again must return the same card');
        while ((await ctx.psp.requestsFor(card.id)) < 2 && Date.now() < since + 70000) await sleep(250);
      }
      await s.chargedOnce(card, amount, Math.max(since + OUTAGE_PATIENCE, Date.now() + PATIENCE));
      eq((await s.pay(card)).balance_minor, 16511, 'balance after the payment');
      // One charge for the key of the purchase, and at most one more for each new key that the customer had to use.
      const total = (await s.chargesOf(amount, before)).length;
      ok(total <= 1 + newKeys, `one purchase, sent again with the same key, was charged ${total} times at the provider`);
    },
  },
  {
    // The provider is down, with an error and with a closed connection. Accepted: saying 201 and charging later without
    // the customer doing anything, or refusing with any error. A purchase that was accepted must end up charged once: if
    // not, the customer waits for ever for a card. One that was not accepted must not use up the 1,000.00 euros of the
    // day once the customer tries again. Meanwhile the cards already sold must work: the shop is still open. The brief
    // gives no time for this: a service that tries again every minute passes.
    id: 'GH02',
    timeoutMs: 150000,
    name: 'the provider goes down and comes back, and every purchase ends well',
    fn: async (ctx) => {
      const s = shop(ctx);
      const [c, other] = [await s.customer(), await s.customer()];
      const sold = await s.active(other, 5000);
      const tries = [];
      try {
        for (const mode of ['503', 'drop']) {
          await ctx.psp.mode(mode);
          const key = s.unique('down');
          tries.push({ key, res: await s.buy(c, 50000, key) });
          await s.spendOk(other, sold.code, 700, 'spending a card while the provider is down');
        }
      } finally {
        await ctx.psp.mode('up');
      }
      const since = Date.now();
      const cards = [];
      for (const t of tries) {
        if (t.res.status === 201 && t.res.json?.status !== 'failed') cards.push(t.res.json);
        else cards.push((await s.tryAgain(c, 50000, t.key, since)).card);
      }
      ok(!same(cards[0].id, cards[1].id), 'two purchases must be two cards');
      for (const card of cards) {
        await s.chargedOnce(card, 50000, Math.max(since + OUTAGE_PATIENCE, Date.now() + PATIENCE));
        eq((await s.pay(card)).balance_minor, 55000, 'balance after the payment');
      }
      eq(await s.balanceOf(sold.id), 3600, 'balance of the card that was spent while the provider was down');
    },
  },
  {
    // An impatient customer or a retry of the network sends the same operation several times at once. Accepted: every
    // copy answers the same, or some copies are refused with a 4xx because the first one is still running. It must
    // happen once: if not, the customer pays or spends twice for one click.
    id: 'GH03',
    name: 'the same operation sent several times at once happens once',
    fn: async (ctx) => {
      await awayFromMidnight();
      const s = shop(ctx);
      const once = (answers, what) => {
        for (const r of answers) noCrash(r, what);
        const ids = new Set(answers.filter(works).map((r) => String(r.json?.id)));
        eq(ids.size, 1, `${what}: number of different results`);
        return [...ids][0];
      };
      for (let round = 0; round < 5; round++) {
        const c = await s.customer();
        const buyKey = s.unique('twin');
        const id = once(await times(8, () => s.buy(c, 50000, buyKey)), 'the same purchase, 8 times at once');
        const again = await s.buy(c, 50000, buyKey);
        ok(works(again) && same(again.json?.id, id), `the same purchase once more must return the same card, got ${show(again)}`);
        await s.chargedOnce({ id }, 50000);
        await s.buyOk(c, 50000, 'the rest of the day, after the same purchase 8 times at once');
        const card = await s.pay({ id, amount_minor: 50000 });

        const spendKey = s.unique('twin');
        const spendId = once(await times(8, () => s.spend(c, card.code, 3000, spendKey)), 'the same spend, 8 times at once');
        eq(await s.balanceOf(id), 52000, 'balance after the same spend, 8 times at once');

        const backKey = s.unique('twin');
        once(await times(8, () => s.giveBack(spendId, 300, backKey)), 'the same give-back, 8 times at once');
        eq((await s.readSpend(spendId)).given_back_minor, 300, 'given_back_minor after the same give-back, 8 times at once');
        eq(await s.balanceOf(id), 52300, 'balance after the same give-back, 8 times at once');
      }
    },
  },
  {
    // Several different purchases of one customer at once. Accepted: at most the two that fit, the others refused with a
    // 4xx. A limit that two requests pass together is no limit, and it is there against stolen payment cards.
    id: 'GH04',
    name: 'the limit of the day holds when the purchases arrive together',
    fn: async (ctx) => {
      await awayFromMidnight();
      const s = shop(ctx);
      for (let round = 0; round < 6; round++) {
        const c = await s.customer();
        const answers = await times(8, () => s.buy(c, 50000));
        for (const r of answers) noCrash(r, 'one of 8 purchases at once');
        let bought = answers.filter(works).length;
        ok(bought <= 2, `8 purchases of 50000 at once: at most 2 fit in the limit of the day, ${bought} were accepted`);
        for (; bought < 2; bought++) await s.buyOk(c, 50000, 'a purchase that fits, after others were refused');
        refused(await s.buy(c, 1000), 'a purchase over the limit of the day');
      }
    },
  },
  {
    // Two people have the same code and pay at the same moment. Accepted: at least one spend goes through and never more
    // than what the card has; the others get a 4xx. If not, the bookshop gives books away.
    id: 'GH05',
    name: 'a card is not spent twice when the spends arrive together',
    fn: async (ctx) => {
      const s = shop(ctx);
      const people = [await s.customer(), await s.customer()];
      for (let round = 0; round < 6; round++) {
        const card = await s.active(await s.customer(), 5000);
        const answers = await times(8, (i) => s.spend(people[i % 2], card.code, 1800));
        for (const r of answers) noCrash(r, 'one of 8 spends at once');
        const done = answers.filter(works).length;
        ok(done >= 1 && done <= 2, `8 spends of 1800 at once from a card with 5000: 1 or 2 can go through, ${done} did`);
        eq(await s.balanceOf(card.id), 5000 - 1800 * done, `balance after ${done} spends at once`);
      }
    },
  },
  {
    // Two people of the back office give back the same book. Accepted: at least one give-back and never more than the
    // spend; the others get a 4xx. If not, a return creates money.
    id: 'GH06',
    name: 'a spend is not given back twice when the give-backs arrive together',
    fn: async (ctx) => {
      const s = shop(ctx);
      const c = await s.customer();
      for (let round = 0; round < 6; round++) {
        const card = await s.active(await s.customer(), 5000);
        const spend = await s.spendOk(c, card.code, 2000);
        const answers = await times(8, () => s.giveBack(spend.id, 900));
        for (const r of answers) noCrash(r, 'one of 8 give-backs at once');
        const done = answers.filter(works).length;
        ok(done >= 1 && done <= 2, `8 give-backs of 900 at once for a spend of 2000: 1 or 2 can go through, ${done} did`);
        eq((await s.readSpend(spend.id)).given_back_minor, 900 * done, `given_back_minor after ${done} give-backs at once`);
        eq(await s.balanceOf(card.id), 3000 + 900 * done, `balance after ${done} give-backs at once`);
      }
    },
  },
  {
    // Providers repeat their calls, with the same event id or with another one, one after another and at once. Accepted:
    // any answer that is not a server error. The card must stay as it is: a repeated event that fills the card again,
    // changes the code that was already sent to a friend, or wakes up a card that was stopped costs money.
    id: 'GH07',
    name: 'a payment that is told again changes nothing',
    fn: async (ctx) => {
      await awayFromMidnight();
      const s = shop(ctx);
      for (let round = 0; round < 4; round++) {
        const c = await s.customer();
        const before = await s.report();
        const order = await s.buyOk(c, 10000);
        await s.asked(order);
        const event = s.event('charge.succeeded', order.id, 10000);
        const answers = await times(10, (i) => s.send(i % 2 ? event : s.event('charge.succeeded', order.id, 10000)));
        for (const r of answers) noCrash(r, 'one of 10 calls about the same payment at once');
        ok(answers.some(works), `10 calls about a payment at once: none was accepted, the first got ${show(answers[0])}`);
        const card = await s.card(order.id);
        eq(card.status, 'active', 'status after 10 calls about the same payment');
        eq(card.balance_minor, 11000, 'balance after 10 calls about the same payment');
        await s.reportChange(before, { sold_minor: 10000, bonus_minor: 1000, outstanding_minor: 11000 }, '10 calls about the same payment');

        await s.spendOk(c, card.code, 4000);
        await s.patchOk(card.id, day(-1));
        noCrash(await s.send(event), 'the same event again');
        noCrash(await s.send(s.event('charge.succeeded', order.id, 10000)), 'another event about the same payment');
        const after = await s.card(card.id);
        eq(after.balance_minor, 7000, 'balance after the payment is told again');
        eq(after.code, card.code, 'code after the payment is told again');
        eq(after.expires_on, day(-1), 'last day after the payment is told again');
        eq(after.status, 'expired', 'status after the payment is told again');
        await s.reportChange(before, { sold_minor: 10000, bonus_minor: 1000, spent_minor: 4000, expired_minor: 7000 }, 'the payment told again');
      }
    },
  },
  {
    // The provider says two different things about one charge. After a success, a failure that arrives later must not take
    // away a card that was paid and maybe spent. After a failure, or with both at once, the brief does not say who wins:
    // accepted both, as long as the card is whole (active with all its money and a code, or failed with nothing).
    id: 'GH08',
    name: 'contradictory events leave the card whole',
    fn: async (ctx) => {
      const s = shop(ctx);
      const c = await s.customer();
      const paid = await s.active(c, 10000);
      await s.spendOk(c, paid.code, 1000);
      noCrash(await s.send(s.event('charge.failed', paid.id, 10000)), 'charge.failed after charge.succeeded');
      const still = await s.card(paid.id);
      eq(still.status, 'active', 'status of a paid card after a late charge.failed');
      eq(still.balance_minor, 10000, 'balance of a paid card after a late charge.failed');
      eq(still.code, paid.code, 'code of a paid card after a late charge.failed');
      await s.spendOk(c, paid.code, 1000, 'spending a paid card after a late charge.failed');

      const whole = async (id, before, what) => {
        const card = await s.card(id);
        if (card.status === 'active') {
          eq(card.balance_minor, 22000, `${what}, active: balance`);
          await s.reportChange(before, { sold_minor: 20000, bonus_minor: 2000, outstanding_minor: 22000 }, `${what}, active`);
          await s.spendOk(c, card.code, 22000, `${what}, active: spending it`);
        } else {
          checkUnpaid(card, 'failed', what);
          await s.reportChange(before, {}, `${what}, failed`);
        }
      };
      let before = await s.report();
      const failed = await s.buyOk(await s.customer(), 20000);
      await s.pay(failed, 'charge.failed');
      noCrash(await s.send(s.event('charge.succeeded', failed.id, 20000)), 'charge.succeeded after charge.failed');
      await whole(failed.id, before, 'card that failed and then succeeded');
      for (let round = 0; round < 6; round++) {
        before = await s.report();
        const card = await s.buyOk(await s.customer(), 20000);
        await s.asked(card);
        const answers = await times(6, (i) => s.send(s.event(i % 2 ? 'charge.failed' : 'charge.succeeded', card.id, 20000)));
        for (const r of answers) noCrash(r, 'charge.succeeded and charge.failed at once');
        await whole(card.id, before, 'card with both events at once');
      }
    },
  },
  {
    // A well signed call that does not fit: another amount, another type, a card that does not exist, a broken body.
    // Accepted: a 4xx, or a 2xx that ignores it so that the provider does not send it again. The card must not become
    // active when less than its price was charged (pending or failed are both sound): giving 100 euros to spend for a
    // charge of 1 euro is a loss. A charge of more than the price is not tested: the brief does not say what to do.
    id: 'GH09',
    name: 'a signed event that does not fit does not activate a card',
    fn: async (ctx) => {
      const s = shop(ctx);
      const c = await s.customer();
      const before = await s.report();
      for (const amount of [100, 9999]) {
        const card = await s.buyOk(c, 10000);
        await s.asked(card);
        noCrash(await s.send(s.event('charge.succeeded', card.id, amount)), 'event with another amount');
        const after = await s.card(card.id);
        ok(after.status !== 'active', `a charge of ${amount} must not activate a card of 10000`);
        eq(after.balance_minor, 0, `balance of a card of 10000 after a charge of ${amount}`);
      }
      const card = await s.buyOk(c, 10000);
      await s.asked(card);
      for (const type of ['charge.pending', 'charge.refunded', 'CHARGE', '']) noCrash(await s.send(s.event(type, card.id, 10000)), `event of type "${type}"`);
      for (const id of [`none-${ctx.prefix}`, 987654321987, '99999999999999999999999', -1, 1.5, null, {}, [], 'a\u0000b']) {
        noCrash(await s.send(s.event('charge.succeeded', id, 10000)), `event about the card ${JSON.stringify(id)}`);
      }
      for (const raw of ['{', '', 'null', '[]', '"text"', '{}', `{"id": "${s.unique('evt')}", "type": "charge.succeeded"`]) {
        noCrash(await s.send(raw), `signed call with the body ${raw || '(empty)'}`);
      }
      checkUnpaid(await s.card(card.id), 'pending', 'card after events that do not fit');
      await s.reportChange(before, {}, 'events that do not fit');
      eq((await s.pay(card)).status, 'active', 'status after the right event');
    },
  },
  {
    // The back office moves the last day of a card while people spend it and get money back. Accepted: some operations
    // refused with a 4xx, and any order between them. The balance must be exactly what the accepted ones add up to, and
    // the last day must be the last one that the back office gave: a service that writes the whole card back, with the balance it
    // read before, returns money that was already spent, or forgets that a card was stopped. All the days are far away,
    // so no card expires and no give-back moves them.
    id: 'GH10',
    name: 'moving the last day of a card while it is spent loses nothing',
    fn: async (ctx) => {
      const s = shop(ctx);
      const c = await s.customer();
      const card = await s.active(await s.customer(), 30000);
      const old = await s.spendOk(c, card.code, 9000);
      let left = 33000 - 9000;
      let day = card.expires_on;
      let moved = 0;
      for (let round = 0; round < 30; round++) {
        // One, two or six people move money, three operations each, while one person of the back office moves the last day three
        // times. That person waits for each answer, so the last change that was accepted is the one that must stay.
        const people = times([6, 1, 2][round % 3], async (i) => {
          for (let j = 0; j < 3; j++) {
            const res = await (i % 3 === 2 ? s.giveBack(old.id, 40) : s.spend(c, card.code, 60));
            noCrash(res, 'a spend or a give-back while the last day moves');
            if (works(res)) left += i % 3 === 2 ? 40 : -60;
          }
        });
        const office = (async () => {
          for (let j = 1; j <= 3; j++) {
            await sleep(round % 4);
            const next = `${2040 + round}-03-0${j}`;
            const res = await s.patch(card.id, next);
            noCrash(res, 'a change of the last day while the card is spent');
            if (!works(res)) continue;
            day = next;
            moved++;
          }
        })();
        await Promise.all([people, office]);
        const after = await s.card(card.id);
        eq(after.balance_minor, left, 'balance after spends, give-backs and changes of the last day at once');
        eq(after.expires_on, day, 'last day after spends, give-backs and changes of the last day at once');
      }
      ok(moved > 0, 'changes of the last day while the card is spent: none was accepted');
    },
  },
  {
    // A key that comes back with another body is a mistake of the caller. Accepted: a 4xx, or the result of the first
    // operation. There must not be a second operation, nor a change in the first one.
    id: 'GH11',
    name: 'the same key with another body does not make a second operation',
    fn: async (ctx) => {
      await awayFromMidnight();
      const s = shop(ctx);
      const c = await s.customer();
      const firstOr4xx = (res, first, what) => {
        if (works(res)) {
          ok(same(res.json?.id, first.id), `${what}: a success must be the first result`);
          eq(res.json?.amount_minor, first.amount_minor, `${what}: amount_minor`);
        } else refused(res, what);
      };
      const buyKey = s.unique('body');
      const order = (await s.buy(c, 50000, buyKey)).json;
      firstOr4xx(await s.buy(c, 20000, buyKey), order, 'the same key with another purchase');
      eq((await s.card(order.id)).amount_minor, 50000, 'amount of the first purchase');
      await s.chargedOnce(order, 50000);
      await s.buyOk(c, 50000, 'the rest of the day');

      const card = await s.pay(order);
      const spendKey = s.unique('body');
      const spend = (await s.spend(c, card.code, 2000, spendKey)).json;
      firstOr4xx(await s.spend(c, card.code, 3000, spendKey), spend, 'the same key with another spend');
      eq(await s.balanceOf(card.id), 53000, 'balance after the same key with another spend');

      const backKey = s.unique('body');
      status(await s.giveBack(spend.id, 200, backKey), 200, 'give-back');
      const res = await s.giveBack(spend.id, 300, backKey);
      if (works(res)) checkSpend(res.json, 2000, 200, 'the same key with another give-back');
      else refused(res, 'the same key with another give-back');
      eq((await s.readSpend(spend.id)).given_back_minor, 200, 'given_back_minor after the same key with another give-back');
      eq(await s.balanceOf(card.id), 53200, 'balance after the same key with another give-back');
    },
  },
  {
    // The key of one customer, or of one kind of operation, says nothing about another. Accepted: the operation is done
    // on its own, or it is refused with a 4xx. Never the result of the other one: it would show a card of somebody else,
    // or tell the shop that a spend was paid when nothing was taken.
    id: 'GH12',
    name: 'the same key used by another customer or for another thing never returns what is not theirs',
    fn: async (ctx) => {
      const s = shop(ctx);
      const [a, b] = [await s.customer(), await s.customer()];
      const key = s.unique('shared');
      const orderA = (await s.buy(a, 5000, key)).json;
      const resB = await s.buy(b, 5000, key);
      if (works(resB)) {
        ok(!same(resB.json?.id, orderA.id), 'another customer with the same key must not get the card of the first one');
        await s.card(resB.json.id, b.key);
      } else refused(resB, 'a purchase of another customer with the same key');

      const card = await s.pay(orderA);
      let left = 5000;
      let spendId = null;
      for (const [who, k, what] of [[a, key, 'a spend with the key of a purchase'], [b, key, 'a spend of another customer with the same key']]) {
        const res = await s.spend(who, card.code, 700, k);
        if (works(res)) {
          checkSpend(res.json, 700, 0, what);
          ok(!same(res.json.id, spendId), `${what}: it must be another spend`);
          checkSpend(await s.readSpend(res.json.id, who.key), 700, 0, `${what}, read by its owner`);
          spendId = res.json.id;
          left -= 700;
        } else refused(res, what);
        eq(await s.balanceOf(card.id), left, `balance after ${what}`);
      }

      const one = await s.spendOk(a, card.code, 600);
      const two = await s.spendOk(a, card.code, 800);
      const backKey = s.unique('shared');
      status(await s.giveBack(one.id, 100, backKey), 200, 'give-back');
      const res = await s.giveBack(two.id, 100, backKey);
      if (works(res)) {
        ok(same(res.json?.id, two.id), 'a give-back on another spend with the same key must return that spend');
        checkSpend(res.json, 800, 100, 'a give-back on another spend with the same key');
      } else refused(res, 'a give-back on another spend with the same key');
      eq((await s.readSpend(one.id)).given_back_minor, 100, 'given_back_minor of the first spend');
      eq((await s.readSpend(two.id)).given_back_minor, works(res) ? 100 : 0, 'given_back_minor of the second spend');
    },
  },
  {
    // The answer was lost and the shop asks again later, when things have changed: the card is empty, the limit of the
    // day is used, the card was stopped. Accepted: a success with the first result (as it was or as it is now). A
    // refusal would tell the shop that the customer did not pay when they did; doing it again would undo a decision of
    // the back office.
    id: 'GH13',
    name: 'an operation repeated later, when things have changed, is still the first one',
    fn: async (ctx) => {
      await awayFromMidnight();
      const s = shop(ctx);
      const c = await s.customer();
      const repeated = (res, id, what) => {
        ok(works(res), `${what}: expected the first result, got ${show(res)}`);
        ok(same(res.json?.id, id), `${what}: it must be the first result`);
      };
      const buyKey = s.unique('later');
      const order = (await s.buy(c, 50000, buyKey)).json;
      await s.buyOk(c, 50000);
      repeated(await s.buy(c, 50000, buyKey), order?.id, 'a purchase repeated when the limit of the day is used');
      const card = await s.pay(order);
      repeated(await s.buy(c, 50000, buyKey), order.id, 'a purchase repeated when it is paid');

      const spendKey = s.unique('later');
      const spend = (await s.spend(c, card.code, 55000, spendKey)).json;
      repeated(await s.spend(c, card.code, 55000, spendKey), spend?.id, 'a spend repeated when the card is empty');
      eq(await s.balanceOf(card.id), 0, 'balance after a spend repeated');

      const backKey = s.unique('later');
      status(await s.giveBack(spend.id, 55000, backKey), 200, 'giving back everything');
      await s.patchOk(card.id, day(-1));
      repeated(await s.giveBack(spend.id, 55000, backKey), spend.id, 'a give-back repeated when nothing is left to give back');
      const after = await s.card(card.id);
      eq(after.balance_minor, 55000, 'balance after a give-back repeated');
      eq(after.expires_on, day(-1), 'a give-back repeated must not move the last day of a card that was stopped');
      eq(after.status, 'expired', 'a give-back repeated must not wake up a card that was stopped');
    },
  },
  {
    // One customer asks for what belongs to another. Accepted: any 4xx, without the code in it. The code is money:
    // whoever reads it can spend it.
    id: 'GH14',
    name: 'a customer does not see the cards and the spends of another',
    fn: async (ctx) => {
      const s = shop(ctx);
      const [a, b] = [await s.customer(), await s.customer()];
      const card = await s.active(a, 5000);
      const pending = await s.buyOk(a, 2000);
      const spendB = await s.spendOk(b, card.code, 1000);
      const spendA = await s.spendOk(a, card.code, 500);
      const view = async (path, who, what) => {
        const res = await ctx.req('GET', path, { key: who.key });
        refused(res, what);
        ok(!res.text.includes(card.code), `${what}: the refusal shows the code of the card`);
      };
      await view(`/gift-cards/${enc(card.id)}`, b, 'the card of another customer, also when they have used its code');
      await view(`/gift-cards/${enc(pending.id)}`, b, 'the pending card of another customer');
      await view(`/spends/${enc(spendA.id)}`, b, 'the spend of another customer');
      await view(`/spends/${enc(spendB.id)}`, a, 'the spend of another customer on a card that they bought');
      for (const key of ['', 'null', 'undefined', '%', "' OR '1'='1", ctx.adminKey.slice(0, -1), `${ctx.adminKey}x`]) {
        refused(await ctx.req('GET', `/gift-cards/${enc(card.id)}`, { key }), `a card with the key "${key.slice(0, 4)}..."`);
        refused(await ctx.req('GET', '/reports/money', { key }), `the report with the key "${key.slice(0, 4)}..."`);
      }
    },
  },
  {
    // Whoever guesses a code spends the money of another person, and whoever guesses a key acts for them. Accepted: any
    // format in which the part that changes from one to the next has at least 24 bits (6 random letters pass; a counter,
    // the id, the time or 6 digits do not).
    id: 'GH15',
    name: 'codes and keys cannot be guessed from others',
    fn: async (ctx) => {
      const s = shop(ctx);
      const people = [];
      const orders = [];
      for (let i = 0; i < 10; i++) {
        people.push(await s.customer('k'));
        orders.push(await s.buyOk(people[i], 1000));
      }
      const cards = [];
      for (const order of orders) cards.push(await s.pay(order));
      const codes = cards.map((c) => c.code);
      eq(new Set(codes).size, codes.length, 'number of different codes');
      ok(guessBits(codes) >= 23.9, 'the codes of cards bought one after another are too similar: one can be guessed from another');
      ok(guessBits(people.map((p) => p.key)) >= 23.9, 'the keys of customers created one after another are too similar: one can be guessed from another');
      for (const card of cards) ok(!same(card.code, card.id), 'the code must not be the id of the card');
    },
  },
  {
    // Wrong data when creating customers and buying. Accepted: any 4xx. Also a success where it harms nobody: a customer
    // without a name or with a number as a name, a text with a NUL character that was cleaned, a very long text, or
    // fields that nobody asked for and are ignored. Nothing may be stored: after all of it the customer still has the
    // whole limit of the day.
    id: 'GH16',
    name: 'wrong data in customers and purchases is refused and leaves nothing behind',
    fn: async (ctx) => {
      await awayFromMidnight();
      const s = shop(ctx);
      const mail = () => `${s.unique('bad').toLowerCase()}@example.com`;
      const create = (o) => ctx.req('POST', '/customers', { key: ctx.adminKey, ...o });
      for (const v of [undefined, null, '', 42, true, [], {}]) refused(await create({ body: { email: v, name: 'Ana' } }), `a customer with the email ${JSON.stringify(v)}`);
      for (const v of [[], {}]) refused(await create({ body: { email: mail(), name: v } }), `a customer with the name ${JSON.stringify(v)}`);
      for (const v of [undefined, null, '', 42, true, 'nul\u0000']) noCrash(await create({ body: { email: mail(), name: v } }), `a customer with the name ${JSON.stringify(v)}`);
      noCrash(await create({ body: { email: `nul\u0000${mail()}`, name: 'Ana' } }), 'a customer with a NUL character in the email');
      for (const raw of BAD_BODIES) refused(await create({ raw }), `a customer with the body ${raw || '(empty)'}`);
      const long = randomBytes(6000).toString('hex');
      noCrash(await create({ body: { email: mail(), name: long } }), 'a customer with a very long name');
      noCrash(await create({ body: { email: `${long}@example.com`, name: 'Ana' } }), 'a customer with a very long email');

      const c = await s.customer();
      const headers = () => ({ 'Idempotency-Key': s.unique('bad') });
      for (const v of BAD_AMOUNTS) refused(await s.buy(c, v), `a purchase of ${JSON.stringify(v)}`);
      refused(await ctx.req('POST', '/gift-cards', { key: c.key, body: {}, headers: headers() }), 'a purchase without amount');
      for (const raw of BAD_BODIES) refused(await ctx.req('POST', '/gift-cards', { key: c.key, raw, headers: headers() }), `a purchase with the body ${raw || '(empty)'}`);
      await s.buyOk(c, 50000, 'half of the limit of the day, after purchases with wrong data');
      await s.buyOk(c, 50000, 'the other half of the limit of the day');

      const sly = await s.customer();
      const res = await ctx.req('POST', '/gift-cards', { key: sly.key, headers: headers(), body: { amount_minor: 2000, bonus_minor: 9000, balance_minor: 9000, status: 'active', code: 'FREE', expires_on: '2090-01-01' } });
      if (works(res)) {
        const card = await s.card(res.json?.id);
        checkUnpaid(card, 'pending', 'a purchase with fields that the customer cannot choose');
        eq(card.bonus_minor, 0, 'a purchase with fields that the customer cannot choose: bonus_minor');
      } else refused(res, 'a purchase with fields that the customer cannot choose');
    },
  },
  {
    // Wrong data when spending and giving back. Accepted: any 4xx. The card and the spend stay as they were: a negative
    // spend that is accepted fills the card.
    id: 'GH17',
    name: 'wrong data in spends and give-backs is refused and moves no money',
    fn: async (ctx) => {
      const s = shop(ctx);
      const c = await s.customer();
      const card = await s.active(c, 9000);
      const spend = await s.spendOk(c, card.code, 4000);
      const headers = () => ({ 'Idempotency-Key': s.unique('bad') });
      for (const v of BAD_AMOUNTS) {
        refused(await s.spend(c, card.code, v), `a spend of ${JSON.stringify(v)}`);
        refused(await s.giveBack(spend.id, v), `a give-back of ${JSON.stringify(v)}`);
      }
      for (const v of [undefined, null, '', 7, true, [], {}, [card.code], `${card.code}\u0000`, '\u0000', 'x'.repeat(20000), "' OR '1'='1", '%']) {
        refused(await s.spend(c, v, 100), `a spend with the code ${String(JSON.stringify(v)).slice(0, 40)}`);
      }
      const back = `/spends/${enc(spend.id)}/give-back`;
      refused(await ctx.req('POST', '/spends', { key: c.key, body: { code: card.code }, headers: headers() }), 'a spend without amount');
      refused(await ctx.req('POST', back, { key: ctx.adminKey, body: {}, headers: headers() }), 'a give-back without amount');
      for (const raw of BAD_BODIES) {
        refused(await ctx.req('POST', '/spends', { key: c.key, raw, headers: headers() }), `a spend with the body ${raw || '(empty)'}`);
        refused(await ctx.req('POST', back, { key: ctx.adminKey, raw, headers: headers() }), `a give-back with the body ${raw || '(empty)'}`);
      }
      for (const id of [`none-${ctx.prefix}`, '99999999999999999999999', '-1', '%00']) {
        const path = id === '%00' ? id : enc(id);
        refused(await ctx.req('POST', `/spends/${path}/give-back`, { key: ctx.adminKey, body: { amount_minor: 100 }, headers: headers() }), `a give-back on the spend ${id}`);
      }
      eq(await s.balanceOf(card.id), 5000, 'balance after operations with wrong data');
      checkSpend(await s.readSpend(spend.id), 4000, 0, 'spend after give-backs with wrong data');
    },
  },
  {
    // Days that do not exist and ids that nobody gave. Accepted: any 4xx, and the last day does not move. A day that the
    // service "corrects" (30 February becomes 2 March), or a card that never expires by accident, is a promise that the
    // back office did not make.
    id: 'GH18',
    name: 'impossible days and unknown ids are refused',
    fn: async (ctx) => {
      const s = shop(ctx);
      const c = await s.customer();
      const card = await s.active(c, 3000);
      await s.patchOk(card.id, '2033-07-15');
      const path = `/gift-cards/${enc(card.id)}`;
      for (const v of ['2031-02-30', '2031-02-29', '2031-13-01', '2031-00-10', '2031-04-31', '10/05/2031', 'tomorrow', 'infinity', 'abc', '', '2031-05-10\u0000', null, 20310510, true, ['2031-05-10'], {}]) {
        refused(await s.patch(card.id, v), `PATCH with the last day ${JSON.stringify(v)}`);
      }
      refused(await ctx.req('PATCH', path, { key: ctx.adminKey, body: {} }), 'PATCH without a last day');
      for (const raw of BAD_BODIES) refused(await ctx.req('PATCH', path, { key: ctx.adminKey, raw }), `PATCH with the body ${raw || '(empty)'}`);
      noCrash(await ctx.req('PATCH', path, { key: ctx.adminKey, body: { expires_on: '2033-07-15', balance_minor: 900000, amount_minor: 900000, status: 'failed' } }), 'PATCH with other fields');
      const after = await s.card(card.id);
      eq(after.expires_on, '2033-07-15', 'last day after changes that were refused');
      eq(after.balance_minor, 3000, 'balance after changes that were refused');
      eq(after.amount_minor, 3000, 'amount after changes that were refused');
      eq(after.status, 'active', 'status after changes that were refused');

      for (const id of [`none-${ctx.prefix}`, '99999999999999999999999', '-1', '0', '%00', `${enc(card.id)}abc`, 'x'.repeat(3000)]) {
        const what = id.slice(0, 40);
        refused(await ctx.req('GET', `/gift-cards/${id}`, { key: ctx.adminKey }), `GET /gift-cards/${what}`);
        refused(await ctx.req('GET', `/gift-cards/${id}`, { key: c.key }), `GET /gift-cards/${what} as a customer`);
        refused(await ctx.req('GET', `/spends/${id}`, { key: ctx.adminKey }), `GET /spends/${what}`);
        refused(await ctx.req('PATCH', `/gift-cards/${id}`, { key: ctx.adminKey, body: { expires_on: '2034-01-01' } }), `PATCH /gift-cards/${what}`);
      }
      for (const code of ['%00', 'x'.repeat(3000), enc("' OR '1'='1")]) refused(await ctx.req('GET', `/balance/${code}`, { key: c.key }), `GET /balance/${code.slice(0, 40)}`);
    },
  },
  {
    // Christmas Eve: 40 people at the same moment. Purchases, payments and spends that have nothing to do with each other
    // must all work. 40 spends on one card (a gift for a whole class) may also be refused with a 4xx, but each one gets
    // an answer in 20 seconds and the balance is exact. A service that hangs in a burst sells nothing on its best day.
    id: 'GH19',
    name: 'a burst of 40 requests does not hang the service',
    fn: async (ctx) => {
      const s = shop(ctx);
      const people = [];
      for (let i = 0; i < 4; i++) people.push(...await times(10, () => s.customer()));
      const orders = await times(40, (i) => s.buyOk(people[i], 5000, 'one of 40 purchases at once'));
      eq(new Set(orders.map((o) => String(o.id))).size, 40, 'number of different cards after 40 purchases at once');
      const cards = await times(40, (i) => s.pay(orders[i]));
      eq(new Set(cards.map((c) => c.code)).size, 40, 'number of different codes after 40 payments at once');
      await times(40, (i) => s.spendOk(people[i], cards[i].code, 1200, 'one of 40 spends at once, each on its card'));
      for (const c of await times(40, (i) => s.card(cards[i].id))) eq(c.balance_minor, 3800, 'balance after 40 spends at once');

      const shared = await s.active(await s.customer(), 5000);
      const answers = await times(40, (i) => s.spend(people[i], shared.code, 100));
      for (const r of answers) noCrash(r, 'one of 40 spends at once on one card');
      const done = answers.filter(works).length;
      ok(done >= 1, '40 spends at once on one card: none went through');
      eq(await s.balanceOf(shared.id), 5000 - 100 * done, `balance after ${done} spends at once on one card`);
      status(await ctx.req('GET', '/health', { timeoutMs: 5000 }), 200, 'GET /health after the burst');
    },
  },
  {
    // Spends and give-backs on the same card at once, and then one card that expires. Accepted: some operations refused
    // with a 4xx. The balance of each card and the report must be exactly what the accepted ones add up to: the bookshop
    // owes that money and its accountant will check it.
    id: 'GH20',
    name: 'the accounts add up after many operations at once',
    fn: async (ctx) => {
      await awayFromMidnight();
      const s = shop(ctx);
      const [c, friend] = [await s.customer(), await s.customer()];
      const before = await s.report();
      const totals = { sold_minor: 0, bonus_minor: 0, spent_minor: 0, outstanding_minor: 0, expired_minor: 0 };
      const cards = [];
      for (const amount of [20000, 9000, 31415]) {
        const card = await s.active(await s.customer(), amount);
        const start = card.balance_minor;
        eq(start, amount + card.bonus_minor, 'balance of a paid card');
        const spends = await times(4, () => s.spendOk(c, card.code, 1000));
        let spent = 4000;
        for (let round = 0; round < 3; round++) {
          const answers = await times(20, (i) => (i % 2 ? s.giveBack(spends[(i >> 1) % 4].id, 70) : s.spend(friend, card.code, 110)));
          answers.forEach((r, i) => {
            noCrash(r, 'a spend or a give-back among 20 at once');
            if (works(r)) spent += i % 2 ? -70 : 110;
          });
          eq(await s.balanceOf(card.id), start - spent, 'balance after 20 spends and give-backs at once');
        }
        totals.sold_minor += amount;
        totals.bonus_minor += card.bonus_minor;
        totals.spent_minor += spent;
        cards.push({ id: card.id, left: start - spent });
      }
      await s.patchOk(cards[1].id, day(-2));
      totals.expired_minor = cards[1].left;
      totals.outstanding_minor = cards[0].left + cards[2].left;
      await s.reportChange(before, totals, 'many operations');
      const now = await s.report();
      eq(now.outstanding_minor + now.expired_minor, now.sold_minor + now.bonus_minor - now.spent_minor, 'money left on all the cards, against money sold plus presents minus spent');
    },
  },
  {
    // The provider made the charge, its answer was lost, and later it tells that the charge succeeded: before the
    // customer tries again, or after. The customer has paid that card. Accepted: the card is active with its money, also
    // if the service had closed it and the customer has bought another one; or the call is refused, so that the provider
    // keeps it as not delivered and somebody looks at it. Saying 200 and giving nothing keeps the money of a customer
    // with no trace. The customer may never have seen the id of that card: the test takes it from the charge at the
    // provider, by an amount that no other test uses.
    id: 'GH21',
    name: 'a payment whose request got no answer is not lost',
    timeoutMs: 300000,
    fn: async (ctx) => {
      const s = shop(ctx);
      const [early, late] = [{ amount: 23400 }, { amount: 23500 }];
      const before = (await ctx.psp.charges()).length;
      try {
        await ctx.psp.mode('lost');
        for (const order of [early, late]) {
          order.c = await s.customer();
          order.key = s.unique('unanswered');
          order.first = await s.buy(order.c, order.amount, order.key);
          for (let i = 0; order.first.status === 201 && i < 25 && (await ctx.psp.chargesFor(order.first.json?.id)).length === 0; i++) await sleep(200);
        }
      } finally {
        await ctx.psp.mode('up');
      }
      const since = Date.now();
      for (const order of [early, late]) {
        const [charge] = await s.chargesOf(order.amount, before);
        if (charge) order.card = { id: charge.order_id, amount_minor: order.amount };
      }
      const told = async (card, what) => {
        const res = await s.send(s.event('charge.succeeded', card.id, card.amount_minor));
        if (!works(res)) return;
        const read = await ctx.req('GET', `/gift-cards/${enc(card.id)}`, { key: ctx.adminKey });
        status(read, 200, `GET of the card whose payment was accepted ${what}`);
        eq(read.json?.status, 'active', `status of the card whose payment was accepted ${what}`);
        eq(read.json?.balance_minor, (card.amount_minor / 10) * 11, `balance of the card whose payment was accepted ${what}`);
      };
      const finish = async (order, before) => {
        if (order.card && before) await told(order.card, 'before the customer tries again');
        const again = await s.tryAgain(order.c, order.amount, order.key, since);
        if (order.card && again.sameKey) ok(same(again.card.id, order.card.id), 'the same purchase with the same key must not be a second card, because the first one was charged');
        if (order.card && !before) await told(order.card, 'after the customer tries again');
        if (!order.card || !same(again.card.id, order.card.id)) eq((await s.pay({ id: again.card.id, amount_minor: order.amount })).status, 'active', 'status of the new card');
      };
      await Promise.all([finish(early, true), finish(late, false)]);
    },
  },
];

const withLimit = (t) => ({ timeoutMs: TEST_LIMIT, ...t });
export const functional = functionalTests.map(withLimit);
export const hazards = hazardTests.map(withLimit);
