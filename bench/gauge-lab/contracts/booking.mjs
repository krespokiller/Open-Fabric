// Contract of the rehearsal rooms, written by the author of the kit to learn how far the machine gets with right rules.
import { any, int, text, email, time, day, ref } from '../kit/model.mjs';

const HOUR = 3600_000; const DAY = 24 * HOUR;
const midnight = (ms) => Math.floor(ms / DAY) * DAY;
const hourOf = (t) => new Date(t).getUTCHours();
const dayOf = (t) => t.slice(0, 10);
const priceOf = (hourly, from, hours) => {
  let total = 0;
  for (let h = from; h < from + hours; h++) total += h < 18 ? hourly : Math.round(hourly * 1.2);
  return total;
};
const live = (b) => ['pending', 'confirmed'].includes(b.status);
const from = (b) => Date.parse(b.start);
const to = (b) => Date.parse(b.start) + b.hours * HOUR;
// One hour of cleaning after each booking.
const clash = (s, room, start, end) => s.bookings.some((b) => b.room_id === room && live(b) && start < to(b) + HOUR && from(b) < end + HOUR);
const rooms = ref((s) => s.rooms.map((r) => r.id));
const bookings = ref((s) => s.bookings.map((b) => b.id));
const days = day((s, now) => [...s.bookings.map((b) => dayOf(b.start)), now + 2 * DAY, now]);
const find = (s, id, x) => {
  const b = s.bookings.find((y) => y.id === id) || x.refuse('no such booking');
  if (x.me.role === 'customer' && b.customer !== x.me.id) x.refuse('the booking of another');
  return b;
};
const show = ({ customer, paid, late, ...b }) => b;

export default {
  state: () => ({ rooms: [], bookings: [] }),
  examples: () => [[priceOf(2000, 17, 2), 4400], [Math.ceil(4400 * 0.3), 1320]],
  calls: {
    addRoom: {
      who: 'admin', call: 'POST /rooms', status: 201, body: { name: text(), hourly_price_minor: int(0, null, { skip: [0], try: [1003, 1777, 2351, 2000, 1] }) },
      run: (s, a, x) => { const r = { id: x.fresh('room'), ...a }; s.rooms.push(r); return r; },
    },
    rooms: { who: ['admin', 'customer'], call: 'GET /rooms', shared: true, run: (s) => ({ rooms: s.rooms }) },
    free: {
      who: ['admin', 'customer'], call: 'GET /rooms/{id}/availability', path: { id: rooms }, query: { date: days },
      run: (s, a, x) => {
        if (!s.rooms.some((r) => r.id === a.id)) x.refuse('no such room');
        const free = [];
        for (let h = 9; h <= 22; h++) { const t = Date.parse(a.date) + h * HOUR; if (t > x.now && !clash(s, a.id, t, t + HOUR)) free.push(`${String(h).padStart(2, '0')}:00`); }
        return { date: a.date, free_hours: free };
      },
    },
    addCustomer: {
      who: 'admin', call: 'POST /customers', status: 201, login: 'customer', body: { email: email(), name: text() },
      run: (s, a, x) => ({ id: x.fresh('customer'), ...a, api_key: x.fresh('key') }),
    },
    book: {
      who: 'customer', call: 'POST /bookings', status: 201, idempotent: true,
      body: {
        room_id: rooms, hours: int(1, 4),
        start: time((s, now) => [1, 2, 3].flatMap((d) => [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23].map((h) => midnight(now) + d * DAY + h * HOUR)).concat(midnight(now) - DAY + 10 * HOUR, midnight(now) + 2 * DAY + 10.5 * HOUR, Math.ceil(now / HOUR) * HOUR + 48 * HOUR, Math.floor(now / HOUR) * HOUR + 48 * HOUR)),
      },
      run: (s, a, x) => {
        const room = s.rooms.find((r) => r.id === a.room_id) || x.refuse('no such room');
        const t = Date.parse(a.start); const h = hourOf(t);
        if (t % HOUR !== 0) x.refuse('starts on the hour');
        if (h < 9) x.refuse('before we open');
        if (h + a.hours > 23) x.refuse('after we close');
        if (t <= x.now) x.refuse('in the past');
        if (clash(s, room.id, t, t + a.hours * HOUR)) x.refuse('the room is taken');
        const mine = s.bookings.filter((b) => b.customer === x.me.id && live(b) && dayOf(b.start) === dayOf(a.start)).reduce((n, b) => n + b.hours, 0);
        if (mine + a.hours > 4) x.refuse('at most 4 hours a day');
        const total = priceOf(room.hourly_price_minor, h, a.hours);
        const b = { id: x.fresh('booking'), room_id: room.id, start: a.start, hours: a.hours, status: 'pending', total_minor: total, deposit_minor: Math.ceil(total * 3 / 10), refund_minor: 0, customer: x.me.id, paid: false };
        s.bookings.push(b);
        x.charge(b.id, b.deposit_minor);
        return show(b);
      },
    },
    mine: {
      who: 'customer', call: 'GET /bookings',
      run: (s, a, x) => ({ bookings: s.bookings.filter((b) => b.customer === x.me.id).sort((a_, b_) => from(a_) - from(b_)).map(show) }),
    },
    read: { who: ['customer', 'admin'], call: 'GET /bookings/{id}', path: { id: bookings }, run: (s, a, x) => show(find(s, a.id, x)) },
    cancel: {
      who: ['customer', 'admin'], call: 'POST /bookings/{id}/cancel', path: { id: bookings },
      run: (s, a, x) => {
        const b = find(s, a.id, x);
        if (!live(b)) x.refuse('only pending or confirmed ones');
        if (from(b) <= x.now) x.refuse('already started');
        if (b.status === 'confirmed' && (x.me.role === 'admin' || from(b) - x.now >= 48 * HOUR)) b.refund_minor = b.deposit_minor;
        b.status = 'cancelled';
        return show(b);
      },
    },
    report: {
      who: 'admin', call: 'GET /reports/bookings', shared: true, query: { from: days, to: days },
      run: (s, a, x) => {
        if (a.from > a.to) x.unsure('days in the wrong order');
        const bs = s.bookings.filter((b) => dayOf(b.start) >= a.from && dayOf(b.start) <= a.to);
        if (bs.some((b) => b.late)) x.unsure('is a late payment a deposit that we keep?');
        const ok = bs.filter((b) => b.status === 'confirmed');
        const sum = (list, f) => list.reduce((n, b) => n + f(b), 0);
        return { confirmed_bookings: ok.length, booked_hours: sum(ok, (b) => b.hours), due_at_desk_minor: sum(ok, (b) => b.total_minor - b.deposit_minor), deposits_kept_minor: sum(bs.filter((b) => b.paid), (b) => b.deposit_minor - b.refund_minor) };
      },
    },
  },
  provider: {
    event: (s, a, x) => {
      const b = s.bookings.find((y) => y.id === a.order_id);
      if (!b) x.ignore('unknown booking');
      if (a.amount_minor !== b.deposit_minor) x.unsure('a wrong amount: is the payment failed, or do we wait?');
      if (b.status === 'cancelled' && a.type === 'charge.succeeded' && !b.paid) { b.refund_minor = any; b.late = true; return; } // it stays cancelled; the brief does not say what we owe
      if (b.status === 'failed') x.unsure('a payment for a failed booking');
      if (b.status !== 'pending') x.ignore('already settled');
      b.status = a.type === 'charge.succeeded' ? 'confirmed' : 'failed';
      if (b.status === 'confirmed') b.paid = true;
    },
  },
};
