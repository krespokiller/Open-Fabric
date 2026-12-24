# The machines of the engine

24 mechanisms. The engine implements each one once. A business is an **order sheet**: a file that lists record types, actions and views, and fills in the parameters below. The sheet holds no code. The engine checks the whole sheet when it loads and refuses to start if a name, a type or a reference in it does not exist.

## 0. Common ground

### 0.1 Values

`int`, `money` (whole cents, `bigint`), `decimal` (exact, `numeric`, never floating point), `bool`, `text`, `choice` (one of a fixed list), `choices` (a set of them), `day`, `time` (an instant), `month`, `duration`, `ref(Type)`, `list(...)` of small items. Any of them can be `null` if the field says so.

The sheet has one `timezone` (IANA name). Every conversion from `time` to `day`, `month`, weekday or time of day uses it. Durations in minutes and hours are exact; days, weeks, months and years move the local date and keep the local time. If a month has no such day, the result is its last day.

Literals: `30min`, `48h`, `14d`, `2w`, `1mo`, `1y`, `'text'`, `123`, `0.15`, `true`, `null`.

### 0.2 The expression language

Some parameters accept an expression. This is the whole language.

**It can read**

| Name | What it is |
| --- | --- |
| `input.f` | A field of the body or of the query string |
| `rec.f` | The target record as it was before the action |
| `new.f` | The target record as the action leaves it, before it is stored |
| `row.f` | The candidate record, only inside a filter (`where`) |
| `outer.f` | Only in the filter of a Tally that is used inside another filter or in a `live` field: the record for which the Tally is asked |
| `item.f` | An item of a list, only inside a list check of a Record or a `lines` step |
| `actor.id`, `actor.role` | The caller. For the back office key, `actor.id` is `'admin'` |
| `now`, `today` | The clock of the action (see Action, `clock`), read once per call |
| `tally.T`, `rate.R`, `calc.C` | The result of a named Tally, Rate table or Calculation |
| `balance.B(x)`, `account.A(x)` | The numbers exposed by a Balance or a Receivable of the record `x` |

A dot can follow a reference, at most 3 references in a row: `rec.car.customer.name`.

**Operators and fixed functions**

- `=  !=  <  <=  >  >=`, `x in ('a','b')`, `x is null`, `x is not null`
- `and  or  not`
- `+  -  *`, and `/` only by a literal that is not zero. Results are exact
- `if(cond, a, b)`, `coalesce(a, b, ...)`, `min(a, b, ...)`, `max(a, b, ...)`
- sets: `has_any(s1, s2)`, `has_all(s1, s2)`, `size(s)`
- time: `day(t)`, `month(t)`, `year(t)`, `weekday(t)`, `start_of('week'|'month'|'year', t)`, `minutes(n)`, `hours(n)`, `days(n)`, `months(n)`, `elapsed(a, b, unit, 'up'|'down')` (whole number of `unit` from `a` to `b`, never below 0), `next_open(calendar, t)`, `open_days(calendar, a, b)`

`<  <=  >  >=` on a `choice` compare its rank. A comparison with `null` is false, except `!=`, which is true when exactly one side is `null`; arithmetic with `null` gives `null`. An expression has at most 12 operators and at most 2 nested `if`. The type of every expression is checked when the sheet loads.

**It cannot express**: loops or recursion; functions or variables defined in the sheet; a walk over the items of a list; a condition on other records unless a Tally with a fixed filter gives it; a comparison of every pair of records; text patterns, joining or cutting text; division by a field; a choice of the best combination among several records; a call to another system; the effect of something in the same call that comes later in the order of section 0.3.

A **filter** (`where`) is an expression over `row`. It may use the numbers of a Balance or a Receivable and a Tally, but the filter of a Tally may not use another Tally, so nothing nests more than one level.

`roles` and `when` can be added to any entry of any mechanism: the entry applies only to those roles and only if the expression is true. Without them it always applies.

### 0.3 One call, one transaction, one order

Every write call runs these steps in this order. **The first step that fails wins**, and inside a step the entry written first in the sheet wins. The caller gets one error.

