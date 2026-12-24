1. How long is a parcel free after a courier leaves it, and does that period depend on the parcel size or the locker?
2. A parcel left on Monday at 10:00 UTC is free to collect until Thursday at 10:00 UTC, which is 72 hours. Is that right?
3. How many days of free storage does a parcel get after it is left in its door, and does that period differ by parcel size?
4. A courier announces a small parcel for 125 cents, the neighbour never picks it up, and the parcel goes back to the courier. The courier gets nothing back and the 125 cents stay spent. Is that right, or should the courier get the price back on a returned parcel?
5. When a parcel is left in its door, how long is it free before late fees start, and does that length depend on the parcel size or on the town?
6. A courier announces a small parcel (they pay 125 cents), it is left, nobody picks it up, and the courier takes it back. The courier keeps the 125 cents and gets nothing back. Is that right?
7. Is the late fee charged only when the neighbour picks up the parcel, or does it build up on their balance every day the parcel waits?
8. A courier whose parcel is taken back 7 days after its free time keeps the 225 cents charged for a medium parcel at announcing, and gets nothing back. Is that right?
9. Is a late fee charged once, when the parcel is picked up, or does it build up each day while the parcel waits? If it builds up, does an unpaid late fee count toward the 1000-cent limit on new parcels for that neighbour?
10. A parcel that is announced but never left in the locker keeps its door and counts toward the neighbour's limit of five parcels forever, because nothing closes it. Should such a parcel expire or be cancelled after some time?
11. When a courier takes a returned parcel back, is the price they paid at announcement refunded to them, or do they keep it?
12. A small parcel left on Monday at 10:00 is free until Thursday at 10:00, which is 3 free days. Is 3 free days right?
13. Is there a maximum late fee per parcel, or can it keep growing for as long as the parcel waits?
14. A parcel that is announced and never left stays open with no time limit, holding its door and one of the neighbour's five places, until the courier cancels it. Is that right?
15. Are the closed hours (23:00 to 06:00) in UTC or in the local time of each town?
16. A neighbour who picks up a parcel three weeks after its free time pays 2100 cents in late fees, and there is no maximum. Should late fees have a cap?
17. In the monthly report, which moment decides the month of a parcel: announced, left, or closed (picked up, returned or cancelled)? If a parcel is announced in May and picked up in June, is it counted in both months or only one? Do `prices_minor` and `late_fees_minor` include parcels that are still waiting?
18. A neighbour who picks up a parcel 10 days after its free time pays 1000 cents at that moment, with no maximum, and no late fee is added while the parcel waits. Is that right?
19. Does a parcel go back to the courier automatically 7 days after its free time, or only when the courier takes it back? If nobody collects it and the courier never takes it back, does its door stay taken?
20. A neighbour can try 3 codes every 30 minutes on each parcel, on any parcel in any locker, with no limit on how many parcels they try. Is that right?
21. Besides leave, pickup and return, are announce, extend, cancel and payments also refused during the closed hours?
22. A neighbour with 5 parcels waiting that nobody picks up cannot receive a sixth parcel until the courier takes the first ones back, which is at least 7 days after their free time. Is that right?
23. Are the closed hours (23:00 to 06:00) and the Sunday rule for `free_until` measured in UTC or in the towns' local time? Is 23:00 itself closed, and is 06:00 itself open?
24. Someone who sends 3 wrong codes for a parcel locks it for 30 minutes for everyone, so the neighbour it is for gets "too many wrong codes" even with the right code. Is that right?
25. Do announcing, extending and cancelling also stop between 23:00 and 06:00, or only leaving, picking up and taking back?
26. At 23:30 UTC a courier can still announce or cancel a parcel, and a neighbour can still extend one; only leave, pickup and return are refused then. Is that right?
27. When the courier takes back an unclaimed parcel, is the price they paid refunded to their balance?
28. Three wrong codes lock a parcel for 30 minutes for everyone, including the right neighbour, and the count belongs to the parcel, not to the person typing: two wrong codes on Monday and one on Friday lock it. Is that right?
29. During closed hours, may couriers still announce, cancel or extend a parcel, and may the office still type payments?
30. The 30-minute lock and the late fee are counted from the time the caller sends, so a pickup sent with a time 31 minutes later is allowed at once, and a pickup sent with a time before free_until pays no late fee. Should times far from the real time be refused?
31. Is a time of exactly 23:00:00 already closed, and is exactly 06:00:00 already open?
32. A courier can announce a parcel, or a locker can report a leave, with a time a month in the past or a month in the future, and the service accepts it and runs free storage from that time. Is that right?
33. If a neighbour owes 1000 cents or more, can a courier still leave a parcel that was already announced for that neighbour, or is only a new announcement refused?
34. A courier can announce or cancel a parcel at 23:30 UTC, and a neighbour can extend a waiting parcel then, while nobody can leave, pick up or take back a parcel at those hours. Is that right?
35. When is a late fee added to the neighbour's balance: when the parcel is picked up, or as it accrues while the parcel waits?
36. An announced parcel that is never left keeps its door and its place in the neighbour's limit of 5 forever, and the courier's money stays charged. Is that right?
37. Can an `at` be later than the real current time? How far in the past can an `at` be and still be accepted?
38. A parcel due Friday at 10:00 UTC, extended by its neighbour on Thursday, becomes due Monday at 10:00 UTC, with the 48 hours counted from the old due time and not from the extension. Is that right?
39. Is there a limit on how far a neighbour's balance can go negative through late fees, or can it keep going down?
40. The office hands back 250.5 cents in cash and the neighbour's balance goes down by 250 cents. Should it go down by 251 cents, the amount better for the customer?
41. Is there a cap on late fees, such as a maximum number of days or an amount, for a parcel that nobody collects and the courier never takes back?
42. A courier can announce or cancel a parcel at 23:30 UTC, when the lockers are closed. Is that right?
43. If a step's `at` is earlier than the step before it (for example a pickup before the parcel was left), should it be refused, or accepted as it happened?
44. If a courier sends the same announcement twice, the service creates two parcels, uses two doors and takes the price twice. Is that right?
45. For the monthly report, which time decides the month of each count: announced_at, left_at or closed_at?
46. The monthly report counts a parcel in the month it was announced, and it includes parcels still announced or waiting. A parcel announced on 30 May and picked up in June counts in May. Is that right?
47. Must the courier take back a parcel that nobody collects, or should it go back to the courier automatically once 7 days have passed since `free_until`?
48. A neighbour can extend a waiting parcel at 23:30 UTC, when the lockers are closed. Is that right?
49. Are the 48 hours of an extension added to the current free time, or counted from the time of the extension? Is an extension at exactly the free time still allowed?
50. A courier can announce a parcel for any neighbour into any locker, including a locker in another town. Is that right?
51. Do parcels that are still announced or waiting count in the report's `parcels` number and in its money sums, or only the closed ones? If a parcel changes after the month ends, does that month's report change too?
52. A courier can record any step with any time: one before the parcel was announced, one a year in the future, or one with a time zone other than UTC such as +02:00, and the service accepts it. Should these be refused?
53. When a parcel is announced, which doors count as free: those free at its announcement time `at`, or those free when the message arrives, given that lockers report late?
54. A courier can announce a parcel into any of the five lockers, including lockers in other towns. Is that right?
55. Can a neighbour who owes us money extend a parcel?
56. A parcel picked up one minute after its free time costs the neighbour 100 cents, charged at pickup, and nothing is charged while it waits. Is that right?
57. Are the three wrong codes counted per parcel across all neighbours, or per neighbour? Does a right code reset the count?
58. A locker that resends a leave which already went through gets "409, only an announced parcel can be left" instead of the parcel. Should a repeat return the parcel as it is, as a repeated pickup does?
59. If a locker reports a step whose `at` is earlier than the step before it for the same parcel (for example a leave earlier than the announcement), or later than the server's time, should it be accepted, refused, or handled some other way?
60. The May report counts a parcel announced on 30 April and picked up on 2 May under April, and it counts a parcel announced in May that is still waiting in May's parcels and prices. Is that right?
61. Does a wrong code count when a neighbour who is not the parcel's neighbour sends it?
62. A courier can leave a parcel with a time earlier than its announcement, or a time months in the future, and the service accepts it. A cancel with a time before the announcement gets the whole price back. Is that right?
63. During the 30-minute lock, do wrong codes add to the count? When the lock ends, does the count start again from zero?
64. A courier who leaves the company keeps working with the same key, since there is no way to switch a key off or issue a new one, and a lost key cannot be looked up again. Is that right?
65. After 3 wrong codes, is a correct code also refused during the 30-minute lockout? Does a wrong code sent during the lockout extend it, and when the lockout ends, does the count of wrong codes start again at zero?
66. The back office can see all parcels but cannot leave, cancel, return or pick up a parcel on anyone's behalf. Is that right?
67. During the 30-minute lock, is a correct code also refused?
68. A broken door stays open for new parcels, since there is no way to take a door out of service once the locker exists. Is that right?
69. What makes a pickup "the same pickup" that arrives twice: the same code and neighbour, and how close in time? What happens if a second, different neighbour sends the right code to an already picked-up parcel?
70. Two wrong codes on Monday and one wrong code on Friday lock the parcel, because the count of wrong codes never expires. Is that right?
71. Is the count of wrong codes kept per parcel across all neighbours, or per neighbour for each parcel?
72. If the office types the same payment twice, the person's balance is credited twice. Is that right?
73. After the 30-minute lock ends, does the count of wrong codes start again from zero, or does the next wrong code lock the parcel again straight away?
74. The parcel list returns every matching parcel in one answer with no page size, so the back office list keeps growing. Is that right?
75. A half refund on cancellation can be a half cent (for example 62.5). Should it round up or down, and does the rounding favour the courier? Is exactly one hour after announced_at still the whole price?
76. A locker that sends "leave" again for a parcel already waiting gets an error, and a repeated pickup with a different time also gets an error, while a repeated pickup with the same code and time is answered as done. Is that right?
77. What makes a second pickup "the same pickup": the same neighbour, the same code, or the same `at`? If a different neighbour sends the right code for a parcel that is already picked up, what should happen?
78. A parcel announced on 31 May and picked up on 2 June counts in May's report, with its late fee included. Is that right?
79. What makes a pickup the "same pickup" when it arrives twice: the same neighbour, the same code, the same time, or something else? If a different neighbour sends the right code for a parcel already picked up, what should happen?
80. A neighbour who owes 990 cents can pick up a parcel 3 days late and then owes 1290 cents, and nothing caps how far late fees can take the debt. Is that right?
81. At exactly `free_until`, is the parcel still free, and can the neighbour still extend it at that moment?
82. When the office hands back 150.5 cents in cash, the balance drops by 150 cents, not 151. Is that right, or should the customer get the extra half cent?
83. A half refund on a cancellation is 62.5 cents for a small parcel, 112.5 for a medium one and 187.5 for a large one. Is the courier the "customer" whose side we round to, so that these become 63, 113 and 188 cents?
84. A locker's doors cannot be changed after it is created, and a locker cannot be deleted. Is that right?
85. When a courier takes a parcel back, does the courier get any of the price back?
86. A courier or neighbour who leaves the business cannot be deactivated, and their key works forever. Is that right?
87. Is the Sunday rule decided in UTC or in local time, and does it also move the first `free_until` that is set when the parcel is left, not only after an extension?
88. The back office can add any amount, however large, to anyone's balance, with no upper limit. Is that right?
89. When the office types a negative payment larger than what a person has, should the whole payment be refused, or should the balance be taken down to zero with the rest left unpaid?
90. Is a cancellation at exactly one hour after `announced_at` still "up to one hour" and so a full refund? Is the hour measured to the `at` of the cancellation?
91. Can a neighbour receive parcels at any of the five towns' lockers, or only at lockers in their own town?
92. May a neighbour extend a parcel at the exact moment `free_until` arrives, or is the extension refused from that moment on?
93. A half refund of 125 or 225 cents gives a half cent. Should it be rounded up (63 and 113 cents)? Which party is "the customer" in the rounding rule?
94. How does the office take a door out of use, and what happens to a parcel that is already in that door? Can doors or lockers be added or removed after they are created?
95. May a courier announce a parcel for a neighbour who lives in a different town from the locker, and may every courier use every locker?
96. Is a courier balance of exactly -2000 cents still allowed? Is the limit checked on the balance after the price is taken?
97. If a step's `at` is earlier than the step before it (for example a leave earlier than the announce) or in the future, should it be accepted or refused?
98. If a courier never leaves an announced parcel, should it keep its door forever, or should the system release the door after some time?
99. Is a parcel for a neighbour allowed in any locker, or only in lockers in that neighbour's town? Can a courier leave parcels in any locker?
100. When the office has to fix a mistake (a wrong neighbour, a wrong price, or a parcel that is stuck), who may do it, and should the fix be recorded?
101. Can a door be taken out of use, for example when it is broken or being repaired? If so, what happens to a parcel already in that door, and how is the door brought back?
102. In the monthly report, which moment decides the month of a parcel: announcement, leaving, pickup or return? Are parcels still announced or waiting counted in `parcels` and in the sums, or only those closed in that month?
103. When a courier or a neighbour leaves us, what happens to their balance, their waiting parcels and their `api_key`, and how does the office correct a mistaken payment or announcement?
