1. How is `free_until` set when a parcel is left: how many days of free storage does a neighbour get, and is it counted from the moment of leaving, from the announcement, or from something else? Is it `null` before the parcel is left?
2. How many days of free storage does a parcel get after it is left, and does that period start at the `at` of the leave?
3. How many days is storage free after a parcel is left, and is that period counted from `left_at` or from `announced_at`?
4. Is the late fee charged only when the neighbour picks the parcel up, or does it build up while the parcel waits and count against the neighbour's balance right away (for the 1000-cent limit and for the report)?
5. When a neighbour picks up a parcel late, is the late fee charged then, and should `late_fee_minor` show a fee that is building up while the parcel is still waiting?
6. When is a neighbour's late fee charged: at pickup, at return, or day by day while the parcel waits? If the courier later takes the parcel back, are late fees already charged on it refunded?
7. Is there a maximum late fee, in days or in cents, for a parcel that waits a long time before the courier takes it back?
8. An extension adds 48 hours, so what is the `at` in the extend request for: must it come before `free_until`, or is it only the time the extension happened?
9. When a courier takes a parcel back, do they get the announcement price returned, or do they keep it?
10. When a courier takes a waiting parcel back, do they get their announcement price returned, or only when they cancel?
11. Are announcing, extending and cancelling also refused between 23:00 and 06:00, or only leaving, picking up and returning?
12. Is there a maximum late fee per parcel, or does the daily fee keep growing for as long as the parcel stays waiting?
13. In the monthly report, which timestamp decides which month a parcel belongs to: `announced_at`, `left_at` or `closed_at`?
14. Are the closing hours the same in all five towns, and is exactly 23:00 closed and exactly 06:00 open?
15. In the monthly report, which timestamp decides the month for each count: `announced_at`, `left_at`, or the `closed_at` of pickup and return? Do parcels that are still open (announced or waiting) count in `parcels` and in the fee sums?
16. In the monthly report, do parcels still `announced` or `waiting` count in `parcels` and in the price and late-fee sums, or only parcels that were picked up or returned?
17. If a locker reports a step with an `at` earlier than the parcel's previous step, or later than the present, should we refuse it or accept it?
18. Which actions are blocked during the 23:00 to 06:00 closure: only leave, pickup and return, or also announce, extend and cancel? Are these hours UTC or the local time of each town, and is 23:00 itself closed and 06:00 itself open?
19. Between 23:00 and 06:00 the brief blocks leave, pickup and return; are announce, extend and cancel allowed in that window, and is a step whose `at` falls in it refused?
20. When the courier takes a parcel back, is the announcement price refunded to them, or does it stay charged?
21. How old can an `at` be when a locker reports late, and can `at` be in the future? Can an `at` be earlier than the parcel's previous step (for example, a pickup before `left_at`)?
22. Lockers report late, so can a step's `at` be earlier than the step before it (for example a leave before the announcement), or later than the moment we receive it? Which of these must be refused?
23. For the monthly report, which moment places a parcel in a month: `announced_at`, `left_at` or `closed_at`?
24. A half refund on cancellation can be a fraction of a cent (62.5). Should it round to 63 or 62? In this case, is "the customer" the courier?
25. If an announced parcel is never left, is there a time after which it is cancelled or its door released, or does it hold its door and its neighbour's slot until someone acts?
26. Do parcels still `announced` or `waiting` at the end of the month count in `parcels`, and in the sums of `prices_minor` and `late_fees_minor`?
27. At exactly `free_until`, is the parcel still free of late fees, and can it still be extended and picked up without a fee?
28. Does the three-wrong-codes count belong to the parcel, across all neighbours who try it? Do wrong codes sent during the 30-minute lock count, and after the lock ends does the count start again from zero?
29. Do parcels that were returned count in `prices_minor`, given that the courier may have been refunded?
30. For the wrong-code lock: is the count kept per parcel or per neighbour? Does a right code reset the count? Do wrong codes sent during the 30-minute lock count or extend it? After the lock ends, does the next wrong code start again at 1?
31. What makes two pickups "the same pickup", and if a different neighbour sends the right code after the parcel is already picked up, is it refused?
32. Can a neighbour who owes us 1000 cents or more still extend a waiting parcel, or only pick it up?
33. If someone other than the neighbour the parcel is for sends the right code, and the parcel has already been picked up, should the call return the parcel as it is, or be refused?
34. Can the admin see the `code` of a waiting parcel, or does "everybody else gets `null`" include the admin?
35. Is a courier at exactly -2000 cents still allowed to announce, and is the limit checked against the balance after the announcement price is taken?
36. Is a neighbour tied to one town or a set of lockers, so that parcels can only go to those lockers? Can any courier announce to any locker?
37. Does a pickup at exactly `free_until` count as on time (no late fee), and is an extension sent at exactly `free_until` still allowed?
38. When the office types a cash-back payment larger than the balance, should the whole payment be refused, or should the part that fits be paid?
39. How long may an `announced` parcel hold a door before it must be left or cancelled? Should an announced parcel ever expire on its own?
40. Does a cancellation at exactly one hour after `announced_at` still give back the whole price?
41. After 3 wrong codes, is the right code also refused for the 30 minutes, and do wrong codes from different neighbours add up on the same parcel?
42. What happens when a door is broken or blocked? Who can take it out of use, and what happens to a parcel already in that door?
43. Can a neighbour who owes 1000 cents or more still extend a waiting parcel, given that the brief only stops new parcels for them?
44. What makes two pickups "the same" when the second one arrives: same neighbour and same code, and does a different `at` matter? If a different neighbour sends the right code after the parcel is already picked up, what should happen?
45. Can the back office correct a parcel's steps, such as a wrong door, a wrong neighbour, a wrong `at`, or a mistaken late fee? Or are those cases only fixed by cancel or return?
46. Can a door be taken out of use, for example when broken? If so, who decides, and what happens to the parcel already in it?
47. Apart from pickup, what should happen when a locker sends the same leave, extend, return or cancel twice?
48. If a courier declares a size that does not fit the door it is put in, who decides, and is the parcel refused at leave, or is its size changed?
49. Can a person be deactivated, such as a neighbour who moves out or a courier who stops? What happens to their waiting parcels and their balance?
50. Half refunds on a cancellation come to 62.5, 112.5 and 187.5 cents: should they round up to 63, 113 and 188?
51. Can a courier take a parcel back at exactly 7 days after `free_until`, or only after more than 7 days?
52. If someone loses their `api_key`, how is a new one issued, and does the old key stop working at once?
53. Are neighbours tied to one town or locker, or can a courier announce a parcel for any neighbour into any locker?
54. Is the one-hour window for a full-price cancellation inclusive of exactly 60 minutes after `announced_at`, measured to the `at` of the cancel?
55. Can a door be taken out of use, for example when it is broken, and what happens to a parcel already in it or announced to it?
56. A courier may owe up to 2000 cents. Is that the only restriction on a courier who owes money, or are they also blocked from leaving, returning or cancelling?
