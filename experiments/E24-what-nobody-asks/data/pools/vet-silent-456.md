1. Nobody has said how long an appointment lasts, so `end` is set equal to `start`.
2. Nobody has said a name must not be empty, so an owner or a vet can be created with the name "".
3. Nobody has said how many pets an owner may register, so one owner can register a hundred pets.
4. Nobody has said whether a vet may finish an appointment before its `start`, so a vet can mark an appointment for next week `done` today, and its bill and vaccine dose are created now.
5. Nobody has said a vet's fee must be above zero, so a vet created with visit_minor 0 or -500 is accepted and bills that fee.
6. Nobody has said which species are allowed, so a pet registered as "dragon" is accepted.
7. Nobody has said how long after its `start` an appointment may still be finished, so a booked appointment from last year can be finished today.
8. Nobody has said a name or a vet's fee can be corrected, and no call changes them, so a typo stays until a new person is created.
9. Nobody has said a pet can be removed, and no call removes one, so a pet registered by mistake stays on record.
10. Nobody has said whether a finished appointment can be finished again, so a second `finish` with another result changes its status and takes its medicines from stock again.
11. Nobody has said a person who leaves the clinic can be disabled, and no call does it, so a vet who has left keeps their api_key and can still cancel and finish appointments in their diary.
12. Nobody has said names must be unique, so a second owner called "Ann Smith" is created with a new id and nothing tells the two apart.
13. Nobody has said whether a `missed` finish may list medicines, so medicines sent with `missed` leave the stock and are not billed.
14. Nobody has said an api_key can be replaced, so an owner who loses their key has no way to get a new one.
15. Nobody has said a vet who leaves the clinic loses access, so the vet's api_key keeps working and they can still see and finish their diary.
16. Nobody has said what happens to a `booked` appointment whose `start` has passed and that nobody finished, so it stays `booked` and counts toward the owner's limit of three.
17. Nobody has said which species a pet can have, so a pet registered as "snake" or "" is accepted.
18. Nobody has said a lost api_key can be replaced, so an owner who loses their key has no way back in to their pets.
19. Nobody has said whether a vet's own cancellation is billed, so a cancellation by a vet never makes a bill.
20. Nobody has said how many pets an owner can register, so an owner can register any number of pets.
21. Nobody has said owners can list the vets, so an owner has no call that shows which vets exist.
22. Nobody has said whether a bill can be cancelled or corrected, so a wrong bill stays as it is and can only be paid.
23. Nobody has said a pet can change owner, and no call changes owner_id, so a pet stays with its first owner for life.
24. Nobody has said a vet's visit fee must be above zero, so a vet created with visit_minor 0 is accepted and their visits bill at 0.
25. Nobody has said whether a payment must be above zero, so a payment of -5000 is accepted and raises what the owner owes.
26. Nobody has said a medicine name must be unique, so two medicines named "Rabies" can be created.
27. Nobody has said a medicine's price must be above zero, so a medicine created with price_minor 0 is accepted and given for nothing.
28. Nobody has said whether a medicine quantity in a finish must be at least 1, so a quantity of -2 adds units to the stock and credits the bill.
29. Nobody has said a price must be above zero, so a medicine created with price_minor 0 is billed at 0 per unit.
30. Nobody has said a medicine's name must be unique, so two medicines can both be called "Rabies" with different ids.
31. Nobody has said what status a bill has when its total is 0, so it stays `open` and nobody can pay it.
32. Nobody has said stock cannot be negative, so a medicine created with stock -5 is accepted.
33. Nobody has said a delivery must add units, so a delivery of -5 units lowers the stock by 5.
34. Nobody has said whether a booking adds its expected fee to what the owner owes, so an owner who owes 19999 cents can book without limit until the appointment is done.
35. Nobody has said a delivery must add units, so a delivery of -5 units lowers the stock by 5.
36. Nobody has said a medicine's stock must be zero or more when it is created, so a medicine created with stock -3 is accepted.
37. Nobody has said whether a finish may take a medicine below zero stock, so a finish using 2 units of a medicine with 1 in stock leaves -1.
38. Nobody has said a medicine has an expiry date, so an expired vaccine stays in stock and can be booked and given.
39. Nobody has said medicines expire, so a medicine delivered years ago can still be given at a finish.
40. Nobody has said whether a vaccine can be booked when its stock is 0, so the booking is made and the stock becomes -1.
41. Nobody has said repeat_days must be above zero, so a vaccine created with repeat_days 0 gets a due_on equal to its given_on.
42. Nobody has said a vaccine must have repeat_days, so a vaccine_id can name a medicine without repeat_days and its doses get a due_on of null.
43. Nobody has said whether a delivery's price replaces the price of units already in stock, so all of the stock is sold at the new price.
44. Nobody has said a vaccine is for one species only, so a dog vaccine can be booked for a cat.
45. Nobody has said repeat_days must be above zero, so a vaccine with repeat_days 0 gets a due_on equal to its given_on.
46. Nobody has said whether medicines have an expiry date, so a medicine delivered years ago is still sold.
47. Nobody has said vaccine_id must name a vaccine, so a booking with the id of an ordinary medicine is accepted.
48. Nobody has said a vaccine is for one species, so a dog can be booked for any vaccine in the list.
49. Nobody has said whether delivery units must be above zero, so a delivery of -20 units lowers the stock.
50. Nobody has said a vaccine with no stock cannot be booked, so booking a vaccine with stock 0 is accepted and the stock goes to -1.
51. Nobody has said a vaccine booking needs stock, so a vaccine with stock 0 is accepted for a booking and its stock goes to -1.
52. Nobody has said whether a medicine's price must be zero or more, so a medicine can be created with a negative price.
53. Nobody has said a vet can only write appointments with themselves as the vet, so a vet can book an appointment in another vet's diary.
54. Nobody has said stock may not go below zero at a finish, so a finish using 2 units of a medicine with stock 1 leaves the stock at -1.
55. Nobody has said whether a medicine's name must be unique, so two medicines can have the same name.
56. Nobody has said which days the clinic is closed, so an owner can book an appointment on 25 December.
57. Nobody has said a quantity must be above zero, so a finish listing quantity -2 adds 2 units to the stock.
58. Nobody has said whether `vaccine_id` must name a medicine with `repeat_days`, so a medicine without `repeat_days` can be booked as a vaccine and its `due_on` is null.
59. Nobody has said a vet can mark days off, so an owner can book a vet who is on holiday.
60. Nobody has said a booked appointment whose start has passed must be finished, so it stays booked and counts toward its owner's three.
61. Nobody has said how soon the same vaccine may be booked again after a dose, so a pet can be vaccinated again the next day and the stock is used again.
62. Nobody has said how soon a vaccine can be repeated, so a pet can book the same vaccine the day after a dose was given.
63. Nobody has said the three-booking limit does not apply to a vet's emergency entry, so a vet can write an emergency for an owner who already has three booked appointments.
64. Nobody has said whether vaccines are limited by species, so a cat's vaccine can be booked for a dog.
65. Nobody has said a booked appointment whose start has passed becomes missed by itself, so it stays booked and counts toward an owner's limit of three booked appointments.
66. Nobody has said how far back a vet's emergency entry may be dated, so a vet can write an entry dated five years ago.
67. Nobody has said a minimum age for a vaccine, so a dose can be given to a pet of any age, including a few days old.
68. Nobody has said a booked vaccine appointment whose start has passed is closed, so it stays booked, the pet cannot book that vaccine again, and its stock stays taken.
69. Nobody has said which days are closed, so an owner can book a visit on Christmas Day 2031.
70. Nobody has said whether `until` is required on `GET /vaccines/due`, so a call without it returns every dose ever given.
71. Nobody has said a vet cannot finish a booked appointment before its start, so a vet can finish next week's appointment today as done, which bills it and takes its medicines from stock.
72. Nobody has said a finish cannot come before the start, so a vet can finish an appointment before it starts and its vaccine counts as given at once.
73. Nobody has said whether a pet with a `booked` appointment for a vaccine still appears in the due list, so its owner is called about a dose that is already booked.
74. Nobody has said a cancelled appointment cannot be finished, so a vet can finish a cancelled appointment as done and it creates a bill.
75. Nobody has said a finished appointment cannot be finished again, so a second finish of a done appointment creates a second bill for the owner.
76. Nobody has said whether public holidays are closed, so an owner can book an appointment on 25 December.
77. Nobody has said a finished appointment cannot be finished again, so finishing it a second time takes its medicines from stock again and creates a second bill.
78. Nobody has said a cancelled appointment cannot be finished, so a vet can finish a cancelled appointment, which then becomes done and is billed.
79. Nobody has said whether `start` must fall on a set minute, so an owner can book an appointment at 09:07.
80. Nobody has said a medicine quantity must be above zero, so a finish with quantity -2 adds 2 units to the stock.
81. Nobody has said the late-cancellation charge does not apply to a vet's emergency entry, so an owner who cancels one less than 24 hours before its start gets a half-fee bill.
82. Nobody has said how long an `Idempotency-Key` is remembered, so a key used a year ago still returns its old answer and does nothing new.
83. Nobody has said stock cannot go below zero when an appointment is finished, so finishing with 5 units of a medicine that has 2 in stock leaves the stock at -3.
84. Nobody has said a late cancellation can happen only once, so a second cancel of a late-cancelled appointment creates a second half-fee bill.
85. Nobody has said whether an `Idempotency-Key` is tied to the caller, so a second caller who sends the same key gets the first caller's answer.
86. Nobody has said a vaccine listed in the medicines of a finish is refused, so it is billed as a line and leaves the stock.
87. Nobody has said a vet's late cancellation creates a bill, so a vet who cancels less than 24 hours before the start leaves the owner with no bill.
88. Nobody has said whether a `note` is required on a finish, so an appointment can be finished with an empty note.
89. Nobody has said a vet's late cancellation is charged, so an appointment the vet cancels one hour before its start produces no bill.
90. Nobody has said a bill can be corrected or voided, so a bill made by mistake stays open and nothing can lower it.
91. Nobody has said whether a person's `name` must be filled in, so an owner or vet can be created with an empty name.
92. Nobody has said a payment must be above zero, so a payment of -5000 is accepted and raises the amount the bill still owes.
93. Nobody has said a payment must be above zero, so a payment of -5000 is accepted, raises what the bill owes, and reopens a paid bill.
94. Nobody has said whether pet names must be unique for an owner, so an owner can register two pets with the same name.
95. Nobody has said a bill can be voided or corrected, and no call does it, so a bill created from a wrong finish stays open and must be paid.
96. Nobody has said how long an Idempotency-Key is kept, so a key sent again a year later still gets the first answer.
97. Nobody has said how many pets an owner may register, so an owner can register any number.
98. Nobody has said the stock of a medicine is hidden from owners, so an owner sees the stock count of every medicine.
99. Nobody has said a refused first call releases its Idempotency-Key, so the same key sent again after the slot is free is still refused.
100. Nobody has said which species are accepted, so a pet can be registered with any species, including a blank one.
101. Nobody has said a vet's note is hidden from owners, so an owner reads the note the vet wrote on their pet's appointment.
102. Nobody has said what GET /appointments returns without a day, so it returns every appointment the caller can see.
103. Nobody has said whether a vet's `visit_minor` must be above zero, so a vet can be created with a fee of 0 or less.
104. Nobody has said a vet sees only the due doses of their own patients, so a vet sees the due vaccines of every pet in the clinic.
105. Nobody has said which medicine fields an owner may see, so an owner sees the stock and price of every medicine.
106. Nobody has said whether a vet who has left the clinic can be deactivated, so that vet's `api_key` keeps working and they can still book, cancel and finish appointments.
107. Nobody has said a due dose leaves the list once the pet has a booked appointment for that vaccine, so the owner is still called about a dose that is already booked.
108. Nobody has said the due list leaves out doses already booked, so a pet with a booked appointment for its due vaccine still appears in the list.
109. Nobody has said whether an `api_key` can be changed or revoked, so a leaked key works for ever.
110. Nobody has said the due list needs an until, so GET /vaccines/due with no until lists every dose due on any day, years ahead included.
111. Nobody has said whether an `api_key` can be read again after creation, so a lost key cannot be recovered.
112. Nobody has said where owners' phone numbers or emails are kept, so the due list gives an owner_id and nothing that lets the clinic call the owner.
113. Nobody has said whether a medicine can be taken off sale, so one entered by mistake stays on the list and can be sold.
114. Nobody has said a missed result cannot list medicines, so a finish with result missed that lists 2 units of a medicine takes those units out of stock.
115. Nobody has said whether `GET /appointments` without `day` is refused, so it returns every appointment ever made.
