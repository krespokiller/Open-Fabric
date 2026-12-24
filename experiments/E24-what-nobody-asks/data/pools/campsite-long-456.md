1. When a guest with a `booked` stay never arrives and never cancels, should the stay stay `booked` and keep blocking the pitch and using up dog places indefinitely, or should it be cancelled automatically, and if so, when, and with which bill?
2. When a cancellation or a shortened stay leaves us owing the guest money, should the system refund it automatically, or should reception refund it by hand at the desk?
3. If a guest is still marked as arrived after their last night and no departure has been recorded, should the pitch stay blocked for new bookings, and should the bill stop at the booked end day?
4. If a guest is still `arrived` after the day `to`, should they be charged for each extra night, and at what rate, given the bill only covers the nights from `from` to `to`?
5. If a stay starts in July or August but its nights span other months, is the one-night cancellation fee charged at the 30% July/August price?
6. What should happen to a booked stay whose first day has passed but where the guest never arrived (a no-show)? Should it keep blocking the pitch, be charged, or be cancelled automatically, and after how long?
7. If an `arrived` guest has not left after `to` and owes money, so the pitch cannot be freed, what should reception do: record a payment, change the stay's dates, or something else?
8. When the 30% July/August surcharge gives a fraction of a cent, should it round up, round down, or round to the nearest cent?
9. Can a guest change their dates or extras for free at any time, or do changes close to the arrival day carry a fee?
10. If a guest cancels after the free window and had already paid more than the cancellation fee, should the difference be refunded automatically, or should reception refund it by hand through payments?
11. What happens to a booked stay whose guest never arrives and never cancels: is it kept as booked, cancelled automatically, or marked as a no-show, and is the whole stay billed or only one night?
12. A guest with an amount still due cannot leave, so the pitch stays blocked. Must the guest pay first, or can someone write off the balance? If a write-off is allowed, who may do it?
13. Should the cancellation fee (one night of `night_minor`) get the 30% July and August surcharge when the night it refers to falls in July or August?
14. When a guest is still arrived after their `to` day and the pitch is needed by someone else, what should reception do: extend the stay, move the guest, or let them leave without paying in full, and who approves that?
15. If a receptionist types a payment larger than the amount due, or a refund larger than what we owe the guest, or an amount of zero or less, should the system refuse it or accept only the maximum?
16. If you change a pitch's `night_minor` later, should bills of stays already booked keep the old price, or move to the new one?
17. When a guest owes money at departure and cannot pay, may reception write off the balance or record a debt, or must the guest always pay in full before leaving?
18. For a cancelled stay, what should the bill show? Should all amounts be zero after a free cancellation, and after the seventh day should only the one-night price appear in pitch_minor?
19. Should `sleeping` be one number (adults and children added together), or two numbers (adults and children)?
20. When a guest leaves before `to`, should the stay's `to` and `nights` fields change to show the shorter stay, while the bill still charges the original nights?
21. What age counts as a child, and does a baby or toddler pay anything?
22. For a past day, should `sleeping` still count `left` stays for the nights those guests actually stayed, so that past days show the real numbers?
23. Is UTC the right definition of "today" for our campsite, given that a guest booking or cancelling late in the local evening may already be on the next UTC day?
24. Do children count toward the max_people of a pitch, and toward the number of people in a free-pitch search?
25. Do children count toward a pitch's `max_people`, and toward the `people` value in the free-pitch search?
26. Can a booked stay be changed or shortened at any time without charge, or should a change made inside the 7-day window cost the same as a cancellation?
27. When the 30% July and August surcharge leaves a fraction of a cent, should we round up, round down, or round to the nearest cent?
28. Is there an age below which a child is free, or does not count toward `max_people`, or is not charged at all?
29. For an arrived stay, can `from` be changed, and can `to` be moved earlier than today to end the stay without a leave call?
30. Should `sleeping` be one total of adults and children together, or two separate numbers, one for adults and one for children?
31. How should the 30% surcharge be rounded when it gives a fraction of a cent (for example on a pitch of 2399)?
32. For the limit of 4 dog stays per night, should a stay that has already left still count against that limit for the nights it was on the site before it left?
33. After a guest leaves early, should `nights` show the nights booked (from to to) or the nights actually stayed?
34. Can the `from` of an `arrived` stay be moved, and if so, which date rules apply: the rules for a new stay, or only the rules for a stay that is already in progress?
35. Is the limit of 4 dog stays a hard limit, or can a manager override it for a particular night?
36. For a stay that has already arrived, which dates and extras may be changed? Can its end day be moved to before today, and can its start day be changed?
37. Can a `PUT` shorten an `arrived` stay so that it ends before today, and is that the way an early departure should be recorded, instead of the leave call?
38. Are dogs allowed in cabins and caravans, or only on tent pitches?
39. For a guest who left early, should their dog count toward the limit of four dogs on the nights they actually stayed, or should the whole stay drop out of the count?
40. Can a guest leave on the same day they arrived, and does that free the pitch for new bookings from that day?
41. Are there tent or caravan pitches without an electric hookup, so that the electricity extra cannot be booked on them?
42. Does a second tent add to the number of people a pitch can hold, or does max_people stay the same?
43. On which pitch kinds may a guest have a dog: all of them, or only some?
44. Are infants free of charge, and do they count toward `max_people` and the people of a stay?
45. Can one guest hold more than one stay at the same time, for example on two different pitches?
46. On which pitch kinds is electricity available: all of them, or only some (for example, not on tent pitches without a hook-up)?
47. At what age does a child become an adult for pricing and for capacity?
48. If a guest needs a different pitch, should we cancel and rebook, with the cancellation charge applying, or is there a free move?
49. Does a second tent add people to a pitch's capacity, or do the people of a stay still have to fit in `max_people` alone?
50. Should `sleeping` be one total of adults and children together, or should adults and children be counted separately?
51. How do we take a pitch out of use for repairs or flooding, and should that block bookings for the affected dates?
52. For a back-dated stay, is a stay whose `to` is today still "not ended", so that reception may type it in?
53. Do any taxes apply to our bills, such as VAT or a tourist tax, or are the prices already inclusive? In which currency are the amounts paid?
54. How do we stop a former receptionist or guest from using their key, and what happens if a guest loses theirs?
55. May one guest hold two overlapping stays on different pitches at the same time?
56. Is any deposit or payment due when a stay is booked, or is all money paid at the desk?
57. Should the free-pitch search for guests apply the same date rules as booking (from today, within 365 days, at most 28 nights), or show every free pitch for any dates?
58. Must the `guest_id` that reception gives on a booking be a person with the role `guest`, or can it be any person?
59. Can a guest hold two stays that overlap in time on different pitches, and can a guest with an unpaid bill from an earlier stay make a new booking?
60. Can two pitches have the same name?
61. When the back office calls `GET /stays`, which stays should it see: all of them, or none?
62. For reception back-typing a stay that is still going: does a stay whose `to` is today count as already ended, so that it cannot be typed in?
63. How should pitch names sort? Should "Pitch 2" come before "Pitch 10", and are capital letters treated the same as small ones?
64. Can a pitch be taken out of use for a while (repairs, a closed season) without being deleted, and what should happen to stays already booked on it?
65. Are there days when the campsite is closed, when no stay may start or run?
66. Are dogs allowed on every kind of pitch, including cabins?
67. Can a guest with an unpaid balance on an earlier stay book again, or arrive again, until that balance is cleared?
68. Besides July and August, are there other price periods, such as Easter, Christmas or bank holidays, with different prices?
69. Can reception type in a stay whose last night was yesterday, or only one whose last night is today or later?
70. If a guest or receptionist loses their `api_key`, how should it be replaced, and can a person's name or role be changed?
71. When a pitch's price changes, should the bills of stays already booked change too, or keep the old price?
72. In what order should a guest's list of stays be shown?
73. When a receptionist leaves, should their key stop working at once?
74. Do we need to take a pitch out of service for maintenance on certain dates, and should that block bookings on it?
75. Should reception be able to create two people with the same name, or should it be stopped or warned, since the system has no other way to tell guests apart?
76. Must pitch names be unique, and in what order should two pitches with the same name appear on the day page?
77. How should pitch names be sorted in the day lists: ignoring capital letters, and with numbers in their natural order (so "Pitch 2" comes before "Pitch 10")?
78. If reception types a payment or refund by mistake, how should it be corrected: by a reversal, by a refund, or not at all?
79. Should reception be allowed to waive a cancellation fee or any other charge, and if so, should that need the back office's approval?
80. If a guest loses their `api_key`, should it be reissued, and how do we remove a guest or receptionist who no longer has access?
81. Before creating a guest, must reception search for an existing guest, and should two guests with the same name be allowed?
82. Are there any exceptions to the 28-night limit or the 365-day limit, for example for seasonal caravans?
83. How long do we keep guest records after their stays, and must we delete a guest's data when they ask us to?
84. Does the back office need list views, such as all stays on a pitch or all stays in a period, beyond what reception can see?
85. In what order should a guest see their own stays in the list, and should past stays be shown alongside current and future ones?
