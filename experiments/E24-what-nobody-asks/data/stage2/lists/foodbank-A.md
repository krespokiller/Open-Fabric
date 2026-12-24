1. If the hall must close a session, or change its time or number of places after orders exist, what happens to those orders? Are points returned, is the food put back on the shelves, and are the households told?
2. How is food removed from stock when it is spoiled, damaged, or does not arrive as expected, before its `best_before`? Who may do that, and do the points or the household's order change?
3. When a product is checked for a session, should `available` and the refusal of an order count only units that are good today, or only units that will be good on the day of that session?
4. May a household or volunteer cancel a booked order after the 12-hour point (points lost), and may it be cancelled after the session has already started?
5. Can a household see the `note` the back office has written about it, or is it for staff only?
6. A household may have at most one booked order at a time: does that mean one booked order in total across all future sessions, or only one per session? If it is one in total, when does the slot free up?
7. If a household cannot pay its contribution at collection, do we still hand over the food? Can a volunteer lower or waive the contribution for a household, and how is that recorded?
8. Once a household has 2 missed orders, should the block last until those orders are more than 60 days old, and can a volunteer lift it sooner?
9. If a household's `members` changes during a month, does the new allowance apply to the whole of that month at once? If points already spent are then more than the new allowance, is the household simply left at 0?
10. Can a `collected` order ever be corrected, for example if the wrong food was handed over or the wrong household was recorded? If so, who may do it?
11. If a household's `valid_until` is moved earlier than the day of a session it has already booked, should that booking still be handed over at collection?
12. When a household books a session in a later month, should its points be checked against the allowance of the session's month or of the month of booking, and should `points_left` show this month or the session's month?
13. Can a product cost 0 points, or have a value of 0, so that it is given free? Or must every product cost at least one point?
14. Can a product be withdrawn, renamed, or have its points or value changed? If so, do existing orders keep the old figures, and what happens to food already set aside for them?
15. Do a household's unused points carry over to the next month, or are they lost when the month ends?
16. When a booked order is cancelled, does its food go back on the shelves, and to which batches?
17. A session starting at 23:30 UTC is already the next day in the hall's local time. Should a household's `valid_until` day and the calendar month for points and reports follow the hall's local time instead of UTC?
18. Should a household that has an order for a session still be able to see that session's places_left after the session has ended, and should missed or collected orders keep their place in places_left?
19. Is there a limit on how many units of one product, or how many units in total, one order may hold?
20. Should a household's own order list include its `cancelled` orders, as the volunteer's list does not?
