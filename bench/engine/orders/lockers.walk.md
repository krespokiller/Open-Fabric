# lockers: walk of the rules

A = office key, C1 C2 = couriers, N1 N2 = neighbours. T = `at` of the announcement. All steps count with `at` (`clock.input`).

| Rule | In the sheet | Call at the edge | Answer by the norm |
| --- | --- | --- | --- |
| r01 | `in_order` on the five steps; `announce` has the same clock | leave at T - 1 s; at T | 409 `out_of_order`; 200 |
| r02 | calendar 06:00-23:00 on leave, pickup, return | 05:59:59; 06:00; 22:59:59; 23:00 | 409; 200; 200; 409. Announce, extend and cancel at night: accepted |
| r03 | balance `opening` | POST /people courier; neighbour | 500; 0 |
| r04 | payment entry with floor 0 | balance 500: -500; -501. Balance -100: -1; +50 | 201 and 0; 409. 409; 201 and -50 |
| r05 | repeat key, first_answer | same key twice | 201 twice, balance once |
| r06 | announce entry with floor -2000 | balance -1875, small; balance -1874 | 201 and -2000; 409 |
| r07 | calc `round down` for the price, `up` for the refund | 15 % off 125, 225, 375; half of 125 | 106, 191, 318; 63 |
| r08 | assignment order size, number | see gaps: one door of each size | the lowest number of the size |
| r09 | pool `size >= new.size`, order by size | small taken, second small parcel; then a third; then a fourth | medium; large; 409 `no_free_door`. Price of small in all |
| r10 | tally limit `parcels_of_neighbour` max 5 | fifth; sixth; after a pickup | 201; 409; 201 |
| r11 | guard balance > -1000 | neighbour at -999; at -1000 | 201; 409 |
| r12 | repeat key, first_answer | same key, same courier; other courier | the first parcel, one door, one charge; a new parcel |
| r13 | tally of the month by `announced_at`, >= 9 | ninth; tenth; tenth with one cancelled; first of next month | 125; 106; 106; 125 |
| r14 | Visibility of Parcel for couriers | C2: leave, cancel, return of C1 | 404 |
| r15 | window to `announced_at + 24h` | T + 24 h; + 1 s; cancel after it | 200; 409; 200 |
| r16 | calc `money_back` | T + 1 h; + 1 s | whole price; 63 of 125 |
| r17 | hide `code` when `neighbour_id != actor.id` | leave by C1; GET by A, by N1 | null; null, six digits |
| r18 | `reach: any`; entry on `rec.neighbour_id` | N2 sends the right code, late | 200; the fee on N1 |
| r19 | secret code, 3, in a row, 30 min | wrong, wrong, right; wrong three times, right after 10 min | 200; 409, 409, 409, 409 `code_locked`. The end of the lock: see gaps |
| r20 | `as_is` with `code_matches` | same pickup again; again with a wrong code | 200, nothing changes; 409 |
| r21 | pickup entry with floor null | N1 at -5000, 1 day late | 200, -5100 |
| r22 | `set` of `leave` | left Monday 10:00 | Thursday 10:00 |
| r23 | `if(weekday = sun)` in leave and extend | left Thursday 10:00; extended Friday 10:00 | Monday 10:00; Sunday -> Monday 10:00 |
| r24 | `set` of `extend` | free until Thursday 10:00 | Saturday 10:00 |
| r25 | `max_times` 1 | second extend | 409 `too_many_times` |
| r26 | window to `rec.free_until` | at it; 1 s later | 200; 409 |
| r27 | `elapsed(..., 'day', 'up')` | at free_until; + 1 min; + 24 h; + 25 h | 0; 100; 100; 200 |
| r28 | `min(500, ...)` | 5 days; 9 days | 500; 500 |
| r29 | field stays 0 until the pickup | GET when 3 days late | 0 |
| r30 | window from `free_until + 7d` | at it; 1 s before | 200; 409 |
| r31 | no window on pickup | 20 days late | 200 |
| r32 | no entry on `take_back` | return | 200, fee 0, balance of N1 the same |
| r33 | same | return | balance of C1 the same, price kept |
| r34 | Visibility of Parcel | GET /parcels by C1, N1, A | theirs, theirs, all |
| r35 | sort announced_at desc, id desc | announced with `at` out of order | by `at`, the latest first |
| r36 | Visibility: `left_at is not null` | N1: GET list and by id of an announced one; of one cancelled before it was left | absent, 404; absent, 404 |
| r37 | view by `month(announced_at)` | announced 31st, picked up 2nd with a fee | all in the first month |
| r38 | `status != 'cancelled'` in each total | one cancelled | in none of the numbers |

Beyond the numbered rules
- GET /people/{id} by another person: 404. That is why the neighbour of an announcement is found through `Mailbox` (one for each neighbour) and not through Person: a courier can name a neighbour but not read them. A courier named as neighbour: 404.
- Pickup by a courier: 403. Pickup of an announced parcel: 409. A step without `at`: 400. Leave twice: 409.
- `code` null in picked_up, returned (`valid_while`). `closed_at` = `at` of the pickup, return or cancel.
- Payment of 0: 400. Payment 12.5: 400.
- Two announcements for the last door at once: one 201, the other 409, and no charge for it.
