// The ledger of the line (line/pieces/ledger/ledger.ts): what is typed, parts of an amount, and, with a database, that the money adds up whatever is done to it.
// The tests with a database need PG_TEST_URL and the package pg (PG_TEST_MODULE says where).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { account, amend, aside, back, copies, collected, debts, gone, left, one, owe, payments, place, receipt, settled, share, sound, TABLES, take, thing, typed, use } from '../line/pieces/ledger/ledger.ts';
import { turn } from '../line/pieces/turns/turns.ts';

test('what a person typed is an amount or it is nothing, and it is never guessed', () => {
  assert.equal(typed('280.000', 2), '28000000');
  assert.equal(typed('$ 280.000', 0), '280000');
  assert.equal(typed('280000', 0), '280000');
  assert.equal(typed('1.280.000,5', 2), '128000050');
  assert.equal(typed('280,50', 2), '28050');
  for (const no of ['280.0', '280.00', '28.00.000', '-5', '', 'abc', '0', '0,00', '12,345', '1.5', '280,5', null, undefined]) assert.equal(typed(no, no === '280,5' ? 0 : 2), null, String(no));
  assert.equal(typed('1,500.25', 2, 'en'), '150025');
  assert.equal(typed('1.500', 2, 'en'), null);
  assert.equal(typed('280,000', 0, 'en'), '280000');
});

test('a part of an amount is counted with whole numbers, and a half goes up', () => {
  assert.equal(share(350000n, 2n * 30n, 100n * 30n), 7000n); // with fractions of the machine, day by day, it came out as 6999
  assert.equal(share(100n, 1n, 3n), 33n); assert.equal(share(200n, 1n, 3n), 67n); assert.equal(share(1n, 1n, 2n), 1n); assert.equal(share(0n, 5n, 7n), 0n);
  assert.throws(() => share(10n, 1n, 0n)); assert.throws(() => share(-10n, 1n, 2n));
});

const url = process.env.PG_TEST_URL;
const fresh = async () => {
  const { default: pg } = await import(process.env.PG_TEST_MODULE ?? 'pg'), pool = new pg.Pool({ connectionString: url, max: 5 });
  await pool.query(`DROP TABLE IF EXISTS ledger_moves, ledger_gone, ledger_money, ledger_debts CASCADE; ${TABLES}`);
  return pool;
};
const H = { by: 'ana', cause: 'test' }, P = { debtor: 'client 1', creditor: 'shop' }, COP = 'COP';

test('with a database: a payment is spent on the oldest debt, the rest stays in favour and pays the next debt alone', { skip: !url }, async () => {
  const pool = await fresh();
  try {
    await turn(pool, async (db) => {
      const a = await owe(db, { ...P, ...H, kind: 'plan', of: '2027-01', cents: 100n, currency: COP, due: '2027-01-10' }), b = await owe(db, { ...P, ...H, kind: 'plan', of: '2027-02', cents: 100n, currency: COP, due: '2027-02-10' });
      assert.deepEqual(await owe(db, { ...P, ...H, kind: 'plan', of: '2027-01', cents: 100n, currency: COP }), { id: a.id, made: false }); // asked twice, one debt
      await assert.rejects(owe(db, { ...P, ...H, kind: 'plan', of: '2027-01', cents: 90n, currency: COP }), /amend/);
      const paid = await take(db, { ...P, ...H, cents: 250n, currency: COP, evidence: 'bank x 1' });
      assert.deepEqual(paid.applied, [{ debt: a.id, cents: 100n }, { debt: b.id, cents: 100n }]); assert.equal(paid.favour, 50n);
      assert.equal((await take(db, { ...P, ...H, cents: 250n, currency: COP, evidence: 'bank x 1' })).again, true); // the same notice twice is one payment
      await assert.rejects(take(db, { ...P, ...H, cents: 251n, currency: COP, evidence: 'bank x 1' }), /another amount/);
      await assert.rejects(take(db, { ...P, ...H, cents: 10n, currency: COP, evidence: ' ' }), /evidence/);
      await assert.rejects(take(db, { ...P, by: '', cause: 'x', cents: 10n, currency: COP, evidence: 'e' }), /who made it/);
      const c = await owe(db, { ...P, ...H, kind: 'plan', of: '2027-03', cents: 80n, currency: COP }); // what was in favour pays it without anybody remembering
      assert.equal((await one(db, c.id)).owed, 30n); assert.equal(await settled(db, a.id), true); assert.equal(await settled(db, c.id), false);
      const acc = await account(db, P); assert.equal(acc.owed, 30n); assert.equal(acc.favour, 0n); assert.equal(acc.paid, 250n);
      assert.deepEqual(await sound(db), []);
    });
  } finally { await pool.end(); }
});

