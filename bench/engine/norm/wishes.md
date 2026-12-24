# Wishes

Things that machines.md does not have and that norm.md therefore leaves out. None of them is allowed in a sheet.

1. Rate table: a filter on rows that are records, so that the office can retire a price without a new `valid_from`.
2. Calendar: weekly hours kept as data for each record (`per` gives only exceptions for each one; the week is common).
3. Waiting list: an action to leave the list, and the place number of the person in it.
4. Waiting list: an offer that also holds the place against other actions, not only against the `for` action.
5. Input: nested objects in the body (`{"customer": {"name": …}}`); only lists of flat items exist, so some existing APIs cannot be copied exactly.
6. Shapes: constants in an answer, answers without body (204), times with the local offset.
7. Refusals: the name of the wrong field in `bad_input`.
8. Ids that cannot be guessed (UUID) in place of whole numbers.
9. A type for a time of day, and a function that makes an instant from a day and a time of day.
10. List with `items_type`: add or remove an item after the parent exists.
11. Series: split one amount among the subjects (today it is split among the periods of each subject; shares are done with a Calculation).
12. Unit assignment: protect one pool that two record types share.
13. Actor: a new key for a person who lost theirs, or a key that ends.
14. Receivable: keep as credit what is over in a payment that names its charge.
15. Load: accept a changed sheet on existing data when only texts, codes or limits changed; today any difference stops the start.
16. Repeat key: tell apart callers without a key; today they share one space of keys.
