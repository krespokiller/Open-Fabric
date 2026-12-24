# vet: walk of the rules

A = front desk key, O1 O2 = owners, V1 V2 = vets (fee 4000). S = start of the appointment.

| Rule | In the sheet | Call at the edge | Answer by the norm |
| --- | --- | --- | --- |
| r01 | repeat key on book, deliver, pay_bill, scope all | same key same body; other body; no key | first answer with its status; 409; runs |
| r02 | Visibility of Pet, Appointment, Bill | O2: GET pet of O1; book for it; cancel its appointment; GET /bills | 404; 404; 404; only theirs |
| r03 | Visibility of Appointment | V2: list of the day; cancel, finish one of V1 | not in it; 404; 404 |
| r04 | hide `note` for owner | GET /appointments by O1; V1; A | null; the note; the note |
| r05 | `set end` | S 10:00; emergency 03:17 | end 10:30; 03:47 |
| r06 | window step 30min, owner | 10:30; 10:15; 10:30:01; V1 at 10:15 | 201; 400; 400; 201 |
| r07 | calendar with `whole_until`, owner | Fri 17:30; Fri 18:00; 08:30; Sat 10:00; V1 on Sunday | 201; 409; 409; 409; 201 |
| r08 | window from `now + 2h` | S = now + 2 h; 1 s less | 201; 409 |
| r09 | window to `now + 90d` | S = now + 90 d; next half hour | 201; 409 |
| r10 | interval on `vet_id` | same S; S + 30 min; S + 15 (V1); same S after a cancel; two at once | 409; 201; 409; 201; one 201 |
| r11 | interval on `pet_id` | same pet, V2, same S; after a cancel | 409 `pet_is_busy`; 201 |
| r12 | tally limit max 3, owner | third; fourth with another pet; emergency by V1; after one is done | 201; 409; 201; 201 |
| r13 | guard `owed_by_me <= 20000` | owes 20000; 20001; V1 for the same owner | 201; 409; 201 |
| r14 | follow-on: 28d if no dose before | first dose, repeat 365; second | S day + 28; S day + 365 |
| r15 | window from `latest_dose.due_on - 14d` | day = due - 14; due - 15; no dose yet | 201; 409; 201 |
| r16 | unique (pet, vaccine) while booked | second; after the first is done and due - 14 | 409; 201 |
| r17 | Stock claims of `vaccine_id` in booked, done | book; cancel; missed; done | -1; +1; +1; stays |
| r18 | Stock, all claims of the call together | finish with 2 of X (has 5) and 9 of Y (has 8) | 409 `not_enough_stock`, X still 5, still booked, no bill |
| r19 | window to `rec.start`, not included | S - 1 ms; S | 200; 409 |
| r20 | window from `rec.start` | done or missed at S - 1 ms; at S | 409; 200 |
| r21 | moves only from booked | finish or cancel a done, missed, cancelled one | 409 `bad_state` |
| r22 | follow-on on `cancel`, roles owner, `now > start - 24h` | 24 h before; 23:59:59 before; V1 late | no bill; bill 2000 + 420; no bill |
| r23 | follow-on on `finish` | missed | bill 4000 + 840 = 4840, lines [] |
| r24 | calc `at_most 0`, tally `paid_visits_before` | second visit at S + 10 d; + 10 d and 1 min; third, 5 days after one that had fee 0 and 15 after the first | 0; 4000; 4000 |
| r25 | each calc ends in half_up and feeds the next | fee 4001, late cancel | 2001 (2000.5), vat 420 (420.21), 2421 |
| r26 | price read at finish, `copy` in the list | price 1250 when booked, 1300 at finish, 1500 later | lines and net with 1300, for ever |
| r27 | guard `more_than_what_is_left` | left 500: 500; 501; two of 300 at once | 201 paid; 409; one 201, one 409 |
| r28 | live `status` | vet with fee 0 and no medicines, or follow-up without | bill of 0, `paid`; a payment: 409 |
| r29 | sort start, created | two at the same S, V2 made first | V2's first |
| r30 | no filter on status | a cancelled one | in the list |
| r31 | sort created desc | two bills | the last first |
| r32 | `latest_per` pet and medicine, then `due_on <= until` | old dose due May 1, new dose due next year, until June | neither |
| r33 | sort due_on, pet name | same day: Toby, bella | bella, Toby (capitals do not count) |

Beyond the numbered rules
- Example of the brief: 4000 + 2 x 1250 = 6500, 1365, 7865.
- `medicines` with a vaccine: 400 (the copied `repeat_days` must add up to 0); the same medicine twice: 400; quantity 0: 400.
- `vaccine_id` that is not a vaccine: 400 `not_a_vaccine`. V1 books with V2 as vet: 403. O1 names an owner as vet: 404.
- `missed` with medicines: 400. Finish by an owner: 403. Cancel by the desk: 403.
- Bill in parts: 5000 of 7865: 201, `open`, paid 5000; 2865: `paid`.
- `bill_id` of the appointment is null until there is a bill, and is in the answer of `finish` at once.
- Doses by any vet are in GET /pets/{id} for all vets; appointments are not.
- A bill for a visit with a vaccine: the vaccine is in `net_minor` but not in `lines`: see gaps.