test('with a database: never more goes back than came in, what it paid is owed again, and the same return twice is once', { skip: !url }, async () => {
  const pool = await fresh();
  try {
    await turn(pool, async (db) => {
      const a = await owe(db, { ...P, ...H, kind: 'booking', of: '88', cents: 300n, currency: COP }), p = await take(db, { ...P, ...H, cents: 300n, currency: COP, evidence: 'bank x 2' });
      assert.equal(await settled(db, a.id), true);
      await assert.rejects(back(db, { money: p.money, cents: 301n, evidence: 'bank x 2 returned', ...H }), /is left to go back/);
      assert.deepEqual(await back(db, { money: p.money, cents: 100n, evidence: 'bank x 2 returned', ...H }), { back: 100n, again: false, money: p.money });
      assert.deepEqual(await back(db, { money: p.money, cents: 100n, evidence: 'bank x 2 returned', ...H }), { back: 0n, again: true, money: p.money });
      assert.equal((await one(db, a.id)).owed, 100n); assert.equal(await settled(db, a.id), false); // a part came back: it is not paid any more
      await assert.rejects(back(db, { money: p.money, cents: 201n, evidence: 'second', ...H }), /is left to go back/);
      assert.equal((await back(db, { money: p.money, evidence: 'the rest', ...H })).back, 200n);
      assert.equal((await one(db, a.id)).owed, 300n);
      const r = await receipt(db, p.money); assert.equal(r.back, 300n); assert.deepEqual(r.on, []);
      assert.deepEqual(await collected(db, { creditor: 'shop' }), { in: 300n, back: 300n, net: 0n, onDebts: 0n, favour: 0n, held: 0n, aside: 0n, owed: 300n });
      assert.deepEqual(await sound(db), []);
    });
  } finally { await pool.end(); }
});

test('with a database: money of one creditor never pays the debt of another, and money with no debtor waits aside until it is placed', { skip: !url }, async () => {
  const pool = await fresh();
  try {
    await turn(pool, async (db) => {
      const shop = await owe(db, { ...P, ...H, kind: 'plan', of: '1', cents: 100n, currency: COP }), sale = await owe(db, { debtor: 'client 1', creditor: 'partner 5', ...H, kind: 'sale', of: '1', cents: 500n, currency: COP });
      await take(db, { debtor: 'client 1', creditor: 'partner 5', ...H, cents: 700n, currency: COP, evidence: 'bank y 1' });
      assert.equal((await one(db, shop.id)).owed, 100n); assert.equal((await one(db, sale.id)).owed, 0n);
      assert.equal((await account(db, { debtor: 'client 1', creditor: 'partner 5' })).favour, 200n); assert.equal((await account(db, P)).favour, 0n);
      const lost = await take(db, { debtor: '', creditor: 'shop', ...H, cents: 60n, currency: COP, evidence: 'bank y 2' });
      assert.equal(lost.aside, 60n); assert.equal((await collected(db, { creditor: 'shop' })).aside, 60n); assert.equal((await one(db, shop.id)).owed, 100n);
      const put = await place(db, { money: lost.money, debtor: 'client 1', ...H });
      assert.deepEqual(put.applied, [{ debt: shop.id, cents: 60n }]);
      assert.deepEqual(await collected(db, { creditor: 'shop' }), { in: 60n, back: 0n, net: 60n, onDebts: 60n, favour: 0n, held: 0n, aside: 0n, owed: 40n });
      assert.deepEqual(await sound(db), []);
    });
  } finally { await pool.end(); }
});

