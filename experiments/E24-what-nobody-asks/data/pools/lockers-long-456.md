1. The brief never says how long storage is free after a parcel is left: what is the first `free_until`, counted from which moment, and is it the same for every parcel and every town?
2. How long is the free storage period, and is it counted from `left_at` or from `announced_at`? The brief says storage is free until `free_until`, but not what the first `free_until` is.
3. When a parcel is left in its door, how long is it free to store? Is that period the same for every size, every locker and every neighbour?
4. Is a late fee charged only when the neighbour picks the parcel up, or does it build up day by day while the parcel waits, and then when does `late_fee_minor` change?
5. Is the late fee charged only at pickup, or does it build up each day while the parcel waits and come off the neighbour's balance before pickup?
6. When does a late fee become the neighbour's debt: each day as it passes (so their balance drops while the parcel waits), or only when the parcel is picked up or returned? Does that answer also decide whether the 1000-cent limit for new parcels includes late fees not yet charged?
7. Is there a cap on late fees, for example after a certain number of days, or do they keep growing until the parcel is picked up or returned?
8. Do late fees stop at some point, for example when the courier takes the parcel back or when the 7-day return window opens?
9. When the courier takes a parcel back, what happens to the late fees the neighbour already built up during the seven days: are they kept, or waived because the returned parcel costs no late fee?
10. When nobody picks up a parcel, is its return automatic once 7 days have passed, or must the courier take it back, and what happens if they never do?
11. When a courier takes a parcel back, is the price they paid at announcement refunded to them, or do they lose it?
12. When the courier takes a parcel back, is the courier's price refunded, or kept?
13. When a parcel is taken back, does the courier get any part of the price they paid at announcement back?
14. After 7 days past `free_until`, does a parcel go back to the courier automatically, or only when the courier takes it back?
15. Is there a maximum late fee for one parcel, in days or in cents? Or does it keep growing until the parcel is picked up or taken back?
16. What happens to an `announced` parcel that the courier never leaves in a door: is there a time limit after which it is cancelled or its door is released, or does the door stay taken?
17. If a courier retries an announcement after losing the connection, should the second call return the first parcel, or create a second parcel and charge again?
18. If nobody picks up a parcel, must the courier take it back, or should it go back to the courier automatically once the seven days have passed?
19. When a negative payment would take a balance below zero, should the whole payment be refused, or should only the part that fits be paid out?
20. Should leave, extend, return and cancel also return the same parcel unchanged when repeated, as pickup does, or should a repeat be refused?
21. A parcel picked up exactly at its `free_until`: is that on time or one day late? Is an extension still allowed at exactly `free_until`?
22. May a courier reach exactly −2000 cents, with only the announcement that goes below −2000 refused, and is the check made on the balance after the charge?
23. If a repeated pickup arrives from a different neighbour, or with a different `at`, is it still the same pickup?
24. The courier may take a parcel back "at least 7 days" after `free_until`. Is exactly seven days after `free_until` enough? Is `free_until` the value after any extension?
25. Is a neighbour who owes exactly 1000 cents already refused new parcels, and does the same debt rule stop leaving or extending a parcel that was already announced for them?
26. Is the count of wrong codes kept per parcel for all neighbours together, or per neighbour for each parcel?
27. In the monthly report, which moment puts a parcel in the month: when it was announced, when it was left, or when it was closed? Please answer for `parcels`, `picked_up` and `returned` separately.
28. Is "up to one hour after `announced_at`" still a full refund at exactly 60 minutes, and how is the half refund rounded (for example 125 becomes 62 or 63 cents)?
29. Does a correct code reset the count of wrong codes in a row?
30. In the monthly report, do `picked_up` and `returned` count parcels picked up or returned in that month, or parcels announced in that month that are picked up or returned now?
31. Are any other amounts than the half refund ever rounded, and if so, which ones?
32. During the 30-minute lock, does a wrong code count again and restart the 30 minutes?
33. In the monthly report, are parcels still announced or waiting included in `prices_minor` and `late_fees_minor`, given the sums are "as they stand now"?
34. Are the closing hours 23:00 to 06:00 in UTC, or in local time in each town, and do all five towns share one time zone?
35. During the 30-minute lock, can the courier still take the parcel back?
36. In the monthly report, does `late_fees_minor` count fees charged during the month, even on parcels announced in an earlier month?
37. Is 23:00 itself a closed moment, and is 06:00 itself an open moment?
38. Must the six-digit code be unique among waiting parcels in the same locker, or across all lockers, and what should happen if two parcels get the same code?
39. Wrong codes: when three wrong codes come in a row for one parcel, do wrong codes from different neighbours count together, or only those from the same neighbour?
40. Are announcing, extending and cancelling allowed during the closing hours, or only leaving, picking up and taking back?
41. Are the closing hours 23:00 to 06:00 UTC in every town, or does each town have its own local hours?
42. Does a correct code reset the count of wrong codes?
43. Is "Sunday" judged in UTC or in the local time of each town?
44. Does the closure also stop announcing, extending and cancelling, or only leaving, pickup and return?
45. During the 30-minute lock, is a correct code refused? Does a wrong code sent during the lock count toward the count or extend the lock?
46. When a `free_until` lands on a Sunday after an extension, is the 48 hours added first and the Monday move applied after, or is the Monday move applied to the old `free_until` before the 48 hours?
47. Is 23:00:00 itself closed, and is 06:00:00 itself open?
48. When the 30 minutes end, does the count start again at zero, or does one more wrong code lock the parcel again at once?
49. May a parcel be picked up or extended at exactly its `free_until`, or is that already too late?
50. How old can an `at` be, and how far ahead of the server clock can it be, before we refuse it?
51. Does a code sent for a parcel that is not `waiting` (announced, picked up, returned or cancelled) count as a wrong code?
52. Are the 3 wrong codes in a row counted for each parcel across all neighbours who try it, or separately for each neighbour?
53. Must each step's `at` be no earlier than the step before it, for example a leave not earlier than `announced_at`, and what should happen if it is?
54. What makes two pickups "the same"? Same neighbour and code, same time, or any repeat? If the parcel is already picked up and a different neighbour sends the right code, should that be refused, or answered with the parcel as it is?
55. Does a wrong code sent during the 30-minute lockout count as another wrong code, and does it restart the lockout?
56. Should a neighbour be tied to a town or to particular lockers, so that parcels can only be announced to them at lockers in their own town?
57. If a leave, extend, return or cancel is sent twice, should the second one return the parcel unchanged, or be refused?
58. Does a wrong code sent during the closing hours, when pickup is refused anyway, count as a wrong code?
59. Can a courier announce a parcel to any neighbour in any town?
60. Exactly which times are closed: is 23:00 closed and 06:00 open, as the brief reads, with nothing else at those two exact moments?
61. Is a correct code accepted at exactly 30 minutes after the third wrong code, or only after that?
62. Can the back office act for a courier or a neighbour, for example cancelling a parcel for a courier, or picking up or returning a parcel for a neighbour who lost the code?
63. Do all five towns' lockers close at the same hours, every day of the year?
64. What counts as "the same pickup" arriving twice: the same neighbour and the same code, and what happens to a repeat that comes after the parcel was taken back or picked up by another neighbour?
65. Does the limit of 5 parcels for a neighbour count their parcels across all lockers together, or per locker?
66. Are announce, cancel and extend also blocked from 23:00 to 06:00, or only leave, pick up and return?
67. Can a parcel be left, picked up or taken back with an `at` earlier than the step before it, for example a leave earlier than the announcement, and should that be refused?
68. When a neighbour owes 1000 cents or more, should that also stop a courier from leaving an already announced parcel for them, or from the neighbour extending a parcel?
69. Can the back office carry out the steps of a courier or neighbour (leave, pick up, return, cancel, extend), or only its own actions such as creating people, payments and lockers?
70. Can a parcel for a neighbour go into a locker in any town, or only into lockers in the neighbour's own town?
71. Can a neighbour's balance go as far below zero as late fees take it, or is there a lower limit for neighbours too?
72. For a cancellation, is a cancel at exactly one hour after `announced_at` still a full refund?
73. Can a neighbour on a parcel be changed after the parcel is announced?
74. When the office types a negative payment larger than the balance, should it be refused, or taken only down to zero?
75. When a cancellation gives back half the price, an odd amount (for example 125 cents, half is 62.5) needs a rounding choice. Which cent does the courier get?
76. Can the back office override any rule, such as the courier debt limit, the neighbour debt limit, the 5-parcel limit, the wrong-code lockout or the closing hours?
77. A half refund on cancellation leaves 62.5, 112.5 and 187.5 cents. Should the courier get the rounded-up cent in that case, or should the office keep it?
78. Where can an amount with a fraction of a cent come from (payments, prices, refunds, late fees)? For each one, which side is "the customer" for the rounding rule?
79. Can the back office cancel, return or correct a parcel on behalf of a courier, and can it reverse a late fee or a payment that was entered by mistake?
80. Does "up to one hour after `announced_at`" include a cancellation at exactly one hour?
81. When the office types a negative payment that would take a balance below zero, should the whole payment be refused, or reduced so the balance stops at zero?
82. When a courier stops working for us, what happens to their announced and waiting parcels, and to their balance?
83. If prices or the late fee change later, do parcels already announced keep the old price and rate?
84. If a locker reports a step with a time earlier than the previous step for that parcel (for example a pickup before the leave), or a time in the future, should it be refused or accepted?
85. When a neighbour stops using the service, what happens to their waiting parcels, and does a balance they owe us stay on the books?
86. Is an extension refused when `at` is exactly `free_until`, and is a pickup at exactly `free_until` charged a late fee?
87. Is there a limit on how late a locker may report a step, for example a step reported two days after it happened?
88. Can one person be both a courier and a neighbour, or must they have two separate records?
89. Does "at least 7 days" include a take-back at exactly 7 days after `free_until`?
90. Can a door be taken out of service (broken, being repaired)? If so, what happens to a parcel that is already in it, and who decides?
91. Can a door be taken out of service, for example when it is broken, and what happens to a parcel that is in that door at the time?
92. For the monthly report, which time decides the month of a parcel: `announced_at`, `left_at` or `closed_at`?
93. If a courier or neighbour leaves, or a key is lost, how do we end their access? What happens to their waiting parcels and their balance?
94. Should a monthly report for a past month stay fixed once the month is over, or should it change when a parcel later moves on, for example a pickup in the next month?
95. Does the report's `parcels` count include parcels that are still announced or waiting when the report is run?
96. When a step is refused, what must the courier, neighbour or locker be told? For example, is a wrong code different from a lock after three wrong codes, and is closed hours different from owing money?
97. In the monthly report, does a parcel count in the month it was announced, the month it was left, or the month it was closed?
98. Does a returned parcel's price count in `prices_minor`, and does a late fee count in the month it was charged or the month of pickup?
99. In the monthly report, do the `parcels` count and the sums include parcels that are still `announced` or `waiting` at the time of the report?
100. If a door breaks or is out of use, can it be taken out of service, and what happens to the parcel that is in it or assigned to it?
101. In the monthly report, are the price of a parcel that was returned and the late fee of a parcel that is still waiting counted in `prices_minor` and `late_fees_minor`?
102. If a courier's or neighbour's `api_key` is lost or leaked, should it be replaced, and should the old key stop working at once?
103. Can one real person be both a courier and a neighbour, and should they have two records with two balances?
104. Should the parcel list return everything at once, or is there a limit or paging for large lists?
