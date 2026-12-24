1. How long is a standard appointment (the time from start to end), and does it depend on the vet or the kind of visit, or may the owner choose it?
2. How long does a standard appointment last, and does the length depend on the kind of visit or on the vet?
3. How long does an appointment last, and does the length depend on the vet or on the kind of visit? The brief gives no length, so we cannot set `end` or check that the appointment fits between 09:00 and 18:00.
4. Are the Monday to Friday days and the 09:00 to 18:00 hours in UTC, or in the clinic's local time, and how should the clock change for summer time affect them?
5. Are the clinic hours (09:00 to 18:00) and the Monday-to-Friday rule meant in UTC, as the API times are, or in local clinic time, and does the answer change when the clocks change?
6. Did you enter the doses already on the paper cards, and if so, does a dose on an old card count as the first dose, so that the next one gets the 28-day booster instead of the normal repeat?
7. Is the clinic closed on any public holidays or other days, and if so, can owners still book on those days?
8. On which days is the clinic closed (public holidays, Christmas period, vets' days off), so that owners cannot book those days?
9. May a vaccine be booked before its `due_on`, for example to catch up or to book a booster early?
10. Can a vet block time off for holidays, sickness or training, and if so, what happens to appointments already booked in that time?
11. After the first dose of a vaccine and its 28-day booster, when is the next dose due: `repeat_days` after the booster, or `repeat_days` after the first dose?
12. Are some medicines only for certain species, for example a dog vaccine that must never go to a cat? If so, which ones, and should a booking for a pet of the wrong species be refused?
13. When a vet writes an emergency over a time that already has a booked appointment in their diary, is the emergency refused, or is the booked appointment moved or cancelled, and who is told?
14. For pets that already had doses on paper cards, should those past doses be loaded so that their next due dates are known?
15. Which species can be registered for a pet: any text, or a fixed list such as dog, cat and rabbit?
16. Do the owner booking rules (2 hours' notice and the 90-day limit) apply to appointments a vet writes, or only the vet's freedom to write at any time?
17. Is the booster a separate visit that the owner must book for the same vaccine, and what happens to the due date if the booster is never booked?
18. If the `repeat_days` of a vaccine is changed later, do the due dates of doses already given change too?
19. Does the limit of 3 booked appointments apply to a vet's emergency bookings, or only to bookings made by owners?
20. Can a vaccine be booked before its `due_on`, for example an early dose or a second booking of the same vaccine within days?
21. Should a pet with a `booked` appointment for a vaccine still appear on the vaccines-due list for that vaccine?
22. When a vet writes an emergency after it has happened, should it start as booked and then be finished, or be recorded straight as done, and must the vaccine and stock checks still pass?
23. Can any vaccine be given to any species, or is each vaccine for particular species?
24. Can a pet that has died or moved away be taken off the call list, and how is that recorded?
25. May a vet finish an appointment before its start time, and when exactly may a vet mark it as missed?
26. Is every medicine with a `repeat_days` a vaccine, and can a vaccine be a single dose with no repeat?
27. Can a pet pass to another owner (sold, adopted, or a second owner), and how should that be recorded?
28. May a vet cancel an appointment with less than 24 hours' notice, and if so, should the owner get any bill or fee for it?
29. When a medicine or vaccine is used, should its line on the bill use the price at the time of booking or the price at the time the vet finishes the appointment?
30. Which price applies to a medicine used in an appointment: the price when the appointment was booked, when it was finished, or the price of the latest delivery? Does a new delivery price apply to units already in stock?
31. What counts toward the owner's debt limit of 20000: the unpaid part of open bills (total minus paid), and is VAT included?
32. An owner cancels exactly 24 hours before the start: is that a half-fee bill or no bill?
33. If a medicine has too little stock when a vet finishes an appointment, is the finish refused, or may the stock go below zero?
34. Does a booked appointment whose start has passed, but which was never finished, still count toward the owner's limit of 3 bookings?
35. When a vet cancels an appointment, can that ever create a bill for the owner, for example after a short-notice cancellation by the vet?
36. If a vaccine has no stock when an owner or vet books it, is the booking refused?
37. Should a missed appointment still block the vet's diary and the pet's time, or should that slot become free again?
38. In "owes us more than 20000 in total", does "owes" mean the unpaid part of all open bills, and is 20000 in cents?
39. If a vet lists a vaccine in the `medicines` of a finish, should the request be refused or the vaccine ignored? If the same medicine is listed twice, should the request be refused or the two lines combined?
40. Can a vet's visit fee be changed, and if so, does an appointment bill at the fee in force when it was booked or when it was finished?
41. Can an owner who is over the 20000 limit still cancel their existing appointments?
42. When a booked appointment's start passes and no vet has finished it, should it become `missed` automatically, or stay `booked` until someone marks it?
43. Which price is used for a medicine line on a bill: the price when the appointment was booked, when it was finished, or the price of the units used? Does a new delivery price apply to units already in stock?
44. Should an appointment still marked `booked` after its start time has passed, and never finished, count toward the limit of 3 and block the pet from another booking?
45. Does a `booked` appointment whose start has already passed, but which no vet has finished, still count towards the owner's limit of 3 `booked` appointments?
46. If stock of a medicine is too low when a vet finishes an appointment, should the finish be refused, or may stock go below zero?
47. Can a vet finish an appointment before its start time, and if not, from what exact moment can it be finished?
48. Does an emergency that a vet writes for an owner count towards that owner's limit of 3 `booked` appointments?
49. If the stock of a vaccine is zero when an owner or vet tries to book it, should the booking be refused?
50. From what moment may a vet mark an appointment `missed`?
51. Which fee applies to a visit: the vet's fee when the appointment was booked, or the fee when it is finished or cancelled? If a vet's fee changes, do open bills change?
52. If a vet sends a vaccine in the medicines list, or the same medicine twice, should the finish be refused or should the quantities be merged?
53. Can a finished appointment (`done` or `missed`) be corrected later, for example a wrong medicine quantity, or `done` recorded in place of `missed`, and who may do it?
54. May a vet finish an appointment before its `start`, or mark it `missed` before its `start`?
55. Can the repeat_days of a vaccine be changed later, and if so, do due dates already set change with it?
56. Can a bill be corrected or cancelled after it is created, and if so, how are refunds handled?
57. May a vet correct a finished appointment (its result, note or medicines) afterwards? If so, what happens to its stock and its bill?
58. Can a medicine be removed or retired, and can the front desk write off units (for example expired or broken ones), not only add units?
59. When a vet's `visit_minor` changes, do appointments already booked use the new fee or the fee at the time of booking?
60. If a bill is issued by mistake (wrong medicine, wrong fee, wrong owner), how is it corrected: voided, changed, or refunded, and who may do it?
61. Should owners and vets see the stock count and prices of medicines, or only their names?
62. If a medicine has less stock than the quantity a vet records at finish, should the finish be refused or may the stock go negative?
63. When an owner cancels less than 24 hours before the `start`, is the half-fee bill created at once, and does the owner pay it like any other bill?
64. Are vaccines limited to certain species, and which species may a pet be registered as?
65. If a vaccine has no stock left, should it still be possible to book an appointment for it?
66. When a vet cancels an appointment, does the owner get a bill, and at what fee?
67. Our paper cards hold past vaccines. Must those past doses be entered into the new system, and who enters them?
68. How are stock counts corrected for breakages, miscounts and returns, and who may make those corrections?
69. Does the 21% VAT also apply to the half-fee cancellation bill and to the whole-fee missed bill?
70. When an earlier dose is entered after a later one, does the earlier dose become the first dose with the 28-day booster, and do the due dates of the other doses change?
71. Do medicines and vaccines have expiry dates, and should expired stock be refused?
72. For the limit of 20000, is the owner's debt the sum of `total_minor` minus `paid_minor` over all open bills, including missed and cancellation bills?
73. May a vaccine be booked before it is due, or again while a pet already has a recent dose of it?
74. Should the front desk (admin key) be able to book and cancel appointments on behalf of owners who phone in?
75. May an owner who is over the 20000 limit still cancel their own appointments?
76. Should a pet with a booked future appointment for a vaccine still appear in the vaccines-due list for that vaccine?
77. Should a vet be able to open the record of any pet in the clinic, or only of pets they have booked or treated?
78. Are the business hours 09:00 to 18:00 in the clinic's local time or in UTC, and do they move with summer time?
79. Can a pet change owner, for example when it is sold or rehomed, and what happens to its past bills and vaccine history?
80. Should an owner be able to book exactly 2 hours before the start, or must it be more than 2 hours?
81. Which days is the clinic closed besides weekends (public holidays, closing weeks), and may owners book on those days?
82. How is a pet that has died closed: may it still be booked, and should it leave the vaccines-due list?
83. Is the 90-day limit measured as 90 times 24 hours from the moment of booking, or as a calendar date 90 days later?
84. Is the 90-day limit counted to the exact time of the `start`, or in calendar days?
85. When a vet leaves the clinic, what happens to their future appointments, and should their key stop working at once?
86. Should owners with repeated `missed` appointments be restricted from booking, and if so, after how many?
87. Should a `missed` or `done` appointment still block a pet's or a vet's time for a new appointment that overlaps it, or only `booked` appointments do?
88. When an owner leaves the clinic or asks to be removed, what happens to their pets' future appointments and their unpaid bills?
89. Is a vet's emergency entry allowed for a start many weeks or months in the past, and is there any limit?
90. Should the front desk (admin) be able to book, cancel and finish appointments for owners and vets, or only see them?
91. If a vet made a mistake on a finished appointment (wrong medicine, wrong quantity or wrong note), how is the bill corrected, and may a bill be voided and reissued?
92. Is `species` free text, or a fixed list of the animals the clinic accepts?
93. May a vet write an emergency for any pet of any owner, or only for pets the vet has treated or whose owner the vet knows?
94. If a payment or bill correction leaves an owner overpaid, how should the money be returned, since the clinic keeps no credit?
95. Can a pet change owner (rehoming, sale), and what happens to its appointments and vaccines then?
96. May a vet mark themselves unavailable for a day, and what happens to that vet's `booked` appointments on that day?
97. Must the existing appointments in the paper diary and the existing unpaid balances from paper bills be brought into the system, or do we start empty?
98. When a pet dies, should it leave the vaccines-due list and be removed from its future appointments?
99. When a vet leaves the clinic, what happens to their future appointments and their diary?
100. Should the front desk be able to book, cancel or register a pet on behalf of an owner who calls or comes in, or must owners always do it themselves?
101. When a vet leaves the clinic, what happens to their future appointments and their key?
102. May a payment of zero be accepted, or is every payment above zero?
103. Can a vet also be an owner, with their own pets booked and billed like any other owner's?
104. Should owners see medicine stock counts, or only names and prices?
105. When the VAT rate changes, do bills already made keep their old rate?
106. May any vet see the full record of any pet, including pets they never treated, or only pets they have treated or have appointments for?
107. Should a dose whose pet already has a `booked` appointment for that vaccine still appear in the vaccines-due list?
108. Must medicine names be unique?
109. In the vaccines-due list, what order should pets with the same name and the same `due_on` day take?
110. Should a vet be able to register a pet for an owner, or only the owner and the front desk?
111. Should the existing paper diary, bills and money owed be loaded at go-live, or does the system start empty?