test('with a database: a debt that is taken away or changed leaves what was paid in favour, and nothing written is changed by hand', { skip: !url }, async () => {
  const pool = await fresh();
  try {
    await turn(pool, async (db) => {
      const a = await owe(db, { ...P, ...H, kind: 'extra', of: '7', cents: 100n, currency: COP }); await take(db, { ...P, ...H, cents: 100n, currency: COP, evidence: 'hand 1' });
      await gone(db, { debt: a.id, ...H }); assert.equal((await account(db, P)).favour, 100n); assert.equal((await one(db, a.id)).owed, 0n);
      const b = await owe(db, { ...P, ...H, kind: 'plan', of: '9', cents: 150n, currency: COP }); assert.equal((await one(db, b.id)).owed, 50n);
      const c = await amend(db, { debt: b.id, cents: 120n, ...H }); assert.notEqual(c.id, b.id); assert.equal((await one(db, c.id)).owed, 20n); assert.equal((await debts(db, { ...P, open: true })).length, 1);
      assert.deepEqual(await sound(db), []);
    });
    for (const sql of ["UPDATE ledger_money SET cents = 1", 'DELETE FROM ledger_moves', "UPDATE ledger_debts SET cents = 1", "INSERT INTO ledger_money (debtor, creditor, cents, currency, evidence, by, cause) VALUES ('a', 'b', 5, 'COP', 'made up', 'x', 'y')", "INSERT INTO ledger_moves (money, place, cents, by, cause) VALUES (1, 'favour', 5, 'x', 'y')"]) {
      await assert.rejects(pool.query(sql), /ledger/, sql);
    }
    await assert.rejects(turn(pool, (db) => db.query('DELETE FROM ledger_gone')), /ledger/); // inside a turn too, after the ledger wrote in it
    await assert.rejects(turn(pool, async (db) => { await owe(db, { ...P, ...H, kind: 'x', of: '1', cents: 5n, currency: COP }); await db.query("INSERT INTO ledger_moves (money, place, cents, by, cause) VALUES (1, 'favour', 5, 'x', 'y')"); }), /only by the functions/);
  } finally { await pool.end(); }
});

