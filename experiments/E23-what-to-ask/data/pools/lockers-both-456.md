1. How is `free_until` set when a parcel is left: how many days of free storage does a neighbour get, and is it counted from the moment of leaving, from the announcement, or from something else? Is it `null` before the parcel is left?
2. A courier can announce a parcel with a time in the future (for example 2031-05-10T18:20:00Z), cancel it right away, and get the full 125 cents back, because the cancel refund is worked out from the time they sent for the announcement. Is that right?
3. How many days of free storage does a parcel get after it is left, and does that period start at the `at` of the leave?
4. A neighbour who picks up a parcel 100 days after its free time owes 10,000 cents in late fees, and there is no maximum. Is that right?
5. How many days is storage free after a parcel is left, and is that period counted from `left_at` or from `announced_at`?
6. A courier announces a parcel and never leaves it in the locker. It stays "announced" forever, keeps its door, and counts toward the neighbour's five parcels. Is that right?
7. Is the late fee charged only when the neighbour picks the parcel up, or does it build up while the parcel waits and count against the neighbour's balance right away (for the 1000-cent limit and for the report)?
8. If a stranger sends three wrong codes for a parcel, nobody can pick it up for 30 minutes, including the neighbour it is for, who then gets refused even with the right code. Is that right?
9. When a neighbour picks up a parcel late, is the late fee charged then, and should `late_fee_minor` show a fee that is building up while the parcel is still waiting?
10. A courier announces a parcel and never leaves it in a door. It stays announced forever, keeps its door, and counts toward the neighbour's limit of five. Is that right?
11. When is a neighbour's late fee charged: at pickup, at return, or day by day while the parcel waits? If the courier later takes the parcel back, are late fees already charged on it refunded?
12. A courier announces a parcel at 10:00 and cancels it at 16:00, but sends 10:00 as the time of the cancellation, and gets the full 125 cents back for a small parcel. Is that right?
13. Is there a maximum late fee, in days or in cents, for a parcel that waits a long time before the courier takes it back?
14. A neighbour who picks up a parcel 60 days after its free time pays a late fee of 6000 cents, with no upper limit. Is there a maximum late fee?
15. An extension adds 48 hours, so what is the `at` in the extend request for: must it come before `free_until`, or is it only the time the extension happened?
16. A parcel left on Monday at 10:00 UTC is free until Thursday at 10:00 UTC, which is 72 hours. Is that right?
17. When a courier takes a parcel back, do they get the announcement price returned, or do they keep it?
18. A courier records that they left a parcel three days ago. The free time has already run out, so the neighbour who picks it up at once pays a 100 cent late fee. Is that right?
19. When a courier takes a waiting parcel back, do they get their announcement price returned, or only when they cancel?
20. A parcel left on Monday at 10:00 gets 3 days of free storage, until Thursday at 10:00. The brief gives no base period, so is 3 days right?
21. Are announcing, extending and cancelling also refused between 23:00 and 06:00, or only leaving, picking up and returning?
22. After 3 wrong codes a parcel is locked for 30 minutes, measured by the `at` sent in the next request. A neighbour who sends a time 31 minutes later can try again straight away. Is that right?
23. Is there a maximum late fee per parcel, or does the daily fee keep growing for as long as the parcel stays waiting?
24. A courier you no longer employ keeps their key and can still announce parcels and take them back, because the service has no way to switch a person off. Is that right?
25. In the monthly report, which timestamp decides which month a parcel belongs to: `announced_at`, `left_at` or `closed_at`?
26. A parcel that the courier takes back after 7 days keeps the 125 cents the courier paid, with no refund to the courier. Is that right?
27. Are the closing hours the same in all five towns, and is exactly 23:00 closed and exactly 06:00 open?
28. A courier can record a parcel as left at 09:00 UTC when it was announced at 18:00 UTC the same day. Is that right?
29. In the monthly report, which timestamp decides the month for each count: `announced_at`, `left_at`, or the `closed_at` of pickup and return? Do parcels that are still open (announced or waiting) count in `parcels` and in the fee sums?
30. A courier takes back a parcel 7 days after its free time and keeps the 125 cents they paid to announce a small one. Is that right?
31. In the monthly report, do parcels still `announced` or `waiting` count in `parcels` and in the price and late-fee sums, or only parcels that were picked up or returned?
32. A parcel that is announced and never left stays active for ever, holding a door and one of the neighbour's five places. Should it be cancelled automatically after some time?
33. If a locker reports a step with an `at` earlier than the parcel's previous step, or later than the present, should we refuse it or accept it?
34. A locker's doors are fixed when it is created. A broken door cannot be taken out of use, and a door cannot be added later. Is that right?
35. Which actions are blocked during the 23:00 to 06:00 closure: only leave, pickup and return, or also announce, extend and cancel? Are these hours UTC or the local time of each town, and is 23:00 itself closed and 06:00 itself open?
36. A neighbour picks up a parcel 60 days after its free time and owes 6000 cents in late fees, with no cap. Is that right?
37. Between 23:00 and 06:00 the brief blocks leave, pickup and return; are announce, extend and cancel allowed in that window, and is a step whose `at` falls in it refused?
38. A parcel announced on 31 May and picked up on 2 June is counted in May's monthly report, including its late fee. Is that right?
39. When the courier takes a parcel back, is the announcement price refunded to them, or does it stay charged?
40. A courier can announce or cancel a parcel at 23:30 UTC, and a neighbour can extend a parcel at 02:00 UTC. Is that right?
41. How old can an `at` be when a locker reports late, and can `at` be in the future? Can an `at` be earlier than the parcel's previous step (for example, a pickup before `left_at`)?
42. A parcel gets two wrong codes on Monday and one wrong code on Friday, and is then locked for 30 minutes, because the count does not reset while the parcel waits. Is that right?
43. Lockers report late, so can a step's `at` be earlier than the step before it (for example a leave before the announcement), or later than the moment we receive it? Which of these must be refused?
44. A courier can cancel an announced parcel at 23:30 and get the money back, although the lockers are closed then. Is that right?
45. For the monthly report, which moment places a parcel in a month: `announced_at`, `left_at` or `closed_at`?
46. A courier can announce a parcel for a neighbour at any locker, including one in another town. Is that right?
47. A half refund on cancellation can be a fraction of a cent (62.5). Should it round to 63 or 62? In this case, is "the customer" the courier?
48. A neighbour extends a parcel at 23:30 UTC, when the lockers are closed to everyone else. Is that right?
49. If an announced parcel is never left, is there a time after which it is cancelled or its door released, or does it hold its door and its neighbour's slot until someone acts?
50. A courier can announce a parcel at 02:00, when the lockers are closed. Is that right?
51. Do parcels still `announced` or `waiting` at the end of the month count in `parcels`, and in the sums of `prices_minor` and `late_fees_minor`?
52. If the same pickup is sent again a minute later with a different time, the service refuses it with an error instead of returning the parcel. Is that right?
53. At exactly `free_until`, is the parcel still free of late fees, and can it still be extended and picked up without a fee?
54. A courier cancels an announced parcel at 23:30 UTC, when the lockers are closed to everyone else. Is that right?
55. Does the three-wrong-codes count belong to the parcel, across all neighbours who try it? Do wrong codes sent during the 30-minute lock count, and after the lock ends does the count start again from zero?
56. A neighbour can extend a waiting parcel at 02:00, when the lockers are closed. Is that right?
57. Do parcels that were returned count in `prices_minor`, given that the courier may have been refunded?
58. A parcel announced on 30 April and picked up on 2 May counts in April's report as picked up, with its late fee. Is that right?
59. For the wrong-code lock: is the count kept per parcel or per neighbour? Does a right code reset the count? Do wrong codes sent during the 30-minute lock count or extend it? After the lock ends, does the next wrong code start again at 1?
60. A courier announces a parcel at 23:30 UTC. Is that right?
61. What makes two pickups "the same pickup", and if a different neighbour sends the right code after the parcel is already picked up, is it refused?
62. Two wrong codes on Monday and one wrong code on Friday lock the parcel, because the count of wrong codes never expires. Is that right, or should the wrong codes be "in a row" within a set time?
63. Can a neighbour who owes us 1000 cents or more still extend a waiting parcel, or only pick it up?
64. A parcel announced in May that is still waiting counts in May's report with its full price, although nobody has picked it up or taken it back. Is that right?
65. If someone other than the neighbour the parcel is for sends the right code, and the parcel has already been picked up, should the call return the parcel as it is, or be refused?
66. A courier in one town announces a parcel into a locker in another town, and a neighbour from either town can receive it there. Is that right?
67. Can the admin see the `code` of a waiting parcel, or does "everybody else gets `null`" include the admin?
68. A neighbour who picks up a parcel with the right code can send the same pickup again at 23:30, weeks later, and get the parcel back unchanged with no error. Is that right?
69. Is a courier at exactly -2000 cents still allowed to announce, and is the limit checked against the balance after the announcement price is taken?
70. The office can add any amount in one payment, including 0, with no upper limit. Is that right?
71. Is a neighbour tied to one town or a set of lockers, so that parcels can only go to those lockers? Can any courier announce to any locker?
72. A parcel announced on 30 May and picked up on 2 June counts as picked up in the May report and not in the June report. Is that right?
73. Does a pickup at exactly `free_until` count as on time (no late fee), and is an extension sent at exactly `free_until` still allowed?
74. The back office can add a payment of any size, with no upper limit. Is there a maximum payment?
75. When the office types a cash-back payment larger than the balance, should the whole payment be refused, or should the part that fits be paid?
76. A parcel that is three days past its free time shows a late fee of 0 while it waits, and the 300 cents are charged only when it is picked up. Is that right?
77. How long may an `announced` parcel hold a door before it must be left or cancelled? Should an announced parcel ever expire on its own?
78. A locker that sends a time with a zone of +02:00, such as 2031-05-10T20:20:00+02:00, is accepted and read as 18:20 UTC. A time with no zone is read as UTC. Is accepting other zones right?
79. Does a cancellation at exactly one hour after `announced_at` still give back the whole price?
80. A back-office request for parcels with no status returns every parcel ever recorded in one reply, with no page size limit. Is that right?
81. After 3 wrong codes, is the right code also refused for the 30 minutes, and do wrong codes from different neighbours add up on the same parcel?
82. A neighbour can extend a parcel up to the very second its free time ends, but one second later the extension is refused. Is that right?
83. What happens when a door is broken or blocked? Who can take it out of use, and what happens to a parcel already in that door?
84. Can a neighbour who owes 1000 cents or more still extend a waiting parcel, given that the brief only stops new parcels for them?
85. What makes two pickups "the same" when the second one arrives: same neighbour and same code, and does a different `at` matter? If a different neighbour sends the right code after the parcel is already picked up, what should happen?
86. Can the back office correct a parcel's steps, such as a wrong door, a wrong neighbour, a wrong `at`, or a mistaken late fee? Or are those cases only fixed by cancel or return?
87. Can a door be taken out of use, for example when broken? If so, who decides, and what happens to the parcel already in it?
88. Apart from pickup, what should happen when a locker sends the same leave, extend, return or cancel twice?
89. If a courier declares a size that does not fit the door it is put in, who decides, and is the parcel refused at leave, or is its size changed?
90. Can a person be deactivated, such as a neighbour who moves out or a courier who stops? What happens to their waiting parcels and their balance?
91. Half refunds on a cancellation come to 62.5, 112.5 and 187.5 cents: should they round up to 63, 113 and 188?
92. Can a courier take a parcel back at exactly 7 days after `free_until`, or only after more than 7 days?
93. If someone loses their `api_key`, how is a new one issued, and does the old key stop working at once?
94. Are neighbours tied to one town or locker, or can a courier announce a parcel for any neighbour into any locker?
95. Is the one-hour window for a full-price cancellation inclusive of exactly 60 minutes after `announced_at`, measured to the `at` of the cancel?
96. Can a door be taken out of use, for example when it is broken, and what happens to a parcel already in it or announced to it?
97. A courier may owe up to 2000 cents. Is that the only restriction on a courier who owes money, or are they also blocked from leaving, returning or cancelling?
