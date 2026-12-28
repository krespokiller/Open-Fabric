// The rules exam of the nursery: black-box HTTP tests, each with the rules of rules.json that it needs.
// Every day and moment is given in the calls, so the result does not depend on the hour of the run.
import { randomBytes, randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const MON = '2031-03-03';
const ms = (d) => Date.parse(`${d}T00:00:00Z`);
const plus = (d, n) => new Date(ms(d) + n * 86400000).toISOString().slice(0, 10);
const at = (d, time = '09:00:00') => `${d}T${time}Z`;
// Lists are compared as text.
const same = (got, want, what) => eq(JSON.stringify(got), JSON.stringify(want), what);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const works = (res, status, what) => { if (![status].flat().includes(res.status)) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 200)}`); return res.json; };
const word = () => randomBytes(4).toString('hex');
// A year of its own for the tests that close the nursery: closed days are for everybody.
const ownYear = () => 2100 + (randomBytes(3).readUIntBE(0, 3) % 6000);
const mondayOf = (year, month) => { let d = `${year}-${month}-01`; while (new Date(ms(d)).getUTCDay() !== 1) d = plus(d, 1); return d; };

function world(ctx) {
  const call = (method, path, key, body, headers) => ctx.req(method, path, { key, body, headers, timeoutMs: 15000 });
  const admin = { key: ctx.adminKey };
  async function person(role, name = `${role} ${ctx.prefix} ${word()}`) {
    const p = works(await call('POST', '/people', ctx.adminKey, { name, role }), 201, 'POST /people');
    ok(p?.id !== undefined && typeof p.api_key === 'string', 'POST /people: id and api_key are needed');
    return { id: p.id, key: p.api_key, name };
  }
  const roomBody = (more) => ({ name: `room ${ctx.prefix} ${word()}`, min_months: 12, max_months: 60, places: 20, day_minor: 1000, ...more });
  const room = async (more) => works(await call('POST', '/rooms', ctx.adminKey, roomBody(more)), 201, 'POST /rooms');
  const childBody = (parent, r, more) => ({ name: `child ${word()}`, born: '2029-01-15', parent_id: parent.id, room_id: r.id, days: ['mon', 'tue', 'wed', 'thu', 'fri'], start: MON, on: '2031-02-01', ...more });
  const enrol = (parent, r, more) => call('POST', '/children', ctx.adminKey, childBody(parent, r, more));
  const child = async (parent, r, more) => works(await enrol(parent, r, more), 201, 'POST /children');
  // One family: a parent, a room and a child in it.
  async function family(more, roomMore) {
    const parent = await person('parent'), r = await room(roomMore);
    return { parent, room: r, child: await child(parent, r, more) };
  }
  const read = async (path, key = ctx.adminKey) => works(await call('GET', path, key), 200, `GET ${path}`);
  async function owed(parent) {
    const p = await read(`/people/${parent.id}`);
    ok(isInt(p.owed_minor), 'owed_minor has to be an integer');
    return p.owed_minor;
  }
  const arrive = (staff, c, when) => call('POST', `/children/${c.id}/arrive`, staff.key, { at: when });
  const leave = (staff, c, when, more) => call('POST', `/children/${c.id}/leave`, staff.key, { at: when, collector_id: null, pin: null, sick: false, ...more });
  const came = async (staff, c, when) => works(await arrive(staff, c, when), 201, 'arrive');
  const left = async (staff, c, when, more) => works(await leave(staff, c, when, more), 200, 'leave');
  const absent = (parent, c, day, when = at(plus(day, -1))) => call('POST', `/children/${c.id}/absences`, parent.key, { day, at: when });
  const extra = (parent, c, day, on = plus(day, -3)) => call('POST', `/children/${c.id}/extras`, parent.key, { day, on });
  const notice = (parent, c, on, lastDay) => call('POST', `/children/${c.id}/notice`, parent.key, { on, last_day: lastDay });
  const collector = async (parent, c, pin = '4071') => works(await call('POST', `/children/${c.id}/collectors`, parent.key, { name: `aunt ${word()}`, pin: pin }), 201, 'add somebody to the list');
  const billReq = (parent, month, on) => call('POST', `/people/${parent.id}/bills`, ctx.adminKey, { month, on });
  async function bill(parent, month = '2031-03', on = '2031-05-01') {
    const b = works(await billReq(parent, month, on), [201, 200], 'a bill');
    ok(Array.isArray(b?.lines) && isInt(b.total_minor), 'a bill has lines and total_minor');
    return b;
  }
  const line = (b, c) => b.lines.find((l) => sameId(l.child_id, c.id)) ?? fail('the bill has no line for the child');
  const pay = (parent, amount, key = randomUUID()) => call('POST', `/people/${parent.id}/payments`, ctx.adminKey, { amount_minor: amount }, { 'Idempotency-Key': key });
  const day = async (staff, r, d) => (await read(`/rooms/${r.id}/day?day=${d}`, staff.key)).children;
  return { ctx, call, admin, person, room, child, enrol, family, read, owed, arrive, leave, came, left, absent, extra, notice, collector, billReq, bill, line, pay, day, staff: () => person('staff') };
}

export const tests = [];
const test = (rules, name, fn) => tests.push({ id: `t${String(tests.length + 1).padStart(2, '0')}`, name, rules, fn: (ctx) => fn(world(ctx)) });

// ---- Plain ways
test([], 'people, rooms and children', async (w) => {
  const { parent, room, child } = await w.family();
  eq(await w.owed(parent), 0, 'owed_minor');
  eq((await w.read(`/people/${(await w.staff()).id}`)).owed_minor, null, 'owed_minor of staff');
  eq(room.day_minor, 1000, 'day_minor');
  const v = await w.read(`/children/${child.id}`, parent.key);
  ok(sameId(v.parent_id, parent.id) && sameId(v.room_id, room.id), 'parent and room');
  eq(v.start, MON, 'start'); eq(v.last_day, null, 'last_day'); eq(v.born, '2029-01-15', 'born');
  same([...v.days].sort(), ['fri', 'mon', 'thu', 'tue', 'wed'], 'days');
  same(v.collectors, [], 'collectors');
  eq((await w.read('/children', parent.key)).children.length, 1, 'children of the parent');
});
test([], 'a day at the nursery', async (w) => {
  const { room, child } = await w.family(), staff = await w.staff();
  await w.came(staff, child, at(MON, '08:10:00'));
  let list = await w.day(staff, room, MON);
  eq(list.length, 1, 'children of the day');
  eq(list[0].arrived_at, at(MON, '08:10:00'), 'arrived_at'); eq(list[0].left_at, null, 'left_at');
  await w.left(staff, child, at(MON, '16:00:00'));
  list = await w.day(staff, room, MON);
  eq(list[0].left_at, at(MON, '16:00:00'), 'left_at');
});
test([], 'a bill and a payment', async (w) => {
  const { parent, child } = await w.family();
  const b = await w.bill(parent);
  ok(sameId(b.parent_id, parent.id), 'parent_id'); eq(b.month, '2031-03', 'month');
  ok(b.total_minor > 0 && b.total_minor === w.line(b, child).total_minor, 'total');
  eq(await w.owed(parent), b.total_minor, 'owed');
  works(await w.pay(parent, 1000), 201, 'a payment');
  eq(await w.owed(parent), b.total_minor - 1000, 'owed after paying');
  eq((await w.read(`/people/${parent.id}/bills`, parent.key)).bills.length, 1, 'bills');
});
test([], 'somebody on the list collects', async (w) => {
  const { parent, child } = await w.family(), staff = await w.staff();
  const x = await w.collector(parent, child);
  await w.came(staff, child, at(MON));
  await w.left(staff, child, at(MON, '15:00:00'), { collector_id: x.id, pin: '4071' });
});
test([], 'keys and roles', async (w) => {
  const { parent, room, child } = await w.family(), staff = await w.staff(), other = await w.family();
  refused(await w.call('GET', `/children/${child.id}`, 'wrong-key'), 'a wrong key');
  refused(await w.call('POST', '/rooms', parent.key, { name: 'x', min_months: 1, max_months: 2, places: 1, day_minor: 1 }), 'a parent makes a room');
  refused(await w.arrive(parent, child, at(MON)), 'a parent takes a child in');
  refused(await w.billReq(other.parent, '2031-03', '2031-05-01').then(() => w.call('POST', `/people/${parent.id}/bills`, staff.key, { month: '2031-03', on: '2031-05-01' })), 'staff makes a bill');
  refused(await w.call('POST', `/children/${other.child.id}/absences`, parent.key, { day: MON, at: at('2031-03-01') }), 'absence of another child');
  refused(await w.call('GET', `/rooms/${room.id}/day?day=${MON}`, parent.key), 'a parent reads the list of the day');
});

// ---- Rooms
test(['r01'], 'the ages of a room', async (w) => {
  const parent = await w.person('parent'), room = await w.room();
  refused(await w.enrol(parent, room, { born: '2030-03-04' }), 'eleven months');
  refused(await w.enrol(parent, room, { born: '2026-02-03' }), 'sixty one months');
  await w.child(parent, room, { born: '2030-03-03' });
  await w.child(parent, room, { born: '2026-02-04' });
});
test(['r02'], 'under three months', async (w) => {
  const parent = await w.person('parent'), room = await w.room({ min_months: 0, max_months: 24 });
  refused(await w.enrol(parent, room, { born: '2030-12-04' }), 'two months');
  await w.child(parent, room, { born: '2030-12-03' });
});
test(['r03'], 'places by weekday', async (w) => {
  const parent = await w.person('parent'), room = await w.room({ places: 1 });
  await w.child(parent, room, { days: ['mon', 'tue'] });
  refused(await w.enrol(parent, room, { days: ['tue', 'wed'] }), 'no place on Tuesday');
  await w.child(parent, room, { days: ['wed', 'thu'] });
});
test(['r04'], 'one day a week', async (w) => {
  const parent = await w.person('parent'), room = await w.room();
  refused(await w.enrol(parent, room, { days: ['mon'] }), 'one day');
  await w.child(parent, room, { days: ['mon', 'fri'] });
});
test(['r05'], 'a start in the past', async (w) => {
  const parent = await w.person('parent'), room = await w.room();
  refused(await w.enrol(parent, room, { on: '2031-03-04' }), 'starts before the enrolment');
  await w.child(parent, room, { on: MON });
});

// ---- The day
test(['r07'], 'closed days and weekends', async (w) => {
  const y = ownYear(), mon = mondayOf(y, '03');
  const { child } = await w.family({ start: mon, born: `${y - 2}-01-15`, on: `${y}-02-01` }), staff = await w.staff();
  works(await w.call('POST', '/closed', w.admin.key, { day: mon }), [200, 201], 'a closed day');
  refused(await w.arrive(staff, child, at(mon)), 'on a closed day');
  refused(await w.arrive(staff, child, at(plus(mon, 5))), 'on a Saturday');
  await w.came(staff, child, at(plus(mon, 1)));
});
test(['r08'], 'opening hours', async (w) => {
  const { child } = await w.family(), staff = await w.staff();
  refused(await w.arrive(staff, child, at(MON, '06:59:59')), 'before 07:00');
  await w.came(staff, child, at(MON, '07:00:00'));
  refused(await w.arrive(staff, child, at(plus(MON, 1), '18:00:00')), 'at 18:00');
  await w.came(staff, child, at(plus(MON, 1), '17:59:59'));
});
test(['r09'], 'a day that is not theirs', async (w) => {
  const { child } = await w.family({ days: ['mon', 'tue'] }), staff = await w.staff();
  refused(await w.arrive(staff, child, at(plus(MON, 2))), 'a Wednesday');
  refused(await w.arrive(staff, child, at(plus(MON, -7))), 'before the start');
  await w.came(staff, child, at(MON));
});
test(['r10'], 'arriving twice', async (w) => {
  const { child } = await w.family(), staff = await w.staff();
  await w.came(staff, child, at(MON));
  refused(await w.arrive(staff, child, at(MON, '10:00:00')), 'the same day again');
});
test(['r15'], 'sent home sick', async (w) => {
  const { child } = await w.family(), staff = await w.staff();
  await w.came(staff, child, at(MON));
  await w.left(staff, child, at(MON, '11:00:00'), { sick: true });
  refused(await w.arrive(staff, child, at(plus(MON, 1))), 'the next day');
  await w.came(staff, child, at(plus(MON, 2)));
});

// ---- Collecting
test(['r11'], 'the list of another child', async (w) => {
  const a = await w.family(), b = await w.family(), staff = await w.staff();
  const x = await w.collector(b.parent, b.child);
  await w.came(staff, a.child, at(MON));
  refused(await w.leave(staff, a.child, at(MON, '15:00:00'), { collector_id: x.id, pin: '4071' }), 'not on the list');
  await w.left(staff, a.child, at(MON, '15:00:00'));
});
test(['r12'], 'taken off the list', async (w) => {
  const { parent, child } = await w.family(), staff = await w.staff();
  const x = await w.collector(parent, child);
  works(await w.call('POST', `/collectors/${x.id}/remove`, parent.key), 200, 'remove');
  same((await w.read(`/children/${child.id}`)).collectors, [], 'collectors');
  await w.came(staff, child, at(MON));
  refused(await w.leave(staff, child, at(MON, '15:00:00'), { collector_id: x.id, pin: '4071' }), 'taken off the list');
});
test(['r13'], 'a wrong number', async (w) => {
  const { parent, child } = await w.family(), staff = await w.staff();
  const x = await w.collector(parent, child);
  await w.came(staff, child, at(MON));
  refused(await w.leave(staff, child, at(MON, '15:00:00'), { collector_id: x.id, pin: '4072' }), 'a wrong number');
  eq((await w.day(staff, { id: child.room_id }, MON))[0].left_at, null, 'still there');
  await w.left(staff, child, at(MON, '15:00:00'), { collector_id: x.id, pin: '4071' });
});
test(['r33'], 'who changes the list', async (w) => {
  const { parent, child } = await w.family(), staff = await w.staff();
  const x = await w.collector(parent, child);
  refused(await w.call('POST', `/children/${child.id}/collectors`, w.admin.key, { name: 'Uncle', pin: '1111' }), 'the office adds');
  refused(await w.call('POST', `/children/${child.id}/collectors`, staff.key, { name: 'Uncle', pin: '1111' }), 'staff adds');
  refused(await w.call('POST', `/collectors/${x.id}/remove`, staff.key), 'staff removes');
  refused(await w.call('POST', `/collectors/${x.id}/remove`, w.admin.key), 'the office removes');
  eq((await w.read(`/children/${child.id}`)).collectors.length, 1, 'collectors');
});
test(['r34'], 'who sees the numbers', async (w) => {
  const { parent, child } = await w.family(), staff = await w.staff();
  await w.collector(parent, child);
  for (const [who, key] of [['staff', staff.key], ['the office', w.admin.key]]) {
    eq((await w.read(`/children/${child.id}`, key)).collectors[0].pin, null, `the number for ${who}`);
    eq((await w.read('/children', key)).children.find((c) => sameId(c.id, child.id)).collectors[0].pin, null, `the number in the list for ${who}`);
  }
  eq((await w.read(`/children/${child.id}`, parent.key)).collectors[0].pin, '4071', 'the number for the parent');
});
test(['r14'], 'late collection', async (w) => {
  const { parent, child } = await w.family(), staff = await w.staff();
  for (const [i, time] of ['18:00:00', '18:00:01', '18:15:00', '18:16:00'].entries()) {
    await w.came(staff, child, at(plus(MON, i)));
    await w.left(staff, child, at(plus(MON, i), time));
  }
  eq(w.line(await w.bill(parent), child).late_minor, 500 + 500 + 1000, 'late_minor');
});

// ---- Absences and extra days
test(['r18'], 'an absence frees the place', async (w) => {
  const parent = await w.person('parent'), room = await w.room({ places: 1 });
  const a = await w.child(parent, room, { days: ['mon', 'tue'] }), b = await w.child(parent, room, { days: ['wed', 'thu'] });
  works(await w.absent(parent, a, MON, at('2031-03-01')), 201, 'an absence');
  works(await w.extra(parent, b, MON), 201, 'the freed place');
});
test(['r19'], 'no place for an extra day', async (w) => {
  const parent = await w.person('parent'), room = await w.room({ places: 1 });
  await w.child(parent, room, { days: ['mon', 'tue'] });
  const b = await w.child(parent, room, { days: ['wed', 'thu'] });
  refused(await w.extra(parent, b, MON), 'the room is full');
  works(await w.extra(parent, b, plus(MON, 4)), 201, 'a free Friday');
});
test(['r09', 'r20'], 'an extra day', async (w) => {
  const { parent, child } = await w.family({ days: ['mon', 'tue'] }), staff = await w.staff();
  works(await w.extra(parent, child, plus(MON, 2)), 201, 'an extra day');
  await w.came(staff, child, at(plus(MON, 2)));
});

// ---- Leaving
test(['r26'], 'thirty days of notice', async (w) => {
  const { parent, child } = await w.family();
  refused(await w.notice(parent, child, '2031-03-10', '2031-04-08'), 'twenty nine days');
  works(await w.notice(parent, child, '2031-03-10', '2031-04-09'), 200, 'thirty days');
  eq((await w.read(`/children/${child.id}`)).last_day, '2031-04-09', 'last_day');
});
test(['r27'], 'after the last day', async (w) => {
  const parent = await w.person('parent'), room = await w.room({ places: 1 }), staff = await w.staff();
  const c = await w.child(parent, room);
  works(await w.notice(parent, c, '2031-03-03', '2031-04-04'), 200, 'notice');
  same(await w.day(staff, room, '2031-04-07'), [], 'the list after the last day');
  await w.child(parent, room, { start: '2031-04-07' });
});

// ---- Bills
test(['r23'], 'booked days are charged', async (w) => {
  const { parent, child } = await w.family(), staff = await w.staff();
  await w.came(staff, child, at(MON));
  await w.left(staff, child, at(MON, '15:00:00'));
  eq(w.line(await w.bill(parent), child).days_minor, 21000, 'days_minor for 21 booked days');
});
test(['r23'], 'only the days of the enrolment', async (w) => {
  const { parent, child } = await w.family({ days: ['mon', 'thu'] });
  eq(w.line(await w.bill(parent), child).days_minor, 9000, 'days_minor for 9 booked days');
});
test(['r20', 'r23'], 'the price of an extra day', async (w) => {
  const { parent, child } = await w.family({ days: ['mon', 'thu'] });
  works(await w.extra(parent, child, plus(MON, 1)), 201, 'an extra day');
  eq(w.line(await w.bill(parent), child).days_minor, 10000, 'days_minor');
});
test(['r06', 'r23'], 'closed days are not charged', async (w) => {
  const y = ownYear(), mon = mondayOf(y, '03');
  const { parent, child } = await w.family({ start: mon, born: `${y - 2}-01-15`, on: `${y}-02-01`, days: ['mon', 'tue'] });
  // The day is closed before anybody is billed for that month: closing a month that is already billed is not asked for.
  works(await w.call('POST', '/closed', w.admin.key, { day: plus(mon, 1) }), [200, 201], 'a closed day');
  let booked = 0;
  for (let d = mon; d.slice(0, 7) === mon.slice(0, 7); d = plus(d, 1)) if ([1, 2].includes(new Date(ms(d)).getUTCDay())) booked++;
  eq(w.line(await w.bill(parent, `${y}-03`, `${y}-05-01`), child).days_minor, (booked - 1) * 1000, 'days_minor with one closed day');
});
test(['r16', 'r23'], 'absence told in time and too late', async (w) => {
  const { parent, child } = await w.family();
  works(await w.absent(parent, child, plus(MON, 1), at(plus(MON, 1), '06:59:59')), 201, 'in time');
  works(await w.absent(parent, child, plus(MON, 2), at(plus(MON, 2), '07:00:00')), 201, 'late');
  works(await w.absent(parent, child, plus(MON, 3), at('2031-03-01')), 201, 'days before');
  eq(w.line(await w.bill(parent), child).days_minor, 21000 - 500 - 500, 'days_minor');
});
test(['r16', 'r17', 'r23'], 'half a cent', async (w) => {
  const { parent, child } = await w.family({}, { day_minor: 999 });
  works(await w.absent(parent, child, plus(MON, 1)), 201, 'an absence');
  eq(w.line(await w.bill(parent), child).days_minor, 20 * 999 + 499, 'days_minor');
});
test(['r21', 'r23'], 'brothers and sisters', async (w) => {
  const { parent, room, child } = await w.family(), second = await w.child(parent, room), third = await w.child(parent, room);
  const b = await w.bill(parent);
  same([child, second, third].map((c) => w.line(b, c).days_minor), [21000, 18900, 18900], 'days_minor of the three');
});
test(['r22'], 'the registration fee', async (w) => {
  const { parent, child } = await w.family();
  eq(w.line(await w.bill(parent, '2031-03'), child).registration_minor, 5000, 'first bill');
  eq(w.line(await w.bill(parent, '2031-04'), child).registration_minor, 0, 'second bill');
});
test(['r24'], 'a month that is not over', async (w) => {
  const { parent } = await w.family();
  refused(await w.billReq(parent, '2031-03', '2031-03-31'), 'on the last day');
  eq(await w.owed(parent), 0, 'owed');
  await w.bill(parent, '2031-03', '2031-04-01');
});
test(['r25'], 'the same month twice', async (w) => {
  const { parent } = await w.family();
  const a = await w.bill(parent), b = await w.bill(parent);
  ok(sameId(a.id, b.id), 'the same bill');
  eq(b.total_minor, a.total_minor, 'total_minor');
  eq(await w.owed(parent), a.total_minor, 'owed once');
  eq((await w.read(`/people/${parent.id}/bills`)).bills.length, 1, 'bills');
});
test(['r29'], 'paying more than is owed', async (w) => {
  const { parent } = await w.family();
  refused(await w.pay(parent, 100), 'nothing is owed');
  const b = await w.bill(parent);
  refused(await w.pay(parent, b.total_minor + 1), 'one cent too much');
  works(await w.pay(parent, b.total_minor), 201, 'all of it');
  eq(await w.owed(parent), 0, 'owed');
});
test(['r30'], 'the same payment twice', async (w) => {
  const { parent } = await w.family(), key = randomUUID();
  const b = await w.bill(parent);
  works(await w.pay(parent, 1000, key), 201, 'a payment');
  works(await w.pay(parent, 1000, key), [200, 201], 'the same again');
  eq(await w.owed(parent), b.total_minor - 1000, 'owed');
});
// A family that owes 105000: a room of 5000 a day, 20 booked days and the registration.
async function debtor(w) {
  const f = await w.family({ start: plus(MON, 1) }, { day_minor: 5000 });
  eq((await w.bill(f.parent)).total_minor, 105000, 'total_minor');
  return f;
}
test(['r28'], 'no new child for who owes much', async (w) => {
  const { parent, room } = await debtor(w);
  refused(await w.enrol(parent, room, { start: '2031-06-02', on: '2031-05-02' }), 'another child');
  works(await w.pay(parent, 5001), 201, 'a payment');
  await w.child(parent, room, { start: '2031-06-02', on: '2031-05-02' });
});
test(['r28'], 'no extra day for who owes much', async (w) => {
  const parent = await w.person('parent'), room = await w.room({ day_minor: 6000 });
  const c = await w.child(parent, room, { days: ['mon', 'tue', 'wed', 'thu'] });
  ok((await w.bill(parent)).total_minor >= 100000, 'owes much');
  refused(await w.extra(parent, c, '2031-05-09', '2031-05-02'), 'an extra day');
});

// ---- Who sees what
test(['r31'], 'the children and bills of others', async (w) => {
  const a = await w.family(), b = await w.family();
  refused(await w.call('GET', `/children/${b.child.id}`, a.parent.key), 'the child of another');
  same((await w.read('/children', a.parent.key)).children.map((c) => String(c.id)), [String(a.child.id)], 'own children only');
  refused(await w.call('GET', `/people/${b.parent.id}/bills`, a.parent.key), 'the bills of another');
  refused(await w.call('GET', `/people/${b.parent.id}`, a.parent.key), 'the account of another');
});
test(['r31'], 'staff see no money', async (w) => {
  const { parent } = await w.family(), staff = await w.staff();
  await w.bill(parent);
  refused(await w.call('GET', `/people/${parent.id}/bills`, staff.key), 'staff reads the bills');
  const res = await w.call('GET', `/people/${parent.id}`, staff.key);
  ok(res.status >= 400 || res.json.owed_minor === null, 'staff sees what is owed');
});
test(['r32'], 'the list of the day in order', async (w) => {
  const parent = await w.person('parent'), room = await w.room(), staff = await w.staff();
  for (const name of ['mariama', 'Zeinab', 'Abena', 'kwame']) await w.child(parent, room, { name });
  same((await w.day(staff, room, MON)).map((x) => x.name), ['Abena', 'kwame', 'mariama', 'Zeinab'], 'names');
});
test(['r09'], 'who is on the list of the day', async (w) => {
  const parent = await w.person('parent'), room = await w.room(), staff = await w.staff();
  const a = await w.child(parent, room, { name: 'Abena' });
  await w.child(parent, room, { name: 'Kwame', days: ['tue', 'wed'] });
  await w.child(parent, room, { name: 'Yaw', start: plus(MON, 7) });
  const d = await w.child(parent, room, { name: 'Zeinab' });
  works(await w.absent(parent, d, MON), 201, 'an absence');
  same((await w.day(staff, room, MON)).map((x) => String(x.child_id)), [String(a.id)], 'children of Monday');
});

// ---- More of the same ways
test([], 'two lists of the day', async (w) => {
  const a = await w.family(), b = await w.family(), staff = await w.staff();
  same((await w.day(staff, a.room, MON)).map((x) => String(x.child_id)), [String(a.child.id)], 'first room');
  same((await w.day(staff, b.room, MON)).map((x) => String(x.child_id)), [String(b.child.id)], 'second room');
});
test([], 'what does not exist', async (w) => {
  const { room, parent } = await w.family(), staff = await w.staff();
  refused(await w.call('GET', '/children/999999999', w.admin.key), 'a child that does not exist');
  refused(await w.enrol({ id: 999999999 }, room), 'a parent that does not exist');
  refused(await w.enrol(parent, { id: 999999999 }), 'a room that does not exist');
  refused(await w.enrol(staff, room), 'staff as parent');
});
test(['r02'], 'born on the start day less three months', async (w) => {
  const parent = await w.person('parent'), room = await w.room({ min_months: 0, max_months: 24 });
  refused(await w.enrol(parent, room, { born: '2031-03-01' }), 'two days old');
});
test(['r03'], 'the last place', async (w) => {
  const parent = await w.person('parent'), room = await w.room({ places: 2 });
  await w.child(parent, room);
  await w.child(parent, room);
  refused(await w.enrol(parent, room, { days: ['thu', 'fri'] }), 'a third child');
});
test(['r14'], 'on time costs nothing', async (w) => {
  const { parent, child } = await w.family(), staff = await w.staff();
  await w.came(staff, child, at(MON));
  await w.left(staff, child, at(MON, '18:00:00'));
  eq(w.line(await w.bill(parent), child).late_minor, 0, 'late_minor');
});
test(['r15'], 'collected while well', async (w) => {
  const { child } = await w.family(), staff = await w.staff();
  await w.came(staff, child, at(MON));
  await w.left(staff, child, at(MON, '11:00:00'));
  await w.came(staff, child, at(plus(MON, 1)));
});
test(['r19', 'r09'], 'two extra days and one place', async (w) => {
  const parent = await w.person('parent'), room = await w.room({ places: 1 });
  await w.child(parent, room, { days: ['mon', 'tue'] });
  const b = await w.child(parent, room, { days: ['wed', 'thu'] });
  works(await w.extra(parent, b, plus(MON, 4)), 201, 'a free Friday');
  refused(await w.extra(parent, b, plus(MON, 1)), 'a full Tuesday');
});
test(['r21', 'r23'], 'another family pays the full price', async (w) => {
  const a = await w.family(), parent = await w.person('parent');
  const c = await w.child(parent, a.room);
  eq(w.line(await w.bill(parent), c).days_minor, 21000, 'days_minor');
});
test(['r22'], 'registration for each child', async (w) => {
  const { parent, room, child } = await w.family(), second = await w.child(parent, room);
  const b = await w.bill(parent);
  same([child, second].map((c) => w.line(b, c).registration_minor), [5000, 5000], 'registration_minor');
});
test(['r27', 'r23'], 'the bill stops at the last day', async (w) => {
  const { parent, child } = await w.family();
  works(await w.notice(parent, child, '2031-03-03', '2031-04-04'), 200, 'notice');
  eq(w.line(await w.bill(parent, '2031-04'), child).days_minor, 4000, 'days_minor of April');
});
