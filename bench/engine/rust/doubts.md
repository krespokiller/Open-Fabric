# Doubts about the norm

Each entry: what is not said or contradicts itself, the reading that this engine takes, and why.

## A public case that no honest engine can pass

**`process-and-clock/clock-wrong-mode`.** It expects exit code 2 for a wrong `ENGINE_TEST_CLOCK`, but the case has no `env`: sheet and environment are the same as those of cases that must start. The norm (§1.1) is followed: with `ENGINE_TEST_CLOCK=yes` this engine prints `sheet_env` and ends with 2 (tested in `tests/process.rs`). In the same run the next case that expects a refused sheet can fail too, because the runner uses one database for all of them and this one has touched it. Alone, that case passes.

## Requests

- **§1.4, §8.1: which refusal wins when the query is malformed and the call is an Action.** Actions ignore the query. A `%zz` in it is still `bad_request`, because step 0 decodes the target before it looks for the route.
- **HTTP that cannot be parsed** (a wrong `Content-Length`, for example) is in no table. The HTTP library answers 400 without a body.
- **An idle connection** is closed 10 seconds after its last answer: the limit for a request to arrive is also counted for the next request.
- **`POST /health`** is `no_method`: the path exists with another method.
- **The same name twice in a query** is `bad_input` for every name, also for one that no parameter has.
- **A sheet without `public`** in any role and without a key sent: `no_key`.
- **A parameter of a View used as `find.id` of a `one`** that names nothing in reach: `not_found`, as for the target of an Action (§9.4), and not `unknown_ref`.

## Load

- **`wire`** on a parameter of the path gives `bad_pair`; `wire` of a View parameter is its name in the query.
- **A valid pattern with an impossible date** (`valid_from: 2027-02-30`) is `sheet_shape`.
- **A wrong unit, direction or weekday as a text literal** (`elapsed(…, 'days', 'up')`) is `bad_type`.
- **`if(c, 'a', 'b')` of two literals** fits a choice field that has both words.
- **`5.0` in an expression** is a whole number.
- **`actor.id`, `actor.role` in a sheet without `actor`** are legal: `null`, and a choice of `admin` and `public`.
- **`calendars.per`** needs `exceptions` with `of` (`bad_pair`).
- **Two Stocks on one level, two Secret codes on one field**: `duplicate_name`.
- **An Assignment whose action is about another type**: `bad_name`.
- **`copy` of a list** needs exactly the same writable item fields on both sides.
- **`account.A(x)` without a part** (`.due`, …) is `bad_expression`.
- **A `default` outside its own `min` and `max`** is not a load error; it is refused when it is used.
- **Fields of `number.per`** as input of `change`, `replace` or `upsert`, when they are not in `find`: `not_writable`, or the number would lose its meaning.
- **A type that has itself as `items_type`**: `bad_pair`.
- **`at_least` of an item rule that reads `input`** is checked only when the input is.
- **A fault and its consequence.** An entry with a fault gives no source for the field that it writes. `missing_field` is therefore printed only when it is the only kind of fault of the third group.

## Calls

- **Adding a duration of a field in minutes or hours to a `day`** cannot be seen at load. The result is `null`.
- **`too_many` of a Series** is counted after `past: skip` has left periods out.
- **After a `null` in a Calculation** the later steps are still worked out, so an overflow in them is still one.
- **`graduated` with a key of 0** gives 0, also when no row has these other keys.
- **An overflow in `at` of a timed move** means that the move is not due.
- **An `overpaid` check of `named` on a later STORE** counts all payments of the charge, whatever their date.
- **All claims of all Stocks come before all adds, and all charges before all payments**, when one event has several.
- **`no_value` and `bad_amount` of a Series** are refused at the step where records are created, after the Guards, although the values are known earlier.
- **The rules of a list that read a reference given by `by`** wait until step 5, where it is resolved.
- **A Follow-on `set` or `move` that changes nothing** is still a STORE: Derived fields and Tallies are worked out again.
- **A stock level given outside `min` and `max` of its field** by a claim or an add: `bad_record`.
- **A place entered in a waiting list** leaves a line in the history, with the type of its entry.
