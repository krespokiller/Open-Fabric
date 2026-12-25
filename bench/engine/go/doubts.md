# Doubts about the norm

What the norm does not say, or says in two ways, and the reading taken.

## Loading

1. `if(c, 'a', 'b')` has the type text, so it does not fit a `choice` (`bad_type`), although each literal alone would.
2. `outer` exists only in filters over rows (`rows.where` of Visibility, `pool.where`, `each.where`, `for_each.where`, `where` of a View) and in live fields. Elsewhere: `bad_name`.
3. `while` of a Unique key, and `amount` and `capacity` of an Interval, cannot use `now`, `today` or `actor`: PostgreSQL keeps their result, which would grow old.
4. An impossible date in `valid_from` is `sheet_shape`; in a literal of a type it is `bad_type`.
5. In a list with `items_type`, the input that is taken over leaves out every field that the engine writes, not only `copy` and the parent.
6. A Calendar with `per` needs exceptions with `of`, and the other way round (`bad_pair`).
7. A live field with `required`, `default` or limits is `bad_pair`: nothing is stored that could obey them.
8. A `graduated` Rate table without exactly one band key, or that does not give a number, is `bad_pair`.
9. `wire` on a parameter of the path is `bad_pair`: the path already has the name.
10. Two elements of one Follow-on that move or set the same field are `bad_pair`.
11. A target of the wrong type in Assignment, Code or Lifecycle is `bad_name`.
12. A Rate table that reads itself is `cycle`.
13. The checks run in stages, and the faults of later stages are not printed while an earlier one has faults. The code of each printed fault is right, but the list may be incomplete.

## Values and expressions

14. A field of type `duration` can hold minutes or hours, which cannot be added to a `day`. A literal is refused at the start; a value found at run time is `overflow`.
15. A path through a reference that the caller may not see gives `null` in an answer. Rules of the sheet see the true value.
16. A day used as input clock whose first instant is before 1970 is `overflow`.
17. A timed `at` that overflows never comes due; it does not refuse the call.

## Calls

18. A malformed query is ignored for actions, which have no query. Its length still counts.
19. The same name twice in a query is `bad_input`, also for a name that the View does not know.
20. A value with `by` in the path that cannot be a value of that field names no record: `not_found` or `unknown_ref`, not `bad_input`.
21. A `list` of the input that is `required` and missing is `bad_input`.

## Mechanisms

22. `into` of an Assignment that is `required` has no `NOT NULL` in the table, because the unit is chosen after the row is written. The engine checks it.
23. §9.12 wants the exclusion constraint of an Interval "not deferred". Here it is deferred to the end of the transaction, so that the engine can answer with `no_room` and its keys and not with an error of PostgreSQL. No other call sees the difference.
24. The amount of a Series that is `null` or negative is worked out at step 10 but refused at step 12, after the Guards; also if no period is left.
25. `too_many` counts the periods that remain after `past: skip`.
26. A Follow-on that only moves to the state that the record has already writes nothing.
27. `give` uses the present `now`, which is the input clock if the call has one.
28. A new place in a Waiting list leaves a line in the history, with the entry as target.
29. An offer made to the caller himself does not count as an offer to others when his own call is checked.
30. An actor type that is also the `items_type` of a list: its records would get no key, because the answer has no place for it. The norm does not speak about it.

## The public half of the gauge

Two of its 281 cases fail, and the norm is followed:

- `process-and-clock/clock-wrong-mode` wants `sheet_env` for a wrong `ENGINE_TEST_CLOCK`, but the case has no `env`, so the engine gets a legal one and starts. With a wrong value it does exit with 2 and `sheet_env` (`TestEnvironment`).
- `rate-table/value-may-be-null` fails only after the case above, which leaves a schema in the database that all refused sheets share. Alone it passes (`--only rate-table/value-may-be-null`).