| Step | What happens | Error |
| --- | --- | --- |
| 1 | Actor: the key is known | 401 |
| 2 | Action: the role may call it | 403 |
| 3 | Repeat key: a known key answers now | first answer, or 409 |
| 4 | Record: shape, types, ranges, list checks of the input, after normalising | 400 |
| 5 | Visibility: the target and every record named in the input exist for this caller | 404 |
| 6 | Lifecycle: due timed moves are applied; then a declared `as_is` repeat answers now | 200, nothing changes |
| 7 | Action `clock` order, then Lifecycle: the move is allowed from this state and for this role | 409, 403 |
| 8 | Time window and Calendar checks | 409 |
| 9 | Secret code check | 409 |
| 10 | Tally values, Rate tables, Calculations and Derived fields are worked out, in the order of the sheet | |
| 11 | Guards | the one in the guard |
| 12 | Writes: record, Interval booking, Unit assignment, Stock, Balance, Receivable, Series | 409 |
| 13 | Follow-ons, in the order of the sheet, each with its own writes | 409 |
| 14 | Unique keys and Tally limits are checked on the result | 409 |
| 15 | Waiting list promotions; the repeat key stores the answer; commit; Visibility masks the answer | |

- Any error undoes everything. The only exception is the count of wrong tries of a Secret code, which is kept.
- A write call is one PostgreSQL transaction at `SERIALIZABLE` level. PostgreSQL guarantees that the result is the same as if the calls had come one after another, so every Guard, Tally and Calculation is safe when many calls arrive at once. On a serialization failure or a deadlock the engine runs the whole call again, with a pause, for up to 5 seconds, and then answers 503 with nothing changed. The engine also queues calls on the same target, stock line, pool or account before it opens the transaction; that is only for speed.
- Where a constraint can say the same thing (unique, exclusion, check), the engine also creates it. The table in each mechanism says when.
- A read call first applies the timed moves that are due, in a small transaction of its own, and then is one `SERIALIZABLE READ ONLY` transaction, so all the numbers in one answer belong to the same moment.

---

## 1. Record

**Does.** Keeps one type of thing with typed fields. Creates the table. Checks and cleans each value that enters.

| Parameter | Type | Values |
| --- | --- | --- |
| `name` | name | |
| `fields[].type` | a type of 0.1 | |
| `fields[].required`, `default` | bool, literal | |
| `fields[].min`, `max` | number, day or duration | both included |
| `fields[].length` | min and max | for `text` |
| `fields[].clean` | list | `trim`, `upper`, `lower`, `no_spaces`, `digits_only`, applied in that order |
| `fields[].options` | list of words | for `choice` and `choices`; their order is their rank when sorted |
| `fields[].number` | `{per: [fields], start: int}` | engine-given number, consecutive and without gaps inside `per` |
| list: `items_type` | record type | optional: the items are records of that type, with their own id and a reference to the parent, and other records can refer to them |
| list: `min_items`, `max_items` | int | |
| list: `unique_by` | item field | |
| list: `total` | `{field, equals \| min \| max}` | the sum of a field over the items |
| list: `at_least` | `{where: expr over item, n: int, when: expr}` | |
| list: `copy` | item fields | read from the referenced record and frozen when the list is stored |

**Guarantees.** `CHECK`, `NOT NULL` and foreign keys in PostgreSQL for everything on one row. List checks are made in the transaction that stores the list. `number` has no gaps because it is taken in the same transaction. Records are never deleted; they change state.

**Does not.** Compare with other records (Unique key, Tally). Check text patterns such as a tax number or an email domain. Store files.

```yaml
Building.flats: {type: list, min_items: 1, total: {field: share, equals: 1000}}
```

## 2. Actor

**Does.** Says who the caller is. Each person or device is a record of a type marked as actor, with a role and a random key given once when it is created. The back office uses one key from the environment.

| Parameter | Type | Values |
| --- | --- | --- |
| `type` | record type | |
| `role` | literal or `choice` field | |
| `admin_key` | name of an environment variable | |
| `blocked_when` | expression over `row` | optional; such a caller gets 401 |

**Guarantees.** Keys have 256 random bits; only their hash is stored, in a unique index. The key is returned only by the call that creates the actor.

**Does not.** Passwords, sessions, single sign-on, key rotation by the user, groups of roles.

```yaml
actor: {type: Person, role: field role, options: [owner, tenant], admin_key: ADMIN_KEY}
```

## 3. Visibility

**Does.** Says which rows of a type each role reaches, and which fields it gets as `null`. A row that is out of reach does not exist for that caller: it is missing from every list and answers 404 in every action.