test('with a database: whatever is done, in any order, every cent that came in is somewhere and the ledger adds up', { skip: !url }, async () => {
  const pool = await fresh(); let seed = 20270101; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  try {
    const who = ['client 1', 'client 2', 'client 3'], to = ['shop', 'partner 5'], moneys = []; let n = 0, refused = 0;
    for (let i = 0; i < 400; i++) {
      const pair = { debtor: who[rnd(3)], creditor: to[rnd(2)] }, op = rnd(10);
      await turn(pool, async (db) => {
        try {
          if (op < 3) await owe(db, { ...pair, ...H, kind: 'k', of: String(++n), cents: BigInt(1 + rnd(500)), currency: COP });
          else if (op < 6) moneys.push((await take(db, { ...(rnd(8) ? pair : { ...pair, debtor: '' }), ...H, cents: BigInt(1 + rnd(700)), currency: COP, evidence: `e${rnd(3) ? ++n : n}` })).money);
          else if (op < 8 && moneys.length) await back(db, { money: moneys[rnd(moneys.length)], ...(rnd(2) ? { cents: BigInt(1 + rnd(300)) } : {}), evidence: `b${++n}`, ...H });
          else if (op === 8) { const open = await debts(db, { ...pair, open: rnd(2) === 0 }); if (open.length) { const d = open[rnd(open.length)]; if (!d.gone) await [() => gone(db, { debt: d.id, ...H }), () => gone(db, { debt: d.id, keep: true, ...H }), () => amend(db, { debt: d.id, cents: BigInt(1 + rnd(500)), ...H }), async () => { const all = await debts(db, { ...pair, open: true }); if (all.length) await use(db, { ...pair, ...H, to: [all[rnd(all.length)].id], ...(rnd(2) ? { cents: BigInt(1 + rnd(200)) } : {}) }); }][rnd(4)](); } }
          else if (moneys.length) await place(db, { money: moneys[rnd(moneys.length)], debtor: who[rnd(3)], ...H });
        } catch (e) { if (!/is left to go back|nothing of that payment|another amount|another debtor/.test(e.message)) throw e; refused++; return new Response(null, { status: 409 }); }
        return null;
      });
    }
    await turn(pool, async (db) => {
      assert.deepEqual(await sound(db), []);
      for (const creditor of to) {
        const c = await collected(db, { creditor }); assert.equal(c.onDebts + c.favour + c.held + c.aside, c.net, creditor); assert.equal(c.in - c.back, c.net);
        let owed = 0n, favour = 0n, paid = 0n, held = 0n; for (const debtor of who) { const a = await account(db, { debtor, creditor }); owed += a.owed; favour += a.favour; paid += a.paid; held += a.held; const th = new Map(); for (const d of a.debts) if (!d.gone) th.set(d.of, (th.get(d.of) ?? 0n) + d.owed); for (const [of, o] of th) assert.equal((await thing(db, { debtor, creditor, of })).owed, o); for (const d of a.debts) assert.ok(d.owed >= 0n && d.paid >= 0n && d.paid <= d.cents); if (a.owed > 0n) assert.equal(a.favour, 0n, 'nobody owes and has money in favour at the same time'); }
        assert.equal(owed, c.owed); assert.equal(favour, c.favour); assert.equal(paid, c.onDebts); assert.equal(held, c.held);
        const ps = await payments(db, { creditor }); assert.equal(ps.reduce((a, p) => a + p.left, 0n), c.net); for (const p of ps) { assert.equal(p.on.reduce((a, o) => a + o.cents, 0n) + p.favour + p.held + p.aside, p.left); assert.equal(await left(db, p.money), p.left); }
        assert.equal((await aside(db, { creditor })).reduce((a, p) => a + p.aside, 0n), c.aside);
      }
    });
    assert.ok(refused > 0 && refused < 200, `refused ${refused}`);
  } finally { await pool.end(); }
});

test('with a database: who paid and how, the payments of one thing, what one person took in cash, and what waits aside, all from the ledger', { skip: !url }, async () => {
  const pool = await fresh();
  try {
    await turn(pool, async (db) => {
      const rent = await owe(db, { ...P, ...H, kind: 'rent', of: 'rental 7', cents: 300n, currency: COP }), dep = await owe(db, { ...P, ...H, kind: 'deposit', of: 'rental 7', cents: 400n, currency: COP }), other = await owe(db, { ...P, ...H, kind: 'rent', of: 'rental 8', cents: 90n, currency: COP, due: '2031-01-01' });
      const a = await take(db, { ...P, by: 'yuliana', cause: 'caja', cents: 300n, currency: COP, evidence: 'hand 1', means: 'cash', payer: 'the brother', to: [rent.id] });
      const b = await take(db, { ...P, by: 'fabian', cause: 'en la obra', cents: 450n, currency: COP, evidence: 'hand 2', means: 'cash', to: [dep.id] });
      await take(db, { ...P, by: 'bank', cause: 'aviso', cents: 40n, currency: COP, evidence: 'bank 3', means: 'transfer', to: [other.id] });
      const lost = await take(db, { debtor: '', creditor: 'shop', by: 'bank', cause: 'aviso', cents: 70n, currency: COP, evidence: 'bank 4', means: 'transfer', payer: 'J. PEREZ' });
      const t7 = await thing(db, { ...P, of: 'rental 7' }); assert.deepEqual([t7.cents, t7.paid, t7.owed], [700n, 700n, 0n]); assert.deepEqual(t7.kinds.deposit, { cents: 400n, paid: 400n, owed: 0n });
      assert.equal((await thing(db, { of: 'rental 8' })).owed, 0n); // the 50 over of the second payment paid it alone
      assert.deepEqual((await payments(db, { ...P, of: 'rental 7' })).map((p) => [p.money, p.payer, p.means, p.by]), [[a.money, 'the brother', 'cash', 'yuliana'], [b.money, '', 'cash', 'fabian']]);
      assert.deepEqual((await payments(db, { creditor: 'shop', of: 'rental 7', kind: 'deposit' })).map((p) => p.money), [b.money]);
      assert.equal((await collected(db, { creditor: 'shop', by: 'fabian', means: 'cash' })).net, 450n); assert.equal((await collected(db, { creditor: 'shop', means: 'cash' })).net, 750n); assert.equal((await collected(db, { creditor: 'shop', by: 'fabian', means: 'transfer' })).net, 0n);
      assert.deepEqual((await aside(db, { creditor: 'shop' })).map((p) => [p.money, p.payer, p.aside]), [[lost.money, 'J. PEREZ', 70n]]);
      const put = await place(db, { money: lost.money, debtor: 'client 1', ...H }); assert.deepEqual(await aside(db, { creditor: 'shop' }), []);
      const r = await receipt(db, put.money); assert.equal(r.payer, 'J. PEREZ'); assert.equal(r.means, 'transfer'); assert.equal(r.from, lost.money); assert.equal(r.favour, 70n); assert.equal(await left(db, lost.money), 0n); assert.equal(await left(db, put.money), 70n);
      assert.deepEqual(await sound(db), []);
    });
  } finally { await pool.end(); }
});

