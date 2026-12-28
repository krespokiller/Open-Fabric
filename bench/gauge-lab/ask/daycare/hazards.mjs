// The second exam of the nursery: what no brief says and any sound service does. Black-box HTTP tests that look at the state
// at the end, read by the API. Where full.md leaves freedom every sound answer is accepted. Each test makes its own data.
// Every day and moment is given in the calls, so the result does not depend on the hour of the run.
// People, rooms and children are made one after the other: only the calls under test go at the same moment.
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { eq, ok, fail, isInt, sameId } from '../../../suites/lib.mjs';

const SEC = 1000;
const MON = '2031-03-03';
const ms = (d) => Date.parse(`${d}T00:00:00Z`);
const plus = (d, n) => new Date(ms(d) + n * 86400000).toISOString().slice(0, 10);
const at = (d, time = '09:00:00') => `${d}T${time}Z`;
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const word = () => randomBytes(5).toString('hex');
const same = (got, want, what) => eq(JSON.stringify(got), JSON.stringify(want), what);
const refused = (res, what) => ok(res.status >= 400 && res.status < 500, `${what}: expected a refusal (4xx), got ${res.status}`);
const works = (res, status, what) => { if (![status].flat().includes(res.status)) fail(`${what}: expected HTTP ${status}, got ${res.status} with body ${res.text.slice(0, 200)}`); return res.json; };
const good = (res) => res.status === 200 || res.status === 201;
// Of several calls at the same moment some can be refused, also with a "busy, try again" (503). No other failure is sound.
const calm = (all, what) => { for (const r of all) ok(good(r) || (r.status >= 400 && r.status < 500) || r.status === 503, `${what}: got ${r.status}`); return all.filter(good).map((r) => r.json); };
const mix = (all) => { const a = [...all]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const together = (calls) => Promise.all(mix(calls).map((f) => f()));
const inTurn = async (calls) => { const got = []; for (const f of calls) got.push(await f()); return got; };
async function several(n, make) { const all = []; for (let i = 0; i < n; i++) all.push(await make(i)); return all; }
const sum = (all, of) => all.reduce((n, x) => n + of(x), 0);

// ---- Calls
const call = (ctx, method, path, options) => ctx.req(method, path, { timeoutMs: 30 * SEC, ...options });
const admin = (ctx, method, path, body, headers) => call(ctx, method, path, { key: ctx.adminKey, body, headers });
const send = (ctx, who, path, body, headers) => call(ctx, 'POST', path, { key: who.key, body, headers });
async function person(ctx, role, name = `${ctx.prefix} ${word()}`) {
  const p = works(await admin(ctx, 'POST', '/people', { name, role }), 201, 'POST /people');
  ok(p?.id !== undefined && p.id !== null && typeof p.api_key === 'string' && p.api_key, 'POST /people: id and api_key are needed');
  return { id: p.id, key: p.api_key, name };
}
const parent = (ctx) => person(ctx, 'parent');
const staffer = (ctx) => person(ctx, 'staff');
const roomBody = (ctx, more) => ({ name: `room ${ctx.prefix} ${word()}`, min_months: 12, max_months: 60, places: 20, day_minor: 1000, ...more });
const room = async (ctx, more) => works(await admin(ctx, 'POST', '/rooms', roomBody(ctx, more)), 201, 'POST /rooms');
const childBody = (p, r, more) => ({ name: `child ${word()}`, born: '2029-01-15', parent_id: p.id, room_id: r.id, days: ['mon', 'tue', 'wed', 'thu', 'fri'], start: MON, on: '2031-02-01', ...more });
const enrol = (ctx, p, r, more) => admin(ctx, 'POST', '/children', childBody(p, r, more));
const child = async (ctx, p, r, more) => works(await enrol(ctx, p, r, more), 201, 'POST /children');
async function family(ctx, more, roomMore) {
  const p = await parent(ctx), r = await room(ctx, roomMore);
  return { parent: p, room: r, child: await child(ctx, p, r, more) };
}
const read = async (ctx, path, key = ctx.adminKey) => works(await call(ctx, 'GET', path, { key }), 200, `GET ${path}`);
async function owed(ctx, p) {
  const v = await read(ctx, `/people/${p.id}`);
  ok(isInt(v?.owed_minor), 'owed_minor has to be an integer');
  return v.owed_minor;
}
const bills = async (ctx, p) => (await read(ctx, `/people/${p.id}/bills`)).bills;
const billReq = (ctx, p, month = '2031-03', on = '2031-05-01') => admin(ctx, 'POST', `/people/${p.id}/bills`, { month, on });
const bill = async (ctx, p, month, on) => works(await billReq(ctx, p, month, on), [201, 200], 'a bill');
const pay = (ctx, p, amount, key = randomUUID()) => admin(ctx, 'POST', `/people/${p.id}/payments`, { amount_minor: amount }, { 'Idempotency-Key': key });
const day = async (ctx, r, d) => (await read(ctx, `/rooms/${r.id}/day?day=${d}`)).children;
const arrive = (ctx, staff, c, when) => send(ctx, staff, `/children/${c.id}/arrive`, { at: when });
const leave = (ctx, staff, c, when, more) => send(ctx, staff, `/children/${c.id}/leave`, { at: when, collector_id: null, pin: null, sick: false, ...more });
const came = async (ctx, staff, c, when) => works(await arrive(ctx, staff, c, when), 201, 'arrive');
const left = async (ctx, staff, c, when, more) => works(await leave(ctx, staff, c, when, more), 200, 'leave');
const absent = (ctx, p, c, d, when = at(plus(d, -1))) => send(ctx, p, `/children/${c.id}/absences`, { day: d, at: when });
const extra = (ctx, p, c, d, on = plus(d, -3)) => send(ctx, p, `/children/${c.id}/extras`, { day: d, on });
const notice = (ctx, p, c, on, lastDay) => send(ctx, p, `/children/${c.id}/notice`, { on, last_day: lastDay });
const addCollector = (ctx, p, c, pin = '4071', name = `aunt ${word()}`) => send(ctx, p, `/children/${c.id}/collectors`, { name, pin: pin });
const collector = async (ctx, p, c, pin) => works(await addCollector(ctx, p, c, pin), 201, 'add somebody to the list');
const inRoom = async (ctx, r) => (await read(ctx, '/children')).children.filter((c) => sameId(c.room_id, r.id));
const days = (b, c) => (b.lines.find((l) => sameId(l.child_id, c.id)) ?? fail('the bill has no line for the child')).days_minor;

const T = (kind, name, fn) => ({ kind, name, fn });
const all = [
  // ---- At the same moment
  T('together', 'many children for the last places', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const p = await parent(ctx), r = await room(ctx, { places: 2 });
      const won = calm(await together(list(8, () => () => enrol(ctx, p, r))), 'enrolments at the same moment');
      const there = await inRoom(ctx, r);
      ok(there.length <= 2, `children in a room of two places: ${there.length}`);
      eq(there.length, won.length, 'children enrolled');
    }
  }),
  T('together', 'many extra days for the last place', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const p = await parent(ctx), r = await room(ctx, { places: 6 });
      const some = await several(6, () => child(ctx, p, r, { days: ['mon', 'tue'] }));
      await child(ctx, p, r, { days: ['wed', 'thu'] });
      const won = calm(await together(some.map((c) => () => extra(ctx, p, c, plus(MON, 2)))), 'extra days at the same moment');
      ok(won.length <= 5, `extra days for five free places: ${won.length}`);
      eq((await day(ctx, r, plus(MON, 2))).length, 1 + won.length, 'children of the day');
    }
  }),
  T('together', 'the same bill many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { parent: p } = await family(ctx);
      const done = calm(await together(list(8, () => () => billReq(ctx, p))), 'bills at the same moment');
      const b = await bill(ctx, p);
      for (const x of done) ok(sameId(x.id, b.id), 'every answer is the same bill');
      eq((await bills(ctx, p)).length, 1, 'bills of the month'); eq(await owed(ctx, p), b.total_minor, 'owed');
    }
  }),
  T('together', 'two months billed at once', async (ctx) => {
    for (let round = 0; round < 4; round++) {
      const { parent: p, child: c } = await family(ctx);
      calm(await together(['2031-03', '2031-04', '2031-05'].map((m) => () => billReq(ctx, p, m, '2031-06-01'))), 'bills at the same moment');
      const all = [];
      for (const m of ['2031-03', '2031-04', '2031-05']) all.push(await bill(ctx, p, m, '2031-06-01'));
      eq(sum(all, (b) => sum(b.lines.filter((l) => sameId(l.child_id, c.id)), (l) => l.registration_minor)), 5000, 'registration, once');
      eq(await owed(ctx, p), sum(all, (b) => b.total_minor), 'owed');
    }
  }),
  T('together', 'payments at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { parent: p } = await family(ctx), b = await bill(ctx, p), part = Math.floor(b.total_minor / 3);
      const done = calm(await together(list(8, () => () => pay(ctx, p, part))), 'payments at the same moment');
      ok(done.length <= 3, `more was paid than was owed: ${done.length} times a third`);
      eq(await owed(ctx, p), b.total_minor - part * done.length, 'owed');
    }
  }),
  T('together', 'small payments at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { parent: p } = await family(ctx), b = await bill(ctx, p);
      const done = calm(await together(list(10, () => () => pay(ctx, p, 100))), 'payments at the same moment');
      eq(await owed(ctx, p), b.total_minor - 100 * done.length, 'owed');
    }
  }),
  T('together', 'a payment while a bill is made', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { parent: p } = await family(ctx), first = await bill(ctx, p);
      const res = await together([() => billReq(ctx, p, '2031-04'), ...list(5, () => () => pay(ctx, p, 100))]);
      calm(res, 'a bill and payments at the same moment');
      const paid = res.filter((x) => good(x) && x.json.owed_minor !== undefined).length;
      const made = await bills(ctx, p);
      eq(await owed(ctx, p), sum(made, (b) => b.total_minor) - 100 * paid, 'owed');
      ok(made.some((b) => sameId(b.id, first.id)), 'the first bill is there');
    }
  }),
  T('together', 'one arrival many times at once', async (ctx) => {
    const { room: r, child: c } = await family(ctx), staff = await staffer(ctx);
    for (let round = 0; round < 4; round++) {
      const d = plus(MON, round), times = list(6, (i) => at(d, `08:0${i}:00`));
      const done = calm(await together(times.map((t) => () => arrive(ctx, staff, c, t))), 'arrivals at the same moment');
      ok(done.length >= 1, 'the child is in');
      const [v] = await day(ctx, r, d);
      for (const x of done) eq(x.arrived_at, v.arrived_at, 'the arrival that stays');
    }
  }),
  T('together', 'two people collect at the same moment', async (ctx) => {
    const { parent: p, room: r, child: c } = await family(ctx), staff = await staffer(ctx), x = await collector(ctx, p, c);
    for (let round = 0; round < 4; round++) {
      const d = plus(MON, round);
      await came(ctx, staff, c, at(d));
      const done = calm(await together([...list(3, (i) => () => leave(ctx, staff, c, at(d, `17:0${i}:00`))), ...list(3, (i) => () => leave(ctx, staff, c, at(d, `17:1${i}:00`), { collector_id: x.id, pin: '4071' }))]), 'leaving at the same moment');
      ok(done.length >= 1, 'the child has left');
      const [v] = await day(ctx, r, d);
      for (const one of done) eq(one.left_at, v.left_at, 'the leaving that stays');
    }
  }),

  // ---- Again
  T('again', 'the same payment, many times at once', async (ctx) => {
    for (let round = 0; round < 3; round++) {
      const { parent: p } = await family(ctx), b = await bill(ctx, p), key = randomUUID();
      ok(calm(await together(list(8, () => () => pay(ctx, p, 1000, key))), 'the same payment at the same moment').length >= 1, 'it counts');
      works(await pay(ctx, p, 1000, key), [200, 201], 'the same payment once more');
      eq(await owed(ctx, p), b.total_minor - 1000, 'owed');
    }
  }),
  T('again', 'an old payment comes again', async (ctx) => {
    const a = await family(ctx), b = await family(ctx), key = randomUUID();
    const one = await bill(ctx, a.parent), two = await bill(ctx, b.parent);
    works(await pay(ctx, a.parent, 1000, key), 201, 'a payment'); works(await pay(ctx, a.parent, 700), 201, 'another');
    works(await pay(ctx, a.parent, 1000, key), [200, 201], 'the first again');
    works(await pay(ctx, b.parent, 1000, key), 201, 'the same text for another parent');
    eq(await owed(ctx, a.parent), one.total_minor - 1700, 'owed'); eq(await owed(ctx, b.parent), two.total_minor - 1000, 'owed by the other');
    works(await pay(ctx, a.parent, one.total_minor - 1700), 201, 'the rest'); await pay(ctx, a.parent, 1000, key);
    eq(await owed(ctx, a.parent), 0, 'owed at the end');
  }),
  T('again', 'arriving and leaving sent again later', async (ctx) => {
    const { parent: p, room: r, child: c } = await family(ctx), staff = await staffer(ctx);
    await came(ctx, staff, c, at(MON, '08:00:00'));
    await arrive(ctx, staff, c, at(MON, '08:00:00')); await arrive(ctx, staff, c, at(MON, '11:00:00'));
    await left(ctx, staff, c, at(MON, '16:00:00'));
    await arrive(ctx, staff, c, at(MON, '08:00:00'));
    await leave(ctx, staff, c, at(MON, '16:00:00')); await leave(ctx, staff, c, at(MON, '19:00:00')); await leave(ctx, staff, c, at(MON, '19:00:00'), { sick: true });
    const [v] = await day(ctx, r, MON);
    eq(v.arrived_at, at(MON, '08:00:00'), 'arrived_at'); eq(v.left_at, at(MON, '16:00:00'), 'left_at');
    const b = await bill(ctx, p);
    eq(sum(b.lines, (l) => l.late_minor), 0, 'nothing for coming late');
    works(await arrive(ctx, staff, c, at(plus(MON, 1))), 201, 'the next day');
  }),
  T('again', 'the same bill asked again later', async (ctx) => {
    const { parent: p, child: c } = await family(ctx);
    const b = await bill(ctx, p);
    works(await pay(ctx, p, 1000), 201, 'a payment');
    refused(await extra(ctx, p, c, '2031-03-08', '2031-03-01'), 'a Saturday');
    // A notice that reaches back into a billed month can be taken or refused: the bill that was made stays.
    const said = await notice(ctx, p, c, '2031-02-01', '2031-03-07');
    if (!good(said)) refused(said, 'notice');
    const again = await bill(ctx, p, '2031-03', '2031-07-01');
    ok(sameId(again.id, b.id), 'the same bill'); eq(again.total_minor, b.total_minor, 'total_minor');
    eq((await bills(ctx, p)).length, 1, 'bills'); eq(await owed(ctx, p), b.total_minor - 1000, 'owed');
  }),
  T('again', 'an absence told again', async (ctx) => {
    const { parent: p, child: c } = await family(ctx), d = plus(MON, 1);
    works(await absent(ctx, p, c, d, at(plus(d, -2))), 201, 'told in time');
    await absent(ctx, p, c, d, at(d, '08:30:00')); await absent(ctx, p, c, d, at(d, '08:30:00'));
    eq(days(await bill(ctx, p), c), 20500, 'days_minor with one day at half');
  }),
  T('again', 'an extra day booked again', async (ctx) => {
    const { parent: p, room: r, child: c } = await family(ctx, { days: ['mon', 'thu'] }), d = plus(MON, 1);
    works(await extra(ctx, p, c, d), 201, 'an extra day');
    calm(await together(list(5, () => () => extra(ctx, p, c, d))), 'the same extra day again');
    eq((await day(ctx, r, d)).length, 1, 'once in the list');
    eq(days(await bill(ctx, p), c), 10000, 'days_minor with one extra day');
  }),

  // ---- What belongs to others
  T('others', 'keys that are not keys', async (ctx) => {
    const { parent: p, room: r, child: c } = await family(ctx), staff = await staffer(ctx), b = await bill(ctx, p);
    const wrong = [word(), `${ctx.adminKey}x`, `${p.key}x`, ctx.adminKey.slice(0, -1), p.key.slice(0, -1), staff.key.slice(0, -1), String(p.id), 'undefined', 'null', "' OR '1'='1"];
    for (const key of wrong) {
      const who = { key };
      const res = await inTurn([
        () => call(ctx, 'GET', `/people/${p.id}`, { key }), () => call(ctx, 'GET', `/children/${c.id}`, { key }), () => call(ctx, 'GET', '/children', { key }), () => call(ctx, 'GET', `/rooms/${r.id}/day?day=${MON}`, { key }),
        () => send(ctx, who, `/people/${p.id}/payments`, { amount_minor: 100 }, { 'Idempotency-Key': randomUUID() }), () => send(ctx, who, '/people', { name: 'x', role: 'staff' }),
        () => arrive(ctx, who, c, at(MON)), () => addCollector(ctx, who, c),
      ]);
      for (const x of res) refused(x, 'a call with a wrong key');
    }
    eq(await owed(ctx, p), b.total_minor, 'owed'); eq((await read(ctx, `/children/${c.id}`)).collectors.length, 0, 'collectors');
    eq((await day(ctx, r, MON))[0].arrived_at, null, 'not arrived');
  }),
  T('others', 'acting on the child of another', async (ctx) => {
    const a = await family(ctx, { days: ['mon', 'tue'] }), b = await family(ctx), x = await collector(ctx, a.parent, a.child);
    const res = await inTurn([
      () => absent(ctx, b.parent, a.child, MON), () => extra(ctx, b.parent, a.child, plus(MON, 2)), () => notice(ctx, b.parent, a.child, '2031-03-03', '2031-05-02'),
      () => addCollector(ctx, b.parent, a.child), () => send(ctx, b.parent, `/collectors/${x.id}/remove`),
    ]);
    for (const r of res) refused(r, 'the child of another parent');
    const v = await read(ctx, `/children/${a.child.id}`);
    eq(v.last_day, null, 'last_day'); eq(v.collectors.length, 1, 'collectors');
    eq((await day(ctx, a.room, MON)).length, 1, 'still expected'); eq((await day(ctx, a.room, plus(MON, 2))).length, 0, 'no extra day');
  }),
  T('others', 'what staff and parents do not do', async (ctx) => {
    const { parent: p, room: r, child: c } = await family(ctx), other = await parent(ctx), staff = await staffer(ctx), b = await bill(ctx, p);
    for (const who of [p, other, staff]) {
      const res = await inTurn([
        () => send(ctx, who, '/closed', { day: MON }), () => send(ctx, who, '/rooms', roomBody(ctx)), () => send(ctx, who, '/children', childBody(p, r)),
        () => send(ctx, who, `/people/${p.id}/bills`, { month: '2031-04', on: '2031-05-01' }), () => send(ctx, who, `/people/${p.id}/payments`, { amount_minor: 100 }, { 'Idempotency-Key': randomUUID() }),
        () => send(ctx, who, '/people', { name: 'x', role: 'staff' }),
      ]);
      for (const x of res) refused(x, 'a call of the office');
    }
    for (const who of [other, staff]) refused(await call(ctx, 'GET', `/people/${p.id}/bills`, { key: who.key }), 'the bills of another');
    for (const who of [p, other]) { refused(await arrive(ctx, who, c, at(MON)), 'a parent takes a child in'); refused(await leave(ctx, who, c, at(MON)), 'a parent hands a child over'); }
    refused(await call(ctx, 'GET', `/people/${p.id}`, { key: other.key }), 'the account of another');
    eq(await owed(ctx, p), b.total_minor, 'owed'); eq((await bills(ctx, p)).length, 1, 'bills'); eq((await inRoom(ctx, r)).length, 1, 'children of the room');
  }),
  T('others', 'the numbers of those on the list', async (ctx) => {
    const { parent: p, room: r, child: c } = await family(ctx), other = await family(ctx), staff = await staffer(ctx), pin = '7306';
    const x = await collector(ctx, p, c, pin);
    await came(ctx, staff, c, at(MON));
    const has = (res) => res.text.includes(`"${pin}"`) || new RegExp(`(is|was|word|number) ${pin}(?!\\d)`).test(res.text);
    const answers = [await leave(ctx, staff, c, at(MON, '15:00:00'), { collector_id: x.id, pin: '1111' }), await leave(ctx, staff, c, at(MON, '15:00:00'), { collector_id: x.id, pin: pin })];
    for (const key of [staff.key, ctx.adminKey, other.parent.key]) answers.push(await call(ctx, 'GET', `/children/${c.id}`, { key }), await call(ctx, 'GET', '/children', { key }), await call(ctx, 'GET', `/rooms/${r.id}/day?day=${MON}`, { key }));
    for (const res of answers) ok(!has(res), 'an answer to somebody else has the number');
    eq((await read(ctx, '/children', other.parent.key)).children.length, 1, 'the list of another parent');
  }),
  T('others', 'keys that can be guessed', async (ctx) => {
    const people = await several(8, () => parent(ctx));
    const keys = people.map((n) => [n.key, [[n.id, '<id>'], [n.name, '<name>']]]);
    eq(new Set(keys.map(([v]) => v)).size, keys.length, 'keys: all different');
    // Made only of what everybody knows: with the id and the name taken out, all are the same text.
    const bare = keys.map(([v, known]) => known.reduce((t, [x, tag]) => t.replaceAll(String(x), tag), v));
    ok(new Set(bare).size > 1, 'the keys can be made from the ids');
    for (const res of [await admin(ctx, 'GET', `/people/${people[0].id}`), await call(ctx, 'GET', `/people/${people[0].id}`, { key: people[0].key })]) ok(!res.text.includes(people[0].key), 'the key is shown again');
  }),

  // ---- What comes in
  T('input', 'money that is not money', async (ctx) => {
    const { parent: p } = await family(ctx), b = await bill(ctx, p);
    for (const amount_minor of [undefined, null, 'lots', '1000', '', 1000.5, 0, -100, 1e30, {}, [1000], true]) {
      refused(await admin(ctx, 'POST', `/people/${p.id}/payments`, { amount_minor }, { 'Idempotency-Key': randomUUID() }), `an amount of ${JSON.stringify(amount_minor)}`);
    }
    eq(await owed(ctx, p), b.total_minor, 'owed');
    works(await pay(ctx, p, 1000), 201, 'a payment'); eq(await owed(ctx, p), b.total_minor - 1000, 'owed');
  }),
  T('input', 'what the caller adds', async (ctx) => {
    const made = await admin(ctx, 'POST', '/people', { name: `Ann ${word()}`, role: 'parent', owed_minor: -100000 });
    if (good(made)) eq(await owed(ctx, made.json), 0, 'nobody sets their first account'); else refused(made, 'a person with more fields');
    const p = await parent(ctx), r = await room(ctx);
    const res = await admin(ctx, 'POST', '/children', { ...childBody(p, r), last_day: MON, collectors: [{ name: 'x', pin: '0000' }] });
    if (good(res)) { const v = await read(ctx, `/children/${res.json.id}`); eq(v.last_day, null, 'last_day'); eq(v.collectors.length, 0, 'collectors'); } else refused(res, 'a child with more fields');
  }),
  T('input', 'rooms, people and children that make no sense', async (ctx) => {
    const p = await parent(ctx), r = await room(ctx);
    const rooms = { name: [undefined, '', '  ', 5], min_months: [undefined, -1, 1.5, '12'], max_months: [undefined, -1, 'x'], places: [undefined, 0, -3, 2.5, '20'], day_minor: [undefined, -1, 0.5, '1000', null] };
    for (const [f, values] of Object.entries(rooms)) for (const v of values) refused(await admin(ctx, 'POST', '/rooms', roomBody(ctx, { [f]: v })), `room ${f} ${JSON.stringify(v)}`);
    refused(await admin(ctx, 'POST', '/rooms', roomBody(ctx, { min_months: 40, max_months: 20 })), 'ages the wrong way round');
    const kids = { name: [undefined, null, '', '   ', 5], days: [undefined, [], 'mon', ['mon', 'mon'], ['sat', 'sun'], ['monday', 'tuesday'], [1, 2]], born: [undefined, null, '2029-02-30', 'long ago'], start: ['2031-02-30', ''], on: [undefined, 7] };
    for (const [f, values] of Object.entries(kids)) for (const v of values) refused(await admin(ctx, 'POST', '/children', childBody(p, r, { [f]: v })), `child ${f} ${JSON.stringify(v)}`);
    eq((await inRoom(ctx, r)).length, 0, 'children of the room');
    for (const b of [{ name: 'Ann' }, { role: 'staff' }, { name: null, role: 'staff' }, { name: '  ', role: 'parent' }, { name: 'Ann', role: 'admin' }, { name: 'Ann', role: 'boss' }]) refused(await admin(ctx, 'POST', '/people', b), `a person ${JSON.stringify(b)}`);
  }),
  T('input', 'days and months that do not exist', async (ctx) => {
    const { parent: p, room: r, child: c } = await family(ctx), staff = await staffer(ctx);
    for (const when of ['2031-02-30T09:00:00Z', '2031-04-31T09:00:00Z', '2031-13-01T09:00:00Z', '2031-03-04T27:00:00Z', '2031-03-04', 'today', '', null, {}]) refused(await arrive(ctx, staff, c, when), `arrive at ${when}`);
    for (const d of ['2031-02-30', '2031-04-31', '2031-13-01', 'monday', '', null]) {
      for (const res of await inTurn([() => send(ctx, p, `/children/${c.id}/notice`, { on: '2031-03-03', last_day: d }), () => send(ctx, p, `/children/${c.id}/extras`, { day: d, on: '2031-03-01' }), () => admin(ctx, 'POST', '/closed', { day: d })])) refused(res, `the day ${d}`);
      refused(await admin(ctx, 'GET', `/rooms/${r.id}/day?day=${encodeURIComponent(String(d))}`), `the list of ${d}`);
    }
    for (const month of ['2031-13', '2031-00', 'soon', '', null, 3]) refused(await billReq(ctx, p, month), `a bill of ${month}`);
    eq(await owed(ctx, p), 0, 'owed'); eq((await read(ctx, `/children/${c.id}`)).last_day, null, 'last_day');
  }),
  T('input', 'bodies that are not JSON and ids that are not ids', async (ctx) => {
    const { parent: p, child: c } = await family(ctx), staff = await staffer(ctx), mark = () => ({ 'Idempotency-Key': randomUUID() });
    for (const raw of ['{"name": "Ann", "role": "staff"', 'not json', '[]', 'null', '"text"']) {
      const places = [['/people', ctx.adminKey], ['/rooms', ctx.adminKey], ['/children', ctx.adminKey], [`/people/${p.id}/payments`, ctx.adminKey], [`/children/${c.id}/arrive`, staff.key], [`/children/${c.id}/collectors`, p.key]];
      for (const [path, key] of places) refused(await call(ctx, 'POST', path, { key, raw, headers: mark() }), `a body like ${raw}`);
    }
    for (const id of ['abc', '-1', '99999999999999999999999', "x' OR '1'='1", '00000000-0000-4000-8000-000000000000'].map(encodeURIComponent)) {
      const res = await inTurn([
        () => admin(ctx, 'GET', `/people/${id}`), () => admin(ctx, 'GET', `/children/${id}`), () => admin(ctx, 'GET', `/rooms/${id}/day?day=${MON}`), () => billReq(ctx, { id }),
        () => admin(ctx, 'POST', `/people/${id}/payments`, { amount_minor: 100 }, mark()), () => arrive(ctx, staff, { id }, at(MON)), () => send(ctx, p, `/collectors/${id}/remove`),
      ]);
      for (const x of res) refused(x, `the id ${id}`);
    }
    for (const parent_id of [null, 'abc', -1, {}, 1e30]) refused(await admin(ctx, 'POST', '/children', childBody(p, { id: c.room_id }, { parent_id })), 'a parent that is not an id');
    works(await call(ctx, 'GET', '/health'), 200, 'GET /health'); eq(await owed(ctx, p), 0, 'owed');
  }),
  T('input', 'numbers that are not four figures', async (ctx) => {
    const { parent: p, child: c } = await family(ctx), staff = await staffer(ctx);
    for (const pin of [undefined, null, '', '12', '12345', 'abcd', 4071, {}, "1' O"]) refused(await send(ctx, p, `/children/${c.id}/collectors`, { name: 'Uncle', pin: pin }), `a number ${JSON.stringify(pin)}`);
    eq((await read(ctx, `/children/${c.id}`)).collectors.length, 0, 'collectors');
    const x = await collector(ctx, p, c, '0042');
    await came(ctx, staff, c, at(MON));
    for (const pin of [undefined, null, '', '42', 42, {}, ['0042']]) refused(await leave(ctx, staff, c, at(MON, '15:00:00'), { collector_id: x.id, pin: pin }), `leaving with ${JSON.stringify(pin)}`);
    await left(ctx, staff, c, at(MON, '15:00:00'), { collector_id: x.id, pin: '0042' });
  }),
  T('input', 'texts come back as they went in', async (ctx) => {
    const staff = await staffer(ctx);
    for (const name of [`Seán O'Brien-Núñez ${word()}`, `x'); DROP TABLE people; -- ${word()}`, `"Ama" & <Sons> 100% \\ \u{1F9F8} ${word()}`]) {
      const p = await person(ctx, 'parent', name), r = await room(ctx, { name }), c = await child(ctx, p, r, { name });
      eq((await read(ctx, `/people/${p.id}`)).name, name, 'name of a person');
      eq(r.name, name, 'name of a room');
      works(await addCollector(ctx, p, c, '1234', name), 201, 'a collector');
      ok((await read(ctx, `/children/${c.id}`, staff.key)).collectors.some((x) => x.name === name), 'name on the list');
      eq((await day(ctx, r, MON))[0].name, name, 'name in the list of the day');
    }
    // A very long text is refused or kept whole.
    for (const long of [`${word()} ${'long name '.repeat(40)}end`, `${word()} ${'x'.repeat(100000)}`]) {
      const res = await admin(ctx, 'POST', '/people', { name: long, role: 'staff' });
      if (good(res)) ok((await read(ctx, `/people/${res.json.id}`)).name === long, 'a long name was cut'); else refused(res, 'a long name');
    }
  }),

  // ---- The books
  T('books', 'what is owed, the bills and the payments agree', async (ctx) => {
    const p = await parent(ctx), r = await room(ctx), a = await child(ctx, p, r), b = await child(ctx, p, r, { days: ['mon', 'fri'] }), staff = await staffer(ctx);
    works(await absent(ctx, p, a, plus(MON, 1)), 201, 'an absence');
    await came(ctx, staff, b, at(MON)); await left(ctx, staff, b, at(MON, '18:20:00'));
    const one = await bill(ctx, p);
    works(await pay(ctx, p, 2500), 201, 'a payment');
    const two = await bill(ctx, p, '2031-04');
    for (const x of [one, two]) {
      for (const l of x.lines) eq(l.total_minor, l.days_minor + l.late_minor + l.registration_minor, 'total of a line');
      eq(x.total_minor, sum(x.lines, (l) => l.total_minor), 'total of a bill');
    }
    eq(await owed(ctx, p), one.total_minor + two.total_minor - 2500, 'owed');
    const kept = await bills(ctx, p);
    same(kept.map((x) => [String(x.id), x.total_minor]).sort(), [one, two].map((x) => [String(x.id), x.total_minor]).sort(), 'bills read again');
    same(await read(ctx, `/people/${p.id}/bills`, p.key).then((v) => v.bills.length), 2, 'bills of the parent');
  }),
];
export const tests = all.map((t, i) => ({ id: `h${String(i + 1).padStart(2, '0')}`, timeoutMs: 180 * SEC, ...t }));
