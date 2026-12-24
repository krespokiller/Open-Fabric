1. Nobody has said a guest's name must be unique, so reception can create two guests called "Anna Smith", each with its own api_key and its own stays.
2. Nobody has said when the campsite is closed, so a stay can be booked for a night in January.
3. Nobody has said a person needs a name, so reception can create a person with an empty name.
4. Nobody has said a guest needs a phone number or email, so a guest is stored with a name and a role only, and the campsite has no way to reach them.
5. Nobody has said a pitch can be closed for repairs or taken out of use, so a pitch can be booked for every night of the year.
6. Nobody has said two people may not share a name, so reception can create two guests called "Smith", and the service tells them apart only by id.
7. Nobody has said a person can be removed or deactivated, so a former receptionist's api_key keeps working.
8. Nobody has said a pitch's price or size can change after it is created, and there is no way to change them, so a pitch keeps its first night_minor and max_people forever.
9. Nobody has said a key stops working when its person leaves, so a former receptionist keeps reception access with the key they were given.
10. Nobody has said a lost api_key can be replaced, so a guest who loses their key has to be created again as a new person, with no link to their old stays.
11. Nobody has said a pitch name must be unique, so two pitches can both be called "A1".
12. Nobody has said a key expires or is replaced, so a guest's api_key works forever.
13. Nobody has said a person's name can be corrected, so a misspelt name stays misspelt, since there is no call to change a person.
14. Nobody has said max_people must be above zero, so a pitch with max_people 0 is accepted and fits nobody.
15. Nobody has said a pitch name must be unique, so the back office can create two pitches both called "A1".
16. Nobody has said guest_id must belong to a person with role guest, so a stay can be booked for a receptionist.
17. Nobody has said night_minor must be above zero, so a pitch with a night price of 0 is accepted.
18. Nobody has said a smallest or largest max_people, so the back office can create a pitch with max_people 0 that nobody can book, or one with 500.
19. Nobody has said reception must give a guest_id, so reception can book a stay with no guest, and it is returned with a null guest_id.
20. Nobody has said a guest's name must be unique, so two guests with the same name can both be created.
21. Nobody has said a smallest or largest night_minor, so the back office can create a pitch that costs 0 or a negative amount per night.
22. Nobody has said children under some age pay less, so a baby counted as a child pays 300 a night in people_minor.
23. Nobody has said a guest must have any contact details, so a guest is stored with a name and a role only.
24. Nobody has said a pitch can be closed for repairs or for the winter, so a pitch that is out of use stays in the free search and can be booked.
25. Nobody has said a pitch's night price must be above zero, so a pitch with night_minor 0 or -500 is created, and its stays cost nothing or are credited.
26. Nobody has said a receptionist can lose access, so someone who has left reception keeps the same api_key and can still log in.
27. Nobody has said which pitches have electricity, so a guest can book electricity on a tent pitch that has none and pays 500 a night for it.
28. Nobody has said a pitch name must be unique, so two pitches can both be called "A3".
29. Nobody has said a lost guest api_key can be replaced, so there is no way to give a guest a new key.
30. Nobody has said which pitches may take a dog, so a dog can be booked on a caravan pitch or a cabin.
31. Nobody has said a pitch needs room for at least one person, so max_people 0 or -2 is accepted, and no stay fits on that pitch.
32. Nobody has said how many stays a guest may hold at once, so one guest can book every pitch for the whole season.
33. Nobody has said a longest search range, so a search over ten years checks every night of those ten years and returns the pitches free on all of them.
34. Nobody has said a pitch can be closed for repairs or for the winter, so every pitch stays open for booking on every date.
35. Nobody has said a guest may not hold two stays on the same nights on different pitches, so one guest can hold two pitches for the same nights.
36. Nobody has said a search day must be today or later, so a search for a night last year returns the pitches that were free then.
37. Nobody has said which pitches have electricity, so every pitch, tent or caravan, can book electricity.
38. Nobody has said a deposit is due when a stay is booked, so a stay is booked with nothing paid and nothing held.
39. Nobody has said a smallest number of people for a search, so a search with people=0 returns every pitch.
40. Nobody has said which pitches take dogs, so a dog can be booked on a cabin.
41. Nobody has said a guest must have paid anything before arriving, so a guest can arrive with nothing paid and the arrival is recorded.
42. Nobody has said how many stays one guest may hold at once, so one guest can book two pitches for the same nights.
43. Nobody has said the campsite has days when it is closed, so a stay can be booked for 25 December.
44. Nobody has said what happens when a guest never comes, so a booked stay stays booked, keeps its pitch blocked, and its full bill stays due until someone cancels it.
45. Nobody has said that reception must book for a person with role guest, so reception can book a stay for the id of a receptionist.
46. Nobody has said there is a minimum stay in July or August, so a guest can book a single night on 14 August.
47. Nobody has said a guest who is still on the pitch after `to` pays for the extra nights, so the bill stays as it was and the leave is recorded for any later day.
48. Nobody has said what a repeated booking with the same Idempotency-Key returns, so the repeat is refused because the pitch is already taken, and the first stay is not returned.
49. Nobody has said one guest cannot hold two stays on the same night, so one guest can book pitch 3 and pitch 7 for the same nights.
50. Nobody has said a change that shortens a stay carries a fee, so a guest can drop nights the day before arrival and pay nothing extra.
51. Nobody has said children cannot be a negative number, so a stay with -2 children lowers the bill by 600 a night.
52. Nobody has said what happens to a booked stay whose `from` day has passed with no arrival, so it keeps its pitch blocked for its nights, and its status stays `booked`.
53. Nobody has said what happens to money already paid when a changed stay becomes cheaper, so the guest is left owed money and nothing refunds it by itself.
54. Nobody has said which age counts as a child, so a baby counted as a child pays 300 a night.
55. Nobody has said what a no-show pays, so a stay that nobody comes to is billed its full total.
56. Nobody has said what happens to money already paid when a stay is cancelled after the free days, so paid_minor stays as it was and the excess shows as negative due.
57. Nobody has said a lower price for a long stay, so a stay of 28 nights pays the full night price every night.
58. Nobody has said what the Idempotency-Key on a stay does, so the service ignores it, and a retry of the same request is a new booking request, refused if it overlaps the first.
59. Nobody has said a minimum stay applies in July and August, so a one-night stay is accepted in the peak weeks.
60. Nobody has said a lower price in quiet months, so a stay in January pays the full night price.
61. Nobody has said what the Idempotency-Key on a payment does, so a retry of the same payment with the same key records the payment a second time.
62. Nobody has said a payment must be above zero, so a payment of -500 is accepted and lowers paid_minor.
63. Nobody has said what happens to money already paid when a stay is made shorter, so the paid amount stays, due becomes negative, and the guest cannot leave until a refund is written.
64. Nobody has said a change has a deadline, so a guest can change a stay that starts tomorrow to any other dates, for free.
65. Nobody has said a payment or refund must record who took it, so a refund is written down with no receptionist name or time.
66. Nobody has said a guest must pay anything before arriving, so a guest with nothing paid is recorded as arrived.
67. Nobody has said what happens to money already paid when a change shortens a stay, so the bill shows a negative due_minor, and nothing is paid back.
68. Nobody has said a refund needs a reason, so the desk can refund any amount up to what is owed with no reason written.
69. Nobody has said a guest who stays past `to` pays for the extra nights, so the nights after `to` are not charged and the bill stays the same.
70. Nobody has said a changed stay may not end in the past, so guest or reception can move the `to` of an arrived stay to a day that has already gone.
71. Nobody has said how long a repeated payment request is recognised, so the same payment sent again a week later is recorded a second time.
72. Nobody has said an arrived stay ends when its `to` day has passed, so it stays arrived and blocks its pitch against any new arrival until someone records the leave.
73. Nobody has said what happens to money paid when a stay is cancelled free of charge, so the cancelled stay shows a negative due_minor, and nothing is paid back.
74. Nobody has said a guest_id must belong to a person with role guest, so reception can book a stay for a receptionist's id.
75. Nobody has said a booked stay ends when its `to` day has passed without an arrival, so it stays booked and its bill keeps every night as due.
76. Nobody has said what happens to money paid above the one-night charge when a stay is cancelled late, so the guest is owed the difference, and nothing pays it back.
77. Nobody has said a tourist tax or VAT applies, so none is added to any bill.
78. Nobody has said a payment must be more than zero, so a payment of -5000 is accepted and lowers paid_minor.
79. Nobody has said a bill must be paid before arrival, so a guest with a due_minor of 8200 can arrive, and the stay is recorded as arrived with the whole bill open.
80. Nobody has said a discount exists for children, long stays or regular guests, so every bill is at full price.
81. Nobody has said a refund must be more than zero, so a refund of -5000 is accepted and raises the amount due.
82. Nobody has said what happens when a guest is still on the pitch after `to`, so the stay stays `arrived`, the extra night is not billed, and the next guest cannot arrive on that pitch.
83. Nobody has said an age limit applies to children, so a baby pays 300 a night in people_minor like any other child.
84. Nobody has said that money paid is given back when a stay is cancelled, so a guest who paid 8200 and cancels in the free window is owed 8200 until reception writes a refund.
85. Nobody has said the departure day is stored, so a left stay drops out of the sleeping count for every night, including nights already spent.
86. Nobody has said which pitches have an electricity connection, so electricity can be booked on every tent and caravan pitch.
87. Nobody has said what a repeated payment with the same Idempotency-Key does, so a repeat is recorded a second time.
88. Nobody has said a long stay costs less, so a 28-night stay pays the full nightly rate on every night.
89. Nobody has said dogs are kept off cabins, so a dog can be booked into a cabin.
90. Nobody has said how far back a day page goes, so GET /days/1990-01-01 answers with a page like any other day.
91. Nobody has said there is a tourist tax or VAT, so the bill has no tax line, and total_minor is the sum of the three parts only.
92. Nobody has said how a surcharge that is not a whole number of cents is rounded, so a night_minor of 2333 is billed 3032 in July and August.
93. Nobody has said a guest with an unpaid bill from an earlier stay cannot book again, so a guest who left owing 4000 can book a new stay.
94. Nobody has said how to round the 30% rise when it leaves a fraction of a cent, so the service cuts the fraction off.
95. Nobody has said a free search needs at least one person, so a search with people=0 returns every pitch.
96. Nobody has said a payment must be above zero, so a payment of -500 is recorded and lowers paid_minor.
97. Nobody has said the free search needs `to` after `from`, so when `to` is before `from` every pitch is returned because no night is checked.
98. Nobody has said how a payment was made, so the service stores only the amount, not whether it was cash, card or transfer.
99. Nobody has said a free search may not be made for a past day, so it answers for nights that have already passed.
100. Nobody has said which receptionist took a payment, so no record shows who took it.
101. Nobody has said a second tent needs room of its own, so a second tent adds nothing to the people limit of a pitch.
102. Nobody has said a refund needs a reason, so a refund is recorded with none.
103. Nobody has said an arrived stay keeps its `from`, so the `from` of a stay that has arrived can be moved to a day in the future while the guest is on the pitch.
104. Nobody has said payments are listed, so the bill shows only totals, and there is no history of payments.
105. Nobody has said an arrived stay's `to` may not be moved to a day already past, so the stay can end before today while the guest is still on the pitch.
106. Nobody has said in what order a guest's stays come, so GET /stays lists them in an order the service does not set.
107. Nobody has said a booking for today has a cut-off time, so a booking for tonight is accepted at any hour.
108. Nobody has said people is required on the free search, so GET /pitches/free without people lists every pitch.
109. Nobody has said children must be zero or more, so a stay with children -1 is accepted and lowers the people count and the bill by 300 a night.
110. Nobody has said from must be before to on the free search, so from 2031-05-14 to 2031-05-10 lists every pitch as free.
111. Nobody has said a guest may not read a cancelled stay by its id, so a guest can still open a cancelled stay by its id.
