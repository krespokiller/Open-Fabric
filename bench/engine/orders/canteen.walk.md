# canteen: walk of the rules

A = office key, F1 F2 = families, K = cook. "dN" = today + N days.

| Rule | In the sheet | Call at the edge | Answer by the norm |
| --- | --- | --- | --- |
| r01 | `Account.discount_percent` min 0 max 75, int | 0; 75; 76; -1; 12.5; "20"; null | 201; 201; then 400 five times (null by guard `discount_needed`) |
| r02 | tally limit `children_of_family` max 6 | sixth; seventh; two sevenths at once with 5 | 201; 409; one of them 201 |
| r03 | `choices` with the seven words | ["milk","soy"]; ["celery"]; [] | 201; 400; 201 |
| r04 | nothing reads Child again after the order | PUT child, allergens now has that of the dish | 200; meal still ordered, same price |
| r05 | Visibility of Account, Child, Meal, Payment | F2: GET account of F1, its statement, PUT child, order for the child, cancel its meal | 404 in all five |
| r06 | `Payment.amount_minor` 500 to 50000 | 500; 50000; 499; 50001 | 201; 201; 400; 400 |
| r07 | repeat key on both actions, scope all | same key same body; same key other amount; same key from F2 | 201 and the stored answer; 409; a new meal |
| r08 | window `day_has_passed` of `write_menu` | today; yesterday | 200; 409 |
| r09 | `Menu.dishes` 1 to 4 | draft with 0, 1, 4, 5 dishes | 400; 200; 200; 400 |
| r10 | `at_least` 1 vegetarian when published | published without; draft without | 400; 200 |
| r11 | Visibility of MenuDay by `current.status` | GET of a draft by F1; by K; by A | 404; 200; 200 |
| r12 | guard `menu_is_final` | PUT draft or published over a published one | 409 |
| r13 | windows with `day - 2d` for family, `day` for admin | F1 for d2; for d1; A for today; A for yesterday | 201; 409; 201; 409 |
| r14 | window to `today + 60d` | d60; d61, F1 and A | 201; 409 |
| r15 | unique (child, day) while not cancelled | second order, other dish; same after a cancel; both at once | 409; 201; one 201 |
| r16 | guard `allergen_in_dish`, `has_any` | child milk, fish; dish milk; also from A | 409 |
| r17 | guard `dish_not_vegetarian` | vegetarian child, meat; vegetarian child, vegetarian dish; other child, vegetarian dish | 409; 201; 201 |
| r18 | calc: `times 1/2` when tally >= 2 | meals 1, 2, 3 of 450 with 15 % | 383, 383, 191 (191.25) |
| r19 | one `round half_up` at the end | 450 with 15 %; third of 451 with 0 % | 383 (382.5); 226 (225.5) |
| r20 | `price_minor` is written only by `order_meal` | first meal cancelled after the third | the third keeps its half price |
| r21 | balance entry with floor -1000 | balance -550, meal 450; balance -551 | 201 and -1000; 409. Also by A |
| r22 | `kept_minor` and entry on the move to cancelled | cancel on d-1 of the day; on the day | balance + price; + 0 |
| r23 | window `too_late_to_cancel` | cancel the day after, F1 and A | 409; the meal stays ordered |
| r24 | guard `ordered_by_the_office` | F1 cancels one that A ordered; A one that F1 ordered | 403; 200 |
| r25 | tallies and unique with status != cancelled | portions 1: order, cancel, order by F2 | 201, 200, 201; it does not count for r18 nor r15 |
| r26 | window `not_the_day_of_the_meal` | serve on d-1, on the day, on d+1 | 409; 200; 409 |
| r27 | move from ordered only | serve twice; serve a cancelled one | second 409 `bad_state`; 409 |
| r28 | served is in no `from` | cancel a served one, F1 or A | 409 |
| r29 | follow-on of `cancel_menu` | cancel on the day itself, 2 ordered, 1 cancelled before | 200; the 2 are cancelled and give all back; the other stays |
| r30 | window to `rec.day`, guard `meals_already_served` | today; yesterday; today with one served | 200; 409; 409 |
| r31 | guard `menu_is_final` | PUT after the cancel | 409 |
| r32 | kitchen shape by `child_id.allergens` | order, then PUT child | the new ones |
| r33 | sort class, name with ICU collation | 1B Ana, 1A zoe, 1A Bea | 1A Bea, 1A zoe, 1B Ana (capitals do not count) |
| r34 | view where status != cancelled | ordered, served, cancelled | the first two |
| r35 | `month(row.day)` | ordered in May for June 1 | only in June; payments go by the month they were typed |
| r36 | no filter on status | a cancelled one | in `meals` with its price; `spent_minor` counts 0 of it, or all if cancelled on the day |
| r37 | sort day, created | two children on one day | in the order they were ordered |

Beyond the numbered rules
- PUT of a menu is always a new Menu record; the follow-on makes MenuDay point to it. So a draft replaced by another has new dish ids, and an old id: 404 for a family (its menu is a draft), 409 `menu_not_published` for the office.
- PUT answers 200 (`status` is set). Cook with a discount: null in the answer. GET /accounts/{id} has no key.
- Portions: 80 orders and one more, all at once: tally limit after each call, serializable; `portions_left` 0, the last 409.
- Cancel of a draft: 409; of a day without menu: 404. After the cancel families see the menu with status cancelled.
- GET /menus of a day without menu: 404. PUT with a day like 2031-13-01: 400.
- Payment to a cook: 409 `not_a_family`.
