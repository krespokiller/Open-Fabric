# garage: walk of the rules

A = office key, C1 C2 = customers, M1 M2 = mechanics (4000 an hour). "dN" = today + N days.

| Rule | In the sheet | Call at the edge | Answer by the norm |
| --- | --- | --- | --- |
| r01 | `Car.plate` clean upper, no_spaces | " ab 12 c" | 201, "AB12C" |
| r02 | unique plate | C2 sends "ab12c" | 409 `plate_in_use` |
| r03 | window `day_out_of_range`, customers | C1: today; d1; d60; d61. A: yesterday; d61 | 409; 201; 201; 409. 201; 201 |
| r04 | guard `closed_on_sundays` | a Sunday, by C1 and by A | 409 |
| r05 | tally limit `cars_that_day` max 6, not cancelled | sixth; seventh by A; after a cancel; a rejected one still counts | 201; 409; 201; yes |
| r06 | Visibility of Car | C2 books the car of C1; A does | 404; 201 |
| r07 | unique car while booked, estimated, approved, finished | second booking; after reject, cancel or hand-back | 409 `car_has_a_job`; 201 |
| r08 | repeat key, first_answer | same key, same or other body; same key from C2 | 201 with the first job; a job of its own |
| r09 | Visibility of Job | C2: list; GET by id | without it; 404 |
| r10 | Visibility of Job | M2: a booked job; one estimated by M1; one cancelled when booked | sees it; 404; 404 |
| r11 | sort day, created | d5, d3, d3 | d3 first booked, d3, d5 |
| r12 | same Visibility | M2 estimates or finishes the job of M1 | 404 |
| r13 | tally limit `jobs_of_mechanic` max 5 | fifth; sixth; new estimate of one of the five | 200; 409; 200 |
| r14 | window from `rec.day` | the day before; the day | 409; 200 |
| r15 | min 30 in both inputs | 29; 30, in estimate and in finish | 400; 200 |
| r16 | window `bad_valid_until` | now; now + 14 d; + 14 d and 1 s | 400; 200; 400 |
| r17 | move from booked, estimated, approved to estimated | from approved | 200 estimated, parts back in stock, `decision` null; from finished or rejected 409 |
| r18 | window to `valid_until`, not included | at that moment; 1 ms before | 409; 200 |
| r19 | guard `price_has_changed` | price - 1; the price of the estimate before | 409; 409 |
| r20 | `as_is`: `rec.decision = input.decision` | approve twice; reject twice; also after `valid_until` | 200 as it is, charged 3000 once; reject after approve: 409 `bad_state` |
| r21 | `set charged_minor` 3000 | reject | 200, 3000 |
| r22 | Stock claims | 3 of a part with 2, 1 of another, approve | 409 `not_enough_parts`; both levels and the job as before |
| r23 | claims only while approved | approved, then new estimate or cancel by A | all parts back |
| r24 | claims of `work_parts` in finished, handed_back | estimate 2 of P; finish 1 of P, 1 of Q | P + 1, Q - 1; Q with 0: 409 |
| r25 | calc rounds minutes up to 15 | 30; 31; 45 | 30, 45, 45 minutes charged: 2420, 3630, 3630 |
| r26 | `percent -10` before the parts; `labour_discount` stored | 2 handed back; 3: 90 min and one part of 1250 | 6000 + 1250; 5400 + 1250 = 6650 -> 8046.5 -> 8047; the same in the work |
| r27 | `percent 21` | above | charges of 1000, 2000 and 3000 have no tax |
| r28 | one `round half_up`, last | above | 8047 |
| r29 | `copy` of the price in the estimate; `prior(...)`, then price now | price 1250 -> 1400 after the estimate; finish with P and Q | P at 1250, Q at its price now |
| r30 | guard work * 10 <= estimate * 11 | estimate 3630: work 3993; 3994 | 200; 409 `price_too_high` |
| r31 | window `bad_finished_on` | the day; today; the day before; tomorrow | 200; 200; 400; 400 |
| r32 | window `bad_day` | finished_on; today; one before; tomorrow | 200; 200; 400; 400 |
| r33 | `set` of `hand_back` | finished 1st; back on the 4th; 5th; 6th | + 0; + 1000; + 2000 |
| r34 | guard `wrong_payment` on `new.charged_minor` | back on the 5th, paid without the 1000; with it | 409, nothing changed; 200 |
| r35 | moves of `cancel` with roles | C1 on estimated; A on estimated and approved; anyone on finished | 403; 200; 409 |
| r36 | `set` of `cancel` | C1 the day before; on the day; later; A on the day | 0; 2000; 2000; 0 |

Beyond the numbered rules
- 90 min at 4000 without parts: 6000 -> 7260. The same part twice in `parts`: 400 (`unique_by`). Quantity 0: 400. Unknown part: 404.
- Delivery: stock + quantity and the new price; the prices already copied in estimates stay.
- Mechanic without `hourly_minor`: 400; customer with it: null in the answer.
- GET /jobs?status=booked filters; without it all; an unknown word: 400.
- Answer by C2: 404; by a mechanic: 403. Hand-back of an approved job: 409.
- Finish with `parts` that has more of a part than there is in stock: 409 and all as before.
