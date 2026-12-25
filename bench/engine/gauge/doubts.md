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
