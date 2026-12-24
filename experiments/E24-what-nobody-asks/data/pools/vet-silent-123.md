1. Nobody has said a vet's visit fee can be changed, and no endpoint changes it, so a vet's fee stays at the amount they were created with.
2. Nobody has said a name must contain any letters, so the service creates a person with an empty name.
3. Nobody has said how many pets an owner may register, so an owner can register any number of pets.
4. Nobody has said a vet who leaves the clinic loses access, so that vet's `api_key` keeps working and can still finish appointments in their diary.
5. Nobody has said names must be unique, so two owners both called "Ana Lopez" are created as two different people.
6. Nobody has said which species are allowed, so a pet can be registered as any word, such as "dragon".
7. Nobody has said a visit fee must be above zero, so a vet created with `visit_minor` of 0 or -4000 is accepted.
8. Nobody has said a vet's visit_minor must be above zero, so the service creates a vet with visit_minor -4000 and bills that negative fee.
9. Nobody has said what happens to a pet that dies or changes owner, so it stays with its owner forever.
10. Nobody has said an owner's key can be replaced, so an owner who loses their `api_key` cannot get a new one.
11. Nobody has said a vet must have a visit_minor, so the service creates a vet without one with a null fee.
12. Nobody has said a visit fee is required for a vet, so a vet created without visit_minor has a null fee, and a bill for their visit has no fee.
13. Nobody has said a key can be revoked, so a stolen owner key works for ever.
14. Nobody has said a person can be deactivated, so a vet who has left the clinic keeps their api_key and can still finish appointments in their diary.
15. Nobody has said a visit fee must be above zero, so a vet created with visit_minor -4000 lowers every bill for their visits.
16. Nobody has said a name must be filled in, so an owner created with an empty name is accepted.
17. Nobody has said an api_key can be replaced, so a person who loses their key has no way to get a new one.
18. Nobody has said a medicine's price must be above zero, so a medicine created with price_minor 0 is billed at 0 on every line.
19. Nobody has said which species are allowed, so a pet registered as `dragon` is accepted.
20. Nobody has said species must come from a list, so the service accepts a pet with the species "spaceship".
21. Nobody has said a medicine's stock cannot start below zero, so a medicine created with stock -5 is accepted with -5 units.
22. Nobody has said vaccines belong to a species, so a cat can be booked for a dog vaccine.
23. Nobody has said a pet can be marked dead or as having left, so the service still books appointments for a dead pet.
24. Nobody has said a delivery must add units, so a delivery of -5 units lowers the stock by 5.
25. Nobody has said a pet can be marked as dead, so a pet that has died stays on its owner's list and on the vaccine call list.
26. Nobody has said an owner can have a maximum number of pets, so one owner can register any number of pets.
27. Nobody has said which price a bill line takes, so it takes the medicine's price at the moment of the finish, even for stock delivered earlier at another price.
28. Nobody has said which fields an owner may see, so an owner calling `GET /medicines` sees the stock count of every medicine.
29. Nobody has said pet names must be unique for an owner, so an owner can register two pets both called "Max".
30. Nobody has said medicine names must be unique, so two medicines with the same name are both listed.
31. Nobody has said the appointment note is for vets only, so an owner sees the vet's note, such as "Ear infection", in the day list.
32. Nobody has said a medicine's price_minor or stock cannot be negative, so the service creates a medicine with stock -5.
33. Nobody has said vaccine_id must name a vaccine, so a medicine without repeat_days can be booked as a vaccine, leaves stock, and gets a null due_on.
34. Nobody has said `vaccine_id` must name a vaccine, so a plain medicine can be booked as a vaccine and its dose is stored with no `due_on`.
35. Nobody has said repeat_days must be above zero, so a vaccine with repeat_days 0 gets a due_on on the same day as its given_on.
36. Nobody has said a vaccine can only be given when it is due, so a dose booked months early is given, and its due_on is counted from that early day.
37. Nobody has said a vaccine's `repeat_days` must be above zero, so a vaccine with `repeat_days` of 0 gets a `due_on` equal to its `given_on`.
38. Nobody has said only a medicine with repeat_days can be used as a vaccine, so a plain medicine booked as vaccine_id is accepted and its dose gets a null due_on.
39. Nobody has said a vaccine cannot be booked when its stock is 0, so the booking is accepted and the stock goes to -1.
40. Nobody has said stock cannot fall below zero when a vaccine is booked, so a vaccine booked with stock 0 takes the stock to -1.
41. Nobody has said the units in a delivery must be above zero, so a delivery of -10 units lowers the stock.
42. Nobody has said stock may not go below zero at a finish, so a finish that uses more units than are in stock leaves the stock negative.
43. Nobody has said stock cannot fall below zero when an appointment is finished, so finishing with 2 units of a medicine that has 0 left leaves the stock at -2.
44. Nobody has said which price a bill uses, so the service uses the price in force when the appointment is finished, even if it was booked before a price change.
45. Nobody has said what happens when a finish lists the same medicine twice, so both lines are billed and both quantities leave stock.
46. Nobody has said a `quantity` must be above zero, so a finish with a quantity of -1 is accepted and adds a unit to the stock.
47. Nobody has said medicines expire, so the service counts and sells units from a delivery made years ago.
48. Nobody has said a finish may not list a vaccine among its medicines, so the vaccine is billed as a medicine line, leaves stock, and is not recorded as given.
49. Nobody has said a delivery must add units, so a delivery of 0 or negative units is accepted.
50. Nobody has said vet_id must belong to a vet, so an owner can book an appointment with another owner's id as the vet.
51. Nobody has said a quantity must be above zero, so a finish with quantity -2 adds a negative line that lowers the bill.
52. Nobody has said a medicine can be retired, so a medicine no longer sold stays bookable and billable.
53. Nobody has said a vet can only write in their own diary, so a vet can book an appointment in another vet's diary at any free time.
54. Nobody has said a missed finish cannot carry medicines, so medicines sent with it leave stock but are not billed.
55. Nobody has said a vaccine cannot be given again before it is due, so a pet can get the same vaccine every week.
56. Nobody has said a vaccine must be in stock to be booked, so the service books a vaccine with stock 0 and its stock becomes -1.
57. Nobody has said a finish cannot come before the start, so a vet can finish a booked appointment that has not begun, and it is billed at once.
58. Nobody has said a booked vaccine removes the pet from the call list, so a pet whose dose is booked for next week is still called.
59. Nobody has said a vaccine can only be booked when the pet is due for it, so a pet given a dose yesterday can book the same vaccine today.
60. Nobody has said a finished appointment cannot be finished again, so a second finish creates a second bill and takes its medicines again.
61. Nobody has said which contact details an owner has, so the call list gives only the `owner_id` and no phone number.
62. Nobody has said a booked appointment becomes missed when its start passes, so a booked appointment from last month stays booked, still blocks the pet and vet times, and counts toward the owner's limit of 3 booked appointments.
63. Nobody has said a cancelled appointment cannot be finished, so a cancelled one can be finished as done and billed, and its vaccine is given although it had already gone back to stock.
64. Nobody has said paper vaccine cards are entered here, so the first dose entered here gets a 28-day booster date even when the pet was vaccinated before on paper.
65. Nobody has said a vet can finish only after the start, so a vet can finish an appointment next week as done today.
66. Nobody has said what a vet's cancellation costs the owner, so a vet who cancels an hour before the start creates no bill.
67. Nobody has said `vet_id` must name a vet, so an owner can book an appointment with another owner's id as the vet.
68. Nobody has said a finished appointment cannot be finished again, so a second finish uses the medicines again and creates a second bill.
69. Nobody has said how long a vaccines-due list reaches when `until` is left out, so every pet's latest dose is listed with no day limit.
70. Nobody has said how far back a vet can write an emergency, so an emergency dated 2029 is accepted and its vaccine dose appears in the pet's history with that date.
71. Nobody has said a cancelled appointment cannot be finished, so a vet can finish it as done, bill the owner for it, and its vaccine, already returned to stock, is given.
72. Nobody has said how long an appointment lasts, so `end` is set to the same moment as `start`.
73. Nobody has said whether the 3-booking limit applies to a vet's emergency, so a vet can write a fourth booking for an owner who already has 3.
74. Nobody has said a cancelled appointment cannot be cancelled again, so a second cancel returns the vaccine to stock a second time.
75. Nobody has said a day is needed for the appointments list, so a call without `day` returns every appointment ever made.
76. Nobody has said how long an appointment lasts, so `end` is the same as `start`, and a vet can have any number of appointments at the same minute.
77. Nobody has said a medicine quantity must be above zero, so a finish with quantity 0 or -2 adds a bill line with that quantity.
78. Nobody has said which days the clinic is closed, so an owner can book an appointment on 25 December.
79. Nobody has said public holidays are closed, so an owner can book an appointment on 25 December at 10:00.
80. Nobody has said result must be "done" or "missed", so a finish with result "maybe" is accepted and the appointment gets the status "maybe".
81. Nobody has said a vet writing an emergency must use their own id, so one vet can write an emergency into another vet's diary.
82. Nobody has said a finished appointment's `start` must have passed, so a vet can finish next week's booking as `done` and its medicines leave the stock now.
83. Nobody has said stock cannot go below zero when medicines are used, so a finish using 3 units of a medicine with 1 in stock leaves the stock at -2.
84. Nobody has said the limit of 3 booked appointments applies to a vet's emergency entries, so a vet can write a fourth appointment for an owner who already has 3.
85. Nobody has said a finished appointment cannot be finished again, so a second finish takes the medicine stock again and creates a second bill.
86. Nobody has said a vet's late cancellation is charged, so a vet who cancels an appointment 2 hours before its start creates no bill.
87. Nobody has said what happens to a booked appointment whose start has passed without a finish, so it stays booked, cannot be cancelled, still blocks its pet and vet, and counts toward the owner's limit of 3.
88. Nobody has said a booked appointment must be closed once its start has passed, so one the vet never finishes stays `booked` and counts against the owner's limit of 3.
89. Nobody has said clinic holidays are closed, so an owner can book an appointment on 25 December.
90. Nobody has said a payment must be above zero, so a payment of 0 is recorded as a payment.
91. Nobody has said a vet's cancellation creates a bill, so a vet who cancels an hour before the start creates no bill.
92. Nobody has said a payment must be above zero, so a payment of -5000 is accepted and raises what the owner owes.
93. Nobody has said a payment cannot be negative, so a payment of -5000 is accepted and lowers paid_minor, which can turn a paid bill back to open.
94. Nobody has said a bill with a total of 0 is paid, so a bill for 0 stays `open` for ever.
95. Nobody has said a bill with a total of 0 is closed, so the bill stays open for ever.
96. Nobody has said two payments sent at the same moment are checked one after the other, so both can pass against the same balance and overpay the bill.
97. Nobody has said a bill can be written off, so an unpaid bill from years ago keeps its owner above 20000 and blocks booking.
98. Nobody has said day is required on GET /appointments, so a call without day returns every appointment the caller can see.
99. Nobody has said a payment entered by mistake can be undone, so it stays in paid_minor.
100. Nobody has said a payment must be above zero, so a payment of -5000 is accepted, lowers `paid_minor`, and reopens a paid bill.
101. Nobody has said until is required on GET /vaccines/due, so a call without until returns every due dose, including those due in 2040.
102. Nobody has said a wrong bill can be corrected or cancelled, so it stays as it is and its total stays in the owner's debt.
103. Nobody has said a payment can be undone, so a payment entered by mistake stays on the bill and no endpoint reverses it.
104. Nobody has said a vet sees only the due vaccines of their own patients, so a vet sees the due doses of every pet.
105. Nobody has said an Idempotency-Key is required, so a payment sent without one is recorded every time it is sent.
106. Nobody has said an `Idempotency-Key` belongs to one caller, so a second owner who sends the same key and body gets the first owner's appointment back.
107. Nobody has said Idempotency-Key is kept per caller, so an owner who sends a key already used by another owner gets that other owner's first answer.
108. Nobody has said how long an Idempotency-Key is remembered, so a key reused a year later returns the old answer and does nothing new.
109. Nobody has said how long an `Idempotency-Key` is remembered, so a key is kept for ever.
110. Nobody has said Idempotency-Key expires, so the service remembers every key for ever and a repeated booking with an old key returns the old answer and creates nothing new.
111. Nobody has said keys are kept per caller, so an owner who sends a key another owner used gets that owner's answer.
112. Nobody has said a refused call keeps its key, so a booking refused for an overlap is refused again when retried with the same key after the slot is free.
113. Nobody has said a medicine can be removed or set to unavailable, so a medicine with stock 0 still appears in GET /medicines and can still be used in a finish.
114. Nobody has said a refused call's key is not kept, so a retry with the same key gets the same refusal even after the slot is free.
115. Nobody has said the header is required on payments and bookings, so a payment sent without an `Idempotency-Key` is recorded, and a repeat of that call records it again.
116. Nobody has said a finish or cancel can carry an Idempotency-Key, so a repeated finish or cancel after a dropped connection is applied again.
117. Nobody has said how a lost api_key is replaced, so no new key is issued and the lost key keeps working for whoever holds it.
118. Nobody has said which order the appointments of a day come in, so the day list comes in whatever order the database returns.
119. Nobody has said an api_key stops working when a vet leaves, so the vet keeps seeing and finishing appointments in their diary.
