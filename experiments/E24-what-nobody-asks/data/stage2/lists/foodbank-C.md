1. How is food removed from stock when it spoils, is recalled, or is damaged before its best_before, and who records that?
2. When a volunteer leaves, or a household loses its api_key, how is access stopped or the key replaced, and who does it?
3. When the back office cancels a session (hall closed, emergency), what happens to its booked orders: are points given back, is the food returned, and are the orders marked missed or cancelled?
4. Who may read a household's `note`: the household itself, the volunteers, or only the back office?
5. Nobody has said whether changes are recorded, so the service keeps no record of who collected, cancelled or changed an order or a household.
6. Is the contribution ever reduced or waived for a household (for example for very low income, or because of something written in the note), and if so, who decides?
7. Can a volunteer or admin lift the block on a household with 2 missed orders, or give it an exception?
8. If the same family is registered twice as a household, which record is correct, and should the duplicate be merged, blocked or kept?
9. Nobody has said which days the hall is closed, so a session can be created for 25 December.
10. If a household cannot pay the contribution at collection, may the volunteer still hand over the food, and is the order then recorded as unpaid?
11. Nobody has said whether a change of members takes effect at once or from the next month, so points_left of the current month changes at once when members is changed.
12. Can a product's `points` or `value_minor` change, or a product be withdrawn, after households have ordered it, and must existing orders keep their old values?
13. Nobody has said how to take a product off the list, so it stays listed and can be ordered whenever it has stock.
14. Nobody has said how a household's name is corrected, and the change call takes only members, valid_until and note, so a wrong name stays.
15. Should a household be able to collect through someone else, such as a neighbour or a family member, and should a volunteer be able to collect for a household that is not present?
16. Can a volunteer hand over only part of a booked order (for example when the household cannot take everything), or is it always all units or nothing?
17. Are there products a household may not choose, for dietary, religious or allergy reasons, and if so, how is that recorded and who sets it?
18. What is the smallest and largest number of `members` a household can have?
19. points_left is "what the household can still spend this month": should it show the current calendar month even when the household's next booking falls in a later month, or the month of the session it is booking for?
20. After a household's `valid_until` passes, or is moved earlier, may it still collect and cancel orders booked for sessions before that date?
21. May a household be closed before its `valid_until` (moved away, no longer eligible), and if so, what happens to its booked orders?
22. How long should a household's data be kept after its `valid_until` passes or it leaves the programme, and should it be deleted or anonymised?
23. Is there a maximum number of units of one product per order, or per household per session, beyond points and stock?
24. May a booked order be cancelled after its session has started, and if so, do its food and places go back at once?
25. If a household arrives after its order has become `missed`, may the volunteer hand the food over anyway, and if so, what status and points apply?
26. Must the system record the amount actually paid at collection, or only that the food was handed over?
27. If members drop after orders are booked, so the points already spent exceed the new allowance, what does `points_left` show, and may the household still collect its booked order?
28. May a session's `places`, `starts_at` or `ends_at` be changed once it has orders?
29. May the back office see orders, and cancel or collect them, or is it limited to people, products, batches, sessions and the report?
30. If a volunteer records a collection by mistake, can it be undone, and by whom?
31. What contribution_minor should a booked, cancelled or missed order show: the amount it would cost, or 0 because nothing has been paid?
32. Is there a limit on how many units of one product, or how many points, a household may take per order or per month, apart from stock and points?
33. Can a household change the items of a booked order and keep its points, when the change is made more than 12 hours before the session, instead of cancelling and booking again?
34. Do unused points carry over to the next month, or do they expire at the end of the month?
35. How short and how long may a session be, given "a few hours"?
36. Should a product's `available` show the units that can be booked for one particular session (good on that session's day), or the units good today as the brief defines it? A unit good today may expire before a later session.
37. Nobody has said a month's report can be requested before the month ends, so the current month shows partial numbers.
38. Should a household with a booked order whose session has just ended stay unable to book a new order until that order becomes `missed`?
39. Does the missed-order block stop only new orders, or also collecting and cancelling a booking the household already has?
40. Nobody has said how many orders a household may book in a month, so one household can book every session of the month until its points run out.
41. Does `places_left` count collected and missed orders as taking a place, or only booked ones?
42. Does a household created mid-month get the full month's points, or only part of them?
43. Are products with 0 `points` allowed? Are products with 0 `value_minor` allowed?
44. When a volunteer asks for orders without ?session_id, should the service return all sessions' orders, or refuse the request?
45. Can the back office give a household extra points, or take points away, for one month?
46. Nobody has said a late cancellation counts as missed, so a household that cancels 1 hour before its session loses the points, is not counted as missed, and can book again.
47. Nobody has said a limit on cancelling, so a household can cancel and rebook any number of times and no record is kept against it.
48. Nobody has said whether lists have a page size, so the list of orders is returned whole, however long it grows.
49. "A household has at most one booked order at a time": does this mean one booked order across all sessions, or one per session?
50. For the rule that blocks a household after 2 missed orders "from sessions of the last 60 days": counted back from today, from the session dates, or from the day each order became missed?
51. Nobody has said whether valid_until is required, so a household created without one can order for sessions with no end.
52. Nobody has said whether a household's name must be unique, so two households can be registered under the same name.
53. Nobody has said a note has a length limit, so a note of any length is stored and returned.
54. Nobody has said product names must be unique, so two products called "Rice" can both exist.
55. Should a household that has expired keep its past orders and points in the monthly report, or is it dropped from the report once its valid_until has passed?
56. Nobody has said value_minor must be positive, so a product created with value_minor 0 adds nothing to an order's value or contribution.
57. Is there a minimum or maximum length for a session, and a maximum number of places for one session?
58. May a volunteer cancel any household's booked order, or only one that the household asked them to cancel?
59. When a cancellation returns points, do they go back to the month the order belongs to, even if that month has already ended?
60. An order line with quantity 0: should the whole order be refused, or should the line be ignored?
