1. If the hall must close a session, or change its time or number of places after orders exist, what happens to those orders? Are points returned, is the food put back on the shelves, and are the households told?
2. A household may have at most one booked order at a time: does that mean one booked order in total across all future sessions, or only one per session? If it is one in total, when does the slot free up?
3. When a product is checked for a session, should `available` and the refusal of an order count only units that are good today, or only units that will be good on the day of that session?
4. If a household's `valid_until` is moved earlier than the day of a session it has already booked, should that booking still be handed over at collection?
5. Do a household's unused points carry over to the next month, or are they lost when the month ends?
6. When a household books a session in a later month, should its points be checked against the allowance of the session's month or of the month of booking, and should `points_left` show this month or the session's month?
7. If a household cancels less than 12 hours before its session, or after the session has started, should the food go back on the shelves and the place be freed for others?
8. When a household books a session in a later month, should the order spend points from that later month's allowance, and should `points_left` show the current calendar month or the month of the session?
9. Should a household with a booked order whose session has already ended, but which is not yet `missed`, be allowed to book another order?
10. If a household cannot pay its contribution at collection, do we still hand over the food? Can a volunteer lower or waive the contribution for a household, and how is that recorded?
11. If a household's `members` changes during a month, does the new allowance apply to the whole of that month at once? If points already spent are then more than the new allowance, is the household simply left at 0?
12. If a household cannot pay the contribution at collection, may the volunteer still hand over the food, and is the order then `collected`?
13. A household with 2 `missed` orders cannot order for 60 days. Is the 60 days counted from the session day or from the moment the order became `missed`? Does the block end by itself as those orders get older, and does it stop only ordering, or also cancelling and collecting?
14. When a household chooses food, should `available` show the units good today, or the units good on the day of the session it is ordering for? Booking only uses batches good on the session day, so the two can differ.
15. Can a booked order still be cancelled after its session has started, and if so, by whom?
16. Between the end of a session and the moment its booked order becomes `missed`, does that order still count as the household's one `booked` order, so the household cannot book another session in that hour?
17. Once a household has 2 missed orders, should the block last until those orders are more than 60 days old, and can a volunteer lift it sooner?
18. When a booked order is cancelled, does its food go back on the shelves, and to which batches?
19. Should `available` for a product, and the stock a household can choose from, count only the units still good on the day of the session the household is booking, rather than units good today?
20. May a household or volunteer cancel a booked order after the 12-hour point (points lost), and may it be cancelled after the session has already started?
21. When the food of a `missed` order goes back on the shelves, what happens if its batch's `best_before` has already passed?
22. If a household's members change during the month, should its points for that month change at once, even though points are already spent on orders?
23. If a session is cancelled, for example because the hall is closed, what happens to its booked orders: are the points returned, and what status do they get?
24. If a household's `members` change in the middle of a month, does the new allowance apply straight away to that month, and what happens if the points already spent are more than the new allowance?
25. Do unused points carry over into the next month, or do they lapse at the end of each month?
26. Can the places of a session be changed after it is created? If the places are reduced below the number already booked, what happens to the extra orders?
27. If `valid_until` is moved to a day before the session of an order already booked, can that order still be collected?
28. Can a product be withdrawn, renamed, or have its points or value changed? If so, do existing orders keep the old figures, and what happens to food already set aside for them?
29. If a household cannot pay its contribution at collection, is the food still handed over?
30. How long does a household stay blocked after two `missed` orders, and are the 60 days counted back from today or from each session's start?
31. If a batch was entered wrongly, or food is spoiled before it is set aside, who may correct or remove the batch, and what happens to orders that were counting on it?
32. Are any households exempt from the contribution or charged less? If so, how is that set for a household?
33. Are "today", the day of a session, `valid_until`, `best_before` and the calendar month meant in UTC, or in the hall's local time?
34. Can a household see the `note` the back office has written about it, or is it for staff only?
35. Can a volunteer undo a collection recorded by mistake, and if so, should the order go back to `booked`?
36. If the hall closes or moves a session, what happens to its booked orders, their points and their places?
37. If an order contains a line with quantity 0 or a negative quantity, should we refuse the whole order or drop that line? Is an order whose only lines are zero refused?
38. How is food removed from stock when it is spoiled, damaged, or does not arrive as expected, before its `best_before`? Who may do that, and do the points or the household's order change?
39. Can a product's points, value or name change, or a product be withdrawn, once orders exist, and does a booked order keep the price it was booked at?
40. Can a product cost 0 points, or have a value of 0, so that it is given free? Or must every product cost at least one point?
41. Can a product's `points` or `value_minor` be changed after it is created? If so, do existing orders keep the old figures?
42. Can volunteers remove food from stock before its `best_before` (for example when it is spoiled or damaged), and should that count against `available`?
43. What is the smallest and largest number of members a household can have? Can a household have 0 members?
44. Is there a limit on how many units of one product, or how many units in total, one order may hold?
45. At the exact boundary moments (14 days before the start, 24 hours before the start, and 12 hours before the start), is the moment itself inside or outside the allowed window?
46. Can a `collected` order ever be corrected, for example if the wrong food was handed over or the wrong household was recorded? If so, who may do it?
47. Can a product cost 0 points, or be free with a value of 0? Are there products that do not use points at all?
48. Should a household's own order list include its `cancelled` orders, as the volunteer's list does not?
49. Should a household that has an order for a session still be able to see that session's places_left after the session has ended, and should missed or collected orders keep their place in places_left?
50. A session starting at 23:30 UTC is already the next day in the hall's local time. Should a household's `valid_until` day and the calendar month for points and reports follow the hall's local time instead of UTC?
51. If a household's `valid_until` passes after it has booked an order, can it still collect that order?
52. Exactly when does the window open and close: is an order allowed exactly 14 days before the session starts, and is the last order allowed exactly 24 hours before it starts?