test('with a database: a deposit is held and pays only what somebody says; a changed debt keeps its payment; a return finds the money where it is; one evidence is of one debtor', { skip: !url }, async () => {
  const pool = await fresh();
  try {
    await turn(pool, async (db) => {
      const dep = await owe(db, { ...P, ...H, kind: 'deposit', of: 'rental 1', cents: 400n, currency: COP }), m = await take(db, { ...P, ...H, cents: 400n, currency: COP, evidence: 'hand 1', to: [dep.id] });
      const next = await owe(db, { ...P, ...H, kind: 'rent', of: 'rental 2', cents: 300n, currency: COP, due: '2031-01-01' });
      await gone(db, { debt: dep.id, keep: true, ...H }); // the machine came back: the deposit is the client's again, and it pays nothing by itself
      let acc = await account(db, P); assert.deepEqual([acc.held, acc.favour, acc.owed], [400n, 0n, 300n]); assert.equal((await one(db, next.id)).paid, 0n);
      const damage = await owe(db, { ...P, ...H, kind: 'damage', of: 'rental 1', cents: 150n, currency: COP }); assert.equal((await one(db, damage.id)).paid, 0n); // nor a debt that is born later
      await assert.rejects(use(db, { ...P, ...H, to: [] }), /which debts/);
      assert.deepEqual(await use(db, { ...P, ...H, to: [damage.id] }), { applied: [{ debt: damage.id, cents: 150n }], held: 250n });
      await assert.rejects(back(db, { money: m.money, only: 'held', cents: 251n, evidence: 'hand 1 back', ...H }), /is left to go back/);
      assert.deepEqual(await back(db, { money: m.money, only: 'held', evidence: 'hand 1 back', ...H }), { back: 250n, again: false, money: m.money }); // what was not used, and the damage stays paid
      await assert.rejects(back(db, { money: m.money, only: 'held', evidence: 'hand 1 back again', ...H }), /nothing of that payment is held/);
      acc = await account(db, P); assert.deepEqual([acc.held, acc.favour, acc.owed, acc.paid], [0n, 0n, 300n, 150n]); assert.equal((await collected(db, { creditor: 'shop' })).held, 0n);
      assert.deepEqual(await sound(db), []);
    });
    await fresh().then((x) => x.end());
    await turn(pool, async (db) => {
      const a = await owe(db, { ...P, ...H, kind: 'rent', of: 'a', cents: 500n, currency: COP }), b = await owe(db, { ...P, ...H, kind: 'rent', of: 'b', cents: 500n, currency: COP });
      await take(db, { ...P, ...H, cents: 500n, currency: COP, evidence: 'e1', to: [a.id] });
      const n = await amend(db, { debt: a.id, cents: 300n, ...H }); // it was paid: the new one is paid, and only the 200 over go to the other debt
      assert.equal((await one(db, n.id)).paid, 300n); assert.equal((await one(db, b.id)).paid, 200n); assert.equal((await account(db, P)).favour, 0n);
      const up = await amend(db, { debt: n.id, cents: 450n, ...H }); assert.equal((await one(db, up.id)).paid, 300n); assert.equal((await one(db, b.id)).paid, 200n); // more is owed for it: nothing is taken from the other
      const lost = await take(db, { debtor: '', creditor: 'shop', ...H, cents: 90n, currency: COP, evidence: 'bank 9' }), put = await place(db, { money: lost.money, debtor: 'client 1', ...H });
      assert.equal((await take(db, { debtor: 'client 1', creditor: 'shop', ...H, cents: 90n, currency: COP, evidence: 'bank 9' })).again, true); // the bank repeats its notice after a person placed it
      await assert.rejects(take(db, { debtor: 'client 2', creditor: 'shop', ...H, cents: 90n, currency: COP, evidence: 'bank 9' }), /another debtor/);
      await assert.rejects(take(db, { debtor: 'client 2', creditor: 'shop', ...H, cents: 500n, currency: COP, evidence: 'e1' }), /another debtor/);
      assert.deepEqual(await back(db, { money: lost.money, evidence: 'bank 9 returned', ...H }), { back: 90n, again: false, money: put.money }); // the bank names the payment as it came in
      assert.deepEqual(await back(db, { money: lost.money, evidence: 'bank 9 returned', ...H }), { back: 0n, again: true, money: put.money });
      assert.deepEqual(await sound(db), []);
    });
    await assert.rejects(owe(pool, { ...P, ...H, kind: 'x', of: '1', cents: 5n, currency: COP }), /inside a turn/);
  } finally { await pool.end(); }
});

