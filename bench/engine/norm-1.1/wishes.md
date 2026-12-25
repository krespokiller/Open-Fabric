# Wishes

Things that machines.md does not have and that norm.md therefore leaves out, also in version 1.1. None of them is allowed in a sheet.

1. Rate table: a filter on rows that are records, so that the office can retire a price without a new `valid_from`.
2. Calendar: weekly hours kept as data for each record (`per` gives only exceptions for each one; the week is common).
3. Waiting list: an action to leave the list, and the place number of the person in it.
4. Waiting list: an offer that also holds the place against other actions, not only against the `for` action.
5. Input: nested objects in the body (`{"customer": {"name": …}}`); only lists of flat items exist, so some existing APIs cannot be copied exactly.
6. Shapes: constants in an answer, answers without body (204), times with the local offset.
7. Refusals: the name of the wrong field in `bad_input`.
8. Ids that cannot be guessed (UUID) in place of whole numbers.
9. A type for a time of day, and a function that makes an instant from a day and a time of day.
10. List with `items_type`: an action of its own that adds or removes an item after the parent exists. (1.1) In part this comes with `add_items`: an action whose Follow-on reaches its own target can add an item with values of the input. Removing one stays impossible.
11. Series: split one amount among the subjects (today it is split among the periods of each subject; shares are done with a Calculation).
12. Unit assignment: protect one pool that two record types share.
13. Actor: a new key for a person who lost theirs, or a key that ends.
14. Receivable: keep as credit what is over in a payment that names its charge.
15. Load: accept a changed sheet on existing data when only texts, codes or limits changed; today any difference stops the start.
16. Repeat key: tell apart callers without a key; today they share one space of keys.

Seen while writing version 1.1, and left out of it too:

17. `$records`: use of the parameters of the View in its filter, a page, and the number of records that `max` cut off.
18. List of values as a parameter of a View (`?tag=a&tag=b`).
19. Makers (`make_items`) in a Series, and in actions with mode `change`.
20. A path that goes through a hidden reference is `null` as a whole; today the author hides each field, as in version 1.0.
