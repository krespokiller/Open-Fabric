# Doubts about the norm, and the reading that the sheets take

1. §9.21, `set` on the record reached: `rec` and `new` in its expression are the record that started the follow-on (first sentence); they become the record reached only in the STORE and in the entries it sets off. canteen: `{"set": {"current": "new.id"}}` puts the new Menu in MenuDay.
2. §9.23, `$list` can go through references (`current.dishes`, `appointment_id.medicines`), because it is a Path like the others. canteen, vet.
3. §9.4, an input without `type` that adds one key (`at_least`, `wire`) keeps the rest of the field, also `items_type`, `unique_by` and `total`. canteen, garage, vet.
4. §9.4, `by` with a field that is itself a `ref` (`Mailbox.person_id`): the caller sends the number of the person; only the Mailbox has to be in reach. lockers.
5. §9.4, `in_order`: the action that created the record counts as "the last one accepted for the same target" if it has `clock.input`. lockers.
6. §5.2, `actor.id` of the back office is `null` when it is compared with a reference, so `row.neighbour_id != actor.id` is true for it. lockers (mask of the code).
7. §9.1, a `total` over a `copy` field may be used to forbid items (`max: 0`, `null` counts as 0); the caller gets `bad_input` at the end of step 5. vet.
8. §9.1, a `default` of a `choices` field is an array of words. lockers uses three such fields as constants, because the expressions have no literal for a set.
9. §9.20 and §9.11, a live field of type `ref` can be a Tally with `first`. vet (`bill_id`).
10. §9.21, in `create`, the expressions of all fields are worked out before the record is stored, so a tally in them does not count it. vet (`due_on`, fee of the bill).
11. §5.3, `if(c, 'a', 'b')` with two literals is a `text`, and does not fit a `choice`. So `Vote.result` and `Bill.status` are declared `text`.
12. §9.6, `as_is` of one entry holds for the action whatever the `when` of that entry. garage has it once, on the entry of `approve`, for both decisions.
