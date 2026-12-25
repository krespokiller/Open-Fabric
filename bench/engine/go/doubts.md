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
15. A path that goes through a hidden reference shows its last field, if that is not hidden and all records on the way are in reach. Version 1.1 says that this was so in 1.0; the first form of this engine gave `null`.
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

31. A claim of a Stock on a list without `quantity` claims one for each item. The norm gives the default 1 only for one reference, and no load code for a list without it.

## Transport

41. A malformed head is `bad_request` in the place of "length and decoding of path and query": after the test clock, before the route. A body with malformed chunks is `bad_request` in the place of its size. A length of more digits than a computer has is still a length: `too_large`, after route and method.
42. The norm gives no limit for headers. All together over 64 KB, or more than 2 048 lines, are `bad_request`. Of a head over 128 KB only that much is read, so a test clock behind it is not seen.
43. HTTP has two answers that the norm does not know: 417 for an unknown `Expect`, which is ignored here, and 501 for an unknown transfer encoding, which is `bad_request`. So is another version than HTTP/1.x (505).
44. The path of a whole address (`GET http://host/path`) is what follows the host; the host is not compared with anything. `*` and `host:port` are no paths: `bad_request`.
45. An answer to `HEAD` has status and headers and no body, as HTTP wants.
46. "The request does not arrive whole within 10 seconds" is counted from its first byte. If the body is not needed (`no_route`), the library still waits for a small one before it sends the answer. If a request came while the call before it on the same connection was worked on, the time for its body begins when its own turn comes: until then the engine has not read it.
47. `actor.header` can be `Host`, `Expect`, `Trailer`, `Content-Length` or `Transfer-Encoding` by the schema. These belong to the transport: a key in them is not seen (`no_key`).
48. The size of a body comes before the actor (§8.1), but a body over 16 KB is kept only for a caller who may use the route at that moment. The engine looks at his key early for this; the refusal still comes in its turn, after the timed moves. If exactly such a move gives him the right, his call gets `busy` and he has to send it again.
49. "The connection is closed" is said only for a request that comes too slowly. A connection for which the engine waits is also closed when all 1 000 are taken and a new one comes.

## Version 1.1

32. A field of an item that is the `level` of a Stock can be given by `make_items`, but not by `add_items` (`not_writable`): the parent is not created there.
33. In `$when` of a plain item inside `$list`, `row` is the item, like `item`: "the record at that place" is where the paths begin.
34. A list of values without `as_items` that has the name of a writable field is `bad_type`, also if `set` writes that field.
35. The 10 000 records also count what a repeat key keeps behind a `$of` that is `null` for the caller: it is worked out and stored, since he may see it later.
36. `id` and `created` of the items are `null` at step 10 only in sheets of version 1.1. Version 1.0 did not speak about it, and there they stay as they were.
37. `at_least` of a list reads `input`; a list that a Follow-on fills after a move without an action has none, so such a check is `bad_name`.
38. `$records` with `max` over a filter that cannot be said in SQL still counts only what it gives, not what it had to read.
39. `repeats: refuse` with `by` compares the cleaned keys, before anybody knows whether they name a record; so `repeated_value` goes before `unknown_ref`.
40. "In one call at most 1000 items": a refused call that gets a place in a Waiting list, and each later try, count from 0.

## The public half of the gauge

All its cases pass. A case about `quantity` on a list claim changed the reading in 31.
