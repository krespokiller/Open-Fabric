1. When a customer rejects an estimate and the 3000 charge applies, is 3000 put into the job's charged_minor straight away, and does the 21% tax apply to it?
2. When a customer approves, must their price_minor equal the estimate's price_minor exactly? If not, should the call be refused, or does it count as agreement to the price they sent?
3. When a customer answers an estimate, must the `price_minor` they send equal the estimate's price? If it differs, is the call refused, or is the sent price taken as the agreed price?
4. When a customer cancels a booked job on or after its day and is charged 2000, is that 2000 kept as the cancelled job's charged_minor, and does the 21% tax apply to it?
5. On a rejection, what does price_minor mean? Must it be 3000, or is it ignored?
6. Is the estimate's price fixed when the mechanic sends it, or is it worked out again when the customer answers, if part prices change in between (for example, a delivery sets a new price)?
7. Is there any charge when a booked car never comes in (no-show), or is it free to cancel?
8. After a rejection, how does the customer pay the 3000 and collect the car, given that hand-back is only for finished jobs?
9. When the work is finished, are the parts of the approved estimate priced at the prices they had when the estimate was sent, or at the prices they had when the customer approved it?
10. For a rejected job, how is the 3000 collected and how does the car leave, given that hand-back only applies to finished jobs?
11. Is the 3000 rejection charge stored as the job's charged_minor, and is the job closed once it is rejected?
12. Does a rejected job's `charged_minor` show 3000 straight away, or only later?
13. For the 3 free days after finished_on, if the car is finished on day D, is D+3 free and is the first charged day D+4?
14. When valid_until passes with no answer, does the job stay estimated, become expired (a new status), or get cancelled automatically? Is any charge due?
15. Are the 3000 rejection charge, the 2000 cancellation charge and the 1000 late-return charge taxed at 21% like labour and parts, or are they taken as flat amounts?
16. Does the 1000-per-day late fee carry the 21% tax, and is it added to charged_minor at hand-back so that paid_minor must equal the total including the fee?
17. After valid_until, should a customer who repeats an earlier approve or reject get the job back unchanged, or be refused as too late?
18. Is the 2000 cancellation charge stored in `charged_minor` of the cancelled job, so that it is what the customer owes?
19. Does the back office ever correct a charged_minor after finish or hand-back, for example after a mistake or a disputed amount?
20. Can a customer change their decision after answering (reject after approve, or approve after reject), or is the first answer final?
21. For a car finished on 10 January, which hand-back days are charged? Is a hand-back on 13 January free, on 14 January 1000, and on 16 January 3000?
22. When the customer approves, should price_minor equal the estimate's price exactly, and what should happen if it does not?
23. Can the back office record an answer on a customer's behalf, for customers who answer by phone?
24. What status does an `estimated` job get when its `valid_until` passes without an answer, and who may cancel it then?
25. When the customer rejects, what should price_minor be, and is it checked against anything?
26. Should sending an estimate check stock now, or only the customer's approval?
27. Can a mechanic send a new estimate for a job that is already `estimated` and not yet answered, replacing the first one? Can they do it after the first has lapsed?
28. If a part's price changes between the estimate and the customer's answer, does the answer use the price quoted in the estimate or the new price?
29. If stock of an estimated part is short when the customer approves, should the job stay estimated so the mechanic can send a new estimate?
30. Can a mechanic estimate a job again after the customer has rejected it?
31. How is labour charged for minutes that are not whole hours: exactly pro rata to the minute, or rounded up to a block such as 15 minutes?
32. Can the same mechanic send a second estimate on a job before the customer answers, replacing the first?
33. After `valid_until` has passed, does a repeated answer with the same decision still return the job unchanged, or is it refused?
34. When the work is finished, which hourly rate applies: the mechanic's rate when the estimate was sent, or their rate on the finish day?
35. After a rejection or a refused approval, can any mechanic estimate the same job again?
36. If the customer repeats an answer with the same decision but a different `price_minor`, what happens?
37. If the real work on a finished job costs more than the approved estimate, may the price be charged without the customer approving the higher amount again?
38. Must the car's day have arrived before a mechanic can estimate? Can an estimate be sent for a job whose day is already past?
39. Can the back office record an answer on behalf of a customer who phones in, since the answer endpoint lists only the customer?
40. On finishing, do parts from the approved estimate that were not used go back to stock?
41. When are an estimate's part prices fixed: when the mechanic sends it, or when the customer approves? Deliveries can change prices in between.
42. Can the back office register a car for a customer who phones in, since the car endpoint lists only customers?
43. On finishing, if more of a part is used than approved, or a part not in the estimate is used, and stock is too low, is the finish refused?
44. Is a mechanic's hourly rate fixed for good? If it can change, do existing estimates keep the old rate?
45. Can the back office record an estimate or a finish on behalf of a mechanic, for example from a phone call?
46. Can a mechanic send a new estimate for a job they have already estimated, to correct a mistake?
47. Is labour billed to the exact minute, or rounded up to a block such as 15 minutes?
48. How far ahead may a customer book a car in? Can a customer ever book a day that has already passed?
49. After a rejection, or after valid_until has passed with no answer, can a mechanic send a new estimate for the same job?
50. Does "14 days away" mean 14 x 24 hours from the moment of the call, or up to the same time 14 calendar days later? Is exactly 14 days allowed?
51. Does the Sunday rule apply to jobs the back office writes down after the fact?
52. If valid_until passes with no answer, does the job stay `estimated` indefinitely, and who may then cancel it?
53. If a car is finished on day D, is a hand-back on D+3 free, with the first 1000 charged on D+4?
54. Must finish and hand-back also avoid Sundays, or is the Sunday rule only for the day a car comes in?
55. If the customer sends the same decision again after valid_until has passed, should they get the job back unchanged, or be refused?
56. Does the 1000 late fee count each day from D+4 through the hand-back day inclusive, with no cap?
57. Can the day of a `booked` job be moved, or must the customer cancel and book again?
58. Is stock checked when the estimate is sent, or only when the customer approves?
59. Are the 1000 late fee, the 2000 cancellation fee and the 3000 rejection charge subject to the 21% tax, or are they exact amounts?
60. Is an `Idempotency-Key` kept per caller, or is it shared across all callers?
61. Can the back office record an answer to an estimate for a customer who answers by phone?
62. At finish, if a part from the approved estimate is left off the finished list, does its stock go back to the shelf?
63. If a repeated booking key comes with a different car or day, does the caller get the first job back, or a refusal?
64. Can a job be handed over to a different mechanic, for example when the first is off sick, and what happens to the estimate then?
65. At finish, if the finished list adds a part not in the estimate, or more of an approved part, should the extra come from stock? Is the finish refused if stock is short?
66. If the first booking with a key was refused (for example, the day was full), does a repeat with the same key get that refusal, or may the caller try again?
67. If a mechanic's hourly rate changes, does the new rate apply to estimates already sent?
68. For an approved part whose quantity rises at finish, is the whole line priced at the approved price, or only the approved units at that price with the extra at the current price?
69. Is the stock checked when the mechanic sends the estimate, or only when the customer approves it?
70. Can a car have more than one open job at the same time, for example a booked job and an approved job?
71. Can a customer book a car for a day that has already passed?
72. When a job is finished, are parts from the approved estimate that were not used given back to stock?
73. Can a customer move a booked job to another day, or must they cancel and book again?
74. Can the back office book a backdated job on a Sunday?
75. At finishing, if a part of the estimate is used in a larger quantity than was estimated, is the extra quantity priced at the estimate's price or at the current price, and is it taken from stock?
76. Can the back office register a car for a customer who comes in by phone or in person, since only customers can register cars?
77. Does the cap of 6 cars per day apply to backdated entries, and should a backdated entry be refused when that day is full?
78. At finishing, parts that were not in the estimate are priced at their current price. Are they taken from stock, and is the call refused if there is not enough?
79. If a car is sold to a new owner, can the new owner register it, and can the old owner's jobs still be seen by the old owner?
80. Is there a limit on how far ahead a booking can be made?
81. Can `finished_on` be earlier than the day the customer approved the estimate?
82. Should plates be compared ignoring case and spaces, so that "ab 12 cd" and "AB12CD" count as the same plate?
83. Can a car have two open jobs at once, for example a second booking while the first is estimated?
84. Is there an upper limit on labour minutes, in an estimate or in the finished work?
85. Does the no-Sunday rule also apply to back-office jobs written down for a past Sunday?
86. If the same Idempotency-Key comes with a different body, what should happen? Is the key scoped per caller or shared across the workshop?
87. Can a part be created with zero stock, can a delivery have a quantity of zero, and can a part have a price of zero?
88. For a past day that already has 6 cars, should a back-office entry be refused or still recorded, since those cars have already come in?
89. If a booking attempt is refused (Sunday or full day), should a repeat with the same key be refused again, or can it be retried?
90. Can two parts have the same name?
91. Is there a limit on how far ahead a customer can book, and is there a cut-off time on the booking day after which no booking or cancellation for that day is allowed?
92. When a customer cancels on or after the job's day and is charged 2000, is that stored as the cancelled job's charged_minor, and how is it collected?
93. Are plates compared ignoring case and spaces, so that "ab 12 cd" and "AB12CD" count as the same plate?
94. Is the Idempotency-Key scoped to each caller, and what happens if the same key is sent with a different car or day?
95. Is an admin cancellation on or after the job's day free, since the 2000 charge applies only to customers?
96. If a car is sold or no longer used, may its plate be registered again by someone else?
97. How long should an Idempotency-Key be remembered, and if the first job has since been cancelled, should a repeat return that cancelled job?
98. Can mechanics still see cancelled or rejected jobs they estimated?
99. If a customer or mechanic loses their `api_key`, should it be replaceable, and by whom?
100. Must the back office also send an Idempotency-Key when it books a job?
101. Can the plate of a car ever be freed for another customer, for example when the car is sold? Are plates compared ignoring case, spaces and dashes?
102. Should the 14-day limit on `valid_until` be counted from the moment the estimate is sent, to the exact hour?
103. Can a mechanic look up a single job by id if it is still booked, or if another mechanic has estimated it?
104. Can stock be corrected downward for breakage or a stock count? The brief has no endpoint for it.
105. Are estimates, finishes and hand-backs allowed on Sundays, or does the no-Sunday rule apply only to taking cars in?
106. Is there a maximum for labour minutes or part quantities in an estimate or in the finished work?
107. Is the 14-day limit on valid_until counted from the moment the estimate is sent, or from the start of that day?
108. What is the smallest quantity of a part allowed on an estimate or a finish, and can a finish leave out a part from the estimate?
109. Can a part be withdrawn, renamed or deleted while estimates or jobs still use it?
110. Can two parts have the same name, and can a part be delivered with a quantity of zero or a price of zero?