| Parameter | Type | Values |
| --- | --- | --- |
| `type` | record type | |
| `rows[]` | `{role, where: filter}` | several entries for one role are joined with `or`; no entry means no row |
| `hide[]` | `{field, roles, when: expr over row}` | the field is `null` for those roles while `when` is true |

**Guarantees.** Rows: PostgreSQL row security (`FORCE ROW LEVEL SECURITY`), with the actor set for the transaction, so a forgotten filter in a query cannot leak a row. Tallies, stock and limits run under an internal role that sees all rows, because they have to count what the caller cannot see. Fields: one single function builds every answer, also the answers of write calls and repeated ones, and masks at the time of the answer.

**Does not.** Decide which actions a role can call (Action). Show a changed value instead of `null`, except that a whole row can be hidden.

```yaml
Parcel: {rows: [{role: neighbour, where: "row.neighbour_id = actor.id and row.left_at is not null"}],
         hide: [{field: code, roles: [courier, admin]}]}
```

## 4. Action

**Does.** One write endpoint. It names the target, the input and the order of the effects, and it is the frame of the transaction of 0.3.

| Parameter | Type | Values |
| --- | --- | --- |
| `route` | method and path | |
| `roles` | list | |
| `target` | `{type, mode}` | `create`; `change`; `replace` (whole record found by a key, created if missing); `upsert` (as `replace`, but only the sent fields change) |
| `key` | list of fields | for `replace` and `upsert`; it must be a Unique key |
| `reach` | `visible` or `any` | `any` skips the row filter of Visibility for the target, not the masks of the answer |
| `input` | fields as in Record | unknown fields: `ignore` or `refuse` |
| `set` | field to expression | plain copies of the input need no entry |
| `clock` | `server` or `{input: field, in_order: bool}` | with an input field, `now` and `today` are that value in the whole call; `in_order` refuses a value earlier than the last one accepted for the same target, equal is accepted |
| `status` | 200 or 201 | |

**Guarantees.** All or nothing. Two calls on the same target go one after the other. Every accepted action leaves one line in a history table: actor, action, time, input.

**Does not.** Call other systems, send messages, run later, or answer half done.

```yaml
cast_ballot: {route: "POST /votes/{id}/ballots", roles: [owner],
              target: {type: Ballot, mode: replace}, key: [vote_id, person_id],
              input: {choice: {type: choice, options: ["yes", "no"]}}}
```

## 5. Repeat key

**Does.** Makes a repeated call harmless. The caller sends a key in a header; the first accepted answer is stored under (caller, action, key).

| Parameter | Type | Values |
| --- | --- | --- |
| `actions` | list | |
| `header` | text | `Idempotency-Key` |
| `required` | bool | |
| `scope` | `action` or `all` | whether the same key in two actions is the same call |
| `on_difference` | `refuse` or `first_answer` | what happens when the key is known and the body or the path is different |
| `keep` | duration or `forever` | |

**Guarantees.** Unique index on (caller, scope, key). Two equal calls at the same moment: one works, the other waits and gets the stored answer and status code. Bodies are compared as JSON values, not as text. A refused call stores nothing, so it can be tried again with the same key.

**Does not.** Recognise a repeated call without a key (use `as_is` in Lifecycle, or a Unique key).

```yaml
repeat_key: {actions: [create_booking], header: Idempotency-Key, on_difference: first_answer, keep: forever}
```

## 6. Lifecycle

**Does.** Gives a record a state and the only moves between states.

| Parameter | Type | Values |
| --- | --- | --- |
| `type`, `field` | record type, field name | |
| `states`, `initial` | list, one of them | in `from`, `none` means that the record does not exist yet (modes `replace` and `upsert`) |
| `moves[]` | `{action, from: [states], to: state, roles, when}` | `to` can be equal to `from`; an action without a move from the current state is refused |
| `moves[].max_times` | int | how many times this move can be made on one record |
| `moves[].as_is` | expression | if true, the call answers 200 with the record as it is, before any other check of the state, the time or the guards |
| `timed[]` | `{from: [states], at: time expression over row, to: state}` | the move happens by itself at that exact moment |

