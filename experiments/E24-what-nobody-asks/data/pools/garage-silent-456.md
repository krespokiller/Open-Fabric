1. Nobody has said what a plate must look like, so a car is registered with an empty plate.
2. Nobody has said which days are closed besides Sundays, so a car can be booked in on 25 December.
3. Nobody has said a name must be filled in, so a customer can be created with an empty name.
4. Nobody has said that plates are compared without regard to case or spaces, so "AB12CD" and "ab 12 cd" register as two different cars.
5. Nobody has said how far ahead a job may be booked, so a job can be booked for a day in 2099.
6. Nobody has said two people cannot share a name, so two mechanics called Sam can both be created, each with their own key.
7. Nobody has said a car can be corrected or removed, so a car registered with a mistyped plate keeps that plate for good.
8. Nobody has said whether a customer may book a day that has already passed, so a customer can book a job for last week.
9. Nobody has said what hourly_minor a mechanic may have, so a mechanic created with hourly_minor -4000 is accepted and the labour on their jobs comes out negative.
10. Nobody has said a car can change owner, so a car sold by one customer cannot be registered by the new owner, because its plate stays taken.
11. Nobody has said whether a customer may book a car that belongs to another customer, so any customer can book anyone's car in.
12. Nobody has said that a person's key stops working when they leave, so a former mechanic keeps the ability to estimate and finish jobs.
13. Nobody has said a customer may book only their own cars, so a customer can book in a car that belongs to another customer.
14. Nobody has said how many open jobs one car may have, so the same car can have two booked jobs on two different days.
15. Nobody has said a plate has a format, so a car can be registered with an empty plate.
16. Nobody has said a problem must be given, so a job is booked with an empty problem.
17. Nobody has said how many cars a customer may register, so a customer can register any number of cars.
18. Nobody has said plates are compared without capitals or spaces, so "ab12 cde" and "AB12CDE" can be registered as two different cars.
19. Nobody has said how far ahead a car may be booked, so a car can be booked in for a day in 2040.
20. Nobody has said what a plate must look like, so a car with an empty plate is registered.
21. Nobody has said a car can be corrected or removed, so a car registered with a mistyped plate keeps the wrong plate for good.
22. Nobody has said customers may not book a day that has passed, so a customer can book a car in for a day in the past.
23. Nobody has said how plates are compared, so "AB 12 CD" and "ab12cd" are registered as two different cars.
24. Nobody has said the customer booking a job must own the car, so a customer can book in a car registered to another customer.
25. Nobody has said which days are closed besides Sundays, so a car can be booked in on 25 December.
26. Nobody has said a car needs a model, so a car with an empty model is registered.
27. Nobody has said a car can have only one open job at a time, so the same car can be booked in twice on one day and take two of the six places.
28. Nobody has said a booking for today is refused after closing time, so a customer can book a car in for today at 23:00.
29. Nobody has said a booking needs a problem, so a booking with an empty problem is accepted.
30. Nobody has said a customer cannot book a day that has already passed, so a customer can book a car in for last Tuesday.
31. Nobody has said a car can have only one open job, so the same car can be booked for two different days at once.
32. Nobody has said an Idempotency-Key belongs to one caller, so another customer who sends the same key gets the first job, which may belong to someone else.
33. Nobody has said how far ahead a booking may be, so a car can be booked in for 2040.
34. Nobody has said an Idempotency-Key is required, so a booking sent without one creates a new job every time it is sent.
35. Nobody has said what happens to a booking sent without an Idempotency-Key, so each such call saves a new job that counts toward the 6 cars of its day.
36. Nobody has said how far back the back office may write a job, so a job can be written for a day in 1990.
37. Nobody has said how long an Idempotency-Key is remembered, so the same key sent a year later creates a second job.
38. Nobody has said how long an Idempotency-Key is remembered, so a key used a year later still returns the old job.
39. Nobody has said which days are closed besides Sundays, so a car can be booked in on 25 December.
40. Nobody has said which caller an Idempotency-Key belongs to, so a customer who sends a key that another customer used gets that other customer's job back.
41. Nobody has said whether a refused booking keeps its Idempotency-Key, so a refused booking sent again with the same key is booked if there is room then.
42. Nobody has said a problem must be written, so a job can be booked with an empty problem.
43. Nobody has said how a lost api_key is replaced, so a customer who loses theirs has no way back in.
44. Nobody has said a person's name cannot be empty, so a customer or mechanic with an empty name is created.
45. Nobody has said whether a booking without an Idempotency-Key is refused, so it is accepted, and sending the same booking again creates a second job and takes a second place.
46. Nobody has said an estimate may only be sent for a booked job, so a mechanic can estimate a cancelled job, and it returns to status estimated.
47. Nobody has said a mechanic's hourly rate must be above zero, so a mechanic created with hourly_minor 0 has labour that costs nothing.
48. Nobody has said how long an Idempotency-Key is remembered, so a key used a year ago still returns the old job.
49. Nobody has said an estimate may only be sent for a job that is not yet approved, so a mechanic can send a new estimate on an approved job without the customer answering it.
50. Nobody has said how a mechanic's hourly rate is changed, so it cannot be changed after the mechanic is created.
51. Nobody has said whether an Idempotency-Key belongs to one caller, so a second customer who sends the same key gets the first customer's job back.
52. Nobody has said a mechanic may send only one estimate per job, so a second estimate from the same mechanic replaces the first while the customer is deciding.
53. Nobody has said a part's price must be above zero, so a part with price_minor 0 is accepted and adds nothing for its parts.
54. Nobody has said a list has a size limit, so GET /jobs returns every job the caller may see in one answer.
55. Nobody has said a maximum for labour, so an estimate for 100000 minutes is accepted.
56. Nobody has said a part's stock cannot start below zero, so a part created with stock -5 is accepted.
57. Nobody has said a longest labour time for an estimate, so 10000 minutes of labour is accepted and priced.
58. Nobody has said labour is billed in whole blocks, so 31 minutes of labour is billed as 31 minutes.
59. Nobody has said a delivery quantity must be above zero, so a delivery of -3 takes three parts out of the stock.
60. Nobody has said a part quantity in an estimate must be above zero, so a quantity of -2 is accepted and adds 2 to the stock when approved.
61. Nobody has said an estimate may not ask for more of a part than is in stock, so the estimate is accepted and the shortage shows only when the customer approves.
62. Nobody has said part names are unique, so two parts called "brake pad" with different prices can exist.
63. Nobody has said an estimate does not reserve stock, so two estimates can both list the last unit of a part, and the first approved takes it.
64. Nobody has said estimates reserve stock, so the parts stay free for other jobs while the customer decides.
65. Nobody has said whether stock is checked when an estimate is sent, so an estimate with more parts than are in stock is accepted and is refused only when the customer approves.
66. Nobody has said a second estimate from the same mechanic is refused, so it replaces the first before the customer has answered.
67. Nobody has said a part quantity must be positive, so an estimate with quantity -2 of a part is accepted.
68. Nobody has said an estimate's part quantity must be above zero, so a quantity of 0 is accepted and a quantity of -2 adds two parts to the stock when approved.
69. Nobody has said a job must be booked before it is estimated, so a mechanic can send an estimate on a cancelled job, which becomes estimated.
70. Nobody has said part names must be unique, so two parts both called "brake pad" can exist with different prices.
71. Nobody has said which status a job must have to receive an estimate, so a cancelled job can receive an estimate and becomes estimated again.
72. Nobody has said a minimum time to answer, so an estimate valid for one minute is accepted.
73. Nobody has said a part's stock and price cannot be negative when it is created, so a part is created with stock -5.
74. Nobody has said whether a mechanic may send a second estimate on the same job, so the same mechanic can replace an estimate as often as they like.
75. Nobody has said what happens when valid_until passes without an answer, so the job stays estimated for ever and nobody is charged.
76. Nobody has said a delivery quantity must be positive, so a delivery of -3 takes stock out.
77. Nobody has said there is a maximum labour time, so an estimate of 100000 minutes is accepted and priced.
78. Nobody has said whether a new part price changes an estimate still waiting for an answer, so that estimate keeps the price it was made with.
79. Nobody has said how long an approved job may stay approved, so its parts can stay out of stock for months.
80. Nobody has said how long an estimated job may wait for an answer after its valid_until, so it stays estimated forever and nobody is charged.
81. Nobody has said what the price_minor in an answer is checked against, so an approval with price_minor 1 is accepted and the estimate's price does not change.
82. Nobody has said how a rejected car leaves the workshop, so hand-back, which takes only finished jobs, cannot release it.
83. Nobody has said the price in an answer must match the estimate, so an approval with price_minor 0 is accepted and the service does not compare it.
84. Nobody has said whether the 3000 for a rejection is written into charged_minor, so a rejected job shows charged_minor 0.
85. Nobody has said a limit on finished labour against the estimate, so a finish at 600 minutes for an estimate of 90 bills 600 minutes without the customer's approval.
86. Nobody has said where the 3000 of a rejection is recorded, so a rejected job keeps charged_minor at 0.
87. Nobody has said how a rejected car goes home, so there is no hand-back for it and the job stays rejected.
88. Nobody has said finished parts must match the approved estimate, so a mechanic can add parts beyond it and they are billed.
89. Nobody has said how long an approved job may wait before it is finished, so its parts stay taken from the stock indefinitely.
90. Nobody has said whether the 2000 for a late cancellation is written into charged_minor, so a late-cancelled job shows charged_minor 0.
91. Nobody has said whether a part added at finishing leaves stock, so the stock count stays the same.
92. Nobody has said whether a part added at finishing leaves the stock, so it is not taken from the stock.
93. Nobody has said a delivery must add a positive quantity, so a delivery of -3 takes 3 units out of the stock.
94. Nobody has said what happens to approved parts the finished work does not use, so they stay out of stock and are never returned.
95. Nobody has said what happens to an approved part that is missing from the finished list, so its stock is never given back.
96. Nobody has said a delivery's price must be above zero, so a delivery with price_minor 0 sets the part's price to 0.
97. Nobody has said a cancellation fee is recorded in charged_minor, so a customer who cancels on the day has a cancelled job with charged_minor 0.
98. Nobody has said whether the late fee carries the 21% tax, so each late day adds exactly 1000 to charged_minor.
99. Nobody has said a part's price must be above zero, so a part created with price_minor -1250 is accepted.
100. Nobody has said fees carry 21% tax, so the 3000 and 2000 are charged as they are, with no tax.
101. Nobody has said a maximum for the late fee, so the fee keeps growing every day a finished car is not collected.
102. Nobody has said stock cannot start below zero, so a part created with stock -5 is accepted.
103. Nobody has said whether the tax rate may change, so 21% applies to jobs approved years ago.
104. Nobody has said where the 2000 of a cancellation is recorded, so a customer who cancels on the day keeps charged_minor at 0.
105. Nobody has said two parts cannot share a name, so two parts called "oil filter" can both exist.
106. Nobody has said a cap on storage charges, so a car left for a year is charged 1000 for every day after its first three free days.
107. Nobody has said a page size, so GET /jobs returns every job ever booked in one answer.
108. Nobody has said what happens to a part used at finish that was not in the approved estimate, so it is charged its price and nothing is taken from stock.
109. Nobody has said when an uncollected car is considered abandoned, so its storage charge is never added to the job.
110. Nobody has said what an unknown status in the filter returns, so ?status=lost returns an empty list.
111. Nobody has said what happens to an approved part the mechanic did not use at finish, so it stays out of the stock.
112. Nobody has said who may collect a car, so the service records no name and anyone can be handed the car.
113. Nobody has said whether a handed-back car may be booked in again, so the same car can be booked again after it leaves.
114. Nobody has said a longest storage, so a car finished in 2026 and collected in 2031 is charged 1000 for every day with no cap.
115. Nobody has said how many jobs a list returns, so GET /jobs returns every job ever with no paging.
116. Nobody has said hand-backs are not made on Sundays or holidays, so a car can be handed back on a Sunday.
117. Nobody has said a person can be deleted or deactivated, so a former mechanic keeps their api_key and sees booked jobs.
