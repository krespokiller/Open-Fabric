1. When a household cannot pay the contribution at collection, should the volunteer still hand over the food, refuse it, or may the contribution be waived, and who decides?
2. If a household cancels after the 12-hour cutoff, or after the session has started, should the order still be cancellable, and does its food go back on the shelves for other households?
3. When a household cancels a booked order, do its units go back on the shelf straight away, so that another household can book them?
4. If the hall has to close for a session (weather, emergency), should an admin be able to cancel the whole session, and what happens to its booked orders and their points?
5. Does a `missed` order free its place in the session, so that `places_left` goes back up?
6. Points are given per calendar month. When a household books for a session in a later month, which month's allowance is spent: the month the session starts in, or the current month?
7. Until when may a household or a volunteer cancel a booked order: after the session has started, or after it has ended but before the order is marked missed?
8. When food from a `missed` or late-cancelled order goes back on the shelves, should it return if its `best_before` has already passed, or be discarded?
9. What should `points_left` show: the allowance of the current calendar month, or of the month of the session being booked?
10. If the food set aside for an order is damaged, spoiled or missing at collection, may the volunteer hand over part of the order or substitute another product, or should the order be treated as missed?
11. If a household's `valid_until` passes after it has booked an order, can it still collect that order, and can a volunteer hand the food over after that day?
12. If the back office changes a household's `members` in the middle of a month, does the new allowance apply at once, including to orders already booked that month?
13. When an order is cancelled, does its food go straight back on the shelves with its original best_before?
14. Does a household stay blocked from booking while its earlier order is past its session but not yet `missed` (the hour after the session ends)?
15. A household with 2 `missed` orders from the last 60 days cannot order. Are the 60 days counted back from today? Does the block lift by itself as those orders get older, or only when the back office clears it? Does it also stop the household from collecting or cancelling orders it has already booked?
16. When a missed order's food goes back on the shelves but its best_before has already passed, should that food be thrown away rather than counted as available?
17. Should `points_left` show what the household can still spend in the current calendar month, or what is left for sessions starting in that month, given that a booking for next month's session spends next month's points?
18. Should `available` count the units that will still be good on the day of a given session, or only the units good today?
19. Should `available` mean the food that is good today, or the food that will still be good on the day of a particular session, and should food already set aside for other sessions count as taken?
20. If the back office changes a household's `members` in the middle of a month, does that month's allowance change at once, even when the household has already spent more than the new allowance?
21. After a session has started, a household can still cancel, but it loses its points. Should cancelling be refused once the session has started, or is losing the points the only consequence?
22. Should the calendar month (for points and reports) and the day (for valid_until, best_before and "today") follow UTC or the hall's local time? A session starting just after local midnight would otherwise fall in another day or month.
23. A household created in the middle of a month: does it get the full monthly allowance for that month?
24. If the hall closes, or a session has to be moved, shortened or lose places, what happens to orders already booked for it: cancelled with points returned, or kept? Can the back office change or delete a session that already has orders?
25. Is "at most one booked order at a time" meant across all sessions, so a household can hold only one future booking, and may it book again once its previous session has ended but before that order is marked missed?
26. Is the contribution worked out per order (10% of each order, rounded down to 10 cents) and then added up in the report, or worked out on the monthly total?
27. Can a household collect without paying the contribution, for example if it cannot pay? If so, should that be recorded, and should the report count that contribution in `contribution_minor`?
28. Which month should `points_left` show: the current calendar month, or the month of the next session the household could book?
29. Are there exceptions to the 10% contribution, for example for households who cannot pay, or should a volunteer be able to record an amount different from the computed one?
30. Can a product's `points` or `value_minor` change after orders exist? Should booked orders keep the values from the time they were booked? Can a product be taken off sale, and what happens to its stock and to booked orders that contain it?
31. If a household's number of members changes in the middle of a month, should that month's points change at once, and should a household whose points are already overspent show 0?
32. For the ordering block after two `missed` orders: is it exactly two or two or more; is the 60 days counted from today or from the session date; does it lift by itself as the orders age out; and can a volunteer lift it?
33. Food spoils or is damaged in the hall. Is there a way to take a batch, or part of one, off the shelf, and what happens to units set aside for a booked order when that happens?
34. Do points lost by a late cancellation still count as spent for that month, so they cannot be used again on another order?
35. Should a household see its own cancelled orders in `GET /orders`, or only the volunteer's list leaves them out?
36. Once a household's `valid_until` has passed, can it still cancel a booked order, or collect one it booked earlier?
37. For the 60-day block after missed orders: is the window measured from the session date or from the moment each order became missed, does the block end on its own, can an admin lift it, and does it affect a booking already made?
38. If the hall has to close, can a session be cancelled or changed, and what happens to its booked orders (points, food, status) and its places?
39. Is there a limit on how many units of one product a household can order in one order, in one session, or in one month?
40. Who may see the `note` on a household: only the back office, or also the household itself and the volunteers who look it up?
41. Can a product be withdrawn, or a batch removed before its `best_before` (for example for damage or a recall), and what happens to the orders that already contain it?
42. The brief counts days and months in UTC. A session that starts at 23:30 UTC is already the next day in local time. Which day should count for `valid_until`, the 3-day check on batches, and the monthly report?
43. If a household's valid_until passes after it has booked an order, may it still collect that order and cancel it?
44. Is there a limit on how many units of one product a household may take in one order or one session, beyond the points?
45. Can a product be withdrawn (for example after a recall) or have its points or price changed, and if so what happens to booked orders that contain it?
46. Should households see the stock available for each session they choose, or only the `available` figure, which counts stock good today?
47. Is the 14-day opening exactly 336 hours before the session starts, and is the 24-hour closing exactly 24 hours before the start, with both moments counting as inside the window?
48. Who may see a household's record and its `note`: only that household, or every volunteer too?
49. How short and how long may a session be, given that the hall is open "a few hours"?
50. Should a volunteer be able to book an order on behalf of a household that cannot use the app, or may only the household itself book?
51. Is there a minimum number of members for a household, and may a household be created with a valid_until already in the past?
52. Can a product have zero points or zero value, and should an order line with a quantity of zero be refused or simply dropped?