**Guarantees.** The state changes only here. States without moves are final. A timed move is applied before anything else reads the record: every call and every view first applies the moves that are due, in order of their time, with `now` equal to that time; nobody ever sees a state that is out of date. Follow-ons, Stock, Interval booking and Unit assignment react to a timed move as to any other.

**Does not.** Parallel states in one field (use two Lifecycles). Undo a move by going back in history. Timed moves use the clock of the server, so do not combine them with an `input` clock.

```yaml
Payment.status: {states: [recorded, cancelled], initial: recorded,
  moves: [{action: cancel_payment, from: [recorded], to: cancelled, as_is: "rec.status = 'cancelled'"}]}
```

## 7. Guard

**Does.** Refuses an action when one condition is not true.

| Parameter | Type | Values |
| --- | --- | --- |
| `actions` | list | |
| `require` | expression that gives `bool` | |
| `error` | choice | `invalid` 400, `forbidden` 403, `not_found` 404, `conflict` 409 |
| `message` | text | |

**Guarantees.** It reads the same state that the action changes (0.3). It can read `calc` and `new`, so it can compare what was sent with what results.

**Does not.** Change anything, or see the effect of steps 12 to 15. If the condition is a number of records, use a Tally limit; if it is a date, use a Time window.

```yaml
guard: {actions: [order_meal], require: "not has_any(input.dish.allergens, input.child.allergens)", error: conflict}
```

## 8. Time window

**Does.** Checks that a day or a time lies between two limits, inside a calendar, or on a grid.

| Parameter | Type | Values |
| --- | --- | --- |
| `actions` | list | |
| `value` | day or time expression | often `input.x`, `now` or `today` |
| `from`, `to` | expression | each optional; if it gives `null`, that side is not checked |
| `from_included`, `to_included` | bool | `true` by default |
| `calendar` | name | the value must fall in an open moment |
| `whole_until` | time expression | the whole stretch from `value` to this must be open without a break |
| `step` | duration | the local time of day of `value` is a multiple of it |
| `error` | as in Guard | |

**Guarantees.** All limits of one call use the same `now`. Limits in days compare local days, limits in time compare instants.

**Does not.** Keep a place in time (Interval booking). Change the value (Derived field).

```yaml
window: {actions: [create_vote], value: input.closes_at, from: now, from_included: false, to: "now + 30d"}
```

## 9. Calendar

**Does.** Says when the business, or a part of it, is open. It is data read by Time window, Derived field, Series, Rate table and Calculation.

| Parameter | Type | Values |
| --- | --- | --- |
| `name` | name | |
| `week` | weekday to list of `[open, close)` | no entry means closed all day; `close` can be after midnight |
| `exceptions` | record type with `day`, `open`, `close` | edited with normal actions; it wins over `week` |
| `per` | record type | optional: one calendar for each record (each room, each employee) |

**Guarantees.** The opening moment is open, the closing moment is closed. `next_open(c, t)` gives `t` if it is open; if its day has no opening at all, the same time on the next day that has one; otherwise the next opening moment.

**Does not.** Know public holidays by itself: somebody enters them. It does not change bookings that already exist when it changes.

```yaml
calendar: {name: doors, week: {mon-sun: ["06:00-23:00"]}}
```

## 10. Unique key

**Does.** Refuses a second record with the same values in some fields.

| Parameter | Type | Values |
| --- | --- | --- |
| `type`, `fields` | record type, list | compared after `clean` |
| `while` | expression over fields of the row itself | only records that satisfy it count |

**Guarantees.** A unique index of PostgreSQL, partial when there is `while`. It holds for any number of calls at once. A `null` in one of the fields counts as different from everything.

**Does not.** Allow two or more (Tally limit), or compare stretches of time (Interval booking).

```yaml
unique: {type: Budget, fields: [building_id, year]}
```

## 11. Tally

**Does.** One named number, or one named record, taken from the records of one type that pass a filter. With `limit` it also refuses the action that would break it.

| Parameter | Type | Values |
| --- | --- | --- |
| `name`, `over`, `where` | name, record type, filter | |
| `fn` | choice | `count`, `count_distinct`, `sum`, `min`, `max`, `first`, `last` |
| `field` | field | the one counted or added; not for `count` |
| `order` | fields | for `first` and `last`, which give the record itself or nothing |
| `limit` | `{max \| min: number expression, actions, error}` | |

Without a match: `count` and `sum` give 0, the others `null`.

