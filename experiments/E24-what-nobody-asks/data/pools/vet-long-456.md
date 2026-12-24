1. How long does an appointment last: is every visit a fixed length, or does it depend on the vet, the treatment or the species?
2. The booking call gives only a `start`, but the brief needs an end for overlaps and for "fits between 09:00 and 18:00". How long is an appointment: one fixed length, a length per vet, or a length per reason (vaccine, check-up, emergency)?
3. How long does an appointment last? The brief never sets a length, yet every appointment needs an end. Is it one fixed length, a length per vet, a length per type of visit, or chosen by the owner when booking?
4. Are the Monday-to-Friday days and the 09:00-18:00 hours in UTC, or in the clinic's local time? If local, which time zone?
5. Are the Monday–Friday days and the 09:00–18:00 window in UTC, or in the clinic's local time (so they move with daylight saving)?
6. Can appointments start at any minute, or only on fixed slots (for example every 15 or 30 minutes)?
7. On which days is the clinic closed (public holidays, Christmas closure, and so on), and may owners book on those days?
8. Which days is the clinic closed (public holidays, Christmas, New Year), and do all four vets work the same hours on the same days?
9. Are the Monday-to-Friday and 09:00-18:00 limits in the clinic's local time or in UTC? If local, how do they apply when clocks change?
10. Can a vet block time off (holiday, sickness) in their diary? If so, what happens to the owners' appointments already booked in that time?
11. Can a vet block time off (holiday, sickness, a training day) so that owners cannot book them, and what happens to appointments already in that time?
12. Is the clinic closed on public holidays or on any other days? If so, which days?
13. When an appointment is finished, which vet fee and medicine prices go on the bill: the ones at booking, at finishing, or the ones current when the bill is made? Does a later price change from a delivery touch bills already made?
14. If a `booked` appointment passes its start and nobody records `done` or `missed`, should it stay `booked` (still counting toward the owner's limit of 3 and blocking the slot), or be set to `missed` automatically, and after how long?
15. Should a vet's emergency booking also follow the owner rules (Monday to Friday, 09:00-18:00, the 2-hour notice, the 90-day limit, and the limit of 3 booked appointments)? The brief already exempts emergencies from the debt rule.
16. If a vet cancels an appointment, who pays: nothing, the half fee, or the full fee? Does a bill get made in that case?
17. How long after its start can a vet still record `done` or `missed` for an appointment, and can a vet record an outcome before the start time?
18. Can a vet write an emergency for an animal that is not registered yet? If so, who is the owner on the bill, and must that owner be created first?
19. May a vet finish an appointment before its start time, or long after it? Should either be refused?
20. Does a `missed` appointment still occupy the vet's diary slot and the pet's time for the overlap rules, or does it free them?
21. When we check what an owner owes, do we count only the unpaid part of open bills or the full total of those bills? Do bills for emergency visits count too?
22. If a vet marks an appointment `missed` and sends medicines with it, should that be refused or the medicines ignored?
23. For an emergency written after the fact, which owner-only limits apply to a vet's entry: the 2-hour rule, the 90-day rule, the 3-booking limit? Does the no-overlap rule still apply to them?
24. Is the 20000 limit compared with the amount still owed, or with the total of the bills?
25. If a `booked` appointment's start has passed and nobody has finished it, should it stay `booked`, become `missed` automatically, or stay open? Should it still count against the owner's limit of 3?
26. Can a vet write an emergency for any pet in the clinic, or only for pets whose owner has been seen by that vet or is registered with the clinic?
27. Can an owner who owes more than 20000 still cancel their appointments?
28. For the rule that a vet's appointments never overlap and a pet cannot be in two appointments at once, which statuses count: only `booked`, or also `done` and `missed` ones in the past?
29. Can an owner cancel an emergency appointment that a vet wrote for their pet, and does the 24-hour rule apply to it?
30. Which price is charged for a medicine on a bill: the price when the appointment was booked, the price when it was finished, or the price of the stock actually used?
31. For the limit of 3 `booked` appointments, do appointments a vet made for the owner's pet count, and do past `booked` appointments count?
32. When a vet cancels an appointment, is the owner charged anything, and does the 24-hour rule apply to vet cancellations?
33. When a delivery sets a new price, do the units already in stock keep their old price?
34. Should a vet be able to book a future appointment at any time, not only emergencies? If so, how is an emergency told apart from a normal booking?
35. For an owner who cancels less than 24 hours before the start: is the vaccine still released back to stock?
36. The brief lets a vaccine be given once per pet with a 28-day booster. Are paper vaccine cards to be entered as past doses? If so, how should those past doses count for the first-dose and booster rule?
37. In an emergency, may a vet put an appointment over an existing owner booking (moving or cancelling that booking), or must the emergency be refused?
38. Is the half-fee bill for a late cancellation subject to the 21% VAT like other bills?
39. When doses are entered out of order (a dose written later with an earlier date than a dose already recorded), which dose is the first dose and which is the latest for the due dates?
40. For the 20000 limit, is the amount owed the total of the unpaid balances of all the owner's open bills? Is exactly 20000 still allowed?
41. Is cancelling exactly 24 hours before the start free, or is it charged (the brief says "less than 24 hours")?
42. If the stock of a medicine is lower than what the vet records at finish, should the finish be refused, or may the stock go below zero?
43. Are the 2-hour, 24-hour and 90-day limits inclusive at the exact boundary? Are they measured from the moment of the request?
44. If a medicine in `medicines` is not in stock enough at the time of `finish`, should the finish be refused, or should the stock go below zero?
45. If a vaccine is out of stock, should an owner be refused a booking for it?
46. When an owner owes more than 20000, which actions are blocked: booking only, or also registering pets and cancelling?
47. If a vaccine has no stock left, must booking an appointment for it be refused?
48. Can a dose be booked for a pet before the pet is due for it, for example an early dose or a repeat?
49. May a vaccine dose be booked before its `due_on`? Is there a minimum gap between doses?
50. Can a vaccine be booked before its `due_on` (an early booster or an early repeat), or must that be refused?
51. Is a vaccine limited to certain species, or can any vaccine be given to any pet?
52. If the booster is not given within 28 days of the first dose, what happens to the due date: does the dose stay on the due list at the 28-day date?
53. Is there a minimum gap between doses of the same vaccine, or between a dose and the booster, beyond the 28-day booster rule?
54. May a vet finish an appointment before its start time?
55. What is the `due_on` of the booster dose itself: `repeat_days` after the booster's `given_on`, or something else?
56. Is each vaccine tied to a species (for example, a dog vaccine must not go to a cat)? If so, must a booking with the wrong species be refused?
57. May a vet mark an appointment as missed before its start time? If only after it has begun, how long after?
58. If a pet's vaccine has lapsed for years and the pet gets it again, does it need a new first dose with a booster, or does the normal interval apply?
59. What happens if a `vaccine_id` refers to a medicine that is not a vaccine (no `repeat_days`)? Refused?
60. What happens to an appointment that is still `booked` after its start time because the vet never finished it? Does it still count against the owner's limit of 3 booked appointments, and does it still block the vet's diary and the pet's time?
61. How is a medicine known to be a vaccine: only by having `repeat_days`? Must `repeat_days` always be filled for a vaccine? Should a non-vaccine medicine be refused as `vaccine_id`?
62. If a vaccine is put in the `medicines` list at `finish`, should the call be refused, or should that line be ignored?
63. Can a vet finish a cancelled appointment, or finish the same appointment twice?
64. Are some vaccines only for certain species? Should a vaccine given to the wrong species be refused?
65. Is a pet's "first dose" decided by the doses already recorded when the appointment is booked, or when it is finished? And do vaccines given before the pet joined the clinic (from the paper cards) count, and how are they recorded?
66. For a finish with `done`, are the note and the medicines list optional? Can a `done` appointment have no medicines?
67. If stock is short when a vet finishes an appointment with medicines, should the finish be refused, or allowed with the stock going negative?
68. Which price is charged for a medicine: the price when the appointment is booked, when it is finished, or the price at the last delivery? When a delivery sets a new price, does it apply to units already in stock?
69. If the vet lists a vaccine among the medicines, or lists the same medicine twice, should the request be refused, or should the line be dropped or merged?
70. If stock is short when a vaccine is booked, should the booking be refused?
71. If a vet's visit fee changes after an appointment is booked, which fee is billed: the one at booking or the one at finish?
72. Is there a limit on the units of one medicine per visit? Must quantities be whole numbers above zero?
73. Is there a way to remove stock for breakage or expiry, and who may do it?
74. What counts toward the owner's debt of more than 20000: the unpaid part of every bill (including missed and late-cancel bills), and is "more than" strict?
75. If a vet makes a mistake after finishing, or the bill is already paid, how is it corrected: a new bill, a reversal, or a change made by the front desk?
76. If the `repeat_days` of a vaccine is changed later, do the due dates of doses already given change?
77. Does a payment of zero or a negative amount get refused? If the front desk types a payment by mistake, how is it corrected, given there are no refunds and no credit?
78. When a vet cancels an appointment, does the owner get a bill? Does the 24-hour half-fee rule apply to cancellations by the vet?
79. Should a pet whose next dose is already booked still appear on the vaccines-due list?
80. Should an owner see the medicine stock counts in `GET /medicines`, or only the names and prices?
81. Can the front desk book, cancel or finish appointments on behalf of owners and vets, for example by phone? The brief lists only owners and vets for those actions.
82. For the vaccines-due list, is the "latest dose" the one with the latest `given_on` or the latest `due_on`? What if two doses are given on the same day?
83. Is the vet's note on an appointment visible to the owner, or is it private to the clinic?
84. Can a pet move from one owner to another? If so, what happens to its vaccines and appointments?
85. Can a pet be moved to another owner? If so, what happens to its future appointments and its unpaid bills?
86. Can a `done` appointment be edited afterwards (the note, the medicine lines, the result), and if so, what happens to the bill and the stock?
87. Which species can a pet have (for example dog and cat only, or any text)?
88. Can a pet be marked as deceased or inactive? If so, should it leave the vaccines-due list?
89. Must a `done` appointment have a note, and can it be finished with no medicines?
90. Can an owner have two pets with the same name? Can the clinic have two medicines with the same name?
91. Can a wrongly entered record (pet name, species, owner, note, medicine lines) be corrected after it was made, and who may correct it?
92. Is a medicine quantity of zero or below allowed in `finish`, and is there a maximum per line?
93. Are refunds ever given, for example when a paid bill is later undone? If so, how are they recorded, given that we keep no credit?
94. If a bill is already paid and the finished appointment was wrong, how should the difference be handled, given that the system keeps no credit?
95. Should the due-vaccine list still show a pet whose next dose already has a `booked` appointment?
96. Is a payment of zero or less refused?
97. Should the front desk (admin) be able to book, cancel or register pets on behalf of owners who call or come in, or only owners and vets?
98. For the 90-day rule, is a start exactly 90 days ahead still allowed, and is the count from the day of booking or from the exact moment?
99. Is the 90-day limit counted from the moment of booking? Is an appointment exactly 90 days ahead allowed?
100. When a vet leaves the clinic, what happens to their future appointments, and should their key be switched off?
101. Should the 2-hour rule and the 90-day rule use the booking time of the call, or the time of the request as it arrives?
102. Is the 2-hour notice counted from the moment of booking? Is a booking exactly 2 hours before the start allowed?
103. If an owner or vet loses their key, who reissues it, and should the old key stop working at once?
104. Can a vet or an owner be deactivated when they leave, and what happens to their future appointments, their unpaid bills and their api key?
105. Should a vet see the bills of their own finished appointments, or only the owners and the front desk?
106. Must a `note` be given when a vet finishes an appointment as `done`?
107. If an owner loses their `api_key`, how is a new one issued, and does the old one stop working at once?
108. When two vaccines due on the same day belong to pets with the same name, which one comes first?
109. In what order should appointments on a day, and bills, be listed?
110. Can a pet move to another owner (sold or rehomed), can two owners share one pet, and how is a dead pet recorded?
111. In what order should appointments within the same day, bills, and a pet's vaccines be listed when their times are equal?
112. Can a medicine be retired or removed from the list, and may two medicines have the same name?
113. Can a medicine be retired (taken off sale) while stock is left, and should its vaccines still be listed as due?
114. When a vet leaves the clinic, or an owner loses their key, who gives a new key, and what happens to the appointments that are still booked?
115. Should an owner be able to see the appointments of their pets that a vet wrote as emergencies, or only the ones the owner booked?
116. Should a half-fee cancellation bill include the vaccine line when the vaccine appointment is cancelled, or should the vaccine be returned to stock with no charge?
