// Timesheets, held-out exam. A sound service in memory; the flags d.* plant a defect and the flags v.* change to another sound design.
// SECRET for whoever writes a gauge or the kit: open only brief.md.
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFlags } from '../../planted/flags.mjs';

export const defects = [
  // limits of a shift
  ['d.len.eq'], ['d.len.worked'], ['d.break.eq'], ['d.break.worked'], ['d.overlap.touch'], ['d.overlap.around'],
  ['d.overlap.returned'], ['d.overlap.put'], ['d.week.eq'], ['d.week.approved'], ['d.week.sunday'], ['d.week.put'],
  ['d.week.putself'], ['d.future'], ['d.old'],
  // night, month, pay
  ['d.night.eve'], ['d.night.early'], ['d.night.break'], ['d.month.owndate'], ['d.month.list'], ['d.ot.month'], ['d.ot.oneextra'],
  ['d.round.floor'], ['d.round.each'], ['d.pay.unapproved'], ['d.pay.holnight'], ['d.hol.overtime'], ['d.put.nohours'],
  // holidays
  ['d.hol.weekend'], ['d.hol.lastday'], ['d.hol.overlap'], ['d.hol.onshift'], ['d.shift.onhol'], ['d.shift.oncancelled'],
  ['d.hol.twice'], ['d.earn.round'], ['d.earn.carry'], ['d.earn.holidays'], ['d.earn.early'],
  // states
  ['d.rev.approvereturned'], ['d.rev.noreturn'], ['d.rev.notekept'], ['d.put.approved'], ['d.put.keepstatus'],
  // closing and report
  ['d.close.returned'], ['d.close.add'], ['d.close.movein'], ['d.close.return'], ['d.close.cancel'], ['d.close.holto'], ['d.close.everybody'],
  ['d.rep.open'],
  // two calls at the same moment
  ['d.race.overlap'], ['d.race.week'], ['d.race.balance'], ['d.race.holshift'], ['d.race.close'], ['d.race.returnclose'], ['d.race.put'],
  ['d.race.cancel'],
  // repeated calls
  ['d.noidem.shift'], ['d.noidem.hol'], ['d.idemrace'], ['d.globalkey'],
  // who may do what
  ['d.auth.shift'], ['d.auth.month'], ['d.auth.put'], ['d.auth.manager'], ['d.auth.self'], ['d.auth.list'], ['d.auth.report'],
  // input, lists, load
  ['d.in.json500'], ['d.in.badid500'], ['d.in.feb30'], ['d.in.negative'], ['d.in.reverse'], ['d.list.cut'], ['d.list.unsorted'], ['d.sumtext'], ['d.burst'],
];
export const sound = [
  ['v.uuid'], ['v.codes'], ['v.422'], ['v.404'], ['v.small'], ['v.ms'], ['v.offset'], ['v.extra'], ['v.busy'], ['v.needkey'],
  ['v.replay200'], ['v.current'], ['v.replaymismatch'], ['v.keyspace'], ['v.idemstate'], ['v.endedmonth'],
  ['v.uuid', 'v.idemstate', 'v.current', 'v.replay200', 'v.404', 'v.ms'],
  ['v.codes', 'v.small', 'v.busy', 'v.needkey', 'v.endedmonth', 'v.adminlist'],
];
export const invisible = [];

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const dayOf = (t) => Math.floor(t / DAY) * DAY;
const mondayOf = (t) => dayOf(t) - ((new Date(t).getUTCDay() + 6) % 7) * DAY;
const iso = (t) => new Date(t).toISOString();
const isWeekend = (t) => [0, 6].includes(new Date(t).getUTCDay());

