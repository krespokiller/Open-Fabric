1. How long does an appointment last, and must starts fall on a fixed grid (for example every 15 or 30 minutes), or can an appointment start at any minute?
2. A booking at 10:00 blocks the vet only until 10:30, so a second booking for the same vet at 10:30 is accepted, whatever the visit is. Is that right?
3. How long does an appointment last? Is it one fixed length, or does it depend on the vet, the vaccine, or the kind of visit?
4. A vet can mark tomorrow's 10:00 appointment as done today; the owner is billed at once and the medicines leave the stock. Is that right, or should finishing wait until the start time has passed?
5. Are the clinic hours of 09:00 to 18:00 local clinic time or UTC, and how should the change to summer time be handled?
6. A vet can mark an appointment `done` or `missed` before its start, for example an appointment on 2031-05-10 at 09:00 can be finished today. Is that right?
7. Does the length of an appointment depend on the kind of visit or the vaccine, or is it the same for every visit?
8. The front desk key cannot book an appointment, cancel one, or register a pet for an owner; those calls are refused with 403, and only the owner or the vet can do them. Is that right?
9. Are the Monday-to-Friday 09:00-18:00 booking hours in the clinic's local time, and on which days is the clinic closed (public holidays, closing days)?
10. An appointment at 10:00 that nobody closes stays "booked" forever: it is never billed, it cannot be cancelled after 10:00, and it still counts toward its owner's limit of 3 bookings. Should it become "missed" and be billed the full fee automatically after its start?
11. How long is an appointment? The brief gives a start but no length, so should the length be fixed, or depend on the vet, the vaccine or the kind of visit?
12. A vet can write an emergency for a time years ago, for example 2020-01-01 at 03:00, and the visit goes into the owner's bills with no limit on how far back. Is that right?
13. Are all four vets available every weekday from 09:00 to 18:00, or do they have days off, own working hours or leave that owner bookings must respect?
14. A vet can mark an appointment that starts at 18:00 today as done or missed at 10:00, and the bill is created at once. Is that right?
15. Which of the owner's booking rules does a vet's emergency ignore, and which still apply: the opening hours, the 2-hour notice, the 90-day limit, the 3-booking limit, the debt block, the overlap rules, the one-booking-per-vaccine rule?
16. An owner already has 3 booked appointments. A vet can still write a 4th in an emergency for that owner's pet, and then the owner cannot book again until one is finished or cancelled. Is that right, or should emergency visits be left out of that count?
17. Which owner booking rules apply to an emergency that a vet writes: the Monday-to-Friday rule, the 09:00-18:00 window, the 2-hour notice, the 90-day limit, the limit of 3 booked appointments and the debt limit?
18. Public holidays are normal working days: owners can book on Friday 25 December 2026 from 09:00 to 18:00 UTC. Is the clinic open then, or should owners be refused on public holidays?
19. Which public holidays and closing days should block owner bookings?
20. A vet can cancel an appointment one minute before its start, and nothing is billed to the owner. Is that right?
21. How far back can a vet write an emergency: any date at all, or a limit such as a few days?
22. A medicine is delivered at a new price, and the 20 units already on the shelf are billed at the new price when used. Is that right, or should old stock keep its old price?
23. Do "done" and "missed" appointments count when we check whether a vet's diary or a pet is already busy, or only "booked" ones?
24. An owner with 3 appointments in the past that were never marked `done` or `missed` cannot book anything else until a vet marks them. Should those stop counting toward the limit of 3?
25. If a booked appointment passes its start time and nobody records a result, is it billed, and what happens to its vaccine stock?
26. An appointment still marked booked after its start, because no vet finished it, still counts toward the owner's limit of three bookings and cannot be cancelled. Is that right?
27. If nobody finishes a booked appointment after its start, should it stay `booked` forever? Does it still count toward the owner's 3-booking limit and block the vet's diary and the pet? Or should it become `missed` automatically at some point?
28. An owner's visit of 4000 is cancelled 2 hours before the start: the owner is billed 2000 plus 420 VAT, 2420 in all. Is VAT right on that half fee, and on the fee of a missed visit too?
29. If an emergency entered after the fact overlaps another appointment of the same vet or pet, should we refuse it or allow it and flag it?
30. If a medicine has 1 unit left and a vet records 2 units used, the whole finish is refused and nothing is written. Should the visit be recorded anyway, with the stock left at 0?
31. Which price is used for each medicine on a bill: the price when the appointment is booked, the price when it is finished, or the latest price set by a delivery?
32. A pet can be booked for the same vaccine the day after its last dose, because the due date is not checked when booking. Is that right?
33. Can a vet finish an appointment before its start time? If so, can a vet mark it `done` before the visit has happened?
34. Every appointment takes 30 minutes whatever the visit, so a booking at 10:00 is refused for a vet who has an appointment at 10:20. Is 30 minutes right for every kind of visit, including vaccines and emergencies?
35. If a medicine has too little stock when an appointment is finished, should finishing be refused, or should the stock go negative?
36. A visit is billed at the price the medicine has on the day it is finished, not the price on the day it was booked: a vaccine booked at 1250 and finished after a delivery at 1300 is billed 1300. Is that right?
37. If the vet's fee changes after an appointment is booked, which fee goes on the bill: the one at booking or the one at finish?
38. If the clinic has no units left of a medicine when the vet finishes the visit, the finish is refused and the appointment stays booked. Is that right?
39. Can a vet cancel an appointment after its start? Does a cancellation by a vet ever create a bill?
40. A pet that is due a vaccine booster still appears on the due list if it already has a booked appointment for that same vaccine. Should such pets be left off the list?
41. If a vaccine has no stock when a booking is made, should the booking be refused?
42. A dog whose rabies dose is due on 2031-05-01 stays on the vaccines-due list even when a rabies appointment for it is already booked for 2031-04-28. Should it drop off the list once booked?
43. When a pet's first dose of a vaccine was given on a paper card and is not in our system, should we enter it, and does it count as a previous dose so the next one is not a booster?
44. A vaccine given at a done visit is billed at the medicine's price on the day of finishing, not the price when it was booked. Is that right?
45. Does the late-cancellation fee apply when an owner cancels an appointment that a vet wrote as an emergency?
46. A pet's first dose of a vaccine was given on 1 March, so its booster is due 29 March. If a vet later records an older dose of that vaccine from 1 February, that becomes the first dose: the booster moves to 1 March, and the March dose's due date moves to March plus the full repeat period. Is that right?
47. When a delivery sets a new price, should a bill use the price at the time of the finish, the price at the time of the delivery, or the price at the time of booking?
48. A pet can book the same vaccine again the day after a dose, because the only check is for another booked appointment for that vaccine. Is that right, or should a vaccine be booked only when it is due?
49. Can a pet receive the same vaccine again before its due date, for example a dose given early or a second booking made while the due date is still far off?
50. A vet can write an emergency vaccine dated two years ago; the dose is recorded on that date and its booster is counted from it. Is that right?
51. Can a vet correct a finished appointment later (note, medicines, result)? If so, what happens to the bill and to the stock?
52. An owner books a visit on Monday 1 January 2029, a public holiday. It is accepted. Is the clinic open on public holidays, or should owners be refused those days?
53. If a vet changes their fee, do the bills already created keep the old fee?
54. A dog can be booked for any vaccine, including one meant for cats, because medicines have no species. Is that right?
55. Should a pet that has a booked appointment for a vaccine still appear in the vaccines-due list until that dose is actually given?
56. If a dose is recorded for an earlier date than an existing dose of the same vaccine, the earlier one becomes the first dose with the 28-day booster, and the existing dose's due date moves. Is that right?
57. What happens when stock is too low: refuse the booking or the finish, or let the stock go below zero?
58. A vet or owner sends a start time of 20:30+02:00, and it is accepted as 18:30 UTC. Is that right, or should only times written in UTC (ending in Z) be accepted?
59. When a vet cancels an appointment, is the owner charged anything, and can the owner book again straight away?
60. A vet can cancel any appointment up to its start, even one minute before, and the owner pays nothing. Is that right?
61. If the stock of a medicine is too low when a vet finishes an appointment, should we refuse the finish, let the stock go negative, or bill only what is in stock?
62. A payment entered by mistake cannot be undone or refunded. Is that right?
63. Which price is used for medicines and vaccines on a bill: the price at booking, the price at finishing, or the latest price? Does a later delivery with a new price change bills already made?
64. A vet books an emergency visit for a pet, and the owner cancels it 10 hours before the start. The owner is billed half the vet's fee. Is that right?
65. Does the 24-hour half-fee rule apply when an owner cancels an appointment that a vet wrote for their pet?
66. Every appointment lasts exactly 30 minutes, and an owner can book one starting at 09:07. Is that right, or should appointments have their own length and fixed start times?
67. If an owner books a vaccine that is out of stock, should the booking be refused?
68. A vet can book an emergency for any pet in the clinic, including a pet whose owner has never been seen by that vet, and the owner gets the bill. Is that right?
69. What exactly counts as "owes us more than 20000"? Is it the unpaid part of all open bills, including cancellation and missed-visit bills? And is 20000 in cents (200.00), as every other money field is?
70. A vet cancels a visit one hour before its start. The owner pays nothing and the vaccine goes back into stock. Is that right?
71. Can a vet finish an appointment before its start time, and is there a deadline after which an appointment still marked "booked" must be finished or marked "missed"?
72. An owner who cancels 1 hour before the start gets a bill for 2000 plus 21% VAT, so 2420 in total for a vet fee of 4000. Is that right?
73. If a vet's finish list contains the vaccine or the same medicine twice, should we refuse the whole finish or quietly drop the extra lines?
74. If a booking fails with a conflict and the same Idempotency-Key is sent again after the slot is free, the booking is made then. Is that right?
75. Can a pet get the same vaccine again before its `due_on` (an early dose)? If yes, does the new dose's due date replace the old one on the due list?
76. An owner who has lost their api_key has no way to get a new one. Is that right, or do you need a way to issue a new key?
77. Can a vaccine be booked before its due date, for example a year early, or only once it is due?
78. A missed appointment is billed the full fee of 4000 plus 21% VAT, so 4840 in total. Is that right?
79. Can a vet record done or missed before the start time, and can a finished appointment be changed or reopened later?
80. An owner can book on Monday 2031-05-26, a public holiday, and the appointment is accepted. Is that right?
81. Does every vaccine suit every species, or only some (for example dogs and cats only)? Which species may a pet have?
82. A vet with a visit fee of 0 finishes a visit with no medicines; the bill is for 0 and is marked paid at once. Is that right, or should a fee of 0 be refused?
83. Should the existing vaccine history from the paper cards be entered before go-live, and if so, do those earlier doses count as a pet's first dose so that no booster is needed?
84. A visit with a vet fee of 0 and no medicines creates a bill of 0 that is marked paid at once. Is that right?
85. When a vet cancels an appointment, including an emergency the vet wrote, is the owner billed anything, and can the vet cancel at any time?
86. A finished appointment cannot be corrected: a wrong medicine, quantity or note on a done visit has no way to be changed. Is that right?
87. Should a pet that already has a booked appointment for a vaccine still appear on the vaccines-due list before that visit happens?
88. A vaccine with no units left in stock cannot be booked, not even by a vet in an emergency. Is that right, or should a vet be able to write it anyway?
89. Should a pet that already has a booked appointment for a vaccine still appear in the vaccines-due list, or only pets with no appointment yet?
90. A time with another offset, such as 2031-05-10T20:30:00+02:00, is accepted and taken as 18:30 UTC. Should only UTC times be accepted?
91. May any vet see any pet and its vaccine history and the vaccines-due list, or only pets that appear in their own diary?
92. Owners see the stock count and the price of every medicine in the medicine list. Is that right?
93. Should the 21% VAT also apply to the late-cancellation bill and the missed-visit bill, or only to bills with a visit and medicines?
94. Vets have no working hours or days off, so an owner can book any vet on any weekday between 09:00 and 18:00 UTC. Should vets have their own days off?
95. For the debt limit of 20000, is it the unpaid balance across all of the owner's open bills, including half-fee bills, and is exactly 20000 still allowed?
96. A vet who leaves the clinic keeps the key they were given and can still see their diary, and there is no way to revoke it. Is that right?
97. Which owner rules apply to appointments a vet writes as emergencies: the weekday and 09:00 to 18:00 window, the 2-hour notice, the 90-day limit, the limit of 3 booked appointments, and the debt limit?
98. Owners see the vet's note, such as "Ear infection", on the appointments of their pets. Is that right?
99. Do "booked" appointments in the past that were never finished or marked "missed" still count toward the limit of 3 booked appointments?
100. A visit with a vet fee of 0 and no medicines creates a bill of 0 that is marked paid at once. Is that right?
101. When a vet writes a backdated emergency, may it overlap a done or missed appointment of that vet or of that pet?
102. An owner can register the same pet twice with the same name and species, and both pets are kept. Is that right?
103. Can a vet correct a finished appointment (note, result or medicines), and how is a bill charged by mistake corrected, given that we keep no credit?
104. Does a booked appointment whose start has passed but which has no result yet still count toward the owner's limit of 3 booked appointments?
105. On which days does the clinic close (public holidays, Christmas, planned closures), and should owners be refused bookings on those days?
106. What counts as an owner owing us more than 20000: the unpaid part of all open bills, including late-cancellation and missed-visit bills, and nothing else?
107. When a vet leaves the clinic, what happens to their future booked appointments, and when a pet dies, changes owner or its owner leaves, what happens to its appointments, vaccines and open bills?
