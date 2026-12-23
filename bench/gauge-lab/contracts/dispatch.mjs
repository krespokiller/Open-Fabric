// Contract of the courier service, written by the author of the kit to learn how far the machine gets with right rules.
import { any, int, text, time, day, oneOf, ref } from '../kit/model.mjs';

const HOUR = 3600_000; const DAY = 24 * HOUR;
const fee = (d) => {
  if (d.status === 'failed') return 200;
  const full = 400 + 60 * Math.max(0, Math.ceil((d.distance_m - 3000) / 1000));
  return Date.parse(d.finished_at) > Date.parse(d.deliver_by) ? full / 2 : full;
};
const inHand = (s, id) => s.deliveries.filter((d) => d.courier_id === id && ['taken', 'picked_up'].includes(d.status)).length;
const unsettled = (s, id) => s.deliveries.filter((d) => d.courier_id === id && ['delivered', 'failed'].includes(d.status) && !s.settled.includes(d.id));
const cash = (ds) => ds.filter((d) => d.status === 'delivered').reduce((a, d) => a + d.cash_minor, 0);
const fees = (ds) => ds.reduce((a, d) => a + d.fee_minor, 0);
const deliveries = ref((s) => s.deliveries.map((d) => d.id));
const couriers = ref((s) => s.couriers.map((c) => c.id));
const find = (s, id, x) => s.deliveries.find((d) => d.id === id) || x.refuse('no such delivery');
const midnight = (now) => Math.floor(now / DAY) * DAY;

export default {
  state: () => ({ couriers: [], deliveries: [], settled: [] }),
  examples: () => [3000, 3001, 4000, 4001].map((m, i) => [fee({ distance_m: m, finished_at: '2031-01-01T00:00:00Z', deliver_by: '2031-01-01T00:00:00Z' }), [400, 460, 460, 520][i]]),
  calls: {
    addCourier: {
      who: 'admin', call: 'POST /couriers', status: 201, login: 'courier', body: { name: text(), phone: text() },
      run: (s, a, x) => { const c = { id: x.fresh('courier'), name: a.name, phone: a.phone }; s.couriers.push(c); return { ...c, api_key: x.fresh('key') }; },
    },
    addDelivery: {
      who: 'admin', call: 'POST /deliveries', status: 201, idempotent: true,
      body: { address: text(), distance_m: int(0), cash_minor: int(0, null, { try: [0, 1, 29999, 30000] }), deliver_by: time((s, now) => [now - 3 * DAY, now - DAY, now + DAY, midnight(now) - DAY, midnight(now) - 2 * DAY]) },
      run: (s, a, x) => { const d = { id: x.fresh('delivery'), status: 'open', address: a.address, distance_m: a.distance_m, cash_minor: a.cash_minor, deliver_by: a.deliver_by, courier_id: null, finished_at: null, fee_minor: null }; s.deliveries.push(d); return d; },
    },
    open: {
      who: ['admin', 'courier'], call: 'GET /deliveries/open',
      run: (s) => ({ deliveries: s.deliveries.filter((d) => d.status === 'open').sort((a, b) => Date.parse(a.deliver_by) - Date.parse(b.deliver_by)) }),
    },
    read: { who: ['courier', 'admin'], call: 'GET /deliveries/{id}', path: { id: deliveries }, run: (s, a, x) => { const d = find(s, a.id, x); if (x.me.role === 'courier' && d.courier_id !== x.me.id) x.unsure('may a courier read a delivery of another?'); return d; } },
    take: {
      who: 'courier', call: 'POST /deliveries/{id}/take', path: { id: deliveries },
      run: (s, a, x) => {
        const d = find(s, a.id, x);
        if (d.status !== 'open') x.refuse('only an open delivery can be taken');
        if (inHand(s, x.me.id) >= 3) x.refuse('at most 3 in hand');
        if (cash(unsettled(s, x.me.id)) >= 30000) x.refuse('holds 300 euros or more');
        d.status = 'taken'; d.courier_id = x.me.id;
        return d;
      },
    },
    pickUp: {
      who: 'courier', call: 'POST /deliveries/{id}/pick-up', path: { id: deliveries },
      run: (s, a, x) => {
        const d = find(s, a.id, x);
        if (d.courier_id !== x.me.id) x.refuse('not yours');
        if (d.status !== 'taken') x.refuse('only a taken delivery can be picked up');
        d.status = 'picked_up';
        return d;
      },
    },
    finish: {
      who: 'courier', call: 'POST /deliveries/{id}/finish', path: { id: deliveries },
      body: { result: oneOf('delivered', 'failed'), at: time((s, now) => [now - 2 * DAY, midnight(now) - DAY, midnight(now) - DAY - 1000, ...s.deliveries.flatMap((d) => [0, 1000].map((e) => Date.parse(d.deliver_by) + e)).filter((t) => t < now)]) },
      run: (s, a, x) => {
        const d = find(s, a.id, x);
        if (d.courier_id !== x.me.id) x.refuse('not yours');
        if (d.status !== 'picked_up') x.refuse('only a picked up delivery can be finished');
        d.status = a.result; d.finished_at = a.at; d.fee_minor = fee(d);
        return d;
      },
    },
    cancel: {
      who: 'admin', call: 'POST /deliveries/{id}/cancel', path: { id: deliveries },
      run: (s, a, x) => {
        const d = find(s, a.id, x);
        if (!['open', 'taken'].includes(d.status)) x.refuse('only open or taken ones can be cancelled');
        d.status = 'cancelled'; d.courier_id = any; // the brief does not say if the courier stays
        return d;
      },
    },
    account: {
      who: ['courier', 'admin'], call: 'GET /couriers/{id}/account', path: { id: couriers },
      run: (s, a, x) => {
        if (x.me.role === 'courier' && x.me.id !== a.id) x.refuse('not your account');
        if (!s.couriers.some((c) => c.id === a.id)) x.refuse('no such courier');
        const ds = unsettled(s, a.id);
        return { in_hand: inHand(s, a.id), cash_held_minor: cash(ds), fees_due_minor: fees(ds) };
      },
    },
    settle: {
      who: 'admin', call: 'POST /couriers/{id}/settlements', status: 201, idempotent: true, path: { id: couriers }, body: { counted_minor: int(0) },
      run: (s, a, x) => {
        const ds = unsettled(s, a.id);
        if (!ds.length) x.refuse('nothing to settle');
        s.settled.push(...ds.map((d) => d.id));
        return { id: x.fresh('settlement'), deliveries: ds.length, expected_minor: cash(ds), counted_minor: a.counted_minor, difference_minor: a.counted_minor - cash(ds), fees_minor: fees(ds) };
      },
    },
    report: {
      who: 'admin', call: 'GET /reports/day', query: { date: day((s) => s.deliveries.filter((d) => d.finished_at).map((d) => d.finished_at.slice(0, 10))) },
      run: (s, a) => {
        const ds = s.deliveries.filter((d) => d.finished_at && d.finished_at.slice(0, 10) === a.date);
        const ok = ds.filter((d) => d.status === 'delivered');
        return { date: a.date, delivered: ok.length, late: ok.filter((d) => Date.parse(d.finished_at) > Date.parse(d.deliver_by)).length, failed: ds.length - ok.length, cash_minor: cash(ds), fees_minor: fees(ds) };
      },
    },
  },
};
