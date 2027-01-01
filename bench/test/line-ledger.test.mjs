// The ledger of the line (line/pieces/ledger/ledger.ts): what is typed, parts of an amount, and, with a database, that the money adds up whatever is done to it.
// The tests with a database need PG_TEST_URL and the package pg (PG_TEST_MODULE says where).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { account, amend, back, collected, debts, gone, one, owe, place, receipt, settled, share, sound, TABLES, take, typed } from '../line/pieces/ledger/ledger.ts';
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
      assert.deepEqual(await back(db, { money: p.money, cents: 100n, evidence: 'bank x 2 returned', ...H }), { back: 100n, again: false });
      assert.deepEqual(await back(db, { money: p.money, cents: 100n, evidence: 'bank x 2 returned', ...H }), { back: 0n, again: true });
      assert.equal((await one(db, a.id)).owed, 100n); assert.equal(await settled(db, a.id), false); // a part came back: it is not paid any more
      await assert.rejects(back(db, { money: p.money, cents: 201n, evidence: 'second', ...H }), /is left to go back/);
      assert.equal((await back(db, { money: p.money, evidence: 'the rest', ...H })).back, 200n);
      assert.equal((await one(db, a.id)).owed, 300n);
      const r = await receipt(db, p.money); assert.equal(r.back, 300n); assert.deepEqual(r.on, []);
      assert.deepEqual(await collected(db, { creditor: 'shop' }), { in: 300n, back: 300n, net: 0n, onDebts: 0n, favour: 0n, aside: 0n, owed: 300n });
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
      assert.deepEqual(await collected(db, { creditor: 'shop' }), { in: 60n, back: 0n, net: 60n, onDebts: 60n, favour: 0n, aside: 0n, owed: 40n });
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
          else if (op === 8) { const open = await debts(db, { ...pair, open: rnd(2) === 0 }); if (open.length) { const d = open[rnd(open.length)]; if (!d.gone) await (rnd(2) ? gone(db, { debt: d.id, ...H }) : amend(db, { debt: d.id, cents: BigInt(1 + rnd(500)), ...H })); } }
          else if (moneys.length) await place(db, { money: moneys[rnd(moneys.length)], debtor: who[rnd(3)], ...H });
        } catch (e) { if (!/is left to go back|nothing of that payment|another amount/.test(e.message)) throw e; refused++; return new Response(null, { status: 409 }); }
        return null;
      });
    }
    await turn(pool, async (db) => {
      assert.deepEqual(await sound(db), []);
      for (const creditor of to) {
        const c = await collected(db, { creditor }); assert.equal(c.onDebts + c.favour + c.aside, c.net, creditor); assert.equal(c.in - c.back, c.net);
        let owed = 0n, favour = 0n, paid = 0n; for (const debtor of who) { const a = await account(db, { debtor, creditor }); owed += a.owed; favour += a.favour; paid += a.paid; for (const d of a.debts) assert.ok(d.owed >= 0n && d.paid >= 0n && d.paid <= d.cents); if (a.owed > 0n) assert.equal(a.favour, 0n, 'nobody owes and has money in favour at the same time'); }
        assert.equal(owed, c.owed); assert.equal(favour, c.favour); assert.equal(paid, c.onDebts);
      }
    });
    assert.ok(refused > 0 && refused < 200, `refused ${refused}`);
  } finally { await pool.end(); }
});
