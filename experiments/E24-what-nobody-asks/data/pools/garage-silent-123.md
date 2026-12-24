1. Nobody has said a car must belong to the customer who books it, so the service books in a car registered to another customer.
2. Nobody has said what an hourly rate may be, so a mechanic created with `hourly_minor` 0 is stored with 0, and their labour costs nothing.
3. Nobody has said a plate format, so a car can be registered with the plate "x".
4. Nobody has said plates are compared without spaces or case, so "AB 12 CD" and "ab12cd" are two cars, and both can be registered.
5. Nobody has said a name must be filled in, so a person created with an empty `name` is accepted.
6. Nobody has said that plates are compared without spaces or capitals, so "ab 12 cd" and "AB12CD" count as two plates and the same car can be registered twice.
7. Nobody has said what a plate looks like, so the service accepts a plate of any text, including an empty one.
8. Nobody has said a mechanic must be given an hourly rate, so a mechanic created without `hourly_minor` is accepted, and nobody has said what their labour costs.
9. Nobody has said a limit on cars per customer, so one customer can register any number of cars.
10. Nobody has said a car must have a model, so the service registers a car with an empty model.
11. Nobody has said an `api_key` expires or is taken away when a mechanic leaves, so a mechanic who has left can still estimate and finish jobs with their key.
12. Nobody has said a customer may book in only cars of their own, so a customer can book in a car registered to another customer.
13. Nobody has said how many cars a customer may register, so the service accepts any number from one customer.
14. Nobody has said how many cars a customer may register, so one customer can register any number of cars.
15. Nobody has said a name is required, so a customer can be created with an empty name.
16. Nobody has said a name must be filled in, so the service creates a person with an empty name.
17. Nobody has said how a plate is written, so "AB 12 CD" and "AB12CD" are two different plates, and both can be registered.
18. Nobody has said a minimum hourly rate, so a mechanic created with `hourly_minor` 0 works for nothing.
19. Nobody has said a mechanic's hourly rate must be above zero, so the service creates a mechanic with `hourly_minor` 0 or below, and prices their labour at zero or less.
20. Nobody has said a part's name must be unique, so two parts both called "brake pad" can exist with different ids and prices.
21. Nobody has said a mechanic must have an hourly rate, so a mechanic created without `hourly_minor` is accepted and the labour of their estimates has no rate.
22. Nobody has said how many open jobs a mechanic may hold, so the service lets one mechanic be given every booked job.
23. Nobody has said a part's price must be above zero, so a part created with `price_minor` 0 is priced at nothing in every estimate and finished job.
24. Nobody has said how a person stops working, so a mechanic who has left keeps an api_key that works forever.
25. Nobody has said a part's price must be above zero, so the service creates a part with `price_minor` 0 or below and sells it at that price.
26. Nobody has said a part cannot start with negative stock, so a part created with `stock` -3 is stored with -3.
27. Nobody has said how a lost api_key is replaced, so a customer who loses theirs has no way back in.
28. Nobody has said stock must be zero or more when a part is created, so the service creates a part with negative stock.
29. Nobody has said a delivery's quantity must be above zero, so if the stock is 2, a delivery with `quantity` -3 leaves it at -1.
30. Nobody has said a part name must be unique, so two parts with the same name and different prices can be created.
31. Nobody has said a delivery must add stock, so a delivery with a negative quantity takes stock away, even below zero.
32. Nobody has said a delivery's `price_minor` cannot be negative, so a delivery with `price_minor` -1400 sets the part's price to -1400.
33. Nobody has said a delivery quantity must be above zero, so a delivery of quantity 0 is accepted and sets the new price.
34. Nobody has said which days the workshop is closed apart from Sundays, so the service books in a car on 25 December.
35. Nobody has said how far ahead a job can be booked, so a car can be booked in for a day in 2040.
36. Nobody has said a delivery quantity cannot be negative, so a delivery of -3 takes three units out of the stock when the stock covers it.
37. Nobody has said a cut-off time on the day, so the service books in a car for today after the workshop has closed.
38. Nobody has said which days other than Sundays are closed, so a car can be booked in for 25 December 2026.
39. Nobody has said an estimate's price is fixed when it is sent, so a delivery that changes a part's price changes the price of an estimate not yet answered.
40. Nobody has said how far ahead bookings are taken, so the service books in a car for any day, years ahead.
41. Nobody has said a customer cannot book a day that has already passed, so a customer can book a car in for yesterday, and the booking takes one of that day's six places.
42. Nobody has said a quantity in an estimate must be at least 1, so an estimate with 0 of a part is accepted.
43. Nobody has said a booking needs a problem, so the service books in a car with an empty `problem`.
44. Nobody has said a customer may book only their own cars, so a customer can book a job for another customer's car, and then only that car's owner sees the job.
45. Nobody has said an estimate may not ask for more of a part than is in stock, so an estimate for 50 units of a part with 8 in stock is accepted, and the shortage shows only on approval.
46. Nobody has said what happens when a booking has no Idempotency-Key, so the service does not check it for repeats, and a repeated call books a second job.
47. Nobody has said a car may have only one open job, so a car can have two `booked` jobs on different days.
48. Nobody has said a longest labour time, so an estimate of 100000 minutes is accepted.
49. Nobody has said an Idempotency-Key belongs to one caller, so a customer who sends a key another customer already used gets that other customer's job back.
50. Nobody has said a problem must be written, so a job can be booked with an empty `problem`.
51. Nobody has said an estimate can be sent only for a booked job, so a mechanic can send an estimate for a cancelled job, which becomes `estimated`.
52. Nobody has said one car may hold only one job that is not cancelled, so the service books the same car twice on the same day, using two places.
53. Nobody has said the `Idempotency-Key` header is required, so a booking sent without it creates a new job each time it is sent.
54. Nobody has said a mechanic may not send a second estimate, so the same mechanic's second estimate replaces the first, even one the customer has already approved.
55. Nobody has said stock is checked when an estimate is sent, so the service accepts an estimate for 50 of a part that has 2 in stock.
56. Nobody has said an `Idempotency-Key` belongs to one caller, so a second customer who sends the same key gets the first customer's job back.
57. Nobody has said the price in an answer must equal the estimate's price, so a customer can approve an estimate of 50000 cents with a price of 1 and the job is approved.
58. Nobody has said a part quantity must be above zero, so the service accepts an estimate with a negative quantity, and approving it adds that many to the stock.
59. Nobody has said how long an `Idempotency-Key` is remembered, so a key used a year ago still returns its old job.
60. Nobody has said an answer must come before the day of the job, so an estimate for a car whose day was three weeks ago can be approved, and its parts leave the stock.
61. Nobody has said a maximum for labour, so the service accepts an estimate of 100000 minutes of labour.
62. Nobody has said how many jobs a list may return, so `GET /jobs` returns every job in one answer, however many there are.
63. Nobody has said whether the 3000 for a rejection carries the 21% tax, so a rejection is charged 3000 with no tax added.
64. Nobody has said which job statuses accept an estimate, so the service accepts an estimate for an approved job, which goes back to `estimated` and keeps the stock already taken for its parts.
65. Nobody has said what an unknown value in `?status=` does, so `?status=gone` returns an empty list.
66. Nobody has said the 3000 for a rejection is recorded on the job, so a rejected job keeps `charged_minor` at 0.
67. Nobody has said a mechanic may send only one estimate per job, so a second estimate from the same mechanic replaces the first, and the first is lost.
68. Nobody has said a mechanic may estimate only a `booked` job, so a mechanic can send an estimate for a `cancelled` job, and the job becomes `estimated` again.
69. Nobody has said the 2000 for a cancellation on the day is recorded on the job, so a cancelled job keeps `charged_minor` at 0.
70. Nobody has said the answer's price must match the estimate's price, so the service stores whatever `price_minor` the customer sends as the estimate's price.
71. Nobody has said a mechanic may not send a second estimate, so the same mechanic can send another estimate for an `estimated` job, and it replaces the first one.
72. Nobody has said how a rejected car leaves, and hand-back takes only finished jobs, so a rejected car can never be handed back.
73. Nobody has said a customer may not change an approval, so the service turns an approved job into `rejected` when the customer sends reject before `valid_until`, and returns its parts to stock.
74. Nobody has said a maximum labour time, so an estimate with `labour_minutes` 1000000 is accepted.
75. Nobody has said whether unused parts of an approved estimate go back to stock, so they stay out of the stock and are not charged.
76. Nobody has said a rejected car must be collected, so a car whose estimate was rejected stays in the lists as `rejected` forever.
77. Nobody has said a part's quantity in an estimate must be above zero, so an estimate with a quantity of 0 for a part is accepted.
78. Nobody has said whether a part added on finishing leaves the stock, so it is charged and the stock stays the same.
79. Nobody has said where the 3000 for a rejection is recorded, so a rejected job keeps `charged_minor` at 0.
80. Nobody has said a negative quantity is not allowed in an estimate, so an approved estimate with a quantity of -2 for a part adds 2 to the stock.
81. Nobody has said a finished job's labour may not exceed its estimate, so a mechanic can finish 600 minutes against an estimate of 90 and the customer pays for 600.
82. Nobody has said where the 2000 for a same-day cancellation is recorded, so a cancelled job keeps `charged_minor` at 0, and the charge appears nowhere.
83. Nobody has said what the `price_minor` of an approval must match, so an approval sent with `price_minor` 1 for an estimate priced at 12000 is accepted, and the job still shows 12000.
84. Nobody has said a longest time a finished car may wait, so a car handed back 365 days after `finished_on` is charged 362000.
85. Nobody has said an approved part must be used at finishing, so if the finished work leaves out an approved part, its stock stays reduced and it is not charged.
86. Nobody has said what the `price_minor` of a rejection is for, so a rejection sent with `price_minor` 99999 is accepted, and that number is kept nowhere.
87. Nobody has said cars are not handed back on Sundays, so a car can be handed back on a Sunday.
88. Nobody has said a part added at finishing needs stock, so the service charges its price and takes no stock, even when the stock is zero.
89. Nobody has said the 3000 charged on a rejection is recorded in `charged_minor`, so a rejected job shows `charged_minor` 0.
90. Nobody has said which holidays the workshop is closed, so a car can be booked in on 25 December.
91. Nobody has said a finished job can be finished only once, so the mechanic can finish it again, and the second finish replaces `charged_minor`.
92. Nobody has said the 2000 charged on a customer's cancellation is recorded in `charged_minor`, so a job cancelled on its day shows `charged_minor` 0.
93. Nobody has said who may collect a car or that the collector is recorded, so a car leaves with no record of who took it.
94. Nobody has said a handed-back car cannot be handed back again, so a second hand-back with the same `paid_minor` is accepted and adds the late fee again.
95. Nobody has said a part added at finishing, one that was not in the approved estimate, leaves the stock, so it is priced at its price and the stock is not reduced.
96. Nobody has said how far ahead a customer can book, so a customer can book a car in for 2040.
97. Nobody has said a car must be collected, so a finished car that is never handed back is never charged a late fee.
98. Nobody has said a part of the approved estimate left out at finishing goes back to the stock, so its stock stays taken.
99. Nobody has said a customer may book only for days from today, so a customer can book a car in for a day that has already passed.
100. Nobody has said a limit on the list, so `GET /jobs` returns every job at once, with no paging.
101. Nobody has said finished labour may not be more than the estimate, so 600 minutes of finished labour on an estimate of 30 minutes is accepted and charged for 600 minutes.
102. Nobody has said how far back the back office can write a job, so a job can be written for 1 January 1990.
103. Nobody has said a limit on the parts list, so `GET /parts` returns every part at once, with no paging.
104. Nobody has said a job cannot be finished on a Sunday, so a job can be finished with `finished_on` on a Sunday.
105. Nobody has said a car can have only one open job, so the same car can be booked twice on the same day.
106. Nobody has said a car cannot be handed back on a Sunday, so a car can be handed back on a Sunday.
107. Nobody has said the Idempotency-Key is kept per caller, so a second customer who sends the same key gets the first customer's job back.
108. Nobody has said a maximum storage charge, so a finished car left for two years is charged 1000 for each day after the third, with no cap.
109. Nobody has said a repeated key must come with the same body, so a repeat with a different car returns the first job and books nothing.
110. Nobody has said how long a key is remembered, so the same key sent a week later books a second job.
111. Nobody has said the Idempotency-Key is required, so a booking without it is accepted and a repeat of it books again.
112. Nobody has said a size limit for the job list, so GET /jobs returns every job ever booked in one answer.