test('with a database: a table that repeats a payment or a debt with its amount is a second book, and a price or a number alone is not', { skip: !url }, async () => {
  const pool = await fresh();
  try {
    await pool.query('DROP TABLE IF EXISTS shop_rentals, shop_payments, shop_extras, shop_links CASCADE; CREATE TABLE shop_rentals (id serial PRIMARY KEY, rent_c bigint, qty integer); CREATE TABLE shop_payments (id serial PRIMARY KEY, rental_id integer, money text, cents bigint, evidence text); CREATE TABLE shop_extras (id serial PRIMARY KEY, debt text, cents bigint); CREATE TABLE shop_links (id serial PRIMARY KEY, rental_id integer, money bigint, debt_id bigint, note text)');
    await turn(pool, async (db) => {
      const d = await owe(db, { ...P, ...H, kind: 'rent', of: 'rental 1', cents: 300n, currency: COP }), m = await take(db, { ...P, ...H, cents: 300n, currency: COP, evidence: 'hand 1' });
      await db.query('INSERT INTO shop_rentals (rent_c, qty) VALUES (300, 1)'); await db.query('INSERT INTO shop_links (rental_id, money, debt_id, note) VALUES (1, $1, $2, $3)', [m.money, d.id, 'hand 1']);
      assert.deepEqual(await copies(db), []); // the price that the debt was born from, and the numbers of the ledger with no amount beside them
      await db.query('INSERT INTO shop_payments (rental_id, money, cents, evidence) VALUES (1, $1, 300, $2)', [m.money, 'hand 1']); await db.query('INSERT INTO shop_extras (debt, cents) VALUES ($1, 300)', [d.id]);
      const bad = await copies(db); assert.equal(bad.length, 3, bad.join('; ')); assert.ok(bad.some((b) => /shop_payments.*\(evidence, cents\)/.test(b)) && bad.some((b) => /shop_payments.*\(money, cents\)/.test(b)) && bad.some((b) => /shop_extras.*a debt/.test(b)), bad.join('; '));
    });
  } finally { await pool.query('DROP TABLE IF EXISTS shop_rentals, shop_payments, shop_extras, shop_links CASCADE'); await pool.end(); }
});
