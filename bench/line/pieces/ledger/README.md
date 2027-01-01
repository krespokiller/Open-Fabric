# The ledger

Somebody pays 280.000 and the server reads 280. A payment is returned by the bank and what it had bought stays firm. This month's charge is made and the 50.000 that the client had in favour stays where it was. The screen of the client says that they owe one thing and the screen of whoever is in charge says another. In one application that two lists put at 92 of 100, people who looked only at the money found sixty such things, and forty-one of them have one cause: each address kept its own account of the money, with its own sums.

Here the account is kept once. **Your tables do not hold money.** They hold what the business is (a client, a booking, an order) and the ledger holds what is owed for it, what came in, and where each cent of it is today. Every screen, message, report and rule that needs a figure asks the ledger.

`TABLES` goes with the rest of the tables. Everything here receives `db` and goes inside a turn (`turns/`). Amounts are whole numbers in the smallest unit of the currency (`bigint`), as in `provider/`.

```ts
import { account, back, owe, settled, take, typed } from '@/ledger/ledger';

// something is owed: who owes, to whom, what it is and of what
const due = await owe(db, { debtor: `client ${client.id}`, creditor: 'shop', kind: 'plan', of: '2027-01', cents: 35000000n, currency: 'COP', due: '2027-01-10', by: me.id, cause: 'Plan de enero' });

// money came in, and how it is known
const cents = typed(body.amount, 2); if (!cents) return problem(400, 'Escriba el valor, por ejemplo 280.000.');
const paid = await take(db, { debtor: `client ${client.id}`, creditor: 'shop', cents, currency: 'COP', evidence: `hand ${receiptNumber}`, by: me.id, cause: 'Pago en caja' });
// paid.applied says on which debts it went, paid.favour what is left in favour

// what the person sees, and what whoever is in charge sees: the same function
const mine = await account(db, { debtor: `client ${client.id}`, creditor: 'shop' }); // owed, favour, paid, debts, entries
```

## What you say, and what it does alone

- **Who owes and to whom**, in every debt and every payment, as two texts of yours. They are fixed when the entry is written. Money that came in for one creditor never pays what is owed to another: what a client owes to the shop and what they owe to a partner who sells through it are two accounts although the same person pays both. Decide the creditor by what is being paid, never by what the payer is today.
- **What makes two debts the same**: `kind` and `of`. The plan of January of one client is asked for by a person, by the first day of the month and by the sample data, and it is one debt. Asking again with another amount throws.
- **The order in which money is spent**, with `to: [debtId, ...]` in `take`. Without it, the oldest due date first. Whether interest goes before capital is a rule of the business: say it there.
- **Alone**: what is left of a payment stays in favour, and is spent on the next debt of that pair when it is born. Nobody has to remember it, and nobody owes while they have money in favour.

## Money counts with its evidence, and once

`take` asks for `evidence`: the notice of the bank (`bank ${provider} ${notice.id}`) or the receipt that a person of the business signs (`hand ${number}`). There is no payment "pending" in the ledger: what the bank has not confirmed is yours to show as waiting, and it is not money. The same evidence twice is one payment (`again: true`); the same evidence with another amount throws, and a person looks at it.

**What a payment buys is good while its debt is paid**: ask `settled(db, debt)`. Do not keep a mark of your own ("confirmed", "paid") that an address could set: when the bank takes the money back, `settled` is false again by itself, and what it had bought is not firm.

With `provider/`, the whole of a notice is:

```ts
await receive(pool, p, raw, async (query, notice) => {
  const db = { query }, d = (await query('SELECT debt, debtor FROM bookings WHERE reference = $1', [notice.reference])).rows[0];
  if (notice.state === 'received') await take(db, { debtor: d?.debtor ?? '', creditor: 'shop', cents: notice.inCents, currency: notice.currency, evidence: `bank ${p.name} ${notice.id}`, to: d ? [d.debt] : [], by: `bank ${p.name}`, cause: 'Aviso del banco' });
  if (notice.state === 'returned') { const y = (await query('SELECT id FROM ledger_money WHERE evidence = $1', [`bank ${p.name} ${notice.id}`])).rows[0]; if (!y) return 'a return of a payment that never came in'; await back(db, { money: y.id, cents: notice.inCents, evidence: `bank ${p.name} ${notice.id} returned`, by: `bank ${p.name}`, cause: 'Devuelto por el banco' }); }
});
```

- A notice **with less** than the debt pays a part, and the rest is still owed. **With more**, the rest is in favour. Nothing is refused for not being the exact amount.
- A notice **whose debtor is not known** comes in with `debtor: ''` and waits aside, whole. Whoever is in charge sees it (`collected(...).aside`) and says whose it is with `place`. It is never lost and never guessed.
- **A return** takes out what it says and no more than came in with that payment and has not gone back, whoever starts it: the bank, or a person at a screen. What it had paid is owed again.

## Nothing is changed

The database refuses any change or deletion in the tables of the ledger, and any entry that these functions did not write: a payment confirmed by the bank cannot be edited by hand. What was wrong is put right with another entry, and each entry says who (`by`, never empty, never taken from what the screen sends) and why (`cause`):

- `back`: money goes back.
- `gone`: a debt that should not be. What had been paid on it is in favour.
- `amend`: a debt with another amount or another day.
- `place`: money that was aside, or on the wrong debtor, is of this one.

The sample data is written with the same functions (`npm run seed` twice leaves one of each, by `kind`/`of` and by evidence). What happened before today goes with `at`.

## One number everywhere

| You need | Ask |
| --- | --- |
| What one owes to one, what they have in favour, every entry | `account(db, { debtor, creditor })` |
| The open debts of somebody, or of everybody with one creditor | `debts(db, { creditor, open: true })` |
| What a creditor collected, gave back, holds in favour and aside, and is owed | `collected(db, { creditor, from, to })` |
| What a receipt says | `receipt(db, money)` |
| Whether what was bought is paid | `settled(db, debt)` |

A total is never summed again in an address or on a screen. If a figure that you need is not here, add the function here, for everybody.

- **What a person types** goes through `typed(text, decimals, lang)`, which gives the smallest unit or `null`. `Number()` on a typed amount is a fault.
- **A part of an amount** (a rate, a share, a discount) is `share(cents, times, of)`, with whole numbers. Interest for days is `share(capital, rate * days, 100 * daysOfTheMonth)` counted once from the capital, not a sum of daily fractions.
- To show an amount, `interface/` (`<Money>`).

## It says whether it adds up

`sound(db)` gives what does not add up: a payment whose parts are not what came in, a debt with more paid than it is, money of one account on the debt of another. Put it in `npm run check`, which fails if it gives anything. The gate of the line asks the same of the database, by itself, after your data and your checks.
