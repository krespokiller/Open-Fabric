# lockers on 1.1: walk of what changed

The rest of `../orders/lockers.walk.md` holds as it is. T = 10:00 of a Tuesday, all by `at`.

| Rule or format | In the sheet | Call at the edge | Answer by the norm |
| --- | --- | --- | --- |
| POST /lockers | input `doors`, `of` choice, `repeats: keep`, `as_items` to `Locker.doors.size`; `position` number | `["small","small","large"]`; `["large","small"]` | 201 `[{"number":1,"size":"small"},{"number":2,"size":"small"},{"number":3,"size":"large"}]`; 1 large, 2 small |
| the same, bad data | `min_items` 1, `options` | `[]`; not sent; null; `["huge"]`; `[null]`; `"small"`; `[{"size":"small"}]` | 400 in all |
| r06 | announce entry with floor -2000 | courier with 500 and a locker of 8 large doors, two neighbours: 6 large = 2250; a seventh | -1750; 409 (-2125), no door taken |
| r08 | order size, number | large, small, small: small parcel; second small parcel; first one picked up, third small parcel | door 2; door 3; door 2 |
| r09 | pool `size >= new.size` | small, medium, medium, large: 4 small parcels, then a fifth | doors 1, 2, 3, 4; 409 `no_free_door`. A medium parcel never gets a small door |
| r10 | tally limit max 5 | 8 small doors, 5 parcels for N1, the sixth; the sixth for N2 | 409; 201 |
| r13 | tally of the month >= 9 | 10 announcements by one courier in one locker of 10, two neighbours | nine of 125, the tenth 106 |
| r19 | `lock_clock: call`, 3, in a row, 30 min | wrong at 10:00, 10:01, 10:02; right at 10:10; right at 10:31:59; right at 10:32:00 | 409 `wrong_code` three times; 409 `code_locked`; 409 `code_locked`; 200 |
| r19 | count begins again | locked until 10:32; wrong at 10:32; right at 10:33 | 409 `wrong_code`; 200 |
| r19 | in a row | wrong, wrong, right by N2 | 200 |
| r19 | another parcel | the same neighbour, right code of another one while the first is locked | 200 |
| r19 with r01 | refused tries are not steps | wrong at 10:05, right at 10:04 | 200: only accepted steps count for the order |
| r20 | `as_is` with `code_matches`, same clock | the pickup again with the same `at` | 200, nothing changes |
| door_number | path `door_id.number`, Door is now an item type with rows for both roles | GET by courier, neighbour, office | the number |

Two announcements at once for the last of 2 small doors: each unit is kept by one parcel, one 201 and one 409, one charge.