**Guarantees.** Read before the writes of the call (step 10) when an expression uses it, and after them (step 14) for the `limit`. So a limit of 5 accepts the fifth and refuses the sixth, and a change to a record that already counted does not count twice. It includes rows that the caller cannot see. Exact when many calls arrive at once.

**Does not.** Compare records with each other, find runs (such as "three in a row"), or read another Tally.

```yaml
tally: {name: children_of_family, over: Child, where: "row.family_id = actor.id", fn: count,
        limit: {max: 6, actions: [create_child], error: conflict}}
```

## 12. Interval booking

**Does.** Keeps a resource for a stretch of time, without going over its capacity at any moment.

| Parameter | Type | Values |
| --- | --- | --- |
| `type` | record type of the booking | |
| `resource` | field of type `ref` | |
| `from`, `to` | time or day fields | half open `[from, to)`; `to` can be `null`, which means until further notice |
| `amount` | int expression | 1 by default (places, units, people) |
| `capacity` | int expression over the resource | 1 by default |
| `before`, `after` | duration | time to prepare or to clean, also kept |
| `counts_in` | list of states | |

**Guarantees.** With `capacity` and `amount` equal to 1, an exclusion constraint of PostgreSQL (`EXCLUDE USING gist`, with `=` on the resource and `&&` on the range, `WHERE` the state counts). Otherwise the engine adds up all the overlapping bookings and checks the highest moment, in the same serializable transaction. One booking can end when the next one starts. A type can have several entries, for example one for the room and one for the customer.

**Does not.** Choose the resource (Unit assignment), look for the next free time, or move bookings to make room.

```yaml
interval: {type: Appointment, resource: vet_id, from: start, to: end, counts_in: [booked, done, missed]}
```

## 13. Unit assignment

**Does.** Chooses one free unit of a pool and keeps it for the record.

| Parameter | Type | Values |
| --- | --- | --- |
| `type`, `into` | record type, field of type `ref` | |
| `pool` | `{type, where: filter}` | the units that would do |
| `order` | list of fields of the unit, `asc` or `desc` | the first free unit in this order is taken; a `choice` field sorts by its rank |
| `keep` | `{states: [...]}` or `{states, from, to}` | while in those states; with `from` and `to`, only for that stretch of time |
| `actions` | list | when it is chosen |
| `none_free` | `refuse` or `leave_null` | |

**Guarantees.** A unit has at most one keeper: partial unique index, or the exclusion constraint when there is a stretch of time. If the first one is taken by another call at the same moment, the call runs again and takes the next.

**Does not.** Join several units, move records that already have one, or plan ahead for the best use of the pool.

```yaml
assign: {type: Parcel, into: door_id, actions: [announce], none_free: refuse, keep: {states: [announced, waiting]},
         pool: {type: Door, where: "row.locker_id = input.locker_id and row.size >= input.size"},
         order: [size asc, number asc]}
```

## 14. Stock

**Does.** Keeps a level for each item, never below zero, and ties what leaves to the state of a record.

| Parameter | Type | Values |
| --- | --- | --- |
| `level` | int field of the item type | what can still be taken |
| `claims[]` | `{type, states, items: list or ref, quantity}` | in those states the record claims those items; in any other state it claims nothing |
| `add` | `{action, item, quantity}` | deliveries and corrections; a negative quantity is allowed only if `can_reduce: true` |

After each change of a record, the engine compares what it claimed before with what it claims now, and moves only the difference.

**Guarantees.** `CHECK (level >= 0)`. If one item is short, the whole call is refused and nothing moves. Item rows are locked in order of id. However a record leaves a state (action, timed move, follow-on), what it claimed goes back.

**Does not.** Several warehouses for one item (make one item for each), batches with an expiry date, average cost, automatic purchase orders.

```yaml
stock: {level: Part.stock, claims: [{type: Job, states: [approved], items: rec.estimate.parts, quantity: item.quantity},
                                   {type: Job, states: [finished, handed_back], items: rec.work.parts, quantity: item.quantity}]}
```

## 15. Balance

**Does.** An amount that a person, a card or any other record has with the business, as a book of signed entries. For prepaid money, deposits, points and passes with a number of uses.

