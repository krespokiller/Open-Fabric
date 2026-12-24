1. Nobody has said a person's name must be filled in, so a person can be created with an empty name.
2. Nobody has said a name must be filled in, so a person can be created with an empty name.
3. Nobody has said whether two people may share a name, so two couriers can both be called "Anna Rossi", each with their own id.
4. Nobody has said two people cannot have the same name, so two neighbours can be named the same.
5. Nobody has said whether two people may share a name, so two people with the same name are both created.
6. Nobody has said a largest payment, so an admin can add 1000000000 cents to a neighbour's balance in one payment.
7. Nobody has said a locker's name must be unique, so two lockers in one town can have the same name.
8. Nobody has said which roles exist besides courier and neighbour, so a person created with any other role is accepted.
9. Nobody has said a payment of 0 cents is refused, so a payment of 0 cents is accepted and recorded.
10. Nobody has said a locker needs at least one door, so a locker created with no doors is accepted and never takes a parcel.
11. Nobody has said whether an api_key expires, so a key never stops working.
12. Nobody has said a payment cannot be repeated, so the same payment sent twice is added to the balance twice.
13. Nobody has said a maximum number of doors per locker, so a locker can be created with 500 doors.
14. Nobody has said how a lost api_key is replaced, so a person who loses their key has no way back in.
15. Nobody has said a locker needs at least one door, so a locker with no doors is created and can never take a parcel.
16. Nobody has said a locker can be taken out of service, so a broken locker keeps receiving new parcels.
17. Nobody has said how a person is removed or blocked, so someone who leaves the business keeps working with their old key.
18. Nobody has said a limit on doors per locker, so a locker with 500 doors is created.
19. Nobody has said a courier or neighbour can be deactivated, so a courier who has left the company can still announce parcels with the key they already have.
20. Nobody has said whether a payment must be more than zero, so a payment of 0 cents is accepted and changes nothing.
21. Nobody has said locker names must be unique, so two lockers can both be called "Main Street".
22. Nobody has said a lost api_key can be replaced, so a person who loses their key has no way to call the service again.
23. Nobody has said whether a payment can be repeated, so the same payment sent twice is added twice to the balance.
24. Nobody has said a locker can be closed, so a locker that is broken or under repair keeps taking new announcements.
25. Nobody has said a payment must be more than zero, so a payment of 0 cents is accepted and changes nothing.
26. Nobody has said a largest amount for one payment, so a payment of any size is accepted.
27. Nobody has said a door can be taken out of service, so a broken door is given to the next parcel of its size that is announced.
28. Nobody has said a largest payment, so a single payment of 1000000000000 cents is accepted.
29. Nobody has said that payments are kept as a list, so after a payment only the new balance remains, with no record of who paid what and when.
30. Nobody has said a person can be deactivated, so a courier who has left keeps the ability to announce parcels with the key they were given.
31. Nobody has said a payment can be repeated safely, so a payment sent twice adds its amount twice.
32. Nobody has said how few doors a locker may have, so a locker can be created with no doors.
33. Nobody has said which lockers a courier may use, so any courier can announce a parcel in any locker.
34. Nobody has said the `neighbour_id` of an announcement must belong to a neighbour, so a courier can name another courier as the neighbour of a parcel.
35. Nobody has said whether two lockers may have the same name, so both are created.
36. Nobody has said that neighbour_id must belong to a neighbour, so a courier's id can be given as the neighbour of a parcel.
37. Nobody has said which couriers may use which lockers, so any courier can announce a parcel into any locker in any town.
38. Nobody has said a door can be taken out of service, so a broken door keeps being given to parcels.
39. Nobody has said an announcement cannot be repeated, so the same announcement sent twice creates two parcels, each with its own door and price.
40. Nobody has said an announcement can be repeated safely, so a courier who sends the same announcement twice gets two parcels, two doors and two charges.
41. Nobody has said whether an announcement may carry a time in the future, so an announcement dated next week is accepted.
42. Nobody has said an `at` may not be in the future, so an announcement with a time in 2040 is accepted.
43. Nobody has said how long an announced parcel may stay announced, so a parcel that is never left keeps its door and counts toward its neighbour's limit of five until the courier cancels it.
44. Nobody has said how old the time of an announcement may be, so an announcement dated a year ago is accepted with that date as announced_at.
45. Nobody has said an `at` may not be far in the past, so an announcement with a time from a year ago is accepted.
46. Nobody has said when the courier must take back a waiting parcel, so a parcel that nobody picks up and nobody takes back stays `waiting` indefinitely.
47. Nobody has said that announcing stops at night, so a parcel can be announced at 23:30 or at 03:00.
48. Nobody has said announcing is closed at night, so a courier can announce a parcel at 23:30.
49. Nobody has said a maximum late fee, so a waiting parcel that the courier never takes back adds late fees for as long as it stays.
50. Nobody has said that a neighbour must have the neighbour role, so a courier's id given as the neighbour is accepted.
51. Nobody has said an announced parcel must be left within a set time, so an announced parcel that is never left holds its door indefinitely.
52. Nobody has said an `at` may not be earlier than `announced_at`, so a leave with an earlier `at` is accepted.
53. Nobody has said in which town a neighbour may receive parcels, so a courier can announce a parcel for a neighbour into a locker in any of the five towns.
54. Nobody has said what happens to a parcel that is never left, so its price stays charged to the courier with no refund.
55. Nobody has said an `at` may not be in the future, so a leave with an `at` in 2040 is accepted and the parcel's free time is counted from 2040.
56. Nobody has said whether the same parcel may be announced twice, so identical announcements are each accepted and each takes a door.
57. Nobody has said an `at` for leaving may not be earlier than `announced_at`, so a parcel left before it was announced is accepted.
58. Nobody has said announcements are closed at night, so an announcement at 02:00 is accepted.
59. Nobody has said how long an announcement may wait to be left, so an announced parcel that is never left keeps its door forever.
60. Nobody has said codes must be unique, so two waiting parcels with the same code both accept it.
61. Nobody has said extensions are closed at night, so an extension at 23:30 is accepted.
62. Nobody has said whether the neighbour is told when a parcel is left, so no message reaches them.
63. Nobody has said how many wrong codes are allowed across parcels, so a stranger can try three codes on each waiting parcel in turn without any limit on how many parcels.
64. Nobody has said cancellations are closed at night, so a cancellation at 23:30 is accepted.
65. Nobody has said how long storage is free after a parcel is left, so free_until stays null and no parcel is ever late.
66. Nobody has said whether the wrong-code count restarts after the 30 minutes, so one more wrong code after the lock ends locks the parcel again.
67. Nobody has said a cancellation with an `at` earlier than `announced_at` is refused, so it gets the whole price back.
68. Nobody has said whether a leave may carry a time before the parcel's announced_at, so a parcel left before it was announced is accepted.
69. Nobody has said a pickup cannot be earlier than `left_at`, so a pickup with an `at` before the parcel was left is accepted.
70. Nobody has said the courier gets anything back when a parcel is returned, so the full price stays charged to the courier.
71. Nobody has said whether a second leave of the same parcel is answered like a repeated pickup, so the second leave is refused with an error.
72. Nobody has said a maximum late fee, so a parcel left for a year adds 100 cents a day to the neighbour's balance without end.
73. Nobody has said a repeated leave of a parcel that is already `waiting` returns the parcel as it is, so the repeat is refused.
74. Nobody has said whether an extension may be asked at night, so an extension sent at 23:30 is accepted.
75. Nobody has said a courier must ever take a parcel back, so a waiting parcel that nobody returns keeps charging late fees indefinitely.
76. Nobody has said a courier's debt stops them from taking back or cancelling parcels, so they can do both at any balance.
77. Nobody has said whether a neighbour who owes money may extend a parcel, so the extension is accepted at any balance.
78. Nobody has said late fees already counted are refunded when a parcel is taken back, so a neighbour keeps the late fees charged before the return.
79. Nobody has said how many 30-minute lockouts are allowed, so a stranger who knows a parcel's id can try three codes every 30 minutes without end.
80. Nobody has said whether a pickup may carry a time earlier than left_at, so a pickup dated before the parcel was left is accepted.
81. Nobody has said the courier gets the announcing price back when a parcel is returned, so the courier keeps the full price charged.
82. Nobody has said whether a try during the 30-minute lockout counts as wrong, so a try during the lockout is refused and does not extend the lockout.
83. Nobody has said whether a pickup without a code counts as a wrong code, so it counts as one.
84. Nobody has said a latest time for a return, so a courier can take back a parcel three years after its `free_until`.
85. Nobody has said codes must differ between parcels, so two waiting parcels can have the same code, and a neighbour with that code can pick up whichever parcel they name.
86. Nobody has said whether the wrong-code count starts again after the 30 minutes, so the first wrong code after the lock ends locks the parcel for another 30 minutes.
87. Nobody has said an extension cannot be made at night, so a neighbour can extend a parcel at 23:30 while the lockers are closed.
88. Nobody has said a size limit for the list, so a neighbour with years of parcels gets all of them in one answer.
89. Nobody has said whether codes must differ between parcels, so two waiting parcels can have the same code.
90. Nobody has said a courier cannot cancel at night, so a courier can cancel an announced parcel at 23:30.
91. Nobody has said what an unknown status in the list gives, so `status=bogus` returns an empty list without an error.
92. Nobody has said a largest late fee, so a parcel left 300 days late costs its neighbour 30000 cents.
93. Nobody has said a courier who owes us cannot leave parcels, so a courier who owes 2000 cents can still leave a parcel.
94. Nobody has said which time puts a parcel in a month, so each parcel counts in the report for the month of its `announced_at`, including its later pickup or return.
95. Nobody has said whether late fees stop at some point, so late fees keep growing each day until the courier takes the parcel back.
96. Nobody has said a limit on how many parcels a list returns, so a neighbour with 300 parcels gets all 300 in one answer.
97. Nobody has said whether late fees already charged are given back when the courier takes a parcel back, so the neighbour keeps them on the balance.
98. Nobody has said which report months may be asked for, so a request for 2040-01 returns zeros.
99. Nobody has said whether the courier gets its price back when it takes a parcel back, so the courier keeps the price paid.
100. Nobody has said whether lockers are closed on public holidays, so they are open all day on holidays.
101. Nobody has said what a list does with a status it does not know, so status=lost returns an empty list.
102. Nobody has said a largest number of parcels a list may return, so the list returns every parcel of that person.
103. Nobody has said which month a parcel belongs to in the report, so it counts in the month of announced_at for all four figures.
