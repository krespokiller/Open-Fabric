# Doubts about the norm

Points that the norm does not decide, or where two sentences pull in different directions. Each has the reading that the suite took. "Not tested" means that no case depends on the point.

| # | Section | Doubt | What the suite does |
| --- | --- | --- | --- |
| 1 | 8.3, 9.23 | A View has a `ref` parameter that names a record out of reach or missing, and `find` uses it: `unknown_ref` (step 5) or `not_found` (the part)? | Only the status 404 is compared, never the code |
| 2 | 3.2 | "Nests deeper than 32": is the object of the body itself level 1? | Not tested at 32 and 33, only bodies that are clearly deeper or shallower |
| 3 | 1.3, 2 | `POST /health`: `no_method` or `no_route`? | Not tested |
| 4 | 3.1 | A duration `0min`: "without zeros on the left" could forbid it; the schema accepts it in a sheet | Not tested |
| 5 | 9.13 | A stretch against sense when no unit is free: `bad_stretch` or `no_unit` first? | Tested only with a free unit |
| 6 | 5.1 | "At most 2 levels of `if` inside one another": two in all, or two inside a first one? | Two in all must be accepted and four in all refused; three is not tested |
| 7 | 5.2, 9.11 | A `tally` in the `where` of a Tally: 5.2 says that a name out of its place is `bad_name`, 9.11 says `cycle` | `cycle`, because it is the sentence about exactly this case |
| 8 | 7 | `error` written in a Window or a Tally limit: does it change only the status, or also the reason and so the code? | Only the status. The text says "gives the status of that word", and only for a Guard "the reason that `error` names" |
| 9 | 9.23 | A query parameter that is not declared, in a View with `unknown: refuse` | `bad_input`, as for the body of an Action. Not tested |
| 10 | 8.4 | `busy` is a legal answer to calls at the same moment on a slow machine | The runner sends a call that got 503 again, up to three times: "nothing changed" |
| 11 | 1.4 | `too_large`: may the engine answer and close before it has read the whole body? | The runner tries again if the connection breaks before the answer arrives, up to six times |
| 12 | 9.24 | A person with no record (`admin`) calls `for` and a rule of the action needs a person | The sheets avoid it: nothing in the action needs one |
| 13 | 9.6 | A `timed` `at` of type `day`: the norm speaks of an instant | Not tested |
| 14 | 9.19 | With `on_conflict: skip`: does the reason `bad_stretch` or `no_value` of an Interval skip the record, or only `no_room`? | Tested only with `no_room` |
| 15 | `check.py` | It does not know the names of Calendars inside `next_open` and `open_days`, and reports them as unknown | A fault of the script, not of the norm. The suite checks its sheets with the schema and with its own reading of the grammar |

## Version 1.1

| # | Section | Doubt | What the suite does |
| --- | --- | --- | --- |
| 16 | 5.2, 9.23 | `$when` inside a `$list` of plain items: 5.2 offers `row` ("the record at that place") and `item`, but a plain item is not a record. Is `row` the item, the parent, or not allowed? | Only `item` is used there |
| 17 | 9.3, 9.23 | "A path that goes through a hidden `ref`: the mask is that of the last field of the path." 9.3 is shorter about it | Taken as written in 9.23: the value is shown if its last field is not hidden, and the records on the way are in reach |
| 18 | 9.23 | Do the records inside a `$of` that is given as `null` because it is hidden count for the 10 000? The engine must keep them for a repeat (9.5) | Not tested |
| 19 | 9.22 | `lock_clock: call`, and the call is answered by `as_is` with a time at or after the end of the lock. Is that "right and its call is accepted", so that the lock is gone also for earlier times? `code_matches` "counts no try" | Not tested. The second program does not end the lock |
| 20 | 9.22, 9.4 | `now` near the end of the year 2999 with a time zone to the east: `today` would be in the year 3000. Is that `overflow`? | Not tested in such a time zone |
| 21 | 9.1 | The maker is worked out at step 10 and the limit of 1000 counts those of Follow-ons too: does a call that passes 1000 only at step 13 get `too_many` before or after a `bad_record` of another Follow-on? | No case depends on it |
| 22 | 9.21 | `add_items` without `each`: is the name of the list looked up in the target type (`bad_name`) before `bad_pair`? | No case depends on it |
| 23 | 9.23 | A View whose `ref` parameter is out of reach is doubt 1 again, now with `$records` in its shape | Only the status 404 is compared |