| Parameter | Type | Values |
| --- | --- | --- |
| `name`, `of` | name, record type | |
| `unit` | `money` or `count` | |
| `opening` | int expression over the holder | 0 by default |
| `entries[]` | `{on: action or move, holder: expr, amount: expr, floor: int or null, roles, when}` | negative takes, positive gives; `floor` is the lowest balance that this entry can leave, included; `null` means no limit |
| `expires` | time expression for each positive entry | optional; what remains of that entry stops counting then, and the entry that expires first is used first |

It exposes `balance.B(x)`.

**Guarantees.** Entries are never changed or deleted: a refund is a new entry. The balance is the sum of the entries and can be proved at any time. The floor is checked under a lock on the holder, so many calls at once cannot pass it. A positive entry is never refused by a floor. An entry of 0 writes nothing.

**Does not.** Say which charge a payment covers (Receivable), charge interest, convert between units, or move real money.

```yaml
balance: {name: money, of: Person, unit: money, opening: "if(row.role = 'courier', 500, 0)",
          entries: [{on: announce, holder: actor.id, amount: "0 - calc.price", floor: -2000}]}
```

## 16. Receivable

**Does.** What somebody owes: charges with an amount and a due day, payments, and which payment covers which charge.

| Parameter | Type | Values |
| --- | --- | --- |
| `name`, `of` | name, record type that owes | |
| `charges[]` | `{on: action, move or Series, amount: calc, due: day expression, kind: choice, lines, when, roles}` | |
| `payments` | `{on: action, amount, date, counts_while: expr over the payment}` | |
| `apply` | `named` or `oldest_first` | `named`: the payment says the charge |
| `order` | fields of the charge | for `oldest_first`; `due, kind, creation` by default |
| `excess` | `refuse` or `credit` | what is left when nothing is owed |

It exposes for the debtor `owed` (due and not covered), `total_open` (not covered, due or not), `credit`, `open_due_count` (due charges not fully covered); and for each charge `paid`, `left` and `status` (`open` or `paid`).

**Guarantees.** Whole cents. A charge and its lines never change after they are created. With `oldest_first` the cover is worked out on each read from the charges that are due and the payments that count, in the given order; so a cancelled or late payment, or a new charge, gives the same result as if everything had been typed in order. Credit covers a charge at the moment it becomes due. A charge of 0 is `paid` from the start. With `named`, `CHECK (paid <= amount)`.

**Does not.** Interest or fines by itself (they are new charges, made by an action), disputes, taxes by region, collection by card.

```yaml
receivable: {name: fees, of: Flat, apply: oldest_first, order: [month, kind, created], excess: credit,
             payments: {on: record_payment, amount: input.amount_minor, date: input.date, counts_while: "row.status = 'recorded'"}}
```

## 17. Calculation

**Does.** Works out one amount with a fixed list of steps, each applied to the result so far, with exact numbers, and rounded only where the sheet says.

| Step | Effect |
| --- | --- |
| `start: expr` | the first amount |
| `add: expr` | adds; negative subtracts |
| `lines: {items, quantity, unit_price: [expr, ...]}` | adds quantity x price for each item of a list, or for one reference; the first price that is not `null` is used. `prior(list, item.ref).field` reads the same item in another list of the record |
| `time: {from, to, unit, round: up \| down, rate: expr}` | adds the number of units of time x rate; `length: minutes` can take the place of `from` and `to` |
| `each_day: {from, to, rate: Rate table}` | adds the rate of each day from `from` until the day before `to` |
| `percent: expr` | `+21` adds 21%, `-10` takes 10% off |
| `times: a/b` | multiplies by a literal fraction |
| `at_least`, `at_most: expr` | lower and upper limit |
| `round: half_up \| half_even \| up \| down` | to whole cents, or to a multiple with `to: int` |

Every step accepts `when`. A Calculation can read the ones written before it.

**Guarantees.** `numeric` and integers, never floating point. The last step is always a `round`; without it the sheet does not load. It writes nothing: who keeps the result is a Derived field, a Balance or a Receivable, so the same amount cannot be worked out in two different ways.

**Does not.** Steps that depend on the previous item of a list, discounts that choose the best mix of items, currency exchange.

```yaml
calc: {name: price, steps: [{start: input.dish.price_minor}, {percent: "0 - input.child.family.discount_percent"},
                            {times: 1/2, when: "tally.family_meals_that_day >= 2"}, {round: half_up}]}
```

## 18. Rate table

