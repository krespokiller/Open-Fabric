# building: walk of the rules

A = office key, O1 O2 = owners, T1 T2 = tenants. "dN" = today + N days. Codes are those of the sheet.

| Rule | In the sheet | Call at the edge | Answer by the norm |
| --- | --- | --- | --- |
| r01 | `Building.flats.total` equals 1000 | POST /buildings, shares 125 + 875; then 125 + 874; then 125 + 876 | 201; 400 `bad_input`; 400 |
| r02 | unique `Flat.tenant_id` (step 14) | PUT flat B `tenant_id: T1` while T1 is in A; same tenant twice in one POST /buildings; two flats with `null` | 409 `already_a_tenant`; 409; 201 (null differs from all) |
| r03 | guard `flat_owes_money`, `account.dues.owed` | PUT with other owner, owed 1; owed 0; owed 1 but same owner and new tenant | 409; 200; 200 |
| r04 | guard `vote_open`, tally `open_votes` | PUT with other owner, vote closes in 1 s; at `closes_at` exactly | 409; 200 (timed move is made before step 1) |
| r05 | follow-on of `change_flat` | T1 has in A one `asked`, one `accepted`; PUT A `tenant_id: null` | 200; asked -> cancelled, accepted stays. Same tenant sent again: `when` false, nothing |
| r06 | calc `part_of_flat`, half_up | total 1004, share 125 = 125.5 | the 12 fees add up to 126 |
| r07 | series `split`, leftover last | same: 126 / 12 | 11 fees of 10, December 16 |
| r08 | charge `due` = period; `owed` counts `due` <= today | budget of this year | `owed_minor` = months until the present one, included; the one of the 1st of next month is in `fees` with paid 0, not owed |
| r09 | series `past: keep` | budget of last year | 201, 12 fees, all owed |
| r10 | unique Budget (building, year) | second POST same year; other year; other building | 409 `budget_exists` and no new fee; 201; 201 |
| r11 | view sort due, kind, created | budget 2032 entered before 2031 | months 2031-01 ... 2032-12 |
| r12 | `oldest_first`, order due, kind, created | fees 10, 10; payment 15 | paid 10, 5; owed 5 of the due ones |
| r13 | `excess: credit`; cover worked out at each read | nothing due, payment 100; then the month of a fee of 10 begins | credit 100, owed 0; later credit 90, fee paid 10 |
| r14 | window `date_in_future` | date today; date d1; date last year | 201; 400; 201 |
| r15 | repeat key on `add_payment` | same key same body; same key, amount + 1; same key, other flat | 201 with the same id, no new money; 409 `repeat_differs`; 409 |
| r16 | window to `rec.date + 60d` | date d-60; date d-61 | 200 cancelled; 409 `too_late_to_cancel` |
| r17 | `counts_while status = recorded` | payment 15 cancelled | fees paid 0, owed and credit as before |
| r18 | `as_is` of `cancel_payment` | second cancel, also on day 61 | 200 with the payment (step 6 is before the window) |
| r19 | move asked -> cancelled only | cancel an accepted, a rejected, a done one | 409 `bad_state` |
| r20 | guard `note_needed` (note is trimmed) | rejected without note; with "  "; with "no" | 400; 400; 200 |
| r21 | receivable charge on move to `done` when place flat | done with cost 8000 in the flat; shared | one more fee of this month after the monthly one (kind repair is after monthly), owed at once; no fee |
| r22 | guard `only_owners_ask_shared` | T1 sends shared; O1 sends shared | 403; 201 |
| r23 | tally limit `asked_by_me` max 3 | third; fourth, in another flat; fourth after one is accepted | 201; 409 `too_many_repairs`; 201 |
| r24 | guard `flat_owes_fees`, `open_due_count` < 3 | 2 due fees not covered; 3 (one in part); 3 and place shared | 201; 409; 201 |
| r25 | Visibility of Repair, tally `my_flats_near_repair` | GET /repairs by T2 of the same building; by an owner of another | in the list; not in it |
| r26 | Visibility, `flat_id.owner_id` | T1 asks inside the flat of O1; O1 lists; O1 sells to O2 | O1 sees it; then O2 sees it and O1 does not. The tenant does not see those that O1 asked for inside |
| r27 | sort created desc | two repairs | the last one first |
| r28 | window `bad_closes_at` | now + 30 d; + 30 d and 1 s; now | 201; 400; 400 |
| r29 | `set weight` = `tally.my_share` | O1 has 300 and 200 here, 1000 elsewhere, votes yes | yes 500 for the office |
| r30 | mode `replace`, unique (vote, person) | yes, then no | 200, 200; yes 0, no 500, one voter |
| r31 | guard `you_owe_money`, tally with `account.dues` | O1 has two flats, one owes 1 | 409; after payment 200 |
| r32 | hide `yes`, `no` for owners while open | GET by O1; by A; by O1 after the close | null, null; numbers; numbers |
| r33 | live `result`: yes > no | 500 against 500, all voted | failed |
| r34 | `voters * 2 >= owners` | 2 owners, one votes yes; 3 owners, one votes yes | passed; failed |

Beyond the numbered rules
- Keys: no key 401; unknown key 401; owner on an office action 403; tenant on the account 403; owner on the account of a flat of another 404.
- PUT /flats with an owner who has the role tenant: 400 `not_an_owner`; same in POST /buildings (tally `wrong_roles`): 400 `wrong_role`; unknown person: 404.
- POST /repairs for a flat that is not theirs: 404. The person sends `accepted`: 403 `move_forbidden`. The office sends `cancelled`: 403. An owner who sees the repair of the tenant sends `cancelled`: 403 `not_your_repair`.
- `done` from `asked`: 409. `done` without cost: 400. A cost sent with `accepted` is not kept: `cost_minor` stays null.
- A change without note keeps the last note. Ballot after `closes_at`: 409 `vote_closed`. Ballot by the owner of another building: 404; by a tenant: 403.
- The number of owners is stored when the vote opens and the weight with the ballot. Owners cannot change while it is open, so both are right, and a sale after the close does not change the result.
- Two ballots, two budgets, two tenants at the same moment: unique keys and serializable calls; one wins or one replaces the other.
