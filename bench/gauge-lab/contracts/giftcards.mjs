// Contract of the gift cards, written by the author of the kit to learn how far the machine gets with right rules.
import { int, text, email, day, ref, isoDay } from '../kit/model.mjs';

const DAY = 86400_000;
const cards = ref((s) => s.cards.map((c) => c.id));
const codes = ref((s) => s.cards.filter((c) => c.code).map((c) => c.code));
const spends = ref((s) => s.spends.map((p) => p.id));
const expired = (c, now) => c.status === 'active' && c.expires_on < isoDay(now);
const show = ({ buyer, day: _, ...c }, now) => ({ ...c, status: expired(c, now) ? 'expired' : c.status });
const showSpend = ({ card, by, ...p }) => p;

export default {
  state: () => ({ cards: [], spends: [] }),
  calls: {
    addCustomer: {
      who: 'admin', call: 'POST /customers', status: 201, login: 'customer', body: { email: email(), name: text() },
      run: (s, a, x) => ({ id: x.fresh('customer'), ...a, api_key: x.fresh('key') }),
    },
    buy: {
      who: 'customer', call: 'POST /gift-cards', status: 201, idempotent: true, body: { amount_minor: int(1000, 50000, { try: [1000, 9999, 10000, 10009, 25000, 50000] }) },
      run: (s, a, x) => {
        const today = s.cards.filter((c) => c.buyer === x.me.id && c.status !== 'failed' && c.day === isoDay(x.now)).reduce((n, c) => n + c.amount_minor, 0);
        if (today + a.amount_minor > 100000) x.refuse('at most 1000 euros a day');
        const c = { id: x.fresh('card'), status: 'pending', amount_minor: a.amount_minor, bonus_minor: a.amount_minor >= 10000 ? Math.floor(a.amount_minor / 10) : 0, balance_minor: 0, code: null, expires_on: null, buyer: x.me.id, day: isoDay(x.now) };
        s.cards.push(c);
        x.charge(c.id, c.amount_minor);
        return show(c, x.now);
      },
    },
    read: {
      who: ['customer', 'admin'], call: 'GET /gift-cards/{id}', path: { id: cards },
      run: (s, a, x) => {
        const c = s.cards.find((y) => y.id === a.id) || x.refuse('no such card');
        if (x.me.role === 'customer' && c.buyer !== x.me.id) x.refuse('the card of another');
        return show(c, x.now);
      },
    },
    move: {
      who: 'admin', call: 'PATCH /gift-cards/{id}', path: { id: cards }, body: { expires_on: day((s, now) => [-400, -1, 0, 1, 29, 30, 31, 500].map((d) => now + d * DAY)) },
      run: (s, a, x) => {
        const c = s.cards.find((y) => y.id === a.id) || x.refuse('no such card');
        if (c.status !== 'active') x.refuse('not paid');
        c.expires_on = a.expires_on;
        return show(c, x.now);
      },
    },
    balance: {
      who: ['admin', 'customer'], call: 'GET /balance/{code}', path: { code: codes },
      run: (s, a, x) => { const c = s.cards.find((y) => y.code === a.code) || x.refuse('no such code'); const { status, balance_minor, expires_on } = show(c, x.now); return { status, balance_minor, expires_on }; },
    },
    spend: {
      who: 'customer', call: 'POST /spends', status: 201, idempotent: true, body: { code: codes, amount_minor: int(1, null, { try: (s) => [1, ...s.cards.filter((c) => c.balance_minor > 0).flatMap((c) => [c.balance_minor, c.balance_minor + 1, Math.ceil(c.balance_minor / 3)])] }) },
      run: (s, a, x) => {
        const c = s.cards.find((y) => y.code === a.code) || x.refuse('no such code');
        if (expired(c, x.now)) x.refuse('expired');
        if (a.amount_minor > c.balance_minor) x.refuse('not enough balance');
        c.balance_minor -= a.amount_minor;
        const p = { id: x.fresh('spend'), amount_minor: a.amount_minor, given_back_minor: 0, card: c.id, by: x.me.id };
        s.spends.push(p);
        return showSpend(p);
      },
    },
    readSpend: {
      who: ['customer', 'admin'], call: 'GET /spends/{id}', path: { id: spends },
      run: (s, a, x) => {
        const p = s.spends.find((y) => y.id === a.id) || x.refuse('no such spend');
        if (x.me.role === 'customer' && p.by !== x.me.id) x.refuse('the spend of another');
        return showSpend(p);
      },
    },
    giveBack: {
      who: 'admin', call: 'POST /spends/{id}/give-back', idempotent: true, path: { id: spends }, body: { amount_minor: int(1, null, { try: (s) => [1, ...s.spends.flatMap((p) => [p.amount_minor, p.amount_minor - p.given_back_minor, p.amount_minor - p.given_back_minor + 1, Math.ceil(p.amount_minor / 2)])].filter((n) => n > 0) }) },
      run: (s, a, x) => {
        const p = s.spends.find((y) => y.id === a.id) || x.refuse('no such spend');
        if (p.given_back_minor + a.amount_minor > p.amount_minor) x.refuse('more than was spent');
        const c = s.cards.find((y) => y.id === p.card);
        p.given_back_minor += a.amount_minor; c.balance_minor += a.amount_minor;
        const soon = isoDay(x.now + 30 * DAY);
        if (c.expires_on < soon) c.expires_on = soon;
        return showSpend(p);
      },
    },
    report: {
      who: 'admin', call: 'GET /reports/money', shared: true,
      run: (s, a, x) => {
        const paid = s.cards.filter((c) => c.status === 'active');
        const sum = (list, f) => list.reduce((n, c) => n + f(c), 0);
        return { sold_minor: sum(paid, (c) => c.amount_minor), bonus_minor: sum(paid, (c) => c.bonus_minor), spent_minor: sum(s.spends, (p) => p.amount_minor - p.given_back_minor), outstanding_minor: sum(paid.filter((c) => !expired(c, x.now)), (c) => c.balance_minor), expired_minor: sum(paid.filter((c) => expired(c, x.now)), (c) => c.balance_minor) };
      },
    },
  },
  provider: {
    event: (s, a, x) => {
      const c = s.cards.find((y) => y.id === a.order_id);
      if (!c) x.ignore('unknown card');
      if (a.amount_minor !== c.amount_minor) x.unsure('a wrong amount: is the payment failed, or do we wait?');
      if (c.status === 'failed') x.unsure('a payment for a failed card');
      if (c.status !== 'pending') x.ignore('already settled');
      if (a.type === 'charge.failed') { c.status = 'failed'; return; }
      c.status = 'active'; c.balance_minor = c.amount_minor + c.bonus_minor; c.code = x.fresh('code'); c.expires_on = isoDay(x.now + 365 * DAY);
    },
  },
};