**Does.** Gives a value for one or more keys: a price for a size, a percentage for the notice given, a loan time for a kind of member.

| Parameter | Type | Values |
| --- | --- | --- |
| `name`, `gives` | name, type of the value | |
| `keys[]` | `{read: expr, match: exact \| band}` | a band row holds `from` (included) and `to` (not included, `null` is no end); at most 4 keys |
| `rows` | literal rows, or a record type that the office edits | with an optional `valid_from` day |
| `mode` | `pick` or `graduated` | `graduated`, for one band key: each part of the quantity is paid at the rate of its own band |
| `missing` | `refuse` or a value | |

**Guarantees.** Rows that overlap are refused when they are written (exclusion constraint if they are records). So at most one row matches.

**Does not.** Interpolate between rows. Remember the value: use a Derived field to keep it.

```yaml
rate: {name: parcel_price, gives: money, keys: [{read: input.size, match: exact}],
       rows: {small: 125, medium: 225, large: 375}, missing: refuse}
```

## 19. Series

**Does.** Creates one record or one charge for each period, for one subject or for each of several, and can split an amount among them.

| Parameter | Type | Values |
| --- | --- | --- |
| `on` | action | |
| `for_each` | record type and filter | optional: each flat, each member |
| `every` | `{unit: day \| week \| month \| year, n: int, weekdays: [...]}` | |
| `first`, `count` or `until` | day expression, int or day expression | at most 1000 records for each call |
| `creates` | record type, or a charge of a Receivable | with fields as expressions; `period` is the day where the period starts |
| `amount` | `same: calc`, or `split: calc` | `split` gives every part the same whole cents, rounded down |
| `leftover_to` | `first` or `last` | the cents left over from a `split` |
| `past` | `keep` or `skip` | periods that started before today |
| `on_conflict` | `refuse_all` or `skip` | when one record breaks a limit, a Calendar or an Interval booking |

**Guarantees.** All are created in the transaction of the action. The parts of a `split` add up to exactly the amount. Unique index on (origin, subject, period), so a period is never created twice.

**Does not.** Go on without end: a new call, or the next year, makes the next records. Change the ones already created if the origin changes.

```yaml
series: {on: create_budget, for_each: {type: Flat, where: "row.building_id = new.building_id"}, every: {unit: month, n: 1},
         first: "start_of('year', input.year)", count: 12, creates: fees.charge,
         amount: {split: calc.flat_year}, leftover_to: last, past: keep}
```

## 20. Derived field

**Does.** A field that nobody types: a date, a number, a copy or a result.

| Parameter | Type | Values |
| --- | --- | --- |
| `field` | field of a Record | |
| `value` | expression, `calc.C`, `rate.R` or `tally.T.f` | |
| `worked_out` | `live`, or `on: [actions or moves]` | `live`: worked out on each read, never stored. `on`: worked out in that action, stored and frozen until one of those actions runs again |

**Guarantees.** The callers cannot write it. A stored value never changes because a price, a person or a rule changed later. Several fields are worked out in the order of the sheet, and one can read the ones before.

**Does not.** Refresh a stored value by itself when its sources change (use `live`).

```yaml
derived: {field: Parcel.free_until, value: "next_open(not_sundays, now + 72h)", worked_out: {on: [leave]}}
```

## 21. Follow-on

**Does.** When something happens to one record, changes or creates others in the same transaction.

| Parameter | Type | Values |
| --- | --- | --- |
| `after` | action, move or timed move | with `when` |
| `each` | `{type, where: filter}` | the records it reaches; `rec` and `new` are the record that started it |
| `do[]` | list | `move: state`; `set: {field: expr}`; `create: {type, fields}`; `entry` of a Balance; `charge` of a Receivable |

**Guarantees.** All or nothing with the action. Records are treated in order of id. If one of them breaks a constraint, everything is refused. It does not apply Guards, Time windows or roles, because the engine does it and not a caller. Claims of Stock, kept units and bookings follow the new state.

**Does not.** Start another Follow-on. Wait, or run at another time (a timed move does that).

```yaml
follow_on: {after: change_flat, when: "rec.tenant_id is not null and new.tenant_id != rec.tenant_id",
            each: {type: Repair, where: "row.flat_id = rec.id and row.person_id = rec.tenant_id and row.status = 'asked'"},
            do: [{move: cancelled}]}
```

