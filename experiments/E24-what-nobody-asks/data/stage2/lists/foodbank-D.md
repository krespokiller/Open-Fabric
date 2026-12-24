1. If the hall closes a session, moves it, or cuts its places, what happens to its booked orders, their food and their points, and who makes that decision? (The brief has no way to change or cancel a session.)
2. If a family cannot pay the contribution at collection, should the food still be handed over, and can a volunteer waive or reduce it?
3. When food is spoiled, damaged or recalled, how should it be taken off the shelves, and who records it? If it was set aside for a booked order, what happens to that order?
4. Can the back office lift the block early, and does the block stop only new bookings, leaving the household's existing bookings free to be collected and cancelled?
5. Nobody has said how long a household's record, with its name, members and note, is kept after its `valid_until`, so it is kept indefinitely.
6. Can a booked order be cancelled after its session has started, or in the hour before it becomes `missed`? If yes, does the food go back on the shelves and are the points lost?
7. Is there a limit on how much one household may take, per order, per session or per month, in units or in value?
8. Nobody has said which volunteer collected or cancelled an order, so no record names the volunteer.
9. "A household has at most one booked order at a time": does this mean one booked order in total across all future sessions, or only one per session or per month?
10. What is the shortest and the longest a session may be, given that it is "a few hours"?
11. Nobody has said which days the hall is closed, so a session can be set on 25 December.
12. Nobody has said which hours of the day a session may use, so a session can start at 03:00 UTC.
13. Nobody has said a household's name must be unique, so the same family can be registered twice, with two keys and two separate sets of points.
14. The collect call takes no amount, so the service records that the order was collected but not whether the contribution was paid.
15. If a household's valid_until passes, or you move it earlier, while it has a booked order, can that order still be collected, and does it still count for the points and the report?
16. Is there a limit on how much of one product a household can take per order or per month, so that one family cannot take most of the stock?
17. What are the allowed values for `members`, and when a household's `members` changes in the middle of a month, does the new allowance apply at once to that month's points?
18. May a volunteer mark an order missed before the hour after the session ends, for example when the household has said it will not come?
19. Should a volunteer ever hand over an order that is already missed, for example to a family that arrives two hours late, and if so from which stock, since its food has gone back on the shelves?
20. Nobody has said how a household's name is corrected, since PUT does not accept name, so a typo can only be fixed by creating a new household.
21. Can a product's name, points or value be changed or withdrawn after it has been created, and should orders already booked keep their old points and value?
22. Can a batch be corrected after it is entered, for example a wrong quantity or best-before date, and who may do it?
23. Nobody has said a household may take only one order per session, so after collecting one order for a session it can book another for the same session if places and stock allow.
24. Can the number of places of a session be changed after orders exist? If so, what happens when the new number is below the orders already booked?
25. Nobody has said a `collected` order can be reversed, and no call reverses one, so a wrong collection stays recorded for good.
26. May a volunteer book an order for a household at the hall (a walk-in), or cancel or collect for a household that has no booking?
27. A household created in the middle of a month: does it get the full 40 points plus 10 per member for that month, or a share of it?
28. Can an admin correct a mistaken missed status, for example a household that arrived late? If so, do its points come back?
29. Should any volunteer be able to cancel or collect any household's order, or only the orders of the session they are working at?
30. Nobody has said food that passes its `best_before` is written off or recorded, so it only drops out of `available` and nothing records it as waste.
31. For the two-missed block, is "the last 60 days" counted back from today or from the session the household wants to book, and does the block lift by itself as the missed orders age out?
32. Must `valid_until` be given when a household is created, can it be in the past, and is there a maximum period a household may be valid?
33. When a household browses sessions, should it see the stock that will still be good on each session's day, or only the stock for today that `available` shows?
34. Nobody has said a maximum number of members, so a household of 60 gets 640 points a month.
35. A PUT that lowers members below the points already spent this month shows points_left as 0, and nothing records the shortfall.
36. When a household books a session in a later calendar month, should the order be checked against that month's points (40 plus 10 per member), or against what is left in the current month? What should `points_left` show in that case?
37. Should a household be able to change the items of a booked order, instead of cancelling it and booking again? If so, what happens to its points and its place?
38. Nobody has said a report for a month still in progress is refused, so the current month's totals are partial and presented as final.
39. Nobody has said that a household's list of its own orders leaves out cancelled orders, so it shows them.
40. Does the block on a household with 2 `missed` orders stop it from collecting or cancelling a booking it already has, or only from making new orders?
41. After `valid_until` passes, should the household's key stop working for everything, or only for ordering?
42. Nobody has said that product names must be unique, so two products named "Rice" are stored and listed separately.
43. If a volunteer sends the same batch twice, both are stored and the food counts twice, since nobody has said duplicates are refused.
44. When a volunteer lists orders without `?session_id=`, should the call be refused, or should it list all orders?
45. Should the admin key be able to do what volunteers do, such as adding batches or recording collections, or only what the back office does?
46. When a household's key is lost, who may give it a new one, and should the old key stop working at once?
47. Nobody has said how a product is withdrawn, so a product recalled for safety still appears in GET /products with its available count.
48. Nobody has said a length limit for note, so a note of any size is stored and returned to the household.
49. Who may read a household's `note`? Should the household itself see it, or is it for staff only?
50. Nobody has said a maximum number of orders per household over time, so a household can book, cancel, and book again as often as it likes.
51. Nobody has said a volunteer can be removed or their key disabled, so a former volunteer keeps every volunteer right.
52. When a booked order is cancelled, should its food always go back on the shelves, including late cancellations where the points are lost?
53. Nobody has said a latest best_before, so a batch with best_before 2099-01-01 is accepted and its food counts as good until then.
54. When a household is created or changed, what are the limits on `members` (minimum and maximum), must `note` be filled in, and may `valid_until` be a day in the past or the same day as creation?
55. Which clock decides "today", "the day of the session" and the calendar month for points and reports: UTC as the times are written, or the hall's local time?
56. Do unspent points carry over to the next month, or do they lapse at the end of the month?
57. Can a product cost 0 points, or have a value of 0?
58. When a missed order goes back on the shelves, should its food return only if it is still good on the day it is put back?
59. Nobody has said whether a cancelled order gives its place back, so the place is given back and the session shows one more free place.
60. Are the 14-day opening and the 24-hour cutoff exact moments counted from `starts_at`, and is each boundary included?
