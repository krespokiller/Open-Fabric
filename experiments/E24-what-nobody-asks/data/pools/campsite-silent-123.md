1. Nobody has said two people cannot share a name, so reception can create a second guest called the same as an existing one, with a new api_key.
2. Nobody has said a name must be unique or non-empty, so reception can create two guests with the same name, and a guest with a blank name.
3. Nobody has said a guest's name cannot be empty, so reception can create a guest with an empty name.
4. Nobody has said how a lost api_key is replaced or revoked, so a guest's key works for as long as the service runs.
5. Nobody has said one person may have only one guest record, so reception can create the same guest twice, and each copy gets its own api_key and its own stays.
6. Nobody has said a person cannot be created twice, so the same guest entered twice gets two ids and two api_keys.
7. Nobody has said a receptionist who leaves the job loses access, so their api_key keeps working on every reception call.
8. Nobody has said a receptionist can be removed or a key revoked, so a receptionist who has left keeps their api_key and can make every reception call.
9. Nobody has said a guest can be removed or disabled, so a guest's key works for as long as the campsite runs.
10. Nobody has said two pitches cannot share a name, so the back office can create two pitches both called "Pitch 12".
11. Nobody has said a pitch can be closed for repairs, so a pitch stays bookable every night of the year.
12. Nobody has said a key can be replaced, so a guest who lost their key cannot get a new one.
13. Nobody has said max_people has a lower or upper limit, so a pitch with max_people 0 and a pitch with max_people 500 are both accepted.
14. Nobody has said max_people must be at least 1, so a pitch can be created with max_people 0 and no party fits on it.
15. Nobody has said a pitch name must be unique, so two pitches can be created with the same name.
16. Nobody has said night_minor must be above zero, so a pitch with night_minor -2400 is accepted and each of its nights bills a negative amount.
17. Nobody has said night_minor must be above zero, so a pitch can be created with a night_minor of 0 or a negative price, and its stays cost that.
18. Nobody has said max_people has a lower or upper limit, so a pitch with max_people 0 or 50 is created.
19. Nobody has said a pitch can be taken out of use for repairs or the winter, so a pitch with no bookings stays in the free list.
20. Nobody has said a change to night_minor leaves booked stays alone, so the bill of a stay changes when the price of its pitch changes, including a stay already paid.
21. Nobody has said night_minor must be above zero, so a pitch with a negative price is created and lowers its bills.
22. Nobody has said a free search can only ask about future nights, so GET /pitches/free for 2020-01-01 to 2020-01-03 lists the pitches free on those past nights.
23. Nobody has said `to` must come after `from` in a free search, so with `to` equal to `from` the search lists every pitch big enough, since no night is checked.
24. Nobody has said a pitch can be closed for repairs, so a pitch with a broken hookup stays bookable.
25. Nobody has said a free search cannot look further ahead than a booking can start, so a search for 2045 lists free pitches although no stay can start that far ahead.
26. Nobody has said `people` is required in a free search, so a search without people lists every pitch.
27. Nobody has said what a free-pitch search needs, so a search with people=0 returns every pitch.
28. Nobody has said a guest may not hold stays on two pitches for the same nights, so one guest can have a cabin and a tent booked for the same week.
29. Nobody has said a free search is limited to the same days as a booking, so a search for nights in 2019 or in 2080 is answered.
30. Nobody has said a search range must contain a night, so a search with `to` equal to `from` returns every pitch big enough.
31. Nobody has said how many stays one guest may hold, so one guest can book every free pitch for a whole season.
32. Nobody has said what an Idempotency-Key does, so a booking sent again with the same key while the first stay is booked is refused for its dates, and the guest sees an error for a stay that exists.
33. Nobody has said a search must start today or later, so a search for dates in the past returns the pitches free then.
34. Nobody has said a booking needs a payment, a deposit, or confirmation by a date, so a stay booked for next year with nothing paid holds its pitch until it is cancelled.
35. Nobody has said how long an Idempotency-Key is remembered, so a booking sent again with the same key after its first stay was cancelled is booked as a new stay.
36. Nobody has said a search has a longest range, so a search covering a whole year returns the pitches free on all its nights.
37. Nobody has said how long an Idempotency-Key on a stay is remembered, so a repeat of the same request is treated as a new request.
38. Nobody has said a payment's Idempotency-Key is checked, so a payment sent twice with the same key is written down twice.
39. Nobody has said what the Idempotency-Key does on a stay, so a repeat of the same request is refused as a clash with the stay already booked.
40. Nobody has said what happens when an Idempotency-Key on a stay is sent again with a different body, so the second body is booked as a new stay if its pitch is free.
41. Nobody has said a deposit is due at booking, so a new stay has due_minor equal to its total and nobody has to pay to hold it.
42. Nobody has said the Idempotency-Key does anything on a payment, so the same key sent twice records the payment twice.
43. Nobody has said an Idempotency-Key on a payment must be honoured, so the service ignores the key and a retried payment is recorded twice.
44. Nobody has said a guest must pay before arriving, so a guest with nothing paid is recorded as arrived and owes the full total at the desk.
45. Nobody has said a stay must have a guest, so reception can book a stay without a guest_id and it is stored with no guest.
46. Nobody has said guest_id must belong to a guest, so reception can book a stay for a person whose role is reception.
47. Nobody has said whether the prices include VAT, so the bill adds no tax to any of its three parts.
48. Nobody has said the guest of a stay must have role guest, so reception can book a stay for a receptionist.
49. Nobody has said children cannot be a negative number, so a stay with children -3 is saved and its people_minor falls by 900 a night.
50. Nobody has said there is a tourist tax per adult per night, so none is added to people_minor.
51. Nobody has said a guest cannot have two stays on the same nights, so a guest can hold two stays on two pitches for the same nights.
52. Nobody has said small children pay nothing, so every child counted in a stay pays 300 a night, including a baby.
53. Nobody has said an age for children, so a baby counts as a child and pays 300 a night, the same as a child of twelve.
54. Nobody has said how many stays a guest can hold, so a guest can book without limit.
55. Nobody has said which pitch kinds take a dog, so a dog can be booked on a cabin.
56. Nobody has said there is a discount for long stays, so a 28-night stay pays 28 full nights.
57. Nobody has said a deposit is due when booking, so a stay is booked with nothing paid.
58. Nobody has said which pitches have electricity, so electricity can be booked on a tent pitch and costs 500 a night.
59. Nobody has said there is any other high season, so a stay over Christmas or Easter pays the normal night price.
60. Nobody has said when the campsite is closed, so a stay can be booked for any night, including 25 December.
61. Nobody has said an arrived stay must be left once its last night has passed, so it stays arrived and blocks arrivals on its pitch.
62. Nobody has said how the 30% in July and August is rounded, so the service cuts off the fraction: a night of 2401 costs 3121 in July.
63. Nobody has said children cannot be a negative number, so a stay with -2 children is booked and lowers its bill.
64. Nobody has said a guest who leaves after the day `to` pays for the extra nights, so the bill stays the same.
65. Nobody has said which pitches have electricity, so a guest can book electricity on a tent pitch and pays 500 a night for it.
66. Nobody has said a dog is not allowed in a cabin, so a dog can be booked for a cabin.
67. Nobody has said a guest must pay before arriving, so a guest can arrive while due_minor still equals the full total.
68. Nobody has said a guest may hold only one stay at a time, so a guest can book two pitches for the same nights and pays for both.
69. Nobody has said extras cannot be added after arrival, so a dog can be added to an arrived stay at the desk.
70. Nobody has said how to round the 30% summer surcharge, so a night on a pitch of 2401 cents in July costs 3121 cents and the fraction is dropped.
71. Nobody has said a guest's open bookings are limited, so a guest can book every pitch for a whole year.
72. Nobody has said a booked stay whose `from` has passed becomes a no-show, so it stays booked, keeps its pitch blocked and counts in sleeping.
73. Nobody has said a payment must be above zero, so a payment of -500 is recorded and lowers paid_minor by 500.
74. Nobody has said a payment is returned when a guest cancels early, so after a free cancellation the guest's due_minor is negative and no money goes back.
75. Nobody has said a changed stay cannot end before today, so an arrived stay can be shortened to a `to` in the past.
76. Nobody has said a payment or refund needs a method or a reason, so the service records only the amount, with no cash, card or deposit mark.
77. Nobody has said what happens to money paid above the cancellation fee, so a guest who paid 20000 and cancels late keeps due_minor at -17600 and gets nothing back.
78. Nobody has said a guest cannot leave after `to`, so a guest can leave on a later day and the nights after `to` are not billed.
79. Nobody has said money a guest has paid above the cancellation fee is refunded when a stay is cancelled, so due_minor stays below zero until reception refunds it.
80. Nobody has said a shortened stay returns the difference, so a guest who paid for five nights and changes the stay to two keeps the excess as a negative due_minor.
81. Nobody has said a payment must be above zero, so a payment of -500 is accepted and raises due_minor.
82. Nobody has said what happens to a booked stay whose days have all passed without arrival, so it stays booked, is never charged, and appears in no list.
83. Nobody has said a cancelled stay can be restored, so a stay cancelled by mistake stays cancelled and its pitch can be sold to someone else.
84. Nobody has said a payment records how it was paid, so cash and card payments are written down the same way.
85. Nobody has said how many stays a guest list returns at once, so a guest with 300 stays receives all 300, past and future, in one response.
86. Nobody has said a changed stay cannot end before today, so reception can shorten an arrived stay so that it ends yesterday.
87. Nobody has said a payment records who took it or when, so the service keeps only the amounts.
88. Nobody has said a day page can be asked for a past day, so GET /days/2019-01-01 lists the booked stays that started that day as arrivals.
89. Nobody has said a departure cannot be recorded after `to`, so a guest who stays a week longer is recorded as left, and the extra nights are not charged.
90. Nobody has said a bill can have a discount, so a 28-night stay pays the full price.
91. Nobody has said a stay can only be cancelled before its first night, so a stay whose last night has passed can be cancelled and bills one night_minor.
92. Nobody has said whether an early departure changes `to`, so the stay keeps its original `to`, and the bill charges the nights after the departure.
93. Nobody has said children of any age are free, so a baby pays 300 a night in people_minor.
94. Nobody has said a stay ends by itself on `to`, so a guest who is never recorded as leaving stays arrived and blocks the pitch for every later arrival.
95. Nobody has said a local tourist tax is added, so none is added to the total.
96. Nobody has said what happens to a booked stay that nobody arrives for, so after its `to` it stays booked, counts as sleeping on its nights, and its full total stays due.
97. Nobody has said how the 30% surcharge is rounded, so any fraction of a cent is cut off.
98. Nobody has said a payment records who wrote it down or when, so nothing shows which receptionist took a payment or on which day.
99. Nobody has said the guest list is paged or limited in time, so a guest with many past stays receives all of them in one reply.
100. Nobody has said an amount must be above zero, so a payment of 0 or of -500 is written down as it is.
101. Nobody has said a cancelled stay is refunded automatically, so money already paid stays on the bill until reception refunds it.
102. Nobody has said how many stays GET /stays returns, so a guest sees every stay since their first, however old.
103. Nobody has said a guest who owes money on one stay is barred from booking, so that guest can still book new stays.
104. Nobody has said the guest_id of a booking must be a person with role guest, so reception can book a stay for a receptionist's person record.
105. Nobody has said an arrival time is recorded, so a guest arriving at 23:00 and one arriving at 08:00 look the same.