## 22. Secret code

**Does.** Makes a random code for a record, checks it later, and locks after several wrong tries.

| Parameter | Type | Values |
| --- | --- | --- |
| `field`, `make_on` | field, actions | |
| `length`, `alphabet` | int, `digits` or `letters_digits` | zeros on the left are kept |
| `valid_while` | expression over `rec` | outside it, the code is given as `null` in every answer |
| `check` | `{action, input}` | |
| `max_wrong`, `in_a_row` | int, bool | |
| `lock` | duration | counted from the last wrong try; when it ends the count starts from zero |

It exposes `code_matches`, a `bool` that `as_is` can use.

**Guarantees.** Codes come from a secure random source. The count of wrong tries is stored even though the call is refused, and tries at the same moment are all counted. While it is locked, the right code is refused too, and tries do not count. A right code sets the count to zero.

**Does not.** Send the code to anybody. Stop somebody who tries many different records.

```yaml
code: {field: Parcel.code, make_on: [leave], length: 6, alphabet: digits, valid_while: "rec.status = 'waiting'",
       check: {action: pickup, input: code}, max_wrong: 3, in_a_row: true, lock: 30min}
```

## 23. View

**Does.** One read endpoint: a record, a list, totals, or an object with several of them.

| Parameter | Type | Values |
| --- | --- | --- |
| `route`, `roles`, `params` | as in Action | a parameter that is not sent does not filter |
| `parts[]` | name to `one`, `list` or `total` | |
| list: `over`, `where` | record type, filter | |
| list: `latest_per` | `{by: [fields], order: [fields]}` | keeps only the last of each group, before `where` |
| list: `sort` | list of fields with `asc` or `desc` | text sorts by the language of the sheet, without looking at capitals; a `choice` by its rank; `created` is the order of creation. The order of creation always breaks the last tie |
| list: `fields` | name to field or reference | read as they are now; a value of the past has to be a stored Derived field |
| total | `{over, where, fn, field}` | as in Tally |
| `page` | int or none | |

**Guarantees.** Only the rows of Visibility. All parts belong to the same moment. The order is always complete, so two equal calls give the same order.

**Does not.** Group into a number of rows not known before (make one record for each group), draw charts, export files, search in free text.

```yaml
view: {route: "GET /kitchen/{day}", roles: [cook, admin], parts: {meals: {over: Meal,
       where: "row.day = input.day and row.status in ('ordered','served')", sort: [child.class asc, child.name asc],
       fields: {meal_id: id, child_name: child.name, allergens: child.allergens}}}}
```

## 24. Waiting list

**Does.** Keeps people in order for something that is full, and gives the place to the next one when it is free.

| Parameter | Type | Values |
| --- | --- | --- |
| `for` | an Action that failed for a Tally limit, Stock, Interval booking or Unit assignment | |
| `group` | expression | what they wait for (the class, the dish, the day) |
| `order` | list of fields | order of arrival by default |
| `max_length` | int or none | |
| `give` | `at_once` or `offer: duration` | `at_once` runs the Action for the first one; `offer` keeps the place for them until they accept or the time ends |
| `if_refused` | `skip` or `stop` | when the Action is refused for another reason |

**Guarantees.** The place goes to the next one in the same transaction that frees it, so nobody can take it in between. One entry for each person and group (unique index). The Action runs with all its checks, as if that person had called it at that moment.

**Does not.** Tell the person. Give a place to a group that needs more places than are free: with `skip` it goes to the next one.

None of the businesses studied for this list has a rule of this kind, so this example is invented and the mechanism is not proved by a real case:

```yaml
waiting: {for: join_class, group: input.class_id, order: [created], max_length: 10, give: at_once, if_refused: skip}
```

---

## What the whole engine does not do

- Send mail, messages or files, take card payments, or call any other system.
- Read free text, pictures or patterns.
- Look for the best plan: shifts, routes, tables joined for a group, prices by demand.
- Move or repair existing records when the order sheet changes: that is a migration, done by a person.
- Rules that need the order inside a list of facts ("three in a row", "the longest run"), except the wrong tries of a Secret code.
- Rules that talk about the past state of another record, unless a Derived field stored it at that time.

A rule that needs one of these is not an order. If it is a pure function of values the engine already has, it needs a slot (a small function without access to the database); if not, it is out.