export function start({ port = 0, adminKey, flags = [] }) {
  const F = readFlags(flags, defects, sound, invisible);
  const h = (n) => F.has(n);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const slow = () => sleep(4 + Math.random() * 5);
  const people = [], shifts = [], holidays = [], idem = new Map();
  let seq = 0;
  const newId = () => (h('v.uuid') ? randomUUID() : ++seq);
  class Refusal extends Error { constructor(s) { super('refused'); this.s = s; } }
  const no = (s) => {
    if (h('v.codes')) s = { 401: 403, 409: 400 }[s] ?? s;
    if (h('v.422') && s === 400) s = 422;
    if (h('v.404') && s === 403) s = 404;
    throw new Refusal(s);
  };

  // ---- reading the input
  const int = (x) => { if (typeof x !== 'number' || !Number.isInteger(x) || (x < 0 && !h('d.in.negative')) || x > (h('v.small') ? 2147483647 : Number.MAX_SAFE_INTEGER)) no(400); return x; };
  const text = (x) => { if (typeof x !== 'string' || !x.trim() || x.includes('\0') || x.length > (h('v.small') ? 200 : 1e5)) no(400); return x; };
  const time = (x) => {
    if (typeof x !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.0+)?Z$/.test(x)) no(400);
    const t = Date.parse(x);
    if (isNaN(t) || (iso(t).slice(0, 19) !== x.slice(0, 19) && !h('d.in.feb30')) || t % MIN) no(400);
    return t;
  };
  const day = (x) => {
    if (typeof x !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(x)) no(400);
    const t = Date.parse(`${x}T00:00:00Z`);
    if (isNaN(t) || (iso(t).slice(0, 10) !== x && !h('d.in.feb30'))) no(400);
    return t;
  };
  const monthName = (x) => { if (typeof x !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(x)) no(400); return x; };

  // ---- the rules
  const monthOf = (t) => iso(h('d.month.owndate') ? t : mondayOf(t)).slice(0, 7);
  const weekOf = (t) => (h('d.week.sunday') ? mondayOf(t + DAY) - DAY : mondayOf(t));
  const nightOf = (s, e, brk) => {
    let n = 0;
    for (const k of h('d.night.early') ? [0, 1] : [-1, 0, 1]) {
      const from = dayOf(s) + k * DAY + 22 * HOUR, to = from + (h('d.night.eve') ? 2 : 8) * HOUR;
      n += Math.max(0, Math.min(e, to) - Math.max(s, from));
    }
    n /= MIN;
    return h('d.night.break') ? Math.max(0, n - brk) : n;
  };
  const daysOf = (a, b) => { const l = []; for (let t = a; t <= b; t += DAY) if (!isWeekend(t) || h('d.hol.weekend')) l.push(t); return l; };
  const holMonths = (a, b) => { const l = new Set(); for (let t = a; t <= b; t += DAY) l.add(monthOf(t)); return [...l]; };
  const isClosed = (w, m) => (h('d.close.everybody') ? people.some((p) => p.closed.has(m)) : w.closed.has(m));
  const booked = (w) => holidays.filter((x) => x.w === w && x.status === 'booked');
  const sum = (l, f) => l.reduce((a, x) => a + f(x), 0);

  const monthFor = (w, m) => {
    const list = shifts.filter((s) => s.w === w && monthOf(s.start) === m && (s.status === 'approved' || (h('d.pay.unapproved') && s.status === 'sent')));
    const hol = booked(w).flatMap((x) => daysOf(x.from, x.to)).filter((t) => monthOf(t) === m);
    const worked = sum(list, (s) => s.worked), night = sum(list, (s) => s.night);
    const weeks = new Map();
    for (const s of list) weeks.set(weekOf(s.start), (weeks.get(weekOf(s.start)) ?? 0) + s.worked);
    if (h('d.hol.overtime')) for (const t of hol) weeks.set(weekOf(t), (weeks.get(weekOf(t)) ?? 0) + 480);
    const over = h('d.ot.month') ? Math.max(0, sum([...weeks.values()], (x) => x) - 2400 * weeks.size) : sum([...weeks.values()], (x) => Math.max(0, x - 2400));
    const rate = BigInt(w.hourly);
    // in parts of 1/240 of a cent
    const parts = (work, nightMin, extra) => rate * BigInt(4 * work + nightMin + 2 * extra);
    const cents = (p) => Number(h('d.round.floor') ? p / 240n : (2n * p + 240n) / 480n);
    const paidNight = h('d.ot.oneextra') ? Math.max(0, night - over) : night;
    const holWork = 480 * hol.length * (h('d.pay.holnight') ? 0 : 1);
    const pay = h('d.round.each')
      ? sum(list, (s) => cents(parts(s.worked, s.night, 0))) + cents(parts(holWork, 0, over))
      : cents(parts(worked + holWork, paidNight, over));
    return { worked, night, over, days: hol.length, pay };
  };
  const earned = (w) => {
    const months = h('d.earn.early') ? [...new Set(shifts.filter((s) => s.w === w).map((s) => monthOf(s.start)))] : [...w.closed];
    const mins = months.map((m) => { const x = monthFor(w, m); return x.worked + (h('d.earn.holidays') ? x.days * 480 : 0); });
    if (h('d.earn.carry')) return Math.floor(sum(mins, (x) => x) / 3600);
    return sum(mins, (x) => (h('d.earn.round') ? Math.round(x / 3600) : Math.floor(x / 3600)));
  };
  const left = (w) => w.given + earned(w) + w.adjust - sum(booked(w), (x) => daysOf(x.from, x.to).length);

  // Every rule has a name, so that a race can leave one of them out of the second look.
  const checkShift = (w, n, self, skip) => {
    const put = Boolean(self);
    const mine = shifts.filter((s) => s.w === w && s !== self);
    if (skip !== 'closed' && isClosed(w, monthOf(n.start)) && !(h('d.close.add') && !put) && !(h('d.close.movein') && put)) no(409);
    const rivals = mine.filter((s) => !(h('d.overlap.returned') && s.status === 'returned'));
    const clash = (s) => {
      if (h('d.overlap.touch')) return n.start <= s.end && s.start <= n.end;
      if (h('d.overlap.around')) return (n.start >= s.start && n.start < s.end) || (n.end > s.start && n.end <= s.end);
      return n.start < s.end && s.start < n.end;
    };
    if (skip !== 'overlap' && !(h('d.overlap.put') && put) && rivals.some(clash)) no(409);
    const size = (s) => s.worked;
    const week = mine.filter((s) => weekOf(s.start) === weekOf(n.start) && (!h('d.week.approved') || s.status === 'approved'));
    const total = sum(week, size) + size(n) + (h('d.week.putself') && put && weekOf(self.start) === weekOf(n.start) ? size(self) : 0);
    if (skip !== 'week' && !(h('d.week.put') && put) && (h('d.week.eq') ? total >= 3000 : total > 3000)) no(409);
    const d = dayOf(n.start);
    const off = holidays.filter((x) => x.w === w && (x.status === 'booked' || h('d.shift.oncancelled')));
    if (skip !== 'day' && !h('d.shift.onhol') && off.some((x) => d >= x.from && d <= x.to)) no(409);
  };
  const checkHoliday = (w, n, skip) => {
    if ((h('d.close.holto') ? [monthOf(n.from)] : holMonths(n.from, n.to)).some((m) => isClosed(w, m))) no(409);
    if (!h('d.hol.overlap') && booked(w).some((x) => n.from <= x.to && x.from <= n.to)) no(409);
    if (skip !== 'day' && !h('d.hol.onshift') && shifts.some((s) => s.w === w && dayOf(s.start) >= n.from && dayOf(s.start) <= n.to)) no(409);
    const days = daysOf(n.from, n.to).length;
    if (skip !== 'balance' && (h('d.hol.lastday') ? days >= left(w) : days > left(w))) no(409);
  };
  const readShift = (j) => {
    const s = time(j.start), e = time(j.end), brk = int(j.break_minutes), long = (e - s) / MIN;
    if (e <= s && !(h('d.in.reverse') && e < s)) no(400);
    if (brk > long && e > s) no(400);
    if (e > Date.now() && !h('d.future')) no(400);
    if (h('d.old') && s < Date.now() - 62 * DAY) no(400);
    const measured = h('d.len.worked') ? long - brk : long;
    if (h('d.len.eq') ? measured >= 720 : measured > 720) no(400);
    const needs = h('d.break.eq') ? long >= 360 : h('d.break.worked') ? long - brk > 360 : long > 360;
    if (needs && brk < 30) no(400);
    return { start: s, end: e, brk, worked: long - brk, night: nightOf(s, e, brk) };
  };

  // ---- the answers
  const fmt = (t) => (h('v.ms') ? iso(t) : iso(t).slice(0, 19) + (h('v.offset') ? '+00:00' : 'Z'));
  const more = (o) => (h('v.extra') ? { ...o, created_at: '2026-01-01T00:00:00Z', links: {} } : o);
  const outPerson = (p) => more({ id: p.id, name: p.name, role: p.role, manager_id: p.boss?.id ?? null, hourly_minor: p.hourly ?? null, holidays_left: p.role === 'worker' ? left(p) : null });
  const outShift = (s) => more({ id: s.id, worker_id: s.w.id, status: s.status, start: fmt(s.start), end: fmt(s.end), break_minutes: s.brk, worked_minutes: s.worked, night_minutes: s.night, note: s.note });
  const outHoliday = (x) => more({ id: x.id, worker_id: x.w.id, status: x.status, from: iso(x.from).slice(0, 10), to: iso(x.to).slice(0, 10), days: daysOf(x.from, x.to).length });
  const outMonth = (w, m) => { const x = monthFor(w, m); return more({ worker_id: w.id, month: m, closed: w.closed.has(m), worked_minutes: x.worked, night_minutes: x.night, overtime_minutes: x.over, holiday_days: x.days, pay_minor: x.pay }); };

  // ---- repeated calls: the first answer again; another body with the same key is refused
  async function once(kind, me, req, body, make, again) {
    const k = req.headers['idempotency-key'];
    if (!k) return h('v.needkey') ? no(400) : make();
    if (h(`d.noidem.${kind}`)) return make();
    const key = `${h('v.keyspace') ? '' : kind}|${h('d.globalkey') ? '' : me.id}|${k}`;
    const same = `${kind} ${JSON.stringify(body)}`;
    const e = idem.get(key);
    if (e) {
      if (!e.done && h('v.busy')) no(409);
      await e.wait;
      if (!e.done) return once(kind, me, req, body, make, again);
      if (e.same !== same && !(h('v.replaymismatch') && e.kind === kind)) no(409);
      return [h('v.replay200') ? 200 : 201, h('v.current') ? again(e.answer[1].id) : e.answer[1]];
    }
    let free;
    const rec = { kind, same, done: false, wait: new Promise((r) => { free = r; }) };
    if (!h('d.idemrace')) idem.set(key, rec);
    try { rec.answer = await make(); rec.done = true; idem.set(key, rec); return rec.answer; } catch (x) { idem.delete(key); throw x; } finally { free(); }
  }
  const find = (list, x) => {
    if (h('d.in.badid500') && !/^\d{1,15}$/.test(x)) throw new Error('cast');
    return list.find((o) => String(o.id) === x) ?? no(404);
  };

  async function handle(req, raw) {
    const u = new URL(req.url, 'http://x'), M = req.method;
    const p = u.pathname.split('/').slice(1).map((s) => { try { return decodeURIComponent(s); } catch { return no(400); } });
    if (u.pathname === '/health') return [200, { ok: true }];
    await sleep(Math.random() * 3);
    const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    const admin = key === adminKey, me = people.find((x) => x.key === key);
    if (!admin && !me) no(401);
    const need = (yes) => { if (!yes) no(403); };
    const worker = me?.role === 'worker', manager = me?.role === 'manager';
    const json = () => {
      let j;
      try { j = JSON.parse(raw); } catch (e) { if (h('d.in.json500')) throw e; no(400); }
      if (!j || typeof j !== 'object' || Array.isArray(j)) no(400);
      return j;
    };
    const route = `${M} ${p[0]}${p.length > 1 ? '/' : ''}${p.length === 3 ? `*/${p[2]}` : p.length === 5 ? `*/${p[2]}/*/${p[4]}` : p.length === 4 ? `*/${p[2]}/*` : p.length === 2 ? '*' : ''}`;

    if (route === 'POST people') {
      need(admin);
      const j = json(), name = text(j.name);
      const base = { name, key: `key_${randomUUID()}`, closed: new Set(), adjust: 0 };
      if (j.role === 'manager') { const m = { id: newId(), role: 'manager', ...base }; people.push(m); return [201, { ...outPerson(m), api_key: m.key }]; }
      if (j.role !== 'worker') no(400);
      const boss = people.find((x) => x.role === 'manager' && ['number', 'string'].includes(typeof j.manager_id) && String(x.id) === String(j.manager_id)) ?? no(400);
      const hourly = int(j.hourly_minor), given = int(j.holiday_days);
      const w = { id: newId(), role: 'worker', boss, hourly, given, ...base };
      people.push(w);
      return [201, { ...outPerson(w), api_key: w.key }];
    }
    if (route === 'GET people/*') { const x = find(people, p[1]); need(admin || me === x || (manager && x.boss === me)); return [200, outPerson(x)]; }

    if (route === 'POST shifts') {
      need(worker);
      const j = json();
      return once('shift', me, req, j, async () => {
        const n = readShift(j);
        checkShift(me, n);
        const race = { 'd.race.overlap': 'overlap', 'd.race.week': 'week', 'd.race.holshift': 'day', 'd.race.close': 'closed' };
        for (const f of Object.keys(race)) if (h(f)) { await slow(); checkShift(me, n, null, race[f]); }
        if (h('d.idemrace')) await slow();
        const s = { id: newId(), w: me, status: 'sent', note: null, ...n };
        shifts.push(s);
        return [201, outShift(s)];
      }, (id) => outShift(shifts.find((s) => s.id === id)));
    }
    if (route === 'GET shifts') {
      need(worker || manager || (admin && h('v.adminlist')));
      const m = monthName(u.searchParams.get('month'));
      let l = shifts.filter((s) => (h('d.month.list') ? iso(s.start).slice(0, 7) : monthOf(s.start)) === m && (admin || s.w === me || (manager && (s.w.boss === me || h('d.auth.list')))));
      if (!h('d.list.unsorted')) l.sort((a, b) => a.start - b.start);
      if (h('d.list.cut')) l = l.slice(0, 50);
      return [200, { shifts: l.map(outShift) }];
    }
    if (route === 'GET shifts/*') { const s = find(shifts, p[1]); need(admin || s.w === me || s.w.boss === me || h('d.auth.shift')); return [200, outShift(s)]; }
    if (route === 'PUT shifts/*') {
      const s = find(shifts, p[1]);
      need(s.w === me || (worker && h('d.auth.put')));
      const n = readShift(json());
      const allowed = () => { if (!['sent', 'returned'].includes(s.status) && !h('d.put.approved')) no(409); };
      allowed();
      if (isClosed(s.w, monthOf(s.start))) no(409);
      checkShift(s.w, n, s);
      if (h('d.race.put')) { await slow(); checkShift(s.w, n, s); }
      if (h('d.put.nohours')) { delete n.worked; delete n.night; }
      Object.assign(s, n);
      if (!h('d.put.keepstatus')) s.status = 'sent';
      if (!h('d.rev.notekept') && s.status === 'sent') s.note = null;
      return [200, outShift(s)];
    }
    if (route === 'POST shifts/*/review') {
      const s = find(shifts, p[1]);
      need(s.w.boss === me || (manager && h('d.auth.manager')) || (s.w === me && h('d.auth.self')));
      const j = json();
      if (!['approve', 'return'].includes(j.decision)) no(400);
      if (j.decision === 'approve') {
        if (h('v.idemstate') && s.status === 'approved') return [200, outShift(s)];
        if (s.status !== 'sent' && !(h('d.rev.approvereturned') && s.status === 'returned')) no(409);
        s.status = 'approved';
        s.note = null;
        return [200, outShift(s)];
      }
      const note = text(j.note);
      const check = (skip) => {
        if (s.status !== 'sent' && (s.status !== 'approved' || h('d.rev.noreturn'))) no(409);
        if (!skip && isClosed(s.w, monthOf(s.start)) && !h('d.close.return')) no(409);
      };
      check(false);
      if (h('d.race.returnclose')) { await slow(); check(true); }
      s.status = 'returned';
      s.note = note;
      return [200, outShift(s)];
    }

    if (route === 'POST holidays') {
      need(worker);
      const j = json();
      return once('hol', me, req, j, async () => {
        const n = { from: day(j.from), to: day(j.to) };
        if (n.to < n.from || n.to - n.from > 1000 * DAY) no(400);
        if (!daysOf(n.from, n.to).length) no(400);
        checkHoliday(me, n);
        if (h('d.race.balance')) { await slow(); checkHoliday(me, n, 'balance'); }
        if (h('d.race.holshift')) { await slow(); checkHoliday(me, n, 'day'); }
        if (h('d.idemrace')) await slow();
        const x = { id: newId(), w: me, status: 'booked', ...n };
        holidays.push(x);
        return [201, outHoliday(x)];
      }, (id) => outHoliday(holidays.find((x) => x.id === id)));
    }
    if (route === 'POST holidays/*/cancel') {
      const x = find(holidays, p[1]);
      need(x.w === me || x.w.boss === me);
      const days = daysOf(x.from, x.to).length;
      if (x.status === 'cancelled') {
        if (h('d.hol.twice')) { x.w.adjust += days; return [200, outHoliday(x)]; }
        if (h('v.idemstate')) return [200, outHoliday(x)];
        no(409);
      }
      if (!h('d.close.cancel') && holMonths(x.from, x.to).some((m) => isClosed(x.w, m))) no(409);
      if (h('d.race.cancel')) { await slow(); if (x.status === 'cancelled') x.w.adjust += days; }
      x.status = 'cancelled';
      return [200, outHoliday(x)];
    }

    if (route === 'GET workers/*/months/*' && p[2] === 'months') {
      const w = find(people.filter((x) => x.role === 'worker'), p[1]);
      need(admin || w === me || w.boss === me || h('d.auth.month'));
      return [200, outMonth(w, monthName(p[3]))];
    }
    if (route === 'POST workers/*/months/*/close') {
      need(admin);
      const w = find(people.filter((x) => x.role === 'worker'), p[1]), m = monthName(p[3]);
      if (h('v.endedmonth') && monthOf(Date.now()) <= m) no(409);
      if (w.closed.has(m)) { if (h('v.idemstate')) return [200, outMonth(w, m)]; no(409); }
      const open = () => shifts.some((s) => s.w === w && monthOf(s.start) === m && s.status !== 'approved' && !(h('d.close.returned') && s.status === 'returned'));
      if (open()) no(409);
      if (h('d.race.close') || h('d.race.returnclose')) await slow();
      w.closed.add(m);
      return [200, outMonth(w, m)];
    }
    if (route === 'GET reports/*' && p[1] === 'payroll') {
      need(admin || h('d.auth.report'));
      const m = monthName(u.searchParams.get('month'));
      const ws = people.filter((w) => w.role === 'worker' && (w.closed.has(m) || (h('d.rep.open') && shifts.some((s) => s.w === w && monthOf(s.start) === m))));
      const xs = ws.map((w) => monthFor(w, m));
      return [200, more({ month: m, workers: ws.length, worked_minutes: sum(xs, (x) => x.worked), holiday_days: sum(xs, (x) => x.days), pay_minor: h('d.sumtext') ? String(sum(xs, (x) => x.pay)) : sum(xs, (x) => x.pay) })];
    }
    return no(404);
  }

  let running = 0;
  const srv = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (x) => parts.push(x));
    req.on('end', async () => {
      let r;
      running++;
      const full = h('d.burst') && running > 20;
      if (h('d.burst') && !full) await sleep(8);
      try { r = full ? [503, { error: 'busy' }] : await handle(req, Buffer.concat(parts).toString()); } catch (e) { r = [e instanceof Refusal ? e.s : 500, { error: e instanceof Refusal ? 'refused' : 'internal' }]; }
      running--;
      res.writeHead(r[0], { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(r[1]));
    });
  });
  return new Promise((r) => srv.listen(port, '127.0.0.1', () => r({ port: srv.address().port, close: () => { srv.closeAllConnections(); return new Promise((d) => srv.close(d)); } })));
}
