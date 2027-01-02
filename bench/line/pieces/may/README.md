# Who may

> **Not in the kit.** It was put in one kit (E96): no builder called it, and of the six looks of who may that were lost there it would have given none. What failed were screens and refusals that nobody wrote, and the builders went on with the lists of roles of `entry/`. It is kept for the record and is not given to builders as it is.

An address checks that the caller is a cashier and then changes the row whose number came in the call, whoever it belongs to. A list reads everybody's rows and takes some out in a loop, and the day a new kind of row is added nobody writes the loop. Somebody stopped being a guest in March and still sees the bills, because the end of a tie was written in three places with three rules. A notice goes to people who cannot open what it speaks of. In one application, people who looked for such things found twenty-five, and in its code 48 refusals were written by hand, each address deciding alone.

Here it is said once. **The rules are data, in one file of yours, and every address, list and message asks the same rule.**

`TABLES` goes with the rest of the tables. Everything receives `db` and goes inside a turn (`turns/`). A person is the text that `entry/` gives for whoever is calling.

```ts
// lib/rules.ts: the only place where it is said who may what
import type { Rules } from '@/may/may';
export const RULES: Rules = {
  'see bill':       { as: ['manager'], tied: ['holder', 'guest'], by: 'account' }, // by what they are, or by what ties them to the account of the row
  'pay bill':       { as: ['cashier'], tied: ['holder'], by: 'account' },
  'approve return': { as: ['manager'], notBy: 'asked_by' },                        // whoever asked for it does not approve it
};

// in an address
return once(pool, { req, who: me, body }, async (db) => {
  const bill = (await db.query('SELECT * FROM bills WHERE id = $1', [body.bill])).rows[0];
  const no = await must(db, RULES, me, 'pay bill', bill ?? {}); if (no) return no;   // 403, and it says nothing of whether the bill exists
  if (!bill) return problem(404, 'No existe.');
  ...
});
```

- **The row that is asked about is the one read from the database in this turn**, never what the caller sent. A number in an address proves nothing: `must` looks at the field of the row that the rule names (`by`), and a person tied to one account is not tied to another.
- **An action with no rule is refused and throws**, so that it is seen the first time it is tried. Nobody may until somebody wrote who.
- `may(...)` answers yes or no, for what a screen shows or hides. What the screen hides the server refuses too: the server is the one that is asked.
- A refusal stays written (`may_refused`), although the turn writes nothing else.

## What a person is, and what ties them to a thing

Both are ties, each with a first day and perhaps a last one:

```ts
await tie(db, { person: id, kind: 'manager', by: me });                                   // what they are in the business
await tie(db, { person: id, kind: 'guest', of: account.id, until: '2027-12-31', by: me });  // tied to one thing, until a day
await untie(db, { id: tieId, by: me });                                                    // it ends today, everywhere at once
```

After its last day a tie gives nothing: not in an address, not in a list, not in a message. There is one rule for when it ends and it is here. A person may have several ties of different kinds, to several things; each gives what the rules say and nothing more, and having the largest one is not needed for the smaller ones to count. `ties(db, person)` gives those of today, for the screens that show somebody what they are.

The sample data ties people with `tie`; twice makes one. If "today" is a day of the business and not of the server, pass `{ on: dayIn(zone) }` (`interface/figures.ts`) as the last value.

## A list

```ts
const t = await theirs(db, RULES, me, 'see bill');   // { all, of }: everything, or only the accounts that they are tied to
const { rows } = await db.query(`SELECT * FROM bills b WHERE ${only(t, 'b.account', 1)} ORDER BY b.id`, [t.of]);
```

The database gives only their rows. Never read everybody's rows and take some out afterwards.

## Who is told

```ts
for (const person of await audience(db, RULES, 'see bill', bill)) await tell(person, ...);
```

`audience` is everybody who may do that to that row today, by the same rule that opens it. A message about something goes to those who may see it and to nobody else.

## What is yours

What the kinds are, what each gives and on which kind of row; what is hidden even from whoever is in charge; who may not approve what; when a tie ends. Write it in the rules, from the order, before the first address. What is secret by its kind (a salary, a complaint about somebody) is a rule too: do not leave it to a tick box on a screen.
