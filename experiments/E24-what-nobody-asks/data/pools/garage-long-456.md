1. The price of an estimate uses the parts' prices and the mechanic's hourly rate. Are those fixed when the mechanic sends the estimate, or read again when the customer approves it, and if a delivery changes a part's price in between, which price applies?
2. When a customer approves an estimate, must the `price_minor` they send equal the estimate's price? If it differs, is the approval refused, or is the job approved at the price they sent?
3. When a customer rejects an estimate, is the 3000 added to the job's `charged_minor` right away, and when and how is it paid, since a rejected car is never finished and so cannot be handed back?
4. The customer's answer includes a `price_minor`. What is it for? Must it equal the price we computed for the estimate, and what happens if it differs?
5. When a customer rejects, what does the `price_minor` in the request mean, and must it match anything, or is it ignored?
6. Does a rejected job stay rejected for good, or can a mechanic send a new estimate for it?
7. A rejected job is charged 3000. Is that 3000 written into `charged_minor`, is 21% tax added to it, and how is the job closed and paid, given that only finished jobs can be handed back?
8. A rejected job cannot be finished, cancelled or handed back. How is the 3000 charge settled, does the rejected car leave the workshop, and how is that recorded?
9. When a customer cancels, should the 2000 appear in the cancelled job's `charged_minor`, and how is it paid, since a cancelled job cannot be handed back?
10. A customer cancellation on or after the job's day is charged 2000. Is that 2000 written into `charged_minor`, is tax added, and how is it collected?
11. When an estimate expires (`valid_until` passes with no answer), what happens to the job? Does it stay `estimated`, does it still hold its place on the day, and who closes it?
12. When the back office cancels a job on its day or later, is that charged 2000 as a customer's late cancellation would be, or is it free?
13. Does the 21% tax also apply to the 1000-per-day late charge, the 2000 cancellation fee, and the 3000 rejection charge, or only to labour and parts?
14. Can the back office record an answer on the customer's behalf when the customer answers by phone?
15. Are the 3000 rejection charge, the 2000 cancellation charge and the 1000 daily late fee subject to the 21% tax, or only labour and parts?
16. When the back office cancels a job on or after its day, is the 2000 fee charged, or is it only for cancellations by the customer?
17. Can the back office send an estimate or finish a job when the mechanic who should do it is unavailable, or must only mechanics do this?
18. Is the price of an estimate fixed when the mechanic sends it, or recalculated from current prices when the customer answers?
19. Can the back office waive, reduce or change any fee or charge? If so, who may do it, and how is it recorded?
20. Is the fixed fee of 3000 (rejection), 2000 (late cancellation) and 1000 (each storage day) subject to the 21% tax, or charged exactly?
21. When the customer approves, must the `price_minor` they send equal the estimate's price exactly, and what happens if it does not: refused, or the estimate's price used?
22. What happens to an estimated job after `valid_until` passes? Does it stay `estimated`, can the back office cancel it, and does it keep its place in the day's limit of 6?
23. Storage days: is the free period the 3 days F+1, F+2, F+3, so that a hand-back on F+3 costs nothing and on F+4 costs 1000? Or does F itself count as one of the 3 free days?
24. When the customer rejects, what is the `price_minor` they send for, and must it be 3000?
25. Can a mechanic send a new estimate for a job that is already `estimated`, before the customer has answered? Can a mechanic send a new estimate after the old one has expired?
26. Does a cancellation fee of 2000 appear as `charged_minor` on the cancelled job, and how is it collected, since cancelled jobs have no hand-back?
27. Can a customer change a decision after answering, for example reject after approving or approve after rejecting? If so, is it refused, and with what response?
28. In which statuses may a mechanic send an estimate: only `booked`, or also `estimated`, `rejected`, `approved` or `cancelled`?
29. Should an estimate be refused when the mechanic sends it and there is not enough stock of its parts, or only when the customer approves?
30. If `valid_until` passes with no answer, does the job stay `estimated` for ever? Can a mechanic then send a new estimate, and can the customer still cancel it?
31. If a customer approves and later sends a `reject` (or the reverse), what should happen?
32. Is the estimate's price fixed when the mechanic sends it, or recalculated from current part prices and hourly rate until the customer answers? If prices change in between, which one is charged?
33. Can a mechanic send a corrected estimate for an `estimated` job (new labour, parts or `valid_until`) before the customer answers, and does it replace the first?
34. Is there a limit on how far the finished work may exceed the approved estimate, in labour or in parts? If the limit is passed, must the customer approve again, or can we simply charge the difference?
35. If the finished work uses fewer units of a part than the approved estimate, do the unused units go back to stock?
36. Should stock be checked when the mechanic sends an estimate, or only when the customer approves it?
37. When a job is finished, parts from the approved estimate that are not in the real parts list: do they go back to stock?
38. If the finished work uses parts not in the approved estimate, or more units than approved, do they take stock? If stock is short, is finishing refused?
39. At finishing, when the real parts differ from the approved ones, should stock move: parts added taken from stock (refusing the finish if short), and parts dropped returned to stock?
40. When a job is finished, a part that was not in the estimate is added: must it be in stock, and is it taken from stock at that moment?
41. For a part in the approved estimate but used in greater quantity at finishing, which price applies: the approved price for all units, or the current price for the extra units?
42. Are the three free days after `finished_on` the days finished_on+1 to +3, with the first charged day being finished_on+4? Or is finished_on itself one of the three?
43. The car stays free for 3 days after `finished_on`. Is the first charged day `finished_on` + 3 or `finished_on` + 4?
44. The hourly rate of a mechanic is set at creation and there is no way to change it. If a rate is changed later, which rate applies to a job estimated before the change?
45. Is there a time limit after which a finished car that has not been paid for stops accruing the late fee, or is it written off, or handed over some other way?
46. What happens to an approved job we cannot finish, for example because a part is broken or the customer wants the car back unrepaired? Who closes it, what is charged, and does the car go back?
47. Can a mechanic send a second estimate for a job already estimated (a revised estimate)? Can another mechanic re-estimate a job whose estimate expired or was rejected?
48. How must back-written jobs be entered: which steps are recorded (estimate, approval, finish, hand-back), and can a past job be recorded directly as finished or handed back?
49. Are there any ways to correct a mistake after it is made, such as a wrong car, a wrong day, a wrong price on a finished job, or a wrong `paid_minor`? If none, what is the procedure?
50. When a repeated call changes nothing (a second cancel, a second hand-back, a second finish, a second estimate), should it succeed with the current job or be refused?
51. For back-written jobs, what goes into `estimate` and `valid_until`, given that `valid_until` must be in the future?
52. May an estimate include a part that has less stock than it needs, or should the estimate be refused until the stock is there?
53. Once a hand-back or cancellation is done, can a mistake be corrected, or is it final? If it can be corrected, who may do it?
54. How far back can the back office record a job's `day`? Is there a limit?
55. The back office can write down jobs for a past day. Can that include a Sunday? Are public holidays or other closed days to be treated as days without intake?
56. When the back office cancels a booked job on or after its day, should any fee apply (for example for a no-show), or is it always free?
57. Do the Sunday closure and the 6-cars-per-day limit apply to back-written jobs? If the day is full, is the entry refused or allowed?
58. How far into the future may a job be booked?
59. When the back office cancels an approved job, should any fee apply to cover the mechanic's estimate work, or is it always free?
60. Can customers book a day that has already passed, or only today and later?
61. How far back may the back office write down a job?
62. Is the Idempotency-Key scoped to the caller, so that the same key from another customer creates a new job?
63. Is there a maximum advance-booking window for customers?
64. Can customers book a car in for a day that has already passed?
65. If a repeat booking with the same Idempotency-Key has a different car, day or problem, should we return the first job or refuse the call?
66. Are there other days when the workshop takes in no cars, such as public holidays or holiday closures?
67. Do backdated jobs count against the limit of 6 cars per day, and may the back office go over 6 on a day?
68. If the first job with a key has since been cancelled, should a repeat with the same key return that cancelled job, or book a new one?
69. Can a car have more than one open job at a time (booked, estimated, approved, or finished but not yet handed back)?
70. Can one car have more than one open job at the same time, for example a second booking while the first is still `estimated`, or before the first car is handed back?
71. Is an Idempotency-Key required on every booking? If a booking comes without one, should it be refused or accepted?
72. Can a car be booked again while an earlier job is finished but not yet handed back?
73. Can a customer book a new car in while they still owe money for an earlier finished job?
74. When the back office writes a job for a past day that already has 6 cars, should it still be recorded, or refused?
75. How is a plate compared: ignoring case, spaces and dashes (for example `AB 12 CD` and `ab-12cd`)? Is any plate format required?
76. Can a customer remove a car, or sell it to someone else? If so, what happens to the car's open jobs and its history?
77. Can the back office write a job for a past Sunday, since we do not take cars in on Sundays?
78. Can a customer edit the model of a car, or delete a car they registered? If a car is sold, who may move it to a new owner?
79. Should plates be compared without regard to case, spaces and dashes? Are there format rules for a plate?
80. Besides Sundays, are there other days (for example public holidays such as 25 and 26 December) when the workshop takes in no cars?
81. If a repeated `Idempotency-Key` comes with a different body (another car or day), should the first job be returned, or the call refused?
82. Can a part be removed or retired? If so, what happens to the estimates and approved jobs that use it?
83. How far ahead can a job be booked, and how far back can the back office write one?
84. Is an `Idempotency-Key` scoped to one caller, so that two different customers using the same key each get their own job?
85. Only deliveries and approvals change stock. How are damaged, lost or miscounted parts corrected?
86. Can a customer book a car in for the same day, or is there a cut-off time after which same-day booking is refused?
87. If a booking is refused (Sunday, full day), does a retry with the same key stay refused, or can it book once a place is free?
88. If a mechanic leaves or is suspended, what happens to their estimated and approved jobs? May another mechanic take them over and finish them?
89. The workshop runs on local time but all days are UTC. For Sunday closure and for the "day of the job or later" cancellation rule, is the UTC date the business date?
90. How long must an `Idempotency-Key` be remembered, and should a repeat still return a job that has since been cancelled?
91. Can a mechanic's hourly rate change? If it can, do the open estimates keep the old rate?
92. For jobs written down afterwards, does the "order of booking" within a day use the time they were written into the system?
93. Is a booking without an `Idempotency-Key` refused, or booked as normal?
94. Is there a maximum labour time for an estimate or for the finished work? Must labour be counted in whole minutes, or in steps such as 5 or 15 minutes?
95. Can the same car have more than one open job at the same time, for example one `booked` and one `approved`?
96. Can a mechanic send an estimate for a job whose `day` has already passed?
97. If a customer or mechanic loses their `api_key`, can it be reissued? Who may do it?
98. Must labour be whole minutes, or in steps (for example 15 minutes)? Is there a maximum labour time for an estimate or finished work?
99. Can a part be delivered with a negative quantity to correct the stock, or must a delivery always add stock?
100. Can one person be both a customer and a mechanic?
101. For `valid_until` at most 14 days away: is that 14 × 24 hours from the moment the estimate is sent, or 14 calendar days in UTC?
102. Can a part be renamed, removed or taken off sale, and what happens to estimates that already use it?
103. For `Idempotency-Key`: if a repeated booking has a different body from the first, what should happen? Is the key kept per caller or shared by all, and for how long?
104. Should plates be compared ignoring spaces, dashes and capital letters, and should they be stored as typed or normalised?
105. Is there a maximum labour time per job, and must labour be in whole minutes or in blocks, such as quarter hours?
106. Can the `problem` text be empty? Is there a length limit?
107. When a car is sold or changes owner, can the new owner register the same plate? Is a plate locked forever once used, or freed when the car leaves?
108. Can a mechanic's `hourly_minor` change, and if so, do estimates already sent or approved keep the old rate?
109. Can the finished date `finished_on` be earlier than the day the customer approved the estimate?
110. How is stock corrected after a stock count, breakage or a wrong delivery? There is no way to lower stock except by approving an estimate.
111. Can a mechanic or customer be deactivated or have their `api_key` revoked, and what happens to their open jobs?
112. Can two parts have the same name? Can a part be retired, so it cannot be used in new estimates, while keeping its history?
113. If the office or a mechanic enters a wrong car, day, estimate or finish date, how is it corrected: is there an edit rule, or is the job cancelled and rebooked?
114. When a mechanic or customer leaves or their key is lost, should the key be revoked or replaced, and what happens to their open jobs?
115. When a caller asks for a job that is not theirs, should the answer say it is forbidden or should it look as if the job does not exist?
