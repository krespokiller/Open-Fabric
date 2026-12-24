1. When a parcel is left, how long is it free of storage charges? Is `free_until` set to a fixed time after `left_at`, or in some other way?
2. How many days of free storage does a parcel get after it is left, and does that depend on the parcel's size?
3. When a parcel is left, how long is it free of storage charge, meaning what `free_until` is set to at that moment, and is `free_until` null before the parcel is left?
4. When is a late fee charged to the neighbour: at pickup, day by day while the parcel waits, or only when the parcel is returned? Should `late_fee_minor` show a fee on a parcel that is still waiting?
5. When a courier returns a parcel to us, do they keep the price they paid at announcement, or is it refunded to them?
6. The brief says a negative payment can never take a balance below zero, but a courier may owe up to 2000 cents. Should the office be able to take a courier's balance below zero with a negative payment, and if so, down to the same -2000 limit?
7. For the monthly report, which date decides the month of a parcel: announcement, leaving, or the closing step (pickup, return or cancel)? Should a parcel announced in May and picked up in June count in May's `parcels`, `prices_minor` and `late_fees_minor`, or in June's?
8. When is a late fee charged: at pickup or return, or does it build up while the parcel waits? Does the 1000-cent debt rule count late fees that have built up but are not yet charged?
9. Should a late fee reduce the neighbour's balance as soon as the parcel is past `free_until`, so that it counts toward the 1000-cent limit while the parcel still waits, or only when the neighbour picks the parcel up?
10. Should the report count parcels that are still `announced` or `waiting` at the end of the month?
11. Does the late fee stop after some number of days, or is there a cap on the total late fee per parcel?
12. What happens to an `announced` parcel that the courier never leaves? Does it keep its door and count toward the neighbour's limit of 5 indefinitely, and may the courier cancel it at any time?
13. Does anything happen automatically to a parcel nobody picks up once 7 days have passed, or must the courier take it back by hand?
14. Can a neighbour's balance fall without limit through late fees, or is there a floor below which some steps are refused?
15. What happens to a `waiting` parcel that nobody picks up and the courier never takes back? Does it keep its door, and does the late fee keep growing indefinitely?
16. When a courier takes a parcel back, does the courier get any money back, or does the price stay with them?
17. A negative payment may never leave a balance below zero, but a courier may owe up to 2000 cents. Should the office be refused when handing cash back to a courier who already owes us, or is the zero floor only meant for neighbours?
18. Is there a maximum late fee per parcel or per neighbour, or can a neighbour owe an unlimited amount through late fees?
19. If an announced parcel is never left, should it be cancelled automatically after some time? If so, when, and with what refund? Until then its door stays taken.
20. Does the neighbour's debt of 1000 cents or more block only new announcements, or also a courier leaving a parcel for that neighbour and the neighbour extending a parcel?
21. When a parcel is returned, does the courier get back any of the `price_minor` they paid when announcing, or is it kept in full? If late fees were already charged before the return, are they refunded?
22. Do the closed hours (23:00 to 06:00) apply only to leaving, picking up and taking back, or also to announcing, extending and cancelling?
23. Are the closed hours (23:00 to 06:00) and the Sunday rule judged in UTC, or in the local time of each town?
24. When a half refund on cancellation leaves odd cents (225 cents gives 112.5), which way should it round? Does "the customer" in the rounding rule mean the courier, who receives the refund?
25. Are the closed hours 23:00 to 06:00 UTC for all five towns, or local time in each town? Is 23:00 itself closed, and is 06:00 itself open?
26. Are the lockers closed exactly at 23:00, and are they open exactly at 06:00, or is 06:00 still closed?
27. In the monthly report, which timestamp decides the month of each count: `announced_at` for `parcels`, and `closed_at` for `picked_up` and `returned`?
28. How late can a reported `at` be, and how far into the future? What should happen to a step reported outside that range?
29. Which steps are blocked during closed hours: only leave, pickup and return, or also announce, cancel and extend?
30. In the monthly report, does a parcel announced in May and picked up in June count in May's `parcels` and June's `picked_up`? Do `prices_minor` and `late_fees_minor` for a month include parcels that are still `announced` or `waiting` when the report runs?
31. Can a step carry an `at` earlier than the step before it, for example a pickup earlier than the leave? If not, what should happen?
32. How far back may an `at` be from the moment we receive it, and may an `at` be in the future?
33. Which actions are refused during the closed hours from 23:00 to 06:00 UTC? The brief names leave, pickup and return. Are announcing, cancelling, extending and payments allowed then?
34. Do wrong codes sent while a parcel is locked add to the count or extend the lock? After the 30 minutes end, does the count start again from zero?
35. May a step's `at` be earlier than the previous step of the same parcel (for example a pickup earlier than the leave)? If so, what happens?
36. Are the closed hours the same at all five towns, and do the lockers close on other days, such as public holidays or for maintenance?
37. Is the 3-wrong-codes lock kept per parcel for everyone, or per neighbour who types the wrong codes?
38. For a cancellation, is exactly one hour after `announced_at` still a full refund?
39. Are these limits inclusive or exclusive: is a parcel late at exactly `free_until`; is the wrong-code lockout over at exactly 30 minutes; can a return happen at exactly 7 days after `free_until`; does a cancellation at exactly one hour get the full refund; and does the locker open at exactly 06:00 and close at exactly 23:00?
40. What makes a pickup "the same" when it arrives twice: the same neighbour with the same code, the same `at`, or any repeat sent after the parcel is already picked up?
41. Half refunds on cancellation come to 62.5, 112.5 and 187.5 cents for the three sizes. Should they round up or down?
42. When steps reach us out of order, for example a pickup reported with an `at` earlier than the leave, should the step be refused, accepted, or accepted only if it fits the parcel's history?
43. Does a parcel that is past its `free_until` and not yet taken back still count toward a neighbour's limit of 5?
44. Money fields are whole cents, so where does rounding actually happen, and for which customer is each direction "better"?
45. When a door is freed by a step that is reported late, should a new announcement with an `at` between the two times see the door as free, or should availability be judged by what is already known?
46. Should a neighbour who owes us 1000 cents or more still be allowed to extend a waiting parcel, or is extension blocked like a new parcel?
47. Is a parcel picked up exactly at `free_until` still free? Does a parcel picked up one minute late pay a full day's fee of 100 cents?
48. Can `at` be in the future, and if so, how far? How far in the past can `at` be, for a step reported late?
49. Can a courier announce a parcel at any of the five towns' lockers, and can a neighbour receive parcels in any town, or only in their own?
50. Is there a deadline by which a courier must leave an announced parcel, after which it is cancelled or refunded automatically? Or does it hold its door until the courier acts?
51. For the wrong-code lockout, are the 3 wrong codes counted per parcel across all neighbours, or per neighbour? Is a correct code still refused during the lockout?
52. When the office types a negative payment that would take a balance below zero, should the whole payment be refused, or only the part the balance allows?
53. If the courier never takes back a waiting parcel, does it stay waiting forever and hold its door? Who clears it, and how?
54. After the 30 minutes pass, does the wrong-code count start again from zero, so that one more wrong code locks the parcel again?
55. The rule that a negative payment can never leave a balance below zero: does it also apply to a courier who owes us, so that such a courier can never be paid cash back?
56. Is the seven days before a courier can take a parcel back counted from the stored `free_until` (after any Sunday move) or from the original time?
57. The same pickup sent twice returns the parcel unchanged. What should happen when a different neighbour sends the right code after the parcel was already picked up?
58. A cancellation after one hour gives back half the price: 62.5, 112.5 and 187.5 cents. Should the courier get 63, 113 and 188 cents, rounding in their favour?
59. Do wrong codes from any neighbour count toward the three-in-a-row limit for a parcel, or only wrong codes from the neighbour it is for?
60. When a leave, extend, return or cancel arrives twice, or after the parcel has already moved on, should it return the parcel unchanged, as a repeated pickup does, or be refused?
61. Can an amount sent as a payment have fractions of a cent, such as 20.5? If so, should it be refused or rounded, and in which direction?
62. Does a wrong code sent during the 30-minute lock restart or extend the lock?
63. If a neighbour loses their code, who can give them a new one, and should the code change when that happens?
64. Is "up to one hour after `announced_at`" inclusive, so that a cancellation exactly 60 minutes later still gets the whole price back?
65. What makes a pickup "the same pickup arriving twice": same neighbour and same code, at any time? If a different neighbour sends the right code after the parcel is picked up, what is returned?
66. If a neighbour reaches the 1000-cent debt after a parcel was already announced for them, should the courier still be able to leave that parcel, and should the neighbour still be able to pick it up?
67. Can a door be taken out of use, for example for repairs? If so, what happens to a parcel in that door?
68. May the office (admin) leave, cancel, extend or return a parcel on behalf of a courier or neighbour, or does admin only read?
69. Does the Sunday rule also apply to the first `free_until` set when a parcel is left? When an extension lands on a Sunday, is the 48 hours added before or after the move to Monday?
70. Can locker doors be added or removed after the locker is created?
71. May a courier announce to any locker, or only to lockers in their own town? May a neighbour's parcels go to a locker in another town?
72. Can one person be both a courier and a neighbour, or must they have two accounts?
73. If a courier or neighbour leaves or loses their key, should they be deactivated? What happens to their open parcels?
74. Can one person be both a courier and a neighbour, or must each person have only one role?
75. Are couriers and neighbours tied to a town, so that a courier may only announce to lockers in their town, or may a parcel go to any locker for any neighbour?
76. If a parcel was left, picked up or cancelled by mistake, is there a way for the office to correct it, and who may do it?
77. When a door breaks or is taken out of use, how does the office take it out of allocation, and what happens to a parcel already in it?
78. Can a courier or neighbour be deactivated, for example when they stop working with us? What happens to their open parcels and their `api_key` then?
79. Can one person be both a courier and a neighbour, or is each person one role only?
80. Can a locker's doors be added, removed or resized after the locker is created?
81. Can a door be taken out of service, for example when it is broken, and what happens to a parcel already assigned to it? Can a locker's doors be changed after it is created?
82. Should anybody be told when a parcel is waiting, or when its free time is about to end, such as the neighbour or the courier?
83. Can people be deactivated or deleted, for example when a courier stops working? What happens to their parcels and balance then?
84. When two parcels have the same announcement time, which one comes first in the list?
85. If someone loses their api_key, how is it reissued, and does the old key stop working at once?
86. Are the prices of 125, 225 and 375 cents the same in all five towns?
87. For the monthly report, which date decides which month a parcel belongs to: `announced_at`, `left_at` or `closed_at`?
88. Can a payment be zero, and is there a maximum amount for a single payment?
89. Does the report's `parcels` count include parcels that are still announced or waiting in that month, or only parcels that have closed?
90. Do the report's `prices_minor` and `late_fees_minor` include returned parcels and parcels still open? Do late fees that have built up but are not yet charged count?
91. Is there a limit on how many parcels a courier may announce per day or have open at one time?
